/** Real versioned Mini App modules with signed local QA only; no remote API/send. */
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { resolve, sep, extname } from "node:path";
import { chromium } from "playwright";
const root=process.cwd();
const target=JSON.parse(await readFile(process.env.PACK_SIGNAL_QA));
assert.match(target.url,/^http:\/\/127\.0\.0\.1:\d+$/);
const served=[];
const livingCapture = process.env.LIVING_PET_CAPTURE;
const expectMotion = process.env.LIVING_EXPECT_ALPHA_MOTION === "1";
const compareArt = process.env.LIVING_PET_ART_AB === "1";
const previousArt = process.env.LIVING_PET_COMPARE_PREVIOUS === "1";
const functionalBase = previousArt ? "7ecd455a41f2ec788064d13a8865401657c73c6c" : "736e0991473691233f29d59e60262e171d4a9d5a";
const baselineFiles = compareArt ? Object.fromEntries(
  ["js/arena.js","css/pet_arena.css","js/pet_sprite.js",
    ...(previousArt ? ["images/pet_arena/motion-v2/husky_alpha-5.webp","images/pet_arena/motion-v2/icywolf_alpha-5.webp"] : [])].map(name=>
    ["/"+name,execFileSync("git",["show",functionalBase+":"+name])])) : {};
if (livingCapture) await mkdir(livingCapture,{recursive:true});
const gameHTML=await readFile(resolve(root,"index.html"),"utf8");
const waitingTile=gameHTML.match(/<button[^>]+class="ahn-node ahn-node--arena"[^>]*>[\s\S]*?<\/button>/)?.[0];
const character=gameHTML.match(/<div id="charBack"[\s\S]*?(?=\n<!--[^\n]*[Ss]hare)/)?.[0];
assert.ok(waitingTile&&waitingTile.includes("data-pack-signal-status"));
assert.ok(character&&character.includes('aria-label="Character"'));

const mime={".js":"application/javascript",".css":"text/css",".webp":"image/webp",".png":"image/png",".mp4":"video/mp4"};
const markup=mode=>`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  #hubBack {position:relative;height:auto;min-height:0}
  #hubBack .ahn-node--arena {position:relative;max-width:100%;height:100px;overflow:hidden}
  #hubBack .ahn-node--arena img {max-width:100%;height:auto}
  #hubSystemsDrawer {position:relative}
</style>
<button id="heroFrame" type="button">Open Character</button>
${character}
<section id="hubBack" class="ah-hub-network-v3" data-open="1"><div class="ahn-command-network">${waitingTile}</div></section>
<div id="hubSystemsDrawer" data-open="0"><section data-pack-signal hidden aria-label="Arena notifications"><fieldset aria-label="Preferences"></fieldset><p role="status"></p></section></div>
<script>
const mode=${JSON.stringify(mode)};
window.Telegram={WebApp:{initData:"isolated-test-session",initDataUnsafe:{start_param:new URLSearchParams(location.search).get("startapp")||""},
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
document.getElementById("hubSystemsDrawer").dataset.open="1";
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
  async function open(width,token=null,mode="owner",living=false,record=false,baseline=false,trace=false){
    const page=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
      reducedMotion:living ? "no-preference" : "reduce",
      ...(record && livingCapture ? {recordVideo:{dir:livingCapture,size:{width,height:844}}} : {})});
    if (trace) await page.addInitScript(()=>{
      window.receiptFrames=[];
      window.lossCells=[]; window.motionAtEvent=[];
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(...args) {
        if (this.canvas.closest('[data-phase=defeat]') && args.length===9 && args[2]===768)
          window.lossCells.push(args[1]/192);
        return Reflect.apply(draw,this,args);
      };
      let n=0;
      const observer=new MutationObserver(()=>{
        const lines=document.querySelectorAll("[data-pa-log] li");
        if (lines.length<=n) return;
        n=lines.length;
        const member = side=> {
          const art=document.querySelector('[data-actor="'+side+'"] .pa-art');
          return { frame:Number(art?.dataset.paTravel ?? -1), x:parseFloat(art?.style.translate || "0"),
            clip:art?.querySelector("[data-pet-timed-clips]")?.__petSprite?.state };
        };
        const pin=document.querySelector(".pa-contact");
        window.motionAtEvent.push({player:member("player"),opponent:member("opponent"),event:lines[n-1].textContent,
          pin:pin?.dataset.impactPinned, sound:pin?.dataset.kind,
          y:parseFloat(pin?.style.getPropertyValue("--pa-impact-y")||"0")});
        window.receiptFrames.push({
          event:lines[n-1].textContent,hp:[...document.querySelectorAll(".pa-fighter progress")].map(x=>x.value)
        });
      });
      observer.observe(document,{childList:true,attributes:true,subtree:true});
    });
    await page.route("**/*",r=>{
      const url=r.request().url();
      if (!url.startsWith(base)) return r.abort();
      const name=new URL(url).pathname;
      if (baseline && baselineFiles[name]) return r.fulfill({status:200,
        contentType:mime[extname(name)],body:baselineFiles[name]});
      return r.continue();
    });
    await page.goto(base+"?"+new URLSearchParams({mode,...(token?{startapp:"ps1_"+token}:{})}));
    await page.waitForFunction(()=>Boolean(window.PackSignal));
    return page;
  }
  for(const width of [320,390,430]){
    const page=await open(width);
    const box=page.getByRole("checkbox",{name:"A player is waiting in Pet Arena"});
    await box.waitFor();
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

  // B stays outside Arena. A and B use distinct signed accounts with live
  // queue entries. No notification fixtures, Playwright route responses,
  // direct Telegram calls or manual refresh of B.
  const b=await open(390,null,"owner",true,true), a=await open(390,null,"other");
  b.setDefaultTimeout(15000); a.setDefaultTimeout(15000);
  const badge=b.locator("[data-pack-signal-status]");
  const toast=b.getByRole("button",{name:"Open Arena",exact:true});
  await a.getByRole("button",{name:"Open Pet Arena",exact:true}).tap();
  const find=a.getByRole("button",{name:/Find opponent/i});
  const leave=a.getByRole("button",{name:/Leave queue/i});
  const first=Date.now();
  await find.tap();
  await badge.waitFor();
  await toast.waitFor();
  console.log("QA Find opponent → Hub badge and toast:",Date.now()-first,"ms");
  assert.equal(await b.locator("[data-pack-signal-presence=waiting]").count(),1);
  assert.equal(await a.locator("[data-pack-signal-status]").isVisible(),false);
  await leave.tap();
  await badge.waitFor({state:"hidden"});
  await toast.waitFor({state:"hidden"});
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
  const duelResponse = b.waitForResponse(res=>res.url().endsWith("/webapp/pet-arena/queue"));
  await b.getByRole("button",{name:/Find opponent/i}).tap();
  const receipt = await (await duelResponse).json();
  await b.getByRole("button",{name:/Skip to result/i}).waitFor();
  if (expectMotion) {
    await b.waitForFunction(()=>[...document.querySelectorAll(".pa-actor [data-pet-timed-clips]")].length===2 &&
      [...document.querySelectorAll(".pa-actor [data-pet-timed-clips]")].every(x=>x.__petSprite?.ready));
    const portraitNames=await b.locator(".pa-fighter strong").allTextContents();
    assert.ok(portraitNames.some(x=>x.includes("Husky Alpha")) && portraitNames.some(x=>x.includes("Icy Wolf Alpha")));
    const firstMovement=await b.evaluate(()=>new Promise(resolve=>{
      const pane=document.querySelector(".pa-arena-view");
      const originals=[...pane.querySelectorAll("canvas")].map(c=>c.toDataURL());
      const deadline=performance.now()+1700;
      const test=()=>{
        const log=document.querySelectorAll("[data-pa-log] li").length;
        const source=pane.querySelector('[data-recorded-role="preparing"] [data-pet-timed-clips]');
        if(source?.__petSprite?.state==="attack" && source.querySelector("canvas").toDataURL()!==originals[
          source.closest("[data-actor]").dataset.actor==="player" ? 0:1]) resolve(log===0);
        else if(performance.now()>deadline) resolve(false);
        else requestAnimationFrame(test);
      };
      test();
    }));
    assert.equal(firstMovement,true,"authored attack pixels change before HP/log contact");
  }
  assert.equal(served.filter(path=>path.endsWith("/pet-arena/queue")).length,callsBefore+1);
  const battle = receipt.battle || receipt.receipt?.battle || receipt.state?.lastBattle;
  assert.ok(battle?.id && battle?.events?.length > 0,"signed pair returns canonical tape");
  await b.locator("[data-pa-result]").waitFor({timeout:25000});
  const last = battle.events.at(-1);
  assert.equal(await b.locator('[data-side="player"] progress').evaluate(x=>x.value),last.playerHp);
  assert.equal(await b.locator('[data-side="opponent"] progress').evaluate(x=>x.value),last.opponentHp);
  assert.equal(await b.locator("[data-pa-log] li").count(),battle.events.length);
  const outcome = {win:"victory", won:"victory", loss:"defeat", lost:"defeat"}[battle.outcome] || battle.outcome;
  assert.equal(await b.locator("[data-pa-result]").getAttribute("data-outcome"),outcome);
  await b.getByRole("button",{name:"Back to Hub",exact:true}).tap();
  assert.equal(await b.locator("#hubBack").getAttribute("data-open"),"1");
  await a.close();
  const loopVideo = b.video();
  await b.close();
  if (loopVideo) await loopVideo.saveAs(livingCapture+"/living-loop.webm");
  if (process.env.LIVING_PET_SCREENSHOTS) await mkdir(process.env.LIVING_PET_SCREENSHOTS,{recursive:true});
  for (const width of [320,390,430]){
    const motion = await open(width,target.pet,"owner",true);
    const stage = motion.locator("#petArenaModal");
    await stage.waitFor();
    await motion.locator('[data-pa-scene="faceoff"]').waitFor();
    const scene=motion.locator(".pa-arena-view");
    const layout=await scene.evaluate(node=>({
      width:node.clientWidth, height:node.clientHeight, scroll:node.scrollWidth,
      panel:node.getBoundingClientRect().right, viewport:window.innerWidth
    }));
    assert.ok(layout.height >= 215 && layout.scroll <= layout.width && layout.panel <= layout.viewport,`mobile scene ${width}: ${JSON.stringify(layout)}`);
    if (process.env.LIVING_PET_SCREENSHOTS) await motion.screenshot({path:process.env.LIVING_PET_SCREENSHOTS+`/faceoff-${width}.png`});
    await motion.locator('[data-pa-scene="exchange"] [data-pa-log] li').first().waitFor({state:"attached"});
    if (width===390 && process.env.LIVING_PET_SCREENSHOTS) await motion.screenshot({path:process.env.LIVING_PET_SCREENSHOTS+"/contact-390.png"});
    await motion.getByRole("button",{name:"Pause",exact:true}).tap();
    const paused=await motion.locator("[data-pa-log] li").count();
    await motion.waitForTimeout(720);
    assert.equal(await motion.locator("[data-pa-log] li").count(),paused,"pause cancels armed contact");
    await motion.getByRole("button",{name:"Next event",exact:true}).tap();
    assert.equal(await motion.locator("[data-pa-log] li").count(),paused+1);
    await motion.getByRole("button",{name:"Skip to result",exact:true}).tap();
    await motion.locator('[data-pa-scene="verdict"] [data-pa-result]').waitFor();
    if (process.env.LIVING_PET_SCREENSHOTS) await motion.screenshot({path:process.env.LIVING_PET_SCREENSHOTS+`/verdict-${width}.png`});
    await motion.getByRole("button",{name:"Return to Hub",exact:true}).tap();
    await stage.waitFor({state:"hidden"});
    assert.equal(await motion.locator("#hubBack").getAttribute("data-open"),"1");
    await motion.close();
  }
  const lite=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"no-preference"});
  await lite.addInitScript(()=>document.addEventListener("DOMContentLoaded",()=>document.documentElement.classList.add("ah-perf-lite")));
  await lite.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await lite.goto(base+"?"+new URLSearchParams({mode:"owner",startapp:"ps1_"+target.pet}));
  await lite.locator('[data-pa-scene="faceoff"]').waitFor();
  await lite.waitForTimeout(850);
  assert.equal(await lite.locator('[data-pet-timed-clips]').count(),0);
  if (expectMotion) assert.ok(await lite.locator('.pa-actor .pa-art > img').count()>=2);
  assert.equal(await lite.locator("[data-pa-log] li").count(),0);
  assert.equal(await lite.getByRole("button",{name:"Next event",exact:true}).isVisible(),true);
  assert.equal(await lite.locator('.pa-actor').first().evaluate(el=>el.getAnimations().length),0);
  await lite.getByRole("button",{name:"Skip to result",exact:true}).tap();
  await lite.locator('[data-pa-scene="verdict"] [data-pa-result]').waitFor();
  await lite.close();
  console.log("PASS Living Frostbound on signed replay at 320/390/430: faceoff, exchange, pause/step, receipt verdict, Hub return, Lite static; real queue receipt HP and outcome parity.");
  if (compareArt) {
    const trails=[];
    for (const [name,baseline] of [["A",true],["B",false]]) {
      const page=await open(390,null,"owner",true,true,baseline,true);
      await page.getByRole("button",{name:"Open Pet Arena",exact:true}).tap();
      await page.getByRole("button",{name:/Watch (last duel|duel result)/i}).tap();
      const verdict=page.locator("[data-pa-result]");
      await verdict.waitFor({timeout:25000});
      await page.waitForTimeout(800);
      trails.push({
        events:await page.evaluate(()=>window.receiptFrames),
        result:await verdict.textContent()
      });
      assert.equal(await page.locator("[data-pet-timed-clips]").count(),baseline && !previousArt ? 0 : 2);
      if (!baseline && /knockout/i.test(trails.at(-1).result)) {
        await page.waitForFunction(()=>document.querySelector('[data-phase=defeat] [data-pet-timed-clips]')?.__petSprite?.state==="defeat");
        await page.waitForFunction(()=>document.querySelector('[data-phase=victory] [data-pet-timed-clips]')?.__petSprite?.state==="victory");
      }
      if (previousArt) {
        assert.match(trails.at(-1).result,/knockout/i,"loss-motion A/B requires a genuine signed knockout");
        const cells=[...new Set(await page.evaluate(()=>window.lossCells))];
        const expected=6;
        assert.equal(cells.at(-1),expected,"final loss pose freezes at the correct atlas cell");
        assert.ok(cells.includes(0),"loss begins with initial recoil");
        if (!baseline) assert.ok(cells.includes(5),"losing companion displayed the new lowered recovery key");
        console.log("PASS "+name+" signed knockout loss cell trace: "+cells.join(","));
        const motion=await page.evaluate(()=>window.motionAtEvent);
        const damage=motion.filter(item=>/ damage(?: · Critical)?(?: •|$)/.test(item.event));
        assert.ok(damage.length>=2);
        if (baseline) assert.ok(damage.every(row=>!row.pin));
        else {
          const attackers=damage.map(row=>row.player.clip==="attack"?row.player:row.opponent);
          assert.ok(attackers.every(a=>a.clip==="attack"&&a.frame===5&&Math.abs(a.x)>=40),"physical contact on the same displayed frame as confirmed damage");
          assert.ok(attackers.some(a=>a.x>0) && attackers.some(a=>a.x<0),"both hero companions performed a charge");
          assert.ok(damage.every(hit=>hit.pin==="true"&&hit.y>18),"confirmed physical hits alone pin impact near the actual target shoulder");
          const misses=motion.filter(item=>/was dodged/.test(item.event));
          for(const e of misses) {
            const d=e.player.clip==="dodge"?e.player:e.opponent, a=e.player.clip==="attack"?e.player:e.opponent;
            assert.equal(d.clip,"dodge");
            assert.ok(!e.pin,"no hit pin on a recorded dodge");
            assert.equal(d.frame,5);
            assert.ok(Math.abs(d.x)>10 && Math.sign(d.x)===Math.sign(a.x),"using recorded dodge to move away before impact");
          }
          console.log("PASS signed authored impact at frame 5 for",damage.length,"contacts; actual displacement on",misses.length,"recorded dodges.");
        }
      }
      if (livingCapture) {
        await page.screenshot({path:livingCapture+"/signed-identical-receipt-"+name+".png"});
        const video=page.video();
        await page.close();
        await video?.saveAs(livingCapture+"/signed-identical-receipt-"+name+".webm");
      } else await page.close();
    }
    assert.ok(trails[0].events.length>=2);
    assert.deepEqual(trails[0],trails[1],"pixel presentation cannot change receipt HP or text");
    console.log("PASS identical signed receipt A/B; identical event/HP trace and result across",trails[0].events.length,"events.");
  }
  console.log("PASS two signed Mini App accounts: Find opponent, live HUB badge and toast, leave clears, new ticket, toast opens Arena, no auto-join, real paired match.");
} finally { await browser.close(); server.close(); }
