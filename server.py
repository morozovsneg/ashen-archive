"""Local static-game launcher. No account, database, telemetry or external API."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse
import argparse,json,os,socket,sys,threading,time,webbrowser

ROOT=Path(sys.executable).resolve().parent if getattr(sys,'frozen',False) else Path(__file__).resolve().parent
LAST_ACTIVITY=time.monotonic()
def local_addresses():
    addresses=set()
    try:
        for item in socket.getaddrinfo(socket.gethostname(),None,socket.AF_INET):
            ip=item[4][0]
            if not ip.startswith(('127.','169.254.')):addresses.add(ip)
    except OSError:pass
    return sorted(addresses,key=lambda ip:(0 if ip.startswith('192.168.') else 1,ip))

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)
    def log_message(self,*args):pass
    def end_headers(self):
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Cache-Control','no-cache' if urlparse(self.path).path.endswith(('.html','.js','.css')) else 'max-age=3600')
        super().end_headers()
    def reply(self,data):
        body=json.dumps(data,ensure_ascii=False).encode('utf8');self.send_response(200);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
    def do_GET(self):
        global LAST_ACTIVITY
        LAST_ACTIVITY=time.monotonic();path=urlparse(self.path).path
        if path=='/_health':return self.reply({'game':'ash-archive','version':'v2'})
        if path=='/_heartbeat':return self.reply({'ok':True})
        if path=='/_connection':return self.reply({'port':self.server.server_port,'phoneUrls':[] if self.server.server_address[0]=='127.0.0.1' else [f'http://{ip}:{self.server.server_port}' for ip in local_addresses()]})
        if path=='/':self.path='/index.html'
        if not (path in ('/','/index.html','/legacy.html','/v2/game.js','/v2/ui.js','/v2/style.css','/game.html','/legacy-game.html','/website.css','/website.js','/engine.js','/storage.js','/app.js','/styles.css','/layout.css','/content.js','/client.js','/client.css','/ui/theme.css','/ui/kit.js','/ui/audio.js','/ui/assets.js') or path.startswith('/assets/') or path in ('/next/narrative.js','/design/table-lab/atlas54.css','/next/content.js','/next/engine.js','/next/storage.js','/next/legacy.js','/design/table-lab/table.css','/design/table-lab/release.css','/design/table-lab/polish.css','/design/table-lab/table.js','/design/table-lab/catalog.js','/design/table-lab/art-manifest.js')):
            self.send_error(404);return
        # SimpleHTTPRequestHandler normalizes traversal; explicitly restrict served roots too.
        translated=Path(self.translate_path(self.path)).resolve()
        if not translated.is_relative_to(ROOT) or (path.startswith('/assets/') and not translated.is_relative_to(ROOT/'assets')):self.send_error(403);return
        super().do_GET()

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=18742);parser.add_argument('--no-browser',action='store_true');parser.add_argument('--loopback',action='store_true');args=parser.parse_args()
    host='127.0.0.1' if args.loopback else '0.0.0.0'
    try:server=ThreadingHTTPServer((host,args.port),Handler)
    except OSError:
        # Reuse a launcher of this game, but never assume an unrelated port is ours.
        try:
            from urllib.request import urlopen
            info=json.load(urlopen(f'http://127.0.0.1:{args.port}/_health',timeout=1))
            if info.get('game')=='ash-archive':
                if not args.no_browser:webbrowser.open(f'http://127.0.0.1:{args.port}')
                return
        except Exception:pass
        server=ThreadingHTTPServer((host,0),Handler)
    server.daemon_threads=True;url=f'http://127.0.0.1:{server.server_port}'
    if not args.no_browser:webbrowser.open(url)
    print('Пепельный архив:',url,flush=True)
    if not args.loopback:
        for ip in local_addresses():print('Телефон в той же Wi-Fi сети:',f'http://{ip}:{server.server_port}',flush=True)
    def idle_exit():
        while True:
            time.sleep(30)
            if not args.no_browser and time.monotonic()-LAST_ACTIVITY>1800:server.shutdown();return
    threading.Thread(target=idle_exit,daemon=True).start()
    try:server.serve_forever(poll_interval=.5)
    except KeyboardInterrupt:pass
    finally:server.server_close()

if __name__=='__main__':main()

