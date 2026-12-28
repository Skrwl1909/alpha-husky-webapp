import type { BattleState, Cell } from "../combat/types";
import { tryMove } from "../combat/battle";
import { holdControlled } from "../combat/missionRules";
import { cellKey } from "../combat/movement";

/** Explain the *immediate* standard HOLD cost of a currently legal move.
 * No command submission, prediction of enemy actions, or rules mutation.
 * Routes/pressure trials check control at different boundaries and are excluded. */
export function holdProgressMoveWarnings(battle: BattleState, legalMoves: readonly Cell[]): ReadonlyMap<string, number> {
  const warnings = new Map<string, number>();
  const o = battle.objective;
  if (battle.outcome !== "ongoing" || battle.mode === "targeting" || o?.type !== "HOLD" ||
      !o.terminal || o.relayRoute?.length || o.relayPressure || o.progress <= 0 || !holdControlled(battle)) return warnings;
  const actor = battle.units.find(u => u.id === battle.activeId);
  if (!actor || actor.team !== "ally" || actor.defeated || actor.hasMoved || actor.hasActed) return warnings;
  const distance = (u: Cell) => Math.abs(u.c - o.terminal!.c) + Math.abs(u.r - o.terminal!.r);
  const radius = o.holderRadius ?? o.radius ?? 0;
  if (distance(actor) > radius || battle.units.some(u => u.id !== actor.id && u.team === "ally" && !u.defeated && distance(u) <= radius)) return warnings;
  for (const cell of legalMoves) {
    const next = tryMove(battle, cell.c, cell.r);
    const nextObjective = next.state.objective;
    if (next.ok && nextObjective?.type === "HOLD" && nextObjective.progress < o.progress)
      warnings.set(cellKey(cell.c,cell.r), o.progress - nextObjective.progress);
  }
  return warnings;
}
