"""CPU source registration for the small lower-jaw hinge in the Alpha pair.

Never translates the head sprite or a whole portrait. Native source is the
checked-in canon. The inside-mouth plate is an authored tiny tone silhouette,
not a texture replacement of muzzle, cheek, collar or markings.
"""
from PIL import Image, ImageDraw, ImageFilter
from math import cos, sin, radians

# Upper lip follows the observed original mouth seam; jaw mask follows the
# lower lip and chin up to the posterior hinge. Values are native source px.
REGISTRATION = {
    "husky_alpha": {
        "seam": [(112,134),(119,139),(129,142),(139,141),(148,139),(154,135)],
        "jaw": [(112,133),(119,137),(129,140),(139,140),(148,137),(155,134),
                (151,145),(143,149),(132,151),(121,148),(115,144)],
        "hinge": (154,134), "gum": (92,49,57,255), "inside": (26,27,37,255),
    },
    "icywolf_alpha": {
        "seam": [(63,149),(69,153),(77,155),(86,154),(94,151),(100,147)],
        "jaw": [(63,148),(69,151),(77,153),(86,152),(95,149),(101,147),
                (97,155),(89,160),(79,162),(70,160),(65,156)],
        "hinge": (100,147), "gum": (102,72,77,255), "inside": (45,45,56,255),
    },
}
# Short move within the jaw joint only; no artificial bite event. Closure
# just after the mechanical contact avoids a frozen-open cartoon mouth.
JAW_KEYS = (0,0,0,5,11,19,13,5,0,0)

def rotate_point(point, center, deg):
    a = radians(deg)
    x, y = (point[i]-center[i] for i in range(2))
    return round(center[0]+x*cos(a)-y*sin(a),3),round(center[1]+x*sin(a)+y*cos(a),3)

def mouth_pose(master, species, amount):
    if not amount:
        return master
    cfg = REGISTRATION[species]
    hinge, seam = cfg["hinge"], cfg["seam"]
    jaw_mask = Image.new("L", master.size)
    ImageDraw.Draw(jaw_mask).polygon(cfg["jaw"], fill=255)
    # Pixel samples are still from sign-off canonical art. Small native blur
    # keeps the transition between the rotated jaw and stationary neck soft.
    jaw = Image.composite(master, Image.new("RGBA",master.size), jaw_mask.filter(ImageFilter.GaussianBlur(.55)))
    moved = jaw.rotate(amount,Image.Resampling.BICUBIC,center=hinge)
    lower = [rotate_point(pt,hinge,-amount) for pt in seam]
    painted = master.copy()
    d = ImageDraw.Draw(painted)
    d.polygon(seam + list(reversed(lower)),fill=cfg["inside"])
    if amount>=8:
        # Provide a small inner-mouth plane only where the opening exposes it.
        gums = [((seam[i][0]+3*lower[i][0])/4,(seam[i][1]+3*lower[i][1])/4) for i in range(1,len(seam)-1)]
        preserve_hinge=gums[-1]
        d.polygon([*gums,preserve_hinge,*reversed(lower[1:-1])],fill=cfg["gum"])
        # One small upper-canine accent; never add a blood/pain mark.
        d.polygon([seam[1],(seam[1][0]+4,seam[1][1]+1),(seam[1][0]+2,seam[1][1]+4)],fill=(229,226,216,255))
    painted.alpha_composite(moved)
    return painted
