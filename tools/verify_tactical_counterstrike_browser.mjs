import assert from "node:assert/strict";
import {mkdirSync,writeFileSync} from "node:fs";
import {createServer} from "vite";
import {counterstrikeBrowserFixture} from "./counterstrike_browser_fixture.mjs";
const {chromium}=await import("playwright");
const providedApi=process.env.COUNTERSTRIKE_API;
const factory=process.env.COUNTERSTRIKE_FACTORY==="1";
const factorySkin=process.env.COUNTERSTRIKE_FACTORY_SKIN==="frostborn"?"frostborn":"default";
const factoryAtlas=factorySkin==="frostborn"?"frostborn_v1_living_v1":"default_combat_v1_living_v1";
let api=providedApi;
const entry=`window.__PROFILE__=${factory?JSON.stringify({tacticalEquippedSkinKey:factorySkin}):"undefined"};\n`+String.raw`
window.__AH_TACTICAL_STORY_LITE_V1__=true; // Explicit fixture opt-in; host may still force false to roll back.
window.apiPost=async(path,body={})=>{
 const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json","X-Synthetic-Auth":"fixture"},body:JSON.stringify(body)});
 const data=await response.json();
 if(!response.ok)throw Object.assign(Error(data.code),{status:response.status,data});
 return data;
};
await new Promise((resolve,reject)=>{const script=document.createElement("script");script.src="/js/tactical_ops.js";script.onload=resolve;script.onerror=reject;document.head.append(script);});
window.TacticalOps.init({apiPost:window.apiPost});await window.TacticalOps.open();
`;
const server=await createServer({configFile:false,server:{host:"127.0.0.1",port:0,hmr:false,proxy:providedApi?{"/webapp":providedApi}:{}},plugins:[{
 name:"counterstrike-browser",
 configureServer(s){if(!providedApi)s.middlewares.use(counterstrikeBrowserFixture(s));s.middlewares.use((req,res,next)=>{if(req.url?.startsWith("/counterstrike-fixture")){
 res.setHeader("Content-Type","text/html; charset=utf-8");
 res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#020b14}</style><script type="module" src="/@counterstrike"></script>');
 }else next();});},
 resolveId(id){if(id==="/@counterstrike")return "\0counterstrike";},
 load(id){if(id==="\0counterstrike")return entry;}
}]});
await server.listen();
if(!api)api="http://127.0.0.1:"+server.httpServer.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
const errors=[],rows=[];
const out=process.env.COUNTERSTRIKE_OUT??(providedApi?"artifacts/counterstrike/private-browser":"artifacts/counterstrike/browser");mkdirSync(out,{recursive:true});
try{
 const cinematic=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:"no-preference"});
 cinematic.on("pageerror",e=>errors.push(e.message));
 await cinematic.goto(api+"/counterstrike-fixture");
 await cinematic.getByRole("button",{name:"Browse Challenges",exact:true}).click();
 await cinematic.getByRole("button",{name:"VIEW FALSE RELAY BRIEF",exact:true}).click();
 await cinematic.locator('[data-story-intro="playing"]').waitFor();
 assert(await cinematic.locator(".t-false-relay-art").evaluate(img=>img.complete&&img.naturalWidth>0),"story key art loaded");
 await cinematic.getByRole("button",{name:"Skip False Relay introduction"}).click();
 assert.equal(await cinematic.locator('[data-story-intro="playing"]').count(),0);
 const cinematicBrief=cinematic.getByRole("region",{name:"False Relay mission brief"});
 assert.match(await cinematicBrief.innerText(),/CAPTURE & HOLD/,"compact brief leads with objective");
 const tacticalIntel=cinematicBrief.locator("details.t-counterstrike-more-intel");
 assert.equal(await tacticalIntel.evaluate(el=>el.open),false,"advanced tactical guidance defaults collapsed");
 await tacticalIntel.locator("summary").click();
 assert.match(await tacticalIntel.innerText(),/Adjacent HOUND units contest control/,"full server rules remain discoverable");
 await tacticalIntel.locator("summary").click();
 await cinematic.getByRole("button",{name:"REPLAY TRANSMISSION"}).click();
 await cinematic.locator('[data-story-intro="playing"]').waitFor();
 await cinematic.getByRole("button",{name:"Skip False Relay introduction"}).click();
 await cinematic.getByRole("button",{name:"BACK TO WAR TABLE"}).click();
 await cinematic.getByRole("button",{name:"Browse Challenges",exact:true}).click();
 await cinematic.getByRole("button",{name:"VIEW FALSE RELAY BRIEF",exact:true}).click();
 assert.equal(await cinematic.locator('[data-story-intro="playing"]').count(),0,"repeat brief never forces intro");
 await cinematic.close();
 // Telegram Desktop can present the Mini App in a ~300x450 window. DEPLOY
 // must be visible as the first decision without reading the optional Intel.
 await fetch(api+"/fixture/reset",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({consumed:false})});
 const desktop=await browser.newPage({viewport:{width:294,height:450},reducedMotion:"reduce"});
 desktop.on("pageerror",e=>errors.push(e.message));
 await desktop.goto(api+"/counterstrike-fixture");
 await desktop.getByRole("button",{name:"Browse Challenges",exact:true}).click();
 await desktop.getByRole("button",{name:"VIEW FALSE RELAY BRIEF",exact:true}).click();
 const desktopBrief=desktop.getByRole("region",{name:"False Relay mission brief"});
 const desktopDeploy=desktop.getByRole("button",{name:"DEPLOY FALSE RELAY",exact:true});
 const desktopFirstCTA=await desktopDeploy.boundingBox();
 await desktop.screenshot({path:out+"/294-desktop-brief.png"});
 assert(desktopFirstCTA&&desktopFirstCTA.y>=0&&desktopFirstCTA.y+desktopFirstCTA.height<=450,
  "DEPLOY immediately visible in compact Telegram Desktop briefing: "+JSON.stringify(desktopFirstCTA));
 const desktopSquad=await desktopBrief.locator(".t-counterstrike-companions").boundingBox();
 assert(desktopSquad&&desktopSquad.y>=0&&desktopSquad.y+desktopSquad.height<desktopFirstCTA.y,
  "all squad choices must be visible above DEPLOY without an overlapping sticky overlay: "+JSON.stringify({desktopSquad,desktopFirstCTA}));
 const desktopScroll=await desktopBrief.evaluate(el=>({client:el.clientHeight,content:el.scrollHeight}));
 if(desktopScroll.content>desktopScroll.client+20){
  await desktopBrief.hover({position:{x:Math.min(140,await desktopBrief.evaluate(el=>el.clientWidth-20)),y:Math.min(225,desktopScroll.client-20)}});
  await desktop.mouse.wheel(0,1600);
  await desktop.waitForFunction(()=>document.querySelector(".t-counterstrike-brief")?.scrollTop>0,null,{timeout:5000});
 }
 await desktopDeploy.scrollIntoViewIfNeeded();
 const desktopCTA=await desktopDeploy.boundingBox();
 assert(desktopCTA&&desktopCTA.y>=0&&desktopCTA.y+desktopCTA.height<=450,"DEPLOY visible inside short desktop window");
 await desktopDeploy.click();
 await desktop.locator(".t-battle").waitFor();
 rows.push({width:294,height:450,desktop:true,firstViewportDeploy:true,scrollable:desktopScroll.content>desktopScroll.client,deployClick:true});
 await desktop.close();
 for(const width of (factory?[390]:[320,390,430])){
  const consumed=width===390;
  await fetch(api+"/fixture/reset",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({consumed})});
  const page=await browser.newPage({viewport:{width,height:width===320?568:844},hasTouch:true,reducedMotion:factory?"no-preference":"reduce"});
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:"+server.httpServer.address().port+"/counterstrike-fixture");
  await page.getByRole("button",{name:"Browse Challenges",exact:true}).click();
 await page.getByRole("button",{name:"VIEW FALSE RELAY BRIEF",exact:true}).click();
  if(factory && await page.getByRole("button",{name:"Skip False Relay introduction"}).count())
    await page.getByRole("button",{name:"Skip False Relay introduction"}).click();
  const brief=page.getByRole("region",{name:"False Relay mission brief"});
  await page.getByRole("button",{name:"DEPLOY FALSE RELAY",exact:true}).waitFor();
  assert.equal(await page.locator('[data-story-intro="playing"]').count(),0,"reduced-motion keeps brief accessible");
  if(!factory)assert.equal(await page.locator(".t-false-relay-brief-plate").count(),1);
  if(!factory)await page.waitForFunction(()=>{const art=document.querySelector(".t-false-relay-brief-plate img");return art instanceof HTMLImageElement&&art.complete&&art.naturalWidth>0;});
  // naturalWidth can precede async image decode/paint in narrow Chromium windows.
  if(!factory)await page.locator(".t-false-relay-brief-plate img").evaluate(async art=>{await art.decode();await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
  const briefMetrics=await brief.evaluate(el=>({client:el.clientHeight,content:el.scrollHeight}));
  const mobileDeploy=await page.getByRole("button",{name:"DEPLOY FALSE RELAY",exact:true}).boundingBox();
  assert(briefMetrics.content>briefMetrics.client||(mobileDeploy&&mobileDeploy.y+mobileDeploy.height<= (width===320?568:844)),"mobile brief either fits or scrolls to DEPLOY");
  const intelText=await page.getByRole("status",{name:"Counterstrike deployment intel"}).innerText();
  assert.match(intelText,consumed?/RECON SPENT[\s\S]*R3 \/ R5/:/RECON READY[\s\S]*R4 \/ R6/);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:out+"/"+width+"-brief.png"});
  await page.getByRole("button",{name:"DEPLOY FALSE RELAY",exact:true}).click();
  const commands=(await (await fetch(api+"/fixture/trace?consumed="+(consumed?"1":"0"))).json()).commands;
  const slot={"alpha-strike":"A1","alpha-rend":"A2","alpha-howl":"A3","u02-shot":"A1","u02-burst":"A2","u02-suppress":"A3","u03-tap":"A1","u03-mend":"A2","u03-pack":"A3"};
  async function ready(){await page.locator(".t-actions .t-act:not(:disabled)").first().waitFor();}
  await ready();
  if(factory)await page.locator(`.t-token.alpha canvas[data-unit-skin="${factorySkin}"][data-unit-atlas="${factoryAtlas}"]`).waitFor();
  const monitorWaves=()=>page.evaluate(()=>{
   window.__storyWaves=JSON.parse(sessionStorage.getItem("counterstrike-fixture-waves")||"[]");
   new MutationObserver(()=>{
    for(const node of document.querySelectorAll("[data-hound-wave]")){
     const wave=Number(node.getAttribute("data-hound-wave"));
     if(!window.__storyWaves.includes(wave))window.__storyWaves.push(wave);
    }
    sessionStorage.setItem("counterstrike-fixture-waves",JSON.stringify(window.__storyWaves));
   }).observe(document.body,{childList:true,subtree:true});
  });
  await monitorWaves();
  assert((await page.getByRole("status",{name:"False Relay signal"}).innerText()).includes(consumed?"rounds 3 and 5":"rounds 4 and 6"));
  for(let i=0;i<commands.length;i++){
   const cmd=commands[i];
   if(cmd.type==="move")await page.getByRole("button",{name:new RegExp("^Move to "+cmd.c+","+cmd.r+"(?:\\.|$)")}).dispatchEvent("click");
   else if(cmd.type==="skip")await page.keyboard.press("s");
   else{
    await page.getByRole("button",{name:new RegExp("^"+slot[cmd.skillId]+" ")}).dispatchEvent("click");
    if(cmd.targetId)await page.locator('[data-unit-id="'+cmd.targetId+'"]').dispatchEvent("click");
   }
   if(i<commands.length-1)await ready();
   if(i===8){
    await page.reload();
    await page.locator("[data-saved-mode=counterstrike] button").click();
    await page.getByRole("button",{name:"RESUME ACCEPTED RUN",exact:true}).click();await ready();await monitorWaves();
   }
   if(i===12)await page.screenshot({path:out+"/"+width+"-battle.png"});
  }
  await page.getByRole("region",{name:"False Relay aftermath"}).waitFor();
  assert.deepEqual((await page.evaluate(()=>window.__storyWaves)).sort(),[1,2],"cues follow both confirmed arrivals");
  assert.equal(await page.locator('[data-story-aftermath="victory"]').count(),1);
  assert.match(await page.locator('[data-story-aftermath="victory"]').innerText(),/SIGNAL HELD/);
  assert.match(await page.getByRole("region",{name:"False Relay aftermath"}).innerText(),/Server recorded victory/);
  assert.equal(await page.getByRole("button",{name:/NEXT AVAILABLE/}).count(),1);
  await page.screenshot({path:out+"/"+width+"-aftermath.png"});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.getByRole("button",{name:"WAR TABLE / ARCHIVE",exact:true}).click();
  await page.getByRole("button",{name:"04 LEGACY",exact:true}).click();
  assert.match(await page.getByRole("region",{name:"Counterstrike archive"}).innerText(),/First clear recorded/);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:out+"/"+width+"-archive.png"});
  rows.push({width,consumed,commands:commands.length,reload:true,recorded:true});await page.close();
 }
 await fetch(api+"/fixture/reset",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({disabled:true})});
 if(!providedApi){
  const older=await browser.newPage();
  await older.goto(api+"/counterstrike-fixture");
  await older.getByRole("navigation",{name:"Tactical command sections"}).waitFor();
  assert.equal(await older.getByRole("region",{name:"Counterstrike operation"}).count(),0);
  await older.close();
 }
 assert.deepEqual(errors,[]);console.log("PASS COUNTERSTRIKE browser",JSON.stringify(rows));
}finally{
 writeFileSync(out+"/results.json",JSON.stringify({rows,errors,browser:browser.version(),transport:providedApi?"private Python fixture with synthetic identity":"synthetic host with real encounter engine"},null,2));
 await browser.close();await server.close();
}
