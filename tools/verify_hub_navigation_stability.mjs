// No live account: production StoryDelivery/entry functions with controlled read-only responses.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {execFileSync} from "node:child_process";
import {mkdir, readFile} from "node:fs/promises";
import {chromium} from "playwright";

const evidence = process.env.HUB_NAV_EVIDENCE;
const story = await readFile("js/story_delivery.js", "utf8");
const missions = await readFile("js/missions.js", "utf8");
const start = missions.indexOf("  let _tacticalOpening = false");
const end = missions.indexOf("\n  function render()", start);
assert.ok(start >= 0 && end > start);
const realTactical = missions.slice(start, end);
const state = { ok:true, data:{ foundationStage:"completed", completed:true, revision:10 } };
const server = createServer((req,res)=>{
  res.setHeader("content-type","application/json");
  if(req.url === "/foundation"){ res.end(JSON.stringify(state)); return; }
  res.setHeader("content-type","text/html");
  res.end(`<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;background:#101923;color:#ecf7ff;font:15px system-ui}main{width:100%;max-width:430px;margin:auto}
.ahn-signal-top{padding:12px;background:#152a3b;color:#9fd6ff;font-weight:bold}#hubStoryRoot{padding:12px}
main:has(.ahs-activity-list) #fallback{display:none}#fallback,#destination{padding:14px;border:1px solid #475a6b;border-radius:8px}#proof{padding:12px;color:#d4aa76;font-size:11px;letter-spacing:.13em}</style>
<main id="hubBack"><div id="proof">390 PX · HUB NAVIGATION QA</div>
<header class="ahn-signal-top"><span>CURRENT SIGNAL</span></header>
<div id="hubStoryRoot"></div><div id="fallback">Open MoonLab</div><aside id="destination" hidden></aside></main>`);
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const url = "http://127.0.0.1:"+server.address().port;
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});

async function open({source=story,delay=300,backend=false,fail=false,holdOpen=120,video=false,afterFtue=false}={}) {
  const c=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,
    ...(video?{recordVideo:{dir:evidence,size:{width:390,height:844}}}:{})});
  const p=await c.newPage();
  await p.goto(url);
  await p.evaluate(({delay,backend,fail,holdOpen,state,afterFtue})=>{
    window.sleep=ms=>new Promise(r=>setTimeout(r,ms));
    window.Q={delay,backend,fail,holdOpen,ready:false,calls:[],opened:[],newRun:false};
    window.routeState={primary:{kind:"node_hot",title:"Explore the map",subtitle:"A signal is marked on the map.",target:{type:"map_node",nodeId:"edge_of_chain"}}};
    const count = key=>{ if(Q.ready)Q.calls.push(key); };
    window.Onboarding={refreshContinuity:async()=>count("tutorial"),getTutorial:()=>({ok:true}),
      getFirstSignal:()=>({eligible:afterFtue,state:"COMPLETED",world_discovery:"done"})};
    const cp={ok:true,eligible:false,show:false};
    window.Campaign={refresh:async()=>{count("campaign");return cp},state:()=>cp};
    window.CTA={refresh:async()=>{count("cta");return routeState;}, getState:()=>routeState,openTarget:async t=>window.openTarget(t.nodeId)};
    window.Forge={open:()=>true};
    window.ContextualDiscovery={
      nextMoveFacts:()=>({forge:true}),refreshNextMoveAvailability:async()=>count("all-discovery"),
      refreshNextMoveDestination:async d=>{count(d);return true;},
      openDestination:async d=>window.openTarget(d),
    };
    window.FtueGrowthP3={refreshOnReturn:async()=>count("ambient")};
    window.apiPost=async(path)=>{
      count(path);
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
  },{delay,backend,fail,holdOpen,state,afterFtue});
  await p.addScriptTag({content: `(() => { const tacticalAccess=window.Missions.tacticalAccess; const close=()=>{};
  ${realTactical}
  window.Missions.openTacticalOps=openTacticalOps; })();`});
  await p.addScriptTag({content:source});
  await p.evaluate(()=>StoryDelivery.refreshReturn());
  return {c,p};
}
async function begin(p) {
  await p.evaluate(()=>{
    Q.ready=true;
    const heading=document.querySelector(".ahn-signal-top > span");
    const root=document.querySelector("#hubStoryRoot");
    const card=root.querySelector(".ahs-activity-card");
    Q.samples=[];
    Q.snap=()=>{ const a=root.querySelector(".ahs-activity-card"); return {
      same:card===a,height:a?.getBoundingClientRect().height,heading:heading.textContent.trim(),
      fallback:document.getElementById("fallback").getClientRects().length>0,
      innerHeading:Array.from(root.querySelectorAll(".ahs-story-kicker")).some(n=>n.textContent==="YOUR NEXT MOVE")
    }; };
    Q.before=Q.snap();
    // Record every render frame and mutations, including synchronous heading changes.
    Q.monitor=true;
    new MutationObserver(events=>{
      if(!Q.monitor)return;
      for(const e of events)if(e.type==="characterData" && e.target.parentNode===heading && /CURRENT SIGNAL/.test(e.oldValue||""))
        Q.samples.push({...Q.snap(),heading:"CURRENT SIGNAL"});
      Q.samples.push(Q.snap());
    }).observe(document.querySelector("#hubBack"),{characterData:true,characterDataOldValue:true,subtree:true,childList:true,attributes:true});
    function sample(){if(Q.monitor){Q.samples.push(Q.snap());requestAnimationFrame(sample);}}
    requestAnimationFrame(sample);
  });
}
function stable(q, label) {
  assert.ok(q.samples.length>=3,label);
  assert.equal(q.before.innerHeading,false,"duplicate heading");
  assert.ok(q.samples.every(x=>x.same && x.height===q.before.height &&
    x.heading==="YOUR NEXT MOVE" && !x.fallback && !x.innerHeading),label+" changed during wait: "+
    JSON.stringify(q.samples.find(x=>!x.same||x.heading!=="YOUR NEXT MOVE"||x.height!==q.before.height||x.fallback)));
}

try{
 for(const delay of [300,1000,3000]){
  const {p,c}=await open({delay});
  await begin(p);
  await p.getByRole("button",{name:"Take the Field"}).tap();
  await p.getByRole("status").getByText("Opening War Table…",{exact:true}).waitFor({timeout:220});
  await p.evaluate(()=>{document.querySelector("[data-activity=tactical]").click();document.querySelector("[data-activity=forge]").click();});
  await p.getByText("WAR TABLE OPEN",{exact:true}).waitFor({timeout:delay+4000});
  const q=await p.evaluate(()=>{Q.monitor=false;return{...Q,snap:undefined}});
  stable(q,"delay="+delay);
  assert.deepEqual(q.opened,["WAR TABLE OPEN"]);
  assert.deepEqual(q.calls.sort(),["/webapp/tactical-foundation/state","campaign","cta","load-tactical","tutorial"],"exactly one gate refresh; no ambient reads");
  console.log("PASS "+delay+" ms: "+q.samples.length+" intact observations, immediate status and exactly one entry");
  await c.close();
 }
 {
  const {c,p}=await open({backend:true,holdOpen:700});
  const cdp=await c.newCDPSession(p);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions",{offline:false,latency:1000,downloadThroughput:32*1024,uploadThroughput:16*1024,connectionType:"cellular3g"});
  await begin(p); await p.getByRole("button",{name:"Take the Field"}).tap();
  await p.getByRole("status").getByText("Opening War Table…").waitFor({timeout:220});
  await p.getByText("WAR TABLE OPEN",{exact:true}).waitFor({timeout:8000});
  const q=await p.evaluate(()=>{Q.monitor=false;return Q;});stable(q,"throttled HTTP");
  console.log("PASS throttled HTTP + delayed destination");await c.close();
 }
 {
  const {c,p}=await open({delay:350,fail:true});
  await begin(p);await p.getByRole("button",{name:"Take the Field"}).tap();
  await p.getByRole("status").getByText(/tap to try again/i).waitFor();
  const q=await p.evaluate(()=>{Q.monitor=false;Q.fail=false;return Q;});stable(q,"failed refresh");
  assert.deepEqual(q.opened,[]);
  await p.getByRole("button",{name:"Take the Field"}).tap();
  await p.getByText("WAR TABLE OPEN",{exact:true}).waitFor();
  assert.deepEqual(await p.evaluate(()=>Q.opened),["WAR TABLE OPEN"]);
  console.log("PASS error stays on selection and retries");await c.close();
 }
 {
  const {c,p}=await open({delay:350});
  await begin(p);await p.getByRole("button",{name:"Strengthen Your Gear"}).tap();
  await p.waitForFunction(()=>Q.calls.includes("/webapp/tactical-foundation/state"));
  await p.evaluate(()=>StoryDelivery.observeNextMove("/webapp/tactical-foundation/state",
    {ok:true,data:{foundationStage:"completed",completed:true,revision:11,fieldOps:{activeMissionRun:{runId:"newer"}}}}));
  await p.getByRole("button",{name:"Resume Your Operation"}).waitFor();
  assert.deepEqual(await p.evaluate(()=>Q.opened),[]);
  assert.equal(await p.locator("[data-activity=forge]").count(),0);
  console.log("PASS stale Foundation response cannot hide a newly accepted attempt");await c.close();
 }
 {
  const {c,p}=await open({delay:400});
  await begin(p);
  await p.getByRole("button",{name:/explore the map/i}).tap();
  await p.waitForFunction(()=>Q.calls.includes("/webapp/tactical-foundation/state"));
  await p.evaluate(()=>{routeState.primary.target={type:"map_node",nodeId:"different"};StoryDelivery.refreshHub("new-cta");});
  await p.getByRole("status").getByText(/route changed/i).waitFor();
  assert.deepEqual(await p.evaluate(()=>Q.opened),[]);
  await p.getByRole("button",{name:"Take the Field"}).tap();
  await p.locator("#hubBack").evaluate(h=>h.style.display="none");
  await p.waitForTimeout(600);
  assert.deepEqual(await p.evaluate(()=>Q.opened),[]);
  console.log("PASS changed same-type CTA rejected and leaving Hub cancels late navigation");await c.close();
 }
 {
  const {c,p}=await open({afterFtue:true,delay:350});
  await begin(p);await p.getByRole("button",{name:"Improve your gear"}).tap();
  await p.getByRole("status").getByText("Opening Forge…").waitFor({timeout:220});
  await p.locator("#destination").getByText("forge",{exact:true}).waitFor();
  const q=await p.evaluate(()=>{Q.monitor=false;return Q;});
  stable(q,"canonical Forge");
  assert.deepEqual(q.calls.sort(),["/webapp/missions/state","/webapp/tactical-foundation/state","all-discovery","campaign","cta","tutorial"]);
  console.log("PASS canonical Forge validates once; no second refresh");
  await c.close();
 }
 if(evidence) {
  await mkdir(evidence,{recursive:true});
  const base=execFileSync("git",["show","5b148624b6b8f1a65b43454e784656a1a873bfac:js/story_delivery.js"],{encoding:"utf8"});
  for(const [label,source] of [["before",base],["after",story]]){
   const {c,p}=await open({source,delay:3000,video:true});
   await p.waitForTimeout(650);
   await begin(p);await p.getByRole("button",{name:"Take the Field"}).tap();
   await p.getByText("WAR TABLE OPEN",{exact:true}).waitFor({timeout:8500});
   if(label==="before") assert.ok(await p.evaluate(()=>Q.samples.some(r=>r.heading==="CURRENT SIGNAL"&&r.fallback)));
   else stable(await p.evaluate(()=>Q),"video");
   await p.waitForTimeout(550);const video=p.video();await c.close();
   await video.saveAs(evidence+"/"+label+".webm");
  }
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}
