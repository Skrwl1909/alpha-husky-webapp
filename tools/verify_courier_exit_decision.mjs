import assert from "node:assert/strict";
import {createServer} from "vite";
const v=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:"custom"});
try {
 const {courierExitDecision:cue}=await v.ssrLoadModule("/tactical-ops-src/ui/courierExitDecision.ts");
 const types=await v.ssrLoadModule("/tactical-ops-src/combat/types.ts");
 const {reachableCells}=await v.ssrLoadModule("/tactical-ops-src/combat/movement.ts");
 const {chooseAiAction}=await v.ssrLoadModule("/tactical-ops-src/combat/ai.ts");
 const unit=(id,c,r,extra={})=>({id,name:id,c,r,hp:50,maxHp:50,team:id==="courier"?"enemy":"ally",move:2,statuses:[],skillIds:[],cooldowns:{},hasMoved:false,hasActed:false,defeated:false,...extra});
 const board=(units,exit={c:4,r:2})=>({outcome:"ongoing",activeId:"courier",units,objective:{type:"INTERCEPT",targetId:"courier",exit}});
 let checks=0;
 for(const contract of [null,{rulesetVersion:"tactical-intent-vnext.0"}]){
  types.selectAcceptedBattleRules(contract);
  const near=board([unit("courier",2,2)]);
  const before=JSON.stringify(near);
  assert.equal(cue(near).state,"reachable"); checks++;
  assert.deepEqual(cue(near).route,[{c:2,r:2},{c:3,r:2},{c:4,r:2}]);checks++;
  assert.equal(JSON.stringify(near),before);checks++;
  assert.deepEqual(chooseAiAction(near),{type:"move",to:{c:4,r:2}});checks++;
  const slow=structuredClone(near);slow.units[0].statuses=[{type:"SPD_DOWN",duration:2,value:0.6}];
  assert.equal(cue(slow).state,"reachable");checks++;
  const occupied=structuredClone(near);occupied.units.push(unit("alpha",4,2));
  assert.equal(cue(occupied).summary,"EXIT OCCUPIED");checks++;
  assert.deepEqual(cue(occupied).route,[]);checks++;
  assert(!reachableCells(occupied.units[0],occupied.units).some(c=>c.c===4&&c.r===2));checks++;
  const far=board([unit("courier",1,2)]);
  assert.equal(cue(far).summary,"3 CELLS TO EXIT");checks++;
  const detour=board([unit("courier",1,2),unit("alpha",2,2)]);
  assert.equal(cue(detour).summary,"5 CELLS TO EXIT");checks++;
  const route=cue(detour).route;
  assert.equal(route.length,6);checks++;
  assert(route.every((p,i)=>!(p.c===2&&p.r===2)&&(i===0||Math.abs(p.c-route[i-1].c)+Math.abs(p.r-route[i-1].r)===1)));checks++;
  assert(reachableCells(detour.units[0],detour.units,5).some(c=>c.c===4&&c.r===2)&&!reachableCells(detour.units[0],detour.units,4).some(c=>c.c===4&&c.r===2));checks++;
  const blocked=board([unit("courier",0,0),unit("alpha",1,0),unit("shadow",0,1)]);
  assert.equal(cue(blocked).summary,"ROUTE BLOCKED");checks++;
  assert.deepEqual(cue(blocked).route,[]);checks++;
  assert.equal(cue({...near,outcome:"defeat"}),null);checks++;
  assert.equal(cue({...near,objective:{type:"HOLD"}}),null);checks++;
  assert.equal(cue({...near,units:[unit("courier",4,2)]}),null);checks++;
 }
 console.log(`PASS ${checks} exact board decision checks on accepted 8×5 and 10×7 rules`);
}finally{await v.close()}
