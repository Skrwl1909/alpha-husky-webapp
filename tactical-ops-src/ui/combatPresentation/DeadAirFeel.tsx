import type {CSSProperties} from "react";
import css from "./deadAirFeel.css?raw";

let feelEnabled=false;
/** Enabled by the production entry and explicitly by the B fixture. No query or storage flags. */
export function enableDeadAirFeel(){
  if(feelEnabled)return;
  feelEnabled=true;
  const style=document.createElement("style");
  style.textContent=css;
  document.head.append(style);
}
export function deadAirFeelEnabled(){return feelEnabled;}

export function ConfirmedHitAccent({x,y,angle,kind,finisher}:{
 x:number;y:number;angle:number;kind:"strike"|"rend"|"enemy";finisher:boolean;
}){
 return <div aria-hidden="true" className={`t-feel-contact t-feel-${kind}${finisher?" t-feel-finisher":""}`}
   style={{left:`${x}%`,top:`${y}%`,"--feel-angle":`${angle}deg`} as CSSProperties}>
  <svg className="t-feel-spark" viewBox="-40 -36 80 72" fill="none">
   <path className="t-feel-cut" d={kind==="rend"
    ?"M-26 12 Q-7 -23 24 -19 M-17 24 Q2 -9 31 -12"
    :"M-26 13 Q-9 -8 25 -15"} />
   <path className="t-feel-fragments" d="M-3 -8 -8 -23 M5 -1 34 2 M2 5 17 21 M-9 6 -31 15 M7 -8 13 -22" />
  </svg>
  <i className="t-feel-dust" />
 </div>;
}
