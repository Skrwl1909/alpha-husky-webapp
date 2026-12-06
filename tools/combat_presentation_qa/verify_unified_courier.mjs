/** Actual React input and strict host parser against a recorded local
 * authority gateway tape. No live API calls, human accounts or mocked results. */
import assert from "node:assert/strict";
import {readFileSync,mkdirSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {resolve} from "node:path";

const requireFromRepository=createRequire(resolve("package.json"));
const {build,createServer}=await import(requireFromRepository.resolve("vite"));
const {chromium}=requireFromRepository("playwright");
const path=process.env.COURIER_TAPE||"tools/fixtures/combat-presentation/dead-relay-courier.json";
const tape=JSON.parse(readFileSync(path,"utf8"));
const out=resolve(process.env.COURIER_OUT||"../unified-courier-evidence");
mkdirSync(out,{recursive:true});
const start=tape.steps.find(s=>s.route.endsWith("/mission/start"));
const initial=tape.steps.find(s=>s.route.endsWith("/recover/state"));
const settle=tape.steps.find(s=>s.route.endsWith("/mission/continue"));
const commands=tape.steps.filter(s=>s.route.endsWith("/recover/command"));
const courier=initial.response.recover.battle.units.find(u=>u.archetype==="COURIER");
assert.equal(commands.length,tape.source.commandCount);
assert.equal(tape.source.missionId,"dead-relay-courier");
assert(courier?.id);
const entry=`
import React from "react";
import {createRoot} from "react-dom/client";
import {TacticalApp} from "/tactical-ops-src/ui/App.tsx";
import {useBattleStore as store} from "/tactical-ops-src/store/battleStore.ts";
import {getSkill} from "/tactical-ops-src/data/skills.ts";
import {TACTICAL_CSS} from "/tactical-ops-src/styles.ts";
import {setUnitPresentationComparison} from "/tactical-ops-src/ui/combatPresentation/SkinnedActor.tsx";
import {setHoundKeyPoseComparison} from "/tactical-ops-src/ui/combatPresentation/HoundKeyPose.tsx";
import {setCombatPresentationAB} from "/tactical-ops-src/ui/combatPresentation/observer.ts";
import {disableOptionalCombatArt} from "/tactical-ops-src/ui/combatPresentation/atlas.ts";
const old=new URLSearchParams(location.search).get("variant")==="A";
setUnitPresentationComparison(old,old);
setHoundKeyPoseComparison(old);
setCombatPresentationAB(true,false);
disableOptionalCombatArt();
const tape=${JSON.stringify(tape)};
const state=tape.steps.find(s=>s.route.endsWith("/foundation/state")||s.route.endsWith("tactical-foundation/state"));
const start=tape.steps.find(s=>s.route.endsWith("/mission/start"));
const initial=tape.steps.find(s=>s.route.endsWith("/recover/state"));
const commands=tape.steps.filter(s=>s.route.endsWith("/recover/command"));
const settle=tape.steps.find(s=>s.route.endsWith("/mission/continue"));
const calls=[], errors=[], samples=[];
let cursor=0, started=false, settled=false;
const style=document.createElement("style");style.textContent=TACTICAL_CSS;document.head.append(style);
function sorted(o){
  if(Array.isArray(o))return o.map(sorted);
  if(o&&typeof o==="object")return Object.fromEntries(Object.keys(o).sort().map(k=>[k,sorted(o[k])]));
  return o;
}
window.apiPost=async(p,body)=>{
  if(!p.startsWith("/webapp/tactical-foundation/"))return {ok:false,code:"isolated_fixture"};
  let step=p===state.route?state:p===start.route?start:p===initial.route?initial:p===settle.route?settle:commands[cursor];
  if(step?.route!==p){if(p.startsWith("/webapp/tactical-foundation/campaign/"))return {ok:false,code:"isolated_fixture"};errors.push({unexpected:p,body});throw Error("Unexpected gateway route "+p);}
  const expected=structuredClone(step.request);
  if("requestId" in expected)expected.requestId=body.requestId;
  if(JSON.stringify(sorted(body))!==JSON.stringify(sorted(expected))){
    errors.push({p,body,expected});throw Error("Gateway request drift: "+p);
  }
  calls.push({p,body});
  if(p===start.route){if(started)throw Error("duplicate start");started=true;}
  if(p===settle.route){if(settled||cursor!==commands.length)throw Error("early or repeated settlement");settled=true;}
  if(p.endsWith("/recover/command"))cursor++;
  return structuredClone(step.response);
};
store.setState({screen:"war-table",progression:state.response.data,foundationCompleted:true,progressionStatus:"ready",onboardingEnabled:true});
window.QA={store,errors,calls,samples,cursor:()=>cursor,skillName:id=>getSkill(id).name,
 enter(){store.getState().openOperationBrief(start.request.missionId);store.getState().deploy();},
 asyncSnapshot(){const s=store.getState();return {battle:s.battle,result:s.campaignResult,busy:s.busy,screen:s.screen};}};
function tick(now){
  const s=store.getState(), c=s.battle.units.find(u=>u.id===${JSON.stringify(courier.id)});
  if(c&&s.screen==="battle"){
    const affected=[...document.querySelectorAll('[data-hound="COURIER"][data-unit-pose]')];
    const node=affected.find(el=>el.closest(".t-token"))||affected[0];
    const token=node?.closest(".t-token");
    const extra=token?.querySelector('[data-hound-extra-pose="courier-sprint"]');
    const extraStyle=extra&&getComputedStyle(extra);
    const current={extraPose:extra?.dataset.houndExtraPose??null,extraFacing:extra?.dataset.facing??null,
      extraVisible:!!(extraStyle&&extraStyle.visibility==="visible"&&extraStyle.display!=="none"&&extra.complete&&extra.naturalWidth===512),
      baseVisible:node?getComputedStyle(node).visibility==="visible":false,motionPath:token?.dataset.motionPath??null,
      ordinal:cursor,t:Math.round(now),c:c.c,r:c.r,hp:s.displayHp[c.id]??c.hp,impact:s.impactId===c.id,
      pose:node?.dataset.unitPose??null,facing:node?.dataset.facing??null,loaded:!!(node?.complete&&node?.naturalWidth>0),
      src:node?.getAttribute("src")??null};
    samples.push(current);
  }
  requestAnimationFrame(tick);
}
createRoot(document.getElementById("mount")).render(React.createElement(TacticalApp));
requestAnimationFrame(tick);
if(new URLSearchParams(location.search).has("manual"))requestAnimationFrame(()=>QA.enter());
`;
const shell='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#071017}</style><div id="tacticalOpsRoot" data-open="1"><div id="mount" style="height:100%"></div></div><script type="module" src="/@courier-qa"></script>';
const exportDir=process.env.COURIER_EXPORT;
if(exportDir){
  const dir=resolve(exportDir);mkdirSync(dir,{recursive:true});
  await build({configFile:false,define:{"process.env.NODE_ENV":'"production"'},plugins:[{name:"courier-static",resolveId:id=>id.endsWith("/courier-entry")?"\0courier-entry":null,load:id=>id==="\0courier-entry"?entry:null}],
    build:{emptyOutDir:false,outDir:dir,lib:{entry:"/courier-entry",name:"CourierReview",formats:["iife"],fileName:()=>"courier.js"},minify:true,target:"es2020"},logLevel:"warn"});
  writeFileSync(resolve(dir,"courier.html"),shell.replace('<script type="module" src="/@courier-qa"></script>','<script defer src="/courier.js"></script>'));
  const escape=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const names={"alpha-howl":"HOWL","alpha-rend":"REND","alpha-strike":"STRIKE","u02-burst":"LUNGE","u02-shot":"THRUST","u03-pack":"PACK SUPPORT","u03-tap":"SWEEP"};
  const lines=commands.map((step,i)=>{
    const b=(i?commands[i-1]:initial).response.recover.battle;
    const cmd=step.request.command,actor=b.units.find(u=>u.id===b.activeId)?.name;
    const target=b.units.find(u=>u.id===cmd.targetId)?.name;
    return "<li>"+escape(actor+" · "+(cmd.type==="move"?`Move to ${cmd.c},${cmd.r}`:cmd.type==="skill"?(names[cmd.skillId]??cmd.skillId)+(target?" → "+target:""):cmd.type))+"</li>";
  }).join("");
  writeFileSync(resolve(dir,"courier-guide.html"),'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#131d25;color:#fff;font:16px/1.45 system-ui;max-width:42rem;margin:2rem auto;padding:0 1rem}a{color:#8ee8ff}li{margin:.24rem 0}</style><h1>Dead Relay · Courier</h1><p>Offline replay of one verified run. Follow the recorded commands below. Restart the tab to replay.</p><p><a target="_blank" href="/courier.html?variant=A&amp;manual=1">A · original</a> · <a target="_blank" href="/courier.html?variant=B&amp;manual=1">B · new pose treatment</a></p><ol>'+lines+'</ol>');
  process.exit(0);
}
const vite=await createServer({configFile:false,cacheDir:"node_modules/.vite-courier-audit-clean",optimizeDeps:{noDiscovery:true,include:["react","react-dom","react-dom/client","react/jsx-dev-runtime","zustand","lucide-react"]},server:{host:"127.0.0.1",port:0,hmr:false},plugins:[{
  name:"courier-a-b",configureServer(server){
    server.middlewares.use((req,res,next)=>{
      if(!req.url?.startsWith("/?variant="))return next();
      res.setHeader("Content-Type","text/html");res.end(shell);
    });
  },
  resolveId:id=>id==="/@courier-qa"?"\0courier-entry":null,
  load:id=>id==="\0courier-entry"?entry:null,
}]});
await vite.listen();
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox","--disable-dev-shm-usage"]});
const stable=b=>({outcome:b.outcome,unitTurn:b.unitTurn,round:b.round,activeId:b.activeId,objective:b.objective,
 units:b.units.map(u=>({id:u.id,c:u.c,r:u.r,hp:u.hp,maxHp:u.maxHp,defeated:u.defeated,hasMoved:u.hasMoved,hasActed:u.hasActed,statuses:u.statuses,cooldowns:u.cooldowns}))});
const shotMove=tape.proof.movement.COURIER[0];
const shotHit=tape.proof.damageTaken.COURIER.find(x=>x.command!==shotMove.command);
const shotDown=tape.proof.damageTaken.COURIER.at(-1);
const all=[];
const scenarios=process.env.COURIER_CASES?JSON.parse(process.env.COURIER_CASES):[
  {variant:"A",width:390},{variant:"B",width:390},{variant:"B",width:320,reducedMotion:"reduce"},{variant:"B",width:390,blockSprint:true},
];
try {
  for(const spec of scenarios){
    const label=spec.variant+"-"+spec.width+(spec.reducedMotion?"-reduced":"")+(spec.blockSprint?"-blocked":"");
    const page=await browser.newPage({viewport:{width:spec.width,height:844},hasTouch:true,reducedMotion:spec.reducedMotion??"no-preference"});
    const errors=[], asset404=[], assetRequests=[], assets=new Set();
    const sprintRoute="**/images/tactical_ops/hounds/motion/courier_sprint.webp";
    let blockedSprint=0;
    if(spec.blockSprint) await page.route(sprintRoute,route=>{blockedSprint++;return route.abort();});
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.url().includes("/tactical_ops/hounds/")&&r.status()>=400)asset404.push(r.url());});
    page.on("request",r=>{const p=new URL(r.url()).pathname;if(p.includes("/tactical_ops/hounds/hound_courier_")||p.endsWith("/courier_sprint.webp"))assetRequests.push(p);if(/^\/(?:images|assets|fonts)\//.test(p))assets.add(p);});
    await page.goto("http://127.0.0.1:"+vite.httpServer.address().port+"/?variant="+spec.variant);
    await page.waitForFunction(()=>window.QA);
    await page.evaluate(()=>QA.enter());
    try{await page.locator(".t-field").waitFor({timeout:10000});}catch(e){console.error(await page.evaluate(()=>({calls:QA.calls,errors:QA.errors,progressionError:QA.store.getState().progressionError})),errors);throw e;}
    assert.equal(await page.locator(".t-grid > *").count(),70);
    assert.deepEqual(stable((await page.evaluate(()=>QA.asyncSnapshot())).battle),stable(initial.response.recover.battle));
    const comparison=[];
    for(const [i,step] of commands.entries()){
      const n=i+1,cmd=step.request.command;
      const skip=page.getByRole("button",{name:"Skip",exact:true});
      const close=page.getByRole("button",{name:/^(skip transmission|skip dialogue)$/i});
      if(await close.count()===1&&await close.isVisible())await close.click();
      try{
        if(cmd.type==="move")await page.getByRole("button",{name:new RegExp(`^Move to ${cmd.c},${cmd.r}(\\.|$)`)}).click({timeout:6000});
        else if(cmd.type==="skip")await skip.click({timeout:6000});
        else if(cmd.type==="skill"){
          const name=await page.evaluate(id=>QA.skillName(id),cmd.skillId);
          await page.locator(".t-actions button").filter({has:page.locator(".name",{hasText:name})}).click({timeout:6000});
          if(cmd.targetId)await page.locator(`.t-unit-hit[data-unit-id="${cmd.targetId}"]`).click({timeout:6000});
        }else assert.fail("Unknown trace input: "+JSON.stringify(cmd));
      }catch(e){console.error(label,n,cmd,await page.evaluate(()=>({errors:QA.errors,state:QA.asyncSnapshot().screen})),errors);throw e;}
      if(spec.variant==="B"&&!spec.blockSprint&&!spec.reducedMotion&&n===shotMove.command){
        try { await page.waitForFunction(n=>QA.samples.some(s=>s.ordinal===n&&s.extraVisible),n,{timeout:4000}); } catch(e){ console.error(assetRequests,asset404,errors,await page.evaluate(n=>[...new Set(QA.samples.filter(s=>s.ordinal===n).map(x=>JSON.stringify([x.pose,x.facing,x.motionPath,x.extraPose,x.extraFacing,x.extraVisible,x.baseVisible])))],n)); throw e; }
        await page.screenshot({path:resolve(out,label+"-sprint.png")});
      }
      if([shotMove.command,shotHit.command,shotDown.command].includes(n)&&spec.width===390){
        const kind=n===shotMove.command?"move":n===shotHit.command?"hit":"down";
        try {
          await page.waitForFunction(({n,kind,next})=>QA.samples.some(s=>s.ordinal===n&&(kind==="move"?s.c===next[0]&&s.r===next[1]:s.impact)),{n,kind,next:shotMove.destination},{timeout:6000});
          await page.screenshot({path:resolve(out,`${label}-${kind}.png`)});
        }catch(e){console.warn(label,"capture warning",kind,e.message);}
      }
      await page.waitForFunction(n=>QA.cursor()===n&&!QA.asyncSnapshot().busy,n,{timeout:18000});
      const s=await page.evaluate(()=>QA.asyncSnapshot());
      assert.deepEqual(stable(s.battle),stable(step.response.recover.battle),label+" step "+n);
      comparison.push(stable(s.battle));
    }
    await page.waitForFunction(()=>QA.asyncSnapshot().result?.settlementReceipt?.status==="CONFIRMED");
    const final=await page.evaluate(()=>({result:QA.asyncSnapshot().result,samples:QA.samples,errors:QA.errors,calls:QA.calls}));
    for(const key of ["victory","objectiveComplete","runId","missionId","intelEarned","turns","atlasPointsGranted"])
      assert.deepEqual(final.result[key],settle.response.campaignResult[key],key);
    assert.deepEqual(errors,[]);
    assert.deepEqual(final.errors,[]);
    assert.deepEqual(asset404,[]);
    assert.equal(final.calls.filter(c=>c.p.endsWith("/mission/continue")).length,1);
    const poses=[...new Set(final.samples.map(s=>s.pose).filter(Boolean))];
    if(spec.variant==="A")assert.deepEqual(poses,[]);
    else {
      assert(poses.includes("stride"),"real Courier movement pose");
      assert(poses.includes("hit"),"real Courier hit pose");
      assert(poses.includes("down"),"real Courier defeat pose");
      assert(final.samples.some(x=>x.loaded&&x.src?.includes("hound_courier_")),"decoded exact Courier art");
    }
    const sprintSamples=final.samples.filter(x=>x.extraVisible);
    const sprintRequests=assetRequests.filter(x=>x.endsWith("/courier_sprint.webp")).length;
    const sprintOrdinals=[...new Set(sprintSamples.map(x=>x.ordinal))];
    const horizontal=tape.proof.movement.COURIER.filter(x=>x.origin[1]===x.destination[1]);
    if(spec.variant==="A"){assert.equal(sprintRequests,0);assert.deepEqual(sprintOrdinals,[]);}
    else if(spec.blockSprint||spec.reducedMotion){
      assert.equal(sprintSamples.length,0,label+" must use visible directional fallback");
      assert(final.samples.some(x=>x.pose==="stride"&&x.baseVisible&&x.loaded),label+" visible stock art");
      if(spec.blockSprint)assert(blockedSprint>0,"blocking route exercised");
    }else {
      assert(horizontal.every(move=>sprintOrdinals.includes(move.command)),"every accepted horizontal traversal must visibly start within its source command");
      const pathEndpoints=x=>{
        const cells=x.motionPath?.split(";");return cells?.length>=2 ? [cells[0],cells.at(-1)] : [];
      };
      const movementOrdinals=new Set();
      const vertical=tape.proof.movement.COURIER.filter(x=>x.origin[1]!==x.destination[1]);
      assert(vertical.every(move=>!sprintOrdinals.includes(move.command)),"never display sprint during accepted vertical traversal");
      for(const x of sprintSamples){
        const [origin,destination]=pathEndpoints(x);
        const move=horizontal.find(p=>p.origin.join(",")===origin&&p.destination.join(",")===destination);
        assert(move&&x.ordinal>=move.command,"visible key pose must be on the recorded horizontal path, including any in-flight tail: "+JSON.stringify(x));
        movementOrdinals.add(move.command);
        assert.equal(x.extraFacing,move.destination[0]>move.origin[0]?"right":"left");
        assert.equal(x.pose,"stride");
        assert.equal(x.baseVisible,false,"no stacked art after pose decode");
        assert(x.motionPath?.split(";").length>=2,"movement actually running");
      }
      assert.deepEqual([...movementOrdinals],horizontal.map(x=>x.command));
      console.log("Visible sprint command windows",horizontal.map(move=>({
        sourceCommand:move.command,
        samples:sprintSamples.filter(x=>pathEndpoints(x).join(";")===move.origin.join(",")+";"+move.destination.join(",")).map(x=>x.ordinal).filter((value,i,all)=>all.indexOf(value)===i)
      })));
      assert(sprintRequests>0);
      assert(final.samples.some(x=>x.ordinal===tape.proof.movement.COURIER.at(-1).command&&x.pose==="stride"&&x.baseVisible&&x.loaded),"vertical confirmed movement retains directional art");
    }
    console.log(label,JSON.stringify({sprintOrdinals,sprintRequests,blockedSprint,sprintSamples:sprintSamples.length}));
    await page.screenshot({path:resolve(out,label+"-result.png")});
    all.push({label,commandCount:comparison.length,poses,sprintOrdinals,sprintRequests,blockedSprint,assetRequests,assets:[...assets].sort(),result:final.result,comparison,samples:final.samples});
    console.log("PASS",label,comparison.length,"confirmed commands",poses,"Courier art gets:",assetRequests.length);
    await page.close();
  }
  for(const r of all.slice(1)){assert.deepEqual(r.comparison,all[0].comparison);assert.deepEqual(r.result,all[0].result);}
  writeFileSync(resolve(out,"used-assets.txt"),[...new Set(all.flatMap(r=>r.assets))].sort().join("\n")+"\n");
  writeFileSync(resolve(out,"results.json"),JSON.stringify({source:tape.source,tapeSha256:createHash("sha256").update(readFileSync(path)).digest("hex"),route:"recorded isolated real authority",results:all},null,2)+"\n");
} finally {await browser.close();await vite.close();}
