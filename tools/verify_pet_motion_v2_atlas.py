#!/usr/bin/env python3
"""Verify shipped frames and the exact allowlist. Art quality remains a visual gate."""
import hashlib
import json
from pathlib import Path
from PIL import Image

root=Path(__file__).resolve().parent.parent
bases={'defaultpup','icywolf','rustypup'}
manifest=root/'docs/PET_MOTION_V2.sha256'
pinned={}
for line in manifest.read_text().splitlines():
    sha,path=line.split(maxsplit=1)
    assert path not in pinned,path
    pinned[path]=sha
    assert hashlib.sha256((root/path).read_bytes()).hexdigest()==sha,path

registry=(root/'js/pet_motion_v2.js').read_text()
registry=json.loads(registry.split(' const base = ',1)[1].split(';\n',1)[0])
assert set(registry)==bases
assert set(pinned)=={v[k][1:] for v in registry.values() for k in ('fallbackUrl','spriteSheetUrl')}
for name,entry in registry.items():
    v=entry['sprite']
    assert entry['previewIdleOnly'] is True
    assert set(v['rows'])=={'idle'}
    row=v['rows']['idle']
    assert row['row']==0 and row['loop'] is True
    w,h,count=v['frameW'],v['frameH'],row['frames']
    assert w==h==192 and count==v['cols']==8
    master=Image.open(root/entry['fallbackUrl'][1:])
    strip=root/entry['spriteSheetUrl'][1:]
    atlas=Image.open(strip)
    assert (root/entry['fallbackUrl'][1:]).stat().st_size<16000
    assert atlas.mode=='RGBA' and atlas.size==(w*count,h)
    assert strip.stat().st_size<70000
    assert master.mode=='RGBA' and master.size==(w,h)
    fixed=set()
    bounds=[]
    for i in range(count):
        f=atlas.crop((i*w,0,(i+1)*w,h))
        fixed.add(hashlib.sha256(f.tobytes()).hexdigest())
        fg=f.getchannel('A').point(lambda a:255 if a>=128 else 0)
        l,t,r,b=fg.getbbox()
        assert min(l,t,w-r,h-b)>=5
        assert abs(b-v['anchorY'])<=1
        bounds.append((l,t,r,b))
    assert len(fixed)>=7
    assert max(b[2]-b[0] for b in bounds)-min(b[2]-b[0] for b in bounds)<=5
    print(name, 'bytes',strip.stat().st_size,'ground',min(b[3] for b in bounds),max(b[3] for b in bounds),'- PASS')
