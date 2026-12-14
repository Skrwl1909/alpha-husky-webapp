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

test("Courier lens uses exactly one fresh acknowledged hit and disarms on end",async()=>{
  const vite=await createServer({configFile:false,server:{middlewareMode:true},cacheDir:"node_modules/.vite-courier-observer"});
  try {
    const o=await vite.ssrLoadModule("/tactical-ops-src/ui/combatPresentation/observer.ts");
    const m=await vite.ssrLoadModule("/tactical-ops-src/ui/combatPresentation/tacticalLens.ts");
    const actor={id:"alpha",team:"ally",role:"alpha",c:3,r:3,hp:50};
    const target={id:"h2",team:"enemy",c:3,r:4,hp:33};
    const hit={type:"damage",unitId:"h2",amount:7,text:"-7"};
    const input={runId:"courier",revision:2,frameIndex:0,missionId:"dead-relay-courier",
      before:{units:[actor,target],activeId:"alpha"},after:{units:[actor,{...target,hp:26}]},events:[hit],
      skillId:"alpha-rend",interrupted:false,contactMs:290};
    const before=structuredClone(input);
    assert.equal(m.tacticalExchange(input).kind,"rend");
    assert.equal(m.tacticalExchange({...input,missionId:"field-relay-intercept"}).kind,"rend");
    assert.equal(m.tacticalExchange({...input,skillId:"alpha-strike"}).kind,"strike");
    assert.equal(m.tacticalExchange({...input,skillId:"alpha-howl"}),null);
    assert.equal(m.tacticalExchange({...input,interrupted:true}),null);
    assert.equal(m.tacticalExchange({...input,reducedMotion:true}),null);
    assert.equal(m.tacticalExchange({...input,events:[{...hit,amount:9}]}),null);
    assert.equal(m.tacticalExchange({...input,events:[hit,hit]}),null);
    assert.equal(m.tacticalExchange({...input,missionId:null}),null);
    assert.deepEqual(input,before);
    const lens=m.tacticalLens(m.tacticalExchange(input));
    assert(lens.zoom>1 && lens.zoom<=1.86);
    assert(Math.abs(lens.x)<=50*(lens.zoom-1) && Math.abs(lens.y)<=50*(lens.zoom-1));
    const p=m.tacticalDamping();
    assert.equal(p[0],0);assert.equal(p.at(-1),1);assert(p.every((x,i)=>!i||x>=p[i-1]));
    o.setCombatPresentationAB(true,false);
    o.observeConfirmedCombatFrame(input);
    assert.equal(o.readCombatPresentation().exchange.contact,false);
    o.confirmCombatPresentationContact({...input,revision:1},hit.unitId);
    o.confirmCombatPresentationContact(input,"unrelated");
    assert.equal(o.readCombatPresentation().exchange.contact,false);
    o.confirmCombatPresentationContact(input,hit.unitId);
    assert.equal(o.readCombatPresentation().exchange.contact,true);
    o.endCombatPresentation(input.runId);
    assert.equal(o.readCombatPresentation().exchange,null);
    o.observeConfirmedCombatFrame(input);
    assert.equal(o.readCombatPresentation().exchange,null);
    o.observeConfirmedCombatFrame({...input,revision:3});
    o.resetCombatPresentation(input.runId);
    assert.equal(o.readCombatPresentation().exchange,null);
    o.setCombatPresentationAB(false);
  } finally {await vite.close();}
});

test("Courier posture cannot move the foot baseline or skip the planted stride finish",async()=>{
  const vite=await createServer({configFile:false,server:{middlewareMode:true},cacheDir:"node_modules/.vite-courier-pose"});
  try {
    const {hybridIdleSlices,hybridStrideCell,hybridSkinScale}=await vite.ssrLoadModule("/tactical-ops-src/ui/combatPresentation/tacticalPose.ts");
    for(let i=0;i<32;i++)for(const side of [false,true])for(const ready of [false,true]){
      const slices=hybridIdleSlices(i/32,side,ready);
      assert.equal(slices[0].y0,0);
      assert.deepEqual(slices.at(-1),{from:160,to:184,y0:160,y1:184,shift:0});
      for(const [j,row] of slices.entries()){
        assert(row.y1>row.y0);
        assert(Math.abs(row.shift)<=2);
        if(j)assert.equal(slices[j-1].y1,row.y0,"no holes between slices");
      }
    }
    for(const duration of [92,140,188,256]){
      const frames=new Set(Array.from({length:duration+1},(_,i)=>hybridStrideCell(i,duration,2)));
      assert.deepEqual([...frames],[2,3,4,5,6,7,8,9,1]);
      assert.equal(hybridStrideCell(duration,duration,2),1);
    }
    assert(hybridSkinScale(.5)<hybridSkinScale(1));
    assert.equal(hybridSkinScale(2),hybridSkinScale(1));
  } finally {await vite.close();}
});

test("stance and contact share the accepted endpoint; manifest does not guess skins",async()=>{
  const vite=await createServer({configFile:false,server:{middlewareMode:true},cacheDir:"node_modules/.vite-tactical-physicality"});
  try{
    const p=await vite.ssrLoadModule("/tactical-ops-src/ui/combatPresentation/tacticalPose.ts");
    const m=await vite.ssrLoadModule("/tactical-ops-src/ui/combatPresentation/tacticalCharacterManifest.ts");
    const points=[{offset:0,translate:"-10px 0"},{offset:.5,translate:"0 -10px"},{offset:1,translate:"0 0"}];
    const snapshot=structuredClone(points);
    const travel=p.groundedTraversalFrames(points);
    assert.deepEqual(points,snapshot);
    assert.deepEqual(travel.map(f=>f.translate),["-10px 0","0 -10px","0 0","0 0"]);
    assert.deepEqual(travel.map(f=>f.offset),[0,.44,.88,1]);
    assert.equal(p.hybridStrideCell(140*p.plantProgress,140,2),1,"plant exactly where position stops, not after it");
    assert.deepEqual(p.hitBodyImpulse(140,1,-1),{x:0,y:0});
    assert.deepEqual(p.hitBodyImpulse(0,Number.NaN,1),{x:0,y:0});
    for(const [x,y] of [[1,1],[-1,0],[0,-1],[-1,-1]])for(let t=0;t<140;t+=5){
      const o=p.hitBodyImpulse(t,x,y), slices=p.anchoredBodySlices(o.x,o.y);
      assert.equal(Math.sign(o.x),Math.sign(x));
      assert.deepEqual(slices.at(-1),{from:160,to:184,y0:160,y1:184,shift:0});
      for(let i=1;i<slices.length;i++){
        assert.equal(slices[i-1].y1,slices[i].y0);
        assert(slices[i].y0<slices[i].y1);
      }
    }
    for(const key of ["default","lunarhowl","frostborn","bloodmoon_whisper"]){
      const pack=m.characterPack(key);
      assert.equal(pack.cell.footY,180);
      for(const group of Object.values(pack.poses))assert(group.every(n=>n>=0&&n<pack.cell.columns*pack.cell.rows));
      for(const direction of m.directions)assert.match(m.characterAtlasUrl(pack,direction),/^\/images\/tactical_ops\/[a-z0-9_]+\/(front|left|right|back)\.webp$/);
    }
    for(const key of [null,"__proto__","toString","https://evil.example/a","future_skin"])assert.equal(m.characterPack(key),null);
    assert.equal(m.characterPack("default"),m.characterPack("lunarhowl"));
    assert.equal(m.characterPack("default").authored.left,undefined);
  }finally{await vite.close();}
});
