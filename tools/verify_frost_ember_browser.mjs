/** Actual Alpha Husky WebApp UI, with a private deterministic backend-shaped fixture. */
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, extname } from 'node:path';
import { chromium } from 'playwright';

const baseline = process.argv.includes('--baseline');
const shots = process.env.FROST_SCREENSHOTS;
const frames = process.env.FROST_VIDEO_FRAMES;
const origin = 'https://app.alphahusky.win';
const base = '487188754cdb2e367b2e429aea1197cc2be04c33';
const sources = new Map();
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.mp4':'video/mp4','.jpg':'image/jpeg','.woff2':'font/woff2'};
function file(path) {
  if (sources.has(path)) return sources.get(path);
  let bytes;
  if (baseline) {
    try { bytes=execFileSync('git',['show', `${base}:${path}`],{stdio:['ignore','pipe','ignore'],maxBuffer:32*1024*1024}); } catch {}
  } else if (existsSync(path)) bytes=readFileSync(path);
  sources.set(path,bytes);
  return bytes;
}
const cors = { 'Access-Control-Allow-Origin':'*', 'Access-Control-Allow-Headers':'*', 'Access-Control-Allow-Methods':'GET,POST,OPTIONS' };
const rust={key:'rustfang_fangs',name:'Rustfang Fangs',slot:'fangs',type:'gear',level:1,rarity:'common',set:'Rustfang',stats:{strength:1},icon:'/assets/equip/rustfang_fangs.png'};
const ring={key:'rustfang_ring',name:'Rustfang Ring',slot:'ring',type:'gear',level:3,rarity:'rare',set:'Rustfang',stats:{luck:4},icon:'/assets/equip/rustfang_ring.png'};
const pack={key:'xp_surge',name:'XP Surge',type:'consumable',description:'An XP boost.',icon:'/assets/items/xp_surge.png',quantity:2};
const fresh={eligible:false,state:'COMPLETED'};
const tiers=['common','uncommon','rare','epic','legendary','mythic'];
function fixture(developed) {
  let equipped=false, lv=1, qty=developed?3:1, upgradeHold=null, rejectUpgrade=false, shards=5, rejectCraft=true;
  const calls=[];
  const storageState=()=>({ok:true,slots:[
    ...(qty?[{...rust,quantity:qty}]:[]),
    ring,pack,...(developed?Array.from({length:32},(_,i)=>({...ring,key:`fixture-ring-${i}`,name:i===5?'Vault Ring of the Descending Winter Constellations':`Vault Ring ${i}`,rarity:tiers[i%tiers.length],icon:i===0?'/missing-fixture-icon.webp':ring.icon,locked:i===6})):[])
  ],equippedBySlot:equipped?{fangs:{...rust,level:lv,stats:{strength:lv}}}:{},bones:lv===1?40:16,scrap:lv===1?8:0,rune_dust:0});
  const forgeState=()=>({equipped:equipped?[{...rust,stars:lv,maxStars:5,canUpgrade:lv===1,currentStats:{strength:lv},
    costNext:{bones:24,scrap:8,rune_dust:0},upgradePreview:{nextLevel:lv+1,currentStats:{strength:lv},nextStats:{strength:lv+1},
    cost:{bones:24,scrap:8,rune_dust:0},materials:{have:{bones:lv===1?40:16,scrap:lv===1?8:0,rune_dust:0}}}}]:[],balances:{bones:lv===1?40:16,scrap:lv===1?8:0,rune_dust:0},shards:{weapon_shards:shards},craftCfg:{baseCost:5},shardSlots:["weapon"]});
  async function route(r) {
    const req=r.request(),u=new URL(req.url()),p=u.pathname;
    if (req.method()==='OPTIONS') return r.fulfill({status:204,headers:cors});
    if (p.startsWith('/webapp/') || p.startsWith('/mobile/') || p==='/api/character-image') {
      let body={}; try {body=req.postDataJSON()||{};} catch {}
      calls.push({p,body});
      let v={ok:false,reason:'fixture_not_required'};
      if(p==='/mobile/auth/start-new') v={ok:true,session_token:'FROST_FIXTURE_ACCESS',expires_in:3600,guest_recovery_token:'FROST_FIXTURE_RECOVERY'};
      if(p==='/webapp/profile') v={ok:true,profile:{uid:'frost-fixture',nickname:developed?'Northfang':'First Signal',level:developed?18:1,skin:null}};
      if(p==='/webapp/tutorial/state') v={ok:true,data:{first_signal:fresh}};
      if(p==='/webapp/missions/state') v={ok:true,data:{firstSignal:fresh}};
      if(p==='/webapp/inventory/state') v=storageState();
      if(p==='/webapp/equipped/state') v={ok:true,data:{slots:Object.values(storageState().equippedBySlot),stats:{strength:equipped?lv+1:1,attack:equipped?lv+11:11,hp:100},level:1}};
      if(p==='/webapp/inventory/equip'){
        assert.equal(body.key,rust.key);
        if (!equipped && qty>0) qty--;
        equipped=true;v={ok:true};
      }
      if(p==='/webapp/inventory/remove'){
        assert.equal(body.key,rust.key);assert(body.run_id);assert(qty>0);
        qty--;v={ok:true,message:"Salvage confirmed"};
      }
      if(p==='/webapp/forge/craft'){
        assert.equal(body.slot,"weapon");assert.equal(body.count,1);assert.equal(body.refine,0);assert(body.run_id);assert.equal(shards,5);
        if (rejectCraft) v={ok:false,reason:"CRAFT_REJECTED"};
        else { shards=0; v={ok:true,spent:5,have_after:0,made:[{...ring,slot:"weapon",rarity:"mythic"}]}; }
      }
      if(p==='/webapp/forge/state') v={ok:true,data:forgeState()};
      if(p==='/webapp/forge/upgrade'){
        assert.equal(body.slot,rust.slot);assert.equal(body.use_ice_crystal,false);assert(body.run_id);
        if(upgradeHold) await upgradeHold;
        if(rejectUpgrade) v={ok:false,reason:'NOT_ENOUGH_MATERIALS'};
        else {lv++;v={ok:true,result:{ok:true,newLevel:lv}};}
      }
      if(p==='/webapp/pets/state') v={ok:true,pets:{pets:[],activePetId:null}};
      if(p==='/webapp/tactical-foundation/state') v={ok:true,data:{version:1,revision:1,completed:true,foundationStage:'completed',operations:{}}};
      return r.fulfill({json:v,headers:cors});
    }
    if(u.origin!==origin) return r.abort();
    const path=decodeURIComponent(p.slice(1))||'index.html';
    if(!resolve(path).startsWith(resolve('.')+'/')) return r.fulfill({status:404});
    const bytes=file(path);
    return bytes ? r.fulfill({body:bytes,contentType:mime[extname(path)]||'application/octet-stream'}) : r.fulfill({status:404});
  }
  return {calls,route,state:storageState,setReject:on=>rejectUpgrade=on,setRejectCraft:on=>rejectCraft=on,holdUpgrade:()=>{let finish;upgradeHold=new Promise(r=>finish=r);return ()=>{upgradeHold=null;finish();};}};
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
if(shots) mkdirSync(shots,{recursive:true});
if(frames) mkdirSync(frames,{recursive:true});
async function session(config, viewport) {
  const ctx=await browser.newContext({viewport,isMobile:viewport.width<1000,hasTouch:viewport.width<1000,reducedMotion:viewport.width===390?'no-preference':'reduce'});
  // Keep native UI callbacks isolated too; this is still a Browser Guest (no initData).
  await ctx.addInitScript(()=>{
    window.Telegram={WebApp:{initData:'',ready(){},expand(){},close(){},showAlert(){},HapticFeedback:{impactOccurred(){},notificationOccurred(){}}}};
  });
  await ctx.route('**/*',config.route);
  const page=await ctx.newPage();page.setDefaultTimeout(12000);
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Play as Guest',exact:true}).click();
  await page.getByRole('button',{name:/I saved the code/}).click();
  await page.waitForFunction(()=>window.Inventory?.open&&window.Forge?.openUpgrade&&window.__PROFILE__?.uid==='frost-fixture');
  await page.locator('.ah-boot-screen').waitFor({state:'hidden'});
  return {ctx,page};
}
const image=async(page,name)=>{if(shots)await page.screenshot({path:`${shots}/${baseline?'before':'after'}-${name}.png`});};
const contained=async (locator,label)=>{ const box=await locator.evaluate(el=>({w:el.scrollWidth,c:el.clientWidth}));assert(box.w<=box.c+2,`${label}: horizontal overflow ${JSON.stringify(box)}`); };
try {
  const sizes=baseline?[[390,844]]:[[320,690],[360,780],[390,844],[430,932],[844,390],[1366,900]];
  for (const [width,height] of sizes) {
    const fixtureState=fixture(width===390);
    const {ctx,page}=await session(fixtureState,{width,height});
    if(!baseline&&width===320) await page.evaluate(()=>{
      document.documentElement.style.setProperty('--tg-content-safe-area-inset-top','26px');
      document.documentElement.style.setProperty('--tg-content-safe-area-inset-bottom','22px');
    });
    await page.evaluate(async()=>{ window.frostInventoryStarted=performance.now(); await window.Inventory.open(); });
    const grid=page.locator('#inventory-grid');
    const item=grid.locator('[data-inv-item-key="rustfang_fangs"]');
    await item.waitFor();
    if (width===390) console.log('Inventory cold path at 390 px:',JSON.stringify(await page.evaluate(()=>{
      const grid=document.getElementById("inventory-grid");
      const first=grid.querySelector("[data-inv-item-key]").getBoundingClientRect();
      const matched=performance.getEntriesByType("resource").filter(r=>/inventory(?:_frost_ember)?\.(?:js|css)(?:\?|$)|item_presentation\.(?:js|css)(?:\?|$)/.test(r.name));
      return {elapsedMs: Math.round(performance.now()-window.frostInventoryStarted), firstCardY:Math.round(first.top), matchingResourceBytes: matched.reduce((sum,r)=>sum+r.encodedBodySize,0)};
    })));
    if (width===390) await page.waitForFunction(()=>{
      const grid=document.getElementById("inventory-grid");
      const loaded=[...grid.querySelectorAll("[data-inv-item-key] img")].filter(img=>img.naturalWidth>0);
      return loaded.some(img=>img.closest("[data-inv-item-key]").dataset.invItemKey.startsWith("fixture-ring-"))
        && loaded.some(img=>/potion|consum|xp/i.test(img.currentSrc));
    },null,{timeout:5000});
    await image(page,`inventory-${width}`);
    await contained(grid,`Inventory ${width}`);
    if(!baseline) {
      const quality = await item.evaluate(el=>({height:el.getBoundingClientRect().height,rarity:el.dataset.gearRarity,image:el.querySelector("img")?.currentSrc}));
      assert(quality.height>=44 && quality.rarity==='common' && quality.image.includes('/assets/equip/rustfang_fangs.png'));
      if(width===320) assert(parseFloat(await page.locator('.inv-root').evaluate(el=>getComputedStyle(el).paddingTop))>=26);
      if(width===390) {
        const archive=page.locator('.inv-root');
        const localWarm=await archive.evaluate(el=>{
          const header=el.querySelector("header").getBoundingClientRect();
          const first=el.querySelector("[data-inv-item-key]").getBoundingClientRect();
          const art=Object.values([...el.querySelectorAll("img")].reduce((a,img)=>({...a,[img.currentSrc]:img.naturalWidth}),{}));
          return {headerHeight:header.height,firstCardY:first.top,uniqueImagesDecoded:art.filter(Boolean).length};
        });
        console.log('Archive geometry at 390 px:',JSON.stringify(localWarm));
        await page.getByRole('button',{name:'Consumables',exact:true}).click();
        assert.equal(await grid.locator('[data-inv-item-key]').count(),1);
        await page.getByRole('button',{name:'Gear',exact:true}).click();
        assert.equal(await grid.locator('[data-inv-item-key]').count(),34);
        await page.getByRole('button',{name:'All',exact:true}).click();
        assert.equal(await grid.locator('[data-inv-item-key]').count(),35);
        const missing=grid.locator('[data-inv-item-key="fixture-ring-0"] img');
        await grid.locator('[data-inv-item-key="fixture-ring-0"]').scrollIntoViewIfNeeded();
        await page.waitForFunction(()=>document.querySelector('[data-inv-item-key="fixture-ring-0"] img')?.hidden);
        assert.equal(await missing.evaluate(img=>img.parentElement.classList.contains("inv-art-unavailable")),true);
        for(const rarity of tiers) assert(await grid.locator(`[data-gear-rarity="${rarity}"]`).count()>=1);
        await grid.locator('[data-inv-item-key="fixture-ring-5"]').click();
        const mythic=page.locator('#invItemBack .inv-inspect-hero');
        assert.equal(await mythic.getAttribute("data-gear-rarity"),"mythic");
        assert.match(await mythic.textContent(),/Mythic.*Vault Ring of the Descending Winter Constellations/is);
        await contained(page.locator('#invItemBody'),'Mythic detail 390');
        await image(page,'item-mythic-390');
        await page.evaluate(()=>window.Inventory.closeItem());
        await item.scrollIntoViewIfNeeded();
      }
    }
    await item.click();
    const inspect=page.locator('#invItemBack');
    await inspect.waitFor();
    await inspect.getByText('Rustfang Fangs',{exact:true}).first().waitFor();
    await image(page,`item-${width}`);
    await contained(page.locator('#invItemBody'),`Detail ${width}`);
    if(!baseline) {
      const table=inspect.getByRole('table',{name:'Item stat differences'});
      assert.match(await table.innerText(),/Change[\s\S]*\+1/);
      assert.equal(await inspect.locator('.inv-inspect-hero').getAttribute('data-gear-rarity'),'common');
      const controls=await inspect.getByRole('button',{name:/^Equip$/i}).boundingBox();
      assert(controls.height>=44,`Item sheet action height is ${controls.height}`);
      if(width===320) assert(parseFloat(await inspect.evaluate(el=>getComputedStyle(el).paddingBottom))>=22);
    }
    let equip=inspect.getByRole('button',{name:/^Equip$/i});
    if(await equip.count()) {
      await equip.click();
      await page.waitForFunction(()=>window.Inventory.equippedBySlot?.fangs?.key==='rustfang_fangs');
      assert(fixtureState.calls.some(x=>x.p==='/webapp/inventory/equip'&&x.body.key===rust.key));
      if (!baseline&&width===390) {
        assert.match(await item.getAttribute('aria-label'),/2 available.*Spare · match equipped/);
        await item.click();
        assert.match(await inspect.locator('.inv-inspect-status').textContent(),/Spare · match equipped/);
        assert.match(await inspect.getByRole('table',{name:'Item stat differences'}).innerText(),/Change[\s\S]*\+1[\s\S]*\+1[\s\S]*0/);
        await image(page,'item-spare-390');
        await page.evaluate(()=>window.Inventory.closeItem());
        await page.evaluate(()=>window.Equipped.open());
        await page.locator('#equipped-root [data-equip-slot="fangs"]:visible').first().click();
        await page.locator('#equipped-root').getByRole('button',{name:'Inspect',exact:true}).click();
        assert.equal(await inspect.locator('.inv-inspect-status').textContent(),'Equipped');
        assert.equal(await inspect.getByRole('button',{name:/^Equip$/i}).count(),0);
        await page.evaluate(()=>window.Inventory.closeItem());
      }
    } else assert.fail('Missing item equip action');
    await page.evaluate(()=>window.Forge.openUpgrade('rustfang_fangs'));
    const forge=page.locator('#ahForgeBack');
    const upgrade=forge.locator('.ah-upgrade-cta');
    await upgrade.waitFor();
    await contained(forge,`Forge ${width}`);
    await image(page,`forge-${width}`);
    if(!baseline&&(width===390||width===320)) {
      assert.equal(await forge.locator('.ah-stage').getAttribute('data-gear-rarity'),'common');
      if(width===320) {
        assert(parseFloat(await forge.locator('.ah-forge-head').evaluate(el=>getComputedStyle(el).paddingTop))>=26);
        assert(parseFloat(await forge.locator('.ah-forge-dock').evaluate(el=>getComputedStyle(el).paddingBottom))>=22);
      }
      if (width===390) {
        fixtureState.setReject(true);
        await upgrade.click();
        await page.waitForFunction(()=>!document.querySelector('.ah-upgrade-cta')?.disabled);
        assert.equal(await forge.getByText('UPGRADE COMPLETE',{exact:false}).count(),0);
        assert.equal(await forge.locator('.ah-forge-field-test.is-revealing').count(),0);
        fixtureState.setReject(false);
      }
    }
    if(width===390||(!baseline&&width===320)) {
      // Shell deliberately selects lite on phone dimensions. Compare no-motion and
      // lite against standard-motion at the same dimensions for capture, without
      // changing the game setting or business logic.
      if(!baseline&&width===390){
        assert(await page.locator("html").evaluate(el=>el.classList.contains("ah-perf-lite")));
        if(process.env.FROST_STANDARD_MOTION==="1") await page.evaluate(()=>{
          for(const el of [document.documentElement,document.body]) el.classList.remove("ah-perf-lite");
        });
      }
      const release=fixtureState.holdUpgrade();
      await upgrade.click();
      assert.equal(await forge.getByText('UPGRADE COMPLETE',{exact:false}).count(),0);
      if (frames&&!baseline&&width===390) await page.screenshot({path:`${frames}/000.png`});
      release();
      await forge.getByText('UPGRADE COMPLETE',{exact:false}).waitFor();
      assert(fixtureState.calls.some(x=>x.p==='/webapp/forge/upgrade'&&x.body.slot===rust.slot));
      if(!baseline) {
        const impact=forge.locator('.ah-forge-impact-icon');
        const animation=await impact.evaluate(el=>getComputedStyle(el).animationName);
        const isLite=process.env.FROST_STANDARD_MOTION!=='1';
        assert.equal(animation,width===320||isLite?'none':'ah-forge-impact-item');
        const heroAnim=await forge.locator('.ah-forge-impact-hero').evaluate(el=>getComputedStyle(el).animationName);
        assert.equal(heroAnim,width===320||!isLite?'none':'ah-forge-impact-verify');
        if(width===320||isLite) assert.equal(await forge.locator('.ah-forge-impact-art').evaluate(el=>getComputedStyle(el,'::after').animationName),'none');
        assert.match(await forge.locator('.ah-forge-field-test').innerText(),/Rustfang Fangs[\s\S]*★1[\s\S]*★2[\s\S]*\+1/);
      }
      if(frames&&!baseline&&width===390) for(let i=1;i<32;i++){
        await page.screenshot({path:`${frames}/${String(i).padStart(3,'0')}.png`});await page.waitForTimeout(33);
      }
      await image(page,`forge-confirmed-${width}`);
      if(!baseline&&width===390) {
        const exactNext=forge.getByRole('button',{name:/Field test in Tactical Ops/i});
        await exactNext.click();
        await page.locator('#tacticalOpsRoot[data-open="1"]').waitFor();
        assert(fixtureState.calls.some(x=>x.p==='/webapp/tactical-foundation/state'));
        await page.reload({waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>window.Forge?.openUpgrade&&window.__PROFILE__?.uid==='frost-fixture');
        await page.evaluate(()=>window.Forge.openUpgrade('rustfang_fangs'));
        await upgrade.waitFor();
        assert.equal(await forge.getByText('UPGRADE COMPLETE',{exact:false}).count(),0);
        assert.equal(await forge.locator('.ah-forge-field-test.is-revealing').count(),0);
      }
    }
    console.log(`PASS ${baseline?'baseline':'Frost & Ember'} ${width}×${height}`);
    await ctx.close();
  }
  if (!baseline) {
    const cfg=fixture(true);
    const {ctx,page}=await session(cfg,{width:390,height:844});
    await page.evaluate(()=>window.Inventory.open());
    const grid=page.locator("#inventory-grid");
    const details=page.locator("#invItemBack");
    await grid.locator('[data-inv-item-key="rustfang_fangs"]').click();
    const salvage=details.getByRole("button",{name:"x1",exact:true});
    page.once("dialog",d=>d.dismiss());
    await salvage.click();
    assert.equal(cfg.calls.filter(x=>x.p.endsWith("/inventory/remove")).length,0);
    page.once("dialog",async d=>{assert.match(d.message(),/Salvage Rustfang Fangs for 1 scrap/);await d.accept();});
    await salvage.click();
    await details.waitFor({state:"hidden"});
    await page.waitForFunction(()=>document.querySelector('[data-inv-item-key="rustfang_fangs"]')?.getAttribute("aria-label").includes("2 available"));
    assert.equal(cfg.calls.filter(x=>x.p.endsWith("/inventory/remove")).length,1);
    await grid.locator('[data-inv-item-key="fixture-ring-6"]').click();
    assert.match(await details.innerText(),/locked/i);
    assert.equal(await details.getByRole("button",{name:/^salvage$|^x1$/i}).count(),0);
    await page.evaluate(()=>{window.Inventory.closeItem();return window.Forge.open({buildingId:"forgotten_tokens_vault_forge"});});
    const forge=page.locator("#ahForgeBack");
    await forge.getByRole("button",{name:"Craft",exact:true}).click();
    await forge.getByRole("button",{name:"Forge Pull",exact:true}).click();
    await page.waitForFunction(()=>document.querySelector("#ahForgeBack .ah-upgrade-cta")?.textContent==="Forge Pull"&&
      !document.querySelector("#ahForgeBack .ah-upgrade-cta")?.disabled);
    assert.equal(await forge.locator(".ah-result").count(),0);
    cfg.setRejectCraft(false);
    await forge.getByRole("button",{name:"Forge Pull",exact:true}).click();
    await forge.locator('.ah-result[data-gear-rarity="mythic"]').waitFor();
    await forge.getByRole("button",{name:"Need Shards",exact:true}).waitFor();
    assert.equal(cfg.calls.filter(x=>x.p.endsWith("/forge/craft")).length,2);
    assert.equal(await forge.locator('.ah-forge-field-test.is-revealing').count(),0);
    console.log("PASS cancelled/confirmed/locked salvage; rejected and confirmed craft, original shard gating and Mythic receipt");
    await ctx.close();
  }
} finally {await browser.close();}
