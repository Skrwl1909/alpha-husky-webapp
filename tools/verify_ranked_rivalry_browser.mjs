import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
const code='a'.repeat(32);
try {
 for(const mode of ['allowed','foreign','unavailable','replay-off','preview-off','pair-cap','cooldown','initiator','permitted','malformed']){
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://arena.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><main></main>'}));
  await page.goto('https://arena.test/');
  const calls=[];let unread=true;
  const report=()=>({id:code,created:1700000000,won:false,rankDelta:-5,unread});
  await page.exposeFunction('signedFixture',async(path,body)=>{
   calls.push({path,body});
   const fn=path.split('/').at(-1);
   if(path.includes('/field-mailbox/')){
    if(fn==='state')return {ok:true,reports:[],unread:unread?1:0};
    if(fn==='report'){
     assert.deepEqual(body,{report:code});
     if(mode==='foreign')return {ok:false,error:'REPORT_UNAVAILABLE'};
     if(mode==='unavailable')throw Error('offline');
     return {ok:true,report:report()};
    }
    if(fn==='read'){assert.deepEqual(body,{battle:code});unread=false;return {ok:true,read:true}}
   }
   if(path.includes('/pet-arena/')){
    if(fn==='state')return {ok:true,pets:[{id:'pet',species:'icywolf',archetype:'mystic',level:10}],passives:[],selectedPetId:'pet',equippedPetId:'pet',freeLeft:1,available:true,rankingAvailable:true};
    if(fn==='defense')return {ok:true,mode:'automatic',defense:null};
    if(fn==='history')return {ok:true,history:[]};
    if(fn==='preview'){
     assert.deepEqual(body,{mode:'ranked',battle:code});
     if(mode==='preview-off')throw Error('REPORT_UNAVAILABLE');
     const denied=['pair-cap','cooldown','initiator'].includes(mode);
     const serverNow=1700000000;
     const rematch={remaining:mode==='pair-cap'?0:2,limit:5,serverNow,resetAt:serverNow+3600,availableAt:denied?serverNow+60:null};
     const reason={'pair-cap':'ASYNC_RANK_REPEAT_LIMIT',cooldown:'ASYNC_RANK_PAIR_COOLDOWN',initiator:'ASYNC_RANK_INITIATOR_LIMIT'}[mode];
     return {ok:true,rival:'b'.repeat(32),revision:'c'.repeat(32),attackerRevision:'d'.repeat(64),species:'husky_alpha',archetype:'feral',level:8,stats:{},ranked:denied?{available:false,reason,rematch}:{available:true,expiresAt:Math.floor(Date.now()/1000)+30,ticket:'e'.repeat(80),...(['permitted','malformed'].includes(mode)?{rematch:mode==='malformed'?{...rematch,remaining:-1}:rematch}:{})}};
    }
    if(fn==='replay'){
     if(mode==='replay-off')throw Error('offline');
     return {ok:true,battle:code,role:'defense',unranked:false,result:{winner:'attacker',reason:'ko',
      combatants:{attacker:{species:'husky_alpha',archetype:'feral',level:8,maxHp:40},defender:{species:'icywolf',archetype:'mystic',level:10,maxHp:30}},
      steps:[{who:'player',dmg:30,playerHp:40,enemyHp:0,playerHpMax:40,enemyHpMax:30}]}};
    }
    throw Error('unexpected Arena write '+path);
   }
   return {ok:true,items:[],messages:[]};
  });
  for(const m of ['arena','mailbox','start_router'])await page.addScriptTag({path:'js/'+m+'.js'});
  await page.evaluate(id=>{
   window.Telegram={WebApp:{initDataUnsafe:{start_param:'pet_defense_'+id}}};
   window.ensureArenaLoaded=async()=>Arena.init({apiPost:signedFixture});
   routeTelegramStartParam({initialDelayMs:0,delayMs:100,maxAttempts:1});
  },code);
  await page.waitForTimeout(220);
  assert.equal(await page.evaluate(()=>window.__AH_STARTAPP_ROUTED__),undefined,'cold route remains pending after retry window closes');
  assert.equal(calls.length,0,'pre-profile route must not issue a request');
  await page.evaluate(()=>Mailbox.init({apiPost:signedFixture}));
  if(['foreign','unavailable'].includes(mode)){
   await page.getByText('This defense report isn’t available.',{exact:false}).waitFor({timeout:5000});
  }else{
   const watch=page.getByRole('button',{name:'Watch defense replay',exact:true});
   await watch.click({timeout:5000});
   if(mode==='replay-off')await page.getByText('Defense replay unavailable.',{exact:false}).waitFor({timeout:5000});
   else{
    await page.locator('[data-pa-battle-action=step]').click({timeout:5000});
    await page.getByRole('button',{name:'Check rematch'}).click({timeout:5000});
    if(['preview-off','pair-cap','cooldown','initiator'].includes(mode)){
     await page.locator('[data-pa-rematch-notice]').waitFor({timeout:5000});
     if(mode==='initiator'){
       await page.getByText('You’ve reached your ranked challenge limit against this rival.',{exact:false}).waitFor();
     }
     assert.equal(await page.getByText('Unranked · no rewards',{exact:true}).count(),0);
    }
    else await page.getByRole('button',{name:'Start ranked battle'}).waitFor({timeout:5000});
    if(['pair-cap','cooldown','initiator','permitted'].includes(mode)){
     const text=await page.locator('[data-pa-rivalry-status]').innerText();
     assert.match(text,mode==='pair-cap'?/last check: 0/:mode==='permitted'?/start 2 more/:/last check: 2/);
     assert.match(text,/5 per pair in 24 hours/);
     if(mode==='permitted')assert.doesNotMatch(text,/Recheck in/);else assert.match(text,/1m/);
     assert.equal(await page.getByRole('button',{name:'Start ranked battle'}).count(),mode==='permitted'?1:0);
    }else assert.equal(await page.locator('[data-pa-rivalry-status]').count(),0);
   }
   if(mode==='initiator'){
       await page.getByRole('button',{name:'Recheck ranked availability'}).click();
       await page.getByText('You’ve reached your ranked challenge limit against this rival.',{exact:false}).waitFor();
       await page.locator('[data-pa-tab="ranking"]').first().click();
       assert.equal(await page.getByText('Last ranked check:',{exact:false}).count(),0);
   }
  }
  assert.equal(calls.filter(x=>x.path.endsWith('/report')).length,1);
  assert.equal(calls.filter(x=>x.path.endsWith('/read')).length,['allowed','preview-off','pair-cap','cooldown','initiator','permitted','malformed'].includes(mode)?1:0);
  assert.equal(calls.filter(x=>x.path.endsWith('/preview')).length,mode==='initiator'?2:['allowed','preview-off','pair-cap','cooldown','permitted','malformed'].includes(mode)?1:0);
  assert(!calls.some(x=>/\/start$|ranked-start$|\/queue$/.test(x.path)));
  if(mode==='allowed'){
   assert.equal(unread,false);
   const readIndex=calls.findIndex(x=>x.path==='/webapp/field-mailbox/read');
   assert(calls.slice(readIndex+1).some(x=>x.path==='/webapp/field-mailbox/state'),'refresh badge when focused report lies outside the first history page');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',mode);await page.close();
 }
}finally{await browser.close()}
