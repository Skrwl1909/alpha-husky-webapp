import { validateGrowthSnapshot, growthHero, type GrowthSnapshot } from "../data/playerGrowth";
import { resolveGrowthSkill } from "../data/playerGrowth";
import { jammerRoute, recoverSignalOpen, resolveTimedObjective } from "./missionRules";
import type { BattleObjective, MissionDirective } from "./types";
import type {
  BattleEvent,
  BattleResults,
  BattleState,
  Cell,
  CombatUnit,
  RecoverObjective,
  BossObjective,
  BattleReinforcement,
  UnitDef,
} from "./types";
import { BROKEN_SIGNAL_SPAWNS, UNIT_DEFS, type SpawnSpec } from "../data/units";
import { resetStatusSeq, STATUS_LABEL, cancelInvalidGuardian } from "./effects";
import { consumeMeter, pickReadyId, tickUntilReady } from "./initiative";
import { canOccupy, reachableCells } from "./movement";
import { BATTLEFIELD_VNEXT_PREVIEW, GRID_COLS, GRID_ROWS } from "./types";
import { identifyEnemyArchetype, archetypeUnitDef } from "./enemyArchetypes";
import { scaleCell } from "./battlefieldTopology";
const legacyGrid = { cols: 8, rows: 5 } as const;
const previewGrid = { cols: 10, rows: 7 } as const;
const previewPoint = (p: Cell): Cell => BATTLEFIELD_VNEXT_PREVIEW ? scaleCell(p, legacyGrid, previewGrid) : { ...p };
import { living } from "./targeting";
import { applySkill } from "./skills";
import { chooseAiAction, aiUsesLegalRules } from "./ai";
import type { AiAction } from "./types";
import { getSkill } from "../data/skills";
import { applyIdentityToAlpha, type PlayerIdentity } from "../host/identity";

function cloneUnit(u: CombatUnit): CombatUnit {
  return {
    ...u,
    statuses: u.statuses.map((s) => ({ ...s })),
    cooldowns: { ...u.cooldowns },
  };
}

function spawnUnit(
  defId: string,
  id: string,
  c: number,
  r: number,
  identity?: PlayerIdentity | null,
  unitDef?: UnitDef,
): CombatUnit {
  const source = unitDef || UNIT_DEFS[defId];
  if (!source) throw new Error(`Unknown unit def ${defId}`);
  const archetype = BATTLEFIELD_VNEXT_PREVIEW ? identifyEnemyArchetype({ id, defId: source.defId, role: source.role, team: source.team }) : null;
  const def = archetype ? archetypeUnitDef(source, archetype) : source;
  const cds: Record<string, number> = {};
  for (const sid of def.skillIds) cds[sid] = 0;
  const base: CombatUnit = {
    id,
    ...(archetype ? { archetype } : {}),
    defId: def.defId,
    name: def.name,
    team: def.team,
    role: def.role,
    hp: def.hp,
    maxHp: def.hp,
    atk: def.atk,
    def: def.def,
    spd: def.spd,
    move: def.move,
    recoverRange: def.recoverRange,
    c,
    r,
    statuses: [],
    cooldowns: cds,
    meter: 0,
    hasMoved: false,
    hasActed: false,
    defeated: false,
    sprite: def.sprite,
    attackSprite: def.attackSprite,
    portrait: def.portrait,
    skillIds: [...def.skillIds],
    combatMastery: def.combatMastery ? { ...def.combatMastery } : undefined,
    ...(def.gearImpactV31 ? {gearImpactV31: {...def.gearImpactV31}, gearOffenseCarryV31: 0, gearGuardCarryV31: 0} : {}),
  };
  if (def.defId === "alpha" && identity) {
    const stamped = applyIdentityToAlpha(base, identity);
    return {
      ...stamped,
      weaponIcon: identity.weapon?.icon || "",
      identitySource: identity.source,
    };
  }
  return base;
}

export function createBattle(
  identity?: PlayerIdentity | null,
  spawns: SpawnSpec[] = BROKEN_SIGNAL_SPAWNS,
  objective: BattleObjective | null = null,
  reinforcement: BattleReinforcement | null = null,
  signalCarrierId: string | null = null,
  directive: MissionDirective | null = null,
  growth?: GrowthSnapshot | null,
): BattleState {
  resetStatusSeq();
  const placed = spawns.map(s => ({...s,...previewPoint(s)}));
  const occupied = new Set<string>();
  for(const s of placed){const key=s.c+","+s.r;if(occupied.has(key))throw new Error("Battlefield spawn collision at "+key);occupied.add(key);}
  const roster = growth ? validateGrowthSnapshot(growth) : null;
  const units = placed.map((s) => {
    const unit = spawnUnit(s.defId, s.id, s.c, s.r, identity, s.unitDef);
    const hero = unit.team === "ally" ? growthHero(roster, unit.defId) : undefined;
    return hero ? { ...unit, growth: { ...hero, ranks: { ...hero.ranks } } } : unit;
  });
  const placedObjective = objective ? structuredClone(objective) : null;
  if (placedObjective?.type === "INTERCEPT") placedObjective.exit = previewPoint(placedObjective.exit);
  if (placedObjective?.type === "RECOVER") placedObjective.terminal = previewPoint(placedObjective.terminal);
  if (placedObjective?.type === "HOLD") {
    if (placedObjective.terminal) placedObjective.terminal = previewPoint(placedObjective.terminal);
    if (placedObjective.relayRoute) placedObjective.relayRoute = placedObjective.relayRoute.map(previewPoint);
    const flank = placedObjective.relayPressure?.flank;
    if (flank) flank.tile = previewPoint(flank.tile);
  }
  return {
    units,
    activeId: null,
    inspectId: null,
    actionSkillId: null,
    mode: "idle",
    round: 1,
    unitTurn: 0,
    actionsLeftInRound: living(units).length,
    outcome: "ongoing",
    damageTaken: 0,
    healingActions: 0,
    hostilesEliminated: 0,
    results: null,
    objective: placedObjective,
    reinforcement: reinforcement ? { ...reinforcement, spawn: { ...reinforcement.spawn, ...previewPoint(reinforcement.spawn) } } : null,
    signalCarrierId,
    directive: directive ? structuredClone(directive) : null,
    routingTraceAcquired: false,
    seed: 1,
  };
}

function squadDeployedCount(units: CombatUnit[]): number {
  return units.filter((u) => u.team === "ally").length;
}

export function evaluateOutcome(state: BattleState): BattleState {
  if (state.outcome !== "ongoing") return state;
  const traceAcquired = state.signalCarrierId && !state.routingTraceAcquired
    ? state.units.find((unit) => unit.id === state.signalCarrierId)?.defeated === true && living(state.units, "enemy").length > 0
    : false;
  let traced = traceAcquired ? { ...state, routingTraceAcquired: true } : state;
  const allies = living(traced.units, "ally");
  const enemies = living(traced.units, "enemy");
  const squadDeployed = squadDeployedCount(traced.units);
  const timed = resolveTimedObjective(traced);
  traced = timed.state;
  if (timed.result) {
    const victory = timed.result === "victory";
    const results: BattleResults = { victory, turns: traced.round, hostilesEliminated: traced.hostilesEliminated, squadStanding: allies.length, squadDeployed, damageTaken: traced.damageTaken, bonesRecovered: 0, objectiveComplete: victory };
    return { ...traced, outcome: timed.result, results, mode: "locked", activeId: null, actionSkillId: null };
  }

  if (traced.objective?.type === "BOSS" && traced.units.find((unit) => unit.id === (traced.objective as BossObjective).targetId)?.defeated) {
    const results: BattleResults = { victory: true, turns: traced.round, hostilesEliminated: traced.hostilesEliminated, squadStanding: allies.length, squadDeployed, damageTaken: traced.damageTaken, bonesRecovered: 0, objectiveComplete: true };
    return { ...traced, outcome: "victory", results, mode: "locked", activeId: null, actionSkillId: null };
  }
  if (traced.objective?.type === "RECOVER" && traced.objective.completed) {
    const results: BattleResults = {
      victory: true,
      turns: traced.round,
      hostilesEliminated: traced.hostilesEliminated,
      squadStanding: allies.length,
      squadDeployed,
      damageTaken: traced.damageTaken,
      bonesRecovered: 0,
      objectiveComplete: true,
    };
    return { ...traced, outcome: "victory", results, mode: "locked", activeId: null, actionSkillId: null };
  }
  // RECOVER has no eliminate shortcut: an empty field only makes the terminal
  // safer to reach. The interaction itself is the win condition.
  if (enemies.length === 0 && !traced.objective) {
    const results: BattleResults = {
      victory: true,
      turns: traced.round,
      hostilesEliminated: traced.hostilesEliminated,
      squadStanding: allies.length,
      squadDeployed,
      damageTaken: traced.damageTaken,
      bonesRecovered: 18 + traced.hostilesEliminated * 6,
    };
    return { ...traced, outcome: "victory", results, mode: "locked", activeId: null, actionSkillId: null };
  }
  if (allies.length === 0) {
    const results: BattleResults = {
      victory: false,
      turns: traced.round,
      hostilesEliminated: traced.hostilesEliminated,
      squadStanding: 0,
      squadDeployed,
      damageTaken: traced.damageTaken,
      bonesRecovered: 0,
    };
    return { ...traced, outcome: "defeat", results, mode: "locked", activeId: null, actionSkillId: null };
  }
  return traced;
}

function tickCooldowns(unit: CombatUnit): CombatUnit {
  const next: Record<string, number> = {};
  for (const [k, v] of Object.entries(unit.cooldowns)) {
    next[k] = Math.max(0, (v ?? 0) - 1);
  }
  return { ...unit, cooldowns: next };
}

/** Start-of-turn: CD tick, bleed, duration--, then unit is active. */
export function beginUnitTurn(state: BattleState, unitId: string): { state: BattleState; events: BattleEvent[] } {
  const events: BattleEvent[] = [];
  let units = state.units.map(cloneUnit);
  let hostilesEliminated = state.hostilesEliminated;
  let damageTaken = state.damageTaken;

  units = units.map((u) => {
    if (u.id !== unitId || u.defeated) return u;
    let cur = tickCooldowns(u);
    const nextStatuses = [];
    for (const st of cur.statuses) {
      if (st.type === "BLEED") {
        const dmg = Math.max(1, Math.round(st.value));
        const hp = Math.max(0, cur.hp - dmg);
        const defeated = hp <= 0;
        if (cur.team === "ally") damageTaken += dmg;
        if (defeated && cur.team === "enemy" && !cur.defeated) hostilesEliminated += 1;
        events.push({ type: "damage", unitId: cur.id, amount: dmg, text: `-${dmg}`, kind: "dmg" });
        events.push({ type: "ticker", text: `${cur.name}  ·  BLEED` });
        if (defeated) {
          events.push({ type: "defeat", unitId: cur.id, text: "DOWN", kind: "info" });
          for(const guard of cur.statuses.filter(s=>s.type==="PACK_GUARDIAN"))if(!events.some(e=>e.unitId===cur.id&&e.guardianReaction==="canceled"&&e.guardianSourceId===guard.guardianSourceId))events.push({type:"expire",unitId:cur.id,text:"PACK GUARDIAN canceled",kind:"info",guardianReaction:"canceled",guardianSourceId:guard.guardianSourceId});
          return { ...cur, hp, defeated: true, statuses: [] };
        }
        cur = { ...cur, hp };
      }
      const duration = st.duration - 1;
      if (duration <= 0) {
        events.push({ type: "expire", unitId: cur.id, text: `${STATUS_LABEL[st.type]} ended`, kind: "info", ...(st.type==="PACK_GUARDIAN"?{guardianReaction:"canceled" as const,guardianSourceId:st.guardianSourceId}:{}) });
      } else {
        nextStatuses.push({ ...st, duration });
      }
    }
    return { ...cur, statuses: nextStatuses, hasMoved: false, hasActed: false };
  });

  if(events.some(e=>e.type==="defeat"))units=cancelInvalidGuardian(units,events);
  let next: BattleState = {
    ...state,
    units,
    hostilesEliminated,
    damageTaken,
    activeId: unitId,
    inspectId: null,
    actionSkillId: null,
    mode: "selected",
  };
  next = evaluateOutcome(next);
  const actor = next.units.find((u) => u.id === unitId);
  if (next.outcome !== "ongoing" || !actor || actor.defeated) {
    next = { ...next, activeId: actor && !actor.defeated ? next.activeId : null, mode: "locked" };
  }
  return { state: next, events };
}

export function advanceToNext(state: BattleState): { state: BattleState; events: BattleEvent[] } {
  if (state.outcome !== "ongoing") return { state, events: [] };
  let units = tickUntilReady(state.units.map(cloneUnit));
  const id = pickReadyId(units);
  if (!id) return { state, events: [] };
  units = units.map((u) => (u.id === id ? consumeMeter(u) : u));
  let actionsLeft = state.actionsLeftInRound;
  let round = state.round;
  if (actionsLeft <= 0) {
    round += 1;
    // Resolve the checkpoint before new-round bleed or reserve entry can change control.
    if (state.objective?.type === "HOLD" && state.objective.relayPressure) {
      state = evaluateOutcome({ ...state, round });
      if (state.outcome !== "ongoing") return { state, events: [] };
    }
    actionsLeft = Math.max(1, living(units).length);
  }
  actionsLeft -= 1;
  const started = beginUnitTurn(
    {
      ...state,
      units,
      unitTurn: state.unitTurn + 1,
      round,
      actionsLeftInRound: actionsLeft,
      mode: "locked",
    },
    id,
  );
  let reinforced = started.state;
  const events: BattleEvent[] = [...started.events];
  const reinforcement = reinforced.reinforcement;
  if (reinforced.outcome === "ongoing" && reinforcement && !reinforcement.spawned && reinforced.round >= reinforcement.triggerRound) {
    let entry = reinforcement.spawn;
    if (reinforced.directive?.reinforcement) {
      const cells = Array.from({ length: GRID_COLS * GRID_ROWS }, (_, i) => ({ c: i % GRID_COLS, r: Math.floor(i / GRID_COLS) }))
        .filter((cell) => canOccupy(reinforced.units, cell.c, cell.r))
        .sort((a, b) => (Math.abs(a.c - entry.c) + Math.abs(a.r - entry.r)) - (Math.abs(b.c - entry.c) + Math.abs(b.r - entry.r)));
      if (!cells.length) return { state: reinforced, events };
      entry = { ...entry, ...cells[0] };
    }
    const unit = spawnUnit(entry.defId, entry.id, entry.c, entry.r);
    if (reinforcement.entryMeter != null) unit.meter = reinforcement.entryMeter;
    reinforced = { ...reinforced, units: [...reinforced.units, unit], reinforcement: { ...reinforcement, spawned: true } };
    events.push({ type: "ticker", text: "REINFORCEMENT INBOUND · HOUND MK-2" });
  }
  const actor = reinforced.units.find((u) => u.id === id);
  if (reinforced.outcome !== "ongoing") return { state: reinforced, events };
  if (!actor || actor.defeated) {
    return advanceToNext({ ...reinforced, activeId: null });
  }
  return { state: reinforced, events };
}

export function startBattle(
  identity?: PlayerIdentity | null,
  spawns: SpawnSpec[] = BROKEN_SIGNAL_SPAWNS,
  objective: BattleObjective | null = null,
  reinforcement: BattleReinforcement | null = null,
  signalCarrierId: string | null = null,
  directive: MissionDirective | null = null,
  growth?: GrowthSnapshot | null,
): { state: BattleState; events: BattleEvent[] } {
  const fresh = createBattle(identity, spawns, objective, reinforcement, signalCarrierId, directive, growth);
  return advanceToNext(fresh);
}

/** Deploy into an existing encounter without rebuilding any surviving unit. */
export function deployHostiles(state: BattleState, spawns: SpawnSpec[]): BattleState {
  const units = state.units.filter(unit => unit.team === "ally" || !unit.defeated);
  for (const spawn of spawns) {
    const entry = previewPoint(spawn);
    const cell = Array.from({ length: GRID_COLS * GRID_ROWS }, (_, i) => ({ c: i % GRID_COLS, r: Math.floor(i / GRID_COLS) }))
      .filter(({ c, r }) => canOccupy(units, c, r))
      .sort((a, b) => Math.abs(a.c - entry.c) + Math.abs(a.r - entry.r) - Math.abs(b.c - entry.c) - Math.abs(b.r - entry.r))[0];
    if (!cell) throw Error("last_howl_entry_blocked");
    units.push(spawnUnit(spawn.defId, spawn.id, cell.c, cell.r, null, spawn.unitDef));
  }
  return { ...state, units };
}

export function canRecover(state: BattleState): boolean {
  const actor = state.units.find((u) => u.id === state.activeId);
  const objective = state.objective;
  if (!objective || objective.type !== "RECOVER" || objective.completed || !actor || actor.team !== "ally" || actor.defeated || actor.hasActed) return false;
  if (objective.jammerId && !jammerRoute(state)) return false;
  if (objective.squadExtractionRadius != null && (state.units.filter(u=>u.team==="ally").length!==3 || state.units.some(u=>u.team==="ally" && (u.defeated || Math.abs(u.c-objective.terminal.c)+Math.abs(u.r-objective.terminal.r)>objective.squadExtractionRadius!)))) return false;
  return recoverSignalOpen(state) && Math.abs(actor.c - objective.terminal.c) + Math.abs(actor.r - objective.terminal.r) <= (actor.recoverRange || 1);
}

export function tryRecover(state: BattleState): { state: BattleState; events: BattleEvent[]; ok: boolean } {
  if (!canRecover(state)) return { state, events: [], ok: false };
  const actor = state.units.find((u) => u.id === state.activeId)!;
  const units = state.units.map((u) => u.id === actor.id ? { ...u, hasActed: true } : u);
  const completed: BattleState = {
    ...state,
    units,
    objective: { ...(state.objective as RecoverObjective), completed: true },
    actionSkillId: null,
    mode: "locked",
  };
  const next = evaluateOutcome(completed);
  return {
    state: next,
    ok: true,
    events: [
      { type: "status", unitId: actor.id, text: "SIGNAL RECOVERED", kind: "info" },
      { type: "ticker", text: "OBJECTIVE COMPLETE · SIGNAL RECOVERED" },
    ],
  };
}

export function tryMove(state: BattleState, c: number, r: number): { state: BattleState; events: BattleEvent[]; ok: boolean } {
  const actor = state.units.find((u) => u.id === state.activeId);
  if (!actor || actor.defeated || actor.hasMoved || actor.hasActed) {
    return { state, events: [], ok: false };
  }
  if (!canOccupy(state.units, c, r, actor.id)) return { state, events: [], ok: false };
  const cells = reachableCells(actor, state.units);
  if (!cells.some((cell) => cell.c === c && cell.r === r)) return { state, events: [], ok: false };
  const units = state.units.map((u) => (u.id === actor.id ? { ...u, c, r, hasMoved: true } : u));
  return {
    state: evaluateOutcome({ ...state, units, inspectId: null }),
    events: [
      { type: "move", unitId: actor.id, text: `${actor.name}  ·  repositions` },
      { type: "ticker", text: `${actor.name}  ·  repositions` },
    ],
    ok: true,
  };
}

export function trySkip(state: BattleState): { state: BattleState; events: BattleEvent[]; ok: boolean } {
  const actor = state.units.find((u) => u.id === state.activeId);
  if (!actor || actor.defeated || actor.hasActed) return { state, events: [], ok: false };
  const units = state.units.map((u) => (u.id === actor.id ? { ...u, hasActed: true } : u));
  return {
    state: { ...state, units, actionSkillId: null, mode: "locked" },
    events: [{ type: "ticker", text: `${actor.name}  ·  holds` }],
    ok: true,
  };
}

export function trySkill(
  state: BattleState,
  skillId: string,
  targetId?: string | null,
  cell?: Cell | null,
): { state: BattleState; events: BattleEvent[]; ok: boolean; reason?: string } {
  const res = applySkill(state, skillId, targetId, cell);
  if (!res.ok) return res;
  return { ...res, state: evaluateOutcome(res.state) };
}

export function applyAi(state: BattleState, action: AiAction): { state: BattleState; events: BattleEvent[] } {
  if (!aiUsesLegalRules(state, action) && action.type !== "skip") {
    const skip = trySkip(state);
    return { state: skip.state, events: skip.events };
  }
  const events: BattleEvent[] = [];
  let cur = state;
  if (action.type === "skip") {
    const s = trySkip(cur);
    return { state: s.state, events: s.events };
  }
  if (action.type === "move") {
    const m = tryMove(cur, action.to.c, action.to.r);
    if (m.ok) {
      cur = m.state;
      events.push(...m.events);
    }
    if (cur.outcome !== "ongoing") return { state: cur, events };
    if (action.then) {
      const nested = applyAi(cur, action.then);
      return { state: nested.state, events: [...events, ...nested.events] };
    }
    const s = trySkip(cur);
    return { state: s.state, events: [...events, ...s.events] };
  }
  if (action.type === "skill") {
    const s = trySkill(cur, action.skillId, action.targetId, action.cell);
    if (s.ok) return { state: s.state, events: [...events, ...s.events] };
    const skip = trySkip(cur);
    return { state: skip.state, events: [...events, ...skip.events] };
  }
  return { state: cur, events };
}

export function planAi(state: BattleState): AiAction {
  return chooseAiAction(state);
}

export function a1Range(unit: CombatUnit): number {
  const first = unit.skillIds[0];
  if (!first) return 1;
  return resolveGrowthSkill(getSkill(first), unit.growth).maxRange;
}
