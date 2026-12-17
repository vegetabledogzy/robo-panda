"""Fetch the optional Elephant Robotics F100 data into the ignored local asset cache."""
from hashlib import sha1
from pathlib import Path
from urllib.request import urlopen

REV = "03e6f94e522c84ee8a07e8c08c0860b976169717"
BASE = ("https://raw.githubusercontent.com/elephantrobotics/mycobot_ros2/"
        + REV + "/mycobot_description/urdf/mycobot_pro_450/")
DIRECTORY = Path(__file__).resolve().parents[1] / ".local/f100"
OBJECTS = {
    "collision_exact/mygripper_f100_connection_exact.stl": "59e3b50e4d7b2640b70217edbc74e0e6a492c33e",
    "collision_exact/pro_gripper_base_exact.stl": "4f55a90b226137fdfc42726e4b2dcda4076820eb",
    "collision_exact/pro_gripper_left1_exact.stl": "51e2380d459518ed622c19e46f2bb7a1809e94a4",
    "collision_exact/pro_gripper_left2_exact.stl": "0765ff47212e7ab4b0e9ad5a6bb1de96bb0e8412",
    "collision_exact/pro_gripper_left3_exact.stl": "6e33ce2baef83cb3f26eb1ddb0d074fd6e8754ab",
    "collision_exact/pro_gripper_right1_exact.stl": "ca08feec1e3245dff977c37fdad20380a6960967",
    "collision_exact/pro_gripper_right2_exact.stl": "c84fa0c5967bc7311cb4dd5b30ae9b6d7e39403e",
    "collision_exact/pro_gripper_right3_exact.stl": "e811eb39c4e1b163a576a7a7cfede9c258e46b52",
    "mycobot_pro_450_force_gripper.urdf": "5b98f7f149615e1e481534d446223c02ad7b420f",
}


def matches(content, digest):
    return sha1(f"blob {len(content)}\0".encode() + content).hexdigest() == digest


def main():
    DIRECTORY.mkdir(parents=True, exist_ok=True)
    for source, digest in OBJECTS.items():
        path = DIRECTORY / ("source.urdf" if source.endswith(".urdf") else Path(source).name)
        if path.is_file() and matches(path.read_bytes(), digest):
            continue
        with urlopen(BASE + source, timeout=60) as reply:
            content = reply.read()
        if not matches(content, digest):
            raise ValueError(f"Git object mismatch for {source}")
        pending = path.with_suffix(".tmp")
        pending.write_bytes(content)
        pending.replace(path)
    print(DIRECTORY)


if __name__ == "__main__":
    main()
