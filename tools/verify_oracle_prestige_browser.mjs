import assert from "node:assert/strict";
import {createServer} from "vite";
import {chromium} from "playwright";
const html=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}</style><div id="tacticalOpsRoot" style="position:relative;min-width:0;width:100%;padding:12px;box-sizing:border-box;color:#fff;background:#0e1b24"><div id="mount"></div></div><script type="module">
import React from "react";
import {createRoot} from "react-dom/client";
import {OraclePrestigeReveal} from "/tactical-ops-src/ui/TacticalLootHonors.tsx";
import {setHost} from "/tactical-ops-src/host/bridge.ts";
import "/tactical-ops-src/tactical.css";
import "/tactical-ops-src/ui/tacticalLootHonors.css";
window.opened=0;setHost({openFrames:()=>window.opened++});
const receiptId="tops_settle_"+"b".repeat(64);
const award={version:1,status:"AWARDED",rewardId:"frame:oracle_signal",missionId:"dead-relay-guardian",runId:"campaign_verified_v1_dead_relay_guardian_"+"a".repeat(32),receiptId,grantId:receiptId+":oracle_signal",awardedAt:1800300000};
createRoot(document.getElementById("mount")).render(React.createElement(OraclePrestigeReveal,{award}));
</script>`;
const server=await createServer({configFile:false,server:{host:"127.0.0.1",port:0,hmr:false},appType:"custom",plugins:[{
 name:"oracle-prestige-test",configureServer(s){s.middlewares.use(async(req,res,next)=>{
 if(req.url!=="/prestige-test")return next();res.setHeader("Content-Type","text/html");res.end(await s.transformIndexHtml(req.url,html));
 });}
}]});
let browser;
try{
 await server.listen();
 const executable=process.env.CHROMIUM_PATH;
 browser=await chromium.launch({headless:true,...(executable?{executablePath:executable}:{})});
 for(const width of [320,390,768]){
  const page=await browser.newPage({viewport:{width,height:750},reducedMotion:"reduce"});
  // Exercise production fallback even without a CDN; no external data or request.
  await page.route("https://res.cloudinary.com/**",route=>route.abort());
  await page.goto("http://127.0.0.1:"+server.httpServer.address().port+"/prestige-test");
  const card=page.getByRole("region",{name:"Server-confirmed campaign prestige"});
  await card.waitFor({timeout:10000});
  await card.locator(".t-loot-fallback").waitFor();
  const button=page.getByRole("button",{name:"OPEN PROFILE FRAMES"});await button.click();
  assert.equal(await page.evaluate(()=>window.opened),1);
  assert(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"card overflow at "+width);
  const bounds=await button.boundingBox();assert(bounds&&bounds.height>=44,"tap target "+width);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"page overflow "+width);
  if(process.env.PRESTIGE_SCREENSHOT&&width===390)await page.screenshot({path:process.env.PRESTIGE_SCREENSHOT});
  await page.close();
 }
 console.log("PASS Oracle Signal render/click/fallback at 320, 390 and 768px, reduced motion");
}finally{await browser?.close();await server.close();}
