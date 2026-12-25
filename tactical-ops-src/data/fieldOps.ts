import type { BattleState, Cell } from "../combat/types";
import type { MasteryChange } from "./packMastery";

export type LockdownPlan = "anchor" | "crosslink";
export const LOCKDOWN_PLANS = {
  anchor: { name: "ANCHOR", benefit: "One relay tile; keep your defensive formation.", cost: "Healing and allied support recharge 1 personal turn slower.", priority: "Occupy the center tile and clear adjacent enemies immediately." },
  crosslink: { name: "CROSSLINK", benefit: "Normal healing and allied support recharge.", cost: "Occupy three different relay tiles in sequence at round changes; a missed checkpoint resets the sequence.", priority: "Start north, rotate east, then south. Clear the next relay before moving the holder." },
} as const;
export type DeploymentApproach = "standard" | "south";
export type DirectiveTier = "standard" | "advanced";
export type DirectiveSet = "pursuit" | "attrition";
export const MASTERY_CHALLENGE = "relay-lockdown-v1" as const;
export interface FirstLockdownClear { runId: string; cycleId: number; recordedAt: number }
export function parseFirstLockdownClear(raw: unknown): FirstLockdownClear | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const x = raw as FirstLockdownClear;
  return Object.keys(x).length === 3 && typeof x.runId === "string" && x.runId.startsWith("field_") &&
    x.runId.length > 6 && x.runId.length <= 128 && Number.isSafeInteger(x.cycleId) &&
    Number.isSafeInteger(x.recordedAt) && x.recordedAt >= 0 ? {runId:x.runId,cycleId:x.cycleId,recordedAt:x.recordedAt} : null;
}
export interface MasteryPath {
  version: 1;
  accomplishment: { missionId: "field-relay-hold" | "field-isolated-hold"; evidence: "SERVER_ADVANCED_HOLD" } | null;
  unlockedChallenge: typeof MASTERY_CHALLENGE | null;
  firstLockdownClear?: FirstLockdownClear | null;
}
export interface FieldContext {
  replayChallenge?: "carrier-jam-v1";
  fieldContractsVersion?: 1;
  fieldRend?: import("./fieldContracts").FieldRend;
  progressionVersion?: 2;
  veteranChallenge?: "pack-extraction-v1";
  lockdownPlan?: LockdownPlan;
  masteryChallenge?: typeof MASTERY_CHALLENGE;
  cycleId: number;
  pressure: number;
  approach: DeploymentApproach;
  reportVersion: number;
  directiveTier?: DirectiveTier;
  directiveSet?: DirectiveSet;
}
export interface MissionChallenge {
  type: "TURN_LIMIT" | "NO_HEALING" | "SQUAD";
  label: string;
  limit?: number;
  required?: string[];
}
export interface FieldReport {
  recoveryRoute?: "paired" | "carrier-down";
  fieldContractsVersion?: 1;
  veteranChallenge?: "pack-extraction-v1";
  lockdownPlan?: LockdownPlan;
  masteryChallenge?: typeof MASTERY_CHALLENGE;
  failureReason?: "TARGET_ESCAPED" | "DEADLINE";
  victory: boolean;
  objectiveComplete: boolean;
  turns: number;
  healingActions: number;
  squadStanding: number;
  squadDeployed: number;
}
export interface FieldResult {
  recoveryRoute?: "paired" | "carrier-down";
  replayChallenge?: "carrier-jam-v1";
  contractAward?: import("./fieldContracts").FieldContractAward;
  veteranChallenge?: "pack-extraction-v1";
  veteranCareer?: import("./veteran").VeteranDelta;
  lockdownPlan?: LockdownPlan;
  lockdownFirstClear?: boolean;
  firstLockdownClear?: FirstLockdownClear | null;
  masteryChallenge?: typeof MASTERY_CHALLENGE;
  masteryUnlocked?: boolean;
  directiveTier?: DirectiveTier;
  directiveSet?: DirectiveSet;
  advancedFirstClear?: boolean;
  advancedUnlocked?: boolean;
  failureReason?: "TARGET_ESCAPED" | "DEADLINE";
  masteryChanges?: MasteryChange[];
  commanderFrameworkDelta?: import("./fieldMastery").FrameworkDelta;
  runId: string;
  missionId: string;
  victory: boolean;
  /** Optional future backend confirmation; never produced by the client. */
  lootAndHonors?: unknown;
  cycleId: number;
  challengeSuccess: boolean;
  challengeBonus: number;
  progressEarned: number;
  clearProgressEarned?: number;
  firstCycleSecure?: boolean;
  firstCycleChallenge?: boolean;
  firstCycleAdvanced?: boolean;
  frontJustSecured?: boolean;
  progressBefore: number;
  progressAfter: number;
  rankBefore: number;
  rankAfter: number;
  pressureBefore: number;
  pressureAfter: number;
  regionalApplied: boolean;
  unlockedApproaches: DeploymentApproach[];
  legacyReport: boolean;
  recordedAt: number;
  /** False when an older receipt omitted character reward amounts. */
  rewardAmountsAvailable?: boolean;
  xpGranted: number;
  bonesGranted: number;
  firstUpgradeScrapGranted?: 8;
  /** Existing lifetime first-clear award as confirmed by the matching settlement. Older receipts omit it. */
  atlasPointsGranted?: 0 | 1;
}

export const DEPLOYMENT_APPROACHES: Record<DeploymentApproach, { name: string; copy: string; cells: Cell[] }> = {
  standard: { name: "STANDARD APPROACH", copy: "Spread across the west edge. Cover the north and center.", cells: [{ c: 1, r: 2 }, { c: 1, r: 0 }, { c: 0, r: 3 }] },
  south: { name: "SOUTH APPROACH", copy: "Group along the south edge. A different route; the north starts exposed. Same squad and stats.", cells: [{ c: 0, r: 4 }, { c: 2, r: 4 }, { c: 0, r: 2 }] },
};

export function pressureLabel(value: number): string {
  return value >= 2 ? "HIGH" : value === 1 ? "REDUCED" : "CLEAR";
}
export function pressureEffect(value: number): string {
  return value >= 2 ? "Reinforcements arrive on their scheduled round." : "Reinforcements arrive 1 round later in relevant Field Ops.";
}
export function fieldReport(battle: BattleState): FieldReport | null {
  if (!battle.results || battle.outcome === "ongoing") return null;
  const { victory, turns, squadStanding, squadDeployed } = battle.results;
  return { victory, turns, squadStanding, squadDeployed, objectiveComplete: battle.results.objectiveComplete === true, healingActions: battle.healingActions || 0, ...(battle.failureReason ? { failureReason: battle.failureReason } : {}) };
}

export function directiveSetLabel(value?: DirectiveSet): string { return value === "attrition" ? "ATTRITION" : "PURSUIT"; }
export function fieldFailureCopy(reason?: string, objective?: string): string {
  return reason === "TARGET_ESCAPED" ? "The signal courier reached its exit." : reason === "DEADLINE" ? "The completion window closed." : objective === "SURVIVE" ? "A squad member fell. The full squad must survive." : "The squad was defeated.";
}

/** Preview only; the server resolves and awards challenges from the run's report. */
export function challengePassed(challenge: MissionChallenge, report: FieldReport, squadIds: string[]): boolean {
  if (!report.victory) return false;
  if (challenge.type === "TURN_LIMIT") return report.turns <= (challenge.limit || 0);
  if (challenge.type === "NO_HEALING") return report.healingActions === 0;
  return (challenge.required || []).every((id) => id === "PET" ? squadIds.some((unit) => unit.startsWith("pet:")) : squadIds.includes(id));
}

export function rotationTime(timestamp: number): string {
  return new Date(timestamp * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC";
}
