"""JAKA Lumi sensors-v3 visuals and kinematics. All 3-D coordinates are in metres."""
import base64
import gzip
from pathlib import Path
import xml.etree.ElementTree as ET

import cv2
import numpy as np


def encoded(data):
    return base64.b64encode(data).decode("ascii")


def transform(xyz=(0, 0, 0), rpy=(0, 0, 0)):
    m = np.eye(4)
    m[:3, 3] = xyz
    # Fixed-axis XYZ in both the URDF and the recorded SDK poses.
    for axis, angle in zip(np.eye(3), rpy):
        m[:3, :3] = cv2.Rodrigues(axis * angle)[0] @ m[:3, :3]
    return m


def vector(element, attr, default="0 0 0"):
    a = np.fromstring(element.get(attr, default), sep=" ")
    if a.shape != (3,) or not np.isfinite(a).all():
        raise ValueError(f"Invalid URDF {attr}")
    return a


def origin(element):
    o = element.find("origin")
    return np.eye(4) if o is None else transform(vector(o, "xyz"), vector(o, "rpy"))


def visual_vertices(urdf, visual):
    mesh = visual.find("geometry/mesh")
    name = mesh.get("filename")
    prefix = "package://JAKA-Lumi-sensors-v3/meshes/"
    if not name.startswith(prefix) or Path(name).name != name[len(prefix):]:
        raise ValueError(f"Expected a Lumi package mesh, got {name}")
    path = urdf.parents[1] / "meshes" / Path(name).name
    return stl_vertices(path, visual)


def stl_vertices(path, visual):
    # Binary STL. Store the vertices only. The browser computes flat normals once.
    with path.open("rb") as src:
        src.seek(80)
        count = int.from_bytes(src.read(4), "little")
        if count < 1 or path.stat().st_size != 84 + 50 * count:
            raise ValueError(f"Invalid binary STL {path}")
        triangles = np.fromfile(src, dtype="<3f4,(3,3)<f4,<u2", count=count)
    xyz = triangles["f1"].reshape(-1, 3) * vector(visual.find("geometry/mesh"), "scale", "1 1 1")
    m = origin(visual)
    return (xyz @ m[:3, :3].T + m[:3, 3]).astype("<f4")


# SDK +X faces forward (-Y of link_2), +Y is left. The shoulder is 187 mm
# from the SDK base and 104+156 mm from link_2. Their Z separation is 69 mm.
SDK_FROM_LINK2 = transform([0, .073, -.069], [0, 0, np.pi / 2])
WORLD_FROM_ROOT = transform([0, 0, .2916], [0, 0, np.pi / 2])


class F100:
    """Local Elephant Robotics geometry, with an estimated JAKA mounting transform."""

    def __init__(self):
        folder = Path(__file__).resolve().parents[1] / ".local/f100"
        if not (folder / "source.urdf").exists():
            raise FileNotFoundError("Install the F100 assets with python3 twin/fetch_f100.py")
        root = ET.parse(folder / "source.urdf").getroot()
        self.parts = {}
        for link in root.findall("link"):
            name = link.get("name")
            if name.startswith("gripper_"):
                mesh = "mygripper_f100_connection" if name == "gripper_connection" else "pro_" + name
                self.parts[name] = (folder / (mesh + "_exact.stl"), link.find("visual"))
        self.chain = []
        for joint in root.findall("joint"):
            parent = joint.find("parent").get("link")
            if parent not in self.parts:
                continue
            child = joint.find("child").get("link")
            mimic = joint.find("mimic")
            mult = 1 if mimic is None else float(mimic.get("multiplier"))
            axis = (vector(joint.find("axis"), "xyz") * mult
                    if joint.get("type") == "revolute" else np.zeros(3))
            self.chain.append((parent, child, origin(joint), axis))
        # Fitted to the recorded 10, 50 and 100 opening RGB-D observations in
        # the SDK flange frame. Rotation vector in radians, not an SDK tool offset.
        self.mount = transform([.003324, -.000007, .002002])
        self.mount[:3, :3] = cv2.Rodrigues(np.array([.078259, .079802, 3.067643]))[0]

    def attach(self, links, opening):
        if opening is not None and not 0 <= opening <= 100:
            raise ValueError("F100 opening estimate must be in [0, 100]")
        # A null estimate hides movable parts in the viewer. Only the fixed
        # connector and housing can be positioned from the arm alone.
        angle = np.interp(opening if opening is not None else 0, [10, 50, 100], [.12, .50, .96])
        links["gripper_connection"] = links["link_at"] @ self.mount
        for parent, child, fixed, axis in self.chain:
            m = links[parent] @ fixed
            m[:3, :3] = m[:3, :3] @ cv2.Rodrigues(axis * angle)[0]
            links[child] = m


class Model:
    def __init__(self, urdf=None):
        if urdf is None:
            folder = Path.home() / "robot/JAKA/JAKA_Lumi"
            matches = list(folder.glob("*/JAKA-Lumi-sensors-v3/urdf/JAKA-Lumi-sensors-v3.urdf"))
            if len(matches) != 1:
                raise ValueError("Specify the local JAKA-Lumi-sensors-v3.urdf with --urdf")
            urdf = matches[0]
        self.path = Path(urdf).resolve()
        self.root = ET.parse(self.path).getroot()
        self.gripper = F100()
        self.joints = []
        pending = list(self.root.findall("joint"))
        links = {"base_link"}
        while pending:
            joint = next((j for j in pending if j.find("parent").get("link") in links), None)
            if joint is None:
                raise ValueError("Disconnected Lumi URDF")
            pending.remove(joint)
            parent = joint.find("parent").get("link")
            child = joint.find("child").get("link")
            links.add(child)
            kind = joint.get("type")
            axis = vector(joint.find("axis"), "xyz") if kind != "fixed" else None
            self.joints.append((joint.get("name"), parent, child, origin(joint), kind, axis))
        if not {"link_2", "link_at", "Camera2_Link", "Camera3_Link"} <= links:
            raise ValueError("Expected JAKA Lumi sensors-v3 links")

    def meshes(self):
        def pack(vertices):
            return encoded(gzip.compress(vertices.tobytes(), compresslevel=3, mtime=0))

        meshes = {link.get("name"): pack(visual_vertices(self.path, link.find("visual")))
                  for link in self.root.findall("link")}
        meshes.update({name: pack(stl_vertices(path, visual))
                       for name, (path, visual) in self.gripper.parts.items()})
        return meshes

    def forward(self, joints, axes):
        """Map SDK radians and external mm/deg readings into the sensors-v3 chain."""
        q = np.asarray(joints, dtype=float)
        ext = np.asarray(axes, dtype=float)
        if q.shape != (6,) or ext.shape != (4,) or not np.isfinite(np.r_[q, ext]).all():
            raise ValueError("Expected six joint and four external axis readings")
        values = dict(zip(("l_1", "l_2", "l_3", "l_4"), [ext[0]/1000, *np.radians(ext[1:])]))
        # The sensors-v3 fifth joint rotates about the opposite axis to miniCobo.
        values.update({f"l_a{i}": v for i, v in enumerate(q * [1, 1, 1, 1, -1, 1], 1)})
        links = {"base_link": WORLD_FROM_ROOT}
        for name, parent, child, fixed, kind, axis in self.joints:
            m = links[parent] @ fixed
            if name in values:
                if kind == "prismatic":
                    m[:3, 3] += m[:3, :3] @ (axis * values[name])
                elif kind == "revolute":
                    m[:3, :3] = m[:3, :3] @ cv2.Rodrigues(axis * values[name])[0]
                else:
                    raise ValueError(f"Unexpected joint type for {name}")
            links[child] = m
        sdk = links["link_2"] @ np.linalg.inv(SDK_FROM_LINK2)
        return links, sdk


def pose_frame(model, joints, axes, pose, opening, pads):
    links, sdk = model.forward(joints, axes)
    model.gripper.attach(links, opening)
    flange = np.linalg.inv(sdk) @ links["link_at"]
    data = dict(links={n: m.ravel().tolist() for n, m in links.items()}, sdk=sdk.ravel().tolist(),
                joints=np.degrees(joints).tolist(), axes=list(axes), opening=opening)
    if pose is not None:
        pose = np.asarray(pose, dtype=float)
        if pose.shape != (6,) or not np.isfinite(pose).all():
            raise ValueError("Invalid flange pose")
        measured = transform(pose[:3]/1000, pose[3:])
        data.update(xyz=pose[:3].tolist(), rpy=pose[3:].tolist(), error=float(np.linalg.norm(
            measured[:3, 3] - flange[:3, 3]) * 1000))
    if opening is not None:
        # Only three visual samples exist. Never extrapolate a closed gap.
        grid = sorted(map(int, pads))
        samples = np.array([pads[str(k)] for k in grid]).reshape(len(grid), 6)
        data["pads"] = np.array([np.interp(opening, grid, col)
                                 for col in samples.T]).reshape(2, 3).tolist()
    return data
