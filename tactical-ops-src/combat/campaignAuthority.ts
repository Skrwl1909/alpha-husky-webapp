import {validatePermanentBattle,withPermanentSpecializations,frozenSpecializationPetRole} from "../data/permanentSkillSpecializations";
import { withTacticalPetArchetype, type TacticalPetArchetype } from "../data/tacticalPetArchetypes";
import { advanceToNext, startBattle } from "./battle";
import { applyRunCombatProfile } from "./combatProfileV3";
import { getStatusSequence, resetStatusSeq } from "./effects";
import { selectAcceptedIntentRules, TACTICAL_VNEXT_RULESET, type RunRulesContract } from "./intentContract";
import { emptyThreatCycle, interruptLockedThreatAfterControl, markAlliedReaction, pruneInvalidThreats, type ThreatCycle } from "./intentScheduler";
import { selectAcceptedBattleRules, type BattleEvent, type BattleState } from "./types";
import { fieldReport } from "../data/fieldOps";
import { applyChapterIntelToRules, getMissionDef, missionBattleRules, missionForContext, missionSpawnsForSquad } from "../data/operations";
import { withTeammateSidegrades } from "../data/shadowSidegrade";
import type { OperationMissionRun } from "../host/foundationProgression";

import { enemyActivation, legalAlliedAction, type RecoverCommand, type RecoverFrame } from "./recoverAuthority";

type Encounter = OperationMissionRun & Pick<Parameters<typeof withTeammateSidegrades>[1], "kodaSidegrade" | "shadowSidegrade">;
interface Snapshot {
  battle: BattleState;
  cycle: ThreatCycle;
  statusSequence: number;
}

const CAMPAIGN_MISSIONS = new Set(["broken-signal-breach","broken-signal-recover","dead-relay-courier","dead-relay-hold","dead-relay-guardian"]);
function configure(run: Encounter, petRole?: TacticalPetArchetype) {
  const frozenRole=frozenSpecializationPetRole(run.skillSpecializationsV1);
  if(frozenRole&&petRole&&frozenRole!==petRole)throw Error("permanent_skill_pet_role_mismatch");
  petRole=petRole??frozenRole;
  const contract=run.rulesContract;
  const revisionAllowed=contract?.missionRevision===1 || (run.missionId==="dead-relay-hold" && contract?.missionRevision===2);
  if(!CAMPAIGN_MISSIONS.has(run.missionId) || !revisionAllowed || contract?.missionId!==run.missionId ||
      contract.rulesetVersion!==TACTICAL_VNEXT_RULESET || !run.combatProfileV3 || run.fieldContext ||
      (run.missionId.startsWith("dead-relay-") && (run.campaignContext?.version!==1 || typeof run.campaignContext.courierTraceAcquired!=="boolean")))
    throw Error("invalid_campaign_encounter");
  selectAcceptedBattleRules(contract);
  selectAcceptedIntentRules(contract as RunRulesContract);
  const mission = missionForContext(getMissionDef(run.missionId)!, undefined, contract.missionRevision, run.campaignContext);
  const pet = run.combatProfileV2?.pet;
  const spawns = missionSpawnsForSquad(mission, run.squadIds, pet);
  if (!spawns || (run.squadIds.some(id => id.startsWith("pet:")) && !pet)) throw Error("invalid_campaign_roster");
  // Re-register the frozen mastery skill definitions in a fresh worker before stepping.
  return {
    spawns: applyRunCombatProfile(withPermanentSpecializations(withTeammateSidegrades(withTacticalPetArchetype(spawns,petRole),run),run.skillSpecializationsV1,petRole),run.combatProfileV3,run.combatProfileV2),
    rules: applyChapterIntelToRules(missionBattleRules(mission,false,undefined,run.campaignContext),mission.missionId,run.chapterIntel),
  };
}

export function stepCampaign(run: Encounter, saved?: Snapshot, command?: RecoverCommand, planner?: Parameters<typeof enemyActivation>[2], houndsCadence?: Parameters<typeof enemyActivation>[3], petRole?: TacticalPetArchetype) {
  const { spawns, rules } = configure(run,petRole);
  const initial = saved ? null : startBattle(null, spawns, rules.objective, rules.reinforcement, run.missionId === "broken-signal-breach" ? "h1" : null, rules.directive, run.playerGrowth);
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
    const action=legalAlliedAction(battle,command);
    if(!action)return null;
    const actor=action.actor;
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
    if (!actor || count === 64) throw Error("campaign_activation_limit");
    const step = enemyActivation(battle, cycle, planner, houndsCadence);
    battle = step.state;
    cycle = step.cycle;
    frame(step.events, "skillId" in step ? step.skillId : undefined);
    if (battle.outcome === "ongoing") advance();
  }
  const report = fieldReport(battle);
  // The scheduler's historical ledger is presentation evidence and isn't read by any transition.
  return { battle, cycle: { ...cycle, ledger: [] }, statusSequence: getStatusSequence(), report, frames };
}
