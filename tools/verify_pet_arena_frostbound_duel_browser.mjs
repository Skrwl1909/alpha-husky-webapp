/** Read-only existing Arena renderer: settled replay receipts are local fixtures. */
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {mkdirSync,readFileSync} from "node:fs";
import {resolve} from "node:path";
import {execFileSync} from "node:child_process";
import {chromium} from "playwright";

const root=process.env.PET_ARENA_QA_ROOT||process.cwd(),asFile=p=>resolve(root,p);
const dir=process.env.FROSTBOUND_DUEL_SHOTS;
if(dir)mkdirSync(dir,{recursive:true});
const bootstrap=[...readFileSync(asFile("index.html"),"utf8").matchAll(/<script>([\s\S]*?)<\/script>/g)].find(x=>x[1].includes("function shouldUsePerfLite()"))?.[1];
assert(bootstrap);
const beforeFiles=Object.fromEntries(["css/pet_arena.css","js/arena.js"].map(p=>[p,execFileSync("git",["show",(process.env.FROSTBOUND_DUEL_BASE||"4eebee4")+":"+p])]));
const pageContent=(baseline,mode)=>`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><style>body{margin:0;background:#0c1923;color:white}</style>
<link id="petArenaStyles" rel="stylesheet" href="/css/pet_arena.css${baseline?"?before":""}">
<body><button id="open">Open Pet Arena</button><script>${bootstrap}</script><script src="/js/pet_sprite.js"></script><script src="/js/arena.js${baseline?"?before":""}"></script><script>
const id="1234567890abcdef1234567890abcdef",mode=${JSON.stringify(mode)},practice=mode==="practice",won=mode==="victory"||practice,lost=mode==="defeat";
const row={battle:id,role:"attack",unranked:practice,winner:won?"attacker":lost?"defender":"draw"};
const attacker={id:"fixture",species:"fracture_sentinel",archetype:"feral",level:8,maxHp:40};
const defender={species:"icywolf",archetype:"mystic",level:10,maxHp:30};
const event=(who,dmg,playerHp,enemyHp,extra={})=>({who,dmg,playerHp,enemyHp,playerHpMax:40,enemyHpMax:30,...extra});
const settle=[event("enemy",8,32,30),event("player",0,32,30,{dodged:true}),
 won?event("player",30,32,0,{crit:true}):lost?event("enemy",32,0,30,{crit:true}):event("player",0,32,30)];
const rankDelta=won?18:lost?-12:0;
const settlement=practice?{}:{
 reward:won?{status:"confirmed",petXp:25,shards:1,shardSlot:"weapon"}:{status:"none"},
 rankChange:{before:1010,after:1010+rankDelta,delta:rankDelta},
 ...(won?{masteryGrant:{badgeKey:"ARENA_ROOKIE"}}:{})
};
const data={...row,...settlement,result:{winner:row.winner,reason:mode==="draw"?"timeout":"ko",combatants:{attacker,defender},steps:settle}};
window.calls=[];
Arena.init({apiPost:async path=>{
 calls.push(path);
 if(path.endsWith("/state"))return{ok:true,pets:[attacker],passives:[],selectedPetId:"fixture",equippedPetId:"fixture",freeLeft:1,available:true,rankingAvailable:true};
 if(path.endsWith("/defense"))return{ok:true,mode:"automatic",defense:null};
 if(path.endsWith("/history"))return{ok:true,history:[row]};
 if(path.endsWith("/replay"))return{ok:true,...data};
 throw Error("Unexpected write "+path);
}});
document.querySelector("#open").onclick=()=>Arena.open({});
</script>`;
const server=createServer((req,res)=>{
 const u=new URL(req.url,"http://localhost");const p=u.pathname;
 if(p==="/"){res.setHeader("content-type","text/html; charset=utf-8");res.end(pageContent(u.searchParams.has("before"),u.searchParams.get("mode")));return;}
 try{
  assert(/^\/(?:js\/(?:arena|pet_sprite)\.js|css\/pet_arena(?:_frostbound_duel)?\.css|images\/[a-z0-9_./-]+\.webp)$/.test(p)&&!p.split("/").includes(".."));
  const data=u.searchParams.has("before")&&beforeFiles[p.slice(1)]?beforeFiles[p.slice(1)]:readFileSync(asFile(p.slice(1)));
  res.setHeader("content-type",p.endsWith(".js")?"text/javascript":p.endsWith(".css")?"text/css":"image/webp");
  res.end(data);
 }catch{res.writeHead(404).end();}
}).listen(0,"127.0.0.1");
await new Promise(r=>server.once("listening",r));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
try{
 const baseline=new Map();
 const cases=[
  [320,"standard"],[390,"lite"],[430,"reduce"],
 ].flatMap(([width,pref])=>["victory","defeat","draw"].flatMap(mode=>[true,false].map(before=>[before,mode,width,pref])));
 cases.push([true,"practice",390,"lite"],[false,"practice",390,"lite"]);
 for(const [before,mode,width,pref] of cases){
  const page=await browser.newPage({viewport:{width,height:844},hasTouch:true,isMobile:true,reducedMotion:pref==="reduce"?"reduce":"no-preference"});
  const errors=[],requests=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>{if(r.url().includes("/frostbound-v1/"))requests.push(new URL(r.url()).pathname)});
  await page.route("https://**/*",async route=>{
   const p=new URL(route.request().url()).pathname;
   const name=p.split("/").at(-1);
   if(name==="fracture_sentinel_pet.png"&&process.env.PET_ARENA_FACING_CLOUD_DIR)
     return route.fulfill({path:resolve(process.env.PET_ARENA_FACING_CLOUD_DIR,name),contentType:"image/png"});
   return route.abort();
  });
  await page.goto("http://127.0.0.1:"+server.address().port+"/?mode="+mode+(before?"&before":""));
  await page.evaluate(pref=>document.documentElement.classList.toggle("ah-perf-lite",pref==="lite"),pref);
  await page.getByRole("button",{name:"Open Pet Arena",exact:true}).click();
  await page.getByRole("button",{name:"Battle History",exact:true}).click();
  await page.getByRole("button",{name:"Watch replay",exact:true}).click();
  const stage=page.locator(".pa-arena-view"), ground=stage.locator(".pa-ground");
  await stage.waitFor();
  assert.match(await ground.evaluate(x=>getComputedStyle(x).backgroundImage),/v1\/arena\/frostbound-ring\.webp/);
  if(dir&&mode==="victory"){
   await page.waitForFunction(()=>[...document.querySelectorAll(".pa-actor .pa-art img")].some(n=>n.complete&&n.naturalWidth>0));
   await page.screenshot({path:resolve(dir,(before?"before":"after")+"-stage-"+width+".png")});
  }
  await page.getByRole("button",{name:"Skip to result",exact:true}).click();
  const result=page.locator("[data-pa-result]");
  const outcome=mode==="practice"?"victory":mode;
  assert.equal(await result.getAttribute("data-outcome"),outcome);
  assert.deepEqual(await page.locator("[data-pa-hp]").allTextContents(),outcome==="victory"?["32 / 40 HP","0 / 30 HP"]:mode==="defeat"?["0 / 40 HP","30 / 30 HP"]:["32 / 40 HP","30 / 30 HP"]);
  const recap=await page.locator("[data-pa-log] li").allTextContents();
  assert.equal(recap.length,3);assert.match(recap[1],/dodged/i);
  const replay=page.getByRole("button",{name:"Replay duel",exact:true});
  assert(await replay.isVisible());
  if(mode==="practice"){
   assert.match(await result.innerText(),/Unranked · no rewards/);
   assert.equal(await result.locator("[data-pa-rank-delta],[data-pa-mastery-granted],.pa-verdict-award").count(),0);
  }else{
   assert.match(await result.locator("[data-pa-rank-delta]").innerText(),mode==="victory"?/\+18 pts · 1028/:mode==="defeat"?/-12 pts · 998/:/0 pts · 1010/);
   if(mode==="victory"){
    assert.match(await result.innerText(),/Confirmed rewards: \+25 pet XP · \+1 Weapon shard/);
    assert.match(await result.locator("[data-pa-mastery-granted]").innerText(),/Arena Rookie badge earned/);
   }else{
    assert.match(await result.innerText(),/No reward was granted/);
    assert.equal(await result.locator("[data-pa-mastery-granted]").count(),0);
   }
  }
  const seal=await result.locator(".pa-verdict-copy").evaluate(el=>getComputedStyle(el,"::after").backgroundImage);
  const expected=(before&&!process.env.FROSTBOUND_DUEL_BASE)||mode==="draw"?null:"/images/pet_arena/frostbound-v1/results/"+outcome+".webp";
  if(expected){assert(seal.includes(expected));await page.waitForFunction(url=>performance.getEntriesByType("resource").some(r=>r.name.endsWith(url)),expected);}
  else assert.equal(seal,"none");
  assert.deepEqual([...new Set(requests.filter(p=>/\/results\/(victory|defeat)\.webp$/.test(p)))],expected?[expected]:[]);
  const metrics=await stage.evaluate(el=>{
   const g=el.getBoundingClientRect();
   return {w:g.width,h:g.height,actors:[...el.querySelectorAll(".pa-actor")].map(a=>{const b=a.getBoundingClientRect();return [Math.round(b.x-g.x),Math.round(b.bottom-g.y),Math.round(b.width)];})};
  });
  const rawReceipt=(await result.innerText()).replace(/\s+/g," ").trim();
  if(!before) assert.match(rawReceipt,mode==="practice"?/^UNRANKED PRACTICE /:/^RANKED CHALLENGE /);
  // Decision Clarity adds the mode label and spells out the existing practice restriction.
  const receipt=rawReceipt.replace(/^(?:CONFIRMED DUEL|RANKED CHALLENGE|UNRANKED PRACTICE) /,"")
    .replace("Unranked · no rewards or ranking changes.","Unranked · no rewards.");
  const key=width+"/"+mode;
  if(before)baseline.set(key,{metrics,receipt});
  else assert.deepEqual({metrics,receipt},baseline.get(key),"Stage geometry and visible receipt must remain exact");
  const state=await page.evaluate(()=>({calls:[...new Set(window.calls)],overflow:document.documentElement.scrollWidth>innerWidth}));
  assert.equal(state.overflow,false);
  assert(state.calls.every(route=>["state","defense","history","replay"].includes(route.split("/").at(-1))));
  assert.deepEqual(errors,[]);
  if(dir){await result.scrollIntoViewIfNeeded();await page.screenshot({path:resolve(dir,(before?"before":"after")+"-"+mode+"-"+width+".png")});}
  console.log("PASS",before?"baseline":"Frostbound",mode,width,pref,"ground/HP/outcome/receipt intact",expected||"no seal requested");
  await page.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}
