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
assert.equal(a.pressure,2);
assert.equal(b.pressure,null);
assert.equal(a.control,null);
assert.equal(a.status,'confirmed');
assert.equal(a.sectors[0].isInRotation,true);
for(const state of [{stale:true},{syncPending:true},{resolution:now}]){
 const model=projectWorldIntel({shatteredFront:{...front,...state}},now);
 assert.equal(model.sectors[0].isInRotation,false);
 assert.equal(model.sectors[0].windowInfluence,'Rogue Byte 1/2');
 assert.equal(model.sectors[0].canInspect,true);
}
assert.equal(projectWorldIntel({shatteredFront:{...front,list:[{...recon,id:'other'}]}},now).sectors.length,0);
console.log('PASS World Intel: personal/private vs common impact, rotation validity, time boundary and unavailable source');
