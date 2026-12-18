import type {CSSProperties} from "react";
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
 slow:"M-13 -8l6 6 6 -6 M1 -8l6 6 6 -6 M-8 1L0 9l8 -8",
 pressure:"M-15 -7v-4h6 M15 -7v-4H9 M-15 7v4h6 M15 7v4H9 M-8 0h16 M0 -3v6"
};
const ground="M-20 16q20 9 40 0 M-12 17l-5 2 M12 17l5 2";

/** One bounded, pointer-transparent stamp on the existing receiver anchor. */
export function ConfirmedBeatFx({beat,x,y,angle}:{beat:ConfirmedBeat;x:number;y:number;angle:number}) {
 return <svg className="t-confirmed-beat" aria-hidden="true" focusable="false"
    viewBox="-30 -25 60 50" data-beat={beat.kind} data-grade={beat.grade}
    style={{left:`${x}%`,top:`${y}%`,"--beat-course":`${angle}deg`} as CSSProperties}>
   <path className="t-beat-ground" d={ground}/>
   <path className="t-beat-form" d={strokes[beat.kind]}/>
   {beat.grade==="decisive"&&<path className="t-beat-weight" d="M-26 3l6 -2 M21 -3l6 -3 M-13 -12l-5 -6 M14 10l7 3"/>}
 </svg>;
}
