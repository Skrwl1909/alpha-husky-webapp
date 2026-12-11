/** Runs the actual WebApp shell against a loopback signed aiohttp test server.
 * Requires the private backend fixture info over stdin, never a real game account.
 * The frontend setup/profile and unrelated traffic are synthetic/shimmed.
 */
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';

const info=JSON.parse(readFileSync(0,'utf8'));
const url=new URL(info.address);
assert.equal(url.protocol,'http:');
assert(['127.0.0.1','localhost'].includes(url.hostname));
assert(url.port && url.pathname==='/');
const {initData}=info;
const key="rustfang_fangs", slot="fangs", unlockedId="a".repeat(32), lockedId="b".repeat(32);
assert(typeof initData==='string' && /^[0-9a-f]{32}$/.test(unlockedId) && /^[0-9a-f]{32}$/.test(lockedId));
assert(initData.includes('auth_date=') && initData.includes('hash='));
const origin='https://app.alphahusky.win';
const width=Number(process.env.EQUIPMENT_QA_WIDTH || 390);
const uid='signed-equipment-browser-fixture';
const profile={uid,nickname:'Northfang',level:1,skin:null};
const firstSignal={eligible:false,state:'COMPLETED'};
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.mp4':'video/mp4','.woff2':'font/woff2'};
const actualPaths=new Set([
  '/webapp/inventory/state','/webapp/equipped/state','/webapp/inventory/equip','/webapp/equipped/unequip',
  '/webapp/inventory/instance-lock','/webapp/inventory/salvage-multiple','/webapp/forge/state','/webapp/forge/upgrade'
]);
const traces=[];
let dropNextAck=false, staleNext=false;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try {
  const context=await browser.newContext({viewport:{width,height:Math.round(width*844/390)},isMobile:true,hasTouch:true});
  await context.route('**/*',async r=>{
    const req=r.request(), u=new URL(req.url()), p=u.pathname;
    if(req.method()==='OPTIONS') return r.fulfill({status:204,headers:cors});
    if (actualPaths.has(p)) {
      const b=req.postDataJSON();
      // This signer was supplied by the pinned Python fixture for its synthetic UID.
      // No browser cookie, Telegram token or user data is used here.
      delete b.session_token; delete b.init_data;
      assert(b.equipmentInstancesV1===true || (p==='/webapp/forge/upgrade' && Number.isInteger(b.gearRevision)),p);
      if (staleNext && p.endsWith('/equip')) { b.gearRevision--; staleNext=false; }
      const response=await fetch(new URL(p,url),{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...b,initData})});
      const value=await response.json();
      traces.push({path:p,request:b,response:value,status:response.status});
      if (dropNextAck && p.endsWith('/equip')) { dropNextAck=false; assert.equal(response.status,200); return r.abort('connectionreset'); }
      return r.fulfill({status:response.status,json:value,headers:cors});
    }
    let payload;
    switch (p) {
      case '/mobile/auth/start-new': payload={ok:true,session_token:'SIGNED_GEAR_TEST',expires_in:3600,guest_recovery_token:'SIGNED_GEAR_RECOVERY'}; break;
      case '/webapp/profile': payload={ok:true,profile}; break;
      case '/webapp/player/profile': payload={ok:true,player:{...profile,name:profile.nickname,stats:{strength:1}}}; break;
      case '/webapp/tutorial/state': payload={ok:true,data:{first_signal:firstSignal}}; break;
      case '/webapp/missions/state': payload={ok:true,data:{firstSignal}}; break;
      case '/webapp/pets/state': payload={ok:true,pets:{activePetId:null,pets:[]}}; break;
      case '/api/character-image': payload={ok:true,url:'/assets/skins/lunarhowl_skin.webp'}; break;
      case '/qa/item.webp': return r.fulfill({body:readFileSync('assets/equip/rustfang_weapon.png'),contentType:'image/png'});
      default:
        if(p.startsWith('/webapp/')||p.startsWith('/mobile/')) payload={ok:false,reason:'fixture_not_required'};
    }
    if(payload) return r.fulfill({json:payload,headers:cors});
    if(u.origin!==origin) return r.abort();
    const path=decodeURIComponent(p.slice(1))||'index.html';
    if (!resolve(path).startsWith(resolve('.') + '/') || !existsSync(path)) return r.fulfill({status:404});
    return r.fulfill({body:readFileSync(path),contentType:mime[extname(path)]||'application/octet-stream'});
  });
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Play as Guest',exact:true}).tap();
  await page.getByRole('button',{name:/I saved the code/}).tap();
  await page.waitForFunction(expected=>window.Inventory?.open && window.__PROFILE__?.uid===expected,uid);
  await page.locator('.ah-boot-screen').waitFor({state:'hidden'});
  await page.evaluate(()=>Inventory.open());
  const inv=page.locator('#inventory-grid');
  const tile=id=>inv.locator('[data-inv-item-key="'+(id?'@'+id:key)+'"]');
  const inspect=page.locator('#invItemBody');
  assert.match(await tile().innerText(),/×2/);
  assert.match(await tile(unlockedId).innerText(),/★4/);
  assert.match(await tile(lockedId).innerText(),/★2/);
  await tile(lockedId).tap();
  assert.equal(await inspect.getByRole('button',{name:'SALVAGE',exact:true}).count(),0);
  assert.match(await inspect.innerText(),/\+2/);
  await page.evaluate(()=>Inventory.closeItem());

  await tile(unlockedId).tap();
  const equip=()=>inspect.getByRole('button',{name:'EQUIP',exact:true});
  staleNext=true;
  const rejected=page.waitForResponse(r=>new URL(r.url()).pathname==='/webapp/inventory/equip');
  const refreshed=page.waitForResponse(r=>new URL(r.url()).pathname==='/webapp/inventory/state');
  await equip().tap();
  assert.equal((await rejected).status(),409);
  assert.equal((await refreshed).status(),200);
  await page.waitForFunction(()=>!window.Inventory?._equipPending && !window.Inventory?._equipmentStateUnavailable);
  await page.locator('#invItemBack').waitFor({state:'hidden'});
  await tile(unlockedId).waitFor();
  assert.equal(traces.findLast(x=>x.path.endsWith('/equip')).status,409);
  await tile(unlockedId).tap();
  dropNextAck=true;
  await equip().tap();
  await page.waitForFunction(()=>window.Inventory?._equipPending===false);
  await equip().tap();
  await page.waitForFunction(({slot,id})=>window.Inventory?._equipmentIdentity?.worn[slot]===id,{slot,id:unlockedId});
  const equipAttempts=traces.filter(x=>x.path.endsWith('/equip'));
  assert.equal(equipAttempts.length,3);
  assert.deepEqual(equipAttempts[1].request,equipAttempts[2].request);
  assert.equal(equipAttempts[2].response.idempotent,true);
  assert.match(await tile().innerText(),/×2/);

  await page.evaluate(()=>Forge.open({buildingId:"qa-vault"}));
  const cta=page.locator('button.ah-upgrade-cta');
  await cta.tap();
  await page.locator('section.ah-forge-field-test').waitFor();
  const upgraded=traces.findLast(x=>x.path.endsWith('/forge/upgrade'));
  assert.equal(upgraded.status,200);
  assert.equal(upgraded.request.instanceId,unlockedId);
  assert.equal(upgraded.response.result.instanceId,unlockedId);
  assert.equal(upgraded.response.result.newLevel,5);
  await page.evaluate(()=>Forge.close());
  await page.evaluate(()=>Equipped.open());
  const armory=page.locator('#equipped-root');
  await page.waitForFunction(()=>Equipped.equippedReady && Equipped.backpackReady);
  await armory.locator('[data-equip-slot="'+slot+'"]').first().tap();
  await armory.locator('[data-equipped-action=pane-backpack]').tap();
  await armory.locator('[data-backpack-key="'+key+'"]').tap();
  assert.match(await armory.locator('#eq-compare-host').innerText(),/★5/);
  await armory.locator('#eq-compare-host').getByRole('button',{name:'Lock equipped copy',exact:true}).tap();
  await armory.locator('#eq-compare-host').getByRole('button',{name:'Unlock equipped copy',exact:true}).waitFor();
  const newLock=traces.findLast(x=>x.path.endsWith('/instance-lock'));
  assert.equal(newLock.status,200);
  assert.equal(newLock.response.instanceId,unlockedId);
  assert.equal(newLock.response.locked,true);
  await armory.locator('#eq-compare-host [data-equipped-action=unequip]').tap();
  await page.waitForFunction(slot=>Equipped._equippedIdentity && !Equipped._equippedIdentity.worn[slot] && !Equipped.pendingAction,slot);
  assert.equal(traces.findLast(x=>x.path.endsWith('/unequip')).response.instanceId,unlockedId);
  await page.evaluate(()=>Inventory.open());
  assert.match(await tile(unlockedId).innerText(),/★5/);
  await tile(unlockedId).tap();
  assert.equal(await inspect.getByRole('button',{name:'SALVAGE',exact:true}).count(),0);
  await inspect.getByRole('button',{name:'UNLOCK COPY',exact:true}).tap();
  await inspect.getByRole('button',{name:'LOCK COPY',exact:true}).waitFor();
  page.once('dialog',d=>{assert.match(d.message(),/★5 Rustfang/);return d.accept();});
  await inspect.getByRole('button',{name:'SALVAGE',exact:true}).tap();
  await page.waitForFunction(id=>window.Inventory?._equipmentIdentity && !(id in Inventory._equipmentIdentity.instances),unlockedId);
  const salvage=traces.findLast(x=>x.path.endsWith('/salvage-multiple'));
  assert.equal(salvage.status,200);
  assert.equal(salvage.request.quantity,1);
  assert.equal(salvage.response.instanceId,unlockedId);
  const last=traces.findLast(x=>x.path.endsWith('/inventory/state')).response;
  assert(last.slots.some(x=>x.instanceId===lockedId && x.locked && x.level===2));
  assert(last.slots.some(x=>x.itemKey===key && !x.instanceId && x.stackQty===2));
  console.log('PASS signed browser '+width+'px: exact DTO and instance IDs, stale 409, lost ACK replay once, equip/upgrade/lock/unequip, confirmed salvage, protected sibling & base stack');
} finally { await browser.close(); }
