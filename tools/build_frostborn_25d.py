"""Build Frostborn only from the approved directional WebPs (requires Pillow).
The proof sheets in RC1 are reference-only. No mirroring, generated art or weapons."""
from math import pi, sin, cos, radians
from pathlib import Path
from sys import argv
from PIL import Image, ImageEnhance, ImageFilter

W, H = 128, 184
COLS, ROWS = 5, 4
BASE = 180
# Two filenames in Character Reference V1 describe the wrong view. Match by
# inspected anatomy, not file names. Preserve each distinct silhouette.
VIEWS = {"front":"front", "right":"right", "back":"left", "left":"back"}
# lean, weight drop, stride phase, swing, recoil, fall. Art units (tile pixels).
POSES = [
    (0,0,None,0,0,0), (0,4,None,0,0,0),
    *[(1,2,2*pi*i/8,0,0,0) for i in range(8)],
    (-4,5,None,-4,0,0), (9,2,None,12,0,0), (4,3,None,4,0,0),
    (-8,7,None,-9,0,0), (13,5,None,19,0,0), (6,7,None,6,0,0),
    (-5,4,None,0,1,0), (-7,9,None,0,1,.25),
    (-3,21,None,0,1,.62), (0,0,None,0,0,1),
]
def clamp(v): return min(1,max(0,v))
def smooth(v):
    t=clamp(v)
    return t*t*(3-2*t)

def pose(src, direction, settings, cx):
    lean, drop, stride, swing, hit, fall = settings
    profile=direction in ("left","right")
    heading={"left":-1,"right":1,"front":1,"back":-1}[direction]
    def inverse(x,y):
        h = clamp((BASE-y)/169)
        leg = smooth((y-102)/61)
        side = smooth((x-cx+9)/18)*2-1
        arm = smooth((abs(x-cx)-(6 if profile else 14))/10)*smooth((y-52)/40)*smooth((128-y)/24)
        # Side views already have one foreleg occluding the other. Preserve the
        # original spatial ordering instead of cloning or mirroring armor.
        shift = lean*heading*h**.76 + heading*swing*arm
        vertical = drop*smooth(h*2.3) - abs(swing)*.45*arm
        if stride is not None:
            phase=sin(stride)
            lift=cos(stride)
            shift += leg*(7 if profile else 2.3)*phase*side + arm*(-3.5)*heading*phase*(.65 if profile else side)
            vertical -= leg*max(0,lift*side)*(8 if profile else 11)
            vertical -= smooth(h*2.3)*abs(lift)*2.2
        if hit: vertical += (1-h)*arm*2
        return (x-shift,y-vertical)
    mesh=[]
    for y in range(0,H,4):
        for x in range(0,W,4):
            r,b=min(x+4,W),min(y+4,H)
            q=[v for corner in [(x,y),(x,b),(r,b),(r,y)] for v in inverse(*corner)]
            mesh.append(((x,y,r,b),tuple(q)))
    frame=src.transform((W,H),Image.Transform.MESH,mesh,Image.Resampling.BICUBIC)
    if fall:
        frame=frame.rotate(heading*fall*57,Image.Resampling.BICUBIC,expand=True)
        box=frame.getbbox()
        frame=frame.crop(box)
        frame.thumbnail((122,round(169*(1-fall*.64))),Image.Resampling.LANCZOS)
        out=Image.new("RGBA",(W,H))
        out.paste(frame,((W-frame.width)//2,BASE-frame.height))
        return out
    return frame

def build(source, out, skin="frostborn"):
    out.mkdir(parents=True,exist_ok=True)
    files = VIEWS if skin == "frostborn" else {direction:direction for direction in VIEWS}
    for direction, filename in files.items():
        src=Image.open(source/f"{skin}_{filename}.webp").convert("RGBA")
        mask=src.getchannel("A")
        box=mask.point(lambda n: 255 if n>28 else 0).getbbox()
        src.putalpha(mask.point(lambda n: n if n>8 else 0))
        src=src.crop(box)
        src.thumbnail((106,168),Image.Resampling.LANCZOS)
        src=ImageEnhance.Brightness(src).enhance(1.13)
        src=src.filter(ImageFilter.UnsharpMask(radius=.8,percent=43,threshold=3))
        anchor={"left":.56,"right":.43}.get(direction,.50)
        origin=round(W/2-src.width*anchor)
        origin=max(8,min(W-src.width-8,origin))
        canvas=Image.new("RGBA",(W,H))
        canvas.paste(src,(origin,BASE-src.height))
        sheet=Image.new("RGBA",(COLS*W,ROWS*H))
        for i,p in enumerate(POSES):
            frame=pose(canvas,direction,p,64)
            sheet.paste(frame,(i%COLS*W,i//COLS*H))
        sheet.save(out/f"{direction}.webp",quality=77,method=6,exact=True)
if __name__=="__main__":
    skin = argv[3] if len(argv) > 3 else "frostborn"
    if skin not in ("frostborn", "blood_moon_whisper"):
        raise SystemExit("Unknown authored direction kit")
    build(Path(argv[1]),Path(argv[2]),skin)
