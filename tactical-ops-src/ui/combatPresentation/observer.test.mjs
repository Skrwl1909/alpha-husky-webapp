/** Run from the frontend root: node --test tactical-ops-src/ui/combatPresentation/observer.test.mjs. */
import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {createServer} from "vite";

test("RC4 acceptance follows fresh confirmed damage only; unsupported snapshots keep V3",async()=>{
  const vite=await createServer({configFile:false,server:{middlewareMode:true},cacheDir:"node_modules/.vite-rc4-observer"});
  try {
    const observer=await vite.ssrLoadModule("/tactical-ops-src/ui/combatPresentation/observer.ts");
    const tape=JSON.parse(readFileSync("tools/fixtures/combat-presentation/dead-air-direct.json","utf8"));
    const item=tape.cues.find(c=>c.skillId==="alpha-rend");
    const next=tape.steps[item.stepIndex].response.combat;
    const prior=tape.steps.slice(0,item.stepIndex).findLast(s=>s.response.combat).response.combat;
    const frame=next.frames[item.frameIndex];
    const input={runId:next.runId,missionId:"silent-route-dead-air",revision:next.revision,frameIndex:item.frameIndex,
      before:item.frameIndex?next.frames[item.frameIndex-1].battle:prior.battle,after:frame.battle,events:frame.events,
      skillId:frame.skillId,interrupted:!!frame.interrupted,contactMs:252};
    const select=observer.selectConfirmedCombatFrame;
    assert.equal(select(input)?.attacker,"alpha-rend");
    assert.equal(select(input)?.target,null,"RC4 Bulwark never replaces a DISRUPTOR");
    assert.equal(select({...input,interrupted:true}),null);
    assert.equal(select({...input,reducedMotion:true}),null);
    assert.equal(select({...input,allowDefaultAlpha:false}),null);
    assert.equal(select({...input,contactMs:0}),null);
    assert.equal(select({...input,skillId:"alpha-rend:other"}),null);
    assert.equal(select({...input,events:[]}),null);
    const hit=input.events.find(e=>e.type==="damage");
    assert.equal(select({...input,events:[...input.events,{...hit,unitId:"another-target"}]}),null);
    assert.equal(select({...input,events:input.events.map(e=>e===hit?{...hit,amount:1}:e)}),null);
    assert.equal(observer.observeConfirmedCombatFrame(input),null,"default off");
    observer.setCombatPresentationAB(true);
    assert.equal(observer.observeConfirmedCombatFrame(input),null,"missing/unloaded atlas");
    assert.equal(observer.readCombatPresentation().active,null);
    observer.setCombatPresentationAB(false);
    // The UI browser test verifies real WebP decoding separately. Here supply
    // deterministic dimensions to exercise replay fences with a clip ready.
    const originalImage=globalThis.Image;
    globalThis.Image=class {
      set src(url){
        this.naturalWidth=url.includes("bulwark-hit")?720:url.includes("bulwark-down")?864:1008;
        this.naturalHeight=640;
        queueMicrotask(()=>this.onload());
      }
      async decode(){}
    };
    try {
      observer.setCombatPresentationAB(true);
      await observer.preloadCombatPresentationAssets();
      assert.equal(observer.observeConfirmedCombatFrame(input)?.attacker,"alpha-rend");
      assert.equal(observer.readCombatPresentation().active.phase,"approach");
      assert.equal(observer.observeConfirmedCombatFrame(input),null,"duplicate with ready assets");
      assert.equal(observer.observeConfirmedCombatFrame({...input,revision:input.revision-1}),null,"stale with ready assets");
      assert.equal(observer.readCombatPresentation().active.phase,"approach");
      observer.confirmCombatPresentationContact({...input,revision:input.revision-1},hit.unitId);
      observer.confirmCombatPresentationContact(input,"wrong-target");
      assert.equal(observer.readCombatPresentation().active.phase,"approach");
      observer.confirmCombatPresentationContact(input,hit.unitId);
      assert.equal(observer.readCombatPresentation().active.phase,"contact");
      observer.endCombatPresentation("other-run");
      assert.equal(observer.readCombatPresentation().active.phase,"contact");
      observer.endCombatPresentation(input.runId);
      assert.equal(observer.readCombatPresentation().active,null);
      assert.equal(observer.observeConfirmedCombatFrame(input),null,"finished frame ignored");
      assert.equal(observer.observeConfirmedCombatFrame({...input,revision:input.revision+1,reducedMotion:true}),null);
    } finally {
      observer.setCombatPresentationAB(false);
      if(originalImage===undefined)delete globalThis.Image;
      else globalThis.Image=originalImage;
    }
  } finally {await vite.close();}
});

test("renderer paths are admitted once, preserve accepted endpoints, and never route through a unit",async()=>{
  const vite=await createServer({configFile:false,server:{middlewareMode:true},cacheDir:"node_modules/.vite-rc4-observer"});
  try {
    const m=await vite.ssrLoadModule("/tactical-ops-src/ui/combatPresentation/motion.ts");
    const o=await vite.ssrLoadModule("/tactical-ops-src/ui/combatPresentation/observer.ts");
    const u={id:"moving",team:"ally",c:1,r:1,move:4};
    const blocker={id:"block",team:"enemy",c:2,r:1,move:1};
    const input={runId:"run-confirmed",revision:1,frameIndex:0,missionId:"field-relay-intercept",
      before:{units:[u,blocker]},after:{units:[{...u,c:3},blocker]},events:[{type:"move",unitId:u.id}],
      skillId:null,interrupted:false,contactMs:0};
    const unchanged=structuredClone(input);
    const paths=m.planConfirmedTraversals(input);
    assert.equal(paths.length,1);
    assert.deepEqual(paths[0].path,[{c:1,r:1},{c:1,r:2},{c:2,r:2},{c:3,r:2},{c:3,r:1}]);
    assert.equal(m.traversalFacing(paths[0].path[0],paths[0].path[1]),"front");
    assert.deepEqual(input,unchanged);
    assert.deepEqual(m.planConfirmedTraversals({...input,reducedMotion:true}),[]);
    assert.deepEqual(m.planConfirmedTraversals({...input,interrupted:true}),[]);
    assert.deepEqual(m.planConfirmedTraversals({...input,events:[{type:"status",unitId:u.id}]}),[]);
    assert.deepEqual(m.planConfirmedTraversals({...input,before:{units:[{...u,move:3},blocker]}}),[]);
    assert.deepEqual(o.observeConfirmedPresentation(input),[],"adapter default off outside production entry");
    o.setCombatPresentationAB(true,false);
    assert.equal(o.observeConfirmedPresentation(input).length,1);
    assert.deepEqual(o.observeConfirmedPresentation(input),[],"repeated worker frame cannot play twice");
    assert.equal(Object.keys(o.readCombatPresentation().traversals).length,1);
    o.resetCombatPresentation(input.runId);
    assert.deepEqual(o.readCombatPresentation().traversals,{});
    assert.deepEqual(o.observeConfirmedPresentation(input),[],"a rejoin does not replay old traversal");
    assert.equal(o.observeConfirmedPresentation({...input,revision:2}).length,1);
    o.setCombatPresentationAB(false);
  } finally {await vite.close();}
});
