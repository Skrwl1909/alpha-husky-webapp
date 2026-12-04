/** Command priority, mode navigation and saved-run handoff in mobile Chromium. */
import assert from "node:assert/strict";
import fs from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import { createServer } from "vite";
import { chromium } from "playwright";
const captured=JSON.parse(fs.readFileSync(process.env.WAR_TABLE_FIELD_DTO || new URL("./fixtures/premium-v3/field-survival.json",import.meta.url),"utf8")).data;
const dto = name => JSON.parse(fs.readFileSync(new URL("./fixtures/premium-v3/"+name+".json",import.meta.url),"utf8"));
const fixture=`
import React from "react";
import {createRoot} from "react-dom/client";
import {TacticalApp} from "/tactical-ops-src/ui/App.tsx";
import {useBattleStore as store} from "/tactical-ops-src/store/battleStore.ts";
import {warTableSavedActions} from "/tactical-ops-src/ui/WarTableCommand.tsx";
import {parseState} from "/tactical-ops-src/host/foundationProgression.ts";
import {TACTICAL_CSS} from "/tactical-ops-src/styles.ts";
const style=document.createElement("style");style.textContent=TACTICAL_CSS;document.head.append(style);
const scenario=new URLSearchParams(location.search).get("case");
const field=scenario==="field", canon=scenario==="canon";
const ids=["alpha","ally-02","ally-03"];
const run=(runId,missionId)=>({runId,missionId,squadIds:ids});
const base={
 version:1,completed:true,foundationStage:"completed",revision:1,activeRunId:null,vnextStartAvailable:true,
 operations:{"broken-signal":{status:"active",missions:{"broken-signal-breach":"available"},activeMissionRun:null}},
};
const typed={
 ...base,activeRunId:"foundation",chapterActiveMission:{...run("chapter","field-relay-recovery"),recovery:"abandon_only"},
 lastHowl:{status:"ACTIVE",runId:"howl",newStartsEnabled:false},counterstrike:{activeRunId:"counter"},
 fieldOps:{activeMissionRun:run("field","field-squad-survival")},signalTrials:{activeRun:{runId:"trial",level:2}},
 operations:{
  one:{activeMissionRun:run("story","broken-signal-breach")},
  two:{activeMissionRun:run("bound-replay","dead-relay-courier")},
 },campaignC1Preview:{activeRunId:"unknown"},
};
const savedRows=warTableSavedActions(typed,{eligible:true,revision:2,resumeRunId:"cold"},{campaignRevision:2,activeAttempt:{mode:"SIMULATION",runId:"air"}},
 {operationId:"op02",missionId:"dead-relay-courier",runId:"bound-replay"});
const captured=${JSON.stringify(captured)};
const active=field&&(captured?parseState(captured):{...base,fieldOps:{activeMissionRun:run("recover_v1_"+"a".repeat(32),"field-squad-survival"),records:{},rotationProgress:null}});
const canonFoundation=${JSON.stringify(dto("survival-settle").data)};
const canonPreview=${JSON.stringify(dto("devfresh-open").data)};
const canonDead=${JSON.stringify(dto("survival-dead-air-ready"))};
canonPreview.progressionRevision=canonFoundation.revision;
canonPreview.campaign.revision=canonDead.deadAir.campaignRevision;
canonPreview.campaign.completedBeatIds=canonPreview.campaign.beats.slice(0,2).map(x=>x.beatId);
canonPreview.campaign.nextBeatId=canonPreview.campaign.beats[2].beatId;
canonPreview.campaign.coldApproachAuthority.startAvailable=false;
const progression=canon?parseState(canonFoundation):active||base;
window.calls=[];
window.verify={store,savedRows};
window.apiPost=async(path,body)=>{
 calls.push({path,body});
 if(path.endsWith("/tactical-foundation/state"))return {ok:true,data:progression};
 if(canon&&path.endsWith("/campaign/preview/state"))return {ok:true,data:canonPreview};
 if(canon&&path.endsWith("/campaign/dead-air/state"))return canonDead;
 if(path.endsWith("/campaign/ladder/state"))return {ok:true,ladder:{enabled:false,rewards:[]}};
 if(path.endsWith("/campaign/replay/state"))return {ok:true,replay:{enabled:false}};
 return {ok:false,code:"fixture_unavailable"};
};
store.setState({screen:"war-table",progression,foundationCompleted:true,onboardingEnabled:true,progressionStatus:"ready"});
createRoot(document.querySelector("#mount")).render(React.createElement(TacticalApp));
`;
// The virtual fixture is not discoverable by Vite's HTML scanner. Prebundle
// its complete browser stack so the first navigation cannot trigger a reload.
const cacheDir=fs.mkdtempSync(join(tmpdir(),"wartable-v3-vite-"));
const server=await createServer({configFile:false,cacheDir,optimizeDeps:{noDiscovery:true,
 include:["react","react-dom","react-dom/client","react/jsx-runtime","react/jsx-dev-runtime","lucide-react","zustand"]},
 server:{host:"127.0.0.1",port:0},plugins:[{name:"wartable-v3",configureServer(v){v.middlewares.use((req,res,next)=>{
  if(!req.url?.startsWith("/?case="))return next();
  res.setHeader("Content-Type","text/html");
  res.end('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:0;background:#081016}</style><div id="tacticalOpsRoot" data-open="1"><div id="mount" style="height:100%"></div></div><script type="module" src="/@wt3"></script>');
 });},resolveId(id){if(id==="/@wt3")return "\0wt3";},load(id){if(id==="\0wt3")return fixture;}}]});
await server.listen();
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
const out=process.env.WAR_TABLE_SHOTS;
if(out)fs.mkdirSync(out,{recursive:true});
try{
 for(const width of [320,360,390,430])for(const scenario of ["fresh","field","canon"]){
  const page=await browser.newPage({viewport:{width,height:width===320?640:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(7000);
  await page.goto("http://127.0.0.1:"+server.httpServer.address().port+"/?case="+scenario);
  const cmd=page.getByRole("region",{name:"Accepted runs"});
  const mode=page.getByRole("button",{name:"Browse Campaign",exact:true});
  await mode.waitFor();
  const expected=["replay","dead-air","cold","op03-status","chapter","story","field","trial","counterstrike","howl","foundation"];
  const rows=await page.evaluate(()=>verify.savedRows);
  assert.deepEqual(rows.map(x=>x.mode),expected);
  assert.equal(rows.find(x=>x.mode==="chapter").label,"Review saved attempt");
  assert.equal(rows.find(x=>x.mode==="howl").label,"Review paused run");
  assert.equal(rows.find(x=>x.mode==="dead-air").category,"TACTICAL SIMULATION");
  assert.equal(await page.getByRole("region",{name:"Cinematic Archive"}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const top=scenario==="field"?cmd:page.getByRole("region",{name:"Recommended next operation"});
  if(scenario==="canon")await top.getByRole("heading",{name:"Dead Air",exact:true}).waitFor();
  const action=top.getByRole("button").first();
  const box=await action.boundingBox(), directory=await mode.boundingBox();
  assert(box&&directory&&box.height>=44&&box.y<directory.y&&box.y<=(width===320?640:844),"first action is usable before directory");
  await page.locator(".t-wtv2-hero .t-wtv2-art").evaluate(img=>img.decode());
  if(out)await page.screenshot({path:`${out}/${scenario}-${width}.png`});
  if(scenario==="field"){
   assert.equal(await cmd.getByText(/^Squad Survival$/i).count(),1);
   assert.equal(await page.getByRole("region",{name:"Recommended next operation"}).count(),0);
   await action.click();
   assert.deepEqual(await page.evaluate(()=>{const s=verify.store.getState();return [s.screen,s.selectedMissionId,s.chapterMode]}),["brief","field-squad-survival",false]);
   assert.equal(await page.evaluate(()=>calls.filter(x=>!x.path.endsWith("/state")).length),0,"review never deploys");
  }else{
   await page.getByRole("button",{name:"Browse Challenges",exact:true}).click();
   await page.getByRole("region",{name:"Challenges directory"}).waitFor();
   await page.getByRole("button",{name:/04 LEGACY/}).click();
   assert.equal(await page.getByRole("region",{name:"Cinematic Archive"}).count(),1);
   await page.getByRole("button",{name:/01 COMMAND/}).click();
   assert.equal(await page.getByRole("region",{name:"Cinematic Archive"}).count(),0);
   await mode.click();
   await page.getByRole("region",{name:"Campaign directory"}).waitFor();
   assert.equal(await page.getByRole("region",{name:"Broken Signal story campaign"}).count(),1);
   assert.equal(await page.getByRole("region",{name:"Current Field Ops"}).count(),0);
   assert.equal(await page.evaluate(()=>calls.filter(x=>!x.path.endsWith("/state")).length),0,"browse never writes");
  }
  assert.deepEqual(errors,[]);
  console.log("PASS",width,scenario,captured&&scenario==="field"?"exact isolated Field DTO":"source fixture");
  await page.close();
 }
}finally{await browser.close();await server.close();fs.rmSync(cacheDir,{recursive:true,force:true});}
