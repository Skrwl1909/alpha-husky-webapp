/* Existing Share Studio modal and real renderers; intercepted owner/profile fixtures, no production access. */
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
const index=readFileSync('index.html','utf8');
const markup=index.slice(index.indexOf('<div id="shareBack"'),index.indexOf('<!-- MAP MODAL -->', index.indexOf('<div id="shareBack"')));
assert(markup.includes('shareCardCanvas')&&markup.includes('data-share-mode="hearth"'));
const css=index.slice(index.indexOf('  #shareBack{'),index.indexOf('  #shareBack{')+19000).split('</style>')[0];
const images='/assets/heart_of_the_pack/share/hearth-v1/';
const arenaSource=readFileSync('js/arena.js','utf8');
const ownerRenderer=arenaSource.slice(arenaSource.indexOf('  function ownerAvatar('),arenaSource.indexOf('  function renderDefenseReport('));
const howlRenderer=index.slice(index.indexOf('function boardEquippedAvatar('),index.indexOf('function renderBoardViewer('));
assert(ownerRenderer.includes('namedCurrent')&&howlRenderer.includes('namedCurrent'));
const originArt=process.env.HEARTH_CANONICAL_INPUTS;
const privateOnly=process.env.HEARTHKEEPER_ONLY==='1';
const shots=process.env.HEARTH_EVIDENCE;
if(shots)mkdirSync(shots,{recursive:true});
const uid="4123", privatePID="AH-"+"E".repeat(32), receiptID="9".repeat(32);
const dedicated='/webapp/field-mailbox/recognition';
const honor={key:'heart_of_the_pack',id:receiptID,grantedAt:'2026-12-19T10:01:00+00:00',unread:true,selected:{title:false,frame:false,badge:false}};
const mime={'.js':'text/javascript','.woff':'font/woff','.webp':'image/webp','.png':'image/png','.css':'text/css'};
const root=process.cwd();
const server=createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 if(p==='/')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(`<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1"><style>
 :root{--ah-safe-top:0px;--ah-safe-bottom:0px}body{margin:0;color:#eee;background:#111;font-family:system-ui}.ah-back{position:fixed;inset:0;justify-content:center}.ah-panel{box-sizing:border-box}.ah-panel-hd{display:flex;justify-content:space-between}.ah-action{min-height:44px;border:1px solid rgba(220,232,249,.14);background:rgba(10,15,24,.34);color:rgba(242,248,255,.96)}.ah-actions{display:flex;gap:8px}[hidden]{display:none!important}
 ${css}</style><link rel="stylesheet" href="/css/pack_legacy.css">${markup}<div data-pack-legacy="mailbox" hidden></div>
 <script src="/js/player_identity_art.js"></script><script src="/js/player_appearance.js"></script><script src="/js/player_id.js"></script><script src="/js/pack_legacy.js"></script><script src="/js/share_card.js"></script><script src="/js/player_profile.js"></script>`);
 const file=resolve('.'+p);
 if(!file.startsWith(root+'/')||!existsSync(file))return res.writeHead(404).end();
 return res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'}).end(readFileSync(file));
}).listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});

async function fixture(width,{telegram=false}={}){
 const page=await browser.newPage({viewport:{width,height:865},isMobile:width<500,hasTouch:width<500,acceptDownloads:true});
 page.setDefaultTimeout(8000);
 const requests=[];
 await page.route('**/*',r=>{
   const u=new URL(r.request().url()); requests.push(u.pathname);
   const cdn=(u.origin===origin&&u.pathname==='/webapp/img'&&u.searchParams.has('u'))?new URL(u.searchParams.get('u')):u;
   if(originArt&&cdn.hostname==='res.cloudinary.com'){
      const name=cdn.pathname.split('/').at(-1); const f=resolve(originArt,name);
      if(f.startsWith(resolve(originArt)+'/')&&existsSync(f))return r.fulfill({contentType:mime[extname(f)],body:readFileSync(f)});
   }
   if(u.origin===origin)return r.continue();
   return r.abort();
 });
 await page.addInitScript(({uid,privatePID,honor,dedicated,telegram})=>{
   if(telegram)window.Telegram={WebApp:{initData:'TEST_SIGNED_ONLY',version:'8.0',downloadFile(){throw Error('Unexpected server export')},shareMessage(){throw Error('Unexpected server share')}}};
   else window.__ahAlphaAccountSession={sessionToken:'TEST_SESSION_A'};
   window.award=structuredClone(honor);
   window.fixturePlayer={uid,name:'QA Fixture — Not a real award',skin:{key:'lunarhowl',url:'/assets/skins/lunarhowl_skin.webp'},playerId:privatePID,accessToken:'KEEP_PRIVATE_SESSION_SECRET'};
   window.honorStatus=200;window.calls=[];window.printed=[];
   const fill=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.fillText=function(text,...args){printed.push(String(text));return fill.call(this,text,...args)};
   window.apiPost=async (path,body)=>{
     calls.push([path,body]);
     if(path===dedicated){
       if(honorStatus!==200)throw Object.assign(Error('FIXTURE_OFF'),{status:honorStatus});
       if(window.pauseHonor){window.pauseHonor=false;await new Promise(r=>window.releaseHonor=r);}
       return {ok:true,recognition:award};
     }
     if(path==='/webapp/share/card/state')return {ok:true,player:fixturePlayer,share:{moments:[{key:'first_signal',label:'First Signal',verified:true}]}};
     throw Error('Unexpected API call');
   };
   window.toast=()=>{};
 },{uid,privatePID,honor,dedicated,telegram});
 await page.goto(origin);
 assert(!requests.some(x=>x.startsWith(images)),'art stays lazy at boot');
 return {page,requests};
}
const openIdentity=p=>p.evaluate(()=>ShareCard.openIdentity());
const openHearth=p=>p.evaluate(()=>ShareCard.openHearth());
const Hearth=p=>p.getByRole('tab',{name:'Heart of the Pack'});
const Save=p=>p.getByRole('button',{name:'Save Image',exact:true});
const ready=p=>p.waitForFunction(()=>ShareCard.getDiagnostics().imageReady&&!ShareCard.getDiagnostics().busy);
const blank=p=>p.locator('#shareCardCanvas').evaluate(c=>Array.from(c.getContext('2d').getImageData(100,200,1,1).data).slice(0,3).every(x=>x===0));
try{
 for(const width of privateOnly ? [] : [320,390,430,1366]){
   const {page:p,requests}=await fixture(width,{telegram:width===430});
   assert(await openIdentity(p));await Hearth(p).waitFor();
   assert(!requests.some(x=>x.startsWith(images)),'identity does not download Hearth');
   await p.getByRole('tab',{name:'MOMENT',exact:true}).click();await ready(p);
   assert.equal(await p.evaluate(()=>ShareCard.getState().mode),'moment');
   await Hearth(p).click();await ready(p);
   assert.equal(await Hearth(p).getAttribute('aria-selected'),'true');
   assert.equal(await p.getByRole('button',{name:'Share on Telegram'}).count(),0);
   assert.equal(await p.getByRole('button',{name:'Share to X'}).count(),0);
   assert(await p.locator('.ah-panel-scroll').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   assert((await p.evaluate(()=>printed.join(''))).includes('19 DEC 2026'));
   assert((await p.evaluate(()=>printed.join('|'))).includes('QA Fixture'));
   const text=await p.evaluate(()=>printed.join('|')+document.body.innerText);
   for(const value of [privatePID,receiptID,'KEEP_PRIVATE_SESSION_SECRET','TEST_SIGNED_ONLY','TEST_SESSION_A'])assert(!text.includes(value));
   assert((await p.evaluate(()=>calls.filter(([path])=>path.includes('/recognition')).every(([,body])=>Object.keys(body).length===0))));
   if(shots)await p.screenshot({path:shots+'/hearth-'+width+'.png'});
   if(width===390){
     const dl=p.waitForEvent('download');
     await Save(p).click();const png=await dl;
     assert.equal(png.suggestedFilename(),'alpha-husky-heart-of-the-pack.png');
     const bytes=readFileSync(await png.path());assert.equal(bytes.readUInt32BE(16),1080);assert.equal(bytes.readUInt32BE(20),1350);
     if(shots)await png.saveAs(shots+'/hearth-export-QA.png');
     await p.evaluate(()=>{window.award=null;});
     await Save(p).click();
     await p.waitForFunction(()=>!ShareCard.getDiagnostics().imageReady);
     assert(await Save(p).isDisabled());assert(await blank(p));
     assert.equal(await Hearth(p).count(),0);
   }
   if(width===430){
     await Save(p).click();
     await p.locator('#shareCardManualImage').waitFor();assert.match(await p.locator('#shareCardManualImage').getAttribute('src'),/^blob:/);
     await p.evaluate(()=>{award=null;dispatchEvent(new Event('ah:recognition-updated'));});
     assert(await p.locator('#shareCardManualPreview').isHidden());assert.equal(await p.locator('#shareCardManualImage').getAttribute('src'),null);
   }
   assert(!requests.some(x=>x.includes('/upload')||x.includes('/telegram/prepare')));
   console.log('PASS',width,'Identity and Moment unchanged; Hearth owner-only preview, local export, no upload/IDs');
   await p.close();
 }
 for(const width of [320,390,430]) {
   const {page:p,requests} = await fixture(width);
   const privacy = await p.evaluate(() => {
     const I = AHPlayerIdentity, record = fixturePlayer;
     const art = {key:'hearthkeeper',img:'/assets/skins/hearthkeeper_skin.webp'};
     const honor = {key:'heart_of_the_pack',skin:'hearthkeeper',skinEquipped:true};
     window.__AH_PROFILE_IDENTITY__ = {session:window.__ahAlphaAccountSession,record};
     const scope = I.privateScope();
     I.acceptPrivateVisual(record,art,honor,scope);
     const privateAvatar = I.resolve(record,{privateSelf:true}).src;
     const publicAvatar = I.resolve({...record,privateVisualSkin:art}).src;
     const historical = I.resolve(record,{privateSelf:true,historical:true}).src;
     const fake = I.resolve({skin:art},{variant:'fullBody'}).src;
     const legacy = I.resolve({avatar:{img:privateAvatar}},{historical:true}).src;
     const priorSession = window.__ahAlphaAccountSession;
     window.__ahAlphaAccountSession = {sessionToken:'TEST_SESSION_B'};
     const otherAccount = I.resolve(record,{privateSelf:true}).src;
     window.__ahAlphaAccountSession = priorSession;
     return {privateAvatar,publicAvatar,historical,fake,legacy,otherAccount};
   });
   assert.match(privacy.privateAvatar,/hearthkeeper-avatar/);
   for(const state of ['publicAvatar','historical','fake','legacy','otherAccount']) assert(!privacy[state].includes('hearthkeeper'),state);
   await p.evaluate(()=>Object.assign(award,{skin:'hearthkeeper',skinEquipped:true}));
   assert(await openHearth(p)); await ready(p);
   assert(requests.includes('/assets/skins/hearthkeeper_skin.webp'));
   assert(await p.locator('.ah-panel-scroll').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   if(shots) await p.screenshot({path:shots+'/hearthkeeper-private-'+width+'.png'});
   await p.evaluate(()=>{award.skinEquipped=false;});
   await Save(p).click();
   await p.waitForFunction(()=>!ShareCard.getDiagnostics().imageReady);
   assert(await Save(p).isDisabled());
   assert(!requests.some(x=>x.includes('/upload')||x.includes('/telegram/prepare')||x.includes('/skins/flex')));
   console.log('PASS',width,'Hearthkeeper private art; remote, legacy and stale scope excluded; export denied after unequip');
   await p.addScriptTag({content:`const w=window; ${ownerRenderer}
${howlRenderer}`});
   const visuals=await p.evaluate(async ()=>{
     const payload={uid:'7751',name:'QA Named Opponent',level:4,skin:{key:'lunarhowl'},equippedHonor:{skin:'hearthkeeper',title:'heart_of_the_pack_title',frame:'heart_of_the_pack_frame',badge:'heart_of_the_pack_badge'}};
     PlayerProfile.init({apiPost:async(path)=>{
       if(path==='/webapp/player/profile')return {ok:true,player:payload};
       return {ok:false};
     }});
     await PlayerProfile.open(payload.uid);
     const wrap=document.querySelector('#playerProfileBack');
     const face=wrap.querySelector('.pp-identity-portrait');
     const allowed={face:face?.getAttribute('src'),title:wrap.querySelector('.pp-active-title')?.textContent,
       frame:wrap.querySelector('.pp-frame')?.getAttribute('src'),badge:wrap.querySelector('.pp-badge-icon img')?.getAttribute('src')};
     PlayerProfile.close();
     const noRemote=AHPlayerIdentity.resolve(payload,{variant:'avatar'}).src;
     const frozen=AHPlayerIdentity.resolve({...payload,frozen:true},{variant:'avatar',namedCurrent:true}).src;
     const anonymous=AHPlayerIdentity.resolve({...payload,anonymous:true},{variant:'avatar',namedCurrent:true}).src;
     const row={skinKey:'lunarhowl',equippedHonor:payload.equippedHonor,displayName:'QA Named Opponent'};
     const arenaLive=ownerAvatar(row,true), arenaLegacy=ownerAvatar(row,false), arenaHidden=ownerAvatar({...row,anonymous:true},true);
     const howler=boardEquippedAvatar(row), howlerUnnamed=boardEquippedAvatar({...row,displayName:''});
     return {allowed,noRemote,frozen,anonymous,arenaLive,arenaLegacy,arenaHidden,howler,howlerUnnamed};
   });
   assert.match(visuals.allowed.face,/hearthkeeper-avatar/);
   assert.equal(visuals.allowed.title,'Heart of the Pack');
   assert.match(visuals.allowed.frame,/frame-256/);
   assert.match(visuals.allowed.badge,/badge-64/);
   for(const v of ['arenaLive','howler'])assert.match(visuals[v],/hearthkeeper-avatar/);
   for(const v of ['noRemote','frozen','anonymous','arenaLegacy','arenaHidden','howlerUnnamed'])assert.doesNotMatch(visuals[v],/hearthkeeper/);
   await p.evaluate(()=>{ShareCard.hide();award.skinEquipped=true});
   assert(await openIdentity(p));await ready(p);
   assert((await p.evaluate(()=>ShareCard.getState().mode))==='identity');
   console.log('PASS',width,'named PlayerProfile + exact equipped cosmetics; anonymous/frozen unchanged; own Identity card ready');

   await p.close();
 }
 for(const variant of privateOnly ? [] : ['no_award','old_backend','unavailable_skin','switch_during_loading','revoked_during_render','changed_identity','ceremony']){
   const {page:p,requests}=await fixture(390);
   if(variant==='no_award'){await p.evaluate(()=>award=null);assert(await openIdentity(p));assert.equal(await Hearth(p).count(),0);assert.equal(await openHearth(p),false);}
   if(variant==='old_backend'){await p.evaluate(()=>honorStatus=404);assert(await openIdentity(p));assert.equal(await Hearth(p).count(),0);assert.equal(await openHearth(p),false);}
   if(variant==='unavailable_skin'){await p.evaluate(()=>fixturePlayer.skin.url='/assets/skins/not-a-real-skin.webp');assert.equal(await openHearth(p),false);assert(!requests.some(x=>x.includes('/upload')));}
   if(variant==='switch_during_loading'){
     await p.evaluate(()=>{pauseHonor=true;window.opening=ShareCard.openHearth()});
     await p.waitForFunction(()=>typeof releaseHonor==='function');
     await p.evaluate(()=>{__ahAlphaAccountSession.sessionToken='TEST_OTHER';dispatchEvent(new Event('ah:session-state-changed'));releaseHonor();});
     assert.equal(await p.evaluate(()=>opening),false);
   }
   if(variant==='revoked_during_render'){
     await p.route('**/hearth-bg.webp',async r=>{await p.evaluate(()=>{award=null});await r.continue();});
     assert.equal(await openHearth(p),false);
   }
   if(variant==='changed_identity'){
     assert(await openHearth(p));await p.evaluate(()=>fixturePlayer.name='Changed Fixture');
     await Save(p).click();await p.waitForFunction(()=>!ShareCard.getDiagnostics().imageReady);
   }
   if(variant==='ceremony'){
     await p.evaluate(()=>AHPackLegacy.accept(award,AHPackLegacy.token()));
     await p.getByRole('button',{name:'Open recognition'}).click();
     await p.getByRole('button',{name:'Open in Share Studio'}).click();await ready(p);
     assert.equal(await p.getByRole('dialog',{name:'Heart of the Pack'}).count(),0);
     assert.equal(await p.evaluate(()=>calls.some(([path])=>path.includes('recognition-read'))),false);
     console.log('PASS ceremony hands off without acknowledgement or cosmetic selection');await p.close();continue;
   }
   assert(await Save(p).isDisabled()); assert(await blank(p));
   console.log('PASS fail closed:',variant);await p.close();
 }
 if(originArt && !privateOnly){
   const {page:p}=await fixture(390);
   const catalog=await p.evaluate(()=>Object.entries(AH_PLAYER_IDENTITY_ART).filter(([key])=>key!=='hearthkeeper').map(([key,value])=>({key,sources:value.sources})));
   assert.equal(catalog.length,18);
   for(const {key,sources} of catalog){
     await p.evaluate(({key,sources})=>{fixturePlayer.skin=key==="default"?null:{key,url:sources[0]};},{key,sources});
     assert.equal(await openHearth(p),true,key+' canonical art did not render');
     assert(await Save(p).isEnabled());
     await p.evaluate(()=>ShareCard.hide());
   }
   console.log('PASS 18/18 registered skin IDs; canonical local artwork and cached CDN originals, not live CDN uptime');
   await p.close();
 }
}finally{await browser.close();server.close();}
