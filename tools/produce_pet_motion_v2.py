#!/usr/bin/env python3
"""Extract unchanged pet reference art and export authored motion into a PetSprite atlas.

Source ZIP files stay outside the repository. SHA-256 pins invalidate checkpoints
when the art, rig or pipeline changes. No production state is read or written.
"""
import argparse
import hashlib
import io
import json
import math
import os
import re
from pathlib import Path
from zipfile import ZipFile

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, label, map_coordinates

POSES = ('idle', 'walk-a', 'walk-b', 'windup', 'contact', 'hurt', 'victory', 'sleep', 'defeat')
SIZE, FLOOR = 192, 173
RESAMPLE = Image.Resampling.LANCZOS

def digest(data):
    return hashlib.sha256(data).hexdigest()

def load(zip_path):
    with ZipFile(zip_path) as z:
        files = z.namelist()
        if len(files) != len(set(files)) or any('/' in name or '\\' in name for name in files):
            raise ValueError('Expected a flat, unique-name source kit')
        manifest = {}
        for line in z.read('SHA256SUMS.txt').decode().splitlines():
            h, name = line.split(maxsplit=1)
            name = name.lstrip('*')
            if name in manifest or not re.fullmatch(r'[0-9a-f]{64}', h):
                raise ValueError(f'Invalid checksum entry {line}')
            manifest[name] = h
        if set(manifest) != set(files) - {'README.txt', 'SHA256SUMS.txt'}:
            raise ValueError('Unpinned source assets')
        sources = {name: z.read(name) for name in manifest}
        if any(digest(raw) != manifest[name] for name, raw in sources.items()):
            raise ValueError('PNG did not match declared SHA-256')
        master, sheet = (next(value for name, value in sources.items() if name.endswith(f'_{suffix}.png'))
                         for suffix in ('MASTER', 'POSE_REFERENCE'))
        return tuple(Image.open(io.BytesIO(raw)).convert('RGBA') for raw in (master, sheet)), manifest

def isolated(im):
    a = np.array(im)
    # The art is mostly opaque, with occasional very faint alpha plate in the
    # supplied sheet. Keep the fringe within 3 px of the contiguous silhouette.
    regions, n = label(a[..., 3] >= 161)
    if not n:
        raise ValueError('Missing opaque subject')
    areas = np.bincount(regions.ravel())
    areas[0] = 0
    body = regions == int(areas.argmax())
    a[distance_transform_edt(~body) > 3] = 0
    a[a[..., 3] < 9] = 0
    return Image.fromarray(a)

def pose_boxes(sheet):
    for row in range(3):
        for col in range(3):
            yield (sheet.width*col//3, sheet.height*row//3,
                   sheet.width*(col+1)//3, sheet.height*(row+1)//3)

def normalized(im, target, *, anchor_x=96, scale=None):
    body = im.getbbox()
    if not body:
        raise ValueError('Empty reference tile')
    crop = im.crop(body)
    scale = scale if scale is not None else min(target/crop.width, 146/crop.height)
    resized = crop.resize((max(1, round(crop.width*scale)), max(1, round(crop.height*scale))), RESAMPLE)
    box = resized.getchannel('A').point(lambda x: 255 if x >= 128 else 0).getbbox()
    result = Image.new('RGBA', (SIZE, SIZE))
    result.alpha_composite(resized, (round(anchor_x - resized.width/2), FLOOR-box[3]))
    return result

def deform(source, channels):
    """Local point displacements on premultiplied RGBA, never a whole-image shift.
    Knobs are (x, y, sigmaX, sigmaY, deltaX, deltaY). Pin the bottom 4 pixels
    for any channel except a paw trajectory, which carries an explicit floor.
    """
    raw = np.array(source, dtype=np.float32)
    raw[..., :3] *= raw[..., 3:] / 255
    y, x = np.indices(raw.shape[:2], dtype=np.float32)
    dx, dy = [np.zeros_like(x) for _ in range(2)]
    for u,v,sx,sy,ox,oy,plant in channels:
        w = np.exp(-0.5*((x-u)**2/sx**2 + (y-v)**2/sy**2))
        if not plant:
            w *= np.minimum(1, np.maximum(0, (FLOOR-4-y)/19))
        dx += w*ox
        dy += w*oy
    moved = np.stack([map_coordinates(raw[..., i], (y-dy,x-dx), order=1, mode='constant')
                      for i in range(4)], axis=-1)
    np.divide(moved[..., :3]*255, moved[..., 3:], out=moved[..., :3], where=moved[..., 3:]>.1)
    moved[moved[..., 3]<3] = 0
    return Image.fromarray(np.rint(np.clip(moved, 0, 255)).astype('uint8'))

def breathing(source, pins, count, strengths):
    frames=[]
    for i in range(count):
        p = math.tau*i/count
        q, r = math.sin(p), math.sin(p-.7)
        moves=[(*pin[:4], pin[4]*r*strengths, pin[5]*q*strengths, False) for pin in pins]
        frames.append(deform(source,moves))
    return frames

def walk(source, cfg, count=8):
    frames=[]
    for i in range(count):
        p=math.tau*i/count
        a=cfg['step']
        controls=[]
        for x,y,phase in cfg['paws']:
            t=(i/count+phase)%1
            if t < .62: # linear planted progression relative to a travelling body
                horizontal= -a+2*a*t/.62
                vertical=0
            else:
                f=(t-.62)/.38
                horizontal=a*math.cos(math.pi*f)
                vertical=-cfg['lift']*math.sin(math.pi*f)**2
            controls.append((x,y,7,13,horizontal,vertical,True))
        for u,v,sx,sy,ox,oy in cfg['idle']:
            controls.append((u,v,sx,sy,ox*math.sin(p)*1.35,oy*math.cos(p*2)*1.35,False))
        frames.append(deform(source,controls))
    return frames

def one_shot(source, cfg, clip):
    """Two local channels drive independently timed head/shoulder and tail.
    Paws remain pinned; key value interpolation never blends distinct source art.
    """
    curve = {
        "attack": [(0,0,0), (.25,-.58,.40), (.43,1,1), (.58,.76,.72), (1,0,0)],
        "hurt": [(0,0,0), (.20,-1,.92), (.43,-.52,.52), (.72,.15,.21), (1,0,0)],
        "victory": [(0,0,0), (.43,1,1), (.64,.95,.67), (1,0,0)],
    }[clip]
    count = 8 if clip != "attack" else 10
    # Contact is drawn at the closest exact sample to the authored impact.
    values = np.array(curve)
    frames=[]
    for i in range(count):
        p=i/(count-1)
        j=min(len(curve)-2, int(np.searchsorted(values[:,0],p,side="right")-1))
        t=(p-values[j,0])/(values[j+1,0]-values[j,0])
        eased=t*t*(3-2*t)
        x,y=values[j,1:]*(1-eased)+values[j+1,1:]*eased
        moves=[(*pin[:4],pin[4]*x,pin[5]*y,False) for pin in cfg[clip]]
        frames.append(deform(source,moves))
    return frames


def atlas(rows, path):
    w=max(map(len,rows.values()))
    art=Image.new('RGBA',(SIZE*w,SIZE*len(rows)))
    for y, frames in enumerate(rows.values()):
        for x, frame in enumerate(frames):
            opaque=frame.getchannel('A').point(lambda a: 255 if a >= 96 else 0).getbbox()
            if opaque is None or min(opaque[0],opaque[1],SIZE-opaque[2],SIZE-opaque[3]) < 5:
                raise ValueError(f'Empty or clipped frame at {x}, {y}')
            art.paste(frame,(x*SIZE,y*SIZE))
    art.save(path,'WEBP',quality=84,method=6,alpha_quality=100)
    return w

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('kit', type=Path)
    parser.add_argument('checkpoint', type=Path)
    parser.add_argument('--rig', type=Path)
    args=parser.parse_args()
    root=args.checkpoint
    root.mkdir(parents=True,exist_ok=True)
    config=args.rig.read_bytes() if args.rig else b'{}'
    inputs=[digest(raw) for raw in (args.kit.read_bytes(),config,Path(__file__).read_bytes())]
    checkpoint=root/'checked.json'
    if checkpoint.exists():
        prior=json.loads(checkpoint.read_text())
        if prior['inputs']==inputs and all((root/k).is_file() and digest((root/k).read_bytes())==v
                                          for k,v in prior['outputs'].items()):
            print(f'{root.name}: checkpoint matches')
            return
    (master,sheet),sources=load(args.kit)
    cfg=json.loads(config)
    m=normalized(isolated(master), cfg.get('width',132))
    m.save(root/'master.webp','WEBP',quality=91,method=6,alpha_quality=100)
    poses={}
    for key,box in zip(POSES,pose_boxes(sheet), strict=True):
        cut=isolated(sheet.crop(box))
        # Preserve pixel-scale relationships between reference poses. All
        # share the same sheet resolution; no per-pose height normalization.
        poses[key]=normalized(cut, 132, scale=cfg.get('poseScale', .37))
        poses[key].save(root/f'pose-{key}.png')
    qa=Image.new('RGB',(SIZE*3,SIZE*3),'#252e39')
    for i,(name,frame) in enumerate(poses.items()):
        xy=(i%3*SIZE,i//3*SIZE)
        qa.paste(frame,xy,frame)
        ImageDraw.Draw(qa).text((xy[0]+5,xy[1]+5),name,fill='white')
    qa.save(root/'pose-review.jpg',quality=92)
    outputs=['pose-review.jpg','master.webp',*[f'pose-{name}.png' for name in POSES]]
    if cfg:
        # Author visual review outside automation. Do not interpret an
        # exported atlas as approval or imply an authoritative species key.
        rows={'idle':breathing(m,cfg['idle'],8,1),
              'sleep':breathing(poses['sleep'],cfg['rest'],8,.8)}
        if cfg.get('paws'):
            rows['walk']=walk(m,cfg)
        for clip in ('attack','hurt','victory'):
            if clip in cfg:
                rows[clip]=one_shot(m,cfg,clip)
        source={'format':'PetSprite', 'frameW':SIZE,'frameH':SIZE, 'anchorX':96, 'anchorY':FLOOR,
                'cols':atlas(rows,root/'review-atlas.webp'),'facing':'left','style':'smooth','fps':8,
                'rows':{key:{'row':i,'frames':len(frames),'fps':cfg['fps'][key],
                              **({'loop':True} if key in ('idle','walk','sleep') else {'loop':False,'next':'idle'})}
                        for i,(key,frames) in enumerate(rows.items())}}
        (root/'review-atlas.json').write_text(json.dumps(source,indent=2)+'\n')
        outputs.extend(['review-atlas.webp','review-atlas.json'])
    result={'inputs':inputs,'source_sha256':sources,
            'outputs':{k:digest((root/k).read_bytes()) for k in outputs}}
    tmp=checkpoint.with_suffix('.tmp')
    tmp.write_text(json.dumps(result,indent=2)+'\n')
    os.replace(tmp,checkpoint)
    print(f'{root.name}: {len(outputs)} checkpointed outputs')

if __name__=='__main__':
    main()
