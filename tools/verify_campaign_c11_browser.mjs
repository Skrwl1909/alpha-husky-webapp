import assert from "node:assert/strict";
import {chromium} from "playwright";

const url=new URL(process.env.C1_QA_URL||"http://127.0.0.1:18731");
assert.equal(url.hostname,"127.0.0.1");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:["--no-sandbox"]});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const faults=[];
page.on("pageerror",error=>faults.push(error.message));
const button=name=>page.getByRole("button",{name,exact:true});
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
try{
 await page.goto(url.href);
 await tap("Open campaign preview");
 assert.equal(await button("Replay Dead Air").count(),0);
 assert.equal(await page.getByRole("region",{name:"Signed Report",exact:true}).count(),0);
 await tap("Deploy Cold Approach");
 await film("arrival").waitFor();
 await tap("Skip scene");
 await lawful("win");
 await page.reload();
 await tap("Resume Cold Approach");
 await tap("Return to War Table");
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
 await tap("Resume Dead Air");
 await page.getByText("Key bearer: CNC",{exact:true}).waitFor();
 assert.equal(await page.getByRole("region",{name:"Signed Report",exact:true}).count(),0);
 const end=await lawful("dead-air-play?phase=extracted");assert.equal(end.outcome,"victory");
 await page.reload();
 await tap("Resume Dead Air");
 await page.getByText("REPORT · SIGNED",{exact:true}).waitFor();
 await page.getByText("ROUTE · UNVERIFIED",{exact:true}).waitFor();
 const signed=await read();
 assert.deepEqual(signed.economy,baseline.economy);
 await tap("Return to War Table");
 await button("Replay Dead Air").waitFor();
 await page.emulateMedia({reducedMotion:"reduce"});
 await tap("Replay Dead Air");
 await opening.locator(".c1v-film-read p").filter({hasText:"Terminal in sight."}).waitFor();
 assert.equal(await opening.locator("video").count(),0);
 await tap("Continue");
 assert.deepEqual(await read(),signed);
 await fit(page.getByRole("region",{name:"Signed Report",exact:true}));
 await tap("Simulate Staged approach");
 assert.equal(await opening.count(),0);
 assert.equal((await lawful("dead-air-play?phase=extracted")).carrierId,"ally-03");
 await page.reload();
 await tap("Resume Dead Air");
 await page.getByText("Simulation complete. Your recorded operation stays unchanged.",{exact:true}).waitFor();
 await tap("Return to War Table");
 await page.getByText("Recovered · Bearer extracted (CNC)",{exact:true}).waitFor();
 const after=await read();
 assert.deepEqual(after.campaign.firstClearReceipt,signed.campaign.firstClearReceipt);
 assert.deepEqual(after.economy,signed.economy);
 assert.deepEqual(faults,[]);
 console.log("PASS: C1.1 Chromium, legal canonical Direct and Staged simulation, authoritative objective, V3 video/captions, protected poster, no replay writes, mobile.");
}catch(error){console.error(error);console.log((await page.locator("body").innerText()).slice(0,4500));process.exitCode=1;}
finally{await browser.close();}
