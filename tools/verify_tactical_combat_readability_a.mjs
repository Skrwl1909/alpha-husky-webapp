/** Tactical Ops React + actual store/engine UI; no account or network mutations. */
import assert from 'node:assert/strict';
import {mkdirSync, writeFileSync} from 'node:fs';
import {createServer} from 'vite';
import {chromium} from 'playwright';
const base = process.env.READABILITY_BASE === '1';
const out=process.env.READABILITY_OUT || 'artifacts/combat-readability';
mkdirSync(out,{recursive:true});
const fixture='/tools/fixtures/battlefield-p5.tsx';
const server=await createServer({configFile:false,cacheDir:out+(base?'/cache-base':'/cache-candidate'),
  optimizeDeps:{include:['react','react-dom/client','react/jsx-dev-runtime','lucide-react','zustand']},
  server:{host:'127.0.0.1',port:0},plugins:[{name:'readability-a-test',configureServer(s){
  s.middlewares.use((req,res,next)=>{
    if(!req.url?.startsWith('/readability-qa'))return next();
    res.setHeader('Content-Type','text/html');
    res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}#mount{height:100%}</style><div id="tacticalOpsRoot" data-open="1" data-layout="compact"><div class="t-shell" data-screen="battle"><div id="mount"></div></div></div><script type="module" src="'+fixture+'"></script>');
  });
}}]});
await server.listen();
const browser=await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_EXECUTABLE || undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
const results=[];
try{
  for(const [width,height,desktop] of [[320,568,false],[390,844,false],[430,932,false],[1280,900,true]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:!desktop,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    const act=locator=>desktop?locator.click():locator.tap();
    const unit=id=>page.locator(`.t-unit-hit[data-unit-id="${id}"]`);
    const skill=(name)=>page.getByRole('button',{name:new RegExp('^A[123] '+name+'\\.')});
    try{
      await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/readability-qa?scene=intercept`);
      await page.locator('.t-act').first().waitFor();
      await page.evaluate(async()=>{
        const {tacticalPetDef}=await import('/tactical-ops-src/data/companion.ts');
        const env=window.fixture, state=env.store.getState(), battle=state.battle;
        const d=tacticalPetDef({id:'qa',name:'Husky Pup',img:'/images/pet_progression/v1/defaultpup.webp'});
        const pet={...battle.units[0],...d,id:'pet:qa',hp:d.hp,maxHp:d.hp,c:4,r:4,hasMoved:false,hasActed:false,cooldowns:{},statuses:[]};
        const positions={'alpha':[3,3],'ally-02':[2,5],'ally-03':[3,5],'enemy':[2,2],'courier':[4,2],'h3':[6,3]};
        const units=battle.units.map(u=>({...u,c:positions[u.id][0],r:positions[u.id][1]}));
        env.store.setState({battle:{...battle,units:[...units,pet]}});
      });
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForFunction(()=>document.querySelectorAll('.t-unit-hit').length===7);
      const overview=await Promise.all(['alpha','pet:qa','ally-02','enemy','courier'].map(id=>unit(id).getAttribute('aria-label')));
      if(base){
        assert(!overview[1].includes('Your companion'),'baseline already identifies companion');
      }else{
        assert.match(overview[0],/Your hero.*Active unit/);
        assert.match(overview[1],/Your companion/);
        assert.match(overview[2],/Ally/);
        assert.match(overview[3],/Enemy/);
        assert.match(overview[4],/Enemy.*Mission target/);
        assert.equal(await page.getByRole('img',{name:'Mission objective: courier escape exit'}).count(),1);
        const petGlyph=page.locator('[data-visual-unit="pet:qa"] .t-ownership-glyph');
        assert.equal(await petGlyph.count(),1);
        assert(await petGlyph.isVisible());
      }
      const bounds=await page.locator('.t-field').boundingBox();
      assert(bounds.x>=-1&&bounds.x+bounds.width<=width+1,'horizontal board overflow');
      await page.screenshot({path:`${out}/${base?'before':'after'}-${width}-overview.png`,animations:'disabled'});
      await act(unit('pet:qa'));
      assert.match(await page.locator('.t-status').getAttribute('aria-label'),base?/Alpha|Howler/i:/Inspecting: Husky Pup · Your companion/);
      if(!base) assert.match(await page.locator('.t-inspected-relation').innerText(),/Husky Pup · Your companion/);
      await act(skill('STRIKE'));
      await page.waitForFunction(()=>document.querySelector('.t-battle').getAttribute('data-decision')==='TARGET');
      const legal=()=>page.locator('.t-unit-hit.is-legal-target').evaluateAll(els=>els.map(e=>e.dataset.unitId).sort());
      const expected=()=>page.evaluate(()=>window.fixture.skills().find(s=>s.id===window.fixture.store.getState().battle.actionSkillId).targets.sort());
      assert.deepEqual(await legal(),await expected());
      assert.deepEqual(await legal(),['courier','enemy']);
      assert(!((await unit('pet:qa').getAttribute('aria-label')).includes('Legal target')));
      if(!base && !desktop) await page.getByRole('button',{name:/Enemy · Mission target\. Legal target/}).waitFor();
      await page.screenshot({path:`${out}/${base?'before':'after'}-${width}-target.png`,animations:'disabled'});
      await act(page.getByRole('button',{name:'Cancel targeting'}));
      assert.deepEqual(await legal(),[]);
      await act(page.getByRole('button',{name:/Move to 2,3/}));
      assert.equal(await page.evaluate(()=>fixture.store.getState().battle.units.find(u=>u.id==='alpha').c),2);
      await act(skill('STRIKE'));
      assert.deepEqual(await legal(),['enemy']);
      const enemyHp=await page.evaluate(()=>fixture.store.getState().battle.units.find(u=>u.id==='enemy').hp);
      await act(unit('enemy'));
      await page.waitForFunction(prior=>fixture.store.getState().battle.units.find(u=>u.id==='enemy').hp<prior,enemyHp);
      await page.reload();
      await page.locator('.t-act').first().waitFor();
      await page.evaluate(()=>{
        const {store}=fixture,b=store.getState().battle;
        store.setState({battle:{...b,activeId:'ally-03',mode:'selected',actionSkillId:null,units:b.units.map(u=>u.id==='ally-03'?{...u,c:2,r:5}:u.id==='alpha'?{...u,c:2,r:4,hp:u.maxHp-35}:u)}});
      });
      // The vanilla fixture has no companion. Do not manufacture an empty HUD slot.
      assert.equal(await page.locator('[data-ownership="companion"]').count(),0);
      await act(skill('MEND'));
      const supportTargets=await legal();
      assert.deepEqual(supportTargets,await expected());
      assert(supportTargets.includes('alpha')&&!supportTargets.includes('enemy'));
      const allyHp=await page.evaluate(()=>fixture.store.getState().battle.units.find(u=>u.id==='alpha').hp);
      await act(unit('alpha'));
      await page.waitForFunction(prior=>fixture.store.getState().battle.units.find(u=>u.id==='alpha').hp>prior,allyHp);
      await page.reload();
      await page.locator('.t-act').first().waitFor();
      await page.evaluate(()=>{
        const {store}=fixture,b=store.getState().battle;
        store.setState({battle:{...b,activeId:'alpha',mode:'selected',actionSkillId:null,units:b.units.map(u=>u.id==='alpha'?{...u,c:0,r:0}:u.id==='ally-03'?{...u,c:1,r:4}:u)}});
      });
      await act(skill('STRIKE'));
      assert.deepEqual(await legal(),[]);
      assert.match(await page.locator('.t-command-cue').innerText(),/NO TARGET/);
      if(!base) assert.match(await page.locator('.t-command-cue').innerText(),/No legal targets\. Cancel aiming/);
      await act(page.getByRole('button',{name:'Cancel targeting'}));
      assert.equal(await page.evaluate(()=>fixture.store.getState().battle.actionSkillId),null);
      assert.deepEqual(errors,[]);
      results.push({width,height,input:desktop?'mouse':'emulated touch',overview,supportTargets,movement:'ok',cancel:'ok',attack:'ok',mend:'ok',emptyTarget:'ok'});
      console.log('PASS',width,height,'attack + support + movement + cancel + empty targeting');
    }finally{await page.close();}
  }
  writeFileSync(`${out}/${base?'before':'after'}-results.json`,JSON.stringify(results,null,2));
}finally{await browser.close();await server.close();}
