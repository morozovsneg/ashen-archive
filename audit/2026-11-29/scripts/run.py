import os,subprocess,pathlib,socket,time,json,sys,urllib.request
ROOT=pathlib.Path(__file__).resolve().parents[3];AUDIT=ROOT/'audit/2026-11-29'
subprocess.run([sys.executable,str(AUDIT/'scripts/prepare.py')],cwd=ROOT,check=True)
sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close()
server=subprocess.Popen([sys.executable,str(AUDIT/'snapshot/server.py'),'--loopback','--no-browser','--port',str(port)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,cwd=ROOT)
env=os.environ.copy();env['AUDIT_BASE_URL']=f'http://127.0.0.1:{port}';env['PLAYWRIGHT_BROWSERS_PATH']=str(ROOT/'.cache/browsers');env['PYTHONIOENCODING']='utf-8'
suites=['numeric-boundaries.cjs','engine-extended.cjs','progression.cjs','browser-extended.cjs','browser-boundaries.cjs','contract-transaction.cjs','integration.cjs','accessibility.cjs','performance.cjs','compatibility.cjs']
if '--live' in sys.argv:suites.append('live.cjs')
results=[]
try:
 for _ in range(60):
  try:urllib.request.urlopen(env['AUDIT_BASE_URL']+'/_health',timeout=1);break
  except Exception:time.sleep(.1)
 else:raise RuntimeError('Audit server did not become ready')
 for name in suites:
  start=time.time()
  try:
   r=subprocess.run(['node',str(AUDIT/'scripts'/name)],cwd=ROOT,env=env,capture_output=True,text=True,encoding='utf-8',errors='replace',timeout=180)
   log=r.stdout+'\n'+r.stderr;code=r.returncode
  except subprocess.TimeoutExpired as e:log=str(e);code=-1
  (AUDIT/'logs'/name.replace('.cjs','.log')).write_text(log,encoding='utf-8')
  x={'suite':name,'exit_code':code,'seconds':round(time.time()-start,2)};results.append(x);print(json.dumps(x),flush=True)
  (AUDIT/'evidence/rerun-suites.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
finally:
 server.terminate()
 try:server.wait(timeout=5)
 except subprocess.TimeoutExpired:server.kill()
# Known defects are red until corrected. Nonzero is intentional, not swallowed.
sys.exit(1 if any(r['exit_code'] for r in results) else 0)
