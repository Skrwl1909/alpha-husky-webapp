/** P3-B.1: production Hub markup, CSS, actual nav helpers, real guide + mocked authority. */
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
const { chromium }=createRequire(import.meta.url)("playwright");
const root=new URL("../",import.meta.url);
const read=path=>readFileSync(new URL(path,root),"utf8");
const index=read("index.html");
const hub=index.slice(index.indexOf('<div id="hubBack"'),index.indexOf("<!-- ✅ Character Sheet"));
assert.match(hub,/ahn-signal-card[\s\S]*id="hubSystemsDrawer"[\s\S]*aria-label="Progression"[\s\S]*data-reward-guide-open/);
assert.equal((hub.match(/class="ahn-node ahn-node--/g)||[]).length,3);
const nav=index.slice(index.indexOf("window.AH_NAV = window.AH_NAV ||"),index.indexOf("// ✅ HOME NAV WIRING"));
assert.match(nav,/function navCloseTop/);
const fixture=JSON.parse(read("tools/fixtures/reward_catalog_v1.json"));
// Only these test-only sources extend the fixture, to cover the existing
// navigation allowlist. They establish no production acquisition rules.
for (const [id,name] of [
  ["shop:rotation","Test rotation"],["shop:skins","Test skins"],
  ["progress:forge","Test forge"],["progress:badges","Test badges"]
]) {
  const source={...fixture.sources[0],id,name,note:"Fixture only"};
  fixture.sources.push(source);
  fixture.offers.push({...structuredClone(fixture.offers[0]),id:id+":fixture",sourceId:id});
}
fixture.rewards.push({id:"equipment:qa_replay_fangs",key:"qa_replay_fangs",kind:"equipment",name:"QA Replay Fangs",status:"registered",rarity:"uncommon",slot:"fangs",owned:false,quantity:0});
const payload={ok:true,catalog:fixture,availability:{lastHowlMode:true,lastHowlRewards:true}};
const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/css/hub_premium.css"><style>
body{margin:0;background:#050d14;color:#e9f7ff;font:14px system-ui,sans-serif}button{font:inherit}
.ah-panel{box-sizing:border-box}.ah-sheet-open{overflow:hidden}
</style></head><body><div id="app">${hub}</div>
<button id="showHub">Open Hub</button>
<script>
window.calls=[];window.fail=false;window.hold=false;window.release=null;window.routes=[];window.holdRoute=false;window.releaseRoute=null;window.alerts=[];
window.Telegram={WebApp:{initDataUnsafe:{user:{id:111}},BackButton:{show(){},hide(){},onClick(fn){window.tgBack=fn}},showAlert(msg){alerts.push(msg)}}};
window.alert=msg=>alerts.push(msg);
const tg=Telegram.WebApp;
(function(){${nav}})();
const hub=document.getElementById("hubBack");
window.HomeNav={openHub(){hub.style.display="flex";hub.querySelector("#ahnHubScroll").setAttribute("inert","");hub.querySelector("#hubSystemsDrawer").dataset.open="1";hub.querySelector("#hubSystemsDrawer").removeAttribute("inert");hub.querySelector("#hubSystemsDrawer").setAttribute("aria-hidden","false");document.body.classList.add("ah-sheet-open");navOpen("hubBack");},closeAll(){hub.style.display="none";document.body.classList.remove("ah-sheet-open");navClose("hubBack")}};
document.getElementById("showHub").onclick=()=>HomeNav.openHub();
window.ensureTacticalOpsLoaded=async()=>{if(window.holdRoute)await new Promise(r=>window.releaseRoute=r)};
window.ensureSkinsLoaded=async()=>{};
function route(name,args){routes.push({name,args,guide:RewardGuide.isOpen(),hub:hub.style.display});return true}
window.TacticalOps={loadServiceRecord:async()=>({}),open:()=>route("war-table")};
window.Quests={open:()=>route("quests")};
window.Shop={open:()=>route("shop")};
window.Forge={open:ctx=>route("forge",ctx)};
window.Skins={open:()=>route("skins")};
window.openBadgeWallModal=()=>route("badges");
const payload=${JSON.stringify(payload)};
window.replayFixture=null;
window.apiPost=async(path,body)=>{
  calls.push({path,body});
  if(path==="/webapp/player/profile")return {ok:true,player:{uid:body.target_uid,name:"Test Howler",level:9,badges:[],loadout:[],social:{}}};
  if(path==="/webapp/reward-catalog/state"){
    if(window.fail)throw Object.assign(new Error("unavailable"),{status:503});
    if(window.hold)await new Promise(r=>{window.release=r});
    return structuredClone(payload);
  }
  if(path==="/webapp/tactical-foundation/campaign/replay/guide"&&window.replayFixture)return structuredClone(window.replayFixture);
  throw new Error("unexpected path "+path);
};
</script><script src="/js/player_profile.js"></script>
<script>PlayerProfile.init({apiPost:window.apiPost,tg:Telegram.WebApp})</script>
<script src="/js/reward_guide_shell.js"></script></body></html>`;
const files=new Set(["/css/hub_premium.css","/js/player_profile.js","/js/reward_guide_shell.js","/js/reward_guide_v1.js","/js/reward_catalog_v1.js","/js/campaign_ladder_model.js","/js/campaign_replay_model.js"]);
const server=createServer((req,res)=>{
  const path=new URL(req.url,"http://localhost").pathname;
  if(path==="/"){res.setHeader("Content-Type","text/html");res.end(html)}
  else if(files.has(path)){res.setHeader("Content-Type",path.endsWith(".css")?"text/css":"text/javascript");res.end(readFileSync(new URL(path.slice(1),root)))}
  else{res.statusCode=404;res.end()}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true,...(process.env.P3B_CHROMIUM_PATH?{executablePath:process.env.P3B_CHROMIUM_PATH,args:["--no-sandbox"]}:{})});
try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:"+server.address().port);
  const guide=page.locator("#rewardGuideBack");
  const launch=page.locator("[data-reward-guide-open]");
  const requests=()=>page.evaluate(()=>calls.filter(x=>x.path==="/webapp/reward-catalog/state"));
  const openHub=async()=>{await page.waitForFunction(()=>!AH_NAV.ignoreNextPop);await page.evaluate(()=>HomeNav.openHub());await launch.waitFor()};
  const openGuide=async()=>{await launch.click();await guide.getByRole("button",{name:"Find a reward"}).waitFor()};
  const backHub=async()=>{await guide.getByRole("button",{name:"Back to Hub"}).click();assert.equal(await guide.isVisible(),false);assert.equal(await page.locator("#hubBack").isVisible(),true)};
  // Identity Records retains all its normal content, with no guide or requests
  // in self, character and public profile entry points.
  for(const [uid,source] of [["111","hub_profile"],["111","character"],["222","howlboard"]]){
    await page.evaluate(([uid,source])=>PlayerProfile.open(uid,{source}),[uid,source]);
    assert.equal(await page.locator("#playerProfileBack .pp-reward-guide").count(),0);
    assert.equal(await page.locator("#playerProfileBack").getByText("Displayed Badges").count(),1);
    await page.evaluate(()=>PlayerProfile.close());
    await page.waitForFunction(()=>!AH_NAV.ignoreNextPop);
  }
  assert.deepEqual(await requests(),[]);
  await openHub();
  for(const width of [320,360,390,430,768]){
    await page.setViewportSize({width,height:844});
    assert.ok(await launch.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.top>=0&&r.right<=innerWidth+1}));
    assert.ok(await launch.evaluate(e=>e.scrollWidth<=e.clientWidth+2));
    assert.ok(await page.locator("#ahnHubScroll").evaluate(e=>e.scrollWidth<=e.clientWidth+2));
  }
  await page.setViewportSize({width:390,height:844});
  if(process.env.P3B_SCREENSHOT)await page.screenshot({path:process.env.P3B_SCREENSHOT.replace(/\.png$/,"-hub.png")});
  await openGuide();
  assert.deepEqual(await page.evaluate(()=>AH_NAV.stack),["hubBack","rewardGuideBack"]);
  assert.deepEqual(await requests(),[{path:"/webapp/reward-catalog/state",body:{}}]);
  assert.equal(await guide.evaluate(e=>e.matches(":modal")),true);
  await guide.getByRole("button",{name:"Browse sources"}).click();
  const search=guide.getByRole("searchbox");
  await search.fill("Last Howl");
  await guide.locator(".rg-summary").filter({hasText:"Last Howl"}).click();
  await guide.locator(".rg-detail").getByText("At least 3 completed waves",{exact:false}).waitFor();
  assert.match(await guide.locator(".rg-detail").innerText(),/Best 3 runs count/);
  assert.match(await guide.locator(".rg-detail").innerText(),/Weekly:/);
  assert.equal(await guide.locator(".rg-panel button").filter({hasText:/claim|buy|roll/i}).count(),0);
  for(const width of [320,360,390,430,768]){
    await page.setViewportSize({width,height:844});
    assert.ok(await guide.locator(".rg-panel").evaluate(e=>e.scrollWidth<=e.clientWidth+2),"guide overflows "+width);
    assert.ok(await guide.evaluate(e=>e.getBoundingClientRect().width<=innerWidth+1));
  }
  await page.setViewportSize({width:390,height:844});
  if(process.env.P3B_SCREENSHOT)await page.screenshot({path:process.env.P3B_SCREENSHOT});
  await backHub();
  assert.equal(await launch.evaluate(e=>e===document.activeElement),true);
  // Header X, native Escape, Telegram Back and browser Back each release the
  // mounted guide exactly once, while keeping the underlying Hub.
  await openGuide();await guide.getByRole("button",{name:"Close Reward Guide"}).click();
  assert.equal(await guide.isVisible(),false);
  await openGuide();await page.keyboard.press("Escape");await guide.waitFor({state:"hidden"});
  await openGuide();await page.evaluate(()=>tgBack());assert.equal(await guide.isVisible(),false);
  await openGuide();await page.evaluate(()=>history.back());await guide.waitFor({state:"hidden"});
  await page.waitForFunction(()=>AH_NAV.stack.length===1&&history.state?.__ahNav===1);
  assert.deepEqual(await page.evaluate(()=>AH_NAV.stack),["hubBack"]);
  await page.evaluate(()=>history.back());await page.locator("#hubBack").waitFor({state:"hidden"});
  assert.deepEqual(await page.evaluate(()=>AH_NAV.stack),[]);
  // Re-open and retry without reusing stale results.
  await openHub();await page.evaluate(()=>window.fail=true);await launch.click();
  await guide.getByText("Reward Guide is temporarily unavailable.",{exact:false}).waitFor();
  await page.evaluate(()=>window.fail=false);await guide.getByRole("button",{name:"Try again"}).click();
  await guide.getByRole("button",{name:"Find a reward"}).waitFor();await backHub();
  // An old request after close cannot overwrite a fresh open.
  await page.evaluate(()=>{window.hold=true;window.release=null});await launch.click();
  await page.waitForFunction(()=>typeof window.release==="function");
  await backHub();await page.evaluate(()=>{window.hold=false;window.oldRelease=window.release});
  await openGuide();await page.evaluate(()=>window.oldRelease());
  await guide.getByRole("button",{name:"Find a reward"}).waitFor();await backHub();
  // Account switch while a read is pending disposes all private content.
  await page.evaluate(()=>{window.hold=true;window.release=null});
  await launch.click();await page.waitForFunction(()=>typeof window.release==="function");
  await page.evaluate(()=>{window.__ahAlphaAccountSession={sessionToken:"new-test-session"};window.dispatchEvent(new Event("ah:session-state-changed"));window.release();window.hold=false});
  assert.equal(await guide.isVisible(),false);assert.equal(await guide.locator(".rg-panel").count(),0);
  // Standalone authenticated browser account (not dependent on Telegram UID).
  await page.evaluate(()=>{window.Telegram.WebApp.initDataUnsafe={};});
  await openGuide();
  // A prepared lazy route becomes stale if the user backs out before loading.
  await guide.getByRole("button",{name:"Browse sources"}).click();
  await search.fill("Last Howl");await guide.locator(".rg-summary").filter({hasText:"Last Howl"}).click();
  await page.evaluate(()=>{window.holdRoute=true;window.releaseRoute=null});
  await guide.getByRole("button",{name:"Open War Table",exact:true}).first().click();
  await page.waitForFunction(()=>typeof window.releaseRoute==="function");await backHub();
  await page.evaluate(()=>{window.releaseRoute();window.holdRoute=false});
  assert.equal(await page.evaluate(()=>routes.length),0);
  // Unavailable destination leaves the guide and Hub intact and offers retry.
  await openGuide();await guide.getByRole("button",{name:"Browse sources"}).click();
  await search.fill("Signal Found");await guide.locator(".rg-summary").filter({hasText:"Signal Found"}).click();
  await page.evaluate(()=>{window.savedQuests=window.Quests;delete window.Quests});
  await guide.getByRole("button",{name:"Open Quest Board",exact:true}).first().click();
  await guide.getByText("Source screen is unavailable.",{exact:false}).waitFor();
  assert.equal(await guide.isVisible(),true);assert.equal(await page.locator("#hubBack").isVisible(),true);
  await page.evaluate(()=>{window.Quests=window.savedQuests});
  await guide.getByRole("button",{name:"Try again"}).click();
  await guide.getByRole("button",{name:"Find a reward"}).waitFor();await backHub();
  // Every allowlisted destination uses its existing open method, never an
  // economy action. UI test fixtures are not claims about live availability.
  for(const [query,button,name] of [
    ["Last Howl","Open War Table","war-table"],
    ["Signal Found","Open Quest Board","quests"],
    ["Test rotation","Open Shop","shop"],
    ["Test forge","Open Forge","forge"],
    ["Test skins","Open Wardrobe · Skins","skins"],
    ["Test badges","Open Wardrobe","badges"]
  ]){
    await openGuide();await guide.getByRole("button",{name:"Browse sources"}).click();
    await search.fill(query);await guide.locator(".rg-summary").filter({hasText:query}).first().click();
    await guide.getByRole("button",{name:button,exact:true}).first().click();
    await page.waitForFunction(name=>routes.at(-1)?.name===name,name);
    assert.equal(await guide.isVisible(),false);
    const opened=await page.evaluate(()=>routes.at(-1));
    assert.equal(opened.guide,false);assert.equal(opened.hub,"none");
    if(name==="forge")assert.equal(opened.args.buildingId,"forgotten_tokens_vault_forge");
    await openHub();
  }
  assert.equal((await requests()).every(r=>Object.keys(r.body).length===0),true);
  // Closing the parent/returning home invalidates the guide even without a
  // direct close-button click.
  await openGuide();await page.evaluate(()=>HomeNav.closeAll());await guide.waitFor({state:"hidden"});
  assert.equal(await guide.locator(".rg-panel").count(),0);
  await page.evaluate(()=>RewardGuide.close());
  const replay={weekId:4,available:10,used:3,remaining:7,resetAt:1797897600,gearPity:12,winsTotal:5,weeklyGearDropped:false,
    operations:[{id:"op01",unlocked:true,slots:["weapon","fangs"],missions:["broken-signal-breach","broken-signal-commander"],supplyWins:3},
      {id:"op03",unlocked:false,slots:["cloak"],missions:[],supplyWins:0}],
    reward:{xp:10,bones:25,scrap:1,pityAt:30,equipmentChance:0.03,shardEvery:2,runeDustEvery:5},pendingGear:[],receipts:[],enabled:true};
  async function replayView(data){
    await page.evaluate(replay=>{window.replayFixture={ok:true,replay};},data);
    await openHub();await openGuide();
    const section=guide.getByLabel("Campaign Replay rewards");
    await section.locator("summary").click();
    return section;
  }
  let section=await replayView(replay);
  assert.match(await section.innerText(),/12 \/ 30 eligible rolls/);
  assert.match(await section.innerText(),/3% is the chance to get any equipment/);
  assert.match(await section.innerText(),/Next shard for your chosen slot in 1 rewarded win/);
  assert.match(await section.innerText(),/Can roll slot gear with an eligible rewarded win: Breach/);
  assert.doesNotMatch(await section.innerText(),/Can roll slot gear[^\n]*Signal Commander|Target slots: Cloak/);
  await backHub();
  section=await replayView({...replay,weeklyGearDropped:true,gearPity:0});
  assert.match(await section.innerText(),/Weekly equipment already awarded/);
  assert.doesNotMatch(await section.innerText(),/Can roll slot gear/);
  await backHub();
  section=await replayView({...replay,available:3,used:3,remaining:0});
  assert.match(await section.innerText(),/No rewarded wins left this week/);
  assert.doesNotMatch(await section.innerText(),/Can roll slot gear/);
  await backHub();
  section=await replayView({enabled:false});
  assert.match(await section.innerText(),/New rewarded replays are paused/);
  assert.doesNotMatch(await section.innerText(),/3%|Target slots/);
  await backHub();
  section=await replayView({...replay,gearPools:{weapon:[],fangs:["qa_replay_fangs"]}});
  assert.match(await section.innerText(),/No confirmed eligible equipment pool/);
  await section.getByRole("button",{name:"QA Replay Fangs",exact:true}).click();
  const item=guide.locator('[data-reward-id="equipment:qa_replay_fangs"]');
  await item.getByText("Campaign Replay · Operation 01 · target Fangs").waitFor();
  const itemText=await item.innerText();
  assert.match(itemText,/Eligible encounters: Breach/);
  assert.doesNotMatch(itemText,/Eligible encounters: .*Signal Commander|No verified acquisition rule/);
  assert.match(itemText,/exact item odds are not shown/);
  await backHub();
  section=await replayView({...replay,gearPools:{cloak:["qa_replay_fangs"]}});
  assert.equal(await section.getByRole("button",{name:"QA Replay Fangs",exact:true}).count(),0);
  await backHub();
  section=await replayView({...replay,gearPools:{weapon:[],fangs:[]}});
  assert.doesNotMatch(await section.innerText(),/Can roll slot gear/);
  await backHub();
  section=await replayView({enabled:false,gearPools:{fangs:["qa_replay_fangs"]}});
  assert.equal(await section.getByRole("button",{name:"QA Replay Fangs",exact:true}).count(),0);
  await backHub();
  assert.deepEqual(errors,[]);
  console.log("PASS P3-B.1 Hub markup + mobile 320/360/390/430/768, private read-only, self/public profile removal, six routes, retry, stale account/request/route, native/Telegram/browser Back");
}finally{await browser.close();await new Promise(r=>server.close(r))}
