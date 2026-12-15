"""Export native MuJoCo layouts from the offline app and exercise the Panda TCPs."""
import argparse
import base64
import gzip
import hashlib
import json
import re
import shutil
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NAMES = ("stack", "swap", "cover", "tubes")
OUTPUT = ROOT / ".local" / "mjcf"


def export(full=False):
    html = (ROOT / "sim.html").read_bytes()
    m = re.search(rb'id="pack" type="application/octet-stream">([A-Za-z0-9+/=]+)<', html)
    if not m:
        raise ValueError("Missing dependency pack in sim.html")
    lock = json.loads((ROOT / "tools/assets.lock.json").read_text("utf-8"))
    raw = gzip.decompress(base64.b64decode(m[1], validate=True))
    pos = int.from_bytes(raw[:4], "little") + 4
    assets = OUTPUT / "assets"
    assets.mkdir(parents=True, exist_ok=True)
    seen = set()
    for name, n in json.loads(raw[4:pos]):
        if not isinstance(n, int) or n < 0 or pos+n > len(raw):
            raise ValueError("Invalid asset size")
        data = raw[pos:pos+n]
        pos += n
        if not name.startswith("assets/"):
            continue
        if not re.fullmatch(r"assets/[a-z0-9_]+\.(obj|stl)", name) or name in seen:
            raise ValueError("Bad mesh name")
        if hashlib.sha256(data).hexdigest() != lock[name]:
            raise ValueError("Mesh checksum mismatch for " + name)
        dest = OUTPUT / name
        if not dest.exists() or dest.read_bytes() != data:
            dest.write_bytes(data)
        seen.add(name)
    if len(seen) != 67 or pos != len(raw):
        raise ValueError("Incomplete asset archive")
    if full:
        proc = subprocess.run(["node", "tools/models.mjs", "--full"], cwd=ROOT,
                              capture_output=True, text=True, check=True)
        names = re.findall(r"^([a-z0-9-]+) [0-9]+ positions", proc.stdout, re.M)
        if len(set(names)) != 48 or not all((OUTPUT / (n+".xml")).is_file() for n in names):
            raise ValueError("Unexpected task manifest")
        print("Exported", len(names), "models and 67 verified meshes to", OUTPUT)
        return names
    for name in NAMES:
        shutil.copyfile(ROOT / "tools" / "models" / (name+".xml"), OUTPUT / (name+".xml"))
    print("Exported 4 models and 67 verified meshes to", OUTPUT)
    return NAMES


def simulate(name, gui):
    import mujoco as mj
    import numpy as np

    model = mj.MjModel.from_xml_path(str(OUTPUT / (name+".xml")))
    data = mj.MjData(model)
    mj.mj_resetDataKeyframe(model, data, model.key("home").id)
    mj.mj_forward(model, data)
    if model.nu != 8 or model.nmesh != 67 or model.nmocap < 2:
        raise RuntimeError("Unexpected model topology")
    target = int(model.body("LDRAG").mocapid[0])
    initial = data.mocap_pos[target].copy()
    origin = data.site("LTCP").xpos.copy()
    if np.linalg.norm(origin-[.066,-.306,.206]) > .003:
        raise RuntimeError("Bad start pose")
    # A small reversible move in free space. No real robot interfaces.
    def step(i):
        data.mocap_pos[target, 2] = initial[2] + .02*(1-np.cos(2*np.pi*i/1000))
        mj.mj_step(model, data)

    for i in range(1, 1001):
        step(i)
        if i == 500:
            dz = float(data.site("LTCP").xpos[2] - origin[2])
    if not (.035 < dz < .045 and np.isfinite(data.qpos).all()
            and np.linalg.norm(data.site("LTCP").xpos-origin) < .002):
        raise RuntimeError("TCP tracking failed")
    print(f"PASS {name:5s}  MuJoCo {mj.__version__}  TCP +{dz*1000:.1f} mm  {model.nu} actuators")
    if gui:
        import mujoco.viewer
        with mujoco.viewer.launch_passive(model, data) as viewer:
            viewer.cam.lookat[:] = [-.06, 0, .17]
            viewer.cam.distance = 1.45
            viewer.cam.azimuth = 180
            viewer.cam.elevation = -54
            viewer.opt.geomgroup[3] = 0
            i = 0
            while viewer.is_running():
                start = time.perf_counter()
                for _ in range(5):
                    i = (i + 1) % 1000
                    step(i)
                viewer.sync()
                time.sleep(max(0, 5*model.opt.timestep - (time.perf_counter()-start)))


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--full", action="store_true", help="Rebuild all standard layouts using Node.js 22+")
    p.add_argument("task", nargs="?", default="all")
    group = p.add_mutually_exclusive_group()
    group.add_argument("--export-only", action="store_true", help="No third party dependencies")
    group.add_argument("--viewer", action="store_true", help="View one scene interactively")
    args = p.parse_args()
    if args.viewer and args.task == "all":
        p.error("Choose a single task for --viewer")
    names = export(args.full)
    if args.task != "all" and args.task not in names:
        p.error("Unknown task. Use --full for the extended catalog.")
    if not args.export_only:
        for task in names if args.task == "all" else [args.task]:
            simulate(task, args.viewer)
