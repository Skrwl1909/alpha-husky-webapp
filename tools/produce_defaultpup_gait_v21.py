#!/usr/bin/env python3
"""Offline layered gait study. No generated imagery or runtime dependencies."""
import argparse, json, math, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import map_coordinates
from produce_pet_motion_v2 import isolated, normalized, load, digest, walk

ROOT=Path(__file__).resolve().parent
RIG=ROOT/'pet-motion/defaultpup-gait-v21.json'
BASE_RIG=ROOT/'pet-motion/defaultpup-v2.json'
FONT='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
N=192
S=3

def vec(v):
    return np.array(v,dtype=float)

def cut(src, polygon, feather=.7):
    mask=Image.new('L',src.size)
    ImageDraw.Draw(mask).polygon([(int(x*S),int(y*S)) for x,y in polygon],fill=255)
    if feather:
        mask=mask.filter(ImageFilter.GaussianBlur(feather*S))
    dst=src.copy()
    dst.putalpha(ImageChops.multiply(src.getchannel('A'),mask))
    return dst

def rigid(src, a, b, p, q=None, angle=None):
    a,b,p=map(vec,(a,b,p))
    if angle is None:
        q=vec(q)
        u=b-a; v=q-p
        angle=math.atan2(v[1],v[0])-math.atan2(u[1],u[0])
    c,s=math.cos(angle),math.sin(angle)
    m=np.array([[c,s],[-s,c]])
    tx,ty=(a-m@p)*S
    return src.transform(src.size,Image.Transform.AFFINE,(c,s,tx,-s,c,ty),Image.Resampling.BICUBIC)

def split(leg, master):
    # Allow overlap at the joint, not duplicate paws or full silhouettes.
    pts=leg['clip']
    art=cut(master,pts)
    jy=leg['joint'][1]
    ankle=leg['ankle'][1]
    upper=cut(art,[(0,0),(N,0),(N,jy+5),(0,jy+5)],.85)
    lower=cut(art,[(0,jy-6),(N,jy-6),(N,ankle+4),(0,ankle+4)],.8)
    paw=cut(art,leg['paw'],.4)
    return upper,lower,paw

def vector_normal(u):
    return vec([u[1],-u[0]]) / np.linalg.norm(u)

def limb_mesh(art, a, b, c, hip, knee, ankle, toe):
    """Retexture a continuous independently cut limb over bent links.
    Vertices at upper cap, elbow, ankle and sole. Paw uses its own FK
    orientation, stationary during contact; no alpha-blended silhouettes.
    """
    ds=vector_normal(b-a); dt=vector_normal(c-a)
    ds1=vector_normal(knee-hip)
    ds2=vector_normal(ankle-knee)
    dn=(ds1+ds2)/np.linalg.norm(ds1+ds2)
    pawx=vec([math.cos(toe),math.sin(toe)])
    pawy=vec([-math.sin(toe),math.cos(toe)])
    x0=a-vec([0,17]); x1=c+vec([0,21])
    src_centers=[x0,a,b,c,x1]
    dst_centers=[hip+(x0-a),hip,knee,ankle,ankle+pawy*21]
    source_normals=[vec([1,0]),ds,dt,vec([1,0]),vec([1,0])]
    target_normals=[vec([1,0]),ds1,dn,pawx,pawx]
    spans=(25,25,23,22,22)
    src=[[center-normal*w,center+normal*w] for center,normal,w in zip(src_centers,source_normals,spans,strict=True)]
    dst=[[center-normal*w,center+normal*w] for center,normal,w in zip(dst_centers,target_normals,spans,strict=True)]
    im=np.asarray(art,dtype=np.float32)
    im[...,:3]*=im[...,3:]/255
    out=np.zeros_like(im)
    for r in range(4):
        for ids in (((r,0),(r,1),(r+1,0)),((r+1,0),(r,1),(r+1,1))):
            src_tri=np.array([src[i][j] for i,j in ids])*S
            dst_tri=np.array([dst[i][j] for i,j in ids])*S
            left,top=np.maximum(0,np.floor(dst_tri.min(axis=0))).astype(int)
            right,bottom=np.minimum(N*S,np.ceil(dst_tri.max(axis=0))+1).astype(int)
            yy,xx=np.mgrid[top:bottom,left:right]
            xy=np.stack([xx,yy])
            matrix=(dst_tri[1:]-dst_tri[0]).T
            bary=(np.linalg.inv(matrix)@(xy-dst_tri[0,:,None,None]).reshape((2,-1))).reshape(xy.shape)
            valid=(bary>=-1e-7).all(axis=0)&(bary.sum(axis=0)<=1+1e-7)
            uv=(src_tri[0,:,None]+(src_tri[1:]-src_tri[0]).T@bary[:,valid])
            out[yy[valid],xx[valid]]=np.stack([map_coordinates(im[...,k],uv[::-1],order=1,prefilter=False)
                                              for k in range(4)],axis=1)
    np.divide(out[...,:3]*255,out[...,3:],out=out[...,:3],where=out[...,3:]>.1)
    out[out[...,3]<3]=0
    return Image.fromarray(np.rint(np.clip(out,0,255)).astype('uint8'))

def ik(a, p, l1, l2, bend):
    v=p-a
    d=float(np.linalg.norm(v))
    if not abs(l1-l2) < d < l1+l2:
        raise ValueError(f'Leg cannot reach planted ankle without stretching: {a}, {p}')
    unit=v/d
    x=(l1*l1 + d*d - l2*l2)/(2*d)
    normal=vec([unit[1],-unit[0]])
    return a+unit*x+bend*normal*math.sqrt(max(0,l1*l1-x*x))

def feet(leg,p,cfg):
    u=(p+leg['phase'])%1
    d=cfg['duty']
    lo=-cfg['stride']*d/2
    hi=-lo
    if u < d:
        return lo + cfg['stride'] * u, 0, 0, True
    t=(u-d)/(1-d)
    # Ease at touchdown/toe-off. Paw is rigid and unrotated throughout stance.
    e=t*t*(3-2*t)
    return hi+(lo-hi)*e,-leg['lift']*math.sin(math.pi*t)**1.35, .23*math.sin(math.tau*t), False

def render(cfg, master, layers, phase):
    w, weight=math.tau*phase, math.sin(math.tau*phase)
    # Soft vertical transfer follows support. Neck and tail counterbalance but
    # never move a planted paw; bones solve around the fixed contact targets.
    body=vec([.6*weight,3.2+1.0*math.sin(2*w+.2)])
    all_legs=[]
    for k,leg in enumerate(cfg['legs']):
        x,y,tip,plant=feet(leg,phase,cfg)
        a,b,c=map(vec,[leg['hip'],leg['joint'],leg['ankle']])
        p=c+vec([x,y])
        hip=a+body
        knee=ik(hip,p,float(np.linalg.norm(b-a))+1,float(np.linalg.norm(c-b))+1,leg['bend'])
        art=layers['limbs'][k]
        all_legs.append((leg,[limb_mesh(art,a,b,c,hip,knee,p,tip)],p,plant))

    # Rear tail and far limbs sit behind torso. Near legs are composited
    # before torso to conceal mask joins at shoulders/hips.
    f=Image.new('RGBA',master.size)
    tail=cfg['tail']['pivot']; head=cfg['head']['pivot']
    f.alpha_composite(rigid(layers['tail'],tail,tail,vec(tail)+body,angle=.085*math.sin(w+.8)))
    for leg,parts,p,plant in all_legs:
        for part in parts:
            f.alpha_composite(part)
    f.alpha_composite(rigid(layers['torso'],[94,113],[94,113],vec([94,113])+body,angle=0))
    f.alpha_composite(rigid(layers['head'],head,head,vec(head)+body,angle=.045*math.sin(w+.3)))
    return f.resize((N,N),Image.Resampling.LANCZOS), [
        {'leg':leg['id'],'x':float(p[0]),'y':float(p[1]),'plant':plant}
        for leg,parts,p,plant in all_legs
    ]

def work(archive,out):
    cfg=json.loads(RIG.read_text())
    (master,_),_=load(archive)
    # Same positions as the existing draft, sampled at triple rig resolution
    # directly from the alpha-cleaned original.
    ref=isolated(master)
    crop=ref.crop(ref.getbbox())
    scale=min(cfg['artWidth']/crop.width,146/crop.height)
    dw,dh=(round(n*scale)*S for n in crop.size)
    shape=crop.resize((dw,dh),Image.Resampling.LANCZOS)
    floor=shape.getchannel('A').point(lambda x:255 if x>=128 else 0).getbbox()[3]
    src=Image.new('RGBA',(N*S,N*S))
    src.alpha_composite(shape,((N*S-dw)//2,173*S-floor))
    layers={'legs':[split(l,src) for l in cfg['legs']], 'limbs':[cut(src,l['clip'],.55) for l in cfg['legs']]}
    for name in ('head','tail','torso'):
        profile=cfg[name]
        layers[name]=cut(src,profile['mask'] if isinstance(profile,dict) else profile,1.1)
    out.mkdir(parents=True,exist_ok=True)
    partsdir=out/'parts';partsdir.mkdir(exist_ok=True)
    for name in ('head','tail','torso'):
        layers[name].save(partsdir/(name+'.png'))
    for leg,parts,limb in zip(cfg['legs'],layers['legs'],layers['limbs'],strict=True):
        limb.save(partsdir/(leg['id']+'-mesh.png'))
        for name,img in zip(('upper','lower','paw'),parts,strict=True):
            img.save(partsdir/(leg['id']+'-'+name+'.png'))
    frames=[]; contacts=[]
    for i in range(cfg['frames']):
        f,c=render(cfg,src,layers,i/cfg['frames'])
        frames.append(f);contacts.append(c)
    old=walk(normalized(ref,cfg['artWidth']),json.loads(BASE_RIG.read_text()))
    for k,(seq,prefix) in enumerate(((old,'a'),(frames,'b'))):
        atlas=Image.new('RGBA',(8*N,math.ceil(len(seq)/8)*N))
        for i,im in enumerate(seq):
            atlas.paste(im,((i%8)*N,(i//8)*N))
        atlas.save(out/(prefix+'.webp'),'WEBP',quality=91,method=6)
    max_drift=0.
    for i in range(cfg['frames']*2):
        j=(i+1)%cfg['frames']; k=i%cfg['frames']
        for a,b in zip(contacts[k],contacts[j],strict=True):
            if a['plant'] and b['plant']:
                max_drift=max(max_drift,abs(b['x']-a['x']-cfg['stride']/cfg['frames']),abs(b['y']-a['y']))
    assert max_drift<1e-9, max_drift
    assert min(sum(p['plant'] for p in row) for row in contacts)>=2
    info={'sourceSha256':digest(archive.read_bytes()),'rigSha256':digest(RIG.read_bytes()),'frames':cfg['frames'],
          'stridePxPerCycleAt192':cfg['stride'],'plantedPivotDriftPx':max_drift,
          'markerOuterPx':46,'mapInnerPx':44,'contacts':contacts}
    (out/'gait.json').write_text(json.dumps(info,indent=2)+'\n')
    return old,frames,contacts,cfg

def film(out,old,frames,contacts,cfg,map_art=None):
    width,height,fps=840,490,24
    font=lambda n:ImageFont.truetype(FONT,n)
    bg=Image.open(map_art).convert('RGB') if map_art else None
    records=[]
    real_trace=out/'world-route.json'
    if real_trace.is_file():
        records=next(x for x in json.loads(real_trace.read_text()) if x['width']==390)['trace']
    steady_stride=cfg['stride']*44/N
    encoder=['ffmpeg','-y','-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{width}x{height}','-r',str(fps),'-i','-','-c:v','libx264','-crf','20','-pix_fmt','yuv420p','-movflags','faststart',str(out/'Default-Pup-Walk-V21-Quality-Gate.mp4')]
    with subprocess.Popen(encoder,stdin=subprocess.PIPE) as ff:
        for i in range(18*fps):
            t=i/fps
            if t < 6:
                phase=(t*1.65)%1; tag='Gait study / 1.65 cycles per second'
            elif t<10:
                phase=((t-6)*.50)%1; tag='Slow motion / green = planted; amber = swing'
            elif t < 14:
                phase=((t-10)*1.65)%1; tag='Map-scale review / 46 px marker; steady-speed art trial'
            else:
                phase=0; tag='Map-scale limit / recorded route tween, horizontal phase only / HOLD'
            j=int(phase*len(frames))
            card=Image.new('RGB',(width,height),'#101923')
            d=ImageDraw.Draw(card)
            d.text((24,14),'DEFAULT PUP  /  LOCOMOTION QUALITY GATE',font=font(22),fill='#f2f7ff')
            d.text((24,45),tag,font=font(14),fill='#9cbad3')
            if bg and t>=10:
                d=ImageDraw.Draw(card)
                raw_trace = bool(t>=14 and records)
                mt=(t-14)%2 if raw_trace else t-10
                datum = min(records,key=lambda v:abs(v['t']-1000*mt)) if raw_trace else None
                if t>=14 and not datum:
                    continue
                x = datum['x'] if datum else 267-(t-10)*1.65*steady_stride
                y = datum['y'] if datum else 100
                if datum:
                    phase=abs(datum['x']-records[0]['x'])/steady_stride%1
                    j=int(phase*len(frames))
                for col,im,label in [(24,old[int(phase*len(old))],'A  V2 motion trial'),
                                     (426,frames[j],'B  V2.1 layered rig')]:
                    card.paste(bg,(col,120))
                    d.text((col,90),label,fill='white',font=font(16))
                    if raw_trace and col==24:
                        d.rectangle((col,88,col+380,111),fill='#101923')
                        d.text((col,90),'A  Current static map token',fill='white',font=font(16))
                        im=Image.open(out/'map-token-static.webp') if (out/'map-token-static.webp').exists() else old[0]
                    lx,ly=round(x)+col,round(y)+120
                    d.ellipse((lx,ly,lx+45,ly+45),fill='#0c1726',outline='#83c6d1')
                    im=im.resize((44,44),Image.Resampling.LANCZOS)
                    card.paste(im,(lx+1,ly+1),im)
                d.text((24,368),'Existing map background and 46 px token frame in both examples.',font=font(15),fill='#acc6dc')
                if raw_trace:
                    d.text((24,397),'Original 0.82 s diagonal tween pulls B too fast for a walk. No runtime change.',font=font(15),fill='#ffc66a')
                else:
                    d.text((24,397),'Controlled horizontal travel: planted ankle and root offset cancel.',font=font(15),fill='#85eac4')
            else:
                for panel,im,label in [(0,old[int(phase*len(old))],'A  V2 motion trial (not in game)'),(1,frames[j],'B  V2.1 layered rig')]:
                    x=24+panel*406
                    d.rounded_rectangle((x,78,x+386,464),radius=12,fill='#223044',outline='#354a63')
                    d.text((x+13,89),label,font=font(15),fill='#d7e4ef')
                    im=im.resize((320,320),Image.Resampling.LANCZOS)
                    card.paste(im,(x+33,110),im)
                    if panel and t>=6:
                        for p in contacts[j]:
                            # dot is the ankle's reference sole contact, not a
                            # claim about every pixel on the reconstructed paw.
                            cx=x+33+p['x']*320/N
                            cy=110+(p['y']+7)*320/N
                            d.ellipse((cx-3,cy-3,cx+3,cy+3),fill='#65ecb2' if p['plant'] else '#ffc66a')
            ff.stdin.write(card.tobytes())
        ff.stdin.close()
        if ff.wait():
            raise RuntimeError('FFmpeg failed')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('kit',type=Path)
    parser.add_argument('out',type=Path)
    parser.add_argument('--map-image',type=Path)
    parser.add_argument('--film',action='store_true')
    args=parser.parse_args()
    result=work(args.kit,args.out)
    if args.film:
        default=ROOT.parent/'images/pet_motion/v2/defaultpup-master-1.webp'
        if default.is_file():
            (args.out/'map-token-static.webp').write_bytes(default.read_bytes())
        film(args.out,*result,map_art=args.map_image)
