/** Test engine-confirmed hostile contacts with the actual BattleScreen. No signed/live requests. */
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {createServer} from 'vite';
import {chromium} from 'playwright';
const out=process.env.HOUND_QA_OUT??'artifacts/hound-factory';
mkdirSync(out,{recursive:true});
const server=await createServer({configFile:false,cacheDir:"node_modules/.vite-hound-factory-contact",
  optimizeDeps:{noDiscovery:true,include:["react","react-dom","react-dom/client","react/jsx-dev-runtime","zustand","lucide-react"]},
  server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{name:'hound-qa',configureServer(s){
  s.middlewares.use('/hound-qa',(req,res)=>{res.setHeader('Content-Type','text/html');
    res.end((req.url?.includes("lite=1")?'<html class="ah-perf-lite">':'<html>')+'<meta name="viewport" content="width=device-width,initial-scale=1"><div id="tacticalOpsRoot" data-open="1"><div class="t-shell" data-screen="battle"><div id="mount"></div></div></div><script type="module" src="/tools/fixtures/battlefield-p5.tsx"></script>');
  });
}}]});
await server.listen();
const home='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
const cases=[
 ['BULWARK',320,1,0,'live'],['COURIER',390,-1,0,'live'],['BULWARK',430,0,1,'vertical'],
 ['COURIER',390,1,1,'diagonal'],['COURIER',320,1,0,'lite'],['BULWARK',430,1,0,'reduced'],['COURIER',390,-1,0,'missing'],
 ['BULWARK',390,1,0,'bad-size'],
 ['SKIRMISHER',390,1,0,'live','hostile-maul'],['SKIRMISHER',430,-1,0,'live','hostile-maul'],
 ['SKIRMISHER',320,0,1,'vertical','hostile-maul'],['SKIRMISHER',390,1,0,'guardrail','hostile-strike'],
 ['MARKSMAN',390,3,0,'guardrail','hound-pulse'],['MARKSMAN',390,3,0,'guardrail','hound-aim'],
];
try {
 for(const [archetype,width,dx,dy,mode,skillId="hostile-strike"] of cases){
   const mapped=({BULWARK:"bulwark",COURIER:"courier",SKIRMISHER:"skirmisher-maul",MARKSMAN:"marksman-fire"})[archetype];
   const file=/^(bulwark|courier)$/.test(mapped)?mapped+"-strike":mapped;
   const page=await browser.newPage({viewport:{width,height:800},hasTouch:true,reducedMotion:mode==='reduced'?'reduce':'no-preference'});
   const errors=[],requests=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',p=>{if(/\/(?:bulwark-strike|courier-strike|skirmisher-maul|marksman-fire)\.webp$/.test(p.url()))requests.push(p.url());});
   if(mode==='missing')await page.route('**/courier-strike.webp',r=>r.abort());
   if(mode==='bad-size')await page.route('**/bulwark-strike.webp',r=>r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')}));
   await page.goto(home+'/hound-qa'+(mode==='lite'?'?lite=1':''));
   await page.locator('.t-battle').waitFor({timeout:7000}).catch(async e=>{
     console.error("HOUND_BOOT_ERROR",errors,await page.locator('body').innerText());
     throw e;
   });
   const engine=await page.evaluate(async ({archetype,dx,dy,skillId})=>{
     const {enemyScene}=await import('/tactical-ops-src/ui/enemyAttackPresentation.ts');
     const {archetypeUnitDef}=await import('/tactical-ops-src/combat/enemyArchetypes.ts');
     const {UNIT_DEFS}=await import('/tactical-ops-src/data/units.ts');
     const f=fixture;const base=f.store.getState().battle;
     const actorId=archetype==="COURIER"?"courier":"enemy";
     const before={...base,units:base.units.map(u=>u.id==='alpha'?{...u,c:3+dx,r:3+dy}
       :u.id===actorId?{...u,c:3,r:3,archetype,name:archetypeUnitDef(UNIT_DEFS.hostile,archetype).name,skillIds:archetypeUnitDef(UNIT_DEFS.hostile,archetype).skillIds}:u.id==='h3'?{...u,c:6,r:1}:u),
       activeId:actorId,mode:'selected'};
     const actor=before.units.find(u=>u.id===actorId);
     if(actor?.archetype!==archetype) throw Error('unexpected canonical archetype '+actor?.archetype);
     const r=f.engine.trySkill(before,skillId,'alpha');
     if(!r.ok)throw Error('expected legal '+skillId);
     const scene=enemyScene(actor,skillId,r.events,before.units,999);
     const hp=before.units.find(u=>u.id==='alpha').hp-r.state.units.find(u=>u.id==='alpha').hp;
     if(!scene||!hp)throw Error('expected actual positive damage from existing authority');
     window.houndScene={scene,outcome:r.state};
     f.store.setState({battle:before,enemyScene:null,busy:false});
     return {actorId,hp,contactMs:scene.contactMs,duration:scene.durationMs};
   },{archetype,dx,dy,skillId});
   if(mode!=='lite'&&mode!=='reduced'&&archetype!=="MARKSMAN")await page.waitForFunction(key=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('/'+key+'.webp')),file,{timeout:6000});
   if(mode==='live')await page.waitForFunction(async ({archetype:a,skillId})=>{
     const m=await import('/tactical-ops-src/ui/MotionActor.tsx');
     const u=fixture.store.getState().battle.units.find(u=>u.id===(a==='COURIER'?'courier':'enemy'));
     return m.confirmedHoundStrikeSheet(u,skillId==='hostile-maul'?'maul':'strike',a==='COURIER'?'left':'right');
   },{archetype,skillId},{timeout:4000});
   else await page.waitForTimeout(250);
   if(mode==="live")await page.waitForTimeout(600);
   await page.evaluate(()=>{const {scene,outcome}=window.houndScene;fixture.store.setState({battle:outcome,enemyScene:scene,busy:true,impactId:null});
     window.setTimeout(()=>fixture.store.setState({impactId:'alpha'}),scene.contactMs);
   });
   const mover=page.locator(`.t-hostile-scene [data-motion-unit=${engine.actorId}]`);
   await page.locator('.t-hostile-scene').waitFor({state:'attached'});
   const admitted=await mover.count()?await mover.getAttribute('data-sheet'):null;
   assert.equal(admitted,mode==='live'?mapped:(archetype==="SKIRMISHER"&&dy===0?"skirmisher":null), `${archetype} ${mode}`);
   if(mode==='live') {
     assert.equal(await mover.locator('.t-attack-frames').count(),1);
     assert.equal(await mover.locator('.t-motion-fallback').evaluate(i=>getComputedStyle(i).visibility),'hidden');
     assert.equal(await mover.evaluate(e=>e.style.getPropertyValue('--sheet-mirror')),String(dx<0?-1:1));
     if(archetype==="SKIRMISHER"){
       assert.equal(await mover.locator('.t-attack-frames').evaluate(n=>getComputedStyle(n).animationName),"t-attack-49","Maul uses established heavy contact");
       assert.equal(engine.contactMs,333);
     }
     await page.waitForFunction(()=>fixture.store.getState().impactId==='alpha');
     assert.equal(await mover.getAttribute('data-unit-pose'),'contact');
     await page.screenshot({path:`${out}/${archetype.toLowerCase()}-${width}.png`});
   }
   if(archetype==='MARKSMAN'){
     assert.equal(requests.some(url=>url.endsWith('/marksman-fire.webp')),false);
     assert.equal(await page.locator('.t-hostile-scene line').count(),1,'preserve existing ranged beam');
   }
   if(mode==='lite'||mode==='reduced')assert.equal(requests.length,0,`${mode} makes no optional attack request`);
   assert.deepEqual(errors,[]);
   console.log('HOUND_FACTORY_PASS',archetype,width,mode,engine,'requests',requests.length);
   await page.close();
 }
}finally{await browser.close();await server.close();}
