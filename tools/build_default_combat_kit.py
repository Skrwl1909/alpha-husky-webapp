"""Assemble approved Default directional and contact art on the existing 2.5D layout.
Source is the owner-supplied sprite kit. No generated viewpoints or flipped armor."""
from pathlib import Path
from sys import argv
from PIL import Image
from build_frostborn_25d import W, H, COLS, ROWS, BASE, POSES, pose

ASSET_NAMES = {11: "strike", 14: "rend", 16: "hit", 19: "defeat"}

def frame(source, direction, verb=None):
    subdir = "action" if verb else "directional"
    shape = Image.open(source / subdir / f"default_{verb or direction}.webp").convert("RGBA")
    assert shape.size == ((768 if verb else 512), 1024)
    alpha = shape.getchannel("A")
    box = alpha.point(lambda a: 255 if a > 20 else 0).getbbox()
    assert box and 0 < box[0] < box[2] < shape.width
    shape.putalpha(alpha.point(lambda a: a if a > 20 else 0))
    shape = shape.crop(box)
    # One scale across idles and attacks. The width budget is enough for the
    # reaching hand; kneeling does not become a standing-height picture.
    scale = 168 / 980
    size = (round(shape.width*scale),round(shape.height*scale))
    assert size[0] <= W - 6 and size[1] <= BASE - 5
    shape = shape.resize(size,Image.Resampling.LANCZOS)
    origin = W//2 + round((box[0] - (384 if verb else 256)) * scale)
    origin = max(3, min(W-shape.width-3, origin))
    cell = Image.new("RGBA",(W,H))
    cell.paste(shape,(origin,BASE-shape.height))
    return cell

def build(source, output):
    output.mkdir(parents=True,exist_ok=True)
    for view in ["front","back","left","right"]:
        image = frame(source,view)
        sheet = Image.new("RGBA", (W*COLS,H*ROWS))
        for i, transform in enumerate(POSES):
            # The four authored action poses show Right. Never mirror them or
            # use them for other facings. Do not stretch any pose to tile size.
            tile = frame(source,view,ASSET_NAMES[i]) if view=="right" and i in ASSET_NAMES else pose(image,view,transform,W//2)
            box = tile.getchannel("A").point(lambda a: 255 if a>28 else 0).getbbox()
            assert box and box[0] > 0 and box[1] > 0 and box[2] < W and box[3] < H,(view,i,box)
            sheet.paste(tile,((i%COLS)*W,(i//COLS)*H))
        sheet.save(output/f"{view}.webp",quality=77,method=6,exact=True)

if __name__=="__main__":
    build(Path(argv[1]),Path(argv[2]))
