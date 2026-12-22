/** Real application entry point and real components; only API/SDK are controlled fixtures.
 * BASELINE=1 runs the cold boot reproduction, not a production player session. */
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
const origin='https://app.alphahusky.win';
const base=process.env.BASELINE==='1';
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
 page.on('pageerror',e=>errors.push(e.message));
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
    if(p==='/webapp/profile')return reply({ok:true,profile:{id:player,nickname:'Hero '+player,level:11,faction:'rogue_byte',skin:skin==='default'?null:{key:'frostborn',img:'/assets/skins/frostborn_skin.webp'}}});
    if(p==='/webapp/state')return reply({ok:true,regionsUnlocked:['chain'],profile:{faction:'rogue_byte'},keyFragments:0,sigils:{}});
    if(p==='/webapp/tutorial/state')return reply({ok:true,data:{exists:false,started:false,finished:true,completed_steps:[],optional_skips:[],first_signal:{eligible:false,state:'COMPLETED'}}});
    if(p==='/webapp/campaign/state')return reply({ok:true,show:false,eligible:false,reason:'fixture'});
    if(p==='/webapp/cta/state'){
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
    if(p.includes('/start')||p.includes('/settle')||p.includes('/complete')||p.includes('/claim'))writes.push(p);
    return reply({ok:false,reason:'fixture_unused'});
  }
  if(u.origin!==origin)return r.abort();
  const path=decodeURIComponent(p.slice(1))||'index.html';
  if(!resolve(path).startsWith(resolve('.')+'/')||!existsSync(path))return r.fulfill({status:404});
  return r.fulfill({body:get(path),contentType:MIME[extname(path)]||'application/octet-stream'});
 });
 await page.goto(origin+'/'+(process.env.DEEP||''),{waitUntil:'domcontentloaded'});
 const hub=page.locator('#hubBack');
 await hub.waitFor({state:'visible'});
 const report=()=>page.evaluate(()=>({root:document.body.classList.contains('ah-home-active'),signal:document.querySelector('#ahnSignalLoading')?.dataset.state,stack:[...window.AH_NAV.stack],campaign:!!window.__campaignInited,routeBound:!!window.__ahHomeNavBound,legacyBound:!!window.__ahLegacyHomeNavBound,cover:document.getElementById('hubBack').inert,hero:document.querySelector('[data-lh-hero]')?.getAttribute('src')}));
 if(base){
   await page.waitForFunction(()=>['error','none','ready'].includes(document.querySelector('#ahnSignalLoading')?.dataset.state));
   console.log('BASELINE cold objective',await report(),logs.filter(p=>/tutorial\/state|campaign\/state|cta\/state/.test(p)));
   await hub.locator('.lh-primary [data-go="map"]').click();
   await page.locator('#mapBack').waitFor({state:'visible'});
   await page.evaluate(()=>window.closeMapCanonical());
   console.log('BASELINE after map close',await report(),await hub.isVisible());
   await page.close();continue;
 }
 if(process.env.COLD){
   const expected={offline:'network',auth:'session',invalid:'contract',none:'none'}[mode];
   if(mode==='none'){await page.waitForFunction(()=>StoryDelivery.hubObjectiveState()!=='unknown');assert.equal(await page.evaluate(()=>CTA.getState()?.primary),null);}
   else await page.waitForFunction(expected=>document.querySelector('#ahnSignalLoading')?.dataset.state===expected,expected);
   console.log('COLD PASS',mode,await report()); await page.close();continue;
 }
 await page.waitForFunction(()=>['none','ready'].includes(document.querySelector('#ahnSignalLoading')?.dataset.state));
 console.log('BOOT',width,await report(),logs.filter(p=>/tutorial\/state|campaign\/state|cta\/state/.test(p)));
 const home=async(label)=>{
   await page.waitForFunction(()=>document.body.classList.contains('ah-home-active')&&document.getElementById('hubBack').style.display==='flex'&&!document.getElementById('hubBack').inert);
   assert.equal(await page.evaluate(()=>document.querySelector('#hubBack [data-ah4-name]').textContent),'Hero '+player);
   const hit=await hub.locator('.lh-primary [data-go=hub]').evaluate(e=>{let b=e.getBoundingClientRect();let t=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return {ok:e.contains(t),target:t?.outerHTML.slice(0,180)}});
   assert(hit.ok,'Home dock must be actionable: '+label+JSON.stringify(hit));
   console.log('PASS',width,label,JSON.stringify(await report()));
 };
 const back=()=>page.evaluate(()=>{if(window.nativeBack)window.nativeBack();else window.AlphaNav.back('browser-test')});
 const dock=key=>hub.locator('.lh-primary [data-go="'+key+'"]').click();
 const drawer=async()=>{await hub.locator('.lh-secondary [data-hub-open-systems]').click();await hub.locator('#hubSystemsDrawer').waitFor({state:'visible'});};
 if(process.env.DEEP){
   const target=page.locator(process.env.DEEP.includes('mailbox')?'#mailboxBack':'#qBack');
   await target.waitFor({state:'visible'});await back();await target.waitFor({state:'hidden'});await home('deep link and return');await page.close();continue;
 }
 await home('cold boot');
 if(process.env.OBJECTIVE){
   const state=await page.evaluate(()=>StoryDelivery.getState());
   console.log('OBJECTIVE TARGET',state?.id,state?.target);
   assert.equal(state.target.type,'missions');
   const button=hub.locator('#hubStoryRoot button.ahs-story-go:visible, #hubStoryRoot button.ah4-objective-action:visible').first();
   await button.click();await page.locator('#missionsBack').waitFor({state:'visible'});await back();await home('confirmed Next Objective / back');assert.deepEqual(writes,[]);await page.close();continue;
 }
 
 if(client==='telegram'){
   const safe=await hub.evaluate(el=>{const h=el.querySelector('.ahn-header .ah4-identity').getBoundingClientRect(),d=el.querySelector('.lh-primary').getBoundingClientRect();return {header:h.top,dock:d.bottom,chrome:Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ah-chrome-top'))||0}});
   assert(safe.header>=safe.chrome-1 && safe.dock<=height+1,JSON.stringify(safe));
 }
 await dock('hub');await hub.locator('#hubSystemsDrawer').waitFor({state:'visible'});await dock('hub');await home('Hub dock toggle');
 
 await dock('map');await page.locator('#mapBack').waitFor({state:'visible'});await back();await page.locator('#mapBack').waitFor({state:'hidden'});await home('map/native back');
 await dock('map');await page.locator('#mapBack').waitFor({state:'visible'});await page.locator('#ahBottomNav [data-go=hub]').click();await page.locator('#mapBack').waitFor({state:'hidden'});await home('map/global Hub');
 await dock('missions');await page.locator('#missionsBack').waitFor({state:'visible'});await page.locator('#closeMissions').click();await home('missions/X');
 await dock('tactical_ops');await page.locator('#tacticalOpsRoot').waitFor({state:'visible'});await back();await page.locator('#tacticalOpsRoot').waitFor({state:'hidden'});await home('Tactical/native back');
 await dock('quests');await page.locator('#qBack').waitFor({state:'visible'});await page.locator('#qClose').click();await home('quests/X');
 await drawer();await back();await hub.locator('#hubSystemsDrawer').waitFor({state:'hidden'});await home('directory/native back');
 await drawer();await hub.locator('#hubSystemsDrawer [data-hub-route=factions]').click();await page.locator('#factionHQBack').waitFor({state:'visible'});await back();await home('Faction HQ/native back');
 await hub.locator('.ahn-header [data-action=profile]').click();await page.locator('#playerProfileBack').waitFor({state:'visible'});await page.locator('#playerProfileBack .pp-close').click();await home('Profile/X');
 await hub.locator('.ahn-header [data-action=mailbox]').click();await page.locator('#mailboxBack').waitFor({state:'visible'});await back();await page.locator('#mailboxBack').waitFor({state:'hidden'});await home('Mailbox/native back');
 await hub.locator('.ahn-header [data-action=stats]').click();await page.locator('#statsBack').waitFor({state:'visible'});await page.locator('#statsBack [data-close]').click();await home('Settings/X');
 await drawer();await hub.locator('#hubSystemsDrawer [data-action=character]').click();await page.locator('#charBack').waitFor({state:'visible'});await page.locator('#charBack [data-action=skins]').click();await page.locator('#avatarBack').waitFor({state:'visible'});if(width===390){await page.locator('#avatarBack [data-skin=frostborn]').click();await page.locator('#avatarBack #equipSkin').click();await page.locator('#avatarBack').waitFor({state:'hidden'});await page.waitForFunction(()=>document.querySelector('[data-lh-hero]')?.getAttribute('src')?.includes('frostborn'));}else await back();await page.locator('#avatarBack').waitFor({state:'hidden'});await home('Character/Skins/native back');
 await drawer();await hub.locator('[data-hub-close-systems]').click();await home('directory/X');
 // Warm offline/error must not invent an objective. Explicit refresh reports transport/contract failures.
 if(width===390){
   await page.waitForFunction(()=>StoryDelivery.hubObjectiveState()!=='unknown');
   mode='offline';assert.equal(await page.evaluate(()=>StoryDelivery.refreshReturn()),false);assert.equal(await page.evaluate(()=>StoryDelivery.hubObjectiveIssue()),'network');
   mode='auth';assert.equal(await page.evaluate(()=>StoryDelivery.refreshReturn()),false);assert.equal(await page.evaluate(()=>StoryDelivery.hubObjectiveIssue()),'session');
   mode='invalid';assert.equal(await page.evaluate(()=>StoryDelivery.refreshReturn()),false);assert.equal(await page.evaluate(()=>StoryDelivery.hubObjectiveIssue()),'contract');
   mode='none';assert.equal(await page.evaluate(()=>StoryDelivery.refreshReturn()),true);
   mode='ready';assert.equal(await page.evaluate(()=>StoryDelivery.refreshReturn()),true);
   await home('offline / auth / response / reconnect');
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.querySelector('[data-lh-hero]')?.getAttribute('src')?.includes('frostborn'));
   await home('resume session');
   // Change transport identity before the boot entry; no stale skin/name can be shown as the new owner.
   player=42;skin='default';
   await page.evaluate(()=>{Telegram.WebApp.initData='fixture-B';Telegram.WebApp.initDataUnsafe.user.id=42;dispatchEvent(new Event('pageshow'));});
   await page.waitForFunction(()=>document.querySelector('#hubBack [data-ah4-name]')?.textContent==='Hero 42' && document.querySelector('[data-lh-hero]')?.getAttribute('src')?.includes('lunarhowl'));
   await home('account change');
 
 }
 assert.deepEqual(writes,width===390?['/webapp/skins/equip']:[],'Unintended gameplay writes');
 console.log('FULL PASS',width,'errors',errors.slice(0,7));
 await page.close();
}
}finally{await browser.close();}
