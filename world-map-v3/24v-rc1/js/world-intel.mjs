// Read-only presentation shared by the map and any future authenticated HQ.
import {factionAppearance,territoryInfluence,territoryPlaces,territoryStatus,sectorPresentation} from './shattered-front.js?v=player-impact-v1';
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
 const vote=durable?(durable.recordedVote?'Your qualifying faction contribution was recorded for '+(factionAppearance(durable.recordedFaction)?.name??'your faction')+'. ':'No faction contribution was recorded for this operation. Your personal PvE success is separate. '):'Your individual faction contribution is not reported by the server. The shared tally does not prove your vote. ';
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
   factionInfluence:Object.fromEntries(s.influence),presentation:sectorPresentation(s)
 }));
 // One shared editorial focus, independent of private completion or faction population.
 const priority={contested:0,active:1,neutral:2,controlled:3};
 // The BE61 board is a UTC-global Field Ops rotation. No private PvE or
 // population enters the selection. Tie-break by canonical sector ID order.
 const available=sectors.filter(s=>s.isInRotation);
 const focus=[...available].sort((a,b)=>priority[a.state]-priority[b.state]||sectorOrder.indexOf(a.id)-sectorOrder.indexOf(b.id))[0];
 const personal=available.find(s=>!s.personalComplete)??null;
 const reason=focus?((focus.presentation.state==='threshold'?'The influence threshold has been reached; control is decided at resolution.':
  focus.presentation.state==='building'?'Influence is currently building.':
  {contested:'The sector is disputed.',neutral:'No faction holds this sector.',controlled:'A faction controls this sector.'}[focus.presentation.state]??'Inspect current influence.')+' '+focus.strategy):null;
 return {
  directive:focus?{id:focus.id,name:focus.name,reason}:null,
  personalRecommendation:personal?{id:personal.id,name:personal.name}:null,
  status:stale?'last-confirmed':pending?'syncing':'confirmed',
  resolution,control,
  contribution:(!stale&&!pending&&front.myContribution)||null,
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
 note:tally>=2?'Your faction has reached this sector’s displayed influence threshold. Control is resolved at the end of the window. Other available personal goals remain worth playing.':intel.contribution?.used?
 'Your contribution for this window is already recorded. You can still pursue personal objectives.':
 'A qualifying Standard Field Ops victory may add influence if your account’s window contribution is still unused. Resolution is not immediate.'};
}

// Missing optional contract means unknown, never unused. A confirmed older
// footprint cannot establish remaining contribution in the current window.
export function contributionText(intel){
 const c=intel?.contribution;
 if(intel?.status!=="confirmed")return 'Your contribution for this window is unconfirmed.';
 if(c?.used){const name=factionAppearance(c.recordedFaction)?.name,place=territoryPlaces[c.sector]?.name;
  return 'Your contribution recorded: '+name+' · '+place+'. Personal objectives are independent.';
 }
 if(c?.used===false)return 'Your contribution slot is unused (one per 48-hour window). A faction and qualifying victory are required.';
 const f=intel?.legacy?.footprint;
 if(f?.recordedVote&&Number.isSafeInteger(intel.resolution)&&f.contributionWindow===intel.resolution/172800-1)
  return 'Your contribution recorded: '+(factionAppearance(f.recordedFaction)?.name??'your faction')+' · '+territoryPlaces[f.id].name+'. Personal objectives are independent.';
 return 'Your remaining contribution is not confirmed. A qualifying victory may add one contribution per 48-hour window.';
}
export function chronicleLines(intel,formatDate){
 const history=intel?.legacy;if(!history)return [];
 const lines=history.chronicle.map(e=>{
  const sector=territoryPlaces[e.sector]?.name??e.sector,owner=factionAppearance(e.owner)?.name,prior=factionAppearance(e.previousOwner)?.name;
  const label=e.outcome==='captured'?owner+' secured the sector'+(prior?' from '+prior:''):e.outcome==='maintained'?owner+' held the sector':e.outcome==='draw'?'Conflict ended in a draw'+(prior?' · '+prior+' no longer controls it':''):(prior??'Prior')+' control expired · '+(e.outcome==='expired_no_activity'?'no activity':'threshold not reached');
  return sector+' · '+label+' · '+formatDate(e.resolvedAt*1000);
 });
 if(!lines.length)lines.push(history.sealedThrough<history.firstWindow?'No confirmed historical outcome yet. First complete window resolves '+formatDate((history.firstWindow+1)*172800000)+'.':'No recorded decisive outcome yet.');
 if(intel.status!=='confirmed'||history.pending)lines.unshift('Last confirmed history · newer resolutions may not yet be available.');
 return lines;
}

// The shared World Intel projection is also the source for Command's strategic
// candidate. Rotation completion is distinct from durable personal PvE and
// from the user's 48-hour contribution. This is advice only; the native brief
// and the server still decide whether a deployment can actually be accepted.
export function actionableWorldObjective(front,foundation,member,now=Date.now()/1000){
 const intel=projectWorldIntel({shatteredFront:front},now);
 if(intel?.status!=='confirmed'||!Number.isSafeInteger(intel.resolution)||intel.resolution%172800!==0||intel.resolution-now>172800||foundation?.version!==1||foundation.completed!==true||
    foundation.foundationStage!=='completed')return null;
 const field=foundation.fieldOps,board=field?.board,rotation=field?.rotationProgress;
 const saved=[foundation.activeRunId,foundation.chapterActiveMission,foundation.tacticalChapter?.activeRunId,
   field?.activeMissionRun,foundation.signalTrials?.activeRun,foundation.counterstrike?.activeRunId,
   foundation.lastHowl?.status==='ACTIVE'?foundation.lastHowl.runId:null,
   foundation.campaignC1Preview?.activeRunId,foundation.campaignC11Preview?.activeRunId,
   ...Object.values(foundation.operations||{}).map(op=>op?.activeMissionRun)]
   .some(run=>typeof run==='string'?!!run:typeof run?.runId==='string'&&!!run.runId);
 if(saved||!Number.isSafeInteger(board?.cycleId)||board.reportVersion!==3||
    !Number.isSafeInteger(board.nextRotationAt)||board.nextRotationAt<=now||
    rotation?.cycleId!==board.cycleId||!Array.isArray(rotation.clearedMissionIds)||
    !Array.isArray(board.activeMissionIds)||!Array.isArray(field.commander?.unlockedDirectiveTiers)||
    !field.commander.unlockedDirectiveTiers.includes('standard'))return null;
 const supported=new Set(foundation.operationAuthority?.version===1&&Array.isArray(foundation.operationAuthority.missionIds)?
   foundation.operationAuthority.missionIds:[]);
 if(foundation.vnextStartAvailable===true){supported.add('field-relay-recovery');supported.add('field-relay-intercept');}
 const eligible=intel.sectors.filter(s=>{
   const source=front.list.find(row=>row.id===s.id);
   return s.isInRotation&&source?.missionId&&supported.has(source.missionId)&&
     board.activeMissionIds.includes(source.missionId)&&!rotation.clearedMissionIds.includes(source.missionId);
 });
 const factionEligible=factionAppearance(member)&&intel.contribution?.used===false;
 const factionGoals=factionEligible?eligible.filter(s=>(s.factionInfluence[member]??0)<2):[];
 const chosen=factionGoals.find(s=>s.id===intel.directive?.id)||factionGoals.find(s=>(s.factionInfluence[member]??0)===1)||factionGoals[0];
 if(chosen){
  const tally=chosen.factionInfluence[member]??0;
  return {kind:'faction',sector:chosen.id,missionId:front.list.find(s=>s.id===chosen.id).missionId,
    title:chosen.name,reason:factionAppearance(member).name+' · '+tally+'/2. A qualifying Standard victory may record your unused contribution. Control resolves later.'};
 }
 const personal=eligible.find(s=>!s.personalComplete)||eligible[0];
 if(!personal)return null;
 const personalReason=personal.personalComplete?'Secure this operation in the current rotation.':'Pursue your personal Field Ops objective.';
 const context=intel.contribution?.used?' Your window contribution is already recorded.':
    factionEligible&&(personal.factionInfluence[member]??0)>=2?' Your faction has reached the influence threshold.':
    factionAppearance(member)&&!intel.contribution?' Faction contribution availability is unconfirmed.':'';
 return {kind:'personal',sector:personal.id,missionId:front.list.find(s=>s.id===personal.id).missionId,
   title:personal.name,reason:personalReason+context};
}
