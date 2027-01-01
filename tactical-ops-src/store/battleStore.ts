import {loadDefenseAuthority,defenseAuthorityScope,sameAuthorityScope,authorityCursor,createAuthorityReplay,admitDefense,settleDefense,confirmedDefenseResult,type DefenseAuthorityState,type DefenseAuthorityStage,type DefenseAuthorityReceipt} from "../host/squadDefenseAuthority";
import {permanentSkill} from "../data/permanentSkillCatalog";
import type {SkillSlot} from "../combat/types";
import {permanentSkillsEnabled,confirmedPermanentAction,permanentProtocol,permanentSelectionAtSlot,permanentSelectedForUnit,type PermanentAction,type PermanentChoice} from "../data/permanentSkillSpecializations";
import {loadPermanentSkillProjection,savePermanentSkillChoice} from "../host/permanentSkillAuthority";
import {SquadDefense,SQUAD_DEFENSE_ID,squadDefenseEnabled,DEFENDERS,blankPlacement,legalPlacement,defenseSetupBattle,defenseKit,type DefenderId,type DefensePlacement,type DefenseView} from "../combat/squadDefense";
import {RealtimeDefense,REALTIME_DEFENSE_ID,realtimeDefenseEnabled,RT_MAP_LARGE,RT_TICK_MS,rtBlankPlacement,rtLegalPlacement,rtDefenseKit,rtCombatUnit,rtSetupBattle,type RTMap,type RTDefenseView,type RTPlacement} from "../combat/realtimeDefense";
import {spatialTrainingMap,SPATIAL_TRAINING_MAP_ID,SPATIAL_PRECISION_TRAINING_MAP_ID} from "../data/spatialTrainingMap";
import {loadPersonalDefense,personalDefenseEnabled,personalDefenseErrorMessage,type PersonalDefense} from "../host/realtimePersonalLoadout";
import {applyTrainingVariants,trainingVariantsFor,type TrainingVariantId,type TrainingVariantChoices} from "../data/trainingSkillVariants";
import {tacticalPetDef} from "../data/companion";
import {withTacticalPetArchetype} from "../data/tacticalPetArchetypes";
import {UNIT_DEFS} from "../data/units";
import {defenseChallengeEnabled,stageFor,challengeVersion,restartChallengeCursor,challengeProgress,nextChallengeCursor,mergeDefenseSessionRecord,newSessionChallengeCursor,type DefenseChallengeCursor,type DefenseSessionRecord,type CheckpointOrigin} from "../data/defenseChallenge";
import {RelaySiegePractice,relaySiegePracticeEnabled,RELAY_SIEGE_PRACTICE_ID,type RelaySiegeView,type SiegeFormation} from "../combat/relaySiegePractice";
import {emitAcceptedCombatV3} from "../ui/combatFxV3/receipt";
import { queueLootBeat, queueRewardBeat } from "../ui/rewardPresentation";
import {commandOp03Replay,finishOp03Replay,readReplayBinding,resumeOp03Replay,startOp03Replay,type ReplayBinding,type ReplayPick,type ReplayOutcome,type ReplayReceipt} from "../host/campaignReplay";
import {DEAD_AIR_ID,DEAD_AIR_DISPLAY,isDeadAirRun,loadC11State,loadC11Combat,startC11,commandC11,finishC11,type C11State,type C11Mode,type C11Command,type C11Combat,type C11Receipt,type C11Objective,type C11Interaction} from "../host/campaignC11";
import type {Plan} from "../host/campaignC1";
import {COLD_ID,COLD_APPROACH_DISPLAY,isColdRun,loadC1Preview,loadC1Combat,startC1Combat,sendC1Command,finishC1,c1Error,type C1Preview,type C1Receipt} from "../host/campaignC1";
import { ATLAS_CATALOG } from "../data/atlas/rules";
import {confirmedFieldReceipt,canOpenCarrierJam,unresolvedOperation,authoritySupported,settlementGuidance,ONLINE_OBJECTIVE,campaignObjective} from '../host/operationAuthority';
import {COUNTERSTRIKE_ID,COUNTERSTRIKE_PREFIX,COUNTERSTRIKE_MISSION,type CounterstrikeResult} from "../data/counterstrike";
import {startCounterstrike} from "../host/foundationProgression";
import { companionRunLocked, masteryRecord } from "../data/packMastery";
import { recordFieldcraft } from "../ui/fieldcraft";
import { growthPreviewBase, rankChanges } from "../data/buildPreview";
import { growthHero,type HeroId } from "../data/playerGrowth";
import {projectedTreeEquipment,treeEquipmentEnabled,treeEquipmentLegalChoice,treeEquipmentSelection,treeEquipmentUnlocked,type TreeEquipmentChoice} from "../data/skillTreeEquipment";
import { canSelectLungeDoctrine, resolveGrowthSkill, type GrowthSnapshot, type LungeDoctrine } from "../data/playerGrowth";
import { withFieldRend, type FieldRend } from "../data/fieldContracts";
import { fieldReport, type DeploymentApproach, type DirectiveTier, type FieldContext, type FieldResult } from "../data/fieldOps";
import { create } from "zustand";
import type { BattleEvent, BattleState, Cell, CombatUnit, Screen } from "../combat/types";
import { a1Range, planAi, applyAi, previewQueue, reachableCells, startBattle, tryMove, trySkill, trySkip, tryRecover, advanceToNext } from "../combat";
import { availableSkills, unitSkills } from "../combat/skills";
import { skillNeedsTargetPick, validTargetIds } from "../combat/targeting";
import { getSkill } from "../data/skills";
import { howlMotionAllowed } from "../ui/howlPressure";
import { sfx, setMuted as persistMute, isMuted } from "../audio";
import { applyIdentityToAlpha, hydrateEquippedState, identityCache, resolvePlayerIdentity, type PlayerIdentity } from "../host/identity";
import type { RecoverCommand, RecoverView } from "../combat/recoverAuthority";
import { prepareLastHowlRoster, type LastHowlView } from "../combat/lastHowlAuthority";
import type { FieldLegacyMilestone } from "../data/fieldLegacy";
import {
  FoundationProgressionError,
  type FoundationProgressionState,
  continueOperationMission,
  continueFoundationRun,
  createFoundationRequestId,
  loadFoundationProgression,
  loadRecoverBattle,
  requestLastHowl,
  sendRecoverCommand,
  isRecoverAuthorityRun,
  startOperationMission,
  startFoundationRun,
  saveTeammateSidegrade,
  saveFieldRend,
  savePackMastery,
  upgradePlayerGrowth,
  respecPlayerGrowth,
  saveLungeDoctrine,
  type CampaignResult,
  type CampaignReport,
  type ChapterResult,
  chooseTacticalDoctrine,
  abandonLegacyChapterRun,
  startSignalTrial,
  continueSignalTrial,
} from "../host/foundationProgression";
import { VERSION } from "../version";
import { confirmedPathfinderMove, confirmedSkillMoment, type CombatMoment } from "../ui/combatIdentity";
import { spriteEvents, pathfinderFx, fx, combatFxContactMs, type CombatFx } from "../ui/combatFxAtlas";
import {confirmedHitConsequence,confirmedCounterConsequence,type CombatConsequence} from "../ui/combatConsequences";
import {enemyScene, type EnemyScene} from "../ui/enemyAttackPresentation";
import { confirmCombatPresentationContact, endCombatPresentation, observeConfirmedCombatFrame, observeConfirmedPresentation,
  readCombatPresentation, type CombatFrameKey } from "../ui/combatPresentation/observer";
import { newS3Proof, recordS3Skill, recordS3Hold, type S3CombatProof } from "../ui/s3CombatProof";
import {
  DEFAULT_ONBOARDING_STAGE,
  getOnboardingEncounter,
  resolveDeploySpawns,
  type OnboardingEncounterId,
} from "../data/onboarding";
import { g2HoldRevisionForRequest, surviveRevisionForRequest, missionForContext, missionBattleRules, applyChapterIntelToRules, missionSpawnsForSquad, type MissionDef, type CampaignContext, DEAD_RELAY, COMMANDER_REINFORCEMENT, getMissionDef, recoverSpawnsForSquad, commanderSpawnsForSquad, type MissionStatus } from "../data/operations";
import type { SpawnSpec } from "../data/units";
import { relayPressureMission } from "../data/relayPressure";
import { SIGNAL_TRIAL_RULESET, signalTrialRevision, type SignalTrialResult } from "../data/signalTrials";
import { applyFoundationCombatProfile, applyRunCombatProfile } from "../combat/combatProfileV3";
import { TACTICAL_VNEXT_ENABLED, TACTICAL_VNEXT_RULESET, selectAcceptedIntentRules, type IntentPlan } from "../combat/intentContract";
import { BATTLEFIELD_VNEXT_PREVIEW, selectAcceptedBattleRules } from "../combat/types";
import { emptyThreatCycle, markAlliedReaction, pruneInvalidThreats, queueEnemyThreat, resolveEnemyThreat, interruptLockedThreatAfterControl, type ThreatCycle } from "../combat/intentScheduler";
import type { KodaSidegrade } from "../data/kodaSidegrade";
import { withTeammateSidegrades, type ShadowSidegrade } from "../data/shadowSidegrade";

import { confirmedBeat, type ConfirmedBeat } from "../ui/combatPresentation/confirmedBeat";

export const TACTICAL_VERSION = VERSION;

export interface FloatText {
  id: number;
  unitId: string;
  text: string;
  kind: string;
  defeatText?: string;
  confirmedBeat?: ConfirmedBeat;
}

/** Explicit, session-local research loadout. No selection is written to progression. */
export type SkillTrainingSession={baseKit:CombatUnit[];available:CombatUnit[];choices:TrainingVariantChoices;petRole:string|null;classicFormation?:SiegeFormation};
export function skillTrainingEnabled(){return typeof window==="undefined"||(window as Window&{__AH_SKILL_TRAINING_V1__?:boolean}).__AH_SKILL_TRAINING_V1__!==false;}
const selectedTrainingChoices=(baseKit:readonly CombatUnit[],choices:TrainingVariantChoices):TrainingVariantChoices=>Object.fromEntries(baseKit.filter(u=>choices[u.id]!==undefined).map(u=>[u.id,choices[u.id]]));
function skillTrainingLoanRoster():CombatUnit[]{
  const [alpha,cnc]=rtDefenseKit(),shadow=rtCombatUnit("ally-03",UNIT_DEFS["ally-03"],{c:0,r:0});
  // Existing Icy Wolf species is Mystic in the canonical pet catalog. This is
  // a labeled loan companion with standard tactical pet stats, never an owned pet.
  const def=tacticalPetDef({id:"training-mystic",name:"ICY WOLF (LOAN)",img:"/images/pet_progression/v1/icywolf_alpha.webp"});
  const mystic=withTacticalPetArchetype([{id:def.defId,defId:def.defId,c:0,r:0,unitDef:def}],"mystic")[0].unitDef!;
  return [alpha,cnc,shadow,rtCombatUnit(mystic.defId,mystic,{c:0,r:0})];
}
export type DefenseAuthoritySession={state:DefenseAuthorityState;scope:readonly unknown[];newAttempt:boolean;stage?:DefenseAuthorityStage;receipt?:DefenseAuthorityReceipt;error?:string;settling?:boolean};
export type SquadDefenseSession={authority?:DefenseAuthoritySession;mode:"v1"|"realtime";map?:RTMap;personal?:PersonalDefense;phase:"setup"|"running"|"paused"|"result";placement:RTPlacement;selected:string;skillIndex:number;kit:CombatUnit[];view:DefenseView|RTDefenseView|null;challenge?:DefenseChallengeCursor;training?:SkillTrainingSession;focusCommand?:boolean};
/** The optional map is discoverable only inside explicit, unranked skill training. */
export function defenseTrainingMapAvailable(session?:SquadDefenseSession|null){return typeof window!=="undefined"&&(window as Window&{__AH_SPATIAL_TRAINING_MAP_V1__?:boolean}).__AH_SPATIAL_TRAINING_MAP_V1__!==false&&skillTrainingEnabled()&&session?.mode==="realtime"&&!!session.training&&!session.challenge&&!session.authority;}
export function defensePrecisionTrainingMapAvailable(session?:SquadDefenseSession|null){return defenseTrainingMapAvailable(session)&&(window as Window&{__AH_SPATIAL_PRECISION_TRAINING_V1__?:boolean}).__AH_SPATIAL_PRECISION_TRAINING_V1__!==false;}
export function defenseTrainingMapBlocked(session?:SquadDefenseSession|null){return session?.map?.id===SPATIAL_TRAINING_MAP_ID&&!defenseTrainingMapAvailable(session)||session?.map?.id===SPATIAL_PRECISION_TRAINING_MAP_ID&&!defensePrecisionTrainingMapAvailable(session);}
export function defenseFocusAvailable(session?:SquadDefenseSession|null){return typeof window!=="undefined"&&(window as Window&{__AH_FOCUS_TARGET_TRAINING_V1__?:boolean}).__AH_FOCUS_TARGET_TRAINING_V1__===true&&skillTrainingEnabled()&&session?.mode==="realtime"&&!!session.training&&!session.personal&&!session.challenge;}
interface UiBattle {
  counterstrikeRadio:string[];
  counterstrikeResult:CounterstrikeResult|null;
  openCounterstrikeBrief:()=>void;
  deployCounterstrike:()=>Promise<void>;
  screen: Screen;
  battle: BattleState;
  busy: boolean;
  banner: string | null;
  ticker: string | null;
  floats: FloatText[];
  /** Read-only telegraphs shown to the player; the battle engine remains authoritative. */
  threats: ReadonlyArray<IntentPlan>;
  attackingId: string | null;
  lastActionSkillId: string | null;
  impactId: string | null;
  impactKey: number;
  combatMoment: CombatMoment | null;
  s3CombatProof: S3CombatProof | null;
  combatFx: CombatFx[];
  pendingContactFxId: number | null;
  enemyScene: EnemyScene | null;
  displayHp: Record<string,number>;
  consequences: CombatConsequence[];
  muted: boolean;
  queue: string[];
  identity: PlayerIdentity;
  onboardingEnabled: boolean;
  onboardingStageId: OnboardingEncounterId;
  onboardingCompleted: Partial<Record<OnboardingEncounterId, true>>;
  lastVictoryKey: string | null;
  currentRunKey: string | null;
  lastHowl: LastHowlView | null;
  siegePractice: RelaySiegeView | null;
  squadDefense:SquadDefenseSession|null;
  openSquadDefense:()=>void;
  openRealtimeDefense:()=>void;
  openPersonalDefense:(includeSpecializations?:boolean)=>Promise<void>;
  openAuthorityDefense:(origin:CheckpointOrigin,resume:boolean)=>Promise<void>;
  confirmAuthorityDefense:()=>Promise<void>;
  selectPersonalSquad:(ids:string[])=>void;
  openSkillTraining:(owned:boolean)=>Promise<void>;
  selectTrainingVariant:(unitId:string,choice?:TrainingVariantId)=>void;
  setDefenseTrainingMap:(map:"original"|"split"|"precision")=>void;
  openTrainingTurnBased:()=>void;
  changeTrainingBuild:()=>void;
  personalDefenseError:string|null;
  selectDefenseUnit:(id:string)=>void;
  selectDefenseSkill:(index:number)=>void;
  placeDefenseUnit:(c:number,r:number)=>void;
  startSquadDefense:()=>void;
  toggleDefenseFocus:()=>void;
  setDefenseFocusTarget:(id:string|null)=>void;
  pauseSquadDefense:()=>void;
  resumeSquadDefense:()=>void;
  closeSquadDefense:()=>void;
  redeploySquadDefense:()=>void;
  enableSquadDefenseChallenge:(origin?:CheckpointOrigin)=>void;
  defenseSessionRecords:Partial<Record<"personal"|"loan",Record<number,DefenseSessionRecord>>>;
  defenseRecordFor:(owned:boolean)=>DefenseSessionRecord|undefined;
  advanceSquadDefenseChallenge:()=>void;
  restartSquadDefenseChallenge:(checkpoint?:boolean|20|30|40|50)=>void;
  suspendedDefenseStage:number|null;
  suspendDefenseBuild:()=>void;
  resumeDefenseBuild:()=>Promise<void>;
  openRelaySiegePractice: (formation:SiegeFormation)=>void;
  closeRelaySiegePractice: ()=>void;
  openLastHowl: (action: "start" | "state", runId: string | null) => Promise<void>;
  abandonLastHowl: () => Promise<void>;
  progression: FoundationProgressionState | null;
  progressionStatus: "idle" | "loading" | "ready" | "error";
  progressionError: string | null;
  progressionCommitPending: boolean;
  continueRequestId: string | null;
  foundationCompleted: boolean;
  selectedMissionId: string | null;
  missionFirstClear: boolean | null;
  /** Run-specific server proof; never use battle victory as a saved reward receipt. */
  storySave: { runId: string; missionId: string; firstClear: boolean; lootAndHonors?: unknown } | null;
  selectedSquadIds: string[];
  selectedApproach: DeploymentApproach;
  selectedDirectiveTier: DirectiveTier;
  selectedLockdownPlan: import("../data/fieldOps").LockdownPlan;
  selectLockdownPlan: (plan: import("../data/fieldOps").LockdownPlan) => void;
  selectedCarrierJam: boolean;
  selectedVeteranChallenge: boolean;
  openVeteranBrief: (entry?: "squad") => void;
  selectedMasteryChallenge: "relay-lockdown-v1" | null;
  currentFieldContext: FieldContext | null;
  fieldResult: FieldResult | null;
  confirmedFieldLossSnapshot: (runId: string, missionId: string) => import("../ui/fieldLossAdvice").ConfirmedLossSnapshot | null;
  fieldMilestone: FieldLegacyMilestone | null;
  campaignResult: CampaignResult | null;
  originConfirmedCommanderDefeat: string | null;
  chapterResult: ChapterResult | null;
  selectedTrialLevel: number | null;
  trialResult: SignalTrialResult | null;
  chapterMode: boolean;
  currentChapterIntel: import("../data/operations").ChapterIntel | null;
  currentCampaignContext: CampaignContext | null;
  kodaSavePending: boolean;
  fieldRendSavePending: boolean;
  shadowSavePending: boolean;
}

/** Human guidance only for reason codes emitted by the existing combat engine. */
export function skillFailureGuidance(reason?: string): string {
  switch (reason) {
    case "no-actor": return "This unit cannot act now. Select an available ally.";
    case "unknown-skill": return "This skill is not available to the active unit.";
    case "cooldown": return "Skill is cooling down. Choose a ready action.";
    case "need-target": return "Choose a highlighted legal target, or cancel aiming.";
    case "invalid-target": return "Target is not legal for this skill. Choose a highlighted target or cancel.";
    default: return "Action was not accepted. Check the board and try again.";
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "undefined") {
      setTimeout(resolve, ms);
      return;
    }
    const start = performance.now();
    const step = (t: number) => {
      if (t - start >= ms) resolve();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

let floatSeq = 1;
let impactSeq = 1;
let runGen = 0;
let traceNoticeShown = false;

function refreshQueue(battle: BattleState): string[] {
  return previewQueue(battle, 7);
}

function emptyBattle(): BattleState {
  return {
    units: [],
    activeId: null,
    inspectId: null,
    actionSkillId: null,
    mode: "idle",
    round: 1,
    unitTurn: 0,
    actionsLeftInRound: 0,
    outcome: "ongoing",
    damageTaken: 0,
    hostilesEliminated: 0,
    results: null,
    seed: 1,
    objective: null,
    reinforcement: null,
    signalCarrierId: null,
    routingTraceAcquired: false,
  };
}

interface Store extends UiBattle {
  c1Preview: C1Preview | null;
  c1ArrivalRunId: string | null; // transient presentation cue, never stored or sent
  c1Receipt: C1Receipt | null;
  c1Error: string | null;
  replayPick: (ReplayPick&{missionId:string})|null;
  replayRun: ReplayBinding|null;
  replayOutcome: ReplayOutcome|null;
  replayReceipt: ReplayReceipt|null;
  enterOp03Replay:(missionId:string,pick?:ReplayPick,resume?:ReplayBinding)=>Promise<void>;
  settleOp03Replay:()=>Promise<void>;
  abandonOp03Replay:(run:ReplayBinding)=>Promise<void>;
  enterC1: (preview:C1Preview) => Promise<void>;
  settleC1: () => Promise<void>;
  c11State:C11State|null;
  c11Objective:C11Objective|null;
  c11Receipt:C11Receipt|null;
  c11ArrivalRunId:string|null;
  enterC11:(state:C11State,selection?:{planId:Plan;mode:C11Mode})=>Promise<void>;
  settleC11:()=>Promise<void>;
  interactC11:(type:C11Interaction)=>void;
  openBrief: () => void;
  openTrialBrief: (level: number) => void;
  saveTrialResult: () => Promise<void>;
  selectApproach: (approach: DeploymentApproach) => void;
  selectDirectiveTier: (tier: DirectiveTier) => void;
  selectMastery: (unitId: string, choice: import("../data/packMastery").MasteryChoice) => Promise<void>;
  upgradeGrowth: (heroId: "alpha" | "ally-02" | "ally-03", discipline: string, skillId: string, rank: 1 | 2) => Promise<void>;
  respecGrowth: (heroId: "alpha" | "ally-02" | "ally-03") => Promise<void>;
  selectLungeDoctrine: (choice: LungeDoctrine) => Promise<boolean>;
  readPermanentSkillChoices:()=>Promise<boolean>;
  selectPermanentSkill:(action:PermanentAction,unitId:string,choice:PermanentChoice,slot?:SkillSlot)=>Promise<boolean>;
  selectTreeEquipment: (hero:HeroId, choice:TreeEquipmentChoice) => Promise<boolean>;
  saveFieldResult: () => Promise<void>;
  saveCampaignResult: () => Promise<void>;
  leaveCommanderDefeat: (retry: boolean) => Promise<void>;
  saveChapterResult: () => Promise<void>;
  chooseDoctrine: () => Promise<void>;
  openChapterBrief: (entry?: "squad") => void;
  abandonChapterRecovery: (runId: string) => Promise<boolean>;
  openOperationBrief: (missionId: string, masteryChallenge?: "relay-lockdown-v1", entry?: "alpha-a2" | "squad", carrierJam?: boolean, replayPick?: ReplayPick) => void;
  briefEntry: "alpha-a2" | "squad" | null;
  activeRulesetVersion: string | null;
  backToHub: () => void;
  deploy: () => void;
  inspectUnit: (id: string) => void;
  selectCell: (c: number, r: number) => void;
  selectSkill: (skillId: string) => void;
  selectTarget: (id: string) => void;
  reportTargetingMiss: () => void;
  selectRecover: () => void;
  selectRecoverTeammate: (unitId: string) => void;
  toggleCommanderTeammate: (unitId: string) => void;
  selectKodaSidegrade: (choice: KodaSidegrade) => Promise<void>;
  selectShadowSidegrade: (choice: ShadowSidegrade) => Promise<void>;
  selectFieldRend: (choice: FieldRend) => Promise<void>;
  skipTurn: () => void;
  cancel: () => void;
  replay: () => void;
  dismissSector: () => void;
  toggleMute: () => void;
  refreshIdentity: () => void;
  loadFoundationProgression: () => Promise<void>;
  configureOnboarding: (opts: { enabled?: boolean; stageId?: string | null }) => void;
  continueOnboarding: (replayAfter?: boolean) => void;
}

function activeUnit(battle: BattleState): CombatUnit | undefined {
  return battle.units.find((u) => u.id === battle.activeId);
}

function stageFromProgression(state: FoundationProgressionState): OnboardingEncounterId {
  return state.foundationStage === "completed" ? "full-broken-signal" : state.foundationStage;
}

export const useBattleStore = create<Store>((set, get) => {
  // The temporary cursor is not an accepted operation and never survives reload.
  const defenseAccountScope=()=>typeof window==="undefined"?null:(window as Window&{AHPlayerId?:{authScope?:()=>readonly unknown[]|null}}).AHPlayerId?.authScope?.()??null;
  let suspendedDefense:{challenge:DefenseChallengeCursor;ids:string[];scope:readonly unknown[]}|null=null;
  let recordScope:readonly unknown[]|null=null;
  const sameDefenseScope=(scope:readonly unknown[])=>{const current=defenseAccountScope();return !!current&&scope[0]===current[0]&&scope[1]===current[1];};

  const defenseRecordsCurrent=()=>{const scope=defenseAccountScope();return scope===null?recordScope===null:!!recordScope&&scope[0]===recordScope[0]&&scope[1]===recordScope[1];};
  const syncDefenseRecords=()=>{if(!defenseRecordsCurrent()){recordScope=defenseAccountScope();set({defenseSessionRecords:{}});}};
  const captureDefenseRecord=(session:SquadDefenseSession)=>{
    if(!session.challenge||session.authority)return;
    // Never attribute a suspended/old identity's result to the new scope.
    if(!defenseRecordsCurrent()){syncDefenseRecords();return;}
    const key=session.personal?"personal":"loan",view=session.phase==="result"&&session.view&&"elapsedMs" in session.view?session.view:undefined;
    const old=get().defenseSessionRecords,versionKey=session.challenge.version??1,mode=old[key]??{};
    set({defenseSessionRecords:{...old,[key]:{...mode,[versionKey]:mergeDefenseSessionRecord(mode[versionKey],session.challenge,view)}}});
  };
  const publishMoment = (moment: CombatMoment | null, generation: number) => {
    if (!moment || generation !== runGen) return;
    set({ combatMoment: moment });
    void wait(1150).then(() => {
      if (get().combatMoment?.id === moment.id) set({ combatMoment: null });
    });
  };
  const publishFx = (effects: CombatFx[], generation: number) => {
    if (!effects.length || generation !== runGen) return;
    const capped=effects.slice(0,5);
    set({ combatFx: capped, pendingContactFxId: combatFxContactMs(capped) ? capped[0].id : null });
    void wait(Math.max(...capped.map(effect=>effect.durationMs))+70).then(()=>{
      if(get().combatFx[0]?.id===capped[0].id)set({combatFx:[],pendingContactFxId:null});
    });
  };
  const showEnemyScene = async (scene:EnemyScene|null,g:number) => {
    if(scene){
      set({enemyScene:scene});
      await wait(scene.contactMs);
      // Render-only flag inside the same accepted event/contact clock. No
      // separate wait, no prediction, and no replay after generation changes.
      if (scene.houndPulse && g === runGen && get().enemyScene?.id === scene.id) {
        set({enemyScene:{...scene,contactReleased:true}});
      }
    }
    return g===runGen;
  };
  const waitForContact = async (effects: CombatFx[], g: number): Promise<boolean> => {
    const delay = combatFxContactMs(effects);
    if (delay) await wait(delay);
    return g === runGen;
  };
  const stageHp = (before: BattleState, events: readonly BattleEvent[]) => {
    const affected = new Set(events.filter(e => (e.type==="damage"||e.type==="heal") && e.unitId).map(e => e.unitId!));
    if(affected.size) set(s=>({displayHp:{...s.displayHp,...Object.fromEntries(before.units.filter(u=>affected.has(u.id)).map(u=>[u.id,u.hp]))}}));
  };
  const revealHp = (ev: BattleEvent) => {
    if(!ev.unitId)return;
    set(s=>{
      if(!(ev.unitId! in s.displayHp))return {};
      const previous=s.displayHp[ev.unitId!],delta=Math.max(0,Number(ev.amount)||0);
      const unit=s.battle.units.find(u=>u.id===ev.unitId);
      const next=ev.type==="damage"?Math.max(0,previous-delta):Math.min(unit?.maxHp??previous+delta,previous+delta);
      return {displayHp:{...s.displayHp,[ev.unitId!]:next}};
    });
  };
  const showConsequence = (raw:Omit<CombatConsequence,"id">|null,g:number) => {
    if(!raw||g!==runGen)return;
    const item={...raw,id:impactSeq++};
    set(st=>({consequences:[...st.consequences,item].slice(-4)}));
    void wait(1050).then(()=>{set(st=>({consequences:st.consequences.filter(x=>x.id!==item.id)}));});
  };
  const pushFloat = (unitId: string, text: string, kind: string, defeatText?: string, beat?: ConfirmedBeat, compact=false) => {
    const id = floatSeq++;
    set((s) => ({ floats: [...s.floats, { id, unitId, text, kind, defeatText, ...(beat ? {confirmedBeat:beat} : {}) }] }));
    // The automatic defense owns each short presentation beat; clear its
    // transient numbers together at the next visible action, no timer per hit.
    if(!compact)void wait(900).then(() => {
      set((s) => ({ floats: s.floats.filter((f) => f.id !== id) }));
    });
  };

  function showBloodScent(event: BattleEvent) {
    if (event.type === "status" && event.text.startsWith("PACK LINK") && event.buildEvidence?.startsWith("PACK LINK") && event.unitId) {
      pushFloat(event.unitId, event.text, "guard");
    }
    if (event.type !== "ticker" || !event.text?.startsWith("BLOOD SCENT") || event.buildEvidence !== event.text) return;
    const alpha = get().battle.units.find(unit => unit.defId === "alpha");
    if (alpha) pushFloat(alpha.id, event.text, "info");
  }

  const playEvents = async (events: BattleEvent[], g: number, experimentalContact?: CombatFrameKey, confirmedHowl = false, action?: {skillId:string; from?:Cell; hostile?:boolean}, compact=false) => {
    if (g !== runGen) return;
    set(s => ({ s3CombatProof: recordFieldcraft(s.s3CombatProof,events) }));
    const pressure = confirmedHowl && howlMotionAllowed();
    let didHowlSound=false;
    const contactId = get().pendingContactFxId;
    // Snapshot the current event sequence: never borrow a still-mounted
    // previous skill's tone for a later damage tick.
    const contactEffect = contactId === null ? undefined : get().combatFx.find(fx => fx.id === contactId);
    const hostileScene = get().enemyScene;
    const hostileContact = hostileScene?.targetId;
    let contactTonePlayed = false;
    const releaseContactFx = () => {
      if (contactId !== null && get().pendingContactFxId === contactId) set({pendingContactFxId:null});
    };
    for (const [index, ev] of events.entries()) {
      if (g !== runGen) return;
      // Mount the target effect on the same synchronous beat as the accepted event.
      if (ev.type === "damage" || ev.type === "heal" || ev.type === "status") releaseContactFx();
      if (ev.type === "ticker" && ev.text) {
        set({ ticker: ev.text });
        if(!compact)showBloodScent(ev);
      }
      if (ev.type === "banner" && ev.text) {
        set({ banner: ev.text });
        sfx("turn");
        await wait(520);
        if (g !== runGen) return;
        set({ banner: null });
      }
      if (ev.type === "damage" && ev.unitId && ev.text) {
        if (experimentalContact) confirmCombatPresentationContact(experimentalContact, ev.unitId);
        if(!compact)showConsequence(confirmedHitConsequence(ev,get().battle.units,get().displayHp),g);
        revealHp(ev);
        const impact = !contactTonePlayed && contactEffect?.targetId === ev.unitId ? contactEffect.name : undefined;
        const hostile = !contactTonePlayed && hostileContact === ev.unitId;
        if (impact || hostile) contactTonePlayed = true;
        sfx("hit", hostile ? "machine" :
          impact === "alpha_rend" ? "steel" : impact === "alpha_strike" ? "frost" :
          impact?.startsWith("cnc_") ? "precision" : impact?.startsWith("pet_") ? "claw" : undefined);
        set({ impactId: ev.unitId, impactKey: impactSeq++ });
        const next = events[index + 1];
        // BLEED ticks carry a companion ticker, not a new weapon contact.
        const bleed = next?.type === "ticker" && next.text?.endsWith("  ·  BLEED") === true
          && next.text === `${get().battle.units.find(unit=>unit.id===ev.unitId)?.name}  ·  BLEED`;
        const death = bleed ? events[index + 2] : next;
        const defeatText = next?.type === "defeat" && next.unitId === ev.unitId ? next.text || "DOWN" : undefined;
        pushFloat(ev.unitId, ev.text, ev.kind ?? "dmg", defeatText, confirmedBeat(ev,{
          hasHowl:confirmedHowl, skillId:action?.skillId, hostile:hostile || action?.hostile, bleed, defeat:death?.type==="defeat" && death.unitId===ev.unitId,
          from:bleed ? undefined : action?.from ?? (hostile ? hostileScene?.from : impact ? contactEffect?.from : undefined)
        }),compact);
        await wait(compact?120:360);
        if (g !== runGen) return;
        set((current) => current.impactId === ev.unitId ? { impactId: null } : {});
      }
      if (ev.type === "heal" && ev.unitId && ev.text) {
        revealHp(ev);
        sfx("heal");
        pushFloat(ev.unitId, ev.text, "heal", undefined, confirmedBeat(ev,{hasHowl:confirmedHowl}),compact);
        await wait(compact?100:240);
      }
      if (ev.type === "status" && ev.unitId && ev.text) {
        if (pressure && /^(ATK UP|SPD UP|GUARD|PACK LINK · GUARD)$/i.test(ev.text)) {
          if(!didHowlSound){sfx("howl");didHowlSound=true;}
        } else sfx("status");
        pushFloat(ev.unitId, ev.text, ev.kind ?? "status", undefined, confirmedBeat(ev,{hasHowl:confirmedHowl}),compact);
        if(!compact)await wait(180);
      }
      if (ev.type === "expire" && ev.unitId && ev.text) {
        pushFloat(ev.unitId, ev.text, "info",undefined,undefined,compact);
      }
      if (ev.type === "defeat" && ev.unitId) {
        const previous = events[index - 1];
        // Damage already carried the confirmed defeat in the same visual beat.
        if (previous?.type === "damage" && previous.unitId === ev.unitId && previous.text) continue;
        pushFloat(ev.unitId, ev.text ?? "DOWN", "info",undefined,undefined,compact);
        await wait(compact?80:260);
      }
      if (ev.type === "move") sfx("move");
    }
    if(g===runGen)releaseContactFx();
    if(g===runGen)set({displayHp:{}});
  };

  const finishIfNeeded = async (g: number) => {
    const { battle } = get();
    const replay=get().replayRun;
    if(battle.outcome!=="ongoing"&&replay?.operationId==="op03"&&replay.runId===get().currentRunKey){
      if(g!==runGen)return true;
      set({screen:"results",busy:false,banner:null,ticker:null,attackingId:null});
      await get().settleOp03Replay();
      return true;
    }
    if(battle.outcome!=="ongoing" && isDeadAirRun(get().currentRunKey)){
      if(g!==runGen)return true;
      set({screen:"results",busy:false,banner:null,ticker:null,attackingId:null});
      await get().settleC11();
      return true;
    }
    if(battle.outcome!=="ongoing" && isColdRun(get().currentRunKey)){
      if(g!==runGen)return true;
      set({screen:"results",busy:false,banner:null,ticker:null,attackingId:null});
      await get().settleC1();
      return true;
    }
    if (battle.outcome!=="ongoing" && campaignObjective(get().currentRunKey)) {
      if (g !== runGen) return true;
      set({screen:"results",busy:false,banner:null,ticker:null,attackingId:null});
      await get().saveCampaignResult();
      return true;
    }
    if (battle.outcome!=="ongoing" && getMissionDef(get().selectedMissionId)?.activity==="FIELD_OP" && isOnlineAuthorityRun(get().currentRunKey)) {
      set({screen:"results",busy:false,banner:null,ticker:null,attackingId:null});
      await get().saveFieldResult();
      return true;
    }
    if(get().currentRunKey?.startsWith(COUNTERSTRIKE_PREFIX) && battle.outcome!=="ongoing"){
      set({busy:true});
      try {const canonical=await loadFoundationProgression();if(g===runGen)applyCanonicalProgression(canonical);}
      catch {if(g===runGen)set({progressionError:"Refresh the War Table to reload the recorded operation."});}
      if(g===runGen)set({screen:"results",busy:false});
      return true;
    }
    if (battle.outcome === "victory") {
      set({ busy: true, banner: "SECTOR SECURED", ticker: null, attackingId: null });
      sfx("win");
      await wait(1400);
      if (g !== runGen) return true;
      set({ screen: "sector", busy: false, banner: null });
      return true;
    }
    if (battle.outcome === "defeat") {
      set({ busy: true, banner: "OPERATION FAILED", ticker: null, attackingId: null });
      sfx("lose");
      await wait(1200);
      if (g !== runGen) return true;
      const selected = getMissionDef(get().selectedMissionId);
      const recordedMission = get().selectedTrialLevel != null || get().chapterMode || selected?.activity === "FIELD_OP" || selected?.operationId === DEAD_RELAY.operationId;
      // Presentation hint only. Commander has a legacy result UI, so bind
      // defeat dialogue to the actual server terminal snapshot, never a local loss.
      const runId=get().currentRunKey;
      const originConfirmedCommanderDefeat=selected?.missionId==="broken-signal-commander" &&
        !get().chapterMode && runId && recoverView?.runId===runId && recoverView.battle.outcome==="defeat" ? runId : null;
      set({ screen: recordedMission ? "results" : "defeat", busy: false, banner: null, originConfirmedCommanderDefeat });
      if(get().selectedTrialLevel != null && typeof get().saveTrialResult === "function") void get().saveTrialResult();
      else if(get().chapterMode)void get().saveChapterResult();
      else if (selected?.activity === "FIELD_OP") void get().saveFieldResult();
      return true;
    }
    return false;
  };

  let threatCycle: ThreatCycle = emptyThreatCycle();
  let recoverView: RecoverView | null = null;
  let localSiege:RelaySiegePractice|null=null;
  let localSiegeTrainingKit:CombatUnit[]|null=null;
  let localSiegeTrainingSetup:SquadDefenseSession|null=null;
  let localSiegeTrainingAccount:unknown=null;
  let localDefense:SquadDefense|null=null;
  let localRealtime:RealtimeDefense|null=null;
  let rtDueAt=0;
  let rtFx:{effect:CombatFx;until:number}[]=[];
  let rtFloats:{float:FloatText;until:number}[]=[];
  const clearRealtimePresentation=()=>{rtFx=[];rtFloats=[];};
  let defenseTimer:ReturnType<typeof setTimeout>|null=null;
  let defensePriorGrid=false,defensePriorIntent=false;
  const clearDefenseTimer=()=>{if(defenseTimer!==null){clearTimeout(defenseTimer);defenseTimer=null;}};

  let siegePriorGrid=false,siegePriorIntent=false;
  // Resumed VNext Intercept/Commander runs can retain a legacy ID after explicit online reattachment.
  const isOnlineAuthorityRun = (runId: string | null | undefined): boolean =>
    isDeadAirRun(runId) || isColdRun(runId) || isRecoverAuthorityRun(runId) || (typeof runId === "string" && recoverView?.runId === runId);

  const recoverDisplay = (battle: BattleState, identity: PlayerIdentity): BattleState => ({
    ...battle,
    units: battle.units.map(unit => unit.defId === "alpha" ? {
      ...applyIdentityToAlpha(unit, identity), weaponIcon: identity.weapon?.icon || "", identitySource: identity.source,
    } : unit),
  });

  const acceptLastHowl = (view: LastHowlView) => {
    const { identity, progression } = get();
    const battle = recoverDisplay(view.battle, identity);
    const { frames: _frames, ...savedView } = view;
    if (view.status !== "ACTIVE") sfx(view.status === "DEFEATED" ? "lose" : "ui");
    set({
      lastHowl: savedView,
      screen: view.status === "ACTIVE" ? "battle" : "results",
      battle, queue: refreshQueue(battle), threats: view.threats,
      activeRulesetVersion: TACTICAL_VNEXT_RULESET, busy: false, progressionError: null,
      ticker: null, banner: null, attackingId: null, combatMoment: null, combatFx: [], enemyScene: null, pendingContactFxId: null, displayHp: {},
      ...(progression?.lastHowl ? { progression: { ...progression,
        lastHowl: { ...progression.lastHowl, runId: view.runId, status: view.status, best: view.best, acceptedPower: view.acceptedPower ?? null } } } : {}),
    });
  };

  const latencyDev = import.meta.env.DEV;
  const combatStamp = () => typeof performance !== "undefined" ? performance.now() : Date.now();
  const reportLatency = (mode: string, command: string, requestMs: number, framesMs: number, totalMs: number) => {
    if (latencyDev) console.info("[Tactical UX latency]", { mode, command, requestMs: Math.round(requestMs), framesMs: Math.round(framesMs), totalMs: Math.round(totalMs) });
  };
  const submitLastHowl = async (command: RecoverCommand | { type: "abandon" }) => {
    const { lastHowl: view, busy, screen, identity } = get();
    if (screen !== "battle" || busy || view?.status !== "ACTIVE" ||
        (command.type !== "abandon" && get().progression?.lastHowl?.newStartsEnabled === false)) return;
    const g = ++runGen;
    const startedAt = combatStamp();
    set({ busy: true, progressionError: null, ticker: "Confirming action…" });
    let accepted: LastHowlView;
    try {
      accepted = await requestLastHowl("command", { runId: view.runId, expectedRevision: view.revision, token: view.token, command });
    } catch {
      try {
        accepted = await requestLastHowl("state", { runId: view.runId });
      } catch {
        if (g === runGen) {
          get().backToHub();
          set({ progressionError: "Connection interrupted. Resume Last Howl to reconnect." });
        }
        return;
      }
    }
    if (g !== runGen) return;
    const receivedAt = combatStamp();
    // Use the existing effects for confirmed actions only. The current board
    // is always replaced by the final authoritative view after these frames.
    const reducedMotion = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const frame of reducedMotion ? [] : accepted.frames ?? []) {
      const battle = recoverDisplay(frame.battle, identity);
      const before = get().battle;
      const actor = activeUnit(before);
      stageHp(before, frame.events);
      set({ battle, queue: refreshQueue(battle), threats: frame.threats });
      let howl = false;
      if (actor && frame.skillId) {
        const effects = spriteEvents(actor, frame.skillId, frame.events, impactSeq++, Boolean(frame.interrupted));
        publishFx(effects, g);
        howl=effects.some(fx=>fx.confirmedCue?.kind==="howl" && !!fx.confirmedCue.area);
        if (!(await waitForContact(effects, g))) return;
      }
      await playEvents(frame.events, g, undefined, howl, actor && frame.skillId ? {skillId:frame.skillId, from:actor, hostile:actor.team==="enemy"} : undefined);
      if (g !== runGen) return;
    }
    acceptLastHowl(accepted);
    reportLatency("last-howl", command.type, receivedAt - startedAt, combatStamp() - receivedAt, combatStamp() - startedAt);
    if (reducedMotion) {
      for (const frame of accepted.frames ?? []) frame.events.forEach(showBloodScent);
    }
    if (accepted.revision === view.revision && accepted.status === "ACTIVE") {
      set({ progressionError: "Action not confirmed. Check the board and try again.", ticker: "Action rejected or not recorded. Check legal targets and retry." });
    }
  };

  const submitSiegePractice = async (command:RecoverCommand) => {
    const current=get();
    if(!localSiege||current.busy||current.screen!=="battle"||current.siegePractice?.status!=="ACTIVE")return;
    const g=++runGen;set({busy:true});
    let accepted:RelaySiegeView|null;
    try{accepted=localSiege.command(command);}catch{get().closeRelaySiegePractice();set({progressionError:"Relay Siege training interrupted. Start again from the War Table."});return;}
    if(!accepted){set({busy:false,ticker:"Action rejected. Check legal targets."});return;}
    const reducedMotion=typeof matchMedia!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Logical activation frames with no presentation event need not repaint the field.
    // Keep the previous logical frame for contact/HP, and always render the final state.
    let previous=get().battle;
    for(const frame of reducedMotion?[]:accepted.frames??[]){
      const before=previous,actor=activeUnit(before),battle=frame.battle;
      previous=battle;
      if(!frame.skillId && frame.events.length===0)continue;
      stageHp(before,frame.events);
      set({battle,queue:refreshQueue(battle),threats:frame.threats});
      let howl=false;
      if(actor&&frame.skillId){
        const effects=spriteEvents(actor,frame.skillId,frame.events,impactSeq++,Boolean(frame.interrupted));
        publishFx(effects,g);
        howl=effects.some(fx=>fx.confirmedCue?.kind==="howl"&&!!fx.confirmedCue.area);
        if(!(await waitForContact(effects,g)))return;
      }
      await playEvents(frame.events,g,undefined,howl,actor&&frame.skillId?{skillId:frame.skillId,from:actor,hostile:actor.team==="enemy"}:undefined);
      if(g!==runGen)return;
    }
    if(g!==runGen)return;
    const {frames,...view}=accepted;
    if(reducedMotion)for(const frame of frames??[])frame.events.forEach(showBloodScent);
    set({siegePractice:view,battle:view.battle,queue:refreshQueue(view.battle),threats:view.threats,
      screen:view.status==="ACTIVE"?"battle":"results",busy:false,attackingId:null,combatMoment:null,combatFx:[],enemyScene:null,pendingContactFxId:null,displayHp:{}});
    if(view.status!=="ACTIVE")sfx(view.status==="VICTORY"?"win":"lose");
  };
  // Exactly one autoplay timer. Pausing/closing invalidates outstanding visual
  // awaits and publishes the already resolved snapshot, never an extra command.
  const acceptDefenseView=(view:DefenseView|RTDefenseView)=>{
    const current=get().squadDefense;if(!current)return;
    const {frames,...plain}=view;
    set({squadDefense:{...current,view:plain,phase:view.status==="ACTIVE"?current.phase:"result"},battle:view.battle,
      queue:current.mode==="realtime"?[]:refreshQueue(view.battle),threats:[],screen:view.status==="ACTIVE"?"battle":"results",
      busy:false,attackingId:null,impactId:null,combatFx:[],pendingContactFxId:null,enemyScene:null,displayHp:{},combatMoment:null});
  };
  // Fixed-step clock. Render and FX have no authority over simulation. A slow
  // foreground frame catches up in bounded batches; backgrounding auto-pauses
  // and resume starts a fresh clock without counting the paused wall duration.
  const scheduleRealtime=(fresh=false)=>{
    clearDefenseTimer();
    if(get().squadDefense?.phase!=="running"||!localRealtime)return;
    if(typeof document!=="undefined"&&document.hidden){get().pauseSquadDefense();return;}
    if(fresh)rtDueAt=combatStamp()+RT_TICK_MS;
    defenseTimer=setTimeout(()=>{defenseTimer=null;stepRealtime();},Math.max(0,rtDueAt-combatStamp()));
  };
  const stepRealtime=()=>{
    const current=get().squadDefense;
    if(current?.mode!=="realtime"||current.phase!=="running"||!localRealtime)return;
    if(current.authority&&!sameAuthorityScope(current.authority.scope)){get().closeSquadDefense();return;}
    if(typeof document!=="undefined"&&document.hidden){get().pauseSquadDefense();return;}
    try{
      const now=combatStamp();
      let view:RTDefenseView|null=null, frames:NonNullable<RTDefenseView["frames"]>=[];
      // The tick budget limits long main-thread tasks, not the accumulated
      // simulation time: unprocessed ticks remain due on the next callback.
      for(let n=0;n<20&&now+1>=rtDueAt;n++){
        view=localRealtime.step();rtDueAt+=RT_TICK_MS;
        if(view.frames)frames.push(...view.frames);
        if(view.status!=="ACTIVE")break;
      }
      if(!view){scheduleRealtime();return;}
      const elapsed=view.elapsedMs;
      const reduced=typeof matchMedia!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
      rtFx=rtFx.filter(x=>x.until>elapsed);rtFloats=rtFloats.filter(x=>x.until>elapsed);
      let ticker=get().ticker,attack:string|null=null,skill:string|null=null,impact:string|null=null,sound:"hit"|"move"|"status"|null=null;
      for(const frame of frames){
        const actor=frame.before.units.find(u=>u.id===frame.actorId);
        if(actor&&frame.skillId){
          attack=actor.id;skill=frame.skillId;
          if(!reduced){
            const effects=spriteEvents(actor,frame.skillId,frame.events,impactSeq,false,current.map?{cols:current.map.cols,rows:current.map.rows}:undefined);
            impactSeq+=Math.max(1,effects.length);
            for(const effect of effects)rtFx.push({effect,until:elapsed+Math.min(800,effect.durationMs)});
          }
        }
        for(const e of frame.events){
          if(e.type==="ticker"&&e.text)ticker=e.text;
          if(e.type==="damage"&&e.unitId){impact=e.unitId;sound="hit";}
          else if(!sound&&e.type==="move")sound="move";
          else if(!sound&&e.type==="status")sound="status";
          if(e.unitId&&e.text&&["damage","heal","status","defeat"].includes(e.type)){
            rtFloats.push({float:{id:floatSeq++,unitId:e.unitId,text:e.text,kind:e.kind??(e.type==="damage"?"dmg":e.type==="heal"?"heal":"info"),confirmedBeat:reduced?undefined:confirmedBeat(e,{hasHowl:frame.skillId==="alpha-howl",skillId:frame.skillId,hostile:actor?.team==="enemy",from:actor})},until:elapsed+650});
          }
        }
      }
      // One bounded presentation snapshot per callback, including parallel actions.
      // IDs stay stable over subsequent ticks so effects are not restarted.
      rtFx=rtFx.slice(-8);rtFloats=rtFloats.slice(-8);
      const {frames:_,...plain}=view;
      const done=view.status!=="ACTIVE";
      set({squadDefense:{...current,view:plain,phase:done?"result":"running"},battle:view.battle,queue:[],threats:[],screen:done?"results":"battle",
        busy:false,ticker,attackingId:done?null:attack,lastActionSkillId:skill,impactId:impact,impactKey:impact?impactSeq++:get().impactKey,
        combatFx:done?[]:rtFx.map(x=>x.effect),floats:done?[]:rtFloats.map(x=>x.float),consequences:[],pendingContactFxId:null,enemyScene:null,displayHp:{},combatMoment:null});
      if(!reduced&&sound)sfx(sound);
      if(done){clearRealtimePresentation();if(current.authority)void get().confirmAuthorityDefense();else sfx(view.status==="VICTORY"?"win":"lose");}
      else scheduleRealtime();
    }catch{get().closeSquadDefense();set({progressionError:"Real-time defense interrupted. You may deploy again."});}
  };
  const scheduleDefense=(delay=80)=>{
    clearDefenseTimer();
    if(get().squadDefense?.phase!=="running"||!localDefense)return;
    if(typeof document!=="undefined"&&document.hidden){get().pauseSquadDefense();return;}
    defenseTimer=setTimeout(()=>{defenseTimer=null;void playDefense();},delay);
  };
  const playDefense=async()=>{
    if(!localDefense||get().squadDefense?.phase!=="running")return;
    if(typeof document!=="undefined"&&document.hidden){get().pauseSquadDefense();return;}
    const g=runGen;
    try{
      let view:DefenseView|null=null;
      for(let n=0;n<12;n++){
        if(g!==runGen)return;
        view=localDefense.step();
        const meaningful=(view.frames??[]).filter(frame=>frame.skillId||frame.events.some(e=>e.type==="move"||e.type==="damage"||e.type==="defeat"||e.type==="ticker"&&(/WAVE |RELAY BREACHED|RESOLVED|DEFEATED/i.test(e.text??""))));
        if(!meaningful.length&&view.status==="ACTIVE")continue;
        const reduced=typeof matchMedia!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
        const lite=typeof document!=="undefined"&&(document.documentElement.classList.contains("ah-perf-lite")||document.body?.classList.contains("ah-perf-lite"));
        for(const frame of meaningful){
          if(g!==runGen)return;
          const actor=frame.before.units.find(u=>u.id===frame.actorId),battle=frame.battle;
          // Automatic defense has no manual contact input to unlock. On the existing
          // lite profile publish each accepted beat atomically instead of several
          // React updates and per-hit timers. Same canonical sprites, HP and events.
          if(lite&&!reduced){
            const effects=actor&&frame.skillId?spriteEvents(actor,frame.skillId,frame.events,impactSeq++,false).slice(0,5):[];
            const damage=frame.events.find(e=>e.type==="damage"&&e.unitId);
            const moved=frame.events.some(e=>e.type==="move");
            const floats:FloatText[]=frame.events.filter(e=>e.unitId&&e.text&&["damage","heal","status","defeat"].includes(e.type)).slice(0,5).map(e=>({id:floatSeq++,unitId:e.unitId!,text:e.text!,kind:e.kind??(e.type==="damage"?"dmg":e.type==="heal"?"heal":"info"),confirmedBeat:confirmedBeat(e,{hasHowl:frame.skillId==="alpha-howl",skillId:frame.skillId,hostile:actor?.team==="enemy",from:actor,defeat:frame.events.some(d=>d.type==="defeat"&&d.unitId===e.unitId)})}));
            const ticker=[...frame.events].reverse().find(e=>e.type==="ticker"&&e.text)?.text??get().ticker;
            set({battle,queue:refreshQueue(battle),threats:[],busy:true,attackingId:actor?.id??null,lastActionSkillId:frame.skillId??null,combatFx:effects,pendingContactFxId:null,displayHp:{},floats,consequences:[],ticker,impactId:damage?.unitId??null,impactKey:damage?impactSeq++:get().impactKey});
            if(damage)sfx("hit");else if(moved)sfx("move");else if(frame.events.some(e=>e.type==="status"))sfx("status");
            await wait(effects.length?Math.min(600,Math.max(240,...effects.map(x=>x.durationMs))):moved?180:150);
            if(g!==runGen)return;
            continue;
          }
          if(!reduced)stageHp(frame.before,frame.events);
          set({battle,queue:refreshQueue(battle),threats:[],busy:true,attackingId:actor?.id??null,lastActionSkillId:frame.skillId??null,floats:[],consequences:[]});
          if(!reduced){
            if(actor&&frame.skillId){const effects=spriteEvents(actor,frame.skillId,frame.events,impactSeq++,false);publishFx(effects,g);if(!(await waitForContact(effects,g)))return;}
            await playEvents(frame.events,g,undefined,frame.skillId==="alpha-howl",actor&&frame.skillId?{skillId:frame.skillId,from:actor,hostile:actor.team==="enemy"}:undefined,true);
          }
          if(g!==runGen)return;
        }
        break;
      }
      if(g!==runGen||!view)return;
      acceptDefenseView(view);
      if(view.status==="ACTIVE")scheduleDefense(220);
      else sfx(view.status==="VICTORY"?"win":"lose");
    }catch{get().closeSquadDefense();set({progressionError:"Squad Defense interrupted. You may deploy again."});}
  };
  const submitAuthority = (command: RecoverCommand) => get().siegePractice
    ? submitSiegePractice(command) : get().lastHowl ? submitLastHowl(command) : submitRecover(command);

  const submitRecover = async (command: C11Command) => {
    const current = get();
    const view = recoverView;
    if (current.screen !== "battle" || current.busy || !view || view.runId !== current.currentRunKey) return;
    const g = ++runGen;
    const startedAt = combatStamp();
    set({ busy: true, ticker: "Confirming action…" });
    let accepted: RecoverView;
    let deadAir:{state:C11State;view:C11Combat}|null=null;
    let acceptedCommandResponse=false;
    const replay=current.replayRun?.operationId==="op03"&&current.replayRun.runId===view.runId?current.replayRun:null;
    const isDead=isDeadAirRun(view.runId)||replay?.missionId===DEAD_AIR_ID;
    let replayObjective:C11Objective|undefined;
    if(!isDead&&["inspect","pickup","extract"].includes(command.type)){
      if(g===runGen)set({busy:false,ticker:null});
      return;
    }
    try {
      if(replay){
        const next=await commandOp03Replay(replay,view,command,permanentProtocol(current.progression));
        accepted=next;replayObjective=next.replayObjective;
      }else if(isDead){
        deadAir=await commandC11(view as C11Combat,command,permanentProtocol(current.progression));
        accepted=deadAir.view;
      }else accepted=await (isColdRun(view.runId) ? sendC1Command(view,command as RecoverCommand,permanentProtocol(current.progression)) : sendRecoverCommand(view,command as RecoverCommand,permanentProtocol(current.progression)));
      acceptedCommandResponse=true;
    } catch {
      // A lost response can hide a committed action. Reload the confirmed snapshot.
      try {
        if(replay){
          const next=await resumeOp03Replay(replay,permanentProtocol(current.progression));
          accepted=next;replayObjective=next.replayObjective;
        }else if(isDead){
          deadAir=await loadC11Combat(view.runId,permanentProtocol(current.progression));
          accepted=deadAir.view;
        }else accepted=await (isColdRun(view.runId) ? loadC1Combat(view.runId,permanentProtocol(current.progression)) : loadRecoverBattle(view.runId,current.selectedMissionId??undefined,permanentProtocol(current.progression)));
      } catch {
        if (g === runGen) {
          if(replay||isDead||isColdRun(view.runId)){
            set({screen:"war-table",busy:false,ticker:null,c11ArrivalRunId:null,c1Error:"Action not confirmed. Refresh and resume the accepted attempt."});
            void get().loadFoundationProgression();
            return;
          }
          let canonical:FoundationProgressionState|null=null;
          try{canonical=await loadFoundationProgression();}catch{}
          if(g!==runGen)return;
          if(canonical)applyCanonicalProgression(canonical);
          const recorded=confirmedFieldReceipt(canonical,view.runId,current.selectedMissionId||"");
          if(recorded){
            recoverView=null;
            set({screen:"results",busy:false,ticker:null,fieldResult:recorded,progressionCommitPending:false,progressionError:null});
          }else{
            set({screen:"war-table",busy:false,ticker:null,progressionError:"Action not confirmed. Refresh canonical state and resume the unresolved accepted operation before deploying again."});
          }
        }
        return;
      }
    }
    if (g !== runGen) return;
    const receivedAt = combatStamp();
    recoverView = accepted;
    if(accepted.counterstrike)set({counterstrikeRadio:accepted.counterstrike.radio,counterstrikeResult:accepted.counterstrike.result});
    // A restored state or repeated response must not replay an experimental clip.
    const experimentalRun = acceptedCommandResponse && readCombatPresentation().enabled && !replay &&
      accepted.runId === view.runId && accepted.revision === view.revision + 1;
    for (const [frameIndex, frame] of (accepted.frames ?? []).entries()) {
      const experimentalKey = experimentalRun ? {runId:accepted.runId,revision:accepted.revision,frameIndex} : undefined;
      const before = get().battle;
      const actor = activeUnit(before);
      const battle = recoverDisplay(frame.battle, current.identity);
      const skill = frame.skillId;
      // Exact accepted receipt only; no requests, waits, worker or rule changes.
      if (acceptedCommandResponse && !replay && !isDead && !isColdRun(view.runId) &&
          getMissionDef(current.selectedMissionId)?.activity === "FIELD_OP" &&
          accepted.runId === view.runId && accepted.revision === view.revision + 1) {
        emitAcceptedCombatV3({runId:accepted.runId,revision:accepted.revision,frameIndex,before,after:battle,
          events:frame.events,skillId:skill??null,
          kind:skill?(actor?.team==="enemy"?"ai":"skill"):before.activeId!==battle.activeId?"turn_start":
            frame.events.some(event=>event.type==="move")?"move":command.type==="recover"?"recover":"skip"});
      }
      const traversals=experimentalKey && globalThis.CSS?.supports("translate","0px 0px") && typeof Element!=="undefined" && typeof Element.prototype.animate==="function" ?observeConfirmedPresentation({...experimentalKey,
        missionId:current.selectedMissionId,before,after:battle,events:frame.events,
        skillId:skill??null,interrupted:Boolean(frame.interrupted),contactMs:0}):[];
      const attackPath=skill&&actor?traversals.find(move=>move.unitId===actor.id):undefined;
      const attackActor=attackPath&&actor?{...actor,...attackPath.to}:actor;
      const scene = skill && attackActor?.team === "enemy" ? enemyScene(attackActor, skill, frame.events, before.units, impactSeq++) : null;
      stageHp(before, frame.events);
      set({ battle, queue: refreshQueue(battle), threats: frame.threats,
        attackingId: skill && !attackPath ? actor?.id ?? null : null, ...(skill ? {lastActionSkillId: skill} : {}) });
      // Hybrid move+strike frame: finish the short presentation prelude before
      // starting the existing contact clock. Nonattacking moves add no delay.
      if(attackPath){
        await wait(attackPath.durationMs);
        if(g!==runGen)return;
        set({attackingId:attackActor?.id??null});
      }
      let howl = false;
      if (skill && attackActor?.team === "ally") {
        const effects = spriteEvents(attackActor, skill, frame.events, impactSeq++, Boolean(frame.interrupted));
        publishFx(effects, g);
        howl=effects.some(fx=>fx.confirmedCue?.kind==="howl" && !!fx.confirmedCue.area);
        if (experimentalKey) observeConfirmedCombatFrame({...experimentalKey,missionId:current.selectedMissionId,
          before,after:battle,events:frame.events,skillId:skill,interrupted:Boolean(frame.interrupted),
          contactMs:combatFxContactMs(effects),allowDefaultAlpha:!current.identity.skinKey?.trim()&&
            !current.identity.skinUrl?.trim()&&current.identity.source!=="skin"&&current.identity.source!=="character-image"});
        if (!(await waitForContact(effects, g))) return;
        publishMoment(confirmedSkillMoment(attackActor, skill, frame.events, impactSeq++, Boolean(frame.interrupted)), g);
        if(!isDead)set({ s3CombatProof: recordS3Skill(get().s3CombatProof, attackActor, skill,
          command.type === "skill" ? command.targetId : undefined, frame.events, Boolean(frame.interrupted), before) });
        if (frame.interrupted && command.type === "skill" && command.targetId) {
          showConsequence(confirmedCounterConsequence(true, command.targetId, frame.events), g);
        }
      }
      if (command.type === "move" && actor?.team === "ally") {
        const moved = battle.units.find(unit => unit.id === actor.id);
        if (moved) {
          sfx("move");
          publishMoment(confirmedPathfinderMove(actor, moved, impactSeq++), g);
          publishFx(pathfinderFx(actor, moved, impactSeq++), g);
        }
      }
      if (command.type === "recover" && battle.outcome === "victory" && battle.objective?.type === "RECOVER") {
        publishFx([fx("objective_recover", impactSeq++, undefined, battle.objective.terminal)], g);
      }
      if (!(await showEnemyScene(scene, g))) return;
      await playEvents(frame.events, g, experimentalKey, howl, skill && attackActor ? {skillId:skill, from:attackActor, hostile:attackActor.team==="enemy"} : undefined);
      if (g !== runGen) return;
      if (experimentalKey) endCombatPresentation(experimentalKey.runId);
      set({ enemyScene: null, attackingId: null });
    }
    const battle = recoverDisplay(accepted.battle, current.identity);
    set({ battle, queue: refreshQueue(battle), threats: accepted.threats, ...(deadAir?{c11State:deadAir.state,c11Objective:deadAir.view.objective}:replayObjective?{c11Objective:replayObjective}:{}) });
    if (await finishIfNeeded(g)) {
      reportLatency("recover", command.type, receivedAt - startedAt, combatStamp() - receivedAt, combatStamp() - startedAt);
      return;
    }
    const actor = activeUnit(battle);
    set({ busy: false, ticker: accepted.revision === view.revision
      ? "Action not confirmed. Check legal actions and try again."
      : actor ? `${actor.name}  ·  ${actor.hasMoved ? "act" : "move or act"}` : null });
    reportLatency("recover", command.type, receivedAt - startedAt, combatStamp() - receivedAt, combatStamp() - startedAt);
  };

  const continueLoop = async (g: number) => {
    if (g !== runGen) return;
    if (await finishIfNeeded(g)) return;
    const beforeRound = get().battle;
    const nxt = advanceToNext(beforeRound);
    const s3Next = recordS3Hold(get().s3CombatProof, beforeRound, nxt.state);
    if (TACTICAL_VNEXT_ENABLED) {
      threatCycle = pruneInvalidThreats(threatCycle, nxt.state);
      set({ threats: threatCycle.pending.map(t => t.plan) });
    }
    stageHp(beforeRound, nxt.events);
    set({ battle: nxt.state, queue: refreshQueue(nxt.state), s3CombatProof: s3Next });
    await playEvents(nxt.events, g);
    if (g !== runGen) return;
    if (await finishIfNeeded(g)) return;
    const actor = activeUnit(get().battle);
    if (TACTICAL_VNEXT_ENABLED && actor?.team === "ally") threatCycle = markAlliedReaction(threatCycle, get().battle);
    if (!actor) {
      set({ busy: false });
      return;
    }
    if (actor.team === "enemy") {
      set({ busy: true, ticker: `${actor.name}` });
      await wait(280);
      if (g !== runGen) return;
      await runEnemy(g);
      return;
    }
    set({
      busy: false,
      ticker: actor.hasMoved ? `${actor.name}  Ă‚Â·  act` : `${actor.name}  Ă‚Â·  move or act`,
    });
  };

  const runEnemy = async (g: number) => {
    const st = get().battle;
    const actor = activeUnit(st);
    if (!actor || actor.team !== "enemy") {
      await continueLoop(g);
      return;
    }
    if (TACTICAL_VNEXT_ENABLED && threatCycle.interruptedEnemyIds?.includes(actor.id)) {
      threatCycle = {
        ...threatCycle,
        interruptedEnemyIds: threatCycle.interruptedEnemyIds.filter(id => id !== actor.id),
      };
      const skipped = trySkip(st);
      if (!skipped.ok) throw Error("interrupted_enemy_could_not_skip");
      set({ battle: skipped.state, queue: refreshQueue(skipped.state),
        ticker: "INTERRUPTED Ă‚Â· ENEMY TURN LOST" });
      await playEvents(skipped.events, g);
      if (g === runGen) await continueLoop(g);
      return;
    }
    if (TACTICAL_VNEXT_ENABLED) {
      const locked = threatCycle.pending.find(t => t.plan.enemyId === actor.id);
      if (locked) {
        const resolved = resolveEnemyThreat(threatCycle, st);
        threatCycle = resolved.cycle;
        set({ threats: threatCycle.pending.map(t => t.plan) });
        if (resolved.state !== st) {
          const events=resolved.events??[];
          const action=locked.action.type==="skill"?locked.action:locked.action.type==="move"?locked.action.then:null;
          const scene=action?.type==="skill"?enemyScene(actor,action.skillId,events,st.units,impactSeq++):null;
          stageHp(st,events);
          set({ battle: resolved.state, queue: refreshQueue(resolved.state) });
          if(!(await showEnemyScene(scene,g)))return;
          await playEvents(events,g,undefined,false,action?.type==="skill"?{skillId:action.skillId,from:scene?.from,hostile:true}:undefined);
          if (g !== runGen) return;
          set({enemyScene:null});
          await wait(160);
          if (g === runGen) await continueLoop(g);
          return;
        }
        // Invalidated/countered threats consume the enemy's turn, never retarget.
        if (!threatCycle.pending.some(t => t.plan.id === locked.plan.id)) {
          const skipped = trySkip(st);
          set({ battle: skipped.state, queue: refreshQueue(skipped.state), ticker: "THREAT COUNTERED" });
          await playEvents(skipped.events, g);
          if (g === runGen) await continueLoop(g);
          return;
        }
        const waiting = trySkip(st);
        set({ battle: waiting.state, queue: refreshQueue(waiting.state), ticker: "THREAT WAITING" });
        await playEvents(waiting.events, g);
        if (g === runGen) await continueLoop(g);
        return;
      } else {
        const nextCycle = queueEnemyThreat(threatCycle, st);
        if (nextCycle.pending.length > threatCycle.pending.length) {
          threatCycle = nextCycle;
          set({ threats: threatCycle.pending.map(t => t.plan) });
          const skipped = trySkip(st);
          set({ battle: skipped.state, queue: refreshQueue(skipped.state), ticker: "ENEMY INTENT REVEALED" });
          await playEvents(skipped.events, g);
          if (g === runGen) await continueLoop(g);
          return;
        }
      }
    }
    const action = planAi(st);
    if (action.type === "move") {
      set({ attackingId: null });
    }
    if (action.type === "skill") {
      set({ attackingId: actor.id, lastActionSkillId: action.skillId });
    }
    const applied = applyAi(get().battle, action);
    const skillAction=action.type==="skill"?action:action.type==="move"?action.then:null;
    const scene=skillAction?.type==="skill"?enemyScene(actor,skillAction.skillId,applied.events,st.units,impactSeq++):null;
    stageHp(st,applied.events);
    set({ battle: applied.state, queue: refreshQueue(applied.state), attackingId: action.type === "skill" ? actor.id : null });
    if(!(await showEnemyScene(scene,g)))return;
    await playEvents(applied.events, g, undefined, false, skillAction?.type==="skill"?{skillId:skillAction.skillId,from:scene?.from,hostile:true}:undefined);
    if (g !== runGen) return;
    set({enemyScene:null});
    set({ attackingId: null });
    await wait(160);
    await continueLoop(g);
  };

  const afterPlayerAction = async (g: number) => {
    if (get().battle.routingTraceAcquired && !traceNoticeShown) {
      traceNoticeShown = true;
      set({ banner: "ROUTING TRACE ACQUIRED", ticker: "Carrier signal recovered" });
      sfx("status");
      await wait(900);
      if (g !== runGen) return;
      set({ banner: null });
    }
    if (TACTICAL_VNEXT_ENABLED) {
      threatCycle = pruneInvalidThreats(threatCycle, get().battle);
      set({ threats: threatCycle.pending.map(t => t.plan) });
    }
    if (await finishIfNeeded(g)) return;
    await continueLoop(g);
  };

  let permanentRead: {state:FoundationProgressionState;scope:readonly unknown[];promise:Promise<boolean>}|null=null;
  let chapterRecoveryRequest: {runId:string;revision:number;requestId:string} | null=null;
  const applyCanonicalProgression = (progression: FoundationProgressionState, fullState=false) => {
    // Capabilities are global server protocol facts, never account selections.
    // Native mutation receipts may omit state-only capabilities. A fresh
    // canonical state (including after rollback/re-login) supersedes them.
    const prior=get().progression;
    if(!fullState&&progression.skillSpecializationsProtocolVersion===undefined&&prior?.skillSpecializationsProtocolVersion===1)
      progression={...progression,skillSpecializationsProtocolVersion:1,...(prior.skillSpecializationsAvailable?{skillSpecializationsAvailable:true as const}:{})};
    if(!fullState&&progression.skillSpecializationsWave2ProtocolVersion===undefined&&prior?.skillSpecializationsWave2ProtocolVersion===2)
      progression={...progression,skillSpecializationsWave2ProtocolVersion:2,...(prior.skillSpecializationsWave2Available?{skillSpecializationsWave2Available:true as const}:{})};
    const stage = stageFromProgression(progression);
    set({
      progression,
      progressionStatus: "ready",
      progressionError: null,
      progressionCommitPending: false,
      onboardingEnabled: true,
      onboardingStageId: stage,
      foundationCompleted: progression.completed,
    });
  };

  const selectTeammateSidegrade = async (teammate: "koda" | "shadow", choice: KodaSidegrade | ShadowSidegrade) => {
    const current = get();
    if (current.screen !== "brief" || current.busy || current.fieldRendSavePending || current.kodaSavePending || current.shadowSavePending || current.progression?.operations?.["broken-signal"]?.status !== "cleared") return;
    if (choice !== "A" && choice !== "B") return;
    const pendingKey = teammate === "koda" ? "kodaSavePending" : "shadowSavePending";
    set({ [pendingKey]: true, progressionError: null });
    try {
      const progression = await saveTeammateSidegrade(createFoundationRequestId(`${teammate}-sidegrade`), current.progression.revision, teammate, choice);
      if (progression.revision >= (get().progression?.revision || 0)) applyCanonicalProgression(progression);
    } catch (error) {
      const canonical = error instanceof FoundationProgressionError ? error.state : null;
      if (canonical && canonical.revision >= (get().progression?.revision || 0)) applyCanonicalProgression(canonical);
      set({ progressionError: `${teammate === "koda" ? "CNC" : "SHADOW"} selection could not be saved. Retry your choice.` });
    } finally {
      set({ [pendingKey]: false });
    }
  };

  const beginBattle = (g: number, runKey: string, spawnsOverride?: SpawnSpec[], recoverTerminal?: { c: number; r: number }, boss = false, routingTrace = false, signalCarrierId: string | null = null, mission?: MissionDef, fieldContext?: FieldContext, campaignContext?: CampaignContext | null, growth?: GrowthSnapshot | null, rulesContract?: { rulesetVersion: string } | null, chapterIntel?: import("../data/operations").ChapterIntel, authoritative?: RecoverView) => {
    selectAcceptedBattleRules(rulesContract);
    selectAcceptedIntentRules(rulesContract as import("../combat/intentContract").RunRulesContract | null | undefined || null);
    traceNoticeShown = false;
    threatCycle = emptyThreatCycle();
    const identity = identityCache(resolvePlayerIdentity());
    const { onboardingEnabled, onboardingStageId } = get();
    const spawns = spawnsOverride || resolveDeploySpawns(onboardingEnabled, onboardingStageId);
    const objective = recoverTerminal ? { type: "RECOVER" as const, terminal: recoverTerminal, completed: false }
      : boss ? { type: "BOSS" as const, targetId: "leader" }
      : null;
    const reinforcement = boss ? { ...COMMANDER_REINFORCEMENT, spawn: { ...COMMANDER_REINFORCEMENT.spawn }, telegraphed: routingTrace, spawned: false } : null;
    const rules = mission ? applyChapterIntelToRules(missionBattleRules(mission, routingTrace, fieldContext, campaignContext),mission.missionId,chapterIntel) : { objective, reinforcement, directive: null };
    recoverView = authoritative ?? null;
    const started = authoritative ? { state: recoverDisplay(authoritative.battle, identity), events: [] }
      : startBattle(identity, spawns, rules.objective, rules.reinforcement, signalCarrierId, rules.directive, growth);
    sfx("turn");
    set({
      screen: "battle",
      identity,
      battle: started.state,
      queue: refreshQueue(started.state),
      busy: true,
      banner: null,
      ticker: null,
      floats: [],
      threats: authoritative?.threats ?? [],
      attackingId: null,
      impactId: null,
      combatMoment: null,
      s3CombatProof: mission && !isColdRun(runKey) && !isDeadAirRun(runKey) ? newS3Proof(runKey, mission.missionId) : null,
      combatFx: [],
      pendingContactFxId: null,
      enemyScene: null,
      displayHp: {},
      consequences: [],
      currentRunKey: runKey,
      originConfirmedCommanderDefeat: null,
      activeRulesetVersion: rulesContract?.rulesetVersion || null,
      currentFieldContext: fieldContext || null,
      fieldResult: null,
      fieldMilestone: null,
      campaignResult: null,
      chapterResult: null,
      currentChapterIntel:chapterIntel||null,
      currentCampaignContext: campaignContext || null,
      continueRequestId: null,
    });
    void (async () => {
      await playEvents(started.events, g);
      if (g !== runGen) return;
      if (authoritative && await finishIfNeeded(g)) return;
      const actor = activeUnit(get().battle);
      if (actor?.team === "enemy") {
        await runEnemy(g);
        return;
      }
      set({ busy: false, ticker: actor ? actor.name + "  Ă‚Â·  move or act" : null });
    })();
  };

  return {
    replayPick:null,replayRun:null,replayOutcome:null,replayReceipt:null,
    enterOp03Replay:async(missionId,pick,resumed)=>{
      const before=get();
      if(before.busy||before.progressionCommitPending||before.screen!=="war-table"||
         ![COLD_ID,DEAD_AIR_ID].includes(missionId)||(!pick&& !resumed)||
         (resumed&&(resumed.operationId!=="op03"||resumed.missionId!==missionId)))return;
      const g=++runGen;
      set({busy:true,progressionError:null,c1Error:null});
      try{
        const squads=["alpha","ally-02","ally-03"];
        const state=await loadFoundationProgression();
        if(g!==runGen)return;
        const result=resumed?{state,run:resumed,view:await resumeOp03Replay(resumed,permanentProtocol(state))}:
          await startOp03Replay(state.revision,missionId,squads,pick!,permanentProtocol(state));
        if(g!==runGen)return;
        applyCanonicalProgression(result.state);
        set({replayPick:null,replayRun:result.run,replayOutcome:null,replayReceipt:null,selectedMissionId:missionId,
          selectedSquadIds:squads,c11Objective:result.view.replayObjective??null,c11ArrivalRunId:null,c1ArrivalRunId:null,
          lastHowl:null,chapterMode:false,selectedTrialLevel:null});
        beginBattle(g,result.view.runId,[],undefined,false,false,null,missionId===DEAD_AIR_ID?DEAD_AIR_DISPLAY:COLD_APPROACH_DISPLAY,
          undefined,null,null,{rulesetVersion:TACTICAL_VNEXT_RULESET},undefined,result.view);
      }catch(error){
        if(g===runGen)set({busy:false,progressionError:c1Error(error)});
      }
    },
    settleOp03Replay:async()=>{
      const s=get(),run=s.replayRun;
      if(s.busy||s.screen!=="results"||run?.operationId!=="op03"||s.currentRunKey!==run.runId||s.replayOutcome||!s.progression)return;
      const g=runGen;
      set({busy:true,c1Error:null});
      try{
        const result=await finishOp03Replay(run,"settle",s.progression.revision,permanentProtocol(s.progression));
        if(g!==runGen)return;
        applyCanonicalProgression(result.state);
        set({busy:false,replayOutcome:result.outcome,replayReceipt:result.receipt});
      }catch(error){
        if(g===runGen){
          // A stale revision may follow an independent account update. Refresh
          // first, but only the same accepted run can be retried.
          try{const next=await loadFoundationProgression();if(g===runGen)applyCanonicalProgression(next);}catch{}
          if(g===runGen)set({busy:false,c1Error:c1Error(error)});
        }
      }
    },
    abandonOp03Replay:async(run)=>{
      const s=get();
      if(s.busy||s.screen!=="war-table"||run.operationId!=="op03"||!s.progression)return;
      const g=runGen;
      set({busy:true,progressionError:null});
      try{
        const result=await finishOp03Replay(run,"abandon",s.progression.revision,permanentProtocol(s.progression));
        if(g===runGen){applyCanonicalProgression(result.state);set({busy:false,replayRun:null});}
      }catch(error){if(g===runGen)set({busy:false,progressionError:c1Error(error)});}
    },
    c11State:null,c11Objective:null,c11Receipt:null,c11ArrivalRunId:null,
    enterC11:async(state,selection)=>{
      if(get().busy||get().screen!=="war-table"||!get().progression?.campaignC1Preview)return;
      if(!state.activeAttempt&&!selection)return;
      const g=++runGen;
      set({busy:true,c1Error:null,c11Receipt:null,c11ArrivalRunId:null,replayPick:null,replayRun:null,replayOutcome:null,replayReceipt:null});
      try{
        const squads=["alpha","ally-02","ally-03"];
        const result=state.activeAttempt?await loadC11Combat(state.activeAttempt.runId,permanentProtocol(get().progression)):
          await startC11(state,selection!.planId,selection!.mode,squads,permanentProtocol(get().progression));
        if(g!==runGen)return;
        set({c11State:result.state,c11Objective:result.view.objective,
          c11ArrivalRunId:!state.activeAttempt&&selection?.mode==="CANONICAL"?result.view.runId:null,
          selectedMissionId:DEAD_AIR_ID,selectedSquadIds:squads,lastHowl:null,chapterMode:false,selectedTrialLevel:null,
          progressionError:null});
        beginBattle(g,result.view.runId,[],undefined,false,false,null,DEAD_AIR_DISPLAY,undefined,null,null,
          {rulesetVersion:TACTICAL_VNEXT_RULESET},undefined,result.view);
      }catch(error){
        if(g!==runGen)return;
        set({busy:false,c1Error:c1Error(error)});
        try{const next=await loadC11State();if(g===runGen)set({c11State:next});}catch{}
      }
    },
    settleC11:async()=>{
      const s=get(),a=s.c11State?.activeAttempt;
      if(s.busy||s.screen!=="results"||!isDeadAirRun(s.currentRunKey)||!s.c11State||
        !a||a.runId!==s.currentRunKey||s.c11Receipt)return;
      const g=runGen;
      set({busy:true,c1Error:null});
      try{
        const result=await finishC11(s.c11State,"settle",a,permanentProtocol(s.progression));
        if(g===runGen)set({c11State:result.state,c11Receipt:result.receipt,busy:false});
      }catch(error){
        if(g===runGen)set({busy:false,c1Error:c1Error(error)});
      }
    },
    interactC11:type=>{
      const s=get();
      if(!s.busy&&(isDeadAirRun(s.currentRunKey)||s.replayRun?.missionId===DEAD_AIR_ID&&s.replayRun.runId===s.currentRunKey)&&s.c11Objective?.phase===type)void submitRecover({type});
    },
    c1Preview:null,
    c1ArrivalRunId:null,
    c1Receipt:null,
    c1Error:null,
    enterC1:async(preview)=>{
      if(get().busy || get().screen!=="war-table" || !get().progression?.campaignC1Preview)return;
      const g=++runGen;
      set({busy:true,c1Receipt:null,c1Error:null,c1ArrivalRunId:null,replayPick:null,replayRun:null,replayOutcome:null,replayReceipt:null});
      try{
        const result = preview.resumeRunId ? {preview,view:await loadC1Combat(preview.resumeRunId,permanentProtocol(get().progression))} : await startC1Combat(preview,permanentProtocol(get().progression));
        if(g!==runGen)return;
        set({c1Preview:result.preview,c1ArrivalRunId:preview.resumeRunId?null:result.view.runId,selectedMissionId:COLD_ID,selectedSquadIds:["alpha","ally-02","ally-03"],
          lastHowl:null,chapterMode:false,selectedTrialLevel:null,progressionError:null});
        beginBattle(g,result.view.runId,[],undefined,false,false,null,COLD_APPROACH_DISPLAY,undefined,null,null,
          {rulesetVersion:TACTICAL_VNEXT_RULESET},undefined,result.view);
      }catch(e){
        if(g!==runGen)return;
        set({busy:false,c1Error:c1Error(e)});
        try{const next=await loadC1Preview();if(g===runGen)set({c1Preview:next});}catch{}
      }
    },
    settleC1:async()=>{
      const s=get();
      if(s.busy || s.screen!=="results" || !isColdRun(s.currentRunKey) || !s.c1Preview || s.c1Receipt)return;
      const g=runGen;
      set({busy:true,c1Error:null});
      try{
        const res=await finishC1(s.c1Preview,"settle",s.currentRunKey,permanentProtocol(s.progression));
        if(g!==runGen)return;
        set({c1Preview:res.preview,c1Receipt:res.receipt,busy:false});
      }catch(e){
        if(g!==runGen)return;
        set({busy:false,c1Error:c1Error(e)});
      }
    },
    counterstrikeRadio:[],
    counterstrikeResult:null,
    openCounterstrikeBrief:()=>{
      if(get().busy || !get().progression?.counterstrike)return;
      set({screen:"brief",selectedMissionId:COUNTERSTRIKE_ID,selectedSquadIds:get().progression?.counterstrike?.activeRunId?get().progression!.counterstrike!.squadIds:["alpha","ally-02","ally-03"],
        lastHowl:null,chapterMode:false,selectedTrialLevel:null,progressionError:null});
    },
    deployCounterstrike:async()=>{
      const current=get();
      if(current.busy || !current.progression?.counterstrike || current.screen!=="brief")return;
      const g=++runGen;set({busy:true,progressionError:null});
      try{
        const accepted=await startCounterstrike(createFoundationRequestId("counterstrike-start"),current.progression.revision,current.selectedSquadIds,permanentProtocol(current.progression));
        if(g!==runGen)return;
        applyCanonicalProgression(accepted.state);
        set({counterstrikeRadio:accepted.view.counterstrike?.radio??[],counterstrikeResult:accepted.view.counterstrike?.result??null,lastHowl:null});
        beginBattle(g,accepted.view.runId,undefined,undefined,false,false,null,COUNTERSTRIKE_MISSION,undefined,null,null,
          {rulesetVersion:TACTICAL_VNEXT_RULESET},undefined,accepted.view);
      }catch(e){if(g===runGen)set({busy:false,progressionError:e instanceof FoundationProgressionError?e.code:"counterstrike_start_failed"});}
    },
    screen: "hub",
    lastHowl: null,
    squadDefense:null,
    openSquadDefense:()=>{
      const current=get();
      if(!squadDefenseEnabled()||current.busy||current.progressionCommitPending||current.siegePractice||current.screen!=="war-table"||!current.foundationCompleted||current.progressionStatus!=="ready"||unresolvedOperation(current.progression)||current.progression?.activeRunId)return;
      defensePriorGrid=BATTLEFIELD_VNEXT_PREVIEW;defensePriorIntent=TACTICAL_VNEXT_ENABLED;
      clearDefenseTimer();runGen++;recoverView=null;localDefense=null;localRealtime=null;clearRealtimePresentation();
      const placement=blankPlacement(),kit=defenseKit(),battle=defenseSetupBattle(placement);
      set({squadDefense:{mode:"v1",phase:"setup",placement,selected:DEFENDERS[0],skillIndex:0,kit,view:null},screen:"battle",battle,queue:[],threats:[],
        currentRunKey:SQUAD_DEFENSE_ID,selectedMissionId:SQUAD_DEFENSE_ID,selectedSquadIds:[],activeRulesetVersion:TACTICAL_VNEXT_RULESET,
        lastHowl:null,chapterMode:false,selectedTrialLevel:null,currentFieldContext:null,busy:false,banner:null,ticker:null,floats:[],consequences:[],attackingId:null,lastActionSkillId:null,impactId:null,combatMoment:null,s3CombatProof:null,combatFx:[],enemyScene:null,pendingContactFxId:null,displayHp:{}});
    },
    openRealtimeDefense:()=>{
      const current=get();
      if(!realtimeDefenseEnabled()||current.busy||current.progressionCommitPending||current.siegePractice||current.squadDefense||current.screen!=="war-table"||!current.foundationCompleted||current.progressionStatus!=="ready"||unresolvedOperation(current.progression)||current.progression?.activeRunId)return;
      defensePriorGrid=BATTLEFIELD_VNEXT_PREVIEW;defensePriorIntent=TACTICAL_VNEXT_ENABLED;
      clearDefenseTimer();runGen++;recoverView=null;localDefense=null;localRealtime=null;clearRealtimePresentation();
      const map=RT_MAP_LARGE,placement=rtBlankPlacement(),kit=rtDefenseKit(),battle=rtSetupBattle(map,placement,kit);
      set({squadDefense:{mode:"realtime",map,phase:"setup",placement,selected:DEFENDERS[0],skillIndex:0,kit,view:null},screen:"battle",battle,queue:[],threats:[],
        currentRunKey:REALTIME_DEFENSE_ID,selectedMissionId:REALTIME_DEFENSE_ID,selectedSquadIds:[],activeRulesetVersion:TACTICAL_VNEXT_RULESET,
        lastHowl:null,chapterMode:false,selectedTrialLevel:null,currentFieldContext:null,busy:false,banner:null,ticker:null,floats:[],consequences:[],attackingId:null,lastActionSkillId:null,impactId:null,combatMoment:null,s3CombatProof:null,combatFx:[],enemyScene:null,pendingContactFxId:null,displayHp:{}});
    },
    personalDefenseError:null,
    openPersonalDefense:async(includeSpecializations=true)=>{
      const initial=get();
      if(!personalDefenseEnabled()||!realtimeDefenseEnabled()||!initial.progression?.personalSquadDefenseV1||
        initial.busy||initial.progressionCommitPending||initial.siegePractice||initial.squadDefense||
        initial.screen!=="war-table"||!initial.foundationCompleted||initial.progressionStatus!=="ready"||unresolvedOperation(initial.progression)||initial.progression?.activeRunId)return;
      const g=++runGen,account=typeof window!=="undefined"?(window as any).__ahAlphaAccountSession:null;
      set({busy:true,personalDefenseError:null});
      try{
        const personal=await loadPersonalDefense(initial.identity,includeSpecializations&&initial.progression.skillSpecializationsAvailable===true?permanentProtocol(initial.progression):false),current=get();
        if(includeSpecializations&&personal.specializationsPaused)throw Error("specialization_wave2_paused");
        if(g!==runGen)return;
        if(current.screen!=="war-table"||!current.foundationCompleted||personal.accountRevision!==current.progression?.revision||unresolvedOperation(current.progression)||current.progression?.activeRunId||
           (typeof window!=="undefined"&&(window as any).__ahAlphaAccountSession!==account)){set({busy:false});return;}
        defensePriorGrid=BATTLEFIELD_VNEXT_PREVIEW;defensePriorIntent=TACTICAL_VNEXT_ENABLED;
        clearDefenseTimer();recoverView=null;localDefense=null;localRealtime=null;clearRealtimePresentation();
        const map=RT_MAP_LARGE,kit=[personal.available[0],personal.available[1],personal.available[3]||personal.available[2]];
        const placement=rtBlankPlacement(kit),battle=rtSetupBattle(map,placement,kit);
        set({squadDefense:{mode:"realtime",map,personal,phase:"setup",placement,selected:kit[0].id,skillIndex:0,kit,view:null},
          screen:"battle",battle,queue:[],threats:[],currentRunKey:REALTIME_DEFENSE_ID,selectedMissionId:REALTIME_DEFENSE_ID,selectedSquadIds:[],
          activeRulesetVersion:TACTICAL_VNEXT_RULESET,lastHowl:null,chapterMode:false,selectedTrialLevel:null,currentFieldContext:null,busy:false,banner:null,ticker:null,
          floats:[],consequences:[],attackingId:null,lastActionSkillId:null,impactId:null,combatMoment:null,s3CombatProof:null,combatFx:[],enemyScene:null,pendingContactFxId:null,displayHp:{}});
      }catch(error){if(g===runGen)set({busy:false,personalDefenseError:personalDefenseErrorMessage(error)});}
    },
    openAuthorityDefense:async(origin,resume)=>{
      const initial=get(),scope=defenseAuthorityScope();
      if(!scope||!initial.progression?.squadDefenseAuthorityV1||!initial.progression.personalSquadDefenseV1||!realtimeDefenseEnabled()||!defenseChallengeEnabled()||challengeVersion()!==6||
         initial.busy||initial.progressionCommitPending||initial.screen!=="war-table"||initial.squadDefense||initial.siegePractice||
         initial.progressionStatus!=="ready"||!initial.foundationCompleted||unresolvedOperation(initial.progression)||initial.progression.activeRunId)return;
      const g=++runGen;set({busy:true,personalDefenseError:null});
      try{
        const state=await loadDefenseAuthority(),challenge=authorityCursor(state,origin,resume);
        if(!sameAuthorityScope(scope)||g!==runGen||get().screen!=="war-table")return;
        const stage=resume?state.attempt?.stage??undefined:undefined;
        if(!stage&&get().progression?.squadDefenseAuthorityAdmissionsV1!==true)throw Error("defense_admission_paused");
        if(state.attempt?.status==="ACTIVE"&&!stage)throw Error("defense_active_run_requires_resume");
        const replay=stage?createAuthorityReplay(stage,initial.identity):undefined;
        const personal=replay?.personal??await loadPersonalDefense(initial.identity,2);
        if(!sameAuthorityScope(scope)||g!==runGen||get().screen!=="war-table")return;
        if(personal.specializationsPaused||(!stage&&personal.accountRevision!==get().progression?.revision))throw Error("defense_loadout_stale");
        const map=replay?.map??stageFor(challenge)!.map,kit=replay?.kit??[personal.available[0],personal.available[1],personal.available[3]||personal.available[2]];
        const placement=replay?.placement??rtBlankPlacement(kit),view=replay?.engine.view()??null,battle=view?.battle??rtSetupBattle(map,placement,kit);
        const authority:DefenseAuthoritySession={state,scope,newAttempt:!resume,...(stage?{stage}:{})};
        defensePriorGrid=BATTLEFIELD_VNEXT_PREVIEW;defensePriorIntent=TACTICAL_VNEXT_ENABLED;
        clearDefenseTimer();recoverView=null;localDefense=null;localRealtime=replay?.engine??null;clearRealtimePresentation();
        set({squadDefense:{mode:"realtime",map,personal,authority,challenge,phase:stage?"running":"setup",placement,selected:kit[0].id,skillIndex:0,kit,view},
          screen:"battle",battle,queue:[],threats:[],currentRunKey:REALTIME_DEFENSE_ID,selectedMissionId:REALTIME_DEFENSE_ID,selectedSquadIds:[],
          activeRulesetVersion:TACTICAL_VNEXT_RULESET,lastHowl:null,chapterMode:false,selectedTrialLevel:null,currentFieldContext:null,busy:false,banner:null,ticker:null,
          floats:[],consequences:[],attackingId:null,lastActionSkillId:null,impactId:null,combatMoment:null,s3CombatProof:null,combatFx:[],enemyScene:null,pendingContactFxId:null,displayHp:{}});
        if(stage)scheduleRealtime(true);
      }catch{if(g===runGen)set({busy:false,personalDefenseError:"Server campaign unavailable. Refresh account and resume your saved stage."});}
      finally{if(g===runGen&&get().screen==="war-table")set({busy:false});}
    },
    confirmAuthorityDefense:async()=>{
      const current=get().squadDefense,a=current?.authority,view=current?.view;
      if(!current||current.phase!=="result"||!a?.stage||a.receipt||a.settling||!view||!("elapsedMs" in view)||!sameAuthorityScope(a.scope))return;
      const g=runGen,stage=a.stage;
      set({squadDefense:{...current,authority:{...a,settling:true,error:undefined}}});
      try{
        const state=await settleDefense(stage.runId),receipt=confirmedDefenseResult(state,stage,view);
        if(!sameAuthorityScope(a.scope)||g!==runGen||get().squadDefense?.authority?.stage?.runId!==stage.runId)return;
        const now=get().squadDefense!;
        set({...(get().progression?{progression:{...get().progression!,squadDefenseActiveV1:undefined}}:{}),squadDefense:{...now,authority:{...now.authority!,state,receipt,settling:false,error:undefined}}});
        sfx(view.status==="VICTORY"?"win":"lose");
      }catch{const now=get().squadDefense;if(g===runGen&&now?.authority?.stage?.runId===stage.runId&&sameAuthorityScope(a.scope))
        set({squadDefense:{...now,authority:{...now.authority,settling:false,error:"Result not confirmed. Retry or return to resume the saved operation."}}});}
    },
    openSkillTraining:async(owned)=>{
      const before=get();
      if(!skillTrainingEnabled()||!realtimeDefenseEnabled()||before.busy||before.progressionCommitPending||before.squadDefense||before.siegePractice||before.screen!=="war-table")return;
      // Reuse the normal read-only admission path. No server mutation is added.
      if(owned)await get().openPersonalDefense(false);else get().openRealtimeDefense();
      const current=get().squadDefense;
      if(!skillTrainingEnabled()||current?.mode!=="realtime"||current.phase!=="setup"||!current.map||current.challenge||current.training||Boolean(current.personal)!==owned)return;
      const available=structuredClone(current.personal?.available??skillTrainingLoanRoster());
      const baseKit=owned?structuredClone(current.kit):[available[0],available[1],available[3]];
      const training:SkillTrainingSession={baseKit,available,choices:{},petRole:owned?(current.personal?.petRole??null):"mystic"};
      const kit=applyTrainingVariants(baseKit,training.choices,training.petRole),placement=rtBlankPlacement(kit);
      set({squadDefense:{...current,training,kit,placement,selected:kit[0].id,skillIndex:0},battle:rtSetupBattle(current.map,placement,kit),queue:[]});
    },
    selectTrainingVariant:(unitId,choice)=>{
      const current=get().squadDefense,training=current?.training;
      if(!skillTrainingEnabled()||current?.phase!=="setup"||!current.map||!training||current.challenge||current.selected!==unitId)return;
      const base=training.baseKit.find(u=>u.id===unitId);
      if(!base||choice!==undefined&&!trainingVariantsFor(base,training.petRole).some(option=>option.id===choice)||training.choices[unitId]===choice)return;
      const choices={...training.choices,[unitId]:choice};
      const oldChoice=trainingVariantsFor(base,training.petRole).find(option=>option.id===training.choices[unitId]);
      const targetSlot=trainingVariantsFor(base,training.petRole).find(option=>option.id===choice)?.slot??oldChoice?.slot;
      try{
        const kit=applyTrainingVariants(training.baseKit,selectedTrainingChoices(training.baseKit,choices),training.petRole);
        const idx=unitSkills(kit.find(u=>u.id===unitId)!).findIndex(sk=>sk.slot===targetSlot);
        set({squadDefense:{...current,kit,training:{...training,choices},skillIndex:Math.max(0,idx)},battle:rtSetupBattle(current.map,current.placement,kit),queue:[]});
      }catch{set({ticker:"Training variant unavailable."});}
    },
    openTrainingTurnBased:()=>{
      const state=get(),current=state.squadDefense;
      if(!skillTrainingEnabled()||!relaySiegePracticeEnabled()||!current?.training||current.phase!=="setup"||current.challenge||state.busy||state.progressionCommitPending||!state.foundationCompleted||state.progressionStatus!=="ready"||unresolvedOperation(state.progression)||state.progression?.activeRunId)return;
      // A local exercise can reuse the selected kit without persisting or
      // conferring real unlocks. Ordinary accepted Tactical Ops never see it.
      const kit=structuredClone(current.kit),setup=structuredClone(current);
      state.closeSquadDefense();
      localSiegeTrainingKit=kit;
      localSiegeTrainingSetup=setup;
      localSiegeTrainingAccount=setup.personal&&typeof window!=="undefined"?(window as any).__ahAlphaAccountSession:null;
      get().openRelaySiegePractice(current.training.classicFormation??"north");
      if(!get().siegePractice){localSiegeTrainingKit=null;localSiegeTrainingSetup=null;localSiegeTrainingAccount=null;}
    },
    changeTrainingBuild:()=>{
      const current=get(),setup=localSiegeTrainingSetup;
      if(!skillTrainingEnabled()||!realtimeDefenseEnabled()||!current.siegePractice?.skillTraining||current.screen!=="results"||
        !setup?.training||!setup.map||current.busy||current.progressionCommitPending||!current.foundationCompleted||current.progressionStatus!=="ready"||
        unresolvedOperation(current.progression)||current.progression?.activeRunId||
        (setup.personal&&typeof window!=="undefined"&&(window as any).__ahAlphaAccountSession!==localSiegeTrainingAccount))return;
      // Only memory from this explicitly entered training attempt survives.
      // Native close restores the ordinary rules before entering identical setup.
      const saved=structuredClone(setup);
      current.closeRelaySiegePractice();
      if(get().screen!=="war-table")return;
      defensePriorGrid=BATTLEFIELD_VNEXT_PREVIEW;defensePriorIntent=TACTICAL_VNEXT_ENABLED;
      clearDefenseTimer();clearRealtimePresentation();runGen++;localDefense=null;localRealtime=null;recoverView=null;
      set({squadDefense:{...saved,phase:"setup",view:null},screen:"battle",battle:rtSetupBattle(saved.map!,saved.placement,saved.kit),queue:[],threats:[],
        currentRunKey:REALTIME_DEFENSE_ID,selectedMissionId:REALTIME_DEFENSE_ID,selectedSquadIds:[],activeRulesetVersion:TACTICAL_VNEXT_RULESET,
        lastHowl:null,chapterMode:false,selectedTrialLevel:null,currentFieldContext:null,busy:false,banner:null,ticker:null,floats:[],consequences:[],attackingId:null,lastActionSkillId:null,impactId:null,combatMoment:null,s3CombatProof:null,combatFx:[],enemyScene:null,pendingContactFxId:null,displayHp:{}});
    },
    selectPersonalSquad:(ids)=>{
      const current=get().squadDefense;
      const roster=current?.training?.available??current?.personal?.available;
      if(get().busy||current?.phase!=="setup"||!roster||!current.map||(current.training&&!skillTrainingEnabled())||(current.challenge?.stageIndex??0)>0&&!current.challenge?.version||ids.length!==3||ids[0]!=="alpha"||new Set(ids).size!==3||
        !ids.every(id=>roster.some(u=>u.id===id)))return;
      if(ids.every((id,i)=>current.kit[i]?.id===id))return;
      const baseKit=ids.map(id=>roster.find(u=>u.id===id)!);
      const training=current.training?{...current.training,baseKit}:undefined;
      const kit=training?applyTrainingVariants(baseKit,selectedTrainingChoices(baseKit,training.choices),training.petRole):baseKit;
      const placement=Object.fromEntries(kit.map(u=>[u.id,current.placement[u.id]??null]));
      set({squadDefense:{...current,kit,placement,selected:kit[0].id,skillIndex:0,...(training?{training}:{})},battle:rtSetupBattle(current.map,placement,kit),queue:[]});
    },
    selectDefenseUnit:(id)=>{const current=get().squadDefense;if(current&&current.phase!=="result"&&current.kit.some(u=>u.id===id))set({squadDefense:{...current,selected:id,skillIndex:0}});},
    selectDefenseSkill:(index)=>{const current=get().squadDefense;if(current?.phase==="setup"&&index>=0&&index<(current.kit.find(u=>u.id===current.selected)?.skillIds.length??0))set({squadDefense:{...current,skillIndex:index}});},
    placeDefenseUnit:(c,r)=>{
      const current=get().squadDefense;if(get().busy||current?.phase!=="setup")return;
      const map=current.mode==="realtime"?current.map:undefined;
      if(!(map?rtLegalPlacement(map,current.placement,current.selected,{c,r}):legalPlacement(current.placement as DefensePlacement,current.selected as DefenderId,{c,r})))return;
      const placement={...current.placement,[current.selected]:{c,r}},battle=map?rtSetupBattle(map,placement,current.kit):defenseSetupBattle(placement as DefensePlacement);
      set({squadDefense:{...current,placement},battle,queue:[]});
    },
    setDefenseTrainingMap:(choice)=>{
      const current=get().squadDefense;
      if(!current||current.phase!=="setup"||current.mode!=="realtime"||!current.training||current.challenge||choice!=="original"&&choice!=="split"&&choice!=="precision"||choice==="split"&&!defenseTrainingMapAvailable(current)||choice==="precision"&&!defensePrecisionTrainingMapAvailable(current))return;
      const map=choice==="original"?RT_MAP_LARGE:spatialTrainingMap(choice==="precision");
      if(map.id===current.map?.id)return;
      const placement=rtBlankPlacement(current.kit);
      set({squadDefense:{...current,map,placement},battle:rtSetupBattle(map,placement,current.kit),queue:[]});
    },
    toggleDefenseFocus:()=>{
      const current=get().squadDefense;if(!current||current.phase!=="setup"||!defenseFocusAvailable(current))return;
      set({squadDefense:{...current,focusCommand:!current.focusCommand}});
    },
    setDefenseFocusTarget:(id)=>{
      const current=get().squadDefense;if(!current||!defenseFocusAvailable(current)||!current.focusCommand||!(current.phase==="running"||current.phase==="paused")||!localRealtime)return;
      if(localRealtime.setFocusTarget(id))set({squadDefense:{...current,view:localRealtime.view()}});
    },
    startSquadDefense:()=>{
      const current=get().squadDefense;if(get().busy||current?.phase!=="setup"||current.training&&!skillTrainingEnabled()||defenseTrainingMapBlocked(current)||!current.kit.every(u=>current.placement[u.id]))return;
      if(current.authority){
        const a=current.authority,challenge=current.challenge;
        if(!challenge||!current.personal||!sameAuthorityScope(a.scope)||current.training||current.focusCommand||(current.map?.id===SPATIAL_TRAINING_MAP_ID||current.map?.id===SPATIAL_PRECISION_TRAINING_MAP_ID))return;
        const g=runGen;set({busy:true,ticker:"Confirming deployment…"});
        void (async()=>{
          try{
            const state=await admitDefense(a.state,challenge,current.personal!.accountRevision,current.kit.map(u=>u.id),current.placement,a.newAttempt,createFoundationRequestId("mission-start"));
            if(g!==runGen||!sameAuthorityScope(a.scope)||get().squadDefense?.authority!==a)return;
            const stage=state.attempt?.stage;
            if(!stage||state.attempt?.status!=="ACTIVE"||state.attempt.origin!==(challenge.origin??0)||state.attempt.course!==challenge.version||stage.encounter.version!==challenge.version||stage.encounter.stageIndex!==challenge.stageIndex)throw Error("defense_admission_invalid");
            const replay=createAuthorityReplay(stage,get().identity);
            localRealtime=replay.engine;clearRealtimePresentation();const view=localRealtime.view();runGen++;
            set({...(get().progression?{progression:{...get().progression!,squadDefenseActiveV1:true as const}}:{}),squadDefense:{...current,...{personal:replay.personal,map:replay.map,kit:replay.kit,placement:replay.placement},authority:{...a,state,stage,newAttempt:false},phase:"running",view},battle:view.battle,queue:[],busy:false,ticker:null});
            scheduleRealtime(true);
          }catch{if(g===runGen)set({ticker:"Deployment not confirmed. Return to campaign to resume or retry."});}
          finally{if(g===runGen)set({busy:false});}
        })();
        return;
      }
      try{
        if(current.mode==="realtime"&&current.map){
          clearRealtimePresentation();localRealtime=new RealtimeDefense(current.map,current.placement,current.kit,!!current.personal,!!current.focusCommand&&defenseFocusAvailable(current));
          const view=localRealtime.view();runGen++;
          set({squadDefense:{...current,phase:"running",view},battle:view.battle,queue:[],busy:false,ticker:null});
          scheduleRealtime(true);return;
        }
        localDefense=new SquadDefense(current.placement as DefensePlacement);
      }catch{set({ticker:"Invalid deployment. Check placement."});return;}
      runGen++;set({squadDefense:{...current,phase:"running",view:localDefense.view()},battle:localDefense.view().battle,queue:refreshQueue(localDefense.view().battle),busy:false,ticker:null});
      scheduleDefense(100);
    },
    pauseSquadDefense:()=>{
      const current=get().squadDefense;const engine=current?.mode==="realtime"?localRealtime:localDefense;
      if(current?.phase!=="running"||!engine)return;
      clearDefenseTimer();clearRealtimePresentation();runGen++;set({squadDefense:{...current,phase:"paused"},floats:[],consequences:[]});acceptDefenseView(engine.view());
    },
    resumeSquadDefense:()=>{
      const current=get().squadDefense;if(current?.phase!=="paused"||!(current.mode==="realtime"?localRealtime:localDefense)||typeof document!=="undefined"&&document.hidden)return;
      runGen++;set({squadDefense:{...current,phase:"running"}});if(current.mode==="realtime")scheduleRealtime(true);else scheduleDefense();
    },
    closeSquadDefense:()=>{
      const current=get().squadDefense;if(!current)return;
      captureDefenseRecord(current);
      clearDefenseTimer();clearRealtimePresentation();runGen++;localDefense=null;localRealtime=null;recoverView=null;
      selectAcceptedBattleRules(defensePriorGrid?{rulesetVersion:TACTICAL_VNEXT_RULESET}:null);
      selectAcceptedIntentRules(defensePriorIntent?{rulesetVersion:TACTICAL_VNEXT_RULESET}:null);
      set({squadDefense:null,screen:"war-table",battle:emptyBattle(),queue:[],threats:[],currentRunKey:null,selectedMissionId:null,activeRulesetVersion:null,busy:false,banner:null,ticker:null,floats:[],consequences:[],attackingId:null,combatMoment:null,combatFx:[],enemyScene:null,pendingContactFxId:null,displayHp:{}});
    },
    defenseSessionRecords:{},
    defenseRecordFor:(owned)=>{const record=get().defenseSessionRecords[owned?"personal":"loan"]?.[challengeVersion()??1];return defenseRecordsCurrent()&&record?.version===challengeVersion()?record:undefined;},
    suspendedDefenseStage:null,
    suspendDefenseBuild:()=>{
      const s=get(),current=s.squadDefense,scope=defenseAccountScope();
      if(current?.authority)return;
      if(!scope||!current?.personal||current.phase!=="setup"||!current.challenge?.version||!current.map||s.busy||s.progressionCommitPending||unresolvedOperation(s.progression)||s.progression?.activeRunId)return;
      suspendedDefense={challenge:structuredClone(current.challenge),ids:current.kit.map(u=>u.id),scope};
      get().closeSquadDefense();
      set({suspendedDefenseStage:current.challenge.stageIndex+1});
    },
    resumeDefenseBuild:async()=>{
      const saved=suspendedDefense,s=get();
      if(!saved||!sameDefenseScope(saved.scope)){suspendedDefense=null;set({suspendedDefenseStage:null});return;}
      if(s.busy||s.progressionCommitPending||s.squadDefense||s.siegePractice||s.screen!=="war-table"||unresolvedOperation(s.progression)||s.progression?.activeRunId)return;
      await get().openPersonalDefense();
      const current=get().squadDefense;
      if(!current?.personal||current.challenge||current.phase!=="setup")return;
      if(saved!==suspendedDefense||!sameDefenseScope(saved.scope)){get().closeSquadDefense();suspendedDefense=null;set({suspendedDefenseStage:null});return;}
      const challenge=saved.challenge,map=stageFor(challenge)!.map;
      const roster=current.personal.available;
      const kit=saved.ids.every(id=>roster.some(u=>u.id===id))?saved.ids.map(id=>roster.find(u=>u.id===id)!):current.kit;
      const placement=rtBlankPlacement(kit);
      suspendedDefense=null;
      set({suspendedDefenseStage:null,squadDefense:{...current,challenge,map,kit,phase:"setup",view:null,placement,selected:kit[0].id,skillIndex:0},battle:rtSetupBattle(map,placement,kit),queue:[]});
    },
    enableSquadDefenseChallenge:(origin=0)=>{
      const current=get().squadDefense;
      if(!defenseChallengeEnabled()||current?.mode!=="realtime"||current.phase!=="setup"||current.challenge||current.training||current.map?.id!==RT_MAP_LARGE.id)return;
      syncDefenseRecords();
      const record=get().defenseRecordFor(!!current.personal),challenge=newSessionChallengeCursor(challengeVersion(),record,origin);
      if(!challenge)return;
      suspendedDefense=null;set({suspendedDefenseStage:null});
      const map=stageFor(challenge)!.map,kit=current.kit,placement=rtBlankPlacement(kit);
      set({squadDefense:{...current,challenge,map,kit,placement},battle:rtSetupBattle(map,placement,kit),queue:[]});
    },
    advanceSquadDefenseChallenge:()=>{
      const current=get().squadDefense,view=current?.view;
      if(!defenseChallengeEnabled()||current?.mode!=="realtime"||current.phase!=="result"||!current.challenge||!view||!("elapsedMs" in view)||view.status!=="VICTORY")return;
      if(current.authority){if(!current.authority.receipt||current.authority.receipt.result?.status!=="VICTORY"||current.authority.state.attempt?.status!=="BETWEEN")return;const o=current.authority.state.attempt.origin;get().closeSquadDefense();void get().openAuthorityDefense(o,true);return;}
      captureDefenseRecord(current);
      const challenge=nextChallengeCursor(current.challenge,view);
      if(!challenge)return;
      const map=stageFor(challenge)!.map,kit=current.kit,placement=rtBlankPlacement(kit);
      clearDefenseTimer();clearRealtimePresentation();runGen++;localDefense=null;localRealtime=null;
      // The exact frozen kit persists across stages; no repeat score.
      set({squadDefense:{...current,challenge,map,phase:"setup",view:null,placement,selected:kit[0].id,skillIndex:0},
        screen:"battle",battle:rtSetupBattle(map,placement,kit),busy:false,queue:[],ticker:null,floats:[],consequences:[],
        attackingId:null,lastActionSkillId:null,impactId:null,combatMoment:null,combatFx:[],pendingContactFxId:null,enemyScene:null,displayHp:{}});
    },
    restartSquadDefenseChallenge:(checkpoint=false)=>{
      const current=get().squadDefense,view=current?.view;
      if(!defenseChallengeEnabled()||current?.mode!=="realtime"||current.phase!=="result"||!current.challenge||!view||!("elapsedMs" in view)||view.status==="ACTIVE")return;
      if(current.authority){if(!current.authority.receipt)return;const o=checkpoint===true?10:checkpoint===false?0:checkpoint;if(!current.authority.state.checkpoints.includes(o))return;get().closeSquadDefense();void get().openAuthorityDefense(o,false);return;}
      const progress=challengeProgress(current.challenge,view);
      if(!progress)return;
      // A new run discards bank; best is scoped to this in-memory practice.
      captureDefenseRecord(current);
      const challenge=restartChallengeCursor(current.challenge,view,checkpoint);if(!challenge)return;
      const map=stageFor(challenge)!.map,kit=current.kit,placement=rtBlankPlacement(kit);
      clearDefenseTimer();clearRealtimePresentation();runGen++;localDefense=null;localRealtime=null;
      set({squadDefense:{...current,challenge,map,phase:"setup",view:null,placement,selected:kit[0].id,skillIndex:0},
        screen:"battle",battle:rtSetupBattle(map,placement,kit),busy:false,queue:[],ticker:null,floats:[],consequences:[],
        attackingId:null,lastActionSkillId:null,impactId:null,combatMoment:null,combatFx:[],pendingContactFxId:null,enemyScene:null,displayHp:{}});
    },
    redeploySquadDefense:()=>{
      const current=get().squadDefense;if(!current||current.challenge)return;
      clearDefenseTimer();clearRealtimePresentation();runGen++;localDefense=null;localRealtime=null;
      set({squadDefense:{...current,phase:"setup",view:null,skillIndex:0},screen:"battle",battle:current.mode==="realtime"&&current.map?rtSetupBattle(current.map,current.placement,current.kit):defenseSetupBattle(current.placement as DefensePlacement),busy:false,queue:[],ticker:null,floats:[],consequences:[],attackingId:null,combatFx:[],pendingContactFxId:null,displayHp:{}});
    },
    siegePractice:null,
    openRelaySiegePractice:(formation)=>{
      const current=get();
      if(!relaySiegePracticeEnabled()||current.busy||current.progressionCommitPending||(!current.siegePractice&&(current.screen!=="war-table"||!current.foundationCompleted||current.progressionStatus!=="ready"||unresolvedOperation(current.progression)||current.progression?.activeRunId)))return;
      if(!localSiege){siegePriorGrid=BATTLEFIELD_VNEXT_PREVIEW;siegePriorIntent=TACTICAL_VNEXT_ENABLED;}
      runGen++;recoverView=null;
      try{localSiege=new RelaySiegePractice(formation,localSiegeTrainingKit??undefined);}catch{
        localSiege=null;localSiegeTrainingKit=null;localSiegeTrainingSetup=null;localSiegeTrainingAccount=null;selectAcceptedBattleRules(siegePriorGrid?{rulesetVersion:TACTICAL_VNEXT_RULESET}:null);
        selectAcceptedIntentRules(siegePriorIntent?{rulesetVersion:TACTICAL_VNEXT_RULESET}:null);
        set({siegePractice:null,screen:"war-table",busy:false,battle:emptyBattle(),currentRunKey:null,selectedMissionId:null,progressionError:"Relay Siege could not start. Try again."});return;
      }
      const view=localSiege.view();
      if(view.skillTraining&&localSiegeTrainingSetup?.training) localSiegeTrainingSetup={...localSiegeTrainingSetup,training:{...localSiegeTrainingSetup.training,classicFormation:formation}};
      set({siegePractice:view,screen:"battle",battle:view.battle,queue:refreshQueue(view.battle),threats:view.threats,
        currentRunKey:RELAY_SIEGE_PRACTICE_ID,selectedMissionId:RELAY_SIEGE_PRACTICE_ID,selectedSquadIds:[],
        activeRulesetVersion:TACTICAL_VNEXT_RULESET,lastHowl:null,chapterMode:false,selectedTrialLevel:null,
        busy:false,banner:null,ticker:null,floats:[],consequences:[],attackingId:null,lastActionSkillId:null,impactId:null,
        combatMoment:null,s3CombatProof:null,combatFx:[],enemyScene:null,pendingContactFxId:null,displayHp:{},currentFieldContext:null});
    },
    closeRelaySiegePractice:()=>{
      if(!localSiege)return;
      runGen++;localSiege=null;localSiegeTrainingKit=null;localSiegeTrainingSetup=null;localSiegeTrainingAccount=null;recoverView=null;
      selectAcceptedBattleRules(siegePriorGrid?{rulesetVersion:TACTICAL_VNEXT_RULESET}:null);
      selectAcceptedIntentRules(siegePriorIntent?{rulesetVersion:TACTICAL_VNEXT_RULESET}:null);
      set({siegePractice:null,screen:"war-table",battle:emptyBattle(),queue:[],threats:[],currentRunKey:null,selectedMissionId:null,
        activeRulesetVersion:null,busy:false,banner:null,ticker:null,floats:[],consequences:[],attackingId:null,combatMoment:null,
        combatFx:[],enemyScene:null,pendingContactFxId:null,displayHp:{}});
    },
    openLastHowl: async (action, runId) => {
      const summary = get().progression?.lastHowl;
      if (get().busy || !summary || (action === "start" && summary.newStartsEnabled === false)) return;
      const g = ++runGen;
      set({ busy: true, progressionError: null });
      try {
        const view = await requestLastHowl(action, action === "state" ? { runId } : { previousRunId: runId });
        if (g !== runGen) return;
        prepareLastHowlRoster(view.roster);
        const rules = { rulesetVersion: TACTICAL_VNEXT_RULESET };
        selectAcceptedBattleRules(rules);
        selectAcceptedIntentRules(rules);
        set({ currentRunKey: view.runId, selectedMissionId: null, chapterMode: false, selectedTrialLevel: null,
          identity: identityCache(resolvePlayerIdentity()), floats: [], consequences: [], lastActionSkillId: null,
          impactId: null, s3CombatProof: null, displayHp: {} });
        acceptLastHowl(view);
      } catch {
        if (g !== runGen) return;
        set({ busy: false, progressionError: "Last Howl could not connect. Refresh the War Table and try again." });
        void get().loadFoundationProgression();
      }
    },
    abandonLastHowl: () => submitLastHowl({ type: "abandon" }),
    activeRulesetVersion: null,
    battle: emptyBattle(),
    busy: false,
    banner: null,
    ticker: null,
    floats: [],
    threats: [],
    attackingId: null,
    lastActionSkillId: null,
    impactId: null,
    impactKey: 0,
    combatMoment: null,
    s3CombatProof: null,
    combatFx: [],
    pendingContactFxId: null,
    enemyScene: null,
    displayHp: {},
    consequences: [],
    muted: false,
    queue: [],
    identity: resolvePlayerIdentity(),
    onboardingEnabled: false,
    onboardingStageId: DEFAULT_ONBOARDING_STAGE,
    onboardingCompleted: {},
    lastVictoryKey: null,
    currentRunKey: null,
    progression: null,
    progressionStatus: "idle",
    progressionError: null,
    progressionCommitPending: false,
    continueRequestId: null,
    foundationCompleted: false,
    selectedMissionId: null,
    missionFirstClear: null,
    storySave: null,
    selectedSquadIds: [],
    selectedApproach: "standard",
    selectedDirectiveTier: "standard",
    selectedLockdownPlan: "anchor",
    selectedCarrierJam: false,
    selectedVeteranChallenge: false,
    selectedMasteryChallenge: null,
    currentFieldContext: null,
    fieldResult: null,
    confirmedFieldLossSnapshot: (runId, missionId) => {
      const current = get();
      // A receipt restored after losing the response may have no matching
      // authoritative terminal snapshot. In that case give no new diagnosis.
      if (current.screen !== "results" || current.progressionCommitPending ||
          current.currentRunKey !== runId || current.selectedMissionId !== missionId ||
          current.fieldResult?.runId !== runId || current.fieldResult.missionId !== missionId ||
          current.fieldResult.victory || recoverView?.runId !== runId || recoverView.battle.outcome !== "defeat")
        return null;
      return { runId, missionId, battle: recoverView.battle };
    },
    fieldMilestone: null,
    campaignResult: null,
    originConfirmedCommanderDefeat: null,
    chapterResult: null,
    selectedTrialLevel: null,
    trialResult: null,
    chapterMode: false,
    currentChapterIntel:null,
    currentCampaignContext: null,
    kodaSavePending: false,
    fieldRendSavePending: false,
    briefEntry: null,
    shadowSavePending: false,

    configureOnboarding: (opts) => {
      const prevEnabled = get().onboardingEnabled;
      const nextEnabled = typeof opts.enabled === "boolean" ? opts.enabled : prevEnabled;
      let nextStage = get().onboardingStageId;
      let completed = get().onboardingCompleted;
      let lastVictoryKey = get().lastVictoryKey;
      let currentRunKey = get().currentRunKey;
      if (opts.stageId != null && opts.stageId !== "") {
        nextStage = getOnboardingEncounter(opts.stageId).id;
      } else if (nextEnabled && !prevEnabled) {
        nextStage = DEFAULT_ONBOARDING_STAGE;
        completed = {};
        lastVictoryKey = null;
        currentRunKey = null;
      }
      set({
        onboardingEnabled: nextEnabled,
        onboardingStageId: nextStage,
        onboardingCompleted: completed,
        lastVictoryKey,
        currentRunKey,
      });
    },
    loadFoundationProgression: async () => {
      const oldError = get().progressionError;
      const staleRunHint = oldError === settlementGuidance("run_not_active") ? oldError : null;
      // A failed refresh is not evidence that a stale-run warning has resolved.
      set({ progressionStatus: "loading", progressionError: staleRunHint });
      try {
        const progression = await loadFoundationProgression();
        if (staleRunHint && progression.revision < (get().progression?.revision ?? 0)) {
          set({ progressionStatus: "error", progressionError: staleRunHint });
          return;
        }
        applyCanonicalProgression(progression,true);
        if (!get().squadDefense && !get().siegePractice && !get().lastHowl && !((isColdRun(get().currentRunKey)||isDeadAirRun(get().currentRunKey)) && ["battle","results"].includes(get().screen)) && progression.completed && progression.operations?.["broken-signal"]) set({ screen: "war-table" });
      } catch (error) {
        const reason = error instanceof FoundationProgressionError ? error.code : "progression_request_failed";
        const canonical = error instanceof FoundationProgressionError ? error.state : null;
        if (canonical && !staleRunHint) applyCanonicalProgression(canonical);
        set({
          progressionStatus: canonical && !staleRunHint ? "ready" : "error",
          progressionError: staleRunHint ?? reason,
        });
      }
    },
    refreshIdentity: () => {
      syncDefenseRecords();
      if(suspendedDefense&&!sameDefenseScope(suspendedDefense.scope)){suspendedDefense=null;set({suspendedDefenseStage:null});}
      const identity = identityCache(resolvePlayerIdentity());
      set({ identity });
      const sessionAtRefresh = typeof window !== "undefined" ? (window as unknown as {__ahAlphaAccountSession?:unknown}).__ahAlphaAccountSession || null : null;
      void hydrateEquippedState().then((ok) => {
        if (!ok || (typeof window !== "undefined" && ((window as unknown as {__ahAlphaAccountSession?:unknown}).__ahAlphaAccountSession || null) !== sessionAtRefresh)) return;
        const next = identityCache(resolvePlayerIdentity());
        set({ identity: next });
      });
    },
    upgradeGrowth: async (heroId, discipline, skillId, rank) => {
      const current = get();
      const growth = current.progression?.playerGrowth;
      if (current.screen !== "war-table" || current.busy || current.progressionCommitPending || !current.progression || !growth) return;
      const hero = growthHero(growth,heroId);
      const doctrine = skillId === "atlas:doctrine:" + discipline;
      const talent = ATLAS_CATALOG.nodes.find(n => n.id === skillId);
      const atlasChoice = doctrine || !!talent;
      if (atlasChoice && (!current.progression.signalAtlasV3 || growth.version !== 3)) return;
      if (!hero || (hero.discipline && hero.discipline !== discipline && (!doctrine || Object.keys(hero.ranks).length > 0)) ||
          !((heroId === "alpha" && ["vanguard", "howlkeeper"].includes(discipline)) ||
            (heroId === "ally-02" && ["pursuer", "disruptor"].includes(discipline)) ||
            (heroId === "ally-03" && ["sentinel", "medic"].includes(discipline))) ||
          (growth.earnedPoints - growth.spentPoints) < (doctrine ? 0 : talent?.cost ?? 1) || (hero.ranks[skillId] ?? 0) + 1 !== rank) return;
      if (talent && (talent.heroId !== heroId || talent.discipline !== discipline || hero.atlasNodes?.includes(skillId) ||
          talent.requires.some(id => !hero.atlasNodes?.includes(id)) || talent.rankRequirements.some(p => (hero.ranks[p.skillId] ?? 0) < p.rank))) return;
      if (atlasChoice) { /* Ownership and full prerequisite validation remain on the server. */
      } else if (skillId === "pack-link-v1") {
        if (current.progression.packLinkCostV1 !== 1 || heroId !== "alpha" || !hero.ranks["alpha-howl"] || hero.packLink || rank !== 1) return;
      } else if (skillId === "blood-scent-v1") {
        if (current.progression.bloodScentCostV1 !== 1 || heroId !== "alpha" || !hero.ranks["alpha-rend"] || hero.bloodScent || rank !== 1) return;
      } else if (!rankChanges(growthPreviewBase(skillId,current.progression),hero,rank,discipline).length) return;
      set({ progressionCommitPending: true, progressionError: null });
      try {
        const state = await upgradePlayerGrowth(createFoundationRequestId("growth-upgrade"), current.progression.revision, heroId, discipline, skillId, rank);
        if (state.revision >= (get().progression?.revision ?? 0)) applyCanonicalProgression(state);
      } catch (error) {
        const canonical = error instanceof FoundationProgressionError ? error.state : null;
        if (canonical && canonical.revision >= (get().progression?.revision ?? 0)) applyCanonicalProgression(canonical);
        const code = error instanceof FoundationProgressionError ? error.code : "progression_request_failed";
        // A lost response does not prove whether the server committed the purchase.
        // Never retry automatically with a new requestId.
        set({ progressionError: `Skillbook upgrade not confirmed (${code}). Refresh to check your saved rank before trying again.` });
      } finally { set({ progressionCommitPending: false }); }
    },
    respecGrowth: async (heroId) => {
      const current = get();
      const growth = current.progression?.playerGrowth;
      const hero = growth?.heroes.find(h => h.heroId === heroId);
      if (current.screen !== "war-table" || current.busy || current.progressionCommitPending ||
          !current.progression || !hero || (hero.respecUsed && !current.progression.growthRespecRepeatable) || Object.keys(hero.ranks).length === 0) return;
      set({ progressionCommitPending: true, progressionError: null });
      try {
        const state = await respecPlayerGrowth(createFoundationRequestId("growth-respec"), current.progression.revision, heroId);
        if (state.revision >= (get().progression?.revision ?? 0)) applyCanonicalProgression(state);
      } catch (error) {
        const canonical = error instanceof FoundationProgressionError ? error.state : null;
        if (canonical && canonical.revision >= (get().progression?.revision ?? 0)) applyCanonicalProgression(canonical);
        set({ progressionError: "Respec was not saved. Refresh your Skillbook and try again." });
      } finally { set({ progressionCommitPending: false }); }
    },
    selectTreeEquipment: async (hero,choice) => {
      const initial=get(),state=initial.progression;
      // Preserve the existing mission-brief selectors. This entry is idle War
      // Table only and uses the same canonical save routes and receipt rules.
      const scopeGetter=typeof window!=="undefined"?(window as Window&{AHPlayerId?:{authScope?:()=>readonly unknown[]|null}}).AHPlayerId?.authScope:undefined;
      const scope=scopeGetter?.();
      const sameScope=()=>{const next=scopeGetter?.();return !!scope&&!!next&&scope[0]===next[0]&&scope[1]===next[1];};
      const idle=(s:Store)=>["war-table","brief"].includes(s.screen)&&s.screen===initial.screen&&s.foundationCompleted&&s.progressionStatus==="ready"&&
        !s.progressionError&&!s.busy&&!s.kodaSavePending&&!s.shadowSavePending&&!s.fieldRendSavePending&&!s.squadDefense&&!s.siegePractice&&!s.lastHowl&&
        !s.progression?.activeRunId&&!s.progression?.tacticalChapter?.activeRunId&&!unresolvedOperation(s.progression)&&!s.replayRun;
      if(!treeEquipmentEnabled()||!scope||!state||!state.personalSquadDefenseV1||!idle(initial)||initial.progressionCommitPending||
         !treeEquipmentLegalChoice(hero,choice)||!treeEquipmentUnlocked(state,hero)||treeEquipmentSelection(state,hero)===choice)return false;
      const revision=state.revision;
      set({progressionCommitPending:true,progressionError:null});
      try{
        const before=await loadPersonalDefense(initial.identity),current=get();
        if(!sameScope()||!idle(current)||current.progression?.revision!==revision||!current.progression?.personalSquadDefenseV1||
           !treeEquipmentUnlocked(current.progression,hero)||before.accountRevision!==revision||
           !projectedTreeEquipment(before,hero,treeEquipmentSelection(state,hero)))throw Error("selection_context_changed");
        const receipt=hero==="alpha"
          ?await saveFieldRend(createFoundationRequestId("field-rend"),revision,choice as FieldRend)
          :await saveTeammateSidegrade(createFoundationRequestId(hero==="ally-02"?"koda-sidegrade":"shadow-sidegrade"),revision,hero==="ally-02"?"koda":"shadow",choice as KodaSidegrade);
        if(!sameScope()||receipt.revision!==revision+1||treeEquipmentSelection(receipt,hero)!==choice)throw Error("selection_receipt_unconfirmed");
        // Existing receipts do not promise read-route capability metadata.
        // Re-read canonical state and executable preview, without replaying a
        // write or changing screens, before displaying an equipped result.
        const confirmed=await loadFoundationProgression();
        if(!sameScope()||confirmed.revision!==receipt.revision||!confirmed.personalSquadDefenseV1||
           !treeEquipmentUnlocked(confirmed,hero)||treeEquipmentSelection(confirmed,hero)!==choice)throw Error("selection_state_unconfirmed");
        const after=await loadPersonalDefense(initial.identity);
        if(!sameScope()||!idle(get())||get().progression?.revision!==revision||after.accountRevision!==confirmed.revision||
           !projectedTreeEquipment(after,hero,choice))throw Error("selection_projection_unconfirmed");
        applyCanonicalProgression(confirmed);return true;
      }catch{
        if(sameScope())set({progressionError:"Skill change not confirmed. Refresh the account before trying again."});
        return false;
      }finally{if(sameScope()||get().progression===state)set({progressionCommitPending:false});}
    },
    readPermanentSkillChoices:async ()=>{
      const before=get(),state=before.progression;
      const scopeGetter=typeof window!=="undefined"?(window as Window&{AHPlayerId?:{authScope?:()=>readonly unknown[]|null}}).AHPlayerId?.authScope:undefined;
      const scope=scopeGetter?.();
      const sameScope=()=>{const next=scopeGetter?.();return !!scope&&!!next&&scope[0]===next[0]&&scope[1]===next[1]};
      if(!permanentSkillsEnabled(state)||!scope||!state||!["war-table","brief"].includes(before.screen)||before.progressionStatus!=="ready"||before.progressionCommitPending||before.busy)return false;
      const protocol=permanentProtocol(state);
      if(state.skillSpecializationsV1?.revision===state.revision&&state.skillSpecializationsV1.version===(protocol||1))return true;
      if(permanentRead?.state===state&&permanentRead.scope[0]===scope[0]&&permanentRead.scope[1]===scope[1])return permanentRead.promise;
      const promise=(async()=>{
       try{
        const projection=await loadPermanentSkillProjection(protocol);
        if(!sameScope()||get().progression!==state||get().progressionCommitPending||!["war-table","brief"].includes(get().screen)||get().busy||projection.revision!==state.revision||projection.version!==(protocol||1))return false;
        applyCanonicalProgression({...state,skillSpecializationsV1:projection});return true
       }catch{return false}
      })();
      permanentRead={state,scope,promise};
      try{return await promise}finally{if(permanentRead?.promise===promise)permanentRead=null}
    },
    selectPermanentSkill:async(action,unitId,choice,slot)=>{
      const before=get(),state=before.progression,projection=state?.skillSpecializationsV1,protocol=permanentProtocol(state);
      const selectedSlot=choice==="base"?slot:permanentSkill(choice)?.slot;
      const scopeGetter=typeof window!=="undefined"?(window as Window&{AHPlayerId?:{authScope?:()=>readonly unknown[]|null}}).AHPlayerId?.authScope:undefined;
      const scope=scopeGetter?.();
      const sameScope=()=>{const next=scopeGetter?.();return !!scope&&!!next&&scope[0]===next[0]&&scope[1]===next[1]};
      const idle=(s:Store)=>["war-table","brief"].includes(s.screen)&&s.screen===before.screen&&s.foundationCompleted&&s.progressionStatus==="ready"&&!s.progressionError&&!s.busy&&!s.kodaSavePending&&!s.shadowSavePending&&!s.fieldRendSavePending&&!s.squadDefense&&!s.siegePractice&&!s.lastHowl&&!s.progression?.activeRunId&&!s.progression?.tacticalChapter?.activeRunId&&!unresolvedOperation(s.progression)&&!s.replayRun;
      if(!permanentSkillsEnabled(state)||!scope||!state||!projection||projection.revision!==state.revision||before.progressionCommitPending||!idle(before)||projection.version!==(protocol||1)||!confirmedPermanentAction(projection,action,unitId,choice,selectedSlot))return false;
      const revision=state.revision;
      set({progressionCommitPending:true,progressionError:null});
      try {
        const fresh=await loadPermanentSkillProjection(protocol);
        if(!sameScope()||!idle(get())||get().progression!==state||fresh.revision!==revision||!confirmedPermanentAction(fresh,action,unitId,choice,selectedSlot))throw Error("permanent_skill_context_changed");
        const receipt=await savePermanentSkillChoice(action,unitId,choice,revision,createFoundationRequestId("skill-specialization"),protocol,selectedSlot);
        const canonical=await loadFoundationProgression(),confirmed=await loadPermanentSkillProjection(protocol);
        const row=confirmed.entries.find(e=>e.unitId===unitId&&e.skillId===choice);
        const selected=selectedSlot?permanentSelectionAtSlot(confirmed,unitId,selectedSlot):undefined;
        const matches=action==="unlock"?row?.owned===true:choice==="base"?(selectedSlot?selected===undefined:permanentSelectedForUnit(confirmed,unitId).length===0):!!row?.owned&&row.equipped&&selected===choice;
        if(!sameScope()||!idle(get())||get().progression!==state||canonical.revision!==receipt.revision||confirmed.revision!==receipt.revision||!matches)throw Error("permanent_skill_receipt_unconfirmed");
        applyCanonicalProgression({...canonical,skillSpecializationsV1:confirmed},true);return true
      }catch{
        if(sameScope())set({progressionError:"Skill specialization not confirmed. Refresh the account before retrying."});
        return false
      }finally{if(sameScope()||get().progression===state)set({progressionCommitPending:false})}
    },
    selectLungeDoctrine: async (choice) => {
      const current = get();
      const progression = current.progression;
      const hero = growthHero(progression?.playerGrowth, "ally-02");
      if (!["war-table","brief"].includes(current.screen) || current.busy || current.progressionCommitPending || current.replayRun || current.siegePractice || current.squadDefense || current.lastHowl || progression?.activeRunId || unresolvedOperation(progression) ||
          !progression?.lungeDoctrineAvailable || !canSelectLungeDoctrine(hero) ||
          (hero?.lungeDoctrine ?? "heavy") === choice) return false;
      const requestId = createFoundationRequestId("lunge-doctrine");
      set({ progressionCommitPending: true, progressionError: null });
      try {
        const receipt = await saveLungeDoctrine(requestId, progression.revision, choice);
        if (receipt.revision <= progression.revision ||
            (growthHero(receipt.playerGrowth, "ally-02")?.lungeDoctrine ?? "heavy") !== choice ||
            receipt.revision < (get().progression?.revision ?? 0)) return false;
        applyCanonicalProgression(receipt);
        return true;
      } catch (error) {
        const canonical = error instanceof FoundationProgressionError ? error.state : null;
        if (canonical && canonical.revision >= (get().progression?.revision ?? 0)) applyCanonicalProgression(canonical);
        const code = error instanceof FoundationProgressionError ? error.code : "progression_request_failed";
        set({ progressionError: `Doctrine save not confirmed (${code}). Refresh to check your saved choice.` });
        return false;
      } finally { set({ progressionCommitPending: false }); }
    },
    selectMastery: async (unitId, choice) => {
      const current = get();
      if (!["brief", "war-table"].includes(current.screen) || current.busy || current.progressionCommitPending || !current.progression) return;
      if ((!["A","B","VETERAN_ON","VETERAN_OFF","FIELD_ON","FIELD_OFF","CLOSE_WATCH_ON","CLOSE_WATCH_OFF","REMOTE_SHELTER_ON","REMOTE_SHELTER_OFF","DIRECTED_SIGNAL_ON","DIRECTED_SIGNAL_OFF","PET_ROLE_ON","PET_ROLE_OFF"].includes(choice)) || companionRunLocked(current.progression,unitId) ||
          (unitId!=="alpha" && masteryRecord(current.progression.packMastery,unitId).stage < 3) ||
          masteryRecord(current.progression.packMastery,unitId).selected === choice) return;
      set({ progressionCommitPending: true, progressionError: null });
      try {
        const state = await savePackMastery(createFoundationRequestId("pack-mastery"), current.progression.revision, unitId, choice);
        if (state.revision >= (get().progression?.revision ?? 0)) applyCanonicalProgression(state);
      } catch (error) {
        const canonical = error instanceof FoundationProgressionError ? error.state : null;
        if (canonical && canonical.revision >= (get().progression?.revision ?? 0)) applyCanonicalProgression(canonical);
        set({ progressionError: error instanceof FoundationProgressionError && error.code === "mastery_run_active" ? "Finish this companion's committed attempt before changing mastery." : "Mastery option could not be saved. Refresh and retry." });
      } finally { set({ progressionCommitPending: false }); }
    },
    selectLockdownPlan: (plan) => {
      const s = get();
      if (s.screen !== "brief" || s.busy || s.progressionCommitPending || !s.selectedMasteryChallenge || !s.progression?.fieldOps?.lockdownPlansAvailable || s.progression.fieldOps.activeMissionRun || !["anchor", "crosslink"].includes(plan)) return;
      set({ selectedLockdownPlan: plan });
    },
    selectDirectiveTier: (tier) => {
      const current = get();
      if (current.selectedMasteryChallenge || current.selectedCarrierJam) return;
      if (current.screen !== "brief" || current.busy || current.progressionCommitPending || getMissionDef(current.selectedMissionId)?.activity !== "FIELD_OP" || !current.progression?.fieldOps?.commander?.unlockedDirectiveTiers?.includes(tier)) return;
      set({ selectedDirectiveTier: tier });
    },
    selectApproach: (approach) => {
      const current = get();
      if (current.progression?.fieldOps?.activeMissionRun?.fieldContext?.progressionVersion===2) return;
      if (current.selectedMasteryChallenge && current.progression?.fieldOps?.activeMissionRun) return;
      if (current.screen !== "brief" || current.busy || getMissionDef(current.selectedMissionId)?.activity !== "FIELD_OP") return;
      if (!current.progression?.fieldOps?.commander?.unlockedApproaches.includes(approach)) return;
      set({ selectedApproach: approach });
    },
    chooseDoctrine: async () => {
      const current=get(),chapter=current.progression?.tacticalChapter;
      if(current.progressionCommitPending||!current.progression||chapter?.status!=="AVAILABLE")return;
      set({progressionCommitPending:true,progressionError:null});
      try {
        const next=await chooseTacticalDoctrine(createFoundationRequestId("chapter-choose"),current.progression.revision,"RECON");
        applyCanonicalProgression(next);
      }catch(error){
        const canonical=error instanceof FoundationProgressionError?error.state:null;
        if(canonical)applyCanonicalProgression(canonical);
        set({progressionError:"Doctrine selection not recorded. Refresh to verify before retrying."});
      }finally{set({progressionCommitPending:false})}
    },
    openChapterBrief: (entry) => {
      const current=get(),chapter=current.progression?.tacticalChapter;
      if(!chapter||chapter.status!=="ACTIVE"||chapter.doctrine!=="RECON"||!current.foundationCompleted)return;
      const missionId=["field-relay-recovery","field-relay-intercept","dead-relay-courier"][chapter.completedMissionIds.length];
      if(!missionId)return;
      const active=current.progression?.chapterActiveMission;
      if (!chapter.activeRunId && missionId==="field-relay-recovery" && current.progression?.chapterRelayStartsDisabled) {
        set({progressionError:"Ghost Signal Relay Recovery is not available. Field Ops Relay Recovery is a separate mission."});
        return;
      }
      if(chapter.activeRunId && (!active||active.runId!==chapter.activeRunId||active.missionId!==missionId)){
        set({progressionError:"Saved chapter run could not be restored. Refresh Tactical Ops."});return;
      }
      const currentSquad=active?.squadIds||["alpha","ally-02","ally-03"];
      set({screen:"brief",briefEntry:entry ?? null,chapterMode:true,selectedCarrierJam:false,selectedMasteryChallenge:null,selectedVeteranChallenge:false,
        selectedTrialLevel:null,trialResult:null,replayPick:null,replayRun:null,replayOutcome:null,replayReceipt:null,
        selectedMissionId:missionId,selectedSquadIds:[...currentSquad],
        selectedApproach:active?.fieldContext?.approach||"standard",
        selectedDirectiveTier:active?.fieldContext?.directiveTier||"standard",
        currentCampaignContext:null,chapterResult:null,campaignResult:null,fieldResult:null,fieldMilestone:null,progressionError:null});
    },
    abandonChapterRecovery: async (runId) => {
      const current=get(), progression=current.progression;
      const active=progression?.chapterActiveMission;
      if (current.busy || current.progressionCommitPending || current.progressionStatus!=="ready" ||
          !progression || active?.runId!==runId || active.recovery!=="abandon_only" ||
          progression.tacticalChapter?.activeRunId!==runId || !["brief","war-table"].includes(current.screen)) return false;
      const revision=progression.revision;
      const cached=chapterRecoveryRequest;
      const requestId=cached?.runId===runId&&cached.revision===revision
        ? cached.requestId : createFoundationRequestId("chapter-abandon");
      chapterRecoveryRequest={runId,revision,requestId};
      const generation=runGen;
      set({progressionCommitPending:true,progressionError:null});
      try {
        const next=await abandonLegacyChapterRun(requestId,revision,runId);
        if (runGen!==generation || get().progression?.chapterActiveMission?.runId!==runId ||
            next.revision<(get().progression?.revision??0)) return false;
        chapterRecoveryRequest=null;
        const leaveBrief=get().screen==="brief";
        applyCanonicalProgression(next);
        if(leaveBrief)get().backToHub();
        return true;
      } catch {
        if (runGen===generation && get().progression?.chapterActiveMission?.runId===runId)
          set({progressionError:"Abandonment was not confirmed. Retry the same action or refresh the War Table."});
        return false;
      } finally {
        if (runGen===generation && get().progressionCommitPending &&
            get().progression?.chapterActiveMission?.runId===runId) set({progressionCommitPending:false});
      }
    },
    saveChapterResult: async () => {
      const s=get(),mission=getMissionDef(s.selectedMissionId);
      if(!s.chapterMode||s.screen!=="results"||s.progressionCommitPending||!mission||
         !s.currentRunKey||!s.progression||!s.battle.results)return;
      if(s.chapterResult?.runId===s.currentRunKey)return;
      const result=s.battle.results;
      const report=mission.activity==="FIELD_OP"?fieldReport(s.battle):
        {victory:s.battle.outcome==="victory",turns:result.turns,objectiveComplete:s.battle.outcome==="victory",
          squadStanding:result.squadStanding,squadDeployed:result.squadDeployed,
          ...(s.battle.failureReason?{failureReason:s.battle.failureReason}:{})};
      if(!report)return;
      const requestId=s.continueRequestId||createFoundationRequestId("chapter-continue");
      set({progressionCommitPending:true,progressionError:null,continueRequestId:requestId});
      try {
        const response=await continueOperationMission(requestId,s.progression.revision,s.currentRunKey,
          false,mission.activity==="FIELD_OP"?report as import("../data/fieldOps").FieldReport:undefined,
          mission.activity!=="FIELD_OP"?report as CampaignReport:undefined,
          s.activeRulesetVersion||undefined,true);
        if(!response.chapterResult||response.chapterResult.runId!==s.currentRunKey)throw new FoundationProgressionError("invalid_chapter_receipt");
        if(get().currentRunKey!==s.currentRunKey)return;
        applyCanonicalProgression(response.state);
        set({chapterResult:response.chapterResult,progressionCommitPending:false});
      }catch(error){
        if(get().currentRunKey!==s.currentRunKey)return;
        const canonical=error instanceof FoundationProgressionError?error.state:null;
        if(canonical)applyCanonicalProgression(canonical);
        set({progressionCommitPending:false,progressionError:"Chapter result not confirmed. Retry saving or refresh."});
      }
    },
    saveTrialResult: async () => {
      const s = get();
      if (s.selectedTrialLevel === null || s.screen !== "results" || s.progressionCommitPending || !s.currentRunKey || !s.progression || !s.battle.results) return;
      if (s.trialResult?.runId === s.currentRunKey) return;
      const activeTrial = s.progression.signalTrials?.activeRun;
      if (activeTrial?.runId !== s.currentRunKey || activeTrial.level !== s.selectedTrialLevel) return;
      const result = s.battle.results;
      const report = { trialLevel:activeTrial.level,trialRevision:activeTrial.trialRevision,victory:s.battle.outcome==="victory",objectiveComplete:s.battle.outcome==="victory",turns:result.turns,squadStanding:result.squadStanding,squadDeployed:result.squadDeployed,...(s.battle.failureReason==="DEADLINE"?{failureReason:"DEADLINE" as const}:{}) };
      const requestId=s.continueRequestId || createFoundationRequestId("trial-continue");
      set({progressionCommitPending:true,progressionError:null,continueRequestId:requestId});
      try {
        const committed=await continueSignalTrial(requestId,s.progression.revision,s.currentRunKey,report);
        if(get().currentRunKey!==s.currentRunKey)return;
        applyCanonicalProgression(committed.state);
        set({trialResult:committed.trialResult,progressionCommitPending:false});
      } catch(error) {
        if(get().currentRunKey!==s.currentRunKey)return;
        const canonical=error instanceof FoundationProgressionError?error.state:null;
        if(canonical)applyCanonicalProgression(canonical);
        const receipt=canonical?.signalTrials?.lastResult;
        if(receipt?.runId===s.currentRunKey)set({trialResult:receipt,progressionCommitPending:false,progressionError:null});
        else set({progressionCommitPending:false,progressionError:"Trial result not saved. Retry recording before leaving."});
      }
    },
    saveFieldResult: async () => {
      const current=get(),runId=current.currentRunKey,missionId=current.selectedMissionId;
      if(current.chapterMode||current.screen!=="results"||current.progressionCommitPending||!runId||!missionId||!current.progression||getMissionDef(missionId)?.activity!=="FIELD_OP")return;
      const existingReceipt=confirmedFieldReceipt(current.progression,runId,missionId);
      if(existingReceipt){set({fieldResult:existingReceipt,progressionCommitPending:false,progressionError:null});return;}
      if(!isOnlineAuthorityRun(runId)){set({progressionError:settlementGuidance("victory_authority_required")});return;}
      const requestId=current.continueRequestId||createFoundationRequestId("mission-continue");
      set({progressionCommitPending:true,continueRequestId:requestId,progressionError:null});
      const confirm=(canonical:FoundationProgressionState,milestone:FieldLegacyMilestone|null=null,loot?:unknown,direct=false)=>{
        if(get().currentRunKey!==runId||canonical.revision<(get().progression?.revision??0))return false;
        applyCanonicalProgression(canonical);
        const result=confirmedFieldReceipt(canonical,runId,missionId);
        if(!result)return false;
        if (direct && result.victory) {
          if (loot != null) queueLootBeat(loot, runId, missionId, true);
          else if (result.lootAndHonors == null) queueRewardBeat(`field:${runId}`);
        }
        set({fieldResult:!result.lootAndHonors&&loot!=null?{...result,lootAndHonors:loot}:result,fieldMilestone:milestone,progressionCommitPending:false,progressionError:null});
        return true;
      };
      try{
        const reply=await continueOperationMission(requestId,current.progression.revision,runId,false,undefined,undefined,current.activeRulesetVersion||undefined,false,true);
        if(!confirm(reply.state,reply.fieldMilestone,reply.lootAndHonors,!current.continueRequestId && !reply.idempotent))throw new FoundationProgressionError("invalid_progression_response");
      }catch(error){
        if(get().currentRunKey!==runId)return;
        const code=error instanceof FoundationProgressionError?error.code:"network_failure";
        let canonical=error instanceof FoundationProgressionError?error.state:null;
        try{canonical=await loadFoundationProgression();}catch{}
        if(canonical&&confirm(canonical))return;
        if(code==="stale_revision"&&canonical?.fieldOps?.activeMissionRun?.runId===runId){
          try{
            const reply=await continueOperationMission(requestId,canonical.revision,runId,false,undefined,undefined,current.activeRulesetVersion||undefined,false,true);
            if(confirm(reply.state,reply.fieldMilestone,reply.lootAndHonors,!current.continueRequestId && !reply.idempotent))return;
          }catch{
            // The stale-revision retry can itself commit before its reply is
            // lost. Only a canonical receipt may confirm that second attempt.
            try{if(confirm(await loadFoundationProgression()))return;}catch{}
          }
        }
        const markerOnly=canonical?.fieldOps?.lastCompletedMissionRunId===runId;
        set({progressionCommitPending:false,progressionError:markerOnly
          ? "The server recorded this run, but its result receipt could not be verified. Refresh Tactical Ops to reconcile before retrying."
          : settlementGuidance(code)});
      }
    },
    leaveCommanderDefeat: async (retry) => {
      const s=get(),runId=s.currentRunKey,missionId="broken-signal-commander";
      if(s.screen!=="defeat" || s.selectedMissionId!==missionId || !runId ||
         s.originConfirmedCommanderDefeat!==runId || !s.progression || s.progressionCommitPending)return;
      const requestId=s.continueRequestId||createFoundationRequestId("mission-continue");
      set({progressionCommitPending:true,continueRequestId:requestId,progressionError:null});
      const confirm=(canonical:FoundationProgressionState)=>{
        if(get().currentRunKey!==runId || canonical.revision<(get().progression?.revision??0))return false;
        const operation=canonical.operations?.["broken-signal"];
        if(operation?.lastCompletedMissionRunId!==runId || operation.activeMissionRun?.runId===runId)return false;
        applyCanonicalProgression(canonical);
        set({progressionCommitPending:false,progressionError:null,originConfirmedCommanderDefeat:null});
        get().backToHub();
        if(retry)get().openOperationBrief(missionId);
        return true;
      };
      const settle=(revision:number)=>continueOperationMission(requestId,revision,runId,false,undefined,undefined,
        s.activeRulesetVersion||undefined,false,true);
      try {
        if(confirm((await settle(s.progression.revision)).state))return;
      } catch(error) {
        if(get().currentRunKey!==runId)return;
        let canonical=error instanceof FoundationProgressionError?error.state:null;
        try{canonical=await loadFoundationProgression();}catch{}
        if(canonical&&confirm(canonical))return;
        if(canonical?.operations?.["broken-signal"]?.activeMissionRun?.runId===runId &&
          canonical.revision!==s.progression.revision){
          try{if(confirm((await settle(canonical.revision)).state))return;}catch{}
          try{if(confirm(await loadFoundationProgression()))return;}catch{}
        }
      }
      if(get().currentRunKey===runId)set({progressionCommitPending:false,progressionError:"Defeat not recorded yet. Retry to confirm this attempt."});
    },
    saveCampaignResult: async () => {
      const current=get(), runId=current.currentRunKey, missionId=current.selectedMissionId;
      if(current.chapterMode||current.screen!=="results"||current.progressionCommitPending||!runId||!missionId||
         !current.progression||!campaignObjective(runId)||current.battle.outcome==="ongoing")return;
      const mission=getMissionDef(missionId);
      if(!mission)return;
      const requestId=current.continueRequestId||createFoundationRequestId("mission-continue");
      const confirm=(canonical:FoundationProgressionState,receipt?:CampaignResult|null,direct=false)=>{
        if(get().currentRunKey!==runId||canonical.revision<(get().progression?.revision??0))return false;
        applyCanonicalProgression(canonical);
        const op=canonical.operations?.[mission.operationId];
        const result=receipt||op?.lastResult;
        if(op?.lastCompletedMissionRunId!==runId||result?.runId!==runId||result.missionId!==missionId||
           result.settlementReceipt?.status!=="CONFIRMED")return false;
        if (direct && receipt) queueLootBeat(receipt.lootAndHonors, runId, missionId, receipt.victory);
        set({campaignResult:result,progressionCommitPending:false,progressionError:null,
          ...(mission.operationId==="broken-signal"&&result.victory?{
            storySave:{runId,missionId,firstClear:result.firstClear===true,lootAndHonors:result.lootAndHonors},
            missionFirstClear:result.firstClear===true}: {})});
        return true;
      };
      if(confirm(current.progression))return;
      set({progressionCommitPending:true,progressionError:null,continueRequestId:requestId});
      const settle=(revision:number)=>continueOperationMission(requestId,revision,runId,false,undefined,undefined,current.activeRulesetVersion||undefined,false,true);
      try {
        const reply=await settle(current.progression.revision);
        if(!confirm(reply.state,reply.campaignResult,!current.continueRequestId && !reply.idempotent))throw new FoundationProgressionError("invalid_progression_response");
      } catch(error) {
        if(get().currentRunKey!==runId)return;
        const code=error instanceof FoundationProgressionError?error.code:"network_failure";
        let canonical=error instanceof FoundationProgressionError?error.state:null;
        try{canonical=await loadFoundationProgression();}catch{}
        if(canonical&&confirm(canonical))return;
        if(code==="stale_revision"&&canonical?.operations?.[mission.operationId]?.activeMissionRun?.runId===runId){
          try{const reply=await settle(canonical.revision);if(confirm(reply.state,reply.campaignResult,!current.continueRequestId && !reply.idempotent))return;}catch{}
          try{if(confirm(await loadFoundationProgression()))return;}catch{}
        }
        if(get().currentRunKey===runId)set({progressionCommitPending:false,progressionError:settlementGuidance(code)});
      }
    },
    openTrialBrief: (level) => {
      const s = get(), trials = s.progression?.signalTrials;
      if (!s.foundationCompleted || !trials?.enabled || !Number.isInteger(level) || level < 1 || level > 6 ||
        (level > trials.highestCleared + 1 && trials.activeRun?.level !== level)) return;
      if (trials.activeRun && trials.activeRun.level !== level) { set({progressionError:"Finish the accepted Trial first."}); return; }
      if (!trials.activeRun && (s.progression?.fieldOps?.activeMissionRun || s.progression?.chapterActiveMission || Object.values(s.progression?.operations || {}).some(op => op.activeMissionRun))) {set({progressionError:"Finish the accepted operation before starting a Trial."});return;}
      const squad = trials.activeRun?.squadIds || ["alpha","ally-02","ally-03"];
      set({screen:"brief",selectedTrialLevel:level,selectedMissionId:"field-relay-hold",selectedSquadIds:[...squad],selectedApproach:"standard",selectedMasteryChallenge:null,selectedVeteranChallenge:false,selectedCarrierJam:false,chapterMode:false,fieldResult:null,fieldMilestone:null,trialResult:null,progressionError:null,briefEntry:null});
    },
    openBrief: () => {
      const current = get();
      if (current.foundationCompleted || current.progressionStatus === "error") return;
      sfx("ui");
      set({ screen: "brief", identity: identityCache(resolvePlayerIdentity()) });
    },
    openVeteranBrief: (entry) => {
      const s=get();
      if (!s.progression?.fieldOps?.veteranProgressionAvailable || (s.progression.fieldOps.commander?.rank || 0)<4 || s.progression.fieldOps.activeMissionRun) return;
      set({selectedVeteranChallenge:true});
      get().openOperationBrief("field-relay-recovery", undefined, entry);
      set({selectedVeteranChallenge:true,selectedMasteryChallenge:null,screen:"brief",selectedMissionId:"field-relay-recovery",selectedDirectiveTier:"advanced",selectedSquadIds:["alpha","ally-02","ally-03"]});
    },
    openOperationBrief: (missionId, masteryChallenge, entry, carrierJam = false, replayPick) => {
      const current = get();
      if(current.busy||current.progressionCommitPending)return;
      const unresolved=unresolvedOperation(current.progression,missionId);
      if(unresolved&&unresolved.missionId!==missionId){set({progressionError:settlementGuidance("mission_run_active")});return;}

      if (current.progression?.signalTrials?.activeRun) {set({progressionError:"Finish the accepted Signal Trial first."});return;}
      const mission = getMissionDef(missionId);
      if (masteryChallenge && (missionId !== "field-relay-hold" || current.progression?.fieldOps?.masteryPath?.unlockedChallenge !== masteryChallenge)) return;
      if (carrierJam && (missionId !== "field-relay-recovery" || !canOpenCarrierJam(current.progression))) return;
      const firstUpgradeSupply = current.progression?.fieldOps?.firstUpgradeSupplyMissionId === missionId ||
        current.progression?.fieldOps?.firstRecoverySupplyMissionId === missionId;
      if (mission?.activity === "FIELD_OP" && !masteryChallenge && !carrierJam && !firstUpgradeSupply && !current.progression?.fieldOps?.board?.activeMissionIds.includes(missionId) && !(current.selectedVeteranChallenge && missionId==="field-relay-recovery" && (current.progression?.fieldOps?.commander?.rank||0)>=4) && current.progression?.fieldOps?.activeMissionRun?.missionId !== missionId) {
        set({ screen: "war-table", progressionError: "That Field Op is no longer active. Choose one of the current three missions.", selectedMissionId: null });
        return;
      }
      const status = mission?.activity === "FIELD_OP" ? "available" : current.progression?.operations?.[mission?.operationId || "broken-signal"]?.missions[missionId] as MissionStatus | undefined;
      if (!current.foundationCompleted || !mission || !status || status === "locked") return;
      if(replayPick && (status!=="cleared" || mission.activity==="FIELD_OP" || current.progression?.operations?.[mission.operationId]?.status!=="cleared"))return;
      sfx("ui");
      const active = mission.activity === "FIELD_OP" ? current.progression?.fieldOps?.activeMissionRun : current.progression?.operations?.[mission.operationId]?.activeMissionRun;
      if (masteryChallenge && active && active.fieldContext?.masteryChallenge !== masteryChallenge) {
        set({ progressionError: "Finish your accepted Field Op before starting Relay Lockdown." }); return;
      }
      set({ selectedCarrierJam: carrierJam || (active?.missionId === missionId && !!active?.fieldContext?.replayChallenge), selectedVeteranChallenge: active?.fieldContext?.veteranChallenge === "pack-extraction-v1", selectedLockdownPlan: active?.fieldContext?.lockdownPlan || "anchor", selectedMasteryChallenge: active?.missionId === missionId ? active.fieldContext?.masteryChallenge || null : masteryChallenge || null });
      const savedSquad = active?.missionId === missionId ? active.squadIds : current.progression?.fieldOps?.records[missionId]?.squadIds;
      const resumePet = (active?.authority||isOnlineAuthorityRun(active?.runId)) ? active?.combatProfileV2?.pet : current.progression?.equippedPet;
      const commanderSquad = savedSquad && commanderSpawnsForSquad(savedSquad, resumePet)
        ? [...savedSquad] : ["alpha", "ally-02", "ally-03"];
      // Recover Signal accepts two slots; reopen with the server-frozen roster.
      const resumeRecover = missionId==="broken-signal-recover" && active?.missionId===missionId &&
        missionSpawnsForSquad(mission,active.squadIds,resumePet) ? [...active.squadIds] : undefined;
      recoverView=null;
      set({currentRunKey:active?.runId||null,continueRequestId:active?.runId===current.currentRunKey?current.continueRequestId:null,
        replayPick:replayPick?{...replayPick,missionId}:null,replayRun:null,replayOutcome:null,replayReceipt:null});
      set({ screen: "brief", briefEntry: entry ?? null, selectedTrialLevel:null, trialResult:null, chapterMode:false, currentChapterIntel:null, selectedMissionId: missionId, campaignResult: null, currentCampaignContext: active?.campaignContext || null, selectedDirectiveTier: active?.missionId === missionId ? active.fieldContext?.directiveTier || "standard" : masteryChallenge ? "advanced" : "standard", selectedApproach: active?.missionId === missionId ? active.fieldContext?.approach || "standard" : "standard", fieldResult: null, fieldMilestone: null, missionFirstClear: null, selectedSquadIds: resumeRecover ?? (mission.squadCap === 3 ? commanderSquad : []), progressionError: null, identity: identityCache(resolvePlayerIdentity()) });
    },
    backToHub: () => {
      const current = get();
      if(current.squadDefense){current.closeSquadDefense();return;}
      if(current.siegePractice){current.closeRelaySiegePractice();return;}
      if (current.progressionCommitPending) return;
      if (current.screen==="results" && campaignObjective(current.currentRunKey) && !current.campaignResult) { void current.saveCampaignResult(); return; }
      if (current.screen === "results" && current.battle.outcome === "victory" &&
          getMissionDef(current.selectedMissionId)?.operationId === "broken-signal" && current.foundationCompleted &&
          (current.storySave?.runId !== current.currentRunKey || current.storySave?.missionId !== current.selectedMissionId)) {
        current.continueOnboarding(); return;
      }
      if(current.screen==="results"&&current.selectedTrialLevel != null&&!current.trialResult){void current.saveTrialResult();return;}
      if(current.screen==="results"&&current.chapterMode&&!current.chapterResult){void current.saveChapterResult();return;}
      if (!current.chapterMode && current.screen === "results" && getMissionDef(current.selectedMissionId)?.activity === "FIELD_OP" && !current.fieldResult) { void current.saveFieldResult(); return; }
      if (!current.chapterMode && current.screen === "results" && getMissionDef(current.selectedMissionId)?.operationId === DEAD_RELAY.operationId && !current.campaignResult) { void current.saveCampaignResult(); return; }
      runGen++;
      recoverView=null;
      sfx("ui");
      set({
        c11Receipt:null,c11Objective:null,c11ArrivalRunId:null,c1Receipt:null,c1Error:null,c1ArrivalRunId:null,
        replayPick:null,replayRun:null,replayOutcome:null,replayReceipt:null,
        screen: get().foundationCompleted && get().progression?.operations?.["broken-signal"] ? "war-table" : "hub",
        battle: emptyBattle(),
        lastHowl: null,
        briefEntry: null,
        activeRulesetVersion: null,currentRunKey:null,continueRequestId:null,
        chapterMode:false,currentChapterIntel:null,chapterResult:null,selectedTrialLevel:null,trialResult:null,
        banner: null,
        ticker: null,
        busy: false,
        floats: [],
        queue: [],
        identity: identityCache(resolvePlayerIdentity()),
        selectedMissionId: null,
        selectedCarrierJam: false,
        missionFirstClear: null,
        selectedSquadIds: [],
      });
      if(isColdRun(current.currentRunKey)||isDeadAirRun(current.currentRunKey))void get().loadFoundationProgression();
    },
    deploy: () => {
      if (get().busy || get().progressionCommitPending) return;
      if(get().chapterMode && get().progression?.chapterActiveMission?.recovery==="abandon_only") return;
      if (get().kodaSavePending || get().shadowSavePending || get().fieldRendSavePending) return;
      const g = ++runGen;
      const persisted = get();
      if (persisted.selectedTrialLevel != null && persisted.progression && persisted.progressionStatus==="ready") {
        const level=persisted.selectedTrialLevel,trial=persisted.progression.signalTrials;
        if (!trial?.enabled || (trial.activeRun && trial.activeRun.level!==level)) return;
        set({busy:true,ticker:"Preparing Signal TrialĂ˘â‚¬Â¦",progressionError:null});
        void (async()=>{
          try {
            const started=await startSignalTrial(createFoundationRequestId("trial-start"),persisted.progression!.revision,level,persisted.selectedSquadIds,signalTrialRevision(level,trial));
            if(g!==runGen)return;
            applyCanonicalProgression(started.state);
            const mission=relayPressureMission(started.run.level,started.run.trialRevision);
            const pet=started.run.combatProfileV2?.pet;
            const squad=missionSpawnsForSquad(mission,started.run.squadIds,pet ? {id:pet.id,name:pet.name,img:pet.img}:started.state.equippedPet,"standard");
            if(!squad)throw new FoundationProgressionError("invalid_trial_squad");
            const accepted=squad;
            beginBattle(g,started.run.runId,applyRunCombatProfile(withTeammateSidegrades(withFieldRend(accepted,started.run.fieldRend),{...started.state,packMastery:started.run.packMastery}),started.run.combatProfileV3,started.run.combatProfileV2),undefined,false,false,null,mission,undefined,null,started.run.playerGrowth,started.run.rulesContract);
          }catch(error){if(g!==runGen)return;const canonical=error instanceof FoundationProgressionError?error.state:null;if(canonical)applyCanonicalProgression(canonical);set({busy:false,ticker:null,progressionError:error instanceof FoundationProgressionError?error.code:"trial_start_failed"});}
        })();
        return;
      }
      if (persisted.onboardingEnabled && persisted.progression) {
        if (persisted.progressionStatus !== "ready") return;
        if (persisted.foundationCompleted) {
          const mission = getMissionDef(persisted.selectedMissionId);
          if (!mission || !mission.executable) return;
          if (mission.activity === "FIELD_OP" && !persisted.progression.fieldOps?.board) { set({ progressionError: "Refresh the War Table before deploying." }); return; }
          const squadIds = mission.activity === "FIELD_OP" || mission.operationId === DEAD_RELAY.operationId || mission.objectiveType === "RECOVER" || mission.objectiveType === "BOSS" ? persisted.selectedSquadIds : undefined;
          const saved = mission.activity==="FIELD_OP" ? persisted.progression.fieldOps?.activeMissionRun : persisted.progression.operations?.[mission.operationId]?.activeMissionRun;
          const resumePet = saved?.missionId===mission.missionId && (saved?.authority||isOnlineAuthorityRun(saved?.runId))
            ? saved?.combatProfileV2?.pet : persisted.progression.equippedPet;
          const spawns = missionSpawnsForSquad(mission, squadIds || [], resumePet, persisted.selectedApproach);
          if (!spawns) {
            set({ progressionError: mission.objectiveType === "BOSS" ? "Choose exactly two companions for ALPHA." : "Choose CNC, SHADOW or your equipped PET to accompany ALPHA." });
            return;
          }
          set({ busy: true, ticker: "Preparing operation runĂ˘â‚¬Â¦", progressionError: null });
          void (async () => {
            try {
              const canonical=await loadFoundationProgression();
              if(g!==runGen)return;
              applyCanonicalProgression(canonical);
              // Every advertised online operation must fail closed without server authority.
              const needsOnlineAuthority=mission.activity==="FIELD_OP" || !!ONLINE_OBJECTIVE[mission.missionId];
              if(needsOnlineAuthority&&!authoritySupported(canonical,mission.missionId))
                throw new FoundationProgressionError("tactical_authority_unavailable",canonical);
              const unresolved=unresolvedOperation(canonical,mission.missionId);
              if(unresolved&&unresolved.missionId!==mission.missionId)throw new FoundationProgressionError("mission_run_active",canonical);
              // Preserve the immutable rules of an accepted legacy run, even after earning RECON Intel.
              const existing = mission.activity === "FIELD_OP"
                ? canonical.fieldOps?.activeMissionRun
                : canonical.operations?.[mission.operationId]?.activeMissionRun;
              const requestedRuleset = persisted.chapterMode ? TACTICAL_VNEXT_RULESET
                : existing ? existing.rulesContract?.rulesetVersion
                : canonical.vnextStartAvailable ? TACTICAL_VNEXT_RULESET : undefined;
              const started = await startOperationMission(
                createFoundationRequestId(persisted.chapterMode?"chapter-start":"mission-start"),
                canonical.revision,
                mission.missionId,
                squadIds,
                mission.activity === "FIELD_OP" ? {
                  ...(!persisted.chapterMode && !persisted.selectedMasteryChallenge && !persisted.selectedVeteranChallenge && !persisted.selectedCarrierJam &&
                    (existing?.fieldContext?.fieldContractsVersion === 1 || (!existing && requestedRuleset && canonical.fieldOps?.fieldContracts?.enabled))
                    ? { fieldContractsVersion: 1 as const } : {}),
                  cycleId: canonical.fieldOps!.board!.cycleId, approach: persisted.selectedApproach,
                  ...(persisted.selectedCarrierJam ? {reportVersion:7, directiveTier:"standard" as const, replayChallenge:"carrier-jam-v1" as const}
                    : persisted.selectedVeteranChallenge ? {reportVersion:6,directiveTier:"advanced" as const,veteranChallenge:"pack-extraction-v1" as const} : persisted.selectedMasteryChallenge ? { reportVersion: canonical.fieldOps?.activeMissionRun?.fieldContext?.reportVersion || (canonical.fieldOps?.lockdownPlansAvailable ? 5 : 4), directiveTier: "advanced" as const, masteryChallenge: persisted.selectedMasteryChallenge,
                    ...(canonical.fieldOps?.activeMissionRun?.fieldContext?.lockdownPlan ? { lockdownPlan: canonical.fieldOps.activeMissionRun.fieldContext.lockdownPlan } : !canonical.fieldOps?.activeMissionRun && canonical.fieldOps?.lockdownPlansAvailable ? { lockdownPlan: persisted.selectedLockdownPlan } : {}) }
                    : canonical.fieldOps!.board!.reportVersion === 3 ? { reportVersion: 3, directiveTier: persisted.selectedDirectiveTier } : {}) } : undefined,
                requestedRuleset,
                persisted.chapterMode,
                !persisted.chapterMode && mission.operationId===DEAD_RELAY.operationId &&
                   canonical.tacticalChapter?.status==="COMPLETED" &&
                   !canonical.tacticalChapter.intelConsumedByRunId &&
                   requestedRuleset === TACTICAL_VNEXT_RULESET ? 1:undefined,
                canonical.fieldOps?.veteranProgressionAvailable ? 2 : undefined,
                (mission.missionId==="field-relay-intercept" && requestedRuleset===TACTICAL_VNEXT_RULESET && (canonical.fieldOps?.interceptRevisionAvailable===2 || (persisted.chapterMode ? canonical.chapterActiveMission?.rulesContract?.missionRevision : existing?.rulesContract?.missionRevision)===2)) ? 2 :
                g2HoldRevisionForRequest(mission.missionId,requestedRuleset,canonical.deadRelayHoldRevisionAvailable,existing) ??
                (!persisted.chapterMode ? surviveRevisionForRequest(mission.missionId, requestedRuleset, canonical.fieldOps?.board, existing) : undefined),
                !existing && persisted.replayPick?.missionId===mission.missionId ? {
                  mode:persisted.replayPick.mode,targetSlot:persisted.replayPick.targetSlot} : undefined,
                mission.activity==="FIELD_OP"&&(canonical.fieldOps?.rosterFrameworkAvailable===true||existing?.acceptedFrameworkVersion===4)?4:mission.activity==="FIELD_OP" && (canonical.fieldOps?.masteryFrameworkAvailable===true || Object.values(existing?.packMastery||{}).some(x=>!!x.fieldMastery?.framework)) ? 3 : mission.activity === "FIELD_OP" && (canonical.fieldOps?.fieldMasteryAvailable===true || Object.values(existing?.packMastery||{}).some(x=>!!x.fieldMastery)),
                permanentProtocol(canonical),
              );
              if (g !== runGen) return;
              const replayRun=readReplayBinding(started.campaignReplay,started.run);
              if((started.campaignReplay!=null&&!replayRun)||
                 (!existing&&persisted.replayPick?.missionId===mission.missionId&&
                    (!replayRun||replayRun.mode!==persisted.replayPick.mode||replayRun.targetSlot!==persisted.replayPick.targetSlot)))
                throw new FoundationProgressionError("invalid_campaign_replay_response",started.state);
              set({replayRun,replayPick:null,replayOutcome:null,replayReceipt:null});
              applyCanonicalProgression(started.state);
              const acceptedMission = missionForContext(mission, started.run.fieldContext, started.run.rulesContract?.missionRevision, started.run.campaignContext);
              // Review the server-frozen Intercept formation before the first turn.
              if (mission.missionId === "field-relay-intercept" && started.run.started) {
                set({busy:false,screen:"brief",ticker:null});return;
              }
              const frozenPet = started.run.combatProfileV2?.pet;
              const runPet = frozenPet ? { id: frozenPet.id, name: frozenPet.name, img: frozenPet.img } : started.state.equippedPet;
              const canonicalSpawns = missionSpawnsForSquad(acceptedMission, started.run.squadIds, runPet, started.run.fieldContext?.approach);
              if (!canonicalSpawns) throw new FoundationProgressionError("invalid_progression_response");
              const acceptedOnline=started.run.authority?.transport==="recover"||
                started.run.rulesContract?.rulesetVersion===TACTICAL_VNEXT_RULESET&&["field-relay-recovery","field-relay-intercept","broken-signal-commander"].includes(started.run.missionId);
              if(needsOnlineAuthority&&!acceptedOnline)
                throw new FoundationProgressionError("tactical_authority_unavailable",started.state);
              const authoritative=acceptedOnline
                ? await loadRecoverBattle(started.run.runId,started.run.missionId,permanentProtocol(canonical)||started.run.skillSpecializationsV1?.version||false)
                : undefined;
              if (g !== runGen) return;
              beginBattle(
                g,
                started.run.runId,
                applyRunCombatProfile(withTeammateSidegrades(withFieldRend(canonicalSpawns, started.run.fieldContext?.fieldRend), { ...started.state, packMastery: started.run.packMastery || {} }), started.run.combatProfileV3 || null, started.run.combatProfileV2),
                acceptedMission.objectiveType === "RECOVER" ? acceptedMission.terminal : undefined,
                mission.objectiveType === "BOSS",
                persisted.progression.intel?.routingTrace === true,
                mission.missionId === "broken-signal-breach" ? "h1" : null,
                acceptedMission,
                started.run.fieldContext,
                started.run.campaignContext,
                started.run.playerGrowth || null,
                started.run.rulesContract,
                started.run.chapterIntel,
                authoritative,
              );
            } catch (error) {
              if (g !== runGen) return;
              const reason = error instanceof FoundationProgressionError ? error.code : "progression_request_failed";
              let canonical = error instanceof FoundationProgressionError ? error.state : null;
              if(!canonical){try{canonical=await loadFoundationProgression();}catch{}}
              if (canonical) applyCanonicalProgression(canonical);
              set({ screen: "war-table", busy: false, ticker: null, progressionError: settlementGuidance(reason), selectedMissionId: null });
            }
          })();
          return;
        }
        set({ busy: true, ticker: "Preparing Foundation runĂ˘â‚¬Â¦", progressionError: null });
        void (async () => {
          try {
            const progression = await startFoundationRun(
              createFoundationRequestId("start"),
              persisted.progression.revision,
              persisted.progression.activeRunId
                ? persisted.progression.foundationRunRules?.rulesContract.rulesetVersion
                : persisted.progression.vnextStartAvailable ? TACTICAL_VNEXT_RULESET : undefined,
            );
            if (g !== runGen) return;
            applyCanonicalProgression(progression);
            if (progression.completed || !progression.activeRunId) {
              set({ screen: "war-table", battle: emptyBattle(), busy: false, ticker: null });
              return;
            }
            const frozenFoundationSpawns = applyFoundationCombatProfile(
              resolveDeploySpawns(true, stageFromProgression(progression)), progression,
            );
            beginBattle(g, progression.activeRunId, frozenFoundationSpawns, undefined, false, false, null, undefined, undefined, null, null, progression.foundationRunRules?.rulesContract || null);
          } catch (error) {
            if (g !== runGen) return;
            const reason = error instanceof FoundationProgressionError ? error.code : "progression_request_failed";
            const canonical = error instanceof FoundationProgressionError ? error.state : null;
            if (canonical) applyCanonicalProgression(canonical);
            set({
              screen: "brief",
              busy: false,
              ticker: null,
              progressionError: reason,
            });
          }
        })();
        return;
      }
      const identity = identityCache(resolvePlayerIdentity());
      const { onboardingEnabled, onboardingStageId } = get();
      const spawns = resolveDeploySpawns(onboardingEnabled, onboardingStageId);
      const started = startBattle(identity, spawns);
      sfx("turn");
      set({
        screen: "battle",
        identity,
        battle: started.state,
        queue: refreshQueue(started.state),
        busy: true,
        banner: null,
        ticker: null,
        floats: [],
        attackingId: null,
        impactId: null,
        enemyScene: null,
        displayHp: {},
        consequences: [],
        currentRunKey: `${onboardingStageId}:${g}`,
      });
      void (async () => {
        await playEvents(started.events, g);
        if (g !== runGen) return;
        const actor = activeUnit(get().battle);
        if (actor?.team === "enemy") {
          await runEnemy(g);
          return;
        }
        set({ busy: false, ticker: actor ? `${actor.name}  Ă‚Â·  move or act` : null });
      })();
    },
    inspectUnit: (id: string) => {
      if(get().squadDefense){get().selectDefenseUnit(id);return;}
      const { battle, busy, screen } = get();
      if (busy || screen !== "battle") return;
      const unit = battle.units.find((u) => u.id === id);
      if (!unit || unit.defeated) return;
      if (battle.mode === "targeting" && battle.actionSkillId) {
        get().selectTarget(id);
        return;
      }
      sfx("select");
      set({
        battle: {
          ...battle,
          inspectId: battle.inspectId === id ? null : id,
        },
      });
    },
    selectCell: (c: number, r: number) => {
      if(get().squadDefense)return;
      const { battle, busy, screen } = get();
      if (busy || screen !== "battle") return;
      const occupant = battle.units.find((u) => !u.defeated && u.c === c && u.r === r);
      if (occupant) {
        get().inspectUnit(occupant.id);
        return;
      }
      if (battle.mode === "targeting") {
        get().reportTargetingMiss();
        return;
      }
      const actor = activeUnit(battle);
      if (!actor || actor.team !== "ally" || actor.hasMoved || actor.hasActed) return;
      if (get().siegePractice || get().lastHowl || isOnlineAuthorityRun(get().currentRunKey)) { void submitAuthority({ type: "move", c, r }); return; }
      const res = tryMove(battle, c, r);
      if (!res.ok) return;
      sfx("move");
      set({ battle: res.state, queue: refreshQueue(res.state), ticker: `${actor.name}  Ă‚Â·  repositions` });
      const moved = res.state.units.find(u => u.id === actor.id);
      if (moved) {
        publishMoment(confirmedPathfinderMove(actor, moved, impactSeq++), runGen);
        publishFx(pathfinderFx(actor, moved, impactSeq++), runGen);
      }
    },
    selectSkill: (skillId: string) => {
      if(get().squadDefense)return;
      const { battle, busy } = get();
      if (busy) return;
      const actor = activeUnit(battle);
      if (!actor || actor.team !== "ally" || actor.hasActed || actor.defeated) return;
      if (!actor.skillIds.includes(skillId)) return;
      const skill = resolveGrowthSkill(getSkill(skillId), actor.growth);
      if ((actor.cooldowns[skillId] ?? 0) > 0) return;
      if (battle.mode === "targeting" && battle.actionSkillId === skillId) {
        get().cancel();
        return;
      }
      sfx("select");
      if (!skillNeedsTargetPick(skill)) {
        if (get().siegePractice || get().lastHowl || isOnlineAuthorityRun(get().currentRunKey)) { void submitAuthority({ type: "skill", skillId }); return; }
        const g = ++runGen;
        set({ busy: true, attackingId: actor.id, lastActionSkillId: skillId });
        const res = trySkill(battle, skillId);
        if (!res.ok) {
          set({ busy: false, attackingId: null, ticker: skillFailureGuidance(res.reason) });
          return;
        }
        const evidence = recordS3Skill(get().s3CombatProof, actor, skillId, undefined, res.events, false, battle);
        stageHp(battle,res.events);
        set({ battle: res.state, queue: refreshQueue(res.state), s3CombatProof: evidence });
        const effects=spriteEvents(actor,skillId,res.events,impactSeq++,false);
        publishFx(effects,g);
        void (async () => {
          if (!(await waitForContact(effects,g))) return;
          publishMoment(confirmedSkillMoment(actor, skillId, res.events, impactSeq++, false), g);
          await playEvents(res.events, g, undefined, effects.some(fx=>fx.confirmedCue?.kind==="howl" && !!fx.confirmedCue.area), {skillId,from:actor});
          set({ attackingId: null });
          await afterPlayerAction(g);
        })();
        return;
      }
      const targets = validTargetIds(battle.units, actor, skill);
      set({
        battle: { ...battle, mode: "targeting", actionSkillId: skillId, inspectId: null },
        ticker:
          targets.length === 0
            ? "No legal target for this skill. Reposition or cancel aiming."
            : skill.desc,
      });
    },
    reportTargetingMiss: () => {
      const { battle, busy, screen } = get();
      if (busy || screen !== "battle" || battle.mode !== "targeting" || !battle.actionSkillId) return;
      // Field edges are not targets. Keep the armed skill, and do not submit
      // a move, nearest-target guess, or any other command on this input.
      set({ ticker: skillFailureGuidance("need-target") });
    },
    selectTarget: (id: string) => {
      if(get().squadDefense)return;
      const { battle, busy } = get();
      if (busy || battle.mode !== "targeting" || !battle.actionSkillId) return;
      const actor = activeUnit(battle);
      if (!actor || actor.hasActed) return;
      const selected = resolveGrowthSkill(getSkill(battle.actionSkillId), actor.growth);
      if (!validTargetIds(battle.units, actor, selected).includes(id)) {
        set({ ticker: skillFailureGuidance("invalid-target") });
        return;
      }
      if (get().siegePractice || get().lastHowl || isOnlineAuthorityRun(get().currentRunKey)) { void submitAuthority({ type: "skill", skillId: battle.actionSkillId, targetId: id }); return; }
      const g = ++runGen;
      const selectedSkillId = battle.actionSkillId;
      set({ busy: true, attackingId: actor.id, lastActionSkillId: selectedSkillId });
      const res = trySkill(battle, selectedSkillId, id);
      if (!res.ok) {
        set({ busy: false, attackingId: null, ticker: skillFailureGuidance(res.reason) });
        return;
      }
      const interrupt = TACTICAL_VNEXT_ENABLED
        ? interruptLockedThreatAfterControl(threatCycle, battle, res.state, actor.id, id, selectedSkillId, res.events)
        : { cycle: threatCycle, interrupted: false };
      if (interrupt.interrupted) {
        threatCycle = interrupt.cycle;
        res.events.push({ type: "info", buildEvidence: `${actor.name} PRESSURE canceled ${id}'s locked enemy intent.` });
      }
      const evidence = recordS3Skill(get().s3CombatProof, actor, selectedSkillId, id, res.events, interrupt.interrupted, battle);
      stageHp(battle,res.events);
      set({ s3CombatProof: evidence, battle: res.state, queue: refreshQueue(res.state),
        ...(interrupt.interrupted ? { threats: threatCycle.pending.map(t => t.plan) } : {}) });
      const effects=spriteEvents(actor,selectedSkillId,res.events,impactSeq++,interrupt.interrupted);
      publishFx(effects,g);
      void (async () => {
        if (!(await waitForContact(effects,g))) return;
        publishMoment(confirmedSkillMoment(actor, selectedSkillId, res.events, impactSeq++, interrupt.interrupted), g);
        await playEvents(res.events, g, undefined, false, {skillId:selectedSkillId,from:actor});
        if (interrupt.interrupted) {
          showConsequence(confirmedCounterConsequence(interrupt.interrupted,id,res.events),g);
          set({ ticker: "SIGNAL INTERRUPTED Ă‚Â· ENEMY INTENT CANCELED" });
          sfx("status");
        }
        set({ attackingId: null });
        await afterPlayerAction(g);
      })();
    },
    selectRecover: () => {
      if(get().squadDefense)return;
      if(isDeadAirRun(get().currentRunKey)||get().replayRun?.missionId===DEAD_AIR_ID&&get().replayRun?.runId===get().currentRunKey)return;
      const { battle, busy } = get();
      if (busy) return;
      const actor = activeUnit(battle);
      if (!actor || actor.team !== "ally" || actor.hasActed || actor.defeated) return;
      if (get().siegePractice || get().lastHowl || isOnlineAuthorityRun(get().currentRunKey)) { void submitAuthority({ type: "recover" }); return; }
      const res = tryRecover(battle);
      if (!res.ok) {
        set({ ticker: `${actor.name}  Ă‚Â·  move adjacent to the relay terminal` });
        return;
      }
      const g = ++runGen;
      if (actor.defId.startsWith("pet:") && battle.objective?.type === "RECOVER") {
        const distance = Math.max(Math.abs(actor.c-battle.objective.terminal.c), Math.abs(actor.r-battle.objective.terminal.r));
        res.events.push({ type: "info", buildEvidence: `PET recovered the relay from ${distance} cells (accepted reach ${actor.recoverRange || 1}).` });
      }
      set({ busy: true, battle: res.state, queue: refreshQueue(res.state), ticker: "SIGNAL RECOVERED" });
      if(battle.objective?.type==="RECOVER") publishFx([fx("objective_recover",impactSeq++,undefined,battle.objective.terminal)],g);
      void (async () => {
        await playEvents(res.events, g);
        await afterPlayerAction(g);
      })();
    },
    selectKodaSidegrade: (choice) => selectTeammateSidegrade("koda", choice),
    selectShadowSidegrade: (choice) => selectTeammateSidegrade("shadow", choice),
    selectFieldRend: async (choice) => {
      const current = get();
      const field = current.progression?.fieldOps;
      if (current.screen !== "brief" || !current.progression || current.busy || current.fieldRendSavePending || current.kodaSavePending || current.shadowSavePending
          || field?.activeMissionRun || !field?.fieldContracts?.enabled || !field.fieldContracts.sidegrade
          || field.fieldContracts.selection === choice) return;
      set({ fieldRendSavePending: true, progressionError: null });
      try {
        const state = await saveFieldRend(createFoundationRequestId("field-rend"), current.progression.revision, choice);
        if (state.revision >= (get().progression?.revision ?? 0)) applyCanonicalProgression(state);
      } catch (error) {
        const state = error instanceof FoundationProgressionError ? error.state : null;
        if (state && state.revision >= (get().progression?.revision ?? 0)) applyCanonicalProgression(state);
        set({ progressionError: "Loadout could not be saved. Try again." });
      } finally {
        set({ fieldRendSavePending: false });
      }
    },
    toggleCommanderTeammate: (unitId) => {
      const current = get();
      if (current.progression?.fieldOps?.activeMissionRun?.fieldContext?.progressionVersion===2) return;
      if (current.selectedMasteryChallenge && current.progression?.fieldOps?.activeMissionRun?.fieldContext?.lockdownPlan) return;
      if (current.screen !== "brief" || current.busy || current.kodaSavePending || current.shadowSavePending || (current.selectedMissionId !== "counterstrike-false-relay" && current.selectedMissionId !== "broken-signal-commander" && getMissionDef(current.selectedMissionId)?.activity !== "FIELD_OP" && getMissionDef(current.selectedMissionId)?.operationId !== DEAD_RELAY.operationId)) return;
      if (!recoverSpawnsForSquad(["alpha", unitId], current.progression?.equippedPet)) return;
      const companions = current.selectedSquadIds.slice(1);
      const next = companions.includes(unitId) ? companions.filter((id) => id !== unitId) : companions.length < 2 ? [...companions, unitId] : companions;
      set({ selectedSquadIds: ["alpha", ...next], progressionError: null });
    },
    selectRecoverTeammate: (unitId) => {
      const current = get();
      if (current.screen !== "brief" || current.busy || current.kodaSavePending || current.shadowSavePending || current.selectedMissionId !== "broken-signal-recover") return;
      if (!recoverSpawnsForSquad(["alpha", unitId], current.progression?.equippedPet)) return;
      set({ selectedSquadIds: ["alpha", unitId], progressionError: null });
    },
    skipTurn: () => {
      if(get().squadDefense)return;
      const { battle, busy } = get();
      if (busy) return;
      const actor = activeUnit(battle);
      if (!actor || actor.team !== "ally" || actor.hasActed) {
        set({ ticker: "Skip unavailable. Wait for an active ally who has not acted." });
        return;
      }
      if (get().siegePractice || get().lastHowl || isOnlineAuthorityRun(get().currentRunKey)) { void submitAuthority({ type: "skip" }); return; }
      const g = ++runGen;
      const res = trySkip(battle);
      if (!res.ok) { set({ ticker: "Skip not accepted. This unit may have already acted; check whose turn it is." }); return; }
      set({ battle: res.state, busy: true, ticker: res.events[0]?.text ?? null });
      void afterPlayerAction(g);
    },
    cancel: () => {
      const { battle, busy } = get();
      if (busy) return;
      if (battle.mode === "targeting") {
        set({ battle: { ...battle, mode: "selected", actionSkillId: null }, ticker: "Targeting cancelled." });
        return;
      }
      set({ battle: { ...battle, inspectId: null } });
    },
    replay: () => {
      const current = get();
      if (current.progressionCommitPending) return;
      if (current.screen === "results" && current.foundationCompleted &&
          getMissionDef(current.selectedMissionId)?.operationId === "broken-signal") {
        current.continueOnboarding(true); return;
      }
      if(current.selectedTrialLevel != null){
        if(current.screen==="results"&&!current.trialResult){void current.saveTrialResult();return;}
        const level=current.selectedTrialLevel;
        get().backToHub();get().openTrialBrief(level);return;
      }
      if(current.chapterMode){
        if(current.screen==="results"&&!current.chapterResult){void current.saveChapterResult();return;}
        get().backToHub();get().openChapterBrief();return;
      }
      if (getMissionDef(current.selectedMissionId)?.operationId === DEAD_RELAY.operationId && current.screen === "results") {
        if (!current.campaignResult || current.campaignResult.runId !== current.currentRunKey || current.campaignResult.missionId !== current.selectedMissionId) { void current.saveCampaignResult(); return; }
        current.continueOnboarding(true);
        return;
      }
      if (getMissionDef(current.selectedMissionId)?.activity === "FIELD_OP") {
        if (current.screen === "results") current.continueOnboarding(true);
        else if (current.selectedMissionId) { runGen++; current.openOperationBrief(current.selectedMissionId); }
        return;
      }
      current.deploy();
    },
    continueOnboarding: (replayAfter = false) => {
      const s = get();
      if (s.screen !== "results") return;
      if(campaignObjective(s.currentRunKey)){
        if(s.progressionCommitPending)return;
        if(!s.campaignResult||s.campaignResult.runId!==s.currentRunKey||s.campaignResult.missionId!==s.selectedMissionId){void s.saveCampaignResult();return;}
        get().backToHub();
        if(replayAfter&&s.selectedMissionId)get().openOperationBrief(s.selectedMissionId);
        return;
      }
      if(s.selectedTrialLevel != null){
        if(!s.trialResult){void get().saveTrialResult();return;}
        const next=s.trialResult.victory ? Math.min(6,s.selectedTrialLevel+1) : s.selectedTrialLevel;
        get().backToHub();if(replayAfter||s.trialResult.victory)get().openTrialBrief(next);return;
      }
      if(s.chapterMode){if(!s.chapterResult){void s.saveChapterResult();return;}get().backToHub();return;}
      if (getMissionDef(s.selectedMissionId)?.activity === "FIELD_OP") {
        if (!s.currentRunKey || !s.selectedMissionId || !confirmedFieldReceipt(s.progression,s.currentRunKey,s.selectedMissionId)) { void get().saveFieldResult(); return; }
        if (s.progressionCommitPending) return;
        get().backToHub();
        if (replayAfter && s.selectedMissionId) {
          get().openOperationBrief(s.selectedMissionId, s.selectedMasteryChallenge || undefined);
          get().selectDirectiveTier(s.selectedDirectiveTier);
          get().selectApproach(s.selectedApproach);
        }
        return;
      }
      if (getMissionDef(s.selectedMissionId)?.operationId === DEAD_RELAY.operationId) {
        if (s.progressionCommitPending) return;
        if (!s.campaignResult || s.campaignResult.runId !== s.currentRunKey || s.campaignResult.missionId !== s.selectedMissionId) { void s.saveCampaignResult(); return; }
        const rememberedMission = s.selectedMissionId;
        get().backToHub();
        if (replayAfter && rememberedMission) get().openOperationBrief(rememberedMission);
        return;
      }
      if (s.battle.outcome !== "victory") return;
      if (s.foundationCompleted && s.selectedMissionId) {
        if (!s.currentRunKey || !s.progression || s.progressionCommitPending) return;
        const runId = s.currentRunKey;
        const missionId = s.selectedMissionId;
        // The first tap commits the result. Only a server-confirmed second tap navigates.
        if (s.storySave?.runId === runId && s.storySave.missionId === missionId) {
          get().backToHub();
          if (replayAfter) get().openOperationBrief(missionId);
          return;
        }
        const requestId = s.continueRequestId || createFoundationRequestId("mission-continue");
        set({ progressionCommitPending: true, progressionError: null, continueRequestId: requestId });
        void (async () => {
          const accepted = (state: FoundationProgressionState) =>
            state.operations?.["broken-signal"]?.lastCompletedMissionRunId === runId &&
            state.operations["broken-signal"].missions[missionId] === "cleared";
          try {
            const committed = await continueOperationMission(
              requestId,
              s.progression!.revision,
              runId,
              missionId === "broken-signal-breach" && s.battle.routingTraceAcquired,
              undefined, undefined, s.activeRulesetVersion || undefined, false, isOnlineAuthorityRun(runId),
            );
            if (get().currentRunKey !== runId) return;
            applyCanonicalProgression(committed.state);
            if (!accepted(committed.state)) {
              set({ progressionCommitPending: false, progressionError: "Save not confirmed. Try again." });
              return;
            }
            sfx("ui");
            if (!s.continueRequestId && !committed.idempotent) queueLootBeat(committed.lootAndHonors,runId,missionId,true);
            set({ storySave: { runId, missionId, firstClear: committed.firstClear, ...(committed.lootAndHonors != null ? {lootAndHonors:committed.lootAndHonors} : {}) },
              missionFirstClear: committed.firstClear, progressionCommitPending: false, progressionError: null });
          } catch (error) {
            if (get().currentRunKey !== runId) return;
            const canonical = error instanceof FoundationProgressionError ? error.state : null;
            if (canonical) {
              applyCanonicalProgression(canonical);
              if (accepted(canonical)) {
                set({ storySave: { runId, missionId, firstClear: false },
                  progressionCommitPending: false, progressionError: null });
                return;
              }
            }
            set({ progressionCommitPending: false, progressionError: "Save failed. Try again." });
          }
        })();
        return;
      }
      if (!s.onboardingEnabled) {
        get().backToHub();
        return;
      }
      if (s.progression) {
        if (s.progressionCommitPending || !s.currentRunKey) return;
        const requestId = s.continueRequestId || createFoundationRequestId("continue");
        set({
          progressionCommitPending: true,
          progressionError: null,
          continueRequestId: requestId,
        });
        void (async () => {
          try {
            const progression = await continueFoundationRun(
              requestId,
              s.progression.revision,
              s.currentRunKey as string,
              s.progression.foundationRunRules?.rulesContract.rulesetVersion,
            );
            applyCanonicalProgression(progression);
            runGen++;
            sfx("ui");
            if (progression.completed) {
              set({
                screen: "war-table",
                battle: emptyBattle(),
                banner: null,
                ticker: null,
                busy: false,
                floats: [],
                queue: [],
                currentRunKey: null,
                continueRequestId: null,
              });
              return;
            }
            set({
              screen: "brief",
              battle: emptyBattle(),
              banner: null,
              ticker: null,
              busy: false,
              floats: [],
              queue: [],
              currentRunKey: null,
              continueRequestId: null,
              identity: identityCache(resolvePlayerIdentity()),
            });
          } catch (error) {
            const reason = error instanceof FoundationProgressionError ? error.code : "progression_request_failed";
            const canonical = error instanceof FoundationProgressionError ? error.state : null;
            if (canonical) {
              applyCanonicalProgression(canonical);
              if (canonical.completed) {
                set({ screen: "war-table", battle: emptyBattle(), currentRunKey: null, continueRequestId: null });
              } else if (canonical.foundationStage !== s.onboardingStageId) {
                set({ screen: "brief", battle: emptyBattle(), currentRunKey: null, continueRequestId: null });
              }
            }
            set({
              progressionCommitPending: false,
              progressionError: reason,
            });
          }
        })();
        return;
      }
      const current = getOnboardingEncounter(s.onboardingStageId);
      const key = s.currentRunKey;
      if (key && s.lastVictoryKey !== key) {
        const completed = { ...s.onboardingCompleted, [current.id]: true as const };
        const nextId = current.next;
        set({
          onboardingCompleted: completed,
          lastVictoryKey: key,
          onboardingStageId: nextId ?? current.id,
        });
        if (!nextId) {
          get().backToHub();
          return;
        }
      } else if (!current.next) {
        get().backToHub();
        return;
      }
      runGen++;
      sfx("ui");
      set({
        screen: "brief",
        battle: emptyBattle(),
        banner: null,
        ticker: null,
        busy: false,
        floats: [],
        queue: [],
        identity: identityCache(resolvePlayerIdentity()),
      });
    },
    dismissSector: () => {
      sfx("ui");
      set({ screen: "results" });
      if(get().selectedTrialLevel != null)void get().saveTrialResult();
      else if(get().chapterMode)void get().saveChapterResult();
      else if (getMissionDef(get().selectedMissionId)?.activity === "FIELD_OP") void get().saveFieldResult();
      if (!get().chapterMode && getMissionDef(get().selectedMissionId)?.operationId === DEAD_RELAY.operationId) void get().saveCampaignResult();
    },
    toggleMute: () => {
      const next = !get().muted;
      persistMute(next);
      set({ muted: next });
    },
  };
});

export function snapshotState() {
  const s = useBattleStore.getState();
  const b = s.battle;
  const actor = activeUnit(b);
  const idn = s.identity;
  return {
    version: TACTICAL_VERSION,
    screen: s.screen,
    turn: b.round,
    phase: actor?.team === "enemy" ? "enemy" : "player",
    mode: b.mode,
    selectedId: b.activeId,
    busy: s.busy,
    units: b.units.map((u) => ({
      id: u.id,
      name: u.name,
      side: u.team,
      hp: u.hp,
      maxHp: u.maxHp,
      atk: u.atk,
      def: u.def,
      spd: u.spd,
      move: u.move,
      c: u.c,
      r: u.r,
      hasMoved: u.hasMoved,
      hasActed: u.hasActed,
      guarding: u.statuses.some((st) => st.type === "GUARD"),
      defeated: u.defeated,
      strikeRange: a1Range(u),
      statuses: u.statuses,
      cooldowns: u.cooldowns,
    })),
    results: b.results,
    activeId: b.activeId,
    queue: s.queue,
    identity: {
      source: idn.source,
      live: idn.live,
      unitName: idn.unitName,
      skinKey: idn.skinKey,
      skinName: idn.skinName,
      weapon: idn.weaponLabel,
      armor: idn.armorLabel,
      summary: idn.summary,
    },
  };
}

export function moveCellsNow(): { c: number; r: number }[] {
  const { battle, busy } = useBattleStore.getState();
  if (busy || battle.mode === "targeting") return [];
  const actor = activeUnit(battle);
  if (!actor || actor.team !== "ally" || actor.hasMoved || actor.hasActed || actor.defeated) return [];
  return reachableCells(actor, battle.units);
}

export function targetIdsNow(): Set<string> {
  const { battle } = useBattleStore.getState();
  const set = new Set<string>();
  if (battle.mode !== "targeting" || !battle.actionSkillId) return set;
  const actor = activeUnit(battle);
  if (!actor) return set;
  try {
    const skill = resolveGrowthSkill(getSkill(battle.actionSkillId), actor.growth);
    for (const id of validTargetIds(battle.units, actor, skill)) set.add(id);
  } catch {
    /* ignore */
  }
  return set;
}

export function hudSkills() {
  const { battle } = useBattleStore.getState();
  const actor = activeUnit(battle);
  if (!actor) return [];
  return availableSkills(battle, actor);
}

if (typeof window !== "undefined") {
  (window as unknown as { __tactical?: unknown }).__tactical = useBattleStore;
}

export { availableSkills };
