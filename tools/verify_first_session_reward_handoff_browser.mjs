/** Mirror the Foundation result → canonical continue → War Table → actual mission brief at phone widths. */
import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright";

const scene = `
import React from "react";
import {createRoot} from "react-dom/client";
import {TacticalApp} from "/tactical-ops-src/ui/App.tsx";
import {useBattleStore as store} from "/tactical-ops-src/store/battleStore.ts";
import {TACTICAL_CSS} from "/tactical-ops-src/styles.ts";
const css=document.createElement("style");css.textContent=TACTICAL_CSS;document.head.append(css);
const mode=new URLSearchParams(location.search).get("case")||"eligible";
const stage="full-broken-signal",run="foundation-training-fixture";
const recovery="field-relay-recovery",breach="broken-signal-breach";
const available=["field-relay-hold","field-relay-intercept","field-squad-survival"];
const accepted={
 version:1,completed:true,foundationStage:"completed",revision:2,activeRunId:null,lastCompletedRunId:run,
 operationAuthority:{version:1,missionIds:mode==="unsupported"?[]:[recovery,breach]},vnextStartAvailable:mode!=="unsupported",
 operations:{"broken-signal":{status:"active",missions:{[breach]:"available","broken-signal-recover":"locked","broken-signal-commander":"locked"},activeMissionRun:null,lastCompletedMissionRunId:null}},
 fieldOps:{records:{},activeMissionRun:null,lastCompletedMissionRunId:null,
   board:{cycleId:7,reportVersion:3,directiveSet:"pursuit",activeMissionIds:available,nextRotationAt:Math.floor(Date.now()/1000)+(mode==="expired"?-1:3600)},
   commander:{rank:1,progress:0,unlockedApproaches:["standard"],unlockedDirectiveTiers:["standard"]},
   region:{cycleId:7,pressure:0},
   ...(mode==="eligible"||mode==="expired"||mode==="switch"?{firstUpgradeSupplyMissionId:recovery}:mode==="native-eligible"?{firstRecoverySupplyMissionId:recovery}:{})},
};
if(mode==="stale"){
 accepted.fieldOps.activeMissionRun={runId:"accepted-run",missionId:recovery,squadIds:["alpha","ally-02","ally-03"]};
}
const before={version:1,completed:false,foundationStage:stage,revision:1,activeRunId:run};
const result={victory:true,turns:8,hostilesEliminated:4,squadStanding:3,squadDeployed:3,damageTaken:70,bonesRecovered:0};
window.quizRequests=[];
window.apiPost=async(path,body)=>{
 quizRequests.push({path,body});
 if(path.endsWith("/tactical-foundation/continue")) return {ok:true,data:accepted};
 if(path.endsWith("/tactical-foundation/state"))return {ok:true,data:accepted};
 if(path.endsWith("/campaign/ladder/state"))return {ok:true,ladder:mode==="disabled"?{enabled:false,rewards:[]}:{enabled:true,rewards:[{
   id:breach,operationId:"op01",kind:"first-clear",status:"locked",label:"Breach",reward:{xp:13,bones:37,scrap:7}
 }]}};
 if(path.endsWith("/campaign/replay/state"))return {ok:true,replay:{enabled:false,operations:[]}};
 return {ok:false,code:"fixture_unavailable"};
};
window.fixture={store,accepted};if(mode==="lab")window.DevFresh={isActive:()=>true};
store.setState({screen:"results",onboardingEnabled:true,onboardingStageId:stage,foundationCompleted:false,
 progression:before,progressionStatus:"ready",currentRunKey:run,selectedMissionId:null,progressionCommitPending:false,
 battle:{...store.getState().battle,outcome:"victory",results:result}});
createRoot(document.querySelector("#mount")).render(React.createElement(TacticalApp));
`;

const server = await createServer({configFile:false,cacheDir:"/tmp/ah-first-session-handoff-vite",
  optimizeDeps:{include:["react","react-dom/client","react/jsx-dev-runtime","lucide-react","zustand"]},
  plugins:[{name:"first-session-fixture",configureServer(s){s.middlewares.use((req,res,next)=>{
    if(!req.url?.startsWith("/first-session-fixture"))return next();
    res.setHeader("Content-Type","text/html");
    res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}</style><div id="tacticalOpsRoot" data-open="1"><div id="mount" style="height:100%"></div></div><script type="module" src="/@first-session"></script>');
  });},resolveId(id){if(id==="/@first-session")return "\0first-session";},load(id){if(id==="\0first-session")return scene;}}],
  server:{host:"127.0.0.1",port:0}});
await server.listen();
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
const root="http://127.0.0.1:"+server.httpServer.address().port;
let checks=0;
try{
  for(const width of [320,360,390,430]) for(const mode of ["eligible","telegram","native-eligible","disabled","expired","unsupported","stale","lab","switch"]){
    const page=await browser.newPage({viewport:{width,height:width===320?568:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.goto(root+"/first-session-fixture?case="+mode);
    // A saved local result is not a completed canonical operation.
    const heading=page.getByRole("heading",{name:"FULL-SQUAD DRILL COMPLETE",exact:true});
    await heading.waitFor();
    assert.equal(await page.getByRole("button",{name:"Replay training drill",exact:true}).count(),1);
    assert.equal(await page.getByText("Operation complete",{exact:true}).count(),0);
    assert.equal(await page.locator("[data-first-reward-opportunity]").count(),0);
    await page.getByRole("button",{name:"Save training & view War Table",exact:true}).click();
    await page.locator(".t-shell[data-screen=war-table]").waitFor();
    assert.deepEqual(await page.evaluate(()=>quizRequests.filter(r=>r.path.includes("/tactical-foundation/continue")).map(r=>[r.body.expectedRevision,r.body.runId])),[[1,"foundation-training-fixture"]]);
    const opportunity=page.locator("[data-first-reward-opportunity]");
    if(["stale","unsupported"].includes(mode)) {
      assert.equal(await opportunity.count(),0,"No reward CTA over accepted or unsupported combat");
    } else {
      const reward=mode==="eligible"||mode==="switch"||mode==="native-eligible"?"field-relay-recovery":"broken-signal-breach";
      assert.equal(await opportunity.getAttribute("data-first-reward-opportunity"),reward);
      assert.match(await opportunity.innerText(),/TACTICAL FOUNDATION COMPLETE/);
      assert.equal((await opportunity.innerText()).includes("8 Scrap"),reward==="field-relay-recovery"&&mode!=="native-eligible");
      assert.equal((await opportunity.innerText()).includes("12 Scrap"),mode==="native-eligible");
      if(mode==="disabled"){
        assert.doesNotMatch(await opportunity.innerText(),/37 Bones|7 Scrap/);
      }else{
        await opportunity.getByText(/Breach first-clear preview:.*37 Bones.*7 Scrap/).waitFor();
      }
      const primary=opportunity.locator(".t-wt-main-cta");
      await primary.scrollIntoViewIfNeeded();
      assert(await primary.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
      assert(await opportunity.evaluate(e=>e.scrollWidth<=e.clientWidth+1),"Reward route must not overflow");
      if(mode==="switch"){
        await opportunity.getByRole("button",{name:"View Breach brief",exact:true}).click();
      }else if(mode!=="lab"){
        await primary.click();
      }
      if(mode!=="lab"){
        await page.locator(".t-shell[data-screen=brief]").waitFor();
        const chosen=await page.evaluate(()=>({mission:fixture.store.getState().selectedMissionId,tier:fixture.store.getState().selectedDirectiveTier}));
        assert.deepEqual(chosen,{mission:mode==="switch"?"broken-signal-breach":reward,tier:"standard"});
        assert.equal(await page.evaluate(()=>quizRequests.filter(r=>/\/mission\/start$|\/claim$/.test(r.path)).length),0,"Review is not a claim or deploy");
      }
    }
    if(mode==="lab"||mode==="stale"){
      await page.getByRole("button",{name:/LEGACY/}).click();
      assert.equal(await page.getByRole("region",{name:"Battlefield Lab testing mode"}).count(),mode==="lab"?1:0);
    }
    assert.deepEqual(errors,[]);
    checks++;await page.close();
  }
  console.log("PASS Foundation reward handoff browser ("+checks+" cases, 320–430px): training terminology, authoritative next brief, fallback/expired/accepted-run gates, no claim or deploy, lab visibility");
}finally{await browser.close();await server.close();}
