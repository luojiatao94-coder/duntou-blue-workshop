"""Run the desktop dye workshop on a local Python HTTP server."""

import argparse
import hashlib
import json
import re
import sys
from http.cookies import CookieError, SimpleCookie
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
from uuid import uuid4
from workshop import BLUE_STEPS, SETUP, StateConflict, WorkshopStore


ROOT = Path(__file__).resolve().parent
DYE_API = "/api/dye"
WORKSHOP_API = "/api/workshop"
VERSION_API = "/api/site-version"
SESSION_COOKIE = "duntou_cloth"
FILES = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/style.css": ("style.css", "text/css; charset=utf-8"),
    "/app.js": ("app.js", "text/javascript; charset=utf-8"),
    "/lift-gesture.js": ("lift-gesture.js", "text/javascript; charset=utf-8"),
    "/process-gestures.js": ("process-gestures.js", "text/javascript; charset=utf-8"),
    "/opening.js": ("opening.js", "text/javascript; charset=utf-8"),
    "/motifs.js": ("motifs.js", "text/javascript; charset=utf-8"),
    "/pattern.js": ("pattern.js", "text/javascript; charset=utf-8"),
    "/scene.js": ("scene.js", "text/javascript; charset=utf-8"),
    "/textile.js": ("textile.js", "text/javascript; charset=utf-8"),
    "/workshop-art.js": ("workshop-art.js", "text/javascript; charset=utf-8"),
    "/studio.js": ("studio.js", "text/javascript; charset=utf-8"),
    "/knowledge.js": ("knowledge.js", "text/javascript; charset=utf-8"),
    "/knowledge-cards.js": ("knowledge-cards.js", "text/javascript; charset=utf-8"),
    "/assets/knowledge-pouch.png": ("assets/knowledge-pouch.png", "image/png"),
    "/assets/knowledge-bookmark.jpg": ("assets/knowledge-bookmark.jpg", "image/jpeg"),
    "/assets/dye-vat-reference.jpg": ("assets/dye-vat-reference.jpg", "image/jpeg"),
    "/assets/undyed-cloth.jpg": ("assets/undyed-cloth.jpg", "image/jpeg"),
    "/assets/cloth-grain.jpg": ("assets/cloth-grain.jpg", "image/jpeg"),
    "/assets/workshop-mark.png": ("assets/workshop-mark.png", "image/png"),
    "/assets/yard.jpg": ("assets/yard.jpg", "image/jpeg"),
    "/assets/yard-illustration.jpg": ("assets/yard-illustration.jpg", "image/jpeg"),
    "/assets/drying-reference.jpg": ("assets/drying-reference.jpg", "image/jpeg"),
    "/assets/loom-reference.jpg": ("assets/loom-reference.jpg", "image/jpeg"),
    "/assets/studio/tote.png": ("assets/studio/tote.png", "image/png"),
    "/assets/studio/notebook.jpg": ("assets/studio/notebook.jpg", "image/jpeg"),
    "/assets/studio/fan.jpg": ("assets/studio/fan.jpg", "image/jpeg"),
    "/assets/studio/folding.jpg": ("assets/studio/folding.jpg", "image/jpeg"),
    "/assets/studio/bookmark.jpg": ("assets/studio/bookmark.jpg", "image/jpeg"),
    "/assets/studio/shoulder.jpg": ("assets/studio/shoulder.jpg", "image/jpeg"),
    "/assets/studio/drawstring.jpg": ("assets/studio/drawstring.jpg", "image/jpeg"),
    "/assets/studio/bow.jpg": ("assets/studio/bow.jpg", "image/jpeg"),
}
for filename in (
    "motion/motion.css",
    "motion/motion.js",
    "moments/moments.js",
    "moments/lib.js",
    "moments/picture-develops/moment.css",
    "moments/picture-develops/moment.js",
):
    path = f"assets/{filename}"
    media_type = "text/css" if filename.endswith(".css") else "text/javascript"
    FILES[f"/{path}"] = (path, f"{media_type}; charset=utf-8")

for filename, media_type in (
    ("vision_bundle.mjs", "text/javascript; charset=utf-8"),
    ("wasm/vision_wasm_internal.js", "text/javascript; charset=utf-8"),
    ("wasm/vision_wasm_internal.wasm", "application/wasm"),
    ("wasm/vision_wasm_nosimd_internal.js", "text/javascript; charset=utf-8"),
    ("wasm/vision_wasm_nosimd_internal.wasm", "application/wasm"),
    ("hand_landmarker.task", "application/octet-stream"),
    ("LICENSE", "text/plain; charset=utf-8"),
):
    path = f"assets/hand-tracking/{filename}"
    FILES[f"/{path}"] = (path, media_type)


def source_stamp(paths):
    stamp = []
    for path in paths:
        try:
            stat = path.stat()
            stamp.append((path.name, stat.st_mtime_ns, stat.st_size))
        except FileNotFoundError:
            stamp.append((path.name, 0, 0))
    return tuple(stamp)


ASSETS = tuple(sorted({ROOT / filename for filename, _ in FILES.values()}))
BACKEND = (ROOT / "server.py", ROOT / "workshop.py")
BOOT_ID = uuid4().hex
BOOT_BACKEND = source_stamp(BACKEND)


def site_version():
    source = repr((BOOT_ID, source_stamp(ASSETS))).encode("utf-8")
    return hashlib.sha256(source).hexdigest()[:20]


class WorkshopHandler(BaseHTTPRequestHandler):
    def log_request(self, code="-", size="-"):
        if urlsplit(self.path).path != VERSION_API:
            super().log_request(code, size)

    def _send(self, status, body, content_type, *, head=False, session=None):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if session:
            self.send_header(
                "Set-Cookie", f"{SESSION_COOKIE}={session}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000"
            )
        self.end_headers()
        if not head:
            self.wfile.write(body)

    def _json(self, status, value, *, head=False, session=None):
        body = json.dumps(value, ensure_ascii=False).encode("utf-8")
        self._send(status, body, "application/json; charset=utf-8", head=head, session=session)

    def _session(self):
        try:
            cookie = SimpleCookie(self.headers.get("Cookie", "")).get(SESSION_COOKIE)
        except CookieError:
            return None
        if cookie and re.fullmatch(r"[0-9a-f]{48}", cookie.value):
            return cookie.value
        return None

    def _read(self, *, head=False):
        path = urlsplit(self.path).path
        if path == VERSION_API:
            watched = getattr(self.server, "watched", False)
            if watched and source_stamp(BACKEND) != BOOT_BACKEND:
                self._json(HTTPStatus.SERVICE_UNAVAILABLE, {"updating": True}, head=head)
            else:
                self._json(HTTPStatus.OK, {"site": "duntou-blue", "version": site_version(), "watched": watched}, head=head)
            return
        if path == WORKSHOP_API:
            session = self._session()
            visitor, state = self.server.workshop.read(session)
            self._json(HTTPStatus.OK, state, head=head, session=visitor if visitor != session else None)
            return
        if path == DYE_API:
            self._json(HTTPStatus.OK, SETUP, head=head)
            return
        item = FILES.get(path)
        if item is None:
            self._json(HTTPStatus.NOT_FOUND, {"error": "页面不存在。"}, head=head)
            return
        filename, content_type = item
        if filename == "index.html":
            marker = f'<meta name="workshop-version" content="{site_version()}">'.encode("utf-8")
            body = (ROOT / filename).read_bytes().replace(b'<meta name="workshop-version" content="">', marker, 1)
        else:
            body = (ROOT / filename).read_bytes()
        self._send(HTTPStatus.OK, body, content_type, head=head)

    def do_GET(self):
        self._read()

    def do_HEAD(self):
        self._read(head=True)

    def do_POST(self):
        path = urlsplit(self.path).path
        if path not in (DYE_API, WORKSHOP_API):
            self._json(HTTPStatus.NOT_FOUND, {"error": "接口不存在。"})
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            limit = 8192 if path == WORKSHOP_API else 256
            if self.headers.get_content_type() != "application/json" or not 0 < size <= limit:
                raise ValueError
            payload = json.loads(self.rfile.read(size))
            if not isinstance(payload, dict):
                raise ValueError
            if path == WORKSHOP_API:
                state = self.server.workshop.change(self._session(), payload)
                self._json(HTTPStatus.OK, state)
                return
            dips = payload["completedDips"]
            if type(dips) is not int or not 0 <= dips < len(BLUE_STEPS):
                raise ValueError
        except StateConflict as error:
            self._json(HTTPStatus.CONFLICT, {"error": str(error), "state": error.snapshot})
            return
        except (ValueError, KeyError, TypeError):
            self._json(HTTPStatus.BAD_REQUEST, {"error": "操作数据无效，请刷新后重试。"})
            return
        self._json(HTTPStatus.OK, {"completedDips": dips + 1, "blue": BLUE_STEPS[dips]})


class WorkshopServer(ThreadingHTTPServer):
    daemon_threads = False


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--data", type=Path, default=ROOT / ".workshop.sqlite3")
    parser.add_argument("--watch-stdin", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    with WorkshopServer(("127.0.0.1", args.port), WorkshopHandler) as server:
        server.workshop = WorkshopStore(args.data)
        server.watched = args.watch_stdin
        if args.watch_stdin:
            def stop_on_pipe_close():
                sys.stdin.read(1)
                server.shutdown()

            Thread(target=stop_on_pipe_close, daemon=True).start()
        print(f"Duntou Blue workshop: http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
