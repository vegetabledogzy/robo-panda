# Practice robot models

The files under robots/source retain their upstream licenses. Source paths and Git blob IDs are recorded in robots/source/sources.json. Derived models in robots/urdf and robots/packs use these same third-party terms.

- Allegro Hand V3 by SimLab, via [allegro_hand_ros](https://github.com/simlabrobotics/allegro_hand_ros) and [MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie/tree/main/wonik_allegro). See [BSD terms](source/wonik_allegro/LICENSE).
- LEAP Hand via [dex-urdf](https://github.com/dexsuite/dex-urdf/tree/main/robots/hands/leap_hand) and [MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie/tree/main/leap_hand). See [DexSuite MIT terms](source/leap_hand/LICENSE.urdf) and [model MIT terms](source/leap_hand/LICENSE).
- UR5e via [MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie/tree/main/universal_robots_ur5e). See [ROS Industrial BSD terms](source/universal_robots_ur5e/LICENSE).

Modifications include reduced OBJ geometry on larger visual meshes, re-exported small OBJ meshes, portable URDF mesh references, expanded defaults, component namespaces, flange adapters, joint range intersections, posture targets and practice controllers. The simulation fixtures are project designs. The models do not imply manufacturer approval or validated hardware performance.

### Unitree Dex3-1 and Dex5-1

Left and right URDFs and STL meshes from [unitreerobotics/unitree_ros, revision 42af079](https://github.com/unitreerobotics/unitree_ros/tree/42af0795621533717003885bdcbe1c88266a1ce4/robots/dexterous_hand_description). The repository includes the upstream BSD 3-Clause notices for [Dex3-1](source/unitree_dex3_1/LICENSE) and [Dex5-1](source/unitree_dex5_1/LICENSE). File origins and original blob hashes are in [sources.json](source/sources.json).

The original URDF text is retained under source. The local copies under urdf use relative paths to the reduced meshes. To rebuild the meshes from the pinned checkout, run `blender -b --factory-startup --python robots/reduce_unitree.py -- /path/to/robots/dexterous_hand_description robots/source` with Blender 5.3. Then run `npm run build:robots`. The two Dex5-1 Link_13 thumb meshes were voxel-remeshed at 0.25 mm before reduction to remove overlapping shells. The runtime uses project-generated MJCF, convex collision approximations, custom mounts, material colors, control gains and posture presets. The source Dex5-1 right hand lists zero effort for 16 joints. The simulator assumes 0.45 N·m on those axes. No hardware validation or manufacturer endorsement is implied.
