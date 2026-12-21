/** Actual WebApp shell and armory with an isolated, deterministic API and real Chromium. */
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, extname } from 'node:path';
import { chromium } from 'playwright';

const BASELINE = process.argv.includes('--baseline');
const GUIDED = process.env.ARMORY_GUIDED_HANDOFF === '1';
const GUIDED_BEFORE = GUIDED && process.argv.includes('--before');
const GUIDED_BASE = '0c382b70c603c0d0f874fa7b8842826428582cf7';
const SHOTS = process.env.ARMORY_SCREENSHOTS;
const VIDS = process.env.ARMORY_VIDEO_DIR;
const ORIGIN = 'https://app.alphahusky.win';
const LOGO = /(?:^|\/)Ah\.png(?:\?|$)/i;
const BASE = 'f9a13539d01cc35437d60d42d4ca0d8d2299a411';
const sourceCache = new Map();
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.mp4':'video/mp4','.jpg':'image/jpeg','.woff2':'font/woff2'};

function source(path) {
  if (sourceCache.has(path)) return sourceCache.get(path);
  let bytes;
  if (!existsSync(path) || BASELINE || GUIDED_BEFORE) {
    // Only baseline-tracked paths are served for the before comparison.
    try {
      if (BASELINE || GUIDED_BEFORE) bytes = execFileSync('git', ['show', `${GUIDED_BEFORE ? GUIDED_BASE : BASE}:${path}`], { stdio:['ignore','pipe','ignore'], maxBuffer:32*1024*1024 });
    } catch {}
  } else bytes = readFileSync(path);
  sourceCache.set(path,bytes);
  return bytes;
}

const rust = {key:'rustfang_fangs',item_key:'rustfang_fangs',slot:'fangs',name:'Rustfang Fangs',rarity:'common',level:1,
  stats:{strength:1},img:'/assets/equip/rustfang_fangs.png'};
const relic = {key:'rustfang_ring',item_key:'rustfang_ring',slot:'ring',name:'Rustfang Ring',rarity:'rare',level:4,
  stats:{luck:2},img:'/assets/equip/rustfang_ring.png',set:'Rustfang'};
const petArt = process.env.ARMORY_COMPANION_ART;
const petPhoto = petArt && readFileSync(petArt);
const pet = petPhoto || BASELINE
  ? {id:'fixture-companion',name:'Dark Husky Pup',img:petPhoto ? '/qa/darkhuskypup.png' : '/assets/equip/rustfang_pet.png'}
  : {id:'fixture-companion',type:'husky_alpha',name:'Husky Alpha',img:'https://app.alphahusky.win/images/pet_progression/v1/husky_alpha.webp'};
const altSkin = {key:'shardglass',img:'/assets/skins/shardglass_skin.webp',name:'Shardglass Ronin'};
const skin = {key:'frostborn',img:'/assets/skins/frostborn_skin.webp',name:'Frostborn'};
const cors = { 'Access-Control-Allow-Origin':'*', 'Access-Control-Allow-Headers':'*', 'Access-Control-Allow-Methods':'GET,POST,OPTIONS' };

function fixture(developed, slow, guided = false) {
  let fangs = developed || guided ? null : rust, activeSkin = developed ? skin : null;
  let gearLevel = 1, delay = 0, nextProfileGate = null;
  const calls = [];
  const firstSignal = () => guided
    ? {eligible:true, state:fangs?'COMPLETED':'REWARD_RECEIVED', world_discovery:'pending',
        reward:{displayName:'Rustfang Fangs',itemKey:rust.key},
        completion:fangs && guided !== "unconfirmed"?{completed:true,statKey:'strength',before:1,after:2,delta:1}:null}
    : {eligible:false,state:'COMPLETED'};
  function state() {
    const str=1+(fangs ? gearLevel : 0), level=developed ? 18 : 1;
    return {level,stats:{level,hp:100,attack:10+str,defense:4,agility:3,luck:2,strength:str},
      slots:[...(fangs ? [{...fangs,level:gearLevel,stats:{strength:gearLevel}}] : []), ...(developed ? [relic,{...pet,key:pet.id,item_key:pet.id,slot:'pet',isPet:true,rarity:'uncommon',level:8}] : [])],
      activeSets: developed ? [{name:'Rustfang',set:'Rustfang',count:1,bonus:{luck:1}}] : [],
      totalBonus:{strength:fangs ? gearLevel : 0}};
  }
  const canonicalProfile = () => ({uid:'armory-fixture',nickname:developed?'Northfang':'First Signal',level:developed?18:1,
    skin:activeSkin, avatar:{key:'default',img:'/images/Ah.png'}});
  async function route(r) {
    const req=r.request(), u=new URL(req.url()), p=u.pathname;
    if(req.method()==='OPTIONS') return r.fulfill({status:204,headers:cors});
    if(p.startsWith('/webapp/') || p.startsWith('/mobile/') || p==='/api/character-image'){
      let body={}; try { body=req.postDataJSON()||{}; } catch {}
      calls.push({p,body});
      const equipped = state();
      const profile = canonicalProfile();
      let value={ok:false,reason:'fixture_not_required'};
      if(p==='/mobile/auth/start-new') value={ok:true,session_token:'ARMORY_FIXTURE_TOKEN',expires_in:3600,guest_recovery_token:'ARMORY_FIXTURE_RECOVERY'};
      if(p==='/webapp/profile') {
        value={ok:true,profile};
        const hold=nextProfileGate; nextProfileGate=null;
        if (hold) {hold.started(); await hold.gate;}
      }
      if(p==='/webapp/player/profile') value={ok:true,player:{...profile,name:profile.nickname,stats:equipped.stats,loadout:equipped.slots}};
      if(p==='/webapp/tutorial/state') value={ok:true,data:{first_signal:guided && !fangs ? {eligible:false,state:"NOT_STARTED"} : firstSignal()}};
      if(p==='/webapp/missions/state') value={ok:true,data:{firstSignal:firstSignal()}};
      if(p==='/webapp/skins') value={ok:true,skins:[skin,altSkin],owned:['default',skin.key,altSkin.key],equipped:{skin:activeSkin?.key||'default'}};
      if(p==='/webapp/skins/equip'){
        assert(['default',skin.key,altSkin.key].includes(body.skin));
        activeSkin=([skin,altSkin].find(x=>x.key===body.skin))||null; value={ok:true};
      }
      if(p==='/webapp/forge/state') value={ok:true,data:{balances:{bones:40,scrap:8,rune_dust:0},equipped:fangs?[{...rust,stars:gearLevel,maxStars:5,
        canUpgrade:true,currentStats:{strength:gearLevel},costNext:{bones:24,scrap:8,rune_dust:0},upgradePreview:{nextLevel:gearLevel+1,currentStats:{strength:gearLevel},nextStats:{strength:gearLevel+1}}}]:[]}};
      if(p==='/webapp/forge/upgrade') {
        assert.equal(body.slot,'fangs'); assert(body.run_id);
        gearLevel++; value={ok:true,result:{ok:true,newLevel:gearLevel}};
      }
      if(p==='/webapp/equipped/state') value={ok:true,data:equipped};
      if(p==='/webapp/inventory/state') value={ok:true,slots:(fangs?[]:[rust]).concat(developed?[...Array.from({length:32},(_,i)=>({...relic,key:`qa-ring-${i}`,item_key:`qa-ring-${i}`,name:`Rustfang Ring ${i}`}))]:[])};
      if(p==='/webapp/pets/state') value={ok:true,pets:{activePetId:developed?pet.id:null,pets:developed?[pet]:[]}};
      if(p==='/api/character-image') value={ok:true,url:activeSkin?.img || '/images/Ah.png'};
      if(p==='/webapp/inventory/equip'){
        assert.equal(body.key,rust.key);
        if(delay) await new Promise(done=>setTimeout(done,delay));
        fangs=rust;value={ok:true};
      }
      if(p==='/webapp/equipped/unequip'){
        assert.equal(body.slot,'fangs'); fangs=null;value={ok:true,data:state()};
      }
      return r.fulfill({json:value,headers:cors});
    }
    if(u.origin!==ORIGIN) return r.abort();
    if(p==='/qa/darkhuskypup.png'&&petPhoto) return r.fulfill({body:petPhoto,contentType:'image/png'});
    const path=decodeURIComponent(p).replace(/^\//,'')||'index.html';
    if (!resolve(path).startsWith(resolve('.') + '/')) return r.fulfill({status:404});
    const bytes=source(path);
    if (slow && (/equipped_v2\.css$/.test(p) || /frostborn_skin\.webp$/.test(p))) await new Promise(done=>setTimeout(done,260));
    return bytes ? r.fulfill({body:bytes,contentType:mime[extname(path)]||'application/octet-stream'}) : r.fulfill({status:404});
  }
  return {calls,route,setSkin:s=>activeSkin=s,setDelay:t=>delay=t,holdNextProfile(){
    let started, release;
    const captured=new Promise(r=>{started=r;});
    const gate=new Promise(r=>{release=r;});
    nextProfileGate={started,gate};
    return {captured,release};
  }};
}

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
if (SHOTS) mkdirSync(SHOTS,{recursive:true});
try {
  async function openGuest(ctx) {
    const page=await ctx.newPage();
    page.setDefaultTimeout(12000);
    await page.goto(ORIGIN+'/',{waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:'Play as Guest',exact:true}).click();
    await page.getByRole('button',{name:/I saved the code/}).click();
    await page.waitForFunction(()=>window.Equipped?.open && window.__PROFILE__?.uid==='armory-fixture');
    await page.locator('.ah-boot-screen').waitFor({state:'hidden'});
    return page;
  }
  async function openArmory(page) {
    await page.evaluate(async()=>{window.qaArmoryStartedAt=performance.now(); await window.Equipped.open();});
    await page.waitForFunction(()=>document.getElementById('equipped-character-img')?.naturalWidth>0 || document.querySelector('#equipped-root')?.dataset.preview==='failed');
    return page.locator('#equipped-root');
  }
  if (GUIDED) {
    for (const [width, guided] of [[320,true],[390,true],[430,true],...(!GUIDED_BEFORE ? [[390,"unconfirmed"]] : [])]) {
      const scenario = fixture(false,false,guided);
      const ctx = await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true});
      await ctx.route('**/*',scenario.route);
      const page = await openGuest(ctx);
      // Begin at the authoritative reward screen; other first-session steps are covered separately.
      assert(await page.evaluate(() => window.FirstSignalV2.open()));
      await page.getByRole('button',{name:/^EQUIP RUSTFANG$/i}).click();
      const root = page.locator('#equipped-root');
      const equip = root.getByRole('button',{name:'Equip selected'});
      await equip.waitFor();
      assert.equal(await page.getByRole('button',{name:'Enter Your First Battle'}).isVisible(),false);
      const originalURL = page.url();
      await equip.click();
      const next = page.getByRole('button',{name:'Enter Your First Battle'});
      if (GUIDED_BEFORE) {
        await page.waitForFunction(()=>document.querySelector('#eq-armory-receipt')?.textContent.includes('equipped'));
        assert.equal(await next.isVisible(), false);
        console.log('REPRODUCED guided equip silently ends in Armory at',width);
        await ctx.close();
        continue;
      }
      if (guided === 'unconfirmed') {
        await page.waitForFunction(()=>document.querySelector('#eq-armory-receipt')?.textContent.includes('equipped'));
        await page.waitForFunction(()=>window.Onboarding.getFirstSignal()?.state === 'COMPLETED');
        assert.equal(await next.isVisible(),false, 'an equip response alone must not unlock the handoff');
        console.log('PASS no battle CTA without authoritative completion receipt');
        await ctx.close();
        continue;
      }
      await next.waitFor({state:'visible'});
      assert.equal(page.url(),originalURL,'opening the handoff must not reboot the game');
      assert.equal(scenario.calls.filter(x=>x.p==='/webapp/inventory/equip').length,1);
      assert(await next.evaluate(btn => btn.getBoundingClientRect().width <= window.innerWidth &&
        btn.getBoundingClientRect().height >= 36));
      // Isolate the existing bridge separately from data writes.
      await page.evaluate(() => { window.Missions.openFirstPlayableBridge = async () => {
        document.body.dataset.qaBridgeCalled = "yes";
        return true;
      }; });
      await next.click();
      await page.waitForFunction(()=>document.body.dataset.qaBridgeCalled==='yes');
      await next.waitFor({state:'hidden'});
      console.log('PASS guided Rustfang equip → confirmed battle CTA at',width);
      await ctx.close();
    }
  } else {
  const widths = BASELINE ? [[390,844]] : [[320,690],[360,780],[390,844],[430,932],[844,390],[1366,900]];
  for (const [width,height] of widths) {
    const scenario = fixture(false,false);
    const ctx=await browser.newContext({viewport:{width,height},hasTouch:width<=844,isMobile:width<=844,
      reducedMotion:width===390?'no-preference':'reduce'});
    await ctx.route('**/*',scenario.route);
    const page=await openGuest(ctx);
    const root=await openArmory(page);
    const portrait=page.locator('#equipped-character-img');
    const art=await portrait.evaluate(img=>({src:img.currentSrc,width:img.naturalWidth}));
    if(BASELINE) assert(LOGO.test(art.src),`Expected to reproduce legacy artwork: ${JSON.stringify(art)}`);
    else assert(art.width>0&&!LOGO.test(art.src),`Guest should see the actual default art: ${JSON.stringify(art)}`);
    assert(scenario.calls.some(x=>x.p==='/webapp/equipped/state'));
    assert(scenario.calls.some(x=>x.p==='/webapp/pets/state'));
    assert.equal(await root.locator('#eq-pet-companion').isVisible(),false);
    if (width===390) console.log("Cold armory open (isolated fixture):",JSON.stringify(await page.evaluate(()=>{
      const elapsedMs=Math.round(performance.now()-window.qaArmoryStartedAt);
      const resources=performance.getEntriesByType("resource").filter(r=>r.name.includes("equipped_v2.css")||r.name===document.getElementById("equipped-character-img").currentSrc);
      return {elapsedMs,resources:resources.map(r=>({path:new URL(r.name).pathname,bytes:r.encodedBodySize}))};
    })));
    if (SHOTS) await page.screenshot({path:`${SHOTS}/${BASELINE?'before':'after'}-fresh-${width}.png`});
    if (!BASELINE) {
      const dimensions=await root.evaluate(el=>({w:el.getBoundingClientRect().width,scroll:el.scrollWidth,client:el.clientWidth}));
      assert(dimensions.scroll<=dimensions.client+1,`Armory has horizontal overflow: ${width} ${JSON.stringify(dimensions)}`);
      if (width===390) {
        await root.locator('[data-equip-slot="fangs"]:visible').first().click();
        await root.getByRole('button',{name:'Unequip',exact:true}).click();
        await page.waitForFunction(()=>!window.__AH_EQUIPPED_STATE__.slots.some(x=>x.slot==='fangs'));
        await root.getByRole('button',{name:'Backpack',exact:true}).click();
        const card=root.locator('[data-backpack-key="rustfang_fangs"]');
        await card.click();
        assert.match(await root.locator('.eq-rows').innerText(),/STR.*\+1/s);
        const receipt=root.locator('#eq-armory-receipt');
        scenario.setDelay(380);
        await root.getByRole('button',{name:'Equip selected'}).click();
        await page.waitForFunction(()=>window.__AH_EQUIPPED_STATE__.stats.strength===1);
        assert(!/equipped\b/.test(await receipt.textContent()||'')||/unequipped\b/.test(await receipt.textContent()||''),'no equip receipt while authority is pending');
        if (VIDS) {
          mkdirSync(VIDS,{recursive:true});
          for(let frame=0;frame<36;frame++) {
            await page.screenshot({path:`${VIDS}/${String(frame).padStart(3,'0')}.png`});
            await page.waitForTimeout(40);
          }
        }
        await page.waitForFunction(()=>window.__AH_EQUIPPED_STATE__.stats.strength===2);
        await page.waitForFunction(()=>/Rustfang Fangs equipped/.test(document.querySelector("#eq-armory-receipt")?.textContent||""));
        assert.match(await receipt.textContent(),/ATK \+1/);
        await page.evaluate(()=>window.Forge.openUpgrade("rustfang_fangs"));
        await page.locator(".ah-upgrade-cta").click();
        await page.getByRole("status",{name:"Forge upgrade complete, next field test available"}).waitFor();
        assert(scenario.calls.some(x=>x.p==="/webapp/forge/upgrade"&&x.body.slot==="fangs"));
        await page.evaluate(()=>window.Forge.close());
        await root.getByRole('button',{name:'Loadout',exact:true}).click();
        await page.waitForFunction(()=>window.__AH_EQUIPPED_STATE__.stats.strength===3);
        await page.waitForFunction(()=>/Rustfang Fangs upgraded/.test(document.querySelector("#eq-armory-receipt")?.textContent||""));
        if (SHOTS) await page.screenshot({path:`${SHOTS}/after-rustfang-upgrade-390.png`});
        // A regular reload reads Lv.2 without replaying the confirmation.
        await page.reload({waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>window.Equipped?.open && window.__PROFILE__?.uid==='armory-fixture');
        await openArmory(page);
        assert.match(await root.locator('[data-equip-slot="fangs"]:visible').first().innerText(),/LV 2/i);
        assert.equal(await receipt.isVisible(),false);
        assert(scenario.calls.some(x=>x.p==='/webapp/equipped/unequip'&&x.body.slot==='fangs'));
        assert(scenario.calls.some(x=>x.p==='/webapp/inventory/equip'&&x.body.key===rust.key));
      }
    }
    console.log(`PASS ${BASELINE?'baseline':'armory'} ${width}x${height}: ${JSON.stringify(art)}`);
    await ctx.close();
  }
  {
    const scenario=fixture(true,true);
    const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    await ctx.route('**/*',scenario.route);
    const page=await openGuest(ctx);
    await page.evaluate(()=>{window.qaSlowOpen=window.Equipped.open();});
    await page.waitForFunction(()=>document.querySelector('link[href*="equipped_v2.css"]'));
    if(!BASELINE) assert.equal(await page.locator('#equipped-root').count(),0,"slow CSS does not flash an unstyled Armory");
    await page.evaluate(()=>window.qaSlowOpen);
    const root=page.locator('#equipped-root');
    const art=page.locator('#equipped-character-img');
    await page.waitForFunction(()=>document.getElementById('equipped-character-img')?.naturalWidth>0);
    assert.match(await art.evaluate(el=>el.currentSrc),/frostborn_skin\.webp/);
    await root.locator('#eq-pet-companion').waitFor();
    await root.locator('#eq-pet-companion-img').evaluate(img=>img.decode());
    if (!BASELINE && !petPhoto) {
      const art = await root.locator('#eq-pet-companion-img').evaluate(img=>({src:new URL(img.currentSrc).pathname,width:img.naturalWidth}));
      assert.deepEqual(art,{src:'/images/pet_progression/v1/husky_alpha.webp',width:512});
    }
    if(SHOTS&&BASELINE&&await page.evaluate(()=>!document.querySelector('link[href*="equipped_v2.css"]')?.sheet))
      await page.screenshot({path:`${SHOTS}/before-unstyled-slow-css-390.png`});
    await page.waitForFunction(()=>document.querySelector('link[href*="equipped_v2.css"]')?.sheet);
    if(SHOTS) await page.screenshot({path:`${SHOTS}/${BASELINE?'before':'after'}-developed-390.png`});
    if(!BASELINE) {
      await root.getByRole('button',{name:'Backpack',exact:true}).click();
      await root.locator('[data-eq-cat="accessories"]').click();
      assert.equal(await root.locator('[data-backpack-key]').count(),32);
      await root.getByRole('searchbox',{name:'Search backpack'}).fill('Rustfang Ring 31');
      assert.equal(await root.locator('[data-backpack-key]').count(),1);
      assert.equal(await root.locator('[data-backpack-key]').getAttribute('data-rarity'),'rare');
      assert.match(await root.locator('#eq-sets').textContent(),/Rustfang/);
      const beforeInventory=scenario.calls.filter(x=>x.p==='/webapp/inventory/state').length;
      await root.getByRole('button',{name:'Open Inventory'}).click();
      await page.locator('#inventory-grid').waitFor();
      assert(scenario.calls.filter(x=>x.p==='/webapp/inventory/state').length>beforeInventory);
      // Return through the current app shell; the Skin Gallery is not hosted by the Armory.
      await page.reload({waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.Equipped?.open && window.__PROFILE__?.uid==='armory-fixture');
      await page.waitForFunction(()=>document.getElementById('skinButtons'));
      await page.evaluate(async()=>{await window.ensureSkinsLoaded(window.apiPost);await window.Skins.open();});
      await page.locator('#skinButtons [data-skin="shardglass"]').click();
      // Regression: a GET-equivalent profile read started before equip must not win.
      const oldProfile=scenario.holdNextProfile();
      await page.evaluate(()=>{void window.loadProfile();});
      await oldProfile.captured;
      const equippedResponse=page.waitForResponse(r=>r.url().endsWith("/webapp/skins/equip"));
      await page.locator('#equipSkin').click();
      await equippedResponse;
      oldProfile.release();
      await page.waitForFunction(()=>window.__PROFILE__?.skin?.key==='shardglass');
      assert(scenario.calls.some(x=>x.p==='/webapp/skins/equip'&&x.body.skin===altSkin.key));
      await page.reload({waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.Equipped?.open && window.__PROFILE__?.uid==='armory-fixture');
      await page.evaluate(()=>window.PlayerProfile.open("armory-fixture",{source:"field_record_self"}));
      const profile=page.locator('#playerProfileBack');
      const portrait=profile.locator('img.pp-identity-portrait');
      assert.match(await portrait.evaluate(async el=>{await el.decode();return el.currentSrc;}),/player_identity\/v1\/shardglass-portrait\.webp/);
      await page.evaluate(()=>window.PlayerProfile.close());
      await openArmory(page);
      assert.match(await art.evaluate(el=>el.currentSrc),/shardglass_skin\.webp/);
      // Missing custom art must not leave a broken hero image or revert to the logo.
      scenario.setSkin({key:'missing_fixture_skin',name:'Missing fixture',img:'/qa/not-found.webp'});
      await page.evaluate(()=>window.loadProfile());
      await page.waitForFunction(()=>document.querySelector('#equipped-root')?.dataset.preview==='failed' ||
        document.getElementById('equipped-character-img')?.currentSrc.includes('lunarhowl_skin.webp'));
      assert(!LOGO.test(await art.evaluate(el=>el.currentSrc)));
    }
    console.log(`PASS ${BASELINE?'baseline':'armory'} equipped Frostborn and known companion at 390x844`);
    await ctx.close();
  }

  }
} finally {await browser.close();}
