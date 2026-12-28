import type { BattleState, Cell } from "../combat/types";
import { cellKey, inBounds, occupiedKeys, reachableCells } from "../combat/movement";

/** One shortest currently free orthogonal route using the engine's accepted
 * grid and occupancy predicates. Equal-length alternatives may exist; the
 * overlay is not a predicted AI path. No unit/snapshot is changed. */
function openRoute(battle: BattleState, courier: BattleState["units"][number], exit: Cell): Cell[] {
  const blocked = occupiedKeys(battle.units, courier.id);
  const start = {c:courier.c,r:courier.r};
  const startKey = cellKey(start.c,start.r), exitKey = cellKey(exit.c,exit.r);
  const parent = new Map<string,Cell|null>([[startKey,null]]);
  const queue = [start];
  for (let i=0; i<queue.length; i++) {
    const at=queue[i], key=cellKey(at.c,at.r);
    if (key===exitKey) {
      const path=[at];let prev=parent.get(key);
      while (prev) { path.push(prev);prev=parent.get(cellKey(prev.c,prev.r)); }
      return path.reverse();
    }
    for (const [dc,dr] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const next={c:at.c+dc,r:at.r+dr}, k=cellKey(next.c,next.r);
      if (!inBounds(next.c,next.r)||blocked.has(k)||parent.has(k)) continue;
      parent.set(k,at);queue.push(next);
    }
  }
  return [];
}

/** Read-only board cue, not a speculative AI turn, initiative estimate, or
 * guarantee about future positions. SPD changes initiative, not move range. */
export function courierExitDecision(battle: BattleState) {
  const o = battle.objective;
  if (battle.outcome !== "ongoing" || o?.type !== "INTERCEPT") return null;
  const courier = battle.units.find(u => u.id === o.targetId && !u.defeated && u.hp > 0);
  if (!courier || (courier.c === o.exit.c && courier.r === o.exit.r)) return null;
  const occupant = battle.units.find(u => !u.defeated && u.id !== courier.id && u.c === o.exit.c && u.r === o.exit.r);
  if (occupant) return {
    state: "blocked" as const, summary: "EXIT OCCUPIED", compact: "EXIT OCCUPIED", route: [] as Cell[],
    detail: `Exit occupied by ${occupant.name}. The courier cannot enter while occupied; it may attack a blocker. Positions can change.`,
  };
  const route=openRoute(battle,courier,o.exit);
  if (!route.length) return {
    state: "blocked" as const, summary: "ROUTE BLOCKED", compact: "ROUTE BLOCKED", route,
    detail: "No free path to the exit on the current board. Units can move, so this is not a permanent blockade.",
  };
  const routeExplanation="Dotted line: one shortest currently free route, not the predicted enemy path. Blocking it can force a detour; other routes may exist.";
  if (reachableCells(courier, battle.units).some(cell=>cell.c===o.exit.c&&cell.r===o.exit.r)) return {
    state: "reachable" as const, summary: "EXIT IN REACH", compact: "CAN ESCAPE", route,
    detail: `The exit is within one courier move on the current board. Stop it or occupy its route before its next movement opportunity. ${routeExplanation}`,
  };
  const steps=route.length-1;
  return {
    state: "approaching" as const, summary: `${steps} CELLS TO EXIT`, compact: `${steps} CELLS`, route,
    detail: `Shortest currently free route: ${steps} cells; courier move allowance ${courier.move}. This is board distance, not a countdown. ${routeExplanation}`,
  };
}
