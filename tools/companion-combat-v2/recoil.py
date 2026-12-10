"""Planted weight transfer for the two selected hero companions on confirmed contact."""
import numpy as np
# shoulder compression, lateral sternum displacement, pelvis counterweight;
# native coordinates are scaled per source instead of pushing an entire portrait.
MOTION={
  "husky_alpha": (
      (0,0,0),(6.8,9.5,3.4),(11.2,9.4,5.2),(8.7,6.9,3.5),
      (5.1,3.8,1.5),(2.1,1.2,.55),(0,0,0),
  ),
  "icywolf_alpha": (
      (0,0,0),(5.2,7.8,3.8),(10.8,9.8,5.4),(9.5,6.9,4.5),
      (5.6,4.3,2.4),(2.3,1.3,1.1),(0,0,0),
  )
}
def transfer(base_transform, species, rig, pose, frame):
    src,dst=base_transform(rig,pose,species=="icywolf_alpha")
    load, retreat, pelvis = MOTION[species][frame]
    off=192/512
    rib=len(rig['head'])+len(rig['neck'])
    # Front chest (first three rib pins) absorbs compression; the rest shift
    # less. The hips push toward grounded rear paws and the elbows flex
    # with the chest. All four paw pins remain unchanged.
    dst[rib:rib+5]+=np.array(((retreat,load),(.8*retreat,.83*load),
        (.66*retreat,.65*load),(.38*retreat,.58*load),(.25*retreat,.49*load)))*off
    tail=rib+len(rig['rib'])
    paw=tail+len(rig['tail'])
    leg=paw+4
    dst[leg:leg+8]+=np.array(((.62*retreat,.46*load),(.43*retreat,.40*load),
        (.50*retreat,.22*load),(.47*retreat,.20*load),(.30*pelvis,.22*load),
        (.26*pelvis,.22*load),(pelvis,.5*load),(.78*pelvis,.37*load)))*off
    return src,dst
