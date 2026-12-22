import assert from 'node:assert/strict';
import {projectFieldFootprint,personalConsequence,projectWorldIntel} from '../world-map-v3/24v-rc1/js/world-intel.mjs';
import {parseFront} from '../world-map-v3/24v-rc1/js/shattered-front.js';
const now=Math.floor(Date.now()/1000);
const ids=['signal_recovery','defense_line','recon_outpost','supply_approach'];
const missions=['field-relay-recovery','field-relay-hold','field-relay-intercept','field-rearguard'];
const front=parseFront({schema:'shattered-front.v1',available:true,nextResolutionAt:now+100,sectors:ids.map((sector,i)=>({sector,missionId:missions[i],owner:null,state:'active',influence:{rogue_byte:1},personalObjectiveComplete:false,fieldRotationAvailable:true}))});
const make=(missionId='field-relay-intercept')=>({version:1,foundationStage:'completed',fieldOps:{lastResult:{runId:'private-run',missionId,recordedAt:now-60,victory:true,regionalApplied:true,firstCycleSecure:true,pressureBefore:3,pressureAfter:2,settlementReceipt:{runId:'private-run',missionId,receiptId:'tops_settle_'+'a'.repeat(64),version:1,status:'CONFIRMED',rewardMode:'earned'}}}});
for(const [i,mission] of missions.entries()){
 const item=projectFieldFootprint(make(mission),now);
 assert.equal(item.id,ids[i]);assert.deepEqual(item.pressure,[3,2]);
 const view=projectWorldIntel({shatteredFront:front,footprint:item},now),out=personalConsequence(view);
 assert.match(out.own,/victory recorded/);assert.match(out.current,/Rogue Byte 1\/2/);assert.match(out.note,/does not prove your vote/);
 assert.ok(!JSON.stringify(out).includes('private-run'));assert.ok(!JSON.stringify(item).includes('tops_settle'));
 assert.equal(view.sectors.find(s=>s.id===ids[i]).personalComplete,false);
 assert.deepEqual(personalConsequence(projectWorldIntel({shatteredFront:front,footprint:item},now)),out);
 assert.equal(personalConsequence(projectWorldIntel({shatteredFront:front},now)),null);
 assert.match(personalConsequence(projectWorldIntel({shatteredFront:{...front,stale:true},footprint:item},now)).current,/Last reported/);
}
for(const mutate of [r=>delete r.settlementReceipt,r=>r.victory=false,r=>r.regionalApplied=false,r=>r.firstCycleSecure=false,r=>r.settlementReceipt.status='PENDING',r=>r.settlementReceipt.rewardMode='practice',r=>r.settlementReceipt.runId='foreign',r=>r.settlementReceipt.missionId='wrong',r=>r.recordedAt=now+5000,r=>delete r.recordedAt,r=>r.settlementReceipt.receiptId='bad']){
 const f=make();mutate(f.fieldOps.lastResult);assert.equal(projectFieldFootprint(f,now),null);
}
assert.equal(projectFieldFootprint(make('other'),now),null);
assert.equal(projectFieldFootprint(null,now),null);
console.log('PASS four receipt paths, 13 fail-closed cases, replay privacy, independent shared and personal state, stale display.');
