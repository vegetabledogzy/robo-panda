# Building the card workstation

[Install the card](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=gpu-insert) · [Remove the card](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=gpu-remove) · [Model sources](../textures/README.md)

The training assembly has a 168 × 28 × 74 mm cooler, a 24 mm wide pickup saddle and a keyed edge that enters the fixture by 10 mm. The card, connector, rack and fastener tray are original parametric models. The motherboard and worktop are CC0 assets from Poly Haven. The still below shows the same geometry in Blender with the robot and loose tools omitted for visibility. The interactive view uses Three.js.

[![Blender Cycles view of the pickup saddle, two fans and keyed slot](../../media/readme/assembly.webp)](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=gpu-insert)

[Download the CAD source archive](robo-panda-card-cad.zip) for the four independent STEP models. The package excludes third-party assets and uses millimetres. The assembly drawing renders additional procedural details such as the fan blades.

## Rebuild locally

The runtime already includes the compressed output. Only asset authors need Python and Blender. From the project root, use a Python 3.11 environment and Blender 5.3.1 with Cycles. On macOS, the Blender binary is inside the application at `Contents/MacOS/Blender`.

```sh
python3.11 -m venv .local/cad
.local/cad/bin/python -m pip install cadquery==2.8.0
.local/cad/bin/python workshop/fabrication/assembly.py --step
blender -b --factory-startup -t 2 --python-exit-code 1 -P workshop/fabrication/studio.py -- --bake --save
node workshop/check-ui.mjs
```

1. CadQuery generates the solids in millimetres and tessellates the machined surfaces. The curved blade sweeps are visual meshes. Use `--step` for the solid parts in `.local/machining/`.
2. Blender reads the web geometry and samples nearby surfaces in 40 directions at each vertex. The bake belongs to each rigid assembly so the shadows between fins travel with the card. Lights, robot shadows and contacts with the table remain dynamic. The `--bake` flag updates `workshop/textures/assembly-v1.gz`. Add `--draft` for a smaller test image.
3. The full render goes to `.local/machining/assembly.webp`. Review it before copying it into `media/readme/`. The optional `--save` flag writes an editable scene with packed textures. Keep the .blend local. The published ZIP holds the STEP models only, with their README and license. CAD tessellators can split planar faces differently across rebuilds. For comparable evaluations use the checked-in web pack.
4. Run `npm run test:workshop` before publishing. Use `node workshop/service/offline.mjs` to rebuild the single-file practice page.

## Runtime contract

The gzip stream begins with a little-endian uint32 byte count and a padded JSON header naming the parts and listing sRGB colours, roughness and metalness. The remaining records use the [workshop mesh format](../textures/README.md). U indexes a shared material palette and V stores local visibility. Four meshes share one small set of material textures. A low-detail proxy remains usable during loading or if the optional request fails.

The opening, key, grip and rigid-body origin follow [gpu.mjs](../gpu.mjs). The locks begin open. The tray and fittings form one body. Fans are stationary. Screws, vanes, edge breaks and ribs are visual details. The fixture is deliberately more forgiving than a production connector. Changing manufacturer or connector requires new tolerances, mass properties and measured insertion forces. The CAD dimensions alone cannot validate transfer to a physical robot.
