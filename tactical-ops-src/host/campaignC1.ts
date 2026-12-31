import type { MissionDef } from "../data/operations";
import { request, FoundationProgressionError } from "./foundationProgression";
import type { RecoverCommand, RecoverView } from "../combat/recoverAuthority";

export const COLD_ID = "silent-route-cold-approach";
// Display-only: accepted C1 commands are never routed through legacy mission starts.
export const COLD_APPROACH_DISPLAY: MissionDef = {
  missionId: "silent-route-cold-approach", operationId: "silent-route", name: "COLD APPROACH",
  battlefield: "dead-relay", objectiveType:"ELIMINATE", squadCap:3, executable:false,
  briefCopy:"Eliminate the patrol to secure the approach.",
  resultsCopy:"Approach secured. Inspect the recovered record at the War Table."
};
export const RECORD_ID = "silent-route-unverified-record";
const DEAD_AIR = "silent-route-dead-air";
const BEATS = [COLD_ID, RECORD_ID, DEAD_AIR, "silent-route-signed-report"];
export const isColdRun = (id: unknown): id is string => typeof id === "string" && /^campaign_c1_cold_[0-9a-f]{32}$/.test(id);
export type Plan = "direct-approach" | "staged-approach";
export interface C1Preview {
  progressionRevision: number;
  revision: number;
  enabled: boolean;
  opened: boolean;
  eligible: boolean;
  completed: number;
  workerAvailable: boolean;
  startAvailable: boolean;
  recordAvailable: boolean;
  resumeRunId: string | null;
}
export interface C1Receipt {
  requestId: string;
  action: "COLD_START" | "COLD_CLEAR" | "COLD_DEFEAT" | "COLD_ABANDON" | "ACK_RECORD";
  runId: string;
  progressionRevision: number;
  campaignRevision: number;
  outcome: string;
  rewardPolicy: "NONE";
}
const fail = (): never => { throw new FoundationProgressionError("invalid_campaign_response"); };
const obj = (v: unknown): Record<string, any> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, any> : fail();
const nat = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const bool = (v: unknown): v is boolean => typeof v === "boolean";
const previewPath = "/webapp/tactical-foundation/campaign/preview/";
const coldPath = "/webapp/tactical-foundation/campaign/cold/";
const post = (path: string, body: Record<string, unknown> = {}) => request(path, {campaignVersion: 1, ...body});

function parsePreview(raw: unknown): C1Preview {
  const data = obj(obj(raw).data), c = obj(data.campaign), a = obj(c.coldApproachAuthority);
  const done = c.completedBeatIds;
  if (c.version !== 1 || c.definitionRevision !== 1 || c.operationId !== "silent-route" ||
      !Array.isArray(c.beats) || c.beats.length !== 4 || c.beats.some((b: any, i: number) => b?.beatId !== BEATS[i] || b?.rewardPolicy !== "NONE") ||
      !Array.isArray(done) || done.length > 2 || done.some((id, i) => id !== BEATS[i]) ||
      !nat(data.progressionRevision) || !nat(c.revision) || !bool(c.previewEnabled) || !bool(c.previewOpened) || !bool(c.eligible) ||
      c.nextBeatId !== (c.eligible ? BEATS[done.length] : null) ||
      a.version !== 1 || a.missionId !== COLD_ID || a.rewardPolicy !== "NONE" ||
      !bool(a.workerAvailable) || !bool(a.startAvailable) || !bool(a.recordAvailable) ||
      !(a.resumeRunId === null || isColdRun(a.resumeRunId)) ||
      (c.activeAttempt?.runId ?? null) !== a.resumeRunId ||
      (a.resumeRunId && (c.activeAttempt.beatId !== COLD_ID || done.length !== 0)) ||
      (!c.previewOpened && (done.length || a.resumeRunId))) fail();
  return {progressionRevision:data.progressionRevision, revision:c.revision, enabled:c.previewEnabled,
    opened:c.previewOpened, eligible:c.eligible, completed:done.length, workerAvailable:a.workerAvailable,
    startAvailable:a.startAvailable, recordAvailable:a.recordAvailable, resumeRunId:a.resumeRunId};
}
function parseCombat(raw: unknown, runId?: string): RecoverView {
  const r = obj(raw), v = obj(r.combat), b = obj(v.battle);
  const battleOk = (battle: any) => battle && Array.isArray(battle.units) && battle.units.length > 0 &&
    battle.objective === null && ["ongoing","victory","defeat"].includes(battle.outcome) &&
    nat(battle.round);
  if (r.rewardPolicy !== "NONE" || !isColdRun(v.runId) || (runId && runId !== v.runId) ||
      !nat(v.revision) || typeof v.token !== "string" || v.token.length < 24 || !battleOk(b) ||
      !Array.isArray(v.threats) || r.terminal !== (b.outcome !== "ongoing") ||
      (r.terminal && b.results?.bonesRecovered !== 0) ||
      (b.outcome === "ongoing" && !b.units.some((u:any) => u.id === b.activeId && u.team === "ally" && !u.defeated)) ||
      (v.frames !== undefined && (!Array.isArray(v.frames) || v.frames.some((f:any) => !battleOk(f?.battle) || !Array.isArray(f.threats) || !Array.isArray(f.events))))) fail();
  return v as RecoverView;
}
let ids = new Map<string, {key: string; id: string}>();
function requestId(action: string, p: C1Preview, runId = "") {
  const key = p.progressionRevision + ":" + runId;
  const previous = ids.get(action);
  if (previous?.key === key) return previous.id;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const id = "campaign_" + action + "_" + Array.from(bytes, b => b.toString(16).padStart(2,"0")).join("");
  ids.set(action, {key,id});
  return id;
}
function receipt(raw: unknown, id: string, actions: string[], p: C1Preview, runId?: string): C1Receipt {
  const r = obj(obj(raw).receipt);
  if (r.requestId !== id || !actions.includes(r.action) || r.rewardPolicy !== "NONE" || !isColdRun(r.runId) ||
      (runId && r.runId !== runId) || !nat(r.progressionRevision) || r.progressionRevision > p.progressionRevision ||
      !nat(r.campaignRevision) || r.campaignRevision > p.revision ||
      ({COLD_START:"active", COLD_CLEAR:"victory", COLD_DEFEAT:"defeat", COLD_ABANDON:"abandoned", ACK_RECORD:"acknowledged"} as Record<string,string>)[r.action] !== r.outcome) fail();
  return r as C1Receipt;
}
export async function loadC1Preview() { return parsePreview(await post(previewPath+"state")); }
export async function openC1Preview(p: C1Preview) {
  const id = requestId("open",p);
  const raw = await post(previewPath+"open",{requestId:id,expectedRevision:p.progressionRevision});
  const next = parsePreview(raw);
  if (!next.opened || obj(raw.receipt).requestId !== id || obj(raw.receipt).action !== "OPEN_PREVIEW") fail();
  ids.delete("open");
  return next;
}
export async function loadC1Combat(runId: string,specializations:boolean|1|2=false) { return parseCombat(await post(coldPath+"state",{runId,...(specializations?{skillSpecializationsVersion:specializations===2?2:1}:{})}),runId); }
export async function startC1Combat(p: C1Preview,specializations:boolean|1|2=false) {
  const id = requestId("cold_start",p);
  const raw = await post(coldPath+"start",{requestId:id,expectedRevision:p.progressionRevision,squadIds:["alpha","ally-02","ally-03"],...(specializations?{skillSpecializationsVersion:specializations===2?2:1}:{})});
  const next = parsePreview(raw), view = parseCombat(raw);
  receipt(raw,id,["COLD_START"],next,view.runId);
  if (next.resumeRunId !== view.runId) fail();
  ids.delete("cold_start");
  return {preview:next,view};
}
export async function sendC1Command(view: RecoverView, command: RecoverCommand,specializations:boolean|1|2=false) {
  const next = parseCombat(await post(coldPath+"command",{runId:view.runId,expectedCombatRevision:view.revision,token:view.token,command,...(specializations?{skillSpecializationsVersion:specializations===2?2:1}:{})}),view.runId);
  if (next.revision !== view.revision + 1) fail();
  return next;
}
export async function finishC1(p: C1Preview, action: "settle"|"abandon"|"record", runId?: string,specializations:boolean|1|2=false) {
  const key = action === "record" ? "record_ack" : "cold_"+action;
  const id = requestId(key,p,runId);
  const raw = await post(coldPath+action,{requestId:id,expectedRevision:p.progressionRevision,...(runId?{runId}:{}),...(specializations?{skillSpecializationsVersion:specializations===2?2:1}:{})});
  const next = parsePreview(raw);
  const confirmed = receipt(raw,id,action==="settle"?["COLD_CLEAR","COLD_DEFEAT"]:action==="abandon"?["COLD_ABANDON"]:["ACK_RECORD"],next,runId);
  ids.delete(key);
  return {preview:next,receipt:confirmed};
}
export async function compareC1Plan(p: C1Preview, planId: Plan) {
  const r = obj((await post(previewPath+"choice",{planId,expectedCampaignRevision:p.revision})).choice);
  if (r.planId !== planId || r.operationId !== "silent-route" || r.beatId !== DEAD_AIR ||
      r.contextVersion !== 1 || r.definitionRevision !== 1 || r.expectedRevision !== p.revision ||
      r.mode !== "CANONICAL" || r.accepted !== false || r.rewardPolicy !== "NONE") fail();
  return planId;
}
export function c1Error(error: unknown) {
  const code = error instanceof FoundationProgressionError ? error.code : "campaign_request_failed";
  const messages: Record<string,string> = {
    mission_run_active:"Finish or resume your existing operation first.",
    stale_revision:"The server state changed. Refresh before trying again.",
    campaign_preview_disabled:"New deployments are unavailable. You can still resume an accepted attempt.",
    campaign_predecessor_missing:"Secure Dead Relay first.",
    recover_already_terminal:"The attempt has ended. Resume it to record the result.",
    invalid_campaign_response:"Could not confirm the campaign state. Refresh and try again.",
  };
  return messages[code] || "Request not confirmed ("+code+"). Refresh the server state before retrying.";
}
