"""Original tier-specific heavy collectible sounds; no external samples."""
from pathlib import Path
import math,random,array,wave
root=Path(__file__).resolve().parents[1]/'assets/audio';sr=44100
for q in range(4):
 for event in ['pick','drop']:
  duration=[.48,.72,.95,1.22][q];rng=random.Random(f'v07-{event}-{q}');samples=array.array('h');lo=mid=0
  for i in range(int(sr*duration)):
   t=i/sr;n=rng.uniform(-1,1);lo+=(n-lo)*.025;mid+=(n-mid)*.16;attack=1-math.exp(-t*100);tail=math.exp(-t*(13 if q==0 else 7))
   impact=math.sin(2*math.pi*([57,78,96,108][q])*t)*attack*math.exp(-t*16)*.24
   if q==0:v=impact+lo*.32*math.exp(-t*12)*attack+math.sin(2*math.pi*116*t)*.045*math.exp(-t*20)*attack
   else:
    freqs=[[0],[238,371,613],[492,741,1124],[196,293.66,392,587.33]][q]
    ring=sum(math.sin(2*math.pi*f*t)*math.exp(-t*(5+j*1.1))*a for j,(f,a) in enumerate(zip(freqs,[.075,.045,.027,.018])))
    scrape=lo*.10*math.sin(math.pi*min(1,t/duration))**2
    v=impact+ring*attack+scrape
   v*=.8 if event=='pick' else 1;v*=min(1,(duration-t)*35);v=max(-.85,min(.85,v));samples.extend((int(v*30000),int(v*.96*30000)))
  with wave.open(str(root/f'{event}-{q}.wav'),'wb') as f:
   f.setnchannels(2);f.setsampwidth(2);f.setframerate(sr);f.writeframes(samples.tobytes())
print('I stone / II bronze / III silver / IV resonant gold: 8 unique gestures')
