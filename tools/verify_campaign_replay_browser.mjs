import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {createServer} from "vite";
import {REPLAY_PREFIX,REPLAY_STATE,REPLAY_GUIDE,parseReplay,replayBinding} from "../js/campaign_replay_model.js";

const pending={id:"pending-qa",itemId:"test_uncommon",slot:"fangs",expiresAt:1797709600};
const base={enabled:true,weekId:2970,available:17,used:12,remaining:5,resetAt:1796600000,gearPity:27,
 weeklyGearDropped:false,winsTotal:41,operations:[
 {id:"op01",unlocked:true,slots:["weapon","fangs","gloves"],supplyWins:4,defaultTargetSlot:"weapon",missions:["broken-signal-breach","broken-signal-commander"]},
 {id:"op02",unlocked:false,slots:[],supplyWins:0,defaultTargetSlot:null,missions:[]},
 {id:"op03",unlocked:true,slots:["cloak","ring","offhand"],supplyWins:5,defaultTargetSlot:"ring",
 missions:["silent-route-cold-approach","silent-route-dead-air"],canonicalPlanId:"direct-approach"}
 ],pendingGear:[pending],receipts:[],activeRun:null,reward:{xp:10,bones:25,scrap:1,shardEvery:2,runeDustEvery:5,equipmentChance:.03,pityAt:30}};
const binding={mode:"REPLAY_REWARDED",runId:"qa-replay-run",missionId:"silent-route-dead-air",operationId:"op03",targetSlot:"cloak"};
const receipt={id:"qa-replay-receipt",runId:binding.runId,operationId:"op03",missionId:binding.missionId,targetSlot:"cloak",weekId:2970,
 reward:{xp:10,bones:25,scrap:1,runeDust:0,shards:1},awardedAt:1796500000};
assert.equal(parseReplay(null),null);
assert.equal(parseReplay({ok:true,replay:{...base,remaining:99}}),null);
assert.equal(replayBinding({...binding,targetSlot:"weapon"}),null);
assert.equal(replayBinding({...binding,missionId:"broken-signal-breach"}),null);
assert.deepEqual(replayBinding(binding),binding);

const catalogue=JSON.parse(readFileSync(new URL("./fixtures/reward_catalog_v1.json",import.meta.url),"utf8"));
const pageModule="/campaign-replay-qa.tsx";
const jsx=`
import React from "react";
import {createRoot} from "react-dom/client";
import {CampaignReplay,ReplayResult,useReplay} from "./tactical-ops-src/ui/CampaignReplay";
import {TacticalApp} from "./tactical-ops-src/ui/App";
import {useBattleStore as store} from "./tactical-ops-src/store/battleStore";
import {TACTICAL_CSS} from "./tactical-ops-src/styles";
import {mountRewardGuide} from "./js/reward_guide_v1";
import css from "./tactical-ops-src/ui/campaignReplay.css?raw";
document.head.append(Object.assign(document.createElement("style"),{textContent:css}));
const mode=new URLSearchParams(location.search).get("mode");
let collected=false;
window.requests=[];window.opened=[];window.transfers=0;window.resumed=[];
const base=${JSON.stringify(base)};
const binding=${JSON.stringify(binding)},receipt=${JSON.stringify(receipt)};
window.apiPost=async(path,body)=>{
 requests.push({path,body});
 if(path==="/webapp/reward-catalog/state")return {ok:true,availability:{lastHowlMode:true,lastHowlRewards:true},catalog:${JSON.stringify(catalogue)}};
 if(path.endsWith("/foundation/state"))return {ok:true,progression:store.getState().progression};
 if(path.endsWith("/ladder/state"))return {ok:true,ladder:{enabled:false,rewards:[]}};
 if(mode==="old")throw {status:404};
 if(mode==="off")return {ok:true,replay:{enabled:false}};
 if(path===${JSON.stringify(REPLAY_PREFIX+"collect")}){
  if(body.pendingId!=="pending-qa")throw {status:409};
  if(!collected){collected=true;transfers++;throw {status:503};}
  return {ok:true,replay:{...base,pendingGear:[]},receipt:{id:"confirm",pendingId:"pending-qa",itemId:"test_uncommon",disposition:"inventory",awardedAt:1796500000}};
 }
 if(path!==${JSON.stringify(REPLAY_STATE)}&&path!==${JSON.stringify(REPLAY_GUIDE)})throw new Error("unexpected path "+path);
 if(mode==="zero"||mode==="journey-defeat")return {ok:true,replay:{...base,used:17,remaining:0}};
 if(mode==="active")return {ok:true,replay:{...base,activeRun:binding}};
 if(mode==="result")return {ok:true,replay:{...base,receipts:[receipt]}};
 return {ok:true,replay:{...base,pendingGear:collected?[]:base.pendingGear}};
};
function App(){const model=useReplay();return <CampaignReplay model={model} busy={false}
 openReplay={(...args)=>opened.push(args)} resumeReplay={run=>resumed.push(run)}/>;}
const root=document.getElementById("view");
if(mode==="guide")mountRewardGuide(root,{apiPost:window.apiPost,onNavigate:()=>{}});
else if(mode==="result")createRoot(root).render(<><ReplayResult run={binding} confirmed/><ReplayResult run={{...binding,runId:"wrong"}} confirmed/><ReplayResult run={{...binding,mode:"TRAINING"}} confirmed/></>);
else if(mode?.startsWith("journey-")){
 document.head.append(Object.assign(document.createElement("style"),{textContent:TACTICAL_CSS}));
 const wrap=document.createElement("div");wrap.id="tacticalOpsRoot";wrap.dataset.open="1";root.replaceWith(wrap);wrap.append(root);
 store.setState({foundationCompleted:true, progressionStatus:"ready",screen:"results",currentRunKey:binding.runId,
   replayRun:binding,replayReceipt:mode==="journey-victory"?receipt:null,
   replayOutcome:mode==="journey-victory"?"victory":mode==="journey-defeat"?"defeat":null,
   progression:{version:1,revision:1,completed:true,operations:{"broken-signal":{status:"cleared",missions:{}}}}});
 createRoot(root).render(<TacticalApp/>);
}
else createRoot(root).render(<App/>);
`;
const vite=await createServer({configFile:false,root:process.cwd(),logLevel:"error",server:{host:"127.0.0.1",port:0},plugins:[{
 name:"campaign-replay-browser",
 configureServer(server){server.middlewares.use((req,res,next)=>{
  if(req.url?.split("?")[0]!=="/campaign-replay-qa")return next();
  res.setHeader("Content-Type","text/html");
  res.end('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:0;background:#071722;color:#edf8ff;font:16px system-ui;--t-accent:#7dddf1;--t-muted:#b6c6d1}main{padding:8px}</style><main id="view"></main><script type=module src="'+pageModule+'"></script>');
 });},
 resolveId(id){if(id===pageModule)return resolve("campaign-replay-qa.tsx");},
 load(id){if(id===resolve("campaign-replay-qa.tsx"))return jsx;}
}]});
let browser;
try{
 await vite.listen();
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true});
 // Keep this fixed weekly snapshot inside its declared window regardless of CI date.
 await page.clock.setFixedTime(new Date((receipt.awardedAt+1)*1000));
 page.setDefaultTimeout(12000);
 const faults=[];page.on("pageerror",e=>faults.push(e.message));
 const url="http://127.0.0.1:"+vite.httpServer.address().port+"/campaign-replay-qa";
 await page.goto(url);
 const panel=page.getByRole("region",{name:"Campaign Replay",exact:true});
 await panel.getByText("5 rewarded wins left").waitFor();
 await panel.getByText("Broken Signal",{exact:true}).click();
 await panel.getByText("The Silent Route",{exact:true}).click();
 await panel.getByText("Supply progress: 4/5", {exact:false}).waitFor();
 assert.equal(await panel.getByText("27 / 30 eligible rolls",{exact:false}).isVisible(),false);
 await panel.getByText("Rewards & weekly rules",{exact:true}).click();
 await panel.getByText("27 / 30 eligible rolls",{exact:false}).waitFor();
 assert.equal(await panel.getByText("The Dead Relay",{exact:true}).count(),0);
 for(const width of [320,360,390,430]){
  await page.setViewportSize({width,height:844});
  assert.ok(await panel.evaluate(el=>{
   return el.scrollWidth<=el.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1&&
    [...el.querySelectorAll("select,summary,button")].filter(x=>x.getBoundingClientRect().height>0).every(x=>x.getBoundingClientRect().height>=44);
  }),"overflow or undersized target at "+width);
 }
 await panel.getByLabel("Target slot for The Silent Route").selectOption("offhand");
 await panel.getByRole("button",{name:"Rewarded Replay · Dead Air"}).click();
 assert.deepEqual(await page.evaluate(()=>opened),[["op03","silent-route-dead-air",{mode:"REPLAY_REWARDED",targetSlot:"offhand"}]]);
 assert.equal(await panel.getByRole("button",{name:"Training · Signal Commander"}).count(),0);
 await panel.getByText("Collect within 14 days.",{exact:false}).waitFor();
 const collect=panel.getByRole("button",{name:"Collect test uncommon"});
 await collect.click();
 await panel.getByRole("alert").getByText("Collection not confirmed.",{exact:false}).waitFor();
 await collect.click();
 await panel.getByRole("status").getByText("Equipment collected · server confirmed.").waitFor();
 assert.equal(await page.evaluate(()=>transfers),1);
 assert.deepEqual(await page.evaluate(()=>requests.filter(r=>r.path.endsWith("/collect")).map(r=>r.body)),[{pendingId:"pending-qa"},{pendingId:"pending-qa"}]);
 await page.goto(url+"?mode=zero");
 await panel.getByText("0 rewarded wins left").waitFor();
 await panel.getByText("Broken Signal",{exact:true}).click();
 await panel.getByLabel("Replay mode for Broken Signal").getByText("Training",{exact:true}).waitFor();
 await panel.getByRole("button",{name:"Training · Signal Commander"}).click();
 assert.deepEqual(await page.evaluate(()=>opened),[["op01","broken-signal-commander",{mode:"TRAINING",targetSlot:"weapon"}]]);
 assert.equal(await panel.getByRole("button",{name:"Rewarded Replay · Breach"}).count(),0);
 await page.goto(url+"?mode=active");
 await panel.getByRole("button",{name:"Resume accepted replay"}).click();
 assert.deepEqual(await page.evaluate(()=>resumed),[binding]);
 for(const mode of ["old","off"]){
  await page.goto(url+"?mode="+mode);await page.waitForFunction(()=>window.requests?.length===1);
  assert.equal(await panel.count(),0);
 }
 await page.goto(url+"?mode=result");
 await page.getByRole("region",{name:"Confirmed replay reward"}).waitFor();
 assert.equal(await page.getByRole("region",{name:"Confirmed replay reward"}).count(),1);
 await page.getByText("Training · no campaign replay rewards",{exact:false}).waitFor();
 await page.goto(url+"?mode=guide");
 const guide=page.locator('details[aria-label="Campaign Replay rewards"]');
 await guide.locator("summary").click();
 await guide.getByText("Verified rewarded victory:",{exact:false}).waitFor();
 assert.equal(await page.evaluate(()=>requests.some(r=>r.path.endsWith("/collect")||r.path.endsWith("/start")||r.path.endsWith("/replay/state"))),false);
 for(const [width,mode] of [[320,"journey-defeat"],[390,"journey-victory"],[430,"journey-pending"]]){
  await page.setViewportSize({width,height:844});
  await page.goto(url+"?mode="+mode);
  const resultScreen=page.getByRole("region",{name:"Operation 03 replay result"});
  const next=resultScreen.getByRole("button",{name:"Choose another Silent Route replay"});
  if(mode==="journey-pending"){
   await resultScreen.getByRole("button",{name:"Retry confirmation"}).waitFor();
   assert.equal(await next.count(),0);
   continue;
  }
  await next.click();
  const target=panel.getByLabel("Target slot for The Silent Route");
  await target.waitFor();
  assert.equal(await target.inputValue(),"ring","uses current server default, not old target lock");
  assert.equal(await panel.getByText("The Silent Route",{exact:true}).evaluate(el=>el.closest("summary")===document.activeElement),true);
  await panel.getByRole("button",{name:(mode==="journey-defeat"?"Training":"Rewarded Replay")+" · Dead Air"}).waitFor();
  await target.selectOption("offhand");
  assert.equal(await target.inputValue(),"offhand");
  assert.ok(await page.evaluate(()=>requests.every(r=>r.path.endsWith("/state"))),"return and edit perform no writes");
  await page.goto(url+"?mode="+mode);
  await resultScreen.getByRole("button",{name:"Return to War Table"}).click();
  await page.locator('[data-screen="war-table"]').waitFor({state:'attached'});
  assert.equal(await target.isVisible(),false,"original generic exit retains the command view");
  console.log("REPLAY_RETURN_PASS",width,mode);
 }
 assert.deepEqual(faults,[]);
 console.log("PASS Phase 2 browser: mobile modes and targeting, rollover/pity/Supply, pending retry, accepted resume, receipt identity and read-only Reward Guide");
}finally{await browser?.close();await vite.close();}
