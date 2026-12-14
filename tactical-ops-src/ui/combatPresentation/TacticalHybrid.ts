import {useEffect,useLayoutEffect,useRef,useState,type RefObject} from "react";
import {tacticalDamping,tacticalLens,type TacticalExchange} from "./tacticalLens";

// QA only; no URL/storage/API setting in the game.
let compare=true;
export const setTacticalHybridComparison=(on:boolean)=>{compare=on;};
export const tacticalHybridEnabled=()=>compare;
const approach=tacticalDamping();
const recover=tacticalDamping(true);

export function useTacticalMotionPolicy(enabled:boolean){
  const [standard,setStandard]=useState(false);
  useEffect(()=>{
    if(!enabled||typeof matchMedia!=="function")return;
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const colors=matchMedia("(forced-colors: active)");
    const saveData=(navigator as Navigator&{connection?:{saveData?:boolean}}).connection;
    const refresh=()=>setStandard(!reduced.matches&&!colors.matches&&!document.hidden&&!saveData?.saveData&&
      !document.documentElement.classList.contains("ah-perf-lite")&&!document.body.classList.contains("ah-perf-lite"));
    const observer=typeof MutationObserver==="function"?new MutationObserver(refresh):null;
    observer?.observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
    observer?.observe(document.body,{attributes:true,attributeFilter:["class"]});
    reduced.addEventListener?.("change",refresh);colors.addEventListener?.("change",refresh);
    document.addEventListener("visibilitychange",refresh);refresh();
    return ()=>{
      observer?.disconnect();document.removeEventListener("visibilitychange",refresh);
      reduced.removeEventListener?.("change",refresh);colors.removeEventListener?.("change",refresh);
    };
  },[enabled]);
  return enabled&&standard;
}

/** #434 accepted-event framing on the sole prerendered battlefield.
 * No new render layer, no persistent RAF, short confirmed Rend only. */
export function useTacticalHybridLens(fieldRef:RefObject<HTMLDivElement|null>,enabled:boolean,
  runId:string|null|undefined,busy:boolean,exchange:TacticalExchange|null|undefined){
  const active=useRef<{id:string;animation:Animation}|null>(null);
  const suppressed=useRef<string|null>(null);
  const stop=()=>{
    active.current?.animation.cancel();active.current=null;
    delete fieldRef.current?.dataset.tacticalShot;
  };
  useEffect(()=>{
    if(!enabled)return;
    const abort=()=>{suppressed.current=active.current?.id??null;stop();};
    const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"&&active.current)abort();};
    window.addEventListener("resize",abort);window.addEventListener("pagehide",abort);
    window.addEventListener("keydown",escape);
    const visibility=()=>{if(document.hidden)abort();};
    document.addEventListener("visibilitychange",visibility);
    return ()=>{
      abort();window.removeEventListener("resize",abort);window.removeEventListener("pagehide",abort);
      window.removeEventListener("keydown",escape);document.removeEventListener("visibilitychange",visibility);
    };
  },[enabled,runId,fieldRef]);
  useLayoutEffect(()=>{
    const field=fieldRef.current;
    if(!enabled||!busy||!field?.animate||!exchange||exchange.runId!==runId||exchange.kind!=="rend"){stop();return;}
    const id=[exchange.runId,exchange.revision,exchange.frameIndex].join(":");
    if(suppressed.current===id||exchange.contact&&active.current?.id!==id)return;
    const current=exchange.contact?getComputedStyle(field).transform:null;
    stop();
    const lens=tacticalLens(exchange);
    if(lens.zoom<1.04)return;
    const transform=(t:number)=>`translate(${lens.x*t}%, ${lens.y*t}%) scale(${1+(lens.zoom-1)*t})`;
    try{
      const frames=exchange.contact?[{transform:current??"none"},...recover.slice(1).map(t=>({transform:transform(1-t)}))]
        :approach.map(t=>({transform:transform(t)}));
      const animation=field.animate(frames,{duration:exchange.contact?160:exchange.contactMs,fill:exchange.contact?"none":"forwards"});
      active.current={id,animation};field.dataset.tacticalShot=exchange.contact?"contact":"rend";
      if(exchange.contact)animation.onfinish=()=>{if(active.current?.animation===animation)stop();};
    }catch{suppressed.current=id;stop();}
  },[fieldRef,enabled,runId,busy,exchange]);
  useLayoutEffect(()=>stop,[fieldRef]);
}
