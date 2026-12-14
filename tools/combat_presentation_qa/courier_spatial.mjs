/** Courier round-trip using the existing signed-gateway tape; no live accounts. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {createServer} from "vite";
import {chromium} from "playwright";

const tape=JSON.parse(fs.readFileSync("tools/fixtures/combat-presentation/dead-relay-courier.json","utf8"));
const commands=tape.steps.filter(s=>s.route.endsWith("/command"));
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
import {setCourierSpatialComparison} from "/tactical-ops-src/ui/combatPresentation/CourierSpatial.tsx";
import {setCourierRoomComparison} from "/tactical-ops-src/ui/combatPresentation/CourierRoom.tsx";
import {disableOptionalCombatArt} from "/tactical-ops-src/ui/combatPresentation/atlas.ts";
const p=new URLSearchParams(location.search);
disableOptionalCombatArt();
setCombatPresentationAB(true,false);
setCourierRoomComparison(p.get("variant")!=="A");
setCourierSpatialComparison(p.get("variant")!=="A"&&p.get("variant")!=="D");
if(p.has("lite"))document.documentElement.classList.add("ah-perf-lite");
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
const server=await createServer({configFile:false,optimizeDeps:{noDiscovery:true,include:["react","react-dom","react-dom/client","react/jsx-dev-runtime","zustand","lucide-react"]},server:{host:"127.0.0.1",port:Number(process.env.COURIER_QA_PORT||0),hmr:false},
 plugins:[{name:"courier-tape",configureServer(v){v.middlewares.use((req,res,next)=>{
  if(req.url==="/guide")return res.end('<!doctype html><meta charset="utf-8"><title>Courier A/B</title><h1>Dead Relay: The Courier (QA)</h1><p>Identical authority tape. No live writes.</p><a href="/?variant=A&manual=1">A – #432 art</a> · <a href="/?variant=B&manual=1">B – spatial camera</a><ol>'+commands.map(({request:{command:c}})=>'<li>'+Object.values(c).join(' ')+'</li>').join('')+'</ol>');
  if(!req.url?.startsWith("/?variant="))return next();
  res.setHeader("Content-Type","text/html");res.end(html);
 });},resolveId(id){if(id==="/@courier-slice")return "\0courier";},load(id){if(id==="\0courier")return entry;}}]});
await server.listen();
const home="http://127.0.0.1:"+server.httpServer.address().port;
console.log(home+"/guide");
if(process.env.COURIER_SERVE==="1")await new Promise(done=>process.once("SIGTERM",done));
else{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:["--no-sandbox","--autoplay-policy=no-user-gesture-required","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
 const configs=process.env.COURIER_CASES||"A:320,A:390,A:430,B:320,B:390,B:430,D:390,L:390,R:390,F:390,X:390";
 fs.mkdirSync(out,{recursive:true});
 async function trial(caseSpec){
  const [variant,w]=caseSpec.split(":"), width=Number(w);
  const height=({320:640,390:844,430:920})[width];
  const recording=process.env.COURIER_RECORD==="1"&&width===390&&["A","B"].includes(variant);
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:variant==="R"?"reduce":"no-preference"});
  const cdp=await page.context().newCDPSession(page);
  let resources=0;
  const files=new Map(),pages=[],errors=[];
  const geometry=[];
  page.on("pageerror",e=>errors.push(e.message));
  await cdp.send("Network.enable");
  cdp.on("Network.responseReceived",x=>{if(x.type==="Image"&&x.response.status===200)files.set(x.requestId,x.response.url);});
  cdp.on("Network.loadingFinished",x=>{if(files.has(x.requestId))resources+=x.encodedDataLength;});
  if(variant==="F")await page.route("**/js/courier_spatial_v1.js?*",r=>r.abort());
  if(variant==="X")await page.route("**/courier_spatial_v1/*.webp",r=>r.abort());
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
  await page.goto(home+"/?variant="+variant+(variant==="L"?"&lite=1":""));
  await page.waitForFunction(()=>window.QA);
  await page.evaluate(()=>QA.open());
  const opening=page.locator("dialog[open] [data-origin-skip]");
  if(await opening.count())await opening.first().click();
  const transmission=page.getByRole("button",{name:"Skip transmission",exact:true});
  if(await transmission.isVisible())await transmission.first().click();
  try{await page.getByRole("button",{name:/deploy|begin/i}).last().click({timeout:5000});}catch(e){console.error("DEPLOY",await page.evaluate(()=>({state:QA.state(),errors:QA.errors,calls:QA.calls,text:document.body.innerText.slice(-2800)})));throw e;}
  try { await page.locator(".t-cell.move").first().waitFor({timeout:10000}); }
  catch(e){console.error("ENTER",JSON.stringify(await page.evaluate(()=>({state:QA.state(),errors:QA.errors,calls:QA.calls}))));throw e;}
  if(["B","D","F","X"].includes(variant))await page.locator("[data-courier-room]").waitFor();
  if(["B","L"].includes(variant)) {
    try{await page.locator("[data-courier-spatial]").waitFor({timeout:12000});}
    catch(e){console.error("3D",await page.evaluate(()=>({runtime:!!window.AHCourierSpatialV1, canvas:document.querySelector(".t-courier-spatial")?.outerHTML})));throw e;}
    assert(await page.locator(".t-token[data-courier-gpu]").count()>=1,"actual 3D cards");
    console.log("3D ready",variant,width,await page.locator("canvas.t-courier-spatial").evaluate(c=>({...c.dataset})));
  } else assert.equal(await page.locator("[data-courier-spatial]").count(),0);
  if(!["B","D","F","X"].includes(variant))assert.equal(await page.locator("[data-courier-room]").count(),0);
  await cdp.send("HeapProfiler.collectGarbage");
  const heapOpen=await cdp.send("Runtime.getHeapUsage");
  const initial=await page.evaluate(()=>({t:performance.now(),battle:QA.state().battle,
    renderer:document.querySelector("[data-courier-spatial] canvas.t-courier-spatial")?.dataset??null}));
  if(initial.renderer){
    const points=await page.locator(".t-grid>i").evaluateAll(nodes=>nodes.map(n=>[parseFloat(n.style.left),parseFloat(n.style.top)]));
    assert(points.every(([x,y])=>x>=11.95&&x<=88.05&&y>=23.95&&y<=82.05));
    assert.notEqual(points[0][1],points[9][1],"oblique diagonal, not the old grid");
  }
  assert.equal(await page.locator(".t-grid>i").count(),70);
  if(width===390 || variant==="B")await page.screenshot({path:path.join(folder,"idle.png")});
  await page.evaluate(()=>{
   const data=window.courierSamples=[];
   let last=performance.now();
   function frame(t){
    const s=QA.store.getState(), f=document.querySelector(".t-field");
    data.push({t,epoch:Date.now(),dt:t-last,busy:s.busy,shot:f?.dataset.courierShot??null,impact:s.impactId??null,
     contact:!!document.querySelector(".t-courier-light,canvas.t-courier-spatial[data-contact=true]"),gpuPath:Number(f?.querySelector("canvas.t-courier-spatial")?.dataset.paths||0),fx:s.combatFx[0]?.name??null,cursor:QA.cursor(),
     traversal:!!document.querySelector("[data-motion-path]"),matrix:f?getComputedStyle(f).transform:"none"});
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
   await page.waitForTimeout(380);
  }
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
   if(frame&&width===390&&["A","B"].includes(variant)){
    await page.waitForFunction(v=>window.courierSamples.some(f=>f.cursor===v&&f.impact&&f.fx?.startsWith("alpha_")),i+1);
    await page.screenshot({path:path.join(folder,frame+".png")});
   }
   await page.waitForFunction(k=>QA.cursor()===k&&!QA.state().busy,i+1);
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
  if(["B","D","F","X"].includes(variant)){
   for(const phase of ["strike","rend","contact"])assert(shots.some(s=>s.shot===phase),phase+" accepted camera evidence");
   const contact=evidence.frames.filter((x,i,all)=>x.contact&&!all[i-1]?.contact);
   assert(contact.length>0 && contact.every(x=>x.busy&&x.impact),JSON.stringify(contact));
   if(variant==="B")assert(evidence.frames.some(f=>f.gpuPath>0&&f.traversal),"at least one accepted path animated a Three.js card");
   assert(evidence.frames.some(x=>x.traversal));
  }else assert.equal(shots.length,0);
  assert.equal(evidence.frames.filter(x=>!x.busy&&x.matrix!=="none").length,0);
  const samples=evidence.frames.map(x=>x.dt).filter(x=>x>0).sort((a,b)=>a-b);
  await cdp.send("HeapProfiler.collectGarbage");
  const heapEnd=await cdp.send("Runtime.getHeapUsage");
  const gaps=commands.map((_,i)=>{
    const seen=evidence.frames.findIndex(f=>f.cursor===i+1&&f.busy);
    if(seen<0)return null;
    const reset=evidence.frames.slice(seen).find(f=>f.cursor===i+1&&!f.busy);
    return reset?Math.round(reset.t-evidence.frames[seen].t):null;
  }).filter(x=>x!==null).sort((a,b)=>a-b);
  const perf={width,variant,controlMedianMs:gaps[Math.floor(gaps.length/2)],controlP95Ms:gaps[Math.floor(gaps.length*.95)],jsHeapOpenBytes:heapOpen.usedSize,jsHeapResultBytes:heapEnd.usedSize,initMs:initial.t,assetTransferBytes:resources,decodedImgPresentRgbaBytes:evidence.images.reduce((sum,[w,h])=>sum+w*h*4,0),
    med:samples[Math.floor(samples.length/2)],p95:samples[Math.floor(samples.length*.95)],stall50:samples.filter(x=>x>50).length,
    recordedFrames:trace.length,renderer:initial.renderer?{...initial.renderer}:null};
  fs.writeFileSync(path.join(folder,"evidence.json"),JSON.stringify({perf,initial:initial.battle,pages,geometry,settlement:evidence.settlement}));
  await page.close();
  console.log("PASS",variant,width,pages.length,"confirmed moves/actions and settle",JSON.stringify(perf));
  return {width,variant,initial:initial.battle,pages,geometry,settlement:evidence.settlement};
 }
 try {
  const results=[];
  for(const c of configs.split(","))results.push(await trial(c));
  const first=results[0];
  for(const result of results) {
   assert.deepEqual(result.initial,first.initial);assert.deepEqual(result.pages,first.pages);assert.deepEqual(result.settlement,first.settlement);
   const control=results.find(x=>x.variant==="A"&&x.width===result.width);
   if(control) {
     assert.deepEqual(result.geometry.map(step=>step.map(x=>x[0])),control.geometry.map(step=>step.map(x=>x[0])));
     if(!["B","L"].includes(result.variant) && result.variant!=="R")assert.deepEqual(result.geometry,control.geometry);
     if(result.variant==="B")assert.notDeepEqual(result.geometry,control.geometry,"genuinely oblique projection");
   }
  }
  console.log("PASS parity across",results.length,"runs, canonical settlement unchanged");
 }finally{await browser.close();}
}
await server.close();
