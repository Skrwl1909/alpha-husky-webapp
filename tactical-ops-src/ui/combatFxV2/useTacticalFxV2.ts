import {useEffect,useLayoutEffect,useRef,useState,type RefObject} from "react";
import {TACTICAL_FX_V2_EVENT,resolveTacticalFxV2Mode,type TacticalFxV2Mode} from "./flag";
import {currentGsap,loadTacticalGsap,killTacticalFxV2,playAttackLunge,playFloatCallouts,playImpact,playSkillImpact,playThreatTelegraph,playTurnFocus} from "./runtime";

/** Eligible field battle only. Flag-OFF and device fallback do not load either script.
 * Cancellation guards prevent late resolution reviving closed/disabled/hidden runs. */
export function useTacticalFxV2Mode(eligible:boolean, runKey:unknown):TacticalFxV2Mode {
  const [mode,setMode]=useState<TacticalFxV2Mode>(()=>eligible&&resolveTacticalFxV2Mode()!=="off"?"css":"off");
  useEffect(()=>{
    if(!eligible){setMode("off");return;}
    let generation=0, closed=false, hidden=false;
    const refresh=()=>{
      const serial=++generation;
      const desired=resolveTacticalFxV2Mode();
      if(desired!=="gsap"){setMode(desired);return;}
      if(hidden||document.hidden){setMode("css");return;}
      if(currentGsap()){setMode("gsap");return;}
      setMode("css");
      void loadTacticalGsap().then(g=>{
        if(!closed&&generation===serial&&!hidden&&!document.hidden&&resolveTacticalFxV2Mode()==="gsap")setMode(g?"gsap":"css");
      });
    };
    const hide=()=>{hidden=true;refresh();};
    const show=()=>{hidden=false;refresh();};
    const reduced=typeof matchMedia==="function"?matchMedia("(prefers-reduced-motion: reduce)"):null;
    const colors=typeof matchMedia==="function"?matchMedia("(forced-colors: active)"):null;
    window.addEventListener(TACTICAL_FX_V2_EVENT,refresh);
    window.addEventListener("pagehide",hide);
    window.addEventListener("pageshow",show);
    document.addEventListener("visibilitychange",refresh);
    reduced?.addEventListener?.("change",refresh);
    colors?.addEventListener?.("change",refresh);
    const perfObserver=new MutationObserver(refresh);
    perfObserver.observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
    if(document.body)perfObserver.observe(document.body,{attributes:true,attributeFilter:["class"]});
    const connection=(navigator as any).connection;
    connection?.addEventListener?.("change",refresh);
    refresh();
    return ()=>{
      closed=true;++generation;
      window.removeEventListener(TACTICAL_FX_V2_EVENT,refresh);
      window.removeEventListener("pagehide",hide);
      window.removeEventListener("pageshow",show);
      document.removeEventListener("visibilitychange",refresh);
      reduced?.removeEventListener?.("change",refresh);
      colors?.removeEventListener?.("change",refresh);
      perfObserver.disconnect();connection?.removeEventListener?.("change",refresh);
    };
  },[eligible,runKey]);
  // Immediately honour authoritative run eligibility during rendering.
  return eligible?mode:"off";
}
export function useTacticalFxV2(input:{
  rootRef:RefObject<HTMLElement|null>;
  mode:TacticalFxV2Mode;
  runKey:unknown;
  activeId:string|null; attackingId:string|null; impactId:string|null;
  impactKey:number; threatKey:string; floatKey:string; skillKey:string;
}):void {
  const {rootRef,mode,runKey,activeId,attackingId,impactId,impactKey,threatKey,floatKey,skillKey}=input;
  const prev=useRef({runKey,mode,activeId,attackingId,impactKey,threatKey,floatKey,skillKey});
  useLayoutEffect(()=>{
    const root=rootRef.current;
    if(!root)return;
    const old=prev.current;
    const changedRun=old.runKey!==runKey;
    prev.current={runKey,mode,activeId,attackingId,impactKey,threatKey,floatKey,skillKey};
    if(changedRun||old.mode!=="gsap")killTacticalFxV2(root);
    if(mode!=="gsap"||!currentGsap()||document.hidden){killTacticalFxV2(root);delete root.dataset.tacticalFxGsap;return;}
    root.dataset.tacticalFxGsap=currentGsap()!.version;
    if(changedRun||old.mode!=="gsap"){
      playTurnFocus(root,activeId);if(threatKey)playThreatTelegraph(root);return;
    }
    if(old.activeId!==activeId)playTurnFocus(root,activeId);
    if(old.threatKey!==threatKey&&threatKey)playThreatTelegraph(root);
    if(old.attackingId!==attackingId&&attackingId)playAttackLunge(root,attackingId);
    if(old.impactKey!==impactKey&&impactKey>0)playImpact(root,impactId);
    if(old.floatKey!==floatKey&&floatKey)playFloatCallouts(root);
    if(old.skillKey!==skillKey&&skillKey)playSkillImpact(root);
  },[rootRef,mode,runKey,activeId,attackingId,impactId,impactKey,threatKey,floatKey,skillKey]);
  useLayoutEffect(()=>{
    const root=rootRef.current;
    if(!root)return;
    const suspend=()=>killTacticalFxV2(root);
    const visibility=()=>{if(document.hidden)suspend();};
    window.addEventListener("pagehide",suspend);
    document.addEventListener("visibilitychange",visibility);
    return ()=>{
      suspend();delete root.dataset.tacticalFxGsap;
      window.removeEventListener("pagehide",suspend);
      document.removeEventListener("visibilitychange",visibility);
    };
  },[rootRef,runKey]);
}
