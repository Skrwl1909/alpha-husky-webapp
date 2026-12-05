/**
 * Actual V3 browser input + store + host parser over a recorded, isolated C1.1
 * gateway transcript. Browser transport does not access any live API.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import {createServer} from "vite";
import {chromium} from "playwright";
const tapePath=process.env.COMBAT_TAPE||"tools/fixtures/combat-presentation/dead-air-direct.json";
const tape=JSON.parse(fs.readFileSync(tapePath,"utf8"));
const serve=process.env.COMBAT_QA_SERVE==="1";
// Public hosted integration has the same zero-request mode as production.
// The original default still requires actual authored artwork.
const productionFallback=process.env.COMBAT_QA_ART==="off";
const fingerprint=()=>{
 const hash=createHash("sha256");
 const files=(root)=>fs.readdirSync(root,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(file=>{
  const loc=path.join(root,file.name);return file.isDirectory()?files(loc):file.isFile()?[loc]:[];
 });
 for(const f of [...files("tactical-ops-src"),...files("images/tactical_ops/combat_presentation_rc4"),tapePath,import.meta.filename]){
  hash.update(f+"\0");hash.update(fs.readFileSync(f));hash.update("\0");
 }
 return hash.digest("hex");
};
const sourceFingerprint=fingerprint();
const out=path.resolve(process.env.COMBAT_QA_OUT||"../ab-evidence");
fs.mkdirSync(out,{recursive:true});
const commands=tape.steps.filter(x=>x.action==="command");
const start=tape.steps.find(x=>x.action==="start"), first=tape.steps.find(x=>x.action==="state"&&x.response.combat);
const settle=tape.steps.find(x=>x.action==="settle");
const trace=tape.steps.flatMap((step,i)=>step.action!=="command"?[]:(step.response.combat.frames||[]).flatMap((frame,f)=>
  ["alpha-strike","alpha-rend"].includes(frame.skillId)?frame.events.filter(x=>x.type==="damage").map(event=>({
    step:i,frame:f,ordinal:step.response.combat.revision-1,clip:frame.skillId,target:event.unitId,
    lethal:frame.battle.units.find(u=>u.id===event.unitId)?.hp===0,
    before:(f?step.response.combat.frames[f-1].battle:commands[step.response.combat.revision-2]?.response.combat.battle||first.response.combat.battle).units.find(u=>u.id===event.unitId)?.hp,
    after:frame.battle.units.find(u=>u.id===event.unitId)?.hp,
  })):[]));
assert(trace.length);
const preferred=trace.filter(item=>item.target.endsWith("-h1"));
const landmarks=(preferred.length?preferred:trace).filter((x,i,all)=>i===0||x.lethal&&!all.slice(0,i).some(a=>a.lethal));
const entry=`
import React from "react";
import {createRoot} from "react-dom/client";
import {TacticalApp} from "/tactical-ops-src/ui/App.tsx";
import {useBattleStore as store} from "/tactical-ops-src/store/battleStore.ts";
import {getSkill} from "/tactical-ops-src/data/skills.ts";
import {TACTICAL_CSS} from "/tactical-ops-src/styles.ts";
import {setCombatPresentationAB,preloadCombatPresentationAssets} from "/tactical-ops-src/ui/combatPresentation/observer.ts";
import {disableOptionalCombatArt} from "/tactical-ops-src/ui/combatPresentation/atlas.ts";
if (${productionFallback}) disableOptionalCombatArt();
const params=new URLSearchParams(location.search);
const variant=params.get("variant")==="B";
setCombatPresentationAB(variant);
const tape=${JSON.stringify(tape)};
const tapeSteps=tape.steps.filter(x=>x.action==="command");
const start=tape.steps.find(x=>x.action==="start"), first=tape.steps.find(x=>x.action==="state"&&x.response.combat);
const initial=tape.steps.find(x=>x.action==="state"&&!x.response.combat);
const settle=tape.steps.find(x=>x.action==="settle");
const style=document.createElement("style");style.textContent=TACTICAL_CSS;document.head.append(style);
let cursor=0;
const errors=[], calls=[];
const copy=x=>structuredClone(x);
function compare(expected,actual){
 const keys=o=>Object.keys(o).sort();
 if(expected===null||actual===null||typeof expected!=="object"||typeof actual!=="object")return expected===actual;
 return JSON.stringify(keys(expected))===JSON.stringify(keys(actual))&&keys(expected).every(k=>compare(expected[k],actual[k]));
}
function checked(step,body,requestId=false){
 const expected=copy(step.request);
 if(requestId)expected.requestId=body.requestId;
 if(!compare(expected,body)){errors.push({expected,body});throw Error("Gateway request drift");}
 const data=copy(step.response);
 if(requestId&&data.receipt){
   if(data.deadAir.canonicalReport?.receiptId===data.receipt.requestId)data.deadAir.canonicalReport.receiptId=body.requestId;
   data.receipt.requestId=body.requestId;
 }
 return data;
}
window.apiPost=async(p,body)=>{
 if(!p.includes("/campaign/dead-air/"))return {ok:false,code:"isolated_browser_fixture"};
 const action=p.split("/").at(-1);
 calls.push({action,body});
 if(action==="state"){
  if(!body.runId)return checked(initial,body);
  if(!cursor)return checked(first,body);
  const mid=tape.resume;
  if(mid&&mid.afterCommands===cursor)return checked(mid,body);
  const current=tapeSteps[cursor-1].response;
  return {...copy(current),combat:{...copy(current.combat),frames:[]}};
 }
 if(action==="start")return checked(start,body,true);
 if(action==="command"){
  const data=checked(tapeSteps[cursor],body);
  cursor++;
  return data;
 }
 if(action==="settle"){
  if(cursor!==tapeSteps.length)throw Error("early settle");
  return checked(settle,body,true);
 }
 errors.push({action,body}); throw Error("Unrecorded route");
};
const progression={version:1,revision:first.response.deadAir.progressionRevision,completed:true,foundationStage:"completed",activeRunId:null,
 campaignC1Preview:{version:1,activeRunId:null},operations:{"broken-signal":{status:"cleared",missions:{},activeMissionRun:null}}};
store.setState({screen:"war-table",progression,foundationCompleted:true,progressionStatus:"ready",onboardingEnabled:true});
window.QA={store,errors,calls,preloadCombatPresentationAssets,cursor:()=>cursor,begin:()=>store.getState().enterC11(first.response.deadAir),
 rejoin:()=>{const snapshot=tapeSteps[cursor-1].response.deadAir;store.getState().backToHub();return store.getState().enterC11(snapshot);},
 skillName:id=>getSkill(id).name,
 samples:[],
 traversals:new Set(),
 observeTraversals(){
  const observer=new MutationObserver(records=>{
   for(const record of records){
    const node=record.target,path=node?.dataset?.motionPath;
    if(path){
     const animation=node.getAnimations().find(a=>a.effect?.getKeyframes?.().some(f=>f.translate));
     if(animation)this.traversals.add(path);
    }
   }
  });
  observer.observe(document.getElementById("mount"),{subtree:true,attributes:true,attributeFilter:["data-motion-path"]});
 },
 monitor(target){
  const samples=[];
  this.samples=samples;
  function tick(){
   if(window.QA.samples!==samples)return;
   const s=store.getState(),unit=s.battle.units.find(u=>u.id===target);
   const nodes=[...document.querySelectorAll("[data-rc4-clip]")];
   samples.push({t:performance.now(),hp:s.displayHp[target]??unit?.hp,
     float:(s.floats||[]).filter(f=>f.unitId===target).map(f=>[f.kind,f.text,f.defeatText??null]),
     clips:nodes.map(n=>[n.dataset.rc4Clip,n.dataset.rc4Phase,n.dataset.rc4Frame])});
   requestAnimationFrame(tick);
  }
  tick();
 },
 state(){
  const s=store.getState(), b=s.battle;
  return {battle:b,objective:s.c11Objective,receipt:s.c11Receipt,signed:s.c11State?.canonicalReport,busy:s.busy,screen:s.screen};
 }};
QA.observeTraversals();
createRoot(document.querySelector("#mount")).render(React.createElement(TacticalApp));
if(params.has("manual"))requestAnimationFrame(()=>void QA.begin());
`;
const vite=await createServer({configFile:false,cacheDir:"node_modules/.vite-c11-rc4-ab",optimizeDeps:{noDiscovery:true,include:["react","react-dom","react-dom/client","react/jsx-dev-runtime","zustand","lucide-react"]},server:{host:"127.0.0.1",port:serve?Number(process.env.COMBAT_QA_PORT||4173):0,strictPort:serve,hmr:false},
 plugins:[{name:"c11-ab-fixture",configureServer(v){v.middlewares.use((req,res,next)=>{
  if(req.url==="/guide"){
   const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
   const list=commands.map((step,i)=>{
    const cmd=step.request.command;
    const before=(i?commands[i-1]:first).response.combat.battle;
    const actor=before.units.find(u=>u.id===before.activeId)?.name;
    const target=before.units.find(u=>u.id===cmd.targetId)?.name;
    return "<li>"+esc(actor+" · "+(cmd.type==="move"?`Move to ${cmd.c},${cmd.r}`:cmd.type==="skill"?`${cmd.skillId.replace(/^(alpha|koda|shadow)-/,"").replaceAll("-"," ")}${target?" → "+target:""}`:cmd.type))+"</li>";
   }).join("");
   res.setHeader("Content-Type","text/html");
   return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#131d25;color:#fff;font:16px/1.45 system-ui;max-width:42rem;margin:2rem auto;padding:0 1rem}a{color:#8ee8ff}li{margin:.24rem 0}</style><h1>Dead Air · A/B</h1><p>Local, constrained recording of one verified Dead Air run, not a general combat server. Follow the same moves in each tab. An off-tape action is refused without advancing the run. Skip each field transmission when needed. Refreshing an A or B tab restarts the recorded run.</p><p><a target="_blank" href="/?variant=A&amp;manual=1">Play A · original</a> · <a target="_blank" href="/?variant=B&amp;manual=1">Play B · RC4</a></p><ol>'+list+'</ol>');
  }
  if(!req.url?.startsWith("/?variant="))return next();
  res.setHeader("Content-Type","text/html");
  res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#071017}</style><div id="tacticalOpsRoot" data-open="1"><div id="mount" style="height:100%"></div></div><script type="module" src="/@c11ab"></script>');
 });},resolveId(id){if(id==="/@c11ab")return "\0c11ab";},load(id){if(id==="\0c11ab")return entry;}}]});
await vite.listen();
if(serve){
 const base="http://127.0.0.1:"+vite.httpServer.address().port;
 console.log(base+"/guide");
 await new Promise(done=>{process.once("SIGINT",done);process.once("SIGTERM",done);});
 await vite.close();
 process.exit(0);
}
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||"/tmp/chromium",args:["--no-sandbox"]});
const stableBattle=b=>({outcome:b.outcome,round:b.round,turn:b.turn,activeId:b.activeId,objective:b.objective,
 units:b.units.map(u=>({id:u.id,hp:u.hp,defeated:u.defeated,c:u.c,r:u.r,hasMoved:u.hasMoved,hasActed:u.hasActed,cooldowns:u.cooldowns,statuses:u.statuses}))});
function domTiming(samples,cue){
 const before=samples.find(x=>x.hp===cue.before);
 const contact=samples.find(x=>x.hp===cue.after&&x.float.some(f=>f[0]==="dmg"));
 const clip=samples.find(x=>x.clips.some(([name,phase])=>name===cue.clip&&phase==="contact"));
 const down=samples.find(x=>x.float.some(f=>f[2]));
 return {before:before?.t??null,contact:contact?.t??null,clip:clip?.t??null,down:down?.t??null,
  timingDeltaMs:clip&&contact?clip.t-contact.t:null, contactFrame:clip?.clips.find(([name])=>name===cue.clip)?.[2]??null, maxRafGapMs:Math.max(0,...samples.slice(1).map((frame,i)=>frame.t-samples[i].t)), clips:[...new Set(samples.flatMap(x=>x.clips.map(a=>a[0])))]};
}
async function record(page,dir){
 fs.mkdirSync(dir,{recursive:true});
 const cdp=await page.context().newCDPSession(page),frames=[];
 cdp.on("Page.screencastFrame",({sessionId,data,metadata})=>{
  void cdp.send("Page.screencastFrameAck",{sessionId}).catch(()=>{});
  const name=String(frames.length).padStart(5,"0")+".jpg";
  fs.writeFileSync(path.join(dir,name),Buffer.from(data,"base64"));
  frames.push({file:name,epochSeconds:metadata.timestamp});
 });
 await cdp.send("Page.startScreencast",{format:"jpeg",quality:85,everyNthFrame:1});
 return async()=>{await cdp.send("Page.stopScreencast");await cdp.detach();fs.writeFileSync(path.join(dir,"frames.json"),JSON.stringify(frames,null,2));return frames.length;};
}
async function clearTransmission(page){
 const skip=page.locator("[data-campaign-transmission]").getByRole("button",{name:/^skip/i}).first();
 if(await skip.isVisible())await skip.click({timeout:2000}).catch(()=>{});
}
async function doInput(page,command,verifyCancel=false){
 const button=(name)=>page.getByRole("button",{name});
 if(command.type==="move")return button(new RegExp(`^Move to ${command.c},${command.r}(\\.|$)`)).click();
 if(command.type==="skill"){
  const name=await page.evaluate(id=>QA.skillName(id),command.skillId);
  const action=page.locator(".t-actions button").filter({has:page.locator(".name",{hasText:name})});
  await action.click();
  if(command.targetId){
   if(verifyCancel){
    const before=await page.evaluate(()=>QA.calls.length);
    assert.equal(await page.locator(".t-unit-hit.is-legal-target").count()>0,true);
    await page.getByRole("button",{name:"Cancel targeting"}).click();
    assert.equal(await page.evaluate(()=>QA.calls.length),before,"legal target/cancel mode only changes local steering");
    await action.click();
   }
   await page.locator(`.t-unit-hit[data-unit-id="${command.targetId}"]`).click();
  }
  return;
 }
 if(command.type==="skip")return button(/^(skip|end turn)/i).click();
 const labels={inspect:"Inspect terminal",pickup:"Pick up key",extract:"Extract bearer"};
 assert(labels[command.type],command.type);
 return button(labels[command.type]).click();
}
const manualSmoke=process.env.COMBAT_QA_MANUAL_SMOKE==="1";
const scenarios=manualSmoke?[]:process.env.COMBAT_VARIANTS ? JSON.parse(process.env.COMBAT_VARIANTS) :
 [{v:"A",w:390},{v:"B",w:390},{v:"B",w:320,motion:"reduce",rejoin:true},{v:"B",w:430,blocked:true}];
const result=[];
try{
 if(manualSmoke){
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const report=[];
  page.on("pageerror",error=>report.push(error.message));
  page.on("console",message=>{if(message.type()==="error")report.push(message.text());});
  const base="http://127.0.0.1:"+vite.httpServer.address().port;
  await page.goto(base+"/guide");
  assert.equal(await page.locator("ol li").count(),commands.length);
  const manual=await page.locator("a").first().getAttribute("href");
  await page.goto(base+manual);
  try{await page.waitForFunction(()=>window.QA?.state().screen==="battle",null,{timeout:8000});}catch(e){
    console.error(report,await page.evaluate(()=>({url:location.href,s:window.QA?.state().screen,e:window.QA?.store.getState().c1Error,calls:window.QA?.calls})));
    throw e;
  }
  assert.equal(await page.locator(".t-grid > *").count(),70);
  console.log("PASS manual A auto-entry and",commands.length,"instructions");
  await page.close();
 }
 for(const {v,w,motion="no-preference",rejoin=false,blocked=false} of scenarios){
  const key=`${v}-${w}-${motion}${blocked?"-blocked":""}`, page=await browser.newPage({viewport:{width:w,height:844},isMobile:true,hasTouch:true,reducedMotion:motion});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  const assetRequests=[];
  page.on("request",r=>{if(r.url().includes("/combat_presentation_rc4/")&&r.url().endsWith(".webp"))assetRequests.push(r.url());});
  if(blocked)await page.route("**/combat_presentation_rc4/*.webp",route=>route.abort("failed"));
  await page.goto("http://127.0.0.1:"+vite.httpServer.address().port+"/?variant="+v);
  await page.waitForFunction(()=>window.QA);
  await page.evaluate(()=>QA.begin());
  try{await page.locator(".t-field").waitFor();}catch(error){console.error("ENTRY",await page.evaluate(()=>({screen:QA.state().screen,error:QA.store.getState().c1Error,calls:QA.calls,errors:QA.errors})),errors);throw error;}
  assert.equal(await page.locator(".t-grid > *").count(),70,"10 x 7 authoritative board");
  await page.locator(".t-cell.move").first().waitFor();
  const firstUsableMs=await page.evaluate(()=>performance.now());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,"battle does not overflow the viewport");
  const initial=await page.evaluate(()=>QA.state());
  if(v==="B"&&motion!=="reduce"){
   await page.evaluate(()=>QA.preloadCombatPresentationAssets());
  }
  assert.deepEqual(initial.battle.units.filter(u=>u.team==="ally").map(u=>u.id).sort(),[...tape.source.squadIds].sort());
  assert.deepEqual(stableBattle(initial.battle),stableBattle(first.response.combat.battle));
  const checks=[], timing=[];
  for(const [i,step] of commands.entries()){
   const command=step.request.command;
   await clearTransmission(page);
   if(rejoin&&i===(tape.resume?.afterCommands??15)){
    await page.evaluate(()=>QA.rejoin());
    await page.waitForFunction(()=>QA.state().screen==="battle"&&!QA.state().busy);
    const again=await page.evaluate(()=>QA.state());
    assert.deepEqual(stableBattle(again.battle),stableBattle(commands[i-1].response.combat.battle),"rejoined current saved revision");
    assert.equal(await page.locator("[data-rc4-clip],[data-motion-path]").count(),0,"rejoin does not replay old presentation");
   }
   const cue=landmarks.find(x=>x.ordinal===i);
   let stop;
   if(cue){
    await page.evaluate(target=>QA.monitor(target),cue.target);
    if(w===390&&motion!=="reduce"&&!blocked&&process.env.COMBAT_CAPTURE!=="0"){
     stop=await record(page,path.join(out,key,`command-${i+1}`));
     await page.waitForTimeout(160);
    }
   }
   if(!cue&&i===0&&w===390&&motion!=="reduce"&&!blocked&&process.env.COMBAT_CAPTURE!=="0"){
     stop=await record(page,path.join(out,key,`movement-command-${i+1}`));
     await page.waitForTimeout(150);
   }
   try{
    await doInput(page,command,i===commands.findIndex(s=>s.request.command.targetId));
    await page.waitForFunction(i=>QA.cursor()===i+1&&!QA.state().busy,i,{timeout:18000});
   } catch(error){
    console.error("FAILED",key,i+1,command,await page.evaluate(()=>({cursor:QA.cursor(),screen:QA.state().screen,busy:QA.state().busy,errors:QA.errors,tail:QA.calls.slice(-2)})));
    throw error;
   }
   if(stop&&!cue){await page.waitForTimeout(350);await stop();}
   const now=await page.evaluate(()=>QA.state());
   assert.deepEqual(stableBattle(now.battle),stableBattle(step.response.combat.battle),`${key} command ${i+1} canonical snapshot`);
   assert.deepEqual(now.objective,step.response.objective);
   checks.push({command,battle:now.battle,objective:now.objective});
   if(cue){
    const frames=stop?await stop():0;
    const event=domTiming(await page.evaluate(()=>{const samples=QA.samples;QA.samples=[];return samples;}),cue);
    assert(event.before!==null&&event.contact!==null,`${key} missing HP/float contact at ${i+1}`);
    if(v==="A"||motion==="reduce"||blocked||productionFallback)assert.equal(event.clips.length,0);
    else{
     if(cue.target.endsWith("-h1"))assert(event.clips.includes(cue.lethal?"hound-bulwark-down":"hound-bulwark-hit"),`${key} missing exact Bulwark response: ${JSON.stringify(event)}`);
     else assert(!event.clips.some(c=>c.startsWith("hound-bulwark")),`${key} wrong target identity`);
     assert(event.clip!==null,`${key} missing B clip at ${i+1}`);
     assert(Math.abs(event.timingDeltaMs)<=35,`${key} HP/float and clip contact diverged ${event.timingDeltaMs} ms`);
    }
    if(cue.lethal)assert(event.down!==null,`${key} missing real DOWN cue`);
    timing.push({cue,event,frames});
   }
  }
  await page.waitForFunction(()=>QA.state().receipt);
  const final=await page.evaluate(()=>({state:QA.state(),errors:QA.errors,calls:QA.calls}));
  const {requestId,...receipt}=final.state.receipt;
  const {requestId:ignore,...expectedReceipt}=settle.response.receipt;
  assert.deepEqual(receipt,expectedReceipt);
  const {receiptId,...signed}=final.state.signed;
  const {receiptId:recordedId,...expectedSigned}=settle.response.deadAir.canonicalReport;
  assert.equal(receiptId,requestId);
  assert.deepEqual(signed,expectedSigned);
  assert.deepEqual(final.errors,[]);
  assert.deepEqual(errors,[]);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(final.calls.filter(x=>x.action==="command").length,commands.length);
  if(rejoin)assert.equal(final.calls.filter(x=>x.action==="state"&&x.body.runId).length,2);
  if(result.length)assert.deepEqual(checks,result[0].checks);
  await page.screenshot({path:path.join(out,key+"-result.png")});
  const assetStats=await page.evaluate(()=>performance.getEntriesByType("resource").filter(x=>x.name.includes("/combat_presentation_rc4/")&&x.name.endsWith(".webp")).map(x=>({name:x.name.split("/").at(-1),transferBytes:x.transferSize,encodedBytes:x.encodedBodySize})));
  if(v==="A"||motion==="reduce"||productionFallback)assert.equal(assetRequests.length,0,"no optional art requested");
  else assert(assetRequests.length>=4,"four optional atlas requests expected");
  if(v==="B"&&motion!=="reduce"&&!blocked&&!productionFallback)assert(assetStats.reduce((a,b)=>a+b.encodedBytes,0)>0,"real atlases transferred");
  const traversals=await page.evaluate(()=>[...QA.traversals]);
  if(v==="A"||motion==="reduce")assert.deepEqual(traversals,[],"disabled/reduced must not animate traversal");
  else{
    assert(traversals.length>=5,"authority motion not observed on accepted tape");
    assert(traversals.some(p=>p.split(";").length>2),"no grounded multi-cell path observed");
    for(const p of traversals){
      const points=p.split(";").map(c=>c.split(",").map(Number));
      for(let j=1;j<points.length;j++)assert.equal(Math.abs(points[j][0]-points[j-1][0])+Math.abs(points[j][1]-points[j-1][1]),1);
    }
  }
  result.push({key,traversals,checks,timing,outcome:final.state.battle.outcome,receipt,rejoin,firstUsableMs,assetRequests:assetRequests.length,assetStats,signed});
  console.log("PASS",key,commands.length,"real gateway commands; cues",timing.map(x=>({clip:x.cue.clip,delta:x.event.timingDeltaMs,frames:x.frames,lethal:x.cue.lethal})));
  fs.writeFileSync(path.join(out,"results.json"),JSON.stringify({tape:tape.source,sourceFingerprint,landmarks,result},null,2));
  await page.close();
 }
 if(!manualSmoke)assert.equal(fingerprint(),sourceFingerprint,"source/atlas changed during A/B");
}finally{await browser.close();await vite.close();}
