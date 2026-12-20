// Actual Hub V4 markup, StoryDelivery resolver and Systems drawer. Local read fixtures only.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { extname, resolve } from "node:path";
import { chromium } from "playwright";

const index = readFileSync("index.html","utf8");
const markup = index.slice(index.indexOf('<div id="hubBack"'), index.indexOf("<!-- ✅ Character Sheet"));
const baseline = process.env.NEXT_STEP_BASE === "1";
const out = process.env.NEXT_STEP_EVIDENCE;
if(out)mkdirSync(out,{recursive:true});
const shell = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="stylesheet" href="/css/hub_premium.css"><style>body{margin:0;background:#050d14;color:#edf7ff;font:14px system-ui}.ah-back{position:fixed;inset:0}button{font:inherit}</style>
${markup}
<script>
window.Scenario = { type:new URL(location.href).searchParams.get("case"), open:[], reads:0, post:false, fixtureEvents:[] };
window.Onboarding={
  getTutorial:()=>({ok:true}),
  getFirstSignal:()=>Scenario.type==="guest" || Scenario.type.startsWith("receipt") || Scenario.type==="active"
    ? {eligible:true,state:"COMPLETED",world_discovery:"done"} : {eligible:false},
  refreshContinuity:async()=>{
    Scenario.reads++;
    if(Scenario.type==="slow") await new Promise((resolve,reject)=>Scenario.finish=()=>reject(Error("test timeout")));
    if(Scenario.type==="error") throw Error("read denied");
  },
};
const cp={ok:true,eligible:false,show:false};
window.Campaign={refresh:async()=>cp,state:()=>cp};
window.CTA={
  refresh:async()=>({ok:true}),
  getState:()=>["none","slow","error"].includes(Scenario.type) ? {} : {primary:{
    kind:"campaign_directive",title:Scenario.post?"Recover the missing signal":"Restore the relay",
    subtitle:Scenario.post?"Your previous result unlocked the next lead.":"Restore the link to follow the next lead.",
    target:{type:"open_action", action:Scenario.post?"next_fixture_brief":"first_fixture_brief"}}},
  openTarget:async t=>{Scenario.open.push(t.action);return true;},
};
window.FirstSessionSpine={sync(){},view:()=>({}),choice:()=>Scenario.type.startsWith("receipt") ? {
  key:"first-session-result:fixture",action:Scenario.type==="receipt-confirmed"?"Review Tactical result":"Finish saving Tactical result",
  title:Scenario.type==="receipt-confirmed"?"Tactical result recorded":"Confirming your result…",
  reason:"Review the result.",receiptPending:Scenario.type!=="receipt-confirmed",destination:"tactical",spine:true
} : null};
window.Missions={tacticalAccess:()=>Scenario.type==="active",refreshGuided:()=>{},openTacticalOps:async()=>{Scenario.open.push("War Table");return true;}};
window.apiPost=async path=>{
 Scenario.fixtureEvents.push(path);
 if(path==="/webapp/tactical-foundation/state")return{ok:true,data:{foundationStage:"completed",completed:true,...(Scenario.type==="active"?{fieldOps:{activeMissionRun:{runId:"local-accepted-run"}}}:{})}};
 if(path==="/webapp/missions/state")return {ok:true};
 return {ok:false};
};
</script>
<script src="/js/story_delivery.js"></script><script src="/js/hub_premium.js"></script>
<script>window.openFixture = () => { const h=document.querySelector("#hubBack");h.dataset.open="1";h.style.display="flex";HubPremium.activate(); };</script>`;
const mime={".js":"application/javascript",".css":"text/css",".webp":"image/webp",".svg":"image/svg+xml"};
const server=createServer((req,res)=>{
 const path=new URL(req.url,"http://127.0.0.1").pathname;
 if(path==="/"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end(shell);return;}
 const file=resolve("."+path);
 if(!file.startsWith(process.cwd()+"/")) { res.writeHead(403).end(); return; }
 try{res.writeHead(200,{"Content-Type":mime[extname(file)]||"application/octet-stream"}).end(readFileSync(file));}
 catch{res.writeHead(404).end();}
});
await new Promise(done=>server.listen(0,"127.0.0.1",done));
const base="http://127.0.0.1:"+server.address().port+"/";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
const cases=baseline?["none","guest"]:["guest","none","slow","error","active","receipt-pending","receipt-confirmed"];
let count=0;
try {
 for(const width of process.env.NEXT_STEP_MODE?[390]:baseline?[390]:[320,390,430,1280]) for(const mode of process.env.NEXT_STEP_MODE?[process.env.NEXT_STEP_MODE]:cases){
  const page=await browser.newPage({viewport:{width,height:width===320?640:844},hasTouch:width<500,isMobile:width<500,reducedMotion:"reduce"});
  const errs=[];
  page.on("pageerror",e=>errs.push(e.message));
  await page.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await page.goto(base+"?case="+mode);
  await page.evaluate(()=>window.openFixture());
  const signal=page.locator(".ahn-signal-card");
  const go=signal.locator(".ahs-story-go:not([data-next-move-dismiss]), .ahs-activity-list li:first-child button");
  const expect=async text=>{await signal.getByText(text,{exact:true}).waitFor({timeout:6500}).catch(async e=>{console.error(await signal.innerText(),await page.evaluate(()=>StoryDelivery.resolve(StoryDelivery.gatherInputs())),errs);throw e;});};
  if(baseline&&mode==="none"){
    await expect("RELAY-7 is still online.");
  }else if(mode==="none"||mode==="error"||mode==="slow"){
    if(mode==="none"){
      await expect("No confirmed objective right now.");
      assert.equal(await go.count(),0);
      await page.evaluate(()=>{
        document.querySelector("#hubGoalRoot").innerHTML='<button class="ahp-primary-action">MoonLab fallback</button>';
      });
      await expect("No confirmed objective right now.");
      assert.equal(await signal.getByRole("button",{name:"MoonLab fallback"}).isVisible(),false);
    }else if(mode==="slow"){
      await expect("Taking longer than usual. You can still explore.");
      assert.equal(await signal.getByRole("button",{name:"Retry",exact:true}).isVisible(),false);
    }else await expect("Could not sync your current objective.");
    const systems=signal.getByRole("button",{name:"View systems"});
    assert.ok((await systems.boundingBox()).height>=44);
    await systems.click();
    const drawer=page.locator("#hubSystemsDrawer");
    await drawer.locator("[data-hub-close-systems]").click();
    assert.equal(await systems.evaluate(e=>e===document.activeElement),true);
    if(mode!=="none"){
      if(mode==="slow") await page.evaluate(()=>Scenario.finish());
      await expect("Could not sync your current objective.");
      const retry=signal.getByRole("button",{name:"Retry",exact:true});
      const reads=await page.evaluate(()=>Scenario.reads);
      await page.evaluate(()=>{Scenario.type="guest";});
      await retry.click();
      await expect("Restore the relay");
      assert.equal(await page.evaluate(()=>Scenario.reads),reads+1);
      assert.deepEqual(await page.evaluate(()=>Scenario.open),[]);
    } else {
      if (out && width===390) await page.screenshot({path:out+"/after-none.png"});
      await page.evaluate(()=>document.querySelector("#hubGoalRoot").dataset.confirmedObjective="1");
      await signal.getByRole("button",{name:"MoonLab fallback"}).waitFor();
      await page.evaluate(()=>delete document.querySelector("#hubGoalRoot").dataset.confirmedObjective);
      await expect("No confirmed objective right now.");
    }
  }else if(mode==="active"){
    await expect("Review saved operation");
    await go.click();
    await page.waitForFunction(()=>Scenario.open[0]==="War Table");
  }else if(mode.startsWith("receipt")){
    await expect(mode==="receipt-confirmed"?"Tactical result recorded":"Confirming your result…");
    await expect(mode==="receipt-confirmed"?"Review Tactical result":"Finish saving Tactical result");
    assert.doesNotMatch(await signal.innerText(),/scrap|bones/i);
    assert.equal(await go.count(),1);
  }else{
    await expect("Restore the relay");
    assert.equal(await go.count(),1);
    await go.click();
    await page.waitForFunction(()=>Scenario.open.includes("first_fixture_brief"));
    await page.evaluate(()=>{Scenario.post=true;window.openFixture();});
    await expect("Recover the missing signal");
  }
  if(out&&width===390&&["none","guest"].includes(mode)) await page.screenshot({path:out+"/"+(baseline?"before":"after")+"-"+mode+".png"});
  assert.ok(await signal.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert.deepEqual(errs,[]);
  assert.ok(await page.evaluate(()=>Scenario.fixtureEvents.every(path=>path.endsWith("/state"))));
  console.log("PASS",width,mode);
  count++;await page.close();
 }
 console.log("PASS",count,"Hub scenarios; fixture reads only");
}finally{await browser.close();await new Promise(r=>server.close(r));}
