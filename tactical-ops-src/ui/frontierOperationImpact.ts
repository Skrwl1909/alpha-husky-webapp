/** Read-only presentation of an exact server operation. No aggregate-to-player attribution. */
import type { FieldResult } from '../data/fieldOps';
export const SECTOR_BY_MISSION = Object.freeze({
  'field-relay-recovery':'signal_recovery', 'field-relay-hold':'defense_line',
  'field-relay-intercept':'recon_outpost', 'field-rearguard':'supply_approach',
} as const);
export const SECTOR_NAME = {signal_recovery:'Signal Relay',defense_line:'Defense Line',recon_outpost:'Recon Outpost',supply_approach:'Supply Approach'} as const;
export const FACTION_NAME = {inner_howl:'Inner Howl',rogue_byte:'Rogue Byte',echo_wardens:'Echo Wardens',pack_burners:'Pack Burners'} as const;
type Sector = keyof typeof SECTOR_NAME;
type Faction = keyof typeof FACTION_NAME;
type Status = 'recorded'|'not_recorded'|'pending'|'unknown';
const validFaction=(x:unknown):x is Faction=>typeof x==='string'&&Object.hasOwn(FACTION_NAME,x);
const validTick=(x:unknown):x is number=>Number.isSafeInteger(x)&&Number(x)>=0;
const REASONS=['window_limit_used','settled_after_window','faction_unbound_or_changed','not_eligible','defeat','practice'] as const;
type Reason=typeof REASONS[number];
export type Impact={sector:Sector; personal:boolean|null; faction:Faction|null; status:Status; reason:Reason|null; window:number|null; shared:{faction:Faction;value:number;resolution:number}|null};
export function sectorForMission(id:string):Sector|null{return Object.hasOwn(SECTOR_BY_MISSION,id)?SECTOR_BY_MISSION[id as keyof typeof SECTOR_BY_MISSION]:null;}
const empty=(sector:Sector):Impact=>({sector,personal:null,faction:null,status:'unknown',reason:null,window:null,shared:null});
export async function parseOperationImpact(raw:unknown,receipt:FieldResult,now=Date.now()/1000):Promise<Impact|null>{
 const sector=sectorForMission(receipt.missionId); if(!sector)return null;
 const base=empty(sector),r=raw as Record<string,any>|null;
 if(r?.schema!=='shattered-front.v1'||r.available!==true)return base;
 const op=r.operationImpact;
 if(op?.schema==='shattered-operation-impact.v1'&&op.runId===receipt.runId&&op.missionId===receipt.missionId&&op.sector===sector&&
   (op.personalObjectiveComplete===null||typeof op.personalObjectiveComplete==='boolean')&&
   (op.recordedFaction===null||validFaction(op.recordedFaction))&&
   (op.window===null||validTick(op.window))&&['recorded','not_recorded','pending','unknown'].includes(op.contributionStatus)&&
   (op.reason===null||REASONS.includes(op.reason))&&
   (op.contributionStatus!=='recorded'||(receipt.victory&&op.personalObjectiveComplete===true&&validFaction(op.recordedFaction)&&validTick(op.window)&&op.reason===null))&&
   (receipt.victory||op.personalObjectiveComplete!==true)){
    Object.assign(base,{personal:op.personalObjectiveComplete,faction:op.recordedFaction,status:op.contributionStatus,reason:op.reason,window:op.window});
 } else if(!op && receipt.victory) {
   // BE #62: the only safe fallback is matching the durable footprint's exact hash.
   const f=r.legacy?.schema==='faction-legacy.v1'&&r.legacy.available===true?r.legacy.myFootprint:null;
   if(f?.schema==='shattered-personal.v1'&&f.sector===sector&&f.personalObjectiveComplete===true&&
      f.settledAt===receipt.recordedAt&&(f.recordedFaction===null||validFaction(f.recordedFaction))&&typeof f.factionContributionRecorded==='boolean'&&
      (f.factionContributionRecorded?validFaction(f.recordedFaction)&&validTick(f.contributionWindow)&&f.contributionWindow===Math.floor(f.settledAt/172800):f.contributionWindow===null)){
      try{const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(receipt.runId))),b=>b.toString(16).padStart(2,'0')).join('');
        if(f.id==='shattered-personal.v1/'+hash)Object.assign(base,{personal:true,faction:f.recordedFaction,status:f.factionContributionRecorded?'recorded':'not_recorded',window:f.contributionWindow});
      }catch{/* unsupported crypto or old WebView: unknown is honest */}
   }
 }
 // Snapshot of CURRENT shared state is separate from this exact historical operation.
 const s=Array.isArray(r.sectors)?r.sectors.filter((x:any)=>x?.sector===sector):[];
 const influence=s.length===1?s[0].influence:undefined;
 const validInfluence=influence&&typeof influence==='object'&&!Array.isArray(influence)&&
   Object.entries(influence).every(([key,n])=>validFaction(key)&&Number.isSafeInteger(n)&&Number(n)>=1&&Number(n)<=2);
 // On a valid server object missing faction means zero, not unknown. Do not
 // substitute a zero when the response omitted or malformed the whole object.
 const value=base.faction&&validInfluence?(Object.hasOwn(influence,base.faction)?influence[base.faction]:0):undefined;
 if(base.faction&&r.syncPending===false&&validTick(r.nextResolutionAt)&&r.nextResolutionAt>now&&r.nextResolutionAt%172800===0&&
    r.nextResolutionAt-now<=172800&&Number.isSafeInteger(value)&&value>=0&&value<=2){
   base.shared={faction:base.faction,value,resolution:r.nextResolutionAt};
 }
 return base;
}
export function contributionCopy(value:Impact):string{
 if(value.status==='recorded')return `${FACTION_NAME[value.faction!]} contribution recorded for that conflict window.`;
 if(value.status==='pending')return 'Faction impact is still syncing. Your battle record is separate.';
 if(value.status==='unknown')return 'Faction impact could not be confirmed for this operation.';
 switch(value.reason){
  case 'window_limit_used':return 'Your one faction contribution for this window was already recorded.';
  case 'settled_after_window':return 'This operation settled after its contribution window closed.';
  case 'faction_unbound_or_changed':return 'No faction contribution: faction membership was absent or changed during the operation.';
  case 'not_eligible':return 'This run did not qualify for new sector influence. Personal progression is separate.';
  case 'defeat':return 'No faction influence was awarded for this defeat.';
  case 'practice':return 'Practice does not award faction influence.';
  default:return 'No faction contribution was recorded for this operation. The reason was not supplied.';
 }
}
