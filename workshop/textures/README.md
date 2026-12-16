# Workshop materials

These eleven assets come from [Poly Haven](https://polyhaven.com/license) under CC0 1.0.
The JPEGs are the original 1k base colour, OpenGL normal and packed occlusion / roughness / metallic maps.
The practice page and offline build use full-resolution WebP copies. The JPEGs remain available as an online decoder fallback. To recreate delivery files, install `sharp@0.34.5` in a separate tools directory and point `NODE_PATH` at its `node_modules` when running `node workshop/build-textures.cjs`.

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
| bench | [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) | Worktop finish |

Each gzip stream holds two little-endian uint32 counts (vertices and indices), then float32 XYZ positions, XYZ normals, UVs and uint16 triangle indices. The vise parts use Z-up metric coordinates relative to the casting and spindle, rendered at 0.7 scale. Other positions are Z-up, normalized to the collision envelope with the base at zero. The cup handle extends along negative Y. Meshes follow the MuJoCo bodies. The solver uses simplified collisions and nominal masses. The four hand tools use compound collision profiles with separate head and handle mass fractions. The ratchet and adjustable jaw are fixed within each tool. Swapping a render mesh does not calibrate the physical parameters.
