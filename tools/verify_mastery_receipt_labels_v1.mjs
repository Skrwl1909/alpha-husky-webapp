/** Actual released/rebuilt Tactical bundle with controlled receipt replay; no live data/actions. */
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {createServer} from 'vite';
import {chromium} from 'playwright';
const evidence=process.env.RECEIPT_LABEL_EVIDENCE||'artifacts/mastery-receipt-label';
mkdirSync(evidence,{recursive:true});
const baseline=process.env.RECEIPT_LABEL_BASELINE;
const oldBundle=baseline?execFileSync('git',['show',baseline+':js/tactical_ops.js'],{maxBuffer:5*1024*1024}):null;
const bundle=readFileSync('js/tactical_ops.js');
const fixtureSource=readFileSync('tools/verify_tactical_purpose_return_browser.mjs','utf8');
const scope={};vm.runInNewContext(fixtureSource.slice(fixtureSource.indexOf('const entry='),fixtureSource.indexOf('\nconst server='))+';globalThis.entry=entry',scope);
const extra=`
const scenario=params.get('scenario')||'cnc';
const st=store.getState(), r={...st.fieldResult,missionId:'field-squad-survival',
  rankBefore:2,rankAfter:2,progressBefore:6,progressAfter:9,progressEarned:3,regionalApplied:false,
  firstCycleSecure:true,challengeSuccess:false,challengeBonus:0,xpGranted:8,bonesGranted:16,
  rewardAmountsAvailable:true,atlasPointsGranted:1};
// Observed ordinary screenshot establishes CNC stage 2→3, payout and operation.
// Test receipt structure follows canonical server schema; other scenarios/fields are synthetic.
const identity={cnc:['ally-02','CNC'],shadow:['ally-03','SHADOW'],pet:['pet:accepted-fixture','PET'],
  alpha:['alpha','ALPHA'],unknown:['unmapped-unit','unknown'],badpet:['pet:','PET'],
  mismatch:['ally-02','SHADOW'],stale:['ally-02','CNC'],staleMission:['ally-02','CNC'],
  veteran:['ally-02','CNC']}[scenario];
const change={unitId:identity[0],kind:identity[1],beforeStage:2,stage:3,gained:2,progress:8,newOptions:['A','B']};
if(scenario==='veteran')Object.assign(change,{beforeStage:3,stage:4,gained:0,newOptions:[],veteran:{before:11,after:12,unlocked:true,reason:'unlocked'}});
r.masteryChanges=[change];
const replayProgression={...st.progression,equippedPet:{id:'current-other-fixture',name:'Current Other Pet'},fieldOps:{
 ...st.progression.fieldOps,activeMissionRun:null,lastCompletedMissionRunId:st.currentRunKey,lastResult:r}};
store.setState({selectedMissionId:'field-squad-survival',fieldResult:scenario==='stale'?{...r,runId:'another-run'}:scenario==='staleMission'?{...r,missionId:'field-relay-hold'}:r,
 progression:replayProgression,selectedMasteryChallenge:null,selectedVeteranChallenge:false,currentFieldContext:null,chapterMode:false});
window.fixture.calls=[];
store.setState({saveFieldResult:async()=>{window.fixture.calls.push('save')}});
`;
let entry='window.HomeNav={openInventory:()=>{}};const store=window.__tactical;window.TacticalOps.init({onboarding:"off"});await window.TacticalOps.open();'+scope.entry.slice(scope.entry.indexOf('const params')).replace(/createRoot\(document.getElementById\('mount'\)\).render\(React.createElement\(TacticalApp\)\);/,'')+extra;
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0},plugins:[{name:'mastery-receipt-replay',configureServer(s){s.middlewares.use((req,res,next)=>{
 if(req.url==='/candidate.js'||req.url==='/baseline.js'){res.setHeader('Content-Type','application/javascript; charset=utf-8');return res.end(req.url==='/baseline.js'?oldBundle:bundle);}
 if(!req.url?.startsWith('/receipt-fixture'))return next();
 const before=req.url.includes('build=before');res.setHeader('Content-Type','text/html; charset=utf-8');
 res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#020b14}#evidence-label{position:fixed;top:0;left:0;z-index:99999;background:#000;color:#ddd;font:8px monospace;pointer-events:none}#tacticalOpsRoot{--ah-chrome-top:32px;--ah-safe-bottom:24px}</style><div id="evidence-label">CONTROLLED RECEIPT REPLAY · NO LIVE ACCOUNT</div><div id="tacticalOpsRoot" data-open="1"><div id="mount" style="height:100%"></div></div><script src="'+(before?'/baseline.js':'/candidate.js')+'"></script><script type="module" src="/@receipt"></script>');
 });},resolveId(id){if(id==='/@receipt')return '\0receipt';},load(id){if(id==='\0receipt')return entry;}}]});
await server.listen();
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try {
 const {masteryReceiptLabel}=await server.ssrLoadModule('/tactical-ops-src/ui/masteryPresentation.ts');
 const {recordedImpact}=await server.ssrLoadModule('/tactical-ops-src/ui/afterActionImpact.ts');
 const {confirmedConsequence,matchingAfterActionReceipt}=await server.ssrLoadModule('/tactical-ops-src/ui/s3AfterAction.ts');
 for(const [id,kind,label] of [['ally-02','CNC','CNC'],['ally-03','SHADOW','SHADOW'],['pet:accepted-fixture','PET','PET'],
  ['alpha','ALPHA',null],['unknown','unknown',null],['pet:','PET',null],['PET','PET',null],['ally-02','SHADOW',null],[null,null,null]]){
  const change={unitId:id,kind,beforeStage:2,stage:3};
  assert.equal(masteryReceiptLabel(change),label);
  const r={runId:'r',missionId:'m',rankBefore:2,rankAfter:2,victory:true,masteryChanges:[change]};
  const copy=structuredClone(r);
  assert.equal(recordedImpact(r,null).title,label?label+' · MASTERY STAGE ADVANCED':'MASTERY RECORD UPDATED');
  assert.equal(confirmedConsequence(r,null,null).label,label?'PACK MASTERY UNLOCKED':'MASTERY RECORD UPDATED');
  assert.deepEqual(r,copy,'receipt not mutated');
  assert.equal(matchingAfterActionReceipt(r,'wrong','m'),null);
  assert.equal(matchingAfterActionReceipt(r,'r','wrong'),null);
 }
 console.log('PASS 9 source identity/receipt authority cases');
 const errors=[];
 const page=await browser.newPage({hasTouch:true,reducedMotion:'reduce'});
 page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message);});
 await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 const baseUrl='http://127.0.0.1:'+server.httpServer.address().port+'/receipt-fixture?mode=results&profile=veteran';
 if(oldBundle){
  await page.setViewportSize({width:390,height:844});await page.goto(baseUrl+'&build=before&scenario=cnc');
  const card=page.locator('.t-fr-impact-title');await card.waitFor();
  assert.equal(await card.innerText(),'ally-02 · MASTERY STAGE ADVANCED');
  await page.screenshot({path:evidence+'/390-cnc-before.png'});
  console.log('PASS original production bundle reproduces observed raw label');
 }
 for(const [width,height] of [[320,568],[390,844],[430,932]]) {
  await page.setViewportSize({width,height});
  for(const [scenario,name] of [['cnc','CNC'],['shadow','SHADOW'],['pet','PET'],['alpha',null],['unknown',null],['badpet',null],['mismatch',null],['stale',null],['staleMission',null],['veteran','CNC']]){
   await page.goto(baseUrl+'&scenario='+scenario);
   const panel=page.locator('.t-field-results');await panel.waitFor();
   const card=panel.locator('.t-fr-impact-title'),ledger=panel.locator('.t-fr-ledger');
   if(scenario.startsWith('stale')){
    assert.equal(await panel.getAttribute('data-recording'),'unrecorded');assert.equal(await card.count(),0);assert.equal(await ledger.count(),0);
   }else{
    assert.equal(await panel.getAttribute('data-recording'),'confirmed');await card.waitFor();
    assert.equal(await card.innerText(),name?name+' · '+(scenario==='veteran'?'VETERAN UNLOCKED':'MASTERY STAGE ADVANCED'):'MASTERY RECORD UPDATED');
    assert(!/ally-02|ally-03|accepted-fixture|unmapped-unit|Current Other Pet/.test(await card.innerText()));
    const consequence=card.locator('..');
    assert(await consequence.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'card overflows');
    if(scenario==='cnc') {await card.scrollIntoViewIfNeeded();await page.screenshot({path:evidence+'/'+width+'-cnc-after.png'});}
    await ledger.locator('summary').click();
    assert.equal(await ledger.locator('.t-fr-delta strong').last().innerText(),name||'Unit identity unavailable');
    assert.match(await ledger.locator('.t-fr-delta').last().innerText(),/Foundation 8\/8/);
    assert.match(await panel.locator('.t-fr-rewards').innerText(),/\+8[\s\S]*\+16/);
    assert.equal(await page.evaluate(()=>fixture.calls.length),0);
    await ledger.locator('summary').click();
   }
   assert(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'panel overflows');
  }
  console.log('PASS',width,'10 rebuilt-bundle receipt scenarios (matching, generic, stale and no mutation)');
 }
 assert.deepEqual(errors,[]);
} finally {await browser.close();await server.close();}
