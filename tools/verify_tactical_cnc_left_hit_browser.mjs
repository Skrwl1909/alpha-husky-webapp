/** Isolated real BattleScreen + existing engine-confirmed CNC incoming strike. */
import assert from "node:assert/strict";
import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {createServer} from "vite";
import {chromium} from "playwright";

const out=process.env.CNC_V3_QA_OUT||"artifacts/cnc-v3";
mkdirSync(out,{recursive:true});
const server=await createServer({configFile:false,cacheDir:"node_modules/.vite-cnc-v3-qa",
 optimizeDeps:{noDiscovery:true,include:["react","react-dom","react-dom/client","react/jsx-dev-runtime","zustand","lucide-react"]},
 server:{host:"127.0.0.1",port:0,hmr:false},
 plugins:[{name:"cnc-v3-qa",configureServer(v){v.middlewares.use("/cnc-v3-qa",(req,res)=>{
  const lite=req.url?.includes("lite=1")?" class=ah-perf-lite":"";
  res.setHeader("Content-Type","text/html");
  res.end('<!doctype html><html'+lite+'><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<div id="tacticalOpsRoot" data-open="1" data-layout="compact"><div class="t-shell" data-screen="battle"><div id="mount"></div></div></div>'+
    '<script type="module" src="/tools/fixtures/battlefield-p5.tsx"></script>');
 });}}]});
await server.listen();
const url="http://127.0.0.1:"+server.httpServer.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
const cases=[
 ["left",390,-1,0],["right",390,1,0],["blocked",390,-1,0],["bad-size",390,-1,0],
 ["left-narrow",320,-1,0],["left-wide",430,-1,0],["lite",320,-1,0],["reduced",430,-1,0],
 ["replay",390,-1,0],["vertical",390,0,-1],["no-contact",390,-1,0],
];
const reports=[];
try{
 for(const [mode,width,dx,dy] of cases){
  const page=await browser.newPage({viewport:{width,height:width===320?640:844},isMobile:true,hasTouch:true,reducedMotion:mode==="reduced"?"reduce":"no-preference"});
  const errors=[],newRequests=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>{if(r.url().includes("/cnc_v3_left_hit/"))newRequests.push(r.url());});
  if(mode==="blocked")await page.route("**/cnc_v3_left_hit/left.webp",r=>r.abort());
  if(mode==="bad-size")await page.route("**/cnc_v3_left_hit/left.webp",r=>r.fulfill({contentType:"image/png",body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64")}));
  await page.goto(url+"/cnc-v3-qa"+(mode==="lite"?"?lite=1":mode==="replay"?"?replay=1":""));
  await page.locator(".t-field").waitFor({timeout:8000}).catch(e=>{console.error(mode,errors);throw e;});
  const actor=page.locator('.t-token[data-visual-unit="ally-02"]');
  await page.evaluate(({mode,dx,dy})=>{
   const s=fixture.store,b=s.getState().battle;
   const before={...b,activeId:"enemy",units:b.units.map(u=>u.id==="enemy"?{...u,c:3+dx,r:2+dy}:u.id==="ally-02"?{...u,c:3,r:2}:u.id==="h3"?{...u,c:5,r:1}:u)};
   s.setState({battle:before,busy:false,replayRun:mode==="replay"?{}:null});
  },{mode,dx,dy});
  if(mode.startsWith("left")){
   // Exercise a decoded atlas, not a fixed-time assumption about cold browser startup.
   await page.waitForFunction(()=>["cnc_living_v1","cnc_v3_left_hit"].every(dir=>
    performance.getEntriesByType("resource").some(e=>e.name.includes(`/${dir}/`)&&e.responseEnd>0)));
   await page.evaluate(async()=>{
    await Promise.all(["/images/tactical_ops/cnc_living_v1/front.webp","/images/tactical_ops/cnc_v3_left_hit/left.webp"].map(async src=>{
     const image=new Image();image.src=src;await image.decode();
    }));
    for(let i=0;i<3;i++)await new Promise(requestAnimationFrame);
   });
  } else if(!["lite","reduced"].includes(mode))await page.waitForTimeout(420);
  await actor.locator("img.body").waitFor({state:"visible"});
  const legacy=await actor.locator("img.body").boundingBox();
  const report=await page.evaluate(async mode=>{
   const s=fixture.store,b=s.getState().battle;
   const from=b.units.find(u=>u.id==="enemy"),to=b.units.find(u=>u.id==="ally-02");
   const {enemyScene}=await import("/tactical-ops-src/ui/enemyAttackPresentation.ts");
   const result=fixture.engine.trySkill(b,"hostile-strike",to.id);
   if(!result.ok)throw Error("fixture command must be accepted");
   const hp=result.state.units.find(u=>u.id===to.id).hp,damage=result.events.find(e=>e.type==="damage"&&e.unitId===to.id)?.amount;
   if(!(damage>0&&to.hp-hp===damage&&hp>0))throw Error("verified positive nonlethal CNC hit required");
   const scene=enemyScene(from,"hostile-strike",result.events,b.units,928);
   if(!scene||scene.targetId!==to.id)throw Error("confirmed recipient");
   const obs=[];
   const observer=new MutationObserver(()=>{
    const e=document.querySelector('.t-token[data-visual-unit="ally-02"] canvas[data-unit-skin="cnc"]');
    if(!e)return;
    const r=e.getBoundingClientRect(),row={atlas:e.dataset.unitAtlas,facing:e.dataset.facing,
      frame:Number(e.dataset.unitFrame),bottom:r.bottom,width:r.width,height:r.height,transform:getComputedStyle(e).transform};
    if(!obs.some(p=>p.atlas===row.atlas&&p.frame===row.frame)){
      row.image=e.toDataURL();obs.push(row);
    }
   });
   observer.observe(document.querySelector("#mount"),{subtree:true,childList:true,attributes:true,attributeFilter:["data-unit-frame","data-unit-atlas"]});
   window.cncV3Evidence=obs;
   s.setState({battle:result.state,busy:true,enemyScene:scene,impactId:mode==="no-contact"?null:to.id,impactKey:49});
   return {hp,damage,target:scene.targetId,contactMs:scene.contactMs};
  },mode);
  const preferred=mode.startsWith("left"), stock=["right","blocked","bad-size"].includes(mode);
  if(preferred||stock)await actor.locator('canvas[data-unit-skin="cnc"]').waitFor({state:"visible",timeout:2000});
  if(mode==="left"||mode==="blocked")await page.screenshot({path:join(out,mode+".png")});
  await page.waitForTimeout(205);
  const trace=await page.evaluate(()=>window.cncV3Evidence);
  if(preferred||stock){
   const entry=trace[0], want=preferred?"cnc_v3_left_hit":"cnc_living_v1";
   assert.equal(entry.atlas,want,mode);
   assert.equal(entry.frame,preferred?0:16);
   assert.equal(entry.facing,preferred?"left":"front");
   assert.equal(trace.some(x=>x.atlas===want&&x.frame===(preferred?1:0)),true,"existing hit-to-rest timing completed");
   assert(Math.abs(entry.bottom-legacy.y-legacy.height)<4,JSON.stringify({legacy,atlas:entry.atlas,bottom:entry.bottom}));
   assert.equal(await actor.locator("img.body").isVisible(),false,"one body");
   if(mode==="left"||mode==="blocked")writeFileSync(join(out,mode+"-contact-canvas.png"),Buffer.from(entry.image.split(",")[1],"base64"));
  }else assert.equal(trace.length,0,mode);
  if(["lite","reduced","replay"].includes(mode))assert.deepEqual(newRequests,[]);
  await page.evaluate(()=>fixture.store.setState({busy:false,enemyScene:null,impactId:null}));
  await actor.locator("img.body").waitFor({state:"visible"});
  assert.equal(await actor.locator("canvas").count(),0,"original body returns after the confirmed hit");
  assert.deepEqual(errors,[]);
  const result={mode,width,actual:report,requests:newRequests.length,trace:trace.map(({image,...x})=>x)};
  reports.push(result); console.log("CNC_LEFT_HIT_PASS",JSON.stringify(result));
  await page.close();
 }
 writeFileSync(join(out,"results.json"),JSON.stringify(reports,null,2));
}finally{await browser.close();await server.close();}
