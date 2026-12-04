/** Phase 1 UI and authenticated API boundary with a deterministic server DTO fixture. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {createServer} from "vite";
import {parseLadderResponse,receiptForRun,LADDER_STATE,LADDER_CLAIM} from "../js/campaign_ladder_model.js";

const first={id:"broken-signal-breach",operationId:"op01",kind:"first-clear",label:"Breach first clear",status:"claimed",reward:{xp:15}};
first.receipt={id:"phase1_first",rewardId:first.id,reward:{xp:15},runId:"qa-breach"};
const cache={id:"op01-cache",operationId:"op01",kind:"operation-cache",label:"Broken Signal Cache",status:"claimable",reward:{shards:5},slots:["weapon","fangs","gloves"]};
const future={id:"dead-air",operationId:"op03",kind:"first-clear",label:"Never reveal this future beat",status:"locked",reward:{atlasPoints:1}};
const state=(enabled=true,rewards=[first,cache,future])=>({ok:true,ladder:{enabled,rewards}});
assert.equal(parseLadderResponse(null),null);
assert.equal(parseLadderResponse({ok:true}),null);
assert.equal(parseLadderResponse(state(true,[first,first])),null);
assert.equal(parseLadderResponse(state(true,[{...first,status:"claimed",receipt:null}])),null);
assert.equal(parseLadderResponse(state(true,[{...first,receipt:{...first.receipt,rewardId:cache.id}}])),null);
assert.deepEqual(parseLadderResponse(state(false)).rewards.map(row=>row.id),[first.id]);
assert.equal(receiptForRun(parseLadderResponse(state()),first.id,"wrong"),null);
assert.equal(receiptForRun(parseLadderResponse(state()),first.id,"qa-breach").id,first.receipt.id);

const catalogue=JSON.parse(readFileSync(new URL("./fixtures/reward_catalog_v1.json",import.meta.url),"utf8"));
const modulePath="/campaign-ladder-qa.tsx";
const entry=`
import React from "react";
import {createRoot} from "react-dom/client";
import {CampaignLadder,CampaignLadderResult,useCampaignLadder} from "./tactical-ops-src/ui/CampaignLadder";
import {mountRewardGuide} from "./js/reward_guide_v1.js";
import css from "./tactical-ops-src/ui/campaignLadder.css?raw";
document.head.appendChild(Object.assign(document.createElement("style"),{textContent:css}));
const mode=new URLSearchParams(location.search).get("mode");
let accepted=null;
window.calls=[];window.refreshes=0;window.credits=0;
const original=${JSON.stringify(state())};
window.apiPost=async(path,body)=>{
  calls.push({path,body});
  if(path==="/webapp/reward-catalog/state") return {ok:true,availability:{lastHowlMode:true,lastHowlRewards:true},catalog:${JSON.stringify(catalogue)}};
  if(mode==="old") throw {status:404,data:{code:"not_found"}};
  const payload=structuredClone(original);
  if(mode==="off")payload.ladder.enabled=false;
  if(mode==="off-empty"){payload.ladder.enabled=false;payload.ladder.rewards=[];}
  if(path===${JSON.stringify(LADDER_CLAIM)}){
    if(!accepted){
      if(body.rewardId!=="op01-cache"||body.slot!=="fangs")throw {status:409};
      accepted={id:"phase1_cache",rewardId:body.rewardId,slot:body.slot,reward:{shards:5}};
      window.credits++;
      throw {status:503}; // Settlement committed, first response lost.
    }
    if(body.rewardId!==accepted.rewardId||body.slot!==accepted.slot)throw {status:409};
  }
  if(path!==${JSON.stringify(LADDER_STATE)} && path!==${JSON.stringify(LADDER_CLAIM)})throw new Error("unexpected API");
  if(accepted){const row=payload.ladder.rewards[1];row.status="claimed";row.receipt=accepted;}
  return payload;
};
function App(){const model=useCampaignLadder();return <CampaignLadder model={model} onClaimed={()=>window.refreshes++}/>;}
const root=document.querySelector("#root");
if(mode==="guide"){mountRewardGuide(root,{apiPost:window.apiPost,onNavigate:()=>window.routes++});window.routes=0;}
else if(mode==="result")createRoot(root).render(<><CampaignLadderResult runId="qa-breach" rewardId="broken-signal-breach"/><CampaignLadderResult runId="another-run" rewardId="broken-signal-breach"/></>);
else createRoot(root).render(<App/>);
`;
const vite=await createServer({configFile:false,root:process.cwd(),logLevel:"error",server:{host:"127.0.0.1",port:0},plugins:[{
  name:"campaign-ladder-qa",
  configureServer(server){
    server.middlewares.use((req,res,next)=>{
      if(req.url?.split("?")[0]!=="/campaign-ladder-qa")return next();
      res.setHeader("Content-Type","text/html");
      res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#091319;color:#eff7fa;font:16px system-ui;--t-muted:#b6c6d1;--t-accent:#75d4eb}main{margin:0;padding:8px}</style><main id="root"></main><script type="module" src="'+modulePath+'"></script>');
    });
  },
  resolveId(id){if(id===modulePath)return resolve("campaign-ladder-qa.tsx");},
  load(id){if(id===resolve("campaign-ladder-qa.tsx"))return entry;},
}]});
let browser;
try{
  await vite.listen();
  const url="http://127.0.0.1:"+vite.httpServer.address().port+"/campaign-ladder-qa";
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const faults=[];page.on("pageerror",e=>faults.push(e.message));
  await page.goto(url);
  const component=page.locator("[data-campaign-ladder]");
  const row=component.locator('[data-reward-id="op01-cache"]');
  const slot=row.getByLabel("Choose slot for Broken Signal Cache");
  const claim=row.getByRole("button",{name:"Claim Broken Signal Cache"});
  const summary=component.locator(":scope > summary");
  await summary.getByText("1 ready to claim",{exact:true}).waitFor();
  assert.equal(await component.evaluate(el=>el.open),false,"never auto-expand even for claimable rows");
  assert.equal(await claim.isVisible(),false);
  await summary.focus();
  await page.keyboard.press("Enter");
  await claim.waitFor();
  assert.equal(await claim.isDisabled(),true);
  assert.equal(await slot.locator("option").allTextContents().then(x=>x.join("/")),"Select slot/Weapon/Fangs/Gloves");
  assert.equal(await component.getByText("Never reveal this future beat").count(),0);
  for(const width of [320,360,390,430]){
    await page.setViewportSize({width,height:800});
    assert.ok(await component.evaluate(el=>el.getBoundingClientRect().right<=innerWidth+.5 &&
      document.documentElement.scrollWidth<=innerWidth+1 &&
      [...el.querySelectorAll("summary,select,button")].every(control=>control.getBoundingClientRect().height>=44)),
    "Overflow or undersized control at "+width+"px");
  }
  await slot.selectOption("fangs");
  await claim.click();
  await component.getByText("Claim not confirmed.", {exact:false}).waitFor();
  assert.equal(await slot.isDisabled(),true);
  assert.equal(await row.getByText("Confirmed",{exact:true}).count(),0);
  await row.getByRole("button",{name:"Retry Broken Signal Cache"}).click();
  await row.getByText("Confirmed receipt: phase1_cache").waitFor();
  assert.equal(await row.getByText("+5 Selector Slot Shards · Fangs").count(),1);
  assert.equal(await summary.getByText("1 ready to claim",{exact:true}).count(),0);
  await summary.click();
  assert.equal(await component.evaluate(el=>el.open),false);
  assert.equal(await row.getByText("Confirmed receipt: phase1_cache").isVisible(),false);
  const sent=await page.evaluate(()=>({writes:calls.filter(x=>x.path.endsWith("/claim")).map(x=>x.body),credits,refreshes}));
  assert.deepEqual(sent,{writes:[{rewardId:"op01-cache",slot:"fangs"},{rewardId:"op01-cache",slot:"fangs"}],credits:1,refreshes:1});

  await page.goto(url+"?mode=off");
  await component.locator("summary").click();
  assert.equal(await component.getByText("Claim history").count(),1);
  assert.equal(await component.getByText("Confirmed receipt: phase1_first").count(),1);
  assert.equal(await component.getByRole("button").count(),0);
  assert.equal(await component.locator('[data-reward-id="op01-cache"]').count(),0);
  for(const mode of ["off-empty","old"]){
    await page.goto(url+"?mode="+mode);
    await page.waitForFunction(()=>window.calls?.length===1);
    assert.equal(await component.count(),0);
  }
  await page.goto(url+"?mode=result");
  await page.getByRole("status",{name:"Confirmed campaign reward"}).waitFor();
  assert.equal(await page.getByRole("status",{name:"Confirmed campaign reward"}).count(),1);
  await page.goto(url+"?mode=guide");
  const guide=page.getByRole("group",{name:"Campaign Rewards"});
  await guide.locator("summary").click();
  await guide.getByText("Choose one: Weapon / Fangs / Gloves").waitFor();
  assert.equal(await guide.getByRole("button",{name:"Open War Table"}).count(),1);
  assert.equal(await guide.getByText("Never reveal this future beat").count(),0);
  assert.equal(await page.evaluate(()=>calls.some(x=>x.path.endsWith("/claim"))),false);
  assert.deepEqual(faults,[]);
  console.log("PASS mobile reward previews, receipt match, same-choice retry, old/off gates and read-only Guide");
} finally {await browser?.close();await vite.close();}
