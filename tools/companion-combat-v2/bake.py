#!/usr/bin/env python3
"""Bake transparent local-joint motion from the two accepted alpha portraits.

Development only: Pillow, NumPy, SciPy. No generated/projected replacement views.
An independent rigid head rotation is blended by a shape-preserving thin plate
through authored neck/ribcage pins. Global frame/paw contacts remain pinned.
"""
from pathlib import Path
from hashlib import sha256
from PIL import Image
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import map_coordinates
import json, numpy as np
from jaw import JAW_KEYS, mouth_pose
from brace import flex
from locomotion import ATT,DOD,articulated_pose
from recoil import transfer

ROOT = Path(__file__).resolve().parents[2]
SIZE, COLS = 192, 10
SOURCE = ROOT / 'images/pet_progression/v1'
OUT = ROOT / 'images/pet_arena/motion-v2'
KEYS = Path(__file__).resolve().parent / 'pose-sources'
# Pins are annotated directly against original registered pixel coordinates.
RIGS = {
 'husky_alpha': dict(head=[(108,93),(116,34),(138,60),(178,43),(194,85),(102,126),(150,140),(194,143)], pivot=(169,161),
    neck=[(121,172),(180,175),(207,176)], rib=[(126,223),(199,224),(218,258),(257,214),(265,258)],
    tail=[(349,177),(374,143),(408,188),(396,229)], paws=[(118,453),(189,457),(269,451),(375,453)],
    leg=[(134,301),(187,311),(136,368),(193,385),(289,378),(363,385),(309,321),(337,283)], cap=512),
 'icywolf_alpha': dict(head=[(57,55),(82,80),(121,53),(138,88),(59,110),(64,145),(91,139),(140,116)],pivot=(117,156),
    neck=[(68,172),(121,176),(149,158)],rib=[(78,192),(136,217),(169,192),(198,218),(222,184)],
    tail=[(282,257),(321,269),(328,279)],paws=[(71,327),(126,331),(174,319),(254,328)],
    leg=[(82,251),(130,262),(84,286),(132,306),(194,271),(248,273),(238,232),(207,225)], cap=384)
}
# (head angle, forward head reach, head elevation, rib drop, tail flex); still ends
# attacks use braced down-load; paws remain planted while the separate jaw hinges.
POSES = {
 'idle': ((0,0,0,0,0),(.7,0,-1.8,-1.5,1.8),(1.0,.4,-3,-2.5,3),(.6,.4,-3.3,-2.7,4),
     (-.3,0,-2.8,-2.4,4.4),(-.75,-.35,-1.9,-1.6,3.3),(-.7,0,-.9,-.9,2.1),(-.25,0,-.15,-.4,.85),(0,0,0,0,0)),
 "attack": ATT,
 'hurt': ((0,0,0,0,0),(-12,16,7,6,-3),(-9,13,12,8,-4),(-6,8,8,6,-3),
     (-3,3,5,3,-2),(-1,1,2,1,-1),(0,0,0,0,0)),
 "dodge": DOD
}
VICTORY = ((0,0,0,0,0),(4,-1,-3,-2,.9),(8,-3,-6,-4,1.3),
           (10,-6,-4,-4,1.7),(11,-8,-4,-4,2.3),(9,-6,-4,-3,2.6),
           (7,-3,-6,-2,1.5),(4,-1,-3,-1,.7),(0,0,0,0,0))
FPS = {'idle':7,'attack':24,'hurt':24,'dodge':24}

def transform(rig, params, wolf):
    # Wolf coils lower and its tail is deliberately quieter than the husky curl.
    angle, dx, dy, load, tail = params
    if wolf:
        angle *= .82; dx *= .78; dy *= .90; load *= .92; tail *= .34
    f = SIZE/rig['cap']
    a, p = np.radians(angle), np.asarray(rig['pivot'])*f
    r = np.array([[np.cos(a), -np.sin(a)],[np.sin(a), np.cos(a)]])
    a0 = np.asarray(rig['head'],float)*f
    a1 = (a0-p)@r.T+p+[dx*f,dy*f]
    pins = np.asarray(rig['neck']+rig['rib']+rig['tail']+rig['paws']+rig['leg'],float)*f
    offs = np.asarray([(dx*.31,dy*.43)]*3+[(dx*.05,load)]*5+[(tail*.61,-tail)]*len(rig['tail'])+
                      [(0,0)]*4+[(0, load*.17)]*len(rig['leg']))*f
    edge = np.asarray(((0,0),(SIZE/2,0),(SIZE-1,0),(0,SIZE/2),(SIZE-1,SIZE/2),(0,SIZE-1),(SIZE/2,SIZE-1),(SIZE-1,SIZE-1)))
    src = np.concatenate((a0,pins,edge))
    dst = np.concatenate((a1,pins+offs,edge))
    return src,dst

def bake(species, rig):
    source = SOURCE / f'{species}.webp'
    master=Image.open(source).convert('RGBA')
    def premultiply(image):
        layer=np.array(image.resize((SIZE,SIZE),Image.Resampling.LANCZOS),dtype=np.float32)
        layer[:,:,:3] *= layer[:,:,3:4]/255
        return layer
    neutral=premultiply(master)
    mouths=[premultiply(mouth_pose(master,species,amount)) if amount else neutral for amount in JAW_KEYS]
    yy,xx = np.mgrid[:SIZE,:SIZE]
    grid=np.column_stack((xx.ravel(),yy.ravel()))
    atlas=Image.new('RGBA',(SIZE*COLS,SIZE*(len(POSES)+2)))
    min_jacobian = 1
    locomotion_jacobian = 1
    recoil_jacobian=1
    beats=[*(enumerate(POSES.items())),(5,('victory',VICTORY))]
    for y,(name,keys) in beats:
        for col,k in enumerate(keys):
            raster=mouths[col] if name=='attack' else neutral
            src,dst=(articulated_pose(transform,species,rig,name,col) if name in ('attack','dodge')
                     else transfer(transform,species,rig,k,col) if name=="hurt"
                     else transform(rig,k,species=='icywolf_alpha'))
            coords=RBFInterpolator(dst,src,degree=1)(grid).reshape(SIZE,SIZE,2)
            cx,cy=coords.transpose(2,0,1)
            dxdy,dxdx=np.gradient(cx); dydy,dydx=np.gradient(cy)
            jac=(dxdx*dydy - dxdy*dydx)
            frame_ = np.stack([map_coordinates(raster[:,:,i],[cy,cx],order=1,mode='constant') for i in range(4)],axis=2)
            local_min=float(jac[frame_[:,:,3]>128].min())
            min_jacobian=min(min_jacobian,local_min)
            if name in ('attack','dodge'): locomotion_jacobian=min(locomotion_jacobian,local_min)
            if name=='hurt': recoil_jacobian=min(recoil_jacobian,local_min)
            frame_[:,:,:3] *= 255/np.maximum(1,frame_[:,:,3:4])
            frame=Image.fromarray(np.rint(frame_).clip(0,255).astype('uint8'))
            frame.putalpha(frame.getchannel('A'))
            bbox=frame.getbbox()
            assert bbox[0] > 0 and bbox[2] < SIZE and bbox[1] > 0 and bbox[3] < SIZE, (species, name, col, bbox)
            atlas.paste(frame,(col*SIZE,y*SIZE))
    assert min_jacobian > .35, (species,min_jacobian)
    assert recoil_jacobian > .45, (species,recoil_jacobian)
    assert locomotion_jacobian > .43, (species,locomotion_jacobian)
    # Loss follow-through: contact recoil, compression through the existing
    # brace with grounded paw pads, separately drawn lowered key, then the
    # unchanged settled pose at the existing 250ms time. No pose crossfade.
    offset=SIZE*len(POSES)
    atlas.paste(atlas.crop((2*SIZE,2*SIZE,3*SIZE,3*SIZE)),(0,offset))
    key_hashes={}
    last_floor=None
    brace_floor=[]
    floors=[175,170]
    for col,pose in ((1,'brace'),(5,'lower'),(6,'settled')):
        key=KEYS/f'{species}-{pose}.png'
        authored=Image.open(key).convert('RGBA')
        assert authored.size == (SIZE,SIZE)
        b=authored.getchannel('A').point(lambda x:255 if x>128 else 0).getbbox()
        assert b[0]>=2 and b[2]<=SIZE-2 and b[1]>=2 and b[3] in floors
        if last_floor is not None:
            assert b[3]==last_floor, (species,pose,b,last_floor)
        last_floor=b[3]
        atlas.paste(authored,(col*SIZE,offset))
        if pose=='brace':
            for frame_no, factor in enumerate((.35,.67,1),2):
                frame, deformation_floor=flex(authored,species,factor)
                paw_bbox=frame.getchannel('A').point(lambda x:255 if x>128 else 0).getbbox()
                assert paw_bbox[3]==last_floor, (species,frame_no,paw_bbox)
                assert abs(paw_bbox[0]-b[0])<=1 and abs(paw_bbox[2]-b[2])<=1, (species,frame_no,paw_bbox)
                atlas.paste(frame,(frame_no*SIZE,offset))
                brace_floor.append(round(deformation_floor,4))
        key_hashes[pose]=sha256(key.read_bytes()).hexdigest()
    out = OUT / f'{species}-7.webp'
    atlas.save(out,method=6,quality=84)
    return dict(source_sha256=sha256(source.read_bytes()).hexdigest(),atlas_sha256=sha256(out.read_bytes()).hexdigest(),
                bytes=out.stat().st_size, texture=list(atlas.size),frames=sum(map(len,POSES.values()))+7+len(VICTORY),
                attack_jaw_deg=list(JAW_KEYS), victory_pose_count=len(VICTORY),
                defeat_illustration_sha256=key_hashes, defeat_floor_px=last_floor, defeat_pose_count=7,
                defeat_contact_and_hold_ms=[0,250], defeat_compression_minimum_inverse_jacobian=min(brace_floor),
                minimum_locomotion_inverse_jacobian=round(locomotion_jacobian,4),
                minimum_recoil_inverse_jacobian=round(recoil_jacobian,4),
                minimum_inverse_jacobian=round(min_jacobian,4))

if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    manifest={n:bake(n,k) for n,k in RIGS.items()}
    print(json.dumps(manifest,indent=2))
