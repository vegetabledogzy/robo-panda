"""Optional semantic annotations. No label ever changes geometry or tracking."""
import ast
import base64
import time

import cv2
import numpy as np


class Segment:
    """ONNX instance segmentation with non-end-to-end YOLO exports."""
    def __init__(self, model):
        import onnxruntime as ort
        if 'CUDAExecutionProvider' in ort.get_available_providers():
            try:
                import torch  # preload the CUDA/cuDNN libraries shipped with torch
            except ImportError:
                ort.preload_dlls()
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 2
        self.session = ort.InferenceSession(str(model), opts, providers=['CUDAExecutionProvider',
                                                                         'CPUExecutionProvider'])
        self.backend = self.session.get_providers()[0].split('Execution')[0]
        meta = self.session.get_modelmeta().custom_metadata_map
        self.labels = ast.literal_eval(meta['names'])
        self.name = meta.get('description', 'YOLO').split(' trained')[0][:50]
        inp, = self.session.get_inputs()
        self.input = inp.name
        batch, channels, height, width = inp.shape
        if batch!=1 or channels!=3 or width!=height or set(self.labels)!=set(range(len(self.labels))):
            raise ValueError('Expected a static square ONNX export with contiguous class IDs')
        self.size = width

    def masks(self, view):
        image = cv2.imdecode(np.frombuffer(base64.b64decode(view['jpg']), np.uint8), cv2.IMREAD_COLOR)
        side = self.size
        h = round(len(image)*side/image.shape[1])
        offset = (side-h)//2
        src = np.full((side, side, 3), 114, np.uint8)
        src[offset:offset+h] = cv2.resize(image, (side, h))
        blob = cv2.dnn.blobFromImage(src, 1/255., swapRB=True)
        pred, bases = self.session.run(None, {self.input: blob})
        pred = pred[0].T
        last = 4+len(self.labels)
        if pred.shape[1] != last+bases.shape[1]:
            raise ValueError('Unexpected ONNX segmentation layout')
        scores = pred[:, 4:last]
        keep = np.flatnonzero(scores.max(axis=1) >= .35)
        if not len(keep):
            return
        boxes = pred[keep, :4].copy()
        boxes[:, :2] -= boxes[:, 2:]*.5
        mh, mw = bases.shape[-2:]
        for idx in cv2.dnn.NMSBoxes(boxes.tolist(), scores[keep].max(1).tolist(), .35, .55, top_k=100):
            i = keep[int(idx)]
            label = int(np.argmax(scores[i]))
            x, y, w, height = boxes[int(idx)]*mw/side
            logits = np.einsum('i,ijk->jk', pred[i, last:], bases[0])
            mask = np.zeros((mh, mw), np.uint8)
            a, b = max(0, int(x)), max(0, int(y))
            u, v = min(mw, int(x+w+1)), min(mh, int(y+height+1))
            mask[b:v, a:u] = logits[b:v, a:u] > 0
            roi = mask[round(mh*offset/side):round(mh*(offset+h)/side)]
            support = cv2.resize(roi, (view['width'], view['height']), interpolation=cv2.INTER_NEAREST)
            yield str(self.labels[label]), float(scores[i, label]), support.ravel().astype(bool)

    def observe(self, frame):
        start = time.perf_counter()
        masks = {name: list(self.masks(view)) for name, view in frame['views'].items()}
        return masks, dict(model=self.name, device=self.backend,
                           inference_ms=round(1000*(time.perf_counter()-start), 1))


def annotate(scene, masks, images):
    # An instance name requires support from two actual views of this region.
    # Multiple labels can coexist on a joined component. Never infer the count.
    points = {}
    for i, (name, detections) in enumerate(masks.items()):
        for label, score, mask in detections:
            xyz = images[i, :len(mask)]['xyz'][mask]
            points.setdefault(label, []).append((name, score, xyz[xyz[:, 0]>0]*.1))
    for region in scene['regions']:
        region['labels'] = []
        if region['state']=='near_tool':
            continue
        lo, hi = np.array(region['bounds_mm'])
        for label, samples in points.items():
            support = set()
            for name, score, xyz in samples:
                inside = ((xyz >= lo-4) & (xyz <= hi+4)).all(axis=1)
                if inside.sum() >= max(20, len(xyz)*.18):
                    support.add(name)
            if len(support) >= 2:
                region['labels'].append(label)
