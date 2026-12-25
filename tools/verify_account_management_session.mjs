// Actual application shell and secure browser storage; server responses and cookies are controlled fixtures.
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import {chromium} from 'playwright';
const origin='https://app.alphahusky.win',api='https://api.alphahusky.win',storage='ah.browser.guest.v1',hint='ah.browser.return.hint.v1';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
const ctx=await browser.newContext({viewport:{width:390,height:850}});
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Authorization,Content-Type','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Cache-Control':'no-store'};
let starts=0,binds=0,resumes=0,logout=0,profile401=false,mode='ok',validCookie=false,count=0,current='fixture-initial',uid='321';
let linkedGoogle=false,failLogout=false,logoutBodies=[],revoked=new Set(),differentGoogle=false,logoutDelay=0;
const sdk='https://accounts.google.com/gsi/client';
const sdkStub='window.google={accounts:{id:{initialize(c){window.qaGoogle=c},renderButton(target){const b=document.createElement("button");b.textContent="Choose test Google";b.onclick=()=>qaGoogle.callback({credential:"fictional-only"});target.append(b)}}}}';
const replyAccess=(authMode='browser-return')=>({ok:true,authenticated:true,sessionValid:true,authMode,game_user_id:uid,session_token:current,expires_in:3600,...(authMode==='browser-return'?{return_auth_mode:'guest'}:{})});
await ctx.route('**/*',async route=>{
 const r=route.request(),u=new URL(r.url());
 if(u.origin===api){
 const reply=(json,status=200,extra={})=>route.fulfill({json,status,headers:{...cors,...extra}});
 if(r.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
 const data=r.method()==='POST'?r.postDataJSON():null;
 if(u.pathname==='/mobile/browser/return/capabilities')return reply({ok:true,browserReturn:true});
 if(u.pathname==='/mobile/browser/return/bind'){binds++; assert.equal(r.headers().authorization,'Bearer '+current);assert.equal(data.expected_game_user_id,uid);validCookie=true;return reply({ok:true,game_user_id:uid,expires_in:86400},200,{'Set-Cookie':'__Host-ah_browser_return=fixture-server-cookie; Path=/; Max-Age=86400; HttpOnly; Secure; SameSite=Strict'});}
 if(u.pathname==='/mobile/browser/return/resume'){resumes++;if(mode==='offline')return reply({ok:false},503);if(!validCookie)return reply({ok:false,reason:'NO_SAVED_BROWSER_SESSION'},401);
 if(mode==='invalid')return reply({ok:false,reason:'INVALID_OR_EXPIRED_BROWSER_RETURN'},401);
 if(mode==='different')return reply({...replyAccess(),game_user_id:'654'});
 if(mode==='conflict')return reply({ok:false,reason:'BROWSER_ACCOUNT_CONFLICT'},409);
 if(data.expected_game_user_id)assert.equal(data.expected_game_user_id,uid);
 current='fixture-return-'+(++count);profile401=false;return reply(replyAccess());}
 if(u.pathname==='/mobile/browser/return/logout'){
 logout++;logoutBodies.push({body:data,auth:r.headers().authorization,remembered:validCookie});
 assert.equal((await r.allHeaders()).cookie?.includes('__Host-ah_browser_return=fixture-server-cookie')===true,validCookie);
 if(logoutDelay)await new Promise(r=>setTimeout(r,logoutDelay));
 if(failLogout)return reply({ok:false},503);
 assert.equal(data.expected_game_user_id,uid);revoked.add(r.headers().authorization?.slice(7));validCookie=false;
 return reply({ok:true},200,{'Set-Cookie':'__Host-ah_browser_return=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict'});}
 if(u.pathname==='/mobile/account/protection/capabilities')return reply({ok:true,enroll:true,restore:true,issueBackup:true});
 if(u.pathname==='/mobile/account/protection'){
  if(!data.id_token)return reply({ok:true,nonce:'fictional-nonce-123456'});
  assert.equal(data.id_token,'fictional-only');
  if(data.action==='restore'){linkedGoogle=true;if(differentGoogle)uid='654';current='fixture-google-'+(++count);return reply(replyAccess('google'));}
  return reply({ok:false},400);
 }
 if(u.pathname==='/mobile/auth/start-new'){starts++;return reply({...replyAccess('standalone'),guest_recovery_token:'F'.repeat(64)});}
 if(u.pathname==='/mobile/auth/recover-guest')return reply({ok:false},401);
 if(u.pathname==='/webapp/profile'){if(profile401)return reply({ok:false,reason:'UNAUTHORIZED'},401);return reply({ok:true,profile:{nickname:'ContinuityFixture',level:4,playerId:'AH-'+'a'.repeat(32),skin:null}});}
 if(u.pathname==='/mobile/profile/state')return reply({ok:true,gameUserId:uid,linkedGoogle,linkedTelegram:false});
 if(u.pathname==='/webapp/player/profile')return reply({ok:true,player:{uid:data.target_uid,name:'ContinuityFixture',fieldRecord:{marks:[]}}});
 if(u.pathname==='/webapp/state')return reply({ok:true,regionsUnlocked:[],keyFragments:0,sigils:{}});
 if(u.pathname==='/webapp/tutorial/state')return reply({ok:true,tutorial:{first_signal:{eligible:false,state:'COMPLETED'}}});
 if(u.pathname==='/webapp/missions/state')return reply({ok:true,data:{firstSignal:{eligible:false,state:'COMPLETED'}}});
 return reply({ok:false,reason:'not used'});
 }
 if(r.url()===sdk)return route.fulfill({body:sdkStub,contentType:'text/javascript'});
 if(u.origin!==origin)return route.abort();
 const file=path.resolve(process.cwd(),decodeURIComponent(u.pathname.slice(1))||'index.html');
 const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp'};
 if(!file.startsWith(process.cwd()+'/')||!fs.existsSync(file))return route.fulfill({status:404});
 return route.fulfill({body:fs.readFileSync(file),contentType:mime[path.extname(file)]||'application/octet-stream'});
});
async function open(){const p=await ctx.newPage();p.setDefaultTimeout(12000);await p.goto(origin+'/?browser_guest=1',{waitUntil:'domcontentloaded'});return p;}
const btn=(p,name)=>p.getByRole('button',{name,exact:true});
async function ready(p){await p.waitForFunction(()=>window.AlphaBrowserGuestV1?.hasSession()===true);assert.equal(await p.evaluate(k=>JSON.parse(sessionStorage.getItem(k)).gameUserId,storage),uid);}
try{
 let p=await open();
 const dialogMessages=[];let cancelNext=false;
 p.on('dialog',async d=>{dialogMessages.push(d.message());if(cancelNext){cancelNext=false;await d.dismiss();}else await d.accept();});
 const gear=()=>p.getByRole('button',{name:'Open Settings',exact:true});
 const settings=()=>p.getByRole('dialog',{name:'Settings',exact:true});
 async function openSettings(){
  await gear().waitFor({timeout:25000});await gear().click();await settings().waitFor();
  assert.equal(await p.locator('#statsBack').isVisible(),false);
  await settings().getByRole('button',{name:'Sign out of this browser'}).waitFor();
 }
 const storageBearer=()=>p.evaluate(k=>JSON.parse(sessionStorage.getItem(k))?.token,storage);
 async function googleRestore(){
  await btn(p,'Recover with Google').click();await btn(p,'Choose test Google').click();await ready(p);
  assert.equal(await p.evaluate(()=>AlphaBrowserGuestV1.authMode()),'google');
 }
 async function signedOut(){
  await btn(p,'I already have a recovery code').waitFor();
  await p.waitForFunction(()=>!window.AlphaBrowserGuestV1?.hasSession() && !window.__ahAlphaAccountSession);
  assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),storage),null);
  assert.equal((await ctx.cookies(api+'/mobile/browser/return/resume')).some(c=>c.name==='__Host-ah_browser_return'),false);
 }
 await btn(p,'Play as Guest').click();await btn(p,'I saved the code — enter game').click();await ready(p);
 await p.waitForFunction(()=>window.__ahLastProfilePayload?.nickname==='ContinuityFixture');
 await p.evaluate(()=>{window.Onboarding={getFirstSignal:()=>({state:'COMPLETED',completion:{completed:true}}),isOpen:()=>false};window.FirstSessionSpine={view:()=>({active:false})};});
 await openSettings();
 const warning=settings().getByText(/Before signing out, make sure/);await warning.waitFor();
 await settings().getByRole('button',{name:'Protect account',exact:true}).waitFor();
 await settings().getByRole('button',{name:'Close Settings'}).click();
 await p.locator('#hubBack [data-action="character"]').first().click();
 await p.locator('#charBack [data-action="stats"]').click();
 await p.locator('#statsBack').waitFor();await p.getByRole('button',{name:'Close character stats'}).click();
 console.log('PASS gear Settings and Character Stats are distinct; existing protection available');
 await openSettings();
 const old=await storageBearer();
 cancelNext=true;const beforeCancel=logout;await settings().getByRole('button',{name:'Sign out of this browser'}).click();assert.equal(logout,beforeCancel);assert.equal(await storageBearer(),old);
 failLogout=true;
 await settings().getByRole('button',{name:'Sign out of this browser'}).click();
 await settings().getByText(/Sign-out was not confirmed/).waitFor();
 assert.equal(await storageBearer(),old);assert.equal(revoked.has(old),false);
 failLogout=false;logoutDelay=650;
 await settings().getByRole('button',{name:'Sign out of this browser'}).click();
 await settings().getByText('Signing out securely…').waitFor();const resumeBefore=resumes;
 await p.evaluate(()=>AlphaBrowserGuestV1.onUnauthorized(window.__ahAlphaAccountSession.sessionToken,'/webapp/profile'));
 assert.equal(await storageBearer(),old);assert.equal(resumes,resumeBefore);
 await signedOut();logoutDelay=0;
 assert.ok(revoked.has(old));assert.equal(logoutBodies.at(-1).remembered,false);
 assert.ok(dialogMessages.some(t=>t.includes('Without your saved recovery code')));
 await p.reload({waitUntil:'domcontentloaded'});await signedOut();
 console.log('PASS unremembered logout warning/cancel, failure retention, pending 401 race, revoke and reload');
 await googleRestore();await openSettings();
 await settings().getByText('Google protection is linked to this character.').waitFor();
 await settings().getByRole('button',{name:'Remember this browser for up to 30 days'}).click();
 await p.waitForFunction(()=>JSON.parse(sessionStorage.getItem('ah.browser.guest.v1')).returnRegistered===true);
 assert.ok((await ctx.cookies(api+'/mobile/browser/return/resume')).some(c=>c.name==='__Host-ah_browser_return'&&c.httpOnly&&c.secure));
 await p.goto(origin+'/index.html?browser_guest=1&history=return',{waitUntil:'domcontentloaded'});await ready(p);await openSettings();
 const rec=await storageBearer();await settings().getByRole('button',{name:'Sign out of this browser'}).click();await signedOut();
 assert.ok(revoked.has(rec));assert.equal(logoutBodies.at(-1).remembered,true);
 assert.equal(starts,1);
 await p.goBack({waitUntil:'domcontentloaded'});await signedOut();
 await googleRestore();
 assert.equal(starts,1);
 console.log('PASS remembered logout clears cookie, Back/reload stays signed out, Google restores same canonical ID');
 await openSettings();
 await settings().getByRole('button',{name:/Field Record/}).click();
 await p.locator('[data-pp-shortcut="stats"]').click();
 await p.locator('#statsBack').waitFor();
 console.log('PASS Settings to Field Record, Profile to Stats');
 await p.getByRole('button',{name:'Close character stats'}).click();
 await openSettings();
 await settings().getByRole('button',{name:'Sign out of this browser'}).click();await signedOut();
 differentGoogle=true;
 await btn(p,'Sign in to a different existing character').click();
 await googleRestore();assert.equal(await p.evaluate(k=>JSON.parse(sessionStorage.getItem(k)).gameUserId,storage),'654');
 assert.equal(starts,1);
 console.log('PASS explicit Google account switching without new character');
 await openSettings();await settings().getByRole('button',{name:'Sign out of this browser'}).click();await signedOut();
 for(const width of [320,390,430]){
  const native=await ctx.newPage();await native.setViewportSize({width,height:640});
  await native.addInitScript(()=>{window.Telegram={WebApp:{isFullscreen:true,safeAreaInset:{top:34,bottom:24,left:5,right:5},contentSafeAreaInset:{top:72,bottom:20,left:8,right:8},initData:'fixture-native-signed-payload',initDataUnsafe:{user:{id:321}},ready(){},expand(){},onEvent(){},offEvent(){},BackButton:{show(){},hide(){},onClick(fn){window.nativeBack=fn}}}};});
  await native.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await native.getByRole('button',{name:'Open Settings',exact:true}).click({timeout:25000});
  const ns=native.getByRole('dialog',{name:'Settings',exact:true});await ns.waitFor();
  assert.equal(await native.evaluate(()=>AlphaBrowserGuestV1.active),false);
  assert.equal(await ns.getByRole('button',{name:'Sign out of this browser'}).count(),0);
  const close=ns.getByRole('button',{name:'Close Settings'});const rect=await close.boundingBox();assert.ok(rect.y>=72 && rect.height>=44 && rect.y+rect.height<=640);
  await close.click();assert.equal(await ns.isVisible(),false);await native.close();
  console.log('PASS Telegram Settings no signout, safe-area and close',width);
 }
}finally{await ctx.close();await browser.close();}
