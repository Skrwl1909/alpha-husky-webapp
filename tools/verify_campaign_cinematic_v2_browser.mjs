/** Presentation/regression fixture only: exercises the real player and archive with approved media. */
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import {createServer} from "vite";
import {chromium} from "playwright";

const mediaRoot=process.env.C1_CINEMATIC_SOURCE;
assert.ok(mediaRoot,"C1_CINEMATIC_SOURCE must point to the original OP03 media");
const bytes=readFileSync(join(mediaRoot,"01_Cold_Approach.mp4"));
assert.equal(createHash("sha256").update(bytes).digest("hex"),"13b86375a88f6219f4d9cc08176253cc47af2f73b811caf30c9c96b33df0a19c");
const screenshotDir=process.env.CINE_V2_SCREENSHOTS;
if(screenshotDir)mkdirSync(screenshotDir,{recursive:true});
const body=`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>body{margin:0} :root{--tg-safe-area-inset-top:21px;--tg-content-safe-area-inset-top:24px;--tg-safe-area-inset-bottom:16px;--tg-content-safe-area-inset-bottom:10px;--tg-safe-area-inset-left:12px;--tg-content-safe-area-inset-right:13px}</style>
<main id="tacticalOpsRoot" data-open="1"><div id="fixture"></div></main><script type="module" src="/__cine_v2_entry.jsx"></script>`;
const entry=`
import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {OP03Cinematic} from '/tactical-ops-src/ui/OP03Cinematic.tsx';
import {CinematicArchive} from '/tactical-ops-src/ui/CinematicArchive.tsx';
import {useBattleStore} from '/tactical-ops-src/store/battleStore.ts';
import {TACTICAL_CSS} from '/tactical-ops-src/styles.ts';
const q=new URLSearchParams(location.search);
if(q.has('height'))document.documentElement.style.setProperty('--tg-viewport-height',q.get('height')+'px');
document.head.append(Object.assign(document.createElement('style'),{textContent:TACTICAL_CSS}));
window.apiPost=async(path,body)=>{
 const res=await fetch(path+'?fixture='+q.get('fixture'),{method:'POST',body:JSON.stringify(body)});
 const data=await res.json();if(!res.ok)throw {status:res.status,data};return data;
};
if(q.has('legacy'))useBattleStore.setState({progression:{campaignC1Preview:{version:1,activeRunId:null}}});
function App(){
 const [open,setOpen]=useState(false);
 if(q.has('legacy'))return <CinematicArchive/>;
 if(q.has('archive'))return <CinematicArchive preview={{eligible:true,opened:true,completed:1}}/>;
 return <><button type="button" onClick={()=>setOpen(true)}>Open first scene</button>
 {open?<OP03Cinematic scene="arrival" runId="qa-first" onDismiss={()=>setOpen(false)}/>:null}</>;
}
createRoot(document.querySelector('#fixture')).render(<App/>);
`;
const calls=[];
const srv=await createServer({configFile:false,esbuild:{jsx:"automatic"},server:{host:"127.0.0.1",port:0},plugins:[{
 name:"cine-v2-fixture",
 resolveId(id){if(id==="/__cine_v2_entry.jsx")return id;},
 load(id){if(id==="/__cine_v2_entry.jsx")return entry;},
 configureServer(s){s.middlewares.use(async(req,res,next)=>{
  const u=new URL(req.url,"http://localhost");
  if(u.pathname==="/__cine_v2"){res.setHeader("Content-Type","text/html");return res.end(await s.transformIndexHtml(u.pathname,body));}
  if(!u.pathname.startsWith("/webapp/"))return next();
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const payload=JSON.parse(Buffer.concat(chunks).toString());
  const fixture=u.searchParams.get("fixture");
  calls.push({fixture,method:req.method,path:u.pathname,payload});
  res.setHeader("Content-Type","application/json");
  if(u.pathname.endsWith("/preview/state")){
   const ids=["silent-route-cold-approach","silent-route-unverified-record","silent-route-dead-air","silent-route-signed-report"];
   return res.end(JSON.stringify({ok:true,data:{progressionRevision:3,campaign:{
     version:1,definitionRevision:1,operationId:"silent-route",beats:ids.map(beatId=>({beatId,rewardPolicy:"NONE"})),
     completedBeatIds:ids.slice(0,1),revision:2,previewEnabled:true,previewOpened:true,eligible:true,nextBeatId:ids[1],
     activeAttempt:null,coldApproachAuthority:{version:1,missionId:ids[0],rewardPolicy:"NONE",workerAvailable:true,startAvailable:false,recordAvailable:true,resumeRunId:null},
   }}}));
  }
  if(u.pathname!=="/webapp/tactical-foundation/campaign/cinematics/media"){
   res.statusCode=404;return res.end(JSON.stringify({ok:false}));
  }
  if(fixture==="denied"){res.statusCode=403;return res.end(JSON.stringify({ok:false,code:"cinematic_scene_locked"}));}
  res.end(JSON.stringify({ok:true,sceneId:payload.sceneId,mimeType:"video/mp4",base64:bytes.toString("base64")}));
 });},
}]});
await srv.listen();
const base="http://127.0.0.1:"+srv.httpServer.address().port+"/__cine_v2";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
const scene=p=>p.locator("dialog[data-op03-cinematic][open]");
const button=(p,name)=>p.getByRole("button",{name,exact:true});
const delayHidden=p=>p.waitForFunction(()=>document.querySelector(".c1v-film")?.dataset.chrome==="false");
async function playing(page){
 await page.waitForFunction(()=>{const v=document.querySelector("video");return v?.videoWidth>0&&!v.paused&&v.currentTime>.02;});
}
try{
 for(const [width,height,tg] of [[320,568,530],[360,640,605],[390,844,800],[430,932,890],[844,390,356],[1280,800,800]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<900,isMobile:width<900});
  const faults=[];page.on("pageerror",err=>faults.push(err.message));
  await page.goto(base+`?fixture=fit-${width}&height=${tg}`);
  await button(page,"Open first scene").click();
  await playing(page);
  const m=await scene(page).evaluate(el=>{
   const rect=e=>{const {top,left,right,bottom,width,height}=e.getBoundingClientRect();return {top,left,right,bottom,width,height};};
   const v=el.querySelector("video");
   return {dialog:rect(el),video:rect(v),inline:v.playsInline,fit:getComputedStyle(v).objectFit,
     controls:[...el.querySelectorAll("button")].map(rect),fullscreen:Boolean(document.fullscreenElement)};
  });
  assert.deepEqual(m.dialog,{top:0,left:0,right:width,bottom:tg,width,height:tg});
  assert.deepEqual(m.video,m.dialog);
  assert.equal(m.fit,"contain");assert(m.inline&&!m.fullscreen);
  assert.equal(m.controls.length,5);
  for(const b of m.controls){
   assert(b.top>=45&&b.bottom<=tg-26&&b.left>=12&&b.right<=width-13,JSON.stringify(b));
   assert(b.width>=44&&b.height>=44);
  }
  if(screenshotDir&&(width===390||width===844))await page.screenshot({path:join(screenshotDir,`film-${width}.png`)});
  await button(page,"Pause").click();assert(await page.locator("video").evaluate(v=>v.paused));
  await button(page,"Sound").click();assert(!(await page.locator("video").evaluate(v=>v.muted)));
  await button(page,"Captions").click();assert.equal(await button(page,"Captions").getAttribute("aria-pressed"),"false");
  await button(page,"Captions").click();assert.equal(await button(page,"Captions").getAttribute("aria-pressed"),"true");
  await button(page,"Play").click();await playing(page);
  await button(page,"Skip scene").click();await scene(page).waitFor({state:"detached"});
  assert.equal(await button(page,"Open first scene").evaluate(el=>el===document.activeElement),true);
  assert.deepEqual(faults,[]);
  await page.close();console.log(`PASS ${width}×${height} (Telegram viewport ${tg}): aspect fit, safe areas, controls, skip and focus`);
 }
 const touch=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 await touch.goto(base+"?fixture=archive&archive");
 const replay=button(touch,"Replay Cold Approach");
 await replay.tap();await playing(touch);
 await delayHidden(touch);
 const roof=scene(touch).locator(".c1v-film-head");
 await touch.waitForFunction(()=>getComputedStyle(document.querySelector(".c1v-film-head")).opacity==="0");
 assert.equal(await button(touch,"Skip scene").evaluate(el=>getComputedStyle(el).pointerEvents),"none");
 await touch.touchscreen.tap(195,420);
 await touch.waitForFunction(()=>document.querySelector(".c1v-film")?.dataset.chrome==="true");
 assert.equal(await roof.count(),1);
 await button(touch,"Read instead").tap();
 await touch.locator(".c1v-film-read strong").first().waitFor();
 assert.equal(await touch.locator("video").count(),0);
 if(screenshotDir)await touch.screenshot({path:join(screenshotDir,"read-390.png")});
 await button(touch,"Continue").tap();await scene(touch).waitFor({state:"detached"});
 await replay.tap();await playing(touch);await button(touch,"Skip scene").tap();await scene(touch).waitFor({state:"detached"});
 assert.deepEqual(calls.filter(x=>x.fixture==="archive").map(x=>x.payload),[{sceneId:"arrival"},{sceneId:"arrival"}]);
 await touch.close();console.log("PASS auto-hide, touch reveal, Read instead, and repeat archive playback without run ID or writes");
 const legacy=await browser.newPage({viewport:{width:390,height:844},reducedMotion:"reduce"});
 await legacy.goto(base+"?fixture=legacy&legacy");
 await button(legacy,"Replay Cold Approach").waitFor();
 assert.equal(await button(legacy,"Replay Unverified Record").count(),1);
 assert.equal(await button(legacy,"Replay Dead Air").count(),0);
 await button(legacy,"Replay Cold Approach").click();
 await legacy.locator(".c1v-film-read strong").first().waitFor();
 await button(legacy,"Continue").click();
 assert.deepEqual(calls.filter(x=>x.fixture==="legacy"),[{fixture:"legacy",method:"POST",path:"/webapp/tactical-foundation/campaign/preview/state",payload:{campaignVersion:1}}]);
 await legacy.close();console.log("PASS Archive opens directly from Legacy using only the authoritative preview read");
 const reduced=await browser.newPage({viewport:{width:844,height:390},isMobile:true,reducedMotion:"reduce"});
 await reduced.goto(base+"?fixture=reduced&height=356");await button(reduced,"Open first scene").click();
 await reduced.locator(".c1v-film-read strong").first().waitFor();
 assert.equal(await reduced.locator("video").count(),0);
 assert(await reduced.locator(".c1v-film-foot").evaluate(el=>{
  const transcript=el.querySelector(".c1v-film-read");
  // Force an overflow using the existing transcript so the scroll container is covered.
  for(let i=0;i<6;i++)transcript.append(transcript.firstElementChild.cloneNode(true));
  el.scrollTop=el.scrollHeight;
  return el.clientHeight>0&&el.scrollTop>0;
 }));
 await button(reduced,"Continue").click();await scene(reduced).waitFor({state:"detached"});
 assert.equal(calls.filter(x=>x.fixture==="reduced").length,0);
 await reduced.close();console.log("PASS reduced-motion static scene and scroll in compact landscape");
 const denied=await browser.newPage();
 await denied.goto(base+"?fixture=denied");
 await Promise.all([denied.waitForResponse(r=>r.url().includes("/cinematics/media")&&r.status()===403),button(denied,"Open first scene").click()]);
 await denied.waitForFunction(()=>document.activeElement?.textContent==="Open first scene");
 await scene(denied).waitFor({state:"detached"});assert(!await denied.locator("video,.c1v-film-read").count());
 await denied.close();console.log("PASS denied play closes without exposing video or transcript");
 assert(calls.every(x=>x.method==="POST"));
 assert(calls.filter(x=>x.fixture.startsWith("fit-")).every(x=>x.payload.runId==="qa-first"));
}finally{await browser.close();await srv.close();}
