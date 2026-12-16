# Practice robot models

The files under robots/source retain their upstream licenses. Source paths and Git blob IDs are recorded in robots/source/sources.json. Derived models in robots/urdf and robots/packs use these same third-party terms.

- Allegro Hand V3 by SimLab, via [allegro_hand_ros](https://github.com/simlabrobotics/allegro_hand_ros) and [MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie/tree/main/wonik_allegro). See [BSD terms](source/wonik_allegro/LICENSE).
- LEAP Hand via [dex-urdf](https://github.com/dexsuite/dex-urdf/tree/main/robots/hands/leap_hand) and [MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie/tree/main/leap_hand). See [DexSuite MIT terms](source/leap_hand/LICENSE.urdf) and [model MIT terms](source/leap_hand/LICENSE).
- UR5e via [MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie/tree/main/universal_robots_ur5e). See [ROS Industrial BSD terms](source/universal_robots_ur5e/LICENSE).

Modifications include reduced OBJ geometry on larger visual meshes, re-exported small OBJ meshes, portable URDF mesh references, expanded defaults, component namespaces, flange adapters, joint range intersections, posture targets and practice controllers. The simulation fixtures are project designs. The models do not imply manufacturer approval or validated hardware performance.
