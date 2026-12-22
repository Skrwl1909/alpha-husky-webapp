/** Real application entry point and real components; only API/SDK are controlled fixtures.
 * BASELINE=1 runs the cold boot reproduction, not a production player session. */
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
const origin='https://app.alphahusky.win';
const rawAnimated='https://res.cloudinary.com/dnjwvxinh/image/upload/v1767009222/skins/token_supporter.webp';
const staticAnimated=rawAnimated.replace('/image/upload/','/image/upload/pg_1,f_webp,q_auto,c_limit,w_768/');
const base=process.env.BASELINE==='1';
const shots=process.env.HERO_SHOTS; if(shots)mkdirSync(shots,{recursive:true});
const fixture=JSON.parse(readFileSync('tools/fixtures/premium-v3/survival-settle.json','utf8'));
const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const cache=new Map();
const get=p=>{if(!cache.has(p))cache.set(p,readFileSync(p));return cache.get(p)};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
try{
for(const [width,height,client] of (base?[[390,820,'telegram']]:[[320,580,'telegram'],[390,820,'telegram'],[430,920,'telegram'],[1280,800,'browser']]).filter(row=>!process.env.ONLY_WIDTH || row[0]===Number(process.env.ONLY_WIDTH))){
 const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce'});
 page.setDefaultTimeout(9000);
 const logs=[], writes=[], errors=[];
 let mode=process.env.COLD||'ready', skin='default', player=41;
 let faction='rogue_byte',tag='test_signal',tagName=width===320?'A very long earned identity tag from the Pack':'Signal Keeper';
 let aura={key:'alpha_signal_core',label:'Alpha Signal Core'},wallet=true,holder=width===430;
 if(width===430){aura={key:'moon_static_aura',label:'Moon Static'};faction='echo_wardens';}
 if(width===1280){aura=null;tag='';tagName='';wallet=false;faction=null;}
 const name=()=>width===320?'Hero With A Long Callsign '+player:'Hero '+player;
 const assetReads=[],started=Date.now();
 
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
    if(p==='/webapp/tutorial/state')return reply({ok:true,data:{exists:false,started:false,finished:true,completed_steps:[],optional_skips:[],first_signal:{eligible:false,state:'COMPLETED'}}});
    if(p==='/webapp/campaign/state')return reply({ok:true,show:false,eligible:false,reason:'fixture'});
    if(p==='/webapp/cta/state'){
      if(process.env.SLOW) await new Promise(r=>setTimeout(r,1800));
      if(mode==='offline')return r.abort('internetdisconnected');
      if(mode==='auth')return reply({ok:false,reason:'UNAUTHORIZED'},401);
      if(mode==='invalid')return reply({ok:true,data:{}});
      return reply({ok:true,data:{primary:mode==='none'?null:{kind:'mission_ready',title:'Mission ready',subtitle:'Review the route',target:{type:'missions'}},highlights:[],serverTs:Math.floor(Date.now()/1000)}});
    }
    if(p==='/webapp/missions/state')return reply({ok:true,data:{firstSignal:{eligible:false,state:'COMPLETED'},offers:[],active:null}});
    if(p==='/webapp/tactical-foundation/state')return reply((mode==='none'||process.env.OBJECTIVE)?{ok:true,data:{foundationStage:'UNAVAILABLE',operations:{}}}:fixture);
    if(p==='/webapp/faction/hq/state')return reply({ok:true,data:{faction:'rogue_byte',level:2,treasury:{bones:40,scrap:12},membersCount:1,nextUpgradeCost:{bones:300,scrap:100},myContribution:{hqDonationCount:0},snapshot:{},social:{}}});
    if(p==='/webapp/tactical-foundation/shattered-front')return reply({schema:'shattered-front.v1',available:true,dominantFaction:null,nextResolutionAt:Math.floor(Date.now()/1000)+20000,sectors:[]});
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
  if(/frontier_command_chamber|\/auras\/|lunarhowl_skin|frostborn_skin|player_identity\/v1\//.test(path))assetReads.push({path,bytes:data.length});
  return r.fulfill({body:data,contentType:MIME[extname(path)]||'application/octet-stream'});
 });
 await page.goto(origin+'/'+(process.env.DEEP||''),{waitUntil:'domcontentloaded'});
 const hub=page.locator('#hubBack');
 await hub.waitFor({state:'visible'});
 const identityMs=await page.evaluate(()=>performance.now());
 const report=()=>page.evaluate(()=>({root:document.body.classList.contains('ah-home-active'),signal:document.querySelector('#ahnSignalLoading')?.dataset.state,stack:[...window.AH_NAV.stack],campaign:!!window.__campaignInited,routeBound:!!window.__ahHomeNavBound,legacyBound:!!window.__ahLegacyHomeNavBound,cover:document.getElementById('hubBack').inert,hero:document.querySelector('[data-lh-hero]')?.getAttribute('src')}));
 if(base){
   await page.waitForFunction(()=>['error','none','ready'].includes(document.querySelector('#ahnSignalLoading')?.dataset.state));
   await page.waitForTimeout(250);
   console.log('BASELINE METRICS',JSON.stringify({width,elapsed:Date.now()-started,signal:await hub.locator('#ahnSignalLoading').getAttribute('data-state'),identityMs,terminalMs:await page.evaluate(()=>performance.now()),assetReads}));
   await page.close();continue;
 }
 if(process.env.COLD){
   const expected={offline:'network',auth:'session',invalid:'contract',none:'none'}[mode];
   if(mode==='none'){await page.waitForFunction(()=>StoryDelivery.hubObjectiveState()!=='unknown');assert.equal(await page.evaluate(()=>CTA.getState()?.primary),null);}
   else await page.waitForFunction(expected=>document.querySelector('#ahnSignalLoading')?.dataset.state===expected,expected);
   console.log('COLD PASS',mode,await report());
   await hub.locator('[data-hub-signal-systems]').click();await hub.locator('#hubSystemsDrawer').waitFor({state:'visible'});
   assert.equal(await hub.getAttribute('data-home-view'),'hub');
   await hub.locator('[data-hub-close-systems]').click();assert.equal(await hub.getAttribute('data-home-view'),'hero');
   if(mode!=='none'){mode='ready';await hub.locator('[data-hub-retry]').click();await page.waitForFunction(()=>document.querySelector('#ahnSignalLoading').dataset.state==='ready');}
   console.log('COLD RETRY/VIEW SYSTEMS PASS',expected); await page.close();continue;
 
 }
 if(process.env.SLOW){
   assert.match(await hub.locator('[data-ah4-name]').textContent(),/Hero/);
   await hub.locator('.lh-primary [data-go=hub]').click();await hub.locator('#hubSystemsDrawer').waitFor({state:'visible'});
   await hub.locator('[data-hub-close-systems]').click();console.log('SLOW early identity + Hub PASS');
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
 const drawer=async()=>{await dock('hub');await hub.locator('#hubSystemsDrawer').waitFor({state:'visible'});assert.equal(await hub.getAttribute('data-home-view'),'hub');};
 const hubReturn=async(label)=>{await page.waitForFunction(()=>document.querySelector('#hubBack').dataset.homeView==='hub'&&!document.querySelector('#hubBack').inert);assert(await hub.locator('#hubSystemsDrawer').isVisible());console.log('HUB PASS',width,label,await report());};
 const homeFromHub=async()=>{await hub.locator('[data-hub-close-systems]').click();await home('Hub → Home');};
 if(process.env.DEEP){
   const target=page.locator(process.env.DEEP.includes('mailbox')?'#mailboxBack':'#qBack');
   await target.waitFor({state:'visible'});await back();await target.waitFor({state:'hidden'});await home('deep link and return');await page.close();continue;
 }
 await home('cold boot');
 if(process.env.OBJECTIVE){const st=await page.evaluate(()=>StoryDelivery.getState());assert.equal(st.target.type,'missions');await hub.locator('#hubStoryRoot button.ahs-story-go:visible,#hubStoryRoot button.ah4-objective-action:visible').first().click();await page.locator('#missionsBack').waitFor({state:'visible'});await back();await home('Confirmed Next Objective / Back');assert.deepEqual(writes,[]);await page.close();continue;}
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
 if(shots)await page.screenshot({path:shots+(process.env.FULL_SKIN?'/Hero-full-body-':'/Hero-')+width+'.png'});
 console.log('FINAL METRICS',JSON.stringify({width,elapsed:Date.now()-started,identityMs,objectiveMs,assetReads}));
 if(process.env.SLOW){await page.close();continue;}
 if(process.env.FULL_SKIN){assert.equal(await hub.locator('[data-lh-stage]').getAttribute('data-body'),'full');assert.equal(assetReads.filter(r=>r.path===staticAnimated).length,1);assert(!assetReads.some(r=>r.path===rawAnimated));console.log('FULL BODY / AURA / ONE STATIC POSTER PASS');await page.close();continue;}
 const geom=await hub.evaluate(el=>{const h=el.querySelector('.ahn-header .ah4-identity').getBoundingClientRect(),d=el.querySelector('.lh-primary').getBoundingClientRect();return {header:h.top,dock:d.bottom,chrome:Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ah-chrome-top'))||0,overflow:el.scrollWidth>el.clientWidth+1,headerOverflow:el.querySelector('.ahn-header').scrollWidth>el.querySelector('.ahn-header').clientWidth+1}});
 assert(geom.header>=geom.chrome-1 && geom.dock<=height+1 && !geom.overflow && !geom.headerOverflow,JSON.stringify(geom));
 const cta=hub.locator('#hubStoryRoot button.ahs-story-go:visible, #hubStoryRoot button.ah4-objective-action:visible').first();
 await cta.scrollIntoViewIfNeeded();
 assert(await cta.evaluate(e=>{const r=e.getBoundingClientRect(),d=document.querySelector('.lh-primary').getBoundingClientRect();return r.bottom<=d.top+1&&r.top>=0;}),'CTA must scroll fully above dock');
 await hub.locator('#ahnHubScroll').evaluate(e=>e.scrollTop=0);
 
 await dock('map');await page.locator('#mapBack').waitFor({state:'visible'});await back();await page.locator('#mapBack').waitFor({state:'hidden'});await home('map/native back');
 await dock('missions');await page.locator('#missionsBack').waitFor({state:'visible'});await page.locator('#closeMissions').click();await home('missions/X');
 await dock('tactical_ops');await page.locator('#tacticalOpsRoot').waitFor({state:'visible'});await back();await page.locator('#tacticalOpsRoot').waitFor({state:'hidden'});await home('Tactical/native back');
 await dock('quests');await page.locator('#qBack').waitFor({state:'visible'});await page.locator('#qClose').click();await home('quests/X');
 await drawer();await hubReturn('opened from Hero');await dock('hub');await hubReturn('Hub button does not toggle');
 if(shots)await page.screenshot({path:shots+'/Hub-'+width+'.png'});
 await hub.locator('#hubSystemsDrawer [data-action=missions]').first().click();await page.locator('#missionsBack').waitFor({state:'visible'});console.log('HUB CHILD OPEN',await report());await page.locator('#closeMissions').click();console.log('AFTER HUB CHILD',await report(),await hub.getAttribute('data-home-view'),await hub.locator('#hubSystemsDrawer').getAttribute('data-open'));await hubReturn('Hub/Missions/Back');
 await hub.locator('#hubSystemsDrawer [data-hub-route=inventory]').first().click();
 await page.waitForFunction(()=>AH_NAV.stack.some(id=>/inv/i.test(id)));
 await page.locator('#inventory-grid').getByText('No items',{exact:true}).waitFor();
 await back();await hubReturn('Hub/Inventory/Back');
 await hub.locator('#hubSystemsDrawer [data-action=shop]').first().click();
 await page.locator('#shop-meta').waitFor({state:'visible'});
 await page.waitForFunction(()=>document.querySelector('#shop-meta')?.textContent.includes('Scrap'));
 await page.locator('#shop-close').click();await hubReturn('Hub/Shop/Close');
 
 await hub.locator('#hubSystemsDrawer [data-action=profile]').first().click();await page.locator('#playerProfileBack').waitFor({state:'visible'});await back();await hubReturn('Hub/Profile/Back');
 await homeFromHub();await drawer();await back();await home('Hub/native back');
 await hub.locator('.ahn-header [data-action=profile]').click();await page.locator('#playerProfileBack').waitFor({state:'visible'});await page.locator('#playerProfileBack .pp-close').click();await home('Profile/X');
 await hub.locator('.ahn-header [data-action=share]').click();await page.locator('#shareBack').waitFor({state:'visible'});await page.locator('#shareBack [data-close]').click();await home('Share Studio/X');
 await hub.locator('.ahn-header [data-action=mailbox]').click();await page.locator('#mailboxBack').waitFor({state:'visible'});await back();await page.locator('#mailboxBack').waitFor({state:'hidden'});await home('Mailbox/native back');
 await hub.locator('.ahn-header [data-action=stats]').click();await page.locator('#statsBack').waitFor({state:'visible'});await page.locator('#statsBack [data-close]').click();await home('Settings/X');
 await hub.locator('[data-lh-wallet]').click();await page.locator('#supportBack').waitFor({state:'visible'});await back();await page.locator('#supportBack').waitFor({state:'hidden'});await home('Wallet / Support / Back');
 if(faction){await hub.locator('[data-lh-faction-route]').click();await page.locator('#factionHQBack').waitFor({state:'visible'});await back();await home('Faction HQ/Back');}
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
