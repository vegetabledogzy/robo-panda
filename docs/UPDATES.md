# Project updates

[Try a task](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&set=) · [Evaluation protocol](../workshop/README.md#visual-1) · [Commit history](https://github.com/vegetabledogzy/robo-panda/commits/main/)

## December 17, 2026 · Four practice replays

[Play the replays](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en#watch) at half, normal or double speed. Inspect a pipette drop, a stopped rotor, a probe at a corner and the keys after their digits disappear. The practice scenes use the same updated fixtures. [Reproduce the camera cuts and verify all 247 inputs](../tools/reels/)

## December 17, 2026 · A shorter main set

[Practice 5.5](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en) keeps 20 tasks and adds eight. It separates pouring by eye from metered dispensing, tests recall after labels disappear, and requires measurements before fault isolation. [See all eight](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&pool=challenge) and their [scoring rules](../workshop/README.md#challenges).

Random draws and the default workshop runner now use 28 tasks. Explicit packs retain their IDs. For previous selections use [the legacy set](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&set=legacy). Report the revision and selection when comparing results.

## December 17, 2026 · Illustrated task library

[Browse the original 107 tasks](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&set=legacy). Select a picture to read the goal. These [Blender illustrations](../tools/gallery/) show the action. Layouts, hardware and framing can differ in the simulation. Only the catalog and home page request the task images. The [film cover](film/) uses a warm studio backdrop. The pages and workshop controls now use charcoal and burnt orange. The pitcher handle is graphite. Colors that identify task targets retain their meaning.

## December 17, 2026 · Worktop materials

Oak and machined surfaces start with a small copy of their color map. A matte finish limits the overhead glare on the oak. This affects practice and blind images. Use the same commit when comparing screenshots or agent runs. Camera poses, physics and scoring are unchanged.

## December 17, 2026 · Light and transparent materials

[Inspect the four pairs of WebGL frames](https://vegetabledogzy.github.io/robo-panda/compare/?lang=en). The browser practice view now uses a broad, warm key light and a cooler secondary light. Glass and water reflect the same light sources as the rest of the workshop. The worktop receives softer shadows with increasing distance from the object. Try [the current view](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=pour) and [the previous look](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=pour&look=classic) at the same window size.

The [project film](https://vegetabledogzy.github.io/robo-panda/film/?play=1) links four chapters to playable scenes. Its [cover](film/) comes from the simulation at 7.59 s with the camera and materials set in Blender. The blind routes retain their prior lighting. The score, camera controls and physical parameters are unchanged by this update.

## December 2026 · Task controls

- [Reset a trial](https://github.com/vegetabledogzy/robo-panda/commit/83ff40a7eb04eabf7d952d78ac777815e9393430) restores the current layout and keeps the equipment and previous submissions. Reset counts are recorded separately. The browser and agent share this control.
- [Choose the hand before pouring](https://github.com/vegetabledogzy/robo-panda/commit/28714b0f6bb429c5feded9ca8333bd8b9795d20f). The pitcher starts on the worktop. In [six pouring tasks](https://vegetabledogzy.github.io/robo-panda/workshop/service/desktop.html?mode=pour&lang=en&blind=0) the operator grasps the pitcher, lifts it and estimates the level. The [judge](../workshop/volume.mjs) uses a target band. For example, a request for half a glass accepts 40–60% of the usable height in the tapered glass. It also checks lift, spillage, tilt and whether the stream has stopped.

## Experimental work

[Multi-view reconstruction](https://github.com/vegetabledogzy/robo-panda/tree/ae9998e36b66220210153135a97c278d98107dc4/twin) is developed on [dev/digital-twin](https://github.com/vegetabledogzy/robo-panda/tree/dev/digital-twin). The main task library does not depend on it. A cleaner-looking point cloud alone cannot establish better geometry. Compare depth residuals, missing surface area and pose drift on the same calibrated captures before reporting improvements.

## What to check next

| Question | Comparison to publish |
| --- | --- |
| Is the water level easier to read? | Fix the hand, camera and viewport. Capture the same fill heights under both lighting settings. Measure the error in estimated height, including near the rim. |
| Do materials still read well in motion? | Replay the same wrist motion over oak and metal. Check rim shimmer, finger occlusion and contact shadows. Report median and 95th percentile frame times with the browser and GPU. |
| Does a different hand change the outcome? | Hold the task list, controller and budget fixed. Report successes, spills, drops and resets for each hand. Separate simulation results from any physical measurements. |

For each iteration, put the date, a runnable example, evidence and any protocol change here. Keep the three most recent user-facing entries on the [front page](../README.md). Run [the page checks](film/check.mjs) with `node docs/film/check.mjs`. Keep research previews separate from released behavior. If a change affects observations or grading, identify the protocol and revision before comparing results.
