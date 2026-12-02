"""Create reproducible web derivatives; original artwork and font files stay intact."""
import sys, json, math
from pathlib import Path
sys.path.insert(0, 'C:/Users/PC/Documents/Codex/ashen-perf-tools')
from PIL import Image, ImageChops, ImageStat
from fontTools.ttLib import TTFont
root = Path(__file__).resolve().parents[2]
out = root/'assets/runtime'
out.mkdir(parents=True, exist_ok=True)
report=[]
sources=[root/'assets/table.png',root/'assets/frames/neutral.png',root/'assets/backs/scales-shared.webp',*sorted((root/'assets/art/chapter-one').glob('*.png'))]
for p in sources:
    dest=out/(('art/'+p.stem if p.parent.name=='art' else 'chapter-one/'+p.stem if p.parent.name=='chapter-one' else p.stem)+'.webp')
    dest.parent.mkdir(parents=True,exist_ok=True)
    original=Image.open(p)
    exact=p.name=='neutral.png' or original.width<700
    original.save(dest,format='WEBP',lossless=exact,quality=100 if exact else 94,method=6,exact=True)
    # Keep an already smaller WebP byte-for-byte; never enlarge for the sake of transcoding.
    if p.suffix=='.webp' and dest.stat().st_size>=p.stat().st_size:dest.write_bytes(p.read_bytes())
    decoded=Image.open(dest)
    assert decoded.size==original.size
    if exact:assert ImageChops.difference(original.convert('RGBA'),decoded.convert('RGBA')).getbbox(alpha_only=False) is None
    stats=ImageStat.Stat(ImageChops.difference(original.convert('RGB'),decoded.convert('RGB')))
    report.append({'source':p.relative_to(root).as_posix(),'output':dest.relative_to(root).as_posix(),'before':p.stat().st_size,'after':dest.stat().st_size,'dimensions':list(original.size),'pixelExact':exact,'meanAbsoluteError':round(sum(stats.mean)/3,3)})
for name in ['PT-Root-UI','Cormorant-Garamond','Cormorant-SC','Golos-Text']:
    p=root/'assets/fonts'/f'{name}.ttf';dest=out/f'{name}.woff2'
    font=TTFont(p,recalcTimestamp=False);font.flavor='woff2';font.save(dest)
    restored=TTFont(dest)
    assert font.getBestCmap()==restored.getBestCmap()
    assert font['hmtx'].metrics==restored['hmtx'].metrics
    report.append({'source':p.relative_to(root).as_posix(),'output':dest.relative_to(root).as_posix(),'before':p.stat().st_size,'after':dest.stat().st_size,'sameGlyphMapAndMetrics':True})
(root/'audit/2026-12-02-performance/ASSETS.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps({'files':len(report),'before':sum(x['before'] for x in report),'after':sum(x['after'] for x in report),'maxMeanAbsoluteError':max(x.get('meanAbsoluteError',0) for x in report)}))
