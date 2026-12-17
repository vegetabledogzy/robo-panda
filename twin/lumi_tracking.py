"""Metric foreground tracks for observation only. Absence never certifies free space."""
from scipy.spatial import cKDTree
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
import numpy as np
from scipy.optimize import linear_sum_assignment

CAMERAS = ('head', 'waist', 'd455')


def regions(images, table, flange=None):
    # Sparse 3-D components keep a wrist above an object separate from it.
    # Do not collapse vertical gaps or fill the space between objects.
    xyz = images['xyz']
    above = (xyz[:, :, 0] > 0) & (xyz[:, :, 2] > (table+11)*10)
    camera, pixel = np.nonzero(above)
    if not len(camera):
        return []
    p = xyz[camera, pixel].astype(np.float32)*.1
    rgb = images['rgb'][camera, pixel]
    x, y, z = np.floor((p+[0, 420, 350])/6).astype(np.int32).T
    cells, inverse = np.unique((x*256+y)*256+z, return_inverse=True)
    coords = np.column_stack((cells>>16, (cells>>8)&255, cells&255))
    edges = cKDTree(coords).query_pairs(2.85, output_type="ndarray")
    adj = csr_matrix((np.ones(len(edges),np.uint8),edges.T),shape=(len(cells),len(cells)))
    _, labels = connected_components(adj,directed=False)
    ids = labels[inverse.ravel()]
    result = []
    for k in np.flatnonzero(np.bincount(labels)>=10):
        mask = ids == k
        q = p[mask]
        if len(q) < 28:
            continue
        count = np.bincount(camera[mask], minlength=3)
        low, high = np.percentile(q, [2, 98], axis=0)
        if high[2] < table+16:
            continue
        center = (low+high)*.5
        near = False
        if flange is not None:
            local = (q-flange[:3, 3]*1000) @ flange[:3, :3]
            wrist = ((abs(local[:, 0]) < 90) & (abs(local[:, 1]) < 85) &
                     (local[:, 2] > -110) & (local[:, 2] < 185))
            near = bool(np.count_nonzero(wrist) > 12)
        result.append(dict(center=center, size=high-low, color=np.median(rgb[mask], axis=0),
                           views=[CAMERAS[i] for i in np.flatnonzero(count>=10)],
                           points=len(q), near_tool=near, low=low, high=high))
    return sorted(result, key=lambda a:-a['points'])[:32]


class Tracker:
    """Global one-to-one assignment with velocity, appearance and extent gates."""
    def __init__(self):
        self.tracks = []
        self.next_id = 1
        self.stamp = None

    def step(self, observations, stamp):
        if self.stamp is None or not 0 < stamp-self.stamp < .4:
            self.tracks.clear()
        self.stamp = stamp
        old = [t for t in self.tracks if 0 < stamp-t['time'] <= .45]
        costs = np.full((len(old),len(observations)), 1e6)
        for i, a in enumerate(old):
            dt = stamp-a['time']
            prediction = a['center'] + a['velocity']*min(dt, .22)
            for j, b in enumerate(observations):
                gap = np.linalg.norm(prediction-b['center'])
                shape = np.linalg.norm(a['size']-b['size'])
                color = np.linalg.norm(a['color']-b['color'])
                if (gap > min(135, 18+dt*750) or shape > 95 or color > 145
                        or a['near_tool'] != b['near_tool']):
                    continue
                costs[i, j] = gap+.45*shape+.24*color
        pairs = {j:i for i,j in zip(*linear_sum_assignment(costs)) if costs[i,j] < 140}
        current, report = [], []
        for j, obs in enumerate(observations):
            t = dict(obs, time=stamp, velocity=np.zeros(3), still=1)
            ambiguous = False
            if j in pairs:
                i = pairs[j]
                prev = old[i]
                t['id'] = prev['id']
                dt = stamp-prev['time']
                diff = t['center']-prev['center']
                t['velocity'] = .7*diff/dt+.3*prev['velocity']
                ambiguous = (np.count_nonzero(costs[:,j] <= costs[i,j]+12)>1 or
                             np.count_nonzero(costs[i,:] <= costs[i,j]+12)>1 or
                             np.linalg.norm(t['size']-prev['size'])>35)
                if ambiguous:
                    t['velocity'] = np.zeros(3)
                moved = np.linalg.norm(diff)>5 or np.max(abs(t['size']-prev['size']))>12
                if not moved and not ambiguous and prev.get('visible'):
                    t['still'] = prev['still']+1
                    t['center'] = .35*obs['center']+.65*prev['center']
                state = 'moving' if moved else 'settling'
            else:
                t['id'] = self.next_id
                self.next_id += 1
                state = 'new'
            if t['still']>=3:
                state = 'stationary'
            if ambiguous or len(t['views'])<2 or t['near_tool']:
                state = 'near_tool' if t['near_tool'] else 'uncertain'
                t['still'] = 0
            t['visible'] = True
            current.append(t)
            report.append(dict(id=t['id'], state=state, views=t['views'], measured_points=t['points'],
                center_mm=np.round(t['center'], 1).tolist(), speed_mm_s=round(float(np.linalg.norm(t['velocity'])),1),
                bounds_mm=np.round([t['low'], t['high']],1).tolist(), still_frames=t['still']))
        missing = [dict(t,visible=False) for i,t in enumerate(old) if i not in pairs.values()]
        self.tracks = current+missing
        return report, [t['id'] for t in missing]


def inspect_frame(frame, images, height, tracker):
    tool = None
    if 'link_at' in frame.get('links', {}):
        tool = np.linalg.inv(np.asarray(frame['sdk']).reshape(4,4)) @ np.asarray(frame['links']['link_at']).reshape(4,4)
    stamp = frame.get('imageSample', frame['sample'])
    found, missing = tracker.step(regions(images, height, tool), stamp)
    return dict(sample=stamp, reference='SDK base', unit='mm', table_mm=round(height,2),
                sources=list(frame['views']), skew_ms=frame['threeSkew'] if 'd455' in frame['views'] else frame['skew'],
                estimated_skew=frame.get('estimatedSkew',False),
                regions=found, lost_ids=missing, read_only=True, execution_ready=False,
                note='Visible regions may merge or split. Missing or occluded space is unknown.')
