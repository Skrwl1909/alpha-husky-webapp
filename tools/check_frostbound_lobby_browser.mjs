/** Real Arena Lobby/Companion UI; intercepted API, no real battles or spending. */
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {execFileSync} from "node:child_process";
import {readFile,mkdir} from "node:fs/promises";
import {join} from "node:path";

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const baseRef=process.env.FROSTBOUND_BASELINE;
if (baseRef) assert.match(baseRef,/^[a-f0-9]{7,40}$/);
const files=["js/arena.js","css/pet_arena.css"];
const before=baseRef?Object.fromEntries(files.map(f=>[f,execFileSync("git",["show",baseRef+":"+f])])):{};
const assetRoot=process.env.FROSTBOUND_ASSET_ROOT || "images/pet_arena/frostbound-v1";
const app=createServer(async(req,res)=>{
  const url=new URL(req.url,"http://localhost");
  const path=url.pathname.slice(1);
  const legacy=url.searchParams.has("baseline");
  if (!path) return res.setHeader("content-type","text/html; charset=utf-8").end(`<!doctype html>
    <html class="${url.searchParams.has("lite")?"ah-perf-lite":""}">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{background:#0a131c;font-family:system-ui,sans-serif}</style>
    <link rel="stylesheet" id="petArenaStyles" href="/css/pet_arena.css${legacy?"?baseline":""}">
    <script src="/js/pet_sprite.js"></script><script src="/js/arena.js${legacy?"?baseline":""}"></script>
    <button id="open">Open Arena</button>
    <script>Arena.init({apiPost:async(path,body)=>{const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body??{})});return r.json()}});
      document.getElementById("open").onclick=()=>Arena.open();</script>`);
  if (!/^(?:js\/(?:arena|pet_sprite)\.js|css\/pet_arena(?:_frostbound_lobby)?\.css|images\/(?:pet_arena|pet_progression|pet_motion)\/[a-zA-Z0-9_/-]+\.webp)$/.test(path)) {
    res.statusCode=404;return res.end();
  }
  try {
    const fr="images/pet_arena/frostbound-v1/";
    const body=legacy&&before[path] ? before[path] :
      await readFile(path.startsWith(fr)?join(assetRoot,path.slice(fr.length)):path);
    return res.setHeader("content-type",path.endsWith(".webp")?"image/webp":path.endsWith(".css")?"text/css":"application/javascript").end(body);
  } catch (_) {res.statusCode=404;return res.end();}
});
await new Promise(r=>app.listen(0,"127.0.0.1",r));
const endpoint="http://127.0.0.1:"+app.address().port;
const browser=await chromium.launch({headless:true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
const art="/images/pet_progression/v1/husky_alpha.webp";
const own={id:"owned",name:"Husky Alpha",species:"husky_alpha",archetype:"feral",level:10,image:art,stats:{str:9,agi:7}};
const alternate={id:"alt",name:"Icy Wolf Alpha",species:"icywolf_alpha",archetype:"mystic",level:11};
const knownPassive={key:"iron_fur",name:"Iron Fur",level:1,maxLevel:4,cost:{runeDust:8,moonstoneOrb:1},currentEffect:"Armor protection",nextEffect:"Stronger protection",canUpgrade:true};
const output=process.env.FROSTBOUND_SCREENSHOTS;
if(output)await mkdir(output,{recursive:true});
async function open(width,{baseline=false,lite=false,queue=false,empty=false}={}) {
  const page=await browser.newPage({viewport:{width,height:820},isMobile:true,hasTouch:true,reducedMotion:lite?"reduce":"no-preference"});
  page.setDefaultTimeout(7000);
  const errors=[],calls=[],failed=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400 && r.url().includes("/frostbound-v1/")) failed.push(r.url());});
  await page.route("**/*",async route=>{
    const u=new URL(route.request().url());
    if(u.origin!==endpoint)return route.abort();
    if(!u.pathname.startsWith("/webapp/"))return route.continue();
    const path=u.pathname,body=route.request().postDataJSON()||{};
    calls.push({path,body});
    const pet=body.petId==="alt"?alternate:own;
    if (path.endsWith("/pet-arena/state")) return route.fulfill({json:{ok:true,
      pets:empty?[]:[own,alternate],passives:[knownPassive],selectedPetId:empty?"":pet.id,equippedPetId:empty?"":own.id,
      rank:{name:"Arena standings",points:157,wins:13,losses:4},resources:{runeDust:31,moonstoneOrb:2},
      freeLeft:3,waitingCount:0,canQueue:true,available:true,rankingAvailable:true,
      ...(queue?{queue:{id:"searching",petId:"owned",practiceIn:20,canLeave:true}}:{})}});
    if(path.endsWith("/async/defense"))return route.fulfill({json:{ok:true,mode:"automatic",defense:empty?null:{...own,stats:{}}}});
    assert.fail("Unexpected Arena action "+path);
  });
  const probe=page.waitForResponse(r=>r.url().endsWith(queue?"/pet-arena/state":"/async/defense"));
  await page.goto(endpoint+`/?${baseline?"baseline&":""}${lite?"lite":""}`);
  await page.getByRole("button",{name:"Open Arena"}).click();await probe;
  const d=page.getByRole("dialog",{name:"Pet Arena"});
  return {page,d,calls,errors,failed,b:(name)=>d.getByRole("button",{name,exact:true})};
}
const screen=async (page,label,width)=>{if(output)await page.screenshot({path:join(output,`frostbound-${label}-${width}.png`)});};
try {
  for (const width of [320,390,430]) {
    for (const baseline of baseRef?[false,true]:[false]) {
      const x=await open(width,{baseline});
      const {page,d,b,calls,errors,failed}=x;
      const pet=d.locator("[data-pa-preview] img");
      await pet.evaluate(img=>img.decode());
      const bounds=await b("Find opponent").boundingBox();
      assert(bounds.height>=44 && bounds.y+bounds.height<=820);
      assert.equal(await b("Find opponent").count(),1);
      assert(await d.getByText("157 pts · 13 W / 4 L",{exact:true}).isVisible());
      assert(await d.evaluate(e=>e.scrollWidth<=e.clientWidth));
      if(!baseline) {
        assert.equal(await d.locator('[data-pa-fr-hero="battle"]').count(),1);
        assert((await pet.boundingBox()).height>=122);
        assert(await d.locator(".pa-fr-equipped").getByText("Equipped",{exact:true}).isVisible());
      }
      await screen(page,baseline?"lobby-before":"lobby-after",width);
      const beforeActions=calls.length;
      await b("Find opponent").click();await b("Browse ranked rivals").waitFor();
      assert(await b("Join live queue").isEnabled());
      assert(await b("Unranked practice").isEnabled());
      assert.equal(calls.length,beforeActions);
      await b("Back").click();
      await b("Improve this pet").click();
      await d.getByRole("heading",{name:"Arena materials",exact:true}).or(d.getByText("Arena materials",{exact:true})).first().waitFor();
      await pet.evaluate(img=>img.decode());
      if(!baseline) {
        await d.locator(".pa-fr-material img").evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
        assert(await d.getByText("31 Rune Dust",{exact:true}).isVisible());
        assert(await d.getByText("2 Moonstone Orb",{exact:true}).isVisible());
      }
      await d.getByText("Current pet stats",{exact:true}).click();
      assert(await d.getByText("STR 9 · AGI 7",{exact:true}).isVisible());
      await d.getByText("Current pet stats",{exact:true}).click();
      await screen(page,baseline?"companion-before":"companion-after",width);
      await b("Upgrade").click();
      assert(await b("Confirm Lv 2").isEnabled());
      assert(await d.getByText("8 Rune Dust + 1 Moonstone Orb",{exact:true}).isVisible());
      assert.equal(calls.length,beforeActions);
      await b("Cancel").click();
      assert(await b("Upgrade").isEnabled());
      assert.deepEqual(errors,[]);
      assert.deepEqual(failed,[]);
      await page.close();
    }
  }
  const lite=await open(320,{lite:true,queue:true});
  await lite.d.getByText("Searching for an opponent…",{exact:true}).waitFor();
  assert(await lite.b("Leave queue").isEnabled());
  assert.equal(await lite.b("Find opponent").count(),0);
  assert(await lite.b("Enter practice").isDisabled());
  assert(await lite.d.getByText("Husky Alpha",{exact:true}).first().isVisible());
  await lite.page.close();
  const empty=await open(320,{lite:true,empty:true});
  await empty.d.getByText("No companions yet",{exact:true}).waitFor();
  assert.equal(await empty.b("Find opponent").count(),0);
  await empty.page.close();
  console.log("FROSTBOUND_LOBBY_PASS 320/390/430 paired fixture; explicit search/upgrade review, authoritative levels/rank/materials, queue & no companions in reduced-motion Lite; zero writes.");
} finally {await browser.close();await new Promise(r=>app.close(r));}
