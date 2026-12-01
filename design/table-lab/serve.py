"""Local preview, allowlisted prototype/assets only. No save API or directory listing."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote
import argparse, webbrowser

ROOT = Path(__file__).resolve().parents[2]
LAB = '/design/table-lab/'
class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)
    def log_message(self, *args):
        pass
    def do_GET(self):
        route = unquote(urlsplit(self.path).path)
        if route == '/':
            route = '/index.html'
        allowed = route in (LAB+'index.html', LAB+'table.css', LAB+'table.js', LAB+'art-manifest.js', LAB+'catalog.js', LAB+'release.css', LAB+'polish.css', '/ui/kit.js', '/ui/audio.js', '/ui/assets.js', LAB+'atlas54.css', '/next/content.js', '/next/narrative.js', '/next/engine.js', '/next/storage.js', '/next/legacy.js', '/index.html', '/game.html', '/legacy-game.html', '/website.css', '/website.js', '/content.js', '/engine.js', '/storage.js', '/client.js', '/client.css', '/ui/theme.css') or route.startswith('/assets/')
        p = (ROOT / route.lstrip('/')).resolve()
        inside = p.is_relative_to(ROOT)
        if route.startswith('/assets/'):
            inside = inside and p.is_relative_to(ROOT/'assets')
        if not allowed or not inside or not p.is_file():
            self.send_error(404)
            return
        self.path = route
        super().do_GET()
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        super().end_headers()

if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--port', type=int, default=18820)
    p.add_argument('--open', action='store_true')
    p.add_argument('--lan', action='store_true', help='Allow testing from the same Wi-Fi network')
    args = p.parse_args()
    server = ThreadingHTTPServer(('0.0.0.0' if args.lan else '127.0.0.1', args.port), Handler)
    url=f'http://127.0.0.1:{args.port}/'
    print(url, flush=True)
    if args.open:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
