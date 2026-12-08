import assert from "node:assert/strict";
import {chromium} from "playwright";
import {mkdir} from "node:fs/promises";
import {join} from "node:path";

const url=new URL(process.env.C1_QA_URL||"http://127.0.0.1:18731");
assert.equal(url.hostname,"127.0.0.1");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:["--no-sandbox"]});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const faults=[];
page.on("pageerror",error=>faults.push(error.message));
const button=name=>page.getByRole("button",{name,exact:true});
const browseCampaign=async()=>{
 await page.getByRole("button",{name:/02 OPERATIONS/}).click();
 await button("Browse Campaign").click();
};
const browseLegacy=async()=>page.getByRole("button",{name:/04 LEGACY/}).click();
const film=name=>page.locator(`dialog[data-op03-cinematic="${name}"][open]`);
const tap=async name=>{await button(name).first().click({timeout:12000});console.log("CLICK",name);};
const read=async()=>await (await fetch(new URL("/test/inspect",url))).json();
const lawful=async path=>{
 const r=await fetch(new URL("/test/"+path,url),{method:"POST"});assert.equal(r.status,200,await r.clone().text());return r.json();
};
const fit=async locator=>{
 for(const width of [320,360,390,430]){
  await page.setViewportSize({width,height:width===320?568:844});
  assert.equal(await locator.evaluate(el=>{
    const a=el.getBoundingClientRect();return a.left>=0&&a.right<=window.innerWidth+.5&&el.scrollWidth<=el.clientWidth+1;
  }),true,`Mobile overflow at ${width}`);
 }
 await page.setViewportSize({width:390,height:844});
};
const chromeSizes=[[320,568],[360,800],[390,844],[430,932]];
const chrome=async()=>page.addStyleTag({content:`#tacticalOpsRoot{
 --ah-chrome-top:49px;--ah-safe-bottom:40px;--ah-safe-left:10px;--ah-safe-right:12px;
 --tg-safe-area-inset-top:28px;--tg-content-safe-area-inset-top:28px;
 --tg-safe-area-inset-bottom:19px;--tg-content-safe-area-inset-bottom:16px;
}`});
const insideChrome=async(locator,name)=>{
 assert.ok(await locator.evaluate(el=>{
   const r=el.getBoundingClientRect();
   return r.top>=56&&r.bottom<=innerHeight-40&&r.left>=10&&r.right<=innerWidth-12&&r.height>=44;
 }),name+" overlaps simulated Telegram chrome: "+JSON.stringify(await locator.boundingBox()));
};
const snapshots=process.env.C1_TERMINAL_SCREENSHOTS;
const shot=async name=>{
 if(snapshots){await mkdir(snapshots,{recursive:true});await page.screenshot({path:join(snapshots,name+".png"),animations:"disabled"});}
};
try{
 await page.goto(url.href);
 await browseCampaign();
 await tap("Open operation");
 assert.equal(await button("Replay Dead Air").count(),0);
 assert.equal(await page.getByRole("region",{name:"Signed Report",exact:true}).count(),0);
 await tap("Deploy Cold Approach");
 await film("arrival").waitFor();
 await tap("Skip scene");
 await lawful("win");
 await page.reload();
 await browseCampaign();
 await tap("Resume Cold Approach");
 await tap("Return to War Table");
 await browseCampaign();
 await tap("Acknowledge record");
 await page.getByText("Choose an approach",{exact:true}).waitFor({timeout:15000});
 const baseline=await read();
 await tap("Compare Direct");
 assert.deepEqual(await read(),baseline);
 await tap("Deploy Dead Air · Direct");
 const opening=film("dead-air");
 await opening.waitFor();
 await opening.locator("video").evaluate(v=>new Promise((yes,no)=>{
   if(v.readyState>=2&&v.videoWidth)return yes();v.addEventListener("loadeddata",yes,{once:true});setTimeout(()=>no(new Error("No Dead Air decode")),5000);
 }));
 await fit(opening);
 await tap("Pause");
 await opening.locator("video").evaluate(v=>{v.currentTime=5;});
 await opening.getByText("Check it yourself. We need proof, not another lead.").waitFor();
 assert.equal(await opening.getByRole("combobox").count(),0);
 await tap("Skip scene");
 assert.equal(await page.getByRole("button",{name:"Pick up key",exact:true}).count(),0);
 assert.equal(await page.getByText("The signature checks out. But the report is out of date.",{exact:true}).count(),0);
 const inspection=await lawful("dead-air-play?phase=ready-inspect");assert.equal(inspection.phase,"inspect");
 await page.reload();
 await browseCampaign();
 await tap("Resume Dead Air");
 assert.equal(await opening.count(),0);
 await tap("Inspect terminal");
 await page.getByRole("button",{name:"Pick up key",exact:true}).waitFor();
 const terminalTransmission=page.locator(".t-battle .ctv2-field");
 await terminalTransmission.getByText("The signature checks out. But the report is out of date.",{exact:true}).waitFor();
 // A dedicated live transmission track must not hide the projected board or command dock.
 const goodFieldLayout=async()=>terminalTransmission.evaluate(el=>{
   const battle=el.closest(".t-battle"), field=battle.querySelector(".t-field-wrap").getBoundingClientRect();
   const dock=battle.querySelector(".t-dock").getBoundingClientRect(), comms=el.getBoundingClientRect();
   const separate=(a,b)=>a.bottom<=b.top+1||b.bottom<=a.top+1||a.right<=b.left+1||b.right<=a.left+1;
   return field.height>=120&&field.width>0&&dock.height>=44&&comms.height>=44
     &&dock.bottom<=innerHeight+1&&comms.bottom<=innerHeight+1
     &&separate(field,comms)&&separate(dock,comms)&&separate(field,dock);
 });
 for(const [width,height] of [[320,568],[360,800],[390,844],[430,932],[844,390]]){
   await page.setViewportSize({width,height});
   await terminalTransmission.evaluate(el=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(await goodFieldLayout(),true,`Battle field/transmission/dock overlap or clipping at ${width}×${height}`);
 }
 await page.setViewportSize({width:390,height:844});
 const beforeDialogue=await read();
 await terminalTransmission.getByRole("button",{name:"Next",exact:true}).click();
 await terminalTransmission.getByText("And the relay signal?",{exact:true}).waitFor();
 await terminalTransmission.getByRole("button",{name:"Skip transmission"}).click();
 await terminalTransmission.getByRole("button",{name:"Replay",exact:true}).click();
 assert.deepEqual(await read(),beforeDialogue,"field comms must not send combat or mutate saves");
 const pickup=await lawful("dead-air-play?phase=extract");
 assert.equal(pickup.carrierId,"ally-02");
 await page.reload();
 await browseCampaign();
 await tap("Resume Dead Air");
 await page.getByText("Key bearer: CNC",{exact:true}).waitFor();
 assert.equal(await page.getByRole("region",{name:"Signed Report",exact:true}).count(),0);
 const end=await lawful("dead-air-play?phase=extracted");assert.equal(end.outcome,"victory");
 await page.reload();
 await browseCampaign();
 await tap("Resume Dead Air");
 await page.getByText("REPORT · SIGNED",{exact:true}).waitFor();
 await page.getByText("ROUTE · UNVERIFIED",{exact:true}).waitFor();
 await chrome();
 const result=page.getByRole("region",{name:"Dead Air result",exact:true});
 const resultReport=result.getByRole("region",{name:"Signed Report",exact:true});
 const evidence=resultReport.locator("details");
 const terminalReturn=result.getByRole("button",{name:"Return to War Table",exact:true});
 await result.getByRole("region",{name:"Final transmission",exact:true}).getByText("Do we mark the route clear?",{exact:true}).waitFor();
 assert.equal(await evidence.getAttribute("open"),null);
 assert.equal(await resultReport.getByText("Cause",{exact:true}).isVisible(),false);
 if(process.env.C1_QA_LADDER==="1"){
   const reward=result.locator('[aria-label="Confirmed campaign reward"]');
   await reward.getByText("First-clear reward confirmed",{exact:true}).waitFor();
   const scrap = reward.locator('[data-reward="scrap"]');
   assert.equal(await scrap.count(),1);
   assert.equal(await scrap.locator("strong").innerText(),"+15");
   assert.equal(await scrap.locator("small").innerText(),"Scrap");
   assert.equal(await reward.locator("details").getAttribute("open"),null);
   await reward.locator("summary").click();
   assert.ok(await reward.locator("code").isVisible());
   await reward.locator("summary").click();
 }
 for(const [width,height] of chromeSizes){
   await page.setViewportSize({width,height});
   await result.locator(".c11-terminal-body").evaluate(el=>el.scrollTop=0);
   await insideChrome(terminalReturn,`Return at ${width}`);
   await insideChrome(resultReport.locator("summary"),`report disclosure at ${width}`);
   await shot(`terminal-${width}`);
   await resultReport.locator("summary").click();
   assert.ok(await resultReport.getByText("Report receipt ID",{exact:true}).isVisible());
   await insideChrome(terminalReturn,`Return with disclosure open at ${width}`);
   await resultReport.locator("summary").click();
 }
 await page.setViewportSize({width:390,height:844});
 const finalComms=result.getByRole("region",{name:"Final transmission",exact:true});
 const nextLine=finalComms.getByRole("button",{name:"Next",exact:true});
 await nextLine.evaluate(el=>el.scrollIntoView({block:"center",inline:"nearest"}));
 await insideChrome(nextLine,"Final transmission Next");
 await nextLine.click();
 await finalComms.getByText("No. Someone else will walk this road on our word.",{exact:true}).waitFor();
 const signed=await read();
 const ladderRead=()=>page.evaluate(()=>window.apiPost("/webapp/tactical-foundation/campaign/ladder/state",{}));
 const rewardState=process.env.C1_QA_LADDER==="1"?await ladderRead():null;
 if(!rewardState)assert.deepEqual(signed.economy,baseline.economy);
 await tap("Return to War Table");
 await browseCampaign();
 assert.equal(await page.getByRole("region",{name:"Cinematic Archive",exact:true}).count(),0);
 await browseLegacy();
 const replayDeadAir=button("Replay Dead Air");
 await replayDeadAir.waitFor();
 await page.emulateMedia({reducedMotion:"reduce"});
 for(const [width,height] of chromeSizes){
   await page.setViewportSize({width,height});
   await replayDeadAir.evaluate(el=>el.scrollIntoView({block:"center",inline:"nearest"}));
   await insideChrome(replayDeadAir,`Legacy archive replay at ${width}`);
   await shot(`legacy-${width}`);
   await replayDeadAir.click();
   await opening.locator(".c1v-film-read p").filter({hasText:"Terminal in sight."}).waitFor();
   assert.equal(await opening.locator("video").count(),0);
   const close=opening.getByRole("button",{name:"Continue",exact:true});
   await close.evaluate(el=>el.scrollIntoView({block:"center",inline:"nearest"}));
   await insideChrome(close,`Legacy cinematic Continue at ${width}`);
   await shot(`legacy-film-${width}`);
   await close.click();
 }
 await page.setViewportSize({width:390,height:844});
 assert.deepEqual(await read(),signed);
 await browseCampaign();
 await fit(page.getByRole("region",{name:"Signed Report",exact:true}));
 await tap("Simulate Staged approach");
 assert.equal(await opening.count(),0);
 assert.equal((await lawful("dead-air-play?phase=extracted")).carrierId,"ally-03");
 await page.reload();
 await browseCampaign();
 await tap("Resume Dead Air");
 await page.getByText("Simulation complete. Your recorded operation stays unchanged.",{exact:true}).waitFor();
 await tap("Return to War Table");
 await browseCampaign();
 await page.getByText("Recovered · Bearer extracted (CNC)",{exact:true}).waitFor();
 const after=await read();
 assert.deepEqual(after.campaign.firstClearReceipt,signed.campaign.firstClearReceipt);
 assert.deepEqual(after.economy,signed.economy);
 if(rewardState)assert.deepEqual(await ladderRead(),rewardState,"Archive and simulation did not change any reward receipt");
 assert.deepEqual(faults,[]);
 console.log("PASS: C1.1 Chromium, legal canonical Direct and Staged simulation, authoritative objective, V3 video/captions, protected poster, no replay writes, mobile.");
}catch(error){console.error(error);console.log((await page.locator("body").innerText()).slice(0,4500));process.exitCode=1;}
finally{await browser.close();}
