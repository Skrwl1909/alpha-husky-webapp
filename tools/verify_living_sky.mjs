import assert from 'node:assert/strict';
import {moon,phases,nextFull,utcLight} from '../world-map-v3/24v-rc1/js/lunar.mjs';
// Fred Espenak, https://astropixels.com/ephemeris/phasescat/phases2001.html (UT).
const events=['01-03T10:03','02-01T22:09','03-03T11:38','04-02T02:12','05-01T17:23',
 '05-31T08:45','06-29T23:57','07-29T14:36','08-28T04:18','09-26T16:49','10-26T04:12',
 '11-24T14:53','12-24T01:28'];
let peak=0;
for(const date of events){
 const expected=Date.parse('2026-'+date+'Z');
 const full=nextFull(expected-7*86400000);
 peak=Math.max(peak,Math.abs(full-expected)/1000);
 assert.equal(nextFull(full-1),full);
 assert.ok(nextFull(full)>full+29*86400000);
}
assert.ok(peak<120);
for(const [i,day] of [9,13,17,20,24,27,30,34].entries()){
 const ms=Date.UTC(2026,11,day,1);
 assert.equal(moon(ms).name,phases[i]);
 assert.equal(utcLight(ms),1);
}
for(const [date,angle] of [['09T00:52',0],['17T05:43',90],['24T01:28',180],['30T19:00',270]]){
 const delta=moon(Date.parse('2026-12-'+date+'Z')).angle-angle;
 assert.ok(Math.abs((delta+540)%360-180)<.03);
}
assert.deepEqual([0,5,6,7,12,17,18,19,23].map(h=>utcLight(Date.UTC(2026,11,13,h))),[1,1,.5,0,0,0,.5,1,1]);
console.log('PASS 8 phases, UTC lighting, 13 full moons. Peak seconds:',peak,moon(Date.UTC(2026,11,13)));
