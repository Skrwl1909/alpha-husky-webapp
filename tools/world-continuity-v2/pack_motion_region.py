"""Downsample existing verified near tiles, never re-render world geometry."""
from pathlib import Path
import json
from PIL import Image
ROOT=Path('world-map-v3/24v-rc1/assets/shared-world-continuity-v2')
W,H,C,R=256,288,6,4
for region in ('citadel','blackglass_reach','iron_march','locked_horizons'):
    frames=json.loads((ROOT/(region+'.json')).read_text())
    assert len(frames)==24
    for lighting,key in [('day','file'),('night','nightFile')]:
        sheet=Image.new('RGBA',(W*C,H*R))
        for i,f in enumerate(frames):
            im=Image.open(ROOT/f['detail'][key]).convert('RGBA').resize((W,H),Image.Resampling.LANCZOS)
            sheet.paste(im,((i%C)*W,(i//C)*H))
        out=ROOT/f'{region}-motion-region-v1-{lighting}.webp'
        sheet.save(out,quality=80,method=4)
        print(out.name,out.stat().st_size)
