"""Pack the existing Blender/Cycles renderer's physically connected world orbit."""
from pathlib import Path
from PIL import Image
import hashlib, json, sys

source, out = map(Path, sys.argv[1:3])
frames = json.loads((source / "views.json").read_text())
assert [f["angle"] for f in frames] == [(25 + i * 15) % 360 for i in range(24)]
out.mkdir(parents=True, exist_ok=True)
w, c, r = 272, 6, 4
h = round(w * frames[0]["size"][1] / frames[0]["size"][0])
def opaque_support(alpha, points):
    """Largest opaque tile rectangle that contains all four authored anchors."""
    xcount,ycount=80,100
    full=list(alpha.resize((xcount,ycount),Image.Resampling.BOX).getdata())
    heights=[0]*xcount
    best=None
    for j in range(ycount):
        heights=[h+1 if full[j*xcount+i]>=252 else 0 for i,h in enumerate(heights)]
        stack=[]
        for i, h in enumerate(heights+[0]):
            left=i
            while stack and stack[-1][1]>h:
                start,h0=stack.pop(); left=start
                if h0<2 or i-start<2:continue
                r=((start+.2)/xcount,(j+1-h0+.2)/ycount,(i-.2)/xcount,(j+.8)/ycount)
                if all(r[0]<=u<=r[2] and r[1]<=v<=r[3] for u,v in points):
                    area=(r[2]-r[0])*(r[3]-r[1])
                    if best is None or area>best[0]:best=(area,r)
            if not stack or stack[-1][1]<h:stack.append((left,h))
    assert best is not None, "No shared camera support for all anchors"
    return [round(x,5) for x in best[1]]

for name, template in [("day", "file"), ("night", "nightFile")]:
    sheet = Image.new("RGBA", (w * c, h * r))
    for i, frame in enumerate(frames):
        dest = out / frame[template]
        original = Image.open(source / dest.with_suffix(".png").name).convert("RGBA")
        assert list(original.size) == frame["size"]
        if name=="day":
            frame["safeBounds"]=opaque_support(original.getchannel("A"),[r["center"] for r in frame["regions"].values()])
        gamma = .82 if name == "night" else .96
        rgb = original.convert("RGB").point([round(255 * (v / 255) ** gamma) for v in range(256)] * 3)
        rgb.putalpha(original.getchannel("A"))
        rgb.save(dest, quality=78, method=4)
        sheet.paste(rgb.resize((w, h), Image.Resampling.LANCZOS), ((i % c) * w, (i // c) * h))
    sheet.save(out / ("motion-" + name + ".webp"), quality=73, method=4)
(out / "motion.json").write_text(json.dumps(dict(count=24,width=w,height=h,columns=c,rows=r,day="motion-day.webp",night="motion-night.webp"),separators=(",",":")))
digests = {}
for region in frames[0]["regions"]:
    data = [{**{k:f[k] for k in ("angle","size","file","nightFile","safeBounds")}, **f["regions"][region]} for f in frames]
    encoded = json.dumps(data, separators=(",", ":")).encode()
    (out / (region + ".json")).write_bytes(encoded)
    digests[region] = hashlib.sha256(encoded).hexdigest()
print(json.dumps(digests, separators=(",", ":")))
