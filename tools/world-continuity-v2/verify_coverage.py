"""Offline test of physical alpha coverage at all orbit angles, using runtime viewport math."""
import json, math, sys
from pathlib import Path
from PIL import Image

folder = Path(sys.argv[1])
limit = float(sys.argv[2]) if len(sys.argv)>2 else 0.10  # percent of semitransparent texels
atlases = {}
for region in ("citadel","blackglass_reach","iron_march","locked_horizons"):
    atlases[region] = json.loads((folder / f"{region}.json").read_text())
    assert len(atlases[region])==24

def location(v,span,clip,lower,upper):
    lo,hi=clip-upper*span,-lower*span
    return max(lo,min(hi,v)) if lo<=hi else (lo+hi)/2

viewports=[(320,690),(390,780),(430,820),(1120,820)]
maximum=[]
for angle in range(24):
    filename = atlases["citadel"][angle]["file"]
    mask=Image.open(folder/filename).convert("RGBA").getchannel("A")
    for region,frames in atlases.items():
        f=frames[angle]
        assert f["file"]==filename and f["angle"]==(25+15*angle)%360
        assert all(key in f for key in ("center","size","relativeWidth","projectionWidth"))
        ww,hh=mask.size
        for width,height in viewports:
            fit=min(1.15 if region=="locked_horizons" else 1.02, height/width*1.01)
            for zoom in (.68,1,3.1):
                aw=width*fit*zoom*f["relativeWidth"]
                ah=aw*hh/ww
                safe=f["safeBounds"]
                for pan_x,pan_y in [(0,0),(-.7,-.7),(.7,.7),(-.7,.7),(.7,-.7)]:
                    x=location(width/2-aw*(f["center"][0]+pan_x),aw,width,safe[0],safe[2])
                    y=location(height/2-ah*(f["center"][1]+pan_y),ah,height,safe[1],safe[3])
                    sampled=mask.transform((72,72),Image.Transform.AFFINE,
                        (ww/aw*width/72,0,-x*ww/aw,0,hh/ah*height/72,-y*hh/ah),
                        resample=Image.Resampling.NEAREST)
                    blank=sum(sampled.histogram()[:235])/51.84
                    maximum.append((round(blank,3),region,width,height,f["angle"],zoom))
print("Cases",len(maximum),"worst (%, region, width, height, yaw, zoom):",max(maximum))
assert max(maximum)[0]<=limit,"Uncovered art: leave this atlas in QA until corrected."
