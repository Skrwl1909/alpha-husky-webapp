/** Real application entry point and real components; only API/SDK are controlled fixtures.
 * BASELINE=1 runs the cold boot reproduction, not a production player session. */
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
const origin='https://app.alphahusky.win';
const rawAnimated='https://res.cloudinary.com/dnjwvxinh/image/upload/v1767009222/skins/token_supporter.webp';
const staticAnimated=rawAnimated.replace('/image/upload/','/image/upload/pg_1,f_webp,q_auto,c_limit,w_768/');
const base=false; const registry=JSON.parse('{'+readFileSync('js/player_identity_art.js','utf8').split('const art = {')[1].split('};')[0].trim().replace(/,\s*$/,'')+'}');
const shots=process.env.HERO_SHOTS; if(shots)mkdirSync(shots,{recursive:true});
const fixture=JSON.parse(readFileSync('tools/fixtures/premium-v3/survival-settle.json','utf8'));
const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const cache=new Map();
const get=p=>{if(!cache.has(p))cache.set(p,readFileSync(p));return cache.get(p)};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
try{
for(const [width,height,client,caseSkin] of JSON.parse(process.env.CASES||'[[390,844,"telegram","iron_howler"]]').filter(row=>!process.env.ONLY_WIDTH || row[0]===Number(process.env.ONLY_WIDTH))){
 const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500,reducedMotion:process.env.REDUCED?'reduce':'no-preference'});
 page.setDefaultTimeout(9000);
 const logs=[], writes=[], errors=[];
 let mode=process.env.COLD||'ready', skin=caseSkin, player=41;
 let faction='rogue_byte',tag='test_signal',tagName=width===320?'A very long earned identity tag from the Pack':'Signal Keeper';
 let aura=process.env.AURA?{key:"alpha_signal_core",label:"Alpha Signal Core"}:null,wallet=true,holder=width===430;
 if(width===430){faction='echo_wardens';}
 if(width===1280){aura=null;tag='';tagName='';wallet=false;faction=null;}
 const name=()=>width===320?'Hero With A Long Callsign '+player:'Hero '+player;
 const assetReads=[],started=Date.now();
 
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.text().includes('[AH_NAV]'))console.log(m.text());});
 await page.addInitScript(({client,saveData})=>{
  if(saveData&&navigator.connection)Object.defineProperty(navigator.connection,'saveData',{get:()=>true}); Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>8}); Object.defineProperty(navigator,'deviceMemory',{get:()=>8}); if(client==='telegram')window.Telegram={WebApp:{isFullscreen:true,safeAreaInset:{top:34,bottom:24,left:5,right:5},contentSafeAreaInset:{top:72,bottom:20,left:8,right:8},initData:'fixture-A',initDataUnsafe:{user:{id:41}},ready(){},expand(){},onEvent(){},offEvent(){},BackButton:{show(){},hide(){},onClick(fn){window.nativeBack=fn}}}};
  else sessionStorage.setItem('ah.browser.guest.v1',JSON.stringify({token:'guest-A',expiresAt:Date.now()+3600000,authMode:'guest'}));
 },{client,saveData:!!process.env.SAVEDATA});
 await page.route('**/*',async r=>{
  const req=r.request(),u=new URL(req.url()),p=u.pathname;
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST,OPTIONS'};
  const reply=(json,status=200)=>r.fulfill({json,status,headers});
  if(u.hostname==='api.alphahusky.win'){
    if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
    logs.push(p);
    if(p==='/webapp/profile')return reply({ok:true,profile:{id:player,nickname:name(),level:11,faction,activeTag:tag,displayTag:tagName,activeTitle:tag?'test_title':'',displayTitle:tag?'Pack Vanguard':'',activeAura:aura,weeklyAura:null,howlSignal:{active:false},skin:skin==='hearthkeeper'?{key:'lunarhowl',img:registry.lunarhowl.sources[0]}:{key:skin,img:registry[skin].sources[0]},...(skin==='hearthkeeper'?{privateVisualSkin:{key:'hearthkeeper',img:'/assets/skins/hearthkeeper_skin.webp'},recognition:{key:'heart_of_the_pack',skin:'hearthkeeper',skinEquipped:true}}:{})}});
    if(p==='/webapp/state')return reply({ok:true,regionsUnlocked:['chain'],profile:{faction},keyFragments:0,sigils:{}});
    if(p==='/webapp/tutorial/state')return reply({ok:true,data:{exists:false,started:false,finished:true,completed_steps:[],optional_skips:[],first_signal:{eligible:false,state:'COMPLETED'}}});
    if(p==='/webapp/campaign/state')return reply({ok:true,show:false,eligible:false,reason:'fixture'});
    if(p==='/webapp/cta/state'){
      if(process.env.SLOW) await new Promise(r=>setTimeout(r,1800));
      if(mode==='offline')return r.abort('internetdisconnected');
      if(mode==='auth')return reply({ok:false,reason:'UNAUTHORIZED'},401);
      if(mode==='invalid')return reply({ok:true,data:{}});
      return reply({ok:true,data:{primary:mode==='none'?null:{kind:process.env.SAVED_OP?'contracts_claim_ready':'mission_ready',title:'Mission ready',subtitle:'Review the route',target:{type:'missions'}},highlights:[],serverTs:Math.floor(Date.now()/1000)}});
    }
    if(p==='/webapp/missions/state')return reply({ok:true,data:{firstSignal:{eligible:false,state:'COMPLETED'},offers:[],active:null}});
    if(p==='/webapp/tactical-foundation/state')return reply((mode==='none'||process.env.OBJECTIVE)?{ok:true,data:{foundationStage:'UNAVAILABLE',operations:{}}}:process.env.SAVED_OP?{...fixture,data:{...fixture.data,activeRunId:'fixture-saved-run'}}:fixture);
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
  if(u.origin!==origin){ if(u.hostname==='res.cloudinary.com' && registry[skin]?.sources.some(s=>s.includes('res.cloudinary') && u.pathname.endsWith(new URL(s).pathname.split('/').at(-1)))){const body=get('assets/living_hero/skins_v2/'+skin+'/'+skin+'_static_fallback.webp'); return r.fulfill({body,contentType:'image/webp'});}
    if(process.env.FULL_SKIN && u.href===staticAnimated){const data=readFileSync('/tmp/hero-art/static-token_supporter.webp');assetReads.push({path:u.href,bytes:data.length});return r.fulfill({body:data,contentType:'image/webp'});}
    if(process.env.FULL_SKIN && u.href===rawAnimated)assetReads.push({path:u.href,bytes:0});
 
    if(p.endsWith('alpha_signal_core_aura.png')){const data=readFileSync('/tmp/alpha_signal_core_aura.png');assetReads.push({path:p,bytes:data.length});return r.fulfill({body:data,contentType:'image/png'});}
    if(p.endsWith('moon_static_aura.png')){const data=readFileSync('/tmp/moon_static_aura.png');assetReads.push({path:p,bytes:data.length});return r.fulfill({body:data,contentType:'image/png'});}
    return r.abort();
  }
  const path=decodeURIComponent(p.slice(1))||'index.html';
  if(!resolve(path).startsWith(resolve('.')+'/')||!existsSync(path))return r.fulfill({status:404});
  if(process.env.FAIL_RIG && path.includes('skins_v2/') && path.endsWith('.json'))return r.fulfill({status:503}); const data=get(path);
  if(/home_sanctum|living_hero|frontier_command_chamber|\/auras\/|lunarhowl_skin|frostborn_skin|player_identity\/v1\//.test(path))assetReads.push({path,bytes:data.length});
  return r.fulfill({body:data,contentType:MIME[extname(path)]||'application/octet-stream'});
 });
 await page.goto(origin+'/'+(process.env.DEEP||'?homeEvo=sanctum&livingHeroV2=1&hearthLiving=1'),{waitUntil:'domcontentloaded'});

 const expected=process.env.EXPECT||'v2';
 await page.waitForFunction(()=>document.querySelector('[data-lh-stage]')?.dataset.art==='ready');
 if(expected==='v2'){
   try {await page.waitForSelector('canvas[data-ah-living-full-body]',{state:'visible',timeout:12000});} catch(e){console.log(await page.evaluate(()=>({diag:window.AlphaLivingHero?.getDiagnostics(),stage:document.querySelector('[data-lh-stage]')?.outerHTML.slice(0,500),art:window.AHPlayerIdentity?.resolve(window.AHPlayerIdentity.currentRecord(),{variant:'fullBody',privateSelf:true}),record:window.AHPlayerIdentity?.currentRecord()})));throw e}
   if(process.env.PASSIVE)await page.waitForTimeout(3500); const samples=await page.evaluate(async()=>{const a=[];for(let i=0;i<18;i++){const c=document.querySelector('canvas[data-ah-living-full-body]');if(!c)break;const m=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let hash=0,n=0,ymax=0;for(let j=0;j<m.length;j+=4){if(m[j+3]>20){n++;ymax=Math.floor(j/4/c.width);hash=(hash*31+m[j]+m[j+1]*3+m[j+2]*7+m[j+3])|0;}}a.push({hash,n,ymax}); await new Promise(r=>setTimeout(r,200));}return a});
   assert.ok(samples.length>=18,JSON.stringify(samples));
   assert.ok(new Set(samples.map(x=>x.hash)).size>3);
   const info=await page.evaluate(()=>{const c=document.querySelector('canvas[data-ah-living-full-body]'); const s=document.querySelector('[data-lh-stage]'); const rect=c.getBoundingClientRect(); return {diag:window.AlphaLivingHero.getDiagnostics(),skin:c.dataset.ahLivingCanvas,rect:{x:rect.x,y:rect.y,w:rect.width,h:rect.height},scroll:document.documentElement.scrollWidth,width:innerWidth,posterOpacity:getComputedStyle(document.querySelector('[data-lh-hero]')).opacity,stage:s.dataset.art,sanctum:document.querySelector('#hubBack').dataset.homeEvo??null,sanctumMetrics:window.__ahHomeSanctumV11?.metrics(),auraKey:s.dataset.auraKey,globals:[!!window.AlphaSilhouetteAuraV11,!!window.AlphaSanctumStandard,!!window.__ahHomeSanctumV11],query:location.search,atmosphere:document.querySelector('.lh-first-view')?.dataset.atmosphere}});
   assert.equal(info.skin,skin);assert.ok(info.scroll<=info.width+1);assert.equal(info.posterOpacity,'0');
   if(process.env.SAVED_OP)await page.waitForFunction(()=>document.querySelector('[data-adaptive-signal]')?.dataset.kind==='resume',{},{timeout:9000});
   const grounding=await page.evaluate(()=>{
     const stage=document.querySelector('[data-lh-stage]'),first=document.querySelector('.lh-first-view'),c=document.querySelector('canvas[data-ah-living-full-body]'),fallback=document.querySelector('img[data-ah-living-fallback]'),shoe=document.querySelector('[data-ah-hero-contact]'),tap=c?.parentElement;
     const cr=c.getBoundingClientRect(),sr=stage.getBoundingClientRect(),fr=first.getBoundingClientRect(),ir=fallback.getBoundingClientRect(),dock=document.querySelector('.lh-primary').getBoundingClientRect();
     const bounds=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let minX=c.width,minY=c.height,maxX=0,maxY=0;for(let i=3;i<bounds.length;i+=4){if(bounds[i]>20){const j=(i-3)/4,x=j%c.width,y=Math.floor(j/c.width);minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)}}
     const x=cr.left+minX/c.width*cr.width,rx=cr.left+(maxX+1)/c.width*cr.width,y=cr.top+minY/c.height*cr.height,by=cr.top+(maxY+1)/c.height*cr.height;
     return {silhouette:{x,rx,y,by,h:by-y},scene:{h:fr.height,top:fr.top,bottom:fr.bottom},stage:{h:sr.height,top:sr.top,bottom:sr.bottom},dock:dock.top,soleClear:sr.bottom-by,earClear:y-sr.top,parity:[cr.x-ir.x,cr.y-ir.y,cr.width-ir.width,cr.height-ir.height],contact:Array.from(shoe.children).map(e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height}}),occupancy:(by-y)/fr.height};
   });
   assert.ok(grounding.silhouette.x>=-0.5 && grounding.silhouette.rx<=width+.5,JSON.stringify(grounding));
   assert.ok(grounding.earClear>=39&&grounding.soleClear>=20,JSON.stringify(grounding));
   assert.ok(grounding.parity.every(x=>Math.abs(x)<.5),JSON.stringify(grounding.parity));
   assert.equal(grounding.contact.length,2);
   if(shots)await page.screenshot({path:shots+'/'+skin+'-'+width+'.png'});
   console.log('FULLBODY PASS',JSON.stringify({width,height,client,skin,info,sampleFrames:samples.length,distinct:new Set(samples.map(x=>x.hash)).size,grounding,yRange:[Math.min(...samples.map(x=>x.ymax)),Math.max(...samples.map(x=>x.ymax))],assetReads:assetReads.filter(x=>x.path.includes('living_hero')).length,errors,paths:assetReads.filter(x=>x.path.includes('home_sanctum'))}));
   if(process.env.MOTION_ROI){
     const rig=JSON.parse(readFileSync('assets/living_hero/skins_v2/'+skin+'/rig.json','utf8'));
     const boxes={eyes:rig.parts.blink_closed,earL:rig.parts.ear_left,earR:rig.parts.ear_right,head:rig.parts.head};
     const motion=await page.evaluate(async ({boxes,beforeWidth})=>{
       const hero=document.querySelector('canvas[data-ah-living-full-body]'),afterWidth=hero.getBoundingClientRect().width;
       const scales={before:beforeWidth/640,after:afterWidth/640},out={before:{},after:{}},theBoxes={};
       for(const [name,b] of Object.entries(boxes)){
         // Include surrounding fur and bounded micro-motion; same authored ROI at both displayed scales.
         const pad=8;theBoxes[name]={x:Math.max(0,b.x-pad),y:Math.max(0,b.y-pad),w:b.w+pad*2,h:b.h+pad*2};
       }
       for(const [kind,scale] of Object.entries(scales))for(const [name,b] of Object.entries(theBoxes)){const c=document.createElement('canvas');c.width=Math.round(b.w*scale);c.height=Math.round(b.h*scale);out[kind][name]={c,ctx:c.getContext('2d',{willReadFrequently:true}),prior:null,first:null,consecutive:[],fromStart:[]};}
       let samples=0;
       for(let i=0;i<84;i++){
         if(!hero.isConnected)break;
         for(const kind of Object.keys(scales))for(const [name,b] of Object.entries(theBoxes)){
           const o=out[kind][name];o.ctx.clearRect(0,0,o.c.width,o.c.height);o.ctx.drawImage(hero,b.x,b.y,b.w,b.h,0,0,o.c.width,o.c.height);const pixels=o.ctx.getImageData(0,0,o.c.width,o.c.height).data;
           function count(old){let n=0;for(let j=0;j<pixels.length;j+=4){if(Math.max(Math.abs(pixels[j]-old[j]),Math.abs(pixels[j+1]-old[j+1]),Math.abs(pixels[j+2]-old[j+2]),Math.abs(pixels[j+3]-old[j+3]))>=20)n++;}return n;}
           if(o.prior)o.consecutive.push(count(o.prior));if(o.first)o.fromStart.push(count(o.first));else o.first=new Uint8ClampedArray(pixels);
           o.prior=new Uint8ClampedArray(pixels);
         }
         samples++;await new Promise(r=>setTimeout(r,100));
       }
       const res={samples,beforeWidth,afterWidth,scales,roi:{},stillActive:hero.isConnected};
       for(const kind of Object.keys(scales)){res.roi[kind]={};for(const [name,o] of Object.entries(out[kind])){const sorted=o.consecutive.sort((a,b)=>a-b);res.roi[kind][name]={sampledPixels:o.c.width*o.c.height,peakConsecutive:Math.max(...sorted),p90Consecutive:sorted[Math.floor(sorted.length*.9)]||0,peakFromStart:Math.max(...o.fromStart)};}}
       return res;
     },{boxes,beforeWidth:Number(process.env.BEFORE_WIDTH||400.78125)});
     assert.ok(motion.samples>=70&&motion.stillActive);
     assert.ok(motion.roi.after.head.peakConsecutive>0&&motion.roi.after.eyes.peakConsecutive>0);
     console.log('DISPLAY_SCALE_MOTION_ROI_PASS',JSON.stringify(motion));
   }
   if(process.env.SWITCH){
     const next=skin==='hearthkeeper'?'iron_howler':'hearthkeeper';
     const sceneBefore=await page.evaluate(()=>({node:document.querySelector('.lh-first-view')?.outerHTML.slice(0,110),bg:getComputedStyle(document.querySelector('.lh-first-view'),'::before').backgroundImage.length,documentTime:performance.timeOrigin}));
     skin=next;
     const result=await page.evaluate(()=>window.loadProfile({afterCurrent:true}));
     assert.equal(result,true);
     await page.waitForSelector('canvas[data-ah-living-canvas="'+next+'"][data-ah-living-full-body]',{state:'visible',timeout:14000});
     const sceneAfter=await page.evaluate(()=>({node:document.querySelector('.lh-first-view')?.outerHTML.slice(0,110),bg:getComputedStyle(document.querySelector('.lh-first-view'),'::before').backgroundImage.length,documentTime:performance.timeOrigin,instances:window.AlphaLivingHero.getDiagnostics().activeInstances,avatar:document.querySelector('[data-ah4-avatar]').getAttribute('src'),skin:document.querySelector('canvas[data-ah-living-full-body]').dataset.ahLivingCanvas}));
     assert.equal(sceneAfter.documentTime,sceneBefore.documentTime);
     assert.ok(sceneAfter.bg>20&&sceneAfter.instances===1&&sceneAfter.skin===next&&sceneAfter.avatar.includes(next));
     console.log('IN_PLACE_SWITCH_PASS',JSON.stringify({from:caseSkin,to:next,sceneBefore,sceneAfter}));
   }
   await page.evaluate(()=>document.querySelector('#hubBack').dataset.homeView='test-away');await page.waitForTimeout(250);assert.equal(await page.locator('canvas[data-ah-living-canvas]').count(),0);
 }else{
   await page.waitForTimeout(3500);
   assert.equal(await page.locator('canvas[data-ah-living-full-body]').count(),0);
   if(expected==='off')assert.ok(!assetReads.some(x=>x.path.includes('living-hero-runtime-v2')));
   if(process.env.REDUCED || process.env.FAIL_RIG || process.env.SAVEDATA) {
     await page.waitForSelector('img[data-ah-living-fallback]',{state:'visible',timeout:5000});
     assert.equal(await page.locator('[data-ah-hero-contact] span').count(),2);
     console.log('MATCHED_STATIC_FALLBACK_PASS',skin);
   }
   console.log('FALLBACK PASS',width,skin,expected);
 }
 await page.close();
}
}finally{await browser.close();}
