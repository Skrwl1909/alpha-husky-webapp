// Actual application shell and secure browser storage; server responses and cookies are controlled fixtures.
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import {chromium} from 'playwright';
const origin='https://app.alphahusky.win',api='https://api.alphahusky.win',storage='ah.browser.guest.v1',hint='ah.browser.return.hint.v1';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
const ctx=await browser.newContext({viewport:{width:390,height:850}});
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Authorization,Content-Type','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Cache-Control':'no-store'};
let starts=0,binds=0,resumes=0,logout=0,profile401=false,mode='ok',validCookie=false,count=0,current='fixture-initial',uid='321';
const replyAccess=(authMode='browser-return')=>({ok:true,authenticated:true,sessionValid:true,authMode,game_user_id:uid,session_token:current,expires_in:3600,...(authMode==='browser-return'?{return_auth_mode:'guest'}:{})});
await ctx.route('**/*',async route=>{
 const r=route.request(),u=new URL(r.url());
 if(u.origin===api){
 const reply=(json,status=200,extra={})=>route.fulfill({json,status,headers:{...cors,...extra}});
 if(r.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
 const data=r.method()==='POST'?r.postDataJSON():null;
 if(u.pathname==='/mobile/browser/return/capabilities')return reply({ok:true,browserReturn:true});
 if(u.pathname==='/mobile/browser/return/bind'){binds++; assert.equal(r.headers().authorization,'Bearer '+current);assert.equal(data.expected_game_user_id,uid);validCookie=true;return reply({ok:true,game_user_id:uid,expires_in:86400},200,{'Set-Cookie':'ah_return=fixture-server-cookie; Path=/mobile/browser/return; HttpOnly; Secure; SameSite=Strict'});}
 if(u.pathname==='/mobile/browser/return/resume'){resumes++;if(mode==='offline')return reply({ok:false},503);if(!validCookie)return reply({ok:false,reason:'NO_SAVED_BROWSER_SESSION'},401);
 if(mode==='invalid')return reply({ok:false,reason:'INVALID_OR_EXPIRED_BROWSER_RETURN'},401);
 if(mode==='different')return reply({...replyAccess(),game_user_id:'654'});
 if(mode==='conflict')return reply({ok:false,reason:'BROWSER_ACCOUNT_CONFLICT'},409);
 if(data.expected_game_user_id)assert.equal(data.expected_game_user_id,uid);
 current='fixture-return-'+(++count);profile401=false;return reply(replyAccess());}
 if(u.pathname==='/mobile/browser/return/logout'){logout++;validCookie=false;return reply({ok:true},200,{'Set-Cookie':'ah_return=; Path=/mobile/browser/return; Max-Age=0; HttpOnly; Secure; SameSite=Strict'});}
 if(u.pathname==='/mobile/auth/start-new'){starts++;return reply({...replyAccess('standalone'),guest_recovery_token:'F'.repeat(64)});}
 if(u.pathname==='/mobile/auth/recover-guest')return reply({ok:false},401);
 if(u.pathname==='/webapp/profile'){if(profile401)return reply({ok:false,reason:'UNAUTHORIZED'},401);return reply({ok:true,profile:{nickname:'ContinuityFixture',level:4,playerId:'AH-'+'a'.repeat(32),skin:null}});}
 if(u.pathname==='/mobile/profile/state')return reply({ok:true,gameUserId:uid});
 if(u.pathname==='/webapp/player/profile')return reply({ok:true,player:{uid:data.target_uid,name:'ContinuityFixture',fieldRecord:{marks:[]}}});
 if(u.pathname==='/webapp/state')return reply({ok:true,regionsUnlocked:[],keyFragments:0,sigils:{}});
 if(u.pathname==='/webapp/tutorial/state')return reply({ok:true,tutorial:{first_signal:{eligible:false,state:'COMPLETED'}}});
 if(u.pathname==='/webapp/missions/state')return reply({ok:true,data:{firstSignal:{eligible:false,state:'COMPLETED'}}});
 return reply({ok:false,reason:'not used'});
 }
 if(u.origin!==origin)return route.abort();
 const file=path.resolve(process.cwd(),decodeURIComponent(u.pathname.slice(1))||'index.html');
 const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp'};
 if(!file.startsWith(process.cwd()+'/')||!fs.existsSync(file))return route.fulfill({status:404});
 return route.fulfill({body:fs.readFileSync(file),contentType:mime[path.extname(file)]||'application/octet-stream'});
});
async function open(){const p=await ctx.newPage();p.setDefaultTimeout(12000);await p.goto(origin+'/?browser_guest=1',{waitUntil:'domcontentloaded'});return p;}
const btn=(p,name)=>p.getByRole('button',{name,exact:true});
async function ready(p){await p.waitForFunction(()=>window.AlphaBrowserGuestV1?.hasSession()===true);assert.equal(await p.evaluate(k=>JSON.parse(sessionStorage.getItem(k)).gameUserId,storage),uid);}
try{
 let p=await open();
 const remember=p.getByRole('checkbox',{name:'Remember this browser for up to 30 days'});
 await remember.waitFor();assert.equal(await remember.isChecked(),false);
 await btn(p,'Play as Guest').click();await btn(p,'I saved the code — enter game').click();await ready(p);
 assert.equal(starts,1);assert.equal(binds,0);
 assert.equal((await ctx.cookies(api+'/mobile/browser/return/resume')).some(c=>c.name==='ah_return'),false);
 await p.reload({waitUntil:'domcontentloaded'});await ready(p);assert.equal(binds,0);
 await p.waitForFunction(()=>window.FieldRecord?.openSelf && window.__ahLastProfilePayload?.nickname==='ContinuityFixture');await p.evaluate(()=>FieldRecord.openSelf());
 await btn(p,'Remember this browser for up to 30 days').click();await p.waitForFunction(()=>JSON.parse(sessionStorage.getItem('ah.browser.guest.v1')).returnRegistered===true);
 assert.equal(starts,1);assert.equal(binds,1);assert.deepEqual(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),hint),{gameUserId:uid,signedOut:false});
 console.log('PASS unchecked choice and reload no persistent return cookie; explicit Account & Security opt-in binds once');
 assert.equal(await p.evaluate(()=>Object.values(localStorage).some(x=>x.includes('fixture-initial'))),false);
 const cookies=await ctx.cookies(api+'/mobile/browser/return/resume');assert.ok(cookies.some(c=>c.name==='ah_return'&&c.httpOnly&&c.secure));
 await p.reload({waitUntil:'domcontentloaded'});await ready(p);assert.equal(starts,1);console.log('PASS fresh account, HttpOnly cookie, reload, local hint no bearer');
 await p.close();p=await open();await ready(p);assert.equal(starts,1);console.log('PASS new tab after close resumes canonical identity');
 let before=resumes;await p.evaluate(k=>{const s=JSON.parse(sessionStorage.getItem(k));s.expiresAt=Date.now()-60000;sessionStorage.setItem(k,JSON.stringify(s));},storage);await p.reload({waitUntil:'domcontentloaded'});await ready(p);assert.ok(resumes>before);
 before=resumes;profile401=true;await p.evaluate(()=>window.apiPost('/webapp/profile',{}).catch(()=>{}));await p.waitForFunction(()=>window.AlphaBrowserGuestV1?.hasSession()===true);assert.ok(resumes>before);console.log('PASS expiry and scoped authoritative 401 resume');
 await p.close();mode='offline';p=await open();await btn(p,'Retry returning to my character').waitFor();assert.equal(await btn(p,'Play as Guest').count(),0);mode='ok';await btn(p,'Retry returning to my character').click();await ready(p);console.log('PASS transient resume failure retry without new account');
 await p.close();mode='invalid';p=await open();await btn(p,'I already have a recovery code').waitFor();assert.equal(await btn(p,'Play as Guest').count(),0);await btn(p,'I already have a recovery code').click();await p.getByLabel('Guest recovery code').fill('F'.repeat(64));await btn(p,'Recover existing account').click();await p.getByText(/Unable to recover/).waitFor();assert.equal(starts,1);console.log('PASS revoked cookie and insufficient recovery proof no identity replacement');
 await p.close();mode='ok';p=await open();await ready(p);
 await p.evaluate(k=>localStorage.removeItem(k),hint);mode='different';await p.evaluate(()=>window.AlphaBrowserGuestV1.onUnauthorized(window.__ahAlphaAccountSession.sessionToken,'/webapp/profile'));await btn(p,'Retry returning to my character').waitFor();assert.equal(await p.evaluate(()=>window.AlphaBrowserGuestV1.hasSession()),false);assert.equal(starts,1);mode='ok';await btn(p,'Retry returning to my character').click();await ready(p);console.log('PASS volatile canonical guard rejects wrong return after local hint loss');
 const q=await open();await ready(q);await q.waitForFunction(()=>window.FieldRecord?.openSelf && window.__ahLastProfilePayload?.nickname==='ContinuityFixture');await q.evaluate(()=>FieldRecord.openSelf());await btn(q,'Sign out of this browser').waitFor();q.on('dialog',d=>d.accept());await btn(q,'Sign out of this browser').click();await btn(q,'I already have a recovery code').waitFor();await p.waitForFunction(()=>window.AlphaBrowserGuestV1?.hasSession()===false);assert.equal(logout,1);assert.equal(starts,1);console.log('PASS explicit server logout and cross-tab invalidation');
}finally{await ctx.close();await browser.close();}
