import assert from "node:assert/strict";
import {readFileSync,mkdirSync} from "node:fs";
import {createServer} from "node:http";
import {gunzipSync} from "node:zlib";
import {createRequire} from "node:module";
import {resolve,extname} from "node:path";
import {tmpdir} from "node:os";
const {chromium}=createRequire(resolve("package.json"))("playwright");
const base=process.cwd(),out=resolve(process.env.PACK_OUT||tmpdir()+"/arena-engagement-proof");
mkdirSync(out,{recursive:true});
const html=readFileSync("index.html","utf8");
const hub=html.slice(html.indexOf('<div id="hubBack"'),html.indexOf('<div id="hubBack"')+html.slice(html.indexOf('<div id="hubBack"')).indexOf("\n<!--",html.slice(html.indexOf('<div id="hubBack"')).indexOf('id="hubSystemsDrawer"')));
assert(hub.includes("data-pack-signal-status")&&hub.includes("data-pack-signal hidden")&&hub.includes("ahnPetArenaReason"));
const tape=JSON.parse(gunzipSync(readFileSync("tools/fixtures/tactical-arena-v1-browser.json.gz")));
const tactical=tape.find(x=>x.path.endsWith("/tactical-arena/state")).result;
const profile=tape.find(x=>x.path.endsWith("/tactical-foundation/state")).result;
assert(tactical.opponents.some(x=>x.training));
const shell=`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<style>body{margin:0;background:#0b1520;color:#f6fbff;font:15px system-ui}#hubBack{position:fixed;inset:0}#hubBack .ah-panel{width:100%;height:100%;max-width:100%;display:flex;flex-direction:column}#ahnHubScroll{overflow:auto;min-height:0}</style>
<link rel=stylesheet href="/css/hub_premium.css">
${hub}
<script>
window.Telegram={WebApp:{initData:"isolated-fixture",initDataUnsafe:{user:{id:90011}},showAlert:x=>window.toast(x)}};
window.fixture={calls:[],notice:"",mode:new URLSearchParams(location.search).get("mode"),delayed:false,waiting:false,petAvailable:true,tacticalEnabled:true,publishedRival:false};
window.toast=x=>fixture.notice=x;
fixture.trace=[];
document.addEventListener("click",e=>fixture.trace.push([e.target.id,e.target.outerHTML?.slice(0,120)]),true);
new MutationObserver(list=>{for(const m of list)if(m.target.id==="hubBack")fixture.trace.push(["hub",m.attributeName,m.oldValue,m.target.getAttribute(m.attributeName)]);}).observe(document.getElementById("hubBack"),{attributes:true,attributeOldValue:true,attributeFilter:["data-open","style"]});
const prof=${JSON.stringify(profile)}, tactical=${JSON.stringify(tactical)};
window.apiPost=async(path,body={})=>{
 const f=fixture;
 f.calls.push({path,body});
 if(path.includes("/pack-signal/presence"))return {ok:true,waiting:f.waiting?{key:"a".repeat(32),ttlMs:8000}:null};
 if(path.includes("/pack-signal/open")&&f.mode==="defense")return {ok:true,route:"tactical_defense",defenseId:"b".repeat(32),pendingDefense:false};
 if(path.includes("/pack-signal/state"))return {ok:true,preferences:{petWaiting:false,petMatch:false,tacticalDefense:false}};
 if(path.endsWith("/tactical-foundation/state"))return structuredClone(prof);
 if(path.endsWith("/tactical-arena/state")){
  if(f.delayed)await new Promise(r=>setTimeout(r,900));
  if(f.mode==="off")throw Object.assign(Error("unavailable"),{status:401});
  const v=structuredClone(tactical);
  v.opponents=v.opponents.filter(x=>x.training);v.match=null;v.published=false;v.enabled=f.tacticalEnabled;
  if(f.publishedRival)v.opponents.push({...v.opponents[0],id:"test-rival",training:false});
  v.competition={build:{savedSquadIds:v.challenger.squadIds,published:null},history:f.mode==="defense"?[{id:"b".repeat(32),direction:"defense",opponent:"Fixture rival",training:false,revision:null,result:"victory",finishedAt:1790000010,you:3,rival:1,challenge:null}]:[]};
  return v;
 }
 if(path.endsWith("/tactical-arena/preview")){
  const p=${JSON.stringify(tape.find(x=>x.path.endsWith("/tactical-arena/preview"))?.result??{ok:false})};
  return structuredClone(p);
 }
 if(path.endsWith("/pet-arena/state"))return {ok:true,pets:[{id:"qa-pet",name:"Husky Alpha",species:"husky_alpha",archetype:"feral",level:10},{id:"other-pet",name:"Icy Wolf Alpha",species:"icywolf_alpha",archetype:"mystic",level:10}],selectedPetId:"qa-pet",equippedPetId:"qa-pet",passives:[],freeLeft:2,waitingCount:f.waiting?1:0,available:f.petAvailable,canQueue:f.petAvailable};
 if(path.includes("/tactical-arena/")||path.includes("/pet-arena/")||path.includes("/pack-signal/"))throw Error("unapproved fixture write "+path);
 return {ok:false,code:"not_fixture"};
};
</script>
<script src="/js/toast_manager.js"></script><script src="/js/boot_loaders.js"></script><script src="/js/pet_sprite.js"></script>
<script src="/js/hub_premium.js"></script><script src="/js/home_nav.js"></script><script src="/js/pack_signal.js"></script>
<script>
AHBootLoaders.init({apiPost:window.apiPost,tg:Telegram.WebApp});
addEventListener("DOMContentLoaded",()=>{if(fixture.mode==="locked")fixture.petAvailable=false;HomeNav.openHub();});
</script>`;
const m={".js":"text/javascript",".css":"text/css",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".svg":"image/svg+xml"};
const server=createServer((rq,res)=>{
 const u=new URL(rq.url,"http://127.0.0.1");
 if(u.pathname==="/"){res.writeHead(200,{"content-type":"text/html"}).end(shell);return;}
 try{const f=resolve(base,"."+u.pathname);if(!f.startsWith(base+"/")||f.includes("/.git"))throw Error();res.writeHead(200,{"content-type":m[extname(f)]??"application/octet-stream"}).end(readFileSync(f));}catch{res.statusCode=404;res.end();}
});
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const url="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
async function pageAt(w,mode="standard"){
 const page=await browser.newPage({viewport:{width:w,height:844},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
 page.setDefaultTimeout(6500);
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await page.goto(url+"/?mode="+mode);
 await page.getByRole("button",{name:"Open Tactical Arena",exact:true}).waitFor();
 await page.waitForFunction(()=>PackSignal.preferencesAvailable());
 return {page,errors};
}
function writes(calls){return calls.filter(x=>/\/(queue|practice|start|command|preferences|publish|save|leave)$/.test(x.path));}
try {
  for(const w of [320,390,430]){
    const {page,errors}=await pageAt(w);
    const action=page.locator(".alpha-toast__action");
    await page.waitForFunction(()=>fixture.calls.some(c=>c.path.endsWith("/tactical-arena/state")));
    assert.equal(await action.count(),0,"first availability is not an unlock");
    await page.evaluate(()=>{
      HomeNav.closeAll();
      dispatchEvent(new CustomEvent("ah:companion-evolution-confirmed",{detail:{petId:"other-pet"}}));
    });
    assert.equal(await action.count(),0,"no prompt outside Hub");
    await page.evaluate(()=>HomeNav.openHub());
    await page.getByText(/Your companion evolved/).waitFor();
    assert.ok((await action.boundingBox()).height>=44);
    if (w===390) await page.screenshot({path:resolve(out,"390-pet-invitation.jpg")});
    await action.tap();
    await page.locator("#petArenaModal:not([hidden])").waitFor();
    await page.waitForFunction(()=>fixture.calls.some(c=>c.path.endsWith("/pet-arena/state") && c.body.petId==="other-pet"));
    assert.deepEqual(writes(await page.evaluate(()=>fixture.calls)),[]);
    await page.getByRole("button",{name:"Close Pet Arena",exact:true}).tap();
    assert.equal(await action.count(),0,"no duplicate on return");
    assert.deepEqual(errors,[]);
    await page.close();
  }
  {
    const {page}=await pageAt(390);
    await page.evaluate(()=>{
      HomeNav.closeAll();
      dispatchEvent(new CustomEvent("ah:armory-upgrade-confirmed",{detail:{beforeStars:4,afterStars:4}}));
      HomeNav.openHub();
    });
    assert.equal(await page.locator(".alpha-toast__action").count(),0);
    await page.evaluate(()=>{
      HomeNav.closeAll();
      fixture.publishedRival=true;
      dispatchEvent(new CustomEvent("ah:armory-upgrade-confirmed",{detail:{beforeStars:4,afterStars:5}}));
      HomeNav.openHub();
    });
    await page.getByText(/Your equipped gear improved/).waitFor();
    await page.getByText("A published squad is ready to challenge").waitFor();
    await page.locator(".alpha-toast__action").tap();
    await page.locator(".t-arena-root").waitFor();
    assert.deepEqual(writes(await page.evaluate(()=>fixture.calls)),[]);
    await page.close();
  }
  {
    const {page}=await pageAt(390,"locked");
    await page.waitForFunction(()=>fixture.calls.some(c=>c.path.endsWith("/pet-arena/state")));
    assert.equal(await page.locator(".alpha-toast__action").count(),0);
    await page.clock.install();
    await page.evaluate(()=>HomeNav.closeAll());
    await page.clock.fastForward(46_000);
    await page.evaluate(()=>{fixture.petAvailable=true;HomeNav.openHub();});
    await page.getByText(/Pet Arena is now available/).waitFor();
    await page.locator(".alpha-toast__action").tap();
    await page.locator("#petArenaModal:not([hidden])").waitFor();
    assert.deepEqual(writes(await page.evaluate(()=>fixture.calls)),[]);
    await page.close();
  }
  {
    const {page}=await pageAt(390);
    await page.evaluate(()=>{fixture.waiting=true;});
    await page.locator("[data-pack-signal-presence=waiting]").waitFor({timeout:9000});
    await page.evaluate(()=>{
      HomeNav.closeAll();
      dispatchEvent(new CustomEvent("ah:armory-upgrade-confirmed",{detail:{beforeStars:4,afterStars:5}}));
      HomeNav.openHub();
    });
    await page.getByText("An opponent is waiting.").waitFor();
    assert.equal(await page.getByText(/Your equipped gear improved/).count(),0);
    await page.getByRole("button",{name:"Open Arena",exact:true}).tap();
    await page.locator("#petArenaModal:not([hidden])").waitFor();
    assert.deepEqual(writes(await page.evaluate(()=>fixture.calls)),[]);
    await page.close();
  }
  console.log("PASS Hub: confirmed-evolution invitation 320/390/430, confirmed Forge only, published build, actual locked→available transition, no Arena writes");
} finally {await browser.close();server.close();}
