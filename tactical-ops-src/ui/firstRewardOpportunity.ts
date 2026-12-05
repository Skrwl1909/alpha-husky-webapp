import type { FoundationProgressionState } from "../host/foundationProgression";
import { authoritySupported, unresolvedOperation } from "../host/operationAuthority";
import { firstUpgradeSupplyGoal, type PurposeAction } from "./returnPurpose";

const BREACH = "broken-signal-breach";

type RewardOpportunity = {
  primary: PurposeAction;
  breach: PurposeAction | null;
  breachAtlas: boolean;
};

/** Read-only fresh Foundation handoff. Never gate or resolve a mission on the client. */
export function firstRewardOpportunity(state: FoundationProgressionState | null): RewardOpportunity | null {
  if (state?.completed !== true || state.foundationStage !== "completed" ||
      state.operations?.["broken-signal"]?.missions[BREACH] !== "available" ||
      state.campaignC1Preview?.activeRunId || unresolvedOperation(state)) return null;
  const supply = firstUpgradeSupplyGoal(state.fieldOps);
  const eligibleSupply = supply && authoritySupported(state, supply.missionId) ? supply : null;
  const breachAtlas = Boolean(state.playerGrowth && !state.playerGrowth.claimedFirstClears.includes(BREACH));
  const breach: PurposeAction | null = authoritySupported(state, BREACH) ? {
    missionId: BREACH,
    title: "FIRST CAMPAIGN MISSION",
    reason: "Win the first campaign mission to open Recover Signal. Only a server-confirmed first clear earns rewards.",
    tier: "standard",
    resume: false,
  } : null;
  const primary = eligibleSupply || breach;
  return primary ? { primary, breach, breachAtlas } : null;
}
