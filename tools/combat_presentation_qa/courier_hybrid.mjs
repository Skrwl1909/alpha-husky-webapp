/** Courier round-trip using the existing signed-gateway tape; no live accounts. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {build,createServer} from "vite";
import {chromium} from "playwright";

const tape=JSON.parse(fs.readFileSync("tools/fixtures/combat-presentation/dead-relay-courier.json","utf8"));
const commands=tape.steps.filter(s=>s.route.endsWith("/command"));
const factory = process.env.COURIER_FACTORY==="1";
const out=path.resolve(process.env.COURIER_OUT||"../courier-proof");
const html='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body {margin:0;background:#080e17;height:100%}#mount{height:100%}</style><div id="tacticalOpsRoot" data-open="1"><div id="mount"></div></div><script type="module" src="/@courier-slice"></script>';
const entry=`
import React from "react";
import {createRoot} from "react-dom/client";
import {TacticalApp} from "/tactical-ops-src/ui/App.tsx";
import {useBattleStore as store} from "/tactical-ops-src/store/battleStore.ts";
import {getSkill} from "/tactical-ops-src/data/skills.ts";
import {TACTICAL_CSS} from "/tactical-ops-src/styles.ts";
import {setCombatPresentationAB} from "/tactical-ops-src/ui/combatPresentation/observer.ts";
import {setTacticalHybridComparison} from "/tactical-ops-src/ui/combatPresentation/TacticalHybrid.ts";
import {disableOptionalCombatArt} from "/tactical-ops-src/ui/combatPresentation/atlas.ts";
const p=new URLSearchParams(location.search);
disableOptionalCombatArt();
setCombatPresentationAB(true,false);
setTacticalHybridComparison(p.get("variant")!=="A");
if(p.has("lite"))document.documentElement.classList.add("ah-perf-lite");
if(p.get("skin")==="frostborn"||p.get("skin")==="default")window.__PROFILE__={tacticalEquippedSkinKey:p.get("skin")};
const tape=${JSON.stringify(tape)};
const steps=tape.steps;
const commandSteps=steps.filter(s=>s.route.endsWith("/command"));
const start=steps[1],open=steps[2],settle=steps.at(-1);
const copy=structuredClone;
const sorted=x=>Array.isArray(x)?x.map(sorted):x&&typeof x==="object"?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])):x;
let cursor=0,started=false,settled=false;
const errors=[],settlements=[],calls=[];
function accept(step,body){
 const exp=copy(step.request);
 if(step===start)exp.coreGameplayVersion=1; // Current client advertises support; the recorded authority binding remains frozen.
 if("requestId" in exp)exp.requestId=body.requestId;
 if(JSON.stringify(sorted(exp))!==JSON.stringify(sorted(body))){
  errors.push({expected:exp,body,route:step.route}); throw new Error("Courier tape request drift");
 }
 const data=copy(step.response);
 if(data.settlementReceipt?.requestId)data.settlementReceipt.requestId=body.requestId;
 return data;
}
window.apiPost=async(route,body)=>{
 calls.push(route);
 if(route===steps[0].route)return copy(settled?settle.response:started?start.response:steps[0].response);
 if(route===start.route){
  const res=accept(start,body);started=true;return res;
 }
 if(route===open.route)return accept(open,body);
 if(route===commandSteps[0].route){
  const res=accept(commandSteps[cursor],body);cursor++;return res;
 }
 if(route===settle.route){
  if(cursor!==commandSteps.length)throw new Error("Early settlement");
  const res=accept(settle,body);settled=true;
  settlements.push({body:{...body,requestId:"normalized"},result:res.campaignResult,receipt:{...res.settlementReceipt,requestId:"normalized"}});
  return res;
 }
 return {ok:false,code:"courier_qa_only"};
};
const style=document.createElement("style"); style.textContent=TACTICAL_CSS; document.head.append(style);
store.setState({screen:"war-table",progressionStatus:"ready",onboardingEnabled:true});
const qa={
 store,errors,calls,settlements, cursor:()=>cursor, skillName:id=>getSkill(id).name,
 open:async()=>{await store.getState().loadFoundationProgression();store.getState().openOperationBrief("dead-relay-courier");},
 state(){
  const s=store.getState(),b=s.battle;
  return {cursor,screen:s.screen,busy:s.busy,error:s.progressionError,battle:{round:b.round,turn:b.turn,outcome:b.outcome,
   objective:b.objective,activeId:b.activeId,
   units:b.units.map(({id,hp,c,r,hasMoved,hasActed,defeated,statuses,cooldowns})=>({id,hp,c,r,hasMoved,hasActed,defeated,statuses,cooldowns}))}};
 }
};
window.QA=qa;
createRoot(document.querySelector("#mount")).render(React.createElement(TacticalApp));
if(p.has("manual"))requestAnimationFrame(()=>void qa.open());
`;
const guide='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Courier A/B</title><h1>Dead Relay: The Courier (QA)</h1><p>Identical authority tape. No live writes.</p><a href="/?variant=A&manual=1&skin=frostborn">A – #432 presentation</a> · <a href="/?variant=B&manual=1&skin=frostborn">B – Hybrid 2.5D</a> · <a href="/?variant=B&manual=1&skin=frostborn&lite=1">B – Lite</a><ol>'+commands.map(({request:{command:c}})=>'<li>'+Object.values(c).join(' ')+'</li>').join('')+'</ol>';
if(process.env.COURIER_EXPORT){
 const dir=path.resolve(process.env.COURIER_EXPORT);fs.mkdirSync(dir,{recursive:true});
 await build({configFile:false,define:{"process.env.NODE_ENV":'"production"'},plugins:[{
   name:"courier-portable",resolveId:id=>id==="/courier-entry"?"\0courier-entry":null,
   load:id=>id==="\0courier-entry"?entry:null,
 }],build:{outDir:dir,emptyOutDir:false,minify:true,target:"es2020",lib:{entry:"/courier-entry",name:"CourierPortableQA",formats:["iife"],fileName:()=>"courier.js"}},logLevel:"warn"});
 fs.writeFileSync(path.join(dir,"index.html"),html.replace('<script type="module" src="/@courier-slice"></script>','<script defer src="/courier.js"></script>'));
 fs.writeFileSync(path.join(dir,"guide.html"),guide);
 process.exit(0);
}
const server=process.env.COURIER_STATIC_ORIGIN?null:await createServer({configFile:false,cacheDir:"node_modules/.vite-physicality-courier",optimizeDeps:{noDiscovery:true,include:["react","react-dom","react-dom/client","react/jsx-dev-runtime","zustand","lucide-react"]},server:{host:"127.0.0.1",port:Number(process.env.COURIER_QA_PORT||0),hmr:false},
 plugins:[{name:"courier-tape",configureServer(v){v.middlewares.use((req,res,next)=>{
  if(req.url==="/guide")return res.end(guide);
  if(!req.url?.startsWith("/?variant="))return next();
  res.setHeader("Content-Type","text/html");res.end(html);
 });},resolveId(id){if(id==="/@courier-slice")return "\0courier";},load(id){if(id==="\0courier")return entry;}}]});
await server?.listen();
const home=process.env.COURIER_STATIC_ORIGIN||"http://127.0.0.1:"+server.httpServer.address().port;
console.log(home+(server?"/guide":"/guide.html"));
if(process.env.COURIER_SERVE==="1")await new Promise(done=>process.once("SIGTERM",done));
else{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:["--no-sandbox","--autoplay-policy=no-user-gesture-required"]});
 const configs=process.env.COURIER_CASES||"A:320,A:390,A:430,B:320,B:390,B:430,L:390,R:390,F:390";
 fs.mkdirSync(out,{recursive:true});
 async function trial(caseSpec){
  const [variant,w,skin="frostborn"]=caseSpec.split(":"), width=Number(w);
  const height=({320:640,390:844,430:920})[width];
  const recording=process.env.COURIER_RECORD==="1"&&width===390&&["A","B"].includes(variant);
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:variant==="R"?"reduce":"no-preference"});
  const cdp=await page.context().newCDPSession(page);
  let resources=0;
  const files=new Map(),pages=[],errors=[],assetPaths=new Set();
  page.on("response",r=>{
   const u=new URL(r.url());
   if(u.origin===home&&r.ok()&&/\.(webp|png|jpg|jpeg|avif|gif|svg|ogg|mp3|wav|webm|mp4|woff2?|json)$/i.test(u.pathname))
     assetPaths.add(decodeURI(u.pathname).slice(1));
  });
  const geometry=[];
  page.on("pageerror",e=>errors.push(e.message));
  await cdp.send("Network.enable");
  cdp.on("Network.responseReceived",x=>{if(x.type==="Image"&&x.response.status===200)files.set(x.requestId,x.response.url);});
  cdp.on("Network.loadingFinished",x=>{if(files.has(x.requestId))resources+=x.encodedDataLength;});
  const oldPack=skin==="frostborn"?"frostborn_v1":"default_combat_v1";
  const newPack=oldPack+"_living_v1", factoryRequests=[], allyFactoryRequests=[];
  page.on("request",r=>{
    const p=new URL(r.url()).pathname;
    if(/^\/images\/tactical_ops\/(?:frostborn_v1|default_combat_v1)_living_v1\//.test(p))factoryRequests.push(p);
    else if(/^\/images\/tactical_ops\/(?:cnc|shadow)_living_v1\//.test(p))allyFactoryRequests.push(p);
  });
  if(variant==="F"||variant==="U")await page.route(`**/images/tactical_ops/${newPack}/back.webp`,r=>r.abort());
  if(variant==="F")await page.route(`**/images/tactical_ops/${oldPack}/back.webp`,r=>r.abort());
  if(variant==="M")await page.route(`**/images/tactical_ops/${newPack}/back.webp`,r=>r.fulfill({contentType:"image/png",body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==","base64")}));
  let webglContexts=0;
  await page.exposeBinding("auditCourierGL",()=>{webglContexts++;});
  await page.addInitScript(()=>{
    const native=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...rest){
      if(String(kind).includes("webgl"))void window.auditCourierGL();
      return native.call(this,kind,...rest);
    };
  });
  if(recording)await page.addInitScript(()=>{
   const native=AudioNode.prototype.connect;
   AudioNode.prototype.connect=function(node,...a){
    if(node===this.context.destination && this.context instanceof AudioContext){
     if(!window.courierAudio){
      const dest=this.context.createMediaStreamDestination();
      const rec=new MediaRecorder(dest.stream);
      const parts=[];
      rec.ondataavailable=e=>parts.push(e.data);
      rec.start();
      window.courierAudio={t0:Date.now(),dest,stop:()=>new Promise(done=>{
       rec.onstop=async()=>done(Array.from(new Uint8Array(await new Blob(parts).arrayBuffer())));rec.stop();
      })};
     }
     if(window.courierAudio.dest.context===this.context)native.call(this,window.courierAudio.dest);
    }
    return native.call(this,node,...a);
   };
  });
  await page.addInitScript(()=>{
   const decoded=new Map();
   window.courierImages=decoded;
   document.addEventListener("load",e=>{
    const img=e.target;
    if(img instanceof HTMLImageElement&&img.naturalWidth)decoded.set(img.currentSrc,[img.naturalWidth,img.naturalHeight]);
   },true);
  });
  const folder=path.join(out,variant+"-"+width);
  fs.mkdirSync(folder,{recursive:true});
  await page.goto(home+"/?variant="+variant+(variant==="L"?"&lite=1":"")+"&skin="+skin);
  await page.waitForFunction(()=>window.QA);
  await page.evaluate(()=>QA.open());
  const opening=page.locator("dialog[open] [data-origin-skip]");
  if(await opening.count())await opening.first().click();
  const transmission=page.getByRole("button",{name:"Skip transmission",exact:true});
  if(await transmission.isVisible())await transmission.first().click();
  try{await page.getByRole("button",{name:/deploy|begin/i}).last().click({timeout:5000});}catch(e){console.error("DEPLOY",await page.evaluate(()=>({state:QA.state(),errors:QA.errors,calls:QA.calls,text:document.body.innerText.slice(-2800)})));throw e;}
  try { await page.locator(".t-cell.move").first().waitFor({timeout:10000}); }
  catch(e){console.error("ENTER",JSON.stringify(await page.evaluate(()=>({state:QA.state(),errors:QA.errors,calls:QA.calls}))));throw e;}
  const actor=page.locator(".t-token.alpha > canvas.t-skinned-actor");
  if(variant==="F"){
    await page.locator(".t-token.alpha > img.body").waitFor();
    assert.equal(await actor.count(),0);
  }else if(variant!=="A"||skin==="frostborn"){
    await actor.waitFor({state:"attached"});
    assert.equal(await actor.getAttribute("data-unit-skin"),skin==="frostborn"?"frostborn":"default");
    if(factory&&variant==="B")await page.locator(`.t-token.alpha canvas[data-unit-atlas="${newPack}"]`).waitFor({timeout:6000});
    if(factory&&(variant==="U"||variant==="M")){
      await page.waitForFunction(dir=>performance.getEntriesByType("resource").some(e=>e.name.includes(dir+"/back.webp")),newPack);
      await page.waitForTimeout(450);
      assert.equal(await actor.getAttribute("data-unit-atlas"),oldPack,"broken or malformed Factory set retains the approved same-skin atlas");
    }
    const before=(await actor.getAttribute("data-courier-idle"));
    if(variant==="B")await page.waitForFunction(prev=>{const d=document.querySelector(".t-token.alpha>canvas")?.dataset.hybridIdle;return d!==undefined&&d!==prev;},before);
    else assert.equal(before,null);
  }
  assert.equal(await page.locator("[data-tactical-hybrid]").count(),variant==="A"?0:1);
  await cdp.send("HeapProfiler.collectGarbage");
  const heapOpen=await cdp.send("Runtime.getHeapUsage");
  const initial=await page.evaluate(()=>({t:performance.now(),battle:QA.state().battle}));
  assert.equal(await page.locator(".t-grid>i").count(),70);
  if(recording || process.env.COURIER_SHOTS==="1")await page.screenshot({path:path.join(folder,"idle.png")});
  await page.evaluate(()=>{
   const data=window.courierSamples=[];
   let last=performance.now();
   function frame(t){
    const s=QA.store.getState(), f=document.querySelector(".t-field");
    const alpha=f?.querySelector(".t-token.alpha>canvas");
    const strike=f?.querySelector(".t-choreo-travel>canvas.t-skinned-actor");
    data.push({t,epoch:Date.now(),dt:t-last,busy:s.busy,shot:f?.dataset.tacticalShot??null,impact:s.impactId??null,
     fx:s.combatFx[0]?.name??null,cursor:QA.cursor(),step:alpha?.dataset.unitPose==="stride"?alpha.dataset.unitFrame:null,
     idle:alpha?.dataset.hybridIdle??null,authoredIdle:alpha?.dataset.authoredIdle??null,atlas:alpha?.dataset.unitAtlas??null,attackAtlas:strike?.dataset.unitAtlas??null,attackFrameAtlas:strike?.dataset.unitFrameAtlas??null,attackDirection:strike?.dataset.facing??null,beat:strike?.dataset.unitBeat??null,attackFrame:strike?.dataset.unitFrame??null,
     skin:strike?.dataset.unitSkin??null,traversal:!!document.querySelector("[data-motion-path]")});
    last=t;requestAnimationFrame(frame);
   }
   requestAnimationFrame(frame);
  });
  const trace=[];
  if(recording){
   cdp.on("Page.screencastFrame",({data,metadata,sessionId})=>{
    void cdp.send("Page.screencastFrameAck",{sessionId}).catch(()=>{});
    const f="f"+String(trace.length).padStart(5,"0")+".jpg";
    fs.writeFileSync(path.join(folder,f),Buffer.from(data,"base64"));
    trace.push([f,metadata.timestamp]);
   });
   await cdp.send("Page.startScreencast",{format:"jpeg",quality:83,everyNthFrame:1,maxWidth:width,maxHeight:height});
   await page.waitForTimeout(3200);
  }
  let verifiedIdle=false;
  for(const [i,{request:{command:c}}] of commands.entries()){
   await page.waitForFunction(()=>!QA.state().busy);
   assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector(".t-field")).transform),"none");
   geometry.push(await page.locator(".t-cell.move,.t-unit-hit,.t-terminal").evaluateAll(els=>els.map(e=>{
     const b=e.getBoundingClientRect();return [e.getAttribute("aria-label"),...["x","y","width","height"].map(k=>Math.round(b[k]*100)/100)];
   })));
   if(c.type==="move")await page.getByRole("button",{name:new RegExp("^Move to "+c.c+","+c.r+"(?:$|\\.)")}).tap();
   else if(c.type==="skill"){
    const name=await page.evaluate(id=>QA.skillName(id),c.skillId);
    await page.locator(".t-act").filter({has:page.locator(".name").getByText(name,{exact:true})}).first().tap();
    if(c.targetId){
     const target=page.locator('.t-unit-hit.is-legal-target[data-unit-id="'+c.targetId+'"]');
     await target.tap();
    }
   } else throw new Error("Unexpected tape command");
   const frame=i===1?"rend":i===7?"strike":null;
   if(frame&&recording){
    await page.waitForFunction(v=>window.courierSamples.some(f=>f.cursor===v&&f.impact&&f.fx?.startsWith("alpha_")),i+1);
    await page.screenshot({path:path.join(folder,frame+".png")});
   }
   await page.waitForFunction(k=>QA.cursor()===k&&!QA.state().busy,i+1);
   if(factory&&variant==="B"&&!verifiedIdle&&await actor.getAttribute("data-unit-pose")==="idle"){
     await actor.and(page.locator("[data-authored-idle]")).waitFor({timeout:2500});
     const firstIdle=await actor.getAttribute("data-authored-idle");
     await page.waitForFunction(first=>document.querySelector(".t-token.alpha canvas")?.dataset.authoredIdle!==first,firstIdle);
     verifiedIdle=true;
     if(process.env.COURIER_SHOTS==="1")await page.screenshot({path:path.join(folder,"authored-idle.png")});
   }
   const snapshot=await page.evaluate(()=>QA.state());
   assert.equal(snapshot.error,null);
   pages.push(snapshot.battle);
  }
  if(await page.getByRole("button",{name:"SAVE VICTORY",exact:true}).count())await page.getByRole("button",{name:"SAVE VICTORY",exact:true}).click();
  await page.waitForFunction(()=>QA.settlements.length===1&&!QA.store.getState().progressionCommitPending);
  if(recording){
   await page.waitForTimeout(700);
   await cdp.send("Page.stopScreencast");
   const audio=await page.evaluate(async()=>window.courierAudio?{start:window.courierAudio.t0,bytes:await window.courierAudio.stop()}:null);
   if(audio){fs.writeFileSync(path.join(folder,"original.webm"),Buffer.from(audio.bytes));}
   fs.writeFileSync(path.join(folder,"capture.json"),JSON.stringify({trace,audioEpochMs:audio?.start??null}));
  }
  const evidence=await page.evaluate(()=>({b:QA.errors,settlement:QA.settlements[0],frames:courierSamples,images:[...courierImages.values()]}));
  if(recording)fs.writeFileSync(path.join(folder,"beats.json"),JSON.stringify([2,8,18].map(cursor=>({
    cursor,epoch:evidence.frames.find(x=>x.cursor===cursor&&x.impact&&x.fx?.startsWith("alpha_"))?.epoch??null
  }))));
  assert.deepEqual(errors,[]);
  assert.deepEqual(evidence.b,[]);
  assert.equal(pages.at(-1).outcome,"victory");
  const shots=evidence.frames.filter(x=>x.shot);
  if(variant==="B"){
   for(const phase of ["rend","contact"])assert(shots.some(s=>s.shot===phase),phase+" accepted camera evidence");
   assert(shots.every(s=>s.busy&&s.fx==="alpha_rend"),"camera only for accepted Rend");
   assert(evidence.frames.some(x=>x.traversal));
   assert(evidence.frames.every(x=>x.step===null||x.idle===null),"idle repaint cannot overwrite a confirmed traversal");
   assert(new Set(evidence.frames.map(x=>x.step).filter(Boolean)).size>=3,"authored stride cells play across traversal");
  }else if(variant==="A"||variant==="R"||variant==="L") assert.equal(shots.length,0);
  if(variant==="B"||variant==="L"){
   const attacks=evidence.frames.filter(x=>x.fx==="alpha_rend"||x.fx==="alpha_strike");
   assert(attacks.some(x=>x.beat==="windup"&&x.skin===(skin==="frostborn"?"frostborn":"default")));
   assert(attacks.some(x=>x.beat==="contact"&&x.impact&&["11","14"].includes(x.attackFrame)));
   assert(!attacks.some(x=>x.beat==="windup"&&["11","14"].includes(x.attackFrame)));
  }
  if(variant==="R"||variant==="L")assert(evidence.frames.every(x=>x.idle===null));
  if(factory&&variant==="B"){
    assert(verifiedIdle,"authored idle played on the live battle actor");
    assert(evidence.frames.some(x=>x.attackAtlas===newPack && x.beat==="contact"&&x.impact&&["11","14"].includes(x.attackFrame)));
    const right=evidence.frames.filter(x=>x.attackDirection==="right"&&x.attackAtlas===newPack&&
      x.beat==="contact"&&x.impact&&["11","14"].includes(x.attackFrame));
    if(skin!=="frostborn")assert(right.every(f=>f.attackFrameAtlas===oldPack),"accepted Default right contact is not replaced with the softer pack frames");
    assert(evidence.frames.some(x=>x.atlas===newPack&&x.step!==null));
    assert(evidence.frames.every(x=>x.step===null||x.authoredIdle===null));
    assert.deepEqual(factoryRequests.filter(u=>!u.includes("/idle/")).sort(),
      ["back","front","left","right"].map(f=>`/images/tactical_ops/${newPack}/${f}.webp`),"one complete new Alpha directional set");
  }
  if(factory&&["A","L","R"].includes(variant))assert.equal(factoryRequests.length+allyFactoryRequests.length,0,"no Factory WebP transfer outside live Standard");
  assert(allyFactoryRequests.every(p=>p.endsWith("/front.webp")),"only authored ally front is shipped");
  assert.equal(allyFactoryRequests.length,new Set(allyFactoryRequests).size,"at most one transfer per ally atlas");
  if(factory&&["M","U"].includes(variant))assert(evidence.frames.every(x=>x.atlas!==newPack&&x.attackAtlas!==newPack),"never partly replace the old set");
  assert(webglContexts<=1,"only the pre-existing Howl may use WebGL");
  const samples=evidence.frames.map(x=>x.dt).filter(x=>x>0).sort((a,b)=>a-b);
  await cdp.send("HeapProfiler.collectGarbage");
  const heapEnd=await cdp.send("Runtime.getHeapUsage");
  const gaps=commands.map((_,i)=>{
    const seen=evidence.frames.findIndex(f=>f.cursor===i+1&&f.busy);
    if(seen<0)return null;
    const reset=evidence.frames.slice(seen).find(f=>f.cursor===i+1&&!f.busy);
    return reset?Math.round(reset.t-evidence.frames[seen].t):null;
  }).filter(x=>x!==null).sort((a,b)=>a-b);
  const perf={width,variant,skin,webglContexts,idleSamples:new Set(evidence.frames.map(x=>x.idle).filter(Boolean)).size,stepCells:[...new Set(evidence.frames.map(x=>x.step).filter(Boolean))],controlMedianMs:gaps[Math.floor(gaps.length/2)],controlP95Ms:gaps[Math.floor(gaps.length*.95)],jsHeapOpenBytes:heapOpen.usedSize,jsHeapResultBytes:heapEnd.usedSize,initMs:initial.t,assetTransferBytes:resources,decodedImgPresentRgbaBytes:evidence.images.reduce((sum,[w,h])=>sum+w*h*4,0),
    med:samples[Math.floor(samples.length/2)],p95:samples[Math.floor(samples.length*.95)],stall50:samples.filter(x=>x>50).length,
    recordedFrames:trace.length,factoryRequests:factoryRequests.length,allyFactoryRequests:allyFactoryRequests.length,authoredIdleFrames:new Set(evidence.frames.map(x=>x.authoredIdle).filter(x=>x!==null)).size};
  fs.writeFileSync(path.join(folder,"evidence.json"),JSON.stringify({perf,initial:initial.battle,pages,geometry,settlement:evidence.settlement,assetPaths:[...assetPaths].sort()}));
  await page.close();
  console.log("PASS",variant,width,pages.length,"confirmed moves/actions and settle",JSON.stringify(perf));
  return {width,variant,skin,webglContexts,initial:initial.battle,pages,geometry,settlement:evidence.settlement};
 }
 try {
  const results=[];
  for(const c of configs.split(","))results.push(await trial(c));
  const first=results[0];
  for(const result of results) {
   assert.deepEqual(result.initial,first.initial);assert.deepEqual(result.pages,first.pages);assert.deepEqual(result.settlement,first.settlement);
   const control=results.find(x=>x.variant==="A"&&x.width===result.width);
   if(control){assert.deepEqual(result.geometry,control.geometry);if(result.variant==="B")assert.equal(result.webglContexts,control.webglContexts,"no new WebGL contexts");}
  }
  console.log("PASS parity across",results.length,"runs, canonical settlement unchanged");
 }finally{await browser.close();}
}
await server?.close();
