/** Real application entry point and real components; only API/SDK are controlled fixtures.
 * BASELINE=1 runs the cold boot reproduction, not a production player session. */
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
const origin='https://app.alphahusky.win';
const rawAnimated='https://res.cloudinary.com/dnjwvxinh/image/upload/v1767009222/skins/token_supporter.webp';
const staticAnimated=rawAnimated.replace('/image/upload/','/image/upload/pg_1,f_webp,q_auto,c_limit,w_768/');
const startup=process.env.STARTUP;
const measure=process.env.MEASURE,base=process.env.BASELINE==='1',adaptiveCase=process.env.ADAPTIVE_CASE,worldCase=process.env.ADAPTIVE_WORLD_CASE;
const shots=process.env.HERO_SHOTS; if(shots)mkdirSync(shots,{recursive:true});
const fixture=JSON.parse(readFileSync('tools/fixtures/premium-v3/survival-settle.json','utf8'));
const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const cache=new Map();
const storedTactical=JSON.parse(gunzipSync(readFileSync('tools/fixtures/tactical-arena-v1-browser.json.gz')));
const rewardCatalog=JSON.parse(readFileSync('tools/fixtures/reward_catalog_v1.json','utf8'));
// The prior QA checkout was sparse. For fair BEFORE measurements, serve the pinned
// parent blobs for changed public files and the identical assets from this full tree.
const baseRef='2ff16d1';
const priorPaths=new Set(execFileSync('git',['diff','--name-only',baseRef],{encoding:'utf8'}).trim().split('\n'));
const get=p=>{if(!cache.has(p))cache.set(p,process.env.RUNTIME_BASE==='1'&&priorPaths.has(p)?execFileSync('git',['show',baseRef+':'+p],{maxBuffer:16*1024*1024}):readFileSync(p));return cache.get(p)};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
try{
for(const [width,height,client] of (base?[[390,820,'telegram']]:[[320,580,'telegram'],[390,820,'telegram'],[430,920,'telegram'],[1280,800,'browser']]).filter(row=>!process.env.ONLY_WIDTH || row[0]===Number(process.env.ONLY_WIDTH))){
 const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce'});
 page.setDefaultTimeout(9000);
 const logs=[], writes=[], errors=[];
 let mode=['failure','profile-failure'].includes(startup)?'error':process.env.COLD||'ready', skin='default', player=41;
 let activeMission=true,missionFailure=false,foundationFailure=false,walletFailure=false,walletDelay=0,ctaDelay=0,missionDelay=0,frontMode='one',frontDelay=0;
 let faction='rogue_byte',tag='test_signal',tagName=width===320?'A very long earned identity tag from the Pack':'Signal Keeper';
 let aura=process.env.V2_POLISH?{key:'prime_signal_core',auraKey:'prime_signal_core',label:'Prime Signal Core',owned:true,active:true,rarity:'legendary',sourceText:'Unlocked by the Alpha Prime Vault Pack.'}:{key:'alpha_signal_core',label:'Alpha Signal Core'},wallet=true,holder=true;
 const parity=process.env.PARITY==='1';
 let frame=parity?'tops_fracture_vanguard_frame':'';
 const frameUrl='/assets/tactical-honors/v2/512px/tops_fracture_vanguard_frame.webp';
 const support=()=>({token:{linked:wallet,verifiedLinked:wallet,enabled:true,configured:true,howlKnown:holder,checkedAt:holder?Math.floor(Date.now()/1000):0,tier:holder?1:0,requiresRefresh:false,walletDisplay:wallet?'TEST…WALLET':''},stars:{},combined:{}});
 const signalCase=process.env.PARITY_SIGNALS==='1', extraCase=process.env.PARITY_EXTRA==='1', serviceCase=process.env.PARITY_SERVICES==='1'||extraCase;
 let consumables=signalCase?[{key:'fixture_xp_signal',label:'Fixture XP Signal',effectLabel:'+10% EXP',remainingUses:2,cancellable:true}]:[];
 if(width===430){aura={key:'moon_static_aura',label:'Moon Static'};faction='echo_wardens';}
 if(width===1280){aura=null;tag='';tagName='';wallet=false;faction=null;}
 if(signalCase&&aura)aura={...aura,expiresInSec:7380};
 if(process.env.FACTION_OVERRIDE)faction=process.env.FACTION_OVERRIDE==='unbound'?null:process.env.FACTION_OVERRIDE;
 const name=()=>width===320?'Hero With A Long Callsign '+player:'Hero '+player;
 const assetReads=[],allReads=[],started=Date.now();

 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.text().includes('[AH_NAV]'))console.log(m.text());});
 await page.addInitScript(({client})=>{
  if(client==='telegram')window.Telegram={WebApp:{isFullscreen:true,safeAreaInset:{top:34,bottom:24,left:5,right:5},contentSafeAreaInset:{top:72,bottom:20,left:8,right:8},initData:'fixture-A-signed-payload-long-enough',initDataUnsafe:{user:{id:41}},ready(){},expand(){},onEvent(){},offEvent(){},BackButton:{show(){},hide(){},onClick(fn){window.nativeBack=fn}},sendData(data){(window.qaBotActions ||= []).push(JSON.parse(data));}}};
  else sessionStorage.setItem('ah.browser.guest.v1',JSON.stringify({token:'guest-A',expiresAt:Date.now()+3600000,authMode:'guest'}));
 },{client});
 await page.route('**/*',async r=>{
  const req=r.request(),u=new URL(req.url()),p=u.pathname;
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST,OPTIONS'};
  const reply=(json,status=200)=>r.fulfill({json,status,headers});
  if(u.hostname==='api.alphahusky.win'){
    if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
    logs.push(p);
    if(p==='/webapp/profile'){if(startup?.startsWith('profile-')){await new Promise(r=>setTimeout(r,2400));if(mode==='error')return r.abort('internetdisconnected');}return reply({ok:true,profile:{id:player,playerId:process.env.V2_POLISH?'AH-'+'A'.repeat(32):undefined,nickname:name(),level:11,faction,activeTag:tag,displayTag:tagName,activeTitle:tag?'test_title':'',displayTitle:tag?'Pack Vanguard':'',activeAura:aura,weeklyAura:null,activeBuffs:consumables,buffsLine:consumables.length?'Fixture XP Signal':'',howlSignal:{active:false},frameKey:frame,frameUrl:frame?frameUrl:null,skin:process.env.FULL_SKIN?{key:'token_supporter',img:rawAnimated}:skin==='default'?null:{key:'frostborn',img:'/assets/skins/frostborn_skin.webp'}}});}
    if(serviceCase&&p==='/webapp/updates/state')return reply({ok:true,data:{hasNew:false,items:[{id:'fixture-release',title:'Fixture update',summary:'Controlled read-only release note'}]}});
    if(serviceCase&&p==='/webapp/pack-comms/state')return reply({ok:true,enabled:true,sendEnabled:false,fullChatUrl:'https://t.me/Alpha_Husky_ct',pollAfterSec:60,messages:[{id:'fixture-message',text:'Controlled Pack message',source:'telegram',authorName:'Fixture member',createdAt:Math.floor(Date.now()/1000)}]});
    if(serviceCase&&p==='/webapp/referrals/state')return reply({ok:true,data:{linkApp:'https://app.alphahusky.win/?ref=fixture',linkBot:'https://t.me/Alpha_husky_bot?start=fixture',stats:{qualified:0,dailyCap:5},tiers:[{key:'fixture-tier',name:'Fixture badge',kind:'badge',need:1}],nextTier:{key:'fixture-tier',name:'Fixture badge',kind:'badge',need:1,left:1}}});
    if(serviceCase&&p==='/webapp/howlboard/state')return reply({ok:true,data:{sort:'signal_power',rows:[],caption:'Controlled confirmed Pack standing'}});
    if(signalCase&&p==='/webapp/live-events')return reply({eventKey:'pack_surge',active:true,title:'Pack Surge',rewardType:'xp',bonusPercent:10,endsAt:Math.floor(Date.now()/1000)+120,serverNow:Math.floor(Date.now()/1000)});
    if(signalCase&&p==='/webapp/buffs/cancel'){const body=req.postDataJSON();assert.equal(body.key,'fixture_xp_signal');assert.match(body.run_id,/^buff_cancel:fixture_xp_signal:/);writes.push(p);consumables=[];return reply({ok:true,activeBuffs:[],buffsLine:''});}
    if(p==='/webapp/state'){if(startup?.startsWith('profile-'))await new Promise(r=>setTimeout(r,2000));return reply({ok:true,regionsUnlocked:['chain'],profile:{faction},keyFragments:0,sigils:{}});}
    if(p==='/webapp/tutorial/state')return reply({ok:true,data:{exists:false,started:false,finished:true,completed_steps:[],optional_skips:[],first_signal:adaptiveCase==='onboarding'?{eligible:true,state:'MISSION_STARTED',status:'RUNNING',remainingSec:90}:{eligible:false,state:'COMPLETED'}}});
    if(p==='/webapp/campaign/state')return reply({ok:true,show:false,eligible:false,reason:'fixture'});
    if(p==='/webapp/cta/state'){
      if(ctaDelay)await new Promise(r=>setTimeout(r,ctaDelay));
      if(startup){await new Promise(r=>setTimeout(r,1800));if(mode==='error')return r.abort('internetdisconnected');}
      if(process.env.CLOSURE_DELAY) await new Promise(r=>setTimeout(r,3000));
      else if(process.env.SLOW) await new Promise(r=>setTimeout(r,1800));
      if(mode==='offline')return r.abort('internetdisconnected');
      if(mode==='auth')return reply({ok:false,reason:'UNAUTHORIZED'},401);
      if(mode==='invalid')return reply({ok:true,data:{}});
      return reply({ok:true,data:{primary:mode==='none'?null:{kind:adaptiveCase==='onboarding'?'first_mission':adaptiveCase==='resume'?'contracts_claim_ready':adaptiveCase==='lunar'?'bloodmoon_live':'mission_ready',title:adaptiveCase==='onboarding'?'First mission':adaptiveCase==='lunar'?'Blood Moon Tower':'Mission ready',subtitle:'Review the route',target:{type:adaptiveCase==='lunar'?'bloodmoon':'missions'}},highlights:[],serverTs:Math.floor(Date.now()/1000)}});
    }
    if(p==='/webapp/missions/state'){if(missionDelay)await new Promise(r=>setTimeout(r,missionDelay));if(missionFailure)return reply({ok:false},503);return reply({ok:true,data:{firstSignal:{eligible:false,state:'COMPLETED'},offers:[],active:activeMission?{id:'deep-static-vault',title:'Deep Static Vault',status:'RUNNING',started_ts:Math.floor(Date.now()/1000)-60,duration_sec:3600,ends_ts:Math.floor(Date.now()/1000)+3540}:null}});}
    if(extraCase&&p==='/webapp/tactical-foundation/state')return reply(storedTactical.find(x=>x.path===p).result);
    if(extraCase&&p.startsWith('/webapp/tactical-arena/')&&p.endsWith('/state'))return reply(storedTactical.find(x=>x.path===p).result);
    if(extraCase&&p==='/webapp/reward-catalog/state')return reply({ok:true,catalog:rewardCatalog,availability:{lastHowlMode:false,lastHowlRewards:false}});
    if(extraCase&&p==='/webapp/world-exploration/frontier/state')return reply({ok:true,enabled:true});
    if(extraCase&&p==='/webapp/slots/state')return reply({ok:true,canRecover:false,segments:[]});
    if(extraCase&&p==='/webapp/pet-arena/state')return reply({ok:true,pets:[{id:'ash',name:'Ash',species:'husky_alpha',archetype:'feral',level:10,icon:'/images/pet_progression/v1/husky_alpha.webp'}],selectedPetId:'ash',equippedPetId:'ash',resources:{runeDust:7,moonstoneOrb:2},queue:null,lastBattle:null,freeLeft:2,rank:{name:'Scout',points:11,wins:2,losses:3},passives:[]});
    if(p==='/webapp/tactical-foundation/state'&&startup==='impact-delay'){const f=structuredClone(fixture);f.data.fieldOps.board.nextRotationAt=Math.floor(Date.now()/1000)+3600;return reply(f);}
    if(p==='/webapp/tactical-foundation/state'&&foundationFailure)return reply({ok:false},503);
    if(p==='/webapp/tactical-foundation/state')return reply((mode==='none'||process.env.OBJECTIVE)?{ok:true,data:{foundationStage:'UNAVAILABLE',operations:{}}}:adaptiveCase==='resume'?{...fixture,data:{...fixture.data,activeRunId:'fixture-saved-run'}}:adaptiveCase==='lunar'?{...fixture,data:{...fixture.data,operations:{}}}:fixture);
    if(p==='/webapp/faction/hq/state')return reply({ok:true,data:{faction:'rogue_byte',level:2,treasury:{bones:40,scrap:12},membersCount:1,nextUpgradeCost:{bones:300,scrap:100},myContribution:{hqDonationCount:0},snapshot:{},social:{}}});
    if(p==='/webapp/tactical-foundation/shattered-front'){
      if(frontDelay)await new Promise(r=>setTimeout(r,frontDelay));if(frontMode==='fail')return reply({ok:false},503);
      const now=Math.floor(Date.now()/1000),tick=Math.floor(now/172800);
      const v={schema:'shattered-front.v1',available:adaptiveCase!=='lunar',dominantFaction:null,nextResolutionAt:(tick+1)*172800,sectors:['signal_recovery','defense_line','recon_outpost','supply_approach'].map((sector,i)=>({sector,state:i===0?'active':'neutral',owner:null,influence:i===0&&faction?{[faction]:1}:{},fieldRotationAvailable:i<2,missionId:['field-relay-recovery','field-relay-hold','field-relay-intercept','field-rearguard'][i],personalObjectiveComplete:false}))};
      if(frontMode==='pending'){v.syncPending=true;v.sectors[0].influence={};v.sectors[0].state='neutral';}
      if(frontMode==='two'){v.sectors[0].influence={rogue_byte:2};}
      if(frontMode==='resolved'){v.nextResolutionAt=(tick+2)*172800;v.sectors[0].owner='rogue_byte';v.sectors[0].state='controlled';v.sectors[0].influence={};}
      if(frontMode==='absent'){v.available=false;}
      if(startup==='impact-delay')v.myContribution={window:tick,limit:1,used:false,sector:null,recordedFaction:null};
      if(worldCase==='personal'||worldCase==='legacy'){
        v.legacy={schema:'faction-legacy.v1',available:true,firstWindow:tick-2,sealedThrough:tick-1,myFootprint:null,chronicle:[]};
        if(worldCase==='personal'){v.legacy.myFootprint={schema:'shattered-personal.v1',id:'shattered-personal.v1/'+('a'.repeat(64)),sector:'signal_recovery',settledAt:now,recordedFaction:faction,personalObjectiveComplete:true,factionContributionRecorded:true,contributionWindow:tick};}
        if(worldCase==='legacy'){v.legacy.chronicle=[{schema:'faction-legacy.v1',id:'faction-legacy.v1/'+(tick-1)+'/signal_recovery',window:tick-1,sector:'signal_recovery',resolvedAt:tick*172800,rule:'shattered-front.v1/threshold2-cap2-grace1',outcome:'captured',owner:faction,previousOwner:null,displacedFaction:null}];}
      }return reply(v);
    }
    if(p==='/mobile/profile/state')return reply({gameUserId:String(player),profileStatus:'alpha_account_readonly'});
    if(p==='/webapp/player/profile')return reply({ok:true,player:{uid:String(player),name:name(),level:11,faction,frame:frame?{url:frameUrl}:null,activeAura:aura,displayTag:tagName,displayTitle:'Pack Vanguard',fieldRecord:{marks:[]},social:{can_howl:true}}});
    if(p==='/webapp/skins')return reply({ok:true,skins:[{key:'default',name:'Howler',url:'/assets/skins/lunarhowl_skin.webp'},{key:'frostborn',name:'Frostborn',url:'/assets/skins/frostborn_skin.webp'}],owned:['default','frostborn'],equipped:{skin}});
    if(p==='/webapp/skins/equip'){writes.push(p);skin='frostborn';return reply({ok:true,equipped:{skin}});}
    if(p==='/webapp/mailbox/state')return reply({ok:true,data:{messages:[],unread:0}});
    if(p==='/webapp/field-mailbox/state')return reply({ok:true,reports:[],unread:player===41?2:0});
    if(p==='/webapp/inventory/state')return reply({ok:true,slots:[],equippedBySlot:{},bones:40,scrap:8,rune_dust:0});
    if(p==='/webapp/equipped/state')return reply({ok:true,data:{slots:[],stats:{level:11},sets:[]}});
    if(parity&&p==='/webapp/stats/state')return reply({ok:true,data:{level:11,hp:{current:90,max:100},xp:{current_in_level:20,needed_for_next_level:100},totals:{strength:6,agility:5,defense:5,vitality:8,intelligence:3,luck:2},base:{strength:6,agility:5,defense:5,vitality:8,intelligence:3,luck:2},gear:{},petStats:{},sets:[],pet:{name:'None'},statTraining:{enabled:false}}});
    if(parity&&p==='/webapp/mystats/state')return reply({ok:true,data:{unspentPoints:0}});
    if(p==='/webapp/shop/state')return reply({ok:true,data:{items:[],resources:{bones:40,scrap:8,rune_dust:0},refreshAt:Math.floor(Date.now()/1000)+3600,refreshInSec:3600}});

    if(p==='/webapp/supporter/state'){const captured=support();if(walletDelay)await new Promise(r=>setTimeout(r,walletDelay));if(walletFailure)return reply({ok:false},503);if(startup){await new Promise(r=>setTimeout(r,2200));if(mode==='error')return r.abort('internetdisconnected');}return reply({ok:true,support:captured});}
    if(parity&&p==='/webapp/supporter/nonce')return reply({ok:true,message:'QA-only ownership signature fixture'});
    if(parity&&p==='/webapp/supporter/link'){writes.push(p);wallet=true;return reply({ok:true,support:support()});}
    if(parity&&p==='/webapp/supporter/refresh'){writes.push(p);holder=true;return reply({ok:true,support:support()});}
    if(parity&&p==='/webapp/supporter/unlink'){writes.push(p);wallet=false;holder=false;return reply({ok:true,support:support()});}
    if(parity&&p==='/webapp/frames')return reply({ok:true,frames:[{key:'default',name:'Default'},{key:'tops_fracture_vanguard_frame',name:'Fracture Vanguard',frame_url:frameUrl}],owned:['default','tops_fracture_vanguard_frame'],equipped:{frame:frame||'default'}});
    if(parity&&p==='/webapp/frames/equip'){writes.push(p);frame=(req.postDataJSON()?.frame==='default'?'':'tops_fracture_vanguard_frame');return reply({ok:true});}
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
 if(startup)await page.addInitScript(()=>{
 window.__startupSamples=[];
 if(location.hostname==="app.alphahusky.win"){const original=window.fetch;window.__startupFetchLog=[];window.fetch=function(...args){if(String(args[0]).includes("/webapp/cta/state"))window.__startupFetchLog.push({t:performance.now(),stack:new Error().stack});return original.apply(window,args);};}
 function sample(){const hub=document.getElementById('hubBack'),w=document.querySelector('[data-lh-wallet]'),s=document.querySelector('#ahnSignalLoading');if(hub?.dataset.open==='1'&&w&&s){const stage=hub.querySelector('.lh-hero-stage');const key=JSON.stringify({wallet:w.textContent,state:s.dataset.state,hero:stage?.getBoundingClientRect().height});if(window.__startupSamples.at(-1)?.key!==key)window.__startupSamples.push({key,t:performance.now()});}}
 const start=()=>{const o=new MutationObserver(sample);o.observe(document.documentElement,{subtree:true,childList:true,attributes:true,characterData:true});sample();};if(document.documentElement)start();else document.addEventListener('DOMContentLoaded',start,{once:true});
 });
 await page.goto(origin+'/'+(process.env.DEEP||''),{waitUntil:'domcontentloaded'});
 const hub=page.locator('#hubBack');
 if(startup?.startsWith('profile-')){
   const boot=page.locator('.ah-boot-screen');await boot.waitFor({state:'visible'});
   assert.match(await page.locator('#ahBootStatus').textContent(),/Connecting your character/);
   assert(!await page.locator('#ahBootRetry').isVisible());
   assert(!await hub.isVisible());
   assert.equal(await page.evaluate(()=>AHPlayerIdentity.currentRecord()),null);
   if(startup==='profile-failure'){
     await page.locator('#ahBootRetry').waitFor({state:'visible',timeout:15000});
     assert(!await hub.isVisible());assert.equal(await page.evaluate(()=>AHPlayerIdentity.currentRecord()),null);
     mode='ready';await page.locator('#ahBootRetry').click();
   }
   console.log('PLAYER BOOT PENDING / NO UNCONFIRMED IDENTITY PASS',startup);
 }
 await hub.waitFor({state:'visible'});
 {
   const baseline=process.env.RUNTIME_BASE==='1';
   await page.waitForFunction(()=>StoryDelivery.hubObjectiveState()!=='unknown'&&Support.getWalletIdentity().status==='connected'&&document.querySelector('[data-adaptive-signal]')?.dataset.kind==='resume',{},{timeout:25000});
   const snap=()=>page.evaluate(()=>({wallet:document.querySelector('[data-lh-wallet]').textContent,howl:document.querySelector('[data-lh-howl]').hidden?'hidden':document.querySelector('[data-lh-howl]').textContent,signal:document.querySelector('[data-adaptive-signal]').dataset.kind,hidden:document.querySelector('[data-adaptive-signal]').hidden,title:document.querySelector('[data-aws-title]').textContent}));
   console.log('INITIAL',JSON.stringify(await snap()));
   assert.match((await snap()).title,/Deep Static Vault/);
   walletDelay=1200;ctaDelay=1200;
   await page.evaluate(()=>{window._realNow=Date.now;Date.now=()=>window._realNow()+31000;window.walletJob=Support.refreshIdentity();window.returnJob=StoryDelivery.refreshReturn();});
   await page.waitForTimeout(300);
   await page.evaluate(()=>{StoryDelivery.refreshHub('fixture_background_poll');window.dispatchEvent(new Event('ah:profile-updated'));});
   await page.waitForTimeout(120);
   const during=await snap();console.log('DURING_DELAYED_REFRESH',JSON.stringify(during));
   if(!baseline){assert.match(during.wallet,/Wallet · Linked/);assert.equal(during.howl,'HOWL verified');assert.equal(during.signal,'resume');assert.equal(during.hidden,false);}
   else assert(/Last linked/.test(during.wallet)||during.hidden,'baseline must reproduce at least one observed instability');
   await page.evaluate(async()=>{await Promise.all([window.walletJob,window.returnJob]);Date.now=window._realNow;});walletDelay=0;ctaDelay=0;
   if(baseline){console.log('BASELINE_REPRODUCED');await page.close();continue;}
   await page.waitForFunction(()=>document.querySelector('[data-adaptive-signal]').dataset.kind==='resume');
   await page.evaluate(()=>{window.routeDebug=[];const r=StoryDelivery.openAdaptiveResume;StoryDelivery.openAdaptiveResume=async (...a)=>{routeDebug.push(['resume',a[0],a[1]?.()]);const result=await r(...a);routeDebug.push(['result',result,StoryDelivery.hubObjectiveIssue(),StoryDelivery.hubAdaptiveContext()]);return result;};const o=CTA.openTarget;CTA.openTarget=async (...a)=>{routeDebug.push(['openTarget',a[0]]);return o(...a);};});
   await hub.locator('[data-adaptive-signal] button').click();
   await page.locator('#missionsBack').waitFor({state:'visible',timeout:10000}).catch(async e=>{console.log('ROUTE_DEBUG',JSON.stringify(await page.evaluate(()=>({debug:routeDebug,inputs:StoryDelivery.gatherInputs(),context:StoryDelivery.hubAdaptiveContext(),stack:AH_NAV.stack,hero:document.querySelector('#hubBack').dataset.homeView,inert:document.querySelector('#hubBack').inert,issue:StoryDelivery.hubObjectiveIssue()}))));throw e;});
   await page.evaluate(()=>window.nativeBack?.());
   await page.locator('#missionsBack').waitFor({state:'hidden'});
   await hub.waitFor({state:'visible'});
   await page.waitForFunction(()=>document.querySelector('[data-adaptive-signal]').dataset.kind==='resume');
   console.log('SAVED_OPERATION_RESUME_AND_BACK_PASS');
   // Reuse actual CTA polling entry; simultaneous reads and resume events cannot
   // turn a still-active mission into a hidden card.
   await page.evaluate(()=>{window.dispatchEvent(new Event('pageshow'));document.dispatchEvent(new Event('visibilitychange'));});
   for(let i=0;i<3;i++){await page.evaluate(()=>CTA.refresh({strict:true}));await page.waitForTimeout(150);assert.equal((await snap()).signal,'resume');}
   console.log('REPEATED_POLL_AND_RESUME_PASS');
   // Real failure preserves last confirmed linkage and operation. Re-read after genuine changes.
   walletFailure=true;foundationFailure=true;missionFailure=true;
   await page.evaluate(async()=>{const now=Date.now;Date.now=()=>now()+62000;try{await Support.refreshIdentity();await StoryDelivery.refreshReturn();}finally{Date.now=now;}});
   await page.waitForTimeout(350);
   const failed=await snap();console.log('TRANSIENT_FAILURE',JSON.stringify(failed));
   assert.match(failed.wallet,/Last linked/);assert.equal(failed.howl,'HOWL last verified');assert.equal(failed.signal,'resume');assert.equal(failed.hidden,false);
   walletFailure=false;foundationFailure=false;missionFailure=false;wallet=false;holder=false;activeMission=false;
   await page.evaluate(async()=>{const now=Date.now;Date.now=()=>now()+93000;try{await Support.refreshIdentity();await StoryDelivery.refreshReturn();}finally{Date.now=now;}});
   await page.waitForFunction(()=>document.querySelector('[data-adaptive-signal]').dataset.kind!=='resume'&&Support.getWalletIdentity().status==='disconnected');
   console.log('CONFIRMED_ABSENCE',JSON.stringify(await snap()));
   assert.equal((await snap()).howl,'hidden');
   // Actual map UI through real host. Refresh with partial and failed responses, then real threshold and rollover.
   await page.evaluate(()=>HomeNav.openMap());await page.locator('#mapBack').waitFor({state:'visible'});
   const frameLoc=page.frameLocator('#mapBack iframe');await frameLoc.locator('[data-region="locked_horizons"]').first().waitFor({state:'attached'});
   const f=page.frames().find(x=>x.url().includes('/world-map-v3/24v-rc1/'));assert(f);
   const enter=f.locator('.world-label[data-region="locked_horizons"]');
   if(await enter.count())await enter.first().click();else await f.locator('[data-region="locked_horizons"]').filter({hasText:/Shattered Front/}).first().click();
   await f.waitForFunction(()=>window.__livingQA?.nativeInteraction?.enabled&&__livingQA.region==='locked_horizons',{},{timeout:30000});
   const read=()=>f.locator('#pins .pin[data-id="signal_recovery"]').innerText();
   const refresh=()=>f.evaluate(()=>window.frameElement.frontierHost.refreshFrontier());
   assert.match(await read(),/RB\s+1\/2/);
   frontMode='pending';await refresh();assert.match(await read(),/RB\s+1\/2/);
   frontMode='fail';await refresh();assert.match(await read(),/RB\s+1\/2/);
   frontMode='two';await refresh();assert.match(await read(),/RB\s+2\/2/);assert.equal(await f.locator('#pins .pin[data-id="signal_recovery"]').getAttribute('data-owner'),'');
   frontMode='resolved';await refresh();assert.match(await read(),/Held\s+RB/);assert.equal(await f.locator('#pins .pin[data-id="signal_recovery"]').getAttribute('data-owner'),'rogue_byte');
   await page.evaluate(()=>closeMapCanonical());await hub.waitFor({state:'visible'});
   console.log('MAP_PENDING_FAILURE_RECOVERY_THRESHOLD_ROLLOVER_PASS');
   // Late account A response must not rehydrate B's wallet or mission.
   wallet=true;holder=true;activeMission=true;frontMode='one';
   await page.evaluate(async()=>{const now=Date.now;Date.now=()=>now()+124000;try{await Support.refreshIdentity();await StoryDelivery.refreshReturn();}finally{Date.now=now;}});
   await page.waitForFunction(()=>Support.getWalletIdentity().status==='connected'&&document.querySelector('[data-adaptive-signal]').dataset.kind==='resume');
   walletDelay=1000;const readsBefore=logs.filter(p=>p==='/webapp/supporter/state').length;
   await page.evaluate(()=>{window._timeBeforeSwitch=Date.now;Date.now=()=>window._timeBeforeSwitch()+155000;window.lateWallet=Support.refreshIdentity();});
   await page.waitForTimeout(150);assert(logs.filter(p=>p==='/webapp/supporter/state').length>readsBefore);
   wallet=false;holder=false;activeMission=false;faction=null;player=42;walletDelay=0;
   await page.evaluate(()=>{Telegram.WebApp.initData='fixture-B-signed-payload-long-enough';Telegram.WebApp.initDataUnsafe.user.id=42;window.dispatchEvent(new Event('ah:session-state-changed'));window.dispatchEvent(new Event('pageshow'));});
   await page.waitForFunction(()=>document.querySelector('[data-ah4-name]')?.textContent==='Hero 42',{},{timeout:25000});
   await page.evaluate(async()=>{await window.lateWallet;await Support.refreshIdentity();await StoryDelivery.refreshReturn();Date.now=window._timeBeforeSwitch;});
   await page.waitForFunction(()=>Support.getWalletIdentity().status==='disconnected'&&document.querySelector('[data-adaptive-signal]').dataset.kind!=='resume');
   assert.equal((await snap()).howl,'hidden');console.log('LATE_OLD_ACCOUNT_RESPONSE_REJECTED_PASS');
   assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);console.log('RUNTIME ACTUAL UI PASS',width);await page.close();continue;
 }
}
}finally{await browser.close();}
