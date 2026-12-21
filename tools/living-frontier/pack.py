from PIL import Image,ImageFilter
from pathlib import Path
import json,sys,hashlib
src=Path(sys.argv[1]); dest=Path(sys.argv[2]); mode=sys.argv[3]
dest.mkdir(parents=True,exist_ok=True)
frames=json.loads((src/'views.json').read_text())
expected=[(25+i*15)%360 for i in range(24)] if mode=='region' else [10]
assert [f['angle'] for f in frames]==expected, 'incomplete or mixed orbit'
for f in frames:
 for selector in ('file','nightFile'):
  n=f[selector]
  im=Image.open(src/Path(n).with_suffix('.png')).convert('RGBA')
  assert list(im.size)==f['size']
  gamma=.82 if selector=='nightFile' else .96
  col=im.convert('RGB').point([round(255*(a/255)**gamma) for a in range(256)]*3).filter(ImageFilter.UnsharpMask(radius=.60,percent=32,threshold=6))
  col.putalpha(im.getchannel('A'))
  f[selector]=('living-'+n if mode=='world' else n)
  col.save(dest/f[selector],quality=83 if mode=='region' else 77,method=4,exact=False)
if mode=='region':
 w=272;h=round(w*frames[0]['size'][1]/frames[0]['size'][0]);c=6;r=4
 for light,selector in [('day','file'),('night','nightFile')]:
  sheet=Image.new('RGBA',(w*c,h*r))
  for i,f in enumerate(frames):
   im=Image.open(dest/f[selector]).convert('RGBA').resize((w,h),Image.Resampling.LANCZOS)
   sheet.paste(im,(i%c*w,i//c*h))
  sheet.save(dest/('motion-'+light+'.webp'),quality=75,method=4,exact=False)
 (dest/'motion.json').write_text(json.dumps(dict(count=24,columns=c,rows=r,width=w,height=h,day='motion-day.webp',night='motion-night.webp'),separators=(',',':')))
 metadata=json.loads((src/'scene.json').read_text())
 # Keep only renderer input; no raw meshes/authoring geometry on mobile.
 metadata={k:metadata[k] for k in ('name','region','landmarks','routes','actors','effects','beacons','smokes','camera','territory')}
 (dest/'scene.json').write_text(json.dumps(metadata,separators=(',',':')))
name='living-views.json' if mode=='world' else 'views.json'
(dest/name).write_text(json.dumps(frames,separators=(',',':')))
print(mode,len(frames),sum(p.stat().st_size for p in dest.glob('*')) if mode=='region' else sum(p.stat().st_size for p in dest.glob('living-*')),hashlib.sha256((dest/name).read_bytes()).hexdigest())
