import type { BattleEvent, CombatUnit, StatusEffect, StatusType } from "./types";

let statusSeq = 1;

export function resetStatusSeq(next = 1): void {
  statusSeq = next;
}

export function getStatusSequence(): number {
  return statusSeq;
}

export function hasStatus(unit: CombatUnit, type: StatusType): StatusEffect | undefined {
  return unit.statuses.find((s) => s.type === type);
}

export function applyStatus(
  unit: CombatUnit,
  type: StatusType,
  source: string,
  duration: number,
  value: number,
): { unit: CombatUnit; applied: StatusEffect; refreshed: boolean } {
  const existing = unit.statuses.find((s) => s.type === type);
  if (existing) {
    const next: StatusEffect = {
      ...existing,
      source,
      duration: Math.max(existing.duration, duration),
      value,
    };
    return {
      unit: {
        ...unit,
        statuses: unit.statuses.map((s) => (s.id === existing.id ? next : s)),
      },
      applied: next,
      refreshed: true,
    };
  }
  const applied: StatusEffect = {
    id: `st-${statusSeq++}`,
    type,
    source,
    duration,
    value,
  };
  return { unit: { ...unit, statuses: [...unit.statuses, applied] }, applied, refreshed: false };
}

function modifier(unit: CombatUnit, up: StatusType, down: StatusType): number {
  const u = hasStatus(unit, up);
  const d = hasStatus(unit, down);
  let m = 1;
  if (u) m += u.value;
  if (d) m -= d.value;
  return Math.max(0.4, m);
}

export function effectiveAtk(unit: CombatUnit): number {
  return Math.max(1, Math.round(unit.atk * modifier(unit, "ATK_UP", "ATK_DOWN")));
}

export function effectiveDef(unit: CombatUnit): number {
  return Math.max(0, Math.round(unit.def * modifier(unit, "DEF_UP", "DEF_DOWN")));
}

export function effectiveSpd(unit: CombatUnit): number {
  return Math.max(1, Math.round(unit.spd * modifier(unit, "SPD_UP", "SPD_DOWN")));
}

export function incomingDamageMultiplier(unit: CombatUnit): number {
  const guard = hasStatus(unit, "GUARD");
  return guard ? 1 - (guard.guardReduction ?? 0.5) : 1;
}

export const STATUS_LABEL: Record<StatusType, string> = {
  ATK_UP: "ATK UP",
  DEF_UP: "DEF UP",
  SPD_UP: "SPD UP",
  GUARD: "GUARD",
  PACK_GUARDIAN: "PACK GUARDIAN",
  BLEED: "BLEED",
  ATK_DOWN: "ATK DOWN",
  DEF_DOWN: "DEF DOWN",
  SPD_DOWN: "SPD DOWN",
};

export const STATUS_SHORT: Record<StatusType, string> = {
  ATK_UP: "ATK+",
  DEF_UP: "DEF+",
  SPD_UP: "SPD+",
  GUARD: "GRD",
  PACK_GUARDIAN: "PGD",
  BLEED: "BLD",
  ATK_DOWN: "ATK-",
  DEF_DOWN: "DEF-",
  SPD_DOWN: "SPD-",
};

/** Remove any invalid prepared reaction before it could apply. This is a
 * no-op (same array) for old snapshots and skills. Range is checked at
 * preparation, not tethered after movement; source and target must stay alive
 * and on the same team. */
export function cancelInvalidGuardian(units:CombatUnit[],events:BattleEvent[]):CombatUnit[]{
 if(!units.some(u=>u.statuses.some(s=>s.type==="PACK_GUARDIAN")))return units;
 return units.map(u=>{
  const invalid=u.statuses.filter(s=>s.type==="PACK_GUARDIAN"&&(
    u.defeated||!units.some(src=>src.id===s.guardianSourceId&&!src.defeated&&src.team===u.team&&src.id!==u.id)));
  for(const s of invalid)events.push({type:"expire",unitId:u.id,text:"PACK GUARDIAN canceled",kind:"info",guardianReaction:"canceled",guardianSourceId:s.guardianSourceId});
  return invalid.length?{...u,statuses:u.statuses.filter(s=>!invalid.includes(s))}:u;
 });
}
