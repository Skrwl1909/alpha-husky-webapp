import {chromium} from "playwright";
import assert from "node:assert/strict";
// Use only the isolated C1 QA fixture from RC1, never a live account or server.
const base=new URL(process.env.C1_QA_URL||"http://127.0.0.1:18731");
assert.ok(base.protocol==="http:"&&base.hostname==="127.0.0.1","C1 test requires local fixture server");
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:["--no-sandbox"]});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errors=[];
const resultArt=[];
page.on("request",r=>{if(/op03-c01-(victory|defeat)\.webp$/.test(r.url()))resultArt.push(r.url());});
page.on("pageerror",e=>{errors.push(e.message);console.log("PAGE ERROR",e.message)});
const click=async label=>{await page.getByRole("button",{name:label,exact:true}).click({timeout:10000});console.log("CLICK",label)};
const text=async s=>{await page.getByText(s,{exact:false}).first().waitFor({timeout:10000});};
const card=()=>page.locator('[data-campaign-c1="preview"]');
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
  await card().waitFor({timeout:15000});
  await text("Beyond the Dead Relay");
  assert.deepEqual(await imageNames(card()),["op03-silent-route-key-art.webp"]);
  await snapshotState("00-preview",card());
  await click("Open campaign preview");
  await text("Eliminate the patrol");
  assert.deepEqual(await imageNames(card()),["op03-c01-cold-approach.webp"]);
  assert.match(await card().innerText(),/0 \/ 4 complete/i);
  await snapshotState("01-briefing",card());
  await click("Deploy Cold Approach");
  await page.locator('.t-shell[data-screen="battle"]').waitFor({timeout:15000});
  console.log("BATTLE",await page.evaluate(()=>TacticalOps.getState().screen));
  const req=page.waitForResponse(r=>r.url().endsWith("/campaign/cold/command") && r.status()===200);
  await page.getByRole("button",{name:"Skip",exact:true}).click({timeout:10000});
  const skip=await (await req).json();
  assert.equal(skip.combat.revision,1);
  console.log("UI_SKIP",skip.combat.revision);
  await page.reload();
  await text("Your squad is still in the field");
  assert.equal(await card().getByRole("button",{name:"Deploy Cold Approach"}).count(),0);
  await snapshotState("02-resume",card());
  await click("Abandon attempt");
  await click("Keep attempt");
  assert.equal(await card().getByRole("button",{name:"Confirm abandon"}).count(),0);
  await click("Abandon attempt");
  await click("Confirm abandon");
  await click("Deploy Cold Approach");
  await page.locator('.t-shell[data-screen="battle"]').waitFor({timeout:15000});
  await page.reload();
  await click("Resume Cold Approach");
  await page.locator('.t-shell[data-screen="battle"]').waitFor({timeout:15000});
  const result=page.locator('[data-campaign-c1="result"]');
  const endCombat=async (endpoint,outcome)=>{
    const r=await fetch(base.origin+"/test/"+endpoint,{method:"POST"});
    assert.ok(r.ok,"fixture could not reach "+outcome);
    const terminal=await r.json();
    assert.equal(terminal.outcome,outcome);
    console.log("WORKER_"+endpoint.toUpperCase(),terminal);
    await page.reload();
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
    assert.deepEqual(await imageNames(result),[coldImage]);
    assert.deepEqual(resultArt,[],"never request outcome art while pending");
    assert.equal(await result.getByRole("button",{name:"Return to War Table"}).isDisabled(),true);
    assert.equal(await result.getByRole("button",{name:"Retry confirmation"}).count(),0);
    await snapshotState("03a-result-pending",result);
  }finally{releaseReceipt.resolve();}
  await text("The server response is not supported by this QA build.");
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
  assert.deepEqual(await imageNames(result),["op03-c01-defeat.webp"]);
  assert.match(await result.innerText(),/0 \/ 4 complete/i);
  assert.match(await result.innerText(),new RegExp("Round "+defeat.round+" · 0 allies standing"));
  assert.deepEqual(await inspect(),afterDefeat);
  await snapshotState("03c-result-defeat",result);
  await click("Return to War Table");
  await click("Deploy Cold Approach");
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
  await text("Record available");
  assert.deepEqual(await imageNames(card()),["op03-c02-unverified-record.webp"]);
  await snapshotState("04-record",card());
  await click("Acknowledge record");
  await text("Acknowledged · server-confirmed");
  assert.deepEqual(await imageNames(card()),["op03-silent-route-key-art.webp","op03-c03-direct-approach.webp","op03-c03-staged-approach.webp","op03-c04-signed-report.webp"]);
  assert.match(await card().innerText(),/2 \/ 4 complete/i);
  assert.equal(await card().getByRole("button",{name:/deploy|signed report/i}).count(),0);
  await card().getByLabel("Signed Report locked").waitFor();
  await snapshotState("05-compare",card());
  const snapshot=await inspect();
  await click("Compare Direct");
  await text("DIRECT · Comparison verified by server. Not accepted.");
  await click("Compare Staged");
  await text("STAGED · Comparison verified by server. Not accepted.");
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
  assert.equal(await outsider.locator('[data-campaign-c1="preview"]').count(),0);
  assert.deepEqual(outsiderArt,[],"non-allowlisted account never requests OP03 art");
  const fallback=await browser.newPage({viewport:{width:320,height:568}});
  await fallback.route("**/presentation/campaign/op03/*.webp",r=>r.fulfill({status:404}));
  await fallback.goto(base.origin);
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
