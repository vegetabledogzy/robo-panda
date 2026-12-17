"""Local-only frame sink. Run from repo root, then visit /tools/reels/."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import re

PORT = 8624
class Export(SimpleHTTPRequestHandler):
    def do_POST(self):
        match = re.fullmatch(r'/frames/(proof|video)/(pipette|jam|probe|recall)/([0-9]{1,4})', self.path)
        if not match or self.headers.get('Origin') != f'http://127.0.0.1:{PORT}':
            return self.send_error(403)
        n = int(self.headers.get('Content-Length', '0'))
        if not 0 < n < 3500000 or self.headers.get('Content-Type') != 'image/jpeg':
            return self.send_error(400)
        mode, name, frame = match.groups()
        path = Path('.local/takes') / mode / name
        path.mkdir(parents=True,exist_ok=True)
        content = self.rfile.read(n)
        if not content.startswith(b'\xff\xd8') or not content.endswith(b'\xff\xd9'):
            return self.send_error(400)
        (path / f'{int(frame):04d}.jpg').write_bytes(content)
        self.send_response(204)
        self.end_headers()

if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', PORT),Export).serve_forever()
