"""Serve the page that draws the textures, and write what it sends as WebP files in this folder.

Run `just textures`, open http://localhost:8125/tex/bake.html and wait for "Done". Then run `just stamp`.
Needs cwebp (brew install webp).
"""
import functools, http.server, pathlib, re, subprocess, tempfile, urllib.parse

here = pathlib.Path(__file__).parent


class Bake(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        q = {k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query).items()}
        name, w, h, n = q["name"], int(q["w"]), int(q["h"]), int(q["n"])
        data = self.rfile.read(int(self.headers["content-length"]))
        if not re.fullmatch(r"[a-z]+\d*", name) or n not in (1, 3) or len(data) != w * h * n:
            return self.send_error(400)
        with tempfile.NamedTemporaryFile(suffix=".pnm") as f:
            f.write(b"P%d\n%d %d\n255\n" % (6 if n == 3 else 5, w, h) + data)
            f.flush()
            subprocess.run(["cwebp", "-quiet", "-m", "6", "-q", "78" if n == 3 else "72", *(["-sharp_yuv"] if n == 3 else []), f.name, "-o", here / f"{name}.webp"], check=True)
        self.send_response(204)
        self.end_headers()


http.server.ThreadingHTTPServer(("127.0.0.1", 8125), functools.partial(Bake, directory=here.parent)).serve_forever()
