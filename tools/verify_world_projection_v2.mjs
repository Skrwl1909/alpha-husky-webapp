import assert from 'node:assert/strict';
import {atlasViewport} from '../world-map-v3/24v-rc1/js/viewport-projection.mjs';
const n=(a,b)=>assert(Math.abs(a-b)<.00001);
for (const [width,height] of [[320,690],[390,844],[430,870],[1120,820]]) {
 for (const zoom of [.51,.68,1.02,3.16]) {
  const legacy=atlasViewport({width,height,zoom,panRight:12,panUp:7,ortho:170,frame:{size:[720,960]}});
  n(legacy.x,(width-width*zoom)/2-12*width*zoom/170);
  n(legacy.y,(height-width*zoom*960/720)/2+7*width*zoom/170);
  for(const [u,v] of [[.36,.55],[.65,.65],[.33,.41],[.61,.42]]){
   const frame={size:[800,1032],center:[u,v],relativeWidth:4.2,projectionWidth:142};
   const base=atlasViewport({width,height,zoom,ortho:142,frame});
   if(zoom>=.68){ n(base.x+u*base.width,width/2); n(base.y+v*base.height,height/2);}
   for(const pan of [-500,-80,0,80,500]){
    const r=atlasViewport({width,height,zoom,panRight:pan,panUp:pan,ortho:142,frame});
    n(base.width,r.width);
    if(r.width>=width)assert(r.x<=0&&r.x+r.width>=width);
    if(r.height>=height)assert(r.y<=0&&r.y+r.height>=height);
   }
  }
 }
}
console.log('PASS same anchor for terrain and POIs, four viewports, retained range of scales, bounded panning, exact legacy transform');
import {lunarAirView,lunarEventView,lunarFactionWindowView,lunarThreeClockView} from '../world-map-v3/24v-rc1/js/lunar-intel.mjs';
const event={phase:'rising',nextPhase:'convergence',nextTransitionAt:22,primaryFocus:{private:'not surfaced'}};
assert.deepEqual(lunarEventView(event,21999),{label:'Rising',next:'Convergence',at:22000});
assert.equal(lunarEventView(event,22000),null);
assert.equal(lunarEventView({...event,visualOnly:true},21999),null);
assert.equal(lunarEventView({phase:'waxing'},0),null);
console.log('PASS Blood Moon uses the existing read-only server phase; rejects previews and expired windows');
import {cameraComposition,detailCache,lightingTiles,nearWeight} from '../world-map-v3/24v-rc1/js/near-lod.mjs';
n(nearWeight(.68),0);n(nearWeight(1),1);
for (let i=68;i<100;i++)assert(nearWeight(i/100)<=nearWeight((i+1)/100));
const example={center:[.53,.52],relativeWidth:4,pins:{a:[.75,.35],b:[.8,.48]}};
assert.deepEqual(cameraComposition(example,.68),example.center);
assert.notDeepEqual(cameraComposition(example,1),example.center);
assert(Math.abs(cameraComposition(example,1)[0]-example.center[0])<.029);
assert.deepEqual(lightingTiles({file:'d',nightFile:'n'},0),['d']);
assert.deepEqual(lightingTiles({file:'d',nightFile:'n'},.42),['d','n']);
assert.deepEqual(lightingTiles({file:'d',nightFile:'n'},1),['n']);
const requests=new Map(),flush=()=>new Promise(r=>setImmediate(r));
const testCache=detailCache({load:k=>new Promise((resolve,reject)=>requests.set(k,{resolve,reject})),maxBytes:12*1024*1024,maxEntries:3});
const tile={width:1200,height:1200};
testCache.protect(['d','n']);
assert(testCache.request('d'));assert(testCache.request('n'));assert(!testCache.request('x',{warm:true}));
await flush();requests.get('d').resolve(tile);requests.get('n').resolve(tile);await flush();
assert.equal(testCache.stats.entries,2);
assert(!testCache.request('x',{warm:true,estimated:tile.width*tile.height*4}));
testCache.protect(['next']);
assert(testCache.request('next'));await flush();requests.get('next').resolve(tile);await flush();
assert(testCache.get('next'));assert(testCache.stats.bytes<=12*1024*1024);
testCache.protect(['slow']);assert(testCache.request('slow'));await flush();testCache.protect(['next']);
requests.get('slow').resolve(tile);await flush();assert(!testCache.get('slow'));
testCache.clear();assert.equal(testCache.stats.bytes,0);assert(!testCache.request('other'));
console.log('PASS bounded decoded cache, lighting demand, same-pose LOD ramp and composition at standard zoom');

const resolved={resolution:1234};
assert.deepEqual(lunarFactionWindowView(resolved,1233999),{state:'confirmed',at:1234000});
assert.deepEqual(lunarFactionWindowView(resolved,1234000),{state:'last-confirmed',at:1234000});
assert.deepEqual(lunarFactionWindowView({...resolved,syncPending:true},100),{state:'last-confirmed',at:1234000});
assert.deepEqual(lunarFactionWindowView({...resolved,stale:true},100),{state:'last-confirmed',at:1234000});
assert.deepEqual(lunarFactionWindowView({resolution:Number.MAX_SAFE_INTEGER},100),{state:'unconfirmed',at:null});
assert.deepEqual(lunarFactionWindowView(null,100),{state:'unconfirmed',at:null});
assert.deepEqual(lunarAirView(.5,0),{darkness:0,shine:0,shade:0,twilight:0});
assert.deepEqual(lunarAirView(.5,.5),{darkness:.5,shine:.25,shade:.25,twilight:1});
assert.deepEqual(lunarAirView(.25,1),{darkness:1,shine:.25,shade:.75,twilight:0});
console.log('PASS three independent clocks, expired or pending faction resolutions, and twilight light envelope');

const instant=Date.UTC(2026,11,22,10,30);
const sample={phase:'rising',nextPhase:'convergence',nextTransitionAt:instant/1000+3600};
const clocks=lunarThreeClockView({bloodMoon:sample,front:{resolution:instant/1000+7200}},instant);
assert.equal(clocks.bloodMoon.at,instant+3600000);
assert.equal(clocks.conflict.at,instant+7200000);
assert(clocks.astronomy.nextFullAt>instant);
assert.deepEqual(lunarThreeClockView({bloodMoon:{...sample,visualOnly:true}},instant).astronomy,clocks.astronomy);
assert.equal(lunarThreeClockView({bloodMoon:{...sample,visualOnly:true}},instant).bloodMoon,null);
assert.equal(lunarThreeClockView({},instant).conflict.state,'unconfirmed');
console.log('PASS shared HQ astronomical source, independent server clocks, missing/preview states');
