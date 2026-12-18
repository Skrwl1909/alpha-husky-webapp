// Real Hub and Field Record renderers. Profile responses here are explicit fixtures,
// never authenticated production observations or assertions about owned skins.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdirSync} from "node:fs";
import {createServer} from "node:http";
import {resolve,extname} from "node:path";
import {chromium} from "playwright";

const base = "5328957fde633fbf224a05640a256143376e9108";
const capture = process.env.IDENTITY_SCREENSHOTS;
const original = new Set(["index.html","js/player_appearance.js","js/hub_premium.js","js/player_profile.js"]);
const read = (path,before) => before && original.has(path)
  ? execFileSync("git",["show",base+":"+path]) : readFileSync(path);
const json = obj => JSON.stringify(obj);
const newRecord = {uid:"7001",name:"Ash Winter",nickname:"Ash Winter",level:28,skin:{key:"frostborn", img:"/assets/skins/frostborn_skin.webp",name:"Frostborn"}};
const other = {uid:"7002",name:"Silver Vale",level:24,skin:{key:"lunarhowl",img:"/assets/skins/lunarhowl_skin.webp"}};
const scripts = (path,before) => '<script src="/'+path+(before?"?before=1":"")+'"></script>';
function html(before) {
  const index = read("index.html",before).toString();
  const hub = index.slice(index.indexOf('<div id="hubBack"'),index.indexOf("<!-- ✅ Character Sheet"));
  const nav = index.slice(index.indexOf("window.AH_NAV = window.AH_NAV ||"),index.indexOf("// ✅ HOME NAV WIRING"));
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <link rel="stylesheet" href="/css/hub_premium.css"><style>body{margin:0;background:#050d14;color:#edf7ff;font:14px system-ui,sans-serif}button{font:inherit}.ah-panel,.ah-panel-scroll{box-sizing:border-box}.ah-back{position:fixed;inset:0}</style>
  <nav id="ahBottomNav"><button type="button" data-go="hub" id="openhub">Open Hub</button></nav>${hub}
  <script>
  window.Telegram={WebApp:{initDataUnsafe:{user:{id:7001}},BackButton:{show(){},hide(){},onClick(){},offClick(){}}}};
  const tg=Telegram.WebApp;
  (function(){${nav}})();
  window.AHFixture={record:${json(newRecord)},other:${json(other)},requests:[]};
  window.__ahAlphaAccountSession={}; window.__AH_PROFILE_SESSION_REF__=window.__ahAlphaAccountSession;
  window.projectFixture=()=>{window.__PROFILE__=AHFixture.record; window.__AH_PROFILE_IDENTITY__={session:__ahAlphaAccountSession,telegramUser:7001,record:AHFixture.record};window.dispatchEvent(new Event("ah:profile-updated"));};
  projectFixture();
  window.Stats={getHubProgress:()=>({level:28,xp:182,needed:220})};
  window.LunarWorld={getLiveState:()=>({phase:"rising",phaseLabel:"RISING",nextTransitionAt:Math.floor(Date.now()/1000)+300})};
  window.ContextualDiscovery={nextMoveFacts:()=>({daily:true})};
  window.Mailbox={getHubAttention:()=>({total:2,defenseUnread:2})};
  window.PackSignal={preferencesAvailable:()=>true};
  window.StoryDelivery={gatherInputs:()=>({firstSignal:{eligible:false},campaign:{eligible:false}}),
    refreshReturn:async()=>{document.querySelector("#hubStoryRoot").innerHTML='<div class="ahs-story-card"><div class="ahs-story-pad"><div class="ahs-story-situation">The Dead Relay</div><div class="ahs-story-next">Continue your active Tactical Ops attempt.</div><button class="ahs-story-go" type="button">Resume operation</button></div></div>';return true;}};
  window.apiPost=async(path,data)=>{
    AHFixture.requests.push([path,data]);
    if(path==="/webapp/player/profile")return {ok:true,player:data.target_uid==="7001"?AHFixture.record:AHFixture.other};
    if(path==="/webapp/pet-arena/ranking")return {ok:true,self:{position:4,you:true}};
    return {ok:true,slots:[]};
  };
  window.FieldRecord={openSelf:()=>PlayerProfile.open("7001",{source:"hub_profile"})};
  </script>
  ${before?"":scripts("js/player_identity_art.js",false)}
  ${scripts("js/player_appearance.js",before)}${scripts("js/player_profile.js",before)}
  ${scripts("js/hub_premium.js",before)}${scripts("js/home_nav.js",before)}
  <script>PlayerProfile.init({apiPost:window.apiPost,tg:Telegram.WebApp});</script>`;
}
const mimes={".js":"application/javascript",".css":"text/css",".svg":"image/svg+xml",".webp":"image/webp",".jpg":"image/jpeg",".png":"image/png"};
const server = createServer((request,response)=>{
  const u = new URL(request.url,"http://localhost"), before = u.searchParams.has("before");
  if(u.pathname==="/")return response.writeHead(200,{"Content-Type":"text/html"}).end(html(before));
  const path=resolve("."+u.pathname);
  if(!path.startsWith(process.cwd()+"/"))return response.writeHead(404).end();
  try {const bytes=read(path.slice(process.cwd().length+1),before);response.writeHead(200,{"Content-Type":mimes[extname(path)]||"application/octet-stream","Content-Length":bytes.length}).end(bytes);}
  catch {response.writeHead(404).end();}
});
await new Promise(done=>server.listen(0,"127.0.0.1",done));
const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
try {
  if(capture)mkdirSync(capture,{recursive:true});
  for(const width of [320,390,430]) {
    for(const before of [true,false]) {
      const page=await browser.newPage({viewport:{width,height:800},isMobile:true,hasTouch:true,reducedMotion:width===320?"reduce":"no-preference"});
      page.setDefaultTimeout(6000);
      const errors=[], requests=new Set();
      page.on("pageerror",err=>errors.push(err.message));
      page.on("request", req=>{if(req.url().includes("/player_identity/"))requests.add(new URL(req.url()).pathname);});
      await page.route("**/*",r=>r.request().url().startsWith(origin)?r.continue():r.abort());
      await page.goto(origin+(before?"?before=1":""));
      await page.locator("#openhub").click();
      const hub=page.locator("#hubBack");
      await hub.getByText("The Dead Relay",{exact:true}).waitFor();
      const avatar=hub.locator(".ah4-identity img");
      const src=await avatar.getAttribute("src");
      const frost=before?null:await page.evaluate(()=>AH_PLAYER_IDENTITY_ART.frostborn);
      assert.equal(src,before?"/assets/images/hub_v4/howler-insignia.webp":frost.avatar);
      assert.equal(await avatar.evaluate(i=>i.decode().then(()=>i.naturalWidth)),before?144:128);
      assert.ok(await hub.locator("#ahnHubScroll").evaluate(n=>n.scrollWidth<=n.clientWidth+1));
      if(capture)await page.screenshot({path:`${capture}/${before?"before":"after"}-hub-${width}.png`});
      await page.evaluate(()=>PlayerProfile.open("7001",{source:"hub_profile"}));
      const profile=page.locator("#playerProfileBack");
      await profile.getByText("Ash Winter",{exact:true}).waitFor();
      let art=profile.locator(before?".pp-skin":".pp-identity-portrait");
      assert.equal(await art.getAttribute("src"),before?newRecord.skin.img:frost.portrait);
      await art.evaluate(i=>i.decode());
      if(capture)await page.screenshot({path:`${capture}/${before?"before":"after"}-profile-${width}.png`});
      if(!before) {
        const home=await page.evaluate(()=>AH_PLAYER_IDENTITY_ART.lunarhowl);
        assert.equal(requests.size,2,"one avatar and one bust; registry must not preload other skins");
        await page.evaluate(()=>{AHFixture.record={...AHFixture.record,skin:null};projectFixture();});
        assert.equal(await art.getAttribute("src"),home.portrait,"data refresh swaps open self profile display");
        await page.evaluate(()=>{PlayerProfile.close();HomeNav.openHub();});
        assert.equal(await avatar.getAttribute("src"),home.avatar);
        await page.evaluate(()=>{__ahAlphaAccountSession={};dispatchEvent(new Event("ah:profile-updated"));});
        assert.equal(await avatar.getAttribute("src"),"/assets/images/hub_v4/howler-insignia.webp","old account art cannot bleed into new account");
        await page.route("**"+home.portrait,r=>r.abort());
        await page.evaluate(()=>PlayerProfile.open("7002",{source:"faction"}));
        art=profile.locator(".pp-identity-portrait");
        assert.equal(await art.getAttribute("src"),home.portrait,"a second player uses the second player's own data");
        // Remove the need to rely on an uncached failed network response for this branch.
        await art.evaluate(i=>i.dispatchEvent(new Event("error")));
        assert.equal(await art.getAttribute("src"),"/assets/player_identity/unavailable.svg");
        assert.ok((await page.evaluate(()=>AHFixture.requests.map(([p])=>p))).every(p=>!p.includes("/equip")&&!p.includes("/challenge")));
      }
      assert.deepEqual(errors,[]);
      await page.close();
    }
    console.log("PASS "+width+"px: baseline/candidate Hub and Field Record, identity re-render, account isolation, fallback and lazy asset budget.");
  }
} finally { await browser.close(); server.close(); }
