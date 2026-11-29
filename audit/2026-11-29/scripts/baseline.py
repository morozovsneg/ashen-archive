import subprocess,time,json,os,pathlib,re
root=pathlib.Path(__file__).resolve().parents[3]
env=os.environ.copy();env['GAME_URL']=os.environ.get('GAME_URL','http://127.0.0.1:18801/game.html');env['PYTHONIOENCODING']='utf-8'
suites=['browser-atlas.cjs','browser-atlas-flow.cjs','browser-responsive.cjs','browser-new-features.cjs','browser-workspace.cjs','browser-layout-fix.cjs']
results=[]
for suite in suites:
 start=time.time()
 try:
  r=subprocess.run(['node',str(root/'audit/2026-11-29/snapshot/tests'/suite)],cwd=root,env=env,capture_output=True,text=True,encoding='utf-8',errors='replace',timeout=150)
  output=r.stdout+'\n'+r.stderr;code=r.returncode
 except subprocess.TimeoutExpired as e:
  output=str(e);code=-1
 log=root/'audit/2026-11-29/logs'/('rerun-baseline-'+suite+'.log');log.write_text(output,encoding='utf-8')
 x={'suite':suite,'exit_code':code,'passed_assertion_groups':len(re.findall(r'^PASS ',output,re.M)),'seconds':round(time.time()-start,2),'log':str(log.relative_to(root))};results.append(x);print(json.dumps(x),flush=True)
 (root/'audit/2026-11-29/evidence/baseline-rerun-suites.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
