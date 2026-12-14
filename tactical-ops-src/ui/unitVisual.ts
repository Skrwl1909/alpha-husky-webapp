import type { CSSProperties } from "react";
import { GRID_COLS, GRID_ROWS, BATTLEFIELD_VNEXT_PREVIEW, type CombatUnit } from "../combat/types";
import { fieldPercent } from "../combat/movement";

/** One render contract for the resting token and its temporary attack actor.
 * Values preserve the accepted field footprint; never use these for input.
 */
export const UNIT_VISUAL = {
  legacy: {
    default: "min(10cqw, 49px, 10cqh)",
    alpha: "min(10.2cqw, 52px, 9.6cqh)",
    leader: "min(10.2cqw, 54px, 12cqh)",
    hound: "min(10.1cqw, 50px, 13cqh)",
  },
  vnext: {
    default: "min(7.6cqw, 39px, 6.7cqh)",
    alpha: "min(8cqw, 41px, 6.7cqh)",
    leader: "min(7.9cqw, 44px, 8.8cqh)",
    hound: "min(7.85cqw, 41px, 8.8cqh)",
  },
  depth: [.92, .95, .98, 1.01, 1.04],
  // Measured source-canvas ratios, not gameplay dimensions.
  poseWidth: { skirmisher: (279 / 288) / (203 / 512), bulwark: (266 / 288) / (343 / 512) },
} as const;

/** Render-only silhouette budget. Sparse heroes can carry more presence;
 * broad shoulders/quadrupeds and adjacent ranks cannot borrow another tile. */
export function unitPresence(unit: CombatUnit, roster: readonly CombatUnit[], customSkin = false): number {
  const identity = unit.role === "alpha" ? 1 : unit.role === "companion" ? .73 :
    unit.archetype === "BULWARK" ? .63 : unit.role === "hostile" ? .78 : .85;
  const depth = .86 + Math.max(0, Math.min(1, unit.r / Math.max(1, GRID_ROWS - 1))) * .14;
  const crowded = roster.some(other => other !== unit && !other.defeated &&
    Math.abs(other.c - unit.c) + Math.abs(other.r - unit.r) === 1);
  return Number((identity * depth * (crowded ? .80 : 1) * (customSkin ? .72 : 1)).toFixed(3));
}

export function unitVisualStyle(unit: Pick<CombatUnit, "role" | "r">, poseScale = 1, presence = 0): CSSProperties {
  const sizes = BATTLEFIELD_VNEXT_PREVIEW ? UNIT_VISUAL.vnext : UNIT_VISUAL.legacy;
  const role = unit.role === "alpha" ? "alpha" : unit.role === "leader" ? "leader" : unit.role === "hostile" ? "hound" : "default";
  const depth = Math.max(0, Math.min(4, Math.floor(unit.r * 4 / Math.max(1, GRID_ROWS - 1))));
  return {
    width: presence
      ? `calc(${sizes[role]} * ${poseScale} * (1 + var(--t-presence-bump, 0) * ${presence}))`
      : poseScale === 1 ? sizes[role] : `calc(${sizes[role]} * ${poseScale})`,
    "--motion-depth": UNIT_VISUAL.depth[depth],
  } as CSSProperties;
}

/** Hands/claws reach the victim; the attacker's feet stop short of its body.
 * This changes only the temporary picture, never the unit's legal destination.
 */
export function meleeContactPosition(unit: Pick<CombatUnit, "role" | "r">,
  from: {c:number;r:number}, to: {c:number;r:number}, presence = 0) {
  const point=fieldPercent(to.c,to.r);
  const dx=to.c-from.c,dy=to.r-from.r,length=Math.hypot(dx,dy)||1;
  const width=unitVisualStyle(unit, 1, presence).width;
  return {
    x:`calc(${point.x}% - ${dx/length} * ${width} * 0.7)`,
    y:`calc(${point.y}% - ${dy/length} * ${width} * 0.7)`,
  };
}


// Alternate a raised caption within adjacent enemy runs in the same row.
// Operates on actual occupied cells and only returns caption IDs; no actor,
// ring, legal-target or touch geometry participates.
export function raisedEnemyCaptions(roster:readonly CombatUnit[],intercept?:string,carrier?:string){
  const rows=new Map<number,CombatUnit[]>();
  for(const u of roster){
    if(u.team!=="enemy"||u.defeated||u.hp<=0||
      !(u.archetype||u.role==="leader"||u.id===intercept||u.id===carrier))continue;
    const row=rows.get(u.r)??[];row.push(u);rows.set(u.r,row);
  }
  const high=new Set<string>();
  for(const row of rows.values()){
    const ordered=row.sort((a,b)=>a.c-b.c);
    const runs:CombatUnit[][]=[];
    for(const u of ordered){
      const run=runs.at(-1);
      if(run && u.c===run.at(-1)!.c+1)run.push(u);else runs.push([u]);
    }
    for(const run of runs)for(const [n,u] of run.entries())if(n%2===1)high.add(u.id);
  }
  return high;
}


export function enemyCaptionNudge(unit:CombatUnit,active:CombatUnit|undefined):"left"|"right"|undefined {
  if(unit.team!=="enemy"||!active||active.team!=="ally"||active.defeated||active.hp<=0||
     Math.abs(unit.r-active.r)>1||Math.abs(unit.c-active.c)!==1)return;
  if(unit.c>active.c&&unit.c<GRID_COLS-1)return "right";
  if(unit.c<active.c&&unit.c>0)return "left";
}
