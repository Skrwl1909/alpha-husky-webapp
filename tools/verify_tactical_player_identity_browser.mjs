/** Loopback-only fixture QA for the real Tactical presentation and Arena adapters. */
import assert from "node:assert/strict";
import {mkdirSync,readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createServer} from "vite";
import {chromium} from "playwright";

const root=process.cwd(), refs=JSON.parse(gunzipSync(readFileSync("tools/fixtures/tactical-arena-v1-browser.json.gz")));
const state=structuredClone(refs.find(x=>x.path.endsWith("/tactical-arena/state")).result);
const preview=structuredClone(refs.find(x=>x.path.endsWith("/tactical-arena/preview")).result);
const rival={id:"qa-rival",name:"LongNameForInactiveRival0000000",training:false,composition:["Howler","CNC","Shadow"],skinKey:"lunarhowl"};
state.opponents=[rival,{...rival,id:"qa-legacy",name:"Unknown human skin",skinKey:undefined}];
state.leaderboard={self:{position:1,points:42},rows:[
  {position:1,points:42,name:"Owner",you:true,challenge:null},
  {position:2,points:40,name:rival.name,you:false,challenge:rival,skinKey:"lunarhowl"},
  {position:3,points:39,name:"Legacy rival",you:false,challenge:null,skinKey:"https://example.invalid/not-art"},
]};
state.competition={build:{savedSquadIds:null,published:null},history:[
  {id:"qa-tape-1",direction:"defense",opponent:"Frozen rival",training:false,result:"victory",revision:null,finishedAt:1764270700,you:3,rival:1,challenge:rival,opponentSkinKey:"lunarhowl"},
  {id:"qa-tape-2",direction:"defense",opponent:"Unknown historical rival",training:false,result:"draw",revision:null,finishedAt:1764270600,you:1,rival:1,challenge:rival},
]};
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
const state=${JSON.stringify(state)}, preview=${JSON.stringify(preview)};
window.__PROFILE__={nickname:"Fixture Howler",tacticalEquippedSkinKey:"frostborn"};
store.setState({identity:resolvePlayerIdentity()});
window.qaCalls=[];
window.apiPost=async route=>{
 window.qaCalls.push(route);
 if(route.endsWith("/state")) return structuredClone(state);
 if(route.endsWith("/preview")) return structuredClone(preview);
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
 root.render(React.createElement(TacticalArena,{initial,onExit:()=>{}}));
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
  const slots=page.getByRole("group",{name:"Squad slots"});
  await slots.waitFor();
  assert.equal(await slots.locator("img").first().getAttribute("src"),baseline?"/images/tactical_ops/alpha-portrait.jpg":frost);
  if(!baseline){
   const rivalSlot=page.locator(".t-arena-rivals .t-arena-portrait").first();
   await page.waitForFunction(src=>document.querySelector(".t-arena-rivals .t-arena-portrait img")?.getAttribute("src")===src,lunar);
   await page.getByRole("combobox",{name:"Opponent",exact:true}).selectOption("qa-legacy");
   await page.waitForFunction(()=>!document.querySelector(".t-arena-rivals>div:first-child img")&&Boolean(document.querySelector(".t-arena-rivals>div:nth-child(2) img")));
   assert.equal(await rivalSlot.locator("svg").count(),1,"Unknown human skin must not inherit the stock Alpha image");
  }
  await page.getByRole("button",{name:"Ranking",exact:true}).click();
  const podium=page.getByRole("list",{name:"Top 3"});
  await podium.waitFor();
  if(!baseline){
   assert.equal(await podium.locator('[data-place="1"] img').getAttribute("src"),frost);
   assert.equal(await podium.locator('[data-place="2"] img').getAttribute("src"),lunar);
  }
  assert.equal(await podium.locator('[data-place="3"] img').count(),0,"Do not guess malformed/legacy rival art");
  if(out)await page.screenshot({path:out+"/tactical-arena-ranking-"+width+".png",fullPage:true});
  await page.getByRole("button",{name:"Battle History",exact:true}).click();
  const history=page.locator(".t-arena-history");
  await history.waitFor();
  if(!baseline) assert.equal(await history.locator("li").nth(0).locator("img").getAttribute("src"),lunar);
  assert.equal(await history.locator("li").nth(1).locator("img").count(),0,"No historical skin inferred from current challenge");
  assert.deepEqual(errors,[]);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert(await page.evaluate(()=>window.qaCalls.every(x=>x.endsWith("/state")||x.endsWith("/preview"))));
  ++count;
  await page.close();
 }
 console.log("PASS Tactical identity "+(baseline?"baseline capture":"candidate")+": "+count+" widths, actual brief and Arena components; local fixture only; own skin refresh, frozen/legacy fallback, podium/history role, no mutations.");
}finally{await browser.close();await server.close();}
