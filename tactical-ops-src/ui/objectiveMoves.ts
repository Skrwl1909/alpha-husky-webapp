import type { BattleState, Cell } from "../combat/types";
import type { C11Objective } from "../host/campaignC11";
import { canRecover } from "../combat/battle";
import { cellKey } from "../combat/movement";

export type ObjectiveMove = "interact" | "relay";
export const objectiveMoveLabel = (kind: ObjectiveMove) =>
  kind === "relay" ? "Inside relay hold area" : "In objective interaction range";
const distance = (a: Cell, b: Cell) => Math.abs(a.c-b.c)+Math.abs(a.r-b.r);

/** Only annotates existing legal move choices. No transition, threat prediction,
 * scoring, AI, or command mutation. Callers decide whether input is active. */
export function objectiveMoveHints<T extends Cell>(
  legal: Iterable<T>, classify: (cell: T) => ObjectiveMove | undefined,
) {
  const hints = new Map<string, ObjectiveMove>();
  for (const cell of legal) {
    const kind = classify(cell);
    if (kind) hints.set(cellKey(cell.c,cell.r),kind);
  }
  return hints;
}

export function deadAirInteractInRange(objective: C11Objective, actorId: string, at: Cell): boolean {
  const {phase,carrierId}=objective;
  if (actorId.startsWith("pet:") || (phase === "extract" && actorId !== carrierId)) return false;
  const marker = phase === "inspect" ? objective.terminal : phase === "pickup" ? objective.key : phase === "extract" ? objective.extraction : null;
  return !!marker && distance(at,marker) <= (phase === "inspect" ? 1 : 0);
}

export function pveObjectiveMoveHints(battle: BattleState, legal: readonly Cell[], deadAir: C11Objective | null) {
  const actor = battle.units.find(u => u.id === battle.activeId);
  const obj = battle.objective;
  if (!actor || actor.team !== "ally" || actor.defeated || actor.hasActed || actor.hasMoved ||
      battle.outcome !== "ongoing" || !legal.length) return new Map<string, ObjectiveMove>();
  if (deadAir) {
    // Same range as the dock; never promises a successful server response.
    return objectiveMoveHints(legal,c => deadAirInteractInRange(deadAir,actor.id,c) ? "interact" : undefined);
  }
  if (obj?.type === "HOLD" && obj.terminal) {
    const relay=obj.terminal, radius=obj.holderRadius??obj.radius??0;
    return objectiveMoveHints(legal,c => distance(c,relay)<=radius ? "relay" : undefined);
  }
  if (obj?.type === "RECOVER" && !obj.completed) {
    // Reuse the existing predicate (including jam, locks and all-squad extraction).
    // Cheap range prune first; neither tryMove nor tryRecover is run.
    return objectiveMoveHints(legal,c => distance(c,obj.terminal)<=(actor.recoverRange||1) &&
      canRecover({...battle,units:battle.units.map(u=>u.id===actor.id?{...u,c:c.c,r:c.r,hasMoved:true}:u)})
      ? "interact" : undefined);
  }
  return new Map<string, ObjectiveMove>();
}
