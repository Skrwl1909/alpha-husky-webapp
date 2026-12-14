import {reframeCourierPoint} from "../../spatial/courierProjection";
import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject} from "react";
import {courierDamping,courierLens,type CourierExchange} from "./courierCamera";

const approach=courierDamping();
const exit=courierDamping(true);

// In-memory comparison seam. Not wired to URL, storage or an exposed global.
let spatialEnabled=true;
export function setCourierRoomComparison(enabled:boolean){spatialEnabled=enabled;}

export function useCourierRoom(enabled:boolean, runId:string|null|undefined, busy:boolean, exchange:CourierExchange|null|undefined){
  const fieldRef=useRef<HTMLDivElement>(null);
  const nearRef=useRef<HTMLDivElement>(null);
  const farRef=useRef<HTMLDivElement>(null);
  const [permitted,setPermitted]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const effects=useRef<Animation[]>([]);
  const active=useRef<string|null>(null);
  const suppressed=useRef<string|null>(null);
  const stop=()=>{
    for(const fx of effects.current)fx.cancel();
    effects.current=[];
    delete fieldRef.current?.dataset.courierShot;
    active.current=null;
  };
  useEffect(()=>{
    if(!enabled||!spatialEnabled||typeof matchMedia!=="function"||!globalThis.MutationObserver||!Element.prototype.animate||
      !globalThis.CSS?.supports("mask-image","linear-gradient(black,transparent)"))return;
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const colors=matchMedia("(forced-colors: active)");
    if(!reduced.addEventListener || !colors.addEventListener)return;
    const update=()=>setPermitted(!reduced.matches&&!colors.matches&&!document.hidden&&
      !document.querySelector("html.ah-perf-lite,body.ah-perf-lite"));
    const watcher=new MutationObserver(update);
    watcher.observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
    watcher.observe(document.body,{attributes:true,attributeFilter:["class"]});
    reduced.addEventListener("change",update);
    colors.addEventListener("change",update);
    document.addEventListener("visibilitychange",update);
    update();
    return ()=>{
      watcher.disconnect();
      reduced.removeEventListener("change",update);
      colors.removeEventListener("change",update);
      document.removeEventListener("visibilitychange",update);
    };
  },[enabled]);
  const permittedHere=enabled&&spatialEnabled&&permitted;
  useLayoutEffect(()=>{
    setLoaded(false);
    suppressed.current=null;
    return stop;
  },[runId,enabled]);
  useEffect(()=>{
    if(!permittedHere)return;
    // Sky/window sizing can change in Telegram. Drop the current shot
    // instead of reprojecting an active camera across a resize.
    const skip=()=>{suppressed.current=active.current;stop();};
    const key=(e:KeyboardEvent)=>{if(e.key==="Escape"&&active.current)skip();};
    window.addEventListener("keydown",key);
    window.addEventListener("resize",skip);
    return ()=>{
      window.removeEventListener("keydown",key);
      window.removeEventListener("resize",skip);
      skip();
    };
  },[permittedHere]);
  useLayoutEffect(()=>{
    const field=fieldRef.current;
    if(!field||!permittedHere||!loaded||!busy||!exchange||exchange.runId!==runId){
      stop();return;
    }
    const id=[exchange.runId,exchange.revision,exchange.frameIndex].join(":");
    if(suppressed.current===id)return;
    if(exchange.contact&&active.current!==id)return; // don't start late if the view or art had not mounted
    const framed=field.closest("[data-courier-spatial]") ?
      {...exchange, from:reframeCourierPoint(exchange.from), target:reframeCourierPoint(exchange.target)} : exchange;
    const lens=courierLens(framed);
    const old=exchange.contact?[field,nearRef.current,farRef.current].map(el=>el?getComputedStyle(el).transform:"none"):null;
    stop();
    active.current=id;
    field.dataset.courierShot=exchange.contact?"contact":exchange.kind;
    const scope=(t:number,x:number,y:number,scale:number)=>"translate("+x*t+"%,"+y*t+"%) scale("+String(1+(scale-1)*t)+")";
    const animate=(el:HTMLDivElement|null,index:number,x:number,y:number,zoom:number)=>{
      if(!el)return;
      const frames=exchange.contact
        ? [{transform:old?.[index]??"none",offset:0,easing:"linear"},
           {transform:scope(.94,x,y,zoom),offset:.18,easing:"cubic-bezier(.16,.66,.3,1)"},
           ...exit.slice(1).map((t,i)=>({transform:scope(.94*(1-t),x,y,zoom),offset:.18+.82*(i+1)/(exit.length-1)}))]
        : approach.map(t=>({transform:scope(t,x,y,zoom)}));
      effects.current.push(el.animate(frames,{
        duration:exchange.contact?Math.min(286,exchange.kind==="rend"?278:235):exchange.contactMs,
        fill:exchange.contact?"none":"forwards",
      }));
    };
    try {
      animate(field,0,lens.x,lens.y,lens.zoom);
      // Same movement, opposite-scale parallax: nearby cable gantry moves
      // faster, distant ridge slower. These are noninteractive plates.
      animate(nearRef.current,1,lens.x*.24,lens.y*.16,1.035);
      animate(farRef.current,2,-lens.x*.19,-lens.y*.13,1.023);
    } catch {suppressed.current=id;stop();}
  },[permittedHere,loaded,busy,exchange,runId]);
  return {fieldRef,nearRef,farRef,ready:permittedHere&&loaded,setLoaded};
}
export function CourierPlates({art,far,near,exchange}:{art:string;far:RefObject<HTMLDivElement|null>;near:RefObject<HTMLDivElement|null>;exchange?:CourierExchange|null}){
  const artStyle={backgroundImage:'url("'+art+'")'};
  const contact=exchange?.contact?exchange:null;
  return <>
    <div aria-hidden="true" className="t-courier-depth t-courier-far" ref={far} style={artStyle}/>
    <div aria-hidden="true" className="t-courier-depth t-courier-near" ref={near} style={artStyle}/>
    <div aria-hidden="true" className="t-courier-air"/>
    {contact&&<i aria-hidden="true" className="t-courier-light" data-material={contact.kind}
      key={contact.revision+":"+contact.frameIndex}
      style={{"--contact-x":contact.target.x+"%","--contact-y":contact.target.y+"%"} as CSSProperties}/>}
  </>;
}
