from pathlib import Path
import json
from PIL import Image, ImageFilter, ImageChops
import numpy as np
root=Path('world-map-v3/24v-rc1/assets')
a=root/'shared-world-continuity-v2'
motion=json.loads((a/'motion.json').read_text())
w,h=352,454
for key,file,prefix in [('day','rotation-day-v1.webp','view'),('night','rotation-night-v1.webp','night')]:
 sheet=Image.new('RGBA',(6*w,4*h))
 for i in range(24):
  path=a/f'{prefix}-{(25+15*i)%360:03}.webp'
  with Image.open(path) as im:
   sheet.paste(im.convert('RGBA').resize((w,h),Image.Resampling.LANCZOS),((i%6)*w,(i//6)*h))
 sheet.save(a/file,quality=74,method=4)
motion['detail']={'width':w,'height':h,'day':'rotation-day-v1.webp','night':'rotation-night-v1.webp'}
(a/'motion.json').write_text(json.dumps(motion,separators=(',',':'))+'\n')
a=root/'world'
old=json.loads((a/'living-views.json').read_text())[0]
expanded=json.loads((a/'expanded-views.json').read_text())[0]
# Both 10° overview exports use the same pitch. Align their existing projections
# using landmark anchors in image pixels; the live geometry remains unchanged.
coords=lambda o,k: np.array([o['pins'][k][i]*o['size'][i] for i in range(2)])
p=np.stack([coords(expanded,k) for k in old['pins']])
q=np.stack([coords(old,k) for k in old['pins']])
p0=p.mean(axis=0);q0=q.mean(axis=0)
factor=((p-p0)*(q-q0)).sum()/((p-p0)**2).sum()
dx,dy=q0-factor*p0
err=abs(p*factor+[dx,dy]-q).max()
assert err<1.5,err
print('overview registration px',err,'scale',factor,'translation',dx,dy)
# Retain the production positions and aspect ratio. Use a 0.90× crop around the
# land, then rescale the matched PNG/WebP layers and both geometry axes together.
crop=(4,43,612,1229)
W,H=crop[2]-crop[0],crop[3]-crop[1]
def convert(pt):
 return [round((pt[0]*720-crop[0])/W,6),round((pt[1]*1404-crop[1])/H,6),*pt[2:]]
for suffix,key in [('view','file'),('night','nightFile')]:
 land=Image.open(a/f'living-{suffix}-010.webp').convert('RGBA').crop(crop)
 under=Image.open(a/f'expanded-{suffix}-010.webp').convert('RGBA').transform(
  (W,H),Image.Transform.AFFINE,(1/factor,0,(crop[0]-dx)/factor,0,1/factor,(crop[1]-dy)/factor),Image.Resampling.BICUBIC)
 # Feather only the outer lip of the newer sculpt, not its architecture or anchors.
 mask=land.getchannel('A')
 mask=ImageChops.darker(mask,mask.filter(ImageFilter.MinFilter(17)).filter(ImageFilter.GaussianBlur(8)))
 land.putalpha(mask)
 out=Image.alpha_composite(under,land)
 old[key]=f'continent-{suffix}-010-v1.webp'
 out.save(a/old[key],quality=77,method=5)
 print(old[key],out.size,'opaque coverage', sum(out.getchannel('A').histogram()[240:])/(W*H))
old['size']=[W,H]
old['pins']={k:convert(pt) for k,pt in old['pins'].items()}
for field in ("beacons","smokes","effects"):old[field]=[convert(pt) for pt in old.get(field,[])]
old["routes"]=[[convert(pt) for pt in row] for row in old.get("routes",[])]
old['sectors']={k:[convert(pt) for pt in ps] for k,ps in old['sectors'].items()}
(a/'continent-views-v1.json').write_text(json.dumps([old],separators=(',',':'))+'\n')
