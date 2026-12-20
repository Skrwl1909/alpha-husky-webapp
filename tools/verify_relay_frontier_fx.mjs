import {readFile} from "node:fs/promises";
import {runInNewContext} from "node:vm";
import {EventEmitter} from "node:events";
import assert from "node:assert/strict";
let reduced=false, drawn=0, removed=0;
const hooks=new Map(), images=[], textures=new Map(), noop=()=>{};
const canvas=new Proxy({createRadialGradient:()=>({addColorStop:noop})},{get:(target,key)=>target[key]??(()=>{drawn++;})});
const doc={hidden:false,createElement:()=>({getContext:()=>canvas}),documentElement:{classList:{contains:()=>true}},body:{classList:{contains:()=>true}},
 addEventListener:(k,f)=>hooks.set(k,f),removeEventListener:(k,f)=>{if(hooks.get(k)===f)hooks.delete(k);}};
const window={document:doc,matchMedia:()=>({get matches(){return reduced;}})};
runInNewContext(await readFile(new URL("../js/relay_frontier_fx.js",import.meta.url),"utf8"),{window});
function image(){
 const v={visible:true,destroy(){removed++;}};
 for(const k of ["setOrigin","setFlip","setDepth","setPosition","setScale","setAlpha","setTint","clearTint","setDisplaySize","setRotation"])v[k]=()=>v;
 v.setTexture=k=>{v.key=k;return v;};
 v.setVisible=b=>{v.visible=b;return v;};
 images.push(v);return v;
}
const scene={rfLite:true,events:new EventEmitter(),add:{image},textures:{
 exists:k=>textures.has(k),addCanvas:(k,c)=>textures.set(k,c),remove:k=>textures.delete(k)}};
const pose=()=>({x:40,y:60,active:true,visible:true,frame:{name:1},texture:{key:"actor"},scaleX:1,scaleY:1,alpha:1,
 setVisible(v){this.visible=v;return this;},body:{x:40,y:60},ah:{type:"chaser"}});
const fx=window.AlphaRelayFrontierFX.create(scene), p=pose(), e=pose();
const active=()=>images.filter(v=>v.visible);
const frames=(n=1)=>{for(let i=0;i<n;i++)scene.events.emit("update",i,16.7);};
assert.equal(textures.size,6);assert.ok(drawn>0);const baked=drawn;
assert.ok(fx.isLite());
for(const [name,range] of [["strike",86],["rend",104],["howl",130]]){
 fx.cast(name,p,0,range);frames();assert.ok(active().some(v=>v.key==="rf_effect_"+name));
 assert.equal(active().filter(v=>v.key!=="actor").length,1);
 fx.clear();assert.equal(active().length,0);
}
fx.cast("rend",p,0,104);fx.hit("rend",e,p,false);frames();
assert.equal(e.visible,false,"Lite retains the hit reaction");
assert.deepEqual([e.x,e.y,e.body.x,e.body.y],[40,60,40,60]);
scene.rfLite=false;fx.changeQuality();
assert.equal(e.visible,true,"Switching restores both actor sprites");
assert.equal(active().length,0);
fx.cast("howl",p,0,130);frames();
assert.ok(active().some(v=>v.key==="rf_effect_runes"));
for(let i=0;i<100;i++)fx.hit("rend",e,p,true);
frames();assert.ok(active().length<=40,"Full pool stays bounded during repeated hits");
frames(60);assert.equal(active().length,0,"All combat FX expire");
reduced=true;fx.cast("howl",p,0,130);frames();
assert.ok(fx.isLite());assert.equal(p.visible,true);assert.equal(active().length,1);
doc.hidden=true;hooks.get("visibilitychange")();assert.equal(active().length,0);
doc.hidden=false;assert.equal(drawn,baked,"No canvas paths are generated during gameplay");
scene.events.emit("shutdown");assert.equal(scene.events.listenerCount("update"),0);
assert.equal(textures.size,0);assert.equal(removed,images.length);assert.equal(hooks.size,0);
console.log("PASS Lite/Full/Reduced Motion, capped quads, no frame-time path generation, pose restoration, expiry, shutdown");
