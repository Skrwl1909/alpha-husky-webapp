import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
const output='artifacts/atlas-v3/browser';mkdirSync(output,{recursive:true});
const py=spawn(process.env.ATLAS_PYTHON??'../.venv/bin/python',['../backend/tests/signal_atlas_v3/browser_server.py'],{stdio:['ignore','pipe','inherit']});
const backendPort=await new Promise((res,rej)=>{py.stdout.once('data',s=>res(Number(String(s).trim())));py.once('exit',c=>rej(Error('fixture exited '+c)));});
const entry=`import React from 'react';import {createRoot} from 'react-dom/client';import {SignalAtlas} from '/tactical-ops-src/ui/signalAtlas/SignalAtlas.tsx';import {useBattleStore} from '/tactical-ops-src/store/battleStore.ts';
window.apiPost=async(path,body={})=>{const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Object.assign(Error(data.code),{status:r.status,data});return data;};
window.store=useBattleStore;await useBattleStore.getState().loadFoundationProgression();useBattleStore.setState({screen:'war-table'});createRoot(document.getElementById('root')).render(React.createElement(SignalAtlas,{onClose:()=>{window.closedAtlas=true;}}));`;
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false,proxy:{'/webapp':`http://127.0.0.1:${backendPort}`,'/fixture':`http://127.0.0.1:${backendPort}`}},plugins:[{name:'atlas-fixture',configureServer(s){s.middlewares.use((req,res,next)=>{if(req.url==='/atlas-fixture'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><div id="root"></div><script type="module" src="/@atlas-v3-fixture"></script>');return;}next();});},resolveId(id){if(id==='/@atlas-v3-fixture')return id;},load(id){if(id==='/@atlas-v3-fixture')return entry;}}]});
await server.listen();const url=server.resolvedUrls.local[0];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE??chromium.executablePath(),headless:true,args:['--no-sandbox']});const results=[];
try{
 for(const width of [320,360,390,430,768,1280]){
  const page=await browser.newPage({viewport:{width,height:width===1280?900:844}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'atlas-fixture');await page.locator('.sav3').waitFor();
  for(const hero of ['ALPHA','CNC','SHADOW']){
   await page.getByRole('button',{name:hero,exact:true}).click();assert.equal(await page.locator('.sav3-node').count(),hero==='SHADOW'?20:22);
   const metrics=await page.locator('.sav3').evaluate(el=>({scroll:el.scrollWidth,targets:[...el.querySelectorAll('button')].filter(b=>b.getClientRects().length>0).map(b=>({name:b.textContent,w:b.getBoundingClientRect().width,h:b.getBoundingClientRect().height}))}));
   assert(metrics.scroll<=width,'page overflow');assert(metrics.targets.every(b=>b.w>=44&&b.h>=44),'touch target too small '+JSON.stringify(metrics.targets.filter(b=>b.w<44||b.h<44)));results.push({width,hero,nodes:hero==='SHADOW'?20:22,overflow:false});
  }
  await page.getByRole('button',{name:'ALPHA',exact:true}).click();
  await page.screenshot({path:output+'/'+width+'-overview.png'});
  const scroller=page.locator('.sav3-scroll');
  assert(await scroller.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'fit width must not leave clipped branches');
  const freeHeight=await scroller.evaluate(el=>el.clientHeight);
  const originalScale=parseInt(await page.locator('.sav3-fit').textContent());
  await page.getByRole('button',{name:'Zoom in',exact:true}).click();
  assert(parseInt(await page.locator('.sav3-fit').textContent())>originalScale,'zoom did not increase scale');
  await page.getByRole('button',{name:'Fit map width',exact:true}).click();
  await page.getByRole('button',{name:'Go to capstones',exact:true}).click();
  assert(await scroller.evaluate(el=>el.scrollTop>200),'capstone navigation did not scroll');
  await page.getByRole('button',{name:/Frontline Standard:/}).click();
  assert(await page.locator('.sav3-inspector-heading strong').textContent()==='Frontline Standard');
  assert(await page.locator('.sav3-node.selected').evaluate(el=>el.classList.contains('capstone')));
  assert(await page.locator('.sav3-map>svg path.route').count()>0,'selected dependency path not highlighted');
  await page.screenshot({path:output+'/'+width+'-capstone.png'});
  if(width<701){
   assert(await scroller.evaluate(el=>el.clientHeight)<freeHeight,'inspector did not use bounded workspace');
   await page.locator('.sav3-inspector-toggle').click();
   assert(await page.locator('.sav3-detail').isHidden());
   assert(await scroller.evaluate(el=>el.clientHeight)>freeHeight-10);
  }
  await page.getByRole('button',{name:'Go to combat core',exact:true}).click();
  assert(await scroller.evaluate(el=>el.scrollTop<10));
  await page.getByRole('button',{name:/Long Step:/}).click();
  if(width===390){
   await page.route('**/webapp/tactical-foundation/growth/upgrade',route=>route.abort());
   await page.getByRole('button',{name:'UNLOCK · 1 POINT',exact:true}).click();
   await page.locator('.sav3-status.error').waitFor();
   assert.equal(await page.evaluate(()=>window.store.getState().progression.playerGrowth.spentPoints),0);
   assert.equal(await page.locator('.sav3-node.acquired').count(),0);
   await page.unroute('**/webapp/tactical-foundation/growth/upgrade');
  }await page.getByRole('button',{name:'UNLOCK · 1 POINT',exact:true}).click();
  await page.waitForFunction(()=>window.store.getState().progression?.playerGrowth?.spentPoints===1);
  await page.getByRole('button',{name:/Committed Edge:/}).click();
  await page.locator('.sav3-inspector-toggle img').evaluate(img=>img.decode().catch(()=>{}));
  await page.screenshot({path:output+'/'+width+'-inspector.png'});
  await page.getByRole('button',{name:'UNLOCK · 1 POINT',exact:true}).click();
  await page.waitForFunction(()=>window.store.getState().progression?.playerGrowth?.spentPoints===2);
  assert.equal(await page.getByRole('button',{name:/Committed Edge: RECORDED/}).count(),1);
  await page.reload();await page.locator('.sav3').waitFor();assert.equal(await page.getByRole('button',{name:/Committed Edge: RECORDED/}).count(),1);
  await page.screenshot({path:output+'/'+width+'.png',fullPage:true});
  await page.getByRole('button',{name:'Build options',exact:true}).click();await page.getByRole('button',{name:'One-time reset · refund this hero'}).click();await page.getByRole('button',{name:'Confirm reset',exact:true}).click();
  await page.waitForFunction(()=>window.store.getState().progression?.playerGrowth?.spentPoints===0);
  assert(await page.getByRole('button',{name:'One-time reset · refund this hero'}).isDisabled());
  if(width===360){
   await page.setViewportSize({width:360,height:640});
   await page.addStyleTag({content:':root{--ah-chrome-top:72px;--ah-safe-bottom:18px}'});
   await page.getByRole('button',{name:'Build options',exact:true}).click();
   await page.locator('.sav3-inspector-toggle').click();
   const header=await page.locator('.sav3-header').boundingBox();assert(header.y>=72,'native chrome overlap');
   assert(await page.locator('.sav3-scroll').evaluate(el=>el.clientHeight>150),'short mobile overview too small');
   await page.screenshot({path:output+'/360-short-safe-area.png'});
  }
  assert.deepEqual(errors,[]);await page.close();
  await fetch(url+'fixture/reset',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
 }
 writeFileSync(output+'/matrix.json',JSON.stringify(results,null,2));console.log('PASS 18 hero/viewport checks + 6 real-backend purchase, reload and one-time refund flows; zoom, capstones, inspector, safe-area and failed purchase verified.');
}finally{await browser.close();await server.close();py.kill();}
