import type { CSSProperties } from "react";
import type { Cell } from "../combat/types";
import { HowlPressureFx } from "./HowlPressureFx";
import type { SkillCue } from "./confirmedSkillCue";

type Project = (c: number, r: number) => {x: number; y: number};
const glyph = {cut:"⌁",bleed:"⌁",rally:"»",guard:"◇",control:"⌄",interrupt:"×",heal:"+",ward:"◇","heal-ward":"✚"} as const;

/** The ray/arc is decorative motion, never a cell highlight or declared damage area. */
export function ConfirmedSkillFx({cue,units,project,ms,premiumHowl=false, lunarSignature=false, marksOnly=false,positions}:{cue:SkillCue;units:readonly (Cell & {id:string})[];project:Project;ms:number;premiumHowl?:boolean;lunarSignature?:boolean;marksOnly?:boolean;positions?:Readonly<Record<string,Cell>>}) {
  const at = project(cue.from.c, cue.from.r);
  const targets = cue.targets.flatMap(t => {
    const u = units.find(unit => unit.id === t.id);
    if (!u) return [];
    const at = positions?.[u.id] ?? u;
    return [{...t, ...project(at.c, at.r)}];
  });
  if (!targets.length) return null;
  const first = targets[0];
  const ranged = cue.kind === "suppression" && (at.x !== first.x || at.y !== first.y);
  const support = cue.kind === "pack" ? targets.filter(t=>t.x!==at.x||t.y!==at.y).map(t=>{
    return `M${at.x} ${at.y} Q${(at.x+t.x)/2} ${(at.y+t.y)/2-3} ${t.x} ${t.y}`;
  }).join(" ") : "";
  const cell = project(cue.from.c + 1, cue.from.r + 1);
  const stepX = Math.abs(cell.x-at.x), stepY=Math.abs(cell.y-at.y);
  const course = Math.atan2((first.y-at.y)/Math.max(stepY, .01), (first.x-at.x)/Math.max(stepX, .01))*180/Math.PI;
  const low = cue.area && project(cue.area.min.c, cue.area.min.r);
  const high = cue.area && project(cue.area.max.c, cue.area.max.r);
  return <div className="t-confirmed-fx" data-effect={cue.kind} data-atlas-marks={marksOnly||undefined} style={{"--cue-ms": `${ms}ms`} as CSSProperties} aria-hidden="true">
    {premiumHowl && cue.kind==="howl" && cue.area && low && high && stepX>0 && stepY>0 &&
      <HowlPressureFx ms={ms} frame={{origin:at,lo:low,hi:high,step:{x:stepX,y:stepY},
        radius:Math.max(cue.from.c-cue.area.min.c,cue.area.max.c-cue.from.c,cue.from.r-cue.area.min.r,cue.area.max.r-cue.from.r)-.5}}/>}
    {lunarSignature&&cue.kind==="howl"&&<div className="t-v31-howl-shell" style={{
      left:`${low?.x??at.x-stepX*.55}%`,top:`${low?.y??at.y-stepY*.55}%`,
      width:`${low&&high?high.x-low.x:stepX*1.1}%`,height:`${low&&high?high.y-low.y:stepY*1.1}%`,
      "--crest-x":`${low&&high?100*(at.x-low.x)/Math.max(.001,high.x-low.x):50}%`,
      "--crest-y":`${low&&high?100*(at.y-low.y)/Math.max(.001,high.y-low.y):50}%`,
    } as CSSProperties}>
      <svg className="t-v31-howl-cast" viewBox="0 0 120 70" preserveAspectRatio="none">
        <path className="t-v31-howl-wake" d="M5 38Q7 7 37 6Q21 15 17 32Q17 48 41 56Q83 75 114 40Q105 62 80 66Q47 73 19 57Q8 51 5 38Z"/>
        <path className="t-v31-howl-edge" d="M7 37Q10 12 35 8 M6 40Q18 66 61 65Q97 65 114 43 M28 55l-5 4-7-4 M54 60l5 5 6-5 M84 58l7 3 3-6 M103 47l7 1 1-5"/>
      </svg>
    </div>}
    {lunarSignature&&cue.kind==="howl"&&targets.map(t=><svg className="t-v31-howl-mark"
      key={`howl-note-${t.id}`} data-recipient={t.id} viewBox="0 0 36 24" style={{left:`${t.x}%`,top:`${t.y}%`}}>
      <path d="M4 19l5-10 4 3 5-10 5 10 4-3 5 10 M9 20q9 4 18 0"/>
    </svg>)}
    {cue.kind==="howl" && <div className="t-confirmed-fx-wave" data-local={!cue.area||undefined} style={{
      left:`${low?.x??at.x-stepX*.6}%`,top:`${low?.y??at.y-stepY*.6}%`,
      width:`${low&&high?high.x-low.x:stepX*1.2}%`,height:`${low&&high?high.y-low.y:stepY*1.2}%`,
      "--wave-x":`${low&&high?100*(at.x-low.x)/(high.x-low.x):50}%`,
      "--wave-y":`${low&&high?100*(at.y-low.y)/(high.y-low.y):50}%`,
    } as CSSProperties}>
      <svg className="t-vfx-howl-front" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="M51 8C69 3 88 13 92 26C104 37 93 56 92 61C84 85 69 95 52 94C43 100 21 95 14 80C0 67 7 50 5 40C10 21 28 4 51 8Z"/>
        <path d="M47 14C69 7 84 20 89 33C96 50 85 73 72 83C54 98 28 87 16 74C6 61 13 36 24 27C31 21 39 19 47 14Z"/>
      </svg>
    </div>}
    {!marksOnly && low && high && <svg className="t-confirmed-fx-footprint" viewBox="0 0 100 100" preserveAspectRatio="none">
      <rect x={low.x} y={low.y} width={high.x-low.x} height={high.y-low.y} vectorEffect="non-scaling-stroke"/>
    </svg>}
    {support && <svg className="t-confirmed-fx-support t-vfx-premium-thread" viewBox="0 0 100 100" preserveAspectRatio="none">
      <path className="t-vfx-thread-bed" d={support} vectorEffect="non-scaling-stroke"/>
      <path className="t-vfx-thread-core" d={support} pathLength="100" vectorEffect="non-scaling-stroke"/>
    </svg>}
    {!marksOnly && ranged && <svg className="t-confirmed-fx-ray t-vfx-pressure-line" viewBox="0 0 100 100" preserveAspectRatio="none">
      <line className="t-vfx-line-bed" x1={at.x} y1={at.y} x2={first.x} y2={first.y} vectorEffect="non-scaling-stroke"/>
      <line className="t-vfx-line-core" x1={at.x} y1={at.y} x2={first.x} y2={first.y} vectorEffect="non-scaling-stroke"/>
    </svg>}
    {!marksOnly&&cue.kind!=="howl"&&cue.kind!=="rend"&&<i className="t-vfx-caster-light" aria-hidden style={{left:`${at.x}%`,top:`${at.y}%`}}/>}
    {!marksOnly&&cue.kind!=="howl"&&targets.map(target=><i key={`impact-${target.id}`} className="t-vfx-ground-impact" aria-hidden data-impact={target.mark}
      style={{left:`${target.x}%`,top:`${target.y}%`,"--vfx-course":`${course}deg`} as CSSProperties}/>)}
    {targets.map(target => <span key={target.id} className="t-confirmed-fx-mark" data-mark={target.mark}
      style={{left:`${target.x}%`,top:`${target.y}%`}}>{glyph[target.mark]}</span>)}
  </div>;
}
