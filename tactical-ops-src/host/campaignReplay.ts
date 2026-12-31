import {FoundationProgressionError,parseState,request} from "./foundationProgression";
import {DEAD_AIR_ID,parseObjective,type C11Command,type C11Objective} from "./campaignC11";
import {COLD_ID} from "./campaignC1";
import type {RecoverView} from "../combat/recoverAuthority";
import {REPLAY_PREFIX,replayBinding,replayReceipt} from "../../js/campaign_replay_model.js";

export type ReplayMode="REPLAY_REWARDED"|"TRAINING";
export type ReplayOperation="op01"|"op02"|"op03";
export type ReplayPick={targetSlot:string;mode:ReplayMode};
export type ReplayBinding=ReplayPick&{operationId:ReplayOperation;missionId:string;runId:string};
export type ReplayReceipt=NonNullable<ReturnType<typeof replayReceipt>>;
export type ReplayOutcome="victory"|"defeat"|"abandoned";
export function readReplayBinding(raw:unknown,match?:{runId:string;missionId:string}):ReplayBinding|null{
 const result=replayBinding(raw) as ReplayBinding|null;
 return result&&(!match||result.runId===match.runId&&result.missionId===match.missionId)?result:null;
}

const fail=():never=>{throw new FoundationProgressionError("invalid_campaign_replay_response");};
const obj=(v:unknown):Record<string,any>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,any>:fail();
const nat=(v:unknown)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
const post=(path:string,body:Record<string,unknown>)=>request(REPLAY_PREFIX+path,body);
type ReplayCombat=RecoverView&{replayObjective?:C11Objective};
const requestIds=new Map<string,string>();
function requestId(action:string,key:string){
 const token=action+":"+key;
 let id=requestIds.get(token);
 if(!id){
  id="campaign_replay_"+action+"_"+Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
  if(requestIds.size>=24)requestIds.delete(requestIds.keys().next().value!);
  requestIds.set(token,id);
 }
 return id;
}
function parseCombat(raw:Record<string,unknown>,run:ReplayBinding):ReplayCombat{
 const bound=readReplayBinding(raw.campaignReplay,run);
 if(!bound||bound.mode!==run.mode||bound.targetSlot!==run.targetSlot||raw.rewardPolicy!==run.mode)fail();
 const v=obj(raw.combat),b=obj(v.battle);
 const battleOk=(view:any)=>view&&Array.isArray(view.units)&&view.units.length&&nat(view.round)&&["ongoing","victory","defeat"].includes(view.outcome);
 if(v.runId!==run.runId||!nat(v.revision)||typeof v.token!=="string"||v.token.length<24||!battleOk(b)||!Array.isArray(v.threats)||
  raw.terminal!==(b.outcome!=="ongoing")||(b.outcome==="ongoing"&&!b.units.some((u:any)=>u.id===b.activeId&&u.team==="ally"&&!u.defeated))||
  (v.frames!==undefined&&(!Array.isArray(v.frames)||v.frames.some((f:any)=>!battleOk(f?.battle)||!Array.isArray(f.threats)||!Array.isArray(f.events)))))fail();
 if(run.missionId===COLD_ID){if(b.objective!==null)fail();return v as ReplayCombat;}
 if(run.missionId!==DEAD_AIR_ID)fail();
 const objective=parseObjective(raw.objective??v.objective,b);
 if((objective.phase==="extracted")!==(b.outcome==="victory"))fail();
 return {...v,replayObjective:objective} as ReplayCombat;
}
export async function startOp03Replay(rev:number,missionId:string,squadIds:string[],pick:ReplayPick,specializations:boolean|1|2=false){
 const raw=await post("start",{requestId:requestId("start",[rev,missionId,...squadIds,pick.mode,pick.targetSlot].join(":")),
  expectedRevision:rev,campaignVersion:1,missionId,squadIds,campaignReplay:pick,...(specializations?{skillSpecializationsVersion:specializations===2?2:1}:{})});
 const state=parseState(raw.data),run=readReplayBinding(raw.campaignReplay);
 if(!state||!run||run.operationId!=="op03"||run.missionId!==missionId||run.targetSlot!==pick.targetSlot||run.mode!==pick.mode)fail();
 return {state,run,view:parseCombat(raw,run)};
}
export async function resumeOp03Replay(run:ReplayBinding,specializations:boolean|1|2=false){
 const raw=await post("combat",{runId:run.runId,...(specializations?{skillSpecializationsVersion:specializations===2?2:1}:{})});
 return parseCombat(raw,run);
}
export async function commandOp03Replay(run:ReplayBinding,view:RecoverView,command:C11Command,specializations:boolean|1|2=false){
 const next=parseCombat(await post("command",{runId:run.runId,expectedCombatRevision:view.revision,token:view.token,command,...(specializations?{skillSpecializationsVersion:specializations===2?2:1}:{})}),run);
 if(next.revision!==view.revision+1)fail();
 return next;
}
export async function finishOp03Replay(run:ReplayBinding,action:"settle"|"abandon",rev:number,specializations:boolean|1|2=false){
 const raw=await post(action,{runId:run.runId,requestId:requestId(action,run.runId+":"+rev),expectedRevision:rev,...(specializations?{skillSpecializationsVersion:specializations===2?2:1}:{})});
 const state=parseState(raw.data),r=obj(raw.receipt);
 if(!state||r.runId!==run.runId||r.missionId!==run.missionId||r.mode!==run.mode||
   (action==="abandon"?r.outcome!=="abandoned":!["victory","defeat"].includes(r.outcome)))fail();
 const reward=replayReceipt(raw.campaignReplayReceipt);
 if(raw.campaignReplayReceipt!=null&&(!reward||reward.runId!==run.runId||reward.missionId!==run.missionId||reward.targetSlot!==run.targetSlot||
  r.outcome!=="victory"||run.mode!=="REPLAY_REWARDED"))fail();
 return {state,outcome:r.outcome as ReplayOutcome,receipt:reward};
}
