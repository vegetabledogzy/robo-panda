# Workshop materials

[Download four original STEP files](../fabrication/robo-panda-card-cad.zip) · [Source file index](sources.json) · [Rebuild the models](../fabrication/) · [Robot licenses](../../robots/NOTICE.md)

## Modeled by robo-panda

The project independently modeled the training graphics card, connector, docking base and captive fastener tray. The ZIP contains four local-coordinate STEP files in millimetres, a source note and the project license. Fan vanes are generated mesh surfaces, omitted from the solid STEP export. The [online mesh](assembly-v1.gz) includes them. The CAD archive is separate from the browser payload.

The card and slot use [CadQuery geometry](../fabrication/assembly.py) and [Blender visibility baking](../fabrication/studio.py). The [README illustration](../../media/readme/assembly.webp) combines those models with Poly Haven's motherboard and worktop. The exercise is a custom training jig. No manufacturer CAD is included in the ZIP.

## Adapted from Poly Haven

The following twelve assets come from [Poly Haven](https://polyhaven.com/license) under CC0 1.0.
The JPEGs are the original 1k base colour, OpenGL normal and packed occlusion / roughness / metallic maps.
The practice page and offline build use WebP copies. The JPEGs remain available as an online decoder fallback. To recreate delivery files, install `sharp@0.34.5` in a separate tools directory and point `NODE_PATH` at its `node_modules` when running `node workshop/build-textures.cjs`.

| File prefix | Source | Geometry used |
| --- | --- | --- |
| oak | [Wood Table 001](https://polyhaven.com/a/wood_table_001) | Table finish |
| tea | [Tea Set 01](https://polyhaven.com/a/tea_set_01) | Small cup 01 and circular saucer 03 |
| spoon | [Wooden Spoon](https://polyhaven.com/a/wooden_spoon) | Spoon |
| binder | [Binder Notebook](https://polyhaven.com/a/binder_notebook) | Open and closed notebook |
| meter | [Retro Multimeter](https://polyhaven.com/a/retro_multimeter) | Body, handle, dial, needle, buttons and knob without loose cables |
| vise | [Bench Vice 01](https://polyhaven.com/a/bench_vice_01) | Frame, jaw, boss and bar with independent rigid transforms |
| wrench | [Combination Wrench](https://polyhaven.com/a/combination_wrench) | Body |
| spanner | [Adjustable Wrench](https://polyhaven.com/a/adjustable_wrench) | Rigid assembly |
| ratchet | [Ratchet Wrench](https://polyhaven.com/a/ratchet_wrench) | Body |
| driver | [Screwdriver](https://polyhaven.com/a/screwdriver) | Handle and shaft |
| board | [Circuit Board](https://polyhaven.com/a/circuit_board) | PCB and component meshes, with a clear lane for the training slot |
| bench | [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) | Worktop finish |

Each `*.mesh.gz` stream holds two little-endian uint32 counts (vertices and indices), then float32 XYZ positions, XYZ normals, UVs and uint16 triangle indices. The vise parts use Z-up metric coordinates relative to the casting and spindle, rendered at 0.7 scale. The board uses metre coordinates in the workstation frame. Other positions are Z-up, normalized to the collision envelope with the base at zero. The cup handle extends along negative Y. Meshes follow the MuJoCo bodies. The solver uses simplified collisions and nominal masses. The four hand tools use compound collision profiles with separate head and handle mass fractions. The ratchet and adjustable jaw are fixed within each tool. Swapping a render mesh does not calibrate the physical parameters.

## Assembly station

From the project root, run `python3 workshop/build-board.py /path/to/circuit_board` with NumPy and the Poly Haven 1k glTF unpacked. The converter verifies the input files, preserves UV seams and scales all axes uniformly. It cuts out components in the insertion lane and exports the retained surfaces plus a set of box envelopes for raised components. Run `node workshop/build-textures.cjs` with sharp 0.34.5 to encode the WebP maps. The PCB uses 1024 px colour and 512 px normal and packed maps.

The [CadQuery and Blender build](../fabrication/) generates the dock, tray, socket and card in `assembly-v1.gz`. It keeps the renderer and the physics fixture in the same coordinate system. The fan assembly is static. The physical card is a compound rigid body with separate edge sections. Small features such as fins, traces, screws and blade gaps are visual details. This is a training jig with a keyed connector and open retainers. Dimensions, mass, friction and thresholds have not been validated against a particular board or card.


## Other sources

The Panda model, MuJoCo and Three.js are covered by the [project notices](../../NOTICE.md). The UR5e, Allegro and LEAP adaptations have [separate upstream notices](../../robots/NOTICE.md). Extra desk scans have [their own credits and terms](../../extra/README.md#scans-and-credits). The file index covers the models and maps in this directory. Its entries are verified by `node workshop/check-ui.mjs`.
