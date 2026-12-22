// Read-only presentation shared by the map and any future authenticated HQ.
import {factionAppearance,territoryInfluence,territoryPlaces,territoryStatus} from './shattered-front.js?v=5';
const sectorOrder=Object.freeze(Object.keys(territoryPlaces));
const sectorRoles=Object.freeze({
 signal_recovery:'Communications · restore a usable relay signal.',
 defense_line:'Fortification · keep the relay position from being overrun.',
 recon_outpost:'Reconnaissance · intercept the enemy courier before it escapes.',
 supply_approach:'Logistics · survive the assault on the supply approach.'
});
// The authenticated Foundation response returns only the latest Field Ops receipt.
// This is NOT a history index or proof of a Shattered Front vote.
const footprintMissions=Object.freeze({
 'field-relay-recovery':'signal_recovery','field-relay-hold':'defense_line',
 'field-relay-intercept':'recon_outpost','field-rearguard':'supply_approach'
});
export function projectFieldFootprint(foundation,now=Date.now()/1000){
 if(foundation?.version!==1||foundation.foundationStage!=='completed')return null;
 const r=foundation.fieldOps?.lastResult,c=r?.settlementReceipt;
 if(!r||!Object.hasOwn(footprintMissions,r.missionId)||r.victory!==true||
    r.regionalApplied!==true||r.firstCycleSecure!==true||
    typeof r.runId!=='string'||!r.runId||c?.runId!==r.runId||c.missionId!==r.missionId||
    c.status!=='CONFIRMED'||c.version!==1||c.rewardMode!=='earned'||
    !/^tops_settle_[a-f0-9]{64}$/.test(c.receiptId??'')||
    !Number.isSafeInteger(r.recordedAt)||r.recordedAt<=0||r.recordedAt>now+60)return null;
 const pressure=x=>Number.isSafeInteger(x)&&x>=0&&x<=3;
 return {id:footprintMissions[r.missionId],recordedAt:r.recordedAt,
   pressure:pressure(r.pressureBefore)&&pressure(r.pressureAfter)?[r.pressureBefore,r.pressureAfter]:null};
}
export function personalConsequence(intel){
 const durable=intel?.legacy?.footprint;
 const matching=durable&&intel?.footprint?.id===durable.id&&intel.footprint.recordedAt===durable.recordedAt;
 const r=durable?{...durable,pressure:matching?intel.footprint.pressure:null}:intel?.footprint,s=intel?.sectors.find(x=>x.id===r?.id);
 if(!s||!r||!Number.isSafeInteger(r.recordedAt)||r.recordedAt<=0||r.recordedAt>8.64e12)return null;
 const date=new Date(r.recordedAt*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
 const own=s.name+' · Field Ops victory recorded '+date+
   (r.pressure?' · Your pressure at settlement: '+r.pressure[0]+' → '+r.pressure[1]:'');
 const current=(intel.status==='confirmed'?'Shared sector now: ':'Last reported shared sector: ')+
   s.control+' · Window influence: '+s.windowInfluence;
 const next=intel.status==='confirmed'&&intel.resolution?'Control resolves '+new Date(intel.resolution*1000).toISOString().slice(0,16).replace('T',' ')+' UTC.':'Current resolution and availability need verification.';
 const vote=durable?(durable.recordedVote?'Your qualifying faction contribution was recorded for '+(factionAppearance(durable.recordedFaction)?.name??'your faction')+'. ':'No faction contribution was recorded for this operation. Your personal outcome is separate. '):'Your individual faction contribution is not reported by the server. The shared tally does not prove your vote. ';
 return {id:s.id,own,current,note:vote+next};
}
export function projectWorldIntel(view, now=Date.now()/1000){
 const front=view?.shatteredFront;
 if(!front)return null;
 const resolution=Number.isSafeInteger(front.resolution)&&front.resolution>0&&front.resolution<=8.64e12?front.resolution:null;
 const stale=front.stale===true||!resolution||resolution<=now;
 const pending=front.syncPending===true;
 const control=factionAppearance(front.faction)?.name??null;
 const sectors=front.list.filter(s=>Object.hasOwn(territoryPlaces,s.id)).map(s=>({
   id:s.id,name:territoryPlaces[s.id].name,goal:territoryPlaces[s.id].description,strategy:sectorRoles[s.id],
   canInspect:true,isInRotation:!stale&&!pending&&s.active,personalComplete:s.personal===true,
   control:territoryStatus(s),windowInfluence:territoryInfluence(s),state:s.state,owner:s.owner,
   factionInfluence:Object.fromEntries(s.influence)
 }));
 // One shared editorial focus, independent of private completion or faction population.
 const priority={contested:0,active:1,neutral:2,controlled:3};
 // The BE61 board is a UTC-global Field Ops rotation. No private PvE or
 // population enters the selection. Tie-break by canonical sector ID order.
 const available=sectors.filter(s=>s.isInRotation);
 const focus=[...available].sort((a,b)=>priority[a.state]-priority[b.state]||sectorOrder.indexOf(a.id)-sectorOrder.indexOf(b.id))[0];
 const personal=available.find(s=>!s.personalComplete)??null;
 const reason=focus?({contested:'The sector is disputed.',active:'Influence is currently building.',neutral:'No faction holds this sector.',controlled:'A faction controls this sector.'}[focus.state]+' '+focus.strategy):null;
 return {
  directive:focus?{id:focus.id,name:focus.name,reason}:null,
  personalRecommendation:personal?{id:personal.id,name:personal.name}:null,
  status:stale?'last-confirmed':pending?'syncing':'confirmed',
  resolution,control,
  footprint:view.footprint??null,
  legacy:front.legacy??null,
  pressure:Number.isInteger(front.personalPvePressure)?front.personalPvePressure:null,
  sectors
 };
}

// Only use the canonical membership from authenticated HQ. Regional dominance
// is never a substitute for membership; a tally is not your personal vote.
export function factionDirectiveContext(intel,faction){
 const appearance=factionAppearance(faction);
 const sector=intel?.sectors.find(s=>s.id===intel.directive?.id);
 if(!appearance||!sector||intel.status!=='confirmed')return null;
 const tally=sector.factionInfluence[faction]??0;
 return {name:appearance.name,tally,cap:2,owner:sector.owner===faction,
 note:tally>=2?'Your faction has reached this sector’s displayed influence threshold. Control is resolved at the end of the window.':
 'A qualifying Standard Field Ops victory may add influence if your account’s window contribution is still unused. Resolution is not immediate.'};
}
