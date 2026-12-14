/** Test engine-confirmed hostile contacts with the actual BattleScreen. No signed/live requests. */
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {createServer} from 'vite';
import {chromium} from 'playwright';
const out=process.env.HOUND_QA_OUT??'artifacts/shadow-v3';
mkdirSync(out,{recursive:true});
const server=await createServer({configFile:false,cacheDir:"node_modules/.vite-shadow-v3-mend",
  optimizeDeps:{noDiscovery:true,include:["react","react-dom","react-dom/client","react/jsx-dev-runtime","zustand","lucide-react"]},
  server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{name:'hound-qa',configureServer(s){
  s.middlewares.use('/hound-qa',(req,res)=>{res.setHeader('Content-Type','text/html');
    res.end((req.url?.includes("lite=1")?'<html class="ah-perf-lite">':'<html>')+'<meta name="viewport" content="width=device-width,initial-scale=1"><div id="tacticalOpsRoot" data-open="1"><div class="t-shell" data-screen="battle"><div id="mount"></div></div></div><script type="module" src="/tools/fixtures/battlefield-p5.tsx"></script>');
  });
}}]});
await server.listen();
const home='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});

const cases=[[320,'left'],[390,'left'],[430,'left'],[390,'right'],[390,'vertical'],[390,'missing'],[390,'late'],[390,'lite'],[390,'reduced'],[390,'replay'],[390,'self'],[390,'pack']];
try {
 for(const [width,mode] of cases){
  const page=await browser.newPage({viewport:{width,height:820},hasTouch:true,reducedMotion:mode==='reduced'?'reduce':'no-preference'});
  const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url().includes('shadow_living_v3'))requests.push(r.url());});
  let releaseLate;
  if(mode==='late')await page.route('**/shadow_living_v3/left.webp',async r=>{
    await new Promise(resolve=>{releaseLate=resolve;});
    await r.continue();
  });
  if(mode==='missing')await page.route('**/shadow_living_v3/left.webp',r=>r.abort());
  await page.goto(home+'/hound-qa'+(mode==='lite'?'?lite=1':mode==='replay'?'?replay=1':''));
  await page.locator('.t-battle').waitFor({timeout:7000});
  await page.evaluate(mode=>{
   const f=fixture,s=f.store.getState();
   f.store.setState({battle:{...s.battle,units:s.battle.units.map(u=>u.id==='alpha'?{...u,c:mode==='right'?4:mode==='vertical'?3:2,r:mode==='vertical'?3:4}
     :u.id==='ally-03'?{...u,c:3,r:4}:u),activeId:'ally-03',mode:'selected'},busy:false});
  },mode);
  const ordinary=!['lite','reduced','replay'].includes(mode);
  if(ordinary&&mode!=='late')await page.waitForFunction(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('/shadow_living_v3/left.webp')));
  await page.waitForTimeout(300);
  const result=await page.evaluate(mode=>{
    const f=fixture, before=f.store.getState().battle;
    const target=mode==='self'?'ally-03':'alpha';
    const action=mode==='pack'?'u03-pack':'u03-mend';
    const frames=new Set();
   const read=()=>{const c=document.querySelector('canvas[data-unit-pose="rend"][data-unit-skin^="shadow"]');if(c?.dataset.unitFrame)frames.add(c.dataset.unitFrame);};
   const observer=new MutationObserver(read);observer.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-unit-frame']});window.mendFrames=frames;
   f.store.setState({pendingContactFxId:999});
   const r=f.confirmedCast('ally-03',action,target);
    return {heals:r.events.filter(e=>e.type==='heal').map(e=>[e.unitId,e.amount]),
      targetBefore:before.units.find(u=>u.id===target).hp,targetAfter:r.state.units.find(u=>u.id===target).hp,
      fx:f.store.getState().combatFx.map(e=>[e.name,e.targetId])};
  },mode);
  assert.ok(result.targetAfter>result.targetBefore,JSON.stringify(result));
  if(!['self','pack'].includes(mode))assert.deepEqual(result.fx,[['shadow_mend','alpha']]);
  const c=page.locator('canvas[data-unit-pose="rend"][data-unit-skin^="shadow"]');
  if(['left','right','missing','late'].includes(mode)){
   const expected=mode==='left'?'shadow_living_v3':'shadow_living_v1';
   await c.waitFor({state:'attached'});
   assert.equal(await c.getAttribute('data-unit-atlas'),expected);
   assert.equal(await c.getAttribute('data-facing'),mode==='left'?'left':'front');
   const style=await c.getAttribute('style');
   assert.ok(style.includes(['missing','late'].includes(mode)?'scaleX(-1)':'scaleX(1)'));
   await page.waitForFunction(()=>mendFrames.has('13'),null,{timeout:5000});
   if(mode==='late'){
    assert.ok(releaseLate,'authored request intercepted');
    const loaded=page.waitForResponse(r=>r.url().endsWith('/shadow_living_v3/left.webp'));
    releaseLate();
    await loaded;
   }
   await page.evaluate(()=>fixture.store.setState({pendingContactFxId:null}));
   await page.waitForFunction(()=>mendFrames.has('14')&&mendFrames.has('15'),null,{timeout:5000});
   assert.equal(await c.getAttribute('data-unit-atlas'),expected,'no mid-beat upgrade');
   await page.screenshot({path:out+'/'+mode+'-'+width+'.png'});
  } else assert.equal(await c.count(),0);
  if(!ordinary)assert.equal(requests.length,0);
  assert.deepEqual(errors,[]);
  console.log('SHADOW_V3_PASS',width,mode,result,requests.length);
  await page.close();
 }
}finally{await browser.close();await server.close();}
