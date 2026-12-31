import {validatePermanentBattle,withPermanentSpecializations,frozenSpecializationPetRole} from "../data/permanentSkillSpecializations";
import { withTacticalPetArchetype, type TacticalPetArchetype } from "../data/tacticalPetArchetypes";
import { resolvesOrdinaryContact, type HoundsCadence } from "./houndsCadence";
import { advanceToNext, applyAi, planAi, startBattle, tryMove, tryRecover, trySkill, trySkip } from "./battle";
import { applyRunCombatProfile } from "./combatProfileV3";
import { workerProfile, type FrozenPower } from "./frozenPowerWorker";
import { getStatusSequence, resetStatusSeq } from "./effects";
import { selectAcceptedIntentRules, TACTICAL_VNEXT_RULESET, type IntentPlan, type RunRulesContract } from "./intentContract";
import { emptyThreatCycle, hasAlliedReactionWindow, interruptLockedThreatAfterControl, markAlliedReaction, pruneInvalidThreats, queueEnemyThreat, resolveEnemyThreat, type ThreatCycle } from "./intentScheduler";
import { skillNeedsTargetPick, validTargetIds } from "./targeting";
import { selectAcceptedBattleRules, type BattleEvent, type BattleState } from "./types";
import { withFieldRend } from "../data/fieldContracts";
import { fieldReport } from "../data/fieldOps";
import { getMissionDef, missionBattleRules, missionForContext, missionSpawnsForSquad } from "../data/operations";
import { resolveGrowthSkill } from "../data/playerGrowth";
import { withTeammateSidegrades } from "../data/shadowSidegrade";
import { availableSkills } from "./skills";
import { objectiveTargetScore } from "./ai";
import { getSkill } from "../data/skills";
import type { OperationMissionRun } from "../host/foundationProgression";

export type RecoverCommand =
  | { type: "move"; c: number; r: number }
  | { type: "skill"; skillId: string; targetId?: string }
  | { type: "recover" | "skip" };

export interface RecoverFrame {
  battle: BattleState;
  threats: IntentPlan[];
  events: BattleEvent[];
  skillId?: string;
  interrupted?: boolean;
}

export interface RecoverView {
  runId: string;
  revision: number;
  token: string;
  battle: BattleState;
  threats: IntentPlan[];
  frames?: RecoverFrame[];
  counterstrike?: {radio:string[];result:import("../data/counterstrike").CounterstrikeResult|null};
}

type Encounter = OperationMissionRun & Pick<Parameters<typeof withTeammateSidegrades>[1], "kodaSidegrade" | "shadowSidegrade">;
interface Snapshot {
  battle: BattleState;
  cycle: ThreatCycle;
  statusSequence: number;
}

const POWER_MISSIONS = new Set(["field-relay-recovery","field-relay-hold","field-squad-survival","field-relay-intercept","field-isolated-hold","field-rearguard","broken-signal-commander"]);

type EnemyPlanner = typeof planAi;
type WorkerAi = { planner?: EnemyPlanner; houndsCadence?: HoundsCadence; petRole?: TacticalPetArchetype; family?: "verified-field" };

function configure(run: Encounter, power?: FrozenPower, family?: WorkerAi["family"], petRole?: TacticalPetArchetype) {
  const frozenRole=frozenSpecializationPetRole(run.skillSpecializationsV1);
  if(frozenRole&&petRole&&frozenRole!==petRole)throw Error("permanent_skill_pet_role_mismatch");
  petRole=petRole??frozenRole;
  const contract = run.rulesContract;
  const commander = run.missionId === "broken-signal-commander";
  const sharedField = power || family === "verified-field";
  const revisionAllowed = contract?.missionRevision === 1 || (sharedField && contract?.missionRevision === 2 && ["field-relay-intercept","field-squad-survival"].includes(run.missionId) && run.fieldContext?.reportVersion === 3);
  if ((sharedField ? !POWER_MISSIONS.has(run.missionId) : run.missionId !== "field-relay-recovery") || contract?.missionId !== run.missionId ||
      contract.rulesetVersion !== TACTICAL_VNEXT_RULESET || !revisionAllowed ||
      !run.combatProfileV3 || (!commander && !run.fieldContext)) throw Error("invalid_recover_encounter");
  selectAcceptedBattleRules(contract);
  selectAcceptedIntentRules(contract as RunRulesContract);
  const mission = missionForContext(getMissionDef(run.missionId)!, run.fieldContext, contract.missionRevision);
  const pet = run.combatProfileV2?.pet;
  const spawns = missionSpawnsForSquad(mission, run.squadIds, pet, run.fieldContext?.approach);
  if (!spawns || (run.squadIds.some(id => id.startsWith("pet:")) && !pet)) throw Error("invalid_recover_roster");
  // Re-register the frozen mastery skill definitions in a fresh worker before stepping.
  return {
    spawns: applyRunCombatProfile(withPermanentSpecializations(withTeammateSidegrades(withFieldRend(withTacticalPetArchetype(spawns,petRole), run.fieldContext?.fieldRend), run),run.skillSpecializationsV1,petRole),
      workerProfile(run.combatProfileV3,power), run.combatProfileV2),
    rules: missionBattleRules(mission, commander && (run as Encounter & {routingTrace?:boolean}).routingTrace === true, run.fieldContext),
  };
}

export function enemyActivation(battle: BattleState, cycle: ThreatCycle, planner?: EnemyPlanner, houndsCadence?: HoundsCadence) {
  const actor = battle.activeId!;
  const skip = () => ({ ...trySkip(battle), cycle });
  if (cycle.interruptedEnemyIds?.includes(actor)) {
    cycle = { ...cycle, interruptedEnemyIds: cycle.interruptedEnemyIds.filter(id => id !== actor) };
    return skip();
  }
  const locked = cycle.pending.find(t => t.plan.enemyId === actor);
  if (locked) {
    const resolved = resolveEnemyThreat(cycle, battle);
    cycle = resolved.cycle;
    if (resolved.state === battle) return skip();
    const action = locked.action.type === "move" ? locked.action.then : locked.action;
    return { ...resolved, events: resolved.events ?? [], skillId: action?.type === "skill" ? action.skillId : undefined };
  }
  const planned = planner?.(battle);
  if (planned) {
    // Versioned HOUNDS policy only. Ordinary contact from an existing firing
    // position uses one action. Specials still leave a real reaction window.
    const caster = battle.units.find(u => u.id === actor);
    if (planned.type === "skill" && caster && resolvesOrdinaryContact(battle, caster, planned.skillId, planned.targetId, houndsCadence)) {
      return { ...applyAi(battle, planned), cycle, skillId: planned.skillId };
    }
    if (planned.type === "move" && hasAlliedReactionWindow(battle, actor) &&
        (planned.then?.skillId === "hound-aim" || (caster?.archetype === "MARKSMAN" && !planned.then))) {
      const moved = tryMove(battle, planned.to.c, planned.to.r);
      if (moved.ok && moved.state.outcome === "ongoing") {
        const marksman = moved.state.units.find(u => u.id === actor);
        const ready = marksman && availableSkills(moved.state, marksman).find(s => s.ready && s.id === "hound-aim");
        const target = caster && ready && !planned.then ? battle.units
          .filter(u => ready.targets.includes(u.id))
          .sort((a,b) => objectiveTargetScore(battle,caster,b)-objectiveTargetScore(battle,caster,a) || a.id.localeCompare(b.id))[0] : undefined;
        const aim = planned.then ?? (target ? {type:"skill" as const, skillId:"hound-aim", targetId:target.id} : undefined);
        if (aim && ready?.targets.includes(aim.targetId ?? "")) {
          // A move+Aim lock was tile-based originally. Preserve that even
          // in encounters offering a tracking lock for a stationary Aim.
          const queued = queueEnemyThreat(cycle, moved.state, () => aim, { fixedTile: true });
          if (queued !== cycle) {
            const waited = trySkip(moved.state);
            return { state: waited.state, cycle: queued, events: [...moved.events, ...waited.events] };
          }
        }
      }
    }
  }
  const announced = queueEnemyThreat(cycle, battle, planned ? () => planned! : undefined);
  if (announced !== cycle) {
    cycle = announced;
    return skip();
  }
  const action = planned ?? planAi(battle);
  const skill = action.type === "move" ? action.then : action;
  return { ...applyAi(battle, action), cycle, skillId: skill?.type === "skill" ? skill.skillId : undefined };
}

export function legalAlliedAction(battle: BattleState, command: RecoverCommand) {
  const actor = battle.units.find(unit => unit.id === battle.activeId);
  if (battle.outcome !== "ongoing" || actor?.team !== "ally" || actor.defeated || actor.hasActed) return null;
  if (command.type === "skill") {
    if (!actor.skillIds.includes(command.skillId)) return null;
    const skill = resolveGrowthSkill(getSkill(command.skillId), actor.growth);
    if (skillNeedsTargetPick(skill)
      ? !command.targetId || !validTargetIds(battle.units, actor, skill).includes(command.targetId)
      : command.targetId !== undefined) return null;
  }
  const action = command.type === "move" ? tryMove(battle, command.c, command.r)
    : command.type === "skill" ? trySkill(battle, command.skillId, command.targetId)
    : command.type === "recover" ? tryRecover(battle) : trySkip(battle);
  return action.ok ? { actor, ...action } : null;
}

export function stepRecover(run: Encounter, saved?: Snapshot, command?: RecoverCommand, power?: FrozenPower, ai?: WorkerAi) {
  const { spawns, rules } = configure(run,power,ai?.family,ai?.petRole);
  const initial = saved ? null : startBattle(null, spawns, rules.objective, rules.reinforcement, null, rules.directive, run.playerGrowth);
  if (saved) resetStatusSeq(saved.statusSequence);
  let battle = saved?.battle ?? initial!.state;
  if(run.skillSpecializationsV1&&run.skillSpecializationsV1.revision!==run.playerGrowth?.revision)throw Error("permanent_skill_snapshot_revision_mismatch");
  validatePermanentBattle(battle,run.skillSpecializationsV1);
  let cycle = saved?.cycle ?? emptyThreatCycle();
  const frames: RecoverFrame[] = [];
  const frame = (events: BattleEvent[], skillId?: string, interrupted?: boolean) => {
    frames.push({ battle, threats: cycle.pending.map(t => t.plan), events, skillId, interrupted });
  };
  const advance = () => {
    const next = advanceToNext(battle);
    battle = next.state;
    cycle = pruneInvalidThreats(cycle, battle);
    cycle = markAlliedReaction(cycle, battle);
    frame(next.events);
  };

  if (command) {
    const actor = battle.units.find(unit => unit.id === battle.activeId);
    if (battle.outcome !== "ongoing" || actor?.team !== "ally" || actor.defeated || actor.hasActed) return null;
    if (command.type === "skill") {
      if (!actor.skillIds.includes(command.skillId)) return null;
      const skill = resolveGrowthSkill(getSkill(command.skillId), actor.growth);
      if (skillNeedsTargetPick(skill)
        ? !command.targetId || !validTargetIds(battle.units, actor, skill).includes(command.targetId)
        : command.targetId !== undefined) return null;
    }
    const action = command.type === "move" ? tryMove(battle, command.c, command.r)
      : command.type === "skill" ? trySkill(battle, command.skillId, command.targetId)
      : command.type === "recover" ? tryRecover(battle) : trySkip(battle);
    if (!action.ok) return null;
    const interrupt = command.type === "skill" && command.targetId
      ? interruptLockedThreatAfterControl(cycle, battle, action.state, actor.id, command.targetId, command.skillId, action.events)
      : { cycle, interrupted: false };
    battle = action.state;
    // Movement keeps the current activation. Other actions advance the initiative queue.
    cycle = command.type === "move" ? interrupt.cycle : pruneInvalidThreats(interrupt.cycle, battle);
    frame(action.events, command.type === "skill" ? command.skillId : undefined, interrupt.interrupted);
    if (battle.outcome === "ongoing" && command.type !== "move") advance();
  } else if (initial) {
    frame(initial.events);
  }

  for (let count = 0; battle.outcome === "ongoing"; count++) {
    const actor = battle.units.find(unit => unit.id === battle.activeId);
    if (actor?.team === "ally") break;
    if (!actor || count === 64) throw Error("recover_activation_limit");
    const step = enemyActivation(battle, cycle, ai?.planner, ai?.houndsCadence);
    battle = step.state;
    cycle = step.cycle;
    frame(step.events, "skillId" in step ? step.skillId : undefined);
    if (battle.outcome === "ongoing") advance();
  }
  const report = fieldReport(battle);
  if (report?.victory && battle.objective?.type === "RECOVER" && battle.objective.jammerId) {
    const carrierId = battle.objective.jammerId;
    report.recoveryRoute = battle.units.find(unit => unit.id === carrierId)?.defeated ? "carrier-down" : "paired";
  }
  if (report && run.fieldContext?.fieldContractsVersion) report.fieldContractsVersion = run.fieldContext.fieldContractsVersion;
  if (report && run.fieldContext?.veteranChallenge) report.veteranChallenge = run.fieldContext.veteranChallenge;
  if (power && report && run.fieldContext?.masteryChallenge) report.masteryChallenge = run.fieldContext.masteryChallenge;
  if (power && report && run.fieldContext?.lockdownPlan) report.lockdownPlan = run.fieldContext.lockdownPlan;
  // The scheduler's historical ledger is presentation evidence and isn't read by any transition.
  return { battle, cycle: { ...cycle, ledger: [] }, statusSequence: getStatusSequence(), report, frames };
}
