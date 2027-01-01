import {parseQualityCareer,type QualityCareer} from "../data/qualityCareerEvidence";
import {parsePermanentProjection,parseFrozenPermanentSkills,type PermanentProjection,type FrozenPermanentSkills} from "../data/permanentSkillSpecializations";
import { parseFramework,FRAMEWORK_PROOFS,parseFieldMasteryOpportunity, type FieldMasteryOpportunity } from "../data/fieldMastery";
import { atlasCost, ATLAS_CATALOG } from "../data/atlas/rules";
import {COUNTERSTRIKE_PREFIX,parseCounterstrike,type CounterstrikeSummary} from "../data/counterstrike";
import type { LastHowlSummary, LastHowlView } from "../combat/lastHowlAuthority";
import { validateGrowthSnapshot, type GrowthSnapshot, type LungeDoctrine } from "../data/playerGrowth";
import { parseFieldLegacyMilestone, type FieldLegacyMilestone } from "../data/fieldLegacy";
import { isSurviveMission, parseRunRulesContract, TACTICAL_VNEXT_RULESET, type RunRulesContract } from "../combat/intentContract";
import type { DeploymentApproach, DirectiveTier, DirectiveSet, FieldContext, FieldReport, FieldResult } from "../data/fieldOps";
import { parseSignalTrials, parseSignalTrialRun, parseSignalTrialResult, SIGNAL_TRIAL_RULESET, type SignalTrialProgress, type SignalTrialRevision, type SignalTrialRun, type SignalTrialResult } from "../data/signalTrials";
import { parseVeteran, OBJECTIVE_FAMILIES } from "../data/veteran";
import { parseVeteranOpportunity, type VeteranOpportunity } from "../data/progressionOpportunity";
import { MASTERY_CHALLENGE, parseFirstLockdownClear, type MasteryPath } from "../data/fieldOps";
import type { CampaignContext, ChapterIntel } from "../data/operations";
import {parseChapterSnapshot,type ChapterSnapshot} from "../data/campaignChapter";
import { parseTacticalPetArchetype, type TacticalPetArchetype } from "../data/tacticalPetArchetypes";
import { parseTacticalPet, type TacticalPet } from "../data/companion";
import { parseContractAward, parseFieldContracts, type FieldContracts, type FieldRend } from "../data/fieldContracts";
import type { KodaSidegrade } from "../data/kodaSidegrade";
import type { ShadowSidegrade } from "../data/shadowSidegrade";
import { parsePackMastery, type PackMastery } from "../data/packMastery";
import { parseTacticalProfile, type TacticalProfile } from "../combat/playerProfile";
import { parseCombatProfileV2, type TacticalCombatProfileV2 } from "../combat/combatProfile";
import { parseCombatProfileV3, type TacticalCombatProfileV3 } from "../combat/combatProfileV3";
import type { RecoverCommand, RecoverView } from "../combat/recoverAuthority";
import {campaignObjective,parseAuthority,ONLINE_OBJECTIVE,type RunAuthority} from './operationAuthority';
import {parseAcceptedPower,parseAcceptedPowerDisplay,type AcceptedPower} from "./acceptedPower";

export type FoundationStage =
  | "solo-1"
  | "solo-2"
  | "ally-koda"
  | "full-broken-signal"
  | "completed";

export interface FoundationProgressionState {
  skillSpecializationsV1?: PermanentProjection;
  skillSpecializationsAvailable?: true;
  skillSpecializationsProtocolVersion?: 1;
  skillSpecializationsWave2ProtocolVersion?:2;
  skillSpecializationsWave2Available?:true;
  tacticalArenaV1?: true;
  personalSquadDefenseV1?: true;
  squadDefenseAuthorityV1?: true;
  squadDefenseRankingsV1?: true;
  squadDefenseActiveV1?: true;
  squadDefenseAuthorityAdmissionsV1?: true;
  campaignC1Preview?: {version:1;activeRunId:string|null};
  operationAuthority?: {version:1;missionIds:string[]};
  activeTacticalProfile?: TacticalProfile;
  activeCombatProfileV2?: TacticalCombatProfileV2 | null;
  /** Optional immutable V3 Foundation projection from the accepting server. */
  activeCombatProfileV3?: TacticalCombatProfileV3 | null;
  playerIdentity?: Record<string, unknown>;
  packMastery?: PackMastery;
  playerGrowth?: GrowthProgression;
  signalAtlasV3?: typeof ATLAS_CATALOG;
  growthRespecRepeatable?: true;
  counterstrike?: CounterstrikeSummary;
  packLinkCostV1?: 1;
  bloodScentCostV1?: 1;
  lungeDoctrineAvailable?: boolean;
  version: 1;
  vnextStartAvailable?: boolean;
  lastHowl?: LastHowlSummary;
  /** New Dead Relay Hold revision requires server-issued capability. */
  deadRelayHoldRevisionAvailable?: 2;
  foundationStage: FoundationStage;
  completed: boolean;
  revision: number;
  activeRunId: string | null;
  /** Backend-accepted rules for the current Foundation run, never a client lab preference. */
  foundationRunRules?: { runId: string; rulesContract: RunRulesContract };
  lastCompletedRunId: string | null;
  updatedAt: number;
  fieldOps?: FieldOpsProgression;
  signalTrials?: SignalTrialProgress;
  /** Read-only optional V1 from authoritative backend; absent = no new campaign UI. */
  tacticalChapter?: ChapterSnapshot;
  chapterRelayStartsDisabled?: true;
  chapterActiveMission?: OperationMissionRun & { recovery?: "abandon_only" };
  operations?: Record<string, OperationProgressionState>;
  campaignIntel?: { "dead-relay": { courierTraceAcquired: boolean } };
  intel?: { routingTrace: boolean; commanderProfile: boolean };
  archive?: { brokenSignal: boolean };
  nextOperationSlot?: "unassigned" | null;
  equippedPet?: TacticalPet | null;
  kodaSidegrade?: KodaSidegrade | null;
  shadowSidegrade?: ShadowSidegrade | null;
}

export interface FieldOpsProgression {
  qualityCareerV1?: QualityCareer;
  fieldContracts?: FieldContracts;
  firstUpgradeSupplyMissionId?: "field-relay-recovery";
  firstRecoverySupplyMissionId?: "field-relay-recovery";
  veteranOpportunity?: VeteranOpportunity;
  companionVeteranOpportunities?: Record<string, VeteranOpportunity>;
  fieldMasteryAvailable?: true;
  masteryFrameworkAvailable?: true;
  rosterFrameworkAvailable?:true;
  commanderFramework?:import("../data/fieldMastery").FrameworkRecord;
  commanderFrameworkOpportunity?:{version:1;cycleId:number;missionId:string;proofId:string};
  masteryFrameworkOpportunity?: {version:1;cycleId:number;missionId:string;proofId:string};
  companionFrameworkOpportunities?:Record<string,{version:1;cycleId:number;missionId:string;proofId:string}>;
  companionFieldMasteryOpportunities?: Record<string,FieldMasteryOpportunity>;
  interceptRevisionAvailable?: 2;
  veteranProgressionAvailable?: boolean;
  veteranCareer?: import("../data/veteran").VeteranProgress;
  carrierJamAvailable?: boolean;
  lockdownPlansAvailable?: boolean;
  masteryPath?: MasteryPath;
  records: Record<string, { missionId: string; completed: boolean; clearCount: number; lastClearedAt: number; failCount: number; challengeCount?: number; lastClearCycle: number | null; lastChallengeCycle: number | null; advancedClearCount?: number; lastAdvancedCycle?: number | null; squadIds?: string[] }>;
  activeMissionRun: OperationMissionRun | null;
  lastCompletedMissionRunId: string | null;
  board?: { cycleId: number; nextRotationAt: number; activeMissionIds: string[]; reportVersion?: number; directiveSet?: DirectiveSet; surviveRevisionAvailable?: 2 };
  commander?: { rank: number; progress: number; nextRankAt: number | null; certificationComplete?: boolean; unlockedApproaches: DeploymentApproach[]; unlockedDirectiveTiers?: DirectiveTier[] };
  rotationProgress?: { cycleId: number; securedCount: number; total: number; clearedMissionIds: string[]; challengeMissionIds: string[]; advancedMissionIds: string[]; frontSecured: boolean };
  careerRecord?: { version: 1; missionSecures: number; challenges: number; advancedClears: number; frontsSecured: number; lastSecuredCycle: number | null };
  region?: { regionId: string; cycleId: number; pressure: number; label: string };
  lastResult?: FieldResult | null;
}

function parseFieldContext(raw: unknown): FieldContext | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const value = raw as FieldContext;
  const contracts = value.fieldContractsVersion === 1 && value.reportVersion === 3 && ["rend", "reach-rend"].includes(value.fieldRend!);
  if ((value.fieldContractsVersion != null || value.fieldRend != null) && !contracts) return undefined;
  if (value.replayChallenge != null || value.reportVersion === 7) {
    return value.replayChallenge === "carrier-jam-v1" && value.reportVersion === 7 &&
      Number.isInteger(value.cycleId) && Number.isInteger(value.pressure) && value.pressure >= 0 && value.pressure <= 3 &&
      ["standard", "south"].includes(value.approach) && value.directiveTier === "standard" &&
      !value.masteryChallenge && !value.veteranChallenge && !value.lockdownPlan ? {...value} : undefined;
  }
  if (value.reportVersion === 6) {
    return value.veteranChallenge === "pack-extraction-v1" && value.masteryChallenge == null && value.lockdownPlan == null && value.progressionVersion === 2 && Number.isInteger(value.cycleId) && value.pressure === 2 && ["standard","south"].includes(value.approach) && value.directiveTier === "advanced" && value.directiveSet === "pursuit" ? {...value} : undefined;
  }
  if (value.veteranChallenge != null) return undefined;
  if (value.lockdownPlan != null && (value.reportVersion !== 5 || !["anchor", "crosslink"].includes(value.lockdownPlan))) return undefined;
  if (value.reportVersion === 5 && !["anchor", "crosslink"].includes(value.lockdownPlan!)) return undefined;
  if ([4, 5].includes(value.reportVersion)) {
    if (value.masteryChallenge !== MASTERY_CHALLENGE || !Number.isInteger(value.cycleId) || value.pressure !== 2 ||
        !["standard", "south"].includes(value.approach) || value.directiveTier !== "advanced" || value.directiveSet !== "pursuit") return undefined;
    return { ...value };
  }
  if (value.masteryChallenge != null) return undefined;
  if (!Number.isInteger(value.cycleId) || !Number.isInteger(value.pressure) || value.pressure < 0 || value.pressure > 3 || !["standard", "south"].includes(value.approach) || ![1, 2, 3].includes(value.reportVersion)) return undefined;
  if (value.reportVersion === 3 && (!["standard", "advanced"].includes(value.directiveTier!) || !["pursuit", "attrition"].includes(value.directiveSet!))) return undefined;
  return { ...(contracts ? { fieldContractsVersion: 1, fieldRend: value.fieldRend } : {}), cycleId: value.cycleId, pressure: value.pressure, approach: value.approach, reportVersion: value.reportVersion, ...(value.reportVersion === 3 ? { directiveTier: value.directiveTier, directiveSet: value.directiveSet, ...(value.progressionVersion===2 ? {progressionVersion:2 as const} : {}) } : {}) };
}

function parseFieldResult(raw: unknown): FieldResult | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as FieldResult;
  if (typeof value.runId !== "string" || typeof value.missionId !== "string" || typeof value.victory !== "boolean" || typeof value.challengeSuccess !== "boolean" || typeof value.regionalApplied !== "boolean") return null;
  if (![value.cycleId, value.challengeBonus, value.progressEarned, value.progressBefore, value.progressAfter, value.rankBefore, value.rankAfter, value.pressureBefore, value.pressureAfter, value.recordedAt].every(Number.isInteger)) return null;
  if (!Array.isArray(value.unlockedApproaches) || !value.unlockedApproaches.every((v) => v === "standard" || v === "south")) return null;
  if (value.replayChallenge != null || value.recoveryRoute != null) {
    if (value.replayChallenge !== "carrier-jam-v1" || !value.runId.startsWith("field_recover_v1_") ||
        value.missionId !== "field-relay-recovery" || value.progressEarned !== 0 || value.challengeBonus !== 0 ||
        (value.victory ? !["paired","carrier-down"].includes(value.recoveryRoute!) : value.recoveryRoute != null)) return null;
  }
  if (value.veteranChallenge != null && (value.veteranChallenge !== "pack-extraction-v1" || value.missionId !== "field-relay-recovery" || value.masteryChallenge != null || value.progressEarned !== 0 || value.challengeBonus !== 0)) return null;
  if (value.lockdownPlan != null && (value.masteryChallenge !== MASTERY_CHALLENGE || !["anchor", "crosslink"].includes(value.lockdownPlan))) return null;
  if (value.firstLockdownClear != null && (!parseFirstLockdownClear(value.firstLockdownClear) || value.masteryChallenge !== MASTERY_CHALLENGE)) return null;
  if (value.lockdownFirstClear != null && (typeof value.lockdownFirstClear !== "boolean" || value.masteryChallenge !== MASTERY_CHALLENGE)) return null;
  if (value.lockdownFirstClear === true && (!value.victory || value.firstLockdownClear?.runId !== value.runId ||
      value.firstLockdownClear?.cycleId !== value.cycleId || value.firstLockdownClear?.recordedAt !== value.recordedAt)) return null;
  return {
    ...value,
    contractAward: value.victory && !value.legacyReport && !value.masteryChallenge && !value.veteranChallenge
      ? parseContractAward(value.contractAward, value.missionId) : undefined,
    commanderFrameworkDelta:(()=>{const d=value.commanderFrameworkDelta;if(!value.victory||!d||!Array.isArray(d.proofs)||d.proofs.length>6||new Set(d.proofs).size!==d.proofs.length||!d.proofs.every(p=>(FRAMEWORK_PROOFS as readonly string[]).includes(p))||!d.proofs.includes(d.earned)||typeof d.unlocked!=="boolean"||![null,"EXPERT","MASTER"].includes(d.distinction))return undefined;return d;})(),
    masteryChanges:Array.isArray(value.masteryChanges)?value.masteryChanges.map(change=>{
      const d=change?.fieldMastery;
      const valid=d && Number.isSafeInteger(d.before)&&d.before>=0&&Number.isSafeInteger(d.after)&&d.after>=d.before&&d.after<=d.before+1
        && Array.isArray(d.missionIds)&&d.missionIds.length<=6&&d.missionIds.every(m=>Object.hasOwn(OBJECTIVE_FAMILIES,m))
        && typeof d.reason==="string"&&typeof d.unlocked==="boolean"&&typeof d.fieldMaster==="boolean"&&Array.isArray(d.recognition)&&d.recognition.every(n=>[24,72,144,288].includes(n));
      const proof=d?.framework;
      const proofValid=proof&&["ally-02","ally-03"].includes(change.unitId)&&Array.isArray(proof.proofs)&&proof.proofs.length<=6&&new Set(proof.proofs).size===proof.proofs.length&&proof.proofs.every(p=>(FRAMEWORK_PROOFS as readonly string[]).includes(p))&&proof.proofs.includes(proof.earned)&&typeof proof.unlocked==="boolean"&&[null,"EXPERT","MASTER"].includes(proof.distinction);
      const pp=d?.petFramework;
      const petValid=pp&&change.unitId.startsWith("pet:")&&["feral","trickster","mystic"].includes(pp.role)&&Array.isArray(pp.proofs)&&pp.proofs.length<=6&&new Set(pp.proofs).size===pp.proofs.length&&pp.proofs.every(p=>(FRAMEWORK_PROOFS as readonly string[]).includes(p))&&pp.proofs.includes(pp.earned)&&typeof pp.unlocked==="boolean"&&[null,"EXPERT","MASTER"].includes(pp.distinction);
      return {...change,fieldMastery:valid?{...d,framework:proofValid?proof:undefined,petFramework:petValid?pp:undefined}:undefined};
    }):undefined,
    atlasPointsGranted: value.atlasPointsGranted === 0 ? 0 : value.atlasPointsGranted === 1 &&
      value.victory && !value.masteryChallenge && !value.veteranChallenge && !value.replayChallenge ? 1 : undefined,
    rewardAmountsAvailable: Number.isInteger(value.xpGranted) && Number.isInteger(value.bonesGranted),
    firstUpgradeScrapGranted: value.victory && value.missionId === "field-relay-recovery" &&
      isRecoverAuthorityRun(value.runId) && !value.veteranChallenge && !value.masteryChallenge &&
      value.firstUpgradeScrapGranted === 8 ? 8 : undefined,
    xpGranted: Number.isInteger(value.xpGranted) ? Number(value.xpGranted) : 0,
    bonesGranted: Number.isInteger(value.bonesGranted) ? Number(value.bonesGranted) : 0,
  };
}

export interface GrowthProgression extends GrowthSnapshot {
  earnedPoints: number;
  spentPoints: number;
  claimedFirstClears: string[];
}
function parseRunGrowth(raw: unknown): GrowthSnapshot | null {
  try { return validateGrowthSnapshot(raw); } catch { return null; }
}
function requireRunGrowth(raw: unknown): GrowthSnapshot {
  const growth = parseRunGrowth(raw);
  if (!growth) throw new FoundationProgressionError("invalid_growth_snapshot");
  return growth;
}
/** Backend playerGrowth is a progression record; its revision lives on the parent Foundation state.
 * Only run.playerGrowth contains its own frozen revision. Never conflate the two wire formats.
 */
export function parseGrowthProgression(raw: unknown, foundationRevision: number): GrowthProgression | null {
  if (!raw || typeof raw !== "object" || !Number.isSafeInteger(foundationRevision) || foundationRevision < 0) return null;
  const x = raw as Record<string, unknown>;
  const snapshot = parseRunGrowth({ ...x, revision: foundationRevision });
  if (!snapshot || !Number.isSafeInteger(x.earnedPoints) || Number(x.earnedPoints) < 0 ||
      !Number.isSafeInteger(x.spentPoints) || Number(x.spentPoints) < 0 ||
      Number(x.spentPoints) > Number(x.earnedPoints) ||
      !Array.isArray(x.claimedFirstClears) ||
      x.claimedFirstClears.length !== Number(x.earnedPoints) ||
      x.claimedFirstClears.some((v: unknown) => typeof v !== "string") ||
      new Set(x.claimedFirstClears).size !== x.claimedFirstClears.length ||
      snapshot.heroes.some((h) => typeof (h as {respecUsed?: unknown}).respecUsed !== "boolean") ||
      snapshot.heroes.reduce((sum, h) => sum + atlasCost(h) + (h.packLink ? 1 : 0) + (h.bloodScent ? 1 : 0) + Object.values(h.ranks).reduce((acc, rank) => acc + rank, 0), 0) !== Number(x.spentPoints)) return null;
  return { ...snapshot, earnedPoints: Number(x.earnedPoints),
    spentPoints: Number(x.spentPoints), claimedFirstClears: [...x.claimedFirstClears] as string[] };
}

export type MissionProgressionStatus = "locked" | "available" | "cleared";

export interface OperationMissionRun {
  skillSpecializationsV1?: FrozenPermanentSkills;
  acceptedPower?: AcceptedPower | null;
  acceptedFrameworkVersion?:4;
  acceptedCommanderOption?:"directed-signal-v1";
  acceptedRelayHoldPetRole?: TacticalPetArchetype;
  acceptedSurvivalPetRole?: TacticalPetArchetype;
  authority?: RunAuthority;
  /** Existing start response: first acceptance versus immutable run resume. */
  started?: boolean;
  /** Absent on all legacy accepted runs; immutable backend-issued VNext rules when available. */
  rulesContract?: RunRulesContract | null;
  tacticalProfile?: TacticalProfile;
  combatProfileV2?: TacticalCombatProfileV2 | null;
  combatProfileV3?: TacticalCombatProfileV3 | null;
  packMastery?: PackMastery;
  playerGrowth?: GrowthSnapshot;
  runId: string;
  missionId: string;
  squadIds: string[];
  fieldContext?: FieldContext;
  campaignContext?: CampaignContext;
  chapterContext?: { version: 1; chapterId: "edge-relay"; doctrine: "RECON"; stageIndex: number };
  chapterIntel?: ChapterIntel;
}

export interface CampaignReport {
  victory: boolean;
  turns: number;
  objectiveComplete: boolean;
  squadStanding: number;
  squadDeployed: number;
  failureReason?: string;
}

export interface OraclePrestigeAward {
  version: 1;
  status: "AWARDED";
  rewardId: "frame:oracle_signal";
  missionId: "dead-relay-guardian";
  runId: string;
  receiptId: string;
  grantId: string;
  awardedAt: number;
}

export interface CampaignResult extends CampaignReport {
  prestigeReward?: OraclePrestigeAward;
  lootAndHonors?: unknown;
  missionId: string;
  runId: string;
  intelEarned: boolean;
  firstClear?: boolean;
  atlasPointsGranted?: number;
  settlementReceipt?: { version:1; status:"CONFIRMED"; runId:string; missionId:string; receiptId:string };
}

export interface OperationProgressionState {
  status: "active" | "cleared";
  missions: Record<string, MissionProgressionStatus>;
  activeMissionRun: OperationMissionRun | null;
  lastCompletedMissionRunId: string | null;
  lastResult?: CampaignResult;
}

type ApiPost = (path: string, body?: unknown) => Promise<unknown>;

export class FoundationProgressionError extends Error {
  readonly code: string;
  readonly state: FoundationProgressionState | null;

  constructor(code: string, state: FoundationProgressionState | null = null) {
    super(code);
    this.code = code;
    this.state = state;
  }
}

function apiPost(): ApiPost | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    apiPost?: unknown;
    S?: { apiPost?: unknown };
    AH?: { apiPost?: unknown };
  };
  const fn = w.apiPost || w.S?.apiPost || w.AH?.apiPost;
  return typeof fn === "function" ? (fn as ApiPost) : null;
}

export function parseState(raw: unknown): FoundationProgressionState | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  const authority=value.operationAuthority as {version?:number;missionIds?:unknown}|undefined;
  if(authority && (authority.version!==1 || !Array.isArray(authority.missionIds) || authority.missionIds.some(id=>typeof id!=="string")))return null;
  const stage = String(value.foundationStage || "");
  if (!["solo-1", "solo-2", "ally-koda", "full-broken-signal", "completed"].includes(stage)) return null;
  const revision = Number(value.revision);
  if (!Number.isInteger(revision) || revision < 0) return null;
  const state: FoundationProgressionState = {
    ...(authority?{operationAuthority:{version:1 as const,missionIds:[...(authority.missionIds as string[])]}}:{}),
    packMastery: parsePackMastery(value.packMastery),
    version: 1,
    ...(parseCounterstrike(value.counterstrike) ? {counterstrike:parseCounterstrike(value.counterstrike)} : {}),
    vnextStartAvailable: value.vnextStartAvailable === true,
    ...(value.tacticalArenaV1 === true ? {tacticalArenaV1:true as const} : {}),
    ...(value.skillSpecializationsProtocolVersion === 1 ? {skillSpecializationsProtocolVersion:1 as const} : {}),
    ...(value.skillSpecializationsAvailable === true ? {skillSpecializationsAvailable:true as const} : {}),
    ...(value.skillSpecializationsWave2ProtocolVersion===2?{skillSpecializationsWave2ProtocolVersion:2 as const}:{}),
    ...(value.skillSpecializationsWave2Available===true?{skillSpecializationsWave2Available:true as const}:{}),
    ...(value.personalSquadDefenseV1 === true ? {personalSquadDefenseV1:true as const} : {}),
    ...(value.squadDefenseActiveV1 === true ? {squadDefenseActiveV1:true as const} : {}),
    ...(value.squadDefenseAuthorityV1 === true ? {squadDefenseAuthorityV1:true as const} : {}),
    ...(value.squadDefenseRankingsV1 === true ? {squadDefenseRankingsV1:true as const} : {}),
    ...(value.squadDefenseAuthorityAdmissionsV1 === true ? {squadDefenseAuthorityAdmissionsV1:true as const} : {}),
    ...(value.packLinkCostV1 === 1 ? { packLinkCostV1: 1 as const } : {}),
    ...(value.bloodScentCostV1 === 1 ? { bloodScentCostV1: 1 as const } : {}),
    ...(value.lungeDoctrineAvailable === true ? { lungeDoctrineAvailable: true } : {}),
    ...((value.lastHowl as { version?: number } | undefined)?.version === 1 ? { lastHowl: value.lastHowl as LastHowlSummary } : {}),
    foundationStage: stage as FoundationStage,
    completed: value.completed === true || stage === "completed",
    revision,
    activeRunId: typeof value.activeRunId === "string" && value.activeRunId ? value.activeRunId : null,
    lastCompletedRunId:
      typeof value.lastCompletedRunId === "string" && value.lastCompletedRunId ? value.lastCompletedRunId : null,
    updatedAt: Number.isFinite(Number(value.updatedAt)) ? Number(value.updatedAt) : 0,
  };
  if(Object.hasOwn(value,"skillSpecializationsV1")){try{const skills=parsePermanentProjection(value.skillSpecializationsV1);if(skills.revision!==revision)return null;state.skillSpecializationsV1=skills}catch{return null}}
  if (Object.prototype.hasOwnProperty.call(value, "signalTrials")) {
    const trials = parseSignalTrials(value.signalTrials);
    if (!trials) return null;
    state.signalTrials = trials;
  }
  // Optional rollout field: absent on legacy Foundation sessions.
  // Do not let a detached/stale contract switch another saved run to 10Ă—7.
  if (value.foundationRunRules != null) {
    const candidate = value.foundationRunRules as Record<string, unknown>;
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate) ||
        typeof candidate.runId !== "string" || candidate.runId !== state.activeRunId) return null;
    const rulesContract = parseRunRulesContract(candidate.rulesContract);
    if (!rulesContract) return null;
    state.foundationRunRules = { runId: candidate.runId, rulesContract };
  }
  if (Object.prototype.hasOwnProperty.call(value, "playerGrowth")) {
    const parsedGrowth = parseGrowthProgression(value.playerGrowth, revision);
    if (!parsedGrowth) return null;
    state.playerGrowth = parsedGrowth;
    if (JSON.stringify(value.signalAtlasV3) === JSON.stringify(ATLAS_CATALOG)) {
      state.signalAtlasV3 = ATLAS_CATALOG;
      if (value.growthRespecRepeatable === true && state.completed) state.growthRespecRepeatable = true;
    }
  }
  if ((value as Record<string, unknown>).deadRelayHoldRevisionAvailable === 2) state.deadRelayHoldRevisionAvailable = 2;
  if (value.fieldOps && typeof value.fieldOps === "object") {
    const field = value.fieldOps as Record<string, unknown>;
    if (!field.records || typeof field.records !== "object") return null;
    const records: NonNullable<FoundationProgressionState["fieldOps"]>["records"] = {};
    for (const [id, rawRecord] of Object.entries(field.records)) {
      if (!rawRecord || typeof rawRecord !== "object") return null;
      const record = rawRecord as Record<string, unknown>;
      if (record.missionId !== id || !Number.isInteger(record.clearCount) || Number(record.clearCount) < 0) return null;
      records[id] = { missionId: id, completed: Number(record.clearCount) > 0, clearCount: Number(record.clearCount), lastClearedAt: Number(record.lastClearedAt) || 0, failCount: Number(record.failCount) || 0, lastClearCycle: Number.isInteger(record.lastClearCycle) ? Number(record.lastClearCycle) : null, lastChallengeCycle: Number.isInteger(record.lastChallengeCycle) ? Number(record.lastChallengeCycle) : null };
      if (Array.isArray(record.squadIds) && record.squadIds.every((unit: unknown) => typeof unit === "string")) records[id].squadIds = [...record.squadIds];
      for (const key of ["challengeCount", "advancedClearCount"] as const) {
        const count = record[key];
        if (typeof count === "number" && Number.isSafeInteger(count) && count >= 0) records[id][key] = count;
      }
      records[id].lastAdvancedCycle = Number.isInteger(record.lastAdvancedCycle) ? Number(record.lastAdvancedCycle) : null;
    }
    const parsed = parseOperations({ field: { ...field, status: "active", missions: {} } });
    if (!parsed) return null;
    state.fieldOps = { records, activeMissionRun: parsed.field.activeMissionRun, lastCompletedMissionRunId: parsed.field.lastCompletedMissionRunId };
    const qualityCareer=parseQualityCareer(field.qualityCareerV1);
    if(qualityCareer)state.fieldOps.qualityCareerV1=qualityCareer;
    if (field.firstUpgradeSupplyMissionId === "field-relay-recovery") state.fieldOps.firstUpgradeSupplyMissionId = field.firstUpgradeSupplyMissionId;
    if (field.firstRecoverySupplyMissionId === "field-relay-recovery") state.fieldOps.firstRecoverySupplyMissionId = field.firstRecoverySupplyMissionId;
    if (field.interceptRevisionAvailable === 2) state.fieldOps.interceptRevisionAvailable = 2;
    if (field.veteranProgressionAvailable === true) {
      const veteran = parseVeteran(field.veteranCareer);
      if (!veteran) return null;
      state.fieldOps.veteranProgressionAvailable = true;
      state.fieldOps.veteranCareer = veteran;
      const commanderFramework=parseFramework(field.commanderFramework);if(commanderFramework&&[null,"directed-signal-v1"].includes(commanderFramework.selected))state.fieldOps.commanderFramework=commanderFramework;
    }
    if (field.carrierJamAvailable === true) state.fieldOps.carrierJamAvailable = true;
    if (field.lockdownPlansAvailable === true) state.fieldOps.lockdownPlansAvailable = true;
    if (field.masteryPath != null) {
      const path = field.masteryPath as MasteryPath;
      if (path.version !== 1 || (path.accomplishment !== null &&
          (!["field-relay-hold", "field-isolated-hold"].includes(path.accomplishment?.missionId) || path.accomplishment?.evidence !== "SERVER_ADVANCED_HOLD")) ||
          path.unlockedChallenge !== (path.accomplishment ? MASTERY_CHALLENGE : null)) return null;
      const firstLockdownClear = parseFirstLockdownClear(path.firstLockdownClear);
      if (path.firstLockdownClear != null && (!firstLockdownClear || !path.accomplishment)) return null;
      state.fieldOps.masteryPath = { ...path, ...(Object.prototype.hasOwnProperty.call(path, "firstLockdownClear") ? { firstLockdownClear } : {}) };
    }
    if (field.board != null || field.commander != null || field.region != null) {
      const board = field.board as NonNullable<FieldOpsProgression["board"]>;
      const commander = field.commander as NonNullable<FieldOpsProgression["commander"]>;
      const region = field.region as NonNullable<FieldOpsProgression["region"]>;
      if (!board || !Number.isInteger(board.cycleId) || !Number.isInteger(board.nextRotationAt) || !Array.isArray(board.activeMissionIds) || board.activeMissionIds.length !== 3 || new Set(board.activeMissionIds).size !== 3 || !board.activeMissionIds.every((id) => typeof id === "string")) return null;
      if (!commander || ![1, 2, 3, ...(field.veteranProgressionAvailable === true ? [4] : [])].includes(commander.rank) || !Number.isInteger(commander.progress) || commander.progress < 0 || !Array.isArray(commander.unlockedApproaches) || !commander.unlockedApproaches.every((v) => v === "standard" || v === "south")) return null;
      if (board.reportVersion != null && (board.reportVersion !== 3 || !["pursuit", "attrition"].includes(board.directiveSet!))) return null;
      if (commander.unlockedDirectiveTiers != null && (!Array.isArray(commander.unlockedDirectiveTiers) || !commander.unlockedDirectiveTiers.every((tier) => ["standard", "advanced"].includes(tier)))) return null;
      if (!region || !Number.isInteger(region.pressure) || region.pressure < 0 || region.pressure > 3 || region.cycleId !== board.cycleId) return null;
      const rotation = field.rotationProgress as NonNullable<FieldOpsProgression["rotationProgress"]> | undefined;
      if (rotation != null) {
        if (!Number.isInteger(rotation.cycleId) || rotation.cycleId !== board.cycleId || !Number.isInteger(rotation.securedCount) || !Number.isInteger(rotation.total) || rotation.total !== 3 || rotation.securedCount < 0 || rotation.securedCount > rotation.total) return null;
        if (![rotation.clearedMissionIds, rotation.challengeMissionIds, rotation.advancedMissionIds].every((ids) => Array.isArray(ids) && ids.every((id) => typeof id === "string" && board.activeMissionIds.includes(id)))) return null;
        if (typeof rotation.frontSecured !== "boolean" || rotation.frontSecured !== (rotation.securedCount === rotation.total)) return null;
      }
      const career = field.careerRecord as NonNullable<FieldOpsProgression["careerRecord"]> | undefined;
      if (career != null) {
        if (career.version !== 1 || ![career.missionSecures, career.challenges, career.advancedClears, career.frontsSecured].every((count) => Number.isInteger(count) && count >= 0)) return null;
        if (career.lastSecuredCycle != null && !Number.isInteger(career.lastSecuredCycle)) return null;
      }
      Object.assign(state.fieldOps, { board, commander, region, ...(rotation ? { rotationProgress: rotation } : {}), ...(career ? { careerRecord: career } : {}), lastResult: parseFieldResult(field.lastResult) });
      state.fieldOps.fieldContracts = parseFieldContracts(field.fieldContracts, board);
      if(field.fieldMasteryAvailable===true){
        state.fieldOps.fieldMasteryAvailable=true;
        if(field.masteryFrameworkAvailable===true){
          state.fieldOps.masteryFrameworkAvailable=true;
          if(field.rosterFrameworkAvailable===true)state.fieldOps.rosterFrameworkAvailable=true;
          const cg=field.commanderFrameworkOpportunity as FieldOpsProgression["commanderFrameworkOpportunity"];
          if(cg?.version===1&&cg.cycleId===board.cycleId&&board.activeMissionIds.includes(cg.missionId)&&(FRAMEWORK_PROOFS as readonly string[]).includes(cg.proofId)&&cg.proofId.split(":")[1]===cg.missionId)state.fieldOps.commanderFrameworkOpportunity=cg;
          const g=field.masteryFrameworkOpportunity as FieldOpsProgression["masteryFrameworkOpportunity"];
          if(g?.version===1&&g.cycleId===board.cycleId&&board.activeMissionIds.includes(g.missionId)&&(FRAMEWORK_PROOFS as readonly string[]).includes(g.proofId)&&g.proofId.split(":")[1]===g.missionId)state.fieldOps.masteryFrameworkOpportunity=g;
          const raw=field.companionFrameworkOpportunities as FieldOpsProgression["companionFrameworkOpportunities"];
          if(raw&&typeof raw==="object"&&!Array.isArray(raw))state.fieldOps.companionFrameworkOpportunities=Object.fromEntries(Object.entries(raw).filter(([id,v])=>(["ally-02","ally-03"].includes(id)||field.rosterFrameworkAvailable===true&&id===`pet:${parseTacticalPet(value.equippedPet)?.id}`)&&v?.version===1&&v.cycleId===board.cycleId&&board.activeMissionIds.includes(v.missionId)&&(FRAMEWORK_PROOFS as readonly string[]).includes(v.proofId)&&v.proofId.split(":")[1]===v.missionId));
        }
        const raw=field.companionFieldMasteryOpportunities;
        if(raw&&typeof raw==="object"&&!Array.isArray(raw)){
          state.fieldOps.companionFieldMasteryOpportunities=Object.fromEntries(Object.entries(raw).flatMap(([id,value])=>{
            const goal=parseFieldMasteryOpportunity(value,board.cycleId);
            return (id==="ally-02"||id==="ally-03"||/^pet:[^\s]+$/.test(id))&&goal&&goal.missionIds.every(m=>board.activeMissionIds.includes(m))?[[id,goal]]:[];
          }));
        }
      }
      const opportunity = parseVeteranOpportunity(field.veteranOpportunity, board.cycleId);
      if (opportunity && opportunity.missionIds.every(id => board.activeMissionIds.includes(id))) state.fieldOps.veteranOpportunity = opportunity;
      const companions = field.companionVeteranOpportunities;
      if (companions && typeof companions === "object" && !Array.isArray(companions)) {
        const valid = Object.entries(companions).flatMap(([id,raw]) => {
          const row = parseVeteranOpportunity(raw,board.cycleId);
          return (id === "ally-02" || id === "ally-03" || /^pet:[^\s]+$/.test(id)) &&
            row && row.missionIds.every(mission => board.activeMissionIds.includes(mission)) ? [[id,row] as const] : [];
        });
        state.fieldOps.companionVeteranOpportunities = Object.fromEntries(valid);
      }
    }
  }
  // Fail closed on malformed optional chapter wire data. Never infer progress from local results.
  if (Object.prototype.hasOwnProperty.call(value, "tacticalChapter")) {
    const chapter=parseChapterSnapshot(value.tacticalChapter);
    if(!chapter)return null;
    state.tacticalChapter=chapter;
    if (value.chapterRelayStartsDisabled===true) state.chapterRelayStartsDisabled=true;
    if (value.chapterActiveMission != null) {
      const active = value.chapterActiveMission as Record<string, unknown>;
      if (!active || typeof active !== "object" || Array.isArray(active) ||
          typeof active.runId !== "string" || active.runId !== chapter.activeRunId ||
          typeof active.missionId !== "string" || !Array.isArray(active.squadIds) ||
          !active.squadIds.every((x: unknown) => typeof x === "string") ||
          (active.rulesContract as Record<string,unknown> | undefined)?.rulesetVersion !== TACTICAL_VNEXT_RULESET) return null;
      const fieldContext = parseFieldContext(active.fieldContext);
      if (active.fieldContext != null && !fieldContext) return null;
      const contract=parseRunRulesContract(active.rulesContract);
      if(!contract || contract.missionId!==active.missionId ||
         !parseChapterContext(active.chapterContext))return null;
      state.chapterActiveMission = {runId:active.runId,missionId:active.missionId,
        squadIds:[...active.squadIds],rulesContract:contract,
        chapterContext:parseChapterContext(active.chapterContext),
        ...(active.recovery==="abandon_only"&&active.missionId==="field-relay-recovery"?{recovery:"abandon_only" as const}:{}),
        packMastery:parsePackMastery(active.packMastery),
        tacticalProfile:parseTacticalProfile(active.tacticalProfile),
        ...(active.playerGrowth!=null?{playerGrowth:requireRunGrowth(active.playerGrowth)}:{}),
        ...(active.skillSpecializationsV1!==undefined?{skillSpecializationsV1:parseFrozenPermanentSkills(active.skillSpecializationsV1)}:{}),
        ...(active.combatProfileV2!=null?{combatProfileV2:parseCombatProfileV2(active.combatProfileV2)}:{}),
        ...parseMissionCombatProfileV3(active, contract),
        ...(parseCampaignContext(active.campaignContext)?{campaignContext:parseCampaignContext(active.campaignContext)!}:{}),
        ...(fieldContext?{fieldContext}:{})};
    }
  }
  const operations = parseOperations(value.operations);
  state.playerIdentity = value.playerIdentity && typeof value.playerIdentity === "object" ? value.playerIdentity as Record<string, unknown> : undefined;
  state.activeTacticalProfile = parseTacticalProfile(value.activeTacticalProfile);
  if (Object.prototype.hasOwnProperty.call(value, "activeCombatProfileV2")) state.activeCombatProfileV2 = parseCombatProfileV2(value.activeCombatProfileV2);
  if (Object.prototype.hasOwnProperty.call(value, "activeCombatProfileV3")) {
    // Frozen Foundation V3 may be absent on existing servers and legacy runs.
    // If supplied, reject missing/mismatched binding instead of guessing client stats.
    if (!state.activeRunId || state.foundationRunRules?.runId !== state.activeRunId || !state.activeCombatProfileV2) return null;
    let frozenV3: TacticalCombatProfileV3 | null;
    try { frozenV3 = parseCombatProfileV3(value.activeCombatProfileV3); } catch { return null; }
    if (!frozenV3 || frozenV3.pet?.id !== state.activeCombatProfileV2.pet?.id) return null;
    state.activeCombatProfileV3 = frozenV3;
  }
  state.equippedPet = parseTacticalPet(value.equippedPet);
  if (operations) state.operations = operations;
    if (value.campaignIntel && typeof value.campaignIntel === "object") {
      const intel = (value.campaignIntel as Record<string, unknown>)["dead-relay"];
      if (intel && typeof intel === "object" && typeof (intel as Record<string, unknown>).courierTraceAcquired === "boolean") {
        state.campaignIntel = { "dead-relay": { courierTraceAcquired: (intel as Record<string, boolean>).courierTraceAcquired } };
      }
    }
  state.kodaSidegrade = operations?.["broken-signal"]?.status === "cleared" && (value.kodaSidegrade === "A" || value.kodaSidegrade === "B") ? value.kodaSidegrade : null;
  state.shadowSidegrade = operations?.["broken-signal"]?.status === "cleared" && (value.shadowSidegrade === "A" || value.shadowSidegrade === "B") ? value.shadowSidegrade : null;
  if (value.intel && typeof value.intel === "object") {
    state.intel = {
      routingTrace: Boolean((value.intel as Record<string, unknown>).routingTrace),
      commanderProfile: Boolean((value.intel as Record<string, unknown>).commanderProfile),
    };
  }
  if (value.archive && typeof value.archive === "object") state.archive = { brokenSignal: Boolean((value.archive as Record<string, unknown>).brokenSignal) };
  if (value.nextOperationSlot === "unassigned" || value.nextOperationSlot === null) state.nextOperationSlot = value.nextOperationSlot;
  const c1 = value.campaignC1Preview as {version?:unknown;activeRunId?:unknown}|undefined;
  if(c1?.version===1 && (c1.activeRunId===null || (typeof c1.activeRunId==="string" && /^campaign_c1_cold_[0-9a-f]{32}$/.test(c1.activeRunId)))) {
    state.campaignC1Preview={version:1,activeRunId:c1.activeRunId as string|null};
  }
  return state;
}

function parseChapterContext(raw: unknown): OperationMissionRun["chapterContext"] {
  if (!raw || typeof raw !== "object") return undefined;
  const x=raw as Record<string,unknown>;
  if (x.version!==1 || x.chapterId!=="edge-relay" || x.doctrine!=="RECON" ||
      !Number.isInteger(x.stageIndex) || Number(x.stageIndex)<0 || Number(x.stageIndex)>2) return undefined;
  return {version:1,chapterId:"edge-relay",doctrine:"RECON",stageIndex:Number(x.stageIndex)};
}
function parseChapterIntel(raw:unknown, missionId:string):ChapterIntel|undefined {
  if (!raw || typeof raw!=="object") return undefined;
  const x=raw as Record<string,unknown>;
  if(x.version!==1 || x.effect!=="DELAY_REINFORCEMENT" || x.sourceChapterId!=="edge-relay" ||
     x.missionId!==missionId || !Number.isInteger(x.baselineRound) || !Number.isInteger(x.effectiveRound) ||
     Number(x.effectiveRound)!==Number(x.baselineRound)+1) return undefined;
  return {version:1,effect:"DELAY_REINFORCEMENT",sourceChapterId:"edge-relay",
    missionId,baselineRound:Number(x.baselineRound),effectiveRound:Number(x.effectiveRound)};
}
function parseCampaignContext(raw: unknown): CampaignContext | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  return item.version === 1 && typeof item.courierTraceAcquired === "boolean"
    ? { version: 1, courierTraceAcquired: item.courierTraceAcquired } : null;
}

/** Additive, display-only receipt projection. Invalid prestige data never invalidates a campaign. */
export function parseOraclePrestige(v: Record<string, unknown>, receipt: CampaignResult["settlementReceipt"]): OraclePrestigeAward | undefined {
  const raw = v.prestigeReward;
  if (!raw || typeof raw !== "object" || v.victory !== true || v.objectiveComplete !== true ||
      v.missionId !== "dead-relay-guardian" || typeof v.runId !== "string" ||
      !/^campaign_verified_v1_dead_relay_guardian_[0-9a-f]{32}$/.test(v.runId) ||
      receipt?.version !== 1 || receipt.status !== "CONFIRMED" || receipt.runId !== v.runId ||
      receipt.missionId !== v.missionId || typeof receipt.receiptId !== "string" ||
      !/^tops_settle_[0-9a-f]{64}$/.test(receipt.receiptId)) return undefined;
  const a = raw as Record<string, unknown>;
  if (a.version !== 1 || a.status !== "AWARDED" || a.rewardId !== "frame:oracle_signal" ||
      a.missionId !== v.missionId || a.runId !== v.runId || a.receiptId !== receipt.receiptId ||
      a.grantId !== receipt.receiptId + ":oracle_signal" ||
      typeof a.awardedAt !== "number" || !Number.isSafeInteger(a.awardedAt) || a.awardedAt <= 0) return undefined;
  return {version:1,status:"AWARDED",rewardId:"frame:oracle_signal",missionId:"dead-relay-guardian",
    runId:v.runId,receiptId:receipt.receiptId,grantId:a.grantId,awardedAt:a.awardedAt};
}

export function parseCampaignResult(raw: unknown): CampaignResult | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  if (typeof v.victory !== "boolean" || typeof v.objectiveComplete !== "boolean" || typeof v.missionId !== "string" || typeof v.runId !== "string" || typeof v.intelEarned !== "boolean") return null;
  if (![v.turns, v.squadStanding, v.squadDeployed].every(Number.isInteger)) return null;
  const receipt=v.settlementReceipt as CampaignResult["settlementReceipt"];
  if(campaignObjective(v.runId) && (receipt?.version!==1 || receipt.status!=="CONFIRMED" || receipt.runId!==v.runId || receipt.missionId!==v.missionId ||
    typeof receipt.receiptId!=="string" || typeof v.firstClear!=="boolean" || ![0,1].includes(Number(v.atlasPointsGranted)) ||
    typeof v.atlasPointsGranted!=="number" || (!v.victory && (v.firstClear || v.atlasPointsGranted!==0)) || (!v.firstClear && v.atlasPointsGranted!==0)))return null;
  const prestigeReward = parseOraclePrestige(v, receipt);
  return { ...(prestigeReward ? {prestigeReward} : {}), ...(receipt?{settlementReceipt:receipt,firstClear:v.firstClear===true,atlasPointsGranted:Number(v.atlasPointsGranted)}:{}), victory: v.victory, objectiveComplete: v.objectiveComplete, turns: Number(v.turns), squadStanding: Number(v.squadStanding), squadDeployed: Number(v.squadDeployed), missionId: v.missionId, runId: v.runId, intelEarned: v.intelEarned, ...(v.lootAndHonors !== undefined ? {lootAndHonors:v.lootAndHonors} : {}), ...(typeof v.failureReason === "string" ? { failureReason: v.failureReason } : {}) };
}

function parseMissionCombatProfileV3(run: Record<string, unknown>, contract: RunRulesContract | null) {
  if (!contract && !Object.prototype.hasOwnProperty.call(run, "combatProfileV3")) return {};
  const combatProfileV3 = parseCombatProfileV3(run.combatProfileV3);
  if (contract && !combatProfileV3) throw new FoundationProgressionError("invalid_combat_profile_v3");
  // Preserve a malformed declared binding as null, not as legacy V3 display.
  const accepted = Object.prototype.hasOwnProperty.call(run, "acceptedPower")
    ? {acceptedPower: parseAcceptedPowerDisplay(run.acceptedPower)}
    : Object.prototype.hasOwnProperty.call(run, "commanderPower")
    ? {acceptedPower:parseAcceptedPower(run.commanderPower,run.runId,run.missionId,run.squadIds)} : {};
  const boundPet=Array.isArray(run.squadIds) && combatProfileV3?.pet &&
    run.squadIds.includes(`pet:${combatProfileV3.pet.id}`) && accepted.acceptedPower;
  const role=boundPet && run.missionId==="field-relay-hold" ? parseTacticalPetArchetype(run.acceptedRelayHoldPetRole) : undefined;
  const survival=boundPet && run.missionId==="field-squad-survival" && contract?.missionRevision===2
    ? parseTacticalPetArchetype(run.acceptedSurvivalPetRole) : undefined;
  return { combatProfileV3, ...accepted, ...(accepted.acceptedPower&&run.acceptedFrameworkVersion===4?{acceptedFrameworkVersion:4 as const,...(run.acceptedCommanderOption==="directed-signal-v1"?{acceptedCommanderOption:"directed-signal-v1" as const}:{})}:{}), ...(role ? {acceptedRelayHoldPetRole:role} : {}), ...(survival ? {acceptedSurvivalPetRole:survival} : {}) };
}

function parseOperations(raw: unknown): Record<string, OperationProgressionState> | null {
  if (!raw || typeof raw !== "object") return null;
  const source = raw as Record<string, unknown>;
  const parsed: Record<string, OperationProgressionState> = {};
  for (const [operationId, candidate] of Object.entries(source)) {
    if (!candidate || typeof candidate !== "object") return null;
    const value = candidate as Record<string, unknown>;
    if ((value.status !== "active" && value.status !== "cleared") || !value.missions || typeof value.missions !== "object") return null;
    const missions: Record<string, MissionProgressionStatus> = {};
    for (const [missionId, status] of Object.entries(value.missions as Record<string, unknown>)) {
      if (status !== "locked" && status !== "available" && status !== "cleared") return null;
      missions[missionId] = status;
    }
    const active = value.activeMissionRun;
    let activeMissionRun: OperationMissionRun | null = null;
    if (active != null) {
      if (typeof active !== "object") return null;
      const activeValue = active as Record<string, unknown>;
      if (typeof activeValue.runId !== "string" || typeof activeValue.missionId !== "string") return null;
      const squadIds = Array.isArray(activeValue.squadIds) && activeValue.squadIds.every((id) => typeof id === "string")
        ? activeValue.squadIds as string[]
        : [];
            const fieldContext = parseFieldContext(activeValue.fieldContext);
      if (fieldContext?.replayChallenge && (activeValue.missionId !== "field-relay-recovery" ||
          typeof activeValue.runId !== "string" || !activeValue.runId.startsWith("field_recover_v1_"))) return null;
      if (activeValue.fieldContext != null && (!fieldContext || (fieldContext.masteryChallenge && activeValue.missionId !== 'field-relay-hold') || (fieldContext.veteranChallenge && activeValue.missionId !== 'field-relay-recovery'))) return null;
      const contract = parseRunRulesContract(activeValue.rulesContract);
      if (contract && (contract.missionId !== activeValue.missionId ||
          (contract.missionRevision === 2 && isSurviveMission(contract.missionId) && fieldContext?.reportVersion !== 3))) return null;
      activeMissionRun = { runId: activeValue.runId, missionId: activeValue.missionId, squadIds, ...(parseAuthority(activeValue.authority,activeValue.runId,activeValue.missionId)?{authority:parseAuthority(activeValue.authority,activeValue.runId,activeValue.missionId)}:{}), ...(contract ? { rulesContract: contract } : {}), tacticalProfile: parseTacticalProfile(activeValue.tacticalProfile), packMastery: parsePackMastery(activeValue.packMastery), ...(activeValue.playerGrowth != null ? { playerGrowth: requireRunGrowth(activeValue.playerGrowth) } : {}), ...(activeValue.skillSpecializationsV1!==undefined?{skillSpecializationsV1:parseFrozenPermanentSkills(activeValue.skillSpecializationsV1)}:{}), ...(Object.prototype.hasOwnProperty.call(activeValue, "combatProfileV2") ? { combatProfileV2: parseCombatProfileV2(activeValue.combatProfileV2) } : {}), ...parseMissionCombatProfileV3(activeValue, contract), ...(fieldContext ? { fieldContext } : {}), ...(parseCampaignContext(activeValue.campaignContext) ? { campaignContext: parseCampaignContext(activeValue.campaignContext)! } : {}), ...(parseChapterContext(activeValue.chapterContext) ? {chapterContext:parseChapterContext(activeValue.chapterContext)} : {}), ...(parseChapterIntel(activeValue.chapterIntel, activeValue.missionId as string) ? {chapterIntel:parseChapterIntel(activeValue.chapterIntel, activeValue.missionId as string)} : {}) };
    }
    parsed[operationId] = {
      status: value.status,
      missions,
      activeMissionRun,
      ...(parseCampaignResult(value.lastResult)?{lastResult:parseCampaignResult(value.lastResult)!}:{}),
      lastCompletedMissionRunId:
        typeof value.lastCompletedMissionRunId === "string" && value.lastCompletedMissionRunId
          ? value.lastCompletedMissionRunId
          : null,
    };
  }
  return parsed;
}

export async function request(path: string, body: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  const post = apiPost();
  if (!post) throw new FoundationProgressionError("progression_unavailable");
  let raw: unknown;
  try {
    raw = await post(path, body);
  } catch (error) {
    // apiPostRaw wraps non-2xx responses as { status, data: responseBody }.
    const failure = error && typeof error === "object" ? (error as Record<string, unknown>) : {};
    const response = failure.data && typeof failure.data === "object" && !Array.isArray(failure.data)
      ? failure.data as Record<string, unknown> : failure;
    const details = response.details && typeof response.details === "object" && !Array.isArray(response.details)
      ? response.details as Record<string, unknown> : null;
    const rawCode = typeof response.code === "string" ? response.code : "";
    const status = Number(failure.status);
    const code = /^[a-z][a-z0-9_]{0,63}$/i.test(rawCode) ? rawCode
      : Number.isInteger(status) && status >= 400 && status <= 599 ? `http_${status}` : "progression_request_failed";
    throw new FoundationProgressionError(code, parseState(details?.state));
  }
  if (!raw || typeof raw !== "object") throw new FoundationProgressionError("invalid_progression_response");
  const response = raw as Record<string, unknown>;
  const details = response.details as Record<string, unknown> | undefined;
  if (response.ok !== true) {
    throw new FoundationProgressionError(String(response.code || "progression_request_failed"), parseState(details?.state));
  }
  return response;
}

function responseState(response: Record<string, unknown>): FoundationProgressionState {
  const state = parseState(response.data);
  if (!state) throw new FoundationProgressionError("invalid_progression_response");
  return state;
}

export async function abandonLegacyChapterRun(requestId: string, expectedRevision: number, runId: string): Promise<FoundationProgressionState> {
  const reply = await request("/webapp/tactical-foundation/chapter/mission/abandon", { requestId, expectedRevision, runId });
  const state = responseState(reply);
  if (reply.abandoned !== true || reply.runId !== runId || state.revision <= expectedRevision ||
      !state.tacticalChapter || state.tacticalChapter.activeRunId === runId || state.chapterActiveMission?.runId === runId) {
    throw new FoundationProgressionError("invalid_progression_response");
  }
  return state;
}

export async function loadFoundationProgression(): Promise<FoundationProgressionState> {
  return responseState(await request("/webapp/tactical-foundation/state",{tacticalArenaVersion:1}));
}

export async function requestLastHowl(path: "state" | "start" | "command", body: Record<string, unknown>): Promise<LastHowlView> {
  const response = await request("/webapp/tactical-foundation/last-howl/" + path, body);
  const view = response.lastHowl as LastHowlView | undefined;
  if (!view || view.mode !== "last_howl" || typeof view.runId !== "string" ||
      (view.status === "ACTIVE" && (typeof view.token !== "string" || view.battle?.outcome !== "ongoing")) ||
      !["ACTIVE", "ABANDONED", "DEFEATED"].includes(view.status) || !Array.isArray(view.battle?.units)) {
    throw new FoundationProgressionError("invalid_last_howl_response");
  }
  return view;
}

export async function startFoundationRun(
  requestId: string,
  expectedRevision: number,
  rulesetVersion?: string,
): Promise<FoundationProgressionState> {
  return responseState(await request("/webapp/tactical-foundation/start", { requestId, expectedRevision, ...(rulesetVersion ? { rulesetVersion } : {}) }));
}

export async function continueFoundationRun(
  requestId: string,
  expectedRevision: number,
  runId: string,
  rulesetVersion?: string,
): Promise<FoundationProgressionState> {
  return responseState(
    await request("/webapp/tactical-foundation/continue", { requestId, expectedRevision, runId, ...(rulesetVersion ? { rulesetVersion } : {}) }),
  );
}

export type ChapterResult = {version:1;chapterId:"edge-relay";runId:string;missionId:string;
 victory:boolean;stageRecorded:number;chapterComplete:boolean;combatProof:"CLIENT_REPORT_ONLY"};

export async function chooseTacticalDoctrine(requestId:string,expectedRevision:number,doctrine:"RECON"):Promise<FoundationProgressionState>{
  return responseState(await request("/webapp/tactical-foundation/chapter/choose",
    {requestId,expectedRevision,doctrine}));
}

export async function startOperationMission(
  requestId: string,
  expectedRevision: number,
  missionId: string,
  squadIds?: string[],
  fieldOptions?: { replayChallenge?: "carrier-jam-v1"; fieldContractsVersion?: 1; cycleId: number; approach: DeploymentApproach; reportVersion?: number; directiveTier?: DirectiveTier; masteryChallenge?: typeof MASTERY_CHALLENGE; veteranChallenge?: "pack-extraction-v1"; lockdownPlan?: import("../data/fieldOps").LockdownPlan },
  rulesetVersion?: string,
  chapterMode = false,
  chapterIntelVersion?: 1,
  masteryVersion?: 2,
  missionRevision?: 2,
  campaignReplay?: import('./campaignReplay').ReplayPick,
  evergreenClient: boolean|3|4 = false,
  specializationProtocol:boolean|1|2=false,
): Promise<{ state: FoundationProgressionState; run: OperationMissionRun; campaignReplay?: unknown }> {
  const response = await request(chapterMode ? "/webapp/tactical-foundation/chapter/mission/start" : "/webapp/tactical-foundation/mission/start",
    { requestId, expectedRevision, missionId, ...(specializationProtocol?{skillSpecializationsVersion:specializationProtocol===2?2:1}:{}), ...(!chapterMode && campaignReplay ? {campaignReplay} : {}), ...(missionRevision ? {missionRevision} : {}), ...(masteryVersion ? {masteryVersion} : {}), ...(squadIds ? { squadIds } : {}),
      ...(fieldOptions ? { fieldOptions } : {}), ...(rulesetVersion ? { rulesetVersion } : {}),
      ...(!chapterMode && chapterIntelVersion ? {chapterIntelVersion} : {}),
      ...(!chapterMode && ONLINE_OBJECTIVE[missionId] ? {recoverAuthorityVersion: 1, ...(campaignReplay ? {} : {coreGameplayVersion: evergreenClient===4?4:evergreenClient===3?3:evergreenClient?2:1})} : {}) });
  const run = response.run;
  if (!run || typeof run !== "object") throw new FoundationProgressionError("invalid_progression_response");
  const value = run as Record<string, unknown>;
  if (typeof value.runId !== "string" || !value.runId || value.missionId !== missionId) {
    throw new FoundationProgressionError("invalid_progression_response");
  }
  const responseSquadIds = Array.isArray(value.squadIds) && value.squadIds.every((id) => typeof id === "string")
    ? value.squadIds as string[]
    : [];
  const fieldContext = parseFieldContext(value.fieldContext);
  if (value.fieldContext != null && (!fieldContext || (fieldContext.masteryChallenge && missionId !== 'field-relay-hold') || (fieldContext.veteranChallenge && missionId !== 'field-relay-recovery'))) throw new FoundationProgressionError("invalid_progression_response");
  if (fieldContext?.replayChallenge !== fieldOptions?.replayChallenge ||
      (fieldContext?.replayChallenge && (missionId !== "field-relay-recovery" || !value.runId.startsWith("field_recover_v1_"))))
    throw new FoundationProgressionError("invalid_progression_response");
  if (fieldOptions?.veteranChallenge && fieldContext?.veteranChallenge !== fieldOptions.veteranChallenge) throw new FoundationProgressionError("invalid_progression_response");
  if (fieldOptions?.lockdownPlan && fieldContext?.lockdownPlan !== fieldOptions.lockdownPlan) throw new FoundationProgressionError("invalid_progression_response");
  if (fieldOptions?.masteryChallenge && fieldContext?.masteryChallenge !== fieldOptions.masteryChallenge) throw new FoundationProgressionError("invalid_progression_response");
  const rulesContract = parseRunRulesContract(value.rulesContract);
  if (rulesContract && (rulesContract.missionId !== missionId ||
      (rulesContract.missionRevision === 2 && isSurviveMission(missionId) && fieldContext?.reportVersion !== 3))) {
    throw new FoundationProgressionError("invalid_run_rules_contract");
  }
  return { state: responseState(response), campaignReplay:response.campaignReplay, run: { started:value.started===true, runId: value.runId, missionId: value.missionId, squadIds: responseSquadIds, ...(parseAuthority(value.authority,value.runId,value.missionId)?{authority:parseAuthority(value.authority,value.runId,value.missionId)}:{}), ...(rulesContract ? { rulesContract: rulesContract } : {}), tacticalProfile: parseTacticalProfile(value.tacticalProfile), packMastery: parsePackMastery(value.packMastery), ...(value.playerGrowth != null ? { playerGrowth: requireRunGrowth(value.playerGrowth) } : {}), ...(value.skillSpecializationsV1!==undefined?{skillSpecializationsV1:parseFrozenPermanentSkills(value.skillSpecializationsV1)}:{}), ...(Object.prototype.hasOwnProperty.call(value, "combatProfileV2") ? { combatProfileV2: parseCombatProfileV2(value.combatProfileV2) } : {}), ...parseMissionCombatProfileV3(value, rulesContract), ...(fieldContext ? { fieldContext } : {}), ...(parseCampaignContext(value.campaignContext) ? { campaignContext: parseCampaignContext(value.campaignContext)! } : {}), ...(parseChapterContext(value.chapterContext) ? { chapterContext: parseChapterContext(value.chapterContext) } : {}), ...(parseChapterIntel(value.chapterIntel,value.missionId as string) ? {chapterIntel:parseChapterIntel(value.chapterIntel,value.missionId as string)} : {}) } };
}

export function isRecoverAuthorityRun(runId: string | null | undefined): boolean {
  return typeof runId === "string" && (!!campaignObjective(runId) || runId.startsWith("field_recover_v1_") || runId.startsWith("field_verified_v1_") || runId.startsWith("mission_verified_v1_") || runId.startsWith(COUNTERSTRIKE_PREFIX));
}

async function recoverRequest(path: "state" | "command", runId: string, body: Record<string, unknown>, objectiveHint?: string,specializationProtocol:boolean|1|2=false) {
  const isCounterstrike=runId.startsWith(COUNTERSTRIKE_PREFIX);
  const expectedObjective = campaignObjective(runId) || (isCounterstrike ? "HOLD" : runId.startsWith("field_verified_v1_") ? "INTERCEPT" : runId.startsWith("mission_verified_v1_") ? "BOSS" : runId.startsWith("field_recover_v1_") ? "RECOVER" : (objectiveHint && ["RECOVER", "INTERCEPT", "BOSS", "HOLD", "SURVIVE"].includes(objectiveHint) ? objectiveHint : undefined));
  // Legacy accepted VNext Intercept/Commander run IDs are not self-describing.
  // Require the caller's accepted mission/saved server view; never infer proof from the local battle.
  if (!expectedObjective) throw new FoundationProgressionError("invalid_progression_response");
  const response = await request("/webapp/tactical-foundation/"+(isCounterstrike?"counterstrike":"recover")+"/"+path, { runId, ...body, ...(specializationProtocol?{skillSpecializationsVersion:specializationProtocol===2?2:1}:{}) });
  const view = response.recover as RecoverView | undefined;
  if (view?.runId !== runId || !Number.isSafeInteger(view.revision) || typeof view.token !== "string" ||
      !view.battle || (view.battle.objective?.type || (view.battle.objective===null?"ELIMINATE":undefined)) !== expectedObjective || !Array.isArray(view.battle.units) || !Array.isArray(view.threats)) {
    throw new FoundationProgressionError("invalid_progression_response");
  }
  return view;
}

export async function startCounterstrike(requestId:string,expectedRevision:number,squadIds:string[],specializationProtocol:boolean|1|2=false) {
  const response=await request("/webapp/tactical-foundation/counterstrike/start",{requestId,expectedRevision,squadIds,...(specializationProtocol?{skillSpecializationsVersion:specializationProtocol===2?2:1}:{})});
  const view=response.recover as RecoverView;
  if(!view || !view.runId.startsWith(COUNTERSTRIKE_PREFIX) || view.battle?.objective?.type!=="HOLD" ||
    !Number.isSafeInteger(view.revision) || typeof view.token!=="string" || !Array.isArray(view.threats) ||
    !Array.isArray(view.counterstrike?.radio))throw new FoundationProgressionError("invalid_progression_response");
  return {state:responseState(response),view};
}

export function loadRecoverBattle(runId: string, missionId?: string,specializationProtocol:boolean|1|2=false) {
  return recoverRequest("state", runId, {}, missionId ? ONLINE_OBJECTIVE[missionId] : undefined,specializationProtocol);
}

export async function sendRecoverCommand(view: RecoverView, command: RecoverCommand,specializationProtocol:boolean|1|2=false) {
  const next = await recoverRequest("command", view.runId, { ...(view.runId.startsWith(COUNTERSTRIKE_PREFIX)?{requestId:createFoundationRequestId("counterstrike-command")} : {}), expectedRevision: view.revision, token: view.token, command }, view.battle.objective?.type,specializationProtocol);
  if (next.revision !== view.revision + 1 || !Array.isArray(next.frames)) {
    throw new FoundationProgressionError("invalid_progression_response");
  }
  return next;
}

export async function continueOperationMission(
  requestId: string,
  expectedRevision: number,
  runId: string,
  routingTraceAcquired = false,
  fieldReport?: FieldReport,
  campaignReport?: CampaignReport,
  rulesetVersion?: string,
  chapterMode = false,
  verifiedOnlineTransport = false,
): Promise<{ state: FoundationProgressionState; firstClear: boolean; fieldResult: FieldResult | null; fieldMilestone: FieldLegacyMilestone | null; campaignResult: CampaignResult | null; chapterResult: ChapterResult | null; lootAndHonors?: unknown; idempotent?: boolean }> {
  const result = !chapterMode && (isRecoverAuthorityRun(runId) || verifiedOnlineTransport) ? {} : {
    completionIntent: campaignReport ? campaignReport.victory : fieldReport ? fieldReport.victory : true,
    routingTraceAcquired, ...(fieldReport ? { fieldReport } : {}), ...(campaignReport ? { campaignReport } : {}),
  };
  const response = await request(chapterMode ? "/webapp/tactical-foundation/chapter/mission/continue" : "/webapp/tactical-foundation/mission/continue", { requestId, expectedRevision, runId, ...result, ...(rulesetVersion ? { rulesetVersion } : {}) });
  const rawChapter = response.chapterResult as Record<string,unknown> | undefined;
  const chapterResult:ChapterResult|null = rawChapter?.version===1 && rawChapter.chapterId==="edge-relay" &&
    typeof rawChapter.runId==="string" && typeof rawChapter.missionId==="string" &&
    typeof rawChapter.victory==="boolean" && Number.isInteger(rawChapter.stageRecorded) &&
    typeof rawChapter.chapterComplete==="boolean" && rawChapter.combatProof==="CLIENT_REPORT_ONLY"
      ? {version:1,chapterId:"edge-relay",runId:rawChapter.runId,missionId:rawChapter.missionId,
         victory:rawChapter.victory,stageRecorded:Number(rawChapter.stageRecorded),
         chapterComplete:rawChapter.chapterComplete,combatProof:"CLIENT_REPORT_ONLY"}:null;
  if(chapterMode && !chapterResult)throw new FoundationProgressionError("invalid_chapter_receipt");
  const fieldResult=parseFieldResult(response.fieldResult);
  const fieldMilestone=fieldResult ? parseFieldLegacyMilestone(response.rewardMilestone,fieldResult.runId,fieldResult.missionId,fieldResult.victory) : null;
  return { state: responseState(response), firstClear: response.firstClear === true,
    fieldResult, fieldMilestone,
    campaignResult: parseCampaignResult(response.campaignResult), chapterResult,
    ...(response.idempotent === true ? {idempotent:true} : {}),
    ...(response.lootAndHonors != null ? {lootAndHonors:response.lootAndHonors} : {}) };
}

/** Trial starts and settlements use separate endpoints; never route through Field Ops receipts. */
export async function startSignalTrial(
  requestId: string, expectedRevision: number, level: number, squadIds: string[], trialRevision: SignalTrialRevision = 1,
): Promise<{ state: FoundationProgressionState; run: SignalTrialRun; started: boolean }> {
  const response = await request("/webapp/tactical-foundation/trial/start", {
    requestId, expectedRevision, level, trialRevision, squadIds, rulesetVersion: SIGNAL_TRIAL_RULESET,
  });
  const rawRun = response.run;
  const run = parseSignalTrialRun(rawRun);
  const raw = rawRun as Record<string, unknown> | null;
  const state = responseState(response);
  if (!run || run.level !== level || run.trialRevision !== trialRevision || run.squadIds.join(",") !== squadIds.join(",") ||
    run.rulesContract.missionId !== "field-relay-hold" ||
    state.signalTrials?.activeRun?.runId !== run.runId) throw new FoundationProgressionError("invalid_trial_start_response");
  return { state, run, started: raw?.started === true };
}
export async function continueSignalTrial(
  requestId: string, expectedRevision: number, runId: string,
  trialReport: { trialLevel: number; trialRevision: SignalTrialRevision; victory: boolean; objectiveComplete: boolean;
    turns: number; squadStanding: number; squadDeployed: number; failureReason?: "DEADLINE" },
): Promise<{ state: FoundationProgressionState; trialResult: SignalTrialResult }> {
  const response = await request("/webapp/tactical-foundation/trial/continue", {
    requestId, expectedRevision, runId, completionIntent: trialReport.victory,
    trialReport, rulesetVersion: SIGNAL_TRIAL_RULESET,
  });
  const result = parseSignalTrialResult(response.trialResult);
  const state = responseState(response);
  if (!result || result.runId !== runId || state.signalTrials?.lastResult?.runId !== runId)
    throw new FoundationProgressionError("invalid_trial_result_receipt");
  return { state, trialResult: result };
}

export async function saveFieldRend(requestId: string, expectedRevision: number, choice: FieldRend): Promise<FoundationProgressionState> {
  return responseState(await request("/webapp/tactical-foundation/field-rend", { requestId, expectedRevision, choice }));
}

export async function saveKodaSidegrade(requestId: string, expectedRevision: number, kodaSidegrade: KodaSidegrade): Promise<FoundationProgressionState> {
  return saveTeammateSidegrade(requestId, expectedRevision, "koda", kodaSidegrade);
}

export async function saveTeammateSidegrade(requestId: string, expectedRevision: number, teammate: "koda" | "shadow", choice: KodaSidegrade | ShadowSidegrade): Promise<FoundationProgressionState> {
  return responseState(await request(`/webapp/tactical-foundation/${teammate}-sidegrade`, { requestId, expectedRevision, [`${teammate}Sidegrade`]: choice }));
}

export async function upgradePlayerGrowth(
  requestId: string, expectedRevision: number, heroId: "alpha" | "ally-02" | "ally-03",
  discipline: string, skillId: string, rank: 1 | 2,
): Promise<FoundationProgressionState> {
  return responseState(await request("/webapp/tactical-foundation/growth/upgrade",
    { requestId, expectedRevision, heroId, discipline, skillId, rank }));
}
export async function respecPlayerGrowth(
  requestId: string, expectedRevision: number, heroId: "alpha" | "ally-02" | "ally-03",
): Promise<FoundationProgressionState> {
  return responseState(await request("/webapp/tactical-foundation/growth/respec",
    { requestId, expectedRevision, heroId }));
}

export async function saveLungeDoctrine(requestId: string, expectedRevision: number, choice: LungeDoctrine): Promise<FoundationProgressionState> {
  return responseState(await request("/webapp/tactical-foundation/growth/lunge-doctrine",
    { requestId, expectedRevision, choice }));
}

export async function savePackMastery(requestId: string, expectedRevision: number, unitId: string, choice: import("../data/packMastery").MasteryChoice): Promise<FoundationProgressionState> {
  return responseState(await request("/webapp/tactical-foundation/pack-mastery", { requestId, expectedRevision, unitId, choice }));
}

export function createFoundationRequestId(prefix: "start" | "continue" | "mission-start" | "mission-continue" | "chapter-choose" | "chapter-start" | "chapter-continue" | "chapter-abandon" | "koda-sidegrade" | "shadow-sidegrade" | "pack-mastery" | "growth-upgrade" | "growth-respec" | "lunge-doctrine" | "field-rend" | "skill-specialization"): string {
  const random = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : String(Date.now()) + "-" + Math.random().toString(36).slice(2);
  return "tops-foundation-" + prefix + "-" + random;
}
