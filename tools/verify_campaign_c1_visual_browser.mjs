import {chromium} from "playwright";
import assert from "node:assert/strict";
// Use only the isolated C1 QA fixture from RC1, never a live account or server.
const base=new URL(process.env.C1_QA_URL||"http://127.0.0.1:18731");
assert.ok(base.protocol==="http:"&&base.hostname==="127.0.0.1","C1 test requires local fixture server");
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:["--no-sandbox"]});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errors=[];
const resultArt=[];
const mediaRequests=[];
let commands=0;
page.on("request",r=>{if(r.url().endsWith("/campaign/cold/command"))commands++;
  if(r.url().endsWith("/campaign/cinematics/media"))mediaRequests.push(r.postDataJSON());});
const film=scene=>page.locator('dialog[data-op03-cinematic="'+scene+'"][open]');
const clip=scene=>film(scene).locator("video");
const expectNoFilm=async()=>assert.equal(await page.locator("dialog[data-op03-cinematic][open]").count(),0);
const seek=async(scene,time)=>await clip(scene).evaluate((v,t)=>{v.currentTime=t;},time);
const expectCaption=async(scene,copy)=>await film(scene).locator(".c1v-film-caption,.c1v-film-read p").filter({hasText:copy}).waitFor({timeout:6000});
const decodeVideo=async scene=>{
  const player=clip(scene);
  await player.evaluate(v=>new Promise((resolve,reject)=>{
    if(v.videoWidth>0&&v.readyState>=2)return resolve();
    const timer=setTimeout(()=>reject(new Error("media not decoded")),4500);
    v.addEventListener("loadeddata",()=>{clearTimeout(timer);resolve();},{once:true});
    v.addEventListener("error",()=>{clearTimeout(timer);reject(new Error("media decode failed"));},{once:true});
  }));
  assert.ok(await player.evaluate(v=>v.muted&&v.playsInline));
};
const filmFits=async scene=>{
  for(const width of [320,360,390,430]){
    await page.setViewportSize({width,height:width===320?568:844});
    assert.ok(await film(scene).evaluate(el=>{
      const {left,top,right,bottom}=el.getBoundingClientRect();
      return left>=0&&top>=0&&right<=innerWidth&&bottom<=innerHeight&&el.scrollWidth<=el.clientWidth+1&&
        [...el.querySelectorAll("button,select")].every(b=>b.getBoundingClientRect().height>=44);
    }),"film geometry/targets at "+width);
  }
  await page.setViewportSize({width:390,height:844});
};
page.on("request",r=>{if(/op03-c01-(victory|defeat)\.webp$/.test(r.url()))resultArt.push(r.url());});
page.on("pageerror",e=>{errors.push(e.message);console.log("PAGE ERROR",e.message)});
const click=async label=>{await page.getByRole("button",{name:label,exact:true}).click({timeout:10000});console.log("CLICK",label)};
const text=async s=>{await page.getByText(s,{exact:false}).first().waitFor({timeout:10000});};
const card=()=>page.locator('[data-campaign-c1="preview"]');
const browseCampaign=async(target=page)=>{
  await target.getByRole("button",{name:/02 OPERATIONS/}).click();
  await target.getByRole("button",{name:"Browse Campaign",exact:true}).click();
};
const browseLegacy=async()=>page.getByRole("button",{name:/04 LEGACY/}).click();
const inspect=async()=>await (await fetch(base.origin+"/test/inspect")).json();
const imageNames=async locator=>{
  const images=locator.locator("img.c1v-scene");
  await images.evaluateAll(xs=>Promise.all(xs.map(i=>{i.loading="eager";return i.decode();})));
  return images.evaluateAll(xs=>xs.map(i=>new URL(i.src).pathname.split("/").pop()));
};
const fit=async locator=>{
  const result=await locator.evaluate(e=>({client:e.clientWidth,scroll:e.scrollWidth,
    documentFits:document.documentElement.scrollWidth<=innerWidth+1,
    touch:[...e.querySelectorAll("button")].every(b=>b.getBoundingClientRect().height>=44)}));
  assert.ok(result.scroll<=result.client+1&&result.documentFits&&result.touch,JSON.stringify(result));
};
const snapshotState=async(name,locator)=>{
  for(const width of [320,360,390,430]){
    await page.setViewportSize({width,height:width===320?568:844});
    await fit(locator);
  }
  await page.setViewportSize({width:390,height:844});
  if(process.env.C1_QA_SCREENSHOTS) await locator.screenshot({path:process.env.C1_QA_SCREENSHOTS+"/"+name+".png"});
};
try{
  const before=await inspect();
  await page.goto(base.origin);
  await browseCampaign();
  await card().waitFor({timeout:15000});
  await text("Beyond the Dead Relay");
  assert.deepEqual(await imageNames(card()),["op03-silent-route-key-art.webp"]);
  await snapshotState("00-preview",card());
  await click("Open operation");
  await text("Eliminate the patrol");
  assert.deepEqual(await imageNames(card()),["op03-c01-cold-approach.webp"]);
  assert.match(await card().innerText(),/0 \/ 4 complete/i);
  await snapshotState("01-briefing",card());
  // An in-flight or rejected deploy cannot open or fetch the arrival.
  const startUrl="**/campaign/cold/start";
  let releaseStart;
  const delayed=new Promise(resolve=>{releaseStart=resolve;});
  await page.route(startUrl,async route=>{
    await delayed;await route.fulfill({status:503,json:{error:"fixture_rejected_start"}});
  },{times:1});
  await click("Deploy Cold Approach");
  try{await expectNoFilm();assert.deepEqual(mediaRequests,[]);}finally{releaseStart();}
  await card().getByRole("alert").waitFor();
  await click("Deploy Cold Approach");
  await film("arrival").waitFor();
  await decodeVideo("arrival");
  const beforeShortcut=commands;
  await page.keyboard.press("s");
  await page.keyboard.press("1");
  assert.equal(commands,beforeShortcut,"combat hotkeys must not act through the story");
  await film("arrival").getByRole("button",{name:"Pause",exact:true}).click();
  await seek("arrival",1.2);
  await expectCaption("arrival","The Dead Relay was secured.");
  assert.equal(await film("arrival").getByRole("combobox").count(),0);
  await film("arrival").getByRole("button",{name:"Captions",exact:true}).click();
  assert.equal(await film("arrival").locator("[data-op03-caption]").count(),0);
  await film("arrival").getByRole("button",{name:"Captions",exact:true}).click();
  await seek("arrival",5.0);
  await expectCaption("arrival","Beyond it, no one could vouch for the road.");
  await filmFits("arrival");
  if(process.env.C1_QA_SCREENSHOTS)await film("arrival").screenshot({path:process.env.C1_QA_SCREENSHOTS+"/narrative-arrival.png"});
  const beforeSkip=await inspect();
  await click("Skip scene");
  await expectNoFilm();
  assert.deepEqual(await inspect(),beforeSkip,"skipping cannot mutate the accepted run");
  await page.locator('.t-shell[data-screen="battle"]').waitFor({timeout:15000});
  console.log("BATTLE",await page.evaluate(()=>TacticalOps.getState().screen));
  const req=page.waitForResponse(r=>r.url().endsWith("/campaign/cold/command") && r.status()===200);
  await page.getByRole("button",{name:"Skip",exact:true}).click({timeout:10000});
  const skip=await (await req).json();
  assert.equal(skip.combat.revision,1);
  console.log("UI_SKIP",skip.combat.revision);
  await page.reload();
  await browseCampaign();
  await text("Your squad is still in the field");
  assert.equal(await card().getByRole("button",{name:"Deploy Cold Approach"}).count(),0);
  await snapshotState("02-resume",card());
  await click("Abandon attempt");
  await click("Keep attempt");
  assert.equal(await card().getByRole("button",{name:"Confirm abandon"}).count(),0);
  await click("Abandon attempt");
  await click("Confirm abandon");
  await click("Deploy Cold Approach");
  await film("arrival").waitFor();
  await page.keyboard.press("Escape");
  await expectNoFilm();
  await page.locator('.t-shell[data-screen="battle"]').waitFor({timeout:15000});
  await page.reload();
  await browseCampaign();
  await click("Resume Cold Approach");
  await expectNoFilm();
  await page.locator('.t-shell[data-screen="battle"]').waitFor({timeout:15000});
  const result=page.locator('[data-campaign-c1="result"]');
  const endCombat=async (endpoint,outcome)=>{
    const r=await fetch(base.origin+"/test/"+endpoint,{method:"POST"});
    assert.ok(r.ok,"fixture could not reach "+outcome);
    const terminal=await r.json();
    assert.equal(terminal.outcome,outcome);
    console.log("WORKER_"+endpoint.toUpperCase(),terminal);
    await page.reload();
    await browseCampaign();
    return terminal;
  };
  const settleUrl="**/campaign/cold/settle";
  const coldImage="op03-c01-cold-approach.webp";

  // Capture a real defeat receipt, but let the browser initially see an incorrect run ID.
  // Retry must recover the real receipt using the same idempotency key, without repeating a write.
  const defeat=await endCombat("defeat","defeat");
  const settleEntered=Promise.withResolvers(), releaseReceipt=Promise.withResolvers();
  let originalBody;
  await page.route(settleUrl,async route=>{
    originalBody=route.request().postDataJSON();
    settleEntered.resolve();
    await releaseReceipt.promise;
    const response=await route.fetch();
    const data=await response.json();
    assert.equal(data.receipt.action,"COLD_DEFEAT");
    assert.equal(data.receipt.runId,originalBody.runId);
    const otherRun=originalBody.runId.replace(/.$/,c=>c==="0"?"1":"0");
    await route.fulfill({response,json:{...data,receipt:{...data.receipt,runId:otherRun}}});
  },{times:1});
  await click("Resume Cold Approach");
  await Promise.race([settleEntered.promise,new Promise((_,reject)=>{
    setTimeout(()=>reject(new Error("settle request did not arrive")),10000).unref();
  })]);
  try{
    await text("Recording result");
    await expectNoFilm();
    assert.equal(await result.locator("[data-campaign-transmission]").count(),0);
    assert.deepEqual(await imageNames(result),[coldImage]);
    assert.deepEqual(resultArt,[],"never request outcome art while pending");
    assert.equal(await result.getByRole("button",{name:"Return to War Table"}).isDisabled(),true);
    assert.equal(await result.getByRole("button",{name:"Retry confirmation"}).count(),0);
    await snapshotState("03a-result-pending",result);
  }finally{releaseReceipt.resolve();}
  await text("Could not confirm the campaign state. Refresh and try again.");
  assert.deepEqual(await imageNames(result),[coldImage]);
  assert.deepEqual(resultArt,[],"mismatched receipt must not request outcome art");
  assert.equal(await result.getByLabel("Operation progress").count(),0);
  await snapshotState("03b-result-retry",result);
  const afterDefeat=await inspect();
  const retried=page.waitForResponse(r=>r.url().endsWith("/campaign/cold/settle")&&r.ok());
  await click("Retry confirmation");
  const retryResponse=await retried;
  assert.deepEqual(retryResponse.request().postDataJSON(),originalBody);
  await text("Defeat confirmed");
  const defeatTransmission=result.locator("[data-campaign-transmission]");
  assert.equal(await defeatTransmission.count(),1);
  const beforeComms=await inspect();
  await defeatTransmission.getByRole("button",{name:"Skip transmission"}).click();
  await defeatTransmission.getByRole("button",{name:"Replay",exact:true}).click();
  await defeatTransmission.getByText("The approach remains unsecured. Regroup before another attempt.",{exact:true}).waitFor();
  assert.deepEqual(await inspect(),beforeComms,"Skipping or replaying confirmed dialogue cannot write saves");
  await expectNoFilm();
  assert.deepEqual(await imageNames(result),["op03-c01-defeat.webp"]);
  assert.match(await result.innerText(),/0 \/ 4 complete/i);
  assert.match(await result.innerText(),new RegExp("Round "+defeat.round+" · 0 allies standing"));
  assert.deepEqual(await inspect(),afterDefeat);
  await snapshotState("03c-result-defeat",result);
  await click("Return to War Table");
  await browseCampaign();
  assert.equal(await card().getByRole("button",{name:"Watch discovery scene"}).count(),0);
  await click("Deploy Cold Approach");
  await film("arrival").waitFor();
  await decodeVideo("arrival");
  await seek("arrival",7.80);
  await film("arrival").waitFor({state:"hidden",timeout:5000});
  await expectNoFilm();
  await page.locator('.t-shell[data-screen="battle"]').waitFor({timeout:15000});

  // Use legal worker commands and the canonical app/host/client to settle the following win.
  const win=await endCombat("win","victory");
  await click("Resume Cold Approach");
  await text("Approach secured");
  assert.deepEqual(await imageNames(result),["op03-c01-victory.webp"]);
  assert.match(await result.innerText(),/1 \/ 4 complete/i);
  assert.match(await result.innerText(),new RegExp("Round "+win.round+" · [1-3] allies standing"));
  await snapshotState("03d-result-victory",result);
  await click("Return to War Table");
  await browseCampaign();
  await text("Record available");
  assert.deepEqual(await imageNames(card()),["op03-c02-unverified-record.webp"]);
  await snapshotState("04-record",card());
  const beforeRecordScene=await inspect();
  assert.ok(!mediaRequests.some(x=>x.sceneId==="record"),"record media must be loaded on demand");
  await page.emulateMedia({reducedMotion:"reduce"});
  await click("Watch discovery scene");
  await film("record").waitFor();
  assert.equal(await clip("record").count(),0);
  await expectCaption("record","It points to an isolated terminal.");
  await click("Continue");
  assert.ok(!mediaRequests.some(x=>x.sceneId==="record"));
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.route("**/campaign/cinematics/media",route=>route.fulfill({status:503}),{times:1});
  await click("Watch discovery scene");
  await film("record").getByRole("status").filter({hasText:"Video unavailable"}).waitFor();
  await expectCaption("record","It points to an isolated terminal.");
  if(process.env.C1_QA_SCREENSHOTS)await film("record").screenshot({path:process.env.C1_QA_SCREENSHOTS+"/narrative-record-fallback.png"});
  await click("Continue");
  await click("Watch discovery scene");
  await decodeVideo("record");
  await film("record").getByRole("button",{name:"Pause",exact:true}).click();
  await seek("record",3.55);
  await expectCaption("record","It points to an isolated terminal.");
  await filmFits("record");
  if(process.env.C1_QA_SCREENSHOTS)await film("record").screenshot({path:process.env.C1_QA_SCREENSHOTS+"/narrative-record.png"});
  await click("Skip scene");
  assert.equal(await page.evaluate(()=>document.activeElement?.textContent?.trim()),"Watch discovery scene");
  assert.deepEqual(await inspect(),beforeRecordScene,"playback, skip and fallback must never acknowledge the record");
  console.log("NARRATIVE_AUTHORITATIVE_GATES; SYNC_EN_OFF; REAL_H264; STATIC_OFFLINE_AND_REDUCED_MOTION; ESC_AND_FOCUS; NO_PROGRESS_WRITES");
  await click("Acknowledge record");
  await text("Record acknowledged");
  assert.deepEqual(await imageNames(card()),["op03-silent-route-key-art.webp","op03-c03-direct-approach.webp","op03-c03-staged-approach.webp","op03-c04-signed-report.webp"]);
  assert.match(await card().innerText(),/2 \/ 4 complete/i);
  assert.equal(await card().getByRole("button",{name:/deploy|signed report/i}).count(),0);
  await card().getByLabel("Signed Report locked").waitFor();
  assert.equal(await card().getByRole("button",{name:"Watch discovery scene"}).count(),0);
  assert.ok(!mediaRequests.some(x=>x.sceneId==="dead-air"));
  await snapshotState("05-compare",card());
  const snapshot=await inspect();
  assert.equal(await page.getByRole("region",{name:"Cinematic Archive",exact:true}).count(),0);
  await browseLegacy();
  const archive=page.getByRole("region",{name:"Cinematic Archive",exact:true});
  await archive.waitFor();
  assert.equal(await archive.count(),1);
  for(const [label,scene] of [["Replay Cold Approach","arrival"],["Replay Unverified Record","record"],["Replay Cold Approach","arrival"]]){
    await archive.getByRole("button",{name:label}).click();
    await decodeVideo(scene);
    const sound=film(scene).getByRole("button",{name:"Sound"});
    await sound.click();
    assert.equal(await clip(scene).evaluate(v=>v.muted),false);
    await sound.click();
    await film(scene).getByRole("button",{name:"Skip scene"}).click();
    await expectNoFilm();
    assert.equal(await archive.getByRole("button",{name:label}).evaluate(el=>document.activeElement===el),true);
    assert.deepEqual(await inspect(),snapshot);
  }
  assert.ok(mediaRequests.some(r=>r.sceneId==="arrival"&&r.runId===undefined));
  assert.ok(mediaRequests.some(r=>r.sceneId==="record"&&r.runId===undefined));
  console.log("LEGACY_ARCHIVE_REPLAY_REPEAT; SOUND_TOGGLE; FOCUS_RESTORED; NO_WRITE");
  await browseCampaign();
  await click("Compare Direct");
  await text("DIRECT · Approach reviewed. No attempt has started.");
  await click("Compare Staged");
  await text("STAGED · Approach reviewed. No attempt has started.");
  assert.equal(await card().getByRole("button",{name:"Compare Direct"}).getAttribute("aria-pressed"),"false");
  assert.equal(await card().getByRole("button",{name:"Compare Staged"}).getAttribute("aria-pressed"),"true");
  assert.deepEqual(await inspect(),snapshot);
  assert.deepEqual(snapshot.economy,before.economy);
  assert.equal(snapshot.campaign.completedBeatIds.length,2);
  console.log("NO_REWARD_OR_CHOICE_WRITES");
  const outsider=await browser.newPage({viewport:{width:390,height:844}});
  const outsiderArt=[];
  outsider.on("request",r=>{if(r.url().includes("/presentation/campaign/op03/"))outsiderArt.push(r.url());});
  await outsider.goto(base.origin+"/?user=other");
  await outsider.locator('.t-shell[data-screen="war-table"]').waitFor({timeout:15000});
  await browseCampaign(outsider);
  assert.equal(await outsider.locator('[data-campaign-c1="preview"]').count(),0);
  assert.deepEqual(outsiderArt,[],"non-allowlisted account never requests OP03 art");
  const fallback=await browser.newPage({viewport:{width:320,height:568}});
  await fallback.route("**/presentation/campaign/op03/*.webp",r=>r.fulfill({status:404}));
  await fallback.goto(base.origin);
  await browseCampaign(fallback);
  const fallbackCard=fallback.locator('[data-campaign-c1="preview"]');
  await fallbackCard.getByRole("button",{name:"Compare Staged"}).waitFor();
  await fallbackCard.locator(".c1v-hero img[hidden]").waitFor({state:"attached"});
  assert.ok(await fallbackCard.getByRole("heading",{name:"Dead Air"}).isVisible());
  await fit(fallbackCard);
  console.log("NON_ALLOWLIST_HIDDEN; IMAGE FALLBACK; LAYOUT 320/360/390/430");
  assert.deepEqual(errors,[]);
  console.log("PASS browser C1 integrated QA");
}catch(e){
  console.log("FAIL",e);console.log((await page.locator("body").innerText()).slice(0,4000));if(process.env.C1_QA_SCREENSHOTS)await page.screenshot({path:process.env.C1_QA_SCREENSHOTS+"/failure.png",fullPage:true});process.exitCode=1;
}finally{await browser.close()}
