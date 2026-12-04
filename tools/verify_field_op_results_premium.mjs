/** Actual React/store + raw production CSS; synthetic isolated states, no live APIs. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import vm from 'node:vm';
import {createServer} from 'vite';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const phase=process.env.RESULTS_PHASE||'after',production=process.env.RESULTS_RUNTIME==='production';
const cinematic=process.env.RESULTS_CINEMATIC==='1';
const out=`artifacts/${cinematic?'cinematic-results':'field-results'}/${phase}${production?'-production':''}`;
mkdirSync(out,{recursive:true});
// Reuse the established canonical-shaped Purpose/Return fixture, not invented game systems.
const fixtureSource=readFileSync('tools/verify_tactical_purpose_return_browser.mjs','utf8');
const scope={};vm.runInNewContext(fixtureSource.slice(fixtureSource.indexOf('const entry='),fixtureSource.indexOf('\nconst server='))+';globalThis.entry=entry',scope);
const extra=`
const scenario=params.get('scenario')||'victory',s=store.getState(),r={...s.fieldResult};
const patch={selectedMasteryChallenge:null,selectedVeteranChallenge:false,currentFieldContext:null,chapterMode:false};
if(['failure','pending','error','stale','missing','zero','rank4','veteran'].includes(scenario)){
 if(scenario==='failure'){r.victory=false;r.progressEarned=0;r.progressAfter=r.progressBefore;r.xpGranted=0;r.bonesGranted=0;r.regionalApplied=false;r.challengeSuccess=false;r.challengeBonus=0;patch.battle={...s.battle,results:{...s.battle.results,victory:false},failureReason:'DEADLINE'};}
 if(['pending','error','stale'].includes(scenario)) {patch.fieldResult=scenario==='stale'?{...r,runId:'another-run'}:null;patch.progressionCommitPending=scenario==='pending';patch.progressionError=scenario==='error'?'Connection interrupted. Retry saving.':null;}
 if(scenario==='missing'){delete r.xpGranted;delete r.bonesGranted;r.rewardAmountsAvailable=false;}
 if(scenario==='zero'){r.xpGranted=0;r.bonesGranted=0;r.progressEarned=0;r.progressAfter=r.progressBefore;r.challengeBonus=0;r.firstCycleSecure=false;r.firstCycleChallenge=false;r.regionalApplied=false;}
 if(scenario==='veteran')r.veteranCareer={before:7,after:8,unlocked:false,reason:'eligible_advanced',gained:1};
 if(scenario==='rank4'){r.rankBefore=3;r.rankAfter=4;r.veteranCareer={before:11,after:12,unlocked:true,reason:'unlocked',gained:1};}
}
if(!['pending','error','stale'].includes(scenario))patch.fieldResult=r;
if(scenario==='stale-mission')patch.fieldResult={...r,missionId:'field-relay-hold'};
if(scenario==='unrecorded')patch.fieldResult=null;
if(scenario.startsWith('p3-')){
 const pair={'p3-step':[3,2],'p3-breakthrough':[2,1],'p3-clear':[1,0],'p3-recorded':[1,1]}[scenario];
 if(pair)Object.assign(r,{victory:true,regionalApplied:scenario!=='p3-recorded',pressureBefore:pair[0],pressureAfter:pair[1],rankAfter:r.rankBefore,masteryChanges:[],veteranCareer:null,firstCycleSecure:false,progressEarned:0,progressAfter:r.progressBefore});
 patch.fieldResult=r;
}
if(scenario.startsWith('payout-')){
 Object.assign(r,{xpGranted:8,bonesGranted:16,rewardAmountsAvailable:true});
 if(scenario==='payout-pending')Object.assign(patch,{fieldResult:null,progressionCommitPending:true});
 const balances={bones:24,scrap:4,rune_dust:1};
 const first={key:'first',name:'First Gear',slot:'armor',stars:1,maxStars:5,canUpgrade:false,costNext:{bones:24,scrap:8,rune_dust:3}};
 // Thumbnail fixtures deliberately cover both a valid image and a broken image without depending on Cloudinary uptime.
 const target={key:'target',name:'Target Gear',slot:'weapon',stars:2,maxStars:5,canUpgrade:scenario==='payout-ready',costNext:{bones:24,scrap:8,rune_dust:0},
  rarity:'epic',icon:scenario==='payout-ready'?'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2240%22%3E%3Crect width=%2240%22 height=%2240%22 fill=%22%2399b%22/%3E%3C/svg%3E':'data:image/png;base64,broken'};
 if(target.canUpgrade)balances.scrap=8;
 if(scenario==='payout-incomplete')delete balances.scrap;
 window.fixture.forgeRequests=[];
 window.Forge.init({apiPost:async(path,payload)=>{
   window.fixture.forgeRequests.push({path,buildingId:payload.buildingId});
   if(scenario==='payout-offline')throw Error('offline');
   return {ok:true,data:{equipped:[first,target],balances}};
 }});
}
if(scenario==='mastery'){r.masteryChanges=[{unitId:'ally-02',kind:'clear',gained:3,beforeStage:1,stage:2,progress:3,newOptions:[]}];}
if(scenario==='veteran-mastery'){r.masteryChanges=[{unitId:'ally-02',kind:'clear',gained:0,beforeStage:3,stage:4,progress:8,newOptions:[],veteran:{before:11,after:12,unlocked:true,reason:'unlocked'}}];}
if(scenario==='campaign'){patch.selectedMissionId='dead-relay-courier';patch.fieldResult=null;}
if(scenario==='chapter'){patch.chapterMode=true;patch.chapterResult=null;}
if(scenario.startsWith('lockdown')){patch.selectedMissionId='field-relay-hold';patch.selectedMasteryChallenge='relay-lockdown-v1';patch.currentFieldContext={masteryChallenge:'relay-lockdown-v1',lockdownPlan:'anchor'};patch.fieldResult=scenario==='lockdown-pending'?null:{...r,missionId:'field-relay-hold',masteryChallenge:'relay-lockdown-v1',lockdownPlan:'anchor'};if(scenario==='lockdown-pending')patch.progressionCommitPending=true;}
if(scenario.startsWith('extraction')){patch.selectedVeteranChallenge=true;patch.currentFieldContext={veteranChallenge:'pack-extraction-v1'};patch.fieldResult=scenario==='extraction-pending'?null:{...r,veteranChallenge:'pack-extraction-v1'};if(scenario==='extraction-pending')patch.progressionCommitPending=true;}
store.setState(patch);
// A synthetic recorded result must also carry its canonical persisted marker.
// The P0 store correctly refuses to navigate on an unproven client-only result.
const settled=store.getState();
if(settled.fieldResult?.runId===settled.currentRunKey &&
   settled.fieldResult?.missionId===settled.selectedMissionId &&
   settled.fieldResult?.rewardAmountsAvailable!==false &&
   settled.progression?.fieldOps){
 const p=settled.progression;
 store.setState({progression:{...p,fieldOps:{...p.fieldOps,activeMissionRun:null,
   lastCompletedMissionRunId:settled.currentRunKey,lastResult:settled.fieldResult}}});
}
window.fixture.calls=[];
// Retry is observed locally, without calling a server or modifying persistent state.
store.setState({saveFieldResult:async()=>{window.fixture.calls.push('save');}});
`;
let entry=scope.entry+extra;
if(phase==='before')entry=entry.replaceAll('/tactical-ops-src/','/artifacts/baseline/tactical-ops-src/');
if(production)entry='window.HomeNav={openInventory:()=>{window.__inventoryNavCalls=(window.__inventoryNavCalls||0)+1;}};const store=window.__tactical;window.TacticalOps.init({onboarding:"off"});await window.TacticalOps.open();'+scope.entry.slice(scope.entry.indexOf('const params')).replace(/createRoot\(document.getElementById\('mount'\)\).render\(React.createElement\(TacticalApp\)\);/,'')+extra;
const server=await createServer({configFile:false,cacheDir:`node_modules/.vite-fr-${phase}`,optimizeDeps:{include:['react','react-dom/client','react/jsx-dev-runtime','lucide-react','zustand']},server:{host:'127.0.0.1',port:0,watch:{ignored:['**/artifacts/**']}},plugins:[{name:'results-fixture',configureServer(s){s.middlewares.use((req,res,next)=>{
 if(req.url==='/results-bundle.js'){res.setHeader('Content-Type','application/javascript; charset=utf-8');res.end(readFileSync(phase==='before'?'artifacts/baseline/tactical_ops.js':'js/tactical_ops.js'));return;}
 if(req.url==='/results-forge.js'){res.setHeader('Content-Type','application/javascript; charset=utf-8');res.end(readFileSync('js/forge.js'));return;}
 if(!req.url?.startsWith('/results-fixture'))return next();res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html>'+(production?'<script src="/results-forge.js"></script><script src="/results-bundle.js"></script>':'')+'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#020b14}#evidence-label{position:fixed;top:0;left:0;z-index:99999;background:#000;color:#ddd;font:8px monospace;pointer-events:none}#tacticalOpsRoot{--ah-chrome-top:32px;--ah-safe-bottom:24px;--ah-safe-left:6px;--ah-safe-right:6px}</style><div id="evidence-label">SYNTHETIC QA · NO LIVE PLAYER</div><div id="tacticalOpsRoot" data-open="1"><div id="mount" style="height:100%"></div></div><script type="module" src="/@results"></script>');
 });},resolveId(id){if(id==='/@results')return '\0results';},load(id){if(id==='\0results')return entry;}}]});
await server.listen();
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--disable-gpu']});
const cases=[],errors=[];
try{
 const page=await browser.newPage({hasTouch:true});page.on('pageerror',e=>errors.push(e.message));
 // Keep tests isolated from analytics, player APIs and non-asset network services.
 await page.route('**/*',route=>{const u=new URL(route.request().url());return u.hostname==='127.0.0.1'||u.hostname==='res.cloudinary.com'?route.continue():route.abort();});
 for(const [width,height] of [[320,568],[320,740],[360,780],[390,844],[430,932]])for(const motion of ['no-preference','reduce'])for(const scenario of ['victory','failure','pending','error','stale','stale-mission','unrecorded','zero','missing','veteran','rank4','mastery','veteran-mastery']){
  await page.setViewportSize({width,height});await page.emulateMedia({reducedMotion:motion});
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/results-fixture?mode=results&profile=veteran&scenario=${scenario}`);
  await page.locator('.t-results').waitFor();await page.evaluate(()=>document.fonts.ready);
  if(phase==='after'){
   assert.equal(await page.locator('.t-field-results').count(),1);const panel=page.locator('.t-field-results');
   const recorded=!['pending','error','stale','stale-mission','unrecorded'].includes(scenario);
   assert.equal(await panel.getAttribute('data-recording'),recorded?'confirmed':scenario==='pending'?'pending':scenario==='error'?'failed':'unrecorded');
   // Detailed earnings have moved below the prominent impact and next action.
   // Exercise the native disclosure before inspecting retained receipt accounting.
   const ledger=panel.locator('.t-fr-ledger');
   assert.equal(await ledger.count(),recorded?1:0,'receipt-only detail disclosure');
   if(recorded){
     assert.equal(await ledger.getAttribute('open'),null,'accounting starts collapsed');
     await ledger.locator('summary').click();
     assert(await ledger.evaluate(e=>e.open),'accounting remains keyboard/touch accessible');
   }
   assert.equal(await page.getByLabel('Confirmed mission earnings',{exact:true}).count(),recorded?1:0);
   if(scenario==='missing'){
    assert.equal(await panel.locator('.t-fr-payout-grid').count(),0,'no visual payout without amounts');
    assert.deepEqual(await page.locator('.t-fr-rewards dd').allTextContents(),['—','—','+1']);
    assert.equal(await page.getByLabel('EXP amount unavailable',{exact:true}).count(),1);
   }
   if(scenario==='zero'){
    assert.deepEqual(await page.locator('.t-fr-rewards dd').allTextContents(),['+0','+0','+0']);
    assert.equal(await panel.locator('.t-fr-payout-grid').count(),0,'tactical-only cannot show reward cards');
   }
   if(scenario==='zero')assert.match(await panel.getByLabel('Character payout').innerText(),/TACTICAL RESULT.*No EXP or Bones/s);
   if(!recorded){
    assert.equal(await panel.getByLabel('Character payout').count(),0);
    assert.equal(await panel.locator('.t-fr-payout-grid').count(),0,'unrecorded run cannot show reward cards');
    assert.equal(await panel.locator('.t-fr-pressure-change').count(),0,'unrecorded run cannot imply world impact');
   }
   if(scenario==='rank4')assert.match(await page.locator('.t-fr-rank').innerText(),/RANK 3 → 4/);
   if(scenario==='veteran')assert.match(await page.locator('[data-veteran-career-delta]').innerText(),/7 → 8/);
   if(scenario==='veteran-mastery')assert.match(await page.locator('.t-fr-earned').innerText(),/New option unlocked/i);
   if(scenario==='failure')assert.equal(await page.locator('h2').innerText(),'DEFEAT');
   const controls=page.locator('.t-result-actions button');
   if(cinematic){
    const hero=panel.locator('.t-results-plate');
    assert(await hero.evaluate(e=>e.complete&&e.naturalWidth>0),'existing artwork failed to load');
    assert.equal(await hero.evaluate(e=>getComputedStyle(e).opacity),'1','artwork obscured');
    assert.equal(await panel.getAttribute('data-milestone'),['rank4','mastery','veteran-mastery'].includes(scenario)?'confirmed':null,'unearned milestone prestige');
    if(scenario==='rank4')assert.match(await panel.locator('.t-fr-achievement').innerText(),/VETERAN EARNED/);
    if(scenario==='zero')assert.equal(await panel.locator('.t-fr-achievement').innerText(),'RUN RECORDED');
    if(width>=390&&['victory','zero','rank4','failure'].includes(scenario)){
     const r=await controls.first().boundingBox();
     assert(r.y>=0&&r.y+r.height<=height,'compact primary action below initial viewport');
    }
   }
   if(recorded){await ledger.locator('summary').click();assert(!await ledger.evaluate(e=>e.open),'accounting restores first-screen compact layout');}
   for(const b of await controls.all()){
    await b.scrollIntoViewIfNeeded();const rect=await b.boundingBox();assert(rect.height>=44&&rect.width>=44,'touch target too small');
    assert(await b.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return hit===e||e.contains(hit)}),'blocked action');
    assert(await b.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'clipped action text');
   }
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal page overflow');
   assert(await panel.evaluate(e=>{
    const hero=e.querySelector('.t-outcome-hero');
    if(!hero)return true; // Reach Rend uses an existing distinct reward hero.
    const bounds=e.getBoundingClientRect(),art=hero.getBoundingClientRect();
    return art.left>=bounds.left-2 && art.right<=bounds.right+2;
   }),'victory and failure hero must fit within mobile Results gutters');
   assert(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'horizontal panel overflow');
   assert.deepEqual(await panel.locator('h2,p,dt,dd,strong').evaluateAll(es=>es.filter(e=>e.getClientRects().length&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent)),[],'clipped text');
   assert.equal(await panel.locator('.t-result-actions').evaluate(e=>getComputedStyle(e).position),'static','fixed/sticky actions returned');
   assert.equal(await panel.evaluate(e=>e.getAnimations({subtree:true}).filter(a=>a.effect.getComputedTiming().iterations===Infinity).length),0,'looping decoration');
   for(const summary of await panel.locator('summary').all()){
    await summary.scrollIntoViewIfNeeded();await summary.click();assert(await summary.evaluate(e=>e.parentElement.open));
    await summary.click();assert(!await summary.evaluate(e=>e.parentElement.open));
   }
   if(scenario==='pending')assert(await controls.first().isDisabled());
   if(['error','stale'].includes(scenario)){await controls.first().click();assert.deepEqual(await page.evaluate(()=>fixture.calls),['save']);}
   // Save top and action views after exercising real scrolling and disclosure controls.
   await panel.evaluate(e=>e.scrollTop=0);
  }
  await page.screenshot({path:`${out}/${width}x${height}-${motion}-${scenario}.png`});
  if(phase==='after'&&scenario==='victory'){
   await page.locator('.t-result-actions').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/${width}x${height}-${motion}-actions.png`});
   await page.getByText('Progression & eligibility',{exact:true}).click();assert.match(await page.locator('.t-field-results').innerText(),/Total unspent balance, not points earned this run/);
   await page.locator('.t-result-actions button').first().click();assert.equal(await page.evaluate(()=>fixture.store.getState().screen),'brief');
  }
  if(phase==='after'&&scenario==='zero'){await page.getByRole('button',{name:'Review Squad',exact:true}).click();assert.equal(await page.evaluate(()=>fixture.store.getState().screen),'brief');}
  if(phase==='after'&&scenario==='failure'){await page.getByRole('button',{name:'RETRY MISSION',exact:true}).click();assert.equal(await page.evaluate(()=>fixture.store.getState().screen),'brief');}
  cases.push({width,height,motion,scenario});
 }
 if(phase==='after'){
  for(const width of [320,360,390,430,768,1280])for(const scenario of ['p3-step','p3-breakthrough','p3-clear','p3-recorded']){
   await page.setViewportSize({width,height:width===1280?800:568});
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/results-fixture?mode=results&profile=veteran&scenario=${scenario}`);
   const card=page.getByLabel('Confirmed gameplay consequence',{exact:true});await card.waitFor();
   assert.equal(await card.count(),1);
   assert.equal(await card.locator('.t-fr-impact-overline').innerText(),'OPERATION CONSEQUENCE');
   const expected={'p3-step':['step','PRESSURE DOWN.','3','2'],'p3-breakthrough':['breakthrough','HOUND HELD BACK!','2','1'],'p3-clear':['clear','AREA CLEAR!','1','0'],'p3-recorded':[null,'WIN SAVED']}[scenario];
   assert.equal(await card.getAttribute('data-impact-beat'),expected[0]);
   assert.equal(await card.locator('.t-fr-impact-title').innerText(),expected[1]);
   const delta=card.locator('.t-fr-pressure-change');
   assert.equal(await delta.count(),scenario==='p3-recorded'?0:1);
   if(scenario!=='p3-recorded')assert.deepEqual(await delta.locator('strong').allTextContents(),expected.slice(2));
   assert(await card.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   assert.equal(await card.evaluate(e=>getComputedStyle(e,'::before').pointerEvents),'none');
   const ornate=['p3-step','p3-breakthrough','p3-clear'].includes(scenario);
   const artwork=await card.evaluate(e=>getComputedStyle(e,'::after').borderImageSource);
   if(ornate){
    assert.match(artwork,/operation-consequence-frame\.webp/,'approved frame must be connected');
    assert.equal(await card.evaluate(e=>getComputedStyle(e,'::after').opacity),'0.95');
    assert.equal(await card.evaluate(e=>getComputedStyle(e,'::after').pointerEvents),'none');
    const frame=await card.evaluate(e=>{
     const s=getComputedStyle(e,'::after'), c=getComputedStyle(e);
     return {w:parseFloat(s.width),h:parseFloat(s.height),cw:e.clientWidth,ch:e.clientHeight,
      insets:[s.top,s.right,s.bottom,s.left],border:[s.borderTopWidth,s.borderRightWidth,s.borderBottomWidth,s.borderLeftWidth],
      padding:[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft],
      z:s.zIndex,isolation:c.isolation,position:s.position};
    });
    assert(Math.abs(frame.w-frame.cw)<=1 && Math.abs(frame.h-frame.ch)<=1,
      'nine-slice artwork must cover the entire card: '+JSON.stringify(frame));
    assert.deepEqual(frame.insets,['0px','0px','0px','0px']);
    assert.deepEqual([frame.z,frame.isolation,frame.position],['-1','isolate','absolute']);
    assert(frame.padding.every((n,i)=>parseFloat(n)>parseFloat(frame.border[i])),
      'content must sit inside the ornamental perimeter');
    const image=await page.evaluate(async path=>{
     const img=new Image();img.src=path;await img.decode();
     return [img.naturalWidth,img.naturalHeight];
    },'/images/tactical_ops/presentation/operation-consequence-frame.webp');
    assert.deepEqual(image,[1774,887],'approved asset decoded at native proportions');
   }else assert.equal(artwork,'none','quiet/compact states use CSS fallback');
   await card.scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/${width}-${scenario}.png`});
   if(width===320&&scenario==='p3-step'){
    await page.route('**/operation-consequence-frame.webp',route=>route.abort());
    try{
     await page.reload();await card.waitFor();
     assert.equal(await card.locator('.t-fr-impact-title').innerText(),expected[1]);
     assert(await card.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'missing art must not break layout');
     assert(await card.evaluate(e=>getComputedStyle(e).backgroundImage!=='none'),'CSS plate survives missing art');
     await card.scrollIntoViewIfNeeded();
     await page.screenshot({path:`${out}/320-p31-missing-asset.png`});
    }finally{await page.unroute('**/operation-consequence-frame.webp');}
   }
   await page.emulateMedia({forcedColors:'active',reducedMotion:'reduce'});
   assert(await card.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   assert.equal(await card.evaluate(e=>getComputedStyle(e,'::after').content),'none');
   await page.emulateMedia({forcedColors:'none',reducedMotion:'reduce'});
   cases.push({width,scenario,p3:true});
  }
  await page.setViewportSize({width:320,height:568});
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/results-fixture?mode=results&profile=veteran&scenario=error`);
  await page.locator('.t-field-results').waitFor();
  await page.evaluate(()=>fixture.store.setState({progressionCommitPending:true,progressionError:null}));
  assert.equal(await page.locator('.t-field-results').getAttribute('data-recording'),'pending');
  await page.evaluate(()=>fixture.store.setState({progressionCommitPending:false,fieldResult:{...fixture.store.getState().progression.fieldOps.lastResult}}));
  assert.equal(await page.locator('.t-field-results').getAttribute('data-recording'),'confirmed');
  const summary=page.getByText('Progression & eligibility',{exact:true});await summary.focus();await page.keyboard.press('Enter');
  assert(await summary.evaluate(e=>e.parentElement.open),'keyboard disclosure');
  await page.getByText('Combat details',{exact:true}).click();
  await page.locator('.t-field-results').evaluate(panel=>{
   const values=[...panel.querySelectorAll('h2,p,dt,dd,strong,summary,button,small,.t-kicker')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)]);
   values.forEach(([e,size])=>e.style.fontSize=(size*2)+'px');
  });
  assert(await page.locator('.t-field-results').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'200% text stress overflow');
  for(const button of await page.locator('.t-result-actions button').all()){
   await button.scrollIntoViewIfNeeded();assert(await button.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return hit===e||e.contains(hit)}),'text-scaled action blocked');
  }
  await page.screenshot({path:`${out}/320x568-text-200-stress.png`});
  cases.push({scenario:'recording-transition-keyboard-text-200',syntheticTextScaling:true});
  if(production){
   await page.evaluate(()=>TacticalOps.close());assert.equal(await page.locator('#tacticalOpsRoot').getAttribute('data-open'),'0');
   assert.equal(await page.evaluate(()=>document.body.style.overflow),'');
   await page.evaluate(()=>TacticalOps.open());assert.equal(await page.locator('#tacticalOpsRoot').getAttribute('data-open'),'1');
   assert.equal(await page.locator('#tacticalOpsStyles').count(),1);
   cases.push({scenario:'production-close-reopen-scroll-style-lifecycle'});
   for(const scenario of ['payout-missing','payout-ready','payout-incomplete','payout-offline','payout-pending']){
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/results-fixture?mode=results&profile=veteran&scenario=${scenario}`);
    await page.locator('.t-field-results').waitFor();
    const payout=page.getByLabel('Character payout',{exact:true}),upgrade=page.getByLabel('Next Forge upgrade',{exact:true});
    if(scenario==='payout-pending'){
     assert.equal(await payout.count(),0);
     assert.equal(await upgrade.count(),0);
     assert.equal(await page.locator('.t-fr-payout-grid').count(),0,'unconfirmed payouts never receive reward units');
     assert.deepEqual(await page.evaluate(()=>fixture.forgeRequests),[]);
    }else{
     assert.match(await payout.innerText(),/CONFIRMED PAYOUT[\s\S]*\+8[\s\S]*EXP[\s\S]*\+16[\s\S]*Bones/);
     assert(await upgrade.evaluate(el=>{
      const panel=el.closest('.t-field-results');
      const impact=panel?.querySelector('.t-fr-impact');
      const primary=panel?.querySelector('.t-result-actions');
      const payout=panel?.querySelector('.t-fr-payout-grid');
      const before=(a,b)=>Boolean(a&&b&&(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING));
      return before(payout,primary)&&before(primary,el)&&(!impact||(before(payout,impact)&&before(impact,primary)));
     }),'confirmed payout and consequence lead to the next action before optional Forge detail');
     assert.equal(await payout.locator('.t-fr-reward-unit').count(),2,'two receipt-confirmed reward units');
     assert.equal(await payout.locator('[data-reward=exp]').count(),1);
     assert.equal(await payout.locator('[data-reward=bones]').count(),1);
     assert.equal(await page.locator('.t-fr-triumph-emblem').count(),1,'victory crest present');
     if(scenario==='payout-missing'||scenario==='payout-ready'){
      await upgrade.getByText('Target Gear · ★3',{exact:true}).waitFor();
      assert.equal(await upgrade.getAttribute('data-materials'),scenario==='payout-ready'?'ready':'needed','host-derived material readiness');
      const art=upgrade.locator('.t-fr-forge-item-art');
      assert.equal(await art.count(),1,'Forge-selected gear art exposed to results');
      assert.equal(await upgrade.locator('.t-fr-forge-symbol').getAttribute('data-rarity'),'epic','rarity border matches selected item');
      if(scenario==='payout-ready'){
       assert.match(await art.getAttribute('src'),/^data:image\/svg\+xml,/,'existing Forge item icon reused');
       await art.evaluate(img=>img.decode());
       assert.equal(await art.getAttribute('hidden'),null,'valid artwork visible');
      }else{
       await art.waitFor({state:'hidden'}); // invalid image falls back to the always-present hammer
       assert.equal(await upgrade.locator('.t-fr-forge-symbol svg').count(),1,'missing art retains hammer fallback');
      }
      assert.match(await upgrade.innerText(),/Bones\s+24 \/ 24/);
      if(scenario==='payout-missing'){
       assert.match(await upgrade.innerText(),/Scrap\s+4 \/ 8[\s\S]*Missing 4/);
        assert.equal(await upgrade.getByRole("button",{name:/salvage/i}).count(),0);
       assert.equal(await upgrade.getByRole('button',{name:'Check inventory'}).count(),1,'missing Scrap links to actual Inventory');
       await upgrade.getByRole('button',{name:'View upgrade in Forge'}).click();
       await page.locator('.ah-stage-name').getByText('Target Gear',{exact:true}).waitFor();
       assert.equal(await page.locator('#tacticalOpsRoot').getAttribute('data-open'),'0');
      }else{
       assert.match(await upgrade.innerText(),/Scrap\s+8 \/ 8/);
       assert.doesNotMatch(await upgrade.innerText(),/Missing/);
       assert.equal(await upgrade.getByRole('button',{name:'Check inventory'}).count(),0,'fully funded item does not show salvage detour');
       await page.locator('[data-next-decision=primary]').click();
       assert.equal(await page.evaluate(()=>fixture.store.getState().screen),'brief');
      }
     }else{
      await upgrade.getByText(scenario==='payout-offline'?/Forge details are unavailable/:/No equipped upgrade could be confirmed/).waitFor();
      assert.equal(await upgrade.getByRole('button').count(),0);
     }
     const request={path:'/webapp/forge/state',buildingId:'forgotten_tokens_vault_forge'};
     assert.deepEqual(await page.evaluate(()=>fixture.forgeRequests),scenario==='payout-missing'?[request,request]:[request]);
    }
    cases.push({scenario});
   }
   await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/results-fixture?mode=results&profile=veteran&scenario=payout-missing`);
   const inventoryLink=page.getByLabel('Next Forge upgrade',{exact:true}).getByRole('button',{name:'Check inventory'});
   await inventoryLink.waitFor();
   await inventoryLink.click();
   assert.equal(await page.evaluate(()=>window.__inventoryNavCalls),1,'missing materials open the host Inventory route');
   assert.equal(await page.locator('#tacticalOpsRoot').getAttribute('data-open'),'0','results close before Inventory opens');
   cases.push({scenario:'payout-missing-inventory-route'});
  }
 }
 for(const scenario of ['campaign','chapter','lockdown','lockdown-pending','extraction','extraction-pending']){
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/results-fixture?mode=results&profile=veteran&scenario=${scenario}`);await page.locator('.t-results').waitFor();
  const special=['lockdown','lockdown-pending','extraction','extraction-pending'].includes(scenario);
  if(phase==='after'&&special){
   const expected=scenario.startsWith('lockdown')?'lockdown':'extraction';
   const panel=page.locator('.t-special-field-results');
   assert.equal(await panel.count(),1,scenario+' needs compact special Results');
   assert.equal(await panel.getAttribute('data-special-result'),expected);
   assert.equal(await panel.getAttribute('data-recording'),scenario.endsWith('pending')?'pending':'confirmed');
   assert.equal(await panel.locator('.t-fr-details details').count(),1,'evidence is available but collapsed');
   assert.equal(await panel.locator('.t-fr-details details').getAttribute('open'),null,'evidence must not auto-open');
   if(scenario.endsWith('pending')){
    assert.equal(await panel.getByText('LOCKDOWN COMPLETION RECORDED',{exact:true}).count(),0);
    assert(await panel.locator('.t-result-actions button').first().isDisabled());
   }else{
    const action=panel.locator('.t-result-actions button').first();
    assert(await action.isVisible());
    await action.scrollIntoViewIfNeeded();
    assert(await action.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return hit===e||e.contains(hit)}),'special primary CTA blocked');
    await panel.locator('.t-fr-details summary').click();
    assert(await panel.locator('.t-fr-details details').evaluate(e=>e.open),'special evidence disclosure');
   }
  }else if(phase==='after'||!special){
   assert.equal(await page.locator('.t-field-results').count(),0,scenario+' ordinary Results leaked');
  }
  // Campaign and Chapter remain byte-identical; special modes are intentionally redesigned.
  writeFileSync(`${out}/legacy-${scenario}.html`,await page.locator('.t-results').evaluate(e=>e.outerHTML));
  cases.push({scenario,legacy:true});
 }
 assert.deepEqual(errors,[]);writeFileSync(`${out}/results.json`,JSON.stringify({phase,runtime:production?'production IIFE':'source React',cases,errors,limits:'Synthetic accounts; Chromium touch emulation; source React/store, mocked local retry; no physical Android/iOS or live persistence.'},null,2));
 console.log(`PASS ${phase}: ${cases.length} results/legacy cases, normal + reduced motion`);
}finally{await browser.close();await server.close();}
