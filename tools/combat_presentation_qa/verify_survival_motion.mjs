/** Existing Tactical Ops UI over a complete recorded strict-store Field worker run. */
import assert from "node:assert/strict";
import {readFileSync,mkdirSync,writeFileSync} from "node:fs";
import {createServer} from "vite";
import {chromium} from "playwright";
import {captureFrames} from "./capture_frames.mjs";

const tape=JSON.parse(readFileSync("tools/fixtures/combat-presentation/field-survival.json","utf8"));
const factoryField=process.env.MOTION_SURVIVAL_QA_FACTORY==="1";
const fieldSkin=process.env.MOTION_SURVIVAL_QA_SKIN==="default"?"default":"frostborn";
const fieldAtlas=fieldSkin==="default"?"default_combat_v1_living_v1":"frostborn_v1_living_v1";
const scene=`
import React from "react";
import {createRoot} from "react-dom/client";
import {TacticalApp} from "/tactical-ops-src/ui/App.tsx";
import {useBattleStore as store} from "/tactical-ops-src/store/battleStore.ts";
import {getSkill} from "/tactical-ops-src/data/skills.ts";
import {parseState} from "/tactical-ops-src/host/foundationProgression.ts";
import {TACTICAL_CSS} from "/tactical-ops-src/styles.ts";
import {setCombatPresentationAB} from "/tactical-ops-src/ui/combatPresentation/observer.ts";
import {setTacticalHybridComparison} from "/tactical-ops-src/ui/combatPresentation/TacticalHybrid.ts";

const tape=${JSON.stringify(tape)};
const variant=new URLSearchParams(location.search).get("mode");
const hybrid=${process.env.UNIFIED_PRESENTATION_QA==="1"};
setCombatPresentationAB(hybrid||variant==="B");
if(hybrid){
 setTacticalHybridComparison(variant==="B");
 window.__PROFILE__={tacticalEquippedSkinKey:${JSON.stringify(fieldSkin)}};
}
const style=document.createElement("style");style.textContent=TACTICAL_CSS;document.head.append(style);
let cursor=0;
const calls=[], errors=[], motion=new Set();
const clone=structuredClone;
const key=(o)=>JSON.stringify(Object.keys(o).sort());
function equal(a,b){
 if(a===null||b===null||typeof a!=="object"||typeof b!=="object")return a===b;
 return key(a)===key(b)&&Object.keys(a).every(k=>equal(a[k],b[k]));
}
window.apiPost=async(path,body)=>{
 calls.push({path,body});
 if(path.endsWith("/recover/state"))
  return cursor>0?{...clone(tape.steps[cursor-1].response),recover:{...clone(tape.steps[cursor-1].response.recover),frames:[]}}:clone(tape.initial);
 if(path.endsWith("/recover/command")){
  const next=tape.steps[cursor];
  if(!next||!equal(body,next.request)){errors.push({body,expected:next?.request});throw Error("Field command drift");}
  cursor++;
  return clone(next.response);
 }
 if(path.endsWith("/mission/start"))return clone(tape.resume);
 if(path.endsWith("/mission/continue")){
  if(cursor!==tape.steps.length||body.runId!==tape.initial.recover.runId){errors.push({body});throw Error("Unexpected settlement");}
  return clone(tape.result);
 }
 if(path.endsWith("/tactical-foundation/state"))return {ok:true,data:clone(tape.resume.data)};
 return {ok:false,code:"isolated_test"};
};
const state=parseState(tape.resume.data);if(!state)throw Error("invalid recorded progression");
store.setState({screen:"war-table",progression:state,foundationCompleted:true,progressionStatus:"ready",onboardingEnabled:true});
const mount=document.getElementById("mount");
new MutationObserver(records=>{
 for(const {target} of records)if(target.dataset?.motionPath&&target.getAnimations().some(a=>a.effect?.getKeyframes?.().some(f=>f.translate)))motion.add(target.dataset.motionPath);
}).observe(mount,{attributes:true,attributeFilter:["data-motion-path"],subtree:true});
window.qa={store,calls,errors,motion,cursor:()=>cursor,name:id=>getSkill(id).name,open:()=>store.getState().openOperationBrief(tape.missionId)};
if (${process.env.HOUND_FACTORY_QA==="1"}){
 const seen=new Set(); window.qa.houndFactory=[];
 const observe=()=>mount.querySelectorAll('[data-sheet="skirmisher-maul"]').forEach(n=>{
  const impact=store.getState().impactId;
  const enemy=store.getState().enemyScene;
  const row={actor:n.dataset.motionUnit,pose:n.dataset.unitPose,target:enemy?.targetId,impact,
   dx:enemy?enemy.to.c-enemy.from.c:0,dy:enemy?enemy.to.r-enemy.from.r:0,
   animation:n.querySelector('.t-attack-frames')?.style?.backgroundImage};
  const k=JSON.stringify(row);if(!seen.has(k)){seen.add(k);window.qa.houndFactory.push(row);}
 });
 new MutationObserver(observe).observe(mount,{childList:true,subtree:true,attributes:true,attributeFilter:['data-sheet','data-unit-pose']});
}
createRoot(mount).render(React.createElement(TacticalApp));
`;
const server=await createServer({configFile:false,cacheDir:"node_modules/.vite-survival-motion",
 optimizeDeps:{noDiscovery:true,include:["react","react-dom","react-dom/client","react/jsx-dev-runtime","zustand","lucide-react"]},
 server:{host:"127.0.0.1",port:0,hmr:false},plugins:[{name:"survival-motion-fixture",
 configureServer(v){v.middlewares.use((req,res,next)=>{
  if(!req.url?.startsWith("/?mode="))return next();
  res.setHeader("Content-Type","text/html");
  res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#071017}</style><div id="tacticalOpsRoot" data-open="1"><div id="mount" style="height:100%"></div></div><script type="module" src="/@survival-motion"></script>');
 });},resolveId(id){if(id==="/@survival-motion")return "\0survival-motion";},load(id){if(id==="\0survival-motion")return scene;}}]});
await server.listen();
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||"/tmp/chromium",args:["--no-sandbox"]});
const state=b=>({outcome:b.outcome,activeId:b.activeId,round:b.round,unitTurn:b.unitTurn,objective:b.objective,
 units:b.units.map(u=>({id:u.id,hp:u.hp,c:u.c,r:u.r,defeated:u.defeated,hasActed:u.hasActed,hasMoved:u.hasMoved,cooldowns:u.cooldowns,statuses:u.statuses}))});
const cases=[];
const output=process.env.MOTION_SURVIVAL_QA_OUT||"../evidence/motion-survival";
mkdirSync(output,{recursive:true});
try{
 for(const variant of ["A","B"]){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:"+server.httpServer.address().port+"/?mode="+variant);
  await page.waitForFunction(()=>window.qa);
  await page.evaluate(()=>qa.open());
  await page.getByRole("button",{name:/^(RESUME SQUAD SURVIVAL|DEPLOY SQUAD)$/}).click();
  await page.locator(".t-field").waitFor();
  if(factoryField&&variant==="B")await page.locator(`.t-token.alpha canvas[data-unit-skin="${fieldSkin}"][data-unit-atlas="${fieldAtlas}"]`).waitFor();
  assert.deepEqual(state(await page.evaluate(()=>qa.store.getState().battle)),state(tape.initial.recover.battle));
  const unified=process.env.UNIFIED_PRESENTATION_QA==="1";
  if(unified){
   await page.locator(`.t-token.ally.alpha canvas[data-unit-skin="${fieldSkin}"]`).waitFor({state:"attached"});
   assert.equal(await page.locator("[data-tactical-hybrid]").count(),variant==="B"?1:0);
  }
  const stop=await captureFrames(page,process.env.UNIFIED_CAPTURE,"field-"+variant);
  if(process.env.UNIFIED_CAPTURE)await page.waitForTimeout(1000);
  const snapshots=[];
  for(const [i,step] of tape.steps.entries()){
   const command=step.request.command;
   if(command.type==="move")await page.getByRole("button",{name:new RegExp(`^Move to ${command.c},${command.r}(\\.|$)`)}).click();
   else if(command.type==="skip")await page.getByRole("button",{name:/^(skip|end turn)/i}).click();
   else if(command.type==="skill"){
    const name=await page.evaluate(id=>qa.name(id),command.skillId);
    await page.locator(".t-actions button").filter({has:page.locator(".name",{hasText:name})}).click();
    if(command.targetId)await page.locator(`.t-unit-hit[data-unit-id="${command.targetId}"]`).click();
   } else throw Error(command.type);
   await page.waitForFunction(i=>qa.cursor()===i+1&&!qa.store.getState().busy,i,{timeout:22000});
   const after=state(await page.evaluate(()=>qa.store.getState().battle));
   assert.deepEqual(after,state(step.response.recover.battle),variant+" command "+i);
   const goal=step.response.recover.battle.objective;
   if(goal?.type==="SURVIVE"&&step.response.recover.battle.outcome==="ongoing"){
    const count=goal.duration-goal.progress;
    assert.equal(await page.locator(".t-obj-chip .t-objective-summary").innerText(),`${count} ${count===1?"ROUND":"ROUNDS"} LEFT`);
   }
   snapshots.push(after);
  }
  await page.waitForFunction(()=>qa.store.getState().fieldResult?.settlementReceipt?.status==="CONFIRMED");
  const final=await page.evaluate(()=>({calls:qa.calls,errors:qa.errors,motion:[...qa.motion],houndFactory:qa.houndFactory,result:qa.store.getState().fieldResult}));
  assert.deepEqual(errors,[]);
  assert.deepEqual(final.errors,[]);
  assert.equal(final.calls.filter(x=>x.path.endsWith("/mission/continue")).length,1);
  assert.equal(final.result.xpGranted,8);
  assert.equal(final.result.bonesGranted,16);
  assert.equal(final.result.settlementReceipt.runId,tape.result.settlementReceipt.runId);
  if(variant==="A"&&!unified)assert.deepEqual(final.motion,[]);
  else assert(final.motion.length>=3);
  if(variant==="B")assert.deepEqual(snapshots,cases[0].snapshots);
  if(process.env.HOUND_FACTORY_QA==="1"){
    if(variant==="A")assert.equal(final.houndFactory.length,0);
    else assert(final.houndFactory.some(r=>r.actor==="h4"&&r.target==="alpha"&&r.impact==="alpha"&&r.pose==="contact"&&r.dy===0&&r.animation?.includes("skirmisher-maul.webp")),"confirmed lateral h4 → Alpha Maul must paint candidate contact");
    console.log("HOUND_FIELD",variant,JSON.stringify(final.houndFactory));
  }
  if(process.env.UNIFIED_CAPTURE)await page.waitForTimeout(700);
  await stop();
  cases.push({variant,snapshots,motion:final.motion,houndFactory:final.houndFactory,result:final.result});
  await page.screenshot({path:output+"/"+variant+".png"});
  console.log("PASS",variant,tape.steps.length,"real Survival worker commands;",final.motion.length,"visual paths; identical receipt +8 XP/+16 Bones");
  await page.close();
 }
 writeFileSync(output+"/results.json",JSON.stringify({worker:tape.workerSha256,cases},null,2));
}finally{await browser.close();await server.close();}
