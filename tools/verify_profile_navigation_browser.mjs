/** Actual app shell and click handlers. All HTTP responses are synthetic and network is intercepted. */
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';

const base = process.argv.includes('--baseline');
const baseline = 'd0f73c21af7cb1992755299d6736576d7e39dab7';
const origin = 'https://app.alphahusky.win';
const id = 'AH-'+'A5'.repeat(16);
const uid = '321', alt = '654';
const shots = process.env.PROFILE_NAV_SHOTS;
if (shots) mkdirSync(shots,{recursive:true});
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png',
  '.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'};
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST,OPTIONS'};
const changed = new Set(['index.html','js/field_record.js','js/home_nav.js','js/player_profile.js']);
const cache = new Map();
function bytes(path) {
  if (!cache.has(path)) cache.set(path, base && changed.has(path)
    ? execFileSync('git',['show',baseline+':'+path]) : readFileSync(path));
  return cache.get(path);
}

const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
async function setup(client, width) {
  const ctx = await browser.newContext({viewport:{width,height:860},isMobile:width<=430,hasTouch:width<=430});
  const token = 'isolated-'+client;
  const signed = 'isolated-telegram';
  const diary = []; let rejectIdentity = false, pauseMobile, pauseSocial, wrongSocial = false;
  await ctx.addInitScript(({client,token,signed})=>{
    if (client==='telegram') window.Telegram={WebApp:{initData:signed, initDataUnsafe:{user:{id:321}},
      BackButton:{show(){},hide(){},onClick(){}},ready(){},expand(){}}};
    else if (client==='android') {
      window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android'};
      window.__ahAlphaAccountSession={session_token:token};
    } else sessionStorage.setItem('ah.browser.guest.v1',JSON.stringify({token,expiresAt:Date.now()+3600000,
      authMode:client==='browser-linked'?'telegram-sync-code':'guest'}));
  },{client,token,signed});
  await ctx.route('**/*',async r=>{
    const req=r.request(), u=new URL(req.url()), p=u.pathname;
    if (u.hostname==='api.alphahusky.win') {
      if (req.method()==='OPTIONS') return r.fulfill({status:204,headers:cors});
      let data={ok:false,reason:'fixture unused'}, status=200;
      const body=req.postDataJSON?.()||{};
      const auth=req.headers().authorization;
      if (p==='/mobile/profile/state'||p==='/webapp/player/profile') diary.push({p,body,auth});
      if (p==='/webapp/profile') {
        // Deliberately no uid/id/user_id, matching BE #54's owner response.
        data={ok:true,profile:{name:'Nav Fixture',nickname:'Nav Fixture',playerId:id,level:17,skin:null}};
      }
      if (p==='/webapp/state') data={ok:true,regionsUnlocked:[],keyFragments:0,sigils:{}};
      if (p==='/webapp/tutorial/state') data={ok:true,data:{first_signal:{eligible:false,state:'COMPLETED'}}};
      if (p==='/webapp/missions/state') data={ok:true,data:{firstSignal:{eligible:false,state:'COMPLETED'}}};
      if (p==='/mobile/profile/state') {
        if (pauseMobile) {const pause=pauseMobile;pauseMobile=null;pause.started();await pause.released;}
        assert.equal(auth,'Bearer '+token);
        assert.equal(body.session_token,token);
        assert(!body.init_data);
        if (rejectIdentity) {status=401;data={ok:false,reason:'EXPIRED_FIXTURE'};}
        else data={gameUserId:uid,profileStatus:'alpha_account_readonly'};
      }
      if (p==='/webapp/player/profile') {
        if (pauseSocial) {const pause=pauseSocial;pauseSocial=null;pause.started();await pause.released;}
        assert.equal(auth,'Bearer '+(client==='telegram'?signed:token));
        const target = wrongSocial ? alt : body.target_uid;
        data={ok:true,player:{uid:target,name:target===uid?'Nav Fixture':'Other Fixture',
          origin_label:'unchained',faction:'alpha_den',fieldRecord:{marks:[]},social:{can_howl:true}}};
      }
      if (/^\/webapp\/(?:skins\/|share\/card\/(?!state$))/.test(p)) diary.push({p,body,auth});
      if(p==='/webapp/skins') {
        diary.push({p,body,auth});
        data={ok:true,skins:[{key:'default',name:'Howler',url:'/assets/skins/lunarhowl_skin.webp'}],
          owned:['default'],equipped:{skin:'default'}};
      }
      if(p==='/webapp/share/card/state') {
        diary.push({p,body,auth});
        data={ok:true,player:{uid,name:'Nav Fixture',skin:{key:'lunarhowl',url:'/assets/skins/lunarhowl_skin.webp'}},
          share:{moments:[]}};
      }
      return r.fulfill({status,json:data,headers:cors});
    }
    if (u.origin!==origin) return r.abort();
    const path=decodeURIComponent(p.slice(1))||'index.html';
    if (!resolve(path).startsWith(resolve('.')+'/')||!existsSync(path)) return r.fulfill({status:404});
    return r.fulfill({body:bytes(path),contentType:mime[extname(path)]||'application/octet-stream'});
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.FieldRecord && window.HomeNav && window.PlayerProfile && window.AHPlayerId
    && window.__ahLastProfilePayload?.nickname==='Nav Fixture');
  await page.locator('.ah-boot-screen').waitFor({state:'hidden'});
  function pause(which) {
    let started,release;
    const arrived=new Promise(r=>{started=r}), released=new Promise(r=>{release=r});
    if(which==='mobile')pauseMobile={started,released};
    else pauseSocial={started,released};
    return {arrived,release};
  }
  return {ctx,page,diary,pause,expire:()=>{rejectIdentity=true;},mismatch:()=>{wrongSocial=true;}};
}

try {
  if(base) {
    const {ctx,page,diary}=await setup('browser-guest',390);
    await page.locator('.btn.profile').evaluate(el=>el.click());
    await page.getByRole('dialog',{name:'Character',exact:true}).waitFor();
    assert.equal(await page.getByRole('dialog',{name:'Field Record',exact:true}).count(),0);
    assert.equal(diary.length,0);
    if(shots) await page.screenshot({path:shots+'/before-browser-390.png'});
    console.log('BASELINE reproduced: browser Profile opens Character, without requesting Field Record');
    await ctx.close();
  } else {
    for(const [client,width] of [['browser-guest',320],['browser-linked',390],['android',430],['telegram',390],['browser-guest',1366]]) {
      const {ctx,page,diary}=await setup(client,width);
      const field=page.getByRole('dialog',{name:'Field Record',exact:true});
      const char=page.getByRole('dialog',{name:'Character',exact:true});
      await page.evaluate(()=>HomeNav.openHub());
      // Real Hub footer click, then Hub identity, then the original Character entry.
      await page.locator('.ahn-footer [data-action=profile]').click();
      await field.getByRole('textbox',{name:'Player ID'}).waitFor();
      assert.equal(await field.getByRole('textbox',{name:'Player ID'}).inputValue(),id);
      assert.equal(await field.locator('.pp-howl').getAttribute('data-state'),'self');
      assert.equal(await char.isVisible(),false);
      assert.equal(await field.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
      assert.equal(diary.filter(c=>c.p==='/mobile/profile/state').length,client==='telegram'?0:1);
      assert.equal(diary.find(c=>c.p==='/webapp/player/profile')?.body.target_uid,uid);
      const skinsShortcut=field.getByRole('button',{name:'Skins',exact:true});
      const shareShortcut=field.getByRole('button',{name:'Share Studio',exact:true});
      for(const shortcut of [skinsShortcut,shareShortcut]) {
        await shortcut.waitFor();
        const box=await shortcut.boundingBox();
        assert(box.height>=44,'profile shortcut target is large enough for touch');
        assert(box.x>=0&&box.x+box.width<=width,'profile shortcuts fit viewport');
      }
      if(shots) await page.screenshot({path:shots+'/after-'+client+'-'+width+'.png'});
      if(width<=430){
        await skinsShortcut.click();
        await page.locator('#avatarBack.is-open').waitFor();
        assert(!await field.isVisible(),'Skins must replace Field Record');
        if(shots) await page.screenshot({path:shots+'/skins-'+client+'-'+width+'.png'});
        await page.locator('#closeAvatar').click();
        await page.evaluate(()=>FieldRecord.openSelf());
        await shareShortcut.click();
        await page.locator('#shareBack[data-open="1"]').waitFor();
        assert(!await field.isVisible(),'Share Studio must replace Field Record');
        await page.waitForFunction(()=>ShareCard.getDiagnostics().imageReady&&!ShareCard.getDiagnostics().busy);
        if(shots) await page.screenshot({path:shots+'/share-'+client+'-'+width+'.png'});
        await page.locator('#shareBack [data-close=shareBack]').click();
        await page.evaluate(()=>FieldRecord.openSelf());
        await field.getByRole('textbox',{name:'Player ID'}).waitFor();
        assert(diary.some(c=>c.p==='/webapp/skins'));
        assert(diary.some(c=>c.p==='/webapp/share/card/state'));
        assert(!diary.some(c=>c.p.startsWith('/webapp/skins/') || (c.p.startsWith('/webapp/share/card/')&&c.p!=='/webapp/share/card/state')),'opening must not equip or post');
      }
      await page.evaluate(()=>PlayerProfile.close());
      await page.evaluate(()=>HomeNav.openHub());
      await page.locator('#hubBack .ah4-identity').click();
      await field.getByRole('textbox',{name:'Player ID'}).waitFor();
      await page.evaluate(()=>{PlayerProfile.close(); HomeNav.closeAll();});
      // The legacy profile control is visually hidden on some layouts; exercise
      // its real DOM click path with .click(), rather than substituting a handler.
      await page.locator('.btn.profile').evaluate(el=>el.click());
      await field.getByRole('textbox',{name:'Player ID'}).waitFor();
      await page.evaluate(()=>PlayerProfile.close());
      await page.locator('#heroFrame').evaluate(el=>el.click());
      await char.waitFor();
      const skins=char.locator('[data-action=skins]');
      const avatar=char.locator('[data-action=avatar]');
      assert.match(await skins.innerText(), /Customize your character and profile appearance\./);
      assert.match(await avatar.innerText(), /Avatar Bonuses\s+Manage stat bonuses separately from your skin\./);
      for (const tile of [skins,avatar]) {
        assert(await tile.evaluate(el=>el.scrollWidth<=el.clientWidth+1), 'menu copy fits');
      }
      await char.locator('[data-action=field_record]').click();
      await field.getByRole('textbox',{name:'Player ID'}).waitFor();
      assert(!await char.isVisible());
      await page.evaluate(()=>PlayerProfile.open('654',{source:'remote_fixture'}));
      await field.getByText('Other Fixture',{exact:true}).waitFor();
      assert.equal(await field.getByRole('textbox',{name:'Player ID'}).count(),0);
      assert.equal(await field.locator('[data-pp-shortcut]').count(),0,'remote profile has no own-record shortcuts');
      console.log('PASS',client,width,'Hub footer/header, legacy Profile, Character entry, remote privacy');
      await ctx.close();
    }
    for (const stage of ['mobile','social','expired','mismatch']) {
      const {ctx,page,diary,pause,expire,mismatch}=await setup('browser-guest',390);
      const field=page.getByRole('dialog',{name:'Field Record',exact:true});
      if(stage==='expired'||stage==='mismatch') {
        if(stage==='expired') expire(); else mismatch();
        assert.equal(await page.evaluate(()=>FieldRecord.openSelf()),false);
        if(stage==='mismatch') await field.getByText('Profile is not available.').waitFor();
        else assert.equal(await field.isVisible(),false);
      } else {
        const barrier=pause(stage);
        await page.evaluate(()=>{window.navPending=FieldRecord.openSelf();});
        await barrier.arrived;
        await page.evaluate(()=>{window.__ahAlphaAccountSession={sessionToken:'another-account'};});
        barrier.release();
        assert.equal(await page.evaluate(()=>window.navPending),false);
        assert.equal(await field.isVisible(),false);
      }
      assert.equal(await page.getByRole('dialog',{name:'Character',exact:true}).isVisible(),false);
      if(stage==='mobile'||stage==='expired') assert(!diary.some(c=>c.p==='/webapp/player/profile'));
      assert.equal(await field.getByRole('textbox',{name:'Player ID'}).count(),0);
      console.log('PASS fail closed:',stage);
      await ctx.close();
    }
  }
} finally { await browser.close(); }
