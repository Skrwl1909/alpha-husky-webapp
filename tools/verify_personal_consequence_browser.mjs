import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const root=process.cwd();
const snippet=readFileSync('world-map-v3/24v-rc1/index.html','utf8').match(/<details id="frontier-intel"[\s\S]*?<\/details>/)[0];
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/_qa'){res.setHeader('Content-Type','text/html');return res.end('<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/css/faction_hq_living_p0.css"><link rel="stylesheet" href="/world-map-v3/24v-rc1/style.css"><body style="margin:0;padding:8px;background:#102033"><div id="room" class="lwr"></div><div id="tacticalOpsRoot" data-open="0"></div>'+snippet+'</body>');}
 const file=resolve(root,'.'+path);if(!file.startsWith(root+'/')||!existsSync(file)||!statSync(file).isFile()){res.statusCode=404;return res.end();}
 res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webp':'image/webp'})[extname(file)]??'application/octet-stream');res.end(readFileSync(file));
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
try{
 for (const width of [320,390,430]){
  const page=await browser.newPage({viewport:{width,height:640},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await page.goto('http://127.0.0.1:'+server.address().port+'/_qa?embedded=1');
  await page.evaluate(async()=>{
   const {mountWarRoom}=await import('/js/living_war_room.mjs');
   const {makeIntel}=await import('/world-map-v3/24v-rc1/js/frontier-intel.js');
   const {projectFrontier}=await import('/world-map-v3/24v-rc1/js/progression.js');
   const {parseFront}=await import('/world-map-v3/24v-rc1/js/shattered-front.js');
   const now=Math.floor(Date.now()/1000);
   const ids=['signal_recovery','defense_line','recon_outpost','supply_approach'], missions=['field-relay-recovery','field-relay-hold','field-relay-intercept','field-rearguard'];
   let account='A',mode='normal',complete=false,hasReceipt=false;
   const state=()=>({schema:'shattered-front.v1',available:true,nextResolutionAt:now+3600,sectors:ids.map((sector,i)=>({sector,missionId:missions[i],owner:null,state:'active',influence:{rogue_byte:1},personalObjectiveComplete:account==='A'&&complete&&i===2,fieldRotationAvailable:i===2||i===3}))});
   const data=()=>({version:1,revision:5,foundationStage:'completed',fieldOps:{lastResult:account==='A'&&hasReceipt?{missionId:missions[2],runId:'private-id',victory:true,firstCycleSecure:true,regionalApplied:true,recordedAt:now-1,pressureBefore:3,pressureAfter:2,settlementReceipt:{runId:'private-id',missionId:missions[2],receiptId:'tops_settle_'+'a'.repeat(64),status:'CONFIRMED',rewardMode:'earned',version:1}}:null}});
   const intel=makeIntel(()=>{}, {inspectSector:async()=>true});
   const paintMap=()=>intel.acceptGameView({...projectFrontier({tactical:{progressionStatus:'ready',progression:data()}}),shatteredFront:parseFront(state())});
   const root=document.querySelector('#room');
   const mount=()=>mountWarRoom(root,{scope:()=>account,faction:'rogue_byte',read:async()=>mode==='offline'?Promise.reject(Error('offline')):mode==='denied'?{status:401}:state(),readFoundation:async()=>mode==='offline'?Promise.reject(Error('offline')):mode==='denied'?{status:401}:{ok:true,data:data()},open:async(id,current)=>{if(!current())return false;window.opened=id;document.querySelector('#tacticalOpsRoot').dataset.open='1';return true}});
   let room=mount();paintMap();
   window.QA={recoveryOrder(){
    const f=data(), r=f.fieldOps.lastResult;
    f.fieldOps.lastResult={...r,missionId:missions[0],settlementReceipt:{...r.settlementReceipt,missionId:missions[0]}};
    f.fieldOps.board={reportVersion:3,nextRotationAt:now+3600,activeMissionIds:[missions[0]]};
    const model=projectFrontier({tactical:{progressionStatus:'ready',progression:f}});
    intel.acceptGameView({...model,shatteredFront:null});
    const before=document.querySelector('#intel-body').textContent.includes('Last confirmed recovery.');
    intel.acceptGameView({...model,shatteredFront:parseFront(state())});
    return {before,after:document.querySelector('#intel-body').textContent.includes('Last confirmed recovery.')};
   },result(){complete=true;hasReceipt=true;document.querySelector('#tacticalOpsRoot').dataset.open='0';paintMap()},mode(v){mode=v},switchAccount(){account='B';room.dispose();room=mount();paintMap()},initIntel(){document.querySelector('#frontier-intel').open=true}};
  });
  const room=page.locator('#room'),card=room.locator('.lwr-footprint');
  await room.getByText('Confirmed situation',{exact:false}).waitFor();
  assert.equal(await card.isVisible(),false);
  await room.getByRole('button',{name:'Review Recon Outpost'}).click();
  assert.equal(await page.evaluate(()=>window.opened),'field-relay-intercept');
  await page.evaluate(()=>QA.result());
  await card.getByText('Recon Outpost · Field Ops victory recorded',{exact:false}).waitFor();
  assert.match(await card.innerText(),/3 → 2/);
  assert.match(await card.innerText(),/does not prove your vote/);
  await page.evaluate(()=>QA.initIntel());
  const mapCard=page.locator('.world-intel-consequence');
  assert.equal(await mapCard.isVisible(),true);
  assert.match(await mapCard.innerText(),/Rogue Byte 1\/2/);
  assert.deepEqual(await page.evaluate(()=>QA.recoveryOrder()),{before:true,after:false});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.evaluate(()=>QA.mode('offline'));
  await room.getByRole('button',{name:'Refresh situation'}).click();
  await room.getByText('Last confirmed situation',{exact:false}).waitFor();
  assert.match(await card.innerText(),/Last reported shared sector/);
  await page.evaluate(()=>QA.mode('normal'));
  await room.getByRole('button',{name:'Refresh situation'}).click();
  await room.getByText('Confirmed situation',{exact:false}).waitFor();
  await page.evaluate(()=>QA.switchAccount());
  await room.getByText('Confirmed situation',{exact:false}).waitFor();
  assert.equal(await card.isVisible(),false);
  assert.equal(await mapCard.isVisible(),false);
  assert.match(await room.innerText(),/Rogue Byte 1\/2/);
  assert.doesNotMatch(await room.innerText(),/private-id|tops_settle/);
  await page.close();console.log('PASS '+width+'px: native module receipt return, shared/private separation, offline, switch, no overflow');
 }
}finally{await browser.close();await new Promise(ok=>server.close(ok))}
