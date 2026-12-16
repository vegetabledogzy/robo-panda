"""A tiny test endpoint. No model, solution, DOM or simulator state."""
import base64
import json
import struct
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Demo(BaseHTTPRequestHandler):
    def do_POST(self):
        packet = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        assert set(packet) == {"session","frame","width","height","png"}
        png = base64.b64decode(packet["png"])
        assert png.startswith(b"\x89PNG\r\n\x1a\n")
        assert struct.unpack(">II",png[16:24]) == (packet["width"],packet["height"]) == (1440,900)
        # Replace this sequence with your model. Keep histories separate by session.
        frame = packet["frame"]
        actions = [{"type":"drag","x":465,"y":450,"toX":495,"toY":480},
                   {"type":"wait","ms":300}, {"type":"done"}]
        response = json.dumps(actions[min(frame,2)]).encode()
        self.send_response(200)
        self.send_header("Content-Type","application/json")
        self.send_header("Content-Length",str(len(response)))
        self.end_headers()
        self.wfile.write(response)


if __name__=="__main__":
    with ThreadingHTTPServer(("127.0.0.1",8787), Demo) as server:
        print("PANDA_AGENT=http://127.0.0.1:8787/act",flush=True)
        server.serve_forever()
