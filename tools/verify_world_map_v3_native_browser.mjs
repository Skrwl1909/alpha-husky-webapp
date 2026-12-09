/** Existing game entry point in mobile Chromium; offline, controlled API reads. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createServer} from "vite";
import {chromium} from "playwright";

const html = readFileSync("index.html","utf8").replace('<base href="https://app.alphahusky.win/"','<base href="/"');
const server = await createServer({configFile:false,server:{host:"127.0.0.1",port:0},plugins:[{
  name:"world-map-v3-native-qa",
  configureServer(s){s.middlewares.use((req,res,next)=>{
    if (!req.url?.startsWith("/__world_map_v3")) return next();
    res.setHeader("Content-Type","text/html");
    res.end(html);
  });},
}]});
let browser;
try {
 await server.listen();
 const url = "http://127.0.0.1:"+server.httpServer.address().port;
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
 for(const spec of [
  {width:320},{width:390},{width:430},{width:844,height:390},{width:390,gesture:true},
  {width:390, fail:true},{width:390, query:"?map_v3=0"},{width:390, query:"?map_v3=1",kill:true},
  {width:390, slow:true},
 ]) {
  const page=await browser.newPage({isMobile:true,hasTouch:true,reducedMotion:"reduce",viewport:{width:spec.width,height:spec.height||844}});
  await page.addInitScript(({kill})=>{
   if(kill)window.__AH_WORLD_MAP_V3__=false;
   window.Telegram={WebApp:{initData:"fixture",initDataUnsafe:{user:{id:1}},ready(){},expand(){},onEvent(){},offEvent(){},BackButton:{show(){},hide(){},onClick(fn){window.__mapQaTelegramBack=fn}}}};
  },spec);
  page.on("pageerror",e=>console.warn("App:",e.message));
  const pathRoot="/world-map-v3/24v-rc1/";
  let assets=0, failed=false, forgeReads=0, releaseHost;
  const unlockHost=new Promise(resolve=>{releaseHost=resolve});
  await page.route("**/*", async route=>{
   const r=route.request(), u=new URL(r.url());
   if(u.pathname.startsWith(pathRoot))assets++;
   if(spec.slow&&u.pathname===pathRoot+"js/game-host.js")await unlockHost;
   if(spec.fail&&u.pathname===pathRoot+"assets/citadel/view-025.webp"){failed=true;return route.fulfill({status:503,body:"QA forced unavailable"});}
   if(r.method()==="OPTIONS")return route.fulfill({status:204,headers:{"access-control-allow-origin":"*","access-control-allow-methods":"POST","access-control-allow-headers":"authorization,content-type"}});
   if(u.pathname.startsWith("/webapp/")){
    if(u.pathname.includes("/forge/"))forgeReads++;
    return route.fulfill({headers:{"access-control-allow-origin":"*"},json:{ok:false}});
   }
   return u.origin===url?route.continue():route.abort();
  });
  try {
   await page.goto(url+"/__world_map_v3"+(spec.query||""),{waitUntil:"domcontentloaded"});
   await page.waitForFunction(()=>window.HomeNav&&window.MapSectionsV2&&window.closeMapCanonical);
   assert.equal(assets,0,"World Map must not load at game startup");
   const open=()=>page.locator("#ahBottomNav").getByRole("button",{name:"Map",exact:true}).tap();
   const native=page.locator("#mapV2Mount");
   const v2region=native.locator("button.map-v2-region-label[data-map-v2-section-id='citadel']");
   const frameElement=native.locator("iframe");
   const frame=frameElement.contentFrame();
   const started=Date.now();
   await open();
   if(spec.query||spec.kill||spec.slow){
    await v2region.tap();
    releaseHost();
    await page.waitForTimeout(200);
    assert.equal(await native.getAttribute("data-map-v2-surface"),"citadel","V2 tap/kill switch must retain selected region");
    assert.equal(await frameElement.count(),0);
    if(!spec.slow)assert.equal(assets,0,"explicit V2 and global kill switch must skip all V3 assets");
    console.log("PASS native V2",JSON.stringify(spec));
    continue;
   }
   await frameElement.waitFor({state:"visible",timeout:15000});
   const worldMs=Date.now()-started;
   assert.ok((await frameElement.boundingBox()).width<=spec.width);
   const bounds=await page.locator("#ahBottomNav").evaluate(nav=>[...nav.querySelectorAll("button")].every(button=>{
    const b=button.getBoundingClientRect();return button.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
   }));
   assert.ok(bounds,"navigation controls must not be covered by V3");
   const regionStart=Date.now();
   await frame.locator("#cards [data-region='citadel']").tap();
   if(spec.fail){
    await frameElement.waitFor({state:"detached"});
    assert.ok(failed);
    await v2region.tap();
    assert.equal(await native.getAttribute("data-map-v2-surface"),"citadel");
    const candidate=native.locator(".map-v2-poi[data-map-v2-node-id='vault_forge']");
    await candidate.tap();
    await page.locator("#ahForgeBack").first().waitFor();
    assert.equal(await page.locator("#mapBack").isHidden(),true);
    console.log("PASS forced first-region asset failure; native Forge displayed");
    continue;
   }
   await frame.locator("#loading").waitFor({state:"hidden"});
   const canvas=frame.locator("#canvas-host canvas");
   await canvas.waitFor();
   const lens=await canvas.evaluate(()=>({angles:window.__livingQA?.angleCount,ready:window.__livingQA?.ready}));
   assert.deepEqual(lens,{angles:24,ready:true});
   const regionMs=Date.now()-regionStart;
   // The frame receives Escape when focused: region -> world -> canonical map close.
   await canvas.press("Escape");
   await frame.locator("#overview").waitFor();
   await frame.locator("#world-a").press("Escape");
   await page.locator("#mapBack").waitFor({state:"hidden"});
   assert.equal(await frameElement.count(),0);
   await open();
   await frameElement.waitFor({state:"visible",timeout:15000});
   const selectRegion=async(id)=>{
    await frame.locator("#cards [data-region='"+id+"']").tap();
    await frame.locator("#canvas-host canvas").waitFor();
    await frame.locator("#loading").waitFor({state:"hidden"});
    assert.equal(await frame.locator("#canvas-host canvas").evaluate(()=>window.__livingQA?.angleCount),24);
   };
   const tapPoi=async(id)=>{
    const places=frame.locator("#places");
    if(await places.isVisible()&&await places.getAttribute("aria-expanded")!=="true")await places.tap();
    await frame.locator("#place-list [data-id='"+id+"']").tap();
    await frame.locator("#enter-place").tap();
   };
   if(spec.width===390){
    if(process.env.MAP_V3_EVIDENCE){
     await page.screenshot({path:process.env.MAP_V3_EVIDENCE+"/map-v3-world-390.png"});
    }
    await selectRegion("citadel");
    if(spec.gesture){
    const regionCanvas=frame.locator("#canvas-host canvas");
    const square=await regionCanvas.boundingBox();
    const x=Math.round(square.x+square.width*.68), y=Math.round(square.y+square.height*.37);
    const angleBefore=await regionCanvas.evaluate(()=>window.__livingQA.angle);
    const cdp=await page.context().newCDPSession(page);
    try {
      await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
      for(let delta=10;delta<=90;delta+=10)await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x-delta,y}]});
      await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      const subframe=await (await frameElement.elementHandle()).contentFrame();
      await subframe.waitForFunction(before=>window.__livingQA.angle!==before,angleBefore,{timeout:3500});
    } finally {await cdp.detach();}
    if(process.env.MAP_V3_EVIDENCE)await page.screenshot({path:process.env.MAP_V3_EVIDENCE+"/map-v3-citadel-390.png"});
     console.log("PASS real CDP touch rotation at 390px");
     continue;
    }
    await frame.locator("#pins [data-id='vault_forge']").tap();
    await frame.locator("#enter-place").tap();
    await page.locator("#ahForgeBack").waitFor();
    assert.equal(await page.locator("#mapBack").isHidden(),true);
    await page.getByRole("button",{name:"Close forge"}).tap();
    await page.locator("#ahForgeBack").waitFor({state:"hidden"});
    await open();
    await frameElement.waitFor({state:"visible",timeout:15000});
    // Return reopens the same region for the same account.
    await frame.locator("#canvas-host canvas").waitFor();
    await frame.locator("#loading").waitFor({state:"hidden"});
    await frame.locator("#world").tap();
    for(const id of ["locked_horizons","iron_march","blackglass_reach"]){
     await selectRegion(id);
     if(id==="locked_horizons")assert.equal(await frame.locator("#place-list > button").count(),0);
     if(id!=="blackglass_reach")await frame.locator("#world").tap();
    }
    await tapPoi("world_exploration");
    await native.locator(".map-v2-campaign-dock").waitFor();
    await page.evaluate(()=>window.__mapQaTelegramBack());
    await frameElement.waitFor({state:"visible",timeout:15000});
   }
   console.log("PASS default V3",JSON.stringify({width:spec.width,worldMs,regionMs,assets,forgeReads}));
  } finally { releaseHost();await page.close(); }
 }
} finally {await browser?.close();await server.close();}
