import type { BattleState, CombatUnit } from "../combat/types";
import type { IntentPlan } from "../combat/intentContract";
import { adjudicateIntent, TACTICAL_VNEXT_RULESET } from "../combat/intentContract";
import { availableSkills } from "../combat/skills";
import { reachableCells, cellKey, fieldTouchFootprint } from "../combat/movement";
import { skillNeedsTargetPick } from "../combat/targeting";
import { foundationBattleGuidance, playerBattleGuidance } from "./playerGuidance";
import { missionLiveProgress, objectiveDirective } from "./missionPurpose";
import type { MissionDef } from "../data/operations";
import type { CombatMoment } from "./combatIdentity";
import type { CombatFx } from "./combatFxAtlas";
import type { C11Objective } from "../host/campaignC11";
import type { CombatConsequence } from "./combatConsequences";

const DEAD_AIR_GUIDANCE = {
  inspect: {objective:"Inspect the terminal",detail:"Reach and inspect the terminal."},
  pickup: {objective:"Recover the key",detail:"Move onto the key tile to recover it."},
  extract: {objective:"Extract the bearer",detail:"Move the key bearer onto the extraction tile."},
  extracted: {objective:"Bearer extracted",detail:"Waiting for settlement."},
} as const;

const UNIT_RELATION = {
  hero: { label: "Your hero", short: "Hero" },
  companion: { label: "Your companion", short: "Companion" },
  ally: { label: "Ally", short: "Ally" },
  enemy: { label: "Enemy", short: "Enemy" },
} as const;

export type UnitOwnership = keyof typeof UNIT_RELATION;

/** Ownership never depends on selection, actions, or legal targeting. */
export function unitOwnership(unit: Pick<CombatUnit, "team" | "role">): UnitOwnership {
  if (unit.team === "enemy") return "enemy";
  if (unit.role === "alpha") return "hero";
  if (unit.role === "companion") return "companion";
  return "ally";
}

export function battleUnitLabel(unit: Pick<CombatUnit, "team" | "role">, objective = false) {
  const kind = unitOwnership(unit);
  return { kind, short: UNIT_RELATION[kind].short,
    text: UNIT_RELATION[kind].label + (objective ? " · Mission target" : "") };
}

export function battleObjectiveUnitId(battle: Pick<BattleState, "objective">): string | undefined {
  const objective = battle.objective;
  return objective?.type === "INTERCEPT" || objective?.type === "BOSS" ? objective.targetId : undefined;
}

export type DecisionMode = "READ" | "TARGET" | "REACT" | "RESOLVE" | "WAIT";
export interface BattlePresentationInput {
  battle: BattleState;
  busy: boolean;
  activeRulesetVersion: string | null;
  threats: readonly IntentPlan[];
  combatMoment: CombatMoment | null;
  combatFx: readonly CombatFx[];
  consequences: readonly CombatConsequence[];
  floats: readonly { unitId: string; text: string; kind: string }[];
  banner: string | null;
  mission: MissionDef | null;
  onboardingStageId?: string | null;
  deadAirPhase?: C11Objective["phase"];
}

/** Read-only capability, matching intentScheduler's existing control predicate.
 * It predicts only legal availability, never a successful interrupt. Engine events
 * remain the sole authority for cancellation. No simulated casts/status IDs here. */
function interruptOptions(battle:BattleState, actor: CombatUnit | undefined, threats: readonly IntentPlan[], skills: ReturnType<typeof availableSkills>): ReadonlyMap<string, readonly string[]> {
  const options = new Map<string, readonly string[]>();
  if (!actor || actor.defId !== "ally-02" || actor.growth?.discipline !== "disruptor" || !threats.length) return options;
  const ids = new Set(threats.filter(t=>t.responses.includes("DISRUPT") && t.warnsOnUnitTurn<=battle.unitTurn && adjudicateIntent(t,battle).status!=="CANCELED").map(t => t.enemyId));
  for (const s of skills) {
    if (!s.ready || !(s.id === "u02-suppress" || s.id === "u02-pressure-disruptor" ||
        s.id.startsWith("u02-pressure-disruptor:mastery:") || s.id.startsWith("u02-suppress:mastery:")) ||
        !s.effects.some(e => e.kind === "status")) continue;
    const targets=s.targets.filter(id=>ids.has(id));
    if(targets.length) options.set(s.id,targets);
  }
  return options;
}

/** Pure derived UI director. Does not own combat, advance clocks, prune threats,
 * schedule a timeout or read live account progression. Layer arbitration keeps
 * legal targeting visible even when persistent danger wins the headline. */
export function deriveBattlePresentation(input: BattlePresentationInput) {
  const { battle, busy } = input;
  const actor = battle.units.find(u => u.id === battle.activeId);
  const interactive = !!actor && actor.team === "ally" && !actor.defeated && !actor.hasActed && !busy && battle.outcome === "ongoing";
  const threats = battle.outcome === "ongoing" && input.activeRulesetVersion === TACTICAL_VNEXT_RULESET
    ? input.threats.filter(t => t.rulesetVersion === TACTICAL_VNEXT_RULESET).map(t => {
      const tracked = t.targetUnitId && t.targetTile === null ? battle.units.find(u=>u.id===t.targetUnitId&&!u.defeated) : null;
      return tracked ? {...t,impactTiles:[{c:tracked.c,r:tracked.r}]} : t;
    }) : [];
  const danger = new Set(threats.flatMap(t => t.impactTiles.map(c => cellKey(c.c, c.r))));
  // Pure projection of accepted telegraphs onto the *current* battlefield.
  // Never derive new enemy attacks or claim that a previous tracking tile still threatens a moved ally.
  const threatenedAllies = battle.units.filter(u =>
    u.team === "ally" && !u.defeated && u.hp > 0 && danger.has(cellKey(u.c, u.r)));
  const threatenedAllyIds = threatenedAllies.map(u => u.id);
  const threatenedAllyNames = threatenedAllies.map(u => u.name);
  const targeting = interactive && battle.mode === "targeting" && !!battle.actionSkillId;
  const skills = actor ? availableSkills(battle, actor) : [];
  const skill = skills.find(s => s.id === battle.actionSkillId);
  const targetIds = targeting && skill?.ready ? skill.targets : [];
  const interruptActions = interruptOptions(battle, actor, interactive ? threats : [], skills);
  const interruptTargetIds = [...new Set([...interruptActions.values()].flat())];
  const aimedInterruptTargets = targeting && skill ? interruptActions.get(skill.id) ?? [] : [];
  const moves = interactive && !actor.hasMoved && !targeting ? reachableCells(actor, battle.units) : [];
  const canReposition = moves.some(c => !danger.has(cellKey(c.c, c.r)));
  const foundationGuidance = foundationBattleGuidance(battle, input.onboardingStageId);
  // RECOVER in Dead Air is an internal AI marker, not a player command.
  const deadAir = input.deadAirPhase ? DEAD_AIR_GUIDANCE[input.deadAirPhase] : null;
  const guidance = deadAir ? null : playerBattleGuidance(battle, input.mission);
  const objective = deadAir?.objective ?? missionLiveProgress(battle);
  const directive = objectiveDirective(battle);
  const sources = threats.map((t, i) => ({ id: t.enemyId, label: `${i + 1}`, name: battle.units.find(u => u.id === t.enemyId)?.name || "Enemy", effect: t.predictedEffect }));
  const targetPrompt = !targeting ? null : targetIds.length
    ? `${skill?.name} · ${targetIds.length} legal ${targetIds.length === 1 ? "target" : "targets"}`
    : skill && !skill.ready ? `${skill.name} · Cooling down. Cancel aiming.`
    : "No legal targets. Cancel aiming to choose another action.";
  // Store floats/consequences/moments are published only from accepted engine
  // events at contact. Atlas travel alone must never report a resolved hit.
  const counter = input.consequences.find(c => c.kind === "counter");
  const float = input.floats.find(f => f.kind === "heal" || f.kind === "dmg");
  const moment = input.combatMoment?.actorId === actor?.id ? input.combatMoment : null;
  const result = counter ? "INTERRUPTED · enemy intent canceled" : moment && (moment.mode === "guard" || moment.mode === "control")
    ? `${moment.title} · ${moment.consequence}` : float
    ? `${float.kind === "heal" ? "HEAL" : "HIT"} ${float.text} · ${battle.units.find(u => u.id === float.unitId)?.name || "unit"}`
    : moment ? `${moment.title} · ${moment.consequence}` : null;
  const mode: DecisionMode = threats.length ? "REACT" : targeting ? "TARGET" : busy && result ? "RESOLVE" : !interactive ? "WAIT" : "READ";
  let title: string, detail: string;
  if (mode === "REACT") {
    title = `INCOMING ${threats.length}`;
    detail = targetPrompt || (threats.some(t=>t.targetUnitId&&t.targetTile===null) ? "TRACKING LOCK · break range, interrupt or guard" : interruptTargetIds.length ? "Interrupt available" : canReposition ? "Move off marked cells" : "Marked cells are under threat");
  } else if (mode === "TARGET") {
    title = targetIds.length ? "CHOOSE TARGET" : "NO TARGET";
    detail = targetPrompt || "";
  } else if (mode === "RESOLVE") {
    title = "RESOLVED"; detail = result!;
  } else if (mode === "WAIT") {
    title = battle.outcome === "victory" ? "SECTOR SECURED" : battle.outcome === "defeat" ? "OPERATION FAILED" : actor?.team === "enemy" ? "ENEMY ACTION" : "RESOLVING";
    detail = result || (actor ? actor.name : "Preparing next activation");
  } else {
    title = foundationGuidance?.title || (guidance?.title === "POSITION FIRST" && moves.length ? "MOVE INTO RANGE" : guidance?.title) || (actor?.hasMoved ? "CHOOSE ACTION" : "READ THE FIELD");
    const recovering = battle.objective?.type === "RECOVER" && !battle.objective.completed;
    detail = deadAir?.detail ?? (foundationGuidance?.copy || (guidance && !recovering ? "" : guidance?.copy || directive.action));
  }
  if (!threats.length && !targeting && battle.reinforcement?.telegraphed && !battle.reinforcement.spawned && mode === "READ") {
    title = "REINFORCEMENT INBOUND"; detail = "Marked entry · not spawned yet";
  }
  return { mode, actor, interactive, targeting, targetIds, objectiveUnitId: battleObjectiveUnitId(battle), interruptTargetIds, interruptActions, aimedInterruptTargets, threats, danger, threatenedAllyIds, threatenedAllyNames, sources, objective, title, detail, result,
    actions: skills.map(s => ({ id: s.id, reason: !s.ready ? `CD ${s.cd}` : !interactive ? "WAIT" : skillNeedsTargetPick(s) && !s.targets.length ? "NO TARGET" : battle.actionSkillId === s.id && targeting ? "CANCEL" : "READY" })),
    // An existing atlas owns the primary impact. Other layers retain numbers and
    // genuine consequences, without replaying a second burst for the same action.
    showFallbackImpact: input.combatFx.length === 0,
    showFallbackMasterFx: false,
    // When interrupt replaces pressure, retain the already scheduled contact budget.
    primaryFx: input.combatFx.some(fx => fx.name === "cnc_interrupt") ? input.combatFx.filter(fx => fx.name !== "cnc_pressure").map(fx => fx.name === "cnc_interrupt" ? { ...fx, durationMs: input.combatFx.find(f => f.name === "cnc_pressure")?.durationMs ?? fx.durationMs } : fx) : input.combatFx,
  };
}

/** Percentage footprint inside adjacent projected cell centers. At narrow widths
 * this is intentionally <44px; never extend invisible targets over neighbors. */
export function cellTouchStyle(row: number, columns: number, rows: number) {
  const { widthPct, heightPct } = fieldTouchFootprint(columns, rows);
  return { "--cell-touch-w": `${widthPct}cqw`,
    "--cell-touch-h": `${heightPct}cqh` };
}
