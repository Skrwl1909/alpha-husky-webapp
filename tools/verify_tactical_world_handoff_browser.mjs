import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try {
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.route('http://qa.alpha.test/**',r=>r.fulfill({contentType:'text/html',body:'<nav id="ahBottomNav"><button data-go="map">Map</button></nav>'}));
 async function load({id='qa-owner',complete=true,pending=true,faction=true,eligible=true,arrive=false}) {
  await page.goto('http://qa.alpha.test/');
  await page.evaluate(({id,complete,pending,faction,eligible,arrive})=>{
   window.__ahAlphaAccountSession={sessionToken:'local-fixture-only'};
   window.AHPlayerId={currentId:()=>id};
   window.FirstSessionSpine={view:()=>({complete}),sync:()=>{}};
   window.StoryDelivery={gatherInputs:()=>({firstSignal:{eligible,state:'COMPLETED',faction_selected:faction,world_discovery:pending?'pending':'done'}})};
   window.acks=0;window.apiPost=async(path,body)=>{if(path==='/webapp/tutorial/action'&&body.action==='world_discovery_dismiss')window.acks++;return {ok:false}};
   if(arrive){const b=document.createElement('div');b.id='bloodMoonBack';b.className='show';b.textContent='real arrival test';document.body.append(b)}
  },{id,complete,pending,faction,eligible,arrive});
  await page.addScriptTag({path:'js/guided_navigation.js'});await page.waitForTimeout(100);
 }
 await load({id:'owner-a'});
 assert.equal(await page.evaluate(()=>GuidedNavigation.eligible('bloodmoon')),true);
 assert.equal(await page.evaluate(()=>GuidedNavigation.eligible('tactical')),false);
 assert.equal(await page.evaluate(()=>acks),0);
 await page.evaluate(()=>{const b=document.createElement('div');b.id='bloodMoonBack';b.className='show';b.textContent='arrival';document.body.append(b)});
 await page.waitForFunction(()=>acks===1);
 assert.equal(await page.evaluate(()=>GuidedNavigation.terminal('bloodmoon')),true);
 for(const [id,config] of [['owner-b',{pending:false}],['owner-c',{faction:false}],['owner-d',{eligible:false}],['',{arrive:true}]]){
  await load({id,...config,arrive:true});
  assert.equal(await page.evaluate(()=>acks),0);
  assert.equal(await page.evaluate(()=>GuidedNavigation.eligible('bloodmoon')),false);
 }
 await load({id:'owner-e',complete:false,arrive:true});
 await page.waitForFunction(()=>acks===1);
 await load({id:'owner-f',arrive:true});
 await page.waitForFunction(()=>acks===1);
 console.log('PASS pending world handoff after tactical graduation; real destination acknowledgement, account/no-faction/no-eligibility/already-done guards, ordinary earlier flow');
} finally {await browser.close()}
