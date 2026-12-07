#!/usr/bin/env python3
"""Produce a silent, phone-sized visual comparison from the shipped atlas."""
import argparse
import json
import math
from pathlib import Path
import subprocess
from PIL import Image, ImageDraw, ImageFont, ImageEnhance

root = Path(__file__).resolve().parent.parent

def font(size):
    try:
        return ImageFont.truetype('DejaVuSans.ttf',size)
    except OSError:
        return ImageFont.load_default(size=size)

def main(source,dest):
    cfg=json.loads((root/'tools/pet-motion/rustypup.json').read_text())
    atlas=Image.open(root/'images/pet_motion/v1/rustypup-1.webp').convert('RGBA')
    W,H=720,640
    bg=Image.new('RGBA',(W,H),'#121922')
    d=ImageDraw.Draw(bg)
    for y in range(H):
        d.line((0,y,W,y),fill=(15+y//48,22+y//34,31+y//29))
    d.rectangle((32,132,345,485),fill='#1d2935',outline='#394a56',width=2)
    d.rectangle((375,132,688,485),fill='#1d2935',outline='#936535',width=2)
    for x in (32,375):
        d.line((x+28,423,x+284,423),fill='#536577',width=2)
    d.text((32,26),'ALPHA HUSKY / PET MOTION V1',font=font(19),fill='#84c7dc')
    d.text((32,59),'Rusty Pup',font=font(46),fill='#f1eeee')
    d.text((56,152),'A  ·  ORIGINAL',font=font(20),fill='#c1cdda')
    d.text((399,152),'B  ·  2.5D RIG',font=font(20),fill='#ffcc8f')
    orig=Image.open(source).convert('RGBA')
    fW,fH=cfg['frameW'],cfg['frameH']
    factor=1.30
    factorOrig=cfg['scale']*factor*512/orig.width
    orig=orig.resize(tuple(round(v*factorOrig) for v in orig.size),Image.Resampling.LANCZOS)
    dx=int(186-(cfg['originX']/512)*orig.width)
    bg.alpha_composite(orig,(dx,423-orig.getbbox()[3]))
    fps=30
    pipe=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgba','-s',f'{W}x{H}','-r',str(fps),'-i','-','-vf','format=yuv420p','-c:v','libx264','-preset','fast','-crf','18','-movflags','+faststart',str(dest)],stdin=subprocess.PIPE)
    names=['Blink, chassis movement and segmented tail','Alternating feet and articulated shoulders','Anticipation, strike and recovery','Recoil, closing lenses and recovery','Lift, signal flare in the lenses and settle','Dimmed lenses and a low resting pose','Folded plating, lowered head and dark lenses']
    for row, clip in enumerate(cfg['clips']):
        length = clip['frames']/clip['fps']
        seconds=max(2.35,length*1.65)
        for i in range(round(seconds*fps)):
            t=i/fps
            # Replay short action after a readable pause. Resting clips loop.
            if clip['loop']:
                n=int(t*clip['fps'])%clip['frames']
            else:
                n=min(clip['frames']-1,int((t % (seconds/2))*clip['fps']))
            pic=bg.copy()
            frame=atlas.crop((n*fW,row*fH,(n+1)*fW,(row+1)*fH)).resize((round(fW*factor),round(fH*factor)),Image.Resampling.LANCZOS)
            pic.alpha_composite(frame,(int(535-cfg['anchor'][0]*factor),round(423-cfg['anchor'][1]*factor)))
            draw=ImageDraw.Draw(pic)
            draw.text((32,508),f'{row+1:02}  {clip["name"].upper()}',font=font(34),fill='#ffc27c')
            draw.text((32,559),names[row],font=font(18),fill='#c0cedb')
            draw.text((32,601),'Original illustration · same character · motion only',font=font(16),fill='#88a4b5')
            pipe.stdin.write(pic.tobytes())
    pipe.stdin.close()
    if pipe.wait():
        raise RuntimeError('FFmpeg failed')

if __name__=='__main__':
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('source',type=Path); args.add_argument('dest',type=Path)
    p=args.parse_args()
    main(p.source,p.dest)
