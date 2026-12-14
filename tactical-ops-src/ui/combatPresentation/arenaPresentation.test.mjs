import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "vite";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";

test("canonical skin is local and live only; an Arena frame cannot invent a route",async()=>{
 const vite=await createServer({configFile:false,server:{middlewareMode:true},cacheDir:"node_modules/.vite-arena-visual-proof"});
 try{
  const {confirmedArenaEdges,arenaOwnSkinKey,isArenaLocalAppearanceSlot}=await vite.ssrLoadModule("/tactical-ops-src/ui/combatPresentation/arenaPresentation.ts");
  const rows=JSON.parse(gunzipSync(readFileSync("tools/fixtures/tactical-arena-v1-browser.json.gz")));
  const old=rows.find(r=>r.path.endsWith("/start")).result.match;
  const moved=rows.find(r=>r.path.endsWith("/command")).result.match;
  const original=structuredClone(old), delivered=structuredClone(moved);
  const alpha=old.battle.units.find(u=>u.id==="0:0"), rival=old.battle.units.find(u=>u.id==="1:0");
  assert(isArenaLocalAppearanceSlot(alpha));
  assert(!isArenaLocalAppearanceSlot(rival));
  assert(!isArenaLocalAppearanceSlot({...alpha,defId:"other"}));
  assert(!isArenaLocalAppearanceSlot({...alpha,sprite:"/assets/skins/another.webp"}));
  assert.equal(arenaOwnSkinKey({equippedBattleSkinKey:"frostborn"},true),"frostborn");
  assert.equal(arenaOwnSkinKey({equippedBattleSkinKey:"frostborn"},false),null);
  assert.equal(arenaOwnSkinKey({equippedBattleSkinKey:"external-unknown"},true),null);
  assert.deepEqual(confirmedArenaEdges(old,{...moved,id:"other"}),{});
  assert.deepEqual(confirmedArenaEdges(old,{...moved,revision:old.revision}),{});
  assert.deepEqual(confirmedArenaEdges(old,{...moved,log:old.log}),{});
  const step=structuredClone(old);step.revision++;step.log.push({actorId:alpha.id,team:alpha.team,command:"move",events:[]});
  const target=step.battle.units.find(u=>u.id===alpha.id);target.c++;
  const edges=confirmedArenaEdges(old,step);
  assert.deepEqual(edges[alpha.id]?.path,[{c:alpha.c,r:alpha.r},{c:alpha.c+1,r:alpha.r}]);
  target.c++;
  assert.equal(confirmedArenaEdges(old,step)[alpha.id],undefined,"no preview route for a multi-cell move");
  assert.deepEqual(old,original);
  assert.deepEqual(moved,delivered);
 }finally{await vite.close();}
});
