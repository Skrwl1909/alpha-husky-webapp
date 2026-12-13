/** Real versioned Mini App modules with signed local QA only; no remote API/send. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve, sep, extname } from "node:path";
import { chromium } from "playwright";
const root=process.cwd();
const target=JSON.parse(await readFile(process.env.PACK_SIGNAL_QA));
assert.match(target.url,/^http:\/\/127\.0\.0\.1:\d+$/);
const served=[];
const engagement=process.env.PACK_SIGNAL_ENGAGEMENT_QA==="1";
const combined=process.env.PACK_SIGNAL_COMBINED_QA==="1";
const ownerTicket=process.env.PACK_SIGNAL_OWNER_QA==="1";
const gameHTML=await readFile(resolve(root,"index.html"),"utf8");
const waitingTile=gameHTML.match(/<button[^>]+class="ahn-node ahn-node--arena"[^>]*>[\s\S]*?<\/button>/)?.[0];
const tacticalTile=gameHTML.match(/<button[^>]+class="ahn-arena-shortcut"[^>]*>[\s\S]*?<\/button>/)?.[0];
const character=gameHTML.match(/<div id="charBack"[\s\S]*?(?=\n<!--[^\n]*[Ss]hare)/)?.[0];
assert.ok(waitingTile&&waitingTile.includes("data-pack-signal-status"));
assert.ok(character&&character.includes('aria-label="Character"'));
const preferencesMarkup=gameHTML.match(/<div class="ahn-arena-alerts" data-pack-signal hidden>[\s\S]*?<\/details>\s*<\/div>/)?.[0];
assert.ok(preferencesMarkup,"Use the actual Pack settings markup from index.html");

const mime={".js":"application/javascript",".css":"text/css",".webp":"image/webp",".png":"image/png",".mp4":"video/mp4"};
const markup=mode=>`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  #hubBack {position:relative;height:auto;min-height:0}
  #hubBack .ahn-node--arena {position:relative;max-width:100%;height:100px;overflow:hidden}
  #hubBack .ahn-node--arena img {max-width:100%;height:auto}
  #hubSystemsDrawer {position:relative}
</style>
<button id="heroFrame" type="button">Open Character</button>
${character}
<section id="hubBack" class="ah-hub-network-v3" data-open="1"><div class="ahn-command-network">${waitingTile}${engagement?tacticalTile:""}</div></section>
<div id="hubSystemsDrawer" data-open="0">${preferencesMarkup}</div>
<script>
const mode=${JSON.stringify(mode)};
window.Telegram={WebApp:{initData:"isolated-test-session",initDataUnsafe:{user:${engagement ? new URLSearchParams(mode==="other"?target.other:target.owner).get("user") : "null"},start_param:new URLSearchParams(location.search).get("startapp")||""},
  showAlert:x=>document.body.setAttribute("data-notice",x)}};
window.apiPost=async(path,body={})=>{
  const res=await fetch("/__api"+path,{method:"POST",headers:{"Content-Type":"application/json","x-qa-mode":mode},body:JSON.stringify(body)});
  const data=await res.json();
  if(!res.ok)throw Object.assign(new Error(data.code),{status:res.status,data});
  return data;
};
</script>
<link rel="stylesheet" href="/css/hub_premium.css">
<script src="/js/toast_manager.js"></script><script src="/js/boot_loaders.js"></script>
<script src="/js/home_nav.js"></script>
<script src="/js/pack_signal.js"></script><script src="/js/start_router.js"></script>
<script>
AHBootLoaders.init({apiPost:window.apiPost,tg:Telegram.WebApp});
if (!location.search.includes("view=engagement")) document.getElementById("hubSystemsDrawer").dataset.open="1";
routeTelegramStartParam({initialDelayMs:0,delayMs:80,maxAttempts:10});
</script>`;
const server=createServer(async(req,res)=>{
  const u=new URL(req.url,"http://local");
  try {
    if(u.pathname==="/"){res.writeHead(200,{"content-type":"text/html"}).end(markup(u.searchParams.get("mode")==="other"?"other":"owner"));return;}
    if(u.pathname.startsWith("/__api/")){
      let raw="";for await(const chunk of req)raw+=chunk;
      const path=u.pathname.slice(6);
      served.push(path);
      assert.match(path,/^\/webapp\//);
      const signer=req.headers["x-qa-mode"]==="other"?target.other:target.owner;
      const result=await fetch(target.url+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...JSON.parse(raw),initData:signer})});
      res.writeHead(result.status,{"content-type":"application/json"}).end(await result.text());return;
    }
    const file=resolve(root,"."+u.pathname);
    assert.ok(file.startsWith(root+sep)&&/^\/(?:js|css|assets|images)\//.test(u.pathname));
    const data=await readFile(file);res.writeHead(200,{"content-type":mime[extname(file)]??"application/octet-stream"}).end(data);
  }catch(_){if(!res.headersSent)res.writeHead(404);res.end();}
});
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const base="http://127.0.0.1:"+server.address().port+"/";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
try {
  async function open(width,token=null,mode="owner",view="pack"){
    const page=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
    await page.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.goto(base+"?"+new URLSearchParams({mode,view,...(token?{startapp:"ps1_"+token}:{})}));
    await page.waitForFunction(()=>Boolean(window.PackSignal));
    return page;
  }
  for(const width of [320,390,430]){
    const page=await open(width);
    const preferences=page.locator("[data-pack-signal]");
    const disclosure=preferences.locator("summary");
    await disclosure.waitFor();
    assert.equal(await preferences.locator("details").getAttribute("open"),null);
    assert.ok((await disclosure.boundingBox()).height>=44);
    assert.equal(served.filter(p=>p.endsWith("/preferences")).length,2*[320,390,430].indexOf(width),"Opening the drawer never changes consent");
    await disclosure.tap();
    const box=page.getByRole("checkbox",{name:"A player is waiting in Pet Arena"});
    await box.waitFor();
    assert.ok(await preferences.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    assert.ok(await box.evaluate(e=>e.closest("label").getBoundingClientRect().height>=44));
    if(process.env.PLAYER_CLOSURE_SHOTS && width===390){
      await preferences.screenshot({path:resolve(process.env.PLAYER_CLOSURE_SHOTS,"390-arena-notifications.png")});
    }
    assert.equal(await box.isChecked(),false);
    await box.tap();
    await page.getByText("Saved.").waitFor();
    assert.equal(await box.isChecked(),true);
    await box.tap();
    await page.getByText("Saved.").waitFor();
    assert.equal(await box.isChecked(),false);
    await page.close();
  }
  const pet=await open(390,target.pet);
  await pet.locator('#petArenaModal').waitFor();
  await pet.getByRole("button",{name:"Skip to result"}).tap();
  const result=pet.locator("[data-pa-result]");
  await result.waitFor();
  assert.match(await result.textContent(),/Victory|Defeat|Draw/i);
  await pet.close();
  const tactical=await open(390,target.tactical);
  await tactical.getByRole("heading",{name:"Battle History"}).waitFor();
  await tactical.getByText("FROM YOUR ARENA SIGNAL").waitFor();
  assert.equal(await tactical.getByRole("button",{name:"Replay duel"}).count(),0);
  await tactical.close();
  const other=await open(390,target.tactical,"other");
  await other.locator('[data-notice="That Arena signal is no longer available."]').waitFor();
  assert.equal(await other.locator(".t-arena-root").count(),0);
  assert.ok(served.includes("/webapp/pack-signal/open"));
  assert.ok(served.includes("/webapp/arena/replay"));
  assert.ok(served.includes("/webapp/tactical-arena/state"));
  assert.equal(served.some(path=>/\/(queue|practice|start|command|publish)$/.test(path)),false);
  console.log("PASS Pack preferences at 320/390/430 CSS px; signed Pet replay, defense history and forwarded link; read-only navigation.");

  if (engagement) {
    const client=await open(390,null,"other","engagement");
    await client.getByText("A published squad is ready to challenge",{exact:true}).waitFor();
    const before=served.length;
    // Replay the already-tested receipt event; all Arena states and routes below
    // use genuinely signed API calls against the isolated production modules.
    await client.evaluate(()=>{
      HomeNav.closeAll();
      dispatchEvent(new CustomEvent("ah:armory-upgrade-confirmed",{detail:{beforeStars:4,afterStars:5}}));
      setTimeout(()=>HomeNav.openHub(),0);
    });
    await client.getByText(/Your equipped gear improved/).waitFor();
    await client.locator(".alpha-toast__action").tap();
    await client.locator(".t-arena-root").waitFor();
    const calls=served.slice(before);
    assert(calls.includes("/webapp/tactical-arena/state"));
    assert(calls.includes("/webapp/pet-arena/state"));
    assert(!calls.some(path=>/\/(queue|practice|start|command|preferences|publish|save)$/.test(path)));
    await client.close();
    console.log("PASS contextual Hub invitation routes to actual signed Tactical Arena state; published opponent is genuine, no writes.");
  }

  // B stays outside Arena. A and B use distinct signed accounts with live
  // queue entries. No notification fixtures, Playwright route responses,
  // direct Telegram calls or manual refresh of B.
  const b=await open(390,null,"owner",combined?"engagement":"pack");
  const a=await open(390,null,"other",combined?"engagement":"pack");
  b.setDefaultTimeout(15000); a.setDefaultTimeout(15000);
  const badge=b.locator("[data-pack-signal-status]");
  const toast=b.getByRole("button",{name:"Open Arena",exact:true});
  if (combined) {
    await b.evaluate(()=>{
      dispatchEvent(new CustomEvent("ah:armory-upgrade-confirmed",{detail:{beforeStars:4,afterStars:5}}));
      HomeNav.closeAll();
      setTimeout(()=>HomeNav.openHub(),0);
    });
    await b.getByText(/Your equipped gear improved/).waitFor();
    assert.equal(await b.getByText(/Your equipped gear improved/).count(),1);
    await b.evaluate(()=>HomeNav.closeAll());
    await b.getByText(/Your equipped gear improved/).waitFor({state:"hidden"});
    await b.evaluate(()=>HomeNav.openHub());
    assert.equal(await b.getByText(/Your equipped gear improved/).count(),0);
  }
  await a.getByRole("button",{name:"Open Pet Arena",exact:true}).tap();
  const find=a.getByRole("button",{name:/Find opponent/i});
  const leave=a.getByRole("button",{name:/Leave queue/i});
  const first=Date.now();
  await find.tap();
  await badge.waitFor();
  await toast.waitFor();
  if (combined) {
    const proof=a.locator("[data-pa-signal]");
    if (ownerTicket) await proof.waitFor({state:"visible",timeout:12000});
    else assert.equal(await proof.isVisible(),false,"Older backend must not infer own visibility");
    assert.equal(await a.getByRole("button",{name:"Open Arena",exact:true}).isVisible(),false,"No recipient toast for the sender");
    assert.equal(await toast.count(),1);
    await b.evaluate(()=>dispatchEvent(new CustomEvent("ah:armory-upgrade-confirmed",{detail:{beforeStars:5,afterStars:6}})));
    assert.equal(await b.getByText(/Your equipped gear improved/).isVisible(),false);
  }
  console.log("QA Find opponent → Hub badge and toast:",Date.now()-first,"ms");
  assert.equal(await b.locator("[data-pack-signal-presence=waiting]").count(),1);
  assert.equal(await a.locator("[data-pack-signal-status]").isVisible(),false);
  await leave.tap();
  await badge.waitFor({state:"hidden"});
  await toast.waitFor({state:"hidden"});
  if (combined) {
    assert.equal(await a.locator("[data-pa-signal]").isVisible(),false,"Own proof ends with leave");
    console.log("PASS combined Pack/Engagement: one progress CTA, one recipient toast, none for sender, own indicator",ownerTicket?"confirmed then removed":"hidden on old backend");
  }
  await b.evaluate(()=>HomeNav.closeAll());
  await b.getByRole("button",{name:"Open Character"}).tap();
  const char=b.getByRole("dialog",{name:"Character"});
  await char.waitFor();
  const outside=Date.now();
  await find.tap();
  await toast.waitFor();
  assert.equal(await badge.isVisible(),false);
  console.log("QA Find opponent → toast over Character:",Date.now()-outside,"ms");
  await toast.tap();
  await b.locator("#petArenaModal").waitFor();
  assert.equal(await badge.isVisible(),false);
  assert.equal(await toast.isVisible(),false);
  await b.getByRole("button",{name:"Close Pet Arena",exact:true}).tap();
  await char.waitFor();
  await b.evaluate(()=>{HomeNav.closeAll();HomeNav.openHub();});
  await badge.waitFor();
  assert.equal(await toast.isVisible(),false);
  await b.getByRole("button",{name:/Open Pet Arena, opponent waiting/i}).tap();
  await b.locator("#petArenaModal").waitFor();
  const callsBefore=served.filter(path=>path.endsWith("/pet-arena/queue")).length;
  await b.getByRole("button",{name:/Find opponent/i}).tap();
  await b.getByRole("button",{name:/Skip to result/i}).waitFor();
  assert.equal(served.filter(path=>path.endsWith("/pet-arena/queue")).length,callsBefore+1);
  await a.close(); await b.close();
  console.log("PASS two signed Mini App accounts: Find opponent, live HUB badge and toast, leave clears, new ticket, toast opens Arena, no auto-join, real paired match.");
} finally { await browser.close(); server.close(); }
