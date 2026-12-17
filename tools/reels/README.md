# Agent practice replays

[Watch the four takes](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en#watch) · [Inspect the input logs](../../media/agent/takes/)

An agent operated the English workshop practice UI with the default Panda setup on December 17, 2026. A local click listener recorded the displayed button, the simulation tick, the measured tool position in mm and the score immediately before each action. Each log includes the layout seed and the readings at submission. The agent knew the tasks and layouts. These four scores describe this practice session only.

| Take | Inputs including submission | Reading at submission | Frames at 25 fps |
| --- | ---: | --- | ---: |
| [Pipetting](../../media/agent/takes/pipette.json) | 95 | A1, B2 and A3 hold 10, 20 and 30 μL. The tip is empty. | 947 |
| [Jam](../../media/agent/takes/jam.json) | 48 | Interlock phase 4, restarted | 654 |
| [Probe](../../media/agent/takes/probe.json) | 36 | Peak deviation 2.804 mm | 466 |
| [Recall](../../media/agent/takes/recall.json) | 68 | Five correct presses after hiding the digits | 767 |

These videos show a new render of the simulator trajectories. The player requests one silent H.264 stream per take. It selects 960 × 540 for screens up to 640 CSS pixels wide or browsers reporting data saver mode. Other devices get 1600 × 900. Both editions use the same frames. The overhead and macro cameras, lighting and instrument readouts are specific to this edit. The interactive scenes share the fixture models. The volume and droplet graphics visualize the simulator's metering events.

## Verify or render again

Run from the repository root with Node 22 or later.

```sh
node tools/reels/check.mjs
python3 tools/reels/serve.py
```

The check replays inputs with the workshop controller at the original 500 Hz simulation ticks. It checks each pre-click score, the measured position within 0.002 mm per axis, and the final readings. The recorded positions never drive the arm.

Open [the local exporter](http://127.0.0.1:8624/tools/reels/) in a WebGL browser. **Check shots** exports representative frames. **Render takes** writes the complete sequences to `.local/takes/video/`. The timeline shortens the lead-in and selected waits. Every command still reaches the simulation. The counter and readings follow the latest applied input. After **Complete**, stop the server and run the following command with FFmpeg and ffprobe installed.

```sh
sh tools/reels/encode.sh
```

For a single take, append `?ids=probe` to the exporter URL and pass `probe` to the shell script. Encoding checks the frame count, places MP4 metadata at the front and extracts the poster and thumbnail from the same render. Pixel values and fonts can vary with the GPU and operating system.
