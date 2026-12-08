#!/usr/bin/env python3
"""Render side-by-side motion review for the six source kits (no web dependencies)."""
import argparse
import json
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

PAIRS = [('DEFAULT_PUP','Default Pup'),('ICY_WOLF','Icy Wolf'),('RUSTY_PUP','Rusty Pup')]
STATES = [('idle','idle'),('walk','walk-a'),('attack','contact'),('hurt','hurt'),
          ('victory','victory'),('sleep','sleep'),('defeat','defeat')]
W,H,PORT,FPS = 768,432,254,24
FONT='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
def font(size):
    return ImageFont.truetype(FONT,size)

def load(directory):
    m=json.loads((directory/'review-atlas.json').read_text())
    a=Image.open(directory/'review-atlas.webp')
    return {key:([a.crop((x*192,data['row']*192,(x+1)*192,(data['row']+1)*192))
                   for x in range(data['frames'])], data['fps']) for key,data in m['rows'].items()}

def compose(title,state, left,right, t):
    card=Image.new('RGB',(W,H),'#141c29')
    d=ImageDraw.Draw(card)
    d.text((24,17),'ALPHA HUSKY  /  FROST & EMBER',fill='#88a8bf',font=font(14))
    d.text((24,42),title+'  /  '+state.upper(),fill='#eef4ff',font=font(26))
    for i,(frames,fps,status) in enumerate((left,right)):
        label = 'JUVENILE' if i==0 else 'EVOLUTION CANDIDATE (NOT BOUND)'
        x=24+i*366
        d.rounded_rectangle((x,90,x+353,406),radius=12,fill='#233247',outline='#40536b')
        d.text((x+15,105),label,fill='#a5c3d8',font=font(13))
        d.line((x+28,369,x+325,369),fill='#43596b',width=1)
        frame=frames[(int(t*fps) % len(frames)) if fps else 0]
        sprite=frame.resize((PORT,PORT),Image.Resampling.LANCZOS)
        card.paste(sprite,(x+50,139),sprite)
        d.text((x+15,382),status,fill=('#ffd58a' if 'HOLD' in status else '#a5e3e4'),font=font(12))
    return card

def export(directory,output):
    cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24',
         '-video_size',f'{W}x{H}','-framerate',str(FPS),'-i','-','-an','-c:v','libx264','-preset','medium',
         '-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',str(output)]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as enc:
        for prefix,title in PAIRS:
            dirs=[directory/f'AH_{prefix}_{form}'/'checkpoint' for form in ('PUP','EVOLVED_CANDIDATE')]
            data=[load(x) for x in dirs]
            for state,ref in STATES:
                pair=[]
                for i,source in enumerate(dirs):
                    frames,fps=data[i].get(state,([],0))
                    if state=='idle':
                        status='V2 IDLE / DRAFT' if i==0 else 'IDLE / ART REVIEW ONLY'
                    elif state=='sleep':
                        status='SLEEP / PREVIEW ONLY'
                    elif frames:
                        status='HOLD / MOTION TEST, NOT GAMEPLAY'
                    else:
                        status='HOLD / SOURCE POSE ONLY'
                        frames=[Image.open(source/f'pose-{ref}.png')]
                    pair.append((frames,fps,status))
                for i in range(2*FPS):
                    enc.stdin.write(compose(title,state,*pair,i/FPS).tobytes())
        enc.stdin.close()
        if enc.wait():
            raise RuntimeError('FFmpeg video failed')

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('checkpoints',type=Path)
    ap.add_argument('output',type=Path)
    args=ap.parse_args()
    export(args.checkpoints,args.output)
