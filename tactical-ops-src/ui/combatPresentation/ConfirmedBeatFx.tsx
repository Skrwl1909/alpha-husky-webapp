import {useId, type CSSProperties} from "react";
import {SIGNATURE} from "./signatureShapes";
import type {ConfirmedBeat} from "./confirmedBeat";

const strokes: Record<ConfirmedBeat["kind"], string> = {
 frost:"M-22 9Q-7 -7 16 -10 M-8 -3l4 -9 5 5 8 -5 M4 6l7 -1 6 -5",
 steel:"M-23 10Q-6 -16 21 -14 M-14 16Q0 -5 19 -6 M0 -9l-3 -8 M14 -4l8 -4",
 precision:"M-20 0h17 M1 0h19 M8 -5l5 5 -5 5 M-2 0l6 -8 M-2 0l6 8",
 claw:"M-13 9l10 -16 M-4 12l10 -17 M5 10l9 -15",
 machine:"M-17 0l10 -4 8 4 11 -3 M1 1l-3 9 M6 -3l6 -5 M6 4l9 4",
 kinetic:"M-15 4l10 -5 10 1 9 -3 M0 0l-3 8 M0 0l4 -7",
 mend:"M-11 7Q-15 -1 -5 -8 M10 7Q15 -2 6 -8 M0 5v-11 M-4 -1h8",
 guard:"M-11 -7 0 -12 11 -7v8L8 7 0 12 -8 7 -11 1Z M-7 -4 0 -7 7 -4",
 bleed:"M-9 -5l-2 9 M0 -9l1 12 M9 2v6",
 rally:"M-14 6l7-8 7 8 M0 4l8-9 8 9 M-1-4l6-7 5 5",
 slow:"M-13 -8l6 6 6 -6 M1 -8l6 6 6 -6 M-8 1L0 9l8 -8",
 pressure:"M-15 -7v-4h6 M15 -7v-4H9 M-15 7v4h6 M15 7v4H9 M-8 0h16 M0 -3v6"
};
const ground="M-20 16q20 9 40 0 M-12 17l-5 2 M12 17l5 2";

/** One bounded, pointer-transparent stamp on the accepted receiver. */
export function ConfirmedBeatFx({beat,x,y,angle}:{beat:ConfirmedBeat;x:number;y:number;angle:number}) {
 const id=useId();
 const plate=Object.hasOwn(SIGNATURE,beat.kind)?SIGNATURE[beat.kind as keyof typeof SIGNATURE]:undefined;
 return <svg className="t-confirmed-beat" aria-hidden="true" focusable="false"
    viewBox={plate||beat.grade==="decisive"?"-50 -46 100 86":"-30 -25 60 50"}
    data-beat={beat.kind} data-grade={beat.grade} data-signature={plate?true:undefined}
    style={{left:`${x}%`,top:`${y}%`,"--beat-course":`${angle}deg`} as CSSProperties}>
   <defs>
    <radialGradient id={id} cx=".48" cy=".52" r=".55">
     <stop offset="0" stopColor="var(--beat-hot)" stopOpacity=".95"/>
     <stop offset=".5" stopColor="var(--beat-edge)" stopOpacity=".82"/>
     <stop offset="1" stopColor="var(--beat-edge)" stopOpacity=".04"/>
    </radialGradient>
   </defs>
   <path className="t-beat-ground" d={ground}/>
   <path className="t-beat-form" d={strokes[beat.kind]}/>
   {plate&&<g className="t-v31-course">
     <path className="t-v31-body" d={plate.sweep} fill={`url(#${id})`} fillRule="evenodd"/>
     <path className="t-v31-core" d={plate.core}/>
     {plate.fragments&&<path className="t-v31-fragments" d={plate.fragments}/>}
   </g>}
   {beat.kind==="guard"&&<path className="t-v31-ward" d="M-26 14Q0 25 26 14 M-20 23l4 4 4-3 M-4 27l4 5 4-5 M12 24l4 3 4-4"/>}
   {beat.grade==="decisive"&&<g className="t-v31-crown">
     <path className="t-v31-ground" d="M-45 13Q-36 35 0 32Q35 31 44 14 M-34 22Q1 38 33 22"/>
     <path className="t-v31-crest" d="M-32 10 -44 0 -21 7 -34-21 -14-10 -13-39 -4-13 11-43 12-14 40-29 28-7 46-1 25 5 38 23 16 15 7 37 4 16-14 27-10 12-39 26Z" fill={`url(#${id})`}/>
     <path className="t-beat-weight" d="M-32-20l-7-6 M21-24l8-6 M-18 25l-8 6 M27 13l10 4"/>
   </g>}
 </svg>;
}
