# From a simulation step to a still image

[Play the film](https://vegetabledogzy.github.io/robo-panda/film/?play=1) · [Try pouring](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=pour) · [Full practice recordings](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en#watch)

![The simulated pitcher at 7.59 seconds](../../film/pour.jpg)

The camera looks across the table just as the stream meets the glass. The arm pose, vessel transforms, liquid surfaces and stream mesh come from the `pour` demonstration. The cover uses a separate camera, lighting and materials. An agent never receives this image during evaluation.

## Rebuild the cover

Run these commands from the repository root with Node.js 22+ and Blender 5.3 on the command line. The checked-in simulator and assets are sufficient. The Cycles render runs on the CPU.

```sh
node docs/film/capture.mjs
blender -b -t 5 --factory-startup --python-exit-code 1 \
  -P docs/film/studio.py -- 1800 24
```

1. [capture.mjs](capture.mjs) runs the scripted demonstration with the parallel gripper on a Panda. It stops on the first sample with at least 35 mL in the glass. This threshold selects a frame for the photograph. The [task judge](../../workshop/volume.mjs) has its own criteria.
2. The exporter writes world-space vertices, normals, faces and material information to `.local/film/scene.bin` and `.local/film/scene.json`. The published capture used 203 meshes at 7.59 simulation seconds, with 35.04 mL in the receiver. Screen overlays and instanced objects are omitted.
3. [studio.py](studio.py) assigns optical materials, builds a studio around the table and renders `.local/film/pour-1800.jpg`. The last two arguments set width and sample count. For a quick draft, use `-- 860 8`. Rendering time and fine details can vary across builds. Inspect the output before replacing [the poster](../../film/pour.jpg).

A 47 mm lens at f/3.7 keeps the pour in focus. Large rectangular sources create broad reflections on painted surfaces. Narrow sources trace the glass edges. Glass and water have different indices of refraction, 1.45 and 1.333 respectively. The render uses AgX, 48 samples and Open Image Denoise. See the [texture credits](../../workshop/textures/README.md) and [robot notices](../../robots/NOTICE.md).

## Compare real-time views

[Drag across the same view](https://vegetabledogzy.github.io/robo-panda/compare/?lang=en) to inspect two revisions in place. This gallery uses the original 1152 × 812 browser captures from the [classic run](https://github.com/vegetabledogzy/robo-panda/actions/runs/49961597827) and the [daylight run](https://github.com/vegetabledogzy/robo-panda/actions/runs/50039513343). Both runs use the same camera and scripted motions. The graphics card and five-finger grasp use separate fixtures. The two pouring snapshots use the following recorded states.

| Camera | Simulation time | Classic | Daylight |
| --- | ---: | ---: | ---: |
| Oblique, pouring | 8.80 s | 75.67 mL | 75.67 mL |
| Side, stream stopped | 12.42 s | 125.68 mL | 125.68 mL |

These are two samples from a scripted demonstration. Equal volumes here verify that the two images show the same point in the pour. They do not establish physical accuracy or agent performance. The daylight job wrote the captures and passed its browser assertions just before reaching the combined time limit. [Subsequent checks](https://github.com/vegetabledogzy/robo-panda/actions/runs/50041486540) run the four suites independently.

To refresh the gallery, retrieve `practice-views-frames` from each corresponding run (earlier runs used `practice-views`). Copy `pour.jpg`, `side.jpg`, `repair.jpg` and `dex5.jpg` to `compare/`, appending `-classic` or `-daylight` to each stem. Check the logged simulation time and volume, update the run links here and in the viewer, then compare each pair at the same camera. Preserve the unedited files to keep the comparison reproducible.

Open [classic](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=pour&look=classic) and [daylight](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=pour) at the same viewport. Keep the default equipment and oblique camera, wait for the oak and ceramic textures to load, then reset both views.

| Inspection | Look for |
| --- | --- |
| Empty glass, oblique view | Can you locate the near rim against the table and see the coaster through the glass? |
| Flowing water, side view | Can you locate the waterline as the wrist comes upright? |
| Gripper crossing the worktop | Do contact shadows stay narrow and elevated shadows soften without sparkling? |
| Wrist and top cameras | Can you tell which finger is in front of the handle? Check this again with a three-finger hand. |

[daylight.mjs](../../workshop/daylight.mjs) shares light positions between the environment map and the procedural glass shader. The workshop worktop uses shadow-map depth to estimate how far the occluder is from the surface. The browser approximates refraction from the rendered background. It cannot reconstruct objects hidden from that camera. The renderer does not change contacts, friction, liquid transfer or grading.

The [practice workflow](../../.github/workflows/workshop.yml) saves paired 1440 × 850 views as `pour-classic.jpg` and `full.jpg` in the `practice-views-lighting` artifact. It also checks mobile controls and blind trials. The pair is for visual review. It provides no measure of physical accuracy.

## Film delivery

The [45-second edit](https://vegetabledogzy.github.io/robo-panda/film/?play=1) contains earlier practice footage and offline renders. At 0:14 the video shows a pre-grasped vessel and an older volume tolerance. The [current task](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=pour) begins with a free pitcher and asks for about half a glass. The web copy uses H.264 and stereo AAC at 1600 × 900 and 30 fps. The player provides [English](../../film/en.vtt) and [Chinese](../../film/zh.vtt) descriptions plus four chapter links. Keep the MP4 and time cues aligned when changing the edit. The README loads only the linked JPEG until a visitor opens the film.

After updating a release, run `node docs/film/check.mjs` from the project root. It checks local link targets, example task IDs, the front-page count and chapter times against both subtitle tracks. It cannot verify external hosts or judge visual quality.
