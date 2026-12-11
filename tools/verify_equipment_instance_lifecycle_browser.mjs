/** Actual Inventory + Armory shell. Deterministic synthetic transport, no production writes. */
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { chromium } from 'playwright';

const ORIGIN = 'https://app.alphahusky.win';
const sourceCache = new Map();
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.mp4':'video/mp4','.jpg':'image/jpeg','.woff2':'font/woff2'};

function source(path) {
  if (sourceCache.has(path)) return sourceCache.get(path);
  const bytes=existsSync(path) ? readFileSync(path) : null;
  sourceCache.set(path,bytes);
  return bytes;
}

const rust = {key:'rustfang_fangs',item_key:'rustfang_fangs',slot:'fangs',type:'gear',name:'Rustfang Fangs',rarity:'common',level:1,
  stats:{strength:1},img:'/assets/equip/rustfang_fangs.png'};
const cors = { 'Access-Control-Allow-Origin':'*', 'Access-Control-Allow-Headers':'*', 'Access-Control-Allow-Methods':'GET,POST,OPTIONS' };


const upgradeId='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', otherId='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
const profile={uid:'equipment-instance-fixture',nickname:'Northfang',level:18,skin:null};
const firstSignal={eligible:false,state:'COMPLETED'};
const calls=[];
const commits=new Map();
const instances={
  [upgradeId]:{itemKey:rust.key,data:{level:4,stat_bonus:{strength:4,luck:1}},locked:false},
  [otherId]:{itemKey:rust.key,data:{level:2,stat_bonus:{strength:2}},locked:true},
};
let revision=12, baseQty=2, worn=null, stale=false, loseNextAck=false, downgraded=false, malformed=false, salvageEnabled=false, salvagePrepared=false;
const side=()=>({revision,instances,worn:worn?.instanceId ? {fangs:worn.instanceId} : {}});
const dto=id=>id
  ? {...rust,level:instances[id].data.level,stats:instances[id].data.stat_bonus,locked:instances[id].locked,instanceId:id,salvageAvailable:salvageEnabled&&!instances[id].locked,qty:1}
  : {...rust,instanceId:null,qty:worn ? 1 : baseQty};
async function route(r) {
  const req=r.request(), u=new URL(req.url()), p=u.pathname;
  if(req.method()==='OPTIONS') return r.fulfill({status:204,headers:cors});
  if (p.startsWith('/webapp/') || p.startsWith('/mobile/') || p==='/api/character-image') {
    let b={}; try { b=req.postDataJSON()||{}; } catch {}
    calls.push({p,b});
    let value={ok:false,reason:'fixture_not_required'};
    if(p==='/mobile/auth/start-new') value={ok:true,session_token:'GEAR_FIXTURE_TOKEN',expires_in:3600,guest_recovery_token:'GEAR_FIXTURE_RECOVERY'};
    if(p==='/webapp/profile') value={ok:true,profile};
    if(p==='/webapp/player/profile') value={ok:true,player:{...profile,name:profile.nickname,stats:{strength:1},loadout:worn?[worn]:[]}};
    if(p==='/webapp/tutorial/state') value={ok:true,data:{first_signal:firstSignal}};
    if(p==='/webapp/missions/state') value={ok:true,data:{firstSignal}};
    if(p==='/api/character-image') value={ok:true,url:'/assets/skins/lunarhowl_skin.webp'};
    if(p==='/webapp/pets/state') value={ok:true,pets:{activePetId:null,pets:[]}};
    if(p==='/webapp/inventory/state') {
      if (salvagePrepared) return r.fulfill({status:409,json:{ok:false,reason:'equipment_salvage_pending'},headers:cors});
      assert.equal(b.equipmentInstancesV1,true);
      const slots=(baseQty ? [{...dto(null),qty:baseQty}] : []).concat(Object.keys(instances).filter(id=>worn?.instanceId!==id).map(dto));
      if (malformed && slots.some(x=>x.instanceId===upgradeId)) slots.find(x=>x.instanceId===upgradeId).stats={strength:1};
      value={ok:true,slots,equippedBySlot:worn?{fangs:worn}:{},bones:18,scrap:12,rune_dust:3,...(downgraded?{}:{equipmentInstancesV1:side()})};
    }
    if(p==='/webapp/equipped/state') {
      assert.equal(b.equipmentInstancesV1,true);
      value={ok:true,data:{level:18,stats:{strength:1+(worn?.stats.strength || 0)},slots:worn?[worn]:[],equipmentInstancesV1:side()}};
    }
    if (['/webapp/inventory/equip','/webapp/equipped/unequip','/webapp/inventory/instance-lock','/webapp/inventory/salvage-multiple'].includes(p)) {
      assert.equal(b.equipmentInstancesV1,true);
      if (p.endsWith('/salvage-multiple') && b.resumePrepared === true) {
        assert.equal(salvagePrepared,true);
        assert.equal(b.instanceId,undefined);
        assert.equal(b.run_id,undefined);
        salvagePrepared=false;
        baseQty--;
        revision++;
        return r.fulfill({json:{ok:true,gearRevision:revision,itemId:rust.key,instanceId:null,salvagedCount:1,
          reward:{scrap:2,rune_dust:0},remainingCount:baseQty},headers:cors});
      }
      assert(typeof b.run_id==='string' && b.run_id.length>=8);
      const existing=commits.get(b.run_id);
      if (existing) {
        assert.deepEqual({p,b},existing.request);
        return r.fulfill({json:existing.receipt,headers:cors});
      }
      if (stale) {
        stale=false;
        revision++;
        return r.fulfill({status:409,json:{ok:false,reason:'gear_preview_stale'},headers:cors});
      }
      assert.equal(b.gearRevision,revision);
      if (!p.endsWith("/salvage-multiple")) assert.equal(b.expectedWornInstanceId,worn?.instanceId ?? null);
      if (p.endsWith('/equip')) {
        assert.equal(b.key,rust.key);
        if(worn && worn.instanceId===null) baseQty++;
        if(b.instanceId===null) baseQty--;
        worn={...dto(b.instanceId),qty:1};
      } else if (p.endsWith('/unequip')) {
        assert.equal(b.slot,'fangs');
        assert.equal(b.instanceId,worn?.instanceId??null);
        if (worn && worn.instanceId===null) baseQty++;
        worn=null;
      } else if (p.endsWith('/salvage-multiple')) {
        assert(salvageEnabled);
        assert.equal(b.itemId,rust.key);
        assert.equal(b.quantity,1);
        assert.equal(b.instanceId,upgradeId);
        assert.equal(instances[b.instanceId].locked,false);
        delete instances[b.instanceId];
      } else {
        assert.equal(typeof b.locked,'boolean');
        instances[b.instanceId].locked=b.locked;
      }
      value={ok:true,gearRevision:++revision,instanceId:b.instanceId,slot:'fangs',
        ...(p.endsWith('/instance-lock')?{locked:b.locked}:{}),
        ...(p.endsWith('/salvage-multiple')?{itemId:b.itemId,salvagedCount:1,reward:{scrap:2,rune_dust:0},remainingCount:baseQty}:{})};
      commits.set(b.run_id,{request:{p,b},receipt:value});
      if (loseNextAck) {
        loseNextAck=false;
        return r.abort('connectionreset');
      }
    }
    return r.fulfill({json:value,headers:cors});
  }
  if(u.origin!==ORIGIN) return r.abort();
  const path=decodeURIComponent(p.slice(1)) || 'index.html';
  if(!resolve(path).startsWith(resolve('.')+'/')) return r.fulfill({status:404});
  const bytes=source(path);
  return bytes ? r.fulfill({body:bytes,contentType:mime[extname(path)]||'application/octet-stream'}) : r.fulfill({status:404});
}

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try {
  const width=Number(process.env.EQUIPMENT_QA_WIDTH || 390);
  const ctx=await browser.newContext({viewport:{width,height:Math.round(width*844/390)},isMobile:true,hasTouch:true});
  await ctx.route('**/*',route);
  const page=await ctx.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(ORIGIN+'/',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Play as Guest',exact:true}).tap();
  await page.getByRole('button',{name:/I saved the code/}).tap();
  await page.waitForFunction(uid=>window.Equipped?.open && window.Inventory?.open && window.__PROFILE__?.uid===uid,'equipment-instance-fixture');
  await page.locator('.ah-boot-screen').waitFor({state:'hidden'});
  await page.evaluate(()=>window.Inventory.open());
  const inv=page.locator('#inventory-grid'), inspect=page.locator('#invItemBody');
  const tile=id=>inv.locator('[data-inv-item-key="'+(id ? '@'+id : rust.key)+'"]');
  const action=()=>inspect.getByRole('button',{name:'EQUIP',exact:true});
  assert.equal(await inv.locator('button').count(),3);
  assert.match(await tile().innerText(),/×2/);
  assert.match(await tile(upgradeId).innerText(),/★4/);
  assert.match(await tile(otherId).innerText(),/Locked/);
  await tile(upgradeId).tap();
  assert.match(await inspect.innerText(),/\+4/);
  assert.match(await inspect.innerText(),/\+1/);
  assert.equal(await inspect.getByRole('button',{name:'SALVAGE'}).count(),0);
  await inspect.getByRole('button',{name:'LOCK COPY',exact:true}).tap();
  await inspect.getByRole('button',{name:'UNLOCK COPY',exact:true}).waitFor();
  assert.equal(instances[upgradeId].locked,true);
  assert.equal(instances[otherId].locked,true);
  await inspect.getByRole('button',{name:'UNLOCK COPY',exact:true}).tap();
  await inspect.getByRole('button',{name:'LOCK COPY',exact:true}).waitFor();
  assert.equal(instances[upgradeId].locked,false);
  assert.equal(instances[otherId].locked,true);

  const gesture=()=>page.waitForResponse(resp=>new URL(resp.url()).pathname==='/webapp/inventory/equip').catch(()=>{});
  stale=true;
  const staleResponse=gesture();
  await action().tap();
  await staleResponse;
  await tile(upgradeId).waitFor();
  assert.equal(worn,null);
  await tile(upgradeId).tap();
  loseNextAck=true;
  await action().tap();
  await page.waitForFunction(()=>window.Inventory?._equipPending===false);
  assert.equal(worn?.instanceId,upgradeId);
  await action().tap();
  await page.waitForFunction(id=>window.Inventory?._equipmentIdentity?.worn.fangs===id,upgradeId);
  const writes=calls.filter(c=>c.p==='/webapp/inventory/equip');
  assert.equal(writes.length,3);
  assert.deepEqual(writes[1].b,writes[2].b);
  assert.equal(writes[2].b.instanceId,upgradeId);
  assert.equal(await tile(upgradeId).count(),0);
  await tile().tap();
  assert.match(await inspect.innerText(),/[-−]3/);
  await page.evaluate(()=>{ Inventory.closeItem(); return Equipped.open(); });
  await page.waitForFunction(()=>window.Equipped?.backpackReady && window.Equipped?.equippedReady);
  const armory=page.locator('#equipped-root');
  await armory.locator('[data-equip-slot=fangs]').first().tap();
  await armory.locator("[data-equipped-action=pane-backpack]").tap();
  await armory.locator('[data-backpack-key="'+rust.key+'"]').tap();
  assert.match(await armory.locator('#eq-compare-host').innerText(),/★4/);
  await armory.locator('#eq-compare-host [data-equipped-action=equip]').tap();
  await page.waitForFunction(()=>window.Equipped?._equippedIdentity && Equipped._equippedIdentity.worn.fangs==null && !Equipped.pendingAction);
  assert.equal(worn?.instanceId,null);
  assert.equal(baseQty,1);
  await armory.locator('[data-backpack-key="@'+upgradeId+'"]').tap();
  assert.match(await armory.locator('#eq-compare-host').innerText(),/\+3/);
  await armory.locator('#eq-compare-host [data-equipped-action=equip]').tap();
  await page.waitForFunction(id=>window.Equipped?._equippedIdentity?.worn.fangs===id && !Equipped.pendingAction,upgradeId);
  assert.equal(baseQty,2);
  await armory.locator('[data-backpack-key="'+rust.key+'"]').tap();
  await armory.locator('#eq-compare-host [data-equipped-action=unequip]').tap();
  await page.waitForFunction(()=>window.Equipped?._equippedIdentity && Equipped._equippedIdentity.worn.fangs==null && !Equipped.pendingAction);
  assert.equal(worn,null);
  assert.equal(baseQty,2);
  assert.equal(instances[upgradeId].data.level,4);
  assert.equal(instances[otherId].data.level,2);
  await page.evaluate(()=>Inventory.open());
  assert.match(await tile(upgradeId).innerText(),/★4/);
  assert.match(await tile(otherId).innerText(),/★2/);
  assert.match(await tile().innerText(),/×2/);

  malformed=true;
  await page.evaluate(()=>Inventory.open());
  assert.equal(await inv.getByText('Connection error').count(),1);
  malformed=false;
  downgraded=true;
  await page.evaluate(()=>Inventory.open());
  assert.equal(await inv.getByText('Connection error').count(),1);
  const before=calls.filter(c=>c.p==='/webapp/inventory/equip').length;
  await page.evaluate(k=>Inventory.equip(k,{serverValidated:true}),rust.key);
  assert.equal(calls.filter(c=>c.p==='/webapp/inventory/equip').length,before);
  downgraded=false;
  salvageEnabled=true;
  await page.evaluate(()=>Inventory.open());
  await tile(otherId).tap();
  assert.equal(await inspect.getByRole('button',{name:'SALVAGE',exact:true}).count(),0);
  await page.evaluate(()=>Inventory.closeItem());
  await tile(upgradeId).tap();
  page.once('dialog',dialog=>{
    assert.match(dialog.message(),/★4 Rustfang Fangs/);
    return dialog.accept();
  });
  await inspect.getByRole('button',{name:'SALVAGE',exact:true}).tap();
  await page.waitForFunction(id=>window.Inventory?._equipmentIdentity && !(id in Inventory._equipmentIdentity.instances),upgradeId);
  const salvage=calls.filter(c=>c.p==='/webapp/inventory/salvage-multiple');
  assert.equal(salvage.length,1);
  assert.equal(salvage[0].b.instanceId,upgradeId);
  assert.equal(salvage[0].b.quantity,1);
  assert.equal(baseQty,2);
  assert.equal(instances[otherId].locked,true);
  salvagePrepared=true;
  await page.reload();
  await page.waitForFunction(()=>window.Inventory?.open);
  await page.evaluate(()=>Inventory.open());
  const pending=inv.getByRole('button',{name:'Finish earlier salvage',exact:true});
  await pending.waitFor();
  assert.equal(baseQty,2,'Signed pending read must not itself settle salvage.');
  await pending.tap();
  await pending.waitFor({state:'detached'});
  assert.equal(baseQty,1);
  assert.equal(instances[otherId].locked,true);
  console.log('PASS actual '+width+'px Inventory → Armory: distinct copies, exact lock, stale and lost ACK, swap and unequip, stats, exact opt-in salvage and explicit recovery, fail-closed malformed/downgraded state');
}finally{await browser.close();}
