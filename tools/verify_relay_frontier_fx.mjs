import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { EventEmitter } from "node:events";
import assert from "node:assert/strict";
let reduced=false, paints=0, destroys=0;
const hooks=new Map();
const doc={hidden:false,documentElement:{classList:{contains:()=>false}},
  addEventListener:(k,f)=>hooks.set(k,f),removeEventListener:(k,f)=>{if(hooks.get(k)===f)hooks.delete(k);}};
const window={document:doc,matchMedia:()=>({matches:reduced})};
runInNewContext(await readFile(new URL("../js/relay_frontier_fx.js",import.meta.url),"utf8"),{window});
const graphics={destroy(){destroys++;}};
for(const k of ["clear","setDepth","fillStyle","lineStyle"])graphics[k]=()=>graphics;
for(const k of ["fillPoints","lineBetween","strokeCircle","strokeEllipse"])graphics[k]=()=>{paints++;return graphics;};
const scene={rfLite:false,events:new EventEmitter(),add:{graphics:()=>graphics}};
const fx=window.AlphaRelayFrontierFX.create(scene), p={x:20,y:30}, e={x:40,y:60};
function frame(n=1){for(let i=0;i<n;i++)scene.events.emit("update",i,16.7);}
function count(f){const prev=paints;f();return paints-prev;}
assert.ok(count(()=>{fx.cast("strike",p,1,86);frame();})>0);
assert.ok(count(()=>{fx.hit("rend",e,p,true);frame();})>0);
for(let i=0;i<100;i++)fx.hit("rend",e,p,true);
assert.ok(count(()=>frame())<400,"Crowded impact frame should remain bounded");
fx.clear();
const full=count(()=>{fx.cast("howl",p,0,120);frame();});
fx.clear();reduced=true;
const lite=count(()=>{fx.cast("howl",p,0,120);frame();});
assert.ok(lite>0&&lite<full,"Reduced Motion uses fewer primitives");
frame(45);
assert.equal(count(()=>frame()),0,"Effects expire");
fx.cast("howl",p,0,120);doc.hidden=true;hooks.get("visibilitychange")();doc.hidden=false;
assert.equal(count(()=>frame()),0,"Visibility transition clears effects");
scene.events.emit("shutdown");assert.equal(scene.events.listenerCount("update"),0);
assert.equal(hooks.size,0);fx.dispose();assert.equal(destroys,1);
console.log("Relay Frontier FX: distinct casts, bounded draw calls, reduced motion, expiration, background and scene cleanup PASS (mock graphics)");
