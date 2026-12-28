// No live account: production StoryDelivery/entry functions with controlled read-only responses.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {execFileSync} from "node:child_process";
import {mkdir, readFile} from "node:fs/promises";
import {chromium} from "playwright";

const evidence = process.env.HUB_NAV_EVIDENCE;
const story = await readFile("js/story_delivery.js", "utf8");
const contextSource = await readFile("js/contextual_discovery.js", "utf8");
const baselineStory = execFileSync("git", ["show", "ccd9911b:js/story_delivery.js"], {encoding:"utf8"});
const baselineContext = execFileSync("git", ["show", "ccd9911b:js/contextual_discovery.js"], {encoding:"utf8"});
const quote = {equipped:[{slot:"weapon", key:"rustfang_fangs", name:"Rustfang Fangs", stars:2,maxStars:5,canUpgrade:false,costNext:{bones:36,scrap:12,rune_dust:0}}],balances:{bones:476,scrap:8,rune_dust:1}};
const missions = await readFile("js/missions.js", "utf8");
const start = missions.indexOf("  let _tacticalOpening = false");
const end = missions.indexOf("\n  function render()", start);
assert.ok(start >= 0 && end > start);
const realTactical = missions.slice(start, end);
const state = { ok:true, data:{ foundationStage:"completed", completed:true, revision:10 } };
const server = createServer((req,res)=>{
  res.setHeader("content-type","application/json");
  if(req.url === "/foundation"){ res.end(JSON.stringify(state)); return; }
  res.setHeader("content-type","text/html; charset=utf-8");
  res.end(`<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;background:#101923;color:#ecf7ff;font:15px system-ui}main{width:100%;max-width:430px;margin:auto}
.ahn-signal-top{padding:12px;background:#152a3b;color:#9fd6ff;font-weight:bold}#hubStoryRoot{padding:12px}
main:has(.ahs-activity-list) #fallback{display:none}#fallback,#destination{padding:14px;border:1px solid #475a6b;border-radius:8px}#proof{padding:12px;color:#d4aa76;font-size:11px;letter-spacing:.13em}</style>
<main id="hubBack"><div id="proof">CONTROLLED QUOTE FIXTURE · NOT LIVE</div>
<header class="ahn-signal-top"><span>CURRENT SIGNAL</span></header>
<div id="hubStoryRoot"></div><div id="fallback">Open MoonLab</div><aside id="destination" hidden></aside></main>`);
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const url = "http://127.0.0.1:"+server.address().port;
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});

async function open({source=story,delay=300,backend=false,fail=false,holdOpen=120,video=false,afterFtue=false,width=390,baseline=false}={}) {
  const c=await browser.newContext({viewport:{width,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,
    ...(video?{recordVideo:{dir:evidence,size:{width:390,height:844}}}:{})});
  const p=await c.newPage();
  await p.goto(url);
  await p.evaluate(({delay,backend,fail,holdOpen,state,afterFtue,quote})=>{
    window.__ahAlphaAccountSession={userId:"isolated-fixture"}; window.sleep=ms=>new Promise(r=>setTimeout(r,ms));
    window.Q={delay,backend,fail,holdOpen,ready:false,calls:[],opened:[],newRun:false};
    window.routeState={primary:{kind:"node_hot",title:"Explore the map",subtitle:"A signal is marked on the map.",target:{type:"map_node",nodeId:"edge_of_chain"}}};
    const count = key=>{ if(Q.ready)Q.calls.push(key); };
    window.Onboarding={refreshContinuity:async()=>count("tutorial"),getTutorial:()=>({ok:true}),
      getFirstSignal:()=>({eligible:afterFtue,state:"COMPLETED",world_discovery:"done"})};
    const cp={ok:true,eligible:false,show:false};
    window.Campaign={refresh:async()=>{count("campaign");return cp},state:()=>cp};
    window.CTA={refresh:async()=>{count("cta");return routeState;}, getState:()=>routeState,openTarget:async t=>window.openTarget(t.nodeId)};
    window.Forge={open:()=>window.openTarget("FORGE"),openUpgrade:key=>window.openTarget("UPGRADE "+key)};
    window.quote=quote;
    window.FtueGrowthP3={refreshOnReturn:async()=>count("ambient")};
    window.apiPost=async(path)=>{
      count(path);
      if(path==="/webapp/forge/state")return{ok:true,data:structuredClone(window.quote)};
      if(path==="/webapp/missions/state")return{ok:true,data:{active:null,offers:[]}};
      if(path!=="/webapp/tactical-foundation/state")return{ok:true};
      if(!Q.ready)return structuredClone(state);
      if(Q.backend) return (await fetch("/foundation")).json();
      await sleep(Q.delay);
      if(Q.fail) throw Error("QA network error");
      const result=structuredClone(state);
      if(Q.newRun)result.data.fieldOps={activeMissionRun:{runId:"accepted"}};
      return result;
    };
    window.openTarget=async name=>{
      await sleep(Q.holdOpen);
      Q.opened.push(name);
      const view=document.querySelector("#destination");view.textContent=name;view.hidden=false;
      return true;
    };
    window.ensureTacticalOpsLoaded=async()=>count("load-tactical");
    window.TacticalOps={open:async()=>window.openTarget("WAR TABLE OPEN")};
    window.Missions={tacticalAccess:()=>true,refreshGuided:()=>{}};
  },{delay,backend,fail,holdOpen,state,afterFtue,quote});
  await p.addScriptTag({content: `(() => { const tacticalAccess=window.Missions.tacticalAccess; const close=()=>{};
  ${realTactical}
  window.Missions.openTacticalOps=openTacticalOps; })();`});
  await p.addScriptTag({content:baseline?baselineStory:source});
  await p.addScriptTag({content:baseline?baselineContext:contextSource});
  await p.evaluate(async()=>{await StoryDelivery.refreshReturn(); await ContextualDiscovery.refreshNextMoveAvailability(); StoryDelivery.refreshHub("fixture");});
  return {c,p};
}

try{
  const base=await open({baseline:true,delay:0});
  assert.equal(await base.p.locator("[data-activity=forge]").count(),0);
  if(evidence){await mkdir(evidence,{recursive:true});await base.p.screenshot({path:evidence+"/career-before-390.png"});}
  await base.c.close();
  console.log("PASS baseline reproduced: no Forge path for exact shortfall");
  for (const width of [320,390,430]) {
    const {p,c}=await open({width,delay:0});
    const goal = p.locator("[data-activity=forge]");
    await goal.waitFor();
    assert.match(await goal.innerText(),/Upgrade Rustfang Fangs to ★3/);
    assert.match(await goal.innerText(),/Need 4 Scrap \(8\/12\)/);
    assert.equal(await p.locator("[data-activity=canonical]").count(),1);
    assert.equal(await p.locator("[data-activity=tactical]").count(),1);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
    if(evidence) { await mkdir(evidence,{recursive:true}); await p.screenshot({path:evidence+"/career-"+width+".png"}); }
    await goal.tap();
    await p.getByText("UPGRADE rustfang_fangs",{exact:true}).waitFor();
    assert.deepEqual(await p.evaluate(()=>Q.opened),["UPGRADE rustfang_fangs"]);
    await c.close();
    console.log("PASS",width,"exact shortfall, canonical alternatives, exact Forge entry");
  }
  const {p,c}=await open({delay:0});
  const observe = async q=>p.evaluate(q=>ContextualDiscovery.observe("/webapp/forge/state",{ok:true,data:q}),q);
  const freshGoal = ()=>p.evaluate(()=>ContextualDiscovery.nextMoveFacts().forgeGoal);
  const bad = [
    {...quote,equipped:[]}, {...quote,equipped:[null]}, {...quote,equipped:[{...quote.equipped[0],slot:"PET"}]},
    {...quote,balances:{...quote.balances,scrap:"8"}},
    {...quote,equipped:[{...quote.equipped[0],canUpgrade:true}]},
    {...quote,equipped:[{...quote.equipped[0],stars:5}]},
    {...quote,equipped:[{...quote.equipped[0],costNext:{bones:36,scrap:12,foreign:1}}]},
    {...quote,balances:{...quote.balances,scrap:12},equipped:[{...quote.equipped[0],canUpgrade:true}]},
  ];
  for(const q of bad){
    await observe(quote);
    assert.ok(await freshGoal());
    await observe(q);
    assert.equal(await freshGoal(),null);
  }
  await observe(quote);
  await p.evaluate(()=>ContextualDiscovery.observe("/webapp/forge/state",{ok:false}));
  assert.equal(await freshGoal(),null);
  await observe(quote);
  assert.ok(await freshGoal());
  const uuid="00000000-0000-0000-0000-000000000001";
  const unresolved={slot:"PET",key:uuid,name:uuid,stars:1,maxStars:5,canUpgrade:true,costNext:{bones:1,scrap:0,rune_dust:0}};
  await observe({...quote,equipped:[null,unresolved,...quote.equipped]});
  assert.ok(await freshGoal());
  assert.equal(await p.evaluate(()=>ContextualDiscovery.nextMoveFacts().forge),false);
  await observe({...quote,equipped:[{...unresolved,name:"Named companion"}]});
  assert.equal(await p.evaluate(()=>ContextualDiscovery.nextMoveFacts().forge),true);
  await observe({...quote,balances:{bones:36,scrap:12,rune_dust:1},equipped:[{...quote.equipped[0],canUpgrade:true}]});
  assert.equal(await p.evaluate(()=>ContextualDiscovery.nextMoveFacts().forge),true);
  assert.equal(await freshGoal(),null);
  await observe(quote);
  await p.evaluate(()=>{window.__ahAlphaAccountSession={userId:"other"};});
  assert.equal(await freshGoal(),null);
  await p.evaluate(()=>{window.__ahAlphaAccountSession={userId:"original"};});
  await observe(quote);
  await p.evaluate(()=>{window.quote={equipped:[]}; ContextualDiscovery.observe("/webapp/forge/upgrade",{ok:true,data:{}});});
  assert.equal(await freshGoal(),null);
  await c.close();
  const active = await open({delay:0});
  await active.p.evaluate(()=>{Q.ready=true;Q.newRun=true;});
  await active.p.evaluate(()=>StoryDelivery.refreshReturn());
  await active.p.locator("[data-activity=resume]").waitFor();
  assert.equal(await active.p.locator("[data-activity=forge]").count(),0);
  assert.equal(await active.p.locator("[data-activity]").count(),1);
  await active.c.close();
  console.log("PASS accepted tactical run remains exclusive resume");
  const changed=await open({delay:0});
  await changed.p.evaluate(()=>{window.quote.balances.scrap=9;});
  await changed.p.locator("[data-activity=forge]").tap();
  await changed.p.getByText("This route changed. Choose an available activity.",{exact:true}).waitFor();
  assert.deepEqual(await changed.p.evaluate(()=>Q.opened),[]);
  await changed.c.close();
  console.log("PASS changed quote rejected before navigation");
  console.log("PASS malformed, unavailable, PET, cap, already affordable, actor change, and successful upgrade invalidation");
} finally {await browser.close();server.close();}
