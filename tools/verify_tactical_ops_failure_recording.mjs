import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createServer } from "vite";
const server = await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:"custom"});
const {campaignObjective}=await server.ssrLoadModule("/tactical-ops-src/host/operationAuthority.ts");
const {isColdRun}=await server.ssrLoadModule("/tactical-ops-src/host/campaignC1.ts");
const {isDeadAirRun}=await server.ssrLoadModule("/tactical-ops-src/host/campaignC11.ts");
await server.close();

// Execute the actual TS handler in isolation; no backend or UI mocking framework.
const source = readFileSync(new URL("../tactical-ops-src/store/battleStore.ts", import.meta.url), "utf8");
const bundle = readFileSync(new URL("../js/tactical_ops.js", import.meta.url), "utf8");
function extractHandler() {
  const marker = "const finishIfNeeded = async (g: number) => {";
  const start = source.indexOf(marker);
  assert.ok(start >= 0, "finishIfNeeded handler missing");
  let pos = start + marker.length, depth = 1;
  for (; pos < source.length && depth; pos++) {
    if (source[pos] === "{") depth++;
    else if (source[pos] === "}") depth--;
  }
  assert.equal(depth, 0, "Unbalanced handler");
  return source.slice(start + marker.indexOf("async"), pos).replace("async (g: number) =>", "async (g) =>");
}
const factory = new Function("get", "set", "getMissionDef", "DEAD_RELAY", "sfx", "wait", "runGen", "isOnlineAuthorityRun", "campaignObjective", "isColdRun", "isDeadAirRun", "return " + extractHandler() + ";");
async function finish(missionId, outcome = "defeat", generation = 1, invoked = generation, verified = false, cold = false, dead = false) {
  let saves = 0, campaignSaves=0, coldSaves=0, deadSaves=0;
  const state = { screen: "battle", busy: false, selectedMissionId: missionId, battle: { outcome },
    currentRunKey:dead?"campaign_c11_dead_"+"a".repeat(32):cold?"campaign_c1_cold_"+"a".repeat(32):verified?"campaign_verified_v1_"+missionId.replaceAll("-","_")+"_"+"a".repeat(32):null,
    settleC11:()=>{deadSaves++;return Promise.resolve();},
    settleC1:()=>{coldSaves++;return Promise.resolve();},
    saveCampaignResult:()=>{campaignSaves++;return Promise.resolve();},
    saveFieldResult: () => { saves++; return Promise.resolve(); } };
  const defs = {
    "field-relay-hold": { activity: "FIELD_OP", operationId: "field-ops" },
    "dead-relay-courier": { activity: "CANON", operationId: "dead-relay" },
    "broken-signal-breach": { activity: "CANON", operationId: "broken-signal" },
  };
  const handler = factory(() => state, value => Object.assign(state, value),
    id => defs[id] || null, { operationId: "dead-relay" }, () => {}, async () => {}, generation,
    id => typeof id === "string" && id.startsWith("field_online_"),campaignObjective,isColdRun,isDeadAirRun);
  const completed = await handler(invoked);
  return { screen: state.screen, saves, completed, ...(verified?{campaignSaves}:{}), ...(cold?{coldSaves}:{}), ...(dead?{deadSaves}:{}) };
}
test("Field Op defeat records the result once", async () => {
  assert.deepEqual(await finish("field-relay-hold"), { screen: "results", saves: 1, completed: true });
});
test("Dead Relay failure must not record a Field Op", async () => {
  assert.deepEqual(await finish("dead-relay-courier"), { screen: "results", saves: 0, completed: true });
});
test("ordinary mission defeat remains on defeat screen", async () => {
  assert.deepEqual(await finish("broken-signal-breach"), { screen: "defeat", saves: 0, completed: true });
});
test("victory is unaffected", async () => {
  assert.deepEqual(await finish("field-relay-hold", "victory"), { screen: "sector", saves: 0, completed: true });
});
test("stale generation cannot auto-record", async () => {
  assert.deepEqual(await finish("field-relay-hold", "defeat", 2, 1), { screen: "battle", saves: 0, completed: true });
});
test("Verified campaign victory and defeat auto-settle only through campaign authority", async () => {
  for (const id of ["broken-signal-breach","dead-relay-courier"]) for(const outcome of ["victory","defeat"])
    assert.deepEqual(await finish(id,outcome,1,1,true),{screen:"results",saves:0,completed:true,campaignSaves:1});
});
test("Stale campaign completion never settles another run", async () => {
  assert.deepEqual(await finish("broken-signal-breach","victory",2,1,true),{screen:"battle",saves:0,completed:true,campaignSaves:0});
});
test("production bundle has the guard and valid JavaScript", () => {
  assert.ok(!bundle.includes("fieldOp&&t().saveFieldResult()"));
  assert.ok(bundle.includes("r?.activity===`FIELD_OP`&&t().saveFieldResult()"));
  assert.doesNotThrow(() => new Function(bundle));
});

test("Cold Approach terminal settlement is isolated and generation-safe", async () => {
  for (const outcome of ["victory","defeat"]) {
    assert.deepEqual(await finish("silent-route-cold-approach",outcome,1,1,false,true),{screen:"results",saves:0,completed:true,coldSaves:1});
    assert.deepEqual(await finish("silent-route-cold-approach",outcome,2,1,false,true),{screen:"battle",saves:0,completed:true,coldSaves:0});
  }
});

test("Dead Air terminal settlement never routes to legacy, field, or Cold rewards", async () => {
  for (const outcome of ["victory","defeat"]) {
    assert.deepEqual(await finish("silent-route-dead-air",outcome,1,1,false,false,true),{screen:"results",saves:0,completed:true,deadSaves:1});
    assert.deepEqual(await finish("silent-route-dead-air",outcome,2,1,false,false,true),{screen:"battle",saves:0,completed:true,deadSaves:0});
  }
});
