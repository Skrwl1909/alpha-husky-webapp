// Scoped local presentation contract. No production, network, account or backend.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {presencePlan,groupedHardware} from '../world-map-v3/24v-rc1/js/faction-presence.mjs';
const root=new URL('../world-map-v3/24v-rc1/',import.meta.url);
const read=p=>JSON.parse(fs.readFileSync(new URL(p,root),'utf8'));
const factions=['inner_howl','echo_wardens','pack_burners','rogue_byte'];
const tones=['#4CC3F7','#E2BD5A','#E6803A','#DC4C58'];
const votes=factions.map((id,i)=>({id,color:tones[i],count:2}));
const row=(state,participants=[],ownerId=null,confirmed=true)=>({state,participants,ownerId,ownerColor:ownerId?tones[factions.indexOf(ownerId)]:null,confirmed});
assert.equal(presencePlan(row('neutral')),null);
for(const state of ['unknown','neutral','controlled','building','threshold','contested'])assert.equal(presencePlan(row(state,votes,'rogue_byte',false)),null);
for(let i=0;i<4;i++){
 const single=presencePlan(row('building',[{...votes[i],count:1}]));
 const threshold=presencePlan(row('threshold',[votes[i]]));
 assert(single&&!single.owner&&single.channels.length===1);
 assert(threshold&&!threshold.owner&&threshold.channels.length===2);
 assert(threshold.channels.every(c=>c.color===votes[i].color));
 assert(threshold.channels.reduce((s,c)=>s+c.end-c.start,0)>single.channels[0].end-single.channels[0].start);
 for(const pressure of [1,2]){
  const p=presencePlan(row(pressure===1?'building':'threshold',[{...votes[(i+1)%4],count:pressure}],factions[i]));
  assert.equal(p.owner.id,factions[i]);assert(p.channels.every(c=>c.color===votes[(i+1)%4].color));
 }
 const own=presencePlan(row('controlled',[],factions[i]));
 assert(own.owner.id===factions[i]&&own.channels.length===0);
}
for(let mask=0;mask<16;mask++){
 const v=votes.filter((_,i)=>mask&(1<<i));
 const p=presencePlan(row('contested',v));
 assert(!p.owner);assert.equal(p.channels.length,Math.max(2,v.length));
 const length=p.channels[0].end-p.channels[0].start;
 assert(p.channels.every((c,i)=>Math.abs(c.end-c.start-length)<1e-9&&c.start>=0&&c.end<=1&&(!i||c.start>p.channels[i-1].end)));
 assert.deepEqual(p,presencePlan(row('contested',[...v].reverse())));
 for(const ownerId of factions){const op=presencePlan(row('contested',v,ownerId));assert.equal(op.owner.id,ownerId);assert.deepEqual(op.channels,p.channels);}
}
const frames=read('assets/shared-world-continuity-v2/locked_horizons.json'),layers=read('js/landmark-data/locked_horizons.json');
assert.equal(frames.length,24);assert.equal(layers.length,24);
let lineCount=0,min=Infinity;
for(let i=0;i<24;i++){
 const groups=groupedHardware(frames[i],layers[i]);
 assert.equal(Object.keys(groups).length,4);
 for(const g of Object.values(groups)){assert(g.length>0);min=Math.min(min,g.length);lineCount+=g.length;}
 const expected=layers[i].reduce((sum,l)=>sum+l.length/4,0);
 assert.equal(Object.values(groups).reduce((n,l)=>n+l.length,0),expected);
}
console.log('FACTION_PRESENCE_CONTRACT_PASS: stale/elapsed/unknown withheld, owner separate, threshold gap, equally allocated multi-party channels, 24 angles '+lineCount+' authored visible fragments; minimum '+min);
