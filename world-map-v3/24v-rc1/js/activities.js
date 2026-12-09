/* Cosmetic choreography shared by both renderers. No game state, random rewards or backend. */
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lengthCache=new WeakMap();
function routeLengths(route){
 let out=lengthCache.get(route);if(!out){const segments=route.slice(1).map((p,i)=>Math.hypot(...p.map((x,j)=>x-route[i][j])));out={segments,total:segments.reduce((a,b)=>a+b,0)};lengthCache.set(route,out)}return out;
}
export function sampleRoute(route,k){
 const {segments,total}=routeLengths(route);let d=clamp(k,0,1)*total;
 for(let i=0;i<segments.length;i++){if(d<=segments[i]||i===segments.length-1){let q=clamp(d/Math.max(.00001,segments[i]),0,1);return {p:route[i].map((x,j)=>x+(route[i+1][j]-x)*q),d:route[i+1].map((x,j)=>x-route[i][j]),i,k:q}}d-=segments[i]}
 return {p:route[0].slice(),d:[0,1,0],i:0,k:0};
}
export function actorAt(actor,route,t,motion=true){
 const {total}=routeLengths(route);let travel=Math.max(1.3,total/actor.speed),dwell=actor.dwell,cycle=2*(travel+dwell),offset=actor.phase*cycle;
 // Shared local operations: trainees take opposite turns on the pads; the forge
 // worker completes a work interval before the courier departs. Only visuals.
 if(actor.landmark==='testnet_wastes_dojo'){travel=2.9;dwell=2.1;cycle=10;offset=actor.phase<.3?0:5}
 if(actor.landmark==='vault_forge'){travel=4;dwell=5;cycle=18;offset=actor.kind==='forge'?0:9}
 const q=(((motion?t:0)+offset)%cycle+cycle)%cycle;
 let k=0,walk=false,reverse=false,action='wait';
 if(actor.kind==='rest'){k=0;action='rest'}
 else if(q<travel){k=q/travel;walk=true;action='walk'}
 else if(q<travel+dwell){k=1;action=({drill:'drill',forge:'work',salvage:'inspect',courier:'deliver',guard:'watch',companion:'bond',patrol:'watch'})[actor.kind]||'wait'}
 else if(q<2*travel+dwell){k=1-(q-travel-dwell)/travel;walk=true;reverse=true;action='walk'}
 else {reverse=true;action=actor.kind==='drill'?'drill':actor.kind==='guard'?'watch':actor.kind==='companion'?'bond':'wait'}
 const sample=sampleRoute(route,k),heading=Math.atan2(sample.d[0],-sample.d[1])+(reverse?Math.PI:0);
 const gait=motion&&walk?Math.sin(t*(actor.kind==='drill'?7.8:6.1)+actor.phase*13):0;
 const gesture=motion&&!walk?(action==='drill'?Math.sin(t*5.3+actor.phase*12):action==='work'?Math.sin(t*4.2):action==='watch'||action==='inspect'?Math.sin(t*.86+actor.phase*5)*.26:Math.sin(t*1.2)*.12):0;
 return {...sample,segmentK:sample.k,k,walk,reverse,action,heading,gait,gesture,human:actor.kind!=='rest',dog:['patrol','companion','rest'].includes(actor.kind),cargo:['forge','courier','salvage'].includes(actor.kind)&&walk&&!reverse};
}
export function effectAt(kind,t,index,motion=true){
 if(!motion)return .58;
 let q=((t%18)+18)%18;let p=kind==='forge'?(q>=4&&q<9?1:0.12)*Math.pow(Math.max(0,Math.sin(t*3.1+index*1.9)),12):kind==='signal'?Math.pow(Math.max(0,Math.sin(t*1.5)),7):.5+.5*Math.sin(t*1.6+index*.8);
 return clamp(p,0,1);
}
