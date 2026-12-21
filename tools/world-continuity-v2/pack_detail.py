"""Register day/night detail tiles captured through the SAME world camera."""
import hashlib,json,sys
from pathlib import Path
from PIL import Image,ImageChops
source,dest=map(Path,sys.argv[1:3]);region=sys.argv[3]
details=json.loads((source/'views.json').read_text())
manifest=dest/(region+'.json')
frames=json.loads(manifest.read_text())
for detail in details:
    f=next(f for f in frames if f['angle']==detail['angle'])
    box=detail['closeCrop']
    assert f['center']==detail['regions'][region]['center'], 'World camera changed'
    hq={'box':box}
    for key,n,gamma in [('file','file',.96),('nightFile','nightFile',.82)]:
        frame=Image.open(source/Path(detail[n]).with_suffix('.png')).convert('RGBA')
        w,h=frame.size; model_w,model_h=detail['size']
        assert abs(w-(box[2]-box[0])*model_w)<=2
        assert abs(h-(box[3]-box[1])*model_h)<=2
        # Feather only the detail seam. The real base terrain always fills the view.
        xmask=Image.new('L',(w,1));ymask=Image.new('L',(1,h))
        xmask.putdata([round(255*min(1,min(i,w-1-i)/(w*.095))) for i in range(w)])
        ymask.putdata([round(255*min(1,min(i,h-1-i)/(h*.095))) for i in range(h)])
        fx=xmask.resize((w,h));fy=ymask.resize((w,h))
        rgb=frame.convert('RGB').point([round(255*(v/255)**gamma) for v in range(256)]*3)
        rgb.putalpha(ImageChops.multiply(frame.getchannel('A'),ImageChops.multiply(fx,fy)))
        hq[key]=region+'-near-'+detail[n]
        rgb.save(dest/hq[key],quality=85,method=4)
    f['detail']=hq
encoded=json.dumps(frames,separators=(",",":")).encode()
manifest.write_bytes(encoded)
print(hashlib.sha256(encoded).hexdigest())
