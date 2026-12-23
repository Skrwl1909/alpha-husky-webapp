/** Real application entry point and real components; only API/SDK are controlled fixtures.
 * BASELINE=1 runs the cold boot reproduction, not a production player session. */
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
const origin='https://app.alphahusky.win';
const atmosphereOnly=true;
const rawAnimated='https://res.cloudinary.com/dnjwvxinh/image/upload/v1767009222/skins/token_supporter.webp';
const staticAnimated=rawAnimated.replace('/image/upload/','/image/upload/pg_1,f_webp,q_auto,c_limit,w_768/');
const measure=process.env.MEASURE,base=process.env.BASELINE==='1',adaptiveCase=process.env.ADAPTIVE_CASE,worldCase=process.env.ADAPTIVE_WORLD_CASE;
const shots=process.env.HERO_SHOTS; if(shots)mkdirSync(shots,{recursive:true});
const fixture=JSON.parse(readFileSync('tools/fixtures/premium-v3/survival-settle.json','utf8'));
const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const cache=new Map();
// The prior QA checkout was sparse. For fair BEFORE measurements, serve the pinned
// parent blobs for changed public files and the identical assets from this full tree.
const priorPaths=new Set(execFileSync('git',['diff','--name-only','d37ffca','HEAD'],{encoding:'utf8'}).trim().split('\n'));
const get=p=>{if(!cache.has(p))cache.set(p,measure==='before'&&priorPaths.has(p)?execFileSync('git',['show','d37ffca:'+p],{maxBuffer:16*1024*1024}):readFileSync(p));return cache.get(p)};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
try{
for(const [width,height,client] of (base?[[390,820,'telegram']]:[[320,580,'telegram'],[390,820,'telegram'],[430,920,'telegram'],[1280,800,'browser']]).filter(row=>!process.env.ONLY_WIDTH || row[0]===Number(process.env.ONLY_WIDTH))){
 const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce'});
 page.setDefaultTimeout(9000);
 const logs=[], writes=[], errors=[];
 const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');
 await page.addInitScript(()=>{window.atmoLayoutShift=0;try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.atmoLayoutShift+=e.value}).observe({type:'layout-shift',buffered:true})}catch{}});
 let mode=process.env.COLD||'ready', skin='default', player=41;
 let faction='rogue_byte',tag='test_signal',tagName=width===320?'A very long earned identity tag from the Pack':'Signal Keeper';
 let aura={key:'alpha_signal_core',label:'Alpha Signal Core'},wallet=true,holder=width===430;
 if(width===430){aura={key:'moon_static_aura',label:'Moon Static'};faction='echo_wardens';}
 if(width===1280){aura=null;tag='';tagName='';wallet=false;faction=null;}
 if(process.env.FACTION_OVERRIDE)faction=process.env.FACTION_OVERRIDE==='unbound'?null:process.env.FACTION_OVERRIDE;
 const name=()=>width===320?'Hero With A Long Callsign '+player:'Hero '+player;
 const assetReads=[],allReads=[],started=Date.now();

 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.text().includes('[AH_NAV]'))console.log(m.text());});
 await page.addInitScript(({client})=>{
  if(client==='telegram')window.Telegram={WebApp:{isFullscreen:true,safeAreaInset:{top:34,bottom:24,left:5,right:5},contentSafeAreaInset:{top:72,bottom:20,left:8,right:8},initData:'fixture-A',initDataUnsafe:{user:{id:41}},ready(){},expand(){},onEvent(){},offEvent(){},BackButton:{show(){},hide(){},onClick(fn){window.nativeBack=fn}}}};
  else sessionStorage.setItem('ah.browser.guest.v1',JSON.stringify({token:'guest-A',expiresAt:Date.now()+3600000,authMode:'guest'}));
 },{client});
 await page.route('**/*',async r=>{
  const req=r.request(),u=new URL(req.url()),p=u.pathname;
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST,OPTIONS'};
  const reply=(json,status=200)=>r.fulfill({json,status,headers});
  if(u.hostname==='api.alphahusky.win'){
    if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
    logs.push(p);
    if(p==='/webapp/profile')return reply({ok:true,profile:{id:player,nickname:name(),level:11,faction,activeTag:tag,displayTag:tagName,activeTitle:tag?'test_title':'',displayTitle:tag?'Pack Vanguard':'',activeAura:aura,weeklyAura:null,howlSignal:{active:false},skin:process.env.FULL_SKIN?{key:'token_supporter',img:rawAnimated}:skin==='default'?null:{key:'frostborn',img:'/assets/skins/frostborn_skin.webp'}}});
    if(p==='/webapp/state')return reply({ok:true,regionsUnlocked:['chain'],profile:{faction},keyFragments:0,sigils:{}});
    if(p==='/webapp/tutorial/state')return reply({ok:true,data:{exists:false,started:false,finished:true,completed_steps:[],optional_skips:[],first_signal:adaptiveCase==='onboarding'?{eligible:true,state:'MISSION_STARTED',status:'RUNNING',remainingSec:90}:{eligible:false,state:'COMPLETED'}}});
    if(p==='/webapp/campaign/state')return reply({ok:true,show:false,eligible:false,reason:'fixture'});
    if(p==='/webapp/cta/state'){
      if(process.env.SLOW) await new Promise(r=>setTimeout(r,1800));
      if(mode==='offline')return r.abort('internetdisconnected');
      if(mode==='auth')return reply({ok:false,reason:'UNAUTHORIZED'},401);
      if(mode==='invalid')return reply({ok:true,data:{}});
      return reply({ok:true,data:{primary:mode==='none'?null:{kind:adaptiveCase==='onboarding'?'first_mission':adaptiveCase==='resume'?'contracts_claim_ready':adaptiveCase==='lunar'?'bloodmoon_live':'mission_ready',title:adaptiveCase==='onboarding'?'First mission':adaptiveCase==='lunar'?'Blood Moon Tower':'Mission ready',subtitle:'Review the route',target:{type:adaptiveCase==='lunar'?'bloodmoon':'missions'}},highlights:[],serverTs:Math.floor(Date.now()/1000)}});
    }
    if(p==='/webapp/missions/state')return reply({ok:true,data:{firstSignal:adaptiveCase==='onboarding'?{eligible:true,state:'MISSION_STARTED',status:'RUNNING',remainingSec:90}:{eligible:false,state:'COMPLETED'},offers:[],active:null}});
    if(p==='/webapp/tactical-foundation/state')return reply((mode==='none'||process.env.OBJECTIVE)?{ok:true,data:{foundationStage:'UNAVAILABLE',operations:{}}}:adaptiveCase==='resume'?{...fixture,data:{...fixture.data,activeRunId:'fixture-saved-run'}}:adaptiveCase==='lunar'?{...fixture,data:{...fixture.data,operations:{}}}:fixture);
    if(p==='/webapp/faction/hq/state')return reply({ok:true,data:{faction:'rogue_byte',level:2,treasury:{bones:40,scrap:12},membersCount:1,nextUpgradeCost:{bones:300,scrap:100},myContribution:{hqDonationCount:0},snapshot:{},social:{}}});
    if(p==='/webapp/tactical-foundation/shattered-front'){
      const now=Math.floor(Date.now()/1000),tick=Math.floor(now/172800);
      const v={schema:'shattered-front.v1',available:adaptiveCase!=='lunar'&&!process.env.ATMOSPHERE_CALM,dominantFaction:null,nextResolutionAt:(tick+1)*172800,sectors:['signal_recovery','defense_line','recon_outpost','supply_approach'].map((sector,i)=>({sector,state:i===0?'active':'neutral',owner:null,influence:i===0&&faction?{[faction]:1}:{},fieldRotationAvailable:i<2,missionId:['field-relay-recovery','field-relay-hold','field-relay-intercept','field-rearguard'][i],personalObjectiveComplete:false}))};
      if(worldCase==='personal'||worldCase==='legacy'){
        v.legacy={schema:'faction-legacy.v1',available:true,firstWindow:tick-2,sealedThrough:tick-1,myFootprint:null,chronicle:[]};
        if(worldCase==='personal'){v.legacy.myFootprint={schema:'shattered-personal.v1',id:'shattered-personal.v1/'+('a'.repeat(64)),sector:'signal_recovery',settledAt:now,recordedFaction:faction,personalObjectiveComplete:true,factionContributionRecorded:true,contributionWindow:tick};}
        if(worldCase==='legacy'){v.legacy.chronicle=[{schema:'faction-legacy.v1',id:'faction-legacy.v1/'+(tick-1)+'/signal_recovery',window:tick-1,sector:'signal_recovery',resolvedAt:tick*172800,rule:'shattered-front.v1/threshold2-cap2-grace1',outcome:'captured',owner:faction,previousOwner:null,displacedFaction:null}];}
      }return reply(v);
    }
    if(p==='/mobile/profile/state')return reply({gameUserId:String(player),profileStatus:'alpha_account_readonly'});
    if(p==='/webapp/player/profile')return reply({ok:true,player:{uid:String(player),name:'Hero '+player,faction:'rogue_byte',fieldRecord:{marks:[]},social:{can_howl:true}}});
    if(p==='/webapp/skins')return reply({ok:true,skins:[{key:'default',name:'Howler',url:'/assets/skins/lunarhowl_skin.webp'},{key:'frostborn',name:'Frostborn',url:'/assets/skins/frostborn_skin.webp'}],owned:['default','frostborn'],equipped:{skin}});
    if(p==='/webapp/skins/equip'){writes.push(p);skin='frostborn';return reply({ok:true,equipped:{skin}});}
    if(p==='/webapp/mailbox/state')return reply({ok:true,data:{messages:[],unread:0}});
    if(p==='/webapp/field-mailbox/state')return reply({ok:true,reports:[],unread:player===41?2:0});
    if(p==='/webapp/inventory/state')return reply({ok:true,slots:[],equippedBySlot:{},bones:40,scrap:8,rune_dust:0});
    if(p==='/webapp/equipped/state')return reply({ok:true,data:{slots:[],stats:{level:11},sets:[]}});
    if(p==='/webapp/shop/state')return reply({ok:true,data:{items:[],resources:{bones:40,scrap:8,rune_dust:0},refreshAt:Math.floor(Date.now()/1000)+3600,refreshInSec:3600}});

    if(p==='/webapp/supporter/state')return reply({ok:true,support:{token:{linked:wallet,verifiedLinked:wallet,enabled:true,configured:true,howlKnown:holder,checkedAt:holder?Math.floor(Date.now()/1000):0,tier:holder?1:0,requiresRefresh:false},stars:{},combined:{}}});
    if(p==='/webapp/share/card/state')return reply({ok:true,player:{uid:String(player),name:name(),level:11,faction,skin:{key:skin==='default'?'lunarhowl':skin,url:skin==='default'?'/assets/skins/lunarhowl_skin.webp':'/assets/skins/frostborn_skin.webp'},badges:[]},share:{moments:[]}});
    if(p==='/webapp/badges/state')return reply({ok:true,badges:[],featuredBadges:[]});
    if(p==='/webapp/player/title/state'){
      const body=req.postDataJSON()||{};
      if(body.action==='set_active_aura'){writes.push(p);aura=body.aura_key?{key:body.aura_key,label:body.aura_key==='moon_static_aura'?'Moon Static':'Alpha Signal Core'}:null;}
      if(body.action==='set_active_tag'){writes.push(p);tag=String(body.tag_key||'').toLowerCase();tagName=tag==='another_tag'?'Another Tag':'Signal Keeper';console.log('TAG SET',tag,tagName);}
      return reply({ok:true,activeTag:tag,displayTag:tagName,activeAura:aura,ownedTags:[{key:'test_signal',label:'Signal Keeper',owned:true,active:tag==='test_signal'},{key:'another_tag',label:'Another Tag',owned:true,active:tag==='another_tag'}],ownedAuras:[{key:'alpha_signal_core',label:'Alpha Signal Core',owned:true,active:aura?.key==='alpha_signal_core'},{key:'moon_static_aura',label:'Moon Static',owned:true,active:aura?.key==='moon_static_aura'}],titles:[]});
    }
    if(p.includes('/start')||p.includes('/settle')||p.includes('/complete')||p.includes('/claim'))writes.push(p);
    return reply({ok:false,reason:'fixture_unused'});
  }
  if(u.origin!==origin){
    if(process.env.FULL_SKIN && u.href===staticAnimated){const data=readFileSync('/tmp/hero-art/static-token_supporter.webp');assetReads.push({path:u.href,bytes:data.length});return r.fulfill({body:data,contentType:'image/webp'});}
    if(process.env.FULL_SKIN && u.href===rawAnimated)assetReads.push({path:u.href,bytes:0});

    if(p.endsWith('alpha_signal_core_aura.png')){const data=readFileSync('/tmp/alpha_signal_core_aura.png');assetReads.push({path:p,bytes:data.length});return r.fulfill({body:data,contentType:'image/png'});}
    if(p.endsWith('moon_static_aura.png')){const data=readFileSync('/tmp/moon_static_aura.png');assetReads.push({path:p,bytes:data.length});return r.fulfill({body:data,contentType:'image/png'});}
    return r.abort();
  }
  const path=decodeURIComponent(p.slice(1))||'index.html';
  if(!resolve(path).startsWith(resolve('.')+'/')||!existsSync(path))return r.fulfill({status:404});
  const data=get(path);
  allReads.push({path,bytes:data.length});
  if(/frontier_command_chamber|\/auras\/|lunarhowl_skin|frostborn_skin|player_identity\/v1\//.test(path))assetReads.push({path,bytes:data.length});
  return r.fulfill({body:data,contentType:MIME[extname(path)]||'application/octet-stream'});
 });
 await page.goto(origin+'/'+(process.env.DEEP||''),{waitUntil:'domcontentloaded'});
 const hub=page.locator('#hubBack');
 await hub.waitFor({state:'visible'});
 const identityMs=await page.evaluate(()=>performance.now());
 const report=()=>page.evaluate(()=>({root:document.body.classList.contains('ah-home-active'),signal:document.querySelector('#ahnSignalLoading')?.dataset.state,stack:[...window.AH_NAV.stack],campaign:!!window.__campaignInited,routeBound:!!window.__ahHomeNavBound,legacyBound:!!window.__ahLegacyHomeNavBound,cover:document.getElementById('hubBack').inert,hero:document.querySelector('[data-lh-hero]')?.getAttribute('src')}));
 if(measure){
   await page.waitForFunction(()=>document.querySelector('[data-lh-stage]')?.dataset.art==='ready');
   const artReadyMs=await page.evaluate(()=>performance.now());
   await page.waitForFunction(()=>StoryDelivery.hubObjectiveState()!=='unknown');
   const objectiveReadyMs=await page.evaluate(()=>performance.now());
   if(measure==='after')await hub.locator('[data-adaptive-signal]:visible').waitFor();
   const signalReadyMs=await page.evaluate(()=>performance.now());
   await page.waitForFunction(()=>!document.querySelector('[data-lh-wallet]')?.textContent.includes('Checking'));
   await page.waitForTimeout(Math.max(0,5500-await page.evaluate(()=>performance.now())));
   if(shots)await page.screenshot({path:shots+'/Comparison-'+measure+'.png'});
   const perf=(await cdp.send('Performance.getMetrics')).metrics;
   console.log('MEASURE',JSON.stringify({heapBytes:perf.find(x=>x.name==='JSHeapUsedSize')?.value,layoutShift:await page.evaluate(()=>window.atmoLayoutShift),measure,width,artReadyMs,objectiveReadyMs,signalReadyMs,observationMs:await page.evaluate(()=>performance.now()),apiRequests:logs.length,worldReads:logs.filter(p=>p.endsWith('/shattered-front')).length,localRequests:allReads.length,localBytes:allReads.reduce((x,y)=>x+y.bytes,0),paths:allReads,imageBytes:allReads.filter(x=>/\.(webp|png|jpg|jpeg|svg)$/i.test(x.path)).reduce((x,y)=>x+y.bytes,0),assetReads}));
   await page.close();continue;
 }
 if(atmosphereOnly){
   await page.waitForFunction(()=>document.querySelector('[data-lh-stage]')?.dataset.art==='ready');
   await page.waitForFunction(()=>!document.querySelector('[data-lh-wallet]').textContent.includes('Checking'));
   if(faction&&!process.env.ATMOSPHERE_CALM)await hub.locator('[data-adaptive-signal]:visible').waitFor();
   if(process.env.ATMOSPHERE_CALM)assert(!await hub.locator('[data-adaptive-signal]').isVisible());
   const frame=hub.locator('.lh-first-view');
   const hero=hub.locator('[data-lh-hero]');
   const original=await hero.getAttribute('src');
   const rect=await hero.boundingBox();
   const firstApi=logs.length,firstReads=allReads.length;
   for(const [label,iso,period] of [['Dawn','2026-12-22T06:00:00Z','dawn'],['Day','2026-12-22T12:00:00Z','day'],['Dusk','2026-12-22T18:00:00Z','dusk'],['Night','2026-12-22T01:00:00Z','night'],['New-Moon','2026-12-09T01:00:00Z','night'],['Full-Moon','2026-12-24T01:00:00Z','night'],['Blood-Moon','2026-12-24T01:00:00Z','night']]){
     await page.clock.setFixedTime(new Date(iso));
     await page.evaluate(({label})=>{
       if(label==='Blood-Moon')LunarWorld.ingest({worldLunarState:{phase:'full_blood_moon',source:'bloodmoon_lunar_foundation',syncStatus:'synchronized',nextTransitionAt:Math.floor(Date.now()/1000)+3600}});
       else dispatchEvent(new Event('ah:lunar-state-changed'));
     },{label});
     await page.waitForFunction(({period,label})=>{const f=document.querySelector('.lh-first-view');return f.dataset.atmosphere===period&&f.dataset.bloodAtmosphere===String(label==='Blood-Moon')},{period,label});
     assert.equal(await hero.getAttribute('src'),original);
     const b=await hero.boundingBox();if(process.env.ATMOSPHERE_CALM||['Dawn','Day','Dusk','Night'].includes(label))assert(Math.abs(b.y-rect.y)<1&&Math.abs(b.height-rect.height)<1,'Hero shifted: '+label);
     if(shots)await page.screenshot({path:shots+'/'+width+'-'+(process.env.ATMOSPHERE_CALM?'Calm-':'')+label+'.png'});
   }
   // Expired server snapshot and reconnect/resume cannot retain special atmosphere.
   await page.clock.setFixedTime(new Date('2026-12-24T03:00:00Z'));
   await page.evaluate(()=>dispatchEvent(new Event('pageshow')));
   await page.waitForFunction(()=>document.querySelector('.lh-first-view').dataset.bloodAtmosphere==='false');
   await page.evaluate(()=>{dispatchEvent(new Event('online'));document.dispatchEvent(new Event('visibilitychange'));});
   console.log('ATMOSPHERE PASS',width,JSON.stringify({periods:7,firstApi,firstReads,afterApi:logs.length,afterReads:allReads.length,hero:original,rect,errors,writes}));
   assert.deepEqual(writes,[]);
   await page.close();continue;
 }
}
}finally{await browser.close();}
