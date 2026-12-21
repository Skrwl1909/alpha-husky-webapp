"""Encode real per-region detail tiles from shared Cycles overscan renders."""
import hashlib,json,sys
from pathlib import Path
from PIL import Image,ImageChops
from functools import lru_cache

src,out=map(Path,sys.argv[1:3])
partial='--partial' in sys.argv
manifest=src/('views.partial.json' if partial else 'views.json')
frames=json.loads(manifest.read_text())
regions=('citadel','blackglass_reach','iron_march','locked_horizons')
assert len({f['angle'] for f in frames})==len(frames)
if not partial: assert set(f['angle'] for f in frames)=={(25+15*i)%360 for i in range(24)}
maps={r:json.loads((out/(r+'.json')).read_text()) for r in regions}
index={r:{q['angle']:q for q in data} for r,data in maps.items()}
@lru_cache(maxsize=12)
def mask(w,h):
 x=Image.new('L',(w,1));y=Image.new('L',(1,h))
 x.putdata([round(255*min(1,min(i,w-1-i)/(w*.095))) for i in range(w)])
 y.putdata([round(255*min(1,min(i,h-1-i)/(h*.095))) for i in range(h)])
 return ImageChops.multiply(x.resize((w,h)),y.resize((w,h)))
count=0
for f in frames:
 assert set(f['closePixels'])==set(regions)
 left,top,right,bottom=f['unionPixels']
 model_w,model_h=f['size']
 for r in regions:
  q=index[r][f['angle']]
  assert q['center']==f['regions'][r]['center'],(r,f['angle'],'camera moved')
  a,b,c,d=f['closePixels'][r]
  q['detail']={'box':[a/model_w,b/model_h,c/model_w,d/model_h],
               'decodedBytes':(c-a)*(d-b)*4}
 for key,gamma in [('file',.96),('nightFile',.82)]:
  union=Image.open(src/Path(f[key]).with_suffix('.png').name).convert('RGBA')
  expected=(right-left,bottom-top)
  assert all(abs(x-y)<=2 for x,y in zip(union.size,expected)), (union.size,expected)
  if union.size!=expected:union=union.resize(expected,Image.Resampling.LANCZOS)
  lut=[round(255*(v/255)**gamma) for v in range(256)]*3
  for r in regions:
   a,b,c,d=f['closePixels'][r]
   frame=union.crop((a-left,b-top,c-left,d-top))
   rgb=frame.convert('RGB').point(lut)
   rgb.putalpha(ImageChops.multiply(frame.getchannel('A'),mask(*frame.size)))
   name=r+'-near-v2-'+f[key]
   rgb.save(out/name,quality=85,method=4)
   index[r][f['angle']]['detail'][key]=name
   count+=1
digests={}
for r,data in maps.items():
 assert len(data)==24
 dumped=json.dumps(data,separators=(',',':')).encode()
 (out/(r+'.json')).write_bytes(dumped)
 digests[r]=hashlib.sha256(dumped).hexdigest()
print(json.dumps(digests,separators=(',',':')))
print('Encoded exactly',count,'near tiles from',len(frames),'matched world poses',file=sys.stderr)
