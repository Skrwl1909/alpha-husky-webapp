import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {warRoomView} from '../js/living_war_room.mjs';

const html=readFileSync('index.html','utf8').replace('<base href="https://app.alphahusky.win/"','<base href="/"');
const fixture=JSON.parse(readFileSync('tools/fixtures/premium-v3/survival-settle.json','utf8'));
fixture.data.operations["dead-relay"].status="active";
fixture.data.operations["dead-relay"].missions["dead-relay-guardian"]="available";
const IDs=['signal_recovery','defense_line','recon_outpost','supply_approach'];
const names=['Signal Relay','Defense Line','Recon Outpost','Supply Approach'];
const missions=['field-relay-recovery','field-relay-hold','field-relay-intercept','field-rearguard'];
const briefs=['RELAY RECOVERY','RELAY HOLD','RELAY INTERCEPT','REARGUARD'];
const factions=['inner_howl','rogue_byte','echo_wardens','pack_burners'];
function legacyFixture(faction,own){
 const tick=Math.floor(Date.now()/172800000)-1,at=(tick+1)*172800;
 return {schema:'faction-legacy.v1',available:true,firstWindow:tick,sealedThrough:tick,pending:false,
  myFootprint:own?{id:'shattered-personal.v1/'+ 'a'.repeat(64),schema:'shattered-personal.v1',sector:'recon_outpost',settledAt:tick*172800+1,recordedFaction:faction,personalObjectiveComplete:true,factionContributionRecorded:true,contributionWindow:tick}:null,
  chronicle:[{schema:'faction-legacy.v1',id:'faction-legacy.v1/'+tick+'/recon_outpost',window:tick,sector:'recon_outpost',resolvedAt:at,rule:'shattered-front.v1/threshold2-cap2-grace1',previousOwner:null,owner:faction,displacedFaction:null,outcome:'captured'}]};
}
const s=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{name:'hq-fixture',configureServer(v){v.middlewares.use((r,res,next)=>{if(!r.url.startsWith('/__war_room'))return next();res.setHeader('Content-Type','text/html');res.end(html);});}}]});
await s.listen();
const origin='http://127.0.0.1:'+s.httpServer.address().port;
const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try{
 for(const [i,width] of [[0,320],[1,390],[2,430],[3,390],[4,320]]){
  if(process.env.HQ_FACTION_ONLY&&!process.env.HQ_FACTION_ONLY.split(',').includes(String(i)))continue;
  let reads=0,mutation=[],mode='normal',unbound=i===4,hqLevel=2,upgradeFixture=null;
  const faction=factions[i]||null,board=i%2;
  const expiry=Math.floor(Date.now()/1000)+1500;
  const active=board?[missions[2],"field-isolated-hold",missions[3]]:[missions[0],missions[1],"field-squad-survival"];
  const page=await b.newPage({viewport:{width,height:[560,690,920,795,640][i]},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(9000);
  await page.addInitScript(()=>{window.Telegram={WebApp:{isFullscreen:true,safeAreaInset:{top:34,bottom:24,left:5,right:5},contentSafeAreaInset:{top:72,bottom:20,left:8,right:8},initData:'fixture',initDataUnsafe:{user:{id:41}},ready(){},expand(){},onEvent(){},offEvent(){},BackButton:{show(){},hide(){},onClick(){}}}};});
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url()),p=u.pathname;
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'POST,GET,OPTIONS'};
   const respond=(json,status=200)=>r.fulfill({json,status,headers});
   if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
   if(p==='/webapp/faction/hq/state')return respond(unbound?{ok:false,reason:'NO_FACTION'}:{ok:true,data:{faction,level:hqLevel,treasury:{bones:40,scrap:12},membersCount:1,nextUpgradeCost:{bones:300,scrap:100},myContribution:{hqDonationCount:0},snapshot:{},social:{}}});
   if(p==='/webapp/profile')return respond({ok:true,profile:{id:41,faction,level:10,skin:null,nickname:'QA War Room'}});
   if(p==='/webapp/tactical-foundation/shattered-front'){
    reads++;
    if(mode==='slow')await new Promise(r=>setTimeout(r,500));
    if(mode==='offline')return respond({ok:false},503);
    if(mode==='deny')return respond({code:'unauthorized'},401);
    return respond({schema:'shattered-front.v1',available:true,dominantFaction:null,nextResolutionAt:mode==='expired'?1:expiry,
     sectors:IDs.map((id,n)=>({sector:id,owner:mode!=='quiet'&&n===1?faction:null,state:mode==='quiet'?'neutral':['neutral','controlled','contested','active'][n],influence:mode!=='quiet'&&n===3?{[faction]:1}:{},personalObjectiveComplete:i===0&&n===0,fieldRotationAvailable:mode!=='quiet'&&active.includes(missions[n]),missionId:missions[n]})),...((mode==='legacy'||mode==='legacy-other')?{legacy:legacyFixture(faction,mode==='legacy')}: {})});
   }
   if(p==='/webapp/tactical-foundation/state'){
    const data=structuredClone(fixture);
    const field=data.data.fieldOps;
    Object.assign(field.board,{cycleId:88+board,nextRotationAt:expiry,activeMissionIds:active});
    field.region.cycleId=88+board;field.veteranOpportunity.cycleId=88+board;
    if(board===1)field.rotationProgress={cycleId:88+board,total:3,securedCount:0,clearedMissionIds:[],challengeMissionIds:[],advancedMissionIds:[],frontSecured:false};
    return respond(data);
   }
   if(p==='/webapp/faction/hq/upgrade'&&upgradeFixture){mutation.push(p);if(upgradeFixture.newLevel===upgradeFixture.data?.level)hqLevel=upgradeFixture.newLevel;return respond(upgradeFixture);}
   if(/\/webapp\/(tactical-foundation\/(start|complete|settle)|faction\/hq\/(donate|upgrade)|faction\/join)/.test(p))mutation.push(p);
   if(p.startsWith('/webapp/'))return respond({ok:false});
   return u.origin===origin?r.continue():r.abort();
  });
  await page.goto(origin+'/__war_room',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.FactionHQ?.open&&window.FactionHQLivingP0&&window.ensureTacticalOpsLoaded);
  await page.locator("#ahBootRetry").waitFor({state:"hidden"});
  // The test intercepts Telegram SDK. Model the confirmed shell inset output,
  // including late fullscreen geometry, rather than relying on native WebView.
  await page.evaluate(async()=>{await window.FactionHQ.open();const style=document.documentElement.style;
   for(const [key,value] of Object.entries({'--ah-chrome-top':'106px','--ah-safe-top':'72px','--ah-safe-bottom':'24px','--ah-safe-left':'8px','--ah-safe-right':'8px'}))style.setProperty(key,value);
  });
  if(unbound){
   await page.getByText('Your Pack signal is unbound.',{exact:false}).waitFor();
   assert.equal(reads,0);assert.deepEqual(mutation,[]);await page.close();console.log('PASS UNBOUND does not bind or read faction front');continue;
  }
  const visual=await page.evaluate(async faction=>{
   const original=location.href,root=()=>document.getElementById('factionHQLivingP0'),states=[];
   for(let level=1;level<=6;level++){
    history.replaceState(null,'',original+'?hqpreview='+level);
    window.FactionHQLivingP0.mount({faction,level:2});
    const n=root(),a=n.querySelector('.lhq-terminal'),b=n.querySelector('.lhq-reactor');
    states.push([Number(n.dataset.hqStage),Number(n.dataset.hqVisualLevel),getComputedStyle(a).display!=='none',getComputedStyle(b).display!=='none',n.querySelector('.lhq-build').getAttribute('aria-disabled')]);
   }
   history.replaceState(null,'',original);
   await window.FactionHQ.open();
   return states;
  },faction);
  assert.deepEqual(visual,[[1,1,false,false,'true'],[2,1,true,false,'true'],[3,3,false,false,'true'],[4,4,false,false,'true'],[5,4,false,true,'true'],[6,6,false,false,'true']]);
  if(i===1)await page.screenshot({path:'/tmp/hq-evolution-level2.png'});
  console.log('PASS six visual stages, preview isolated',faction);
  await page.locator('.lhq-front').click();
  const room=page.locator('.lwr');
  await room.getByText('Living War Room',{exact:true}).waitFor();
  const primary=room.locator('.lwr-primary');
  await page.evaluate(expiry=>{
   window.LunarWorld.ingest({worldLunarState:{source:'bloodmoon_lunar_foundation',phase:'rising',nextPhase:'convergence',nextTransitionAt:expiry+3600,syncStatus:'synchronized'}});
   window.LunarWorld.setPreviewPhase('full_blood_moon');
  },expiry);
  const lunar=room.locator('.lwr-lunar');
  assert.equal(await lunar.locator('.lwr-lunar-row').count(),3);
  assert.match(await lunar.locator('.lwr-lunar-row').nth(0).innerText(),/illuminated/);
  assert.match(await lunar.locator('.lwr-lunar-row').nth(1).innerText(),/Rising/);
  assert.doesNotMatch(await lunar.locator('.lwr-lunar-row').nth(1).innerText(),/Full Blood Moon/);
  await page.evaluate(()=>window.LunarWorld.clearPreview());

  const layout=await page.evaluate(()=>{
   const r=s=>document.querySelector(s).getBoundingClientRect(), head=r('.lhq-top'),scroll=r('.hq-v3-scroll'),nav=r('.hq-v3-command-nav');
   return {top:head.top,headerBottom:head.bottom,scrollTop:scroll.top,scrollBottom:scroll.bottom,navTop:nav.top,navBottom:nav.bottom,height:innerHeight};
  });
  console.log('SAFE LAYOUT',width,layout);
  assert(layout.top>=106&&layout.scrollTop>=layout.headerBottom-1&&layout.scrollBottom<=layout.navTop+1&&layout.navBottom<=layout.height-24);
  await page.locator('.lwr-actions button').scrollIntoViewIfNeeded();
  assert(await page.locator('.lwr-actions button').evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('.hq-v3-command-nav').getBoundingClientRect().top));
  await room.locator('.lwr-directive').waitFor();
  assert.match(await lunar.locator('.lwr-lunar-row').nth(2).innerText(),/Next resolution/);
  await room.locator('.lwr-sector').first().click();
  assert.match(await room.locator('.lwr-sector-detail').innerText(),/Signal Relay/);

  const wanted=i===0?1:board?2:0;
  assert.match(await primary.innerText(),new RegExp(names[wanted]));
  assert.equal(await room.locator('.lwr-sector').count(),4);
  assert.equal(await room.getByRole('button',{name:/^Review /}).count(),2);
  assert.match(await room.innerText(),/No regional control/);
  assert.match(await room.innerText(),/Window influence: .* 1\/2/);
  assert.equal(await room.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  if(i===0)await page.screenshot({path:'/tmp/war-room-hq-320.png'});
  {
   // Real rendered destination, not merely presence of a hidden DOM node.
   // Cover all four faction identities and both current rotations.
   const n=[0,3,1,2][i], hq=page.locator('#factionHQBack');
   if(i===2)await page.evaluate(()=>window.AlphaBrowserGuestV1={...window.AlphaBrowserGuestV1,active:true});
   await room.getByRole('button',{name:'Review '+names[n],exact:true}).click();
   const brief=page.locator('#tacticalOpsRoot [data-operation-plate="briefing"]');
   await brief.getByRole("heading",{name:briefs[n],exact:true}).waitFor();
   await page.waitForFunction(()=>document.getElementById('factionHQBack').hasAttribute('data-war-room-covered'));
   const layers=await page.evaluate(()=>{
    const hq=document.querySelector('#factionHQBack'),bg=hq.querySelector('.hq-bg'),tactical=document.querySelector('#tacticalOpsRoot');
    const h=getComputedStyle(hq), g=getComputedStyle(bg),t=getComputedStyle(tactical);
    return {hqVisibility:h.visibility,hqOpacity:h.opacity,bgVisibility:g.visibility,hqZ:h.zIndex,tacticalZ:t.zIndex,top:document.elementFromPoint(innerWidth/2,innerHeight/2)?.closest('#factionHQBack,#tacticalOpsRoot')?.id,inert:hq.inert,route:window.AH_NAV.stack.at(-1)};
   });
   console.log('BRIEFING LAYERS',faction,layers);
   assert(layers.hqOpacity==='0'&&layers.inert,'HQ stacking context must be visually suppressed, not only hidden as inherited visibility');
   assert.equal(layers.top,'tacticalOpsRoot');
   assert.equal(layers.route,'tacticalOpsRoot');
   if(process.env.HQ_EVIDENCE)await page.screenshot({path:process.env.HQ_EVIDENCE+'/hq-brief-'+faction+'.png'});
   // Actual browser guest Exit, native navigation owner close, and existing
   // Tactical close API each restore the mounted FRONT surface.
   if(i===2)await page.getByRole('button',{name:'Exit Tactical Ops'}).click();
   else if(i===1)await page.evaluate(()=>window.navCloseTop({source:'history'}));
   else await page.evaluate(()=>window.TacticalOps.close());
   await room.getByRole('button',{name:'Review '+names[n],exact:true}).waitFor();
   assert.equal(await page.locator('#factionHQRoot').getAttribute('data-hq-view'),'front');
   assert.equal(await hq.getAttribute('data-war-room-covered'),null);
   assert.equal(await hq.evaluate(el=>el.inert),false);
   assert.equal(await page.evaluate(()=>window.AH_NAV.stack.at(-1)),'factionHQBack');
  }
  if(i===0){
   mode='expired';
   const old=room.getByRole('button',{name:'Review Signal Relay',exact:true});
   await old.waitFor();await old.click();
   await room.getByText(/Briefing could not be verified|Last confirmed situation/).waitFor();
   assert.equal(await room.getByRole('button',{name:/^Review /}).count(),0);
   assert.equal(await page.locator('#tacticalOpsRoot').getAttribute('data-open'),'0');
   mode='normal';await room.getByRole('button',{name:'Refresh situation'}).click();
   await room.getByRole('button',{name:'Review Signal Relay',exact:true}).waitFor();
  }
  if(i===0){
   // Close while the fresh strategic read is pending: nothing may open
   // underneath a newer route, and HQ must remain available on re-entry.
   mode='slow';
   await room.getByRole('button',{name:'Review Signal Relay',exact:true}).click();
   assert.equal(await page.locator('#factionHQBack').getAttribute('data-war-room-covered'),null);
   await page.evaluate(()=>window.FactionHQ.close());
   await page.waitForTimeout(700);
   assert.equal(await page.locator('#tacticalOpsRoot').getAttribute('data-open'),'0');
   assert.equal(await page.locator('#factionHQBack').getAttribute('data-war-room-covered'),null);
   mode='normal';
   await page.evaluate(()=>window.FactionHQ.open());
   if(await page.locator('#factionHQRoot').getAttribute('data-hq-view')!=='front')await page.locator('.lhq-front').click();
   await room.getByRole('button',{name:'Review Signal Relay',exact:true}).waitFor();
   console.log('PASS interrupted verification, no orphaned layer, re-entry');
   // Force a replacement HQ generation after the real host opened a brief,
   // but before its original owner receives the asynchronous return value.
   // The stale callback must not close a destination belonging to new nav.
   await page.evaluate(()=>{
    const tactical=window.TacticalOps, original=tactical.openFrontierBrief, close=tactical.close;
    window.__hqLateCloseCalls=0;
    tactical.close=(...args)=>{window.__hqLateCloseCalls++;return close(...args);};
    tactical.openFrontierBrief=async(...args)=>{
     const opened=await original(...args);
     if(opened){window.FactionHQ.close();await window.FactionHQ.open();}
     tactical.openFrontierBrief=original;
     return opened;
    };
    window.__hqRestoreClose=()=>{tactical.close=close;};
   });
   await room.getByRole('button',{name:'Review Signal Relay',exact:true}).click();
   await page.waitForFunction(()=>window.AH_NAV.stack.at(-1)==='factionHQBack'&&document.getElementById('tacticalOpsRoot').dataset.open==='1');
   await room.getByRole('button',{name:'Review Signal Relay',exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>window.__hqLateCloseCalls),0);
   assert.equal(await page.locator('#factionHQBack').getAttribute('data-war-room-covered'),null);
   await page.evaluate(()=>{window.FactionHQ.close();window.__hqRestoreClose();window.TacticalOps.close();});
   await page.evaluate(()=>window.FactionHQ.open());
   if(await page.locator('#factionHQRoot').getAttribute('data-hq-view')!=='front')await page.locator('.lhq-front').click();
   await room.getByRole('button',{name:'Review Signal Relay',exact:true}).waitFor();
   console.log('PASS late completion cannot close replacement HQ/destination');
  }
  // Backend #61 had no Legacy property: no synthetic history should be visible.
  assert.equal(await room.getByText('FACTION CHRONICLE · CONFIRMED RESOLUTIONS',{exact:true}).isVisible(),false);
  mode='legacy';await room.getByRole('button',{name:'Refresh situation'}).click();
  const history=room.locator('section.lwr-footprint');
  await history.getByText(/Recon Outpost · .* secured the sector/).waitFor();
  await room.getByText(/Your qualifying faction contribution was recorded for/).waitFor();
  assert.equal(await room.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  mode='legacy-other';await room.getByRole('button',{name:'Refresh situation'}).click();
  await room.getByText(/Your qualifying faction contribution was recorded for/).waitFor({state:'hidden'});
  assert.equal(await history.isVisible(),true);
  mode='normal';await room.getByRole('button',{name:'Refresh situation'}).click();
  await history.waitFor({state:'hidden'});
  console.log('PASS',faction,width,'Legacy receipt/chronicle, same public history with private receipt withheld, BE61 fallback');
  const before=await room.locator('.lwr-sector').count();
  mode='slow';
  await room.getByRole('button',{name:'Refresh situation'}).click();
  assert.equal(await room.locator('.lwr-sector').count(),before);
  await page.waitForTimeout(650);
  mode='offline';
  await room.getByRole('button',{name:'Refresh situation'}).click();
  await room.getByText(/Last confirmed situation/).waitFor();
  assert.equal(await room.locator('.lwr-sector').count(),4);
  assert.equal(await room.getByRole('button',{name:/^Review /}).count(),0);
  mode=i%2?'deny':'expired';
  await room.getByRole('button',{name:'Refresh situation'}).click();
  await room.getByText(i%2?/unavailable for this session/:/Last confirmed situation/).waitFor();
  assert.equal(await room.locator('.lwr-sector').count(),i%2?0:4);
  if(i===3){
   mode='quiet';await room.getByRole('button',{name:'Refresh situation'}).click();
   await room.getByText(/No sector operation is confirmed/).waitFor();
   assert.equal(await room.getByRole('button',{name:/^Review /}).count(),0);
  }
  if(i===2){
   mode='slow';await room.getByRole('button',{name:'Refresh situation'}).click();
   await page.evaluate(()=>{
    window.Telegram.WebApp.initDataUnsafe.user={id:42};
    window.dispatchEvent(new Event('ah:profile-updated'));
   });
   await room.getByText(/Session changed/).waitFor();
   await page.waitForTimeout(550);
   assert.equal(await room.locator('.lwr-sector').count(),0);
   assert.equal(await lunar.isVisible(),false);
  }
  await page.locator('.hq-v3-command-nav button').filter({hasText:'PACK'}).click();
  await page.getByText('Weekly Signal',{exact:true}).waitFor();
  await page.getByText('Faction Circle',{exact:true}).waitFor();
  assert.deepEqual(mutation,[]);
  if(i===0){
   await page.evaluate(()=>{window.__upgradeEvents=[];window.addEventListener('ah:faction-hq-upgrade-confirmed',e=>window.__upgradeEvents.push(e.detail));});
   // Synthetic responses intercepted in the local QA server, never live.
   upgradeFixture={ok:true,data:{faction,level:2}};
   await page.evaluate(()=>window.FactionHQ._upgrade());
   assert.deepEqual(await page.evaluate(()=>window.__upgradeEvents),[]);
   upgradeFixture={ok:true,newLevel:4,data:{faction,level:4}};
   await page.evaluate(()=>window.FactionHQ._upgrade());
   const events=await page.evaluate(()=>window.__upgradeEvents);
   assert.equal(events.length,1);assert.equal(events[0].toLevel,4);
   assert.equal(await page.locator('#factionHQLivingP0').getAttribute('data-hq-level'),'4');
   assert.deepEqual(mutation,['/webapp/faction/hq/upgrade','/webapp/faction/hq/upgrade']);
   console.log('PASS genuine-response-only upgrade animation (local synthetic response, no live mutations)');
  }
  console.log('PASS',faction,width,'front, exact native briefing, return, slow / offline, expiry or auth, Pack intact, no writes');
  await page.close();
 }
 assert.equal(warRoomView(null),null);
}finally{await b.close();await s.close();}
