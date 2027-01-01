import { DefenseNextContent } from "./DefenseSpoils";
import { DefenseRankings } from "./DefenseRankings";
import {loadDefenseAuthority,abandonDefense,defenseAuthorityScope,sameAuthorityScope,authorityRecord,authorityBests,type DefenseAuthorityState} from "../host/squadDefenseAuthority";
import {permanentSelectedForUnit,isWave2PermanentSkill} from "../data/permanentSkillSpecializations";
import {usePermanentSkillProjection} from "./signalAtlas/PermanentSkillControls";
import {permanentSkill} from "../data/permanentSkillCatalog";
import {SquadBriefLineup} from "./DefenseSquadDock";
import {CanonicalSquadManagement,canonicalSquadManagerEnabled} from "./CanonicalSquadManagement";
import {defenseChallengeEnabled,challengeProgress,stageNameFor,stageCount,availableCheckpoints,challengeVersion,type CheckpointOrigin} from "../data/defenseChallenge";
import {DefenseResultsExperience,RelaySiegeDebrief,defenseResultsV2Enabled} from "./DefenseResultsExperience";
import DEFENSE_RESULTS_CSS from "./defenseResultsExperience.css?raw";
import {personalDefenseEnabled} from "../host/realtimePersonalLoadout";
import {DEFENSE_MAP,DEFENDERS,squadDefenseEnabled} from "../combat/squadDefense";
import {realtimeDefenseEnabled} from "../combat/realtimeDefense";
import {relaySiegePracticeEnabled} from "../combat/relaySiegePractice";
import { relaySiegeStrategyEnabled } from "./relaySiegeStrategy";
import {TacticalArenaEntry,TacticalArena} from "./TacticalArena";
import type {ArenaState} from "../host/tacticalArena";
import { LegacyChapterRecovery } from "./LegacyChapterRecovery";
import {CampaignReplay,ReplayResult,useReplay} from "./CampaignReplay";
import type {ReplayBinding,ReplayOperation,ReplayPick} from "../host/campaignReplay";
import {replayModeLabel,title as replaySlotLabel} from "../../js/campaign_replay_model.js";
import {CampaignLadder,CampaignLadderResult,useCampaignLadder} from "./CampaignLadder";
import {CinematicArchive} from "./CinematicArchive";
import {OriginOpening,OriginResultTransmission,OriginTransmission} from "./CampaignOrigin";
import {originReadyBrief,originResultBeat} from "../data/campaignOriginAuthority";
import {DeadAirArrival,DeadAirResults} from "./CampaignC11";
import {isDeadAirRun,loadC11State,type C11State} from "../host/campaignC11";
import {C1CampaignCard,C1CampaignResults,C1ArrivalCinematic} from "./CampaignC1";
import {isColdRun,loadC1Preview,type C1Preview} from "../host/campaignC1";
import {WarTableAccepted,warTableSavedActions,type SavedAction} from "./WarTableCommand";
import {CounterstrikeCard,CounterstrikeBrief,CounterstrikeResults} from "./Counterstrike";
import {COUNTERSTRIKE_ID} from "../data/counterstrike";
import { getHost } from "../host/bridge";
import { LastHowlCard, LastHowlResults } from "./LastHowl";
import { TacticalCollection } from "./TacticalCollection";
import { FieldOpResults, SpecialFieldOpResults } from "./FieldOpResults";
import { StoryResultView } from "./StoryResultView";
import { MissionPreparation, OperationPlate } from "./OperationPresentation";
import { TacticalLootReveal, TacticalHonorsCollection, OraclePrestigeReveal, RewardMaterials } from "./TacticalLootHonors";
import { legacyCurrencyRewards, parseLootHonors } from "../data/lootHonors";
import { storyResultTruth } from "./storyResultTruth";
import { VETERAN_TARGET, veteranRequirement } from "../data/veteran";
import { FIELD_HONOR, missionContract, REACH_REND_TRADEOFF, withFieldRend } from "../data/fieldContracts";
import { preferCareerBuild, careerBuildReason, careerQualification, careerEmptyReason, commandPurpose, fieldResultPurpose, nextFieldContract, fieldRendDecision, firstUpgradeSupplyGoal, type PurposeAction } from "./returnPurpose";
import { battleDecision, objectiveDefeat } from "./battleDecision";
import { interceptLossAdvice } from "./fieldLossAdvice";
import { veteranOpportunityView } from "../data/progressionOpportunity";
import { savedMasteryProof } from "./s3PowerProof";
import { buildFit, squadChoiceEffect, squadDecisionPrompt, relayHoldApplication, relayHoldDraftGrowth, survivalApplication } from "./fieldcraft";
import { buildIdentity } from "./skillEffectView";
import { availableAtlasUpgrade, HERO_TITLES } from "./signalAtlas/model";
import { LOCKDOWN_PLANS, DEPLOYMENT_APPROACHES, pressureLabel, pressureEffect, rotationTime, directiveSetLabel, fieldFailureCopy, type FieldResult } from "../data/fieldOps";
import { g2HoldRevisionForRequest, missionForContext, surviveRevisionForRequest } from "../data/operations";
import { isRecoverAuthorityRun, loadFoundationProgression, type FoundationProgressionState } from "../host/foundationProgression";
import { currentFieldWindow, fieldWindow } from "../data/livingBattlefield";
import {chapterDisplay,DOCTRINES} from "../data/campaignChapter";
import {tacticalCareerTruth} from "./tacticalCampaignOrders";
import { confirmedConsequence, confirmedReturnAction, matchingAfterActionReceipt } from "./s3AfterAction";
import { s3TrainingGoals, s3TrainingResults, observedBuildMoment } from "./s3CombatProof";
import { deriveMissionPresentation, recordedResultMeaning } from "./missionPurpose";
import { composeDirectives, supportCooldownExtra } from "../combat/missionRules";
import { missionDirectives } from "../data/directives";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { firstSession, type FirstResultReceipt } from "../host/firstSession";
import { ChevronRight, PawPrint, RotateCcw, Users, Shield, Crosshair, Swords, Archive } from "lucide-react";
import { useBattleStore, skillTrainingEnabled } from "../store/battleStore";
import { BATTLEFIELD_LAB_KEY } from "../combat/types";
import { firstRewardOpportunity } from "./firstRewardOpportunity";
import { rewardLine } from "../../js/campaign_ladder_model.js";
import { loadMuted, setMuted, unlockAudio } from "../audio";
import { OPERATION, UNIT_DEFS } from "../data/units";
import { SKILLS, getSkill } from "../data/skills";
import { growthHero, resolveGrowthSkill } from "../data/playerGrowth";
import { tacticalActionImageForSkill } from "./tacticalActionIcons";
import { BattleScreen } from "./Battle";
import type { UnitDef } from "../combat/types";
import {
  alliedBriefDefs,
  enemyBriefRows,
  resolveCurrentEncounter,
} from "../data/onboarding";
import { missionBattleRules, missionSpawnsForSquad, BROKEN_SIGNAL, DEAD_RELAY, getMissionDef, recoverSpawnsForSquad, commanderSpawnsForSquad, BROKEN_SIGNAL_COMMANDER_SPAWNS } from "../data/operations";
import { withTacticalPetArchetype } from "../data/tacticalPetArchetypes";
import { withTeammateSidegrades } from "../data/shadowSidegrade";
import { PackMasteryPanel, MasteryFeedback } from "./PackMastery";
import { BriefMasteryPreview } from "./BriefMasteryPreview";
import { SquadDevelopment } from "./SquadDevelopment";
import { squadGoal, type SquadGoal } from "./squadDevelopment";
import type { HeroId } from "../data/playerGrowth";
import { SkillbookPanel } from "./Skillbook";
import { activeProtocolSlots, counterplayReadiness, equippedSignalCodex, SIGNAL_FAMILIES } from "../data/signalCodex";
import { TACTICAL_VNEXT_RULESET } from "../combat/intentContract";
import { relayPressureMission } from "../data/relayPressure";
import { signalTrialRevision } from "../data/signalTrials";

import { applyIdentityToAlpha } from "../host/identity";
import { CommanderPortrait, PlayerIdentityCard, portraitFallback } from "./PlayerIdentity";
import { operationArtwork, type ArtMission } from "./operationArtwork";
import { confirmedRunCombatPower } from "./runCombatPower";
import { authoritySupported, canOpenCarrierJam, campaignObjective, unresolvedOperation } from "../host/operationAuthority";
import { WarTableArt, WarTableCategories, WarTableCategoryHeading, WarTablePlate, type WarTableCategory } from "./WarTableVisual";
import { DefenseChapterMap, chapterOrigins, chapterName } from "./DefenseChapterMap";
import { WAR_TABLE_RENAISSANCE_CSS } from "./warTableRenaissanceStyle";

const PRESENTATION = {
  startHero: "/images/tactical_ops/presentation/tactical_ops_start_hero_backdrop.png",
  battlefield: "/images/tactical_ops/presentation/tactical_ops_battlefield_backdrop.png",
  operationPlate: "/images/tactical_ops/presentation/tactical_ops_broken_signal_operation_plate.png",
  resultsPlate: "/images/tactical_ops/presentation/tactical_ops_operation_complete_plate.png",
  bossTarget: "/images/tactical_ops/presentation/tactical_ops_boss_target.png",
  recoveryMarker: "/images/tactical_ops/presentation/tactical_ops_signal_recovery_marker.png",
  traceTarget: "/images/tactical_ops/presentation/tactical_ops_trace_target.png",
  reinforcementWarning: "/images/tactical_ops/presentation/tactical_ops_reinforcement_warning.png",
} as const;

export function openPurposeBrief(action: PurposeAction) {
  const store = useBattleStore.getState();
  if (action.chapter) { store.openChapterBrief(); return; }
  store.openOperationBrief(action.missionId, action.masteryChallenge);
  if (!action.resume && action.tier === "advanced") useBattleStore.getState().selectDirectiveTier("advanced");
}

function missionPresentation(mission: NonNullable<ReturnType<typeof getMissionDef>>) {
  if (mission.objectiveType === "BOSS") return { art: PRESENTATION.bossTarget, tone: "boss", label: "COMMAND TARGET" };
  if (mission.objectiveType === "RECOVER") return { art: PRESENTATION.recoveryMarker, tone: "recover", label: "SIGNAL RECOVERY" };
  if (mission.objectiveType === "INTERCEPT") return { art: PRESENTATION.traceTarget, tone: "intercept", label: "INTERCEPT" };
  if (mission.objectiveType === "HOLD") return { art: PRESENTATION.reinforcementWarning, tone: "hold", label: "HOLD THE LINE" };
  if (mission.objectiveType === "SURVIVE") return { art: PRESENTATION.battlefield, tone: "survive", label: "ENDURE" };
  return { art: PRESENTATION.operationPlate, tone: "assault", label: "ASSAULT" };
}

/** Existing operation art is the safe fallback if a shipped WebP cannot load. */
function OperationScene({ mission, fallback, eager = false }: { mission: ArtMission; fallback: string; eager?: boolean }) {
  const src = operationArtwork(mission).scene;
  return <img className="t-wt-scene" src={src} alt="" aria-hidden="true"
    loading={eager ? "eager" : "lazy"} decoding="async"
    onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = fallback; }} />;
}
function MissionEmblem({ mission }: { mission: ArtMission }) {
  const src = operationArtwork(mission).insignia;
  return src ? <img className="t-wt-mission-emblem" src={src} alt="" aria-hidden="true" loading="lazy" decoding="async"
    onError={event => { event.currentTarget.hidden = true; }} /> : null;
}

const ROLE_LABEL: Record<string, string> = {
  alpha: "Melee pressure",
  skirmisher: "Skirmisher",
  ranged: "Skirmisher",
  support: "Support",
  companion: "Mobile control",
  hostile: "Melee",
  leader: "Heavy",
};

function objectiveHeadline(mission: NonNullable<ReturnType<typeof getMissionDef>>) {
  const objective = mission.objective;
  if (objective?.type === "INTERCEPT") return "Stop the courier before the south-east exit.";
  if (objective?.type === "HOLD") return objective.holderRadius === 0 ? `OCCUPY THE EXACT RELAY TILE · ${objective.duration} consecutive round changes.` : `Control the relay area · ${objective.duration} consecutive round changes.`;
  if (objective?.type === "SURVIVE") return `Keep the full squad standing · ${objective.duration} rounds.`;
  if (mission.objectiveType === "RECOVER") return "Reach the relay. Use RECOVER.";
  if (mission.objectiveType === "BOSS") return mission.operationId === DEAD_RELAY.operationId ? "Defeat the DEAD RELAY GUARDIAN." : "Defeat the SIGNAL COMMANDER.";
  return "Eliminate the HOUND patrol.";
}

function missionActionLabel(mission: NonNullable<ReturnType<typeof getMissionDef>>, completed: boolean) {
  if (completed) return "DEPLOY AGAIN";
  if (mission.objectiveType === "SURVIVE" || mission.objectiveType === "HOLD") return "DEPLOY";
  return "MISSION BRIEF";
}

function missionDirectiveLabel(mission: NonNullable<ReturnType<typeof getMissionDef>>) {
  return mission.directive?.name || "STANDARD CONDITIONS";
}

function briefSubtitle(def: UnitDef, extra?: string): string {
  const skills = def.skillIds.map((id) => SKILLS[id]?.name).filter(Boolean).join(" / ");
  const role = def.defId === "ally-02" ? "BUG HUNTER WARDEN · Spear skirmisher" : ROLE_LABEL[def.role] || def.role;
  const tail = extra || `MOVE ${def.move}`;
  return `${role} · ${skills} · ${tail}`;
}

function Background({ dim = 0.55, art = "/images/tactical_ops/battlefield.jpg", className = "" }: { dim?: number; art?: string; className?: string }) {
  return (
    <div className={`t-bg ${className}`} aria-hidden="true">
      <img src={art} alt="" />
      <div className="t-vignette" style={{ background: `rgb(10 12 16 / ${dim})` }} />
    </div>
  );
}

function Hub() {
  const openBrief = useBattleStore((s) => s.openBrief);
  const onboardingEnabled = useBattleStore((s) => s.onboardingEnabled);
  const onboardingStageId = useBattleStore((s) => s.onboardingStageId);
  const foundationCompleted = useBattleStore((s) => s.foundationCompleted);
  const progressionStatus = useBattleStore((s) => s.progressionStatus);
  const progressionError = useBattleStore((s) => s.progressionError);
  const encounter = resolveCurrentEncounter(onboardingEnabled, onboardingStageId);
  const name = foundationCompleted ? "Foundation complete" : onboardingEnabled ? encounter.operationName : OPERATION.name;
  const objective = foundationCompleted
    ? "Broken Signal training sequence completed."
    : onboardingEnabled
      ? encounter.objective
      : progressionStatus === "error"
        ? "Foundation progression could not be loaded. Reopen Tactical Ops to retry."
        : OPERATION.objective;
  return (
    <div className="t-fill">
      <Background dim={0.35} art={PRESENTATION.startHero} className="t-bg-hero" />
      <div className="t-vignette" />
      <div className="t-hub">
        <div className="t-hub-copy">
          <div className="t-kicker">Alpha Husky</div>
          <h1 className="t-title">Tactical Ops</h1>
          <PlayerIdentityCard />
          <h2>Combat Core</h2>
          <div className="t-panel t-op-card">
            <span className="t-kicker">Operation</span>
            <strong>{name}</strong>
            <p>{objective}</p>
          </div>
          {progressionError ? <p style={{ color: "var(--t-enemy)", margin: "0.8rem 0 0" }}>{progressionError}</p> : null}
          <div className="t-brief-actions">
            <button type="button" className="t-btn t-btn-primary" onClick={openBrief} disabled={foundationCompleted || progressionStatus === "error"}>
              {foundationCompleted ? "Foundation complete" : "Mission Brief"}
              <ChevronRight className="t-ico" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function RecordedFirstResult({ receipt }: { receipt: FirstResultReceipt }) {
  const backToHub = useBattleStore(s => s.backToHub);
  const field = receipt.fieldResult?.runId === receipt.runId ? receipt.fieldResult : null;
  const loot = parseLootHonors(field?.lootAndHonors,field?.runId ?? null,field?.missionId ?? null,receipt.victory && field?.victory === true);
  const materials = receipt.victory && loot.state === "absent" ? legacyCurrencyRewards(field) : [];
  return <div className="t-fill"><Background dim={0.6} /><div className="t-overlay t-results-overlay">
    <div className={`t-modal t-panel t-results ${receipt.victory ? "is-victory" : "is-failure"}`} data-first-session-result={receipt.runId}>
      <header className="t-outcome-hero"><span className="t-kicker">{receipt.name}</span>
        <h2 className="t-title">{receipt.victory ? "MISSION SECURED" : "MISSION LOST"}</h2></header>
      <TacticalLootReveal result={loot}/>
      {materials.some(row => row.amount > 0) ? <section className="t-loot-reveal" aria-label="Confirmed operation rewards">
        <div className="t-loot-heading"><div><span>REWARDS CONFIRMED</span><h2>OPERATION REWARDS</h2></div></div>
        <RewardMaterials rewards={materials}/>
      </section> : null}
      <section aria-label="Consequence"><div className="t-kicker">CONSEQUENCE</div><p>{receipt.consequence}</p></section>
      {receipt.fieldResult ? <FieldResultFeedback result={receipt.fieldResult} /> :
        <section aria-label="Growth"><div className="t-kicker">GROWTH</div><p>{receipt.growth}</p></section>}
      <div className="t-brief-actions t-result-actions"><button type="button" className="t-btn t-btn-primary" onClick={() => {
        if (firstSession()?.acknowledge(receipt.runId)) {
          const state = useBattleStore.getState();
          if (["results", "defeat"].includes(state.screen)) backToHub();
        }
      }}>Continue</button></div>
      <details className="t-detail"><summary>Combat details</summary>
        <PlayerIdentityCard />
        <dl className="t-stats"><div><dt>Turns</dt><dd>{receipt.results.turns}</dd></div>
          <div><dt>Eliminated</dt><dd>{receipt.results.hostilesEliminated}</dd></div>
          <div><dt>Squad standing</dt><dd>{receipt.results.squadStanding} / {receipt.results.squadDeployed}</dd></div></dl>
      </details>
    </div>
  </div></div>;
}

function FieldResultFeedback({ result }: { result: FieldResult }) {
  if (result.veteranChallenge) return <section className="t-field-feedback" aria-label="Recorded Veteran challenge"><strong>PACK EXTRACTION · {result.victory?"COMPLETE":"FAILED"}</strong><p>Server-accepted optional practice. No currency, Commander, Veteran or Pack Mastery progress.</p><p>Next: return to an eligible Advanced Field Op for progression.</p></section>;
  const unlock = result.masteryUnlocked ? "RELAY MASTERY · RELAY LOCKDOWN UNLOCKED" : result.advancedUnlocked ? "ADVANCED DIRECTIVES" : result.unlockedApproaches.includes("south") ? "SOUTH APPROACH" : null;
  const target = result.rankAfter < 2 ? 6 : 12;
  const meaning = fieldResultPurpose(result);
  return <section className="t-field-feedback" aria-label="Recorded Field Op result">
    {unlock ? <div className="t-unlock"><span className="t-kicker">UNLOCKED</span><strong>{unlock}</strong></div> : null}
    {result.lockdownPlan ? <p data-recorded-plan={result.lockdownPlan}><b>SERVER-ACCEPTED PLAN · {LOCKDOWN_PLANS[result.lockdownPlan].name}</b> · {result.victory ? "Objective completed" : "Attempt failed"}. Next: {result.lockdownPlan === "crosslink" ? "try Anchor to hold one defensive position" : "try Crosslink to rotate between relay checkpoints"}.</p> : null}
    {result.firstLockdownClear ? <div className="t-lockdown-achievement" data-lockdown-completion="true" role="status"><span className="t-kicker">PERMANENT FIELD RECORD</span><strong>{result.lockdownFirstClear ? 'FIRST LOCKDOWN CLEAR RECORDED' : 'LOCKDOWN COMPLETION RECORDED'}</strong><span>Saved permanently · Relay Mastery 1/1</span></div> : null}
    {result.masteryChallenge ? !result.firstLockdownClear ? <p><b>RELAY MASTERY · 1/1</b> · Permanent access preserved.</p> : null : <>
    <div className="t-progress-heading"><div><span className="t-kicker">COMMANDER</span><strong>RANK {result.rankBefore !== result.rankAfter ? `${result.rankBefore} → ` : ""}{result.rankAfter}</strong></div><b>+{result.progressEarned}<small>PROGRESS</small></b></div>
    <progress className="t-progress" aria-label="Commander progress" value={Math.min(result.progressAfter, target)} max={target} />
    <div className="t-progress-caption"><span>{result.progressBefore} → {result.progressAfter} TOTAL</span><span>{result.rankAfter >= 3 ? result.veteranCareer ? result.rankAfter===4 ? "RANK 4 · VETERAN" : "CERTIFIED · VETERAN CAREER OPEN" : "CERTIFIED · ALL CURRENT COMMAND TOOLS OPEN" : `${Math.max(0, target - result.progressAfter)} TO RANK ${result.rankAfter + 1}`}</span></div>
    </>}
    {result.victory && result.progressEarned === 0 && !result.masteryChallenge ? <div className="t-mission-strip"><span>CLEAR SECURED · REPLAY</span><span>+0 COMMANDER</span></div> : null}
    {result.victory && result.firstCycleSecure === false && result.progressEarned > 0 ? <div className="t-mission-strip"><span>CLEAR ALREADY SECURED</span><span>CHALLENGE +{result.challengeBonus} COMMANDER</span></div> : null}
    {!result.masteryChallenge ? <div className="t-mission-strip"><span>{result.legacyReport ? "CHALLENGE UNMEASURED" : result.challengeSuccess ? (result.challengeBonus ? `CHALLENGE MET · +${result.challengeBonus} COMMANDER` : "CHALLENGE ✓") : "CHALLENGE NOT MET"}</span>{result.directiveTier === "advanced" ? <span>ADVANCED · {directiveSetLabel(result.directiveSet)}{result.firstCycleAdvanced ? " · SECURED TODAY" : result.victory ? " · REPLAY" : " · FAILED"}</span> : null}</div> : null}
    <p className="t-player-result-meaning">{recordedResultMeaning(result)}</p>
    <div className="t-purpose-result" aria-label="Earned and changed">
      <p><b>{result.masteryChallenge ? 'RECORD' : 'EARNED'}</b> {meaning.earned}</p><p><b>{result.masteryChallenge ? 'STATUS' : 'ELIGIBILITY'}</b> {meaning.exhausted}</p>
      <p><b>WHAT CHANGED</b> {meaning.changed}</p><p><b>NEXT BATTLE</b> {meaning.future}</p>
    </div>
    {result.challengeSuccess && !result.challengeBonus ? <small>{result.firstCycleChallenge === false ? "Challenge bonus already earned this rotation." : "No new challenge bonus recorded."}</small> : null}
    {result.veteranCareer ? <p data-veteran-career-delta="true">COMMANDER VETERAN {result.veteranCareer.before} → {result.veteranCareer.after}/12 · {result.veteranCareer.unlocked?"RANK 4 · PACK EXTRACTION UNLOCKED":result.veteranCareer.reason.replaceAll("_"," ").toLowerCase()}</p> : null}
    <MasteryFeedback changes={result.masteryChanges} victory={result.victory} />
  </section>;
}

function holdBrief(progression: FoundationProgressionState | null) {
  const mission = getMissionDef("dead-relay-hold")!;
  const active = progression?.operations?.[DEAD_RELAY.operationId]?.activeMissionRun;
  const saved = active?.missionId === mission.missionId ? active : null;
  const ruleset = saved ? saved.rulesContract?.rulesetVersion
    : progression?.vnextStartAvailable ? TACTICAL_VNEXT_RULESET : undefined;
  const revision = g2HoldRevisionForRequest(mission.missionId, ruleset, progression?.deadRelayHoldRevisionAvailable, saved);
  const intel = progression?.campaignIntel?.["dead-relay"];
  const context = saved ? saved.campaignContext : intel && { version: 1 as const, ...intel };
  const resolved = context ? missionForContext(mission, undefined, revision, context) : mission;
  if (!context) return { mission: resolved, copy: "HOUND entry confirmed at deployment." };
  const reinforcement = missionBattleRules(resolved, false, undefined, context).reinforcement!;
  const chapter = progression?.tacticalChapter;
  if (!saved && ruleset && !context.courierTraceAcquired && chapter?.status === "COMPLETED" && !chapter.intelConsumedByRunId) {
    return { mission: resolved, copy: "HOUND timing confirmed at deployment." };
  }
  const round = saved?.chapterIntel?.effectiveRound ?? reinforcement.triggerRound;
  const entry = revision === 2 && context.courierTraceAcquired ? "South-east" : "East";
  const trace = context.courierTraceAcquired ? "COURIER TRACE" : "NO TRACE";
  return { mission: resolved, copy: `${trace} · HOUND round ${round}. ${entry} entry.` };
}

type WarTableReturn = "replay" | "challenges" | "squad" | "squad-defense" | null;
type CareerReturn={unitId:string; view:"overview"|"mastery"};
function SquadDefenseSelection({onChangeSquad,preferPersonal,setPreferPersonal,requestedOrigin,setRequestedOrigin}:{onChangeSquad:()=>void;preferPersonal:boolean|null;setPreferPersonal:(value:boolean)=>void;requestedOrigin:CheckpointOrigin;setRequestedOrigin:(value:CheckpointOrigin)=>void}){
  const blocked=useBattleStore(s=>s.busy||s.progressionCommitPending||s.progressionStatus!=="ready"||!s.foundationCompleted||!!s.progression?.activeRunId||!!unresolvedOperation(s.progression));
  const status=useBattleStore(s=>s.progressionStatus),foundation=useBattleStore(s=>s.foundationCompleted),busy=useBattleStore(s=>s.busy);
  const open=useBattleStore(s=>s.openSquadDefense),openRealtime=useBattleStore(s=>s.openRealtimeDefense);
  const openPersonal=useBattleStore(s=>s.openPersonalDefense),personalError=useBattleStore(s=>s.personalDefenseError);
  const openSkillTraining=useBattleStore(s=>s.openSkillTraining);
  const suspendedStage=useBattleStore(s=>s.suspendedDefenseStage);
  const personal=useBattleStore(s=>s.progression?.personalSquadDefenseV1===true)&&personalDefenseEnabled();
  const realtime=realtimeDefenseEnabled(),baseline=squadDefenseEnabled(),challenge=defenseChallengeEnabled(),classicRelay=relaySiegePracticeEnabled();
  const training=skillTrainingEnabled();
  const owned=personal&&(preferPersonal??true);
  const [trainingOpen,setTrainingOpen]=useState(!realtime||!challenge);
  const trainingRef=useRef<HTMLDetailsElement>(null);
  const defenseActions=useRef<HTMLElement>(null);
  const records=useBattleStore(s=>s.defenseSessionRecords);
  const authorityCap=useBattleStore(s=>s.progression?.squadDefenseAuthorityV1===true)&&challengeVersion()===6;
  const admissions=useBattleStore(s=>s.progression?.squadDefenseAuthorityAdmissionsV1===true);
  const rankings=useBattleStore(s=>s.progression?.squadDefenseRankingsV1===true);
  const authorityRevision=useBattleStore(s=>s.progression?.revision);
  const useAuthority=owned&&authorityCap&&challenge;
  const [remote,setRemote]=useState<{state:DefenseAuthorityState;scope:readonly unknown[]}|null>(null);
  const [remoteError,setRemoteError]=useState(false);
  const [refreshRemote,setRefreshRemote]=useState(0);
  const [abandonConfirm,setAbandonConfirm]=useState<string|null>(null);
  const [abandonBusy,setAbandonBusy]=useState(false);
  const [abandonError,setAbandonError]=useState(false);
  const [newRunConfirm,setNewRunConfirm]=useState(false);
  useEffect(()=>{let alive=true;setRemote(null);setRemoteError(false);
    if(useAuthority){const scope=defenseAuthorityScope();if(scope)void loadDefenseAuthority().then(state=>{if(alive&&sameAuthorityScope(scope))setRemote({state,scope});}).catch(()=>{if(alive)setRemoteError(true)});else setRemoteError(true);}
    return()=>{alive=false};
  },[useAuthority,authorityRevision,refreshRemote]);
  const serverState=useAuthority&&remote&&sameAuthorityScope(remote.scope)?remote.state:null;
  const serverAttempt=serverState?.attempt;
  const remoteActive=serverAttempt?.status==="ACTIVE";
  const remoteResume=serverAttempt&&(remoteActive||admissions&&serverAttempt.status==="BETWEEN");
  const remoteStageId=remoteActive?serverAttempt?.stage?.runId:undefined;
  useEffect(()=>{setAbandonConfirm(null);setAbandonError(false)},[remoteStageId]);
  useEffect(()=>{setNewRunConfirm(false)},[owned,requestedOrigin,serverAttempt?.id,serverAttempt?.nextStage,serverAttempt?.status]);
  const abandonSaved=async()=>{
    const scope=remote?.scope,id=remoteStageId;
    if(!id||abandonConfirm!==id||!scope||!sameAuthorityScope(scope)||abandonBusy)return;
    setAbandonBusy(true);setAbandonError(false);
    try{
      const updated=await abandonDefense(id);
      if(sameAuthorityScope(scope)){setRemote({state:updated,scope});const current=useBattleStore.getState().progression;if(current)useBattleStore.setState({progression:{...current,squadDefenseActiveV1:updated.attempt?.status==="ACTIVE"?true:undefined}});}
      setAbandonConfirm(null);
    }catch{if(sameAuthorityScope(scope))setAbandonError(true);}
    finally{setAbandonBusy(false);}
  };


  // Keep records scoped using the store's live account and version validation.
  const currentCourse=serverState?(remoteResume&&!newRunConfirm?serverAttempt!.course:serverState.admissionCourse):undefined;
  const record=useAuthority?(serverState?authorityRecord(serverState,currentCourse):undefined):(owned?records.personal:records.loan)&&useBattleStore.getState().defenseRecordFor(owned);
  const available=chapterOrigins(record,currentCourse??challengeVersion());
  const origin=available.includes(requestedOrigin)?requestedOrigin:0;
  const alternateCourse=currentCourse===7?6:7,alternateBest=serverState&&currentCourse?authorityBests(serverState,alternateCourse)[origin]?.score:undefined;
  const resumeOrigin=remoteResume?Math.min(50,Math.floor(serverAttempt!.nextStage/10)*10) as CheckpointOrigin:origin;
  const openChallenge=async(useOwn:boolean,start:CheckpointOrigin=0)=>{
    if(!defenseChallengeEnabled())return;
    const before=useBattleStore.getState();
    if(before.busy||before.progressionCommitPending||before.screen!=="war-table"||before.squadDefense||before.siegePractice)return;
    // A chapter is only an entry point after the exact existing checkpoint
    // rule succeeds; selecting a future chapter never opens a challenge.
    if(useOwn&&authorityCap){if(admissions&&serverState?.checkpoints.includes(start)&&!remoteActive)await before.openAuthorityDefense(start,false);return;}
    if(!chapterOrigins(before.defenseRecordFor(useOwn)).includes(start))return;
    if(useOwn)await openPersonal();else openRealtime();
    const state=useBattleStore.getState();
    if(state.screen==="battle"&&state.squadDefense?.mode==="realtime"&&state.squadDefense.phase==="setup"&&Boolean(state.squadDefense.personal)===useOwn)
      state.enableSquadDefenseChallenge(start);
  };
  return <section className="t-rns-defense" aria-label="Squad Defense mode selection">
    {realtime?<section ref={defenseActions} aria-label="Your squad defense" className="t-rns-defense-actions">
      <div className="t-rns-roster-select" aria-label="Defense roster">
        <button type="button" disabled={!personal||blocked} aria-pressed={owned} onClick={()=>{setPreferPersonal(true);setRequestedOrigin(0)}}><Users/> Own Squad</button>
        <button type="button" disabled={blocked} aria-pressed={!owned} onClick={()=>{setPreferPersonal(false);setRequestedOrigin(0)}}><Shield/> Loan Squad</button>
      </div>
      {!personal?<p role="status">Your own squad is unavailable. Use the loan squad.</p>:null}
      <div><span className="t-rns-kicker">{owned?"Your hero, squad and companion":"Loan squad"}</span>
        <strong>{challenge?chapterName(remoteResume?resumeOrigin:origin):"One battlefield"}</strong><p>{challenge?(remoteResume?("Continue at stage "+(serverAttempt!.nextStage+1)):("Start at stage "+(origin+1))):"Deploy and hold the relay."}</p></div>
      {useAuthority?<div aria-label="Saved personal campaign"><p>Server-saved campaign · only confirmed results count.</p>{serverState?.courseNegotiation?<p>{currentCourse===7?"Precision tactics":"Original tactics"} · scores kept separate.{remoteResume&&serverAttempt!.course!==serverState.admissionCourse?" Your saved run keeps its original rules.":""}</p>:null}{alternateBest!==undefined&&alternateBest>0?<p>{alternateCourse===6?"Original":"Precision"} {origin===0?"full-run":"checkpoint"} best · {alternateBest.toLocaleString("en-US")}</p>:null}{!admissions?<p>New admissions paused. Previously accepted stages can still be resumed.</p>:null}{remoteError?<button className="t-btn" onClick={()=>setRefreshRemote(x=>x+1)}>Retry server state</button>:!serverState?<p role="status">Loading saved campaign…</p>:null}{serverState?.lastStageReceipt?.result?<p>Last confirmed stage {serverState.lastStageReceipt.stage}{serverState.courseNegotiation?" · "+(serverState.lastStageReceipt.course===7?"Precision":"Original"):""} · {serverState.lastStageReceipt.result.status} · {serverState.lastStageReceipt.score.toLocaleString("en-US")} points{serverState.lastStageReceipt.rewardsStatus==="CLAIMED"?(" · +"+serverState.lastStageReceipt.rewardAmounts.bones+" Bones · +"+serverState.lastStageReceipt.rewardAmounts.scrap+" Scrap"+(serverState.lastStageReceipt.rewardItems??[]).map(item=>" · +"+item.amount+" "+item.name).join("")):""}</p>:null}<DefenseNextContent offers={serverState?.contentRewards}/>{remoteResume?<button className="t-btn t-btn-primary" disabled={blocked} onClick={()=>void useBattleStore.getState().openAuthorityDefense(serverAttempt!.origin,true)}>Resume saved stage {serverAttempt!.nextStage+1}</button>:null}{remoteStageId?<div>{abandonConfirm===remoteStageId?<><p>Leave this stage without rewards? Previously cleared stages are kept.</p><button className="t-btn" disabled={abandonBusy} onClick={()=>setAbandonConfirm(null)}>Keep stage</button><button className="t-btn" disabled={abandonBusy} onClick={()=>void abandonSaved()}>{abandonBusy?"Confirming…":"Confirm abandon"}</button></>:<button className="t-btn" disabled={abandonBusy} onClick={()=>setAbandonConfirm(remoteStageId)}>Abandon saved stage</button>}{abandonError?<p role="alert">Could not confirm abandonment. Retry or resume your stage.</p>:null}</div>:null}</div>:null}
      {!useAuthority&&personal&&suspendedStage!==null?<button className="t-btn t-btn-primary" disabled={blocked} onClick={()=>void useBattleStore.getState().resumeDefenseBuild()}>Continue own squad · Stage {suspendedStage}</button>:null}
      {challenge?remoteResume?(remoteActive?null:<div>{newRunConfirm?<><p role="note">Start a new attempt at stage {origin+1}? Your earned rewards and best cleared stage are kept, but the current run score resets.{serverState?.courseNegotiation&&serverAttempt?.course!==serverState.admissionCourse?" New attempt uses "+(serverState.admissionCourse===7?"Precision tactics.":"original tactics."):""}</p><button className="t-btn" onClick={()=>setNewRunConfirm(false)}>Keep saved attempt</button><button className="t-btn" disabled={blocked||!serverState||!admissions} onClick={()=>{setNewRunConfirm(false);void openChallenge(owned,origin)}}>Confirm new attempt</button></>:<button className="t-btn" disabled={blocked||!serverState||!admissions} onClick={()=>setNewRunConfirm(true)}>New attempt instead · Stage {origin+1}</button>}</div>):<button className={`t-btn ${personal&&suspendedStage!==null?"":"t-btn-primary"}`} disabled={blocked||useAuthority&&(!serverState||remoteActive||!admissions)} onClick={()=>void openChallenge(owned,origin)}>{origin===0?"Start Challenge":"Start from checkpoint "+(origin+1)}</button>:<button className="t-btn t-btn-primary" disabled={blocked} onClick={owned?openPersonal:openRealtime}>Deploy {owned?"your":"loan"} squad</button>}
      <div className="t-rns-alt-actions">
        <button className="t-btn" disabled={!personal} onClick={onChangeSquad}><Users/>Change Squad</button>
        <button className="t-btn" onClick={()=>{setTrainingOpen(true);requestAnimationFrame(()=>trainingRef.current?.scrollIntoView({block:"start",behavior:"auto"}));}}><Crosshair/>Training</button>
      </div>
      {blocked?<p role="status">{status!=="ready"?"Confirm account state before deploying.":!foundation?"Complete Tactical Foundation to unlock deployment.":busy?"Preparing your squad…":"Finish or resolve your active operation first."}</p>:null}
      {personalError?<p role="alert">{personalError}</p>:null}
    </section>:null}
    {realtime&&challenge&&owned&&authorityCap&&rankings&&serverState&&currentCourse===6?<DefenseRankings/>:null}
    {realtime&&challenge?<DefenseChapterMap record={record} persistent={useAuthority&&!!serverState} selected={origin} blocked={blocked||useAuthority&&(!serverState||remoteActive||!admissions)} onSelect={value=>{setRequestedOrigin(value);requestAnimationFrame(()=>defenseActions.current?.scrollIntoView({block:"start",behavior:"auto"}));}}/>:null}
    {realtime||baseline||classicRelay?<details ref={trainingRef} className="t-rns-training-hub" aria-label="Training squad options" open={trainingOpen} onToggle={e=>setTrainingOpen(e.currentTarget.open)}>
      <summary><span className="t-rns-training-title"><Crosshair aria-hidden="true"/><span><strong>Training</strong><small>No rewards · no account changes</small></span></span></summary>
      {realtime&&training?<section className="t-rns-training-group" aria-label="Specialization Training">
        <h4>Ability trials</h4><p>Test alternative skills in real-time or turn-based defense. Optional Focus Target.</p>
        <div className="t-rns-training-choices">
          {personal?<button className="t-btn" disabled={blocked} onClick={()=>void openSkillTraining(true)}>Train with your squad</button>:null}
          <button className="t-btn" disabled={blocked} onClick={()=>void openSkillTraining(false)}>Train with Loan Squad</button>
        </div>
        <p>Loan: Alpha, CNC, Shadow and Mystic Icy Wolf.</p>
      </section>:null}
      {realtime?<section className="t-rns-training-group" aria-label="Single battlefield">
        <h4>Single defense</h4><p>Test your formation on one battlefield.</p>
        <div className="t-rns-training-choices">
          {personal?<button className="t-btn" disabled={blocked} onClick={openPersonal}>Deploy your squad</button>:null}
          <button className="t-btn" disabled={blocked} onClick={openRealtime}>Plan real-time defense</button>
        </div>
      </section>:null}
      {baseline||classicRelay?<details className="t-rns-classic-exercises" aria-label="Classic defense exercises" open={!realtime||undefined}>
        <summary>Classic defense exercises</summary>
        <div className="t-rns-training-group"><p>Practice earlier defense rules with a loan squad.</p>
          {baseline?<button className="t-btn" disabled={blocked} onClick={open}>Plan Squad Defense</button>:null}
          {classicRelay?<RelaySiegePracticeCard/>:null}
        </div>
      </details>:null}
    </details>:null}
    {!realtime&&!baseline&&!classicRelay?<p className="t-wtv2-empty" role="status">Squad Defense is not available right now.</p>:null}
    {!realtime&&blocked?<p className="t-wtv2-empty" role="status">{status!=="ready"?"Confirm account state before deploying.":!foundation?"Complete Tactical Foundation to unlock deployment.":busy?"Preparing your squad…":"Finish or resolve your active operation first."}</p>:null}
  </section>;
}
function SquadDefenseResults(){
  const session=useBattleStore(s=>s.squadDefense),retry=useBattleStore(s=>s.redeploySquadDefense),close=useBattleStore(s=>s.closeSquadDefense);
  const v=session?.view;if(!v)return null;
  const rtMap=session?.mode==="realtime"?session.map:undefined;
  const rtView=rtMap&&"elapsedMs" in v?v:undefined;
  const authority=session?.authority;
  const receipt=authority?.receipt;
  if(authority&&!receipt)return <div className="t-fill"><Background dim={0.6}/><div className="t-overlay t-results-overlay"><section className="t-modal t-panel t-results" aria-label="Confirm defense result"><h2>CONFIRMING DEFENSE</h2><p role="status">{authority.error??"Waiting for authoritative server result. Local score is not saved."}</p><button className="t-btn t-btn-primary" disabled={authority.settling} onClick={()=>void useBattleStore.getState().confirmAuthorityDefense()}>RETRY CONFIRMATION</button><button className="t-btn" onClick={close}>RETURN TO SAVED CAMPAIGN</button></section></div></div>;
  const computed=defenseChallengeEnabled()&&session?.challenge&&rtView?challengeProgress(session.challenge,rtView):undefined;
  const progress=computed&&receipt&&authority?{...computed,cleared:receipt.clearedThisRun===undefined?computed.cleared:receipt.origin+receipt.clearedThisRun,score:receipt.score,stageScore:receipt.result!.score,best:authorityBests(authority.state,receipt.course)[receipt.origin]?.score??receipt.score,terminal:authority.state.attempt?.status!=="BETWEEN"}:computed;
  if((defenseResultsV2Enabled()||!!authority)&&rtView&&rtMap&&session){
    const primary=progress?(progress.terminal?{label:"PLAY AGAIN · STAGE 1",onClick:()=>useBattleStore.getState().restartSquadDefenseChallenge()}:{label:"NEXT STAGE · "+stageNameFor(session.challenge!,session.challenge!.stageIndex+1)!.toUpperCase(),onClick:()=>useBattleStore.getState().advanceSquadDefenseChallenge()}):{label:"REDEPLOY SQUAD",onClick:retry};
    const chapterNames:Record<number,string>={10:"FRONTIER",20:"STRONGHOLD",30:"SIEGE PROTOCOL",40:"LAST BASTION",50:"ENDLESS"};
    const checkpoints=progress?.terminal&&session.challenge?availableCheckpoints(session.challenge,rtView).map(o=>({label:"RETRY "+chapterNames[o]+" · STAGE "+(o+1),onClick:()=>useBattleStore.getState().restartSquadDefenseChallenge(o===10?true:o===0?false:o)})):undefined;
    const secondary={label:progress?"END RUN · WAR TABLE":"WAR TABLE",onClick:close};
    return <div className="t-fill"><Background dim={0.6}/><style data-ah-defense-results-css>{DEFENSE_RESULTS_CSS}</style><div className="dr-app-scroll"><DefenseResultsExperience view={rtView} kit={session.kit} identity={session.personal?.identity} integrityMax={rtMap.integrity} label={session.training?"SPECIALIZATION TRAINING · SESSION ONLY":session.personal?"YOUR SQUAD · REAL-TIME DEFENSE":"REAL-TIME DEFENSE · TRAINING"} progress={progress??undefined} authorityReceipt={receipt} bestLabel={(progress?.checkpoint?chapterNames[progress.checkpointOrigin]+" BEST":"FULL RUN BEST")+(authority?.state.courseNegotiation?receipt?.course===7?" · PRECISION":" · ORIGINAL":"")} primary={primary} secondary={secondary} checkpoints={checkpoints}/></div></div>;
  }

  return <div className="t-fill"><Background dim={0.6}/><div className="t-overlay t-results-overlay"><section className="t-modal t-panel t-results" aria-label="Squad Defense debrief" style={{maxHeight:"90%",overflowY:"auto"}}>
    <span className="t-kicker">{session?.training?"SPECIALIZATION TRAINING":session?.personal?"YOUR SQUAD":rtMap?"REAL-TIME DEFENSE":"SQUAD DEFENSE"} · NO REWARDS</span><h2 className="t-title">{v.status==="VICTORY"?"RELAY SECURED":"DEFENSE LOST"}</h2>
    {progress?<p>STAGE {progress.stage}/{progress.total} · SCORE {progress.score.toLocaleString("en-US")} · SESSION BEST {progress.best.toLocaleString("en-US")}</p>:null}
    <p>{v.reason} · Relay {v.integrity}/{(rtMap??DEFENSE_MAP).integrity} · Stopped {v.stopped}/{v.total} · Breaches {v.breaches}{rtView?` · ${Math.floor(rtView.elapsedMs/60000)}:${String(Math.floor(rtView.elapsedMs/1000)%60).padStart(2,"0")}`:""}</p>
    {rtView?<p aria-label="Wave breakdown">{rtView.waveResults.map(w=>`W${w.wave}: ${w.stopped}/${w.total} stopped · ${w.breaches} breaches`).join("  |  ")}</p>:null}
    {session!.kit.map(u=>{const id=u.id,c=v.contributions[id];return <div key={id} style={{borderTop:"1px solid #345",padding:"6px 0"}}><strong>{u.name}</strong><div>{c.directDamage} direct damage · {c.directStops} direct stops · {c.statusApplications} status applications</div><small>{Object.entries(c.casts).map(([skill,n])=>getSkill(skill).name+" ×"+n).join(" · ")||"No attacks in range"}</small></div>})}
    <small style={{display:"block",margin:"6px 0"}}>Direct stops exclude damage-over-time eliminations. No account progress or loot recorded.</small>
    <div style={{display:"grid",gap:6,marginTop:8}}><button className="t-btn t-btn-primary" onClick={progress?(progress.terminal?()=>useBattleStore.getState().restartSquadDefenseChallenge():useBattleStore.getState().advanceSquadDefenseChallenge):retry}>{progress?(progress.terminal?"PLAY AGAIN · STAGE 1":"NEXT STAGE · "+stageNameFor(session!.challenge!,session!.challenge!.stageIndex+1)!.toUpperCase()):"REDEPLOY SQUAD"}</button><button className="t-btn" onClick={close}>{progress?"END RUN · WAR TABLE":"WAR TABLE"}</button></div>
  </section></div></div>;
}
function RelaySiegePracticeCard(){
  const blocked=useBattleStore(s=>s.busy||s.progressionCommitPending||s.progressionStatus!=="ready"||!s.foundationCompleted||!!s.progression?.activeRunId||!!unresolvedOperation(s.progression));
  const start=useBattleStore(s=>s.openRelaySiegePractice);
  if(!relaySiegePracticeEnabled())return null;
  return <div aria-label="Formation practice">
    <p>Formation practice · Stop runners before they reach the relay.</p>
    <button className="t-btn" disabled={blocked} onClick={()=>start("north")}>CNC NORTH</button>
    <button className="t-btn" disabled={blocked} onClick={()=>start("south")}>CNC SOUTH</button>
  </div>;
}
function RelaySiegePracticeResults(){
  const view=useBattleStore(s=>s.siegePractice);
  const restart=useBattleStore(s=>s.openRelaySiegePractice),close=useBattleStore(s=>s.closeRelaySiegePractice);
  const changeBuild=useBattleStore(s=>s.changeTrainingBuild);
  if(!view)return null;
  return <div className="t-fill"><Background dim={0.6}/><style data-ah-defense-results-css>{DEFENSE_RESULTS_CSS}</style><div className="dr-app-scroll">
    <RelaySiegeDebrief view={view}
      primary={view.skillTraining?{label:"CHANGE BUILD",onClick:changeBuild,disabled:!skillTrainingEnabled()||!realtimeDefenseEnabled()}:undefined}
      retry={{label:"RETRY SAME FORMATION",onClick:()=>restart(view.formation)}}
      swap={{label:view.skillTraining?"SWAP DEFENDER POSITIONS":"SWAP CNC / PUP",onClick:()=>restart(view.formation==="north"?"south":"north")}}
      secondary={{label:"WAR TABLE",onClick:close}}/>
  </div></div>;

}
function WarTable({openArena, returnTarget,careerReturn,onCareerBrief}:{openArena:(state:ArenaState)=>void; returnTarget:WarTableReturn;careerReturn:CareerReturn|null;onCareerBrief:(context:CareerReturn)=>void}) {
  const replayReturn = returnTarget === "replay";
  const suspendedStage=useBattleStore(s=>s.suspendedDefenseStage);
  const [deckTab, setDeckTab] = useState<"command" | "missions" | "squad" | "archive">(suspendedStage!==null||returnTarget==="squad"?"squad":returnTarget?"missions":"command");
  // Category selection is presentation state only; it never starts or accepts a run.
  const [operationCategory, setOperationCategory] = useState<WarTableCategory | null>(suspendedStage!==null?null:returnTarget==="replay"?"campaign":returnTarget==="squad"?null:returnTarget);
  const [defenseOwn,setDefenseOwn]=useState<boolean|null>(null);
  const [defenseOrigin,setDefenseOrigin]=useState<CheckpointOrigin>(0);
  const deckRef = useRef<HTMLDivElement>(null);
  const categoryFocus = useRef(false);
  const campaignRewardFocus = useRef(false);
  const campaignRewards = useRef<HTMLDivElement>(null);
  const reviewCampaignRewards = () => {
    campaignRewardFocus.current = true;
    setOperationCategory("campaign");
    setDeckTab("missions");
  };
  useEffect(() => {
    if (deckTab !== "missions" || operationCategory !== "campaign" || !campaignRewardFocus.current) return;
    campaignRewardFocus.current = false;
    campaignRewards.current?.focus({preventScroll:true});
    campaignRewards.current?.scrollIntoView({block:"start",behavior:"auto"});
  }, [deckTab,operationCategory]);
  const browseCategory = (category: WarTableCategory | null) => {
    categoryFocus.current = true;
    setOperationCategory(category);
    setDeckTab("missions");
  };
  useEffect(() => {
    if (deckTab !== "missions" || !categoryFocus.current) return;
    categoryFocus.current = false;
    const target = deckRef.current?.querySelector<HTMLElement>("[data-wtv2-destination]");
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start", behavior: "auto" });
  }, [deckTab, operationCategory]);
  const progression = useBattleStore((s) => s.progression);
  const showCampaign = operationCategory === "campaign";
  const [focusReplay,setFocusReplay]=useState(replayReturn);
  useEffect(()=>{if(deckTab!=="missions"||!showCampaign)setFocusReplay(false);},[deckTab,showCampaign]);
  const firstReward = firstRewardOpportunity(progression);
  const ladder = useCampaignLadder((deckTab === "missions" && showCampaign) ||
    (deckTab === "command" && Boolean(firstReward)));
  const replayModel = useReplay(deckTab === "command" || (deckTab === "missions" && showCampaign));
  const replayBusy = useBattleStore(s=>s.busy||s.progressionCommitPending);
  const launchReplay = (operationId:ReplayOperation,missionId:string,pick:ReplayPick) => {
    const store=useBattleStore.getState();
    if(operationId==="op03")void store.enterOp03Replay(missionId,pick).then(()=>replayModel.reload());
    else store.openOperationBrief(missionId,undefined,undefined,false,pick);
  };
  const resumeReplay = (run:ReplayBinding) => {
    const store=useBattleStore.getState();
    if(run.operationId==="op03")void store.enterOp03Replay(run.missionId,undefined,run);
    else store.openOperationBrief(run.missionId,undefined,undefined,false,{mode:run.mode,targetSlot:run.targetSlot});
  };
  const replayPanel=<CampaignReplay model={replayModel} busy={replayBusy} focusOperation={focusReplay?"op03":undefined} openReplay={launchReplay} resumeReplay={resumeReplay}
    abandonReplay={run=>void useBattleStore.getState().abandonOp03Replay(run).then(()=>replayModel.reload())}/>;
  const syncLadderProgression = () => {
    const before = useBattleStore.getState().progression;
    void loadFoundationProgression().then(next=>{
      const store = useBattleStore.getState();
      if (store.screen === "war-table" && !store.progressionCommitPending && store.progression === before &&
          next.revision >= (before?.revision ?? 0)) useBattleStore.setState({progression:next});
    }).catch(()=>{ /* The confirmed receipt remains visible; manual refresh can recover progression. */ });
  };
  const showChallenges = operationCategory === "challenges";
  const showFieldOps = operationCategory === "field-ops";
  const [petArenaLink, setPetArenaLink] = useState<"idle" | "loading" | "error">("idle");
  const [squadView, setSquadView] = useState<"overview" | "skillbook" | "mastery">(returnTarget==="squad"&&careerReturn?careerReturn.view:"overview");
  const [legacySquadOverview,setLegacySquadOverview]=useState(false);
  // Native selector receipts omit read-route capability metadata. Keep this UI
  // mounted only in the same host account so it can re-read the canonical state;
  // the manager itself refuses reads/writes until the capability is reconfirmed.
  const managerSession=(window as Window&{__ahAlphaAccountSession?:unknown}).__ahAlphaAccountSession;
  const managerAdmission=useRef<{session:unknown;offered:boolean}>({session:managerSession,offered:false});
  if(managerAdmission.current.session!==managerSession)managerAdmission.current={session:managerSession,offered:false};
  if(progression?.personalSquadDefenseV1===true)managerAdmission.current.offered=true;
  const managerAvailable=canonicalSquadManagerEnabled()&&managerAdmission.current.offered;
  const [atlasHero, setAtlasHero] = useState<HeroId>("alpha");
  const [squadUnit,setSquadUnit]=useState(returnTarget==="squad"?careerReturn?.unitId??"alpha":"alpha");
  const [masteryUnit, setMasteryUnit] = useState(returnTarget==="squad"?careerReturn?.unitId??"ally-02":"ally-02");
  const [atlasTarget, setAtlasTarget] = useState<ReturnType<typeof availableAtlasUpgrade>>(null);
  const atlasVisible = deckTab === "squad" && squadView === "skillbook";
  const openSquadGoal=(goal:SquadGoal)=>{
    const store=useBattleStore.getState();
    if(store.screen!=="war-table"||store.progressionStatus!=="ready"||store.progressionError||store.busy||store.progressionCommitPending)return;
    const current=squadGoal(store.progression,goal.unitId);
    if(!current||current.missionId!==goal.missionId||current.label!==goal.label)return;
    store.openOperationBrief(current.missionId,undefined,"squad");
    const next=useBattleStore.getState();
    if(next.screen==="brief"&&next.selectedMissionId===current.missionId){
      next.selectDirectiveTier(current.tier);
      // Draft the requested unit through the same valid roster check.
      // No accepted run can reach this branch: squadGoal guards unresolved runs.
      if(current.unitId!=="alpha"&&!next.selectedSquadIds.includes(current.unitId)){
        const other=next.selectedSquadIds.find(id=>id!=="alpha"&&id!==current.unitId&&
          (!id.startsWith("pet:")||id===`pet:${next.progression?.equippedPet?.id}`))??(current.unitId==="ally-02"?"ally-03":"ally-02");
        const draft=["alpha",other,current.unitId];
        const mission=getMissionDef(current.missionId);
        if(mission&&missionSpawnsForSquad(mission,draft,next.progression?.equippedPet,next.selectedApproach))
          useBattleStore.setState({selectedSquadIds:draft});
      }
      const actual=useBattleStore.getState();
      if(actual.selectedDirectiveTier==="advanced"&&actual.selectedSquadIds.includes(current.unitId))
        onCareerBrief({unitId:current.unitId,view:squadView==="mastery"?"mastery":"overview"});

    }
  };
  const [selectedFieldOp, setSelectedFieldOp] = useState<string | null>(null);
  const openOperationBrief = useBattleStore((s) => s.openOperationBrief);
  const chooseDoctrine = useBattleStore((s) => s.chooseDoctrine);
  const openTrialBrief = useBattleStore((s) => s.openTrialBrief);
  const openChapterBrief = useBattleStore((s) => s.openChapterBrief);
  const chapterSaving = useBattleStore((s) => s.progressionCommitPending);
  const progressionError = useBattleStore((s) => s.progressionError);
  const missionFirstClear = useBattleStore((s) => s.missionFirstClear);
  const operation = progression?.operations?.[BROKEN_SIGNAL.operationId];
  const deadRelay = progression?.operations?.[DEAD_RELAY.operationId];
  const field = progression?.fieldOps;
  const trials = progression?.signalTrials;
  const contracts = field?.fieldContracts;
  const nextContract = nextFieldContract(field);
  const purposeRoute = commandPurpose(progression, true);
  const breachPreview = ladder.state?.enabled ? ladder.state.rewards.find(
    row => row.id === "broken-signal-breach" && row.kind === "first-clear" && row.status === "locked"
  ) : null;
  const firstRewardBreach = [breachPreview ? rewardLine(breachPreview.reward) : "",
    firstReward?.breachAtlas && !breachPreview?.reward.atlasPoints ? "+1 Signal Atlas point" : ""].filter(Boolean).join(" · ");
  const openFirstReward = (action: PurposeAction) => {
    const store = useBattleStore.getState();
    const current = firstRewardOpportunity(store.progression);
    const match = [current?.primary, current?.breach].find(next => next?.missionId === action.missionId);
    if (store.screen === "war-table" && store.progressionStatus === "ready" && match) {
      openPurposeBrief(match);
    } else if (store.progressionStatus !== "loading") {
      void refresh();
    }
  };
  const labPreferred = (() => {
    try {
      return new URLSearchParams(window.location.search).get("tacticalBattlefieldVNext") === "1" ||
        window.localStorage.getItem(BATTLEFIELD_LAB_KEY) === "10x7";
    } catch (_) { return false; }
  })();
  const showLab = labPreferred || (window as Window & { DevFresh?: { isActive?: () => boolean } }).DevFresh?.isActive?.() === true;
  const chapterStartsPaused=progression?.chapterRelayStartsDisabled;
  const primaryPurpose = firstReward?.primary ?? (chapterStartsPaused && purposeRoute.primary?.chapter && !purposeRoute.primary.resume &&
    purposeRoute.primary.missionId==="field-relay-recovery" ? null : purposeRoute.primary);
  // The first actual build decision is valuable; later unspent Atlas points
  // must not repeatedly hide a newly available story or Field career goal.
  const nextUpgrade = preferCareerBuild(progression, primaryPurpose, Boolean(firstReward)) ? availableAtlasUpgrade(progression) : null;
  const veteranView = veteranOpportunityView(field);
  const openPurpose = openPurposeBrief;
  const campaignCareer = tacticalCareerTruth(progression);
  const acceptedChapter = progression?.tacticalChapter;
  const chapterView = acceptedChapter ? chapterDisplay(acceptedChapter) : null;
  const chapterRelayPaused = chapterStartsPaused && !acceptedChapter?.activeRunId && chapterView?.nextMissionId === "field-relay-recovery";
  const alternateFieldRelay = chapterRelayPaused && !unresolvedOperation(progression) &&
    field?.board?.activeMissionIds.includes("field-relay-recovery") && field.board.nextRotationAt * 1000 > Date.now() &&
    authoritySupported(progression,"field-relay-recovery");
  const refresh = useBattleStore((s) => s.loadFoundationProgression);
  const loading = useBattleStore((s) => s.progressionStatus === "loading");
  const [op03, setOp03] = useState<{preview:C1Preview;deadAir:C11State|null;revision:number}|null>(null);
  const [op03Sync, setOp03Sync] = useState(0);
  const [op03Error, setOp03Error] = useState<string|null>(null);
  const offer = progression?.campaignC1Preview;
  const revision = progression?.revision;
  useEffect(() => {
    if (deckTab !== "command" || !offer || revision === undefined) return;
    let current = true;
    void loadC1Preview().then(async preview => {
      if (!current) return;
      setOp03({preview,deadAir:null,revision});
      if (preview.eligible && preview.completed===2) {
        try {
          const deadAir=await loadC11State();
          if(current&&deadAir.campaignRevision===preview.revision)setOp03({preview,deadAir,revision});
        } catch { /* The existing Campaign destination shows failed reads and retry. */ }
      }
    }).catch(() => { if (current) setOp03(null); });
    return () => { current = false; };
  }, [deckTab,offer?.version,offer?.activeRunId,revision,op03Sync]);
  const checked=offer&&op03?.revision===revision ? op03 : null;
  const accepted=warTableSavedActions(progression,checked?.preview??null,checked?.deadAir??null,replayModel.state?.activeRun);
  const c1 = checked?.preview;
  const nextCampaign = c1?.eligible && !checked?.deadAir?.canonicalReport
    ? !c1.opened && c1.enabled ? { title: "The Silent Route", detail: "A signal beyond The Dead Relay opens a new route." }
    : c1.completed === 0 && c1.startAvailable ? { title: "Cold Approach", detail: "Clear the patrol and secure the approach." }
    : c1.completed === 1 && c1.recordAvailable ? { title: "Unverified Record", detail: "Read the recovered record before going farther." }
    : checked?.deadAir?.availableToStart ? { title: "Dead Air", detail: "Choose how your squad approaches the terminal." }
    : null
    : null;

  const selectSaved=(row:SavedAction)=>{
    if (loading || replayBusy) return;
    const store=useBattleStore.getState();
    switch(row.mode){
      case "foundation": store.openBrief();break;
      case "chapter": store.openChapterBrief();break;
      case "field": case "story": if(row.missionId)store.openOperationBrief(row.missionId);break;
      case "trial": if(row.trial)store.openTrialBrief(row.trial);break;
      case "counterstrike": store.openCounterstrikeBrief();break;
      case "howl": void store.openLastHowl("state",row.id);break;
      case "replay": {
        const run=replayModel.state?.activeRun;
        if(run?.runId===row.id)resumeReplay(run);
        break;
      }
      case "cold": case "dead-air": {
        if(!checked){browseCategory("campaign");return;}
        setOp03Error(null);
        const enter=row.mode==="cold" ? store.enterC1(checked.preview) :
          checked.deadAir&&checked.deadAir.activeAttempt?.runId===row.id ? store.enterC11(checked.deadAir) : null;
        if(!enter){browseCategory("campaign");return;}
        void enter.then(()=>{
          const state=useBattleStore.getState();
          if (state.screen==="war-table"&&state.c1Error) { setOp03Error(state.c1Error);setOp03Sync(sync=>sync+1); }
        });
        break;
      }
      case "op03-status": browseCategory("campaign");break;
    }
  };


  useEffect(() => {
    if (!field?.board) return;
    const refreshVisible = () => {
      if (document.visibilityState === "visible" && useBattleStore.getState().progressionStatus !== "loading") void refresh();
    };
    const timer = window.setTimeout(refreshVisible, Math.max(1000, field.board.nextRotationAt * 1000 - Date.now() + 250));
    document.addEventListener("visibilitychange", refreshVisible);
    window.addEventListener("focus", refreshVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refreshVisible);
      window.removeEventListener("focus", refreshVisible);
    };
  }, [field?.board?.nextRotationAt, refresh]);

  const activeMissionIds = field?.board?.activeMissionIds || [];
  const activeMissionDefs = activeMissionIds.map((id) => getMissionDef(id)).filter(Boolean) as NonNullable<ReturnType<typeof getMissionDef>>[];
  const rotationProgress = field?.rotationProgress;
  const securedMissionIds = new Set(rotationProgress?.clearedMissionIds || []);
  const recommendedBase = getMissionDef(primaryPurpose?.missionId);
  const masteryPreview = primaryPurpose?.masteryChallenge ? { reportVersion:4, masteryChallenge:primaryPurpose.masteryChallenge, pressure:2, directiveTier:'advanced' as const, directiveSet:'pursuit' as const } : undefined;
  const recommendedMission = recommendedBase ? missionForContext(recommendedBase, masteryPreview) : null;
  const recommendedAccepted = primaryPurpose?.chapter ? progression?.chapterActiveMission : recommendedMission && field?.activeMissionRun?.missionId === recommendedMission.missionId ? field.activeMissionRun : progression?.operations?.[recommendedMission?.operationId || ""]?.activeMissionRun;
  const recommendedPurpose = recommendedMission ? deriveMissionPresentation(recommendedMission, field, recommendedAccepted, field?.lastResult, masteryPreview) : null;
  const rotationLabel = field?.board ? rotationTime(field.board.nextRotationAt) : "REFRESH REQUIRED";
  const commanderRank = field?.commander?.rank || 0;
  const commanderProgress = field?.commander?.progress || 0;
  const commanderTarget = field?.commander?.nextRankAt || null;
  const veteranCareer = field?.veteranProgressionAvailable && commanderRank >= 3 ? field.veteranCareer : undefined;
  const rankLabel = commanderRank >= 4 ? "RANK 4 · VETERAN" : commanderRank === 3 ? "RANK 3 · CERTIFIED" : commanderRank ? `COMMANDER RANK ${commanderRank}` : "COMMANDER STATUS UNAVAILABLE";
  const areaPressure = field?.region ? pressureLabel(field.region.pressure) : "UNKNOWN";
  const pressureCopy = field?.region ? pressureEffect(field.region.pressure) : "Refresh to load current field conditions.";
  const highlightedFieldWindow = activeMissionIds.map(id => ({ id, window: currentFieldWindow(id, field?.board, field?.region, Date.now(), "standard", progression?.vnextStartAvailable === true) })).find(item => item.window) || null;
  const currentDirective = field?.board?.reportVersion === 3 ? directiveSetLabel(field.board.directiveSet) : null;
  const deadRelayNextMissionId = deadRelay?.activeMissionRun?.missionId || DEAD_RELAY.orderedMissionIds.find((id) => deadRelay?.missions[id] === "available") || null;
  const firstClearMessage = operation?.status === "cleared"
    ? deadRelay?.missions["dead-relay-courier"] === "available" ? "BROKEN SIGNAL CLEARED · OP 02 READY" : "BROKEN SIGNAL CLEARED"
    : operation?.missions["broken-signal-recover"] === "cleared"
      ? "RECOVER SIGNAL CLEARED · SIGNAL COMMANDER AVAILABLE"
      : "BREACH CLEARED · RECOVER SIGNAL UNLOCKED";

  const currentBoard = Boolean(field?.board && field.board.nextRotationAt * 1000 > Date.now() && !progressionError && !loading);
  const fieldGoals = currentBoard ? activeMissionDefs.filter(m => authoritySupported(progression,m.missionId))
    .map(m => ({mission:m, eligibility:deriveMissionPresentation(m,field).rewardEligibility})) : [];
  const nextFieldGoal = accepted.length ? undefined : (fieldGoals.find(({eligibility}) => eligibility.clear === "AVAILABLE")
    ?? fieldGoals.find(({eligibility}) => eligibility.challenge === "AVAILABLE"));
  const modeStates:Partial<Record<WarTableCategory,string>>={
    campaign: accepted.some(a=>["story","chapter","cold","dead-air","op03-status","replay"].includes(a.mode))?"Resume mission":nextCampaign?"Next chapter ready":operation||deadRelay?Object.values(progression?.operations??{}).every(o=>o.status==="cleared")?"Story secured":"Story in progress":offer||acceptedChapter?"Review next chapter":"Status unavailable",
    "field-ops": field?.activeMissionRun?"Resume mission":currentBoard?`${activeMissionIds.length} active missions`:"Check rotation",
    challenges: accepted.some(a=>a.mode==="trial"||a.mode==="counterstrike")?"Resume challenge":trials||progression?.counterstrike?"View challenges":"Check availability",
    "last-howl": progression?.lastHowl?.status==="ACTIVE"?"Resume run":progression?.lastHowl?.newStartsEnabled===false?"New runs paused":progression?.lastHowl?.best?`Best · ${progression.lastHowl.best.completedWaves} waves`:progression?.lastHowl?"Survival ready":"Status unavailable",
    "squad-defense": realtimeDefenseEnabled()?defenseChallengeEnabled()?`${stageCount()}${challengeVersion()===6?"+":""} stages · session`:"Defense practice":squadDefenseEnabled()||relaySiegePracticeEnabled()?"Practice available":"Unavailable",
  };
  const reviewFieldBoard = () => {
    setSelectedFieldOp(nextFieldGoal?.mission.missionId ?? null);
    browseCategory("field-ops");
  };
  const reviewSquadBuild = () => {
    setLegacySquadOverview(false);
    setAtlasTarget(null);
    setSquadView("overview");
    setDeckTab("squad");
    deckRef.current?.scrollTo({top:0});
  };
  const masteryAction = (route:ReturnType<typeof commandPurpose>) => {
    return [route.primary,...route.alternatives].find(action=>action && !action.resume &&
      (action.masteryChallenge || action.title === "RELAY MASTERY · 0/1"));
  };
  const reviewCollectionGoal = (target:"mastery"|"field"|"campaign"|"forge") => {
    if (target==="mastery") {
      const state=useBattleStore.getState();
      const action=masteryAction(commandPurpose(state.progression));
      if (state.screen==="war-table" && state.progressionStatus==="ready" && !state.busy && !state.progressionCommitPending && action)
        openPurposeBrief(action);
    } else if (target==="field") reviewFieldBoard();
    else if (target==="campaign") browseCategory("campaign");
    else getHost().openForge?.();
  };
  const collection=<TacticalCollection canReviewMastery={!loading && !accepted.length && Boolean(masteryAction(purposeRoute))}
    openGoal={reviewCollectionGoal}/>;
  const carrierJamEntry = canOpenCarrierJam(progression) ?
    <button type="button" className="t-btn" onClick={() => useBattleStore.getState().openOperationBrief("field-relay-recovery", undefined, undefined, true)}>RELAY RECOVERY · CARRIER JAM</button> : null;

  const deadRelayCampaign = deadRelay ? <section className={`t-panel ${deadRelay.status === "cleared" ? "t-wt-story-archive" : "t-wt-campaign-feature"}`} aria-label="Operation 02 campaign">
          <div className="t-wt-section-head">
            <div><span className="t-kicker">STORY CAMPAIGN · OPERATION 02</span><h2 className="t-title">THE DEAD RELAY</h2></div>
            <strong>{deadRelay.status === "cleared" ? "CAMPAIGN SECURED" : deadRelay.missions["dead-relay-courier"] === "locked" ? "LOCKED" : "IN PROGRESS"}</strong>
          </div>
          <div className="t-wt-campaign-environment" aria-hidden="true"><OperationScene mission={getMissionDef("dead-relay-courier")!} fallback={PRESENTATION.operationPlate}/></div>
          <p>Intercept the courier. Hold the relay. Defeat its Guardian.</p>
          {deadRelay.status !== "cleared" && deadRelayNextMissionId ? (
            <div className="t-wt-campaign-actions">
              <div><span className="t-kicker">NEXT STORY MISSION</span><strong>{getMissionDef(deadRelayNextMissionId)?.name || "THE DEAD RELAY"}</strong></div>
              <button className="t-btn t-btn-primary t-wt-campaign-cta" type="button" disabled={loading || !authoritySupported(progression, deadRelayNextMissionId)}
                onClick={() => openOperationBrief(deadRelayNextMissionId)}>
                {!authoritySupported(progression, deadRelayNextMissionId) ? "UNAVAILABLE" : deadRelay.activeMissionRun?.missionId ? "RESUME CAMPAIGN" : "CONTINUE CAMPAIGN"}
              </button>
            </div>
          ) : null}
          {deadRelayNextMissionId === "dead-relay-hold" ? <div className="t-mission-strip"><span>HOLD THREAT</span><strong>{holdBrief(progression).copy}</strong></div> : null}
          <div className="t-brief-grid t-wt-canon-grid">
            {DEAD_RELAY.orderedMissionIds.map((id, index) => {
              const mission = getMissionDef(id);
              if (!mission) return null;
              const status = deadRelay.missions[id] || "locked";
              const active = deadRelay.activeMissionRun?.missionId === id;
              return <div className={`t-panel t-brief-block t-story-mission is-${status}`} key={id}>
                <span className="t-kicker t-wt-story-type"><MissionEmblem mission={mission} /> MISSION {String(index + 1).padStart(2, "0")} · {mission.objectiveType}</span>
                <strong>{mission.name}</strong>
                <small>{status === "cleared" ? "CLEARED" : status === "available" ? "AVAILABLE" : "LOCKED"}</small>
                <button type="button" className="t-btn" disabled={loading || status === "locked" || !authoritySupported(progression, id)}
                  onClick={() => openOperationBrief(id)}>{status === "locked" ? "LOCKED" : !authoritySupported(progression, id) ? "UNAVAILABLE" : active ? "RESUME" : status === "cleared" ? "REPLAY" : "VIEW BRIEF"}</button>
              </div>;
            })}
          </div>
          <small>Your saved missions resume from the last recorded action.</small>
        </section> : null;

  return (
    <div className="t-fill">
      <style data-ah-war-renaissance>{WAR_TABLE_RENAISSANCE_CSS}</style>
      <Background dim={0.5} art={PRESENTATION.startHero} className="t-bg-hero" />
      <div className="t-vignette" />
      <div ref={deckRef} className="t-brief t-war-table-premium t-war-table-v29 t-command-art-shell t-premium-ux t-command-deck-v3 t-command-deck-v4 t-war-table-visual-v2 t-war-table-visual-v3" style={{ maxWidth: "64rem" }}>
        <header className="t-panel t-wt-hero t-wt-hero-compact t-wtv2-hero">
          <WarTableArt asset="command" eager />
          <div className="t-wt-branding">
            <div className="t-kicker t-wtv2-kicker">TACTICAL OPS · ERA II</div>
            <h1 className="t-wtv2-wordmark">War Table</h1>
            {progressionError && !atlasVisible ? <p className="t-wt-error" role="alert">{progressionError}</p> : null}
            {missionFirstClear ? <p className="t-wt-highlight">{firstClearMessage}</p> : null}
          </div>
          <button className="t-wt-refresh" type="button" disabled={loading} onClick={() => { void refresh(); if(deckTab === "command"){void replayModel.reload();setOp03Error(null);setOp03Sync(sync=>sync+1);} else if(deckTab === "missions" && showCampaign) {void ladder.reload();void replayModel.reload();} }} aria-label="Refresh Tactical Ops">
            {loading ? "SYNCING…" : "REFRESH"}
          </button>
        </header>


        <nav className="t-command-nav t-command-framed-nav" aria-label="Tactical command sections">
          {([
            ["command", Crosshair, "COMMAND"],
            ["missions", Swords, "OPERATIONS"],
            ["squad", Users, "SQUAD"],
            ["archive", Archive, "LEGACY"],
          ] as const).map(([id, Icon, label]) => (
            <button type="button" key={id} className={deckTab === id ? "is-current" : ""}
              aria-pressed={deckTab === id} onClick={() => { setAtlasTarget(null); setOperationCategory(null); if(id==="squad")setSquadView("overview"); setDeckTab(id); }}>
              <Icon aria-hidden="true"/><strong>{label}</strong>
            </button>
          ))}
        </nav>
        {deckTab === "command" ? <div className="t-command-pane t-cdv2-overview" aria-label="Command overview">
        {op03Error?<p className="t-wt-error" role="alert">{op03Error}</p>:null}
        <WarTableAccepted actions={accepted} busy={loading||replayBusy} onSelect={selectSaved}/>
        {!accepted.length ? <>{nextCampaign && !firstReward ? <section className="t-panel t-wtv3-next" aria-label="Recommended next operation">
          <span className="t-wtv2-eyebrow">STORY · NEXT VERIFIED CAMPAIGN STEP</span><h2>{nextCampaign.title}</h2>
          <p>{nextCampaign.detail}</p>
          <button type="button" className="t-btn t-btn-primary" onClick={()=>browseCategory("campaign")}>View campaign <ChevronRight className="t-ico"/></button>
        </section> : nextUpgrade ? <section className="t-panel t-command-order t-cdv2-build-card" aria-label="Next target">
          <div className="t-cdv2-build-icon" aria-hidden="true"><img src={tacticalActionImageForSkill(nextUpgrade.skillId) || ""} alt="" decoding="async" onError={e=>{e.currentTarget.hidden=true;}} /></div>
          <div className="t-cdv2-build-copy">
            <div className="t-kicker">BUILD · SIGNAL ATLAS DECISION</div>
            <h2>{HERO_TITLES[nextUpgrade.heroId]} · {getSkill(nextUpgrade.skillId).name} R{nextUpgrade.rank}</h2>
            <p>{nextUpgrade.change}</p>
            <small>{Math.max(0,(progression?.playerGrowth?.earnedPoints ?? 0) - (progression?.playerGrowth?.spentPoints ?? 0))} POINTS AVAILABLE · COST 1</small>
          </div>
          <button type="button" className="t-btn t-cdv2-build-cta" disabled={loading || chapterSaving} onClick={() => {
            setAtlasTarget(nextUpgrade);
            setAtlasHero(nextUpgrade.heroId);
            setSquadView("skillbook");
            setDeckTab("squad");
          }}>INSPECT UPGRADE <ChevronRight className="t-ico" /></button>
          <p className="t-cdv2-build-advice">Review the effect before spending a point. Recorded upgrades apply to your next accepted deployment.</p>
        </section> : recommendedMission && primaryPurpose ? (() => {
          const visual = missionPresentation(recommendedMission);
          const contract = !primaryPurpose.resume && primaryPurpose.title === nextContract?.title ? nextContract : null;
          const window = !primaryPurpose.resume && recommendedMission.activity === "FIELD_OP"
            ? currentFieldWindow(recommendedMission.missionId, field?.board, field?.region, Date.now(), primaryPurpose.tier, !primaryPurpose.chapter && progression?.vnextStartAvailable === true) : null;
          return <section className={`t-panel t-wt-feature t-wt-next-op t-command-mission-feature t-command-order t-mission-tone-${visual.tone}`} aria-label="Recommended next operation" data-primary-purpose="true" data-purpose-mission={recommendedMission.missionId}
            data-first-reward-opportunity={firstReward?.primary.missionId}>
            <div className="t-wt-feature-art">
              <OperationScene mission={recommendedMission} fallback={visual.art} eager />
              <span className="t-wt-art-label"><MissionEmblem mission={recommendedMission} />{visual.label}</span>
            </div>
            <div className="t-wt-feature-copy">
              <div className="t-kicker t-cd-operation-label">{firstReward ? "TACTICAL FOUNDATION COMPLETE · " : ""}{careerQualification(progression,primaryPurpose)}</div>
              <h2>{recommendedMission.name}</h2>
              <p className="t-wt-objective">{contract?.reason ?? recommendedPurpose?.objectiveText}</p>
              <div className="t-command-order-value">
                <strong>{contract ? `FIELD CONTRACT · ${contract.title}` : primaryPurpose.resume ? "SQUAD SAVED" : primaryPurpose.title}</strong>
                <p>{contract ? (contracts?.sidegrade ? "Complete the remaining contract to earn Field Tested honor."
                  : contracts?.completed.length === 1 ? "Complete this contract to unlock Reach Rend."
                  : "Complete two Field Contracts to unlock Reach Rend.")
                  : primaryPurpose.resume ? isRecoverAuthorityRun(recommendedAccepted?.runId)
                    ? "Resume from your last confirmed action." : "Resume with the accepted squad from round 1." : primaryPurpose.reason}</p>
              </div>
              {firstReward?.breach && firstRewardBreach ? <p className="t-brief-purpose-meta">
                Breach first-clear preview: {firstRewardBreach}.
              </p> : null}
              {window ? <p className="t-brief-purpose-meta" data-g4-command-window="true">{window.text}</p> : null}
            </div>
            <div className="t-wt-feature-cta">
              <button className="t-btn t-btn-primary t-wt-main-cta t-command-hero-cta" type="button" disabled={loading}
                  onClick={() => firstReward ? openFirstReward(primaryPurpose) : openPurpose(primaryPurpose)}>
                {firstReward ? firstReward.breach === firstReward.primary ? "View Breach brief" : "View Relay Recovery brief"
                  : primaryPurpose.resume ? "RESUME OP" : primaryPurpose.tier === "advanced" ? "REVIEW ADVANCED" : "VIEW BRIEF"}
                <ChevronRight className="t-ico" />
              </button>
              {firstReward?.breach && firstReward.breach !== firstReward.primary
                ? <button type="button" className="t-btn" disabled={loading} onClick={() => openFirstReward(firstReward.breach!)}>View Breach brief</button> : null}
            </div>
          </section>;
        })() : <p role="status">{careerEmptyReason(progression)}</p>}
        </> : null}
        <WarTableCategories onBrowse={browseCategory} states={modeStates} />
        <TacticalArenaEntry key="arena-command" capable={progression?.tacticalArenaV1===true} command onOpen={openArena}/>
        {progression?.equippedPet && getHost().openPetArena ? <section className="t-panel t-field-contract" aria-label="Equipped companion">
          <div className="t-kicker">EQUIPPED COMPANION</div>
          <strong>{progression.equippedPet.name}</strong>
          <p>Compare companion specializations in Pack Mastery. Arena passives are for Pet Arena duels only.</p>
          <button className="t-btn" type="button" disabled={petArenaLink === "loading"} onClick={async () => {
            setPetArenaLink("loading");
            try {
              await getHost().openPetArena?.(progression.equippedPet?.id);
              setPetArenaLink("idle");
            } catch {
              setPetArenaLink("error");
            }
          }}>{petArenaLink === "loading" ? "Opening Pet Arena…" : "Review Arena passives"}</button>
          {petArenaLink === "error" ? <p role="alert">Could not open Pet Arena. Try again.</p> : null}
        </section> : null}
        <section className="t-command-progress t-cdv2-command-status" aria-label="Commander progress" data-veteran-career={veteranCareer ? "true" : undefined}>
          <div className="t-cdv2-commander-seal" aria-hidden="true">{commanderRank || "—"}</div>
          <div className="t-cdv2-commander-info"><span className="t-kicker">COMMANDER STATUS · SERVICE RECORD</span>
          <div className="t-command-progress-line">
            <strong>{rankLabel}</strong>
            {veteranCareer ? <span>VETERAN · {veteranCareer.credits}/{VETERAN_TARGET}</span> :
              commanderTarget ? <span>{commanderProgress}/{commanderTarget} POINTS</span> : null}
          </div>
          {veteranCareer ? <>
            <progress className="t-progress" aria-label="Veteran career credits" value={veteranCareer.credits} max={VETERAN_TARGET} />
            <small>{commanderRank >= 4 ? "Pack Extraction unlocked" : "Next · Rank 4 requires credits and diversity"}</small>
          </> : commanderTarget ? <>
            <progress className="t-progress" aria-label="Commander rank points" value={Math.min(commanderProgress, commanderTarget)} max={commanderTarget} />
            <small>Next · Rank {commanderRank + 1}</small>
          </> : null}
          </div>
        </section>
        <section className="t-cdv2-front-intel" aria-label="Current front intelligence">
          {field?.board && rotationProgress ? (
            <button type="button" className="t-premium-front-link" onClick={() => { setOperationCategory(null); setDeckTab("missions"); }}>
              <span><strong>FRONT STATUS</strong><small>{rotationProgress.securedCount}/{rotationProgress.total} FIELD OPS SECURED · {rotationProgress.challengeMissionIds.length} CHALLENGES</small></span>
              <span>VIEW MISSIONS <ChevronRight className="t-ico" /></span>
            </button>
          ) : null}
          <div className="t-wt-status-rail t-wt-status-rail-v29 t-premium-status-rail t-cd-status" aria-label="Tactical Ops overview">
            <div className={`t-panel t-wt-status-card t-wt-pressure-card is-${areaPressure.toLowerCase()}`}>
              <span className="t-kicker">Area status</span>
              <strong>{areaPressure}</strong>
              <small>{pressureCopy}</small>
              {highlightedFieldWindow ? <small data-g4-world-window="true">{getMissionDef(highlightedFieldWindow.id)?.name} · {highlightedFieldWindow.window?.text}</small> : null}
            </div>
            <div className="t-panel t-wt-status-card">
              <span className="t-kicker">Rotation</span>
              <strong>{rotationLabel}</strong>
              <small>{activeMissionIds.length || 0} active Field Ops{currentDirective ? ` · ${currentDirective}` : ""}</small>
            </div>
          </div>
        </section>
        {contracts?.enabled || contracts?.honor ? <details className="t-purpose-memory t-command-records t-cd-records" aria-label="Field Contracts">
          <summary>FIELD CONTRACTS <span>{contracts.completed.length}/3</span></summary><div className="t-cd-record-body">
          <strong>{contracts.honor ? `Field Honor · ${FIELD_HONOR}` : contracts.sidegrade ? "Next reward · Field Tested honor" : "2 contracts unlock Reach Rend"}</strong>
          {nextContract && primaryPurpose?.title !== nextContract.title ? <p>{nextContract.title} · {nextContract.reason}</p> : null}
          {!nextContract && contracts.completed.length < 3 ? <p>Check the next rotation for an unfinished contract.</p> : null}
        </div></details> : null}
        {purposeRoute.alternatives.length ? <details className="t-purpose-alternatives" aria-label="Optional alternatives">
          <summary>Other operations</summary>
          {purposeRoute.alternatives.map(action => <article key={action.missionId} data-purpose-mission={action.missionId}>
            <span className="t-kicker t-wt-story-type">{getMissionDef(action.missionId) ? <MissionEmblem mission={getMissionDef(action.missionId)!} /> : null}{action.title}</span><h3>{getMissionDef(action.missionId)?.name}</h3><p>{action.reason}</p>
            <button type="button" className="t-btn" disabled={loading} onClick={() => openPurpose(action)}>{action.tier === "advanced" ? "REVIEW ADVANCED" : "VIEW BRIEF"}</button>
          </article>)}
        </details> : null}
        <details className="t-purpose-memory t-command-records t-cd-records" aria-label="Permanent records and squad opportunity"><summary>FIELD ARCHIVE <span>RECORDS &amp; SQUAD INTEL</span></summary><div className="t-cd-record-body">
          <span className="t-kicker">PERMANENT FIELD RECORD</span>
          {getHost().openFieldRecord ? <button type="button" className="t-btn" onClick={getHost().openFieldRecord}>VIEW SERVICE RECORD</button> : null}
          {field?.veteranProgressionAvailable && commanderRank >= 3 ? <div data-opportunity-status={veteranView.status}>
            {veteranCareer ? <p>{veteranRequirement(veteranCareer)}</p> : null}<p>{veteranView.copy}</p>
            {commanderRank >= 4 ? <button type="button" className="t-btn" disabled={Boolean(field?.activeMissionRun)} onClick={()=>useBattleStore.getState().openVeteranBrief()}>PLAY PACK EXTRACTION</button> : null}
          </div> : null}
          {field?.masteryPath ? <p data-mastery-progress="true">RELAY MASTERY · {field.masteryPath.accomplishment ? '1/1 · Relay Lockdown permanently unlocked.' : (field.commander?.rank || 0) >= 3 ? '0/1 · Win an Advanced Relay Hold or Isolated Hold. One is available each rotation.' : '0/1 · Reach Commander Rank 3, then win an Advanced HOLD to unlock Relay Lockdown.'}</p> : null}
          {field?.masteryPath?.firstLockdownClear ? <p data-lockdown-completion="true">RELAY LOCKDOWN · FIRST CLEAR RECORDED · Persists across rotations.</p> : null}
          {campaignCareer ? <p>{campaignCareer.missions} Field secures · {campaignCareer.challenges} challenges · {campaignCareer.advanced} Advanced clears · {campaignCareer.fronts} fronts secured</p> : null}
          {field?.lastResult ? <details className="t-command-record-details"><summary>LAST MISSION · {getMissionDef(field.lastResult.missionId)?.name || field.lastResult.missionId}</summary><p>{fieldResultPurpose(field.lastResult).changed}</p></details> : null}
          {(() => { const proof = ["ally-02", "ally-03", ...(progression?.equippedPet ? [`pet:${progression.equippedPet.id}`] : [])].map(id => savedMasteryProof(id, progression || {}, progression?.equippedPet)).find(Boolean); return proof ? <p>{proof.subject}: {proof.changes[0]}. Compare your saved specialization before deploying.</p> : <p>Review saved abilities and squad roles before your next mission.</p>; })()}
          <button type="button" className="t-btn" onClick={reviewSquadBuild}>REVIEW SQUAD DEVELOPMENT</button>
        </div></details>

        </div> : null}
        {deckTab === "missions" ? <div className="t-command-pane" aria-label="Operations and field missions">
        {operationCategory ? <WarTableCategoryHeading category={operationCategory} onBack={() => browseCategory(null)} />
          : <WarTableCategories onBrowse={browseCategory} states={modeStates} destination />}
        {operationCategory==="squad-defense"?<SquadDefenseSelection onChangeSquad={reviewSquadBuild} preferPersonal={defenseOwn} setPreferPersonal={setDefenseOwn} requestedOrigin={defenseOrigin} setRequestedOrigin={setDefenseOrigin}/>:null}
        {showCampaign ? <>
        {operationCategory === "campaign" && !operation && !deadRelay && !acceptedChapter && !offer ? <p className="t-wtv2-empty" role="status">Campaign status is unavailable. Refresh the War Table to try again.</p> : null}
        {operation ? <section className="t-panel t-wt-section" aria-label="Broken Signal story campaign">
          <div className="t-wt-section-head">
            <div><span className="t-kicker">STORY CAMPAIGN · OPERATION 01</span><h2 className="t-title">BROKEN SIGNAL</h2></div>
            <strong>{operation.status === "cleared" ? "SECURED" : "IN PROGRESS"}</strong>
          </div>
          <div className="t-brief-grid t-wt-canon-grid">
            {BROKEN_SIGNAL.orderedMissionIds.map((id, index) => {
              const mission = getMissionDef(id);
              if (!mission) return null;
              const status = operation.missions[id] || "locked";
              const accepted = operation.activeMissionRun?.missionId === id;
              const supported = authoritySupported(progression, id);
              const playable = mission.executable && supported && (status === "available" || status === "cleared" || accepted);
              return <div className={`t-panel t-brief-block t-story-mission is-${status}`} key={id}>
                <span className="t-kicker t-wt-story-type"><MissionEmblem mission={mission} /> MISSION {String(index + 1).padStart(2, "0")}</span>
                <strong>{mission.name}</strong>
                <small>{accepted ? "ACCEPTED" : status === "cleared" ? "CLEARED" : status === "available" ? "AVAILABLE" : "LOCKED"}</small>
                <button className="t-btn" type="button" disabled={loading || !playable || Boolean(operation.activeMissionRun && !accepted)} onClick={() => openOperationBrief(id)}>
                  {accepted ? "RESUME" : status === "locked" ? "LOCKED" : !supported ? "UNAVAILABLE" : status === "cleared" ? "REPLAY" : "VIEW BRIEF"}
                </button>
              </div>;
            })}
          </div>
        </section> : null}
        {acceptedChapter && chapterView ? <section className="t-panel t-chapter-readout" aria-label="Server accepted doctrine chapter">
          <div className="t-kicker">GHOST SIGNAL · CAMPAIGN CHAPTER</div>
          <h2 className="t-title">{chapterView.title}</h2>
          <div className="t-chapter-steps">{acceptedChapter.status === "AVAILABLE" ? (Object.entries(DOCTRINES).map(([id,def]) =>
            <div key={id}><strong>{id} · {def.title}</strong><p>{def.copy}</p>{id==="RECON" ? <button type="button" className="t-btn t-btn-primary" disabled={loading||chapterSaving} onClick={()=>void chooseDoctrine()}>COMMIT TO GHOST SIGNAL</button> : <small>Future doctrine · not yet operational</small>}</div>)) :
            <><strong>{chapterView.stage} / {chapterView.total} MISSIONS COMPLETE</strong>
            <p>{chapterView.nextMissionName ? `NEXT · ${chapterView.nextMissionName}` : "CHAPTER COMPLETE"}</p></>}</div>
          {acceptedChapter.status==="ACTIVE" && acceptedChapter.doctrine==="RECON" ?
            progression?.chapterActiveMission?.recovery==="abandon_only" ? <LegacyChapterRecovery/> :
            chapterRelayPaused ? <>
              <p>Ghost Signal Relay Recovery is paused. The separate Field Op does not advance this chapter.</p>
              {alternateFieldRelay ? <button type="button" className="t-btn" disabled={loading||chapterSaving}
                onClick={()=>openOperationBrief("field-relay-recovery")}>View Relay Recovery Field Op</button> : null}
            </> : <button type="button" className="t-btn t-btn-primary" disabled={loading||chapterSaving}
              onClick={() => openChapterBrief()}>{acceptedChapter.activeRunId?"RESUME CHAPTER RUN":"NEXT CHAPTER MISSION"}</button>:null}
          {acceptedChapter.status==="COMPLETED"?<strong>{acceptedChapter.intelConsumedByRunId?"INTEL DEPLOYED IN AN ACCEPTED RUN":"RECON INTEL READY · DELAY NEXT ELIGIBLE REINFORCEMENT"}</strong>:null}
          <p>{chapterView.consequence}</p>
          <small>{acceptedChapter.status === "AVAILABLE" ? "Doctrine selection becomes playable only after the server exposes a verified choice action. No client-only selection." : "Mission progress advances only on the next accepted server receipt. Existing Field Ops can still be played normally."}</small>
        </section> : null}

        {deadRelay?.status !== "cleared" || operationCategory === "campaign" ? deadRelayCampaign : null}
        <C1CampaignCard ladderEnabled={ladder.state?.enabled} replayResumeAvailable={Boolean(replayModel.state?.activeRun)} refreshReplay={()=>void replayModel.reload()}/>
        <div ref={campaignRewards} tabIndex={-1} role="region" aria-label="Campaign rewards and replay">
          <CampaignLadder model={ladder} onClaimed={syncLadderProgression}/>
          {replayPanel}
          {!ladder.state?.enabled && !replayModel.state?.enabled ? <p>Check Campaign reward availability here. No campaign payout is promised until the server confirms it.</p> : null}
        </div>
        </> : null}
        {showChallenges ? <>
        {operationCategory === "challenges" ? <section className="t-panel t-wtv2-challenge-access" style={{padding:14,marginBottom:10}} aria-label="Field challenges">
          <span className="t-kicker">FIELD CHALLENGES</span>
          <h2 className="t-title">SPECIAL OPERATIONS</h2>
          <p>First clears and survival records are shown below. For a new objective, check this rotation’s Field Ops. Between runs, use Forge materials to improve your equipment or review your saved squad abilities.</p>
          <div className="t-wtv2-link-row">
            <button type="button" className="t-btn t-btn-primary" onClick={reviewFieldBoard}>{nextFieldGoal ? "OPEN FIELD GOAL" : "FIELD OPS BOARD"}</button>
            <button type="button" className="t-btn" onClick={reviewSquadBuild}>REVIEW BUILD</button>
            {getHost().openForge ? <button type="button" className="t-btn" onClick={getHost().openForge}>OPEN FORGE</button> : null}
          </div>
          <details className="t-detail">
            <summary>Other ways to progress</summary>
            <p>Check Campaign first-clear rewards and replay allowance, or see which quests the server has marked ready. These are separate from your Special Ops records.</p>
            <div className="t-wtv2-link-row">
              <button type="button" className="t-btn" onClick={reviewCampaignRewards}>CAMPAIGN REWARDS</button>
              {getHost().openQuests ? <button type="button" className="t-btn" onClick={getHost().openQuests}>QUEST BOARD</button> : null}
            </div>
          </details>
          {collection}
          {nextFieldGoal ? <p><strong>{nextFieldGoal.mission.name}</strong> · {nextFieldGoal.eligibility.clear === "AVAILABLE" ? "First clear open this rotation." : "Optional challenge still open on a cleared mission."}</p> : null}
          {carrierJamEntry ? <p>Carrier Jam is recorded practice only. Try a paired extraction, then try stopping the jammer instead.</p> : null}
          {carrierJamEntry}
        </section> : null}
        <TacticalArenaEntry capable={progression?.tacticalArenaV1===true} command={false} onOpen={openArena}/>
        <CounterstrikeCard />
        {progression?.lastHowl ? <LastHowlCard /> : null}
        {trials?.enabled || trials?.activeRun ? <section className="t-panel t-wt-section" aria-label="Relay Pressure levels">
          <div className="t-wt-section-head"><div><span className="t-kicker">SIX TACTICAL TESTS</span><h2 className="t-title">SIGNAL TRIALS</h2></div><strong>{trials.highestCleared}/6 CLEARED</strong></div>
          <p>A first clear unlocks the next pressure level, up to Trial 6. Replays are for practice; no currency or Commander points. Clears do not reset with Field Ops.</p>
          <div className="t-brief-grid t-wt-canon-grid">{Array.from({length:6},(_,i)=>i+1).map(level=>{
            const mission=relayPressureMission(level,signalTrialRevision(level,trials));
            const unlocked=level<=trials.highestCleared+1 || trials.activeRun?.level===level;
            const accepted=trials.activeRun?.level===level;
            return <div className="t-panel t-brief-block" key={level}><span className="t-kicker">TRIAL {String(level).padStart(2,"0")}</span><strong>{mission.name}</strong><small>{level<=trials.highestCleared?"CLEARED":accepted?"ACCEPTED":unlocked?"AVAILABLE":"LOCKED"}</small><p>{mission.squadHint}</p><button className="t-btn" type="button" disabled={!unlocked||loading||Boolean(trials.activeRun&&!accepted)} onClick={()=>openTrialBrief(level)}>{accepted?"RESUME":level<=trials.highestCleared?"REPLAY":"VIEW BRIEF"}</button></div>;
          })}</div>
        </section>:null}
        </> : null}
        {showFieldOps ? <section className="t-panel t-wt-section t-wt-current-ops t-cd-current-ops" aria-label="Current Field Ops">
          <div className="t-wt-section-head">
            <div>
              <div className="t-kicker">This rotation</div>
              <h2 className="t-title">CURRENT FIELD OPS</h2>
            </div>
            <span className="t-cd-live-count">{activeMissionIds.length} ACTIVE</span>
          </div>
          {currentBoard && rotationProgress?.cycleId === field?.board?.cycleId && rotationProgress ? <p>
            <strong>{rotationProgress.securedCount}/{rotationProgress.total} secured</strong> · Rotates {rotationLabel}.
            {" "}First-clear eligibility renews with the rotation, not on a replay. Replays can still count toward an unfinished optional challenge.
          </p> : <p>Refresh the War Table to confirm the active rotation and reward eligibility.</p>}
          {carrierJamEntry}
          {operationCategory === "field-ops" && !activeMissionDefs.length ? <p className="t-wtv2-empty" role="status">No Field Ops on the board. Refresh to check the rotation.</p> : null}
          <nav className="t-op-selector" aria-label="Select a Field Op">
            {activeMissionDefs.map((mission, index) => (
              <button key={mission.missionId} type="button" aria-pressed={(selectedFieldOp && activeMissionIds.includes(selectedFieldOp) ? selectedFieldOp : activeMissionIds[0]) === mission.missionId}
                className={(selectedFieldOp && activeMissionIds.includes(selectedFieldOp) ? selectedFieldOp : activeMissionIds[0]) === mission.missionId ? "is-selected" : ""}
                onClick={() => setSelectedFieldOp(mission.missionId)}>
                <span>{String(index + 1).padStart(2, "0")}</span><MissionEmblem mission={mission} /><strong>{mission.name}</strong>
                <small>{securedMissionIds.has(mission.missionId) ? "SECURED" : "FIRST CLEAR"}</small>
              </button>
            ))}
          </nav>
          <div className="t-wt-mission-list t-op-selected t-cd-selected-operation">
            {activeMissionDefs.filter(mission => mission.missionId === (selectedFieldOp && activeMissionIds.includes(selectedFieldOp) ? selectedFieldOp : activeMissionIds[0])).map((mission) => {
              const record = field?.records[mission.missionId];
              const securedToday = record?.lastClearCycle === field?.board?.cycleId;
              const bonusEarned = record?.lastChallengeCycle === field?.board?.cycleId;
              const contextualMission = missionForContext(mission, { reportVersion: field?.board?.reportVersion || 2 });
              const visual = missionPresentation(contextualMission);
              const cardPurpose = deriveMissionPresentation(contextualMission, field);
              const tacticalWindow = currentFieldWindow(mission.missionId, field?.board, field?.region, Date.now(), "standard", progression?.vnextStartAvailable === true);
              return (
                <article className={`t-wt-mission-card t-panel t-mission-tone-${visual.tone} ${securedToday ? "is-cleared" : "is-active"}`} key={mission.missionId}>
                  <div className="t-wt-mission-art">
                    <OperationScene mission={contextualMission} fallback={visual.art} />
                    <span className="t-wt-mission-type"><MissionEmblem mission={contextualMission} />{visual.label}</span>
                  </div>
                  <div className="t-wt-mission-body">
                    <div className="t-wt-mission-head">
                      <div>
                        <h3>{mission.name}</h3>
                        <p>{objectiveHeadline(contextualMission)}</p>
                      </div>
                      <div className="t-wt-mission-state" data-availability={securedToday ? "secured" : "available"}>{securedToday ? "SECURED TODAY" : "AVAILABLE"}</div>
                    </div>
                    <div className="t-player-mission-counter">OPERATION {activeMissionIds.indexOf(mission.missionId) + 1} / {activeMissionIds.length} · {visual.label} · {securedToday ? "CLEARED" : "UNCLEARED"}</div>
                    {tacticalWindow ? <p className="t-brief-purpose-meta" data-g4-mission-window="true">{tacticalWindow.text}</p> : null}
                    <div className="t-wt-mission-meta" aria-label="Confirmed reward eligibility">
                      <span><b>CLEAR</b> {cardPurpose.rewardClearText}</span>
                      <span className={bonusEarned ? "is-earned" : ""}><b>CHALLENGE</b> {cardPurpose.rewardChallengeText} · {contextualMission.challenge?.label}</span>
                    </div>
                    <details className="t-detail t-wt-card-detail">
                      <summary>Field conditions</summary>
                      <p><strong>{missionDirectiveLabel(mission)}.</strong> {cardPurpose.tacticalThreat}</p>
                      <p><strong>Area:</strong> {pressureCopy}</p>
                    </details>
                  </div>
                  <div className="t-wt-mission-cta">
                    <button className="t-btn t-btn-primary" type="button" disabled={loading} onClick={() => openOperationBrief(mission.missionId)}>
                      {securedToday ? "DEPLOY AGAIN" : "VIEW BRIEF"}
                      <ChevronRight className="t-ico" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section> : null}
        {operationCategory === "last-howl" ? <div className="t-cdv2-overview">
          {progression?.lastHowl ? <LastHowlCard /> : <p className="t-wtv2-empty" role="status">Last Howl is not available in the current server state.</p>}
        </div> : null}
        </div> : null}
        {deckTab === "squad" ? <div className="t-command-pane" aria-label="Character progression and mastery">
        {(operationCategory==="squad-defense"||suspendedStage!==null)&&!(managerAvailable&&squadView==="overview"&&!legacySquadOverview)?<button type="button" className="t-btn" onClick={()=>browseCategory("squad-defense")}>‹ Return to Squad Defense</button>:null}
        {managerAvailable&&squadView==="overview"&&!legacySquadOverview?<CanonicalSquadManagement initialUnit={squadUnit} onChoose={setSquadUnit} onBack={()=>operationCategory==="squad-defense"||suspendedStage!==null?browseCategory("squad-defense"):setDeckTab("missions")} backLabel={operationCategory==="squad-defense"||suspendedStage!==null?"Return to Squad Defense":undefined} onOverview={()=>setLegacySquadOverview(true)} onOpenGoal={openSquadGoal} onBrowseFieldOps={reviewFieldBoard}/>:<>
        {managerAvailable&&<button className="t-btn" onClick={()=>{setAtlasTarget(null);setSquadView("overview");setLegacySquadOverview(false);}}>MANAGE ACCOUNT LOADOUT <ChevronRight className="t-ico"/></button>}
        {squadView!=="overview"?<WarTablePlate plate="squad" />:null}
        {squadView!=="overview"&&contracts?.enabled && contracts.sidegrade ? <section className="t-panel t-field-contract" aria-label="Field loadout">
          <div className="t-kicker">ALPHA · FIELD LOADOUT</div>
          <strong>{contracts.selection === "reach-rend" ? "Reach Rend equipped" : "Rend equipped"}</strong>
          <p>{REACH_REND_TRADEOFF}. Change A2 in a Field Op’s Loadout.</p>
        </section> : null}
        {squadView === "overview" ? <SquadDevelopment chosen={squadUnit} onChoose={setSquadUnit} openAtlas={(hero,target)=>{setAtlasHero(hero);setAtlasTarget(target??null);setSquadView("skillbook");}}
          openMastery={id=>{setMasteryUnit(id);setSquadUnit(id);setSquadView("mastery");deckRef.current?.scrollTo({top:0});}}
          openGoal={openSquadGoal}/> : <>
        <div className="t-premium-squad-switch" role="group" aria-label="Squad progression view">
          <button type="button" onClick={()=>{setAtlasTarget(null);setSquadView("overview");}}>SQUAD OVERVIEW</button>
          <button type="button" onClick={()=>{setAtlasTarget(null);if(squadView==="mastery")setAtlasHero(squadUnit==="ally-02"||squadUnit==="ally-03"?squadUnit:"alpha");else setMasteryUnit(squadUnit);setSquadView(squadView==="mastery"?"skillbook":"mastery");}}>{squadView==="mastery"?"SIGNAL ATLAS":"PACK MASTERY"}</button>
        </div>
        {squadView === "mastery" ? <><WarTablePlate plate="pack-mastery" /><PackMasteryPanel initialId={masteryUnit} onSelectUnit={id=>{setSquadUnit(id);setMasteryUnit(id);}} onOpenGoal={openSquadGoal} onBrowseFieldOps={reviewFieldBoard}/></> :
          <><WarTablePlate plate="signal-atlas" />
          <SkillbookPanel initialHero={atlasHero} onClose={() => {setAtlasTarget(null);setSquadView("overview");}}
            onOpenMastery={hero => {setAtlasTarget(null);setMasteryUnit(hero??atlasHero);setSquadUnit(hero??atlasHero);setSquadView("mastery");}} target={atlasTarget} /></>}
        </>}
        </>}
        </div> : null}
        {deckTab === "archive" ? <div className="t-command-pane" aria-label="Legacy records">
        <WarTablePlate plate="legacy" />
        <CinematicArchive />
        {collection}
        <TacticalHonorsCollection />
        <CounterstrikeCard archive />
        {deadRelay?.status === "cleared" ? deadRelayCampaign : null}


        <details className="t-panel t-wt-story-archive">
          <summary>
            <span>
              <span className="t-kicker">Story archive</span>
              <strong>OPERATION 01 · BROKEN SIGNAL</strong>
            </span>
            <b>{operation?.status === "cleared" ? "COMPLETE" : "IN PROGRESS"}</b>
          </summary>
          <p>{operation?.status === "cleared"
            ? "Canon secured. Replay the three story missions whenever you want."
            : "Complete BREACH → RECOVER SIGNAL → SIGNAL COMMANDER to secure the operation."}</p>
          <div className="t-brief-grid t-wt-canon-grid">
            {BROKEN_SIGNAL.orderedMissionIds.map((missionId, index) => {
              const mission = getMissionDef(missionId);
              if (!mission) return null;
              const status = operation?.missions[missionId] || "locked";
              const supported = authoritySupported(progression, missionId);
              const isPlayable = mission.executable && supported && (status === "available" || status === "cleared");
              return (
                <div className={`t-panel t-brief-block t-story-mission is-${status}`} key={missionId}>
                  <span className="t-kicker t-wt-story-type"><MissionEmblem mission={mission} /> MISSION {String(index + 1).padStart(2, "0")}</span>
                  <strong>{mission.name}</strong>
                  <small>{status === "cleared" ? "CLEARED" : status === "available" ? "AVAILABLE" : "LOCKED"}</small>
                  <button type="button" className="t-btn" disabled={!isPlayable} onClick={() => openOperationBrief(missionId)}>
                    {!supported && status !== "locked" ? "UNAVAILABLE" : status === "cleared" ? "REPLAY" : status === "available" ? "VIEW BRIEF" : "LOCKED"}
                  </button>
                </div>
              );
            })}
          </div>
        </details>


        {field?.lastResult ? (
          <details className="t-detail t-wt-last-result t-wt-secondary-detail">
            <summary>Last result · {rotationTime(field.lastResult.recordedAt)}</summary>
            <strong>{getMissionDef(field.lastResult.missionId)?.name} · {field.lastResult.victory ? "CLEARED" : "FAILED"}</strong>
            <FieldResultFeedback result={field.lastResult} />
          </details>
        ) : null}

        {showLab ? <section className="t-panel t-wt-battlefield-lab" aria-label="Battlefield Lab testing mode">
          <div>
            <span className="t-kicker">BATTLEFIELD LAB · DEVICE TEST</span>
            <strong>{labPreferred ? "10 × 7 · EXPERIMENTAL" : "8 × 5 · CURRENT"}</strong>
            <p>Compare real missions with your signed-in Alpha account. This setting changes only the battlefield on this device. It does not reset or replace your account.</p>
          </div>
          <button type="button" className="t-btn" aria-label={labPreferred ? "Switch to current 8 by 5 battlefield" : "Switch to experimental 10 by 7 battlefield"} onClick={() => {
            try {
              if (labPreferred) {
                window.localStorage.removeItem(BATTLEFIELD_LAB_KEY);
                // Also remove a legacy URL preview override, if present.
                const url = new URL(window.location.href);
                if (url.searchParams.has("tacticalBattlefieldVNext")) {
                  url.searchParams.delete("tacticalBattlefieldVNext");
                  window.location.replace(url.toString());
                  return;
                }
              } else {
                window.localStorage.setItem(BATTLEFIELD_LAB_KEY, "10x7");
              }
              window.location.reload();
            } catch (_) { window.alert("Could not save the test mode on this device."); }
          }}>
            {labPreferred ? "USE 8 × 5" : "TEST 10 × 7"}
          </button>
        </section> : null}


        </div> : null}
      </div>
    </div>
  );
}

const LOADOUT_VARIANTS = {
  "ally-02": [{ name: "Vanguard", slot: "A2" }, { name: "Disruptor", slot: "A3" }],
  "ally-03": [{ name: "Restorer", slot: "A2" }, { name: "Warden", slot: "A3" }],
} as const;

function loadoutName(unit: UnitDef) {
  if (unit.defId === "alpha") return "ALPHA";
  if (unit.defId === "ally-02") return "CNC";
  if (unit.defId === "ally-03") return "SHADOW";
  return unit.defId.startsWith("pet:") ? "PET" : unit.name;
}

function loadoutRange(skill: ReturnType<typeof getSkill>) {
  if (skill.targetType === "SELF") return "Self";
  if (skill.maxRange === 0 && skill.radius > 0) return `Radius ${skill.radius}`;
  const tiles = skill.minRange === skill.maxRange ? skill.maxRange : `${skill.minRange}–${skill.maxRange}`;
  return `Range ${tiles}`;
}

function variantPreview(skill: ReturnType<typeof getSkill>) {
  const effects = skill.effects;
  if (effects.some(effect => effect.status === "SPD_UP" && effect.on === "self")) return "Gain speed on hit";
  if (effects.some(effect => effect.status === "SPD_DOWN")) {
    return effects.some(effect => effect.kind === "damage") ? "Hit and slow" : "Slow without damage";
  }
  if (effects.some(effect => effect.status === "GUARD")) {
    return effects.some(effect => effect.kind === "heal") ? "Heal and guard" : "Guard allies";
  }
  if (effects.some(effect => effect.kind === "heal")) return skill.targetType === "ALLY_AOE" ? "Heal nearby allies" : "Heal one ally";
  return loadoutRange(skill);
}

/** Reorder the existing accepted deployment slots, never
 * change a roster, combat rules, or an already accepted operation. */
function relaySiegeDraft(state: ReturnType<typeof useBattleStore.getState>): string[] | null {
  const strategy=relaySiegeStrategyEnabled();
  if (typeof window === "undefined" ||
      (!strategy && (window as Window & {__AH_RELAY_SIEGE_FORMATION_DEV_V1__?: boolean}).__AH_RELAY_SIEGE_FORMATION_DEV_V1__ !== true) ||
      state.screen !== "brief" || !state.onboardingEnabled || !state.foundationCompleted || state.progressionStatus !== "ready" ||
      state.busy || state.progressionCommitPending || state.kodaSavePending || state.shadowSavePending || state.fieldRendSavePending ||
      state.selectedMissionId !== "field-relay-hold" || state.selectedTrialLevel !== null ||
      state.chapterMode || state.replayPick || state.replayRun || state.selectedCarrierJam || state.selectedVeteranChallenge ||
      state.selectedApproach !== "standard" || !authoritySupported(state.progression,"field-relay-hold") ||
      state.progression?.activeRunId || state.currentRunKey || unresolvedOperation(state.progression)) return null;
  const field=state.progression?.fieldOps;
  const practice=state.selectedMasteryChallenge === "relay-lockdown-v1";
  if (practice ? !strategy || state.selectedDirectiveTier!=="advanced" || !field?.lockdownPlansAvailable ||
      field.masteryPath?.unlockedChallenge !== "relay-lockdown-v1" ||
      !["anchor","crosslink"].includes(state.selectedLockdownPlan)
    : state.selectedMasteryChallenge || state.selectedDirectiveTier !== "standard" ||
      field?.board?.reportVersion !== 3 || field.board.nextRotationAt * 1000 <= Date.now() ||
      !field.board.activeMissionIds.includes("field-relay-hold")) return null;
  const pet = state.progression?.equippedPet;
  const ids = state.selectedSquadIds;
  if (!pet || pet.name !== "Husky Pup" || (!practice && pet.relayHoldRole !== "feral") || ids.length !== 3 || ids[0] !== "alpha" ||
      !ids.includes("ally-02") || !ids.includes(`pet:${pet.id}`)) return null;
  const mission = getMissionDef(state.selectedMissionId);
  const swapped = [ids[0],ids[2],ids[1]];
  return mission && missionSpawnsForSquad(mission,ids,pet,"standard") &&
    missionSpawnsForSquad(mission,swapped,pet,"standard") ? swapped : null;
}

function Brief({careerOrigin,onCareerBack,onReviewMastery}:{careerOrigin:CareerReturn|null;onCareerBack:()=>void;onReviewMastery:(unitId:string)=>void}) {
  const [accountLoadoutOpen,setAccountLoadoutOpen]=useState(false);
  const briefEntry = useBattleStore(s => s.briefEntry);
  const [briefTab, setBriefTab] = useState<"mission" | "squad" | "loadout" | "intel">(briefEntry === "alpha-a2" ? "loadout" : briefEntry === "squad" ? "squad" : "mission");
  const a2Heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (briefEntry === "alpha-a2") a2Heading.current?.focus();
  }, [briefEntry]);
  const [loadoutUnit, setLoadoutUnit] = useState<string>(careerOrigin?.unitId??"alpha");
  const [showBriefMastery, setShowBriefMastery] = useState(Boolean(careerOrigin));
  const identity = useBattleStore(s => s.identity);
  const deploy = useBattleStore((s) => s.deploy);
  const backToHub = useBattleStore((s) => s.backToHub);
  const onboardingEnabled = useBattleStore((s) => s.onboardingEnabled);
  const onboardingStageId = useBattleStore((s) => s.onboardingStageId);
  const selectedMissionId = useBattleStore((s) => s.selectedMissionId);
  const selectedTrialLevel = useBattleStore((s) => s.selectedTrialLevel);
  const selectedSquadIds = useBattleStore((s) => s.selectedSquadIds);
  const selectedApproach = useBattleStore((s) => s.selectedApproach);
  const selectedDirectiveTier = useBattleStore((s) => s.selectedDirectiveTier);
  const selectedCarrierJam = useBattleStore(s => s.selectedCarrierJam);
  const selectedVeteranChallenge = useBattleStore((s)=>s.selectedVeteranChallenge);
  const selectedLockdownPlan = useBattleStore((s) => s.selectedLockdownPlan);
  const selectLockdownPlan = useBattleStore((s) => s.selectLockdownPlan);
  const selectedMasteryChallenge = useBattleStore((s) => s.selectedMasteryChallenge);
  const selectDirectiveTier = useBattleStore((s) => s.selectDirectiveTier);
  const selectApproach = useBattleStore((s) => s.selectApproach);
  const field = useBattleStore((s) => s.progression?.fieldOps);
  const packMastery = useBattleStore((s) => s.progression?.packMastery);
  const playerGrowth = useBattleStore((s) => s.progression?.playerGrowth);
  const selectRecoverTeammate = useBattleStore((s) => s.selectRecoverTeammate);
  const toggleCommanderTeammate = useBattleStore((s) => s.toggleCommanderTeammate);
  const equippedPet = useBattleStore((s) => s.progression?.equippedPet);
  const kodaSidegrade = useBattleStore((s) => s.progression?.kodaSidegrade);
  const sidegradesUnlocked = useBattleStore((s) => s.progression?.operations?.["broken-signal"]?.status === "cleared");
  const kodaSavePending = useBattleStore((s) => s.kodaSavePending);
  const selectKodaSidegrade = useBattleStore((s) => s.selectKodaSidegrade);
  const shadowSidegrade = useBattleStore((s) => s.progression?.shadowSidegrade);
  const shadowSavePending = useBattleStore((s) => s.shadowSavePending);
  const selectShadowSidegrade = useBattleStore((s) => s.selectShadowSidegrade);
  const progressionError = useBattleStore((s) => s.progressionError);
  const progressionStatus = useBattleStore(s=>s.progressionStatus);
  const briefProgressionPending=useBattleStore(s=>s.progressionCommitPending);
  const busy = useBattleStore((s) => s.busy);
  const encounter = resolveCurrentEncounter(onboardingEnabled, onboardingStageId);
  const chapterMode = useBattleStore((s) => s.chapterMode);
  const chapterActive = useBattleStore((s) => s.progression?.chapterActiveMission);
  const progression = useBattleStore((s) => s.progression);
  const permanentProjection=usePermanentSkillProjection();
  const campaignRun = progression?.operations?.[DEAD_RELAY.operationId]?.activeMissionRun;
  const hold = selectedMissionId === "dead-relay-hold" && !chapterMode ? holdBrief(progression) : null;
  const replayPick=useBattleStore(s=>s.replayPick);
  const originBrief = !replayPick && selectedMissionId && selectedTrialLevel===null
    ? originReadyBrief(progression,selectedMissionId,chapterMode) : undefined;
  const originAccepted = Object.values(progression?.operations||{}).some(op=>Boolean(op.activeMissionRun)) ||
    Boolean(progression?.fieldOps?.activeMissionRun||progression?.chapterActiveMission||progression?.signalTrials?.activeRun);
  const baseMission = selectedTrialLevel!==null ? relayPressureMission(selectedTrialLevel,signalTrialRevision(selectedTrialLevel,progression?.signalTrials)) : getMissionDef(selectedMissionId);
  const campaignMission = baseMission?.operationId === DEAD_RELAY.operationId;
  const trialRun = selectedTrialLevel!==null ? progression?.signalTrials?.activeRun : null;
  const recoverRun = baseMission?.missionId==="broken-signal-recover"
    ? progression?.operations?.["broken-signal"]?.activeMissionRun : undefined;
  const savedRun = selectedTrialLevel!==null ? null : chapterMode ? chapterActive : campaignMission ? campaignRun :
    baseMission?.missionId==="broken-signal-recover" ? recoverRun : field?.activeMissionRun;
  const briefPane = useRef<HTMLDivElement>(null);
  useEffect(()=>{if(selectedMissionId==="field-relay-intercept" && savedRun?.runId){setBriefTab("mission");briefPane.current?.scrollTo({top:0});}},[selectedMissionId,savedRun?.runId]);
  const resuming = selectedTrialLevel!==null ? trialRun?.level===selectedTrialLevel : savedRun?.missionId === selectedMissionId && savedRun.squadIds.join(",") === selectedSquadIds.join(",") && (savedRun.fieldContext?.approach || "standard") === selectedApproach && (savedRun.fieldContext?.directiveTier || "standard") === selectedDirectiveTier;
  const acceptedPower = resuming ? confirmedRunCombatPower(progression, trialRun?.runId || savedRun?.runId) : null;
  const fieldContext = resuming && savedRun?.fieldContext ? savedRun.fieldContext : selectedCarrierJam
    ? {reportVersion:7, replayChallenge:"carrier-jam-v1" as const, directiveTier:"standard" as const}
    : selectedVeteranChallenge ? {reportVersion:6,veteranChallenge:"pack-extraction-v1" as const,pressure:2,directiveTier:"advanced" as const,directiveSet:"pursuit" as const} : selectedMasteryChallenge ? { pressure:2, reportVersion:field?.lockdownPlansAvailable ? 5 : 4, ...(field?.lockdownPlansAvailable ? {lockdownPlan:selectedLockdownPlan} : {}), directiveTier:'advanced' as const, directiveSet:'pursuit' as const, masteryChallenge:selectedMasteryChallenge } : { pressure: field?.region?.pressure ?? 2, reportVersion: field?.board?.reportVersion || 2, directiveTier: selectedDirectiveTier, directiveSet: field?.board?.directiveSet };
  const previewRevision = resuming ? savedRun?.rulesContract?.missionRevision : !chapterMode && !savedRun && progression?.vnextStartAvailable && baseMission
    ? surviveRevisionForRequest(baseMission.missionId, TACTICAL_VNEXT_RULESET, field?.board) : undefined;
  const mission = selectedTrialLevel!==null ? baseMission : hold?.mission ?? (baseMission ? missionForContext(baseMission, fieldContext, previewRevision, savedRun?.campaignContext) : null);
  const fieldOp = selectedTrialLevel===null && mission?.activity === "FIELD_OP";
  const contracts = field?.fieldContracts;
  const fieldLoadout = fieldOp && !selectedCarrierJam && !chapterMode && !selectedMasteryChallenge && !selectedVeteranChallenge;
  const canStartFieldContracts = !savedRun && progression?.vnextStartAvailable && fieldContext.reportVersion === 3;
  const fieldContract = fieldLoadout && mission && contracts?.enabled ? missionContract(mission.missionId) : null;
  const contractCompleted = fieldContract && contracts?.completed.includes(fieldContract.id);
  const contractEligible = fieldContract && (resuming ? savedRun?.fieldContext?.fieldContractsVersion === 1
    : canStartFieldContracts && field?.board && field.board.nextRotationAt * 1000 > Date.now() && contracts?.eligibleMissionIds.includes(mission!.missionId));
  const rotationLive = () => Boolean(field?.board && field.board.nextRotationAt * 1000 > Date.now()
    && selectedMissionId && field.board.activeMissionIds.includes(selectedMissionId));
  // The one-time supply route is independent of rotating Field Contracts.
  // Show only an existing server offer for a new, ordinary Standard run.
  const supplyGoal = fieldLoadout && !savedRun && !unresolvedOperation(progression) &&
    progression?.vnextStartAvailable && selectedDirectiveTier === "standard" &&
    selectedApproach === "standard" && mission?.missionId === "field-relay-recovery"
    ? firstUpgradeSupplyGoal(field) : null;
  const canEquipFieldRend = fieldLoadout && canStartFieldContracts && contracts?.enabled && contracts.sidegrade && rotationLive();
  const fieldRend = trialRun?.fieldRend || (resuming ? savedRun?.fieldContext?.fieldRend
    : fieldLoadout && canStartFieldContracts && contracts?.enabled ? contracts.selection : undefined);
  const fieldRendSavePending = useBattleStore(s => s.fieldRendSavePending);
  const selectFieldRend = useBattleStore(s => s.selectFieldRend);
  const veteranBrief = veteranOpportunityView(field, mission?.missionId, fieldContext, resuming);
  const deploymentWindow = fieldOp && !selectedCarrierJam && mission ? resuming ? fieldWindow(mission, savedRun?.fieldContext) : currentFieldWindow(mission.missionId, field?.board, field?.region, Date.now(), selectedDirectiveTier, !chapterMode && !savedRun && progression?.vnextStartAvailable === true) : null;
  const twoSlots = Boolean(mission && (fieldOp || campaignMission || mission.objectiveType === "BOSS" || selectedTrialLevel!==null));
  const resumeRecover = !chapterMode && resuming && mission?.missionId==="broken-signal-recover";
  // The preview is an authoritative offer only within the exact ordinary
  // pilot scope. A saved run uses its frozen role even if equipment changes.
  const ordinaryRoleScope = selectedTrialLevel===null && !chapterMode;
  const roleDraft = !savedRun && fieldContext.reportVersion===3 && selectedDirectiveTier==="standard" && selectedApproach==="standard"
        && !selectedMasteryChallenge && !selectedVeteranChallenge && !selectedCarrierJam && rotationLive();
  const missionPetRole = ordinaryRoleScope && mission?.missionId==="field-relay-hold"
    ? resuming ? savedRun?.acceptedRelayHoldPetRole : roleDraft ? equippedPet?.relayHoldRole : undefined
    : ordinaryRoleScope && mission?.missionId==="field-squad-survival" && previewRevision===2
      ? resuming ? savedRun?.acceptedSurvivalPetRole : roleDraft ? equippedPet?.survivalRole : undefined
      : undefined;
  const missionSquadHint = missionPetRole
    ? (mission?.missionId==="field-squad-survival" ? "Every squad member must survive. " : "CNC pressure clears the relay; SHADOW sustains the holder. ") +
      (missionPetRole === "feral" ? "BRACE guards your PET after its bite."
        : missionPetRole === "mystic" ? "DAMPEN weakens an enemy attack; it does not interrupt."
        : "HAMSTRING slows enemy initiative; it does not interrupt.")
    : mission?.squadHint;
  const rosterPet = resuming && missionPetRole ? savedRun?.combatProfileV2?.pet ?? equippedPet : resumeRecover ? recoverRun?.combatProfileV2?.pet ?? equippedPet : equippedPet;
  const displayPet = resuming && missionPetRole ? rosterPet : equippedPet;
  const baseSpawns = mission ? missionSpawnsForSquad(mission, selectedSquadIds, rosterPet, selectedApproach)
    || ((fieldOp || campaignMission) ? missionSpawnsForSquad(mission, ["alpha", "ally-02", "ally-03"], equippedPet)!
      : mission.objectiveType === "RECOVER" ? recoverSpawnsForSquad(["alpha", "ally-02"])! : BROKEN_SIGNAL_COMMANDER_SPAWNS.filter((spawn) => !["ally-02", "ally-03"].includes(spawn.defId))) : encounter.spawns;
  // Broken Signal Recovery requires an explicit legal teammate choice. The
  // fallback spawns are useful for mission preview, not a selected squad.
  const recoverChoiceRequired = mission?.missionId === "broken-signal-recover" && !resuming && !chapterMode &&
    !missionSpawnsForSquad(mission, selectedSquadIds, rosterPet, selectedApproach);
  const recoverDraft = mission?.missionId === "broken-signal-recover" && !resuming && !chapterMode;
  const acceptedBuild = selectedTrialLevel !== null ? trialRun : savedRun;
  const careerPreview = field?.fieldMasteryAvailable && field?.commander?.certificationComplete &&
    fieldLoadout && fieldContext.reportVersion===3 && rotationLive()
    && (playerGrowth?.heroes || []).flatMap(h=>[h.packLink,h.bloodScent,h.lungeDoctrine]).filter(Boolean).length<=1;
  const briefMastery = resuming ? acceptedBuild?.packMastery ?? {} : careerPreview ? Object.fromEntries(Object.entries(packMastery||{}).map(([id,m])=>[id,{...m,...(m.fieldMastery?{fieldMastery:{...m.fieldMastery,framework:field?.masteryFrameworkAvailable?m.fieldMastery.framework:undefined,petFramework:field?.rosterFrameworkAvailable&&missionPetRole&&m.fieldMastery.petFramework?.[missionPetRole]?{[missionPetRole]:m.fieldMastery.petFramework[missionPetRole]}:undefined}}:{}),...((m.fieldMastery?.enabled||(field?.masteryFrameworkAvailable&&m.fieldMastery?.framework?.selected)||(field?.rosterFrameworkAvailable&&missionPetRole&&m.fieldMastery?.petFramework?.[missionPetRole]?.selected))?{fieldMasteryActive:true as const}:{})}])) :
    Object.fromEntries(Object.entries(packMastery||{}).map(([id,{fieldMastery:_career,...rest}])=>[id,rest]));
  const commandOption = resuming ? acceptedBuild?.acceptedCommanderOption : careerPreview&&field?.rosterFrameworkAvailable&&field.commanderFramework?.selected==="directed-signal-v1"?"directed-signal-v1" as const:undefined;
  const spawns = mission ? withTeammateSidegrades(withFieldRend(withTacticalPetArchetype(baseSpawns,missionPetRole), fieldRend), { kodaSidegrade, shadowSidegrade, packMastery: briefMastery,acceptedCommanderOption:commandOption }) : baseSpawns;
  const conditions = mission ? missionDirectives(mission, fieldContext) : [];
  const loadoutDirective = briefTab === "loadout" ? composeDirectives(conditions) : null;
  const chapterIntel = useBattleStore((s)=>s.currentChapterIntel);
  const reinforcementRound = mission && (fieldOp || campaignMission) ? (chapterIntel?.effectiveRound || missionBattleRules(mission, false, fieldContext, savedRun?.campaignContext).reinforcement?.triggerRound) : undefined;
  const title = hold && baseMission ? baseMission.name : mission ? mission.name : onboardingEnabled ? encounter.operationName : OPERATION.name;
  const objective = mission ? mission.briefCopy : onboardingEnabled ? encounter.objective : OPERATION.objective;
  const allies = alliedBriefDefs(spawns).map(def => applyIdentityToAlpha(def, identity));
  const squadPreview = recoverChoiceRequired ? allies.filter(def => def.defId === "alpha") : allies;
  // Render the exact server-accepted roster and skills, including any immutable run snapshot.
  const previewGrowth = resuming ? acceptedBuild?.playerGrowth : ["field-relay-hold","field-squad-survival"].includes(mission?.missionId||"") ? relayHoldDraftGrowth(playerGrowth,progression,mission?.missionId) : playerGrowth;
  // The new combined lineup is a confirmed draft only when existing mission
  // selection accepts these IDs. Never label fallback spawns as deployed or
  // infer a saved run's locked skills from the account's current selectors.
  const validSelectedSpawns=mission?missionSpawnsForSquad(mission,selectedSquadIds,rosterPet,selectedApproach):null;
  const briefRosterIds=resuming?acceptedBuild?.squadIds:validSelectedSpawns?selectedSquadIds:undefined;
  const briefRosterUnits=briefRosterIds?briefRosterIds.flatMap(id=>{const def=allies.find(u=>u.defId===id);return def?[def]:[]}):[];
  const briefLineupRows=briefRosterIds&&briefRosterUnits.length===briefRosterIds.length?briefRosterUnits.map(def=>{
    let skills:ReturnType<typeof getSkill>[]|undefined;
    if(!replayPick&&progressionStatus==="ready"&&!progressionError)try{
      // Frozen choices are definitive for a resumed compatible encounter.
      // Draft choices are account preferences, not admission receipts.
      const choices=resuming?permanentSelectedForUnit(acceptedBuild?.skillSpecializationsV1,def.defId):
       selectedTrialLevel===null?(permanentProjection?.entries.filter(e=>e.unitId===def.defId&&e.eligible&&e.owned&&e.equipped).map(e=>e.skillId)??[]):[];
      if(!resuming||acceptedBuild?.skillSpecializationsV1)skills=def.skillIds.map(id=>{
       const original=getSkill(id);const variant=choices.map(permanentSkill).find(v=>v?.slot===original.slot);
       return variant?variant.skill:resolveGrowthSkill(original,growthHero(previewGrowth,def.defId));
      });
    }catch{skills=undefined;}
    return {unit:def,skills};
  }):[];
  const reviewBriefUnit=(id:string)=>{setLoadoutUnit(id);setBriefTab("loadout");};

  const frozenPet = resuming ? acceptedBuild?.combatProfileV2?.pet : null;
  const loadoutSpawns = briefTab === "loadout" && mission
    ? missionSpawnsForSquad(mission, selectedSquadIds, frozenPet || equippedPet, selectedApproach)
    : spawns;
  const loadoutBaseAllies = briefTab !== "loadout" || !loadoutSpawns ? [] : loadoutSpawns === spawns ? allies
    : alliedBriefDefs(withTeammateSidegrades(withFieldRend(withTacticalPetArchetype(loadoutSpawns,missionPetRole), fieldRend), {
      kodaSidegrade, shadowSidegrade, packMastery: briefMastery,acceptedCommanderOption:commandOption,
    })).map(def => applyIdentityToAlpha(def, identity));
  // Use the same confirmed choice as the Squad Manager. Draft preferences
  // are not a guaranteed authority admission; resumed runs use only their
  // immutable accepted marker, never the current account's selection.
  const loadoutAllies=loadoutBaseAllies.map(def=>{
    const choices=resuming?permanentSelectedForUnit(acceptedBuild?.skillSpecializationsV1,def.defId):
      selectedTrialLevel===null&&!replayPick&&validSelectedSpawns?(permanentProjection?.entries.filter(e=>e.unitId===def.defId&&e.owned&&e.eligible&&e.equipped).map(e=>e.skillId)??[]):[];
    if(!choices.length)return def;
    return {...def,skillIds:def.skillIds.map(id=>choices.map(permanentSkill).find(v=>v?.slot===getSkill(id).slot)?.id??id)};
  });
  const directLoadout=canonicalSquadManagerEnabled()&&progression?.personalSquadDefenseV1===true;
  const wave2Paused=!resuming&&progression?.skillSpecializationsWave2ProtocolVersion===2&&progression?.skillSpecializationsWave2Available!==true&&!!briefRosterIds?.some(id=>permanentSelectedForUnit(permanentProjection,id).some(isWave2PermanentSkill));
  const unit = loadoutAllies.find(def => def.defId === loadoutUnit) || loadoutAllies[0];
  const loadoutBuild = unit ? buildIdentity(unit, growthHero(previewGrowth, unit.defId), mission?.objectiveType === "RECOVER") : "";
  const showFieldRend = !directLoadout && unit?.defId === "alpha" && fieldLoadout &&
    (Boolean(contracts?.enabled && contracts.sidegrade) || fieldRend === "reach-rend");
  const equippedRend = resuming ? fieldRend ?? "rend" : canEquipFieldRend ? fieldRend : undefined;
  const variantOwner = !directLoadout && mission && (unit?.defId === "ally-02" || unit?.defId === "ally-03") ? unit.defId : null;
  const isCnc = variantOwner === "ally-02";
  const savedVariant = isCnc ? kodaSidegrade : shadowSidegrade;
  const saveVariant = isCnc ? selectKodaSidegrade : selectShadowSidegrade;
  const savingVariant = isCnc ? kodaSavePending : shadowSavePending;
  const hasIntent = resuming ? acceptedBuild?.rulesContract?.rulesetVersion === TACTICAL_VNEXT_RULESET
    : selectedTrialLevel !== null || chapterMode || Boolean(progression?.vnextStartAvailable);
  const knownLoadout = briefTab === "loadout" ? loadoutAllies.map(def => ({
    ...def, skillIds: def.skillIds.filter(id => Boolean(SKILLS[id])),
  })) : [];
  const equippedProtocols = equippedSignalCodex(knownLoadout, previewGrowth);
  const activeSlots = activeProtocolSlots(knownLoadout, previewGrowth);
  const readyCounters = counterplayReadiness(activeSlots, previewGrowth, hasIntent);
  const s3Goals = briefTab === "loadout" ? s3TrainingGoals(mission, loadoutAllies.map(def => def.defId), hasIntent) : [];
  const counterCopy = {
    INTERRUPT: ["cancel locked attacks", "attack cancel"],
    SLOW: ["slow enemies", "enemy slow"],
    PROTECT: ["protect allies", "ally protection"],
    RECOVER: ["heal allies", "healing"],
  } as const;
  const priority = mission?.objectiveType === "INTERCEPT" ? "SLOW"
    : mission?.objectiveType === "HOLD" ? "PROTECT"
    : mission?.objectiveType === "SURVIVE" ? "RECOVER" : null;
  const primaryCounter = readyCounters.find(counter => counter.id === priority);
  const availableCounters = readyCounters.filter(counter => counter.available);
  const strength = primaryCounter?.available ? primaryCounter : availableCounters[0];
  const nextStrength = availableCounters.find(counter => counter !== strength);
  const readiness = !loadoutAllies.length ? "Choose a valid squad in the Squad tab."
    : strength ? `Can ${counterCopy[strength.id][0]}${primaryCounter && !primaryCounter.available
        ? ` · No ${counterCopy[primaryCounter.id][1]}`
        : nextStrength ? ` and ${counterCopy[nextStrength.id][0]}` : ""}.`
      : primaryCounter ? `No ${counterCopy[primaryCounter.id][1]} in this loadout.`
        : "No squad counters equipped.";

  const hostiles = enemyBriefRows(spawns);
  const footnote = mission
    ? `${mission.objectiveType} · Squad cap ${mission.squadCap}. `
    : onboardingEnabled
      ? encounter.teaching
      : "Units act individually by Speed. Alpha must close to melee range 1 before Strike or Rend.";
  const primaryObjective = fieldOp || campaignMission || selectedTrialLevel!==null ? `PRIMARY OBJECTIVE: ${mission.objectiveType}` : mission?.objectiveType === "RECOVER" ? "PRIMARY OBJECTIVE: RECOVER THE SIGNAL" : mission?.objectiveType === "BOSS" ? "PRIMARY OBJECTIVE: DEFEAT THE SIGNAL COMMANDER" : mission?.objectiveType === "ELIMINATE" ? "PRIMARY OBJECTIVE: ELIMINATE HOSTILES" : null;
  const recruitMoment = !mission && onboardingEnabled && onboardingStageId === "ally-koda" ? "CNC JOINED · ROSTER UPDATED" : !mission && onboardingEnabled && onboardingStageId === "full-broken-signal" ? "SHADOW JOINED · FULL SQUAD READY" : null;
  const missionIntel = campaignMission
    ? mission?.missionId === "dead-relay-courier" ? "EARLY INTERCEPT: first win by round 4 grants Courier Trace. Slower victory still unlocks Hold."
      : hold ? hold.copy
      : "Guardian reinforcement arrives on round 3."
    : mission?.objectiveType === "BOSS" ? "Routing Trace telegraphs the fixed reinforcement." : mission?.missionId === "broken-signal-breach" ? "TRACE target can reveal Routing Trace." : "No Intel required.";
  const purpose = selectedTrialLevel!==null ? null : mission ? deriveMissionPresentation(mission, field, resuming ? savedRun : null, field?.lastResult, fieldContext) : null;
  const recoverBrief = mission?.objectiveType === "RECOVER";
  const quickRecover = recoverBrief && !selectedCarrierJam && !(mission?.objective?.type === "RECOVER" && mission.objective.squadExtractionRadius != null);
  const buildNotes = mission ? buildFit(mission, squadPreview, previewGrowth, hasIntent) : [];
  // The picker compares legal draft roles only. No preview on accepted runs,
  // trials, or specialised challenges that can freeze a different build.
  const canCompareSquad = briefTab === "squad" && mission && !savedRun && !chapterMode &&
    selectedTrialLevel === null && !selectedCarrierJam && !selectedMasteryChallenge && !selectedVeteranChallenge;
  const squadPrompt = canCompareSquad ? squadDecisionPrompt(mission) : null;
  function compareSquadCandidate(id: string): string | null {
    if (!squadPrompt || !mission) return null;
    const other = selectedSquadIds.find(unit => unit !== "alpha" && unit !== id &&
      (!unit.startsWith("pet:") || unit === `pet:${rosterPet?.id}`)) ?? (id === "ally-02" ? "ally-03" : "ally-02");
    const draft = missionSpawnsForSquad(mission, twoSlots ? ["alpha", id, other] : ["alpha", id], rosterPet, selectedApproach);
    if (!draft) return null;
    const unit = alliedBriefDefs(withTeammateSidegrades(withTacticalPetArchetype(draft,missionPetRole), {kodaSidegrade, shadowSidegrade, packMastery: briefMastery}))
      .find(def => def.defId === id);
    return unit ? squadChoiceEffect(unit, previewGrowth,missionPetRole) : null;
  }
  const siegeSwap = selectedMissionId === "field-relay-hold" && (briefTab === "mission" || briefTab === "squad")
    ? relaySiegeDraft(useBattleStore.getState()) : null;
  const siegeSlots = siegeSwap ? [selectedSquadIds[1],selectedSquadIds[0],selectedSquadIds[2]] : [];
  const swapSiegeCompanions = () => {
    const next = relaySiegeDraft(useBattleStore.getState());
    if (next) useBattleStore.setState({selectedSquadIds:next});
  };
  const trainingSteps = !mission && onboardingEnabled ? encounter.steps : [];
  const rewardTruth = purpose?.rewardEligibility;
  // Approach selection already lives in Intel. Surface the distinction before
  // locking a new Intercept, but never predict a frozen revision or saved plan.
  const showInterceptApproach = mission?.missionId === "field-relay-intercept" &&
    mission.objective?.type === "INTERCEPT" && !savedRun && !chapterMode &&
    fieldContext.reportVersion === 3 && rotationLive() &&
    Boolean(field?.commander?.unlockedApproaches.includes("standard"));
  const screenedInterceptAvailable = showInterceptApproach &&
    progression?.vnextStartAvailable === true && field?.interceptRevisionAvailable === 2;
  const southApproachUnlocked = field?.commander?.unlockedApproaches.includes("south") === true;
  const missionVisual = mission ? missionPresentation(mission) : { art: PRESENTATION.operationPlate, tone: "assault", label: "TACTICAL OPS" };
  const chapterRecovery = chapterMode && chapterActive?.recovery === "abandon_only";
  const deployActions = (
    <div className="t-brief-actions t-deploy-actions t-deploy-actions-v29 t-command-action-dock">
      <button type="button" className="t-btn t-btn-ghost" onClick={careerOrigin?onCareerBack:backToHub}>BACK</button>
      {chapterRecovery ? <LegacyChapterRecovery /> : recoverChoiceRequired ? <button type="button" className="t-btn t-btn-primary" onClick={() => setBriefTab("squad")} disabled={busy || fieldRendSavePending || kodaSavePending || shadowSavePending || briefTab === "squad"}>
        {briefTab === "squad" ? "SELECT ONE TEAMMATE" : "CHOOSE TEAMMATE"}
        <ChevronRight className="t-ico" />
      </button> : <button type="button" className="t-btn t-btn-primary" onClick={deploy} disabled={busy || briefProgressionPending || !!wave2Paused || fieldRendSavePending || kodaSavePending || shadowSavePending || (Boolean(mission) && !missionSpawnsForSquad(mission!, selectedSquadIds, rosterPet))}>
        {selectedTrialLevel!==null ? (trialRun ? "RESUME TRIAL" : "DEPLOY TRIAL") : mission?.missionId==="field-relay-intercept" && !resuming ? "LOCK SQUAD · REVIEW FORMATION" : resuming && mission?.missionId==="field-squad-survival" ? "RESUME SQUAD SURVIVAL" : "DEPLOY SQUAD"}
        <ChevronRight className="t-ico" />
      </button>}
    </div>
  );
  if(canonicalSquadManagerEnabled()&&progression?.personalSquadDefenseV1===true&&accountLoadoutOpen)return <div className="t-fill"><Background dim={0.58}/><div className="t-brief t-deployment"><CanonicalSquadManagement initialUnit={loadoutUnit} briefName={title} deployedIds={briefRosterIds} onBack={()=>setAccountLoadoutOpen(false)}/></div></div>;
  return (
    <div className="t-fill">
      <Background dim={0.58} />
      <div ref={briefPane} className={`t-brief t-deployment t-deployment-v29 t-command-art-shell t-premium-ux t-op-v3-brief${briefTab === "loadout" ? " t-loadout-active" : ""}`}>
        <OperationPlate frame={`t-deploy-hero t-deploy-hero-v29 t-command-brief-hero t-mission-tone-${missionVisual.tone}`}
          context={selectedTrialLevel!==null ? `SIGNAL TRIAL ${selectedTrialLevel}/6 · BRIEFING` : fieldOp ? "FIELD OPS · BRIEFING" : "TACTICAL OPS · BRIEFING"}
          title={title} large
          art={mission ? <OperationScene mission={mission} fallback={missionVisual.art} eager /> : <img src={missionVisual.art} alt="" aria-hidden="true" />}
          badge={<span className="t-wt-brief-emblem" aria-hidden="true">{mission ? <MissionEmblem mission={mission} /> : null}</span>}/>
        <MissionPreparation current={briefTab} onSelect={setBriefTab}/>{wave2Paused?<p className="t-loadout-readiness" role="status">Wave II paused. Restore Base in affected slots before deploying.</p>:null}
        {canonicalSquadManagerEnabled()&&progression?.personalSquadDefenseV1===true&&briefTab==="loadout"?<button type="button" className="t-btn t-btn-ghost" onClick={()=>setAccountLoadoutOpen(true)}>{resuming?"VIEW ACCOUNT LOADOUT":"EDIT ACCOUNT LOADOUT"} <ChevronRight className="t-ico"/></button>:null}
        {siegeSwap ? <section className="t-panel" aria-label="Starting formation" data-relay-siege-formation="v1">
          <div className="t-kicker">STARTING FORMATION · STANDARD</div>
          <small style={{display:"block",fontSize:"10px",lineHeight:"13px",color:"#b0d6df"}}>{selectedMasteryChallenge ? selectedLockdownPlan==="crosslink" ? "NORTH → EAST → SOUTH" : "HOLD EXACT RELAY TILE" : "RELAY CENTRE · THREATS EAST"}</small>
          <div aria-live="polite" style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:"4px",margin:"6px 0"}}>
            {siegeSlots.map((id,index)=>{
              const def=allies.find(unit=>unit.defId===id);
              const hint=def && id!=="alpha" ? squadChoiceEffect(def,previewGrowth,missionPetRole) : null;
              return <div key={index} data-formation-lane={["north","center","south"][index]} data-formation-unit={id}
                style={{padding:"5px",border:"1px solid #456375",borderRadius:"5px",background:"#0c2230",minWidth:0,textAlign:"center",overflowWrap:"anywhere"}}>
                <small style={{display:"block",color:"#a9c7d5",fontSize:"10px"}}>{["NORTH","CENTRE","SOUTH"][index]}</small>
                <strong style={{display:"block",fontSize:"12px",lineHeight:"15px"}}>{id==="alpha"?"ALPHA":id==="ally-02"?"CNC":"PUP"}</strong>
                <small style={{display:"block",fontSize:"10px",lineHeight:"12px",color:"#b0d6df"}}>{id==="alpha"?"FIXED":hint ?? "Companion"}</small>
              </div>;
            })}
          </div>
          <button type="button" className="t-btn t-btn-ghost" data-relay-siege-swap="true"
            onClick={swapSiegeCompanions} style={{width:"100%",minHeight:"44px"}}>
            SWAP NORTH ↔ SOUTH
          </button>
        </section> : null}

        {briefTab === "mission" ? <div className="t-command-pane t-deploy-command-pane" aria-label="Mission objective and rewards">
        {recruitMoment ? <div className="t-recruit-moment">{recruitMoment}</div> : null}

        <section className={`t-panel t-deploy-overview ${trainingSteps.length ? "t-training-overview" : ""}`} aria-label="Mission overview">
          <div className={`t-deploy-summary-main${recoverBrief ? " t-recover-objective" : ""}`}>
            <div className="t-kicker">{trainingSteps.length ? "YOUR TRAINING GOAL" : fieldContext.masteryChallenge ? fieldContext.lockdownPlan === "crosslink" ? "LOCKDOWN · RELAY CHECKPOINTS" : "LOCKDOWN · EXACT TILE CONTROL" : recoverBrief ? "WIN CONDITION · RECOVER THE SIGNAL" : "OBJECTIVE"}</div>
            <strong>{selectedTrialLevel!==null ? mission?.briefCopy : fieldContext.lockdownPlan ? mission?.briefCopy : fieldContext.masteryChallenge ? "Hold the exact relay tile · 3 consecutive round changes · finish by round 6." : quickRecover ? "GET TO THE RELAY. USE RECOVER." : purpose?.objectiveText || (primaryObjective ? primaryObjective.replace("PRIMARY OBJECTIVE: ", "") : objective)}</strong>
            {fieldOp && !chapterMode && !selectedVeteranChallenge && !selectedCarrierJam && mission?.missionId === "field-relay-recovery" &&
              canOpenCarrierJam(progression) && !savedRun ?
              <button type="button" className="t-btn" disabled={busy} onClick={() => useBattleStore.getState().openOperationBrief(mission.missionId, undefined, undefined, true)}>Try Carrier Jam</button> : null}
            {selectedCarrierJam ? <p className="t-brief-purpose-meta">{mission?.squadHint} Recorded practice · no rewards.</p> : null}
            {quickRecover ? <p className="t-brief-purpose-meta">Get within range (normally 1 tile). {mission?.directive?.recoverEveryRounds ? `Signal opens every ${mission.directive.recoverEveryRounds} rounds. ` : ""}Recover before acting.</p> : null}
            {selectedTrialLevel!==null ? <p className="t-brief-purpose-meta"><b>TACTICAL HINT:</b> {mission?.squadHint} {trialRun?"Resume at round 1 with your original squad.":""}</p> : null}
            {trainingSteps.length ? (
              <ol className="t-training-steps" aria-label="How to complete this training">
                {trainingSteps.map((step, index) => <li key={step}><span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><p>{step}</p></li>)}
              </ol>
            ) : <p className={recoverBrief ? "t-recover-failure" : undefined}>{purpose ? <><b>FAIL IF: </b>{purpose.failConditionText}</> : footnote}</p>}
            {fieldContext.lockdownPlan === "crosslink" ? <div className="t-lockdown-rule" role="note"><strong>NORTH → EAST → SOUTH</strong><span>Control is checked at round changes. Move between checkpoints; missing one resets to north.</span></div> : fieldContext.masteryChallenge ? <div className="t-lockdown-rule" role="note"><strong>EXACT TILE ONLY</strong><span>Adjacent allies cannot hold. Enemies within 1 tile interrupt control.</span></div> : null}
            {fieldContext.masteryChallenge || fieldContext.veteranChallenge ? <p className="t-brief-purpose-meta"><b>{purpose?.rewardChallengeText}</b></p> : null}
            {supplyGoal ? <div className="t-field-contract" aria-label="One-time supply objective">
              <div className="t-kicker">{supplyGoal.title}</div>
              <p>{supplyGoal.reason} Upgrade Rustfang Fangs in Forge after the reward is confirmed.</p>
            </div> : null}
            {fieldContract ? <div className="t-field-contract" aria-label="Mission contract">
              <div className="t-kicker">OPTIONAL FIELD CONTRACT · {fieldContract.name}</div>
              <p>{contractCompleted ? "Completed · permanent record" : contractEligible ? fieldContract.objective
                : resuming ? "This run does not count toward Field Contracts."
                : savedRun ? "Finish your current Field Op before starting a contract run."
                : !canStartFieldContracts ? "This Field Op does not support contracts."
                : "This optional contract is inactive this rotation."}</p>
            </div> : null}
            {replayPick&&replayPick.missionId===mission?.missionId ? <p className="t-brief-purpose-meta">
              {replayModeLabel(replayPick.mode)} · Target: {replaySlotLabel(replayPick.targetSlot)}
            </p> : null}
            {deploymentWindow ? <p className="t-brief-purpose-meta" data-g4-brief-window="true">{resuming ? "ACCEPTED TIMING · " : ""}{deploymentWindow.text}</p> : null}
            {purpose && !fieldContext.masteryChallenge && !recoverBrief ? <p className="t-brief-purpose-meta"><b>WATCH FOR:</b> {hold?.copy ?? (mission?.missionId === "dead-relay-guardian" ? missionIntel : purpose.tacticalThreat)}</p> : null}
            {showInterceptApproach ? <div aria-label="Deployment approach preview">
              <p className="t-brief-purpose-meta"><b>STANDARD{selectedApproach === "standard" ? " · SELECTED" : ""}:</b> {screenedInterceptAvailable ? "Spread west to chase through north and center. A fast pursuit can expose the squad to the marksman." : DEPLOYMENT_APPROACHES.standard.copy}</p>
              <p className="t-brief-purpose-meta"><b>SOUTH{selectedApproach === "south" && southApproachUnlocked ? " · SELECTED" : ""}{!southApproachUnlocked ? " · RANK 2 REQUIRED" : ""}:</b> {screenedInterceptAvailable ? "Group south to try blocking the exit; commits a defender and leaves the north exposed." : DEPLOYMENT_APPROACHES.south.copy}</p>
              {southApproachUnlocked ? <button type="button" className="t-btn t-btn-ghost" onClick={() => setBriefTab("intel")}>COMPARE APPROACHES</button> : null}
              <small>Choose in Intel before locking the squad. The server confirms your formation on review.</small>
            </div> : null}
            {mission?.objective?.type==="INTERCEPT" && mission.objective.screenedEscape ? <p className="t-deploy-resume" data-intercept-formation="2"><b>SCREENED COURIER · FORMATION LOCKED</b><br />Rally and pursue for tempo, or use a mobile chase to limit exposure. A southern exit blockade buys time but commits a defender.</p> : mission?.missionId==="field-relay-intercept" && !resuming ? <p className="t-deploy-resume">Lock your squad to review server-confirmed conditions before combat. No turn begins during review.</p> : null}
          </div>
          {briefLineupRows.length?<SquadBriefLineup rows={briefLineupRows} petRole={missionPetRole} locked={Boolean(resuming)} onReview={reviewBriefUnit}/>:null}
          {deployActions}
          {purpose ? <details className="t-mission-extra t-brief-details" aria-label="Mission outcome and recording">
            <summary>DETAILS</summary>
            {quickRecover ? <section aria-label="Recover rules"><b>FULL RECOVER RULES</b><p>{purpose.objectiveText}</p></section> : null}
            {recoverBrief ? <section aria-label="Tactical threats"><b>TACTICAL THREATS</b><p>{purpose.tacticalThreat}</p></section> : null}
            <p>{purpose.nextConsequence}</p>
            {fieldOp && !selectedCarrierJam && field?.board ? <p><b>Rotation ends</b> · {rotationTime(field.board.nextRotationAt)}</p> : null}
            {campaignMission && !hold ? <p>{missionIntel}</p> : null}
            {fieldOp && !selectedCarrierJam ? <>
              <p data-opportunity-status={veteranBrief.status} role="status"><b>Veteran eligibility</b> · {veteranBrief.copy}</p>
              <p><b>{purpose.rewardClearText}</b> · {rewardTruth?.copy}</p>
              <p><b>{purpose.rewardChallengeText}</b> · {mission?.challenge?.label || "Optional challenge"}</p>
              <p><b>{pressureLabel(fieldContext.pressure)}</b> · {pressureEffect(fieldContext.pressure)}</p>
            </> : null}
            {buildNotes.length ? <section aria-label="Squad tactics"><b>SQUAD TACTICS</b>{buildNotes.map(row => <p key={row}>{row}</p>)}</section> : null}
          </details> : null}
          {originBrief?.opening?<OriginOpening key={originBrief.opening} scene={originBrief.opening} accepted={originAccepted}/>:null}
          {originBrief?<OriginTransmission key={originBrief.brief} id={originBrief.brief} autoStart={!originAccepted}/>:null}
        </section>


        </div> : null}
        {briefTab === "squad" ? <div className="t-command-pane t-deploy-command-pane" aria-label="Squad composition and mastery">
        <section className="t-panel t-deploy-squad" aria-label="Squad">
          <div className="t-wt-section-head">
            <div>
              <div className="t-kicker">Squad</div>
              <h2 className="t-title">{squadPreview.length} / {mission?.squadCap || allies.length} {recoverDraft ? "SELECTED" : "DEPLOYED"}</h2>
            </div>
            {resuming ? <span>{"RESUMING SAVED RUN"}</span> : null}
          </div>

          {briefLineupRows.length?<SquadBriefLineup rows={briefLineupRows} petRole={missionPetRole} locked={Boolean(resuming)} onReview={reviewBriefUnit}/>:<div className="t-squad-preview t-squad-preview-v29" aria-label="Selected squad">
            {(mission?squadPreview.filter(def=>selectedSquadIds.includes(def.defId)):squadPreview).map(def => (
              <div key={def.defId}>
                {def.defId === "alpha" ? <CommanderPortrait fallbackUrl={def.portrait} /> : <img src={def.portrait} alt="" />}
                <span>{def.defId === "ally-02" ? "CNC" : def.role === "companion" ? "PET" : def.name}</span>
              </div>
            ))}
          </div>}

          {acceptedPower ? <section className="t-run-power" aria-label="Server-confirmed combat power" data-power-source={acceptedPower.source === "meaningful-power" ? "accepted-meaningful-power" : "accepted-v3"}>
            <div className="t-run-power-head">
              <strong>ACCEPTED COMBAT POWER</strong>
              <span>{acceptedPower.source === "meaningful-power" ? "POWER V1 (TEST)" : "V3"} · LOCKED FOR THIS RUN</span>
            </div>
            <p>These are your server-frozen starting stats. Gear changes apply to a new battle, not this saved run.</p>
            <div className="t-run-power-unit">
              <strong>ALPHA</strong>
              <dl>{(["hp", "atk", "def", "spd"] as const).map(stat => <div key={stat}><dt>{stat.toUpperCase()}</dt><dd>{acceptedPower.profile.alpha[stat]}</dd></div>)}</dl>
            </div>
            {acceptedPower.petDeployed && acceptedPower.profile.pet ? <div className="t-run-power-unit">
              <strong>PET · {acceptedPower.profile.pet.name}</strong>
              <dl>{(["hp", "atk", "def", "spd"] as const).map(stat => <div key={stat}><dt>{stat.toUpperCase()}</dt><dd>{acceptedPower.profile.pet![stat]}</dd></div>)}</dl>
            </div> : null}
          </section> : null}

          {twoSlots ? (
            <div className="t-deploy-squad-picker">
              <p>Choose two teammates. {squadPrompt}</p>
              <div className="t-brief-actions">
                {[
                  { id: "ally-02", label: "CNC", role: "PRESSURE / DISRUPTION", available: true },
                  { id: "ally-03", label: "SHADOW", role: "SUSTAIN / PROTECTION", available: true },
                  { id: displayPet ? `pet:${displayPet.id}` : "pet:unavailable", label: displayPet ? `PET · ${displayPet.name}` : "PET", role: displayPet ? missionPetRole === "feral" ? "FERAL · SELF PROTECTION" : missionPetRole === "mystic" ? "MYSTIC · WEAKENS ATTACKS" : missionPetRole === "trickster" ? "TRICKSTER · SLOWS THREATS" : "MOBILITY / CONTROL" : "NO VALID PET EQUIPPED", available: Boolean(displayPet) },
                ].map((candidate) => {
                  const selected = selectedSquadIds.includes(candidate.id);
                  return <button key={candidate.id} type="button" aria-pressed={selected} disabled={busy || Boolean(resuming && missionPetRole) || Boolean(savedRun?.fieldContext?.lockdownPlan) || savedRun?.fieldContext?.progressionVersion===2 || kodaSavePending || shadowSavePending || !candidate.available || (!selected && selectedSquadIds.length >= 3)} className={`t-btn ${selected ? "t-btn-primary" : "t-btn-ghost"}`} onClick={() => toggleCommanderTeammate(candidate.id)}>{candidate.label}<br /><small>{candidate.available ? compareSquadCandidate(candidate.id) ?? candidate.role : candidate.role}</small></button>;
                })}
              </div>
            </div>
          ) : null}

          {mission?.objectiveType === "RECOVER" && !fieldOp && !resumeRecover ? (
            <div className="t-deploy-squad-picker">
              <p>Choose one teammate. {squadPrompt}</p>
              <div className="t-brief-actions">
                <button type="button" disabled={busy} className={`t-btn ${selectedSquadIds[1] === "ally-02" ? "t-btn-primary" : "t-btn-ghost"}`} aria-pressed={selectedSquadIds[1] === "ally-02"} onClick={() => selectRecoverTeammate("ally-02")}>CNC<br /><small>{compareSquadCandidate("ally-02") ?? "OFFENSE · PRESSURE"}</small></button>
                <button type="button" disabled={busy} className={`t-btn ${selectedSquadIds[1] === "ally-03" ? "t-btn-primary" : "t-btn-ghost"}`} aria-pressed={selectedSquadIds[1] === "ally-03"} onClick={() => selectRecoverTeammate("ally-03")}>SHADOW<br /><small>{compareSquadCandidate("ally-03") ?? "SUPPORT · SUSTAIN"}</small></button>
                <button type="button" disabled={busy || !equippedPet} className={`t-btn ${equippedPet && selectedSquadIds[1] === `pet:${equippedPet.id}` ? "t-btn-primary" : "t-btn-ghost"}`} aria-pressed={Boolean(equippedPet && selectedSquadIds[1] === `pet:${equippedPet.id}`)} onClick={() => equippedPet && selectRecoverTeammate(`pet:${equippedPet.id}`)}>PET{equippedPet ? ` · ${equippedPet.name}` : ""}<br /><small>{equippedPet ? compareSquadCandidate(`pet:${equippedPet.id}`) ?? "MOBILITY · CONTROL" : "UNAVAILABLE"}</small></button>
              </div>
            </div>
          ) : null}
        </section>


        {mission ? <div className="t-brief-mastery-optional">
          <button type="button" className="t-brief-optional-toggle" aria-expanded={showBriefMastery} onClick={() => setShowBriefMastery(value => !value)}>
            <strong>PACK MASTERY</strong><span>{showBriefMastery ? "HIDE PREVIEW −" : "VIEW CAREER PREVIEW +"}</span>
          </button>
          {showBriefMastery ? <BriefMasteryPreview
            units={selectedSquadIds.length?allies.filter(def=>selectedSquadIds.includes(def.defId)):allies}
            state={progression} snapshot={resuming?briefMastery??{}:undefined}
            focusedUnit={careerOrigin?.unitId}
            petRole={resuming?missionPetRole:equippedPet?.frameworkRole}
            commandOption={commandOption}
            context={{missionId:mission.missionId,tier:selectedDirectiveTier,fieldOp:Boolean(fieldOp),ordinary:Boolean(fieldLoadout&&selectedTrialLevel===null&&!replayPick),
              validDraft:Boolean(missionSpawnsForSquad(mission,selectedSquadIds,rosterPet,selectedApproach)),
              ready:progressionStatus==="ready"&&!progressionError&&!busy&&!briefProgressionPending,
              frozen:Boolean(resuming),blockedByRun:Boolean(unresolvedOperation(progression)||progression?.activeRunId)}}
            onReview={!busy&&!briefProgressionPending?onReviewMastery:undefined} /> : null}
        </div> : null}
        </div> : null}
        {briefTab === "loadout" ? <div className="t-command-pane t-deploy-command-pane" aria-label="Squad loadout">
          <section className="t-panel t-loadout-panel" aria-label="Deployed squad and abilities">
            <h2 className="t-kicker">DEPLOYING · {loadoutAllies.length}</h2>
            {unit ? <>
              <nav className="t-loadout-unit-picker" aria-label="Select unit abilities">
                {loadoutAllies.map(def => <button type="button" key={def.defId} aria-pressed={def.defId === unit.defId} onClick={() => setLoadoutUnit(def.defId)}>
                  <span className="t-loadout-portrait" aria-hidden="true">
                    {def.defId.startsWith("pet:") ? <PawPrint size={20} /> : null}
                    {def.defId === "alpha" ? <CommanderPortrait fallbackUrl={def.portrait} /> : <img src={def.portrait} alt="" onError={event => { event.currentTarget.hidden = true; }} />}
                  </span>
                  <strong>{loadoutName(def)}</strong>
                  {mission && (def.defId === "ally-02" || def.defId === "ally-03") && sidegradesUnlocked && !resuming ? <small>Variants</small> : null}
                </button>)}
              </nav>
              {showFieldRend ? <section className="t-loadout-variants t-field-rend" aria-label="ALPHA Field Rend" data-slot="A2">
                <h2 ref={a2Heading} tabIndex={-1} className="t-kicker">ALPHA · A2</h2>
                <div className="t-loadout-choices">
                  {(["rend", "reach-rend"] as const).map(choice => {
                    const skill = resolveGrowthSkill(getSkill(`alpha-${choice}`), growthHero(previewGrowth, unit.defId));
                    const damage = skill.effects.find(effect => effect.kind === "damage")?.multiplier;
                    const bleed = skill.effects.find(effect => effect.kind === "status" && effect.status === "BLEED");
                    const icon = tacticalActionImageForSkill(skill.id);
                    const equipped = equippedRend === choice;
                    return <button type="button" key={choice} aria-pressed={equipped}
                      disabled={!canEquipFieldRend || busy || fieldRendSavePending || kodaSavePending || shadowSavePending}
                      onClick={() => { if (rotationLive()) void selectFieldRend(choice); }}>
                      {icon ? <img src={icon} alt="" /> : null}
                      <strong>{skill.name}</strong>
                      <small>{loadoutRange(skill)} {skill.maxRange === 1 ? "cell" : "cells"}<br />{Math.round((damage ?? 0) * 100)}% direct hit</small>
                      {bleed ? <small className="t-field-rend-bleed">Bleed · {bleed.duration} turns</small> : null}
                      {canEquipFieldRend && !resuming ? <small className="t-field-rend-purpose">{fieldRendDecision(choice, mission?.objectiveType)}</small> : null}
                      <span className="t-field-rend-state">{equipped ? "EQUIPPED" : canEquipFieldRend ? "AVAILABLE" : field?.activeMissionRun ? "LOCKED" : "UNAVAILABLE"}</span>
                    </button>;
                  })}
                </div>
                {field?.activeMissionRun ? <p><strong>Locked for current run.</strong> Finish the accepted Field Op to change A2.</p>
                  : !canEquipFieldRend ? <p>Choose a current regular Field Op on the War Table to change A2.</p>
                  : <p role="status">{fieldRendSavePending ? "Saving A2…" : `${equippedRend === "reach-rend" ? "Reach Rend" : "Rend"} equipped for new compatible Field Ops.`}</p>}
                {progressionError ? <p role="alert">{progressionError}</p> : null}
              </section> : null}
              {variantOwner ? <section className="t-loadout-variants" aria-label={`${loadoutName(unit)} variants`}>
                {resuming ? <p>Variants locked for this run.</p> : !sidegradesUnlocked ? <p>Variants unlock after Broken Signal.</p> : <>
                  <div className="t-loadout-choices">
                    {LOADOUT_VARIANTS[variantOwner].map(({ name, slot }, index) => {
                      const choice = index === 0 ? "A" : "B";
                      const variant = withTeammateSidegrades([{ id: variantOwner, defId: variantOwner, c: 0, r: 0 }], {
                        kodaSidegrade: isCnc ? choice : kodaSidegrade,
                        shadowSidegrade: isCnc ? shadowSidegrade : choice,
                        packMastery,
                      })[0].unitDef || UNIT_DEFS[variantOwner];
                      const skill = variant.skillIds.map(getSkill).find(skill => skill.slot === slot)!;
                      const preview = resolveGrowthSkill(skill, growthHero(previewGrowth, variantOwner));
                      return <button type="button" key={choice} aria-pressed={savedVariant === choice}
                        disabled={busy || fieldRendSavePending || kodaSavePending || shadowSavePending}
                        onClick={() => void saveVariant(choice)}>
                        <strong>{name}</strong>
                        <small>{variantPreview(preview)} · {loadoutRange(preview)}</small>
                      </button>;
                    })}
                  </div>
                  <p role="status">{savingVariant ? "Saving variant…" : savedVariant ? `Saved · ${LOADOUT_VARIANTS[variantOwner][savedVariant === "A" ? 0 : 1].name}` : "Base loadout equipped"}</p>
                </>}
              </section> : null}
              {loadoutBuild ? <p>{loadoutBuild}</p> : null}
              {!resuming&&directLoadout&&selectedTrialLevel===null&&loadoutAllies.some(def=>def.skillIds.some(id=>permanentSkill(id)))?<small>Account loadout · compatibility confirmed when deploying.</small>:null}
              <div className={`t-loadout-slots${showFieldRend ? " t-loadout-slots-with-a2-picker" : ""}`} aria-label={`${loadoutName(unit)} equipped abilities`}>
                {(["A1", "A2", "A3"] as const).map(slot => {
                  if (slot === "A2" && showFieldRend) return null;
                  const equipped = activeSlots.find(row => row.unitId === unit.defId && row.slot === slot);
                  const skill = equipped && resolveGrowthSkill(getSkill(equipped.skillId), growthHero(previewGrowth, unit.defId));
                  const icon = equipped && tacticalActionImageForSkill(equipped.skillId);
                  const unavailable = unit.defId.startsWith("pet:") && slot === "A3";
                  const cooldown = skill && skill.cooldownMax + supportCooldownExtra(loadoutDirective, unit, skill);
                  return <div key={slot} className="t-loadout-slot" data-slot={slot}>
                    <span>{slot}</span>{icon ? <img src={icon} alt="" /> : null}
                    <strong style={{fontSize:"clamp(10px,3vw,12px)",overflowWrap:"normal",wordBreak:"normal",hyphens:"none"}}>{skill?.name || (unavailable ? "Unavailable" : "Empty")}</strong>
                    {skill ? <small><span>Cooldown {cooldown}</span><span>{loadoutRange(skill)}</span></small> : unavailable ? <small>Pet has two slots</small> : null}
                  </div>;
                })}
              </div>
            </> : null}
            {unit && ["field-relay-hold","field-squad-survival"].includes(mission?.missionId||"") ? (() => {
              const application=mission?.missionId==="field-squad-survival"
                ? survivalApplication(unit,previewGrowth,hasIntent,Boolean(loadoutDirective?.supportCooldownExtra))
                : relayHoldApplication(unit,previewGrowth,hasIntent);
              return application ? <p className="t-loadout-readiness" aria-label="Equipped build tactics">{application}</p> : null;
            })() : null}
            <p className="t-loadout-readiness" role="status">{readiness}</p>
          </section>
        </div> : null}
        {selectedMasteryChallenge && ((field?.lockdownPlansAvailable && !resuming) || fieldContext.lockdownPlan) ? <section className="t-panel t-lockdown-plans" aria-label="Deployment plans">
          <div className="t-kicker">{resuming ? "ACCEPTED PLAN · LOCKED" : "CHOOSE A PLAN · OPTIONAL PRACTICE"}</div>
          <div className="t-lockdown-plan-grid">{(["anchor", "crosslink"] as const).map(plan => <button type="button" key={plan} data-lockdown-plan={plan} aria-pressed={(fieldContext.lockdownPlan || selectedLockdownPlan) === plan} disabled={busy || resuming} onClick={() => selectLockdownPlan(plan)}>
            <strong>{LOCKDOWN_PLANS[plan].name}</strong><span><b>Benefit:</b> {LOCKDOWN_PLANS[plan].benefit}</span><span><b>Cost:</b> {LOCKDOWN_PLANS[plan].cost}</span><span><b>Priority:</b> {LOCKDOWN_PLANS[plan].priority}</span>
          </button>)}</div><small>Plan freezes when the server accepts deployment. No currency or progression reward.</small>
        </section> : null}
        {briefTab === "intel" ? <div className="t-command-pane t-deploy-command-pane" aria-label="Mission conditions and enemy intelligence">
        {conditions.length || fieldOp ? (
          <section className="t-panel t-deploy-rules">
            <div className="t-command-conditions-head">
              <span><span className="t-kicker">Tactical setup</span><strong>CONDITIONS & APPROACH</strong></span>
              <b>{selectedDirectiveTier.toUpperCase()}{selectedApproach !== "standard" ? ` · ${DEPLOYMENT_APPROACHES[selectedApproach].name}` : ""}</b>
            </div>

            {conditions.length ? <section className="t-conditions" aria-label="Special conditions">
              {conditions.map((condition) => <div className="t-condition t-condition-v29" key={condition.type}>
                <strong>{hold ? "REINFORCEMENTS" : condition.maxRounds ? `DEADLINE · ROUND ${condition.maxRounds}` : condition.reinforcement ? `REINFORCEMENTS · ROUND ${reinforcementRound}` : condition.supportCooldownExtra ? "LIMITED SUPPORT · +1 TURN" : condition.name}</strong>
                <p>{hold?.copy ?? condition.copy}</p>
              </div>)}
              {missionSquadHint ? <p className="t-deploy-tip"><strong>Squad tip:</strong> {missionSquadHint}</p> : null}
            </section> : null}

            {fieldOp ? <div className="t-deployment-options t-deployment-options-v29">
              {resuming ? <p className="t-deploy-resume">Original conditions are locked for this saved run. Finish it before starting a different challenge.</p> : null}
              {fieldContext.masteryChallenge ? <p>RELAY MASTERY · 1/1 · Permanent Relay Lockdown access. Fixed pressure and deadline; support follows the accepted plan.</p> : field?.board?.reportVersion === 3 ? <>
                <div className="t-kicker">Directive tier</div>
                <div className="t-brief-actions">{(["standard", "advanced"] as const).map((tier) => <button type="button" className={`t-btn ${selectedDirectiveTier === tier ? "t-btn-primary" : ""}`} key={tier} aria-pressed={selectedDirectiveTier === tier} disabled={busy || selectedCarrierJam || !field.commander?.unlockedDirectiveTiers?.includes(tier)} onClick={() => selectDirectiveTier(tier)}>{tier.toUpperCase()}{tier === "advanced" && !field.commander?.unlockedDirectiveTiers?.includes(tier) ? " / RANK 3" : ""}</button>)}</div>
                <small>{selectedDirectiveTier === "advanced" ? `${directiveSetLabel(fieldContext.directiveSet)} · Advanced clear is recorded.` : "Standard field conditions."}</small>
              </> : null}

              <div className="t-kicker">Deployment approach</div>
              <div className="t-brief-actions">{(["standard", "south"] as const).map((approach) => <button type="button" key={approach} className={`t-btn ${selectedApproach === approach ? "t-btn-primary" : ""}`} aria-pressed={selectedApproach === approach} disabled={busy || !field?.commander?.unlockedApproaches.includes(approach)} onClick={() => selectApproach(approach)}>{DEPLOYMENT_APPROACHES[approach].name}{approach === "south" && !field?.commander?.unlockedApproaches.includes("south") ? " / RANK 2" : ""}</button>)}</div>
              <small>{DEPLOYMENT_APPROACHES[selectedApproach].copy}</small>
            </div> : null}
          </section>
        ) : null}


        {mission ? <details className="t-panel t-deploy-depth">
          <summary><span><span className="t-kicker">Optional depth</span><strong>MASTERY & LOADOUT</strong></span><b>VIEW</b></summary>


          <details className="t-detail t-loadout-details"><summary>Squad abilities & hostile intel</summary>
            <div className="t-brief-grid">
              <div className="t-panel t-brief-block">
                <h3>Allied squad</h3>
                <PlayerIdentityCard />
                {allies.map((def) => (
                  <div className="t-unit-row" key={def.defId}>
                    {def.defId === "alpha" ? <CommanderPortrait fallbackUrl={def.portrait} /> : <img src={def.portrait} alt="" style={{ objectPosition: "50% 12%" }} />}
                    <div><div className="t-title" style={{ fontSize: "0.95rem" }}>{def.defId === "ally-02" ? "COLDNCURSED" : def.name}</div><div style={{ color: "var(--t-muted)", fontSize: "0.8rem" }}>{briefSubtitle(def)}</div></div>
                  </div>
                ))}
              </div>
              <div className="t-panel t-brief-block">
                <h3>Hostile force</h3>
                {hostiles.map(({ def, count }) => (
                  <div className="t-unit-row" key={def.defId}>
                    <div className="t-unit-ph enemy" />
                    <div><div className="t-title" style={{ fontSize: "0.95rem" }}>{count > 1 ? `${def.name} × ${count}` : def.name}</div><div style={{ color: "var(--t-muted)", fontSize: "0.8rem" }}>{briefSubtitle(def, `${def.hp} HP`)}</div></div>
                  </div>
                ))}
                {!hold ? <p style={{ color: "var(--t-faint)", fontSize: "0.78rem", margin: "0.8rem 0 0", lineHeight: 1.45 }}>{missionIntel}</p> : null}
              </div>
            </div>
          </details>
        </details> : null}


        </div> : null}
        {briefTab !== "mission" ? deployActions : null}
        {briefTab === "loadout" ? <details className="t-panel t-codex-reference">
          <summary>Details &amp; Counterplay</summary>
          <div className="t-loadout-reference-body">
            <section aria-label="Tactical counter options">
              <h2 className="t-kicker">Counterplay</h2>
              <ul>{readyCounters.map(counter => <li key={counter.id}>
                <strong>{counter.label}</strong>
                <span>{counter.available ? counter.source : `Unavailable · ${counter.detail}`}</span>
              </li>)}</ul>
            </section>
            {s3Goals.length ? <section aria-label="Optional tactical training goals">
              <h2 className="t-kicker">Optional training</h2>
              <ul>{s3Goals.map(goal => <li key={goal.id}><strong>{goal.title}</strong><span>{goal.instruction} {goal.requirement}</span></li>)}</ul>
            </section> : null}
            <section aria-label="Signal Codex equipped capabilities">
              <h2 className="t-kicker">Signal Codex</h2>
              <ul>{SIGNAL_FAMILIES.map(family => {
                const protocols = equippedProtocols.filter(protocol => protocol.family === family);
                return <li key={family}><strong>{family}</strong>
                  {protocols.length ? protocols.map(protocol => <span key={`${protocol.unit}-${protocol.slot}`}>{protocol.unit} · {protocol.skillName}</span>) : <span>No equipped protocol</span>}
                </li>;
              })}</ul>
            </section>
          </div>
        </details> : null}
        {progressionError && !(briefTab === "loadout" && showFieldRend) ? <p style={{ color: "var(--t-enemy)", marginTop: "0.8rem" }}>{progressionError}</p> : null}
      </div>
    </div>
  );
}

function Sector() {
  const dismiss = useBattleStore((s) => s.dismissSector);
  const bossObjective = useBattleStore((s) => s.battle.objective?.type === "BOSS");
  const fieldOp = useBattleStore((s) => getMissionDef(s.selectedMissionId)?.activity === "FIELD_OP");
  const training = useBattleStore((s) => s.onboardingEnabled && !s.selectedMissionId && !s.selectedTrialLevel && !s.chapterMode);
  useEffect(() => {
    let id = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      if (t - t0 >= 1600) dismiss();
      else id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [dismiss]);
  return (
    <div className="t-fill">
      <Background dim={0.5} />
      <div className="t-overlay" style={{ background: "rgb(10 12 16 / 0.45)" }}>
        <div className="t-modal t-panel">
          <div className="t-kicker">{fieldOp ? "FIELD OP" : training ? "Training" : "Operation"}</div>
          <h2 className="t-title">{fieldOp ? "Objective Complete" : training ? "Training objective secured" : "Sector Secured"}</h2>
          <p style={{ color: "var(--t-muted)", margin: "0 0 1.1rem" }}>{fieldOp ? "Mission objective achieved. Review Results to save this clear." : bossObjective ? "BRUTE LEADER defeated. Commander signal broken." : "Hostile force eliminated."}</p>
          <button type="button" className="t-btn t-btn-primary" onClick={dismiss}>
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}

function Results({reviewSpecialOps,reviewDevelopment}:{reviewSpecialOps:()=>void;reviewDevelopment:()=>void}) {
  const resultFieldContext = useBattleStore((s) => s.currentFieldContext);
  const selectedTrialLevel = useBattleStore((s) => s.selectedTrialLevel);
  const trialResult = useBattleStore((s) => s.trialResult);
  const saveTrialResult = useBattleStore((s) => s.saveTrialResult);
  const selectedMasteryChallenge = useBattleStore((s) => s.selectedMasteryChallenge);
  const selectedVeteranChallenge = useBattleStore((s) => s.selectedVeteranChallenge);
  const failureReason = useBattleStore((s) => s.battle.failureReason);
  const results = useBattleStore((s) => s.battle.results);
  const fieldResult = useBattleStore((s) => s.fieldResult);
  const fieldMilestone = useBattleStore((s) => s.fieldMilestone);
  const campaignResult = useBattleStore((s) => s.campaignResult);
  const chapterResult = useBattleStore((s) => s.chapterResult);
  const chapterMode = useBattleStore((s) => s.chapterMode);
  const saveChapterResult = useBattleStore((s) => s.saveChapterResult);
  const saveCampaignResult = useBattleStore((s) => s.saveCampaignResult);
  const saveFieldResult = useBattleStore((s) => s.saveFieldResult);
  const replay = useBattleStore((s) => s.replay);
  const backToHub = useBattleStore((s) => s.backToHub);
  const continueOnboarding = useBattleStore((s) => s.continueOnboarding);
  const onboardingEnabled = useBattleStore((s) => s.onboardingEnabled);
  const onboardingStageId = useBattleStore((s) => s.onboardingStageId);
  const selectedMissionId = useBattleStore((s) => s.selectedMissionId);
  const foundationCompleted = useBattleStore((s) => s.foundationCompleted);
  const storySave = useBattleStore((s) => s.storySave);
  const progression = useBattleStore((s) => s.progression);
  const progressionCommitPending = useBattleStore((s) => s.progressionCommitPending);
  const progressionError = useBattleStore((s) => s.progressionError);
  const routingTraceAcquired = useBattleStore((s) => s.battle.routingTraceAcquired);
  const s3CombatProof = useBattleStore((s) => s.s3CombatProof);
  const currentRunKey = useBattleStore((s) => s.currentRunKey);
  const activeRulesetVersion = useBattleStore((s) => s.activeRulesetVersion);
  const selectedSquadIds = useBattleStore((s) => s.selectedSquadIds);
  const encounter = resolveCurrentEncounter(onboardingEnabled, onboardingStageId);
  const resultBaseMission = getMissionDef(selectedMissionId);
  const confirmedVariant = matchingAfterActionReceipt(fieldResult, currentRunKey, selectedMissionId)?.masteryChallenge;
  const veteranReceipt = matchingAfterActionReceipt(fieldResult,currentRunKey,selectedMissionId)?.veteranChallenge;
  const mission = resultBaseMission && veteranReceipt ? missionForContext(resultBaseMission,{reportVersion:6,veteranChallenge:veteranReceipt}) : resultBaseMission && confirmedVariant ? missionForContext(resultBaseMission,{reportVersion:fieldResult?.lockdownPlan ? 5 : 4,masteryChallenge:confirmedVariant,lockdownPlan:fieldResult?.lockdownPlan}) : resultBaseMission;
  const fieldOp = mission?.activity === "FIELD_OP";
  const campaignMission = mission?.operationId === DEAD_RELAY.operationId || !!campaignObjective(currentRunKey);
  const recordedFieldResult = matchingAfterActionReceipt(fieldResult, currentRunKey, selectedMissionId);
  const recordedFieldMilestone = recordedFieldResult && fieldMilestone?.runId === recordedFieldResult.runId ? fieldMilestone : null;
  const recordedCampaignResult = matchingAfterActionReceipt(campaignResult, currentRunKey, selectedMissionId);
  const acceptedReplay=useBattleStore(s=>s.replayRun&&s.replayRun.runId===s.currentRunKey?s.replayRun:null);
  const originBeat = !acceptedReplay ? originResultBeat(progression,currentRunKey,selectedMissionId,
    recordedCampaignResult,storySave,chapterMode,progressionCommitPending) : undefined;
  const originTransmission = originBeat && currentRunKey ? <OriginResultTransmission
    key={currentRunKey+":"+originBeat} id={originBeat} runId={currentRunKey}/> : null;

  const campaignConfirmed = !chapterMode && campaignMission ? recordedCampaignResult : null;
  const recordedChapterResult = chapterMode ? matchingAfterActionReceipt(chapterResult, currentRunKey, selectedMissionId) : null;
  const receipt = chapterMode ? recordedChapterResult : recordedFieldResult || campaignConfirmed;
  const decision = receipt ? battleDecision(progression, receipt, progressionCommitPending, true) : null;
  const followDecision = (choice: "mission" | "squad" | "equip") => {
    if (!receipt) return;
    const store = useBattleStore.getState();
    if (store.screen !== "results" || store.progressionCommitPending ||
        !matchingAfterActionReceipt(receipt, store.currentRunKey, store.selectedMissionId)) return;
    const next = battleDecision(store.progression, receipt, false, true);
    const action = choice === "squad" ? next.reviewAction : next.action;
    const presented = choice === "squad" ? decision?.reviewAction : decision?.action;
    const sameAction = action && presented && action.missionId === presented.missionId &&
      action.tier === presented.tier && action.resume === presented.resume && action.chapter === presented.chapter &&
      action.masteryChallenge === presented.masteryChallenge && action.veteranChallenge === presented.veteranChallenge &&
      action.lockdownPlan === presented.lockdownPlan;
    // Remember the actual defeated lineup, not a prior successful record.
    // It is only a draft seed; the destination still revalidates it below.
    const attemptedIds = store.battle.units.filter(u=>u.team==="ally").map(u=>u.id);
    const retryDraft = next.retry && !receipt.victory && store.battle.outcome==="defeat" &&
      attemptedIds.length===store.selectedSquadIds.length && store.selectedSquadIds.every(id=>attemptedIds.includes(id))
      ? [...store.selectedSquadIds] : undefined;
    store.continueOnboarding();
    if (useBattleStore.getState().screen !== "war-table") return;
    if (!sameAction || (choice === "equip" && next.equipMission !== decision?.equipMission)) {
      if (next.refresh) void store.loadFoundationProgression();
      return;
    }
    if (choice === "equip" && next.equipMission) {
      store.openOperationBrief(next.equipMission, undefined, "alpha-a2");
      return;
    }
    const entry = choice === "squad" ? "squad" : undefined;
    if (action.chapter) { store.openChapterBrief(entry); return; }
    if (action.veteranChallenge) { store.openVeteranBrief(entry); return; }
    store.openOperationBrief(action.missionId, action.masteryChallenge, entry);
    if (!action.resume && useBattleStore.getState().screen === "brief") {
      store.selectDirectiveTier(action.tier);
      if (next.retry) {
        store.selectApproach(store.currentFieldContext?.approach ?? store.selectedApproach);
      }
      if (action.lockdownPlan) store.selectLockdownPlan(action.lockdownPlan);
      const draft=useBattleStore.getState();
      const destination=getMissionDef(draft.selectedMissionId);
      // Fresh, same-mission three-slot retry only. Honor a newly invalid
      // pet, a resumed run, and fixed special rosters without any override.
      if (retryDraft && !action.masteryChallenge && !action.veteranChallenge &&
        draft.screen==="brief" && !draft.currentRunKey && !draft.busy &&
        destination?.squadCap===3 && destination.missionId===receipt.missionId &&
        missionSpawnsForSquad(destination,retryDraft,draft.progression?.equippedPet,draft.selectedApproach)) {
        useBattleStore.setState({selectedSquadIds:retryDraft});
      }
    }
  };
  const decisionActions = decision ? <>
    <button type="button" className="t-btn t-btn-primary" data-next-decision="primary" disabled={progressionCommitPending}
      onClick={() => followDecision(decision.equipMission ? "equip" : "mission")}>
      {decision.equipMission ? "EQUIP REACH REND" : decision.label}
    </button>
    {decision.equipMission ? <button type="button" className="t-btn" onClick={() => followDecision("mission")}>{decision.label}</button>
      : decision.reviewAction ? <button type="button" className="t-btn" onClick={() => followDecision("squad")}>Review Squad</button> : null}
  </> : null;
  const reachRendNext = decision?.equipMission
    ? "Equip it in Loadout, then select A2 on ALPHA’s turn."
    : decision?.action?.resume ? "Your setup is locked. Finish that run to equip Reach Rend."
    : "Equip it in ALPHA’s Loadout when a regular Field Op is available.";
  const s3Proof = confirmedConsequence(recordedFieldResult, recordedCampaignResult, progression);
  const s3Return = confirmedReturnAction(recordedFieldResult, recordedCampaignResult, progression);
  const acceptedS3Run = recordedFieldResult?.runId || recordedCampaignResult?.runId || null;
  const s3Goals = s3TrainingGoals(mission, selectedSquadIds, activeRulesetVersion === "tactical-intent-vnext.0");
  const s3Trials = s3TrainingResults(s3CombatProof, acceptedS3Run, Boolean(recordedFieldResult?.victory || recordedCampaignResult?.victory), s3Goals);
  const buildEvidence = observedBuildMoment(s3CombatProof, currentRunKey, selectedMissionId);
  const buildProof = buildEvidence ? <p><strong>YOUR BUILD MATTERED</strong> · {buildEvidence}</p> : null;
  if (!results) return null;
  if (selectedTrialLevel!==null) {
    const verified=trialResult?.runId===currentRunKey ? trialResult : null;
    const next=verified?.victory ? Math.min(6,selectedTrialLevel+1) : selectedTrialLevel;
    return <div className="t-fill"><Background dim={0.6}/><div className="t-overlay t-results-overlay"><div className={`t-modal t-panel t-results ${results.victory?"is-victory":"is-failure"}`} data-signal-trial-result={selectedTrialLevel}>
      <span className="t-kicker">SIGNAL TRIAL {selectedTrialLevel}/6 · RELAY PRESSURE</span><h2 className="t-title">{verified ? verified.victory ? "TRIAL CLEARED" : "TRIAL FAILED" : "RECORDING TRIAL"}</h2>
      <p>{verified ? verified.victory ? `Level ${selectedTrialLevel} recorded. ${selectedTrialLevel<6?"Next pressure level unlocked.":"All six Trials cleared."}` : verified.failureReason==="DEADLINE" ? "The relay was not secured before the deadline. Reposition earlier and protect the holder." : "Your squad fell before securing the relay." : "Save this result to unlock the next trial."}</p>
      <p>Turns: {results.turns} · Squad standing: {results.squadStanding}/{results.squadDeployed} · No currency or Commander rewards.</p>
      {verified ? <div className="t-brief-actions"><button className="t-btn t-btn-primary" type="button" onClick={()=>continueOnboarding(verified.victory)}>{verified.victory ? selectedTrialLevel===6 ? "REPLAY FINAL TRIAL" : `NEXT TRIAL ${next}` : "RETRY TRIAL"}</button><button className="t-btn" type="button" onClick={selectedTrialLevel===6 && verified.victory ? reviewSpecialOps : backToHub}>{selectedTrialLevel===6 && verified.victory ? "SPECIAL OPERATIONS" : "WAR TABLE"}</button></div> : <button className="t-btn t-btn-primary" type="button" disabled={progressionCommitPending} onClick={()=>void saveTrialResult()}>{progressionCommitPending?"RECORDING…":"RETRY RECORDING"}</button>}
      {progressionError ? <p role="alert">{progressionError}</p>:null}
    </div></div></div>;
  }
  const fieldVictory = recordedFieldResult?.victory ?? results.victory;
  const campaignVictory = campaignConfirmed?.victory ?? results.victory;
  const failure = objectiveDefeat((recordedFieldResult || campaignConfirmed)?.failureReason ?? failureReason,
    mission?.objectiveType || "", receipt && "squadStanding" in receipt && receipt.squadStanding != null ? receipt.squadStanding : results.squadStanding,
    receipt && "squadDeployed" in receipt && receipt.squadDeployed != null ? receipt.squadDeployed : results.squadDeployed);
  const operationVictory = foundationCompleted && Boolean(mission) && results.victory;
  const trainingVictory = onboardingEnabled && !foundationCompleted && !mission && results.victory;
  const finalTrainingVictory = trainingVictory && encounter.id === "full-broken-signal";
  const sessionVictory = (onboardingEnabled && !foundationCompleted && results.victory) || operationVictory;
  const hasNext = sessionVictory && encounter.next != null;
  const isFirstClear = operationVictory && progression?.operations?.[mission?.operationId || BROKEN_SIGNAL.operationId]?.missions[mission?.missionId || ""] === "available";
  if (operationVictory && !chapterMode && mission?.operationId === BROKEN_SIGNAL.operationId) {
    const truth = storyResultTruth(progression, storySave, currentRunKey, selectedMissionId, progressionCommitPending, progressionError);
    const purpose = truth.confirmed ? commandPurpose(progression,true).primary : null;
    const nextMission = purpose ? getMissionDef(purpose.missionId)?.name || purpose.missionId : null;
    return <StoryResultView
      title={mission.objectiveType === "BOSS" ? "COMMANDER DOWN" : mission.objectiveType === "RECOVER" ? "SIGNAL RECOVERED" : "BREACH CLEARED"}
      mission={mission.name} art={PRESENTATION.resultsPlate}
      replayRun={acceptedReplay}
      lootAndHonors={storySave?.lootAndHonors} atlasPointsGranted={recordedCampaignResult?.atlasPointsGranted} runId={currentRunKey} missionId={selectedMissionId}
      phase={truth.phase} op02Ready={truth.op02Ready} op02Cleared={truth.op02Cleared}
      nextMission={nextMission} nextReason={purpose ? `${careerQualification(progression,purpose)} · ${purpose.reason}` :
        mission.missionId === "broken-signal-commander" && storySave?.firstClear ? "Broken Signal is recorded. Return to the War Table to refresh which story route is available." : careerBuildReason(progression) ?? careerEmptyReason(progression)} turns={results.turns} transmission={originTransmission}
      onReturn={truth.confirmed ? () => { const current=useBattleStore.getState(); current.continueOnboarding();
        if (useBattleStore.getState().screen === "war-table") void current.loadFoundationProgression(); } : undefined}
      squadStanding={results.squadStanding} squadDeployed={results.squadDeployed}
      onAction={() => {
        const current = useBattleStore.getState();
        if (current.progressionCommitPending || current.screen !== "results") return;
        const confirmed = storyResultTruth(current.progression,current.storySave,current.currentRunKey,current.selectedMissionId,false,null).confirmed;
        current.continueOnboarding();
        if (confirmed && useBattleStore.getState().screen === "war-table") {
          const next = commandPurpose(useBattleStore.getState().progression,true).primary;
          if (next) openPurposeBrief(next);
          // Commander settlement returns the pre-normalization next-operation
          // snapshot. Refresh only after leaving the confirmed result, never
          // change locked flags locally or automatically enter a new mission.
          else void current.loadFoundationProgression();
        }
      }}
    />;
  }
  if (resultFieldContext?.replayChallenge || recordedFieldResult?.replayChallenge) {
    const verified = recordedFieldResult?.replayChallenge === "carrier-jam-v1" ? recordedFieldResult : null;
    const paired = verified?.recoveryRoute === "paired";
    const rematch = foundationCompleted && canOpenCarrierJam(progression);
    const route = verified?.victory ? verified.recoveryRoute : null;
    const retryLabel = route === "paired" ? "Practice hunting the carrier" :
      route === "carrier-down" ? "Practice a paired extraction" : "Retry Carrier Jam practice";
    const retryHint = route === "paired" ? "Take down the jammer carrier before recovering the relay." :
      route === "carrier-down" ? "Keep a standing ally directly beside you when recovering, without taking down the carrier." :
      "Either take down the jammer carrier or recover with a standing ally directly beside you.";
    return <div className="t-fill"><Background dim={0.6}/><div className="t-overlay t-results-overlay">
      <section className="t-modal t-panel t-results" aria-label="Carrier Jam result">
        <span className="t-kicker">RELAY RECOVERY · CARRIER JAM</span>
        <h2 className="t-title">{verified ? verified.victory ? "Recovery recorded" : "Defeat recorded" : "Awaiting field record"}</h2>
        {verified ? <>
          <p>{verified.victory ? paired ? "You recovered in formation while the jammer was still transmitting." : "Your squad took down the carrier and recovered the relay." : "Your squad fell before recovering the relay."} Practice awards no progression.</p>
          <button type="button" className="t-btn t-btn-primary" onClick={() => rematch ?
            useBattleStore.getState().openOperationBrief("field-relay-recovery", undefined, undefined, true) : backToHub()}
            disabled={progressionCommitPending}>
            {rematch ? retryLabel : "Return to War Table"}</button>
          {rematch ? <><p>{retryHint}</p><button type="button" className="t-btn" disabled={progressionCommitPending} onClick={reviewSpecialOps}>SPECIAL OPERATIONS</button></> : null}
        </> : <button type="button" className="t-btn" disabled={progressionCommitPending} onClick={() => void saveFieldResult()}>{progressionCommitPending ? "Recording…" : "Retry recording"}</button>}
        {progressionError ? <p role="alert">{progressionError}</p> : null}
      </section></div></div>;
  }
  const ordinaryFieldOp = fieldOp && !chapterMode && !confirmedVariant && !veteranReceipt &&
    !selectedMasteryChallenge && !selectedVeteranChallenge &&
    !resultFieldContext?.masteryChallenge && !resultFieldContext?.lockdownPlan && !resultFieldContext?.veteranChallenge;
  if (ordinaryFieldOp) return <div className="t-fill"><Background dim={0.6} /><div className="t-overlay t-results-overlay">
    <FieldOpResults victory={fieldVictory} missionName={mission.name}
      plate={fieldVictory ? PRESENTATION.resultsPlate : PRESENTATION.operationPlate}
      receipt={recordedFieldResult} milestone={recordedFieldMilestone} pending={progressionCommitPending} error={progressionError}
      failure={failure} consequence={s3Proof}
      defeatAdvice={recordedFieldResult ? interceptLossAdvice(recordedFieldResult,
        useBattleStore.getState().confirmedFieldLossSnapshot(recordedFieldResult.runId, recordedFieldResult.missionId)) : null}
      nextObjective={decision?.detail}
      reachRendNext={reachRendNext}
      actions={recordedFieldResult ? <>{decisionActions}
        {!decision?.action?.resume && (recordedFieldResult.atlasPointsGranted === 1 || recordedFieldResult.contractAward ||
          recordedFieldResult.masteryChanges?.some(change=>change.stage > change.beforeStage || change.veteran?.unlocked || change.fieldMastery?.unlocked)) ?
          <button type="button" className="t-btn" data-review-earned-build="true" disabled={progressionCommitPending}
            onClick={reviewDevelopment}>Review earned development</button> : null}
        {decision?.action ? <button type="button" className="t-btn" disabled={progressionCommitPending} onClick={backToHub}>WAR TABLE</button> : null}</> : <button type="button" className="t-btn t-btn-primary" disabled={progressionCommitPending} onClick={() => void saveFieldResult()}>{progressionCommitPending ? "Recording..." : "Retry saving result"}</button>}>
      {recordedFieldResult ? <details className="t-detail"><summary>Progression & eligibility</summary>
        <p>{fieldResultPurpose(recordedFieldResult).future}</p>
        <p>Challenge: {recordedFieldResult.legacyReport ? "Unmeasured in this receipt" : recordedFieldResult.challengeSuccess ? `Met · +${recordedFieldResult.challengeBonus} Commander bonus recorded` : "Not met"}.</p>
        {recordedFieldResult.directiveTier === "advanced" ? <p>ADVANCED · {directiveSetLabel(recordedFieldResult.directiveSet)} · {recordedFieldResult.firstCycleAdvanced ? "Secured this rotation" : recordedFieldResult.victory ? "Replay recorded" : "Failed attempt recorded"}.</p> : null}
        {recordedFieldResult.advancedUnlocked ? <p>Advanced directives unlocked.</p> : null}
        {recordedFieldResult.unlockedApproaches.includes("south") ? <p>South approach unlocked.</p> : null}
        <MasteryFeedback changes={recordedFieldResult.masteryChanges} victory={recordedFieldResult.victory} />
        {progression?.playerGrowth && results.victory && progression.playerGrowth.earnedPoints > progression.playerGrowth.spentPoints ? <p>{progression.playerGrowth.earnedPoints - progression.playerGrowth.spentPoints} SKILL POINTS AVAILABLE · Total unspent balance, not points earned this run. Open the War Table Skillbook to spend them.</p> : null}
      </details> : null}
      <details className="t-detail"><summary>Combat details</summary>
        {buildProof}
        <PlayerIdentityCard />
        <dl className="t-stats"><div><dt>Turns</dt><dd>{results.turns}</dd></div><div><dt>Eliminated</dt><dd>{results.hostilesEliminated}</dd></div><div><dt>Squad standing</dt><dd>{results.squadStanding} / {results.squadDeployed}</dd></div><div><dt>Damage taken</dt><dd>{results.damageTaken}</dd></div></dl>
        <p>Challenge objective: {mission.challenge?.label || "No optional challenge"}</p>
        {acceptedS3Run && s3Trials.length ? <section aria-label="Verified optional training">{s3Trials.map(trial => <div key={trial.id}><strong>{trial.title}</strong><p>{trial.evidence}</p></div>)}<small>Training evidence is session-only; no extra rewards are awarded.</small></section> : null}
      </details>
    </FieldOpResults>
  </div></div>;
  const specialKind = !chapterMode && fieldOp && (confirmedVariant || veteranReceipt ||
    selectedMasteryChallenge || selectedVeteranChallenge ||
    resultFieldContext?.masteryChallenge || resultFieldContext?.lockdownPlan || resultFieldContext?.veteranChallenge)
    ? (veteranReceipt || selectedVeteranChallenge || resultFieldContext?.veteranChallenge ? "extraction" : "lockdown") : null;
  if (specialKind) return <div className="t-fill"><Background dim={0.6} /><div className="t-overlay t-results-overlay">
    <SpecialFieldOpResults kind={specialKind} victory={fieldVictory} missionName={mission?.name || "FIELD OP"}
      plate={fieldVictory ? PRESENTATION.resultsPlate : PRESENTATION.operationPlate}
      receipt={recordedFieldResult} milestone={recordedFieldMilestone} pending={progressionCommitPending} error={progressionError}
      failure={failure} nextObjective={decision?.detail}
      actions={recordedFieldResult ? decisionActions :
        <button type="button" className="t-btn t-btn-primary" disabled={progressionCommitPending}
          onClick={() => void saveFieldResult()}>{progressionCommitPending ? "Recording..." : "Retry saving result"}</button>}>
      <details className="t-detail" data-special-evidence="true"><summary>Full field record &amp; combat evidence</summary>
        {recordedFieldResult ? <FieldResultFeedback result={recordedFieldResult} /> : <p>Progress is not confirmed without a matching server receipt.</p>}
        {recordedFieldResult && s3Return ? <section className="t-panel t-s3-after-action" aria-label="Confirmed consequence and next tactical goal">
          <span className="t-kicker">AFTER ACTION · SERVER RECORDED</span>
          {s3Proof ? <div className="t-s3-world-proof"><strong>{s3Proof.label}</strong><p>{s3Proof.detail}</p></div> : <p>No new persistent world change confirmed by this result.</p>}
          <div className="t-s3-next"><span className="t-kicker">ONE NEXT GOAL</span><strong>{s3Return.title}</strong><p>{s3Return.reason}</p></div>
        </section> : null}
        <PlayerIdentityCard />
        <dl className="t-stats"><div><dt>Turns</dt><dd>{results.turns}</dd></div><div><dt>Eliminated</dt><dd>{results.hostilesEliminated}</dd></div>
          <div><dt>Squad standing</dt><dd>{results.squadStanding} / {results.squadDeployed}</dd></div>
          <div><dt>Damage taken</dt><dd>{results.damageTaken}</dd></div></dl>
        {buildProof}
        {acceptedS3Run && s3Trials.length ? <section aria-label="Verified optional training">{s3Trials.map(trial => <div key={trial.id}><strong>{trial.title}</strong><p>{trial.evidence}</p></div>)}</section> : null}
        {progression?.playerGrowth && recordedFieldResult && results.victory && progression.playerGrowth.earnedPoints > progression.playerGrowth.spentPoints ?
          <p className="t-special-balance">{progression.playerGrowth.earnedPoints - progression.playerGrowth.spentPoints} SKILL POINTS AVAILABLE · Total unspent balance, not a reward from this run.</p> : null}
      </details>
    </SpecialFieldOpResults>
  </div></div>;
  const report = <>
          {buildProof}
          {acceptedS3Run && s3Trials.length ? <section className="t-panel" aria-label="Verified optional training"><span className="t-kicker">OPTIONAL TRAINING · CONFIRMED THIS RUN</span>{s3Trials.map(trial => <div key={trial.id}><strong>{trial.title}</strong><p>{trial.evidence}</p></div>)}<small>Training evidence is session-only; no extra rewards are awarded.</small></section> : null}
          <PlayerIdentityCard />
          <dl className="t-stats">
            <div>
              <dt>Turns</dt>
              <dd>{String(results.turns).padStart(2, "0")}</dd>
            </div>
            <div>
              <dt>Eliminated</dt>
              <dd>{results.hostilesEliminated}</dd>
            </div>
            <div>
              <dt>Squad standing</dt>
              <dd>{results.squadStanding} / {results.squadDeployed}</dd>
            </div>
            <div>
              <dt>Damage taken</dt>
              <dd>{results.damageTaken}</dd>
            </div>
          </dl>
          {progression?.playerGrowth && results.victory && ((fieldOp && recordedFieldResult) || (campaignMission && recordedCampaignResult)) && progression.playerGrowth.earnedPoints > progression.playerGrowth.spentPoints ? (
            <section className="t-growth-result" aria-label="Server confirmed Skillbook progression">
              <span className="t-kicker">SERVER-CONFIRMED PROGRESSION</span>
              <strong>{progression.playerGrowth.earnedPoints - progression.playerGrowth.spentPoints} SKILL POINTS AVAILABLE</strong>
              <small>First-time mission clears add one point. Spend available points on the War Table Skillbook before your next deployment.</small>
            </section>
          ) : null}
  </>;
  return (
    <div className="t-fill">
      <Background dim={0.6} />
      <div className="t-overlay t-results-overlay">
        <div className={`t-modal t-panel t-results ${campaignVictory ? "is-victory" : "is-failure"}`}>
          <header className="t-outcome-hero"><img className="t-results-plate" src={campaignVictory ? PRESENTATION.resultsPlate : PRESENTATION.operationPlate} alt="" aria-hidden="true" /><span className="t-outcome-stamp">{campaignVictory ? "MISSION SECURED" : "MISSION LOST"}</span>
          <div className="t-kicker">{fieldOp ? `FIELD OP / ${mission.name}` : (campaignConfirmed || operationVictory) && mission ? mission.name : sessionVictory ? encounter.operationName : "Broken Signal"}</div>
          <h2 className="t-title">{recordedFieldResult?.masteryChallenge ? results.victory ? 'RELAY LOCKDOWN COMPLETE' : 'RELAY LOCKDOWN FAILED' : campaignConfirmed ? campaignVictory ? "VICTORY" : "DEFEAT" : campaignMission ? results.victory ? mission?.objectiveType === "BOSS" ? "DEAD RELAY SECURED" : "OBJECTIVE SECURED" : "MISSION FAILED" : fieldOp ? results.victory ? "FIELD OP COMPLETE" : "FIELD OP FAILED" : operationVictory ? mission?.objectiveType === "BOSS" ? "SIGNAL COMMANDER DOWN" : mission?.objectiveType === "RECOVER" ? "OBJECTIVE COMPLETE" : isFirstClear ? "BREACH CLEARED" : "BREACH REPLAY COMPLETE" : trainingVictory ? encounter.resultsTitle : results.victory ? "BATTLE WON" : "BATTLE LOST"}</h2></header>
          {sessionVictory ? (
            <p style={{ color: "var(--t-muted)", margin: "0 0 1.1rem" }}>{fieldOp ? null : operationVictory ? mission?.objectiveType === "RECOVER" ? isFirstClear ? "Continue to unlock SIGNAL COMMANDER." : "SIGNAL RECOVERED." : mission?.objectiveType === "ELIMINATE" ? isFirstClear ? "RECOVER AVAILABLE." : null : null : encounter.resultsNote}</p>
          ) : null}
          {trainingVictory ? <p className="t-brief-purpose-meta">
            {finalTrainingVictory
              ? "This was a training win, not a campaign clear. Save it to see your next eligible reward at the War Table."
              : "Training teaches combat. Campaign and Field Ops rewards come after Tactical Foundation."}
          </p> : null}
          {operationVictory && mission?.missionId === "broken-signal-breach" ? <p style={{ color: routingTraceAcquired || progression?.intel?.routingTrace ? "var(--t-accent)" : "var(--t-faint)", margin: "0 0 0.8rem" }}>ROUTING TRACE — {routingTraceAcquired || progression?.intel?.routingTrace ? "ACQUIRED" : "MISSED"}</p> : null}
          {operationVictory && !campaignMission && !chapterMode && mission?.objectiveType === "BOSS" ? <p style={{ color: "var(--t-accent)", margin: "0 0 0.8rem" }}>{isFirstClear ? mission.resultsCopy : progression?.operations?.[DEAD_RELAY.operationId] ? "BROKEN SIGNAL CLEARED · THE DEAD RELAY CAMPAIGN AVAILABLE" : "BROKEN SIGNAL remains CLEARED · ARCHIVE AVAILABLE · NEXT OPERATION SLOT EMPTY / UNASSIGNED"}</p> : null}
          {chapterMode ? <div className="t-panel" role="status">
            <strong>{recordedChapterResult ? "CHAPTER RESULT RECORDED" : progressionCommitPending ? "RECORDING CHAPTER RESULT…" : "CHAPTER RESULT NOT YET RECORDED"}</strong>
            <p>{recordedChapterResult ? `GHOST SIGNAL · ${recordedChapterResult.stageRecorded}/3 operations recorded.${recordedChapterResult.chapterComplete?" RECON Intel ready for a qualifying encounter.":""}` : "Only server-recorded results advance this chapter."}</p>
          </div>:null}
          {!chapterMode && fieldOp ? <div>

            {!results.victory ? <p>{fieldFailureCopy(failureReason, mission.objectiveType)} No clear or commander progress earned.</p> : null}
            {recordedFieldResult ? <FieldResultFeedback result={recordedFieldResult} /> : <p role="status">{progressionCommitPending ? "Recording result…" : "Result not recorded yet."}</p>}
          </div> : null}

          {!chapterMode && fieldOp ? <details className="t-detail"><summary>Challenge objective</summary><p>{mission.challenge?.label}</p></details> : null}
          {campaignConfirmed ? <TacticalLootReveal result={parseLootHonors(campaignConfirmed.lootAndHonors,campaignConfirmed.runId,campaignConfirmed.missionId,campaignConfirmed.victory)} /> : null}
          {campaignConfirmed&&acceptedReplay?.runId===campaignConfirmed.runId
            ? <ReplayResult run={acceptedReplay!} confirmed={campaignConfirmed.victory}/> : null}
          {campaignConfirmed?.victory ? <CampaignLadderResult key={campaignConfirmed.runId} runId={campaignConfirmed.runId} rewardId={campaignConfirmed.missionId}/> : null}
          {campaignConfirmed?.prestigeReward ? <OraclePrestigeReveal award={campaignConfirmed.prestigeReward}/> : null}
          {originTransmission}
          {campaignConfirmed ? <section className="t-campaign-result-impact" role="status">
            <span className="t-kicker">WHAT CHANGED</span>
            <strong>{s3Proof?.label || (recordedCampaignResult?.victory ? "VICTORY SAVED" : "DEFEAT SAVED")}</strong>
            {recordedCampaignResult?.atlasPointsGranted===1?<p>+1 SIGNAL ATLAS POINT · First verified clear</p>:null}
            {s3Proof ? <p>{s3Proof.detail}</p> : recordedCampaignResult?.victory && !recordedCampaignResult.intelEarned && mission?.missionId === "dead-relay-courier" ? <p>Courier stopped. No Courier Trace earned this run.</p> : null}
          </section> : !chapterMode && campaignMission ? <div className="t-panel t-deploy-overview" role="status">
            <strong>{progressionCommitPending ? "RECORDING CAMPAIGN RESULT..." : "RESULT AWAITS SERVER RECORD"}</strong>
          </div> : null}
          {s3Return && !campaignMission ? <section className="t-panel t-s3-after-action" aria-label="Confirmed consequence and next tactical goal" data-s3-receipt={acceptedS3Run}>
            <span className="t-kicker">AFTER ACTION · SERVER RECORDED</span>
            {s3Proof ? <div className="t-s3-world-proof"><strong>{s3Proof.label}</strong><p>{s3Proof.detail}</p></div> : null}
            <div className="t-s3-next"><span className="t-kicker">ONE NEXT GOAL</span><strong>{s3Return.title}</strong><p>{s3Return.reason}</p></div>
          </section> : null}
          {!campaignConfirmed ? report : null}
          {receipt && !receipt.victory ? <p className="t-fr-outcome">{failure}</p> : null}
          {decision ? <div className="t-fr-next"><span className="t-kicker">WHAT’S NEXT</span><p>{decision.detail}</p></div> : null}
          <div className="t-brief-actions t-result-actions">
            {chapterMode ? (recordedChapterResult ? decisionActions
              : <button type="button" className="t-btn t-btn-primary" disabled={progressionCommitPending} onClick={()=>void saveChapterResult()}>{progressionCommitPending?"RECORDING…":"RECORD CHAPTER RESULT"}</button>
            ) : campaignMission ? (campaignConfirmed ? decisionActions
              : <button type="button" className="t-btn t-btn-primary" disabled={progressionCommitPending} onClick={() => void saveCampaignResult()}>
                {progressionCommitPending ? "Recording..." : results.victory ? "SAVE VICTORY" : "RECORD FAILURE"}
              </button>
            ) : sessionVictory ? (
              <>
                <button type="button" className="t-btn t-btn-primary" onClick={() => continueOnboarding()} disabled={progressionCommitPending}>
                  {progressionCommitPending ? "Saving…" : fieldOp ? "Save clear / Field Ops" : finalTrainingVictory ? "Save training & view War Table" : operationVictory || hasNext ? "Continue" : "Return to Tactical Ops"}
                  {finalTrainingVictory || operationVictory || hasNext ? <ChevronRight className="t-ico" /> : null}
                </button>
                <button type="button" className="t-btn" onClick={replay} disabled={progressionCommitPending}>
                  {fieldOp ? "Save clear / Replay" : trainingVictory ? "Replay training drill" : "Replay mission"}
                </button>
              </>
            ) : (
              <>
                <button type="button" className="t-btn t-btn-primary" onClick={replay}>
                  Replay operation
                </button>
                <button type="button" className="t-btn" onClick={backToHub}>
                  Return to Tactical Ops
                </button>
              </>
            )}
          </div>
          {campaignConfirmed ? <details className="t-detail"><summary>Combat report · this device</summary>{report}</details> : null}
          {progressionError ? <p style={{ color: "var(--t-enemy)", margin: "0.8rem 0 0" }}>{progressionError}</p> : null}
        </div>
      </div>
    </div>
  );
}

function Defeat() {
  const failureReason = useBattleStore((s) => s.battle.failureReason);
  const mission = getMissionDef(useBattleStore((s) => s.selectedMissionId));
  const commanderDefeat = useBattleStore(s=>s.currentRunKey!==null &&
    s.originConfirmedCommanderDefeat===s.currentRunKey);
  const unresolvedCommander=useBattleStore(s=>s.progression?.operations?.["broken-signal"]?.missions["broken-signal-commander"]==="available");
  const pending=useBattleStore(s=>s.progressionCommitPending);
  const error=useBattleStore(s=>s.progressionError);
  const leave=useBattleStore(s=>s.leaveCommanderDefeat);
  const fieldOp = mission?.activity === "FIELD_OP";
  const replay = useBattleStore((s) => s.replay);
  const backToHub = useBattleStore((s) => s.backToHub);
  return (
    <div className="t-fill">
      <Background dim={0.7} />
      <div className="t-overlay">
        <div className="t-modal t-panel">
          <div className="t-kicker" style={{ color: "var(--t-enemy)" }}>
            {fieldOp ? `FIELD OP / ${mission.name}` : "Broken Signal"}
          </div>
          <h2 className="t-title">{fieldOp ? "FIELD OP FAILED" : "Operation Failed"}</h2>
          {commanderDefeat && unresolvedCommander && mission?.missionId==="broken-signal-commander"
            ? <OriginTransmission id="O1-F03" autoStart={false}/> : null}
          <p style={{ color: "var(--t-muted)", margin: "0 0 1.1rem" }}>{fieldOp ? fieldFailureCopy(failureReason, mission.objectiveType) : "All allied units are down."}</p>
          {commanderDefeat && pending?<p role="status">Recording defeat…</p>:null}
          {commanderDefeat && error?<p role="alert">{error}</p>:null}
          <div className="t-brief-actions" style={{ justifyContent: "center" }}>
            <button type="button" className="t-btn t-btn-primary" disabled={pending} onClick={()=>commanderDefeat?void leave(true):replay()}>
              <RotateCcw className="t-ico" /> Retry
            </button>
            <button type="button" className="t-btn" disabled={pending} onClick={()=>commanderDefeat?void leave(false):backToHub()}>
              Return
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Op03ReplayResult({returnToReplay}:{returnToReplay:()=>void}){
 const s=useBattleStore();
 const run=s.replayRun;
 if(!run||run.operationId!=="op03"||run.runId!==s.currentRunKey)return null;
 return <section className="t-panel t-wt-section t-replay" aria-label="Operation 03 replay result">
   <p className="t-kicker">{replayModeLabel(run.mode)} · Operation 03</p>
   <h2>{s.replayOutcome==="victory"?"Replay secured":s.replayOutcome==="defeat"?"Replay defeated":"Awaiting server record"}</h2>
   <p>The recorded canonical route remains unchanged.</p>
   <ReplayResult run={run} confirmed={s.replayOutcome==="victory"} receipt={s.replayReceipt}/>
   {s.replayOutcome==="defeat"?<p>No campaign replay rewards. Your weekly allowance is unchanged.</p>:null}
   {s.c1Error?<p role="alert">{s.c1Error}</p>:null}
   {!s.replayOutcome?<button type="button" className="t-btn" disabled={s.busy} onClick={()=>void s.settleOp03Replay()}>{s.busy?"Recording…":"Retry confirmation"}</button>:null}
   {s.replayOutcome?<button type="button" className="t-btn t-btn-primary" disabled={s.busy||s.progressionCommitPending} onClick={returnToReplay}>Choose another Silent Route replay</button>:null}
   <button type="button" className="t-btn" disabled={s.busy} onClick={s.backToHub}>Return to War Table</button>
 </section>;
}

export function TacticalApp({defense,arenaEntry}:{defense?:{state:ArenaState; id:string; pending:boolean};arenaEntry?:ArenaState}={}) {
  const [, refreshSpine] = useState(0);
  useEffect(() => firstSession()?.subscribe(() => refreshSpine(n => n + 1)), []);
  const receipt = firstSession()?.view().result;

  const screen = useBattleStore((s) => s.screen);
  const [returnTarget,setReturnTarget]=useState<WarTableReturn>(null);
  const [careerReturn,setCareerReturn]=useState<CareerReturn|null>(null);
  const [careerOrigin,setCareerOrigin]=useState<CareerReturn|null>(null);
  useEffect(()=>{if(screen!=="war-table"){setReturnTarget(null);setCareerReturn(null)}},[screen]);
  useEffect(()=>{if(screen!=="brief")setCareerOrigin(null)},[screen]);
  const returnToWarTable=(target:WarTableReturn,context:CareerReturn|null=null)=>{
    const state=useBattleStore.getState();
    if(state.busy||state.progressionCommitPending) return;
    state.backToHub();
    if(useBattleStore.getState().screen==="war-table"){setReturnTarget(target);setCareerReturn(context);setCareerOrigin(null)}
  };
  const backToCareer=()=>returnToWarTable("squad",careerOrigin);
  const reviewUnitMastery=(unitId:string)=>returnToWarTable("squad",{unitId,view:"mastery"});
  const reviewSpecialOps=()=>returnToWarTable("challenges");
  const reviewDevelopment=()=>returnToWarTable("squad");
  const returnToReplay=()=>returnToWarTable("replay");
  const [arena,setArena]=useState<ArenaState|null>(defense?.state??arenaEntry??null);
  useEffect(()=>{if(defense||arenaEntry)setArena(defense?.state??arenaEntry??null);},[defense,arenaEntry]);
  useEffect(()=>{if(screen!=="war-table")setArena(null);},[screen]);
  const replayOp03=useBattleStore(s=>s.replayRun?.operationId==="op03"&&s.replayRun.runId===s.currentRunKey);
  const lastHowl = useBattleStore((s) => s.lastHowl);
  const siegePractice=useBattleStore(s=>s.siegePractice);
  const squadDefense=useBattleStore(s=>s.squadDefense);
  // The defense screen uses its existing close actions. On its next War Table
  // mount, return to the mode selector without storing a new navigation route
  // in the combat store or changing any accepted-operation behavior.
  const previousDefenseScreen=useRef(false);
  const inDefense=!!(squadDefense||siegePractice);
  useLayoutEffect(()=>{previousDefenseScreen.current=inDefense&&(screen==="battle"||screen==="results");},[inDefense,screen]);
  const selectSkill = useBattleStore((s) => s.selectSkill);
  const skipTurn = useBattleStore((s) => s.skipTurn);
  const muted = useBattleStore((s) => s.muted);

  useEffect(() => {
    if (loadMuted()) {
      useBattleStore.setState({ muted: true });
      setMuted(true);
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (arena) return;
      if (document.querySelector("#tacticalOpsRoot dialog[data-op03-cinematic][open], #tacticalOpsRoot dialog[data-origin-cinematic][open]")) return;
      const st = useBattleStore.getState();
      const actor = st.battle.units.find((u) => u.id === st.battle.activeId);
      if (e.key === "1" && actor) selectSkill(actor.skillIds[0]);
      if (e.key === "2" && actor) selectSkill(actor.skillIds[1]);
      if (e.key === "3" && actor) selectSkill(actor.skillIds[2]);
      if (e.key === "s" || e.key === "S") skipTurn();
    };
    window.addEventListener("keydown", onKey);
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", unlock);
    };
  }, [selectSkill, skipTurn, arena]);

  useEffect(() => {
    setMuted(muted);
  }, [muted]);

  return (
    <div className="t-shell" data-screen={receipt?.confirmed ? "results" : screen}>
      {receipt?.confirmed ? <RecordedFirstResult receipt={receipt} /> : <>
      {screen === "hub" ? <Hub /> : null}
      {screen === "war-table" ? arena ? <TacticalArena key={arena===defense?.state?defense.id:"arena"} initial={arena}
        defense={arena===defense?.state?defense:undefined} onExit={()=>setArena(null)}/> : <WarTable openArena={setArena} returnTarget={returnTarget??(previousDefenseScreen.current?"squad-defense":null)} careerReturn={careerReturn} onCareerBrief={setCareerOrigin}/> : null}
      {screen === "brief" ? useBattleStore.getState().selectedMissionId===COUNTERSTRIKE_ID ? <CounterstrikeBrief/> : <Brief careerOrigin={careerOrigin} onCareerBack={backToCareer} onReviewMastery={reviewUnitMastery}/> : null}
      {screen === "battle" ? <><BattleScreen />{!replayOp03?<><DeadAirArrival key={"dead:"+useBattleStore.getState().currentRunKey}/><C1ArrivalCinematic key={useBattleStore.getState().currentRunKey}/></>:null}</> : null}
      {screen === "sector" ? <Sector /> : null}
      {screen === "results" ? squadDefense ? <SquadDefenseResults/> : siegePractice ? <RelaySiegePracticeResults/> : replayOp03 ? <Op03ReplayResult returnToReplay={returnToReplay}/> : isDeadAirRun(useBattleStore.getState().currentRunKey) ? <DeadAirResults/> : isColdRun(useBattleStore.getState().currentRunKey) ? <C1CampaignResults/> : useBattleStore.getState().selectedMissionId===COUNTERSTRIKE_ID ? <CounterstrikeResults reviewSpecialOps={reviewSpecialOps}/> : lastHowl ? <LastHowlResults view={lastHowl} reviewSpecialOps={reviewSpecialOps} /> : <Results reviewSpecialOps={reviewSpecialOps} reviewDevelopment={reviewDevelopment}/> : null}
      {screen === "defeat" ? <Defeat /> : null}
      </>}
    </div>
  );
}
