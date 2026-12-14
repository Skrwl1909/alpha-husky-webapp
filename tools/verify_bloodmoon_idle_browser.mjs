/** Exercise the production factory and canvas with the admitted Bloodmoon art. */
import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright";
const scene=`
import React from "react";
import {createRoot} from "react-dom/client";
import {SkinnedActor,useBattleSkinArt} from "/tactical-ops-src/ui/combatPresentation/SkinnedActor.tsx";
const mode=new URLSearchParams(location.search).get("mode");
function App(){
 const standard=mode!=="lite";
 const skin=useBattleSkinArt({equippedBattleSkinKey:"bloodmoon_whisper"},standard);
 return skin?<SkinnedActor skin={skin} direction="right" pose="idle" hybrid={standard} breathe={standard}/>:null;
}
createRoot(document.querySelector("#mount")).render(<App/>);
`;
const server=await createServer({configFile:false,logLevel:"error",server:{host:"127.0.0.1",port:0,hmr:false},plugins:[{name:"bloodmoon-fixture",configureServer(s){s.middlewares.use((req,res,next)=>{
 const path=req.url.split("?")[0];
 if(path==="/bloodmoon-qa"){res.setHeader("Content-Type","text/html");return res.end('<div id="mount"></div><script type="module" src="/bloodmoon-qa.tsx"></script>');}
 next();
});},resolveId(id){if(id==="/bloodmoon-qa.tsx")return id;},load(id){if(id==="/bloodmoon-qa.tsx")return scene;}}]});
await server.listen();
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
 for(const mode of ["standard","lite","missing"]){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const requests=[];
  page.on("request",r=>{if(r.url().includes("bloodmoon_whisper_v1"))requests.push(new URL(r.url()).pathname);});
  if(mode==="missing")await page.route("**/bloodmoon_whisper_v1_living_v1/idle/*.webp",route=>route.abort());
  await page.goto("http://127.0.0.1:"+server.httpServer.address().port+"/bloodmoon-qa?mode="+mode);
  const actor=page.locator('canvas[data-unit-atlas="bloodmoon_whisper_v1"]');
  await actor.waitFor();
  if(mode==="standard"){
   const idle=page.locator('canvas[data-authored-idle]');
   await idle.waitFor();
   const frame=await idle.getAttribute("data-authored-idle");
   await page.waitForFunction(f=>document.querySelector("canvas")?.dataset.authoredIdle!==f,frame);
   if(process.env.BLOODMOON_SCREENSHOT)await page.screenshot({path:process.env.BLOODMOON_SCREENSHOT});
  }else{
   await page.waitForTimeout(1250);
   assert.equal(await page.locator('canvas[data-authored-idle]').count(),0);
   assert.equal(await actor.evaluate(el=>el.getContext("2d").getImageData(0,0,128,184).data.some((v,i)=>i%4===3&&v>0)),true);
  }
  const idleRequests=requests.filter(url=>url.includes("_living_v1"));
  assert.deepEqual(idleRequests,mode==="lite"?[]:["/images/tactical_ops/bloodmoon_whisper_v1_living_v1/idle/right_idle.webp"]);
  assert.equal(requests.filter(url=>!url.includes("_living_v1")).length,4,"no duplicate old combat downloads");
  await page.close();
  console.log("BLOODMOON_IDLE_PASS",mode);
 }
}finally{await browser?.close();await server.close();}
