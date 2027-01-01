/** Candidate: personal campaign only, server capability gate, no client score or grants. */
import {request} from "./foundationProgression";
import {stageFor,stagePoints,type CheckpointOrigin,type DefenseChallengeCursor,type DefenseSessionRecord} from "../data/defenseChallenge";
import {RealtimeDefense,type RTDefenseView,type RTPlacement} from "../combat/realtimeDefense";
import {parsePersonalDefense} from "./realtimePersonalLoadout";
import {captureOwnVisualScope,rememberAcceptedOwnVisual} from "./identityArt";
import type {PlayerIdentity} from "./identity";
const ORIGINS=[0,10,20,30,40,50] as const;
export type DefenseAuthorityCourse=6|7;
const COURSE6={rules:"squad-defense-authority-v1-course6",engine:"5de0384d52b6eff66572d7b93867768f2942b772dbeb047e00217220fc31584a"} as const;
// The reviewed v7 worker hash is pinned at final assembly; a missing pin fails closed.
const COURSE7={rules:"squad-defense-authority-v1-course7",engine:"e6607cf4e21b081469a254857bcb25596e5d4c1cda9e0ce0f84d1f2f2e2b95c2"} as const;
const courseVersion=(raw:unknown):DefenseAuthorityCourse=>{
 if(raw===6||raw===7)return raw;
 throw Error("unsupported_defense_authority");
};
const legacyCourse=(raw:unknown):DefenseAuthorityCourse=>raw===undefined?6:courseVersion(raw);
const pin=(course:DefenseAuthorityCourse)=>course===6?COURSE6:COURSE7;
const obj=(x:any)=>{if(!x||typeof x!=="object"||Array.isArray(x))throw Error("invalid_defense_authority");return x};
const integer=(n:any,lo=0,hi=Number.MAX_SAFE_INTEGER)=>{if(!Number.isSafeInteger(n)||n<lo||n>hi)throw Error("invalid_defense_authority");return n as number};
const origin=(n:any)=>{if(!ORIGINS.includes(n))throw Error("invalid_defense_authority");return n as CheckpointOrigin};
const bool=(x:any)=>{if(typeof x!=="boolean")throw Error("invalid_defense_authority");return x as boolean};
const runId=(x:any)=>{if(typeof x!=="string"||!/^sd_v1_[a-f0-9]{32}$/.test(x))throw Error("invalid_defense_authority");return x};
const attemptId=(x:any)=>{if(typeof x!=="string"||!/^sd_attempt_[a-f0-9]{32}$/.test(x))throw Error("invalid_defense_authority");return x};
const accountScope=()=>typeof window==="undefined"?null:(window as any).AHPlayerId?.authScope?.()??null;
export function sameAuthorityScope(scope:readonly unknown[]|null){const current=accountScope();return !!scope&&!!current&&scope[0]===current[0]&&scope[1]===current[1]}
export const defenseAuthorityScope=accountScope;
type Result={version:1;stageIndex:number;mapId:string;stageName:string;status:"VICTORY"|"DEFEAT";elapsedMs:number;score:number;stopped:number;breaches:number;integrity:number;total:number;standing:number;contributions:Record<string,any>};
export type DefenseContentItem={itemKey:string;kind:"gear"|"consumable";amount:number;name:string;rarity:"common"|"uncommon";image:string};
export type DefenseContentOffer=DefenseContentItem&{stage:number;requiresNotOwned:boolean};
const CONTENT_ITEMS:Record<number,string>={3:"rustfang_offhand",10:"xp_surge",30:"speed_boost",50:"scrapfang_gloves"};
const ITEM_ART:Record<string,string>={rustfang_offhand:"/assets/equip/rustfang_offhand.png",scrapfang_gloves:"/assets/equip/scrapfang_gloves.png",xp_surge:"/assets/items/xp_surge.png",speed_boost:"/assets/items/speed_boost.png"};
function contentItem(raw:any,stage:number):DefenseContentItem|null {
 if(!raw||typeof raw!=="object"||raw.itemKey!==CONTENT_ITEMS[stage]||raw.amount!==1||raw.image!==ITEM_ART[raw.itemKey]||typeof raw.name!=="string"||!raw.name.trim()||raw.name.length>80)return null;
 const gear=raw.itemKey==="rustfang_offhand"||raw.itemKey==="scrapfang_gloves";
 if(raw.kind!==(gear?"gear":"consumable")||raw.rarity!==(raw.itemKey==="scrapfang_gloves"?"uncommon":"common"))return null;
 return {itemKey:raw.itemKey,kind:raw.kind,amount:1,name:raw.name,rarity:raw.rarity,image:raw.image};
}
function receiptContent(raw:any,stage:number,eligible:boolean):DefenseContentItem[]|undefined{
 if(!eligible||!Array.isArray(raw)||raw.length!==1)return undefined;
 const item=contentItem(raw[0],stage);
 return item?[item]:undefined;
}
function offersContent(raw:any,highest:number):DefenseContentOffer[]|undefined{
 if(!Array.isArray(raw)||raw.length>4)return undefined;
 const items:DefenseContentOffer[]=[];
 for(const row of raw){
  const stage=row?.stage, item=contentItem(row,stage);
  if(!item||!Number.isInteger(stage)||stage<=highest||items.some(o=>o.stage>=stage)||row.requiresNotOwned!==(item.kind==="gear"))return undefined;
  items.push({...item,stage,requiresNotOwned:row.requiresNotOwned});
 }
 return items;
}
export type DefenseAuthorityReceipt={course:DefenseAuthorityCourse;runId:string;attemptId:string;stage:number;origin:CheckpointOrigin;result:Result|null;firstClear:boolean;chapterCompleted:boolean;rewardAmounts:{bones:number;scrap:number};rewardItems?:DefenseContentItem[];rewardsStatus:"CLAIMED"|"NO_REWARD";score:number;clearedThisRun?:number;weeklyReward?:boolean;perfectDefense?:boolean;endlessMilestone?:boolean;noRewardReason?:"defeat"|"endless_prestige"|"no_reward_contract"|"already_claimed"|"prior_week_closed"|"weekly_stage_claimed"|"weekly_limit_reached"};
export type DefenseAuthorityStage={runId:string;engine:string;rules:string;admittedAtMs:number;finishAtMs:number;encounter:{version:DefenseAuthorityCourse;stageIndex:number;loadout:unknown;squadIds:string[];placement:RTPlacement};accountRevision:number;rewardContract:boolean};
export type DefenseAuthorityState={version:1;course:6;admissionCourse:DefenseAuthorityCourse;courseNegotiation:boolean;revision:number;highestCleared:number;bests:Record<number,{score:number;cleared:number}>;course7Bests:Record<number,{score:number;cleared:number}>;earned:{bones:number;scrap:number};checkpoints:CheckpointOrigin[];attempt:{course:DefenseAuthorityCourse;id:string;origin:CheckpointOrigin;nextStage:number;bank:number;status:"ACTIVE"|"BETWEEN"|"DEFEATED"|"ABANDONED"|"FINISHED";stage:DefenseAuthorityStage|null}|null;lastStageReceipt:DefenseAuthorityReceipt|null;contentRewards?:DefenseContentOffer[]};
const amounts=(x:any)=>({bones:integer(obj(x).bones,0,1090),scrap:integer(x.scrap,0,286)});
function result(raw:any):Result{
 const x=obj(raw);
 if(x.version!==1||typeof x.mapId!=="string"||typeof x.stageName!=="string"||!["VICTORY","DEFEAT"].includes(x.status))throw Error("invalid_defense_authority");
 return {...x,stageIndex:integer(x.stageIndex,0,99999),elapsedMs:integer(x.elapsedMs,100,1200000),score:integer(x.score,0,100000),stopped:integer(x.stopped,0,100),breaches:integer(x.breaches,0,100),integrity:integer(x.integrity,0,10),total:integer(x.total,1,100),standing:integer(x.standing,0,3),contributions:obj(x.contributions)};
}
function receipt(raw:any):DefenseAuthorityReceipt|null{
 if(raw===null)return null;
 const x=obj(raw),r=x.result===null?null:result(x.result),stage=integer(x.stage,1,100000),rewardAmounts=amounts(x.rewardAmounts);
 if((r&&r.stageIndex!==stage-1)||!["CLAIMED","NO_REWARD"].includes(x.rewardsStatus)||(x.rewardsStatus==="CLAIMED")!==!!(rewardAmounts.bones||rewardAmounts.scrap))throw Error("invalid_defense_authority");
 return {course:legacyCourse(x.course),runId:runId(x.runId),attemptId:attemptId(x.attemptId),stage,origin:origin(x.origin),result:r,firstClear:bool(x.firstClear),chapterCompleted:bool(x.chapterCompleted),rewardAmounts,rewardItems:receiptContent(x.rewardItems,stage,x.firstClear===true&&r?.status==="VICTORY"&&x.rewardsStatus==="CLAIMED"),rewardsStatus:x.rewardsStatus,score:integer(x.score,0,2000000000),clearedThisRun:x.clearedThisRun===undefined?undefined:integer(x.clearedThisRun,0,100000),weeklyReward:x.weeklyReward===undefined?undefined:bool(x.weeklyReward),perfectDefense:x.perfectDefense===undefined?undefined:bool(x.perfectDefense),endlessMilestone:x.endlessMilestone===undefined?undefined:bool(x.endlessMilestone),noRewardReason:x.rewardsStatus==="NO_REWARD"&&["defeat","endless_prestige","no_reward_contract","already_claimed","prior_week_closed","weekly_stage_claimed","weekly_limit_reached"].includes(x.noRewardReason)?x.noRewardReason:undefined};
}
export function parseDefenseAuthority(raw:any):DefenseAuthorityState{
 const x=obj(raw);
 if(x.version!==1||x.course!==6)throw Error("unsupported_defense_authority");
 const high=integer(x.highestCleared,0,100000),checkpoints=ORIGINS.filter(o=>o<=high);
 if(JSON.stringify(x.checkpoints)!==JSON.stringify(checkpoints))throw Error("invalid_defense_authority");
 const courseNegotiation=x.admissionCourse!==undefined,admissionCourse=courseNegotiation?courseVersion(x.admissionCourse):6;
 const readBests=(raw:any):DefenseAuthorityState["bests"]=>{
  const bests:DefenseAuthorityState["bests"]={};
  for(const [key,value] of Object.entries(obj(raw))){const o=origin(Number(key));if(String(o)!==key)throw Error("invalid_defense_authority");const b=obj(value);bests[o]={score:integer(b.score,0,2000000000),cleared:integer(b.cleared,o,high)};}
  return bests;
 };
 const bests=readBests(x.bests);
 const partition=x.bestsByCourse===undefined?{}:obj(x.bestsByCourse);
 if(Object.keys(partition).some(key=>key!=="7"))throw Error("unsupported_defense_authority");
 const course7Bests=readBests(partition["7"]??{});
 if(!courseNegotiation&&Object.keys(course7Bests).length)throw Error("unsupported_defense_authority");
 let attempt:DefenseAuthorityState["attempt"]=null;
 if(x.attempt!==null){
  const a=obj(x.attempt),o=origin(a.origin),next=integer(a.nextStage,o,high),course=legacyCourse(a.course),pinned=pin(course);
  if(course===7&&!courseNegotiation)throw Error("unsupported_defense_authority");
  if(!["ACTIVE","BETWEEN","DEFEATED","ABANDONED","FINISHED"].includes(a.status)||(a.status==="ACTIVE")!==(a.stage!==null))throw Error("invalid_defense_authority");
  let stage:DefenseAuthorityStage|null=null;
  if(a.stage!==null){
   const s=obj(a.stage),e=obj(s.encounter),ids=e.squadIds;
   if(!/^[a-f0-9]{64}$/.test(pinned.engine)||s.engine!==pinned.engine||s.rules!==pinned.rules||e.version!==course||e.stageIndex!==next||next>=100000||!Array.isArray(ids)||ids.length!==3||ids[0]!=="alpha"||new Set(ids).size!==3||ids.some((id:any)=>typeof id!=="string"||id.length>128))throw Error("unsupported_defense_authority");
   const p=obj(e.placement);if(Object.keys(p).length!==3||ids.some((id:string)=>!Object.hasOwn(p,id)))throw Error("invalid_defense_authority");
   const placement=Object.fromEntries(ids.map((id:string)=>[id,{c:integer(obj(p[id]).c,0,13),r:integer(p[id].r,0,10)}]));
   const admitted=integer(s.admittedAtMs),finish=integer(s.finishAtMs,admitted+100,admitted+1200000);
   if((finish-admitted)%100)throw Error("invalid_defense_authority");
   stage={runId:runId(s.runId),engine:pinned.engine,rules:pinned.rules,admittedAtMs:admitted,finishAtMs:finish,encounter:{version:course,stageIndex:next,loadout:e.loadout,squadIds:[...ids],placement},accountRevision:integer(s.accountRevision),rewardContract:bool(s.rewardContract)};
  }
  attempt={course,id:attemptId(a.id),origin:o,nextStage:next,bank:integer(a.bank,0,2000000000),status:a.status,stage};
 }
 const lastStageReceipt=receipt(x.lastStageReceipt);
 if(lastStageReceipt?.course===7&&!courseNegotiation)throw Error("unsupported_defense_authority");
 return {version:1,course:6,admissionCourse,courseNegotiation,revision:integer(x.revision),highestCleared:high,bests,course7Bests,earned:amounts(x.earned),checkpoints:[...checkpoints],attempt,lastStageReceipt,contentRewards:offersContent(x.contentRewards,high)};
}
async function call(action:"state"|"start"|"settle"|"abandon",body:Record<string,unknown>={}){
 const scope=accountScope();if(!sameAuthorityScope(scope))throw Error("defense_account_unconfirmed");
 const raw=await request("/webapp/tactical-foundation/squad-defense-authority/"+action,body);
 if(!sameAuthorityScope(scope))throw Error("defense_account_changed");
 return parseDefenseAuthority(raw.squadDefense);
}
export const loadDefenseAuthority=()=>call("state");
export const admitDefense=(state:DefenseAuthorityState,cursor:DefenseChallengeCursor,accountRevision:number,squadIds:string[],placement:RTPlacement,newAttempt:boolean,requestId:string)=>call("start",{requestId,expectedRevision:state.revision,expectedAccountRevision:accountRevision,origin:cursor.origin??0,stageIndex:cursor.stageIndex,newAttempt,squadIds,placement,skillSpecializationsVersion:2,...(state.courseNegotiation?{courseVersion:courseVersion(cursor.version)}:{})});
export const settleDefense=(id:string)=>call("settle",{runId:id});
export const abandonDefense=(id:string)=>call("abandon",{runId:id});
export const authorityBests=(s:DefenseAuthorityState,course:DefenseAuthorityCourse)=>course===7?s.course7Bests:s.bests;
export const authorityRecord=(s:DefenseAuthorityState,course:DefenseAuthorityCourse=s.admissionCourse):DefenseSessionRecord=>({version:course,highestCleared:s.highestCleared,originBests:Object.fromEntries(Object.entries(authorityBests(s,course)).map(([o,b])=>[o,b.score]))});
export function authorityCursor(s:DefenseAuthorityState,o:CheckpointOrigin,resume:boolean):DefenseChallengeCursor{
 if(!s.checkpoints.includes(o))throw Error("defense_checkpoint_locked");
 const a=s.attempt;
 if(resume&&(!a||a.origin!==o||!["ACTIVE","BETWEEN"].includes(a.status)))throw Error("defense_attempt_unavailable");
 const course=resume?a!.course:s.admissionCourse,record=authorityRecord(s,course);
 return {version:course,origin:o,stageIndex:resume?a!.nextStage:o,bank:resume?a!.bank:0,best:record.originBests[o]??0,highestCleared:s.highestCleared,originBests:record.originBests};
}
export function createAuthorityReplay(stage:DefenseAuthorityStage,identity:PlayerIdentity){
 const e=stage.encounter,personal=parsePersonalDefense(e.loadout,identity);
 // Reconstructed accepted personal snapshots must use the same scoped visual
 // association as fresh personal loadouts. It is never serialized into a run.
 rememberAcceptedOwnVisual(personal.identity,captureOwnVisualScope());
 if(personal.specializationsPaused||personal.accountRevision!==stage.accountRevision)throw Error("defense_pinned_roster_invalid");
 const kit=e.squadIds.map(id=>personal.available.find(u=>u.id===id)!);
 if(kit.some(u=>!u||u.skillIds.some(id=>id.endsWith("-training-v1"))))throw Error("defense_pinned_roster_invalid");
 const map=stageFor({version:e.version,stageIndex:e.stageIndex,bank:0,best:0})?.map;
 if(!map)throw Error("defense_pinned_map_invalid");
 return {personal,kit,map,placement:e.placement,engine:new RealtimeDefense(map,e.placement,kit,true,false)};
}
const sorted=(x:any):any=>Array.isArray(x)?x.map(sorted):x&&typeof x==="object"?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])):x;
export function confirmedDefenseResult(state:DefenseAuthorityState,stage:DefenseAuthorityStage,view:RTDefenseView):DefenseAuthorityReceipt{
 const r=state.lastStageReceipt,a=state.attempt,e=stage.encounter,map=stageFor({version:e.version,stageIndex:e.stageIndex,bank:0,best:0});
 if(!r?.result||!a||r.course!==e.version||a.course!==e.version||r.runId!==stage.runId||r.attemptId!==a.id||r.origin!==a.origin||r.stage!==e.stageIndex+1||r.score!==a.bank||view.status==="ACTIVE"||a.stage!==null||a.status!==(view.status==="VICTORY"?(r.stage===100000?"FINISHED":"BETWEEN"):"DEFEATED"))throw Error("defense_receipt_missing");
 const local={version:1,stageIndex:e.stageIndex,mapId:map?.map.id,stageName:map?.name,status:view.status,elapsedMs:view.elapsedMs,score:stagePoints(view),stopped:view.stopped,breaches:view.breaches,integrity:view.integrity,total:view.total,standing:view.battle.units.filter(u=>u.team==="ally"&&!u.defeated).length,contributions:view.contributions};
 if(JSON.stringify(sorted(local))!==JSON.stringify(sorted(r.result)))throw Error("defense_presentation_mismatch");
 return r;
}
