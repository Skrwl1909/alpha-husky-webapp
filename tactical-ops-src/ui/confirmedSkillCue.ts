import type { BattleEvent, Cell } from "../combat/types";
import { canonicalGrowthSkillId } from "../data/playerGrowth";

export type SkillCueKind = "rend" | "howl" | "suppression" | "pack";
export type SkillCueMark = "cut" | "bleed" | "rally" | "guard" | "control" | "interrupt" | "heal" | "ward" | "heal-ward";
export interface SkillCue {
  kind: SkillCueKind;
  from: Cell;
  area?: { min: Cell; max: Cell };
  targets: {id: string; mark: SkillCueMark}[];
}

/** Presentation only: no targeting prediction, inferred splash, or fabricated healing. */
export function confirmedSkillCue(skillId: string, from: Cell, events: readonly BattleEvent[], interrupted = false): SkillCue | undefined {
  const kind = ({
    "alpha-rend": "rend", "alpha-howl": "howl", "u02-suppress": "suppression", "u03-pack": "pack",
  } as Record<string, SkillCueKind | undefined>)[canonicalGrowthSkillId(skillId)];
  if (!kind) return;
  const ids = [...new Set(events.flatMap(e => e.unitId ? [e.unitId] : []))];
  const targets: SkillCue["targets"] = [];
  for (const id of ids) {
    const rows = events.filter(e => e.unitId === id);
    const labels = rows.filter(e => e.type === "status").map(e => e.text?.toUpperCase().trim());
    const guard = labels.includes("GUARD") || labels.includes("PACK LINK · GUARD");
    const damage = rows.some(e => e.type === "damage" && (e.amount ?? 0) > 0);
    const heal = rows.some(e => e.type === "heal" && (e.amount ?? 0) > 0);
    const ward = labels.includes("DEF UP") || guard;
    const pressure = ["ATK DOWN", "DEF DOWN", "SPD DOWN"].some(label => labels.includes(label));
    let mark: SkillCueMark | undefined;
    if (kind === "rend" && damage) mark = labels.includes("BLEED") ? "bleed" : "cut";
    if (kind === "howl") mark = guard ? "guard" : (labels.includes("ATK UP") || labels.includes("SPD UP")) ? "rally" : undefined;
    if (kind === "suppression" && (pressure || (interrupted && damage))) mark = interrupted ? "interrupt" : "control";
    if (kind === "pack") mark = heal && ward ? "heal-ward" : heal ? "heal" : ward ? guard ? "guard" : "ward" : undefined;
    if (mark) targets.push({id, mark});
  }
  if (targets.length) return {kind, from: {c: from.c, r: from.r}, targets: targets.slice(0, 6)};
}

/** Whole clipped Chebyshev cell bounds for a confirmed self-centered support action.
 * A footprint shows eligibility; recipient marks still require actual events. */
export function withSkillCueFootprint(cue: SkillCue, radius: number, cols: number, rows: number): SkillCue {
  if ((cue.kind !== "howl" && cue.kind !== "pack") || !Number.isInteger(radius) || radius < 1) return cue;
  return {...cue, area:{
    min:{c:Math.max(0,cue.from.c-radius)-.5,r:Math.max(0,cue.from.r-radius)-.5},
    max:{c:Math.min(cols-1,cue.from.c+radius)+.5,r:Math.min(rows-1,cue.from.r+radius)+.5},
  }};
}
