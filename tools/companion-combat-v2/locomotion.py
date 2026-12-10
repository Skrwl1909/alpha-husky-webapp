"""Canonical attack and dodge key poses for just the motivated Alpha pair.

Paw trajectories are authored separately to counterbalance arena-relative root
displacement at push-off, and open a distinct grounded dodge recovery.
Keys never alter the turn timing or identify out-of-scope species.
"""
import numpy as np

ATT=((0,0,0,0,0),(4,5,6,4,1),(7,7,15,8,2),(-6,-14,23,17,-4),
     (-13,-32,36,20,-8),(-17,-42,49,27,-11),(-10,-23,33,21,-7),(1,-3,14,8,-2),(2,3,5,3,1),(0,0,0,0,0))
DOD=((0,0,0,0,0),(3,4,8,4,2),(7,6,13,7,2),(13,10,21,13,-1),
     (18,13,34,19,-2),(14,12,28,17,-3),(5,6,16,8,-1),(3,4,10,6,1),(1,2,4,2,1),(0,0,0,0,0))
# Each row: independent far/near front and far/near back foot displacement
# from its native neutral frame. Positive X is away from the rival in unmirrored art.
# In load hind pad moves in inverse root direction to hold world contact.
ATT_FEET=(
 ((0,0),(0,0),(0,0),(0,0)),
 ((-15,0),(-15,0),(-15,0),(-15,0)),
 ((-21,0),(-21,0),(-21,0),(-21,0)),
 ((-11,-25),(-24,-11),(23,0),(23,0)),
 ((-41,-28),(-29,-19),(9,-19),(28,-28)),
 ((-41,0),(-27,-3),(10,-14),(26,-24)),
 ((-17,-14),(-15,-15),(-4,-19),(11,-17)),
 ((7,-13),(5,-14),(8,-10),(12,-14)),
 ((8,-7),(10,-9),(4,-7),(2,-4)),
 ((0,0),(0,0),(0,0),(0,0))
)
DOD_FEET=(
 ((0,0),(0,0),(0,0),(0,0)),
 ((4,0),(4,0),(4,0),(4,0)),
 ((-15,0),(-15,-12),(17,-7),(-15,0)),
 ((-42,0),(5,-22),(-42,0),(-18,-13)),
 ((-15,-24),(24,-11),(-6,-12),(14,-14)),
 ((-12,-17),(28,0),(-11,-7),(8,0)),
 ((-3,-12),(17,-13),(-9,-11),(16,-13)),
 ((-8,-10),(8,-13),(-10,-8),(11,-8)),
 ((-6,-4),(4,-4),(-3,-6),(6,-5)),
 ((0,0),(0,0),(0,0),(0,0)),
)

def articulated_pose(base_transform, species, rig, key, frame):
    """Return canonical and altered stage pins, keeping head rotation rigid."""
    scale=rig['cap']/512
    is_wolf=species=='icywolf_alpha'
    art_scale=.65
    params=(ATT if key=='attack' else DOD)[frame]
    src,dst=base_transform(rig,tuple(value*scale*art_scale for value in params),is_wolf)
    paws_at=sum(len(rig[k]) for k in ('head','neck','rib','tail'))
    paws=np.array((ATT_FEET if key=='attack' else DOD_FEET)[frame])*192/512*art_scale*(.91 if is_wolf else 1)
    # As the body reaches its original lane, land a support foot before
    # the final neutral key. Offset equals inverse stage root in atlas px.
    if frame == 8:
        if key == 'attack':
            paws[3]=(4,0)
            paws[1]=(1.0,-3.0) if is_wolf else (0.0,-4.0)
        else:
            paws[3]=(-2,0)
            paws[1]=(0.0,-4.0) if is_wolf else (1.5,-3.0)
    dst[paws_at:paws_at+4]+=paws
    leg_start=paws_at+4
    for joint,paw,weight in ((0,0,.18),(1,1,.20),(2,0,.60),(3,1,.62),(4,2,.60),(5,3,.62),(6,2,.30),(7,3,.30)):
        dst[leg_start+joint]+=paws[paw]*weight
    return src,dst
