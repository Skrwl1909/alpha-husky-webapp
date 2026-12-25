import type { AiAction, BattleState, Cell, CombatUnit } from "./types";
import { chooseAiAction, aiUsesLegalRules } from "./ai";
import { availableSkills } from "./skills";
import { chebyshev, reachableCells } from "./movement";
import { inSkillRange, living } from "./targeting";
import type { HoundsCadence } from "./houndsCadence";

const manhattan = (a: Cell, b: Cell) => Math.abs(a.c - b.c) + Math.abs(a.r - b.r);
const same = (a: Cell, b: Cell) => a.c === b.c && a.r === b.r;

/** Allied unit currently owning the mission's critical space.
 * Intercept: exit blocker, otherwise the closest pursuer of the courier.
 * Hold: occupant of the relay radius, otherwise the nearest approacher.
 * Recover / Survive reuse the same "who owns the pressure" rule. */
export function packFocusOwner(state: BattleState): CombatUnit | null {
  const allies = living(state.units, "ally");
  if (!allies.length) return null;
  const o = state.objective;
  const rank = (pool: CombatUnit[], score: (u: CombatUnit) => number) =>
    [...pool].sort((a, b) => score(a) - score(b) || a.hp / a.maxHp - b.hp / b.maxHp || a.id.localeCompare(b.id))[0] ?? null;

  if (o?.type === "INTERCEPT") {
    const blocker = allies.find((a) => same(a, o.exit));
    if (blocker) return blocker;
    const courier = state.units.find((u) => u.id === o.targetId && !u.defeated);
    if (!courier) return rank(allies, () => 0);
    return rank(allies, (a) => chebyshev(a, courier));
  }
  if (o?.type === "HOLD" && o.terminal) {
    const radius = o.radius ?? 1;
    const holders = allies.filter((a) => manhattan(a, o.terminal) <= radius);
    if (holders.length) return rank(holders, (a) => manhattan(a, o.terminal));
    const approaching = allies.filter((a) => manhattan(a, o.terminal) <= radius + 2);
    return approaching.length ? rank(approaching, (a) => manhattan(a, o.terminal)) : null;
  }
  if (o?.type === "RECOVER" && o.terminal) {
    const near = allies.filter((a) => manhattan(a, o.terminal) <= 3);
    return near.length ? rank(near, (a) => manhattan(a, o.terminal)) : null;
  }
  if (o?.type === "SURVIVE") {
    return rank(allies, (a) => a.hp / a.maxHp);
  }
  return null;
}

export function packFocusActive(state: BattleState): boolean {
  return living(state.units, "enemy").length >= 2 && !!packFocusOwner(state);
}

function focusShot(state: BattleState, actor: CombatUnit, owner: CombatUnit): AiAction | null {
  const ready = availableSkills(state, actor).filter((s) => s.ready && s.targetType === "ENEMY_SINGLE");
  if (!ready.length) return null;
  const positions: Cell[] = actor.hasMoved ? [actor] : [actor, ...reachableCells(actor, state.units)];
  const options = positions.flatMap((to) => {
    const posed = { ...actor, c: to.c, r: to.r };
    return ready.filter((s) => inSkillRange(posed, owner, s)).map((s) => ({
      to,
      skill: s,
      stay: same(to, actor) ? 0 : 1,
      special: s.slot === "A1" ? 1 : 0,
      dist: chebyshev(to, owner),
    }));
  }).sort((a, b) => a.stay - b.stay || a.special - b.special || a.dist - b.dist || a.to.r - b.to.r || a.to.c - b.to.c || a.skill.id.localeCompare(b.skill.id));
  const best = options[0];
  if (!best) return null;
  const shot: AiAction = { type: "skill", skillId: best.skill.id, targetId: owner.id };
  return same(best.to, actor) ? shot : { type: "move", to: best.to, then: shot };
}

function baselineTargetId(action: AiAction): string | undefined {
  if (action.type === "skill") return action.targetId;
  if (action.type === "move" && action.then?.type === "skill") return action.then.targetId;
  return undefined;
}

/** Version-5 Field Ops planner. Courier escape, legality and damage stay on the
 * existing engine. Pack Focus only changes who the patrol pressures. */
export function planGameplayEvoEnemy(state: BattleState): AiAction {
  const actor = state.units.find((u) => u.id === state.activeId);
  const baseline = chooseAiAction(state);
  if (!actor || actor.team !== "enemy" || actor.defeated || actor.hasActed) return baseline;
  if (actor.archetype === "COURIER" || state.objective?.type === "INTERCEPT" && actor.id === state.objective.targetId) return baseline;
  if (!packFocusActive(state)) return baseline;
  const owner = packFocusOwner(state);
  if (!owner) return baseline;
  if (baselineTargetId(baseline) === owner.id) return baseline;
  const focused = focusShot(state, actor, owner);
  if (!focused || !aiUsesLegalRules(state, focused)) return baseline;
  if (focused.type === "move" && focused.then && !aiUsesLegalRules({
    ...state,
    units: state.units.map((u) => u.id === actor.id ? { ...u, c: focused.to.c, r: focused.to.r, hasMoved: true } : u),
  }, focused.then)) return baseline;
  return focused;
}

export function gameplayEvoCadence(missionId: string): HoundsCadence {
  if (missionId === "field-relay-intercept") return "screen";
  if (missionId === "field-relay-hold" || missionId === "field-isolated-hold") return "objective";
  return "objective";
}

export function gameplayEvoApplies(missionId: string): boolean {
  return missionId === "field-relay-intercept" || missionId === "field-relay-hold";
}
