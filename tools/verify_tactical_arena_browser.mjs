/** Real Tactical Ops production bundle / War Table UI, optional signed isolated backend. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {gunzipSync} from "node:zlib";
import {createServer} from "node:http";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";
import {captureFrames} from "./combat_presentation_qa/capture_frames.mjs";
const root=fileURLToPath(new URL("../",import.meta.url));
const capture=process.env.ARENA_QA_CAPTURE;
const mobileClosure=process.env.ARENA_QA_BASELINE!=="392";
const target=process.env.ARENA_QA_BACKEND?JSON.parse(await fs.readFile(process.env.ARENA_QA_BACKEND,"utf8")):null;
const hybridQA=process.env.ARENA_QA_HYBRID;
const factoryFinish=process.env.ARENA_QA_FACTORY_FINISH==="1";
const ownTestSkin=process.env.ARENA_QA_FACTORY_SKIN==="lunarhowl"?"lunarhowl":"frostborn";
const ownTestAtlas=ownTestSkin==="lunarhowl"?"default_combat_v1_living_v1":"frostborn_v1_living_v1";
const ranking=process.env.ARENA_QA_RANKING==="1";
const competition=process.env.ARENA_QA_COMPETITION==="1";
if(target&&!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(target.url))throw Error("Backend QA must be isolated loopback.");
if(competition&&!target?.opponentInitData)throw Error("Competition QA requires two signed loopback fixtures.");
const stored=target?null:JSON.parse(gunzipSync(await fs.readFile(new URL("./fixtures/tactical-arena-v1-browser.json.gz",import.meta.url))));
const records=[];
let simulateOff=false,command=0,phase="initial",failPreview=false,freshness="outdated";
const apiLog=[];
const stylesheet="/css/tactical_arena_v1.css";
let stylesheetRequests=0;
const MIMES={".css":"text/css",".js":"application/javascript",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".mp4":"video/mp4"};
const pageCode=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><script src="/js/tactical_ops.js"></script><script>
if (${Boolean(hybridQA)}) {
 window.__ahAlphaAccountSession="tactical-arena-qa-isolated";
 window.__AH_PROFILE_SESSION_REF__=window.__ahAlphaAccountSession;
 window.__PROFILE__={tacticalEquippedSkinKey:${JSON.stringify(ownTestSkin)}};
}
window.apiPost=async(path,body={})=>{
 const r=await fetch("/__api"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 const data=await r.json();
 if(!r.ok)throw {status:r.status,data};
 return data;
};
TacticalOps.init({apiPost:window.apiPost});
TacticalOps.open();
</script>`;
function lookup(path,body){
 const action=path.replace("/webapp/tactical-arena/","");
 if(path.endsWith("/tactical-foundation/state")){
  const v=structuredClone(stored.find(x=>x.path===path).result);
  if((simulateOff&&command===0)||phase==="legacy") delete v.data.tacticalArenaV1;
  return v;
 }
 if(action==="state"){
  const v=structuredClone(stored.find(x=>x.path===path).result);
  if(simulateOff){v.enabled=false;v.challenger=null;v.opponents=[];}
  if(phase==="progression"){
   const squadIds=v.challenger.squadIds;
   v.published=true;
   v.competition={build:{savedSquadIds:squadIds,published:{name:"Owner sample build",squadIds,composition:["Howler","CNC","Shadow"],available:true,
    freshness,statChanges:freshness==="outdated"?[{unit:"alpha",stat:"atk",published:28,current:29}]:[]}},history:[]};
  }
  if(command>0)v.match=stored.filter(x=>x.path.endsWith("/tactical-arena/command"))[command-1].result.match;
  return v;
 }
 if(action==="publish"&&phase==="progression") { freshness="current";return {ok:true}; }
 if(action==="command") {
  const entry=stored.filter(x=>x.path===path)[command];
  assert.deepEqual(body,entry.body);
  command++;
  return entry.result;
 }
 const hit=stored.find(x=>x.path===path&&JSON.stringify(body)===JSON.stringify(x.body))??stored.find(x=>x.path===path);
 return hit?.result??{ok:false,code:"fixture_unavailable"};
}
const app=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,"http://local").pathname;
  if(path==="/"){res.setHeader("Content-Type","text/html; charset=utf-8");res.end(pageCode);return;}
  if(path.startsWith("/__api/")){
   let content="";for await(const chunk of req)content+=chunk;
   const body=JSON.parse(content),route=path.slice(6);
   let result,status=200;
   apiLog.push({route,body});
   if(failPreview&&route.endsWith("/tactical-arena/preview")){
    status=422;result={ok:false,code:"arena_companion_unsupported",details:{private:"must-not-render"}};
   }else if(target){
    const initData=competition&&req.headers["x-qa-signer"]==="defender"?target.opponentInitData:target.initData;
    const r=await fetch(target.url+route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,initData})});
    status=r.status;result=await r.json();
    if(capture && ((!simulateOff&&phase!=="legacy")||route.endsWith("/tactical-arena/command")||route.endsWith("/tactical-arena/replay")))records.push({path:route,body,result});
    if(route.endsWith("/tactical-arena/command"))command++;
    if(phase==="legacy"&&route.endsWith("/tactical-foundation/state")&&result.data)delete result.data.tacticalArenaV1;
   }else result=lookup(route,body);
   res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(result));return;
  }
  if(path!==stylesheet&&!/^\/(?:js\/tactical_ops\.js|images\/[\w./-]+|assets\/[\w./-]+)$/.test(path)||path.split("/").includes("..")){res.writeHead(404).end();return;}
  if(path===stylesheet)stylesheetRequests++;
  const file=resolve(root,path.slice(1));const ext=path.slice(path.lastIndexOf("."));
  res.writeHead(200,{"Content-Type":MIMES[ext]??"application/octet-stream"}).end(await fs.readFile(file));
 }catch(e){if(!res.headersSent)res.writeHead(500);res.end(String(e));}
});
await new Promise(ok=>app.listen(0,"127.0.0.1",ok));
const url="http://127.0.0.1:"+app.address().port+"/";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
const out=process.env.ARENA_QA_SHOTS;
const duelWidth=Number(process.env.ARENA_QA_WIDTH??390);
const video=process.env.ARENA_QA_VIDEO;
const duelHeight=Number(process.env.ARENA_QA_HEIGHT??(duelWidth<360?720:844));
if(video)await fs.mkdir(video,{recursive:true});
if(out)await fs.mkdir(out,{recursive:true});
const launches=[];
async function open(width=390, signer="attacker"){
 const page=await browser.newPage({viewport:{width,height:width===duelWidth?duelHeight:width<360?720:844},isMobile:true,hasTouch:true,reducedMotion:process.env.ARENA_QA_MOTION==="1"?"no-preference":"reduce",...(video&&phase!=="legacy"?{recordVideo:{dir:video,size:{width:390,height:844}}}:{}),...(competition?{extraHTTPHeaders:{"x-qa-signer":signer}}:{})});
 if(process.env.ARENA_QA_INSETS==="1")await page.addInitScript(()=>document.addEventListener("DOMContentLoaded",()=>{
   document.documentElement.style.setProperty("--tg-safe-area-inset-top","24px");
   document.documentElement.style.setProperty("--tg-content-safe-area-inset-top","28px");
 }));
 if(process.env.ARENA_QA_LITE==="1")await page.addInitScript(()=>document.addEventListener("DOMContentLoaded",()=>document.documentElement.classList.add("ah-perf-lite")));
 const errors=[];page.on("pageerror",e=>errors.push(e.message));launches.push(errors);
 // Existing fonts are optionally loaded by the host; no other live origins in QA.
 await page.route("**/*",route=>route.request().url().startsWith(url)?route.continue():route.abort());
 await page.goto(url);page.setDefaultTimeout(9000);
 await page.getByRole("button",{name:"Browse Challenges",exact:true}).waitFor().catch(async e=>{console.error("OPEN",await page.locator("body").innerText(),errors,apiLog.slice(-5));throw e;});
 return page;
}
async function challenges(page){await page.getByRole("button",{name:"Browse Challenges",exact:true}).tap();await page.getByRole("region",{name:"Challenges directory"}).waitFor();}
async function toggle(on){
 simulateOff=!on;
 if(target && process.env.ARENA_QA_TOGGLE==="1"){
   const r=await fetch(target.url+"/test-only/toggle/"+(on?"on":"off"),{method:"POST"});
   assert.equal(r.status,200);
   assert.equal((await r.json()).playerStoreUnchanged,true,"Arena may not mutate ordinary user stores");
 }
}
async function verifyArenaInsets(page){
 if(process.env.ARENA_QA_INSETS){
   const telegram=process.env.ARENA_QA_INSETS==="1";
   const screen=page.locator(".t-arena-screen");
   async function assertInset(top,right,bottom){
     const view=await screen.boundingBox();
     assert.ok(view.y>=top,"Safe top belongs to the scrollport, not scrollable padding");
     assert.ok(view.x+view.width<=page.viewportSize().width-right+1,"Safe right bounds the scrollport");
     assert.ok(view.y+view.height<=page.viewportSize().height-bottom+1,"Safe bottom bounds the scrollport");
   }
   await page.evaluate((tg)=>{
     const r=document.documentElement.style;
     r.setProperty("--ah-safe-right","11px");
     r.setProperty("--ah-safe-bottom","24px");
     if(!tg)r.setProperty("--ah-safe-top","32px");
   },telegram);
   const top=telegram?52:32;
   await assertInset(top,11,24);
   const back=page.getByRole("button",{name:"War Table",exact:true});
   assert.ok((await back.boundingBox()).y>=top && (await back.boundingBox()).height>=44);
   if(out)await page.screenshot({path:resolve(out,telegram?"arena-telegram-safe-top.png":"arena-standalone-safe-top.png")});
   const fullViewport=page.viewportSize();
   await page.setViewportSize({...fullViewport,height:Math.min(550,fullViewport.height)});
   assert.ok(await screen.evaluate(e=>{e.scrollTop=130;return e.scrollTop>0;}),"This test must exercise real scroll");
   await assertInset(top,11,24);
   await screen.evaluate(e=>e.scrollTop=0);
   await page.evaluate((tg)=>{
     document.documentElement.style.setProperty(tg?"--tg-content-safe-area-inset-top":"--ah-safe-top",tg?"44px":"48px");
   },telegram);
   await assertInset(telegram?68:48,11,24);
   await page.setViewportSize(fullViewport);
   await back.tap();
   await screen.waitFor({state:"hidden"});
   const entry=page.getByRole("button",{name:"Open Tactical Arena",exact:true});
   if(!await entry.isVisible())await challenges(page);
   await entry.tap();
   await screen.waitFor();
   await assertInset(telegram?68:48,11,24);
   console.log("PASS Arena",telegram?"Telegram":"standalone","safe scrollport on scroll, inset changes and War Table return");
 }
}
async function competitionFlow(){
 const button=(page,name)=>page.getByRole("button",{name,exact:true});
 async function openArena(p){await challenges(p);await button(p,"Open Tactical Arena").tap();}
 async function publish(p){
  const writes=()=>apiLog.filter(x=>x.route.endsWith("/publish")).length;
  const before=writes();
  const section=p.getByRole("region",{name:"Squad publication"});
  await section.getByText("Private — not published",{exact:true}).waitFor();
  await section.getByText(/AI takes your turns/).waitFor();
  await button(p,"Publish squad…").tap();
  await section.getByRole("group",{name:"Review publication"}).waitFor();
  assert.equal(writes(),before,"Opening review must not publish");
  await button(p,"Cancel").tap();
  assert.equal(writes(),before,"Cancel must not publish");
  await button(p,"Publish squad…").tap();
  await button(p,"Confirm publication").tap();
  await p.getByText("Build published for new challenges.").waitFor();
  assert.equal(writes(),before+1,"One explicit confirmation issues one publish write");
  await section.getByText("Published — available to challenge",{exact:true}).waitFor();
 }
 const setup=async(p,checkInsets=false)=>{
  await openArena(p);
  if(checkInsets)await verifyArenaInsets(p);
  await button(p,"My Build").tap();
  await button(p,"Squad slot 3: Shadow").tap();
  await p.getByRole("group",{name:"Available fighters"}).getByRole("button",{name:"Equipped companion"}).tap();
  await button(p,"Save build").tap();
  await p.getByText("Build saved privately.").waitFor();
  return p;
 };
 // The standard War Table boot may initialize an empty fixture's Foundation record.
 // Pin both stores after that boot, before any competitive action.
 const d=await open(duelWidth,"defender");
 let a=await open(duelWidth,"attacker");
 await toggle(true);
 await setup(d,true);
 await setup(a);
 if(ranking){
   await button(a,"Ranking").tap();
   await a.getByText("No ranked finishers yet. Find a player squad to earn a place.").waitFor();
 }
 await a.close();a=await open(duelWidth);await openArena(a);
 await button(a,"Squad slot 3: Equipped companion").waitFor();
 assert.equal(await a.getByRole("combobox",{name:"Opponent"}).locator("option").count(),3);
 await button(a,"My Build").tap();await publish(a);
 await publish(d);
 await button(d,"See defense results").tap();
 await d.getByRole("heading",{name:"Battle History",exact:true}).waitFor();
 await button(d,"My Build").tap();
 await d.getByRole("region",{name:"Squad publication"}).waitFor();
 if(out){
   await d.waitForFunction(()=>[...document.querySelectorAll("button")].some(b=>b.textContent.trim()==="Update snapshot…"&&!b.disabled));
   await d.screenshot({path:resolve(out,"competition-my-build.png")});
 }
 for(const page of [a,d])assert.ok(await page.locator(".t-arena-screen").evaluate(el=>el.scrollWidth<=el.clientWidth));
 await button(a,"Battle").tap();
 await button(a,"Refresh opponents").tap();
 const p=a.getByRole("combobox",{name:"Opponent"});
 await p.locator("option").getByText(/^Player build/).waitFor({state:"attached"});
 await p.selectOption({index:0});
 await a.getByText("Challenge a saved player squad controlled by AI. No waiting for its owner.").waitFor();
 if(ranking)await a.getByText("Ranked duel",{exact:true}).waitFor();
 const start=a.waitForResponse(r=>r.url().endsWith("/tactical-arena/start"));
 await button(a,"Deploy").tap();
 const match=(await (await start).json()).match;
 assert.equal(match.opponent.training,false);
 if(ranking)assert.deepEqual(match.ranking,{rated:true,change:null});
 await button(d,"Remove snapshot").tap();
 await d.getByText("Build withdrawn. Accepted duels are unchanged.").waitFor();
 await a.close();a=await open(duelWidth);await button(a,"Resume Tactical Arena").tap();
 let result;
 for(let n=0;n<45;n++){
  const ack=a.waitForResponse(r=>r.url().endsWith("/tactical-arena/command"));
  await button(a,"End turn").tap();
  const changed=(await (await ack).json()).match;
  assert.equal(changed.id,match.id);
  if(changed.result){result=changed.result;break;}
 }
 assert.ok(result);
 const finished=a.getByRole("region",{name:"Duel result"});
 await finished.waitFor();
 if(ranking){
   await finished.getByLabel("Rating change").waitFor();
   assert.match(await finished.getByLabel("Rating change").innerText(),/[+-]16 rating/);
   if(out)await a.screenshot({path:resolve(out,"ranking-match-result.png")});
 }
 await button(a,"Choose another opponent").tap();
 await button(a,"Battle History").tap();
 await a.getByRole("region",{name:"Recent duels"}).getByText(/^Attack · /).waitFor();
 await button(a,"Replay duel").tap();
 await a.getByRole("region",{name:"Recorded duel replay"}).waitFor();
 await button(a,"Close replay").tap();
 await button(d,"Battle History").tap();
 await d.getByRole("region",{name:"Recent duels"}).getByText(/^Defense · /).waitFor();
 assert.equal(await button(d,"Replay duel").count(),0);
 if(out)await d.screenshot({path:resolve(out,"competition-defense-history.png")});
 if(ranking){
   await button(a,"Ranking").tap();
   const own=a.getByRole("region",{name:"Tactical Arena ranking"});
   await own.getByRole("list",{name:"Top 3"}).getByText("You",{exact:true}).waitFor();
   assert.match(await own.getByText(/Your position/).innerText(),/#1/);
   await button(d,"Ranking").tap();
   const rivals=d.getByRole("region",{name:"Tactical Arena ranking"});
   await rivals.getByText("Complete a ranked duel to place.").waitFor();
   const rankedFight=rivals.getByRole("button",{name:/^Challenge Player build/});
   assert.ok(await rankedFight.evaluate(el=>el.scrollWidth<=el.clientWidth&&el.getBoundingClientRect().height>=44&&getComputedStyle(el).whiteSpace==="nowrap"),"Podium CTA fits in one line and remains touch-sized");
   await rankedFight.tap();
   await d.getByText("Ranked duel",{exact:true}).waitFor();
 }else await button(d,"Counter-challenge").tap();
 const counter=d.waitForResponse(r=>r.url().endsWith("/tactical-arena/start"));
 await button(d,"Deploy").tap();
 const reply=(await (await counter).json()).match;
 assert.notEqual(reply.id,match.id);assert.equal(reply.opponent.training,false);
 if(ranking){
   assert.deepEqual(reply.ranking,{rated:true,change:null});
   for(let n=0;n<45;n++){
     const ack=d.waitForResponse(r=>r.url().endsWith("/tactical-arena/command"));
     await button(d,"End turn").tap();
     const changed=(await (await ack).json()).match;
     assert.equal(changed.id,reply.id);
     if(changed.result)break;
   }
   await d.getByLabel("Rating change").waitFor();
   await button(d,"Choose another opponent").tap();
   await button(d,"Ranking").tap();
   const podium=d.getByRole("list",{name:"Top 3"});
   await podium.getByText("You",{exact:true}).waitFor();
   assert.equal(await podium.getByRole("listitem").count(),2);
   assert.equal(await d.locator(".t-arena-screen").evaluate(el=>el.scrollWidth<=el.clientWidth),true);
   if(out)await d.screenshot({path:resolve(out,"ranking-podium.png")});
   console.log("PASS Tactical Ranking mobile "+duelWidth+"px: preflight rated label, genuine terminal receipt, self place, two-player podium and challenge from ranking.");
 }
 for(const errors of launches)assert.deepEqual(errors,[]);
 if(video){const av=a.video(),dv=d.video();await a.close();await d.close();await av?.saveAs(resolve(video,"competition-attack-replay.webm"));await dv?.saveAs(resolve(video,"competition-defense-revenge.webm"));}
 if(process.env.ARENA_QA_TOGGLE==="1")await toggle(false);
 console.log("PASS signed two-player Arena (mobile "+duelWidth+"px): private saved build, published challenge, withdrawn defense stays frozen, resume, historical replay and counter-challenge.");
}
try{
 if(process.env.ARENA_QA_PROGRESSION==="1"){
  assert.ok(!target,"Projection browser fixtures run separately from signed server cases");
  phase="progression";
  const p=await open(duelWidth);
  await challenges(p);
  await p.getByRole("button",{name:"Open Tactical Arena",exact:true}).tap();
  await p.getByRole("button",{name:"My Build",exact:true}).tap();
  await p.getByText("Published build is out of date.",{exact:true}).waitFor();
  await p.getByText(/Projected stats, published → current: Alpha ATK 28 → 29/).waitFor();
  const update=p.getByRole("button",{name:"Update snapshot…",exact:true});
  await update.tap();
  assert.equal(apiLog.filter(x=>x.route.endsWith("/publish")).length,0,"No write before explicit confirmation");
  await p.getByRole("button",{name:"Confirm publication",exact:true}).tap();
  await p.getByText("Build published for new challenges.",{exact:true}).waitFor();
  assert.equal(await p.getByText("Published build is out of date.",{exact:true}).count(),0);
  assert.equal(apiLog.filter(x=>x.route.endsWith("/publish")).length,1);
  assert.ok(await p.locator(".t-arena-screen").evaluate(el=>el.scrollWidth<=el.clientWidth));
  console.log("PASS Tactical Arena progression feedback: confirms Update snapshot, clear stale status and real projected stat delta at "+duelWidth+" px");
 }else if(competition){
  await competitionFlow();
 }else{
 phase="legacy";
 for(const width of [320,360,430]){
  const page=await open(width);await challenges(page);
  assert.equal(await page.getByRole("region",{name:"Tactical Arena",exact:true}).count(),0);
  assert.equal(await page.locator('link[href^="'+stylesheet+'?v="]').count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.close();
 }
 assert.equal(apiLog.filter(x=>x.route.includes("/tactical-arena/")).length,0,"No speculative Arena API on old clients.");
 assert.equal(stylesheetRequests,0,"No Arena asset request before the server grants capability.");
 phase="initial";
 await toggle(true);
 let page=await open(duelWidth);
 if(!mobileClosure)await challenges(page);
 else {
  const entry=page.getByRole("region",{name:"Tactical Arena",exact:true});
  await entry.getByRole("button",{name:"Open Tactical Arena",exact:true}).waitFor();
  assert.ok(await page.locator('.t-command-pane[aria-label="Command overview"]').getByRole("region",{name:"Tactical Arena",exact:true}).count(),"Arena reachable without browsing Challenges");
  const prioritization=await entry.evaluate(el=>{
   const first=el.parentElement.querySelector('[data-first-reward-opportunity]');
   return !first||Boolean(first.compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING);
  });
  assert.ok(prioritization,"First Session's next operation retains priority over the Arena");
  await entry.locator(".t-arena-discovery-art").evaluate(async img=>{await img.decode();});
  if(out){await entry.scrollIntoViewIfNeeded();await page.screenshot({path:resolve(out,"war-table-arena-entry.png")});}
 }
 await page.getByRole("button",{name:"Open Tactical Arena",exact:true}).tap();
 await page.getByRole("heading",{name:"Prepare your squad"}).waitFor();
 assert.equal(await page.getByRole("group",{name:"Squad slots"}).getByRole("button").count(),3);
 assert.equal(await page.getByRole("checkbox").count(),0,"No developer checkbox controls");
 await verifyArenaInsets(page);
 if((target&&process.env.ARENA_QA_SQUAD!=="shadow")||(!target&&stored.find(x=>x.path.endsWith("/tactical-arena/start"))?.body?.squadIds?.some(x=>x.startsWith("pet:")))){
   await page.getByRole("button",{name:/^Squad slot 3: Shadow$/i}).tap();
   const available=page.getByRole("group",{name:"Available fighters"});
   assert.ok(await available.getByRole("button",{name:"CNC",exact:true}).isDisabled(),"Cannot duplicate a fighter");
   await available.getByRole("button",{name:/HUSKY|COMPANION/i}).tap();
   assert.equal(await available.count(),0);
 }
 await page.getByRole("combobox",{name:/^Opponent(?:\s|$)/}).selectOption("control");
 const deploy=page.getByRole("button",{name:"Deploy",exact:true});
 await page.waitForFunction(()=>!Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==="Deploy")?.disabled);
 assert.match(await page.locator(".t-arena-opponent").innerText(),/training/i);
 assert.equal(await page.getByText("Build details",{exact:true}).count(),6);
 assert.equal(await page.locator(".t-arena-roster details[open]").count(),0);
 failPreview=true;
 await page.getByRole("combobox",{name:/^Opponent(?:\s|$)/}).selectOption("reach");
 assert.equal(await deploy.isDisabled(),true,"previous opponent preview cannot authorize Deploy");
 const alert=page.getByRole("alert").filter({hasText:"arena_companion_unsupported"});
 await alert.waitFor();
 assert.match(await alert.innerText(),/choose|pick/i);
 assert.doesNotMatch(await page.locator("body").innerText(),/must-not-render/);
 assert.equal(await deploy.isDisabled(),true);
 failPreview=false;
 await page.getByRole("button",{name:"Retry build preview"}).tap();
 await page.waitForFunction(()=>!Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==="Deploy")?.disabled);
 await page.getByRole("combobox",{name:/^Opponent(?:\s|$)/}).selectOption("control");
 await page.waitForFunction(()=>!Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==="Deploy")?.disabled);
 if(out)await page.screenshot({path:resolve(out,"war-table-arena-preparation.png")});
 const [deployed]=await Promise.all([page.waitForResponse(r=>r.url().endsWith("/tactical-arena/start")),deploy.tap()]);
 const opening=(await deployed.json()).match;
 assert.ok(opening);
 const board=page.getByRole("region",{name:"Tactical Arena battlefield"});
 await board.waitFor();
 if(process.env.ARENA_QA_CANONICAL_COMPANION==="1"){
  const pet=opening.battle.units.find(u=>u.team==="ally"&&u.role==="companion");
  assert.equal(pet?.sprite,"https://app.alphahusky.win/images/pet_progression/v1/husky_alpha.webp","QA is exercising the real signed catalog alias");
  const portrait=board.locator('.t-token.ally.pet-actor img.body[src="/images/pet_progression/v1/husky_alpha.webp"]');
  await portrait.waitFor();
  await portrait.evaluate(async img=>{await img.decode();assertNaturalWidth(img);function assertNaturalWidth(el){if(!el.naturalWidth)throw Error("Canonical companion art was not decoded");}});
 }
 assert.equal(await board.getByLabel("Relay control tile").count(),6);
 if(mobileClosure){
  const details=board.locator(".t-arena-intel");
  assert.equal(await details.evaluate(el=>el.open),false);
  assert.equal(await board.getByLabel("Squad health",{exact:true}).isVisible(),false);
  await details.locator("summary").tap();
  assert.equal(await board.getByLabel("Squad health",{exact:true}).locator("li").count(),6);
  await details.locator("summary").tap();
  assert.ok(await board.locator(".t-arena-turn").getByText(/HP/).isVisible());
 }else assert.equal(await board.getByLabel("Squad health",{exact:true}).locator("li").count(),6);
 assert.equal(await board.locator('.t-arena-marker[data-side="ally"]').count(),3);
 assert.equal(await board.locator('.t-arena-marker[data-side="enemy"]').count(),3);
 assert.equal(await board.locator('.t-arena-marker[data-active="true"]').count(),1);
 const assertRelayPosition=async view=>{
  const inside=view.battle.units.filter(u=>!u.defeated&&u.hp>0&&view.zone.some(c=>c.c===u.c&&c.r===u.r));
  const own=inside.filter(u=>u.team==="ally").length, foe=inside.length-own;
  const stance=own>foe?"Your edge now":foe>own?"Opponent edge now":own?"Tied · no edge":"Unoccupied";
  await board.getByLabel(`Relay zone: ${own} allies, ${foe} opponents. ${stance}. Scored at round end.`,{exact:true}).waitFor();
  assert.equal(await board.locator(".t-arena-zone-label").getAttribute("aria-label"),`Relay zone: ${own} allies, ${foe} opponents. ${stance}. Scored at round end.`);
 };
 await assertRelayPosition(opening);
 const cueShape=side=>board.locator('.t-arena-marker[data-side="'+side+'"]').first().evaluate(n=>getComputedStyle(n,"::before").transform);
 assert.equal(await cueShape("ally"),"none");
 assert.notEqual(await cueShape("enemy"),"none","Opponents are marked by a different shape, not just color.");
 const wrap=board.locator(".t-arena-field-wrap"), grid=board.locator(".t-grid");
 if(hybridQA==="candidate"){
  await board.locator(`.t-token.ally.alpha canvas[data-unit-skin="${ownTestSkin}"]`).waitFor({state:"attached"});
  await board.locator('.t-token.enemy.alpha canvas[data-unit-skin="default"]').waitFor({state:"attached"});
  assert.equal(await board.locator(`.t-token.enemy canvas[data-unit-skin="${ownTestSkin}"]`).count(),0);
  if(process.env.ARENA_QA_FACTORY==="1"){
    await board.locator(`.t-token.ally.alpha canvas[data-unit-atlas="${ownTestAtlas}"]`).waitFor();
    await board.locator('.t-token.enemy.alpha canvas[data-unit-atlas="default_combat_v1"]').waitFor();
    assert.equal(await board.locator('.t-token.enemy [data-unit-atlas*="_living_v1"]').count(),0);
  }
  assert.equal(await wrap.getAttribute("data-tactical-hybrid"),"true");
  const own=opening.battle.units.find(u=>u.id==="0:0");
  assert.equal(await board.locator(".t-arena-turn b").innerText(),own.hp+"/"+own.maxHp+" HP");
 }
 assert.equal(await wrap.getAttribute("data-action"),"idle");
 assert.equal(await board.locator(".t-duel-goal").innerText(),"First to 3");
 assert.equal(await board.locator(".t-token.selected").count(),1);
 const rims=await board.locator(".t-token:not(.defeated)").evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n,"::before").borderBottomColor));
 assert.equal(new Set(rims).size,2,"Foot lighting identifies both teams");
 if(process.env.ARENA_QA_MOTION!=="1"||process.env.ARENA_QA_LITE==="1"){
   assert.equal(await board.locator(".t-duel-sheet").count(),0,"No motion atlas on Lite or Reduced Motion");
 }
 const gridAlpha=await grid.locator("i").first().evaluate(n=>Number(getComputedStyle(n).opacity)*Number(getComputedStyle(n.parentElement).opacity));
 assert.ok(gridAlpha<=.25,"Observer grid is quiet; the objective and characters lead");
 assert.equal(await board.getByRole("button",{name:/Move to column|Legal target/}).count(),0,"No order targets before choosing an action");
 const relayTiles=board.getByLabel("Relay control tile");
 const edges=await relayTiles.evaluateAll(nodes=>nodes.map(el=>el.dataset.edge??""));
 assert.equal(edges.length,6);
 assert.ok(edges.every(e=>e.length>0),"Only the Relay perimeter is outlined");
 assert.ok(await relayTiles.evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).borderTopStyle!=="dashed")),"Relay is part of the floor, without dashed boxes");
 assert.equal(stylesheetRequests,1,"Arena stylesheet requested once for the active UI.");
 const bounds=await board.getByLabel("Duel battlefield").boundingBox();
 assert.ok(await page.locator(".t-arena-screen").evaluate(el=>el.scrollWidth<=el.clientWidth),"Arena has no horizontal overflow");
 const anchors=await board.locator(".t-arena-marker").evaluateAll(els=>els.map(e=>[parseFloat(e.style.left),parseFloat(e.style.top)]));
 const living=opening.battle.units.filter(u=>!u.defeated&&u.hp>0);
 assert.equal(anchors.length,living.length);
 living.forEach(u=>{
   assert.ok(anchors.some(([x,y])=>Math.abs(x-(12+76*u.c/(opening.cols-1)))<.001&&Math.abs(y-(24+58*u.r/(opening.rows-1)))<.001),"Every live unit keeps the authoritative foot position");
 });
 if(mobileClosure){
  const moveBounds=await board.getByRole("button",{name:"Move",exact:true}).boundingBox();
  assert.ok(bounds&&bounds.width/duelWidth>.92&&bounds.height>=270,"Arena battlefield fills usable width and height");
  assert.ok(moveBounds&&moveBounds.height>=44&&moveBounds.y+moveBounds.height<=duelHeight,"Primary orders accessible without scrolling");
  const geometry=await board.getByLabel("Duel battlefield").evaluate(el=>{
   const rect=e=>{const {x,y,width,height}=e.getBoundingClientRect();return {x,y,width,height};};
   const wrap=el.parentElement;
   const field=rect(wrap);
   const markers=[...el.querySelectorAll(".t-arena-marker")].map(rect);
   const tiles=[...el.querySelectorAll(".t-grid i")].map(rect);
   const tokens=[...el.querySelectorAll(".t-token")].map(rect);
   const controls=[...wrap.closest(".t-arena-battle").querySelectorAll('[aria-label="Legal orders"] button')].map(rect);
   const within=(p,box)=>p.x>=box.x-1&&p.y>=box.y-1&&p.x+p.width<=box.x+box.width+1&&p.y+p.height<=box.y+box.height+1;
   return {field,markers,tiles,tokens,controls,allTilesVisible:tiles.every(p=>within(p,field)),allMarkersVisible:markers.every(p=>within(p,field))};
  });
  assert.ok(geometry.allTilesVisible&&geometry.allMarkersVisible,"Neither camera nor artwork may crop legal board cells or unit markers");
  assert.ok(geometry.controls.every(b=>b.height>=44&&b.y+b.height<=duelHeight),"All opening actions meet the touch and visibility target");
  if(out)await fs.writeFile(resolve(out,"layout.json"),JSON.stringify({width:duelWidth,height:duelHeight,board:bounds,move:moveBounds,...geometry},null,2)+"\n");
 }else assert(bounds&&bounds.height>190&&bounds.height<380,"Battlefield should fit the War Table layout");
 if(out)await page.screenshot({path:resolve(out,"war-table-arena-battle.png")});
 const stopOpeningFrames=await captureFrames(page,process.env.ARENA_QA_FRAMES,"arena-"+(hybridQA??"current")+"-opening",duelWidth,duelHeight);
 if(process.env.ARENA_QA_FRAMES)await page.waitForTimeout(1000);
 const move=board.getByRole("button",{name:"Move",exact:true});
 await move.tap();
 assert.equal(await board.getByRole("combobox").count(),0);
 const marked=board.getByRole("button",{name:/Move to column/});
 assert.ok(await marked.count());
 assert.equal(await wrap.getAttribute("data-action"),"move");
 assert.equal(await marked.count(),opening.legal.filter(o=>o.type==="move").length,"All and only signed movement destinations are shown");
 if(mobileClosure)assert.ok(await marked.evaluateAll(nodes=>nodes.every(el=>{
   const rect=el.getBoundingClientRect();
   const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
   return el.contains(document.elementFromPoint(x,y));
 })),"All legal move affordances have a usable touch center that is not covered by the scenery or HUD");
 const selected=await marked.first().getAttribute("aria-label");
 const coords=selected.match(/column (\d+), row (\d+)/);
 assert.ok(coords);
 assert.equal(apiLog.filter(x=>x.route.endsWith("/tactical-arena/command")).length,0);
 if(video)await page.waitForTimeout(650);
 const [moveReply]=await Promise.all([page.waitForResponse(r=>r.url().endsWith("/tactical-arena/command")),marked.first().tap()]);
 const sent=apiLog.filter(x=>x.route.endsWith("/tactical-arena/command")).at(-1).body.command;
 assert.deepEqual([sent.type,sent.c,sent.r],["move",Number(coords[1])-1,Number(coords[2])-1]);
 const moved=await moveReply.json();
 assert.equal(moved.match.revision,1);
 await assertRelayPosition(moved.match);
 await toggle(false);
 if(video||process.env.ARENA_QA_FRAMES)await page.waitForTimeout(700);
 await stopOpeningFrames();
 const openingVideo=page.video();
 await page.close();
 if(video&&openingVideo)await openingVideo.saveAs(resolve(video,"01-deploy-and-command.webm"));
 if(!target||process.env.ARENA_QA_TOGGLE==="1"){
  // Fresh app instance and flag OFF must still resume an already accepted duel.
  phase="resume";
 }
 page=await open(duelWidth);
 await page.getByRole("button",{name:"Resume Tactical Arena",exact:true}).tap();
 await boardOn(page).waitFor();
 if(factoryFinish)await boardOn(page).locator(`.t-token.ally.alpha canvas[data-unit-atlas="${ownTestAtlas}"]`).waitFor();
 assert.equal(stylesheetRequests,2,"Resuming a saved duel still loads Arena styles while admission is OFF.");
 const first=apiLog.filter(x=>x.route.endsWith("/tactical-arena/start"));
 assert.equal(first.length,1,"No implicit duplicate start on refresh.");
 const stopFrames=await captureFrames(page,process.env.ARENA_QA_FRAMES,"arena-"+(hybridQA??"current"),duelWidth,duelHeight);
 if(process.env.ARENA_QA_FRAMES)await page.waitForTimeout(1000);
 let targeted=0;
 let logLength=moved.match.log.length, ownFall=false;
 if(factoryFinish)await page.evaluate(()=>{
   const seen=window.__receiptFrames=[];
   new MutationObserver(()=>{
     const frame=document.querySelector("[data-arena-finish] canvas")?.dataset.unitFrame;
     if(frame&&!seen.includes(frame))seen.push(frame);
   }).observe(document.getElementById("tacticalOpsRoot"),{subtree:true,childList:true,attributes:true,attributeFilter:["data-unit-frame"]});
 });
 for(let i=0;i<50;i++){
  if(await page.getByRole("region",{name:"Duel result"}).count())break;
  const combat=boardOn(page), end=combat.getByRole("button",{name:"End turn",exact:true});
  const heights=await combat.getByLabel("Legal orders").getByRole("button").evaluateAll(els=>els.map(e=>e.getBoundingClientRect().height));
  assert.ok(heights.every(h=>h>=44&&h===heights[0]),"Action row does not jump when long labels wrap");
  let target=null;
  if(!targeted&&process.env.ARENA_QA_BOARD_SKILL==="1"){
   const orders=combat.getByLabel("Legal orders").getByRole("button");
   for(const order of await orders.all()){
    if(/^Move$|^End turn$/.test(await order.innerText()))continue;
    await order.tap();
    const found=combat.getByRole("button",{name:/Legal target/});
    if(await found.count()){
      assert.equal(await combat.locator(".t-arena-field-wrap").getAttribute("data-action"),"skill");
      assert.equal(await combat.getByRole("button",{name:/Move to column/}).count(),0);
      assert.equal(await combat.locator(".t-arena-marker[data-target=true]").count(),await found.count(),"Each legal unit target has one grounded cue");
      assert.ok(await found.evaluateAll(nodes=>nodes.every(el=>{
        const r=el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      })),"Every confirmed tactical target has an unobstructed touch center");
      target=found.first();break;
    }
   }
  }
  const id=target?await target.getAttribute("data-unit-id"):null;
  const fire=factoryFinish&&ownFall&&!target ? end.evaluate(button=>new Promise((resolve,reject)=>{
    const active=()=>{
      const down=document.querySelector('.t-arena-battle .t-token.ally.alpha canvas[data-unit-pose="down"]');
      return down?.dataset.unitFrame==="17"||down?.dataset.unitFrame==="18";
    };
    const send=()=>{
      if(!active())return;
      observer.disconnect();clearTimeout(timer);button.click();resolve();
    };
    const observer=new MutationObserver(send);
    const timer=window.setTimeout(()=>{observer.disconnect();reject(new Error("Expected a real unfinished own knockout"));},4500);
    observer.observe(document.getElementById("tacticalOpsRoot"),{subtree:true,childList:true,attributes:true,attributeFilter:["data-unit-frame"]});
    send();
  })):(target??end).tap();
  const [accepted]=await Promise.all([page.waitForResponse(r=>r.url().endsWith("/tactical-arena/command")),fire]);
  if(id){targeted++; const order=apiLog.filter(x=>x.route.endsWith("/tactical-arena/command")).at(-1).body.command;
   assert.equal(order.targetId,id);assert.equal(order.type,"skill");
  }
  const next=await accepted.json();
  assert.ok(next.match,next.code);
  ownFall=next.match.log.slice(logLength).some(row=>row.events.some(e=>e.type==="defeat"&&e.unitId==="0:0"));
  logLength=next.match.log.length;
  if((video||process.env.ARENA_QA_FRAMES)&&!(factoryFinish&&ownFall))await page.waitForTimeout(490);
 }
 if(process.env.ARENA_QA_BOARD_SKILL==="1")assert.equal(targeted,1,"A real legal skill target was selected via board touch");
 const result=page.getByRole("region",{name:"Duel result"});
 await result.waitFor();
 assert.match(await result.innerText(),/No rewards/i);
 if(factoryFinish){
  assert(await result.getByRole("button",{name:"Replay duel"}).isEnabled(),"Receipt actions need not wait for the canvas");
  const tail=result.locator("[data-arena-finish] canvas");
  await tail.waitFor();
  assert.equal(await tail.getAttribute("data-unit-atlas"),ownTestAtlas);
  const bounds=await tail.boundingBox();assert(bounds?.width>20&&bounds?.height>20,"visible finish, not hidden board");
  await page.waitForFunction(()=>window.__receiptFrames?.includes("19"));
  assert(await tail.evaluate(canvas=>{
    const sprite=canvas.getBoundingClientRect(),slot=canvas.parentElement.getBoundingClientRect();
    const pixels=canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;
    const opaque=pixels.filter((x,i)=>i%4===3&&x>40).length;
    return opaque>64&&sprite.left>=slot.left&&sprite.right<=slot.right&&sprite.top>=slot.top&&sprite.bottom<=slot.bottom;
  }),"The actual painted defeat body is wholly inside its receipt tile");
  const frames=await page.evaluate(()=>window.__receiptFrames);
  assert(frames.includes("17")||frames.includes("18"),"receipt actually continued early defeat motion");
  console.log("ARENA_RESULT_FINISH_PASS",JSON.stringify(frames));
  if(out)await page.screenshot({path:resolve(out,"arena-confirmed-finish.png")});
 }
 if(process.env.ARENA_QA_FRAMES)await page.waitForTimeout(700);
 await stopFrames();
 if(simulateOff&&(!target||process.env.ARENA_QA_TOGGLE==="1"))assert.equal(await result.getByRole("button",{name:"Choose another opponent"}).count(),0);
 await result.getByRole("button",{name:"Replay duel"}).tap();
 const replay=page.getByRole("region",{name:"Recorded duel replay"});
 await replay.waitFor();
 if(hybridQA==="candidate"){
  await replay.locator('canvas[data-unit-skin="default"]').first().waitFor({state:"attached"});
  assert.equal(await replay.locator('canvas[data-unit-skin="frostborn"]').count(),0,"current owner skin never changes frozen replay");
  if(process.env.ARENA_QA_FACTORY==="1")assert.equal(await replay.locator('[data-unit-atlas*="_living_v1"]').count(),0,"Factory atlas publishes only on a live own slot");
  assert.equal(await replay.locator("[data-tactical-hybrid]").count(),0);
 }
 await replay.getByRole("button",{name:"Next",exact:true}).tap();
 assert.ok(await replay.getByText(/^2 \/ /).count());
 await page.keyboard.press("Escape");
 await result.waitFor();
 if(factoryFinish)assert.equal(await result.locator("[data-arena-finish]").count(),0,"Do not replay the knockout on closing history");
 if(out)await page.screenshot({path:resolve(out,"war-table-arena-result.png")});
 assert.equal(apiLog.filter(x=>x.route.endsWith("/tactical-arena/start")).length,1);
 assert.equal(apiLog.filter(x=>x.route.endsWith("/tactical-arena/replay")).length,1);
 assert.ok(apiLog.every(x=>!x.route.endsWith("/continue")&&!x.route.endsWith("/settle")));
 if(!target){
  assert.equal(await result.getByRole("button",{name:"Review training duel"}).count(),0,"no training prompt while starts are OFF");
  await toggle(true);
  await page.close();page=await open(duelWidth);
  await challenges(page);
  await page.getByRole("button",{name:"Open Tactical Arena",exact:true}).tap();
  const reopened=page.getByRole("region",{name:"Duel result"});
  await reopened.getByRole("heading",{name:"Defeat"}).waitFor();
  const review=reopened.getByRole("button",{name:"Review training duel"});
  const before=apiLog.length;
  const previewReply=page.waitForResponse(r=>r.url().endsWith("/tactical-arena/preview"));
  await review.tap();
  const selection=page.getByRole("combobox",{name:/^Opponent(?:\s|$)/});
  const selected=await selection.inputValue();
  const opponents=stored.find(x=>x.path.endsWith("/tactical-arena/state")).result.opponents;
  const training=opponents.find(o=>o.training&&o.id!==opponents[0].id);
  assert.equal(selected,training.id,"preselect the first listed training opponent");
  await previewReply;
  assert.equal(apiLog.at(-1).body.opponentId,training.id,"existing authoritative preview checks the selected training opponent");
  await page.getByRole("button",{name:"Deploy",exact:true}).and(page.locator("button:enabled")).waitFor();
  assert.ok(apiLog.slice(before).every(x=>x.route.endsWith("/tactical-arena/preview")),"review emits no mutation");
  assert.equal(apiLog.filter(x=>x.route.endsWith("/tactical-arena/start")).length,1);
  console.log("PASS confirmed loss -> eligible training setup with no automatic deployment.");
 }
 if(target&&process.env.ARENA_QA_REMATCH==="1"){
  const oldMatch=apiLog.find(x=>x.route.endsWith("/tactical-arena/replay")).body.matchId;
  await toggle(true);
  await page.close();page=await open(duelWidth);
  await challenges(page);
  await page.getByRole("button",{name:"Open Tactical Arena",exact:true}).tap();
  if(out)await page.screenshot({path:resolve(out,"war-table-arena-result-rematch.png")});
  await page.getByRole("button",{name:"Choose another opponent"}).tap();
  await page.getByRole("combobox",{name:/^Opponent(?:\s|$)/}).selectOption("guard");
  const nextStart=page.waitForResponse(r=>r.url().endsWith("/tactical-arena/start"));
  await page.getByRole("button",{name:"Deploy",exact:true}).tap();
  const rematch=await (await nextStart).json();
  assert.notEqual(rematch.match.id,oldMatch);
  assert.equal(rematch.match.revision,0);
  assert.deepEqual(rematch.match.score,{ally:0,enemy:0});
  assert.ok(!rematch.match.result);
  console.log("PASS signed rematch selects another opponent and starts a new zero-score duel.");
 }
 for(const errors of launches)assert.deepEqual(errors,[]);
 if(video){await page.waitForTimeout(1000);const complete=page.video();await page.close();await complete?.saveAs(resolve(video,"02-resume-and-replay.webm"));}
 if(capture&&target)await fs.writeFile(capture,JSON.stringify(records.filter(x=>x.result?.ok===true))+"\n");
 console.log("PASS Tactical Ops War Table Arena: legacy hidden 320/360/430px, signed preview/deploy/command/refresh/OFF resume/defeat/replay at "+duelWidth+"px"+(target?" (real signed backend)":" (captured backend contract)"));
 }
}finally{await browser.close();await new Promise(ok=>app.close(ok));}
function boardOn(page){return page.getByRole("region",{name:"Tactical Arena battlefield"});}
