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
const measure=process.env.MEASURE,base=process.env.BASELINE==='1',adaptiveCase=process.env.ADAPTIVE_CASE,worldCase=process.env.ADAPTIVE_WORLD_CASE;
const impactCase=process.env.IMPACT_OBJECTIVE;
const eligibilityCase=process.env.ELIGIBILITY, eligibilityBefore=process.env.ELIGIBILITY_BEFORE==='1';
const shots=process.env.HERO_SHOTS; if(shots)mkdirSync(shots,{recursive:true});
const fixture=JSON.parse(readFileSync('tools/fixtures/premium-v3/survival-settle.json','utf8'));
const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const cache=new Map();
const storedTactical=JSON.parse(gunzipSync(readFileSync('tools/fixtures/tactical-arena-v1-browser.json.gz')));
const rewardCatalog=JSON.parse(readFileSync('tools/fixtures/reward_catalog_v1.json','utf8'));
// The prior QA checkout was sparse. For fair BEFORE measurements, serve the pinned
// parent blobs for changed public files and the identical assets from this full tree.
const priorPaths=new Set(['index.html','css/hub_premium.css','js/hub_premium.js','js/story_delivery.js']);
const get=p=>{if(!cache.has(p))cache.set(p,eligibilityBefore&&['index.html','js/cta.js','js/story_delivery.js','js/hub_premium.js'].includes(p)?execFileSync('git',['show','80c957d:'+p],{maxBuffer:16*1024*1024}):measure==='before'&&priorPaths.has(p)?execFileSync('git',['show','8538400:'+p],{maxBuffer:16*1024*1024}):readFileSync(p));return cache.get(p)};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
try{
for(const [width,height,client] of (base?[[390,820,'telegram']]:[[320,580,'telegram'],[390,820,'telegram'],[430,920,'telegram'],[1280,800,'browser']]).filter(row=>!process.env.ONLY_WIDTH || row[0]===Number(process.env.ONLY_WIDTH))){
 const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce'});
 page.setDefaultTimeout(9000);
 const logs=[], writes=[], errors=[];
 let mode=impactCase==='front-error'?'front-error':impactCase==='front-slow'?'front-slow':process.env.COLD||'ready', skin='default', player=41;
 let faction='rogue_byte',tag='test_signal',tagName=width===320?'A very long earned identity tag from the Pack':'Signal Keeper';
 let aura={key:'alpha_signal_core',label:'Alpha Signal Core'},wallet=true,holder=width===430;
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
 await page.addInitScript(({client,eligibilityCase})=>{
  if(eligibilityCase){localStorage.setItem('ah.sd.markHandoffConsumed.v1','red_static');localStorage.setItem('ah.sd.tacticalDiscovery.v1','consumed');}
  if(client==='telegram')window.Telegram={WebApp:{isFullscreen:true,safeAreaInset:{top:34,bottom:24,left:5,right:5},contentSafeAreaInset:{top:72,bottom:20,left:8,right:8},initData:'fixture-A',initDataUnsafe:{user:{id:41}},ready(){},expand(){},onEvent(){},offEvent(){},BackButton:{show(){},hide(){},onClick(fn){window.nativeBack=fn}},sendData(data){(window.qaBotActions ||= []).push(JSON.parse(data));}}};
  else sessionStorage.setItem('ah.browser.guest.v1',JSON.stringify({token:'guest-A',expiresAt:Date.now()+3600000,authMode:'guest'}));
 },{client,eligibilityCase});
 await page.route('**/*',async r=>{
  const req=r.request(),u=new URL(req.url()),p=u.pathname;
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST,OPTIONS'};
  const reply=(json,status=200)=>r.fulfill({json,status,headers});
  if(u.hostname==='api.alphahusky.win'){
    if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
    logs.push(p);
    if(p==='/webapp/profile')return reply({ok:true,profile:{id:player,nickname:name(),level:11,faction,activeTag:tag,displayTag:tagName,activeTitle:tag?'test_title':'',displayTitle:tag?'Pack Vanguard':'',activeAura:aura,weeklyAura:null,activeBuffs:consumables,buffsLine:consumables.length?'Fixture XP Signal':'',howlSignal:{active:false},frameKey:frame,frameUrl:frame?frameUrl:null,skin:process.env.FULL_SKIN?{key:'token_supporter',img:rawAnimated}:skin==='default'?null:{key:'frostborn',img:'/assets/skins/frostborn_skin.webp'}}});
    if(serviceCase&&p==='/webapp/updates/state')return reply({ok:true,data:{hasNew:false,items:[{id:'fixture-release',title:'Fixture update',summary:'Controlled read-only release note'}]}});
    if(serviceCase&&p==='/webapp/pack-comms/state')return reply({ok:true,enabled:true,sendEnabled:false,fullChatUrl:'https://t.me/Alpha_Husky_ct',pollAfterSec:60,messages:[{id:'fixture-message',text:'Controlled Pack message',source:'telegram',authorName:'Fixture member',createdAt:Math.floor(Date.now()/1000)}]});
    if(serviceCase&&p==='/webapp/referrals/state')return reply({ok:true,data:{linkApp:'https://app.alphahusky.win/?ref=fixture',linkBot:'https://t.me/Alpha_husky_bot?start=fixture',stats:{qualified:0,dailyCap:5},tiers:[{key:'fixture-tier',name:'Fixture badge',kind:'badge',need:1}],nextTier:{key:'fixture-tier',name:'Fixture badge',kind:'badge',need:1,left:1}}});
    if(serviceCase&&p==='/webapp/howlboard/state')return reply({ok:true,data:{sort:'signal_power',rows:[],caption:'Controlled confirmed Pack standing'}});
    if(signalCase&&p==='/webapp/live-events')return reply({eventKey:'pack_surge',active:true,title:'Pack Surge',rewardType:'xp',bonusPercent:10,endsAt:Math.floor(Date.now()/1000)+120,serverNow:Math.floor(Date.now()/1000)});
    if(signalCase&&p==='/webapp/buffs/cancel'){const body=req.postDataJSON();assert.equal(body.key,'fixture_xp_signal');assert.match(body.run_id,/^buff_cancel:fixture_xp_signal:/);writes.push(p);consumables=[];return reply({ok:true,activeBuffs:[],buffsLine:''});}
    if(p==='/webapp/state')return reply({ok:true,regionsUnlocked:['chain'],profile:{faction},keyFragments:0,sigils:{}});
    if(p==='/webapp/tutorial/state')return reply({ok:true,data:{exists:false,started:false,finished:true,completed_steps:[],optional_skips:[],first_signal:adaptiveCase==='onboarding'?{eligible:true,state:'MISSION_STARTED',status:'RUNNING',remainingSec:90}:{eligible:false,state:'COMPLETED'}}});
    if(p==='/webapp/campaign/state')return reply((process.env.RED_STATIC||eligibilityCase)?{ok:true,show:true,eligible:true,campaign:{playerDirective:'red_static',markLeft:true,introSeen:true,status:'confirmed'}}:{ok:true,show:false,eligible:false,reason:'fixture'});
    if(process.env.RED_STATIC&&p==='/webapp/bloodmoon/state')return reply(process.env.BLOOD_FAIL?{ok:false,reason:'fixture_network'}:{ok:true,data:{status:'INACTIVE',myFaction:'rb',myContribution:{claimableRewards:[]}}});
    if(p==='/webapp/cta/state'){
      if(impactCase==='mission')return reply({ok:true,data:{primary:{kind:'mission_ready',title:'Signal ready',subtitle:'Resolve your mission',target:{type:'missions'}},highlights:[]}});
      if(impactCase)return reply({ok:true,data:{primary:{kind:'bloodmoon_live',title:'Blood-Moon is live',subtitle:'Wave 1',target:{type:'bloodmoon'}},highlights:[]}});
      if(process.env.CLOSURE_DELAY) await new Promise(r=>setTimeout(r,3000));
      else if(process.env.SLOW) await new Promise(r=>setTimeout(r,1800));
      if(mode==='timeout')await new Promise(r=>setTimeout(r,9000));
      if(mode==='offline')return r.abort('internetdisconnected');
      if(mode==='auth')return reply({ok:false,reason:'UNAUTHORIZED'},401);
      if(mode==='invalid')return reply({ok:true,data:{}});
      if(eligibilityCase&&eligibilityCase!=='cleared')return reply({ok:true,data:{primary:{kind:'bloodmoon_live',title:'Blood-Moon is live',subtitle:'Wave 1',target:{type:'bloodmoon'}},highlights:[]}});
      return reply({ok:true,data:{primary:mode==='none'?null:{kind:adaptiveCase==='onboarding'?'first_mission':adaptiveCase==='resume'?'contracts_claim_ready':adaptiveCase==='lunar'?'bloodmoon_live':'mission_ready',title:adaptiveCase==='onboarding'?'First mission':adaptiveCase==='lunar'?'Blood Moon Tower':'Mission ready',subtitle:'Review the route',target:{type:adaptiveCase==='lunar'?'bloodmoon':'missions'}},highlights:[],serverTs:Math.floor(Date.now()/1000)}});
    }
    if(p==='/webapp/missions/state')return reply({ok:true,data:{firstSignal:adaptiveCase==='onboarding'?{eligible:true,state:'MISSION_STARTED',status:'RUNNING',remainingSec:90}:{eligible:false,state:'COMPLETED'},offers:[],active:null}});
    if(extraCase&&p==='/webapp/tactical-foundation/state')return reply(storedTactical.find(x=>x.path===p).result);
    if(extraCase&&p.startsWith('/webapp/tactical-arena/')&&p.endsWith('/state'))return reply(storedTactical.find(x=>x.path===p).result);
    if(extraCase&&p==='/webapp/reward-catalog/state')return reply({ok:true,catalog:rewardCatalog,availability:{lastHowlMode:false,lastHowlRewards:false}});
    if(extraCase&&p==='/webapp/world-exploration/frontier/state')return reply({ok:true,enabled:true});
    if(extraCase&&p==='/webapp/slots/state')return reply({ok:true,canRecover:false,segments:[]});
    if(extraCase&&p==='/webapp/pet-arena/state')return reply({ok:true,pets:[{id:'ash',name:'Ash',species:'husky_alpha',archetype:'feral',level:10,icon:'/images/pet_progression/v1/husky_alpha.webp'}],selectedPetId:'ash',equippedPetId:'ash',resources:{runeDust:7,moonstoneOrb:2},queue:null,lastBattle:null,freeLeft:2,rank:{name:'Scout',points:11,wins:2,losses:3},passives:[]});
    if(impactCase&&p==='/webapp/tactical-foundation/state'){
      const f=structuredClone(fixture);
      if(impactCase==='saved')return reply(JSON.parse(readFileSync('tools/fixtures/campaign-resume-rc2/survival-before.json','utf8')));
      const b=f.data.fieldOps.board;b.nextRotationAt=Math.floor(Date.now()/1000)+3600;
      if(impactCase==='rotation2'){b.activeMissionIds=['field-relay-intercept','field-rearguard','field-isolated-hold'];f.data.fieldOps.rotationProgress.clearedMissionIds=[];}
      if(impactCase==='cleared')f.data.fieldOps.rotationProgress.clearedMissionIds=b.activeMissionIds.slice();
      if(impactCase==='mismatch')f.data.fieldOps.rotationProgress.cycleId=b.cycleId-1;
      return reply(f);
    }
    if(eligibilityCase&&p==='/webapp/tactical-foundation/state'){
      if(player===42)return reply({ok:false,reason:'fixture_other_account_no_foundation'});
      const f=eligibilityCase==='saved'?JSON.parse(readFileSync('tools/fixtures/campaign-resume-rc2/survival-before.json','utf8')):structuredClone(fixture);f.data.fieldOps.board.nextRotationAt=eligibilityCase==='field'?Math.floor(Date.now()/1000)+3600:1;
      if(eligibilityCase==='commander'){f.data.operations['broken-signal'].status='active';f.data.operations['broken-signal'].missions['broken-signal-commander']='available';}
      if(eligibilityCase==='unknown')return reply({ok:false,reason:'fixture_unavailable'});
      return reply(f);
    }
    if(p==='/webapp/tactical-foundation/state')return reply((mode==='none'||process.env.OBJECTIVE)?{ok:true,data:{foundationStage:'UNAVAILABLE',operations:{}}}:adaptiveCase==='resume'?{...fixture,data:{...fixture.data,activeRunId:'fixture-saved-run'}}:adaptiveCase==='lunar'?{...fixture,data:{...fixture.data,operations:{}}}:fixture);
    if(p==='/webapp/faction/hq/state')return reply({ok:true,data:{faction:'rogue_byte',level:2,treasury:{bones:40,scrap:12},membersCount:1,nextUpgradeCost:{bones:300,scrap:100},myContribution:{hqDonationCount:0},snapshot:{},social:{}}});
    if(p==='/webapp/tactical-foundation/shattered-front'){
      const now=Math.floor(Date.now()/1000),tick=Math.floor(now/172800);
      const v={schema:'shattered-front.v1',available:adaptiveCase!=='lunar',dominantFaction:null,nextResolutionAt:(tick+1)*172800,sectors:['signal_recovery','defense_line','recon_outpost','supply_approach'].map((sector,i)=>({sector,state:i===0?'active':'neutral',owner:null,influence:i===0&&faction?{[faction]:1}:{},fieldRotationAvailable:i<2,missionId:['field-relay-recovery','field-relay-hold','field-relay-intercept','field-rearguard'][i],personalObjectiveComplete:false}))};
      if(impactCase){
        if(mode==='front-error')return reply({ok:false,reason:'fixture_front_unavailable'},503);
        if(mode==='front-slow')await new Promise(r=>setTimeout(r,3500));
        if(impactCase==='rotation2')v.sectors.forEach((s,i)=>{s.fieldRotationAvailable=i>=2});
        if(impactCase==='cap')v.sectors.slice(0,2).forEach(s=>{s.influence={[faction]:2}});
        if(impactCase!=='unknown')v.myContribution={window:tick,limit:1,used:['used','mission'].includes(impactCase)||mode==='spent',sector:['used','mission'].includes(impactCase)||mode==='spent'?'recon_outpost':null,recordedFaction:['used','mission'].includes(impactCase)||mode==='spent'?faction:null};
      }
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

    if(p==='/webapp/supporter/state')return reply({ok:true,support:support()});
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
   console.log('MEASURE',JSON.stringify({measure,width,artReadyMs,objectiveReadyMs,signalReadyMs,observationMs:await page.evaluate(()=>performance.now()),apiRequests:logs.length,worldReads:logs.filter(p=>p.endsWith('/shattered-front')).length,localRequests:allReads.length,localBytes:allReads.reduce((x,y)=>x+y.bytes,0),paths:allReads,imageBytes:allReads.filter(x=>/\.(webp|png|jpg|jpeg|svg)$/i.test(x.path)).reduce((x,y)=>x+y.bytes,0),assetReads}));
   await page.close();continue;
 }
 if(process.env.CLOSURE){
   await hub.locator('[data-lh-stage][data-art=ready]').waitFor();
   await page.waitForFunction(()=>!document.querySelector('[data-lh-wallet]')?.textContent.includes('Checking'));
   const geom=()=>page.evaluate(()=>{const box=e=>{let r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};let s=document.querySelector('[data-lh-stage]'), img=s.querySelector('[data-lh-hero]'), view=s.closest('.lh-first-view');return {stage:box(s),hero:box(img),scene:getComputedStyle(view,'::before').height,scroll:document.querySelector('#ahnHubScroll').clientHeight};});
   const initialState=await page.locator('#ahnSignalLoading').getAttribute('data-state');
   const loading=await geom();
   await page.waitForFunction(()=>['none','ready'].includes(document.querySelector('#ahnSignalLoading')?.dataset.state));
   await page.waitForTimeout(250);
   const initial=await geom();
   if(process.env.CLOSURE_DELAY) {
     assert(!['none','ready'].includes(initialState),'Fixture did not capture a pending objective');
     assert.deepEqual(loading,initial,'Actual async objective completion changed hero/scene');
     console.log('ASYNC LOADING PASS',width,initialState,JSON.stringify(loading));
   }
   if(shots)await page.screenshot({path:shots+'/Stable-Home-'+width+'.png'});
   const sizes=[];
   // Stress the actual presentation with its signal absent, loading-sized,
   // ordinary and unusually long content. No server state or gameplay write.
   for(const h of [0,70,180,420,720]){
     await page.evaluate(h=>{let e=document.querySelector('#ahnHubScroll #lhNextObjective')||document.querySelector('[data-adaptive-signal]'); e.hidden=false;e.style.setProperty('display',h?'block':'none','important');e.style.setProperty('height',h+'px','important');e.style.setProperty('min-height','0','important');},h);
     await page.waitForTimeout(70);sizes.push({h,...await geom()});
   }
   await page.evaluate(()=>{let e=document.querySelector('#ahnHubScroll #lhNextObjective')||document.querySelector('[data-adaptive-signal]');e.style.removeProperty('display');e.style.removeProperty('height');e.style.removeProperty('min-height');});
   // Reopen the real sheet, then verify actual hit targets, not locator visibility.
   await hub.locator('.lh-hero-tap').click();
   const modal=page.locator('#charBack');await modal.waitFor({state:'visible'});
   const buttons=modal.locator('.ah-character-actions [data-action]');
   const rows=[];
   for(let i=0;i<await buttons.count();i++){
     let row=buttons.nth(i);await row.scrollIntoViewIfNeeded();
     rows.push(await row.evaluate(e=>{const b=e.getBoundingClientRect(),q=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2),header=document.querySelector('#charBack .ah-panel-hd').getBoundingClientRect(),panel=document.querySelector('#charBack .ah-panel').getBoundingClientRect();return {action:e.dataset.action,hit:!!q&&e.contains(q),y:b.top,bottom:b.bottom,header:header.bottom,panel:panel.bottom,view:innerHeight};}));
   }
   const close=await modal.locator('.ah-x').evaluate(e=>{let b=e.getBoundingClientRect();return {y:b.top,h:b.height,hit:e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))};});
   if(shots)await page.screenshot({path:shots+'/Character-bottom-'+width+'.png'});
   console.log('CLOSURE',JSON.stringify({width,initial,sizes,rows,close,errors}));
   if(process.env.CLOSURE==='assert'){
     assert(sizes.every(x=>JSON.stringify(x.stage)===JSON.stringify(sizes[0].stage)&&JSON.stringify(x.hero)===JSON.stringify(sizes[0].hero)&&x.scene===sizes[0].scene),'Hero/scene geometry changed');
     assert(rows.every(r=>r.hit&&r.y>=r.header-1&&r.bottom<=r.panel+1),'Character row clipped');
     assert(close.hit&&close.h>=44,'Character close inaccessible');
     await modal.locator('.ah-x').click();await modal.waitFor({state:'hidden'});
     assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
   }
   await page.close();continue;
 }
 if(base){
   await page.waitForFunction(()=>['error','none','ready'].includes(document.querySelector('#ahnSignalLoading')?.dataset.state));
   await page.waitForTimeout(250);
   console.log('BASELINE METRICS',JSON.stringify({width,elapsed:Date.now()-started,signal:await hub.locator('#ahnSignalLoading').getAttribute('data-state'),identityMs,terminalMs:await page.evaluate(()=>performance.now()),assetReads}));
   await page.close();continue;
 }
 if(process.env.COLD){
   const expected={offline:'network',timeout:'timeout',auth:'session',invalid:'contract',none:'none'}[mode];
   if(mode==='none'){await page.waitForFunction(()=>StoryDelivery.hubObjectiveState()!=='unknown');assert.equal(await page.evaluate(()=>CTA.getState()?.primary),null);}
   else await page.waitForFunction(expected=>document.querySelector('#ahnSignalLoading')?.dataset.state===expected,expected,{timeout:22000});
   console.log('COLD PASS',mode,await report());
   await hub.locator('.lh-primary [data-go=hub]').click();await hub.locator('#hubCommandView').waitFor({state:'visible'});
   assert.equal(await hub.getAttribute('data-home-view'),'hub');
   if(mode!=='none'){mode='ready';await hub.locator('[data-hub-retry]').click();await page.waitForFunction(()=>document.querySelector('#ahnSignalLoading').dataset.state==='ready');}
   await hub.locator('[data-hub-close-command]').click();assert.equal(await hub.getAttribute('data-home-view'),'hero');console.log('COLD RETRY/VIEW SYSTEMS PASS',expected); await page.close();continue;

 }
 if(process.env.SLOW){
   assert.match(await hub.locator('[data-ah4-name]').textContent(),/Hero/);
   await hub.locator('.lh-primary [data-go=hub]').click();await hub.locator('#hubCommandView').waitFor({state:'visible'});
   await hub.locator('[data-hub-close-command]').click();console.log('SLOW early identity + Hub PASS');
 }
 await page.waitForFunction(()=>['none','ready'].includes(document.querySelector('#ahnSignalLoading')?.dataset.state));
 const objectiveMs=await page.evaluate(()=>performance.now());
 console.log('BOOT',width,await report(),logs.filter(p=>/tutorial\/state|campaign\/state|cta\/state/.test(p)));
 const home=async(label)=>{
   await page.waitForFunction(()=>document.body.classList.contains('ah-home-active')&&document.getElementById('hubBack').style.display==='flex'&&!document.getElementById('hubBack').inert);
   assert.equal(await page.evaluate(()=>document.querySelector('#hubBack [data-ah4-name]').textContent),name());
   assert.equal(await hub.getAttribute('data-home-view'),'hero',label);
   const hit=await hub.locator('.lh-primary [data-go=hub]').evaluate(e=>{let b=e.getBoundingClientRect();let t=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return {ok:e.contains(t),target:t?.outerHTML.slice(0,180)}});
   assert(hit.ok,'Home dock must be actionable: '+label+JSON.stringify(hit));
   console.log('PASS',width,label,JSON.stringify(await report()));
 };
 const back=()=>page.evaluate(()=>{if(window.nativeBack)window.nativeBack();else window.AlphaNav.back('browser-test')});
 const dock=key=>hub.locator('.lh-primary [data-go="'+key+'"]').click();
 const drawer=async()=>{await dock('hub');await hub.locator('#hubCommandView').waitFor({state:'visible'});assert.equal(await hub.getAttribute('data-home-view'),'hub');assert(await hub.locator('#hubCommandView #lhNextObjective').isVisible());};
 const hubReturn=async(label)=>{await page.waitForFunction(()=>document.querySelector('#hubBack').dataset.homeView==='hub'&&!document.querySelector('#hubBack').inert);assert(await hub.locator('#hubCommandView').isVisible());assert(!await hub.locator('#hubSystemsDrawer').isVisible());console.log('HUB PASS',width,label,await report());};
 const homeFromHub=async()=>{await hub.locator('[data-hub-close-command]').click();await home('Hub → Home');};
 if(process.env.DEEP){
   const target=page.locator(process.env.DEEP.includes('mailbox')?'#mailboxBack':'#qBack');
   await target.waitFor({state:'visible'});await back();await target.waitFor({state:'hidden'});await home('deep link and return');await page.close();continue;
 }
 if(adaptiveCase==='onboarding'){await page.locator('#obBack').waitFor({state:'visible'});await page.locator('#obLater').click();await page.locator('#obBack').waitFor({state:'hidden'});}
 await home('cold boot');
 if(process.env.FTUE_CHECK){
   await page.waitForFunction(()=>StoryDelivery.getState()?.firstSession===true);
   const st=await page.evaluate(()=>StoryDelivery.getState());
   assert.equal(st.target.action,'first_signal');
   const go=hub.locator('#hubStoryRoot button.ahs-story-go:visible').first();await go.scrollIntoViewIfNeeded();await go.click();
   await page.waitForFunction(()=>['missionsBack','obBack'].some(id=>{const el=document.getElementById(id);return el&&el.getClientRects().length>0&&getComputedStyle(el).visibility==='visible'}));
   assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);console.log('FIRST SIGNAL navigation PASS',width);await page.close();continue;
 }

 if(impactCase){
   assert.equal(await hub.locator('#ahnHubScroll #lhNextObjective').count(),0);
   assert.equal(await hub.locator('#hubCommandView #lhNextObjective').count(),1);
   const expected=['saved','front-error','front-slow'].includes(impactCase)?'tactical_review':impactCase==='mission'?'mission_ready':['mismatch','cleared'].includes(impactCase)?null:'world_objective';
   const getState=()=>page.evaluate(()=>({story:StoryDelivery.getState(),primary:CTA.getState()?.primary,tac:CTA.getTacticalMissions()}));
   await page.evaluate(()=>StoryDelivery.refreshReturn());await page.waitForTimeout(250);
   let st=await getState();console.log('IMPACT',width,impactCase,JSON.stringify(st));
   if(expected)assert.equal(st.story.ctaKind,expected);else assert.notEqual(st.story.ctaKind,'world_objective');
   if(expected==='world_objective'){
     await drawer();
     const kind=['used','unknown','cap'].includes(impactCase)||!faction?'personal':'faction';
     assert.equal(st.story.target.kind,kind);
     assert.equal(st.story.target.sector,impactCase==='rotation2'?'recon_outpost':'signal_recovery');
     if(kind==='faction')assert.match(st.story.why,/qualifying Standard victory/);
     else assert.doesNotMatch(st.story.why,/unused contribution/);
     const go=()=>hub.locator('#hubStoryRoot button.ahs-story-go:visible,#hubStoryRoot button[data-activity=canonical]:visible').first();
     if(shots)await page.screenshot({path:shots+'/Objective-'+impactCase+'-'+width+'.png'});
     if(impactCase==='faction'&&faction&&width===390){
       // State changes after drawing the objective but before the click.
       mode='spent';await go().click();
       await page.waitForFunction(()=>CTA.getTacticalMissions().worldObjective?.kind==='personal');
       assert(!await page.locator('#mapBack').isVisible());
       mode='ready';await page.evaluate(()=>StoryDelivery.refreshReturn());
       await page.waitForFunction(()=>StoryDelivery.getState()?.target?.kind==='faction');
     }
     await go().click();
     await page.locator('#mapBack').waitFor({state:'visible'});
     const region=page.frameLocator('#mapBack iframe').locator('#region');
     const dest=impactCase==='rotation2'?'Recon Outpost':'Signal Relay';
     await region.getByRole('heading',{name:dest,exact:true}).waitFor({timeout:20000});
     if(shots)await page.screenshot({path:shots+'/Sector-'+impactCase+'-'+width+'.png'});
     await region.getByRole('button',{name:'Review Operation for '+dest,exact:true}).click();
     await page.locator('#tacticalOpsRoot [data-operation-plate="briefing"]').getByRole('heading',{name:impactCase==='rotation2'?'RELAY INTERCEPT':'RELAY RECOVERY',exact:true}).waitFor({timeout:20000});
     assert.deepEqual(writes,[],'brief may display a valid saved formation, but must never deploy');
     if(shots)await page.screenshot({path:shots+'/Brief-'+impactCase+'-'+width+'.png'});
     await back();await hubReturn('World objective / actual brief / Back');
     if(width===390){
       await go().click();
       await page.locator('#mapBack').waitFor({state:'visible'}).catch(async e=>{console.log('COMMAND ROUTE DEBUG',await page.evaluate(()=>({story:StoryDelivery.getState(),tac:CTA.getTacticalMissions(),status:document.querySelector('[data-activity-status]')?.textContent,home:document.getElementById('hubBack').dataset,visible:document.getElementById('hubBack').getClientRects().length,inert:document.getElementById('hubBack').inert,stack:AH_NAV.stack})));throw e;});
       await region.getByRole('heading',{name:dest,exact:true}).waitFor({timeout:20000});
       await page.evaluate(()=>window.closeMapCanonical());await hubReturn('World objective from Command / Back');
     }
     await homeFromHub();
   }
   // Same physical observation geometry in real Missions DOM.
   await dock('missions');await page.locator('#missionsBack').waitFor({state:'visible'});
   await page.locator('#missionsRoot .m-shell-top').waitFor({state:'visible'});
   if(client==='telegram'){
     const layout=await page.evaluate(()=>{let root=document.documentElement;root.style.setProperty('--ah-chrome-top','106px');root.style.setProperty('--ah-safe-top','72px');root.style.setProperty('--ah-safe-bottom','24px');const close=document.getElementById('closeMissions'),content=document.getElementById('missionsRoot'),r=close.getBoundingClientRect(),title=content.querySelector('.m-shell-top').getBoundingClientRect();return{close:r.top,title:title.top,padding:parseFloat(getComputedStyle(content).paddingTop),onScreen:r.bottom<=innerHeight,target:close.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}});
     assert(layout.close>=106&&layout.title>=106&&layout.padding>=106&&layout.onScreen&&layout.target,JSON.stringify(layout));
   }
   if(shots)await page.screenshot({path:shots+'/Missions-safe-'+width+'.png'});
   await page.locator('#closeMissions').click();await home('Missions safe area / Close');
   assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);console.log('IMPACT OBJECTIVE PASS',impactCase,width);await page.close();continue;
 }
 if(eligibilityCase){
   await page.waitForFunction(()=>StoryDelivery.hubObjectiveState()!=='unknown');
   await page.waitForTimeout(700);
   const st=await page.evaluate(()=>({story:StoryDelivery.getState(),primary:CTA.getState()?.primary,tac:CTA.getTacticalMissions(),cue:document.getElementById('ahs-story-return-cue')?.textContent}));
   console.log('ELIGIBILITY',width,eligibilityCase,JSON.stringify(st));
   const go=hub.locator('#hubStoryRoot button.ahs-story-go:visible,#hubStoryRoot button[data-activity=canonical]:visible,#hubStoryRoot button[data-activity=resume]:visible').first();
   if(eligibilityBefore){
      assert.equal(st.story.ctaKind,'tactical_recover_replay');await go.scrollIntoViewIfNeeded();await go.click();
      await page.locator('#tacticalOpsRoot').waitFor({state:'visible'});
      const deploy=page.getByRole('button',{name:'DEPLOY SQUAD',exact:true});await deploy.waitFor({state:'visible'});assert(await deploy.isDisabled());
      console.log('BASELINE replay brief initially disabled (no squad)',await page.locator('#tacticalOpsRoot').innerText().then(x=>x.slice(0,500)));
      if(shots)await page.screenshot({path:shots+'/Replay-before.png'});
      const squad=page.getByRole('button',{name:/^Squad/i}).first();
      if(await squad.count()&&await squad.isVisible()){await squad.click();const cnc=page.locator('.t-deploy-squad-picker button').filter({hasText:'CNC'}).first();await cnc.click();assert(await deploy.isEnabled());console.log('BASELINE legitimate teammate selection enables deploy (not clicked)');}
   }else{
      assert.notEqual(st.story.ctaKind,'tactical_recover_replay');assert.notEqual(st.primary?.kind,'tactical_recover_replay');
      if(['commander','field','saved'].includes(eligibilityCase)){
        assert.equal(st.story.ctaKind,'tactical_review');assert.equal(st.story.target.action,'tactical_review');
        await go.scrollIntoViewIfNeeded();await go.click();
        await page.locator('#tacticalOpsRoot').waitFor({state:'visible'});
        assert(!await page.getByRole('button',{name:'DEPLOY SQUAD',exact:true}).isVisible());
        if(shots)await page.screenshot({path:shots+'/WarTable-'+eligibilityCase+'-'+width+'.png'});
        await back();await home('War Table / Back');
        if(eligibilityCase==='saved'&&client==='telegram'){
          player=42;
          const cleared=await page.evaluate(()=>{Telegram.WebApp.initData='fixture-B';Telegram.WebApp.initDataUnsafe.user.id=42;const state=CTA.getState();const tac=CTA.getTacticalMissions();dispatchEvent(new Event('pageshow'));return {state,saved:!!tac.saved}});
          assert.deepEqual(cleared,{state:null,saved:false});
          await page.waitForFunction(()=>document.querySelector('#hubBack [data-ah4-name]')?.textContent==='Hero 42');
          const synced=await page.evaluate(()=>StoryDelivery.refreshReturn());
          console.log('New account refresh',synced,await page.evaluate(()=>({issue:StoryDelivery.hubObjectiveIssue(),tac:CTA.getTacticalMissions(),state:CTA.getState()?.primary})));
          assert.equal(synced,true);
          await page.waitForFunction(()=>StoryDelivery.hubObjectiveState()!=='unknown'&&CTA.getTacticalMissions().reviewAvailable===false);
          assert.notEqual(await page.evaluate(()=>StoryDelivery.getState()?.ctaKind),'tactical_review');
          console.log('CTA account isolation PASS');
        }
      }else if(eligibilityCase==='cleared'){
        assert.equal(st.story.target.type,'missions');
        await go.scrollIntoViewIfNeeded();await go.click();
        await page.locator('#missionsBack').waitFor({state:'visible'});await back();await home('Missions / Back');
        const old=logs.filter(p=>p==='/webapp/cta/state').length;
        await page.evaluate(()=>Promise.all([CTA.refresh({strict:true}),CTA.refresh({strict:true}),CTA.refresh({strict:true})]));
        assert.equal(logs.filter(p=>p==='/webapp/cta/state').length-old,1);
        mode='offline';assert.equal(await page.evaluate(()=>StoryDelivery.refreshReturn()),false);
        assert.equal(await page.evaluate(()=>StoryDelivery.hubObjectiveIssue()),'network');
        mode='ready';assert.equal(await page.evaluate(()=>StoryDelivery.refreshReturn()),true);
      }else{assert.equal(st.story.target.type,'bloodmoon');assert.equal(st.tac.reviewAvailable,false);}
   }
   assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);console.log('ELIGIBILITY PASS',eligibilityCase,width);await page.close();continue;
 }

 if(process.env.RED_STATIC){
   await page.waitForFunction(()=>StoryDelivery.getState()?.id==='S-CAMPAIGN-MARK');
   const before=await page.evaluate(()=>({scf:StoryDelivery.getState()?.id,module:typeof window.BloodMoon?.open}));
   assert.equal(before.module,'undefined','cold lazy runtime');
   if(process.env.RED_STATIC==='hub')await drawer();
   const go=hub.locator('#hubStoryRoot button.ahs-story-go:visible,#hubStoryRoot button[data-activity=canonical]:visible').first();
   await go.scrollIntoViewIfNeeded();await go.click();
   await page.locator('#bloodMoonBack.show').waitFor({state:'visible'});
   const tower=page.locator('#bloodMoonBack');
   await page.waitForTimeout(800);
   assert(!await page.locator('#mapBack').isVisible(),'must not open generic map');
   if(process.env.BLOOD_FAIL){
     await tower.getByRole('button',{name:'Retry',exact:true}).waitFor({state:'visible'});
     assert.equal(await page.evaluate(()=>localStorage.getItem('ah.sd.markHandoffConsumed.v1')),null);
   }else{
     await page.waitForFunction(()=>localStorage.getItem('ah.sd.markHandoffConsumed.v1')==='red_static');
     await page.waitForFunction(()=>StoryDelivery.getState()?.id==='S-TO-DISCOVERY');
     assert.equal(await page.locator('#ahs-story-return-cue:visible').count(),0);
   }
   if(shots)await page.screenshot({path:shots+'/Tower-'+width+'-'+process.env.RED_STATIC+'.png'});
   await back();await tower.waitFor({state:'hidden'});
   if(process.env.RED_STATIC==='hub'){await hubReturn('Blood Moon / Back to Command');await homeFromHub();}
   else await home('Blood Moon / Back to Home');
   await dock('map');
   await page.waitForFunction(()=>document.querySelector('#mapV2Mount')?.dataset.mapV3Immersive==='true');
   const overlay=await page.evaluate(()=>{const dock=document.getElementById('ahBottomNav'),r=dock.getBoundingClientRect(),home=document.getElementById('hubBack'),b=home.getBoundingClientRect();return {homeVisibility:getComputedStyle(home).visibility,cueVisibility:getComputedStyle(document.getElementById('ahs-story-return-cue')||home).display,dockY:r.y,mapBottom:document.getElementById('mapBack').getBoundingClientRect().bottom,navHit:[...dock.querySelectorAll('button')].every(e=>{const q=e.getBoundingClientRect();return e.contains(document.elementFromPoint(q.x+q.width/2,q.y+q.height/2))})}});
   console.log('MAP',JSON.stringify(overlay));assert.equal(overlay.homeVisibility,'hidden');assert(overlay.mapBottom<overlay.dockY);assert(overlay.navHit);
   if(shots)await page.screenshot({path:shots+'/Map-'+width+'-'+process.env.RED_STATIC+'.png'});
   await back();await home('Map / Back');
   if(width===390&&!process.env.BLOOD_FAIL){
     await page.reload({waitUntil:'domcontentloaded'});await hub.waitFor({state:'visible'});
     await page.waitForFunction(()=>StoryDelivery.hubObjectiveState()!=='unknown'&&StoryDelivery.getState()?.id==='S-TO-DISCOVERY');
     assert.equal(await page.evaluate(()=>localStorage.getItem('ah.sd.markHandoffConsumed.v1')),'red_static');
     await home('Reload retains completed handoff');
   }
   assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
   console.log('RED STATIC PASS',width,process.env.RED_STATIC,process.env.BLOOD_FAIL?'failure-no-consume':'handoff-then-discovery',logs.filter(p=>p.includes('/bloodmoon/')));
   await page.close();continue;
 }

 if(serviceCase){
   await drawer();if(extraCase){await hub.locator('#hubCommandView [data-action=relay_frontier]').waitFor({state:'visible'});console.log('FRONTIER ELIGIBILITY ENTRY PASS (not clicked)');}await hub.locator('#hubCommandView .ahn-directory-trigger').click();
   await hub.locator('#hubSystemsDrawer').waitFor({state:'visible'});
   const directoryReturn=async(label)=>{await page.waitForFunction(()=>document.querySelector('#hubBack').dataset.homeView==='systems'&&!document.querySelector('#hubBack').inert);assert(await hub.locator('#hubSystemsDrawer').isVisible());console.log('SERVICE DIRECTORY RETURN',label,await report());};
   for(const [action,modalSelector,closeSelector,content] of (extraCase?[
     ["pets","#mypetsModal","[data-close]",null],
     ["adopt","#adoptionCenterModal",".adopt-close",null],
     ["forge","#ahForgeBack",".ah-forge-back",null],
     ["reward-guide","#rewardGuideBack","[data-rg-close]",null],
     ["arena","#petArenaModal","[data-pa-close]",null],
     ["tactical_arena","#tacticalOpsRoot",null,null],
     ["campaign","#campaignBack",".campaign-close",null],
     ["bloodmoon","#bloodMoonBack","#bloodMoonClose",null],
     ["recovery","#recoveryTerminalBack","#rwClose",null],
   ]:[
     ["referrals","#referralPanelBack",".ah-ref-close","Fixture badge"],
     ["howlboard","#boardBack","#closeBoard","Controlled confirmed Pack standing"],
     ["whatsnew","#updatesBack",".u-close","Fixture update"],
     ["pack_comms","#packCommsBack",".pack-comms-close","Controlled Pack message"],
     ["faq","#faqModal",".faq-close",null],
     ["siege","#siegeBack","#closeSiege",null],
     ["moonlab","#fortress-modal","#fx-close",null],
     ["oracle","#oracleBack","#oracleCloseBtn",null],
   ]).filter(row=>!process.env.EXTRA_ROUTE||row[0]===process.env.EXTRA_ROUTE)){
     const opener=hub.locator(action==="reward-guide"?"#hubSystemsDrawer [data-reward-guide-open]":`#hubSystemsDrawer :is([data-action="${action}"],[data-hub-route="${action}"])`).first();
     assert(await opener.isVisible(),`visible directory action ${action}`);
     await opener.click();const modal=page.locator(modalSelector);
     if(action==="tactical_arena"){
       try{await modal.waitFor({state:"visible",timeout:3500});}
       catch(e){console.log("TACTICAL ARENA OPEN GATE",JSON.stringify({recentReads:logs.slice(-15),body:(await page.locator("body").innerText()).slice(-900),state:await report()}));await directoryReturn("Tactical Arena unavailable/retained Directory");continue;}
     }else await modal.waitFor({state:"visible"});
     if(content)await modal.getByText(content,{exact:true}).first().waitFor({state:"visible"});
     if(shots)await page.screenshot({path:shots+'/Parity-'+action+'-'+width+'.png'});
     if(action==="referrals"){await modal.locator(".ref-tier").first().click();await modal.locator(".ref-preview-backdrop").waitFor({state:"visible"});await back();await modal.locator(".ref-preview-backdrop").waitFor({state:"hidden"});assert(await modal.isVisible(),"Referral preview Back must not exit recruitment");}
     await back();await modal.waitFor({state:"hidden"});await directoryReturn(action+" / native Back");
     if(!closeSelector){console.log("SERVICE UI PASS",action,width);continue;}
     await opener.click();await modal.waitFor({state:"visible"});
     if(content)await modal.getByText(content,{exact:true}).first().waitFor({state:"visible"});
     await modal.locator(closeSelector).first().click();await modal.waitFor({state:"hidden"});await directoryReturn(action+" / X");
     console.log("SERVICE UI PASS",action,width);
   }
   await hub.locator('[data-hub-close-systems]').click();await hubReturn('Services directory/X');
   await homeFromHub();
   if(client==="telegram"){
     // This legacy button was already hidden in FE503. Exercise its intact
     // Telegram fallback only through the fixture bridge, never a real bot.
     await page.evaluate(()=>{window.__parityBotActions=[];window.Telegram.WebApp.sendData=raw=>window.__parityBotActions.push(JSON.parse(raw));document.querySelector(".btn.feed").click();});
     await page.waitForFunction(()=>window.__parityBotActions.some(item=>item.action==="cmd"&&item.payload?.name==="feed"));
     assert(!await page.locator(".btn.feed").isVisible(),"Feed was already hidden in FE503");
     await page.waitForTimeout(350); await hub.locator(".lh-hero-tap").click();
     await page.locator("#charBack [data-action=avatar]").click();
     await page.waitForFunction(()=>window.__parityBotActions.some(item=>item.action==="avatar_open"));
     await home("Avatar Bonuses legacy fallback / fixture Telegram bridge");
     console.log("LEGACY BOT FALLBACK PARITY PASS",width);
   }
   assert.deepEqual(writes,[]);console.log('PARITY SERVICES PASS' ,width,errors,logs.filter(p=>/referrals|pack-comms|updates|howlboard|siege/.test(p)));
   await page.close();continue;
 }

 if(signalCase){
   assert(!await hub.locator('#topbarSignals').isVisible(),'No additional Home dashboard');
   await drawer();
   await hub.locator('#buffsLine').waitFor({state:'visible'});
   await hub.locator('#liveEventLine').waitFor({state:'visible'});
   assert.match(await hub.locator('#liveEventLine').textContent(),/Pack Surge/);
   if(aura){assert.match(await hub.locator('#heroAuraBadge').textContent(),/2h 3m/);assert(await hub.locator('#heroAuraBadge').isVisible());}
   assert.equal(await page.locator('#topbarSignals').count(),1);
   await page.evaluate(()=>window.dispatchEvent(new Event("ah:recognition-updated")));
   await page.waitForFunction(()=>document.querySelector('#ahBottomNav [data-badge="hub"]')?.textContent==='2');
   const realBadge=hub.locator('[data-lh-dock-badge="hub"]');
   await page.waitForFunction(()=>document.querySelector('[data-lh-dock-badge="hub"]')?.textContent==='2');
   assert(await realBadge.isVisible());
   // Projection test uses the real existing source element, not fabricated backend data.
   await page.evaluate(()=>{const badge=document.querySelector('#ahBottomNav [data-badge="hub"]');badge.textContent='NEW';badge.setAttribute('aria-label','New discovery guide available in Hub');badge.hidden=false;});
   await page.waitForFunction(()=>document.querySelector('[data-lh-dock-badge="hub"]')?.textContent==='NEW');
   assert.equal(await realBadge.getAttribute('aria-label'),'New discovery guide available in Hub');
   await page.evaluate(()=>{const badge=document.querySelector('#ahBottomNav [data-badge="hub"]');badge.hidden=true;});
   await realBadge.waitFor({state:'hidden'});

   if(shots)await page.screenshot({path:shots+'/Hub-ActiveSignals-'+width+'.png'});
   await hub.locator('#buffsLine').click();const modal=page.locator('#ahBuffsModal');await modal.waitFor({state:'visible'});
   await modal.getByText('Fixture XP Signal',{exact:true}).waitFor();
   await modal.getByRole('button',{name:'End',exact:true}).waitFor();
   if(shots)await page.screenshot({path:shots+'/ActiveSignals-'+width+'.png'});
   await back();await modal.waitFor({state:'hidden'});await hubReturn('Active Signals native Back');
   await hub.locator('#buffsLine').click();await modal.waitFor({state:'visible'});
   await modal.getByRole('button',{name:'Close',exact:true}).click();await hubReturn('Active Signals X');
   if(client==='telegram'){
     await hub.locator('#buffsLine').click();await modal.waitFor({state:'visible'});
     page.once('dialog',dialog=>dialog.accept());await modal.getByRole('button',{name:'End',exact:true}).click();
     await modal.getByText('Signal ended. No item was refunded.',{exact:true}).waitFor();
     assert.deepEqual(writes,['/webapp/buffs/cancel']);await modal.getByRole('button',{name:'Close',exact:true}).click();
     assert(!await hub.locator('#buffsLine').isVisible());
   }else assert.deepEqual(writes,[]);
   await page.evaluate(()=>window.setLiveEvent({active:false})); // Existing parser test, not actual server event manipulation.
   if(client==='telegram')assert(!await hub.locator('#topbarSignals').isVisible());
   await homeFromHub();console.log('PARITY SIGNALS PASS',width,errors);
   await page.close();continue;
 }

 if(process.env.NAV_HISTORY){
   await drawer();await hubReturn("History test command");
   await hub.locator("#hubCommandView .ahn-directory-trigger").click();
   await hub.locator("#hubSystemsDrawer").waitFor({state:"visible"});
   // Browser popstate must unwind one surface at a time, like native Back.
   await page.goBack();await hubReturn("Browser history from Directory");
   await page.goBack();await home("Browser history from Hub");
   assert.deepEqual(writes,[]);console.log("HISTORY PASS",width,errors);
   await page.close();continue;
 }

 if(worldCase){
   await page.waitForFunction(k=>document.querySelector('[data-adaptive-signal]')?.dataset.kind===k,worldCase);
   if(shots)await page.screenshot({path:shots+'/Adaptive-'+worldCase+'.png'});
   await hub.locator('[data-aws-action]').click();await page.locator('[data-hq-view=front]').waitFor({state:'visible'});
   if(worldCase==='legacy')await page.getByText('FACTION CHRONICLE · CONFIRMED RESOLUTIONS',{exact:true}).waitFor({state:'visible'});
   await back();await home(worldCase+' / FRONT / Back');assert.deepEqual(writes,[]);console.log('WORLD CONTEXT / real UI PASS',worldCase,'errors',errors);await page.close();continue;
 }
 if(process.env.FACTION_OVERRIDE){
   if(faction)await hub.locator('[data-adaptive-signal]:visible').waitFor();
   else assert(!await hub.locator('[data-adaptive-signal]').isVisible());
   if(shots)await page.screenshot({path:shots+'/Faction-'+process.env.FACTION_OVERRIDE+'.png'});
   console.log('FACTION PRESENTATION PASS',process.env.FACTION_OVERRIDE,'errors',errors);await page.close();continue;
 }
 if(adaptiveCase){
   await page.waitForFunction(k=>document.querySelector('[data-adaptive-signal]')?.dataset.kind===k,adaptiveCase,{timeout:8000}).catch(async e=>{console.log('CONTEXT DEBUG',await page.evaluate(()=>({kind:document.querySelector('[data-adaptive-signal]')?.dataset.kind,adaptive:StoryDelivery.hubAdaptiveContext(),story:StoryDelivery.getState(),cta:CTA.getState()?.primary, text:document.querySelector('#hubStoryRoot')?.innerText})));throw e;});
   const state=await page.evaluate(()=>StoryDelivery.hubAdaptiveContext());assert.equal(state.kind,adaptiveCase);
   if(shots)await page.screenshot({path:shots+'/Adaptive-'+adaptiveCase+'.png'});
   if(adaptiveCase==='onboarding'){
     await page.waitForTimeout(2700);await hub.locator('[data-aws-action]').click();
     await page.locator('#missionsBack').waitFor({state:'visible'});await back();await home('Existing First Signal guided Mission/Back');
   }else if(adaptiveCase==='resume'){
     await hub.locator('[data-aws-action]').click();await page.locator('#tacticalOpsRoot').waitFor({state:'visible'});await back();await home('Saved operation/Back');
   }
   assert.deepEqual(writes,[]);console.log('ADAPTIVE CONTEXT / real UI PASS',adaptiveCase,state,'errors',errors);
   await page.close();continue;
 }

 if(process.env.OBJECTIVE){const st=await page.evaluate(()=>StoryDelivery.getState());assert.equal(st.target.type,'missions');await drawer();await hub.locator('#hubStoryRoot button.ahs-story-go:visible,#hubStoryRoot button[data-activity=canonical]:visible').first().click();await page.locator('#missionsBack').waitFor({state:'visible'});await back();await hubReturn('Confirmed Next Objective / Back');await homeFromHub();assert.deepEqual(writes,[]);await page.close();continue;}
 await page.evaluate(()=>{window.DBG=true;});
 await hub.locator('[data-lh-stage][data-art=ready]').waitFor();
 await page.waitForFunction(()=>!document.querySelector('[data-lh-wallet]').textContent.includes('Checking'));
 assert.match(await hub.locator('[data-lh-wallet]').textContent(),wallet?/Linked/:/Not linked/);
 assert.equal(await hub.locator('[data-lh-howl]').isVisible(),holder);
 await page.waitForFunction(()=>document.querySelector('[data-ah4-mail-count]')?.textContent==='2'&&!document.querySelector('[data-ah4-mail-count]').hidden);
 assert.equal(await hub.locator('[data-lh-tag]').isVisible(),!!tag);assert(!await hub.locator('[data-lh-rank]').isVisible());
 assert.equal(await hub.locator('[data-lh-faction-name]').textContent(),faction==='rogue_byte'?'Rogue Byte':faction==='echo_wardens'?'Echo Wardens':'UNBOUND');
 if(aura){await hub.locator('#heroAuraOverlay').waitFor({state:'visible'});assert.match(await hub.locator('#heroAuraOverlay').getAttribute('src'),aura.key==='alpha_signal_core'?/alpha_signal_core.webp/:/moon_static.webp/);}
 else {assert(!await hub.locator('#heroAuraOverlay').isVisible());assert(!assetReads.some(r=>r.path.includes('/auras/')));}
 assert(await hub.locator('#lhNextObjective').isVisible());
 if(shots)await page.screenshot({path:shots+(process.env.FULL_SKIN?'/Hero-full-body-':'/Hero-')+width+'.png'});
 console.log('FINAL METRICS',JSON.stringify({width,elapsed:Date.now()-started,identityMs,objectiveMs,assetReads,worldReads:logs.filter(x=>x.endsWith('/shattered-front')).length,totalApiReads:logs.length}));
 if(parity){
   const openCharacter=async()=>{await hub.locator('.lh-hero-tap').click();await page.locator('#charBack').waitFor({state:'visible'});};
   const closeToHome=async(label)=>{for(let i=0;i<3;i++){if(await page.locator('#hubBack').evaluate(e=>!e.inert&&e.dataset.homeView==='hero'))break;await back();await page.waitForTimeout(100);}await home(label);};
   await hub.locator('.ah4-identity > #player-frame').waitFor({state:'visible'});
   assert(await hub.locator('.ah4-identity > #player-frame').evaluate(e=>e.complete&&e.naturalWidth>0));
   if(shots)await page.screenshot({path:shots+'/Home-frame-'+width+'.png'});
   await openCharacter();
   if(shots)await page.screenshot({path:shots+'/Character-'+width+'.png'});
   await page.locator('#charBack [data-action=stats]').click();await page.locator('#statsBack .s3-shell').waitFor({state:'visible'});await page.locator('#statsBack [role=tab][data-s3-tab=build]').click();await page.locator('#statsBack [data-s3-view=build]').waitFor();await page.locator('#btnStatsSync').click();await page.locator('#statsRoot .s3-sheet-back').waitFor({state:'visible'});await page.locator('#statsRoot [data-s3-close]').click();await closeToHome('Character/Stats/Build/Account Sync/Back');
   await openCharacter();await page.locator('#charBack [data-action=field_record]').click();await page.locator('#playerProfileBack .pp-name').waitFor({state:'visible'});if(shots)await page.screenshot({path:shots+'/Profile-'+width+'.png'});await closeToHome('Character/Profile/Back');
   await openCharacter();await page.locator('#charBack [data-action=share]').click();await page.locator('#shareBack').waitFor({state:'visible'});await closeToHome('Character/Share/Back');
   await openCharacter();await page.locator('#charBack [data-action=frames]').click();await page.locator('#framesBack').waitFor({state:'visible'});if(shots)await page.screenshot({path:shots+'/Frames-'+width+'.png'});
   await page.locator('#clearFrame').click();await page.waitForFunction(()=>!document.querySelector('#player-frame')?.hasAttribute('src'));await closeToHome('Character/Frames/Clear/Back');
   await openCharacter();await page.locator('#charBack [data-action=frames]').click();await page.locator('#framesBack [data-frame=tops_fracture_vanguard_frame]').click();await page.locator('#equipFrame').click();await page.waitForFunction(()=>document.querySelector('#player-frame')?.getAttribute('src')?.includes('tops_fracture_vanguard_frame'));await closeToHome('Character/Frames/Equip/Back');
   await openCharacter();await page.locator('#charBack [data-action=pets]').click();await page.locator('#mypetsModal').waitFor({state:'visible'});await closeToHome('Character/Pets/Back');
   await openCharacter();await page.locator('#charBack [data-action=adopt]').click();await page.locator('#adoptionCenterModal').waitFor({state:'visible'});await closeToHome('Character/Adopt/Back');
   if(client==='telegram'){
     await openCharacter();await page.locator('#charBack [data-action=avatar]').click();await page.waitForFunction(()=>window.qaBotActions?.some(a=>a.action==='avatar_open'));await closeToHome('Avatar Bonuses original bot handoff (mock)');
   }
   await hub.locator('[data-lh-wallet]').click();await page.locator('#supportBack').waitFor({state:'visible'});await page.locator('#supportTokenDisconnect').waitFor({state:'visible'});assert(await page.locator('#supportTokenDisconnect').isEnabled());assert(await page.locator('#supportTokenRefresh').isEnabled());if(shots){await page.locator('#supportTokenDisconnect').scrollIntoViewIfNeeded();await page.screenshot({path:shots+'/Wallet-'+width+'.png'});}
   await page.locator('#supportTokenRefresh').click();await page.waitForFunction(()=>Support.getWalletIdentity().verifiedHowl);
   await page.locator('#supportTokenDisconnect').click();await page.waitForFunction(()=>Support.getWalletIdentity().status==='disconnected');assert(!await page.locator('#supportTokenDisconnect').isVisible());
   await page.locator('#supportTokenConnect').click();await page.locator('#solanaWalletModal[data-open="1"]').waitFor({state:'visible'});if(shots)await page.screenshot({path:shots+'/Wallet-connect-'+width+'.png'});await back();await page.locator('#solanaWalletModal').waitFor({state:'hidden'});assert(await page.locator('#supportBack').isVisible());
   await page.locator('#supportTokenConnect').click();await page.locator('#solanaWalletModal[data-open="1"]').waitFor({state:'visible'});await page.locator('#solanaWalletClose').click();assert(await page.locator('#supportBack').isVisible());
   // Fixture only: browser provider executes the existing nonce/sign/link/refresh route;
   // no actual wallet or payment, all /webapp calls intercepted above.
   await page.evaluate(()=>{window.solana={isPhantom:true,isConnected:true,publicKey:{toString:()=>'QA_PUBLIC_KEY'},signMessage:async()=>({signature:new Uint8Array(64)})};});
   await page.locator('#supportTokenConnect').click();await page.waitForFunction(()=>Support.getWalletIdentity().status==='connected'&&Support.getWalletIdentity().verifiedHowl);
   await back();await home('Wallet management / Back');assert.match(await hub.locator('[data-lh-wallet]').textContent(),/Linked/);
   assert.deepEqual(writes,['/webapp/frames/equip','/webapp/frames/equip','/webapp/supporter/refresh','/webapp/supporter/unlink','/webapp/supporter/link','/webapp/supporter/refresh']);
   console.log('PARITY PASS',width,'Frame, Character, Profile, Share, Stats, Wallet connect/refresh/unlink (mock only)',errors,writes);
   await page.close();continue;
 }
 if(process.env.SLOW){await page.close();continue;}
 if(process.env.FULL_SKIN){assert.equal(await hub.locator('[data-lh-stage]').getAttribute('data-body'),'full');assert.equal(assetReads.filter(r=>r.path===staticAnimated).length,1);assert(!assetReads.some(r=>r.path===rawAnimated));console.log('FULL BODY / AURA / ONE STATIC POSTER PASS');await page.close();continue;}
 const geom=await hub.evaluate(el=>{const h=el.querySelector('.ahn-header .ah4-identity').getBoundingClientRect(),d=el.querySelector('.lh-primary').getBoundingClientRect();return {header:h.top,dock:d.bottom,chrome:Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ah-chrome-top'))||0,overflow:el.scrollWidth>el.clientWidth+1,headerOverflow:el.querySelector('.ahn-header').scrollWidth>el.querySelector('.ahn-header').clientWidth+1}});
 assert(geom.header>=geom.chrome-1 && geom.dock<=height+1 && !geom.overflow && !geom.headerOverflow,JSON.stringify(geom));
 if(false){
 const cta=hub.locator('[data-aws-action]');
 await cta.scrollIntoViewIfNeeded();
 assert(await cta.evaluate(e=>{const r=e.getBoundingClientRect(),d=document.querySelector('.lh-primary').getBoundingClientRect();return r.bottom<=d.top+1&&r.top>=0;}),'Signal must scroll fully above dock');
 await cta.click();await page.locator('#factionHQBack').waitFor({state:'visible'});await page.locator('[data-hq-view=front]').waitFor({state:'visible'});await back();await home('World Signal → FRONT → Back');
 }
 await hub.locator('#ahnHubScroll').evaluate(e=>e.scrollTop=0);

 await dock('map');await page.locator('#mapBack').waitFor({state:'visible'});await back();await page.locator('#mapBack').waitFor({state:'hidden'});await home('map/native back');
 await dock('missions');await page.locator('#missionsBack').waitFor({state:'visible'});await page.locator('#closeMissions').click();await home('missions/X');
 await dock('tactical_ops');await page.locator('#tacticalOpsRoot').waitFor({state:'visible'});await back();await page.locator('#tacticalOpsRoot').waitFor({state:'hidden'});await home('Tactical/native back');
 await dock('quests');await page.locator('#qBack').waitFor({state:'visible'});await page.locator('#qClose').click();await home('quests/X');
 await drawer();await hubReturn('opened from Hero');await dock('hub');await hubReturn('Hub button does not toggle');
 assert(await hub.locator('#hubCommandView .ahn-signal-card').isVisible(),'Full objective visible in graphical Command Hub');
 assert(await hub.locator('#hubCommandView .ah4-flagship[data-action=arena]').first().isVisible());
 assert(await hub.locator('#hubCommandView [data-action=tactical_ops]').first().isVisible());
 const commandGeom=await hub.evaluate(el=>{const h=el.querySelector('.ahn-header').getBoundingClientRect(),d=el.querySelector('.lh-primary').getBoundingClientRect(),m=el.querySelector('#hubCommandView').getBoundingClientRect();return {headerBottom:h.bottom,contentTop:m.top,contentBottom:m.bottom,dockTop:d.top,dockBottom:d.bottom,overflow:el.scrollWidth>el.clientWidth+1}});
 assert(commandGeom.headerBottom<=commandGeom.contentTop+1&&commandGeom.contentBottom<=commandGeom.dockTop+1&&commandGeom.dockBottom<=height+1&&!commandGeom.overflow,JSON.stringify(commandGeom));
 if(shots)await page.screenshot({path:shots+'/CommandHub-'+width+'.png'});
 await hub.locator('#hubCommandView [data-hub-route=inventory]').click();
 await page.waitForFunction(()=>AH_NAV.stack.some(id=>/inv/i.test(id)));
 await page.locator('#inventory-grid').getByText('No items',{exact:true}).waitFor();
 await back();await hubReturn('Hub/Inventory/Back');
 await hub.locator('#hubCommandView [data-action=shop]').click();
 await page.locator('#shop-meta').waitFor({state:'visible'});
 await page.waitForFunction(()=>document.querySelector('#shop-meta')?.textContent.includes('Scrap'));
 await page.locator('#shop-close').click();await hubReturn('Hub/Shop/Close');
 const directory=async()=>{await hub.locator('#hubCommandView .ahn-directory-trigger').click();await hub.locator('#hubSystemsDrawer').waitFor({state:'visible'});assert.equal(await hub.getAttribute('data-home-view'),'systems');assert(!await hub.locator('#hubCommandView').isVisible());};
 const directoryReturn=async(label)=>{await page.waitForFunction(()=>document.querySelector('#hubBack').dataset.homeView==='systems'&&!document.querySelector('#hubBack').inert);assert(await hub.locator('#hubSystemsDrawer').isVisible());console.log('DIRECTORY PASS',width,label,await report());};
 await directory();if(shots)await page.screenshot({path:shots+'/AllSystems-'+width+'.png'});
 await hub.locator('#hubSystemsDrawer [data-action=missions]').first().click();await page.locator('#missionsBack').waitFor({state:'visible'});await page.locator('#closeMissions').click();await directoryReturn('Directory/Missions/X');
 await hub.locator('#hubSystemsDrawer [data-action=profile]').first().click();await page.locator('#playerProfileBack').waitFor({state:'visible'});await back();await directoryReturn('Directory/Profile/Back');
 await hub.locator('[data-hub-close-systems]').click();await hubReturn('Directory/X → Hub');
 await directory();await back();await hubReturn('Directory/native Back → Hub');
 await directory();await dock('hub');await hubReturn('Directory/dock Hub → Hub');
 await homeFromHub();await drawer();await back();await home('Hub/native back');
 await hub.locator('.ahn-header [data-action=profile]').click();await page.locator('#playerProfileBack').waitFor({state:'visible'});await page.locator('#playerProfileBack .pp-close').click();await home('Profile/X');
 await hub.locator('.ahn-header [data-action=share]').click();await page.locator('#shareBack').waitFor({state:'visible'});await page.locator('#shareBack [data-close]').click();await home('Share Studio/X');
 await hub.locator('.ahn-header [data-action=mailbox]').click();await page.locator('#mailboxBack').waitFor({state:'visible'});await back();await page.locator('#mailboxBack').waitFor({state:'hidden'});await home('Mailbox/native back');
 await hub.locator('.ahn-header [data-action=stats]').click();await page.locator('#statsBack').waitFor({state:'visible'});await page.locator('#statsBack [data-close]').click();await home('Settings/X');
 await hub.locator('[data-lh-wallet]').click();await page.locator('#supportBack').waitFor({state:'visible'});await back();await page.locator('#supportBack').waitFor({state:'hidden'});await home('Wallet / Support / Back');
 if(faction){await drawer();await hub.locator('[data-lh-faction-route]').click();await page.locator('#factionHQBack').waitFor({state:'visible'});await back();await hubReturn('Hub/Faction HQ/Back');await homeFromHub();}
 await hub.locator('.lh-hero-tap').click();await page.locator('#charBack').waitFor({state:'visible'});
 for(const action of ['field_record','equipped','skins','frames','badges','avatar','stats','pets','adopt'])assert(await page.locator('#charBack [data-action='+action+']').isVisible());
 await page.locator('#charBack [data-action=equipped]').click();
 await page.locator('#equipped-root').waitFor({state:'visible'});await back();await home('Hero / Equipped / Back');
 await hub.locator('.lh-hero-tap').click();await page.locator('#charBack').waitFor({state:'visible'});

 await page.locator('#charBack [data-action=skins]').click();await page.locator('#avatarBack').waitFor({state:'visible'});
 if(width===390){await page.locator('#avatarBack [data-skin=frostborn]').click();await page.locator('#avatarBack #equipSkin').click();await page.locator('#avatarBack').waitFor({state:'hidden'});await page.waitForFunction(()=>document.querySelector('[data-lh-hero]')?.getAttribute('src')?.includes('frostborn'));}
 else await back();
 await home('Hero / full Character / Skins / return');
 if(width===390){
   // Actual badge/loadout UI uses the existing API; verify the resulting canonical profile refresh.
   await hub.locator('.lh-hero-tap').click();await page.locator('#charBack [data-action=badges]').click();
   await page.locator('#badgeWallTabAuras').waitFor({state:'visible'});await page.locator('#badgeWallTabAuras').click();
   await page.locator('#badgeWallPanelAuras [data-identity-key=moon_static_aura]').click();
   await page.waitForFunction(()=>document.querySelector('#heroAuraOverlay')?.getAttribute('src')?.includes('moon_static.webp'));
   await page.locator('#badgeWallTabTags').click();
   await page.locator('#badgeWallPanelTags [data-identity-key=another_tag]').click();
   await page.waitForFunction(()=>document.querySelector('[data-lh-tag]').textContent==='Another Tag').catch(async e=>{console.log('TAG DEBUG',tag,tagName,await page.evaluate(()=>({record:AHPlayerIdentity.currentRecord()?.displayTag,tag:document.querySelector('[data-lh-tag]').textContent,body:document.querySelector('#badgeWallStatus')?.textContent})),logs.slice(-15));throw e;});
   await back();await home('Aura and tag changed via existing UI');
   if(shots)await page.screenshot({path:shots+'/Hero-390-moon-frostborn.png'});
   await hub.locator('.lh-hero-tap').click();await page.locator('#charBack [data-action=badges]').click();await page.locator('#badgeWallTabAuras').click();
   await page.locator('#badgeWallPanelAuras button').filter({hasText:'None / Unequipped'}).click();
   await page.waitForFunction(()=>!document.querySelector('#heroAuraOverlay').hasAttribute('src'));
   await back();await home('Aura unequipped');

   await page.waitForFunction(()=>StoryDelivery.hubObjectiveState()!=='unknown');
   mode='offline';assert.equal(await page.evaluate(()=>StoryDelivery.refreshReturn()),false);assert.equal(await page.evaluate(()=>StoryDelivery.hubObjectiveIssue()),'network');
   mode='ready';assert.equal(await page.evaluate(()=>StoryDelivery.refreshReturn()),true);
   await home('offline/reconnect');
   faction='inner_howl';await page.evaluate(()=>loadProfile({afterCurrent:true}));await page.waitForFunction(()=>document.querySelector('[data-lh-faction-name]').textContent==='Inner Howl');console.log('Controlled faction profile change PASS');
   // Switch the authenticated account, not a client-side cosmetic override.
   player=42;skin='default';aura=null;tag='';tagName='';wallet=false;holder=false;faction=null;
   await page.evaluate(()=>{Telegram.WebApp.initData='fixture-B';Telegram.WebApp.initDataUnsafe.user.id=42;dispatchEvent(new Event('pageshow'));});
   await page.waitForFunction(()=>document.querySelector('#hubBack [data-ah4-name]')?.textContent==='Hero 42' && document.querySelector('[data-lh-hero]')?.getAttribute('src')?.includes('lunarhowl'));
   await page.waitForFunction(()=>document.querySelector('[data-lh-wallet]').textContent.includes('Not linked'));
   assert.equal(await hub.locator('[data-lh-faction-name]').textContent(),'UNBOUND');
   assert(!await hub.locator('[data-lh-tag]').isVisible());assert(!await hub.locator('#heroAuraOverlay').isVisible());
   await home('account change / UNBOUND / no wallet / no aura / no tag');
   await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#hubBack [data-ah4-name]')?.textContent==='Hero 42');await home('resume session');
 }
 assert(writes.every(p=>['/webapp/skins/equip','/webapp/player/title/state'].includes(p)),'Unintended gameplay writes');
 console.log('FULL PASS',width,'errors',errors.slice(0,7));
 await page.close();
}
}finally{await browser.close();}
