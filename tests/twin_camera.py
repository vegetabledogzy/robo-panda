"""Run with python3 -m unittest discover -s tests -p twin_camera.py."""
from pathlib import Path
import unittest
import subprocess
import tempfile
from time import sleep
from urllib.request import urlopen
from urllib.error import HTTPError
import sys

from twin.serve import world_from_camera


class CameraTest(unittest.TestCase):
    def test_landmarks(self):
        marks = dict(origin=[0, -.1, .82], positiveX=[0, .1, .82], positiveY=[.2, -.1, .82])
        self.assertEqual(world_from_camera(marks), [0, 1, 0, .1, 1, 0, 0, 0, 0, 0, -1, .82])
        with self.assertRaises(ValueError):
            world_from_camera(dict(marks, positiveY=[-.2, -.1, .82]))
        with self.assertRaises(ValueError):
            world_from_camera(dict(marks, positiveX=marks['origin']))

    def test_loopback(self):
        with tempfile.TemporaryDirectory() as folder:
            frame = Path(folder, 'frame.json')
            with subprocess.Popen([sys.executable, 'twin/serve.py', '--port', '0', '--frame', frame],
                                  stdout=subprocess.PIPE, text=True) as proc:
                try:
                    url = proc.stdout.readline().strip()
                    with urlopen(url, timeout=3) as response:
                        self.assertIn(b'app.mjs', response.read())
                    frame.write_bytes(b'{"timeMs":123}')
                    with urlopen(url+'frame.json', timeout=3) as response:
                        self.assertEqual(response.read(), frame.read_bytes())
                    sleep(1.05)
                    with self.assertRaises(HTTPError) as error:
                        urlopen(url+'frame.json', timeout=3)
                    self.assertEqual(error.exception.code, 503)
                    error.exception.close()
                finally:
                    proc.terminate()
