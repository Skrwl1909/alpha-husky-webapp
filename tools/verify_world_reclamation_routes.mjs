/** Exercise the real MapActivityRouter and V3 projection with recorded catalog
 * and disposable destination doubles. This is a dispatch contract, not live play. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { NODE_IDS, REGION_NODES, projectFrontier } from "../world-map-v3/24v-rc1/js/progression.js";
const { nodes }=JSON.parse(readFileSync(new URL("../map.json",import.meta.url)));
const trace=[];
const called=(name)=>(...args)=>{trace.push([name,...args]);return true;};
let unlocked=true, relay=false, known=true;
const w={WorldExploration:{
 getSnapshot:()=>({valid:known}),canOpenDeadRelay:()=>relay,showDeadRelayLocked:called("relay help"),
}};
for(const [mod,name] of Object.entries({Influence:"influence",BloodMoon:"tower",Oracle:"oracle",HowlTreasury:"treasury",
 SignalBroker:"relay",Siege:"siege",Slots:"recovery",BrokenContracts:"contracts",Fortress:"moonlab",
 Dojo:"dojo",FactionHQ:"hq",Forge:"forge"}))w[mod]={open:called(name)};
vm.runInNewContext(readFileSync(new URL("../js/map_activity_router.js",import.meta.url),"utf8"),{window:w,console});
const router=w.MapActivityRouter,catalog=Object.fromEntries(nodes.map(n=>[n.id,n]));
router.configure({getNode:id=>catalog[id],isNodeUnlocked:()=>unlocked,closeMap:called("close"),openLocked:called("requirements"),
 openBuilding:called("building"),openAlphaDen:called("den"),openArchiveNodeSheet:called("archive")});
const expected={alpha_network_hq:"hq",alpha_den:"den",vault_forge:"forge",howl_treasury:"treasury",chain_gate:"building",
 abandoned_wallets:"recovery",testnet_wastes_dojo:"dojo",broken_contracts:"contracts",burned_archive:"archive",
 dead_relay_exchange:"relay",edge_of_chain:"siege",phantom_nodes:"influence",blood_moon_tower:"tower",
 moon_lab:"moonlab",oracle_void_doorway:"oracle"};
assert.deepEqual(new Set(NODE_IDS),new Set([...Object.keys(expected),"world_exploration"]));
assert.deepEqual(new Set(nodes.map(n=>n.id)),new Set(Object.keys(expected)));
assert.equal(REGION_NODES.locked_horizons.length,0);
relay=true;
for(const [id,target] of Object.entries(expected)){
 trace.length=0;
 assert.equal(router.entryAccess(id), "ready",id);
 assert.equal(await router.open(id),true,id);
 assert.deepEqual(trace.map(e=>e[0]),["close",target],id);
 if(id==="chain_gate")assert.equal(trace[1][1],"chain_gate");
}
unlocked=false;
for(const id of ["edge_of_chain","phantom_nodes","blood_moon_tower","oracle_void_doorway"]){
 trace.length=0;
 assert.equal(router.entryAccess(id),"ready",id+" is a readable destination, not proof of participation");
 await router.open(id);
 assert.deepEqual(trace.map(e=>e[0]),["close",expected[id]]);
}
trace.length=0;
assert.equal(router.entryAccess("moon_lab"),"requirements");
await router.open("moon_lab");
assert.deepEqual(trace.map(e=>e[0]),["close","requirements"]);
assert.equal(router.entryAccess("not-a-node"),"unknown");
known=false;
assert.equal(router.entryAccess("dead_relay_exchange"),"unknown");
known=true;relay=false;
assert.equal(router.entryAccess("dead_relay_exchange"),"locked");
const input={catalog,entryAccess:Object.fromEntries(nodes.map(({id})=>[id,router.entryAccess(id)])),
 exploration:{valid:true,canOpenDeadRelay:false},
 objective:{resolved:true,nodeId:"dead_relay_exchange"}};
const view=projectFrontier(input);
assert.equal(view.locations.blood_moon_tower.access,"ready");
assert.equal(view.locations.oracle_void_doorway.access,"ready");
assert.equal(view.locations.dead_relay_exchange.access,"locked","objective must not override the authoritative gate");
assert.equal(view.locations.world_exploration.access,"ready");
assert.equal(projectFrontier({...input,firstSessionBloodMoon:true}).locations.blood_moon_tower.access,"objective");
console.log("PASS: 15 catalog dispatches; no destination bypass; Siege both region states; known, unknown and locked Relay; FTUE Tower");
