/** Server transport and settlement contracts; a local victory is never proof. */
export interface RunAuthority {
  version: 1; runId: string; missionId: string; transport: "recover";
  objectiveType: "ELIMINATE" | "RECOVER" | "INTERCEPT" | "BOSS" | "HOLD" | "SURVIVE";
  rewardMode: "base" | "loot-honors-v1" | "practice";
}
export const CAMPAIGN_ONLINE_OBJECTIVE: Record<string, RunAuthority["objectiveType"]> = {
  "broken-signal-breach":"ELIMINATE", "broken-signal-recover":"RECOVER",
  "dead-relay-courier":"INTERCEPT", "dead-relay-hold":"HOLD", "dead-relay-guardian":"BOSS",
};
export function campaignObjective(runId: string | null | undefined) {
  if (typeof runId !== "string") return undefined;
  return Object.entries(CAMPAIGN_ONLINE_OBJECTIVE).find(([mid]) =>
    new RegExp("^campaign_verified_v1_"+mid.replaceAll("-","_")+"_[a-f0-9]{32}$").test(runId))?.[1];
}
export const ONLINE_OBJECTIVE: Record<string, RunAuthority["objectiveType"]> = {
  ...CAMPAIGN_ONLINE_OBJECTIVE,
  "field-relay-recovery":"RECOVER", "field-relay-intercept":"INTERCEPT", "broken-signal-commander":"BOSS",
  "field-relay-hold":"HOLD", "field-isolated-hold":"HOLD", "field-squad-survival":"SURVIVE", "field-rearguard":"SURVIVE",
};
export function parseAuthority(raw: unknown, runId: string, missionId: string): RunAuthority | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const value=raw as RunAuthority;
  return value.version===1 && value.transport==="recover" && value.runId===runId && value.missionId===missionId &&
    value.objectiveType===ONLINE_OBJECTIVE[missionId] && ["base","loot-honors-v1","practice"].includes(value.rewardMode) ? {...value}:undefined;
}
export function confirmedFieldReceipt(state: any, runId: string, missionId: string) {
  const field=state?.fieldOps, result=field?.lastResult;
  if (field?.activeMissionRun?.runId===runId || field?.lastCompletedMissionRunId!==runId || result?.runId!==runId || result?.missionId!==missionId ||
      result.rewardAmountsAvailable===false || !Number.isSafeInteger(result.xpGranted) || result.xpGranted<0 || !Number.isSafeInteger(result.bonesGranted) || result.bonesGranted<0) return null;
  const receipt=result.settlementReceipt;
  if (receipt && (receipt.version!==1 || receipt.status!=="CONFIRMED" || receipt.runId!==runId || receipt.missionId!==missionId || typeof receipt.receiptId!=="string")) return null;
  // New generic Field Ops require a durable server receipt. Preserve genuine
  // historical Recovery/Intercept results from before the generic receipt.
  if (!receipt && !["field-relay-recovery","field-relay-intercept"].includes(missionId)) return null;
  return result;
}
export function unresolvedOperation(state: any, requestedMission?: string) {
  const runs=[state?.fieldOps?.activeMissionRun,...Object.values(state?.operations||{}).map((op:any)=>op.activeMissionRun),state?.chapterActiveMission,state?.signalTrials?.activeRun,
    state?.counterstrike?.activeRunId ? {runId:state.counterstrike.activeRunId,missionId:"counterstrike-false-relay"}:null,
    state?.lastHowl?.status==="ACTIVE" ? {runId:state.lastHowl.runId,missionId:"last-howl"}:null];
  const requested=runs.find(run=>run?.missionId===requestedMission);
  return requested || runs.find(run=>run?.runId) || null;
}
/** Shared by the Carrier Jam entry, result rematch, and brief admission. */
export function canOpenCarrierJam(state: Parameters<typeof unresolvedOperation>[0]) {
  return state?.vnextStartAvailable === true && state.fieldOps?.carrierJamAvailable === true &&
    !state.fieldOps.activeMissionRun && !unresolvedOperation(state, "field-relay-recovery");
}
export function authoritySupported(state: any, missionId: string) {
  return state?.operationAuthority?.version===1 && state.operationAuthority.missionIds.includes(missionId) ||
    !!state?.vnextStartAvailable && ["field-relay-recovery","field-relay-intercept","broken-signal-commander"].includes(missionId);
}
export function settlementGuidance(code: string) {
  if (["mission_run_active","trial_run_active","tactical_ruleset_mismatch"].includes(code)) return "An accepted operation is unresolved. Resume it and record its server result before deploying another mission.";
  if (code === "tactical_authority_unavailable") return "Online combat is unavailable for this mission (tactical_authority_unavailable). Refresh the War Table and resume any accepted encounter.";
  if (code === "victory_authority_required") return "The server has not confirmed this result (victory_authority_required). Resume the accepted encounter; local victories cannot be rewarded.";
  if (code === "specialization_wave2_unavailable") return "Wave II is paused. Restore Base in the affected loadout slot before deployment; your unlocked skills are retained.";
  if (code === "specialization_uncertified_cohort") return "This operation variant still uses its original skill rules. Restore Base in your Loadout before starting it; your unlocked skills stay owned.";
  if (code === "tactical_client_upgrade_required") return "A newer combat client is required (tactical_client_upgrade_required). Reopen the updated game and resume the accepted encounter.";
  if (["run_not_active","run_already_committed"].includes(code)) return "Reload canonical operation state and its recorded receipt. Start a fresh deployment after the prior result is confirmed.";
  const safeCode=/^[a-z][a-z0-9_]{0,63}$/.test(code)?code:"request_failed";
  return `Result not confirmed (${safeCode}). Refresh state or retry the same accepted run before deploying again.`;
}
