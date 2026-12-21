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
import {lunarEventView} from '../world-map-v3/24v-rc1/js/lunar-intel.mjs';
const event={phase:'rising',nextPhase:'convergence',nextTransitionAt:22,primaryFocus:{private:'not surfaced'}};
assert.deepEqual(lunarEventView(event,21999),{label:'Rising',next:'Convergence',at:22000});
assert.equal(lunarEventView(event,22000),null);
assert.equal(lunarEventView({...event,visualOnly:true},21999),null);
assert.equal(lunarEventView({phase:'waxing'},0),null);
console.log('PASS Blood Moon uses the existing read-only server phase; rejects previews and expired windows');
