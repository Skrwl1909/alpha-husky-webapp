import assert from 'node:assert/strict';
import {atmosphereState,lightSvg} from '../js/hero_atmosphere.mjs';
import {utcLight,moon} from '../world-map-v3/24v-rc1/js/lunar.mjs';
for(const [hour,period] of [[0,'night'],[6,'dawn'],[12,'day'],[18,'dusk'],[23,'night']]){
 const now=Date.UTC(2026,11,22,hour),s=atmosphereState(now,null);
 assert.equal(s.period,period);assert.equal(s.darkness,utcLight(now));assert.deepEqual(s.astro,moon(now));
 assert.match(lightSvg(s),/<svg/);
}
const now=Date.UTC(2026,11,24,1),event={phase:'full_blood_moon',nextTransitionAt:now/1000+3600};
const active=atmosphereState(now,event);
assert(active.bloodActive);assert.equal(active.bloodUntil,now+3600000);
for(const e of [null,{...event,visualOnly:true},{...event,nextTransitionAt:now/1000},{phase:'full_blood_moon'}, {...event,phase:'rising'}])assert(!atmosphereState(now,e).bloodActive);
assert(!atmosphereState(now+3600001,event).bloodActive);
assert(!lightSvg(atmosphereState(Date.UTC(2026,11,9,1),null)).includes('r="63"'));
assert(lightSvg(atmosphereState(now,null)).includes('r="63"'));
assert.deepEqual(active.astro,atmosphereState(now,null).astro);
console.log('PASS UTC lighting, shared astronomy, lunar disc and guard against stale/preview Blood Moon');
