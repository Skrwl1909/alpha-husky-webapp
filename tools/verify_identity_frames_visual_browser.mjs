/** Real Home/Command/Field Record on controlled identity fixtures; never production player data. */
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
const origin='https://app.alphahusky.win';
const rawAnimated='https://res.cloudinary.com/dnjwvxinh/image/upload/v1767009222/skins/token_supporter.webp';
const staticAnimated=rawAnimated.replace('/image/upload/','/image/upload/pg_1,f_webp,q_auto,c_limit,w_768/');
const base=process.env.BASELINE==='1';
const shots=process.env.IDENTITY_FRAME_SHOTS; if(shots)mkdirSync(shots,{recursive:true});
const frameUrl='/assets/tactical-honors/v2/512px/tops_fracture_vanguard_frame.webp';
const fixture=JSON.parse(readFileSync('tools/fixtures/premium-v3/survival-settle.json','utf8'));
const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const cache=new Map();
const get=p=>{if(!cache.has(p))cache.set(p,readFileSync(p));return cache.get(p)};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
try{
for(const [width,height,client] of [[320,580,'telegram'],[390,820,'telegram'],[430,920,'telegram']].filter(row=>!process.env.ONLY_WIDTH || row[0]===Number(process.env.ONLY_WIDTH))){
 const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce'});
 page.setDefaultTimeout(9000);
 const logs=[], writes=[], errors=[];
 let mode='ready', skin='frostborn', player=41, framed=true;
 let faction='rogue_byte',tag='test_signal',tagName=width===320?'A very long earned identity tag from the Pack':'Signal Keeper';
 let aura=null,wallet=false,holder=false;
 if(width===430)faction='echo_wardens';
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
    if(p==='/webapp/profile')return reply({ok:true,profile:{id:player,uid:String(player),nickname:name(),level:11,faction,...(framed?{frameUrl,frameKey:'tops_fracture_vanguard_frame'}:{}),activeTag:tag,displayTag:tagName,activeTitle:tag?'test_title':'',displayTitle:tag?'Pack Vanguard':'',activeAura:aura,weeklyAura:null,howlSignal:{active:false},skin:process.env.FULL_SKIN?{key:'token_supporter',img:rawAnimated}:skin==='default'?null:{key:'frostborn',img:'/assets/skins/frostborn_skin.webp'}}});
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
    if(p==='/webapp/faction/hq/state')return reply({ok:true,data:{faction,level:2,treasury:{bones:40,scrap:12},membersCount:2,factionMembersPreview:[{uid:String(player),name:name(),level:11,isYou:true,frame_url:frameUrl,skin:{key:'frostborn',img:'/assets/skins/frostborn_skin.webp'}},{uid:'91',name:'Other Member',level:4,isYou:false,skin:{key:'lunarhowl',img:'/assets/skins/lunarhowl_skin.webp'}}],nextUpgradeCost:{bones:300,scrap:100},myContribution:{hqDonationCount:0},snapshot:{},social:{}}});
    if(p==='/webapp/tactical-foundation/shattered-front')return reply({schema:'shattered-front.v1',available:true,dominantFaction:null,nextResolutionAt:Math.floor(Date.now()/1000)+20000,sectors:[]});
    if(p==='/mobile/profile/state')return reply({gameUserId:String(player),profileStatus:'alpha_account_readonly'});
    if(p==='/webapp/player/profile')return reply({ok:true,player:{uid:String(player),name:name(),faction,level:11,skin:{key:skin,img:skin==='frostborn'?'/assets/skins/frostborn_skin.webp':'/assets/skins/lunarhowl_skin.webp'},...(framed?{frame:{url:frameUrl}}:{}),fieldRecord:{marks:[]},social:{can_howl:true}}});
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

 const avatar=hub.locator('[data-ah4-avatar]');
 const frame=hub.locator('#player-frame');
 const checkCompact=async(label,has)=>{
   await avatar.waitFor({state:'visible'});
   await avatar.evaluate(e=>e.decode());
   const info=await avatar.evaluate(e=>{const c=getComputedStyle(e),b=e.getBoundingClientRect();return {w:b.width,h:b.height,radius:c.borderRadius,clip:c.clipPath,border:c.borderTopWidth,shadow:c.boxShadow,background:c.backgroundColor,src:e.getAttribute('src')};});
   assert.equal(info.w,info.h,label+' compact crop is square');
   assert(info.radius!=='50%'&&info.clip==='none',label+' no circular clipping');
   assert.equal(info.shadow,'none',label+' no redundant inset outline');
   assert.equal(info.border,has?'0px':'1px',label+' one edge only');
   assert(info.src.includes(skin==='frostborn'?'frostborn-avatar':'lunarhowl-avatar'),label+' actual correct identity art');
   if(has){assert.equal(await frame.getAttribute('src'),frameUrl);await frame.evaluate(e=>e.decode());assert.equal(await frame.evaluate(e=>getComputedStyle(e).objectFit),'contain');assert.equal(await frame.evaluate(e=>getComputedStyle(e).boxShadow),'none');}
   else assert.equal(await frame.getAttribute('src'),null,label+' no frame asset for unequipped');
   const bounds=await hub.evaluate(e=>({w:e.scrollWidth,client:e.clientWidth,frame:document.querySelector('#player-frame').getBoundingClientRect().width}));
   assert(bounds.w<=bounds.client+1,label+' no horizontal overflow');
   if(shots)await page.screenshot({path:shots+'/'+width+'-'+label+'.png'});
   console.log('PASS',width,label,JSON.stringify(info));
 };
 const showProfile=async(label,has)=>{
   await hub.locator('.ah4-identity:visible').click();
   const profile=page.locator('#playerProfileBack');
   await profile.waitFor({state:'visible'});
   const visual=profile.locator('.pp-visual');
   await visual.locator('.pp-identity-portrait').waitFor({state:'visible'});
   await visual.locator('.pp-identity-portrait').evaluate(e=>e.decode());
   const info=await visual.evaluate(e=>{const w=e.querySelector('.pp-skin-window'),s=getComputedStyle(w),b=e.getBoundingClientRect();return {w:b.width,h:b.height,border:s.borderTopWidth,radius:s.borderRadius,before:getComputedStyle(e,'::before').content,after:getComputedStyle(e,'::after').content,frame:!!e.querySelector('.pp-frame'),src:e.querySelector('.pp-identity-portrait').getAttribute('src')};});
   assert(info.h>info.w,label+' rectangular full portrait');
   assert.equal(info.frame,has);assert.equal(info.border,'0px',label+' no second inner border');
   assert.equal(info.after,'none');
   assert.equal(info.before,has?'none':'""',label+' single/default edge only');
   assert(info.src.includes(skin==='frostborn'?'frostborn-portrait':'lunarhowl-portrait'));
   if(has){const img=profile.locator('.pp-frame');assert.equal(await img.getAttribute('src'),frameUrl);await img.evaluate(e=>e.decode());assert.equal(await img.evaluate(e=>getComputedStyle(e).objectFit),'contain');}
   if(shots)await page.screenshot({path:shots+'/'+width+'-'+label+'.png'});
   console.log('PASS',width,label,JSON.stringify(info));
   await profile.locator('.pp-close').click();
   await profile.waitFor({state:'hidden'});
 };
 await page.waitForFunction(()=>document.querySelector('[data-ah4-name]')?.textContent.includes('41')&&document.querySelector('#player-frame')?.getAttribute('src'));
 await checkCompact('home-framed',true);
 await hub.locator('.lh-primary [data-go=hub]').click();
 await page.waitForFunction(()=>document.querySelector('#hubBack').dataset.homeView==='hub');
 await checkCompact('command-framed',true);
 await hub.locator('[data-lh-faction-route]').click();
 const hq=page.locator('#factionHQRoot');await hq.waitFor({state:'visible'});
 await hq.locator(`button[onclick*="_switchView('pack')"]:visible`).first().click();
 const rows=hq.locator('.hq-member-row:visible');
 await rows.first().waitFor({state:'visible'});
 assert.equal(await rows.count(),2);
 const roster=await rows.evaluateAll(rs=>rs.map(r=>{const v=r.querySelector('.hq-member-visual'),a=v.querySelector('.hq-member-img'),f=v.querySelector('.hq-member-frame');let c=getComputedStyle(v),ac=getComputedStyle(a),b=v.getBoundingClientRect();return {w:b.width,h:b.height,bg:c.backgroundColor,radius:c.borderRadius,avatarRadius:ac.borderRadius,avatarWidth:ac.width,frame:f?.getAttribute('src')??null,fit:f?getComputedStyle(f).objectFit:null};}));
 assert.equal(roster[0].frame,frameUrl);assert.equal(roster[0].bg,'rgba(0, 0, 0, 0)');assert.equal(roster[0].radius,'0px');assert.equal(roster[0].avatarRadius,'0px');assert.equal(roster[0].avatarWidth,'32px');assert.equal(roster[0].fit,'contain');
 assert.equal(roster[1].frame,null);assert.equal(roster[1].w,roster[1].h);assert.equal(roster[1].radius,'2px');
 await rows.first().scrollIntoViewIfNeeded();if(shots)await page.screenshot({path:shots+'/'+width+'-hq-roster.png'});console.log('PASS',width,'HQ roster',JSON.stringify(roster));
 await page.evaluate(()=>window.nativeBack());await hq.waitFor({state:'hidden'});
 await page.waitForFunction(()=>document.querySelector('#hubBack').dataset.homeView==='hub');
 await showProfile('profile-framed',true);
 await hub.locator('[data-hub-close-command]').click();
 await page.waitForFunction(()=>document.querySelector('#hubBack').dataset.homeView==='hero');
 // Same account unequips in authoritative read fixture. No writes invoked.
 framed=false;await page.evaluate(()=>loadProfile({afterCurrent:true}));
 await page.waitForFunction(()=>!document.querySelector('#player-frame').hasAttribute('src'));
 await checkCompact('home-none',false);
 await hub.locator('.lh-primary [data-go=hub]').click();
 await page.waitForFunction(()=>document.querySelector('#hubBack').dataset.homeView==='hub');
 await checkCompact('command-none',false);
 await showProfile('profile-none',false);
 await hub.locator('[data-hub-close-command]').click();
 await page.waitForFunction(()=>document.querySelector('#hubBack').dataset.homeView==='hero');
 framed=true;await page.evaluate(()=>loadProfile({afterCurrent:true}));
 await page.waitForFunction(()=>document.querySelector('#player-frame').hasAttribute('src'));
 // New authenticated account with no frame must not inherit first account's prior frame.
 player=42;skin='default';framed=false;faction=null;tag='';
 await page.evaluate(()=>{Telegram.WebApp.initData='fixture-B';Telegram.WebApp.initDataUnsafe.user.id=42;dispatchEvent(new Event('pageshow'));});
 await page.waitForFunction(()=>document.querySelector('[data-ah4-name]')?.textContent.includes('42')&&!document.querySelector('#player-frame').hasAttribute('src'));
 await checkCompact('switch-account-none',false);
 assert.deepEqual(writes,[],'fixture validation performs no mutations');
 assert.deepEqual(errors,[]);
 await page.close();
}
}finally{await browser.close();}
