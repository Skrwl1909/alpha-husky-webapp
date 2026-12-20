/** Actual Hub markup, router and Arena modules, with isolated read/write transport fixtures. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve, extname } from "node:path";
import { chromium } from "playwright";

const baseline = process.argv.includes("--baseline");
const screens = process.env.HUB_SCREENSHOTS;
const release = "b08231c9b466bb4c5e399ed08e10e73d9da573b1";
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
<script src="/js/boot_loaders.js"></script><script src="/js/mypets.js"></script><script src="/js/hub_premium.js"></script>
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
  const widthCases = [320,390,412,430];
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
  if (screens) mkdirSync(screens,{recursive:true});
  for (const width of widthCases) {
    const height = width===412 ? 1176 : width<=360 ? 680 : 820;
    const page = await browser.newPage({ viewport:{width,height}, isMobile:width<=430,hasTouch:width<=430,reducedMotion:"reduce" });
    page.setDefaultTimeout(5500);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.route("**/*",route=>route.request().url().startsWith(url)?route.continue():route.abort());
    await page.goto(url+"?dev_fresh=1");
    const hub = page.locator("#hubBack");
    const scroll = hub.locator("#ahnHubScroll");
    if(width===320) await page.evaluate(()=>{
      const h=document.querySelector("#hubBack");
      h.style.setProperty("--ah-safe-top","28px"); h.style.setProperty("--ah-safe-bottom","25px");
      window.__PROFILE__.nickname="ExtremelyLongUnbrokenCallsign000000000000077";
    });
    await page.locator("[data-go=hub]").click();
    await page.getByText("Continue operation",{exact:true}).waitFor();
    const fit = await hub.evaluate(el=>{
      const box = el.getBoundingClientRect();
      const widgets = [...el.querySelectorAll(".ahn-command-network button,.ahn-header button,.ah4-brief button,.ahn-footer button")].filter(x=>x.getClientRects().length);
      return {side:widgets.filter(x=>{const r=x.getBoundingClientRect();return r.left<box.left-1||r.right>box.right+1;}).map(x=>x.textContent.trim()),scroll:el.querySelector("#ahnHubScroll").scrollWidth,client:el.querySelector("#ahnHubScroll").clientWidth,small:widgets.filter(x=>x.getBoundingClientRect().height<44||x.getBoundingClientRect().width<44).map(x=>x.textContent.trim())};
    });
    assert.deepEqual(fit.side,[]);assert.ok(fit.scroll<=fit.client+1,JSON.stringify(fit));
    if (!baseline) {
      const old=source("index.html").toString();
      const legacy=execFileSync("git",["show",`${release}:index.html`]).toString();
      const dest = text => new Set([...text.slice(text.indexOf('<div id="hubBack"'),text.indexOf("<!-- ✅ Character Sheet")).matchAll(/data-(action|hub-route|reward-guide-open|start-link-route)(?:="([^"]+)")?/g)].map(m=>m[1]+":"+m[2]));
      assert.deepEqual([...dest(legacy)].filter(key=>!dest(old).has(key)),[],"No previously exposed route removed");
    }
    if(!baseline) {
      assert.deepEqual(fit.small,[],JSON.stringify(fit));
      await hub.getByText("Your rank #4",{exact:true}).waitFor();
      assert.equal(await hub.locator("[data-ah4-level]").textContent(),"Level 28");
      assert.equal(await hub.locator("[data-ah4-phase]").textContent(),"RISING");
      assert.equal(await hub.locator("[data-ah4-xp]").textContent(),"182 / 220 XP");
      assert.match(await hub.locator("[data-ah4-defense]").textContent(),/2 unread defense reports/);
      assert.ok(await hub.locator(".ah4-activity").isVisible());
      const flagship = await hub.getByRole("button",{name:"Open Tactical Ops",exact:true}).first().boundingBox();
      assert.ok(flagship.y + flagship.height < height - 48,"Both flagship cards reach the first screen");
      assert.ok(await hub.locator("[data-ah4-notifications]").isVisible());
      await page.evaluate(()=>document.documentElement.classList.add("ah-perf-lite"));
      assert.equal(await hub.locator(".ah4-flagship").first().evaluate(e=>getComputedStyle(e).animationName),"none");
    }
    await page.evaluate(async()=> {
      await Promise.all([...document.querySelectorAll("#ahnHubScroll img")].filter(i=>!i.loading||i.loading!=="lazy").map(i=>i.decode()));
      await document.fonts.ready;
    });
    if (screens && process.env.HUB_CONTRAST_SAMPLE && [320,390,430].includes(width)) {
      const inks = ".ah4-identity strong,.ah4-identity small,.ah4-moon strong,.ah4-moon small,.ahn-node--arena .ah4-flag-copy strong,.ahn-node--arena .ah4-flag-copy span,.ahn-node--arena .ah4-flag-copy small,.ahn-node--arena .ah4-flag-copy em";
      const rects = await hub.evaluate((root, inks) => [...root.querySelectorAll(inks)].filter(el=>el.getClientRects().length).flatMap(el => {
        const clip = el.getBoundingClientRect();
        const color = getComputedStyle(el).color;
        return [...el.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim()).flatMap(node=>{
          const range=document.createRange();
          range.selectNodeContents(node);
          return [...range.getClientRects()].map(box=>({
            text:node.textContent.trim(),color,
            x:Math.max(box.left,clip.left),y:Math.max(box.top,clip.top),
            right:Math.min(box.right,clip.right),bottom:Math.min(box.bottom,clip.bottom)
          })).filter(box=>box.right>box.x && box.bottom>box.y);
        });
      }), inks);
      const style = await page.addStyleTag({content: inks + "{-webkit-text-fill-color:transparent!important;text-shadow:none!important}"});
      await page.screenshot({path:`${screens}/contrast-bg-${width}.png`});
      await style.evaluate(el=>el.remove());
      console.log("CONTRAST_BOXES",JSON.stringify({width,rects}));
    }
    if(screens) await page.screenshot({path:`${screens}/${baseline?"before":"after"}-${width}.png`});
    if([320,390,430].includes(width)) {
      const media=await page.evaluate(()=>performance.getEntriesByType("resource").filter(x=>/\/hub_v[234]\/.+\.webp/.test(x.name)).map(x=>({file:x.name.split("/").at(-1),bytes:x.encodedBodySize})));
      const total=media.reduce((s,x)=>s+x.bytes,0);
      if(!baseline) {
        assert.ok(total>0&&total<=494364,"Do not exceed the accepted V4 art budget");
        for(const file of ["ops-command-room.webp","tactical-arena-tile.webp","moon-tower-tile.webp","objective-signal.webp","pet-arena-rivalry.webp","howler-command-header.webp"])
          assert.ok(media.some(x=>x.file===file&&x.bytes>0),file);
      }
      console.log(`${width}px initial Hub artwork`,JSON.stringify({files:media,total}));
    }
    if(!baseline && width===320) {
      await page.evaluate(()=>{fixture.phase="full";window.dispatchEvent(new CustomEvent("ah:lunar-state-changed"));});
      await hub.getByText("FULL BLOOD MOON",{exact:true}).waitFor();
      if(screens) await page.screenshot({path:`${screens}/full-moon-320.png`});
      await page.evaluate(()=>{fixture.phase="rising";window.dispatchEvent(new CustomEvent("ah:lunar-state-changed"));});

      await hub.locator("[data-pack-signal-status]").evaluate(e=>{e.hidden=false;});
      await hub.locator("[data-ah4-live]").waitFor();
      const activity=await hub.locator(".ah4-activity").evaluate(el=>{
        const buttons=[...el.querySelectorAll("button:not([hidden])")];
        return {h:el.getBoundingClientRect().height,touch:buttons.map(x=>[x.offsetHeight,x.offsetWidth,x.scrollWidth])};
      });
      assert.equal(activity.touch.length,3);
      assert.ok(activity.h<=74,JSON.stringify(activity));
      assert.ok(activity.touch.every(([h,w,sw])=>h>=44&&w>=44&&sw<=w+1),JSON.stringify(activity));
      if(screens) await page.screenshot({path:`${screens}/three-signals-320.png`});
    }
    if(!baseline && width===412) {
      await page.evaluate(()=>{fixture.signal="ready";fixture.daily=false;fixture.defense=0;HomeNav.openHub();});
      await hub.getByText("Enter Red Static",{exact:true}).waitFor();
      assert.equal(await hub.locator(".ah4-activity").isVisible(),false);
      assert.equal(await hub.locator("[data-activity-status]").isVisible(),false);
      if(screens) await page.screenshot({path:`${screens}/returning-412.png`});
    }
    if(!baseline && width===390) {
      const routeSet = async (control,id) => {
        await page.evaluate(()=>fixture.routes=[]);
        await control.click();
        await page.waitForFunction(id=>fixture.routes.includes(id),id);
        if(!await hub.isVisible()) await page.locator("[data-go=hub]").click();
      };
      const mailEntry=hub.locator(".ah4-tools [data-action=mailbox]");
      assert.equal(await mailEntry.locator(".ah4-mail-label").innerText(),"Mailbox");
      assert((await mailEntry.boundingBox()).width>=44);
      await routeSet(mailEntry,"mailbox");
      const recognition=hub.locator("[data-ah4-recognition]");
      await page.evaluate(()=>{fixture.recognition=1;window.dispatchEvent(new Event("ah:mailbox-attention-changed"));});
      await recognition.waitFor();
      await routeSet(recognition,"mailbox");
      await page.evaluate(()=>{fixture.recognition=0;window.dispatchEvent(new Event("ah:mailbox-attention-changed"));});
      await recognition.waitFor({state:"hidden"});
      await routeSet(hub.locator(".ah4-tools [data-action=quests]"),"quests");
      await routeSet(hub.locator(".ah4-brief [data-action=profile]"),"profile");
      await routeSet(hub.locator(".ah4-moon"),"bloodmoon");
      const network=hub.locator("#ahnNetworkStage");
      await routeSet(network.locator('[data-action=tactical_ops]'),"tactical");
      await routeSet(network.locator('[data-action=moonlab]'),"moonlab");
      await routeSet(network.locator('[data-action=tactical_arena]'),"tacticalArena");
      await routeSet(network.locator('[data-hub-route=map]'),"map");
      await routeSet(network.locator('[data-action=adopt]'),"adopt");
      await routeSet(network.locator('[data-action=forge]'),"forge");
      await routeSet(network.locator('[data-hub-route=inventory]'),"inventory");
      await routeSet(network.locator('[data-action=shop]'),"shop");
      const wheel=network.locator('[data-hub-route=recovery]');
      await wheel.click();
      const terminal=page.locator("#recoveryTerminalBack");
      await terminal.getByText("RECOVERY WHEEL",{exact:true}).waitFor();
      await page.waitForFunction(()=>fixture.calls.includes("/webapp/slots/state"));
      assert.ok(await terminal.locator("#rwSpin").isDisabled(),"server ineligibility still disables the wheel");
      assert.equal(await hub.isVisible(),false);
      assert.equal(await page.evaluate(()=>fixture.routes.filter(x=>x==="read wheel catalog").length),1);
      assert.ok(!(await page.evaluate(()=>fixture.calls.some(x=>/slots\/(spin|redeem)/.test(x)))),"Opening wheel never writes");
      await terminal.getByRole("button",{name:"Close",exact:true}).click();
      await page.locator("#ahDevFreshRoot").waitFor({state:"visible"});
      await page.locator("[data-go=hub]").click();
      assert.equal(await page.locator("#ahDevFreshRoot").isVisible(),false);
      await page.evaluate(()=>{fixture.wheelAllowed=false;fixture.calls=[];});
      await routeSet(wheel,"wheel locked");
      assert.equal(await terminal.isVisible(),false);
      assert.ok(!(await page.evaluate(()=>fixture.calls.includes("/webapp/slots/state"))),"region lock prevents even an eligibility read");
      await page.evaluate(()=>{fixture.wheelAllowed=true;fixture.slotEligible=true;});
      await wheel.click();
      await terminal.getByText("RECOVERY WHEEL",{exact:true}).waitFor();
      await page.waitForFunction(()=>!document.querySelector("#rwSpin").disabled);
      if(screens) await page.screenshot({path:`${screens}/wheel-390.png`});
      await terminal.getByRole("button",{name:"Close",exact:true}).click();
      await page.locator("[data-go=hub]").click();

      await routeSet(network.locator('[data-hub-route=pack_comms]'),"comms");
      await hub.locator(".ahn-footer [data-hub-scroll-pack]").click();
      assert.equal(await page.evaluate(()=>document.activeElement.id),"ah4Strengthen");
      const footerHub = hub.locator(".ahn-footer [data-hub-nav=hub]");
      await footerHub.click();
      assert.equal(await scroll.evaluate(e=>e.scrollTop),0);
      await network.locator("[data-hub-open-systems]").click();
      assert.ok(await hub.locator("#hubSystemsDrawer").isVisible());
      assert.ok(await scroll.evaluate(e=>e.inert));
      await page.keyboard.press("Escape");
      assert.equal(await hub.locator("#hubSystemsDrawer").getAttribute("aria-hidden"),"true");
      await hub.locator(".ahn-footer [data-action=arena]").click();
      await page.waitForFunction(()=>fixture.calls.includes("/webapp/pet-arena/state"));
      assert.ok(!await page.evaluate(()=>fixture.calls.some(x=>/challenge|enqueue|play|\/start/.test(x)&&!x.endsWith("/replay"))));
      await page.evaluate(()=>Arena.close());
      await hub.waitFor();
      await page.evaluate(()=>{
        fixture.signal="ready"; fixture.daily=false; fixture.defense=0; fixture.stats=false; fixture.phase=null; fixture.companion=false;
        HomeNav.openHub();
        window.dispatchEvent(new Event("ah:mailbox-attention-changed"));
      });
      await page.getByText("Enter Red Static",{exact:true}).waitFor();
      const status=hub.locator("[data-activity-status]");
      assert.equal(await status.isVisible(),false);
      await status.evaluate(el=>el.textContent="Opening objective…");
      assert.ok(await status.isVisible());
      await status.evaluate(el=>el.textContent="");
      assert.equal(await hub.locator(".ah4-activity").isVisible(),false);
      assert.equal(await hub.locator("[data-ah4-xp]").isVisible(),false);
      assert.equal(await hub.locator("[data-ah4-phase]").textContent(),"Open Tower");
      assert.equal(await hub.locator("#ahnPetArenaReason").textContent(),"Companion duels");
      assert.equal(await hub.getByText("Other confirmed objective",{exact:true}).isVisible(),false);
      await hub.getByRole("button",{name:"Other activities"}).click();
      assert.equal(await hub.getByText("Other confirmed objective",{exact:true}).isVisible(),true);
      await hub.getByRole("button",{name:"Hide other activities"}).click();
      if(screens) await page.screenshot({path:`${screens}/returning-390.png`});
      await page.evaluate(()=>{fixture.signal="fresh";HomeNav.openHub();});
      await hub.getByText("First Signal",{exact:true}).waitFor();
      if(screens) await page.screenshot({path:`${screens}/onboarding-390.png`});
      await scroll.evaluate(e=>{e.scrollTop=e.scrollHeight;});
      await page.locator(".ah4-services").getByText("All Systems",{exact:true}).waitFor();
      await page.evaluate(()=>Promise.all([...document.querySelectorAll(".ah4-grid img")].map(i=>i.decode().catch(()=>{}))));
      if(screens) await page.screenshot({path:`${screens}/pack-390.png`});
      await page.route("**/pet-arena-rivalry.webp",route=>route.abort());
      await page.route("**/howler-command-header.webp",route=>route.abort());
      await page.reload();
      await page.locator("[data-go=hub]").click();
      const fallback=hub.getByRole("button",{name:"Open Pet Arena",exact:true}).first();
      await fallback.waitFor();
      assert.equal(await fallback.evaluate(el=>el.querySelector("img").naturalWidth),0);
      assert.ok(await fallback.isEnabled());
      assert.ok(await hub.locator(".ah4-identity").isEnabled());
      assert.ok(await hub.getByText("Howler",{exact:true}).isVisible());
    }
    assert.deepEqual(errors,[]);
    console.log(`${baseline?"V3":"V4"} ${width}px fit, objective and controls PASS`);
    await page.close();
  }
} finally {
  if(browser)await browser.close();
  await new Promise(done=>server.close(done));
}
