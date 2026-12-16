"""Only public control labels and RGB frames reach the page. Scoring stays here."""
import base64
import io
import json
import math
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path



def unit(x):
    if not math.isfinite(x) or abs(x) > 1:
        raise ValueError("Expected normalized input")
    return x


class Session:
    def __init__(self, env, spec, metric, goal, lang):
        self.env, self.spec, self.metric = env, spec, metric
        self.discrete = getattr(env, "discrete", False)
        self.grip = [-1] * len(env.arms)
        self.steps, self.reward, self.done = 0, 0., False
        self.success = None if metric == "return" else False
        self.view = env.views[0]
        self.events = []
        self.public = dict(goal=goal, arms=env.arms, axes=env.axes, views=env.views, lang=lang,
                           steps=spec.steps, discrete=self.discrete, drag=env.axes[:2] == ["X","Y"])

    def advance(self, event):
        # A finite impulse, followed by free settling. Latch each gripper independently.
        env, op = self.env, event["op"]
        arm = event.get("arm", 0)
        targets = range(len(env.arms)) if arm == "all" else [arm]
        cmd = [[0.] * len(env.axes) for _ in env.arms]
        pulse, count = 1, 1
        if op == "axis":
            index, value = event["i"], unit(event["value"])
            if env.axes[index] == "Grip":
                for i in targets:
                    self.grip[i] = value
                count = getattr(env, "grip_steps", 1)
            else:
                for i in targets:
                    cmd[i][index] = value
                pulse, count = getattr(env, "pulse", (1, 1))
        elif op == "drag" and self.public["drag"]:
            for i in targets:
                cmd[i][:2] = [unit(event["x"]), unit(event["y"])]
            pulse, count = getattr(env, "pulse", (1, 1))
        elif op == "settle" and not self.discrete:
            count = getattr(env, "settle_steps", 1)
        else:
            raise ValueError("Unknown control")
        for t in range(count):
            if t == pulse:
                cmd = [[0.] * len(env.axes) for _ in env.arms]
            if "Grip" in env.axes:
                for i, grip in enumerate(self.grip):
                    cmd[i][env.axes.index("Grip")] = grip
            step = env.step(cmd)
            self.reward += step.reward
            self.steps += 1
            if self.metric == "grasp":
                self.success = env.metadata["grasp"]
            elif self.metric == "final":
                self.success = step.success
            elif self.metric == "any":
                self.success = None if step.success is None else bool(step.success or self.success)
            if step.done or self.steps >= self.spec.steps:
                self.done = True
                break

    def process(self, event):
        op = event["op"]
        if not self.done:
            if op == "finish":
                self.done = True
            elif op == "view":
                self.view = self.env.views[self.env.views.index(event["view"])]
            elif op != "start":
                self.advance(event)
            self.events.append(dict(event, at=self.steps))
        response = dict(grip=self.grip, steps=self.steps, done=self.done)
        if op == "start":
            response["config"] = self.public
        if op != "finish":
            from PIL import Image
            buffer = io.BytesIO()
            Image.fromarray(self.env.render(self.view)).save(buffer, format="JPEG", quality=93)
            response["jpeg"] = base64.b64encode(buffer.getvalue()).decode()
        if self.done:
            response.update(success=self.success, reward=self.reward)
        return response


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def respond(self, code, kind, data):
        self.send_response(code)
        self.send_header("Content-Type", kind + "; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Frame-Options", "DENY")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/mark.svg":
            mark = Path(__file__).resolve().parents[1] / "media" / "mark.svg"
            return self.respond(200, "image/svg+xml", mark.read_bytes())
        assets = {"/": ("panel.html","text/html"), "/panel.js": ("panel.js","text/javascript")}
        if self.path not in assets:
            return self.send_error(404)
        path, kind = assets[self.path]
        self.respond(200, kind, Path(__file__).with_name(path).read_bytes())

    def do_POST(self):
        host = self.headers.get("Host", "")
        if (self.path != "/ui" or host.split(":")[0] not in ("127.0.0.1","localhost")
                or self.headers.get("Origin") != "http://" + host
                or self.headers.get_content_type() != "application/json"):
            return self.send_error(403)
        size = int(self.headers.get("Content-Length", 0))
        if not 0 < size <= 2048:
            return self.send_error(400)
        try:
            event = json.loads(self.rfile.read(size))
            data = json.dumps(self.server.session.process(event), allow_nan=False).encode()
        except Exception as exc:
            self.server.error = exc
            return self.respond(500, "text/plain", b"Simulation stopped. Check the terminal.")
        self.respond(200, "application/json", data)


class Server(HTTPServer):
    # Keep OpenGL renders on the creating thread. Bound speculative browser connections.
    timeout = .25
    error = None

    def get_request(self):
        sock, addr = super().get_request()
        sock.settimeout(1)
        return sock, addr
