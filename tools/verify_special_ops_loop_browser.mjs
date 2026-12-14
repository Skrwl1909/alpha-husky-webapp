/** Integrated client against isolated account-shaped state. Never connects to production. */
import assert from "node:assert/strict";
import {mkdirSync,readFileSync} from "node:fs";
import {createServer} from "vite";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const catalog=JSON.parse(readFileSync(new URL("./fixtures/reward_catalog_v1.json",import.meta.url),"utf8"));
const entry=`
import React from "react";
import {createRoot} from "react-dom/client";
import {TacticalApp} from "/tactical-ops-src/ui/App.tsx";
import {TACTICAL_CSS} from "/tactical-ops-src/styles.ts";
import {useBattleStore as store} from "/tactical-ops-src/store/battleStore.ts";
import {setHost} from "/tactical-ops-src/host/bridge.ts";
const state=new URLSearchParams(location.search).get("state");
const ids=["field-relay-recovery","field-relay-hold","field-squad-survival"];
const cycleId=7;
const ready=state!=="expired";
const recorded=state!=="first";
const falseRelay={runId:"counterstrike_v1_fixture",missionId:"counterstrike-false-relay",victory:true,firstClear:true,rounds:7,
  control:5,verification:"SERVER_COMMAND_WORKER",intelStatus:"NONE",intelConsumedByRunId:null};
const board={cycleId,reportVersion:3,nextRotationAt:Math.floor(Date.now()/1000)+(ready?86400:-1),activeMissionIds:ids};
const progression={version:1,revision:15,completed:true,foundationStage:"completed",operations:{"broken-signal":{status:"cleared",missions:{}}},
  vnextStartAvailable:true,operationAuthority:{version:1,missionIds:ids},
  fieldOps:{board,records:Object.fromEntries(ids.map(id=>[id,{missionId:id,clearCount:recorded?1:0,lastClearCycle:recorded?cycleId:null,
    lastChallengeCycle:state==="complete"||id!==ids[1]?cycleId:null}])),
    rotationProgress:{cycleId,total:3,securedCount:recorded?3:0,clearedMissionIds:recorded?ids:[],
      challengeMissionIds:state==="complete"?ids:[],advancedMissionIds:[]},
    commander:{rank:2,progress:9,nextRankAt:18,unlockedApproaches:["standard"],unlockedDirectiveTiers:["standard"]}},
  counterstrike:{version:1,available:true,blocked:false,activeRunId:null,firstClear:recorded?falseRelay:null,latestResult:null},
  signalTrials:{enabled:true,highestCleared:recorded?6:2,activeRun:null},
  lastHowl:{runId:null,status:null,best:{completedWaves:6,kills:23},rewardsVersion:1}
};
window.calls=[];
window.fixtureStore=store;
if(state==="mastery"){
  progression.fieldOps.commander.rank=3;
  progression.fieldOps.commander.unlockedDirectiveTiers=["standard","advanced"];
  progression.fieldOps.masteryPath={version:1,accomplishment:null,firstLockdownClear:null,unlockedChallenge:null};
}
const catalog=${JSON.stringify(catalog)};
const now=new Date();const thu=new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()+3-((now.getUTCDay()+6)%7)));
const week=thu.getUTCFullYear()+"-W"+String(Math.ceil(((thu-Date.UTC(thu.getUTCFullYear(),0,1))/86400000+1)/7)).padStart(2,"0");
for(const item of catalog.offers.filter(row=>row.sourceId==="tactical:last-howl")){
  item.details.currentWeek=week;
  if(item.id.endsWith(":top-runs") && state!=="first")item.details.weeklyEarned={bones:10,scrap:2,rune_dust:0};
  if(item.id.endsWith(":milestone:3") && state!=="first")item.progress={current:3,target:3,claimed:true};
}
const evidence={file:"tactical_field_ops.py",symbol:"firstLockdownClear"};
const collectionFixtures=[
  ["badge:relay_sentinel","Relay Sentinel","challenge:fixture-lockdown",state==="mastery"?false:null,state==="mastery"?"conditional":"blocked","First recorded Relay Lockdown clear."],
  ["badge:field-tested","Field Tested","challenge:fixture-field",state==="first"?false:true,"conditional","Complete three distinct Field Contracts."],
  ["frame:oracle_signal","Oracle Signal","challenge:fixture-guardian",false,"conditional","Win Guardian of Dead Relay."],
  ["skin:shardborn_wardener","Shardborn Wardener","challenge:fixture-forge",false,"preview_only","Preview only."],
];
for(const [id,name,sourceId,owned,status,condition] of collectionFixtures){
  const [kind,key]=id.split(":");
  catalog.sources.push({id:sourceId,name,status:status==="blocked"?"blocked":"conditional",authority:"verified_tactical",evidence,note:""});
  catalog.rewards.push({id,key,kind,name,status:status==="preview_only"?"preview_only":"registered",rarity:"",slot:"",
    owned:status==="preview_only"?null:owned,quantity:null});
  catalog.offers.push({id:sourceId+":unlock",sourceId,status,method:"guaranteed",repeat:"once",condition,
    grants:[{rewardId:id,quantityKind:status==="preview_only"?"preview":"unlock",amount:status==="preview_only"?null:1}],
    evidence,progress:null,chance:null,details:{}});
}
window.apiPost=async(path,body)=>{
  calls.push(path);
  if(path==="/webapp/reward-catalog/state"){
    if(Object.keys(body).length) throw Error("Unexpected account target");
    if(state==="expired")throw Error("fixture unavailable");
    return {ok:true,catalog,availability:{lastHowlMode:true,lastHowlRewards:state!=="complete"}};
  }
  return{ok:true,data:progression};
};
setHost({openForge:()=>calls.push("forge-ui"),openQuests:()=>calls.push("quests-ui"),openRewardGuide:()=>calls.push("guide-ui")});
store.setState({screen:state==="result"?"results":"war-table",progression,
  progressionStatus:"ready",foundationCompleted:true,onboardingEnabled:true,busy:false,progressionCommitPending:false,
  ...(state==="result"?{currentRunKey:falseRelay.runId,selectedMissionId:falseRelay.missionId,counterstrikeResult:falseRelay,lastHowl:null}:{})});
const css=document.createElement("style");css.textContent=TACTICAL_CSS;document.head.append(css);
createRoot(document.getElementById("mount")).render(React.createElement(TacticalApp));
`;
const server=await createServer({configFile:false,cacheDir:"node_modules/.vite-special-ops-loop",optimizeDeps:{include:["react","react-dom/client","react/jsx-dev-runtime","lucide-react","zustand"]},server:{host:"127.0.0.1",port:0,hmr:false},plugins:[{
  name:"special-ops-fixture",
  configureServer(s){s.middlewares.use("/special-loop",async(_req,res)=>{
    res.setHeader("Content-Type","text/html");
    res.end(await s.transformIndexHtml("/special-loop",'<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#07111b}</style><div id="tacticalOpsRoot" data-open="1"><div id="mount" style="height:100%"></div></div><script type="module">'+entry+"</script>"));
  });}
}]});
await server.listen();
let browser;
try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:["--no-sandbox"]});
  mkdirSync("artifacts/special-ops-loop",{recursive:true});
  for(const width of [320,390,430]){
    const page=await browser.newPage({viewport:{width,height:844},hasTouch:true,reducedMotion:"reduce"});
    page.setDefaultTimeout(8000);
    const errors=[]; page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
    await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:")?r.continue():r.abort());
    for(const mode of ["first","challenge","complete","expired","result"]){
      await page.goto("http://127.0.0.1:"+server.httpServer.address().port+"/special-loop?state="+mode);
      if(mode==="result"){
        await page.getByRole("button",{name:"SPECIAL OPERATIONS",exact:true}).click();
      }else{
        const browse=page.getByRole("button",{name:"Browse Challenges"});
        if(!await browse.isVisible())await page.getByRole("navigation",{name:"Tactical command sections"}).getByRole("button",{name:/OPERATIONS/}).click();
        await browse.click();
      }
      const panel=page.getByRole("region",{name:"Field challenges"});
      await panel.waitFor();
      assert(await page.getByRole("region",{name:"Counterstrike operation"}).getByText(mode==="first"?"First clear not recorded":"First clear recorded",{exact:true}).isVisible());
      assert(await page.getByRole("region",{name:"Relay Pressure levels"}).getByText(mode==="first"?"2/6 CLEARED":"6/6 CLEARED",{exact:true}).isVisible());
      const howl=page.getByRole("region",{name:"Last Howl",exact:true});
      assert(!(await howl.innerText()).includes("WEEKLY SUPPLY"));
      await howl.getByText("Run goals & reward rules",{exact:true}).click();
      const rules=await howl.innerText();
      assert(rules.includes("Monday at 00:00 UTC")&&rules.includes("clear wave 7")&&rules.includes("not your live balance"));
      assert(!(await page.evaluate(()=>calls)).includes("/webapp/reward-catalog/state"));
      await howl.getByRole("button",{name:"CHECK WEEKLY SUPPLY"}).click();
      const supply=howl.getByRole("status",{name:"Last Howl weekly supply"});
      const expected=mode==="complete"?"new Last Howl rewards are disabled":mode==="expired"?"Current supply could not be confirmed":mode==="first"?"No confirmed weekly totals":"10/96 Bones";
      await supply.getByText(expected,{exact:false}).waitFor();
      if(mode==="challenge") {
        assert((await supply.innerText()).includes("Wave 3: 4 Bones · 1 Scrap · claimed"));
        if(width===390){await supply.scrollIntoViewIfNeeded();await page.screenshot({path:"artifacts/special-ops-loop/390-weekly-supply.png"});}
        await page.evaluate(()=>window.dispatchEvent(new Event("ah:session-state-changed")));
        await supply.getByText("10/96 Bones",{exact:false}).waitFor({state:"detached"});
      }
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const collection=panel.locator('details[aria-label="Collection and mastery"]');
      const readsBefore=await page.evaluate(()=>calls.filter(p=>p==="/webapp/reward-catalog/state").length);
      const badgeReadsBefore=await page.evaluate(()=>calls.filter(p=>p.includes("/badges")).length);
      await collection.getByText("Collection & mastery",{exact:true}).click();
      assert.equal(await page.evaluate(()=>calls.filter(p=>p==="/webapp/reward-catalog/state").length),readsBefore);
      await collection.getByRole("button",{name:"CHECK COLLECTION"}).click();
      if(mode==="expired") await collection.getByText("Collection details are unavailable.",{exact:false}).waitFor();
      else {
        await collection.locator("li strong").getByText("Oracle Signal",{exact:true}).waitFor();
        assert((await collection.innerText()).includes("Relay Sentinel · Ownership unconfirmed"));
        assert((await collection.innerText()).includes("Acquisition unavailable"));
        assert(!(await collection.innerText()).includes("Shardborn Wardener"));
        if(mode==="first") {
          await collection.getByRole("button",{name:"VIEW FIELD OPS BOARD"}).waitFor();
          assert((await collection.innerText()).includes("Field Tested · Not earned"));
        } else {
          await collection.getByRole("button",{name:"REVIEW CAMPAIGN"}).waitFor();
          assert((await collection.innerText()).includes("Owned · Field Tested"));
        }
        await collection.getByRole("button",{name:"FULL REWARD GUIDE"}).click();
        assert(await page.evaluate(()=>calls.includes("guide-ui")));
        if(width===390 && mode==="challenge"){
          await collection.scrollIntoViewIfNeeded();
          await page.screenshot({path:"artifacts/special-ops-loop/390-collection.png"});
        }
        await page.evaluate(()=>window.dispatchEvent(new Event("ah:session-state-changed")));
        await collection.locator("li strong").getByText("Oracle Signal",{exact:true}).waitFor({state:"detached"});
      }
      await collection.getByText("Collection & mastery",{exact:true}).click();
      assert.equal(await page.evaluate(()=>calls.filter(p=>p.includes("/badges")).length),badgeReadsBefore);
      const open=mode==="first"||mode==="challenge"||mode==="result";
      if(mode==="complete"){
        await panel.getByText("Other ways to progress",{exact:true}).click();
        await panel.getByRole("button",{name:"QUEST BOARD"}).click();
        assert(await page.evaluate(()=>calls.includes("quests-ui")));
        await panel.getByRole("button",{name:"CAMPAIGN REWARDS"}).click();
        const rewards=page.getByRole("region",{name:"Campaign rewards and replay"});
        await rewards.waitFor();
        assert(await rewards.evaluate(el=>document.activeElement===el));
        await page.getByRole("button",{name:/ALL MODES/i}).click();
        await page.getByRole("button",{name:"Browse Challenges"}).click();
        await panel.getByRole("button",{name:"OPEN FORGE"}).click();
        assert(await page.evaluate(()=>calls.includes("forge-ui")));
        await panel.getByRole("button",{name:"REVIEW BUILD"}).click();
        await page.getByLabel("Character progression and mastery",{exact:true}).waitFor();
        await page.getByRole("button",{name:"Close Signal Atlas"}).click();
        await page.getByRole("navigation",{name:"Tactical command sections"}).getByRole("button",{name:/COMMAND/}).waitFor();
        await page.getByRole("navigation",{name:"Tactical command sections"}).getByRole("button",{name:/OPERATIONS/}).click();
        await page.getByRole("button",{name:"Browse Challenges"}).click();
      }
      if(width===390&&mode==="complete")await page.screenshot({path:"artifacts/special-ops-loop/390-complete.png"});
      await panel.getByRole("button",{name:open?"OPEN FIELD GOAL":"FIELD OPS BOARD"}).click();
      const field=page.getByRole("region",{name:"Current Field Ops",exact:true});
      await field.waitFor();
      if(mode==="expired")assert((await field.innerText()).includes("Refresh the War Table to confirm"));
      else assert((await field.innerText()).includes(mode==="first"?"0/3 secured":"3/3 secured"));
      if(mode==="challenge"||mode==="result"){
        const selected=field.getByRole("navigation",{name:"Select a Field Op"}).getByRole("button",{pressed:true});
        assert(/RELAY HOLD/i.test(await selected.innerText()),await selected.innerText());
        assert((await field.getByLabel("Confirmed reward eligibility").innerText()).includes("CLEAR SECURED"));
      }
      assert((await page.evaluate(()=>calls)).every(p=>p==="forge-ui"||p==="quests-ui"||p==="guide-ui"||p.endsWith("/state")));
      console.log("SPECIAL_OPS_LOOP_PASS",width,mode);
    }
    if(width===390) {
      await page.goto("http://127.0.0.1:"+server.httpServer.address().port+"/special-loop?state=mastery");
      await page.getByRole("navigation",{name:"Tactical command sections"}).getByRole("button",{name:/OPERATIONS/}).click();
      await page.getByRole("button",{name:"Browse Challenges"}).click();
      const collection=page.locator('details[aria-label="Collection and mastery"]');
      await collection.getByText("Collection & mastery",{exact:true}).click();
      await collection.getByRole("button",{name:"CHECK COLLECTION"}).click();
      await collection.getByRole("button",{name:"REVIEW RELAY MASTERY"}).click();
      const proof=await page.evaluate(()=>{
        const p=fixtureStore.getState();return [p.screen,p.selectedMissionId,p.selectedDirectiveTier,p.currentRunKey,window.calls];
      });
      assert.deepEqual(proof.slice(0,4),["brief","field-relay-hold","advanced",null]);
      assert(proof[4].every(p=>p.endsWith("/state")));
      console.log("COLLECTION_MASTERY_BRIEF_PASS",width);
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
}finally{if(browser)await browser.close();await server.close();}
