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
