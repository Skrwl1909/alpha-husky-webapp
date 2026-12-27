/* Local-only synthetic career scenarios using actual React, state parser and store.
 * No live account, deployment or settlement calls are permitted. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync,statSync} from 'node:fs';
import path from 'node:path';
import {createServer,build} from 'vite';
const {chromium}=await import('playwright');
const root=path.resolve(process.env.MASTERY_TEST_ROOT||'.');
const out=path.resolve(process.env.MASTERY_TEST_OUT||'../evidence/coherence');
mkdirSync(out,{recursive:true});
const baseline=Boolean(process.env.MASTERY_BASELINE);
const source=JSON.parse(readFileSync(path.join(root,'tools/fixtures/progression-v2.json'),'utf8'));
const accepted=JSON.parse(readFileSync(path.join(root,'tools/fixtures/intercept-accepted.json'),'utf8'));
const entry=`
import React from 'react';import{createRoot}from'react-dom/client';
import{TacticalApp}from'/tactical-ops-src/ui/App.tsx';import{useBattleStore as store}from'/tactical-ops-src/store/battleStore.ts';import{TACTICAL_CSS}from'/tactical-ops-src/styles.ts';
import{parseState}from'/tactical-ops-src/host/foundationProgression.ts';
const mode=new URLSearchParams(location.search).get('mode')||'career';
const base=${JSON.stringify(source)};
const accepted=${JSON.stringify(accepted)};
const fresh=()=>JSON.parse(JSON.stringify(base));
const ids=['field-relay-recovery','field-relay-intercept','field-relay-hold','field-isolated-hold','field-squad-survival','field-rearguard'];
const active=[ids[0],ids[2],ids[4]],cycle=30;
const completedVet={version:1,credits:12,missionIds:[ids[0],ids[1]],lastCycle:cycle-1,enabled:false};
const record=(id,other={})=>({progress:8,selected:'B',veteran:completedVet,fieldMastery:{version:1,rotations:3,missionIds:[ids[2]],lastCycle:cycle-1,enabled:false},...other});
const fw={version:1,proofs:['timed:'+ids[0],'protected:'+ids[2]],selected:'close-watch-v1'};
const pet='pet:fixture-pet';
let raw=fresh();
raw.equippedPet={id:'fixture-pet',name:'Default Pup',img:'https://fixture.invalid/images/pet_progression/v1/defaultpup.webp',frameworkRole:'feral',relayHoldRole:'feral',survivalRole:'feral'};
raw.operationAuthority={version:1,missionIds:ids};
raw.fieldOps.board={...raw.fieldOps.board,nextRotationAt:Math.floor(Date.now()/1000)+3600,activeMissionIds:active,cycleId:cycle};
raw.fieldOps.commander={...raw.fieldOps.commander,rank:4,certificationComplete:true,unlockedDirectiveTiers:['standard','advanced']};
Object.assign(raw.fieldOps,{fieldMasteryAvailable:true,masteryFrameworkAvailable:true,rosterFrameworkAvailable:true,veteranProgressionAvailable:true,activeMissionRun:null,
 commanderFramework:{version:1,proofs:['protected:'+ids[1]],selected:null}, commanderFrameworkOpportunity:{version:1,cycleId:cycle,missionId:ids[0],proofId:'timed:'+ids[0]},
 companionFrameworkOpportunities:{'ally-02':{version:1,cycleId:cycle,missionId:ids[2],proofId:'protected:'+ids[2]}},
 companionFieldMasteryOpportunities:{[pet]:{version:1,cycleId:cycle,missionIds:[ids[4],ids[2]],recommendedMissionId:ids[4],reason:'CROSS_TRAINING'}},
 companionVeteranOpportunities:{'ally-03':{version:1,cycleId:cycle,status:'eligible',reason:'CREDIT_AVAILABLE',missionIds:[ids[4]],recommendedMissionId:ids[4]}}});
raw.packMastery={'ally-02':record('ally-02',{fieldMastery:{version:1,rotations:144,missionIds:ids,lastCycle:cycle-1,enabled:false,framework:{version:1,proofs:['timed:'+ids[0]],selected:null}}}),
 'ally-03':record('ally-03',{veteran:{...completedVet,credits:7,missionIds:[ids[2]]},fieldMastery:undefined}),[pet]:record(pet)};
if(mode==='fresh'){raw.packMastery['ally-02']={progress:0,selected:null};raw.fieldOps.commander.rank=1;}
if(mode==='stale')raw.fieldOps.board.nextRotationAt=1;
if(mode==='frozen'){
 raw=structuredClone(accepted.data);raw.fieldOps.board.nextRotationAt=Math.floor(Date.now()/1000)+3600;
 // The accepted snapshot is deliberately unchanged while today's global career differs.
 raw.packMastery['ally-02']=record('ally-02',{fieldMastery:{version:1,rotations:144,missionIds:ids,lastCycle:cycle-1,enabled:false,framework:fw}});
}
let state=parseState(raw);if(!state)throw Error('fixture rejected by actual parser '+mode);
window.calls=[];window.apiPost=async(p,body)=>{window.calls.push({path:p,body});if(String(p).endsWith('/pack-mastery'))throw {status:403,code:'fixture_denied'};if(String(p).endsWith('/tactical-foundation/state'))return {ok:true,data:structuredClone(raw)};throw {status:403,code:'fixture_denied'}};
const st=store.getState();store.setState({screen:'war-table',progression:state,progressionStatus:'ready',foundationCompleted:true,onboardingEnabled:true,progressionCommitPending:false,busy:false});
if(mode==='frozen')store.getState().openOperationBrief(accepted.run.missionId,undefined,'squad');
window.fixture={store,raw,state,ids,pet};
const style=document.createElement('style');style.textContent=TACTICAL_CSS;document.head.append(style);
createRoot(document.getElementById('mount')).render(React.createElement(TacticalApp));`;
const server=await createServer({root,configFile:false,cacheDir:path.join(out,'.vite'),optimizeDeps:{include:['react','react-dom/client','react/jsx-dev-runtime','lucide-react','zustand']},plugins:[{name:'career-fixture',configureServer(s){s.middlewares.use((req,res,next)=>{if(!req.url?.startsWith('/career-fixture'))return next();res.setHeader('Content-Type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#07111b;} #qa-badge{position:fixed;bottom:0;right:0;z-index:9999;background:#0a111c;color:#eee;padding:4px;font:11px sans-serif}</style><div id="tacticalOpsRoot" data-open="1"><div id="mount" style="height:100%"></div></div><small id="qa-badge">LOCAL QA · SYNTHETIC</small><script type="module" src="/@career"></script>')})},resolveId(id){if(id==='/@career')return '\0legacy-career'},load(id){if(id==='\0legacy-career')return entry}}],server:{host:'127.0.0.1',port:0}});
await server.listen();const origin='http://127.0.0.1:'+server.httpServer.address().port;
const browser=process.env.MASTERY_PORTABLE_ONLY?null:await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
const rows=[],screenshots=[],art=new Set();
const fixturePetUrl='https://fixture.invalid/images/pet_progression/v1/defaultpup.webp';
const petPath=path.join(root,'images/pet_progression/v1/defaultpup.webp');
const localRoute=r=>r.request().url()===fixturePetUrl?r.fulfill({path:petPath,contentType:'image/webp'}):r.request().url().startsWith(origin)?r.continue():r.abort();
const trackArt=page=>page.on('request',r=>{const u=new URL(r.url());if(u.origin===origin&&u.pathname.startsWith('/images/'))art.add(u.pathname)});
const selectSquad=async(page,id)=>{
 await page.getByRole('button',{name:/03.*SQUAD/}).click();
 await page.locator('[data-roster-unit="'+id+'"]').click();
};
const inspect=(page)=>page.evaluate(()=>({screen:fixture.store.getState().screen,mission:fixture.store.getState().selectedMissionId,tier:fixture.store.getState().selectedDirectiveTier,squad:fixture.store.getState().selectedSquadIds,run:fixture.store.getState().currentRunKey,pack:fixture.store.getState().progression.packMastery}));
const snap=async(page,name,locator)=>{if(locator)await locator.scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,name+'.png')});screenshots.push(name+'.png')};
try{
 if(process.env.MASTERY_PORTABLE_ONLY){for(const a of JSON.parse(readFileSync(path.join(out,'art.json'),'utf8')))art.add(a)}else{
 for(const width of baseline?[390]:[320,390,430,1280]){
  for(const [unit,mission] of [['alpha','field-relay-recovery'],['ally-02','field-relay-hold'],['ally-03','field-squad-survival'],['pet:fixture-pet','field-squad-survival']]){
   const page=await browser.newPage({viewport:{width,height:width===1280?900:844},hasTouch:width<500,isMobile:width<500,reducedMotion:'reduce'});const errors=[],external=[];trackArt(page);
   page.on('pageerror',e=>errors.push(e.message));await page.route('http**',localRoute);
   await page.goto(origin+'/career-fixture');await page.locator('.t-shell').waitFor();await selectSquad(page,unit);
   const before=await inspect(page);
   if(unit!=='alpha'){
    const rail=page.getByLabel('Career milestones',{exact:true});
    assert.equal(await rail.locator('li').count(),baseline?4:3);
    if(!baseline){assert.equal(await page.getByLabel('Service honors',{exact:true}).count(),1);assert(!/Service/i.test(await rail.innerText()))}
    if(width===390&&unit==='ally-02')await snap(page,baseline?'before-squad-390':'after-squad-390',rail);
   }
   await page.getByRole('button',{name:'Review Advanced briefing'}).click();
   const after=await inspect(page);
   assert.equal(after.screen,'brief');assert.equal(after.mission,mission);assert.equal(after.tier,'advanced');assert(after.squad.includes(unit));assert.equal(after.run,null);
   assert.deepEqual(after.pack,before.pack,'routing must never mutate authoritative mastery');
   if(baseline){
    await page.getByRole('button',{name:/VIEW PROGRESSION/}).click();
    assert.equal(await page.getByRole('region',{name:'Pack Mastery',exact:true}).count(),1);
    if(unit==='ally-02')await snap(page,'before-brief-390',page.locator('.t-pm-career-card'));
   } else {
    const preview=page.getByRole('region',{name:'Pack Mastery for this operation',exact:true});
    await preview.waitFor();
    assert.equal(await page.getByRole('region',{name:'Pack Mastery',exact:true}).count(),0);
    assert.equal(await preview.locator('[data-career-preview-unit]').count(),3);
    assert.equal(await preview.locator('[data-career-preview-unit]').first().getAttribute('data-career-preview-unit'),unit);
    assert.equal(await preview.locator('[data-career-preview-unit="'+unit+'"] [data-career-eligibility]').getAttribute('data-career-eligibility'),'here');
    assert(!/No eligible operation now/i.test(await preview.innerText()));
    if(width===390&&unit==='ally-02')await snap(page,'after-brief-390',preview.locator('[data-career-preview-unit="ally-02"]'));
    if(width===390&&unit==='pet:fixture-pet')await snap(page,'after-pet-390',preview.locator('[data-career-preview-unit="pet:fixture-pet"]'));
    await page.getByRole('button',{name:'BACK',exact:true}).click();
    await page.locator('[data-squad-unit="'+unit+'"]').waitFor();
    assert.equal(await page.locator('[data-roster-unit="'+unit+'"]').getAttribute('aria-pressed'),'true');
    // Main mastery view now retains identity, not the default CNC.
    await page.getByRole('button',{name:/PACK MASTERY/}).click();
    if(unit==='alpha'){assert.equal(await page.locator('.t-pm-commander-compact[open]').count(),1);assert.equal(await page.locator('[data-mastery-companion]').count(),0)}
    else await page.locator('[data-mastery-companion="'+unit+'"]').waitFor();
    // Exact route from both approved main surfaces, then return to same unit.
    const button=unit==='alpha'?page.getByRole('button',{name:'Review Advanced career briefing'}):page.getByRole('button',{name:'Review briefing'});
    await button.click();
    const second=await inspect(page);assert.equal(second.mission,mission);assert.equal(second.tier,'advanced');assert(second.squad.includes(unit));
    await page.getByRole('button',{name:'BACK',exact:true}).click();
    if(unit==='alpha')await page.locator('.t-pm-commander-compact[open]').waitFor();else await page.locator('[data-mastery-companion="'+unit+'"]').waitFor();
    if(width===390&&unit==='ally-02')await snap(page,'after-approved-pack-390',page.locator('[data-mastery-companion]'));
    if(width===390){
      await button.click();
      const local=page.getByRole('region',{name:'Pack Mastery for this operation',exact:true});
      if(unit==='ally-02'){
        assert.equal(await local.locator('[data-career-preview-unit="alpha"] [data-career-eligibility]').getAttribute('data-career-eligibility'),'elsewhere');
        assert.match(await local.locator('[data-career-preview-unit="alpha"]').innerText(),/Elsewhere · Advanced Relay Recovery/i);
      }
      await local.locator('[data-career-preview-unit="'+unit+'"]').getByRole('button',{name:/Review .* mastery · leave draft/}).click();
      if(unit==='alpha')await page.locator('.t-pm-commander-compact[open]').waitFor();else await page.locator('[data-mastery-companion="'+unit+'"]').waitFor();
    }
   }
   assert.deepEqual(errors,[]);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow');
   assert.equal(await page.evaluate(()=>calls.filter(x=>!x.path.endsWith('/state')).length),0);
   rows.push({width,unit,mission,tier:'advanced',squad:after.squad,actualStore:true,routeFrom:baseline?'Squad':'Squad and Pack',writes:0,errors:0});await page.close();
  }
 }
 if(!baseline){
  {
  const page=await browser.newPage({viewport:{width:390,height:844}});await page.route('http**',localRoute);
  await page.goto(origin+'/career-fixture');await page.locator('.t-shell').waitFor();
  const parsed=await page.evaluate(()=>fixture.state);
  const {briefCareerOpportunity}=await server.ssrLoadModule('/tactical-ops-src/ui/BriefMasteryPreview.tsx');
  const {effectiveAdvancedMastery}=await server.ssrLoadModule('/tactical-ops-src/ui/masteryPresentation.ts');
  const context={missionId:'field-relay-hold',tier:'advanced',fieldOp:true,ordinary:true,validDraft:true,ready:true,frozen:false,blockedByRun:false};
  assert.equal(briefCareerOpportunity(parsed,'pet:fixture-pet',context).kind,'here','eligible alternate, not only recommended mission');
  assert.equal(briefCareerOpportunity(parsed,'pet:fixture-pet',{...context,tier:'standard'}).kind,'advanced');
  assert.equal(briefCareerOpportunity(parsed,'alpha',context).kind,'elsewhere');
  assert.equal(briefCareerOpportunity(parsed,'ally-02',{...context,ordinary:false}).kind,'other-mode');
  assert.equal(briefCareerOpportunity(parsed,'ally-02',{...context,ready:false}).kind,'not-ready');
  assert.equal(briefCareerOpportunity(parsed,'ally-02',{...context,blockedByRun:true}).kind,'frozen');
  assert.equal(effectiveAdvancedMastery('ally-02',['u02-suppress:mastery:CNC:4:B:field']),'LONG WATCH');
  assert.equal(effectiveAdvancedMastery('ally-02',['u02-suppress:mastery:CNC:4:B'] ),null);
  assert.equal(effectiveAdvancedMastery('ally-03',['u03-mend:mastery:SHADOW:4:B:remote-shelter-v1']),'Remote Shelter');
  assert.equal(effectiveAdvancedMastery('pet:fixture-pet',['pet-brace:mastery:PET:4:B:pack-brace-v1']),'Pack Brace');
  assert.equal(effectiveAdvancedMastery('alpha',['alpha-strike'],'directed-signal-v1'),'Directed Signal');
  rows.push({mode:'projection and composed skill unit checks',checks:11,localOnly:true});await page.close();
  }
  for(const mode of ['frozen','stale','fresh']){
   const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});const errors=[];trackArt(page);page.on('pageerror',e=>errors.push(e.message));await page.route('http**',localRoute);
   await page.goto(origin+'/career-fixture?mode='+mode);await page.locator('.t-shell').waitFor();
   if(mode==='frozen'){
    const frozenBefore=await page.evaluate(()=>structuredClone(fixture.store.getState().progression.fieldOps.activeMissionRun));
    const squadBtn=page.getByRole('button',{name:/SQUAD/i}).filter({hasNotText:'DEPLOY SQUAD'});
    // Mission Preparation tabs use accessible names; choose exact Squad.
    await page.getByRole('button',{name:'SQUAD',exact:true}).click();
    await page.getByRole('button',{name:/VIEW CAREER PREVIEW/}).click();
    const p=page.getByRole('region',{name:'Pack Mastery for this operation',exact:true});await p.waitFor();
    assert.match(await p.innerText(),/Frozen when this run was accepted/);
    assert(!/144 rotations/.test(await p.innerText()),'live career must not replace accepted snapshot');
    assert.equal(await p.getByRole('button',{name:/Review .* mastery/}).count(),0);
    assert.equal(await p.locator('[data-career-eligibility="here"]').count(),0);
    assert.deepEqual(await page.evaluate(()=>fixture.store.getState().progression.fieldOps.activeMissionRun),frozenBefore);
    await snap(page,'after-frozen-390',p);
   } else {
    await selectSquad(page,'ally-02');
    assert.equal(await page.getByRole('button',{name:'Review Advanced briefing'}).count(),0);
    await page.getByRole('button',{name:/PACK MASTERY/}).click();
    if(mode==='fresh')assert.match(await page.getByRole('region',{name:'Pack Mastery',exact:true}).innerText(),/REACH CONTROL/);
    else assert.match(await page.getByRole('region',{name:'Pack Mastery',exact:true}).innerText(),/Refresh War Table/);
   }
   assert.deepEqual(errors,[]);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));rows.push({width:390,mode,actualStore:true,errors:0});await page.close();
  }
 }
 writeFileSync(path.join(out,'art.json'),JSON.stringify([...art].sort(),null,2));
 writeFileSync(path.join(out,'results.json'),JSON.stringify({rows,screenshots,limits:'Actual React/store and parser with isolated synthetic fixtures; no live account or physical acceptance. Every external HTTP request blocked.'},null,2));console.log('PASS career coherence',rows.length);
 }
}finally{await browser?.close();await server.close()}

if(process.env.MASTERY_PORTABLE){
 const name=baseline?'BASELINE':'CANDIDATE';
 const mime={'.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.gif':'image/gif'};
 const images={[fixturePetUrl]:'data:image/webp;base64,'+readFileSync(petPath).toString('base64')};
 for(const a of art){const p=path.join(root,a);if(existsSync(p)&&statSync(p).isFile()&&mime[path.extname(p)])images[a]='data:'+mime[path.extname(p)]+';base64,'+readFileSync(p).toString('base64')}
 const inlineEntry=entry.replace("style.textContent=TACTICAL_CSS","style.textContent=Object.entries(window.offlineArt).reduce((css,[p,uri])=>css.split(p).join(uri),TACTICAL_CSS)");
 process.env.NODE_ENV="production";
 const bundle=await build({root,mode:"production",configFile:false,logLevel:'warn',plugins:[{name:'offline-career',resolveId(id){if(id==='career-offline-entry'||id.endsWith('/career-offline-entry'))return '\0career-offline-entry'},load(id){if(id==='\0career-offline-entry')return inlineEntry}}],build:{write:false,target:'es2020',lib:{entry:'career-offline-entry',name:'CareerFixture',formats:['iife']},rollupOptions:{output:{inlineDynamicImports:true}}},define:{"process.env.NODE_ENV":'"production"'}});
 const code=bundle[0].output.find(x=>x.type==='chunk').code;
 const artCode=JSON.stringify(images).replace(/</g,'\\u003c');
 const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; media-src data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; connect-src \'none\';"><title>Alpha Husky · Mastery '+name+'</title><style>body{margin:0;background:#07111b} #qa-badge{position:fixed;bottom:0;right:0;z-index:9999;background:#0a111c;color:#eee;padding:4px;font:11px sans-serif}</style><div id="tacticalOpsRoot" data-open="1"><div id="mount" style="height:100%"></div></div><small id="qa-badge">OFFLINE QA · '+name+' · SAMPLE RECORDS · NO GRANTS/DEPLOY</small><script>window.offlineArt='+artCode+';const imgProto=HTMLImageElement.prototype,desc=Object.getOwnPropertyDescriptor(imgProto,"src"),originalSet=Element.prototype.setAttribute;function imageSource(v){return window.offlineArt[v]||v}Object.defineProperty(imgProto,"src",{...desc,set(v){desc.set.call(this,imageSource(v))}});Element.prototype.setAttribute=function(key,value){if(this instanceof HTMLImageElement&&key.toLowerCase()==="src")value=imageSource(value);return originalSet.call(this,key,value)}</script><script>'+code.replace(/<\/script/gi,'<\\/script')+'</script></html>';
 writeFileSync(path.join(out,'MASTERY_'+name+'_OFFLINE.html'),html);
 console.log('OFFLINE',name,Object.keys(images).length,html.length);
}
