import subprocess,zipfile,io,pathlib,json,hashlib
ROOT=pathlib.Path(__file__).resolve().parents[3];dest=ROOT/'audit/2026-11-29/snapshot'
if dest.exists() and (dest/'game.html').exists():
 print('Existing immutable audit snapshot retained.')
else:
 manifest=json.loads((ROOT/'audit/2026-11-29/evidence/snapshot.json').read_text(encoding='utf-8'))
 commit=manifest['head_at_freeze'];blob=subprocess.check_output(['git','archive','--format=zip',commit],cwd=ROOT)
 dest.mkdir(exist_ok=True)
 with zipfile.ZipFile(io.BytesIO(blob)) as z:z.extractall(dest)
 print('Snapshot restored from',commit)
