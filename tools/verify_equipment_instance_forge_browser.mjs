/** Real Forge view; transport is synthetic (independent signed backend tests). */
import assert from 'node:assert/strict'; import fs from 'node:fs/promises';
import {createServer} from 'node:http'; import {createRequire} from 'node:module';
const cwd=process.cwd(), {chromium}=createRequire(cwd+'/package.json')('playwright');
const html=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><script src="/js/equipment_instances_v1.js"></script><script defer src="/js/forge.js"></script><script>
addEventListener("DOMContentLoaded",()=>{
  Forge.init({apiPost:async (url, body) => {const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Object.assign(Error(data.reason||"Fixture error"),{status:r.status,data});return data;}});
  Forge.open({buildingId:"qa-vault"});
});
</script>`;
const id="aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", A={slot:'weapon',key:'rustfang',name:'Rustfang Fangs',stars:1,maxStars:8,canUpgrade:true,rarity:'rare',currentStats:{atk:4,def:2},costNext:{bones:4}};
let n=0,read=0,materialsFixture=null,upgrades=[],errors=[],armedRecovery=false, recovered=false;
const srv=createServer(async(req,res)=>{
 const p=req.url;
 if(p==='/')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html);
 if(p==='/js/equipment_instances_v1.js'||p==='/js/forge.js')return res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8'}).end(await fs.readFile(cwd+p));
 let body='';for await(const chunk of req)body+=chunk;
 try{
  if(p==='/webapp/forge/state'){
   read++;assert.equal(JSON.parse(body).equipmentInstancesV1,true);
   if(armedRecovery&&!recovered&&!materialsFixture) return res.writeHead(409,{'Content-Type':'application/json'}).end(JSON.stringify({
     ok:false,reason:'forge_operation_pending',recoverableEquipmentInstanceForge:true
   }));
   const equipped=n===0?[A]:[{...A,instanceId:id,stars:2,currentStats:{atk:6,def:2}}];
   const data={equipped,balances:{bones:300,scrap:100,rune_dust:40},equipmentInstancesV1:{revision:5+n,instances:n?{[id]:{instanceId:id,itemKey:'rustfang',locked:false,data:{level:2}}}:{},worn:n?{weapon:id}:{}}};
   if(materialsFixture){
    data.balances={bones:300,scrap:materialsFixture==="short"?0:8,rune_dust:0};
    data.equipped=[{...A,key:"rustfang_fangs",stars:materialsFixture==="max"?8:1,canUpgrade:materialsFixture==="ready",costNext:{bones:24,scrap:8}}];
   }
   return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({ok:true,data}));
  }
  if(p==='/webapp/forge/upgrade'){
   const b=JSON.parse(body);upgrades.push(b);
   if(armedRecovery){
    assert.deepEqual(b,{equipmentInstancesV1:true,resumePrepared:true}); recovered=true;n=2;
    return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({ok:true,recovered:true,result:{ok:true,instanceId:id,gearRevision:7}}));
   }
   if(upgrades.length===1){n=1; return res.writeHead(200,{'Content-Type':'application/json'}).end('{}');}
   assert.deepEqual(upgrades[0],b);
   return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({ok:true,result:{ok:true,instanceId:id,gearRevision:6}}));
  }
  res.writeHead(404).end();
 }catch(e){errors.push(String(e));res.writeHead(500).end();}
});
await new Promise(ok=>srv.listen(0,"127.0.0.1",ok));
const base='http://127.0.0.1:'+srv.address().port+'/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 p.on('pageerror',e=>errors.push(String(e)));
 p.setDefaultTimeout(5000);
 await p.goto(base);
 const cta=p.locator('button.ah-upgrade-cta');
 await cta.tap(); await p.waitForFunction(()=>document.querySelector('.ah-upgrade-cta')?.textContent.trim()==='Upgrade');
 assert.equal(await p.locator('section.ah-forge-field-test').count(),0);
 await cta.tap(); await p.locator('section.ah-forge-field-test').waitFor().catch(async e=>{console.error({upgrades,read,errors}, await p.locator('body').innerText()); throw e});
 const impactCard = p.locator('section.ah-forge-field-test');
 assert(await impactCard.getByText(/new Tactical Ops battle or Relay Frontier expedition/).isVisible());
 assert(await impactCard.getByText(/Pet Arena uses your companion/).isVisible());
 assert.equal(upgrades.length,2);assert.equal(upgrades[0].gearRevision,5);assert.equal(upgrades[0].instanceId,null);assert.equal(read,2);assert.deepEqual(errors,[]);
 if(process.env.GEAR_FORGE_QA_SCREENSHOT) await p.screenshot({path:process.env.GEAR_FORGE_QA_SCREENSHOT});
 console.log('PASS actual 390px Forge: two network gestures, identical operation id, one versioned success announcement');
 armedRecovery=true;
 await p.reload();
 const recover=p.getByRole('button',{name:'Finish earlier upgrade',exact:true});
 await recover.waitFor();
 assert.equal(upgrades.length,2,'Opening Forge is read-only despite a prepared journal.');
 await recover.tap();
 await recover.waitFor({state:'detached'});
 assert.equal(upgrades.length,3);
 assert.equal(await p.locator('section.ah-forge-field-test').count(),0,'Recovery has no invented before/after.');
 assert(recovered);
 console.log('PASS actual 390px Forge after reload: explicit server-marked recovery, no implicit processing, no duplicate proof');
 for(const width of [320,390,430]){
  const q=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true});
  await q.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  for(const kind of ["short","ready","max"]){
   materialsFixture=kind;
   await q.goto(base);
   const button=q.locator('button.ah-upgrade-cta');
   await button.waitFor({state:"visible"});
   assert.equal(await q.locator('.ah-scrap-source').isVisible(),kind==="short");
   assert.equal(await button.isEnabled(),kind==="ready");
   if(kind==="short"){
    const hint=q.locator('.ah-scrap-source');
    assert.match(await hint.innerText(),/Salvage spare gear in Inventory.*possible Scrap rewards/);
    assert.match(await hint.innerText(),/War Table for a one-time Supply/);
    assert(await hint.evaluate(el=>el.scrollWidth<=el.clientWidth));
   }
  }
  await q.close();
  console.log("PASS Forge Scrap help only for missing Scrap, with no purchase at",width);
 }
 assert.equal(upgrades.length,3);
 assert.deepEqual(errors,[]);
}finally{await browser.close();await new Promise(ok=>srv.close(ok));}
