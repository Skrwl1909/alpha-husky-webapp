import {FoundationProgressionError,request} from "./foundationProgression";
import type {RecoverCommand,RecoverView} from "../combat/recoverAuthority";
import type {MissionDef} from "../data/operations";
import type {Plan} from "./campaignC1";

export const DEAD_AIR_ID="silent-route-dead-air";
export const DEAD_AIR_DISPLAY:MissionDef={
  missionId:DEAD_AIR_ID,operationId:"silent-route",name:"DEAD AIR",battlefield:"dead-relay",
  objectiveType:"RECOVER",squadCap:3,executable:false,briefCopy:"Inspect the terminal, recover the key and extract its bearer.",
  resultsCopy:"Only confirmed extraction can resolve the operation.",
};
export type C11Mode="CANONICAL"|"SIMULATION";
export type C11Interaction="inspect"|"pickup"|"extract";
export type C11Command=RecoverCommand|{type:C11Interaction};
type Cell={c:number;r:number};
export type C11Objective={phase:"inspect"|"pickup"|"extract"|"extracted";carrierId:string|null;terminal:Cell;key:Cell|null;extraction:Cell|null};
export type C11Attempt={runId:string;planId:Plan;mode:C11Mode};
export type SignedReport={operationId:"silent-route";runId:string;planId:Plan;carrierId:string;receiptId:string;reportStatus:"SIGNED";routeStatus:"UNVERIFIED";recordStatus:"AUTHENTIC_OUTDATED";observation:"NO_BLACKGLASS_RELAY_SIGNAL";cause:"UNKNOWN"};
export type C11AvailabilityReason = "feature_disabled" | "mission_run_active" | "campaign_combat_unavailable" | "campaign_predecessor_missing" | "campaign_beat_locked";
export type C11BlockingMode = "foundation" | "tactical_chapter" | "signal_trial" | "field_ops" | "counterstrike" | "campaign_operation" | "last_howl" | "campaign_c1" | "campaign_replay";
export type C11State={version:2;newStartsEnabled?:boolean;workerAvailable?:boolean;availabilityReason?:C11AvailabilityReason|null;blockingMode?:C11BlockingMode|null;availableToStart:boolean;simulationStartAvailable:boolean;simulationPlanId:Plan|null;activeAttempt:C11Attempt|null;canonicalReport:SignedReport|null;progressionRevision:number;campaignRevision:number;cleared:boolean;rewardPolicy:"NONE"};
type C11Action="DEAD_AIR_START"|"DEAD_AIR_CLEAR"|"DEAD_AIR_DEFEAT"|"DEAD_AIR_ABANDON"|"DEAD_AIR_SIMULATION_COMPLETE";
export type C11Receipt=C11Attempt&{requestId:string;action:C11Action;outcome:"active"|"victory"|"defeat"|"abandoned";campaignRevision:number;progressionRevision:number;rewardPolicy:"NONE"};
export type C11Combat=RecoverView&{objective:C11Objective};
export const isDeadAirRun=(id:unknown):id is string=>typeof id==="string"&&/^campaign_c11_dead_[0-9a-f]{32}$/.test(id);

const fail=():never=>{throw new FoundationProgressionError("invalid_campaign_response");};
const asRecord=(v:unknown):Record<string,any>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,any>:fail();
const nat=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
const tag=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z0-9:_-]{1,128}$/.test(v);
const plan=(v:unknown):v is Plan=>v==="direct-approach"||v==="staged-approach";
const mode=(v:unknown):v is C11Mode=>v==="CANONICAL"||v==="SIMULATION";
const cell=(v:unknown):v is Cell=>Boolean(v&&typeof v==="object"&&nat((v as Cell).c)&&nat((v as Cell).r)&&(v as Cell).c<16&&(v as Cell).r<16);
const post=(action:string,body:Record<string,unknown>={})=>request("/webapp/tactical-foundation/campaign/dead-air/"+action,{campaignVersion:2,...body});

const blockModes = ["foundation","tactical_chapter","signal_trial","field_ops","counterstrike","campaign_operation","last_howl","campaign_c1","campaign_replay"];
const reasons = ["feature_disabled","mission_run_active","campaign_combat_unavailable","campaign_predecessor_missing","campaign_beat_locked"];
function parseState(raw:Record<string,unknown>):C11State{
  const d=asRecord(raw.deadAir);
  // Legacy v2 projections did not explain why a run cannot start. Do not
  // interpret missing availability metadata as an OFF flag.
  const hasAvailability = ["newStartsEnabled","workerAvailable","availabilityReason","blockingMode"].some(key=>key in d);
  if(hasAvailability&&(typeof d.newStartsEnabled!=="boolean"||typeof d.workerAvailable!=="boolean"||
      !(d.availabilityReason===null||reasons.includes(d.availabilityReason))||
      !(d.blockingMode===null||blockModes.includes(d.blockingMode))||
      ((d.availableToStart||d.simulationStartAvailable)&&(!d.newStartsEnabled||!d.workerAvailable||d.availabilityReason!==null||d.blockingMode!==null))))fail();
  if(d.version!==2||d.rewardPolicy!=="NONE"||!nat(d.progressionRevision)||!nat(d.campaignRevision)||
    typeof d.availableToStart!=="boolean"||typeof d.simulationStartAvailable!=="boolean"||typeof d.cleared!=="boolean"||
    !(d.simulationPlanId===null||plan(d.simulationPlanId)))fail();
  if(d.activeAttempt!==null){
    const a=asRecord(d.activeAttempt);
    if(!isDeadAirRun(a.runId)||!plan(a.planId)||!mode(a.mode))fail();
  }
  if(d.canonicalReport!==null){
    const r=asRecord(d.canonicalReport);
    if(r.operationId!=="silent-route"||!isDeadAirRun(r.runId)||!plan(r.planId)||!tag(r.carrierId)||!tag(r.receiptId)||
      r.reportStatus!=="SIGNED"||r.routeStatus!=="UNVERIFIED"||r.recordStatus!=="AUTHENTIC_OUTDATED"||
      r.observation!=="NO_BLACKGLASS_RELAY_SIGNAL"||r.cause!=="UNKNOWN"||d.simulationPlanId===r.planId)fail();
  }
  if(d.cleared!==(d.canonicalReport!==null)||(!d.cleared&&d.simulationPlanId!==null)||
    (d.simulationStartAvailable&&(!d.cleared||d.simulationPlanId===null))||
    (d.activeAttempt&&d.activeAttempt.mode===(d.cleared?"CANONICAL":"SIMULATION")))fail();
  return d as C11State;
}

export function parseObjective(raw:unknown,b:Record<string,any>):C11Objective{
  const o=asRecord(raw);
  if(!["inspect","pickup","extract","extracted"].includes(o.phase)||!cell(o.terminal)||
    !(o.key===null||cell(o.key))||!(o.extraction===null||cell(o.extraction))||
    !(o.carrierId===null||(tag(o.carrierId)&&b.units.some((u:any)=>u.id===o.carrierId&&u.team==="ally")))||
    ((o.phase==="extract"||o.phase==="extracted")&&(o.carrierId===null||o.extraction===null))||
    ((o.phase==="inspect"||o.phase==="pickup")&&o.carrierId!==null)||
    (o.phase==="pickup"&&o.key===null))fail();
  return o as C11Objective;
}
function parseCombat(raw:Record<string,unknown>,runId:string):C11Combat{
  const v=asRecord(raw.combat),b=asRecord(v.battle);
  const battleOk=(battle:any)=>battle&&Array.isArray(battle.units)&&battle.units.length>0&&
    ["ongoing","victory","defeat"].includes(battle.outcome)&&nat(battle.round);
  if(raw.rewardPolicy!=="NONE"||v.runId!==runId||!isDeadAirRun(v.runId)||!nat(v.revision)||
    typeof v.token!=="string"||v.token.length<24||!battleOk(b)||!Array.isArray(v.threats)||
    raw.terminal!==(b.outcome!=="ongoing")||(raw.terminal&&b.results?.bonesRecovered!==0)||
    (b.outcome==="ongoing"&&!b.units.some((u:any)=>u.id===b.activeId&&u.team==="ally"&&!u.defeated))||
    (v.frames!==undefined&&(!Array.isArray(v.frames)||v.frames.some((f:any)=>!battleOk(f?.battle)||!Array.isArray(f.threats)||!Array.isArray(f.events)))))fail();
  const objective=parseObjective(raw.objective,b);
  if((objective.phase==="extracted")!==(b.outcome==="victory"))fail();
  return {...v,objective} as C11Combat;
}

const requestIds=new Map<string,string>();
const requestKey=(action:string,revision:number,context:string)=>{
  const key=[action,revision,context].join(":");
  let id=requestIds.get(key);
  if(!id){
    id="campaign_dead_"+action+"_"+Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
    if(requestIds.size>=32)requestIds.delete(requestIds.keys().next().value!);
    requestIds.set(key,id);
  }
  return id;
};
function parseReceipt(raw:Record<string,unknown>,state:C11State,id:string,actions:C11Action[],match:C11Attempt):C11Receipt{
  const r=asRecord(raw.receipt);
  const outcomes={DEAD_AIR_START:"active",DEAD_AIR_CLEAR:"victory",DEAD_AIR_DEFEAT:"defeat",DEAD_AIR_ABANDON:"abandoned",DEAD_AIR_SIMULATION_COMPLETE:"victory"};
  if(r.requestId!==id||!actions.includes(r.action)||!isDeadAirRun(r.runId)||r.runId!==match.runId||
    r.mode!==match.mode||r.planId!==match.planId||!nat(r.campaignRevision)||r.campaignRevision>state.campaignRevision||
    !nat(r.progressionRevision)||r.progressionRevision>state.progressionRevision||r.rewardPolicy!=="NONE"||
    r.outcome!==outcomes[r.action as C11Action])fail();
  return r as C11Receipt;
}
export async function loadC11State(){return parseState(await post("state"));}
export async function loadC11Combat(runId:string,specializations:boolean|1|2=false){
  const raw=await post("state",{runId,...(specializations?{skillSpecializationsVersion:specializations===2?2:1}:{})}),state=parseState(raw);
  if(state.activeAttempt?.runId!==runId)fail();
  return {state,view:parseCombat(raw,runId)};
}
export async function startC11(state:C11State,planId:Plan,mode:C11Mode,squadIds:string[],specializations:boolean|1|2=false){
  const requestId=requestKey("start",state.progressionRevision,[planId,mode,...squadIds].join(":"));
  const raw=await post("start",{requestId,expectedRevision:state.progressionRevision,planId,mode,squadIds,...(specializations?{skillSpecializationsVersion:specializations===2?2:1}:{})});
  const next=parseState(raw),a=next.activeAttempt;
  if(!a||a.planId!==planId||a.mode!==mode)fail();
  parseReceipt(raw,next,requestId,["DEAD_AIR_START"],a!);
  return {state:next,view:parseCombat(raw,a!.runId)};
}
export async function commandC11(view:C11Combat,command:C11Command,specializations:boolean|1|2=false){
  const raw=await post("command",{runId:view.runId,expectedCombatRevision:view.revision,token:view.token,command,...(specializations?{skillSpecializationsVersion:specializations===2?2:1}:{})});
  const state=parseState(raw);
  if(state.activeAttempt?.runId!==view.runId)fail();
  const next=parseCombat(raw,view.runId);
  if(next.revision!==view.revision+1)fail();
  return {state,view:next};
}
export async function finishC11(state:C11State,action:"settle"|"abandon",attempt:C11Attempt,specializations:boolean|1|2=false){
  const requestId=requestKey(action,state.progressionRevision,attempt.runId);
  const raw=await post(action,{requestId,expectedRevision:state.progressionRevision,runId:attempt.runId,...(specializations?{skillSpecializationsVersion:specializations===2?2:1}:{})});
  const next=parseState(raw);
  const result=parseReceipt(raw,next,requestId,action==="abandon"?["DEAD_AIR_ABANDON"]:
    attempt.mode==="CANONICAL"?["DEAD_AIR_CLEAR","DEAD_AIR_DEFEAT"]:["DEAD_AIR_SIMULATION_COMPLETE","DEAD_AIR_DEFEAT"],attempt);
  if(next.activeAttempt?.runId===attempt.runId||
    (result.action==="DEAD_AIR_CLEAR"&&(next.canonicalReport?.runId!==attempt.runId||next.canonicalReport?.receiptId!==requestId)))fail();
  return {state:next,receipt:result};
}
