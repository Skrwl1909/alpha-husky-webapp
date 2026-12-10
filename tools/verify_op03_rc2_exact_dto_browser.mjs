/** Replay isolated strict-store / worker DTOs through the real mobile React, store, and host clients. */
import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright";

import fs from "node:fs";
import path from "node:path";
const fixtureDir=process.env.RC2_QA_DTO_DIR||new URL("./fixtures/campaign-resume-rc2/",import.meta.url).pathname;
const names=["devfresh-before","devfresh-abandon","devfresh-open","survival-before","survival-terminal","survival-settle","survival-dead-air-ready"];
const dto=Object.fromEntries(names.map(n=>[n,JSON.parse(fs.readFileSync(path.join(fixtureDir,n+".json"),"utf8"))]));
const fixture = `
import React from "react";
import {createRoot} from "react-dom/client";
import {TacticalApp} from "/tactical-ops-src/ui/App.tsx";
import {useBattleStore as realStore} from "/tactical-ops-src/store/battleStore.ts";
import {parseState} from "/tactical-ops-src/host/foundationProgression.ts";
import {TACTICAL_CSS} from "/tactical-ops-src/styles.ts";
const dto=${JSON.stringify(dto)};
const style=document.createElement("style");style.textContent=TACTICAL_CSS;document.head.append(style);
const field=new URLSearchParams(location.search).get("case")==="field";
const before=dto[field?"survival-before":"devfresh-before"];
const recovered=dto[field?"survival-settle":"devfresh-abandon"];
const initial=before.data;
const basePreview=dto["devfresh-before"].preview;
const opened=dto["devfresh-open"];
const afterField=dto["survival-dead-air-ready"].deadAir;
const suffix=["cold-approach","unverified-record","dead-air"].map(x=>"silent-route-"+x);
const fieldCampaign={...basePreview.data.campaign,previewOpened:true,revision:afterField.campaignRevision,completedBeatIds:suffix.slice(0,2),nextBeatId:suffix[2]};
let done=false, open=false, failed=false;
window.calls=[];
const current=()=>open?{...recovered.data,revision:opened.data.progressionRevision}:done?recovered.data:initial;
window.apiPost=async(p,body)=>{
 window.calls.push({p,body});
 if(p.endsWith("/campaign/ladder/state"))return {ok:true,ladder:{enabled:false,rewards:[]}};
 if(p.endsWith("/campaign/replay/state"))return {ok:true,replay:{enabled:false}};
 if(p.endsWith("/tactical-foundation/state"))return {ok:true,data:current()};
 if(p.endsWith("/campaign/preview/state"))return {ok:true,data:{...basePreview.data,progressionRevision:current().revision,
   campaign:field?fieldCampaign:open?opened.data.campaign:basePreview.data.campaign}};
 if(p.endsWith("/campaign/dead-air/state"))return {ok:true,deadAir:{...afterField,
   progressionRevision:current().revision,campaignRevision:field?fieldCampaign.revision:open?opened.data.campaign.revision:basePreview.data.campaign.revision,
   availableToStart:done&&field,availabilityReason:done?field?null:"campaign_beat_locked":"mission_run_active",
   blockingMode:done?null:field?"field_ops":"tactical_chapter"}};
 if(!field&&done&&p.endsWith("/campaign/preview/open")){open=true;return {...opened,receipt:{...opened.receipt,requestId:body.requestId}};}
 if(p.endsWith("/chapter/mission/abandon")){
   if(field)throw Error("field abandon unexpectedly sent");
   if(!failed){failed=true;throw {status:503};}
   done=true;return {...recovered,data:current()};
 }
 if(field&&p.endsWith("/mission/start"))return {...before.accepted,run:{...before.accepted.run,started:false}};
 if(field&&p.endsWith("/recover/state"))return dto["survival-terminal"];
 if(field&&p.endsWith("/mission/continue")){done=true;return recovered;}
 return {ok:false,code:"fixture_unavailable"};
};
window.fixture={realStore};
const progression=parseState(initial);
if(!progression)throw Error("exact fixture was not accepted by Foundation host");
realStore.setState({screen:"war-table",progression,foundationCompleted:true,progressionStatus:"ready",onboardingEnabled:true});
createRoot(document.querySelector("#view")).render(React.createElement(TacticalApp));
`;
// Warm the one shared React instance before serving this cold-browser fixture.
// Lazy optimizer reloads can otherwise duplicate React while Zustand mounts.
const vite=await createServer({configFile:false,
 resolve:{dedupe:["react","react-dom"]},
 optimizeDeps:{include:["react","react-dom","react-dom/client","react/jsx-dev-runtime","zustand","lucide-react"]},
 server:{host:"127.0.0.1",port:0},plugins:[{
 name:"op03-blocker-fixture",
 configureServer(v){v.middlewares.use((req,res,next)=>{if(!req.url?.startsWith("/?case="))return next();
   res.setHeader("Content-Type","text/html");
   res.end('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:0}</style><div id="tacticalOpsRoot" data-open="1"><div id="view" style="height:100%"></div></div><script type="module" src="/@op03-blocker"></script>');});},
 resolveId(id){if(id==="/@op03-blocker")return "\0op03-blocker";},
 load(id){if(id==="\0op03-blocker")return fixture;}
}]});
await vite.listen();
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});

try {
 for(const width of [320,360,390,430]) for(const mode of ["devfresh","field"]){
   const page=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
   page.setDefaultTimeout(6000);
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.goto("http://127.0.0.1:"+vite.httpServer.address().port+"/?case="+mode);
   await page.getByRole("button",{name:"Browse Campaign",exact:true}).click();
   await page.locator("[data-campaign-c1=preview]").getByRole("button",{name:mode==="field"?"Review accepted run":"Review abandonment of saved attempt",exact:true}).waitFor();
   await page.reload();
   await page.getByRole("button",{name:"Browse Campaign",exact:true}).click();
   assert.equal(await page.evaluate(()=>calls.filter(x=>x.p.endsWith("/mission/start")||x.p.endsWith("/chapter/mission/abandon")).length),0);
   const op=page.locator("[data-campaign-c1=preview]");
   const button=name=>op.getByRole("button",{name,exact:true});
   if(mode==="devfresh"){
     const open=button("Open operation");
     const review=button("Review abandonment of saved attempt");
     await review.waitFor();
     assert(await open.isDisabled());
     await review.click();
     await button("Keep saved attempt").click();
     assert.equal(await page.evaluate(()=>calls.filter(x=>x.p.endsWith("/chapter/mission/abandon")).length),0);
     await review.click();
     await button("Confirm abandon saved attempt").click();
     await page.waitForFunction(()=>fixture.realStore.getState().progressionError);
     assert(await open.isDisabled());
     assert.equal(await page.evaluate(()=>fixture.realStore.getState().progression.chapterActiveMission.recovery),"abandon_only");
     await button("Confirm abandon saved attempt").click();
     await page.waitForFunction(()=>!fixture.realStore.getState().progression.chapterActiveMission&&document.querySelector('[data-campaign-c1]')?.textContent.includes("Open operation"));
     await page.waitForFunction(()=>[...document.querySelectorAll('[data-campaign-c1] button')].some(x=>x.textContent==="Open operation"&&!x.disabled));
     const writes=await page.evaluate(()=>calls.filter(x=>x.p.endsWith("/chapter/mission/abandon")||x.p.endsWith("/mission/start")||x.p.endsWith("/mission/continue")));
     assert.equal(writes.length,2);assert.deepEqual(writes[0],writes[1]);
     assert.equal(writes[0].body.runId,dto["devfresh-before"].data.chapterActiveMission.runId);
     assert.equal(writes[0].body.expectedRevision,dto["devfresh-before"].data.revision);
     await open.click();
     await page.waitForFunction(()=>fixture.realStore.getState().c1Preview?.opened&&fixture.realStore.getState().c1Preview.progressionRevision===27);
     const openWrite=await page.evaluate(()=>calls.find(x=>x.p.endsWith("/campaign/preview/open")));
     assert.equal(openWrite.body.expectedRevision,dto["devfresh-abandon"].data.revision);
     console.log("PASS",width,mode,"exact DTO: blocked, Keep, failed verified write, idempotent retry, OP03 Open accepted with fresh revision");
   }else{
     const review=button("Review accepted run");
     await review.waitFor();
     assert(await button("Compare Direct").isDisabled());
     await review.click();
     const brief=await page.evaluate(()=>{const s=fixture.realStore.getState();return {screen:s.screen,mission:s.selectedMissionId,squad:s.squadIds,chapter:s.chapterMode}});
     assert.equal(brief.screen,"brief");assert.equal(brief.mission,"field-squad-survival");assert.equal(brief.chapter,false);
     assert.equal(await page.evaluate(()=>calls.filter(x=>x.p.endsWith("/mission/start")).length),0);
     await page.getByRole("button",{name:"RESUME SQUAD SURVIVAL",exact:true}).click();
     await page.waitForFunction(()=>fixture.realStore.getState().fieldResult);
     const writes=await page.evaluate(()=>calls.filter(x=>x.p.endsWith("/mission/start")||x.p.endsWith("/recover/state")||x.p.endsWith("/mission/continue")||x.p.endsWith("/chapter/mission/abandon")));
     assert.equal(writes.length,3);
     assert.equal(writes[0].body.missionId,"field-squad-survival");
     assert.deepEqual(writes[0].body.squadIds,dto["survival-before"].data.fieldOps.activeMissionRun.squadIds);
     assert.equal(writes[2].body.runId,dto["survival-before"].data.fieldOps.activeMissionRun.runId);
     await page.evaluate(()=>fixture.realStore.getState().continueOnboarding());
     await page.getByRole("button",{name:"Browse Campaign",exact:true}).click();
     await button("Compare Direct").waitFor();
     await page.waitForFunction(()=>fixture.realStore.getState().c11State?.availableToStart&&[...document.querySelectorAll('[data-campaign-c1] button')].some(x=>x.textContent==="Compare Direct"&&!x.disabled));
     console.log("PASS",width,mode,"exact DTO: accepted squad loaded from review, authentic terminal worker resumed and receipt consumed, Dead Air ready");
   }
   assert.deepEqual(errors,[]);
   await page.close();
 }
}finally{await browser.close();await vite.close();}
