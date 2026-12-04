#!/usr/bin/env node
/** Browser component entry point. Full authoritative campaign paths are tested separately. */
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {createServer} from "vite";

const modulePath="/origin-comms-qa.tsx";
const entry=`
import React from "react";
import {createRoot} from "react-dom/client";
import {CampaignTransmission} from "./tactical-ops-src/ui/CampaignTransmission";
import {C11PlanningTransmission,SignedReportCard} from "./tactical-ops-src/ui/CampaignC11";
import {C11_LINES} from "./tactical-ops-src/data/op03C11Narrative";
import css from "./tactical-ops-src/ui/campaignTransmission.css?raw";
import cinematic from "./tactical-ops-src/ui/op03Cinematic.css?raw";
import {TACTICAL_CSS} from "./tactical-ops-src/styles";
const fieldMode=location.search==="?field";
document.head.appendChild(Object.assign(document.createElement("style"),{textContent:fieldMode?TACTICAL_CSS:css+cinematic}));
const state={version:2,canonicalReport:null,activeAttempt:null,availableToStart:true};
const rc={operationId:"op03",runId:"qa",planId:"direct-approach",receiptId:"test",reportStatus:"SIGNED",routeStatus:"UNVERIFIED",cause:"UNKNOWN",observation:"NO_BLACKGLASS_RELAY_SIGNAL"};
window.qaCompleted=[];
const root=document.getElementById("tacticalOpsRoot");
if(fieldMode){
 root.dataset.open="1";
 Object.assign(root.style,{position:"fixed",inset:"0",height:"100%",width:"100%",maxWidth:"none",padding:"0",display:"block"});
 const layout=()=>root.dataset.layout=innerWidth>=700?"wide":"compact";
 layout();window.addEventListener("resize",layout);
}
createRoot(root).render(fieldMode?<div className="t-shell" data-screen="battle"><div className="t-battle" data-projection="relay-overhead-v1">
 <header className="t-top t-battle-hud-rail">HUD</header>
 <div className="t-field-wrap" style={{position:"absolute",inset:0,height:innerHeight,minHeight:innerHeight,maxHeight:innerHeight}}><div className="t-field">Board</div></div>
 <CampaignTransmission id="qa-field" title="Terminal transmission" variant="field" lines={C11_LINES["DA-03"]}/>
 <div className="t-action-feedback" role="status"></div>
 <footer className="t-dock"><button className="t-skip">Skip turn</button></footer>
 </div></div>:<>
 <C11PlanningTransmission state={state}/>
 <CampaignTransmission id="qa-field" title="Terminal transmission" variant="field" lines={C11_LINES["DA-03"]}
  onComplete={reason=>window.qaCompleted.push(reason)}/>
 {["alpha","ally-02","ally-03"].map(carrierId=><SignedReportCard key={carrierId} report={{...rc,carrierId}} showTransmission={false}/>)}
</>);
`;
const vite=await createServer({configFile:false,root:process.cwd(),logLevel:"warn",server:{host:"127.0.0.1",port:0},plugins:[{
 name:"campaign-transmission-qa",
 configureServer(server) {
   server.middlewares.use((req,res,next)=>{
     if(req.url?.split("?")[0]!=="/origin-comms-qa")return next();
     res.setHeader("Content-Type","text/html");
     res.end(`<!doctype html><html lang="en"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Transmission QA</title><style>body{margin:0;background:#091319;color:#eff7fa;font:16px system-ui}main{box-sizing:border-box;padding:10px;max-width:580px;margin:auto;display:grid;gap:12px}.c11-report{margin:0}</style><main id="tacticalOpsRoot"></main><script type="module" src="${modulePath}"></script></html>`);
   });
 },
 resolveId(id){if(id===modulePath)return resolve("origin-comms-qa.tsx");},
 load(id){if(id===resolve("origin-comms-qa.tsx"))return entry;},
}]});
let browser;
try{
 await vite.listen();
 const url=`http://127.0.0.1:${vite.httpServer.address().port}/origin-comms-qa`;
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:["--no-sandbox"]});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const faults=[];page.on("pageerror",e=>faults.push(e.message));
 const backend=[];page.on("request",r=>{if(/\/webapp\/|\/campaign\//.test(new URL(r.url()).pathname))backend.push(r.url());});
 const s=name=>page.locator(`[data-campaign-transmission="${name}"]`);
 const planning=s("DA-00"), field=s("qa-field");
 const next=el=>el.getByRole("button",{name:"Next",exact:true});
 const skip=el=>el.getByRole("button",{name:"Skip transmission",exact:true});
 const replay=el=>el.getByRole("button",{name:"Replay",exact:true});
 const sound=el=>el.getByRole("button",{name:"Transmission sound",exact:true});
 const speaker=el=>el.locator(".ctv2-copy strong");
 await page.goto(url);
 await planning.waitFor();
 assert.equal(await speaker(planning).innerText(),"Pack Comms");
 const mark=planning.locator("img.ctv2-mark");
 await mark.waitFor();
 const commsMark=await mark.evaluate(el=>el.currentSrc);
 assert.equal(new URL(commsMark).pathname,"/images/tactical_ops/presentation/comms/CO-COM-01.svg");
 await page.waitForFunction(()=>document.querySelector('[data-campaign-transmission="DA-00"] img.ctv2-mark')?.naturalWidth>0);
 assert.equal(await planning.locator(".ctv2-copy p").innerText(),"Two ways to the terminal. Neither comes with guarantees.");
 const progress=(el,name)=>el.getByRole("img",{name,exact:true});
 const stepStates=el=>el.locator(".ctv2-track i").evaluateAll(nodes=>nodes.map(node=>node.dataset.state));
 assert.equal(await progress(planning,"Line 1 of 3").count(),1);
 assert.deepEqual(await stepStates(planning),["current","ahead","ahead"]);
 assert.equal(await planning.getByText("Then we choose which risk we take.",{exact:true}).count(),0,"future copy remains undisclosed");
 for(const width of [320,360,390,430]){
   await page.setViewportSize({width,height:width===320?568:844});
   for(const transmission of [planning,field])assert.ok(await transmission.evaluate(el=>{
     const bounds=el.getBoundingClientRect();
     return bounds.left>=0&&bounds.right<=innerWidth+.5&&el.scrollWidth<=el.clientWidth+1&&
       document.documentElement.scrollWidth<=innerWidth+1&&
       [...el.querySelectorAll("button")].every(button=>button.getBoundingClientRect().height>=44);
   }),`Overflow or undersized hit area at ${width}px`);
 }
 await page.setViewportSize({width:390,height:844});
 const screenshots=process.env.CAMPAIGN_COMMS_SCREENSHOTS;
 if(screenshots){await mkdir(screenshots,{recursive:true});await planning.screenshot({path:resolve(screenshots,"pack-comms-dead-air-mobile.png"),animations:"disabled"});}
 await next(planning).click();
 assert.equal(await speaker(planning).innerText(),"Howler");
 assert.equal(await progress(planning,"Line 2 of 3").count(),1);
 assert.deepEqual(await stepStates(planning),["read","current","ahead"]);
 assert.equal(await mark.getAttribute("src"),"/images/tactical_ops/presentation/comms/CO-COM-02.svg");
 assert.equal(await planning.locator(".ctv2-copy p").innerText(),"Then we choose which risk we take.");
 if(screenshots)await planning.screenshot({path:resolve(screenshots,"howler-dead-air-mobile.png"),animations:"disabled"});
 assert.equal(await sound(planning).getAttribute("aria-pressed"),"false");
 await sound(planning).click();
 assert.equal(await sound(field).getAttribute("aria-pressed"),"true");
 await sound(field).click();
 assert.equal(await sound(planning).getAttribute("aria-pressed"),"false");
 await skip(planning).focus();await page.keyboard.press("Enter");
 assert.equal(await page.evaluate(()=>document.activeElement?.textContent),"Replay");
 assert.equal(await planning.locator(".ctv2-message,.ctv2-progress").count(),0,"closed channel keeps all lines hidden");
 await page.keyboard.press("Enter");
 assert.equal(await page.evaluate(()=>document.activeElement?.textContent),"Next");
 assert.equal(await speaker(planning).innerText(),"Pack Comms");
 await next(planning).click();await next(planning).click();
 await planning.getByRole("button",{name:"Finish",exact:true}).click();
 await replay(planning).waitFor();
 await skip(field).click();
 assert.deepEqual(await page.evaluate(()=>window.qaCompleted),["skip"]);
 await replay(field).click();
 await page.emulateMedia({reducedMotion:"reduce"});
 assert.equal(await field.locator(".ctv2-wave i").first().evaluate(el=>getComputedStyle(el).animationName),"none");
 assert.equal(await field.locator(".ctv2-copy p").evaluate(el=>getComputedStyle(el).animationName),"none");
 assert.deepEqual(await page.getByRole("region",{name:"Signed Report",exact:true}).getByText("Recovered · Bearer extracted",{exact:false}).allTextContents(),
    ["Recovered · Bearer extracted (Howler)","Recovered · Bearer extracted (CNC)","Recovered · Bearer extracted (Shadow)"]);
 await page.goto(url+"?field");
 await field.waitFor();
 await page.locator("#tacticalOpsRoot").evaluate(el=>{
   el.style.setProperty("--ah-safe-left","14px");
   el.style.setProperty("--ah-safe-right","17px");
 });
 for(const [width,height] of [[320,568],[360,800],[390,844],[430,932],[844,390]]){
   await page.setViewportSize({width,height});
   assert.ok(await field.evaluate(el=>{
     const battle=el.closest(".t-battle"), board=battle.querySelector(".t-field-wrap").getBoundingClientRect();
     const dock=battle.querySelector(".t-dock").getBoundingClientRect(), comms=el.getBoundingClientRect();
     const separate=(a,b)=>a.bottom<=b.top+1||b.bottom<=a.top+1||a.right<=b.left+1||b.right<=a.left+1;
     return board.height>=120&&board.width>0&&dock.height>=44&&comms.height>=44
       &&dock.bottom<=innerHeight+1&&comms.bottom<=innerHeight+1
       &&comms.left>=14&&comms.right<=innerWidth-17
       &&separate(board,comms)&&separate(dock,comms)&&separate(board,dock);
   }),`Battle field/transmission/dock overlap or clipping at ${width}×${height}`);
   if(screenshots&&(width===320||width===844))
     await field.screenshot({path:resolve(screenshots,`field-${width}-safe-insets.png`),animations:"disabled"});
 }
 assert.deepEqual(backend,[]);
 assert.deepEqual(faults,[]);
 console.log("PASS Campaign Comms V2: real OP03 UI, locked lines/speaker and disclosure, responsive field rail/safe insets, next/finish/skip/replay, keyboard focus, mute sync, motion preference, immutable bearer display and zero campaign requests.");
} finally{await browser?.close();await vite.close();}
