import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {warRoomView} from '../js/living_war_room.mjs';

const html=readFileSync('index.html','utf8').replace('<base href="https://app.alphahusky.win/"','<base href="/"');
const fixture=JSON.parse(readFileSync('tools/fixtures/premium-v3/survival-settle.json','utf8'));
fixture.data.operations["dead-relay"].status="active";
fixture.data.operations["dead-relay"].missions["dead-relay-guardian"]="available";
const IDs=['signal_recovery','defense_line','recon_outpost','supply_approach'];
const names=['Signal Relay','Defense Line','Recon Outpost','Supply Approach'];
const missions=['field-relay-recovery','field-relay-hold','field-relay-intercept','field-rearguard'];
const briefs=['RELAY RECOVERY','RELAY HOLD','RELAY INTERCEPT','REARGUARD'];
const factions=['inner_howl','rogue_byte','echo_wardens','pack_burners'];
const rawAnimated='https://res.cloudinary.com/dnjwvxinh/image/upload/v1767009222/skins/token_supporter.webp';
const posterAnimated=rawAnimated.replace('/image/upload/','/image/upload/pg_1,f_webp,q_auto,c_limit,w_768/');
const staticFrameDir=process.env.HERO_STATIC_FRAME_DIR;
function legacyFixture(faction,own){
 const tick=Math.floor(Date.now()/172800000)-1,at=(tick+1)*172800;
 return {schema:'faction-legacy.v1',available:true,firstWindow:tick,sealedThrough:tick,pending:false,
  myFootprint:own?{id:'shattered-personal.v1/'+ 'a'.repeat(64),schema:'shattered-personal.v1',sector:'recon_outpost',settledAt:tick*172800+1,recordedFaction:faction,personalObjectiveComplete:true,factionContributionRecorded:true,contributionWindow:tick}:null,
  chronicle:[{schema:'faction-legacy.v1',id:'faction-legacy.v1/'+tick+'/recon_outpost',window:tick,sector:'recon_outpost',resolvedAt:at,rule:'shattered-front.v1/threshold2-cap2-grace1',previousOwner:null,owner:faction,displacedFaction:null,outcome:'captured'}]};
}
const s=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{name:'hq-fixture',configureServer(v){v.middlewares.use((r,res,next)=>{if(!r.url.startsWith('/__war_room'))return next();res.setHeader('Content-Type','text/html');res.end(html);});}}]});
await s.listen();
const origin='http://127.0.0.1:'+s.httpServer.address().port;
const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try{
 for(const [i,width] of [[0,320],[1,390],[2,430],[3,390],[4,390],[5,390],[6,390]]){
  let requests=[],reads=0,mutation=[],mode='normal',unbound=i===4,hqLevel=2,upgradeFixture=null;
  const faction=factions[i]||null,board=i%2;
  const expiry=Math.floor(Date.now()/1000)+1500;
  const active=board?[missions[2],"field-isolated-hold",missions[3]]:[missions[0],missions[1],"field-squad-survival"];
  const page=await b.newPage({viewport:{width,height:[560,690,920,795,640,820,820][i]},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(9000);
  await page.addInitScript(()=>{window.Telegram={WebApp:{isFullscreen:true,safeAreaInset:{top:34,bottom:24,left:5,right:5},contentSafeAreaInset:{top:72,bottom:20,left:8,right:8},initData:'fixture',initDataUnsafe:{user:{id:41}},ready(){},expand(){},onEvent(){},offEvent(){},BackButton:{show(){},hide(){},onClick(){}}}};});
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url()),p=u.pathname;
   if (staticFrameDir && i===1 && (p.includes('/skins/token_supporter.webp'))) {
     requests.push(u.href);
     if (u.href===posterAnimated) return r.fulfill({path:staticFrameDir+'/static-token_supporter.webp',contentType:'image/webp'});
     return r.abort();
   }
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'POST,GET,OPTIONS'};
   const respond=(json,status=200)=>r.fulfill({json,status,headers});
   if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
   if(p==='/webapp/faction/hq/state')return respond(unbound?{ok:false,reason:'NO_FACTION'}:{ok:true,data:{faction,level:hqLevel,treasury:{bones:40,scrap:12},membersCount:1,nextUpgradeCost:{bones:300,scrap:100},myContribution:{hqDonationCount:0},snapshot:{},social:{}}});
   if(p==='/webapp/profile')return respond({ok:true,profile:{id:41,faction,level:10,skin:staticFrameDir&&i===1?{key:'token_supporter',img:rawAnimated}:null,nickname:'QA Hero'}});
   if(p==='/webapp/tactical-foundation/shattered-front'){
    reads++;
    if(mode==='slow')await new Promise(r=>setTimeout(r,500));
    if(mode==='offline')return respond({ok:false},503);
    if(mode==='deny')return respond({code:'unauthorized'},401);
    return respond({schema:'shattered-front.v1',available:true,dominantFaction:null,nextResolutionAt:mode==='expired'?1:expiry,
     sectors:IDs.map((id,n)=>({sector:id,owner:mode!=='quiet'&&n===1?faction:null,state:mode==='quiet'?'neutral':['neutral','controlled','contested','active'][n],influence:mode!=='quiet'&&n===3?{[faction]:1}:{},personalObjectiveComplete:i===0&&n===0,fieldRotationAvailable:mode!=='quiet'&&active.includes(missions[n]),missionId:missions[n]})),...((mode==='legacy'||mode==='legacy-other')?{legacy:legacyFixture(faction,mode==='legacy')}: {})});
   }
   if(p==='/webapp/tactical-foundation/state'){
    const data=structuredClone(fixture);
    const field=data.data.fieldOps;
    Object.assign(field.board,{cycleId:88+board,nextRotationAt:expiry,activeMissionIds:active});
    field.region.cycleId=88+board;field.veteranOpportunity.cycleId=88+board;
    if(board===1)field.rotationProgress={cycleId:88+board,total:3,securedCount:0,clearedMissionIds:[],challengeMissionIds:[],advancedMissionIds:[],frontSecured:false};
    return respond(data);
   }
   if(p==='/webapp/faction/hq/upgrade'&&upgradeFixture){mutation.push(p);if(upgradeFixture.newLevel===upgradeFixture.data?.level)hqLevel=upgradeFixture.newLevel;return respond(upgradeFixture);}
   if(/\/webapp\/(tactical-foundation\/(start|complete|settle)|faction\/hq\/(donate|upgrade)|faction\/join)/.test(p))mutation.push(p);
   if(p.startsWith('/webapp/'))return respond({ok:false});
   return u.origin===origin?r.continue():r.abort();
  });
  await page.goto(origin+'/__war_room'+(i===5?'?section=quests':i===6?'?startapp=mailbox':''),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.FactionHQ?.open&&window.FactionHQLivingP0&&window.ensureTacticalOpsLoaded);
  await page.locator("#ahBootRetry").waitFor({state:"hidden"});
  if(i>4){
   const target = page.locator(i===5?'#qBack':'#mailboxBack');
   await target.waitFor({state:'visible'});
   assert.notEqual(await page.locator('#hubBack').getAttribute('data-open'),'1');
   assert.deepEqual(mutation,[]);
   console.log('PASS explicit entry route',i===5?'section=quests':'startapp=mailbox');
   await page.close();continue;
  }
  // The test intercepts Telegram SDK. Model the confirmed shell inset output,
  // including late fullscreen geometry, rather than relying on native WebView.
  await page.locator('#hubBack[data-open="1"]').waitFor();
  await page.evaluate(async()=>{const style=document.documentElement.style;
   for(const [key,value] of Object.entries({'--ah-chrome-top':'106px','--ah-safe-top':'72px','--ah-safe-bottom':'24px','--ah-safe-left':'8px','--ah-safe-right':'8px'}))style.setProperty(key,value);
  });
  const hub=page.locator("#hubBack");
  await hub.waitFor({state:"visible"});
  await hub.locator('[data-lh-stage][data-art=ready]').waitFor({timeout:15000});
  await hub.locator('#ahnSignalLoading[data-state]').waitFor();
  if (staticFrameDir&&i===1) {
    assert.equal(await page.locator('#player-skin').getAttribute('src'),posterAnimated);
    assert.equal(await hub.locator('[data-lh-hero]').getAttribute('src'),posterAnimated);
    assert.equal(await page.locator('#player-skin').getAttribute('data-skin-key'),'token_supporter');
    assert.equal(await page.evaluate(()=>window.__PROFILE__?.skin?.img),rawAnimated);
    assert.equal(await page.evaluate(()=>window.AHPlayerIdentity.resolve(window.AHPlayerIdentity.currentRecord(),{variant:'fullBody',privateSelf:true}).src),rawAnimated);
    assert(requests.includes(posterAnimated));
    assert(!requests.includes(rawAnimated),'boot downloaded raw animated source');
    console.log('PASS shared canonical boot poster; raw animation not requested',requests);
  }
  const visible = await hub.evaluate(el=>{
   const box=e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height,width:r.width}};
   const stage=el.querySelector('[data-lh-stage]'),dock=el.querySelector('.ahn-footer'),header=el.querySelector('.ahn-header');
   return {hero:box(stage),dock:box(dock),header:box(header),name:el.querySelector('[data-ah4-name]').textContent,faction:el.querySelector('[data-lh-faction-name]').textContent,signal:el.querySelector('#ahnSignalLoading').dataset.state,overflow:el.querySelector('#ahnHubScroll').scrollWidth>el.querySelector('#ahnHubScroll').clientWidth+1};
  });
  assert.equal(visible.name,'QA Hero');assert.equal(visible.overflow,false);assert(visible.hero.height>=190);
  assert.equal(visible.faction,faction?['Inner Howl','Rogue Byte','Echo Wardens','Pack Burners'][i]:'UNBOUND');
  assert(visible.header.top>=0 && visible.dock.bottom<=page.viewportSize().height+1);
  if(process.env.HUB_SCREENSHOTS)await page.screenshot({path:process.env.HUB_SCREENSHOTS+'/full-app-'+width+'-'+(faction||'unbound')+'.png'});
  if(i===1){
   await hub.locator('.ahn-header [data-action=stats]').click();await page.locator('#statsBack').waitFor({state:'visible'});
   await page.locator('#btnStatsSync').waitFor({state:'visible'});
   await page.evaluate(()=>window.HomeNav.closeAll());await page.evaluate(()=>window.HomeNav.openHub());
   await hub.locator('.lh-secondary [data-hub-open-systems]').click();await hub.locator('#hubSystemsDrawer').waitFor({state:'visible'});
   await page.keyboard.press('Escape');
   await hub.locator('.lh-secondary [data-hub-scroll-pack]').click();assert(await hub.locator('#lhMoreActivities').evaluate(el=>el.open));
  }
  assert.deepEqual(mutation,[]);
  console.log('PASS full-app fixture',width,faction||'UNBOUND',JSON.stringify(visible));
  await page.close();
 }
}finally{await b.close();await s.close();}
