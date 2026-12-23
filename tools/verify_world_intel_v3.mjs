import assert from 'node:assert/strict';
import {projectWorldIntel} from '../world-map-v3/24v-rc1/js/world-intel.mjs';
const now=1800000000;
const recon={id:'recon_outpost',state:'neutral',owner:null,influence:[['rogue_byte',1]],active:true,personal:true};
const front={resolution:now+100,list:[recon],personalPvePressure:2,faction:null};
assert.equal(projectWorldIntel({},now),null);
const a=projectWorldIntel({shatteredFront:front},now);
const b=projectWorldIntel({shatteredFront:{...front,list:[{...recon,personal:false}],personalPvePressure:null}},now);
assert.equal(a.sectors[0].windowInfluence,b.sectors[0].windowInfluence);
assert.equal(a.sectors[0].personalComplete,true);
assert.equal(b.sectors[0].personalComplete,false);
assert.deepEqual(a.directive,b.directive);
assert.equal(a.directive.id,'recon_outpost');
assert.equal(a.pressure,2);
assert.equal(b.pressure,null);
assert.equal(a.control,null);
assert.equal(a.status,'confirmed');
assert.equal(a.sectors[0].isInRotation,true);
for(const state of [{stale:true},{syncPending:true},{resolution:now}]){
 const model=projectWorldIntel({shatteredFront:{...front,...state}},now);
 assert.equal(model.sectors[0].isInRotation,false);
 assert.equal(model.directive,null);
 assert.equal(model.sectors[0].windowInfluence,'Rogue Byte 1/2');
 assert.equal(model.sectors[0].canInspect,true);
}
assert.equal(projectWorldIntel({shatteredFront:{...front,list:[{...recon,id:'other'}]}},now).sectors.length,0);
const defense={...recon,id:'defense_line',state:'contested',personal:false};
const both={...front,list:[recon,defense]};
assert.equal(projectWorldIntel({shatteredFront:both},now).directive.id,'defense_line');
assert.equal(projectWorldIntel({shatteredFront:{...both,list:[{...recon,personal:false},{...defense,personal:true}]}},now).directive.id,'defense_line');
console.log('PASS World Intel: personal/private vs common impact, rotation validity, time boundary and unavailable source');
import {factionDirectiveContext} from '../world-map-v3/24v-rc1/js/world-intel.mjs';
const reordered={...front,list:[defense,recon]};
assert.deepEqual(projectWorldIntel({shatteredFront:both},now).directive,projectWorldIntel({shatteredFront:reordered},now).directive);
for(const faction of ['inner_howl','rogue_byte','echo_wardens','pack_burners']){
 const v=projectWorldIntel({shatteredFront:{...front,list:[{...defense,influence:[[faction,2]],owner:faction}]}},now);
 const c=factionDirectiveContext(v,faction);
 assert.equal(c.tally,2);assert.equal(c.owner,true);assert.match(c.note,/resolved at the end/);
 assert.equal(factionDirectiveContext(v,null),null);
 const no=projectWorldIntel({shatteredFront:{...front,list:[{...defense,influence:[]}]}},now);
 assert.equal(factionDirectiveContext(no,faction).tally,0);assert.match(factionDirectiveContext(no,faction).note,/if your account/);
}
assert.equal(a.personalRecommendation,null);assert.equal(b.personalRecommendation.id,'recon_outpost');
assert.equal(factionDirectiveContext(projectWorldIntel({shatteredFront:{...front,stale:true}},now),'rogue_byte'),null);
console.log('PASS shared directive stable regardless of private completion/order; per-faction tally independent, capped / zero / unbound / expired');
import {parseFront,sectorPresentation,factionAppearance} from '../world-map-v3/24v-rc1/js/shattered-front.js';
import {contributionText,chronicleLines} from '../world-map-v3/24v-rc1/js/world-intel.mjs';
const roles=['inner_howl','rogue_byte','echo_wardens','pack_burners'];
const colors=['#40c4ff','#ff3b3b','#ffd34d','#ff7a1a'];
for(let i=0;i<4;i++){
 const f=roles[i];assert.equal(factionAppearance(f).color,colors[i]);
 for(const n of [1,2]){
  const p=sectorPresentation({state:'active',owner:null,influence:[[f,n]]});
  assert.equal(p.owner,null);assert.equal(p.state,n===1?'building':'threshold');assert.equal(p.votes[0].count,n);
  const occupied=sectorPresentation({state:'controlled',owner:f,influence:[[roles[(i+1)%4],n]]});
  assert.equal(occupied.owner.name,factionAppearance(f).name);assert.equal(occupied.state,n===1?'building':'threshold');
 }
 const disputed=sectorPresentation({state:'contested',owner:f,influence:[[f,1],[roles[(i+1)%4],2]]});
 assert.equal(disputed.state,'contested');assert.equal(disputed.owner.name,factionAppearance(f).name);
}
assert.equal(sectorPresentation({state:'neutral',owner:null,influence:[]}).state,'neutral');
assert.equal(sectorPresentation({state:'contested',owner:null,influence:[]}).state,'contested');
const W=10405,resolve=(W+1)*172800;
const ids=['signal_recovery','defense_line','recon_outpost','supply_approach'];
const missions=['field-relay-recovery','field-relay-hold','field-relay-intercept','field-rearguard'];
const raw={schema:'shattered-front.v1',available:true,nextResolutionAt:resolve,dominantFaction:null,sectors:ids.map((sector,i)=>({sector,state:'neutral',owner:null,influence:{},missionId:missions[i],personalObjectiveComplete:false,fieldRotationAvailable:true}))};
const privateState={window:W,limit:1,used:true,sector:ids[2],recordedFaction:roles[1]};
for(const [valid,expected] of [[privateState,/recorded: Rogue Byte · Recon Outpost/],[{...privateState,window:W-1},/not confirmed/],[{...privateState,limit:2},/not confirmed/],[{...privateState,used:false},/not confirmed/],[{window:W,limit:1,used:false,sector:null,recordedFaction:null},/unused/],[undefined,/not confirmed/]]){
 const view=projectWorldIntel({shatteredFront:parseFront({...raw,myContribution:valid})},resolve-1);assert.match(contributionText(view),expected);
 assert.match(contributionText(projectWorldIntel({shatteredFront:parseFront({...raw,myContribution:valid})},resolve)),/unconfirmed/);
}
assert.equal(chronicleLines({legacy:{chronicle:[],firstWindow:W,sealedThrough:W-1},status:'confirmed'},value=>new Date(value).toISOString())[0],'No confirmed historical outcome yet. First complete window resolves '+new Date(resolve*1000).toISOString()+'.');
console.log('PASS Player Impact: canonical faction colors, 4 factions × 1/2 and 2/2, independent owner/current vote, contested no tally and valid current-window private projection only');

import {actionableWorldObjective} from '../world-map-v3/24v-rc1/js/world-intel.mjs';
const current=resolve-60;
const unused={window:W,limit:1,used:false,sector:null,recordedFaction:null};
const actualFront=(overrides={},changes={})=>parseFront({...raw,...overrides,sectors:raw.sectors.map(s=>({...s,...(changes[s.sector]||{})}))});
const foundation={version:1,completed:true,foundationStage:'completed',operations:{},operationAuthority:{version:1,missionIds:missions},
 fieldOps:{board:{reportVersion:3,cycleId:41,nextRotationAt:current+120,activeMissionIds:missions.slice(0,2)},rotationProgress:{cycleId:41,clearedMissionIds:[]},commander:{unlockedDirectiveTiers:['standard']}}};
const clone=x=>structuredClone(x);
const get=(f=actualFront({myContribution:unused}),p=foundation,m='rogue_byte',time=current)=>actionableWorldObjective(f,p,m,time);
assert.equal(get().kind,'faction');
assert.equal(get().missionId,missions[0]);
const capped=actualFront({myContribution:unused},{signal_recovery:{influence:{rogue_byte:2}},defense_line:{influence:{rogue_byte:1}}});
assert.equal(get(capped).sector,'defense_line');
const cappedAll=actualFront({myContribution:unused},{signal_recovery:{influence:{rogue_byte:2}},defense_line:{influence:{rogue_byte:2}}});
assert.equal(get(cappedAll).kind,'personal');
assert.equal(get(actualFront({myContribution:privateState})).kind,'personal');
assert.match(get(actualFront({myContribution:privateState})).reason,/already recorded/);
assert.match(get(actualFront()).reason,/unconfirmed/);
assert.match(get(cappedAll).reason,/threshold/);
assert.equal(get(actualFront({nextResolutionAt:resolve+1})),null);
assert.equal(get(actualFront({nextResolutionAt:resolve+172800})),null);
assert.equal(get(actualFront()).kind,'personal');
assert.equal(get(actualFront({myContribution:unused}),foundation,'unbound').kind,'personal');
assert.equal(get(actualFront({myContribution:unused}),foundation,null).kind,'personal');
const cleared=clone(foundation);cleared.fieldOps.rotationProgress.clearedMissionIds=[missions[0]];
assert.equal(get(actualFront({myContribution:unused}),cleared).missionId,missions[1]);
cleared.fieldOps.rotationProgress.clearedMissionIds.push(missions[1]);assert.equal(get(actualFront({myContribution:unused}),cleared),null);
const stale=clone(foundation);stale.fieldOps.board.nextRotationAt=current;assert.equal(get(undefined,stale),null);
const mismatch=clone(foundation);mismatch.fieldOps.rotationProgress.cycleId=40;assert.equal(get(undefined,mismatch),null);
const unknownRotation=clone(foundation);delete unknownRotation.fieldOps.rotationProgress.clearedMissionIds;assert.equal(get(undefined,unknownRotation),null);
const saved=clone(foundation);saved.fieldOps.activeMissionRun={runId:'accepted_fixture'};assert.equal(get(undefined,saved),null);
const locked=clone(foundation);locked.completed=false;assert.equal(get(undefined,locked),null);
const unsupported=clone(foundation);unsupported.operationAuthority.missionIds=[];assert.equal(get(undefined,unsupported),null);
const noStandard=clone(foundation);noStandard.fieldOps.commander.unlockedDirectiveTiers=[];assert.equal(get(undefined,noStandard),null);
assert.equal(get(actualFront({myContribution:unused,syncPending:true})),null);
assert.equal(get(undefined,foundation,'rogue_byte',resolve),null);
const wrongRotation=actualFront({myContribution:unused},{signal_recovery:{fieldRotationAvailable:false},defense_line:{fieldRotationAvailable:false}});
assert.equal(get(wrongRotation),null);
const durable=actualFront({myContribution:unused},{signal_recovery:{personalObjectiveComplete:true}});
assert.equal(get(durable).kind,'faction','durable PvE is not a current-window vote');
assert.equal(get(actualFront({myContribution:{...unused,window:W-1}})).kind,'personal','stale quota cannot advertise faction contribution');
for(const member of roles){
 const front=actualFront({myContribution:unused},{signal_recovery:{influence:{[member]:2}},defense_line:{influence:{[member]:1}}});
 assert.equal(get(front,foundation,member).sector,'defense_line');
}
console.log('PASS Command candidate: server rotation, first clear, faction/unused vote, capped/used/unknown/unbound, saved run, expired or unsupported, durable PvE independent (isolated fixture)');

// Hybrid front: map-only tones are sourced from the canonical identity rows,
// not global rebranding. Countdown is presentation-only; no vote or owner change.
const {conflictWindow,neutralMapTone}=await import('../world-map-v3/24v-rc1/js/shattered-front.js');
const mapPalette={inner_howl:'#4CC3F7',echo_wardens:'#E2BD5A',pack_burners:'#E6803A',rogue_byte:'#DC4C58'};
const oldPalette={inner_howl:'#40c4ff',echo_wardens:'#ffd34d',pack_burners:'#ff7a1a',rogue_byte:'#ff3b3b'};
for(const [slug,tone] of Object.entries(mapPalette)){
 const f=factionAppearance(slug);assert.equal(f.mapTone,tone);assert.equal(f.color,oldPalette[slug]);assert.match(f.sigil,new RegExp('/images/factions/'+slug+'_40.webp$'));
}
assert.equal(neutralMapTone,'#8EA6B2');
{const now=1800000000,end=now+3600;
assert.deepEqual(conflictWindow({resolution:end},now),{state:'open',text:'Resolves in 1h 00m',exact:new Date(end*1000).toISOString().slice(0,16).replace('T',' ')+' UTC',urgent:true});
assert.equal(conflictWindow({resolution:now+8*3600},now).urgent,false);
assert.equal(conflictWindow({resolution:now+172800},now).text,'Resolves in 2d 0h');
assert.equal(conflictWindow({resolution:end,syncPending:true},now).state,'stale');
assert.equal(conflictWindow({resolution:end,stale:true},now).state,'stale');
assert.equal(conflictWindow({resolution:now},now).state,'elapsed');
assert.equal(conflictWindow({resolution:NaN},now).state,'unknown');
assert.equal(conflictWindow(null,now).state,'unknown');
}
console.log('PASS Hybrid: canonical branding unchanged, approved map-only tones, countdown/pending/stale/elapsed/unknown semantics');
