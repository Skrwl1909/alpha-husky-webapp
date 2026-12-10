from PIL import Image
import numpy as np
from scipy.interpolate import RBFInterpolator as TPS
from scipy.ndimage import map_coordinates
# Manually registered material pins in the 192px loss recoil artwork.
# (head, ruff, shoulder, hip / hinge, tail; all four paw pads fixed)
BEATS={
    'husky_alpha': ([(53,89),(66,87),(54,113),(66,116),(88,121),(106,130),(130,120),(131,135),(147,83),(150,106)],
                    [(40,170),(62,170),(120,167),(157,169)]),
    'icywolf_alpha': ([(29,78),(48,78),(31,100),(48,104),(69,111),(89,123),(109,109),(117,125),(142,117),(158,138)],
                    [(19,163),(43,165),(94,160),(154,161)])
}
D = [(1,7),(2,6),(4,8),(3,8),(2,7),(1,8),(-1,10),(-1,6),(1,5),(0,6)]

def flex(img, species, factor):
    p, paws=BEATS[species]
    edge=[(0,0),(96,0),(191,0),(0,96),(191,96),(0,191),(96,191),(191,191)]
    # Locked contacts include neighboring pad silhouette and floor edge,
    # not merely ankles that might leave pad pixels sliding.
    floor=[(x+dx,y+dy) for (x,y) in paws for dx,dy in ((0,0),(-5,1),(5,1),(0,-2))]
    src=np.array(p+floor+edge)
    dst=src+np.array(D+[(0,0)]*(len(floor)+len(edge)))*factor
    yy,xx=np.mgrid[:192,:192]
    grid=np.column_stack((xx.ravel(),yy.ravel()))
    cx,cy=TPS(dst,src,degree=1)(grid).reshape(192,192,2).transpose(2,0,1)
    raster=np.array(img).astype(float)
    raster[:,:,:3]*=raster[:,:,3:4]/255
    out=np.stack([map_coordinates(raster[:,:,i],[cy,cx],order=1,mode='constant') for i in range(4)],axis=2)
    out[:,:,:3] *= 255/np.maximum(1,out[:,:,3:4])
    dxdy,dxdx=np.gradient(cx); dydy,dydx=np.gradient(cy)
    jac=(dxdx*dydy - dxdy*dydx)
    assert jac[out[:,:,3]>128].min()>.5
    return Image.fromarray(np.rint(out).clip(0,255).astype('uint8')), float(jac[out[:,:,3]>128].min())
