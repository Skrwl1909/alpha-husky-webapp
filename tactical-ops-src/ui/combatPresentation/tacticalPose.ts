/** Pixel-space enclosures from the existing verified four-facing atlases.
 * The last 24 rows, including the common planted foot line at y=180, never move.
 * No source sprite, weapon, skin key or atlas slot is generated or replaced. */
const bands=[0,16,30,44,58,74,90,108,126,144,160,184];
export function hybridIdleSlices(phase:number,lateral:boolean,active:boolean){
  const breath=.5-.5*Math.cos(phase*Math.PI*2);
  const sway=Math.sin(phase*Math.PI*2)*(lateral?1.45:.62);
  const rise=(y:number)=>y>=160?0:-(active?2.4:2.0)*breath*((160-y)/160)**1.45;
  return bands.slice(0,-1).map((from,i)=>{
    const to=bands[i+1], y0=Math.max(0,Math.round(from+rise(from))), y1=Math.round(to+rise(to));
    const mid=(from+to)*.5;
    const shift=mid>=160?0:Math.round(sway*(160-mid)/160);
    return {from,to,y0,y1,shift};
  });
}
/** Consume the authored stride cells across the accepted presentation duration,
 * then plant for the final beat; never extend the legal movement window. */
export function hybridStrideCell(ms:number,duration:number,distance:number){
  const progress=Math.max(0,Math.min(1,ms/Math.max(1,duration)));
  if(ms>=Math.max(1,duration)*plantProgress)return 1;
  const cycle=(progress/plantProgress)*(distance>=3?2:1);
  return 2+Math.min(7,Math.floor((cycle%1)*8));
}
export const hybridSkinScale=(presence:number,compactBoard=false)=>
  (compactBoard?1.08:1.30)+Math.min(1,Math.max(0,presence))*(compactBoard?.16:.35);

/** Positional travel ends when the stance returns. Keep the accepted final
 * coordinates and original duration; never add a fifth beat to a command. */
export const plantProgress=.88;
export function groundedTraversalFrames<T extends {translate:string;offset:number}>(frames:readonly T[]){
  const end=frames.at(-1);
  if(!end||frames.length<2)return frames.map(f=>({...f}));
  return [...frames.map(f=>({...f,offset:f.offset*plantProgress})),{...end,offset:1}];
}
/** A directional impulse in sprite space. The supporting foot and legal cell
 * do not move. Zero on unknown or non-physical directions. */
export function hitBodyImpulse(t:number,x:number,y:number){
  if(![t,x,y].every(Number.isFinite))return {x:0,y:0};
  const p=Math.max(0,Math.min(1,t/140));
  if(p>=1)return {x:0,y:0};
  const force=p<.18?(.35+.65*p/.18):(1-p)/.82;
  return {x:Math.max(-1,Math.min(1,x))*4*force,y:Math.max(-1,Math.min(1,y))*3*force};
}
export function anchoredBodySlices(x:number,y:number){
  const lift=(v:number)=>v>=160?0:y*((160-v)/160)**1.5;
  return bands.slice(0,-1).map((from,i)=>{
    const to=bands[i+1],mid=(from+to)*.5;
    return {from,to,y0:Math.max(0,Math.round(from+lift(from))),y1:Math.round(to+lift(to)),
      shift:mid>=160?0:Math.round(x*((160-mid)/160)**1.25)};
  });
}
