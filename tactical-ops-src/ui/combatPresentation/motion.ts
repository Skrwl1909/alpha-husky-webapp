import { GRID_COLS, GRID_ROWS, type Cell } from "../../combat/types";
import { inBounds, occupiedKeys, cellKey } from "../../combat/movement";
import type { CombatFrameKey, ConfirmedCombatFrame, RC4Direction } from "./observer";

/** Adapter input is the previous and next accepted snapshots; never a click. */
export interface ConfirmedTraversal extends CombatFrameKey {
  unitId: string;
  from: Cell;
  to: Cell;
  path: readonly Cell[];
  columns: number;
  rows: number;
  durationMs: number;
}

const same = (a: Cell, b: Cell) => a.c === b.c && a.r === b.r;

/** Current workers confirm a move's endpoints, not its intermediate tiles.
 * Reconstruct a presentation-only route using the worker's orthogonal BFS
 * order and occupancy/move-range rules. An unavailable route stays V3. */
export function planConfirmedTraversals(input: ConfirmedCombatFrame): ConfirmedTraversal[] {
  if (input.interrupted || input.reducedMotion || !input.runId ||
      !Number.isSafeInteger(input.revision) || input.revision < 0 ||
      !Number.isSafeInteger(input.frameIndex) || input.frameIndex < 0) return [];
  const moves = new Set(input.events.flatMap(e => e.type === "move" && e.unitId ? [e.unitId] : []));
  return [...moves].flatMap(unitId => {
    const from = input.before.units.find(u => u.id === unitId);
    const to = input.after.units.find(u => u.id === unitId);
    if (!from || !to || from.defeated || from.team !== to.team || same(from, to) ||
        ![from.c,from.r,to.c,to.r].every(Number.isInteger) ||
        !inBounds(from.c, from.r) || !inBounds(to.c, to.r) ||
        !Number.isSafeInteger(from.move) || from.move < 1) return [];
    const start = { c: from.c, r: from.r }, destination = { c: to.c, r: to.r };
    // Do not infer sequential occupancy when multiple units move in one frame.
    const blocked = occupiedKeys(input.before.units, unitId);
    for (const unit of input.after.units) if (!unit.defeated && unit.id !== unitId) blocked.add(cellKey(unit.c, unit.r));
    const seen = new Set([cellKey(start.c, start.r)]);
    const queue: Cell[][] = [[start]];
    let path: Cell[] | undefined;
    while (queue.length > 0) {
      const candidate = queue.shift()!, last = candidate[candidate.length-1];
      if (same(last, destination)) { path = candidate; break; }
      if (candidate.length - 1 >= from.move) continue;
      for (const [dc, dr] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const c = last.c + dc, r = last.r + dr, key = cellKey(c,r);
        if (!inBounds(c, r) || blocked.has(key) || seen.has(key)) continue;
        seen.add(key);
        queue.push([...candidate,{c,r}]);
      }
    }
    return path ? [{
      runId: input.runId, revision: input.revision, frameIndex: input.frameIndex, unitId,
      from: start, to: destination, path, columns: GRID_COLS, rows: GRID_ROWS,
      durationMs: Math.min(256, 92 + (path.length - 1) * 48),
    }] : [];
  });
}

export const traversalFacing = (a: Cell, b: Cell): RC4Direction =>
  a.c !== b.c ? (a.c < b.c ? "right" : "left") : a.r < b.r ? "front" : "back";
