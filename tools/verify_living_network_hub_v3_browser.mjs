/** Actual Hub markup, router and Arena modules, with isolated read/write transport fixtures. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve, extname } from "node:path";
import { chromium } from "playwright";

const baseline = process.argv.includes("--baseline");
const screens = process.env.HUB_SCREENSHOTS;
const release = "812df80da0465c521dc2d1bb43f4ffe07e685ac6";
const source = path => baseline && /^(index.html|css\/hub_premium.css|js\/(arena|hub_premium|home_nav|guided_navigation|boot_loaders|mypets)\.js)$/.test(path)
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
window.fixture={ signal:"active", arena:404, routes:[], calls:[] };
const route=id=>{fixture.routes.push(id); return true;};
for(const [name,id] of Object.entries({TacticalOps:"tactical",Fortress:"moonlab",Forge:"forge",Inventory:"inventory",Campaign:"campaign",Shop:"shop",Adopt:"adopt",Oracle:"oracle",Howlboard:"howlboard",Siege:"siege",Quests:"quests",Missions:"missions",Mailbox:"mailbox",Referrals:"referrals",WhatsNew:"whatsnew",Support:"support",BloodMoon:"bloodmoon"}))window[name]={init(){},open:()=>route(id)};
window.Factions={getMyFactionKey:()=>"test"};window.FactionHQ={open:()=>route("factions")};
window.PackComms={openFromLauncher:()=>route("comms")};window.openFaqModal=()=>route("faq");
window.FieldRecord={openSelf:()=>route("profile")};window.ShareCard={open:()=>route("share")};window.promptInstallPWA=()=>route("install");
window.openMap=()=>route("map");window.ensureBloodMoonLoaded=async()=>true;
window.StoryDelivery={gatherInputs:()=>({firstSignal:{eligible:false},campaign:{eligible:false}}),
 async refreshReturn(){const root=document.getElementById("hubStoryRoot");
  const known={active:["Continue operation","Return to your active Tactical Ops attempt.","Resume operation"],fresh:["First Signal","Pick up the first transmission.","Open First Signal"],ready:["Your next move","Choose a mission at the War Table.","Open Tactical Ops"]};
  const [title,detail,button]=known[fixture.signal];
  root.innerHTML='<div class="ahs-story-card"><div class="ahs-story-pad"><div class="ahs-story-situation">'+title+'</div><div class="ahs-story-next">'+detail+'</div><button class="ahs-story-go" type="button">'+button+'</button></div></div>';
  root.querySelector("button").onclick=()=>window.TacticalOps.open();
  return true;
 }};
window.apiPost=async (path)=>{
 fixture.calls.push(path);
 if(path==="/webapp/pet-arena/state"){
   const response=await fetch(path+"?status="+fixture.arena,{method:"POST"});
   const data=await response.json().catch(()=>({}));
   if(!response.ok) throw Object.assign(Error("HTTP "+response.status),{status:response.status,data});
   return data;
 }
 if(path==="/webapp/pets/state")return {ok:true,pets:{activePetId:"pet",pets:{pet:{id:"pet",name:"Ash",level:1,is_active:true}}}};
 if(path==="/webapp/arena/last")return {ok:true,battle_id:"receipt"};
 if(path==="/webapp/arena/replay")return {ok:true,data:{p1:{name:"Ash",hpMax:40},p2:{name:"Foe",hpMax:25},p1_uid:12,p2_uid:2,you_are_p1:true,winner_uid:12,steps:[{who:"player",pHp:40,eHp:0,dmg:25}]}};
 return {ok:true,slots:[]};
};
</script>
<script src="/js/boot_loaders.js"></script><script src="/js/mypets.js"></script><script src="/js/hub_premium.js"></script>
<script src="/js/home_nav.js"></script><script src="/js/guided_navigation.js"></script>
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
  try { const bytes=source(path.slice(process.cwd().length + 1)); response.writeHead(200,{"Content-Type":mime[extname(path)] || "application/octet-stream"}).end(bytes); }
  catch { response.writeHead(404).end(); }
});
await new Promise(done => server.listen(0,"127.0.0.1",done));
const url = `http://127.0.0.1:${server.address().port}/`;
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
  if(screens) mkdirSync(screens,{recursive:true});
  for (const width of [320,360,390,430,1280]) {
    const page=await browser.newPage({viewport:{width,height:width < 400 ? 740 : 844},isMobile:width<500,hasTouch:width<500,reducedMotion:"reduce"});
    page.setDefaultTimeout(9000);
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    const images=new Map();
    page.on("response",r=>{const p=new URL(r.url()).pathname;if(p.includes("/hub_v")&&p.endsWith(".webp"))images.set(p,Number(r.headers()["content-length"]||0));});
    await page.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
    await page.goto(url);
    const hub=page.locator("#hubBack");
    const drawer=page.locator("#hubSystemsDrawer");
    const header=page.locator(".ahn-header");
    const footer=page.locator(".ahn-footer");
    await page.locator("[data-go=hub]").click();
    await hub.locator("[data-hub-nav=hub]").waitFor();
    await page.getByText("Continue operation",{exact:true}).waitFor();
    if (!baseline) {
      const artwork = hub.locator(".ahn-command-deploy .ahn-node > img");
      assert.equal(await artwork.count(),3);
      const banners=await artwork.evaluateAll(async imgs=>Promise.all(imgs.map(async img=>{
        await img.decode();
        const box=img.getBoundingClientRect();
        return {file:new URL(img.currentSrc).pathname.split("/").at(-1),pixels:img.naturalWidth,w:box.width,h:box.height};
      })));
      assert.deepEqual(banners.map(b=>[b.file,b.pixels]),[["tactical-ops-banner.webp",1200],["moonlab-banner.webp",960],["pet-arena-banner.webp",960]]);
      assert.ok(banners.every(b=>b.w>=100&&b.h>=70),JSON.stringify(banners));
      assert.ok(banners.every(b=>images.has("/assets/images/hub_v3/"+b.file)));
      const core=hub.locator(".ahn-command-core");
      await core.locator("img").evaluate(img=>img.decode());
      const layers=locator=>locator.evaluate(el=>[...el.querySelectorAll(".ahn-command-core-ring,.ahn-command-core-orbit,.ahn-command-core-light")].map(x=>getComputedStyle(x).animationName));
      assert.deepEqual(await layers(core),["none","none","none"],"Reduced motion leaves the core statically visible");
      if (width===390) {
        await page.emulateMedia({reducedMotion:"no-preference"});
        const ring=core.locator(".ahn-command-core-ring");
        const rotation=await ring.evaluate(el=>getComputedStyle(el).transform);
        await page.waitForFunction(from=>getComputedStyle(document.querySelector(".ahn-command-core-ring")).transform!==from,rotation);
        assert.deepEqual(await layers(core),["ahnCommandGlow","ahnOrbit","ahnOrbit"]);
        const links=hub.locator(".ahn-command-links-energy");
        assert.equal(await links.evaluate(el=>getComputedStyle(el).animationName),"ahnCommandGlow");
        await page.evaluate(()=>document.documentElement.classList.add("ah-perf-lite"));
        assert.deepEqual(await layers(core),["none","ahnOrbit","none"],"Low-cost Telegram mode keeps only the mechanical orbit");
        assert.equal(await links.evaluate(el=>getComputedStyle(el).animationName),"none");
        await page.evaluate(()=>document.documentElement.classList.remove("ah-perf-lite"));
        if (process.env.HUB_MOTION_FRAMES) {
          const frames=process.env.HUB_MOTION_FRAMES;
          mkdirSync(frames,{recursive:true});
          for(let frame=0;frame<72;frame++) {
            await page.screenshot({path:`${frames}/${String(frame).padStart(3,"0")}.png`});
            await page.waitForTimeout(36);
          }
        }
        await page.emulateMedia({reducedMotion:"reduce"});
        assert.deepEqual(await layers(core),["none","none","none"]);
      }
    }
    if(screens) {
      await page.evaluate(() => Promise.race([Promise.all([...document.querySelectorAll("#ahnHubScroll img")].filter(x=>x.getBoundingClientRect().bottom <= innerHeight).map(x=>x.decode().catch(()=>{}))),new Promise(done=>setTimeout(done,700))]));
      await page.screenshot({path:`${screens}/${baseline?"before":"after"}-hub-${width}.png`});
    }
    if (width===390) console.log("390px first Hub render (loopback):",JSON.stringify(await page.evaluate(()=>{
      const hubArt=performance.getEntriesByType("resource").filter(x=>/\/(hub_v[23]\/[^/]+|map\/v2\/[^/]+)\.webp$/.test(x.name));
      return {count:hubArt.length,bytes:hubArt.reduce((sum,x)=>sum+x.encodedBodySize,0),slowestRequestMs:Math.round(Math.max(0,...hubArt.map(x=>x.duration)))};
    })));
    if (baseline) {
      await page.locator(".ahn-footer [data-hub-open-systems]").click();
      await page.getByRole("button",{name:"Close All Systems"}).waitFor();
      if(screens) await page.screenshot({path:`${screens}/before-directory-${width}.png`});
      await page.close(); continue;
    }

    assert.equal(await hub.locator(".ahn-node").count(),6);
    assert.deepEqual(await hub.locator(".ahn-node").evaluateAll(ns=>ns.map(n=>(n.querySelector(".ahn-node-label strong") ?? n.querySelector(".ahn-node-label"))?.textContent)),["Tactical Ops","MoonLab","Pet Arena","Pets","Forge","Inventory"]);
    assert.equal(await hub.locator("#ahnPetArenaReason").textContent(),"Duel or train your companion");
    assert.equal(await hub.getByRole("button",{name:"Open Tactical Arena",exact:true}).count(),1);
    const layout=await page.evaluate(() => {
      const footer=document.querySelector(".ahn-footer").getBoundingClientRect();
      const body=document.getElementById("ahnHubScroll");
      return {horizontal:body.scrollWidth-body.clientWidth, bottom:body.getBoundingClientRect().bottom, footer:footer.top,
        touches:[...document.querySelectorAll(".ahn-node,.ahn-arena-shortcut,.ahn-directory-trigger,.ahn-footer button")].map(n=>{
          const r=n.getBoundingClientRect();return {h:r.height,w:r.width,left:r.left,right:r.right};
        })};
    });
    assert.ok(layout.horizontal<=1 && layout.bottom<=layout.footer,JSON.stringify(layout));
    assert.ok(layout.touches.every(b=>b.h>=44 && b.w>=44 && b.left>=0 && b.right<=width+1),JSON.stringify(layout));
    const directory=hub.locator(".ahn-directory-trigger");
    await directory.click();
    await drawer.getByRole("button",{name:"Close All Systems"}).waitFor();
    assert.equal(await drawer.locator(".ah-system-section-title").allTextContents().then(x=>x.slice(0,6).join("|")),"Combat|Progression|World & Intel|Pack|Identity|Services");
    assert.equal(await hub.locator("#ahnHubScroll").evaluate(el=>el.hasAttribute("inert")),true);
    if(screens) {
      await page.evaluate(() => Promise.race([Promise.all([...document.querySelectorAll("#hubSystemsDrawer img")].filter(x=>x.getBoundingClientRect().bottom <= innerHeight).map(x=>x.decode().catch(()=>{}))),new Promise(done=>setTimeout(done,700))]));
      await page.screenshot({path:`${screens}/after-directory-${width}.png`});
    }
    await page.evaluate(()=>window.pressTelegramBack());
    await drawer.waitFor({state:"hidden"});
    assert.ok(await directory.evaluate(button=>document.activeElement===button));
    await footer.locator("[data-hub-open-pack]").click();
    const comms=drawer.getByRole("button",{name:"Pack Comms",exact:true});
    assert.ok(await comms.evaluate(el=>document.activeElement===el));
    await comms.click();
    assert.equal(await page.evaluate(()=>fixture.routes.at(-1)),"comms");
    await page.locator("[data-go=hub]").click();
    await page.evaluate(()=>{fixture.signal="fresh";window.StoryDelivery.refreshReturn();});
    await page.getByRole("button",{name:"Open First Signal",exact:true}).waitFor();
    assert.ok(await page.getByRole("button",{name:"Resume operation",exact:true}).count()===0);
    await page.evaluate(()=>{fixture.signal="ready";window.StoryDelivery.refreshReturn();});
    await page.getByText("Your next move",{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>GuidedNavigation.start("shop")),true);
    assert.equal(await page.evaluate(()=>GuidedNavigation.state().shop.step),"directory");
    await directory.click();
    await page.waitForFunction(()=>GuidedNavigation.state().shop.step==="shop");
    await page.evaluate(()=>GuidedNavigation.dismiss("shop"));
    await drawer.getByRole("button",{name:"Campaign",exact:true}).click();
    assert.equal(await page.evaluate(()=>fixture.routes.at(-1)),"campaign");

    await page.locator("[data-go=hub]").click();
    await hub.locator(".ahn-node--ops").click();
    assert.equal(await page.evaluate(()=>fixture.routes.at(-1)),"tactical");
    await page.locator("[data-go=hub]").click();
    await hub.getByRole("button",{name:"Open Pet Arena",exact:true}).click();
    const arena=page.getByRole("dialog",{name:"Pet Arena"});
    await arena.getByText("Pet Arena is currently unavailable",{exact:false}).waitFor();
    assert.ok(await hub.isHidden());
    const scrollPanel=arena.locator("[data-pa-scroll]");
    if(screens && width===390) await page.screenshot({path:`${screens}/after-arena-404-390.png`});
    assert.ok(await arena.locator("[data-pa-queue],[data-pa-upgrade],[data-pa-pet],[data-pa-equip]").count()===0);
    await arena.getByRole("button",{name:"Try again",exact:true}).click();
    await arena.getByText("Pet Arena is currently unavailable",{exact:false}).waitFor();
    await arena.getByRole("button",{name:"Watch last duel"}).click();
    await arena.getByRole("button",{name:"Skip to result"}).click();
    assert.match(await scrollPanel.textContent(),/Victory/);
    await page.evaluate(()=>window.pressTelegramBack());
    await hub.waitFor();
    assert.ok(await arena.isHidden());
    assert.deepEqual(await page.evaluate(()=>AH_NAV.stack),["hubBack"]);
    await hub.getByRole("button",{name:"Open Pet Arena",exact:true}).click();
    await arena.getByText("Pet Arena is currently unavailable",{exact:false}).waitFor();
    await page.evaluate(()=>{fixture.arena=200;});
    await arena.getByRole("button",{name:"Try again",exact:true}).click();
    await arena.getByRole("combobox",{name:"Owned companions"}).waitFor();
    await page.keyboard.press("Escape");
    await hub.waitFor();

    if(width===390) {
      // One entry per concrete system, in addition to the promoted tiles. Distinct
      // routes are observed at the actual router boundary, not simulated screens.
      for (const [selector,destination] of Object.entries({
        '[data-action="tactical_ops"]':"tactical",'[data-action="moonlab"]':"moonlab",
        '[data-action="missions"]':"missions",'[data-hub-route="bloodmoon"]':"bloodmoon",'[data-hub-route="siege"]':"siege",
        '[data-action="forge"]':"forge",'[data-hub-route="inventory"]':"inventory",'[data-action="quests"]':"quests",
        '[data-action="shop"]':"shop",'[data-action="adopt"]':"adopt",'[data-hub-route="map"]':"map",
        '[data-hub-route="oracle"]':"oracle",'[data-action="whatsnew"]':"whatsnew",'[data-action="howlboard"]':"howlboard",
        '[data-hub-route="factions"]':"factions",'[data-action="referrals"]':"referrals",'[data-action="profile"]':"profile",
        '[data-action="share"]':"share",'[data-action="mailbox"]':"mailbox",'[data-action="faq"]':"faq",'[data-action="support"]':"support",
      })) {
        if (await hub.isHidden()) await page.locator("[data-go=hub]").click();
        if (await drawer.isHidden()) await directory.click();
        const count=await page.evaluate(()=>fixture.routes.length);
        await drawer.locator(selector).click();
        await page.waitForFunction(({count,destination})=>fixture.routes.length===count+1&&fixture.routes.at(-1)===destination,{count,destination}).catch(async error=>{throw new Error(destination + ": " + JSON.stringify(await page.evaluate(()=>fixture.routes)), {cause:error});});
      }
      await page.locator("[data-go=hub]").click();
      assert.equal(await drawer.locator("[data-start-link-route][data-start-link-action=copy]").count(),3);
      await hub.getByRole("button",{name:"Open Pets",exact:true}).click();
      const pets=page.locator("#mypetsModal");
      await pets.getByText("Ash",{exact:true}).waitFor();
      await pets.locator("[data-pets-arena]").click();
      await arena.getByRole("button",{name:"Back to My Pets"}).waitFor();
      await page.keyboard.press("Escape");
      await pets.waitFor();
      await page.evaluate(()=>MyPets.close());
      await page.evaluate(()=>Arena.open({tab:"passives",onReturn:()=>fixture.routes.push("return-war-table")}));
      await arena.getByRole("button",{name:"Back to War Table"}).waitFor();
      await page.evaluate(()=>window.pressTelegramBack());
      await arena.waitFor({state:"hidden"});
      assert.equal(await page.evaluate(()=>fixture.routes.at(-1)),"return-war-table");
      assert.equal(await page.evaluate(()=>document.body.style.overflow),"");
      await page.locator("[data-go=hub]").click();
      await page.evaluate(()=>{
        const d=document.documentElement;
        d.style.setProperty("--ah-safe-top","51px");d.style.setProperty("--ah-safe-bottom","23px");
      });
      assert.ok(await header.evaluate(el=>parseFloat(getComputedStyle(el).paddingTop)>=51));
      assert.ok(await footer.evaluate(el=>parseFloat(getComputedStyle(el).paddingBottom)>=23));
      await page.evaluate(()=>document.querySelector(".ahn-node--ops img").src="/missing-test-art.webp");
      assert.ok(await hub.locator(".ahn-node--ops").isEnabled());
    }
    assert.deepEqual(errors,[]);
    console.log(`PASS ${width}px, ${images.size} existing/new local image URLs observed`);
    await page.close();
  }
}finally{await browser?.close();await new Promise(done=>server.close(done));}
