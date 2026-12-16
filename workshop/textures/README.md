# Workshop materials

These five assets come from [Poly Haven](https://polyhaven.com/license) under CC0 1.0.
The JPEGs are the original 1k base colour, OpenGL normal and packed occlusion / roughness / metallic maps.
They load from the same host as the practice page. The offline build embeds them.

| File prefix | Source | Geometry used |
| --- | --- | --- |
| oak | [Wood Table 001](https://polyhaven.com/a/wood_table_001) | Table finish |
| tea | [Tea Set 01](https://polyhaven.com/a/tea_set_01) | Small cup 01 and circular saucer 03 |
| spoon | [Wooden Spoon](https://polyhaven.com/a/wooden_spoon) | Spoon |
| binder | [Binder Notebook](https://polyhaven.com/a/binder_notebook) | Open and closed notebook |
| meter | [Retro Multimeter](https://polyhaven.com/a/retro_multimeter) | Body, handle, dial, needle, buttons and knob without loose cables |

Each gzip stream holds two little-endian uint32 counts (vertices and indices), then float32 XYZ positions, XYZ normals, UVs and uint16 triangle indices. Positions are Z-up, normalized to the collision envelope with the base at zero. The cup handle extends along negative Y. Meshes follow the MuJoCo bodies. The solver uses simplified collisions and nominal masses. Swapping a render mesh does not calibrate the physical parameters.
