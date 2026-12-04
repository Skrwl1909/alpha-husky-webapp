/** Read-only Phase 2 presentation model, shared by War Table and Reward Guide. */
export const REPLAY_PREFIX="/webapp/tactical-foundation/campaign/replay/";
export const REPLAY_STATE=REPLAY_PREFIX+"state";
export const REPLAY_GUIDE=REPLAY_PREFIX+"guide";
const OPS=["op01","op02","op03"];
const SLOTS={op01:["weapon","fangs","gloves"],op02:["armor","helmet","collar"],op03:["cloak","ring","offhand"]};
export const MISSIONS={
 "broken-signal-breach":"Breach","broken-signal-recover":"Recover Signal","broken-signal-commander":"Signal Commander",
 "dead-relay-courier":"Courier Trace","dead-relay-hold":"Hold the Relay","dead-relay-guardian":"Relay Guardian",
 "silent-route-cold-approach":"Cold Approach","silent-route-dead-air":"Dead Air"
};
const OP_MISSIONS=[Object.keys(MISSIONS).slice(0,3),Object.keys(MISSIONS).slice(3,6),Object.keys(MISSIONS).slice(6)];
const obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
const n=x=>Number.isSafeInteger(x)&&x>=0;
const tag=x=>typeof x==="string"&&/^[a-z0-9_.:-]{1,192}$/i.test(x);
export const validMode=x=>x==="REPLAY_REWARDED"||x==="TRAINING";
export function replayBinding(raw){
 if(!obj(raw)||!tag(raw.runId)||!OPS.includes(raw.operationId)||!OP_MISSIONS[OPS.indexOf(raw.operationId)].includes(raw.missionId)||
    !validMode(raw.mode)||!SLOTS[raw.operationId].includes(raw.targetSlot))return null;
 return {runId:raw.runId,operationId:raw.operationId,missionId:raw.missionId,mode:raw.mode,targetSlot:raw.targetSlot};
}
const pending=x=>obj(x)&&tag(x.id)&&tag(x.itemId)&&Object.values(SLOTS).flat().includes(x.slot)&&n(x.expiresAt)
 ? {id:x.id,itemId:x.itemId,slot:x.slot,expiresAt:x.expiresAt}:null;
const money=["xp","bones","scrap","runeDust","shards"];
export function replayReceipt(x){
 if(!obj(x)||!tag(x.id)||!tag(x.runId)||!OPS.includes(x.operationId)||!OP_MISSIONS[OPS.indexOf(x.operationId)].includes(x.missionId)||
  !SLOTS[x.operationId].includes(x.targetSlot)||!n(x.weekId)||!n(x.awardedAt)||!obj(x.reward)||money.some(k=>!n(x.reward[k]??0)))return null;
 let gear=null;
 if(x.gear!=null){
  if(!obj(x.gear)||!tag(x.gear.itemId)||!["inventory","pending","salvage"].includes(x.gear.disposition)||
    (x.gear.pendingId!=null&&!tag(x.gear.pendingId))||(x.gear.expiresAt!=null&&!n(x.gear.expiresAt)))return null;
  gear={itemId:x.gear.itemId,disposition:x.gear.disposition,pendingId:x.gear.pendingId,expiresAt:x.gear.expiresAt};
 }
 return {id:x.id,runId:x.runId,missionId:x.missionId,operationId:x.operationId,targetSlot:x.targetSlot,weekId:x.weekId,
  awardedAt:x.awardedAt,reward:Object.fromEntries(money.map(k=>[k,x.reward[k]??0])),gear};
}
export function equipmentReceipt(x){
 if(!obj(x)||!tag(x.id)||!tag(x.pendingId)||!tag(x.itemId)||!n(x.awardedAt)||
  !["inventory","expired"].includes(x.disposition)||(x.scrap!=null&&!n(x.scrap)))return null;
 return {id:x.id,pendingId:x.pendingId,itemId:x.itemId,awardedAt:x.awardedAt,disposition:x.disposition,scrap:x.scrap??0};
}
export function parseReplay(raw){
 const p=raw?.replay;
 if(raw?.ok!==true||!obj(p)||typeof p.enabled!=="boolean")return null;
 if(!p.enabled&&p.weekId==null)return {enabled:false,operations:[],pendingGear:[],receipts:[],equipmentReceipts:[],activeRun:null};
 if(!["weekId","available","used","remaining","resetAt","gearPity","winsTotal"].every(k=>n(p[k]))||
    p.available>20||p.remaining!==p.available-p.used||![true,false,0,1].includes(p.weeklyGearDropped)||
    !Array.isArray(p.operations)||p.operations.length>3||!Array.isArray(p.pendingGear)||p.pendingGear.length>3||!Array.isArray(p.receipts))return null;
 const operations=[];
 for(const o of p.operations){
  if(!obj(o)||!OPS.includes(o.id)||operations.some(x=>x.id===o.id)||typeof o.unlocked!=="boolean"||!Array.isArray(o.slots)||!Array.isArray(o.missions)||
    !n(o.supplyWins)||o.slots.some(x=>!SLOTS[o.id].includes(x))||
    (o.defaultTargetSlot!=null&&!o.slots.includes(o.defaultTargetSlot))||
    o.missions.some(x=>!OP_MISSIONS[OPS.indexOf(o.id)].includes(x)))return null;
  operations.push({id:o.id,unlocked:o.unlocked,slots:o.slots,missions:o.missions,supplyWins:o.supplyWins,defaultTargetSlot:o.defaultTargetSlot});
 }
 const gear=p.pendingGear.map(pending);
 const receipts=p.receipts.map(replayReceipt).filter(Boolean);
 if(p.equipmentReceipts!=null&&!Array.isArray(p.equipmentReceipts))return null;
 const gearHistory=(p.equipmentReceipts??[]).map(equipmentReceipt).filter(Boolean);
 const activeRun=replayBinding(p.activeRun);
 const r=p.reward;
 if(p.activeRun!=null&&!activeRun||gear.some(x=>!x)||!obj(r)||!["xp","bones","scrap","shardEvery","runeDustEvery","pityAt"].every(k=>n(r[k]))||
  !r.shardEvery||!r.runeDustEvery||!r.pityAt||typeof r.equipmentChance!=="number"||r.equipmentChance<0||r.equipmentChance>1)return null;
 return {...p,operations,pendingGear:gear,receipts,equipmentReceipts:gearHistory,activeRun,weeklyGearDropped:!!p.weeklyGearDropped};
}
export const utc=stamp=>new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"UTC",timeZoneName:"short"}).format(stamp*1000);
export const title=x=>x.slice(0,1).toUpperCase()+x.slice(1);
export const itemName=x=>x.replaceAll("_"," ").replaceAll("-"," ");
export const replayRewardLine=r=>money.filter(k=>(r[k]??0)>0).map(k=>"+"+r[k]+" "+({xp:"XP",bones:"Bones",scrap:"Scrap",runeDust:"Rune Dust",shards:"targeted shards"}[k])).join(" · ");
export const replayModeLabel=mode=>mode==="REPLAY_REWARDED"?"Rewarded Replay":"Training";
