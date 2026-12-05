import {useLayoutEffect,useRef,useSyncExternalStore,type CSSProperties} from "react";
import {readCombatPresentation,subscribeCombatPresentation,type RC4Clip,type RC4Direction} from "./observer";
import {RC4_ATLAS,rc4Path} from "./atlas";

type Active=NonNullable<ReturnType<typeof readCombatPresentation>["active"]>;
const media="(prefers-reduced-motion: reduce)";
const motionQuery=()=>typeof matchMedia!=="undefined"?matchMedia(media):null;
function subscribeMotion(listener:()=>void){
  const query=motionQuery();
  query?.addEventListener?.("change",listener);
  return ()=>query?.removeEventListener?.("change",listener);
}
const motionReduced=()=>motionQuery()?.matches??false;
const SSR:ReturnType<typeof readCombatPresentation>={enabled:false,active:null};
const serverState=()=>SSR;
export function useRC4CombatPresentation(runId:string|null) {
  const snapshot=useSyncExternalStore(subscribeCombatPresentation,readCombatPresentation,serverState);
  const reduced=useSyncExternalStore(subscribeMotion,motionReduced,()=>false);
  return !reduced&&snapshot.active?.runId===runId?snapshot.active:null;
}
const rows={front:0,left:1,back:2,right:3} satisfies Record<RC4Direction,number>;
const duration=(clip:RC4Clip)=>clip==="hound-bulwark-down"?350:clip==="hound-bulwark-hit"?290:260;

export function RC4Atlas({active,clip,direction,className,style}:{
  active:Active;clip:RC4Clip;direction:RC4Direction;className?:string;style?:CSSProperties;
}) {
  const ref=useRef<HTMLSpanElement>(null);
  const sheet=RC4_ATLAS[clip];
  const initial=active.phase==="approach"?0:sheet.contact;
  const y=rows[direction]/3*100;
  useLayoutEffect(()=>{
    const node=ref.current;
    if(!node)return;
    let raf=0,previous=-1;
    function frame(now:number) {
      // Match the existing held contact exactly: schedule only frames strictly
      // before contact here and start the authored contact frame on the signal.
      const progress=active.phase==="approach"
        ?Math.max(0,(now-active.start)/active.contactMs)
        :Math.max(0,(now-(active.contactAt??now))/duration(clip));
      const col=active.phase==="approach"
        ?Math.min(sheet.contact-1,Math.floor(progress*sheet.contact))
        :Math.min(sheet.columns-1,sheet.contact+Math.floor(progress*(sheet.columns-sheet.contact)));
      const column=Math.max(0,col);
      if(column!==previous&&node){node.style.backgroundPosition=`${column/(sheet.columns-1)*100}% ${y}%`;node.dataset.rc4Frame=String(column);previous=column;}
      if(progress<1)raf=requestAnimationFrame(frame);
    }
    frame(active.phase==="contact"?(active.contactAt??performance.now()):performance.now());
    return ()=>cancelAnimationFrame(raf);
  },[active,clip,sheet,y]);
  return <span ref={ref} className={className} aria-hidden="true" data-rc4-clip={clip}
    data-rc4-phase={active.phase} data-rc4-frame={initial} data-rc4-facing={direction}
    style={{display:"block",aspectRatio:"144 / 160",pointerEvents:"none",backgroundImage:`url("${rc4Path(clip)}")`,
      backgroundRepeat:"no-repeat",backgroundSize:`${sheet.columns*100}% 400%`,
      backgroundPosition:`${initial/(sheet.columns-1)*100}% ${y}%`,...style}} />;
}
