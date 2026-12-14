import {projectCourierField} from "../../spatial/courierProjection";
import {useEffect,useLayoutEffect,useRef,useState,type RefObject} from "react";
import type {CombatUnit} from "../../combat/types";

type Contact={targetId:string;kind:"strike"|"rend"};
type Instance={render:(units:readonly CombatUnit[],busy:boolean,contact?:Contact|null)=>string[];projection:(c:number,r:number)=>number[];dispose:()=>void};
type Factory={mount(canvas:HTMLCanvasElement,field:HTMLDivElement,options:{low:boolean;signal:AbortSignal;lost:()=>void}):Promise<Instance>};
const host=()=>window as Window & {AHCourierSpatialV1?:Factory};
const source="/js/courier_spatial_v1.js?v=relay-cinder-v1";
let pending:Promise<Factory>|null=null;
let enabledHere=true;
export const setCourierSpatialComparison=(enabled:boolean)=>{enabledHere=enabled};
function load():Promise<Factory>{
  const existing=host().AHCourierSpatialV1;
  if(existing)return Promise.resolve(existing);
  if(pending)return pending;
  pending=new Promise((resolve,reject)=>{
    const tag=document.createElement("script");
    const done=(error?:Error)=>{
      clearTimeout(timeout);tag.remove();
      const api=host().AHCourierSpatialV1;
      if(!error&&api)resolve(api);else reject(error??new Error("Courier renderer missing"));
    };
    const timeout=setTimeout(()=>done(new Error("Courier renderer timeout")),4500);
    tag.src=source;tag.async=true;tag.onload=()=>done();tag.onerror=()=>done(new Error("Courier renderer unavailable"));
    document.head.append(tag);
  });
  void pending.catch(()=>{pending=null;});
  return pending;
}

export function useCourierSpatial(active:boolean,fieldRef:RefObject<HTMLDivElement|null>,units:readonly CombatUnit[],busy:boolean,contact:Contact|null){
  const [ready,setReady]=useState(false);
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const instance=useRef<Instance|null>(null);
  const invalidate=useRef<(()=>void)|null>(null);
  const current=useRef({units,busy,contact});
  current.current={units,busy,contact};
  const activeHere=active&&enabledHere;
  useLayoutEffect(()=>{invalidate.current?.();},[units,busy,contact]);
  useEffect(()=>{
    if(!activeHere||!fieldRef.current||!canvasRef.current||!window.WebGL2RenderingContext||!window.ResizeObserver)return;
    const c=canvasRef.current,field=fieldRef.current;
    const reduce=matchMedia("(prefers-reduced-motion: reduce)");
    const colors=matchMedia("(forced-colors: active)");
    const connection=(navigator as Navigator&{connection?:{saveData?:boolean};deviceMemory?:number});
    const proceed=()=>!reduce.matches&&!colors.matches&&!connection.connection?.saveData&&
      !(connection.deviceMemory&&connection.deviceMemory<4);
    if(!proceed())return;
    const abort=new AbortController();
    let raf=0,elapsed=0,degraded=false,shown=false,steps=0,last=0;
    const clear=()=>{
      for(const el of field.querySelectorAll("[data-courier-gpu]"))el.removeAttribute("data-courier-gpu");
    };
    const rollback=()=>{
      if(degraded)return;
      degraded=true;abort.abort();
      cancelAnimationFrame(raf);clear();setReady(false);
      instance.current?.dispose();instance.current=null;
    };
    const render=()=>{
      raf=0;
      if(!instance.current||degraded||document.hidden||!proceed()||(!shown&&(current.current.busy||field.closest(".t-battle")?.getAttribute("data-decision")==="TARGET")))return;
      try{
        const moving=!!field.querySelector(".t-token[data-motion-path]");
        const now=performance.now();
        if(moving&&now-last<27){schedule();return;}
        last=now;
        const started=performance.now();
        const cards=new Set(instance.current.render(current.current.units,current.current.busy,current.current.contact));
        // No synchronous GPU fence. Repeated expensive submissions trigger
        // fallback rather than make touch input wait indefinitely.
        const ms=performance.now()-started;
        elapsed=ms>42?elapsed+1:Math.max(0,elapsed-1);
        if(shown&&elapsed>=4){rollback();return;}
        for(const el of field.querySelectorAll<HTMLElement>(".t-token[data-visual-unit]")){
          const yes=cards.has(el.dataset.visualUnit??"");
          if(yes&&!el.hasAttribute("data-courier-gpu"))el.setAttribute("data-courier-gpu","");
          else if(!yes&&el.hasAttribute("data-courier-gpu"))el.removeAttribute("data-courier-gpu");
        }
        if(!shown){shown=true;setReady(true);}
        if(!moving)steps=0;
        else if(++steps<18)schedule();
      }catch{rollback();}
    };
    const schedule=()=>{if(!raf&&!degraded)raf=requestAnimationFrame(render);};
    invalidate.current=schedule;
    const resize=new ResizeObserver(schedule);resize.observe(field);
    const dom=new MutationObserver(schedule);
    dom.observe(field,{childList:true,subtree:true,attributes:true,attributeFilter:["src","data-unit-frame","data-motion-path","class"]});
    field.addEventListener("load",schedule,true);
    document.addEventListener("visibilitychange",schedule);
    const preference=()=>{if(!proceed())rollback();};
    reduce.addEventListener("change",preference);colors.addEventListener("change",preference);
    void load().then(api=>abort.signal.aborted?null:api.mount(c,field,{
      low:!!document.querySelector(".ah-perf-lite")||field.clientWidth<600,
      signal:abort.signal,lost:rollback,
    })).then(next=>{
      if(!next)return;
      if(abort.signal.aborted){next.dispose();return;}
      instance.current=next;
      // Calibrate the GPU camera to the established normalized authority
      // projection before hiding anything. A drift is a full presentation fallback.
      for(const [col,row] of [[0,0],[9,6],[9,0]]){
        const {x,y}=projectCourierField(col,row);
        const [px,py]=next.projection(col,row);
        if(Math.abs(px-x)>.05||Math.abs(py-y)>.05){rollback();return;}
      }
      schedule();
    }).catch(rollback);
    return ()=>{
      abort.abort();cancelAnimationFrame(raf);invalidate.current=null;
      clear();setReady(false);resize.disconnect();dom.disconnect();
      field.removeEventListener("load",schedule,true);
      document.removeEventListener("visibilitychange",schedule);
      reduce.removeEventListener("change",preference);colors.removeEventListener("change",preference);
      instance.current?.dispose();instance.current=null;
    };
  },[activeHere,fieldRef]);
  return {ready:activeHere&&ready,canvasRef};
}
