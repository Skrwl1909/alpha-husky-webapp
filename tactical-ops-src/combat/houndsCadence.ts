import type { BattleState, CombatUnit } from "./types";
import { chebyshev } from "./movement";

/** A versioned worker chooses the cadence. Neither the client nor the player selects it. */
export type HoundsCadence = "contained" | "objective" | "pursuit" | "screen";
const shortContact = new Set(["hostile-strike", "hound-pulse"]);

export function resolvesOrdinaryContact(
  battle: BattleState, caster: CombatUnit, skillId: string, targetId: string | undefined,
  cadence?: HoundsCadence,
): boolean {
  if (!shortContact.has(skillId) ||
      !["BULWARK", "MARKSMAN", "DISRUPTOR", "SKIRMISHER"].includes(caster.archetype ?? "")) return false;
  // With no new policy, this is exactly the separate Breach V1 worker policy.
  if (skillId === "hostile-strike") {
    if (cadence === "pursuit") return caster.archetype === "SKIRMISHER";
    if (cadence === "screen") return caster.archetype === "BULWARK";
    return true;
  }
  if (!cadence) return true;
  if (cadence !== "objective") return false;
  const target = battle.units.find(u => u.id === targetId && u.team === "ally" && !u.defeated);
  const objective = battle.objective;
  if (!target || !objective) return false;
  // Exposure matters when contesting existing objectives, not when simply
  // crossing the board. The help here is an existing legal shot, not damage scaling.
  if (objective.type === "HOLD" || objective.type === "RECOVER") {
    if (!objective.terminal) return false;
    const d = Math.abs(target.c - objective.terminal.c) + Math.abs(target.r - objective.terminal.r);
    return d <= (objective.type === "HOLD" ? objective.radius ?? 0 : 1);
  }
  if (objective.type === "INTERCEPT") {
    const courier = battle.units.find(u => u.id === objective.targetId && !u.defeated);
    return !!courier && chebyshev(target, courier) <= 1;
  }
  return false;
}
