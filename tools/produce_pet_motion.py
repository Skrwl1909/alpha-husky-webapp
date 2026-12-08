#!/usr/bin/env python3
"""Render one rigged 2.5D pet atlas. Pillow only; no requests, models or GPU."""
import argparse
import hashlib
import json
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageChops

ROOT = Path(__file__).resolve().parent.parent
RIG_PAD = 64
# Pose channels: pelvis pitch, pelvis vertical, head pitch, head x, head y, tail
# rotation, near shoulder, near track x/lift, far track x/lift, hind track x/lift,
# torso x, blink, head light. World coordinates are normalized to 512x512.


def pose(clip, i, n, keyframes):
    if clip in keyframes:
        return keyframes[clip][i]
    phase = math.tau * i / n
    a = math.sin(phase)
    c = math.cos(phase)
    if clip == 'walk':
        # Opposing pairs, the planted foot follows a level path rather than
        # tracing a circle. Shell orientation and face counterbalance the gait.
        return (3+2*a,-16+4*c,-2-3*a,-6-4*a,2-3*c,8*a,9*a,
                -27*a, max(0, -c)*25, 23*a, max(0,c)*19, 19*a, max(0,c)*19, 0, 0,1)
    if clip == 'sleep':
        return (11,26+2*a,21+a,-19,78+3*a,23+2*a,16,-13,0,-10,0,-17,0,-4,1,.2)
    if clip == 'idle':
        return (a*0.8,-1+c,1.8*a,1.5*a,-2*c,5*a,1.4*a,0,0,0,0,0,0,0,1 if i==5 else 0,1 + .03*c)
    raise ValueError(f"Unknown pose {clip}")


def transform(layer, pivot, move=(0,0), angle=0):
    x,y = pivot
    dx,dy = move
    theta = math.radians(angle); c,s = math.cos(theta), math.sin(theta)
    a,b = c,s
    d,e = -s,c
    return layer.transform(layer.size, Image.Transform.AFFINE,
        (a,b,x-a*(x+dx)-b*(y+dy),d,e,y-d*(x+dx)-e*(y+dy)), Image.Resampling.BICUBIC)


def pupil(head, eyes, shut, light):
    # Metal aperture covers the illuminated lens; preserve socket/face plating.
    # Warm lens tint is derived from the exact pixels, not a new effect layer.
    # Accurate lens contours avoid shading the painted brow, bolts and muzzle.
    for left,top,right,bottom in eyes:
        crop = head.crop((left,top,right,bottom))
        w,h = crop.size
        aperture = Image.new('L', crop.size)
        ImageDraw.Draw(aperture).ellipse((0,0,w-1,h-1), fill=255)
        # The upper shutter closes over the lens and leaves a thin seam only
        # on a resting pet. A defeated pet's lamp has no active glow.
        shutter = Image.new('L', crop.size)
        cut = max(-1, int(h * shut)-1)
        if cut >= 0:
            ImageDraw.Draw(shutter).rectangle((0,0,w,cut),fill=255)
        mask = ImageChops.multiply(aperture, shutter).filter(ImageFilter.GaussianBlur(.55))
        smoothed = ImageEnhance.Brightness(crop).enhance(light)
        lit = Image.composite(smoothed,crop,aperture.filter(ImageFilter.GaussianBlur(.9)))
        lid = Image.new('RGBA',crop.size)
        d = ImageDraw.Draw(lid)
        for yy in range(h):
            q = int(29+15*math.sin(math.pi*yy/max(1,h-1)))
            d.line((0,yy,w,yy), fill=(q,q//2+4,10,255))
        if 1 < cut < h-2:
            d.line((0,cut-1,w,cut-1), fill=(101,59,26,255),width=2)
        head.paste(Image.composite(lid,lit,mask),(left,top))
    return head


def render(cfg, clip, index, n, parts):
    p, lift, hp, hx, hy, tail, arm, fx, fl, ff, ffl, rx, rl, bx, blink, light = pose(clip,index,n,cfg["keyframes"])
    depth = (bx,lift)
    # Near and far foot contacts are independent from the chassis. Base plate,
    # shoulder, elbow and ankle are distinct segments carrying original pixels.
    placement = {
        'tail': ((bx*.7,lift*.64), tail + p*.25),
        'far_fore': ((bx*.58+ff*.40,lift*.30-ffl*.48), -ff*.37+p*.24),
        'far_foot': ((ff,-ffl),-ff*.12 if ffl else 0),
        'torso': (depth,p),
        'hind': ((bx*.50+rx*.46,lift*.45-rl*.44), -rx*.32 + p*.38),
        'rear_foot': ((rx,-rl),-rx*.13 if rl else 0),
        'arm': ((bx*.71+fx*.28,lift*.71-fl*.37), arm + p*.22),
        'fore': ((bx*.24+fx*.68,lift*.19-fl*.72), arm*.53-fx*.35),
        'foot': ((fx,-fl), -fx*.14 if fl else 0),
        'head': ((bx+hx,lift+hy),hp),
    }
    dense = Image.new('RGBA', (512 + 2*RIG_PAD,)*2)
    for name, pivot, layer in parts:
        if name == 'head' and (blink or light != 1):
            layer = pupil(layer.copy(),cfg['lenses'],blink,light)
        move, angle = placement[name]
        padded = Image.new("RGBA",dense.size)
        padded.paste(layer,(RIG_PAD,RIG_PAD))
        dense.alpha_composite(transform(padded,(pivot[0]+RIG_PAD,pivot[1]+RIG_PAD),move,angle))
    # Settling is a fall low onto the forelimbs, not scaling/fading the still.
    # Keep at least one silhouette contact fixed in ground Y for all rows.
    floor = dense.getchannel('A').point(lambda value: 255 if value > 22 else 0).getbbox()[3]
    sx = cfg['scale']
    ax,ay = cfg['anchor']
    ox = cfg['originX'] + RIG_PAD
    canvas = dense.transform((cfg['frameW'],cfg['frameH']), Image.Transform.AFFINE,
       (1/sx,0,ox-ax/sx,0,1/sx,floor-ay/sx), Image.Resampling.BICUBIC)
    if not canvas.getchannel('A').getbbox():
        raise ValueError(clip)
    return canvas


def build(cfg, source, dest, registry):
    if hashlib.sha256(source.read_bytes()).hexdigest() != cfg['sourceSha256']:
        raise ValueError('Source hash changed; re-author and review rig before accepting replacement.')
    art = Image.open(source).convert('RGBA').resize((512,512),Image.Resampling.LANCZOS)
    parts = []
    for name,pivot,path in cfg['parts']:
        # Polygon edges are cut along painted plating seams; preserve RGBA edges.
        polygon = Image.new('L',(1024,1024))
        ImageDraw.Draw(polygon).polygon([(x*2,y*2) for x,y in path],fill=255)
        poly = polygon.resize(art.size,Image.Resampling.LANCZOS)
        layer = art.copy()
        layer.putalpha(ImageChops.multiply(poly,art.getchannel('A')))
        parts.append((name,pivot,layer))
    width,height = cfg['frameW'],cfg['frameH']
    atlas = Image.new('RGBA',(width*cfg['cols'],height*len(cfg['clips'])))
    for r,clip in enumerate(cfg['clips']):
        for column in range(clip['frames']):
            frame = render(cfg,clip['name'],column,clip['frames'],parts)
            atlas.paste(frame,(column*width,r*height))
    dest.parent.mkdir(parents=True,exist_ok=True)
    atlas.save(dest, 'WEBP', quality=86,method=6,alpha_quality=100)
    write_registry(cfg, dest, registry)
    return atlas


def write_registry(cfg, dest, registry):
    width,height = cfg['frameW'],cfg['frameH']
    rows = {clip['name']: {'row':i, **{k:v for k,v in clip.items() if k != 'name'}} for i,clip in enumerate(cfg['clips'])}
    entry = {'fallbackUrl':cfg['source'],'spriteSheetUrl':'/'+dest.relative_to(ROOT).as_posix(),
        'sprite': {'frameW':width,'frameH':height,'cols':cfg['cols'],'fps':8,
            'anchorX':cfg['anchor'][0],'anchorY':cfg['anchor'][1],
            'facing':cfg['facing'],'style':'smooth','rows':rows}}
    if registry:
        data = json.dumps(entry,ensure_ascii=True,indent=2)
        registry.write_text('// Generated by tools/produce_pet_motion.py. Presentation only.\n'
            '(function (global) {\n  const pilot = '+data+';\n'
            '  global.AHPetMotionV1 = Object.freeze({ ...global.AHPetMotionV1, '+
            ', '.join(json.dumps(key)+': pilot' for key in [cfg['key'],*cfg.get('aliases',[])])+
            ' });\n})(window);\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='Pinned original canonical illustration.')
    parser.add_argument('--rig',type=Path,default=ROOT/'tools/pet-motion/rustypup.json')
    parser.add_argument('--dest',type=Path,default=ROOT/'images/pet_motion/v1/rustypup-1.webp')
    parser.add_argument('--registry',type=Path,default=ROOT/'js/pet_motion_v1.js')
    parser.add_argument('--metadata-only', action='store_true', help='Refresh registry without rendering when only clip timing changes.')
    args=parser.parse_args()
    cfg=json.loads(args.rig.read_text())
    if args.metadata_only:
        write_registry(cfg,args.dest.resolve(),args.registry)
    else:
        build(cfg,args.source,args.dest.resolve(),args.registry)
