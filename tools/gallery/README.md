# Task illustrations

Each task has an 8 × 5 WebP named after its public ID. The images are staged 3D illustrations of the action. They do not represent a sampled trial, a model result or the exact poses used by the judge. The workshop and blind runner never load this gallery.

From the repository root, use Node 22 and Blender 5 with Cycles.

```sh
node tools/gallery/catalog.mjs --prepare
blender -b --factory-startup --python-exit-code 1 -P tools/gallery/entry.py -- pour fold
node tools/gallery/catalog.mjs
```

Omit the IDs after `--` to render the entire collection. The last command checks the English and Chinese task IDs, file coverage, image dimensions and duplicate images. The committed plates use widths from 608 to 832 pixels with 5 to 20 samples. Set `CARD_WIDTH` (a multiple of eight) and `CARD_SAMPLES` to adjust the render budget. A gripper design, material library and studio lighting are shared across sets. Floors use the [workshop texture scans](../../workshop/textures/README.md). The [film cover](../../docs/film/) has its own reconstruction from a simulation snapshot.
