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
const mime={".js":"application/javascript",".css":"text/css",".webp":"image/webp",".png":"image/png",".mp4":"video/mp4"};
const markup=mode=>`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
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
<script src="/js/boot_loaders.js"></script>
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
  async function open(width,token=null,mode="owner"){
    const page=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
    await page.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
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
} finally { await browser.close(); server.close(); }
