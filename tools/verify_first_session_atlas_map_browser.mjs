/** Atlas Escape and map overlay ownership in real host/HTML. Offline QA fixtures only. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createServer} from "vite";
import {chromium} from "playwright";
const baseline=process.argv.includes("--expect-baseline");
const entry=`
import {init,open,getState} from "/tactical-ops-src/host/bootstrap.ts";
import {useBattleStore as store} from "/tactical-ops-src/store/battleStore.ts";
window.fixture={getState,async launch(v3){
 await open();
 const heroes=["alpha","ally-02","ally-03"].map(heroId=>({heroId,discipline:null,ranks:{},respecUsed:false}));
 store.setState({screen:"war-table",progressionStatus:"ready",progression:{playerGrowth:{version:3,earnedPoints:0,spentPoints:0,heroes},signalAtlasV3:v3?{}:null}});
}};
init({onboarding:"off"});`;
// Warm the full fixture import graph before Chromium loads it. Vite otherwise
// discovers react-dom after the first navigation and can reload the test entry.
const server=await createServer({configFile:false,cacheDir:"node_modules/.vite-first-session-atlas-map",optimizeDeps:{include:["react","react-dom","react-dom/client","react/jsx-dev-runtime","lucide-react","zustand"]},server:{host:"127.0.0.1",port:0},plugins:[{
 name:"first-session-atlas-map",
 configureServer(s){s.middlewares.use((req,res,next)=>{
  if(req.url?.split("?")[0]==="/__map-shell"){
   res.setHeader("Content-Type","text/html");
   return res.end(readFileSync("index.html","utf8").replace('<base href="https://app.alphahusky.win/"','<base href="/"'));
  }
  if(req.url!=="/__atlas-map-qa")return next();
  res.setHeader("Content-Type","text/html");
  res.end('<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><body><main>Dashboard</main><script type="module" src="/@first-session-atlas"></script>');
 });},
 resolveId(id){if(id==="/@first-session-atlas")return "\0first-session-atlas";},
 load(id){if(id==="\0first-session-atlas")return entry;},
}]});
let browser;
const expectations=[];
const check=(value,want,note)=>{
 expectations.push({want,note,observed:value});
 console.log(note,JSON.stringify(value));
 if(!baseline)assert.deepEqual(value,want,note);
};
try{
 await server.listen();
 const base=`http://127.0.0.1:${server.httpServer.address().port}`;
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
 const stopExternal=route=>new URL(route.request().url()).hostname==="127.0.0.1"?route.continue():route.abort();
 for(const v3 of [true,false]){
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",stopExternal);
  await page.goto(base+"/__atlas-map-qa");
  await page.waitForFunction(()=>window.fixture);
  await page.evaluate(v=>window.fixture.launch(v),v3);
  const squad=page.getByRole("navigation",{name:"Tactical command sections"}).getByRole("button",{name:/SQUAD/});
  await squad.click();
  const atlas=page.locator(v3?".sav3":".tsa-immersive");
  await atlas.waitFor();
  await page.keyboard.press("Escape");
  await atlas.waitFor({state:"hidden",timeout:2000});
  check(await page.evaluate(()=>window.fixture.getState().open),true,"first Escape closes only "+(v3?"V3":"legacy")+" Atlas");
  if(await page.evaluate(()=>window.fixture.getState().open)){
   check(await squad.evaluate(el=>document.activeElement===el),true,"focus returns to Squad opener");
   await page.keyboard.press("Escape");
   check(await page.evaluate(()=>window.fixture.getState().open),false,"second Escape closes Tactical Ops");
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
 for(const [width,height] of [[390,844],[1280,800]]){
  const page=await browser.newPage({isMobile:width<500,hasTouch:width<500,viewport:{width,height}});
  await page.addInitScript(()=>{
   window.Telegram={WebApp:{initData:"qa",initDataUnsafe:{user:{id:1}},ready(){},expand(){},onEvent(){},offEvent(){},BackButton:{show(){},hide(){},onClick(){}}}};
   window.__AH_MAP_V2__=true;
  });
  let release;
  const blocked=new Promise(r=>release=r);
  let stateStarted=false,stateReturned=false;
  await page.route("**/*",async route=>{
   const u=new URL(route.request().url());
   if(route.request().method()==="OPTIONS")return route.fulfill({status:204,headers:{"access-control-allow-origin":"*","access-control-allow-methods":"POST","access-control-allow-headers":"authorization,content-type"}});
   if(u.pathname==="/map.json"){
    stateStarted=true;
    await blocked;
    stateReturned=true;
    return route.continue();
   }
   if(u.pathname.startsWith("/webapp/"))return route.fulfill({headers:{"access-control-allow-origin":"*"},json:{ok:false}});
   return stopExternal(route);
  });
  await page.goto(base+"/__map-shell?map_v3=0",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.HomeNav&&window.MapSectionsV2&&window.closeMapCanonical);
  const map=page.locator("#mapBack");
  const mount=page.locator("#mapV2Mount");
  const nav=page.locator("#ahBottomNav");
  const mapButton=nav.getByRole("button",{name:"Map",exact:true});
  await mapButton.click();
  await map.waitFor();
  const hit=await nav.evaluate(el=>[...el.querySelectorAll("button")].map(btn=>{
   const r=btn.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
   return {id:btn.dataset.go,hit:btn.contains(t)};
  }));
  check(hit.every(x=>x.hit),true,`bottom navigation hit tests while map open at ${width}px: ${JSON.stringify(hit)}`);
  const region=mount.locator("button.map-v2-region-label[data-map-v2-section-id='citadel']");
  await region.click();
  assert.equal(await mount.getAttribute("data-map-v2-surface"),"citadel");
  assert.ok(stateStarted,"delayed world catalog fixture not exercised");
  release();
  for(let i=0;i<20&&!stateReturned;i++)await new Promise(r=>setTimeout(r,25));
  assert.ok(stateReturned);
  await page.waitForTimeout(650);
  check(await mount.getAttribute("data-map-v2-surface"),"citadel",`late world catalog keeps selected Citadel at ${width}px`);
  if(hit.every(x=>x.hit)){
   await mapButton.click();
   check(await mount.getAttribute("data-map-v2-surface"),"citadel","re-tap Map does not reset active region");
   await nav.getByRole("button",{name:"Hub",exact:true}).click();
   await page.locator("#hubBack").waitFor();
   check(await map.isHidden(),true,"navigate Hub closes map first");
   check(await page.evaluate(()=>window.AH_NAV.stack.includes("mapBack")),false,"map removed from modal stack");
   assert.equal(await page.locator("#hubBack").evaluate(el=>getComputedStyle(el).display),"flex");
  }
  await page.close();
 }
 console.log(JSON.stringify(expectations,null,2));
 if(baseline)assert.ok(expectations.some(x=>x.observed!==x.want),"expected to reproduce at least one issue");
 else console.log("PASS first-session Atlas Escape and map-contained navigation");
}finally{await browser?.close();await server.close();}
