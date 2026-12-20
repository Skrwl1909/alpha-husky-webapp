import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync,mkdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
const index=readFileSync('index.html','utf8');
const runtimeProfile=index.slice(index.indexOf('async function loadProfile(options)'),index.indexOf('window.loadProfile = loadProfile;'));
const runtimeScope=index.slice(index.indexOf("function capturePlayerScope()"),index.indexOf("async function apiPostRaw"));
assert(runtimeScope.includes("function samePlayerScope"));
assert(runtimeProfile.includes('AHPackLegacy?.accept(recognition, recognitionToken)'));
const hub=index.slice(index.indexOf('<div id="hubBack"'),index.indexOf("<!-- ✅ Character Sheet"))
  .replace(/<div id="hubBack"[^>]*>/,'<div id="hubBack" class="ah-command-v4" data-open="1">');
const shots=process.env.LEGACY_SHOTS;
if(shots)mkdirSync(shots,{recursive:true});
const id='ab'.repeat(16),regrantId='bc'.repeat(16);
const sessions=new Map();
const initial={key:'heart_of_the_pack',id,grantedAt:'2026-12-18T21:00:00+00:00',unread:true,skin:"hearthkeeper",skinEquipped:false,selected:{title:false,badge:false,frame:false}};
const log=[];
const mimes={'.webp':'image/webp','.svg':'image/svg+xml','.js':'text/javascript','.css':'text/css'};
function fixtureHtml(user) {return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pack Legacy fixture</title>
<link rel="stylesheet" href="/css/pack_legacy.css"><link rel="stylesheet" href="/css/hub_premium.css">
<style>body{margin:0;background:#080f17;color:#eef5ff;font:14px system-ui}main{padding:12px}.sheet-back{position:fixed;inset:0;background:#101923;color:white;align-items:center;justify-content:center}.mailbox-sheet{background:#142331} .fixtureNav{position:fixed;z-index:4;top:0;left:0;display:flex;flex-wrap:wrap;gap:8px;margin:12px} #mailboxBack{z-index:1000990} .fixtureNav{display:none}.fixtureNav button{min-height:44px}</style>
${hub}
<div class="fixtureNav"><button id="mail">Field Mailbox</button><button id="profile">My Field Record</button><button id="remote">Other Field Record</button></div>
<script src="/js/player_identity_art.js"></script><script src="/js/player_appearance.js"></script><script src="/js/player_id.js"></script><script src="/js/pack_legacy.js"></script>
<script src="/js/hub_premium.js"></script><script src="/js/player_profile.js"></script><script src="/js/mailbox.js"></script>
<script>
let __loadProfilePromise=null, __loadProfileScope=null, activeProfileScope=null, PROFILE={};
window.__ahBootDefer={ready:true};
${runtimeScope}
window.fixtureAuth=${JSON.stringify(user)};
window.openSkinsModal=()=>{document.body.dataset.skinsOpened='1';};
if(innerWidth<400)document.documentElement.classList.add("ah-perf-lite");
window.Telegram={WebApp:{initData:fixtureAuth,initDataUnsafe:{user:{id:321}}}};
window.hydrateFactionFromPayload=()=>{};
window.extractProfileLevel=p=>Number.isFinite(p?.level)?p.level:null;
window.setPlayerLabel=window.applyProfileSkin=window.setHeroFrame=window.applyHeroAura=window.applyHeroSignal=window.renderTopbar=()=>{};
window.pickFrameUrl=window.pickFrameKey=()=>null;window.isOwnTacticalSkin=()=>true;
window.isValidTopIdentityTag=()=>false;window.pickSkinKey=p=>p.skin?.key;
window.apiPost=async (path,body)=>{
  const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json","X-Fixture":window.fixtureAuth},body:JSON.stringify(body)});
  const reply=await response.json();
  if(!response.ok)throw Object.assign(Error(reply.code),{status:response.status});
  if (window.pauseReply===path) {
    window.pauseReply=null;
    await new Promise(r=>window.releaseReply=r);
  }
  return reply;
};
${runtimeProfile}
window.ready=loadProfile();
PlayerProfile.init({apiPost,tg:Telegram.WebApp});
Mailbox.init({apiPost,tg:Telegram.WebApp});
document.querySelector('#hubBack [data-action="mailbox"]').onclick=e=>{e.stopPropagation();return Mailbox.open();};
document.querySelector('#profile').onclick=()=>PlayerProfile.open("321",{source:"field_record_self"});
document.querySelector('#remote').onclick=()=>PlayerProfile.open("654",{source:"neighbor"});
</script>`;}
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),p=url.pathname;
  const send=(obj,code=200)=>res.writeHead(code,{'Content-Type':'application/json'}).end(JSON.stringify(obj));
  if(p==='/')return res.writeHead(200,{'Content-Type':'text/html'}).end(fixtureHtml(url.searchParams.get('user')));
  if(p.startsWith('/webapp/')){
    const auth=req.headers['x-fixture'],session=sessions.get(auth);
    let raw='';for await(const part of req)raw+=part; const body=JSON.parse(raw||'{}');
    log.push([auth,p,body]);
    if(!session)return send({ok:false,code:'AUTH_REQUIRED'},401);
    const player={uid:"321",name:"Ash Winter",nickname:"Ash Winter",level:28,skin:{key:"frostborn",img:"/assets/skins/frostborn_skin.webp"},avatar:{key:"legacy_stats_sample",img:"/test-legacy.webp"}};
    const optional=session.enabled?{recognition:session.rec}:{};
    if(p==='/webapp/profile')return send({ok:true,profile:{...player,...optional}});
    if(p==='/webapp/player/profile')return send({ok:true,player:body.target_uid==="321"?player:{...player,uid:"654",name:"Other Player",recognition:initial}});
    if(p==='/webapp/mailbox/state')return send({ok:true,messages:[{id:'existing',kind:'news',title:'Existing mailbox message'}]});
    if(p==='/webapp/field-mailbox/state')return send({ok:true,reports:[],unread:0,...optional});
    if(p.endsWith('recognition-read')||p.endsWith('recognition-select')){
      if(!session.enabled||!session.rec||session.rec.id!==body.recognition)return send({ok:false,code:'RECOGNITION_UNAVAILABLE'},404);
      if(p.endsWith('read')) session.rec.unread=false;
      else if(Object.hasOwn(session.rec.selected,body.slot)&&typeof body.enabled==='boolean')session.rec.selected[body.slot]=body.enabled;
      else return send({ok:false},400);
      return send({ok:true,recognition:session.rec});
    }
    return send({ok:false,code:'FIXTURE_UNUSED'},404);
  }
  const file=resolve('.'+p);
  if(!file.startsWith(process.cwd()+'/'))return res.writeHead(404).end();
  try {const bytes=readFileSync(file);return res.writeHead(200,{'Content-Type':mimes[extname(file)]||'application/octet-stream'}).end(bytes);}
  catch {return res.writeHead(404).end();}
}).listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try {
  for(const width of [320,390,430]){
    const user='owner-'+width, other='other-'+width;
    sessions.set(user,{enabled:true,rec:structuredClone(initial)});
    sessions.set(other,{enabled:false,rec:null});
    const page=await browser.newPage({viewport:{width,height:820},isMobile:true,hasTouch:true,deviceScaleFactor:width===390?2:1,reducedMotion:'reduce'});
    const errors=[],assets=new Set();
    page.setDefaultTimeout(4500);page.on("console",msg=>{if(msg.type()==="warning"&&msg.text().includes("profile load"))console.log(msg.text());});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.ok()&&r.url().includes('/assets/heart_of_the_pack/'))assets.add(new URL(r.url()).pathname);});
    await page.route('https://**/*',r=>r.abort());
    async function snap(name,locator){if(shots){if(locator)await locator.screenshot({path:`${shots}/${width}-${name}.png`});else await page.screenshot({path:`${shots}/${width}-${name}.png`});}}
    const inbox=page.locator('#hubBack .ah4-tool[data-action=mailbox]');
    await page.goto(origin+'/?user='+other);
    await inbox.click();
    await page.getByText('Existing mailbox message').waitFor();
    assert.equal(await page.getByRole('button',{name:'Open recognition'}).count(),0);
    assert.equal(assets.size,0);
    await snap('mailbox-no-honor');
    await page.goto(origin+'/?user='+user);
    await page.evaluate(()=>window.ready);
    await inbox.click();
    const open=page.getByRole('button',{name:'Open recognition'});
    await open.waitFor();
    assert.equal(await page.evaluate(()=>Mailbox.getHubAttention().total),1);
    assert.equal(await page.evaluate(()=>Mailbox.getHubAttention().recognitionUnread),1); // server-persistent honor remains unread while inbox is open
    assert(![...assets].some(p=>p.includes('hero')));
    await snap('mailbox-new-honor');
    await open.click();
    const ceremony=page.getByRole('dialog',{name:'Heart of the Pack',exact:true});
    await ceremony.waitFor();
    await ceremony.locator('.pl-ceremony-art').evaluate(i=>i.decode());
    await ceremony.getByText('Ash Winter',{exact:true}).waitFor();
    assert.equal(await ceremony.evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
    assert.equal(await ceremony.locator(':focus').getAttribute('id'),'pl-ceremony-title');
    await snap('ceremony-first',ceremony);
    await ceremony.getByRole('button',{name:'Open Skins',exact:true}).click();
    assert.equal(await page.locator('body').getAttribute('data-skins-opened'),'1');
    assert.equal(await page.locator('#mailboxBack').isVisible(),false);
    assert.equal(await ceremony.isVisible(),false);
    await inbox.click(); await open.click(); await ceremony.waitFor();
    assert.equal(log.filter(row=>row[0]===user&&row[1].endsWith('recognition-read')).length,0);
    await ceremony.getByRole('button',{name:'Close',exact:true}).click();
    await open.click();
    await ceremony.getByRole('button',{name:'Acknowledge'}).click();
    await ceremony.getByText('Acknowledged.',{exact:false}).waitFor();
    for(const label of ['Honorary title','Avatar frame','Profile badge']){
      const pick=ceremony.getByRole('button',{name:new RegExp(label)});
      assert((await pick.boundingBox()).height>=44);
      await pick.click();
      await ceremony.getByRole('button',{name:new RegExp(label+' On'),pressed:true}).waitFor();
    }
    await ceremony.getByRole('button',{name:'Close',exact:true}).click();
    await page.reload();
    await page.evaluate(()=>window.ready);
    const compact=page.locator('#hubBack .pl-compact');
    await compact.evaluate(i=>i.decode());
    assert.equal(Math.round((await compact.boundingBox()).width),20);
    assert.equal(await page.locator('#hubBack [data-ah4-avatar]').getAttribute("src"),"/assets/player_identity/v1/frostborn-avatar.webp");
    if(shots) {
      // Isolate the actual compact identity component for the detail crop; this fixture
      // does not load the complete game's base modal/layout CSS.
      await page.evaluate(()=>{
        const original=document.querySelector('#hubBack');
        const copy=original.querySelector('.ah4-identity').cloneNode(true);
        original.id="fixtureHubBeforeCrop";
        original.style.visibility="hidden";
        const isolated=document.createElement("div");
        isolated.id="hubBack";
        isolated.className="ah-command-v4";
        isolated.dataset.detailCrop="1";
        Object.assign(isolated.style,{position:"fixed",zIndex:2000000,inset:"auto",top:"20px",left:"20px",display:"block",width:"170px",height:"60px",background:"#101c2a"});
        Object.assign(copy.style,{width:"168px",height:"56px",padding:"4px"});
        isolated.append(copy); document.body.append(isolated);
      });
      await snap('small-avatar-badge', page.locator('#hubBack[data-detail-crop] .ah4-identity'));
      await page.evaluate(()=>{
        document.querySelector("[data-detail-crop]").remove();
        const original=document.querySelector("#fixtureHubBeforeCrop");
        original.id="hubBack";original.style.visibility="";
      });
    }
    await page.evaluate(()=>PlayerProfile.open('321',{source:'field_record_self'}));
    const profile=page.locator('#playerProfileBack [data-pack-legacy=profile]');
    await profile.getByRole('heading',{name:'Heart of the Pack'}).waitFor();
    const frame=profile.locator('.pl-frame');
    await frame.evaluate(i=>i.decode());
    assert.equal(await profile.locator('.pl-avatar').getAttribute('src'),'/assets/player_identity/v1/frostborn-avatar.webp');
    assert.equal(Math.round((await profile.locator('.pl-avatar').boundingBox()).width),66);
    assert.equal(Math.round((await frame.boundingBox()).width),206);
    await snap('profile-selected',profile);
    await page.evaluate(()=>PlayerProfile.open('654',{source:'field_record_self'}));
    assert.equal(await page.locator('#playerProfileBack [data-pack-legacy=profile]').count(),0);
    await page.evaluate(()=>PlayerProfile.close());
    await inbox.click();
    const review=page.getByRole('button',{name:'View recognition'});
    await review.waitFor();
    assert.equal(await page.evaluate(()=>AHPackLegacy.unread()),0);

    // Reject a deferred write response from a previous signed identity.
    await review.click();
    await page.evaluate(()=>{window.pauseReply='/webapp/field-mailbox/recognition-select';});
    await ceremony.getByRole('button',{name:/Profile badge/}).click();
    await page.waitForFunction(()=>typeof window.releaseReply==='function');
    await page.evaluate(other=>{
      fixtureAuth=other;Telegram.WebApp.initData=other;window.dispatchEvent(new Event('ah:session-state-changed'));window.releaseReply();
    },other);
    await ceremony.waitFor({state:'hidden'});
    assert.equal(await page.locator('.pl-compact').count(),0);
    await page.goto(origin+'/?user='+user);
    await inbox.click();
    await review.click();
    sessions.get(user).rec=null;
    await ceremony.getByRole('button',{name:/Avatar frame/}).click();
    await ceremony.waitFor({state:'hidden'});
    await page.reload();
    await inbox.click();
    assert.equal(await page.getByRole('button',{name:/recognition/}).count(),0);
    sessions.get(user).rec={...structuredClone(initial),id:regrantId};
    await page.reload();
    await inbox.click();
    await page.getByRole('button',{name:'Open recognition'}).waitFor();
    assert.equal(await page.evaluate(()=>AHPackLegacy.unread()),1);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,'private first-read, cosmetic slots + reload, canonical face and adjacent badge, remote/old backend, delayed account switch, revocation/regrant projection, touch + reduced motion; runtime art response count',assets.size,'payload bytes',[...assets].reduce((n,p)=>n+readFileSync('.'+p).length,0));
    await page.close();
  }
} finally {await browser.close(); await new Promise(r=>server.close(r));}
