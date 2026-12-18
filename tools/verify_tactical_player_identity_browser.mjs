/** Loopback-only fixture QA for the real Tactical presentation and Arena adapters. */
import assert from "node:assert/strict";
import {mkdirSync,readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createServer} from "vite";
import {chromium} from "playwright";

const root=process.cwd(), refs=JSON.parse(gunzipSync(readFileSync("tools/fixtures/tactical-arena-v1-browser.json.gz")));
const actual=process.env.IDENTITY_QA_TACTICAL_CAPTURE?JSON.parse(readFileSync(process.env.IDENTITY_QA_TACTICAL_CAPTURE,"utf8")):null;
const state=actual?.state??structuredClone(refs.find(x=>x.path.endsWith("/tactical-arena/state")).result);
const preview=actual?.preview??structuredClone(refs.find(x=>x.path.endsWith("/tactical-arena/preview")).result);
const historyReplay=actual?.historicalReplay;
const trainingPreview=actual?.trainingPreview??structuredClone(refs.find(x=>x.path.endsWith("/tactical-arena/preview")).result);
const rival={id:"704ecab090fe4fc1af5fa0f5f9c9ab43",name:"Player build 2A3D5F",training:false,composition:["Howler","CNC","Shadow"],skinKey:"lunarhowl"};
if(!actual){
 // Unexpected fields must never reveal the real player behind an opaque alias.
 const alpha=preview.preview.lineups.enemy.find(row=>row.role==="alpha");
 alpha.skinKey="lunarhowl";
 alpha.portrait="/assets/player_identity/v1/lunarhowl-avatar.webp";
 state.opponents=[rival,...state.opponents.filter(entry=>entry.training)];
 state.leaderboard={self:{position:1,points:42},rows:[
  {position:1,points:42,name:"Player build 8CB54F",you:true,challenge:null},
  {position:2,points:40,name:rival.name,you:false,challenge:rival,skinKey:"lunarhowl"},
  {position:3,points:39,name:"Player squad",you:false,challenge:null,skinKey:"https://example.invalid/not-art"},
 ]};
 state.competition={build:{savedSquadIds:null,published:null},history:[
  {id:"qa-tape-1",direction:"defense",opponent:rival.name,training:false,result:"victory",revision:null,finishedAt:1764270700,you:3,rival:1,challenge:rival,opponentSkinKey:"lunarhowl"},
  {id:"qa-tape-2",direction:"defense",opponent:"Player squad",training:false,result:"draw",revision:null,finishedAt:1764270600,you:1,rival:1,challenge:null},
 ]};
}
const appearance=readFileSync(process.env.IDENTITY_QA_RESOLVER||"js/player_appearance.js","utf8");
const registry=process.env.IDENTITY_QA_ART||"js/player_identity_art.js";
const authored=readFileSync(registry,"utf8");
const resolverRoute="/@identity-appearance",artRoute="/@identity-art";
const entry=`
import React from "react";
import{createRoot}from"react-dom/client";
import{TacticalArena}from"/tactical-ops-src/ui/TacticalArena.tsx";
import{TacticalApp}from"/tactical-ops-src/ui/App.tsx";
import{CommanderPortrait}from"/tactical-ops-src/ui/PlayerIdentity.tsx";
import{useBattleStore as store}from"/tactical-ops-src/store/battleStore.ts";
import{loadArenaState}from"/tactical-ops-src/host/tacticalArena.ts";
import{resolvePlayerIdentity}from"/tactical-ops-src/host/identity.ts";
import{TACTICAL_CSS}from"/tactical-ops-src/styles.ts";
const state=${JSON.stringify(state)}, preview=${JSON.stringify(preview)}, training=${JSON.stringify(trainingPreview)}, replay=${JSON.stringify(historyReplay??null)};
window.__PROFILE__={nickname:"Fixture Howler",tacticalEquippedSkinKey:"frostborn"};
store.setState({identity:resolvePlayerIdentity()});
window.qaCalls=[];
window.apiPost=async (route,body)=>{
 window.qaCalls.push(route);
 if(route.endsWith("/state")) return structuredClone(state);
 if(route.endsWith("/preview")) return structuredClone(state.opponents.some(o=>o.id===body?.opponentId&&o.training)?training:preview);
 if(route.endsWith("/replay")&&replay&&body?.matchId===replay.replay.id) return structuredClone(replay);
 throw new Error("Unexpected mutating route: "+route);
};
window.changeSkin=key=>{
 window.__PROFILE__={nickname:"Fixture Howler",tacticalEquippedSkinKey:key};
 store.setState({identity:resolvePlayerIdentity()});
};
const css=document.createElement("style");css.textContent=TACTICAL_CSS;document.head.append(css);
const mode=new URLSearchParams(location.search).get("mode");
const root=createRoot(document.getElementById("tacticalOpsRoot"));
if(mode==="arena") {
 const initial=await loadArenaState();
 root.render(React.createElement(TacticalArena,{initial,onExit:()=>{},defense:replay?{id:replay.replay.id,pending:false}:undefined}));
} else {
 const p={version:1,revision:10,foundationStage:"completed",completed:true,activeRunId:null,operations:{}};
 store.setState({progression:p,screen:"brief",foundationCompleted:true,progressionStatus:"ready",progressionCommitPending:false,
 selectedMissionId:"field-relay-hold",selectedSquadIds:["alpha","ally-02","ally-03"]});
 root.render(React.createElement(React.Fragment,null,React.createElement(TacticalApp),React.createElement("aside",{"aria-label":"Frozen portrait fixture",hidden:true},
 React.createElement(CommanderPortrait,{historical:true,fallbackUrl:"/images/tactical_ops/alpha-portrait.jpg"}))));
}`;
const fixture="<!doctype html><meta name='viewport' content='width=device-width,initial-scale=1'><style>body{margin:0;background:#061019;color:#fff}</style><link rel='stylesheet' href='/css/tactical_arena_v1.css'><div id='tacticalOpsRoot' data-open='1'></div><script src='"+artRoute+"'></script><script src='"+resolverRoute+"'></script><script type='module' src='/@identity-fixture-js'></script>";
const server=await createServer({root,cacheDir:".vite-tactical-identity",appType:"custom",configFile:false,resolve:{dedupe:["react","react-dom"]},server:{host:"127.0.0.1",port:0,hmr:false},plugins:[{name:"identity-fixture",configureServer(s){
 s.middlewares.use((req,res,next)=>{
   const key=req.url?.split("?")[0];
   if(!["/@identity-fixture",artRoute,resolverRoute].includes(key)) return next();
   res.setHeader("Content-Type",key==="/@identity-fixture"?"text/html":"application/javascript");
   res.end(key===artRoute?authored:key===resolverRoute?appearance:fixture);
 });
},resolveId:id=>id==="/@identity-fixture-js"?"\0identity-fixture":undefined,load:id=>id==="\0identity-fixture"?entry:undefined}]});
await server.listen();
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
const origin="http://127.0.0.1:"+server.httpServer.address().port;
const out=process.env.IDENTITY_QA_SHOTS, baseline=process.env.IDENTITY_QA_BASELINE==="1";
if(out)mkdirSync(out,{recursive:true});
let count=0;
try{
 for(const width of [320,390,430]){
  const page=await browser.newPage({viewport:{width,height:840},hasTouch:true,isMobile:true,reducedMotion:width===320?"reduce":"no-preference"});
  page.setDefaultTimeout(8000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(origin+"/@identity-fixture?mode=brief");
  const skin=key=>page.evaluate(key=>window.AHPlayerIdentity.resolve({skinKey:key}).src,key);
  const lunar=await skin("lunarhowl"),frost=await skin("frostborn");
  assert(lunar&&frost&&lunar!==frost,"Fixture needs distinct canonical art for Lunarhowl and Frostborn");
  await page.getByRole("navigation",{name:"Mission preparation sections"}).getByRole("button",{name:"SQUAD",exact:true}).click({timeout:8000});
  const ownBrief=page.locator('.t-brief .t-cosmetic-portrait .t-cosmetic-skin').first();
  await ownBrief.waitFor({state:"attached",timeout:8000}).catch(async error=>{console.error(errors,await page.locator("body").innerText(),await page.locator(".t-cosmetic-portrait").count());throw error;});
  assert.equal(await ownBrief.getAttribute("src"),baseline?"/assets/skins/frostborn_skin.webp":frost);
  await ownBrief.evaluate(img=>img.decode());
  if(out)await page.screenshot({path:out+"/tactical-brief-"+width+".png",fullPage:true});
  if(!baseline){
   await page.evaluate(()=>window.changeSkin("lunarhowl"));
   await page.waitForFunction(src=>document.querySelector(".t-brief .t-cosmetic-skin")?.getAttribute("src")===src,lunar);
   assert.equal(await page.locator("aside .t-cosmetic-skin").getAttribute("src"),"/images/tactical_ops/alpha-portrait.jpg");
  }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.goto(origin+"/@identity-fixture?mode=arena");
  if(actual) await page.getByRole("button",{name:"Battle",exact:true}).click();
  const slots=page.getByRole("group",{name:"Squad slots"});
  await slots.waitFor();
  assert.equal(await slots.locator("img").first().getAttribute("src"),baseline?"/images/tactical_ops/alpha-portrait.jpg":frost);
  if(!baseline){
   const rivalSlot=page.locator(".t-arena-rivals .t-arena-portrait").first();
   await page.waitForFunction(()=>Boolean(document.querySelector(".t-arena-rivals>div:nth-child(2) img")));
   assert.equal(await rivalSlot.locator("img").count(),0,"Aliased human opposite an own skin must never reveal skin or default art");
   assert.equal(await rivalSlot.locator("svg").count(),1,"Aliased commander has a neutral emblem");
   await page.getByRole("combobox",{name:"Opponent",exact:true}).selectOption("reach");
   await page.waitForFunction(()=>document.querySelector(".t-arena-rivals>div:first-child img")?.getAttribute("src")==="/images/tactical_ops/alpha-portrait.jpg");
  }
  await page.getByRole("button",{name:"Ranking",exact:true}).click();
  const podium=page.getByRole("list",{name:"Top 3"});
  await podium.waitFor();
  if(!baseline){
   assert.equal(await podium.locator('[data-you="true"] img').getAttribute("src"),frost);
   assert.equal(await podium.locator('[data-you="false"] img').count(),0,"Aliased rivals never render extra skin fields");
  }
  assert.equal(await podium.locator('[data-place="3"] img').count(),0,"Do not guess malformed/legacy rival art");
  if(out)await page.screenshot({path:out+"/tactical-arena-ranking-"+width+".png",fullPage:true});
  await page.getByRole("button",{name:"Battle History",exact:true}).click();
  const history=page.locator(".t-arena-history");
  await history.waitFor();
  assert.equal(await history.locator("li img").count(),0,"No historical skin inferred from extra fields or current challenge");
  if(actual){
   await page.getByRole("button",{name:"Replay duel",exact:true}).click();
   const historic=page.getByRole("region",{name:"Recorded duel replay"});
   await historic.waitFor();
   assert(await historic.locator('img[src="/images/tactical_ops/alpha.png"]').count()>0,"Replay uses the frozen worker sprite, not current owner art");
   assert.equal(await historic.locator('img[src^="/assets/player_identity/"]').count(),0);
  }
  assert.deepEqual(errors,[]);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert(await page.evaluate(()=>window.qaCalls.every(x=>x.endsWith("/state")||x.endsWith("/preview")||x.endsWith("/replay"))));
  ++count;
  await page.close();
 }
 console.log("PASS Tactical identity "+(baseline?"baseline capture":"candidate")+": "+count+" widths, actual brief and Arena components; "+(actual?"exact BE-generated capture":"captured/synthetic probes")+"; own refresh, frozen legacy, aliased vs training roles, no mutations.");
}finally{await browser.close();await server.close();}
