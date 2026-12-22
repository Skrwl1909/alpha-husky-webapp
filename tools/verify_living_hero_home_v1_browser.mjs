/** Actual Hub markup, router and Arena modules, with isolated read/write transport fixtures. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { resolve, extname } from "node:path";
import { chromium } from "playwright";

const baseline = process.argv.includes("--baseline");
const screens = process.env.HUB_SCREENSHOTS;
const staticFrameDir = process.env.HERO_STATIC_FRAME_DIR;
const requestedDpr = Number(process.env.HERO_QA_DPR || 1);
const release = "23cfe45dde34b5e07094f59b8eb7ffd6bfa0b652";
const source = path => baseline && /^(index.html|css\/hub_premium.css|js\/(arena|hub_premium|home_nav|guided_navigation|boot_loaders|mypets|stats|mailbox)\.js)$/.test(path)
  ? execFileSync("git", ["show", `${release}:${path}`])
  : readFileSync(path);
const index = source("index.html").toString();
const markup = index.slice(index.indexOf('<div id="hubBack"'), index.indexOf("<!-- ✅ Character Sheet"));
const nav = index.slice(index.indexOf("window.AH_NAV = window.AH_NAV ||"), index.indexOf("// ✅ HOME NAV WIRING"));
const shell = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="stylesheet" href="/css/hub_premium.css"><style>body{margin:0;background:#050d14;color:#edf7ff;font:14px system-ui,sans-serif}button{font:inherit}
.ah-panel{box-sizing:border-box}.ah-back{position:fixed;inset:0}.ah-sheet-open{overflow:hidden}.ah-panel-scroll{box-sizing:border-box}</style></head>
<body><nav id="ahBottomNav"><button data-go="hub">Hub</button></nav>${markup}
<script>
const callbacks=new Set();
window.Telegram={WebApp:{BackButton:{show(){},hide(){},onClick(fn){callbacks.add(fn)},offClick(fn){callbacks.delete(fn)}},initDataUnsafe:{user:{id:12}}}};
window.pressTelegramBack=()=>[...callbacks].forEach(fn=>fn());
const tg=Telegram.WebApp;
(function(){${nav}})();
window.fixture={ signal:"active", arena:404, routes:[], calls:[], daily:true, defense:2, phase:"rising", companion:true, stats:true };
window.__ahAlphaAccountSession={};
window.__AH_PROFILE_SESSION_REF__=window.__ahAlphaAccountSession;
window.__PROFILE__={nickname:"Howler",level:28};
window.__AH_PROFILE_IDENTITY__={session:window.__ahAlphaAccountSession,telegramUser:12,record:{nickname:"Howler",level:28,faction:"rogue_byte",skin:{key:"lunarhowl",img:"/assets/skins/lunarhowl_skin.webp"}}};
window.Stats={getHubProgress:()=>fixture.stats?{level:28,xp:182,needed:220}:null};
window.LunarWorld={getLiveState:()=>fixture.phase?{phase:fixture.phase,phaseLabel:fixture.phase==="rising"?"RISING": "FULL BLOOD MOON",nextTransitionAt:Math.floor(Date.now()/1000)+300}:null};
window.ContextualDiscovery={nextMoveFacts:()=>({daily:fixture.daily})};
fixture.catalog = false; fixture.wheelAllowed = true; fixture.slotEligible = false;
window.toast = message=>{fixture.notice=message;};
window.PackSignal={preferencesAvailable:()=>true};
const route=id=>{fixture.routes.push(id); return true;};
for(const [name,id] of Object.entries({TacticalOps:"tactical",Fortress:"moonlab",Forge:"forge",Inventory:"inventory",Campaign:"campaign",Shop:"shop",Adopt:"adopt",Oracle:"oracle",Howlboard:"howlboard",Siege:"siege",Quests:"quests",Missions:"missions",Mailbox:"mailbox",Referrals:"referrals",WhatsNew:"whatsnew",Support:"support",BloodMoon:"bloodmoon"}))window[name]={init(){},open:()=>route(id)};
window.TacticalOps.openArenaFromHub=async (guard,hide)=>{if(guard()){hide(); return route("tacticalArena");}};
window.Factions={getMyFactionKey:()=>"test"};window.FactionHQ={open:()=>route("factions")};
window.PackComms={openFromLauncher:()=>route("comms")};window.openFaqModal=()=>route("faq");
window.FieldRecord={openSelf:()=>route("profile")};window.ShareCard={open:()=>route("share")};window.promptInstallPWA=()=>route("install");
window.Mailbox.getHubAttention=()=>({total:fixture.defense+(fixture.recognition||0),defenseUnread:fixture.defense,recognitionUnread:fixture.recognition||0});window.openMap=()=>route("map");window.ensureBloodMoonLoaded=async()=>true;
window.StoryDelivery={gatherInputs:()=>({firstSignal:{eligible:false},campaign:{eligible:false}}),
 async refreshReturn(){const root=document.getElementById("hubStoryRoot");
  const known={active:["Continue operation","Return to your active Tactical Ops attempt.","Resume operation"],fresh:["First Signal","Pick up the first transmission.","Open First Signal"],ready:["Your next move","Choose a mission at the War Table.","Open Tactical Ops"]};
  const [title,detail,button]=known[fixture.signal];
  root.innerHTML='<div class="ahs-story-card"><div class="ahs-story-pad"><div class="ahs-story-situation">'+title+'</div><div class="ahs-story-next">'+detail+'</div><button class="ahs-story-go" type="button">'+button+'</button></div></div>';
  if(fixture.signal==="ready") root.innerHTML='<div class="ahs-story-card ahs-activity-card"><div class="ahs-story-pad"><ul class="ahs-activity-list"><li><button type="button" class="ahs-activity-go" data-activity="canonical"><span><strong>Enter Red Static</strong><small>Follow the campaign signal to Blood Moon Tower.</small></span><span class="ah4-objective-action" aria-hidden="true">Continue to Blood-Moon ›</span></button></li><li><button type="button" data-activity="quests">Other confirmed objective</button></li></ul><small role="status" data-activity-status></small></div></div>';
  root.querySelector("button").onclick=()=>window.TacticalOps.open();
  return true;
 }};
window.apiPost=async (path,payload)=>{
 fixture.calls.push(path);
 if(path==="/dev/fresh/status")return {ok:true,eligible:true,active:false};
 if(path==="/webapp/slots/state"){if(payload?.buildingId!=="abandoned_wallets_vault")throw Error("wrong building"); return {ok:true,canRecover:fixture.slotEligible,segments:[]};}
 if(path==="/webapp/pet-arena/state"){
   const response=await fetch(path+"?status="+fixture.arena,{method:"POST"});
   const data=await response.json().catch(()=>({}));
   if(!response.ok) throw Object.assign(Error("HTTP "+response.status),{status:response.status,data});
   return data;
 }
 if(path==="/webapp/pet-arena/ranking")return fixture.companion?{self:{position:4,you:true}}:{self:null};
 if(path==="/webapp/pets/state")return {ok:true,pets:{activePetId:"pet",pets:{pet:{id:"pet",name:"Ash",level:1,is_active:true}}}};
 if(path==="/webapp/arena/last")return {ok:true,battle_id:"receipt"};
 if(path==="/webapp/arena/replay")return {ok:true,data:{p1:{name:"Ash",hpMax:40},p2:{name:"Foe",hpMax:25},p1_uid:12,p2_uid:2,you_are_p1:true,winner_uid:12,steps:[{who:"player",pHp:40,eHp:0,dmg:25}]}};
 return {ok:true,slots:[]};
};
</script>
<script src="/js/player_identity_art.js"></script><script src="/js/player_appearance.js"></script><script src="/js/faction_identity.js"></script><script src="/js/boot_loaders.js"></script><script src="/js/mypets.js"></script><script src="/js/hub_premium.js"></script>
<script src="/js/home_nav.js"></script><script src="/js/guided_navigation.js"></script>
<script src="/js/map_activity_router.js"></script><script src="/js/dev_fresh.js"></script><script>
const recoveryNode={id:"abandoned_wallets",region:"chain",buildingId:"abandoned_wallets_vault",action:"building_enter",name:"Abandoned Wallets"};
MapActivityRouter.configure({
 getNode:id=>fixture.catalog&&id===recoveryNode.id?recoveryNode:null,
 getRegion:id=>id==="chain"?{unlock:{type:"free"}}:null,
 loadRecoveryCatalog:async()=>{fixture.routes.push("read wheel catalog");fixture.catalog=true;},
 isNodeUnlocked:()=>fixture.wheelAllowed,
 openLocked:()=>route("wheel locked"),
 ensureSlots:()=>window.ensureSlotsLoaded(window.apiPost,Telegram.WebApp,false),
});
</script>
<script>AHBootLoaders.init({apiPost:window.apiPost,tg:Telegram.WebApp});MyPets.init({apiPost:window.apiPost,tg:Telegram.WebApp});</script>
</body></html>`;
const mime = {".js":"application/javascript",".css":"text/css",".webp":"image/webp",".svg":"image/svg+xml"};
const server = createServer((request,response) => {
  const url = new URL(request.url,"http://127.0.0.1");
  if (url.pathname === "/") { response.writeHead(200,{"Content-Type":"text/html"}).end(shell); return; }
  if (url.pathname === "/webapp/pet-arena/state") {
    if (url.searchParams.get("status") === "404") { response.writeHead(404,{"Content-Type":"text/plain"}).end("404: Not Found"); return; }
    response.writeHead(200,{"Content-Type":"application/json"}).end(JSON.stringify({
      ok:true,pets:[{id:"pet",name:"Ash",archetype:"feral",level:1}],passives:[],equippedPetId:"pet",selectedPetId:"pet"
    })); return;
  }
  const path = resolve("." + url.pathname);
  if (!path.startsWith(process.cwd() + "/")) { response.writeHead(403).end(); return; }
  try { const bytes=source(path.slice(process.cwd().length + 1)); response.writeHead(200,{"Content-Type":mime[extname(path)] || "application/octet-stream","Content-Length":bytes.length}).end(bytes); }
  catch { response.writeHead(404).end(); }
});
await new Promise(done => server.listen(0,"127.0.0.1",done));
const url = `http://127.0.0.1:${server.address().port}/`;
let browser;
try {
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
 if(screens)mkdirSync(screens,{recursive:true});
 const cases=[[320,680,"rogue_byte","lunarhowl"],[390,820,"rogue_byte","lunarhowl"],[390,820,"inner_howl","frostborn"],[390,820,"echo_wardens","shardglass"],[390,820,"pack_burners","biohazard"],[390,820,null,"default"],[430,920,"rogue_byte","raider_warlord"],[390,560,"inner_howl","lunarhowl"],[1100,850,"rogue_byte","lunarhowl"]];
 if(!baseline&&staticFrameDir&&existsSync(resolve(staticFrameDir,"static-token_supporter.webp")))cases.push([390,820,"rogue_byte","token_supporter"]);
 const results=[];
 for(const [width,height,faction,skin] of cases){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:requestedDpr,isMobile:width<=430,hasTouch:width<=430,reducedMotion:"reduce"});page.setDefaultTimeout(7000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",route=>{
    const target=route.request().url();
    if(target.startsWith("https://res.cloudinary.com/") && target.includes("/pg_1,f_webp,q_auto,c_limit,w_768/") && target.includes("/token_supporter.webp"))
       return route.fulfill({path:resolve(staticFrameDir,"static-token_supporter.webp"),contentType:"image/webp"});
    return target.startsWith(url)?route.continue():route.abort();
  });
  await page.goto(url+"?dev_fresh=1");
  await page.evaluate(({faction,skin})=>{
   const map={default:"lunarhowl_skin.webp",lunarhowl:"lunarhowl_skin.webp",frostborn:"frostborn_skin.webp",shardglass:"shardglass_skin.webp",biohazard:"biohazard_skin.webp",raider_warlord:"raider_warlord.webp"};
   window.__AH_PROFILE_IDENTITY__.record={nickname:"Howler",level:28,faction,skin:skin==="default"?null:{key:skin,img:skin==="token_supporter"?"https://res.cloudinary.com/dnjwvxinh/image/upload/v1767009222/skins/token_supporter.webp":"/assets/skins/"+map[skin]}};
  },{faction,skin});
  const start=Date.now();
  await page.locator("#ahBottomNav [data-go=hub]").click();
  const hub=page.locator("#hubBack"),scroll=hub.locator("#ahnHubScroll");
  await hub.getByText("Continue operation",{exact:true}).waitFor();
  const objectiveMs=Date.now()-start;
  if(!baseline)await hub.locator("[data-lh-stage][data-art=ready]").waitFor();
  const identityMs=Date.now()-start;
  const metrics=await hub.evaluate(el=>{
    const r=e=>{const a=e?.getBoundingClientRect();return a?{top:a.top,bottom:a.bottom,width:a.width,height:a.height}:null};
    const stage=el.querySelector("[data-lh-stage]"),obj=el.querySelector(".ahn-signal-card"),dock=el.querySelector(".ahn-footer");
    return {stage:r(stage),hero:r(el.querySelector("[data-lh-hero]")),objective:r(obj),cta:r(el.querySelector(".ahs-story-go")),dock:r(dock),scroll:r(el.querySelector("#ahnHubScroll")),overflow:el.querySelector("#ahnHubScroll").scrollWidth>el.querySelector("#ahnHubScroll").clientWidth+1,header:r(el.querySelector(".ahn-header")),name:el.querySelector("[data-ah4-name]").textContent,media:performance.getEntriesByType("resource").filter(x=>/hub_v[234]|skins\/|player_identity/.test(x.name)&&x.name.match(/\.(webp|png|svg)(?:\?|$)/)).map(x=>({file:x.name.split("/").at(-1),bytes:x.encodedBodySize}))};
  });
  assert.equal(metrics.overflow,false);
  if (!baseline) {
    const expected = (width <= 720 && requestedDpr <= 1) || (width <= 360 && requestedDpr <= 2) ? "720" : "941";
    const plates = metrics.media.filter(m=>m.file.includes("frontier_command_chamber_"));
    assert.equal(plates.length,1,"only one plate requested");
    assert.equal(plates[0].file, "frontier_command_chamber_"+expected+".webp");
  }
  if(!baseline){
    assert.equal(metrics.name,"Howler");
    assert.equal(await hub.locator("[data-lh-faction-name]").textContent(),{"rogue_byte":"Rogue Byte","inner_howl":"Inner Howl","echo_wardens":"Echo Wardens","pack_burners":"Pack Burners"}[faction]||"UNBOUND");
    assert(metrics.hero.height>100);
    if(height>=680)assert.ok(metrics.cta.bottom<=metrics.dock.top+1,JSON.stringify(metrics));
  }
  await page.evaluate(async()=>{await Promise.all([...document.querySelectorAll("#hubBack img")].filter(i=>i.getAttribute("src")&&i.complete&&i.naturalWidth).map(i=>i.decode().catch(()=>{})));await document.fonts.ready;});
  if(screens)await page.screenshot({path:`${screens}/${baseline?"before":"after"}-${width}x${height}-${faction||"unbound"}-${skin}.png`});
  results.push({width,height,faction,skin,elapsedMs:Date.now()-start,objectiveMs,identityMs,...metrics});
  if(!baseline&&width===390&&height===820&&faction==="rogue_byte"){
    await page.evaluate(()=>{window.__ahAlphaAccountSession={};window.dispatchEvent(new Event("ah:session-state-changed"));});
    await hub.locator("[data-lh-hero]").waitFor({state:"hidden"});
    assert.equal(await hub.locator("[data-ah4-name]").textContent(),"Syncing identity…");
    await page.evaluate(()=>{window.__AH_PROFILE_IDENTITY__={session:window.__ahAlphaAccountSession,telegramUser:12,record:{nickname:"Other account",level:2,faction:"inner_howl",skin:{key:"frostborn",img:"/assets/skins/frostborn_skin.webp"}}};window.dispatchEvent(new Event("ah:profile-updated"));});
    await hub.locator("[data-lh-stage][data-art=ready]").waitFor();assert.equal(await hub.locator("[data-ah4-name]").textContent(),"Other account");
    assert.match(await hub.locator("[data-lh-hero]").getAttribute("src"),/frostborn/);
    await page.evaluate(()=>{fixture.signal="fresh";HomeNav.openHub();});
    await hub.getByText("First Signal",{exact:true}).waitFor();assert.ok(await hub.getByRole("button",{name:"Open First Signal"}).isVisible());
    await page.evaluate(()=>{fixture.signal="ready";HomeNav.openHub();});
    await hub.getByText("Enter Red Static",{exact:true}).waitFor();
    assert.match(await hub.locator(".ah4-objective-action").textContent(),/Continue to Blood-Moon/);
    await hub.locator(".ah4-alternatives").click();assert.ok(await hub.getByText("Other confirmed objective",{exact:true}).isVisible());
    await hub.locator(".lh-secondary [data-hub-open-systems]").click();assert.ok(await hub.locator("#hubSystemsDrawer").isVisible());await page.keyboard.press("Escape");
    await hub.locator(".lh-secondary [data-hub-scroll-pack]").click();assert.ok(await hub.locator("#lhMoreActivities").evaluate(e=>e.open));
    await hub.locator(".lh-primary [data-hub-nav=hub]").click();assert.equal(await scroll.evaluate(e=>e.scrollTop),0);

  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log(JSON.stringify({baseline,results},null,2));
}finally{if(browser)await browser.close();await new Promise(done=>server.close(done));}
