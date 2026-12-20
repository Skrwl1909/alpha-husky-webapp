// Local only. Clipboard-friendly: run from repository root with playwright installed.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {createReadStream,existsSync,statSync,readFileSync} from "node:fs";
import {resolve,extname} from "node:path";
import {performance} from "node:perf_hooks";
const serve=process.argv.includes("--serve");
const veteranTest=process.env.VETERAN==="1";
const profiles=JSON.parse(readFileSync(new URL("./fixtures/relay_frontier_builds.json",import.meta.url)));
const html=`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>body{background:#07111b;color:#f4fbff;font:16px system-ui}#mapBack.is-action-sector-suspended{visibility:hidden}button{min-height:44px}</style>
<section id="mapBack"><div id="surface"></div></section>
<script>
const params=new URL(location.href).searchParams, high=params.has("high");
// The production shell enables global CSS Lite on these dimensions.
// Frontier's explicit Full must remain usable without touching this class.
if(matchMedia("(max-width: 768px)").matches || matchMedia("(pointer: coarse)").matches){
 document.documentElement.classList.add("ah-perf-lite");
 document.body.classList.add("ah-perf-lite");
}
const enabled=!params.has("off"), veteranUnlocked=params.has("veteran");let simRun=null,simCount=0,lost=false;
window.calls=[];
const profile=high?${JSON.stringify(profiles.equipped)}:${JSON.stringify(profiles.fresh)};
const sector={id:"relay_fringe_02",name:"Deep Carrier",geometry:{x:3,y:3,width:10,height:10},status:"unlocked"};
const growth={version:3,heroes:[{heroId:"alpha",discipline:high?"vanguard":null,ranks:high?{"alpha-strike":2,"alpha-howl":1,"alpha-rend":2}:{}},{heroId:"u02",discipline:null,ranks:{}},{heroId:"u03",discipline:null,ranks:{}}]};
window.apiPost=async(path,body)=>{
 calls.push([path,body]);
 if(path==="/webapp/world-exploration/state")return {ok:true,data:{worldBounds:{width:80,height:80},serverNow:1766250000,sectorCatalog:[sector],combatProfile:profile,frontierEnabled:enabled,frontierVeteranUnlocked:veteranUnlocked}};
 if(path==="/webapp/tactical-foundation/state")return {ok:true,data:{revision:30,playerGrowth:growth}};
 const verb=path.split("/").pop(), put=(extra={})=>({ok:true,run:structuredClone(simRun),...extra});
 if(path.startsWith("/webapp/world-exploration/frontier/")&&enabled){
  if(verb==="state")return {ok:true,enabled,
    ...(veteranUnlocked&&body.difficulty==="veteran"&&!params.has("old-backend")?{veteranUnlocked:true,veteranEncounterVersion:"veteran-1"}:{})};
  if(verb==="start"){
   if(body.difficulty==="veteran"&&!veteranUnlocked)throw Error("not unlocked");
   simRun={...(body.difficulty==="veteran"?{difficulty:"veteran",encounterVersion:"veteran-1"}:{}),id:"test-"+ ++simCount,version:1,stage:0,status:"active",build:{combatProfile:profile,playerGrowth:growth,revision:30}};return put();}
  if(body.runId!==simRun?.id||body.difficulty!==simRun.difficulty)throw Error("wrong fixture run/difficulty");
  if(verb==="abandon"){simRun.status="abandoned";return put();}
  if(verb==="advance"){
   if(body.stage===simRun.stage)simRun.stage++;
   else if(body.stage!==simRun.stage-1)throw Error("wrong fixture stage");
   if(simRun.stage===3){
    simRun.status="completed";
    if(!lost){lost=true;throw Error("response lost after commit");}
    return put({reward:{xp:simRun.difficulty==="veteran"?6:12,bones:0,scrap:0},veteranUnlocked});
   }
   return put();
  }
 }
 throw Error("Unexpected path "+path);
};
</script>
<script src="/js/boot_loaders.js"></script>
<script src="/js/action_sector_runtime.js"></script>
<script>const original=AlphaActionSectorRuntime.create;AlphaActionSectorRuntime.create=function(d){
 const create=d.createScene, update=d.updateScene;
 if(create)d.createScene=function(s,c){create(s,c);window.observed=s;};
 if(update&&d.sectorId==="relay_frontier_v1")d.updateScene=function(s,t,dt){(window.samples??=[]).push(dt);update(s,t,dt);};
 return original(d);
};</script>
<script src="/js/world_exploration.js"></script>
<script>WorldExploration.mountSurface(document.querySelector("#surface"));</script>`;
const types={".js":"text/javascript",".png":"image/png",".webp":"image/webp",".json":"application/json"};
const root=resolve(process.env.RELAY_TEST_ROOT||process.cwd());
const server=createServer((req,res)=>{
 const p=new URL(req.url,"http://localhost").pathname;
 if(p==="/")return res.writeHead(200,{"Content-Type":"text/html"}).end(html);
 if(p==="/hub"&&existsSync("index.html")){
  const full=readFileSync("index.html","utf8");
  const markup=full.slice(full.indexOf('<div id="hubBack"'),full.indexOf("<!-- ✅ Character Sheet"));
  const css=full.slice(full.indexOf("<style>"),full.indexOf('<style id="factionhq-css"'))+"</style>";
  return res.writeHead(200,{"Content-Type":"text/html"}).end(html+css+'<link rel="stylesheet" href="/css/hub_premium.css">'+markup+
    '<script src="/js/home_nav.js"></script><script>HomeNav.openHub();</script>');
 }
 const f=resolve(root,"."+p);
 if(!f.startsWith(root+"/")||!existsSync(f)||!statSync(f).isFile())return res.writeHead(404).end();
 res.writeHead(200,{"Content-Type":types[extname(f)]||"application/octet-stream"});createReadStream(f).pipe(res);
}).listen(0,"127.0.0.1");
await new Promise(ok=>server.once("listening",ok));
const base="http://127.0.0.1:"+server.address().port;
if(serve){console.log("Relay Frontier local playtest:",base,"(add /?high for equipped build)");await new Promise(resolve=>server.once("close",resolve));process.exit(0);}
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const args=["--no-sandbox","--enable-unsafe-swiftshader","--disable-dev-shm-usage"];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args});
const facts=p=>p.evaluate(()=>{
 const s=observed,r=s.rf;
 return {i:r.index,phase:r.status,clock:r.clock,hp:r.hp,perk:r.perks.slice(),ready:r.ready.slice(), build:r.build, p:{x:s.ahPlayer.x,y:s.ahPlayer.y},
  e:s.ahEnemies.getChildren().filter(e=>e.active&&!e.ah.dead).map(e=>({x:e.x,y:e.y,type:e.ah.type,status:e.ah.state,hp:e.ah.hp,max:e.ah.maxHp,bounded:e.body.collideWorldBounds,bleed:e.ah.bleed?.left||0})), textures:s.textures.getTextureKeys().length};
});
async function release(page){for(const k of ["w","a","s","d"])await page.keyboard.up(k);}
async function steer(page,dx,dy){
 await release(page);
 if(Math.abs(dx)>16)await page.keyboard.down(dx>0?"d":"a");
 if(Math.abs(dy)>16)await page.keyboard.down(dy>0?"s":"w");
}
try{
 if(process.env.LEGACY==="1"){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await page.goto(base+"/?off");
  await page.evaluate(async()=>{
   await AHBootLoaders.ensureExplorationRoomLoaded(apiPost);
   const state=await apiPost("/webapp/world-exploration/state",{});
   return AlphaExplorationRoom.open({sectorId:"relay_fringe_01",threatTier:"standard",combatProfile:state.data.combatProfile});
  });
  await page.locator("#alphaExplorationRoom canvas").first().waitFor();
  assert(await page.evaluate(()=>AlphaExplorationRoom.isOpen()));
  await page.evaluate(()=>AlphaExplorationRoom.close());
  assert.equal(await page.locator("#alphaExplorationRoom").count(),0);
  console.log("PASS existing RF01 canvas, compatibility loader and close");
  await page.close();
 }
 if(process.env.HUB==="1"){
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await p.goto(base+"/hub?off");assert(!await p.getByRole("button",{name:"Enter Relay Frontier"}).isVisible());
  await p.goto(base+"/hub");await p.getByRole("button",{name:"Enter Relay Frontier"}).tap({timeout:8500});
  await p.locator(".rf-meta").waitFor({timeout:22000});
  assert(!await p.locator("#hubBack").isVisible());
  await p.locator('[data-action-sector="back"]').tap();
  await p.locator("#hubBack").waitFor();assert.equal(await p.locator("#alphaExplorationRoom").count(),0);
  console.log("PASS original Hub markup: gate OFF hidden; open and return with test gate ON");
  await p.close();
 }
 const off=await browser.newPage();await off.goto(base+"/?off");
 await off.getByText("Deep Carrier").waitFor();assert.equal(await off.locator("[data-we-frontier]").count(),0);await off.close();
 if(veteranTest){
  const stale=await browser.newPage();await stale.goto(base+"/?veteran&old-backend");
  await stale.getByRole("button",{name:/Enter Veteran/}).click();
  await stale.getByRole("button",{name:/Unable to load/}).waitFor();
  assert.equal(await stale.evaluate(()=>window.calls.filter(([url])=>url.endsWith("/frontier/start")).length),0);
  await stale.close();console.log("PASS stale map offer cannot launch a Standard run on old API");
 }
 for(const width of (process.env.WIDTHS||"320,390,430").split(",").map(Number)){
  const high=width!==320&&!process.env.FRESH;
  const captureStart=performance.now();
  const page=await browser.newPage({viewport:{width,height:width===320?660:844},isMobile:true,hasTouch:true,reducedMotion:width===320?"reduce":"no-preference",...(process.env.RECORD_DIR&&width===390?{recordVideo:{dir:process.env.RECORD_DIR,size:{width:390,height:844}}}:{})});
  page.setDefaultTimeout(22000);
  const errors=[],requests=[];
  page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>requests.push(new URL(r.url()).pathname));
  await page.goto(base+"/?"+(high?"high":"")+(veteranTest?"&veteran":""));const intro=performance.now();
  const veteranButton=page.getByRole("button",{name:/Enter Veteran/});
  await page.getByRole("button",{name:"Start expedition"}).waitFor();
  assert.equal(await veteranButton.count(),veteranTest?1:0);
  await (veteranTest?veteranButton:page.getByRole("button",{name:"Start expedition"})).click();
  await page.getByRole("button",{name:/Strike/}).waitFor();
  const first=await facts(page);
  const entry=performance.now()-intro;
  assert.equal(first.hp,high?206:50);
  if(veteranTest){
   assert.match(await page.locator("[data-rf-stage]").textContent(),/Veteran/);
   assert.deepEqual(first.e.map(e=>[e.type,e.max]),[["chaser",24],["chaser",24]]);
  }
  assert.deepEqual(first.build.growth.ranks,high?[2,2,1]:[0,0,0]);
  assert.equal(first.build.skills.strikeRange,high?110:86);
  assert.equal(first.build.skills.rendTicks,high?5:3);
  assert.equal(first.build.skills.howlMs,high?5350:6000);
  assert.equal(await page.locator(".rf-skills button").count(),3);
  for(const b of await page.locator(".rf-controls button").all()){
   const f=await b.boundingBox();assert(f.x>=0&&f.x+f.width<=width&&f.width>=44&&f.height>=44);
  }
  assert(!await page.locator("#surface").isVisible());
  if(!process.env.RELAY_TEST_ROOT){
   const fx=page.getByRole("button",{name:"Full combat effects"});
   assert.equal(await fx.textContent(),"FX: Lite");
   const bounds=await fx.boundingBox();assert(bounds.x>=0&&bounds.x+bounds.width<=width&&bounds.height>=44);
   await fx.tap();
   assert.equal(await fx.textContent(),width===320?"FX: Lite":"FX: Full");
   assert.equal(await fx.getAttribute("aria-pressed"),"true");
   assert.equal(await page.evaluate(()=>document.body.classList.contains("ah-perf-lite")),true);
   assert.equal(await page.evaluate(()=>localStorage.getItem("ah.rf.presentation.v1")),"full");
   assert.equal((await facts(page)).build.combat.maxHp,first.build.combat.maxHp);
   if(!process.env.FULL){await fx.tap();assert.equal(await fx.textContent(),"FX: Lite");}
   const unchanged=await page.evaluate(()=>{
     const s=observed, r=s.rf, button=document.querySelector("[data-fx]");
     const game=()=>JSON.stringify([r.hp,r.ready,r.perks,r.build,r.index,r.id,
       s.ahPlayer.body.width,s.ahPlayer.body.height,
       s.ahEnemies.getChildren().map(e=>[e.ah.hp,e.body.width,e.body.height])]);
     const before=game();button.click();button.click();return before===game();
   });
   assert.ok(unchanged,"Profile toggles never change mechanics or hitboxes");
  }
  const inGame=await page.evaluate(()=>AlphaRelayFrontier.projectGrowth({ok:true,data:{revision:7,playerGrowth:{version:90,heroes:[{heroId:"alpha",discipline:"vanguard",ranks:{"alpha-strike":2}}]}}}).ranks);
  assert.deepEqual(inGame,[0,0,0]);
  if(width===390){
   let done,used=new Set,seen=new Set,firstHit=null,firstDamage=null,firstClear=null,bleed=false,surge=false,shield=false,bleedProof=null,iterations=0;
   if(process.env.RECORD_DIR){console.log("CAPTURE arena1",(performance.now()-captureStart)/1000);await page.screenshot({path:process.env.RECORD_DIR+"/frontier-stage-1.png"});}
   const runtimeMillis=()=>Math.round(performance.now()-intro);
   while(runtimeMillis()<130000){
    const f=await facts(page);seen.add(f.i);assert(f.e.every(e=>e.bounded && e.x>=-5 && e.y>=-5 && e.x<=685 && e.y<=905),JSON.stringify(f.e));
    if(f.phase==="complete"){done=f; if(process.env.RECORD_DIR)console.log("CAPTURE complete", (performance.now()-captureStart)/1000);break;}
    if(f.phase==="failed")throw Error("Died in stage "+f.i+" "+JSON.stringify(f));
    if(f.phase==="pending"){await page.getByRole("button",{name:"Check result / retry"}).click();continue;}
    if(f.phase==="choice"){
     if(f.i===0)firstClear=f.clock; console.log("STAGE",f.i+1,"cleared after",Math.round(f.clock),"HP",f.hp);
     await release(page);await page.locator(f.i===0?(high?"[data-perk=edge]":"[data-perk=repair]"):(high?"[data-perk=echo]":"[data-perk=guard]")).click();
     await page.waitForTimeout(300);
     const next=await facts(page);assert.equal(next.hp,!high?Math.min(50,f.hp+(f.i===0?15:12)):f.hp);assert.equal(next.textures,first.textures);
     if(process.env.RECORD_DIR){console.log("CAPTURE arena"+(next.i+1),(performance.now()-captureStart)/1000);await page.screenshot({path:process.env.RECORD_DIR+"/frontier-stage-"+(next.i+1)+".png"});}
     continue;
    }
    if(f.phase!=="active"){await page.waitForTimeout(100);continue;}
    const e=f.e.sort((a,b)=>((a.type==="sentinel")-(b.type==="sentinel"))||
       Math.hypot(a.x-f.p.x,a.y-f.p.y)-Math.hypot(b.x-f.p.x,b.y-f.p.y))[0];
    if(!e){await page.waitForTimeout(100);continue;}
    const dx=e.x-f.p.x,dy=e.y-f.p.y,dist=Math.hypot(dx,dy), block=e.type==="sentinel"&&e.status!=="recovery";
    shield ||= f.e.some(unit=>unit.type==="sentinel"&&unit.status!=="recovery");
    const pre=f.hp;
    if(!firstHit && used.size && f.e.some(e=>e.hp<e.max)){firstHit=f.clock;}
    if(e.bleed){bleed=true;bleedProof??=e.bleed;}
    if(f.i===1 && !surge){
      surge=(await page.evaluate(()=>observed.rf.surgePhase))>0;
      // Do not let the equipped fixture one-shot the room before its timed hazard runs.
      if(!surge){await release(page);await page.waitForTimeout(75);continue;}
    }
    // Keep 75–105 units to exploit the readable recovery window.
    if(block && dist<122)await steer(page,-dx-dy*.85,-dy+dx*.85);
    else if(dist>77)await steer(page,dx,dy);
    else await release(page);
    if(!block&&dist<124 && f.ready[2]<=f.clock && (f.i>0||used.has(1))){await page.keyboard.press("h");used.add(2);}
    else if(!block && dist<102 && f.ready[1]<=f.clock){await page.keyboard.press("g");used.add(1);}
    else if(!block && dist<f.build.skills.strikeRange && f.ready[0]<=f.clock){await page.keyboard.press("f");used.add(0);}
    if(pre<first.hp) firstDamage??=pre;
    iterations++; if(iterations%90===0)console.log("PLAY", f.i+1,f.phase,f.hp,e.type,e.hp,runtimeMillis());
    await page.waitForTimeout(65);
   }
   await release(page);
   if(done&&process.env.RECORD_DIR)await page.waitForTimeout(950);
   assert(done,JSON.stringify(await facts(page)));
   assert.deepEqual([...seen],[0,1,2]);assert.equal(used.size,3);assert(surge&&shield,JSON.stringify({bleed,surge,shield}));
   assert.deepEqual(done.perk,high?["edge","echo"]:["guard"]);
   const afterFirst=await page.evaluate(()=>{const d=samples.slice().sort((a,b)=>a-b);return {samples:d.length,p50:d[Math.floor(d.length*.5)],p95:d[Math.floor(d.length*.95)]};});
   console.log("PASS full 390",high?"equipped":"fresh",JSON.stringify({entry,firstHit,firstClear,last:done.clock,firstDamage,bleedProof,hp:done.hp,iterations,frame:afterFirst}));
   assert(await page.getByText(veteranTest?"Received: 6 XP":"Received: 12 XP").isVisible());
   await page.getByRole("button",{name:"Run again"}).click();
   await page.waitForFunction(()=>observed.rf.status==="active");
   const retry=await facts(page);assert.equal(retry.i,0);assert.equal(retry.hp,high?206:50);assert.deepEqual(retry.perk,[]);
  }else{
   if(width===320&&!veteranTest){
    // Deterministic low-damage event proof: positions are controlled in this
    // disposable fixture, but cast and damage still go through real game input.
    const before=await page.evaluate(()=>{
      const s=observed,p=s.ahPlayer,e=s.ahEnemies.getChildren()[0];
      e.body.reset(p.x,p.y-94);return e.ah.hp;
    });
    await page.keyboard.press("g");
    const impact=await page.evaluate(()=>observed.ahEnemies.getChildren()[0].ah.hp);
    assert(impact>0&&impact<before,"Rend direct hit must not kill the fresh test target");
    assert.equal((await facts(page)).e[0].bleed,3);
    await page.waitForFunction(hp=>observed.ahEnemies.getChildren()[0]?.ah.hp<hp,impact);
    console.log("PASS fresh Rend impact and separate subsequent bleed tick");
   }
   // Physical-style pointer events drive the actual joystick and validate release.
   if(width===430){
    await page.locator('[data-skill="2"]').tap();
    assert((await facts(page)).ready[2]>0,"mobile tap activates Howl");
   }
   const neutral=(await facts(page)).p;
   const stick=await page.locator(".rf-stick").boundingBox();
   await page.mouse.move(stick.x+stick.width/2,stick.y+stick.height/2-24);await page.mouse.down();await page.waitForTimeout(370);await page.mouse.up();
   const moved=(await facts(page)).p;assert(moved.y<neutral.y-12,[neutral,moved]);
   await page.waitForTimeout(150);const settled=(await facts(page)).p;assert(Math.abs(settled.y-moved.y)<12);
   const normal=(await facts(page)).clock;
   await page.evaluate(()=>{Object.defineProperty(document,"hidden",{value:true,configurable:true});document.dispatchEvent(new Event("visibilitychange"));});
   await page.waitForTimeout(250);
   assert((await facts(page)).clock-normal<100);
   await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event("visibilitychange"));});
   await page.waitForTimeout(160);
   assert((await facts(page)).clock>normal);
  }
  await page.locator('[data-action-sector="back"]').click();
  await page.locator("#alphaExplorationRoom").waitFor({state:"detached"});
  assert(await page.locator("#surface").isVisible());
  assert.deepEqual(errors,[]);
  if(veteranTest){
   const requests=await page.evaluate(()=>window.calls.filter(([url])=>url.includes("/frontier/")&&!url.endsWith("/state")));
   assert(requests.every(([,body])=>body.difficulty==="veteran"));
  }
  const calls=await page.evaluate(()=>window.calls.map(o=>o[0]));
  assert(calls.every(p=>/^\/webapp\/world-exploration\/(?:state|frontier\/(?:state|start|advance|abandon))$/.test(p)));
  assert.equal(requests.filter(p=>p.includes("phaser.min.js")).length,1);
  if(process.env.FULL && !process.env.RELAY_TEST_ROOT){
   await page.getByRole("button",{name:"Start expedition"}).click();
   await page.locator("[data-fx]").waitFor();
   assert.equal(await page.locator("[data-fx]").textContent(),width===320?"FX: Lite":"FX: Full");
   await page.locator('[data-action-sector="back"]').click();
   await page.locator("#alphaExplorationRoom").waitFor({state:"detached"});
   console.log("PASS selected quality persists on re-entry");
  }
  console.log("PASS viewport",width,"cold entry ms",Math.round(entry),"restored, scoped Frontier requests");
  const rec=page.video();await page.close();if(rec)console.log("VIDEO",await rec.path());
 }
}finally{await browser.close();server.close();}
