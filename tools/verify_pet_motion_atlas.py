#!/usr/bin/env python3
"""Check shipped atlas and metadata without the remote source art."""
import json
import re
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
rig = json.loads((root/'tools/pet-motion/rustypup.json').read_text())
registry = (root/'js/pet_motion_v1.js').read_text()
loaded = json.loads(re.search(r'const pilot = (\{.*?\n\});', registry, re.S)[1])
atlas_file = root/loaded['spriteSheetUrl'].lstrip('/')
atlas = Image.open(atlas_file)
meta = loaded['sprite']
w,h,cols = meta['frameW'],meta['frameH'],meta['cols']
assert atlas.mode == 'RGBA'
assert atlas.size == (w*cols,h*len(rig['clips']))
assert atlas_file.stat().st_size <= 512*1024
boxes = {}
total = 0
for row, clip in enumerate(rig['clips']):
    name = clip['name']
    assert meta['rows'][name] == {'row':row,**{k:v for k,v in clip.items() if k!='name'}}
    seen = set()
    bounds = []
    for i in range(cols):
        frame = atlas.crop((i*w,row*h,(i+1)*w,(row+1)*h))
        alpha = frame.getchannel('A')
        box = alpha.point(lambda p:255 if p>22 else 0).getbbox()
        if i >= clip['frames']:
            assert box is None
            continue
        l,t,r,b = box
        assert l >= 6 and t >= 6 and r <= w-6 and b <= h-6,(name,i,box)
        assert abs(meta['anchorY']-b) <= 1,(name,i,box)
        seen.add(frame.tobytes())
        bounds.append(box)
        total += 1
    assert len(seen) >= 4
    boxes[name] = bounds
assert min(b[0] for b in boxes['attack']) < boxes['idle'][0][0]-8
assert boxes['defeat'][-1][1] > boxes['idle'][0][1]+32
assert min(v[1] for v in boxes['sleep']) > boxes['idle'][0][1]+14
print(f'Pet Motion atlas PASS: {total} grounded RGBA frames, 7 states, {atlas.size}, {atlas_file.stat().st_size} bytes')
