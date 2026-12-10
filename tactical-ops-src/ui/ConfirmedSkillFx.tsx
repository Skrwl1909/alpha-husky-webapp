import type { CSSProperties } from "react";
import type { Cell } from "../combat/types";
import type { SkillCue } from "./confirmedSkillCue";

type Project = (c: number, r: number) => {x: number; y: number};
const glyph = {cut:"⌁",bleed:"⌁",rally:"»",guard:"◇",control:"⌄",interrupt:"×",heal:"+",ward:"◇","heal-ward":"✚"} as const;

/** The ray/arc is decorative motion, never a cell highlight or declared damage area. */
export function ConfirmedSkillFx({cue,units,project,ms}:{cue:SkillCue;units:readonly (Cell & {id:string})[];project:Project;ms:number}) {
  const at = project(cue.from.c, cue.from.r);
  const targets = cue.targets.flatMap(t => {
    const u = units.find(unit => unit.id === t.id);
    return u ? [{...t, ...project(u.c, u.r)}] : [];
  });
  if (!targets.length) return null;
  const first = targets[0];
  const ranged = cue.kind === "suppression" && (at.x !== first.x || at.y !== first.y);
  const support = cue.kind === "pack" ? targets.filter(t=>t.x!==at.x||t.y!==at.y).map(t=>{
    return `M${at.x} ${at.y} Q${(at.x+t.x)/2} ${(at.y+t.y)/2-3} ${t.x} ${t.y}`;
  }).join(" ") : "";
  const low = cue.area && project(cue.area.min.c, cue.area.min.r);
  const high = cue.area && project(cue.area.max.c, cue.area.max.r);
  return <div className="t-confirmed-fx" data-effect={cue.kind} style={{"--cue-ms": `${ms}ms`} as CSSProperties} aria-hidden="true">
    {cue.kind==="howl" && low && high && <div className="t-confirmed-fx-wave" style={{
      left:`${low.x}%`,top:`${low.y}%`,width:`${high.x-low.x}%`,height:`${high.y-low.y}%`,
      "--wave-x":`${100*(at.x-low.x)/(high.x-low.x)}%`,"--wave-y":`${100*(at.y-low.y)/(high.y-low.y)}%`,
    } as CSSProperties}/>}
    {low && high && <svg className="t-confirmed-fx-footprint" viewBox="0 0 100 100" preserveAspectRatio="none">
      <rect x={low.x} y={low.y} width={high.x-low.x} height={high.y-low.y} vectorEffect="non-scaling-stroke"/>
    </svg>}
    {support && <svg className="t-confirmed-fx-support" viewBox="0 0 100 100" preserveAspectRatio="none">
      <path d={support} pathLength="100" vectorEffect="non-scaling-stroke"/>
    </svg>}
    {ranged && <svg className="t-confirmed-fx-ray" viewBox="0 0 100 100" preserveAspectRatio="none">
      <line x1={at.x} y1={at.y} x2={first.x} y2={first.y} vectorEffect="non-scaling-stroke"/>
    </svg>}
    {cue.kind === "howl" && <i className="t-confirmed-fx-origin" style={{left:`${at.x}%`,top:`${at.y}%`}}/>}
    {targets.map(target => <span key={target.id} className="t-confirmed-fx-mark" data-mark={target.mark}
      style={{left:`${target.x}%`,top:`${target.y}%`}}>{glyph[target.mark]}</span>)}
  </div>;
}
