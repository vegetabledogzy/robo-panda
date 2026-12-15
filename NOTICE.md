# robo-panda

Copyright 2026 Panda Dojo contributors. The project is now named robo-panda. Original code and documentation are licensed under the [Apache License, Version 2.0](LICENSE). Retain applicable notices and mark modified files when redistributing changes. Third-party components remain under their own licenses.

## Extra 01

Extra uses three Google Scanned Objects models, © 2020 Google LLC, from Kubric. The original materials identify CC BY 4.0. The Kubric packages identify CC BY-SA 4.0. Our adapted models, textures and desk preview are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). See [source archives and modifications](extra/README.md#scans-and-credits). The core 48-task simulator does not load these assets.

## Third-party components

- MuJoCo 3.3.8, Google DeepMind, distributed as the WebAssembly module in [mujoco-js 0.0.7](https://www.npmjs.com/package/mujoco-js/v/0.0.7). See [Apache 2.0](licenses/Apache-2.0.txt).
- Meshes and original Panda MJCF from [Google DeepMind MuJoCo Menagerie, franka_emika_panda](https://github.com/google-deepmind/mujoco_menagerie/tree/main/franka_emika_panda), [Apache 2.0](licenses/Apache-2.0.txt). Mesh files are unchanged. The derived MJCF duplicates and repositions the arms, changes reference poses and contact settings, adds finger actuation, compliant welds, mocap targets, tool sites, task geometry and an initial keyframe for native use.
- [Three.js 0.151.3](https://www.npmjs.com/package/three/v/0.151.3), Copyright 2010–2023 Three.js authors, [MIT](licenses/three-MIT.txt).

robo-panda independently implements a set of manipulation objectives inspired by RoboDojo, LIBERO and robosuite, and includes twelve local tasks, six of which reuse existing task templates. No official benchmark code, training data, recorded demonstrations or evaluation splits are bundled. See [source map](docs/SOURCES.md) for scope and references. Scores are specific to this implementation.
