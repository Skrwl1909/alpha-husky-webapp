// Real V3 component, isolated progression fixture; no live account/API writes.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {createServer} from 'vite';
import {chromium} from 'playwright';
const identities={ALPHA:'alpha',CNC:'cnc',SHADOW:'shadow'};
const out=process.env.ATLAS_CHAMBER_OUT||'artifacts/atlas-chamber';
mkdirSync(out,{recursive:true});
const entry=`import React from 'react';import{createRoot}from'react-dom/client';
import{SpecializationAtlas}from'/tactical-ops-src/ui/signalAtlas/SpecializationAtlas.tsx';
import{useBattleStore as store}from'/tactical-ops-src/store/battleStore.ts';
import{HERO_SKILLS}from'/tactical-ops-src/data/playerGrowth.ts';
const heroes=Object.keys(HERO_SKILLS).map(heroId=>({heroId,discipline:null,ranks:{},respecUsed:false,atlasNodes:[]}));
let behavior='hold',release,calls=0;
store.setState({progression:{signalAtlasV3:true,revision:10,playerGrowth:{version:3,revision:10,earnedPoints:6,spentPoints:0,heroes}},progressionStatus:'ready',progressionError:null,progressionCommitPending:false,
upgradeGrowth:async(id,path,skill,rank)=>{calls++;await new Promise(r=>{release=r});if(behavior==='reject'){store.setState({progressionError:'Fixture rejection'});return;}if(behavior==='stale')return;const p=store.getState().progression;store.setState({progression:{...p,revision:p.revision+1,playerGrowth:{...p.playerGrowth,revision:p.playerGrowth.revision+1,spentPoints:1,heroes:p.playerGrowth.heroes.map(h=>h.heroId===id?{...h,discipline:path,ranks:{...h.ranks,[skill]:rank}}:h)}}});}});
window.chamberFixture={finish:v=>{behavior=v;release()},calls:()=>calls};
createRoot(document.getElementById('mount')).render(React.createElement(SpecializationAtlas,{onClose:()=>{}}));`;
const server=await createServer({configFile:false,resolve:{dedupe:['react','react-dom']},server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{name:'chamber-fixture',configureServer(s){s.middlewares.use((req,res,next)=>{if(req.url==='/chamber-fixture'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#07121a;font-family:Arial,sans-serif}</style><div id="mount"></div><script type="module" src="/@chamber-fixture"></script>');return}next()})},resolveId(id){if(id==='/@chamber-fixture')return '\\0chamber-fixture'},load(id){if(id==='\\0chamber-fixture')return entry}}]});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
 const url='http://127.0.0.1:'+server.httpServer.address().port+'/chamber-fixture';
 async function geometry(page){
  const result=await page.evaluate(()=>{
   const sockets=[...document.querySelectorAll('[data-chamber-node]')];
   const buttons=[...document.querySelectorAll('[data-atlas-node]')];
   const mismatches=[];
   for(const button of buttons){const socket=sockets.find(s=>s.getAttribute('data-chamber-node')===button.dataset.atlasNode);
    if(!socket){mismatches.push(button.dataset.atlasNode+': missing socket');continue;}
    const m=socket.getScreenCTM(),r=button.getBoundingClientRect();
    if(!m||Math.hypot(m.e-r.x-r.width/2,m.f-r.y-r.height/2)>1.5)mismatches.push(button.dataset.atlasNode+': offset');
   }
   return {buttons:buttons.length,sockets:sockets.length,mismatches};
  });
  assert(result.buttons>10);assert.equal(result.buttons,result.sockets);assert.deepEqual(result.mismatches,[]);
  assert.equal(await page.locator('[data-chamber-bay]').count(),3);
  assert.equal(await page.locator('[data-chamber-doctrine]').count(),2);
 }
 for(const width of [320,390,430,1280]){
  const page=await browser.newPage({viewport:{width,height:844}});
  await page.goto(url);await page.locator('.sav3-map').waitFor();
  for(const hero of ['ALPHA','CNC','SHADOW']){
   await page.getByRole('button',{name:hero,exact:true}).click();
   assert.equal(await page.locator('[data-chamber-architecture]').getAttribute('data-chamber-architecture'),identities[hero]);
   assert.equal(await page.locator('[data-chamber-core-signature]').getAttribute('data-chamber-core-signature'),identities[hero]);
   await geometry(page);
   await page.getByRole('button',{name:'Zoom in'}).click();
   await page.getByRole('button',{name:'Go to capstones'}).click();
   await geometry(page);
   if(width===390)await page.screenshot({path:out+'/'+hero.toLowerCase()+'-capstones-390.png'});
   await page.getByRole('button',{name:'Fit map width'}).click();
   await page.getByRole('button',{name:'Go to combat core'}).click();
   await geometry(page);
   if(width===390)await page.screenshot({path:out+'/'+hero.toLowerCase()+'-390.png'});
  }
  await page.close();
 }
 for(const reducedMotion of ['no-preference','reduce'])for(const outcome of ['reject','stale','success']){
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion});
  await page.goto(url);await page.locator('.sav3-map').waitFor();
  if(reducedMotion==='reduce')assert.equal(await page.locator('.sav3-chamber-idle-light').evaluate(e=>getComputedStyle(e).animationName),'none');
  await page.locator('[data-atlas-node="alpha-strike:1"]').click();
  await page.getByRole('button',{name:/^UNLOCK/}).click();
  await page.waitForFunction(()=>window.chamberFixture.calls()===1);
  assert.equal(await page.locator('.sav3-chamber-unlock,[data-chamber-core-confirmed]').count(),0,'no optimistic pulse');
  await page.evaluate(v=>window.chamberFixture.finish(v),outcome);
  if(outcome==='success'){
   const socket=page.locator('[data-chamber-node="alpha-strike:1"]');
   await socket.locator('.sav3-chamber-unlock').waitFor({state:'attached'});
   assert(await socket.evaluate(e=>e.classList.contains('owned')));
   assert.equal(await page.locator('[data-chamber-core-confirmed]').getAttribute('data-chamber-core-confirmed'),'alpha');
   if(reducedMotion==='reduce')assert.equal(await page.locator('.sav3-chamber-core-confirm').evaluate(e=>getComputedStyle(e).animationName),'none');
   if(reducedMotion==='reduce')assert.equal(await socket.locator('.sav3-chamber-unlock').evaluate(e=>getComputedStyle(e).animationName),'none');
  }else{
   await page.waitForFunction(()=>!document.querySelector('.sav3-primary')?.textContent?.includes('SAVING'));
   assert.equal(await page.locator('.sav3-chamber-unlock,[data-chamber-core-confirmed]').count(),0);
   assert.equal(await page.locator('[data-chamber-node="alpha-strike:1"].owned').count(),0);
  }
  await page.close();
 }
 console.log('PASS chamber geometry and confirmed-only activation fixture');
}finally{await browser?.close();await server.close();}
