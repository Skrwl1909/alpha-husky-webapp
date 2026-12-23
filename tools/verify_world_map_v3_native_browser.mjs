/** Existing game entry point in mobile Chromium; offline, controlled API reads. */
import assert from "node:assert/strict";
import {readFileSync, mkdirSync, writeFileSync} from "node:fs";
import {createServer} from "vite";
import {chromium} from "playwright";

const html = readFileSync("index.html","utf8").replace('<base href="https://app.alphahusky.win/"','<base href="/"');
const server = await createServer({configFile:false,server:{host:"127.0.0.1",port:0,hmr:false},plugins:[{
  name:"world-map-v3-native-qa",
  configureServer(s){s.middlewares.use((req,res,next)=>{
    if (!req.url?.startsWith("/__world_map_v3")) return next();
    res.setHeader("Content-Type","text/html");
    res.end(html);
  });},
}]});
let browser;
const evidence=process.env.MAP_V3_EVIDENCE;
const scanFixture=process.env.MAP_V3_RF02_FIXTURE?JSON.parse(readFileSync(process.env.MAP_V3_RF02_FIXTURE,"utf8")):null;
const deploymentFixture=JSON.parse(readFileSync(new URL("./fixtures/premium-v3/survival-settle.json",import.meta.url),"utf8"));
deploymentFixture.data.operations["dead-relay"].status="active";
deploymentFixture.data.operations["dead-relay"].missions["dead-relay-guardian"]="available";
if(evidence)mkdirSync(evidence,{recursive:true});
const record=process.env.LIVING_CAPTURE;
// Canonical membership from tactical_field_ops.rotation: the six-mission
// ordered pool advances by three each UTC cycle. Isolated Hold is not a sector.
const fieldBoards=[
 ['field-relay-recovery','field-relay-hold','field-squad-survival'],
 ['field-relay-intercept','field-isolated-hold','field-rearguard'],
];
const sectorCases=[
 ['signal_recovery','Signal Relay','field-relay-recovery','RELAY RECOVERY'],
 ['defense_line','Defense Line','field-relay-hold','RELAY HOLD'],
 ['recon_outpost','Recon Outpost','field-relay-intercept','RELAY INTERCEPT'],
 ['supply_approach','Supply Approach','field-rearguard','REARGUARD'],
];
try {
 await server.listen();
 const url = "http://127.0.0.1:"+server.httpServer.address().port;
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
 for(const spec of [
  ...[320,390,430,1120].map(width=>({width,continuity:true,shattered:true,desktop:width===1120,review:true})),{width:320},{width:390},{width:430},...[320,390,430].map(width=>({width,factionIntel:true})),{width:844,height:390},{width:390,gesture:true},{width:390,safe:true,height:690},
  {width:390, fail:true},{width:390, query:"?map_v3=0"},{width:390, query:"?map_v3=1",kill:true},
  {width:390, review:true},...[320,390,430].map(width=>({width,shattered:true,review:true,...(width===390?{frontBoard:0}:{})})),{width:390,shattered:true,review:true,frontBoard:1},{width:1120,height:840,shattered:true,review:true,desktop:true},{width:390,height:750,shattered:true,review:true,offline:true},{width:390,height:750,shattered:true,review:true,assetFail:true},...[320,390,430].map(width=>({width,review:true,relayPersonal:true})),{width:390, slow:true},{width:390, frontierBaseline:true},{width:390, frontierAssetFail:true},
  {width:390,citadelAssetFail:true},{width:390,citadelRollback:true},{width:390,citadelMotionFail:true},{width:390,citadelProjectionMismatch:true},
  ...(process.env.MAP_V3_CASE==="impact-states"?[320,390,430,1120].map(width=>({width,desktop:width===1120,shattered:true,review:true,frontBoard:width===430?1:0,impact:true})):[]),
  ...(process.env.MAP_V3_CASE==="hybrid-matrix"?[320,390,430,1120].flatMap(width=>["mixed","multi"].map(matrix=>({width,desktop:width===1120,shattered:true,review:true,frontBoard:matrix==="multi"?1:0,impact:true,matrix,safe:width===320,height:width===320?690:844}))):[]),
  ...(process.env.MAP_V3_CASE==="sector-sheet"?[320,390,430,1120].map(width=>({width,desktop:width===1120,shattered:true,review:true,sheet:true,impact:true,frontBoard:0,safe:width===320,height:width===320?690:844})):[]),
  ...(process.env.MAP_V3_CASE==="world-intel-layout"?[320,430].map(width=>({width,shattered:true,frontBoard:0,intelOnly:true})):[]),
  ...(process.env.MAP_V3_CASE==="front-arrival"?["slow","cancel","retry","deny"].map(arrival=>({width:390,shattered:true,frontBoard:0,arrival})):[]),
  ...(scanFixture?[{width:390,scan:true}]:[]),
  ...(process.env.MAP_V3_VIDEO?[{width:390,gesture:true,frontierBaseline:true}]:[]),
 ].filter(s=>!process.env.MAP_V3_CASE||(process.env.MAP_V3_CASE==="sector-sheet"&&s.sheet)||(process.env.MAP_V3_CASE==="impact-states"&&s.impact)||(process.env.MAP_V3_CASE==="hybrid-matrix"&&s.matrix)||(process.env.MAP_V3_CASE==="continuity"&&s.continuity)||(process.env.MAP_V3_CASE==="shattered-rotations"&&s.frontBoard!=null)||(process.env.MAP_V3_CASE==="front-arrival"&&s.arrival)||(process.env.MAP_V3_CASE==="shattered-offline"&&s.offline)||(process.env.MAP_V3_CASE==="world-intel-layout"&&s.intelOnly)||(process.env.MAP_V3_CASE==="shattered"&&s.shattered&&!s.continuity)||(process.env.MAP_V3_CASE==="personal"&&s.relayPersonal)||(process.env.MAP_V3_CASE==="faction"&&s.factionIntel)||(process.env.MAP_V3_CASE==="cold"&&s.slow)||(process.env.MAP_V3_CASE==="gesture"&&s.gesture)||(process.env.MAP_V3_CASE==="safe"&&s.safe)||(process.env.MAP_V3_CASE==="landscape"&&s.width===844)||(process.env.MAP_V3_CASE==="rf02"&&s.scan)||(process.env.MAP_V3_CASE==="reclamation"&&(s.review||s.safe||[320,430].includes(s.width))))) {
  if(process.env.CONTINUITY_ONLY&&Number(process.env.CONTINUITY_ONLY)!==spec.width)continue;
  if(record&&(spec.width!==390||spec.offline||spec.assetFail))continue;
  if(process.env.LIVING_FAILURES&&!spec.offline&&!spec.assetFail)continue;
  const page=await browser.newPage({isMobile:!spec.desktop,hasTouch:true,reducedMotion:!spec.gesture&&spec.width===390&&!spec.safe?"no-preference":"reduce",viewport:{width:spec.width,height:spec.height||844},...(process.env.MAP_V3_VIDEO&&spec.gesture?{recordVideo:{dir:process.env.MAP_V3_VIDEO+"/"+(spec.frontierBaseline?"baseline":"expanded"),size:{width:390,height:844}}}:{})});
  await page.addInitScript(({kill,safe})=>{
   if(kill)window.__AH_WORLD_MAP_V3__=false;
   window.Telegram={WebApp:{...(safe?{isFullscreen:true,safeAreaInset:{top:34,right:5,bottom:24,left:5},contentSafeAreaInset:{top:72,right:8,bottom:20,left:8}}:{}),initData:"fixture",initDataUnsafe:{user:{id:1}},ready(){},expand(){},onEvent(){},offEvent(){},BackButton:{show(){},hide(){},onClick(fn){window.__mapQaTelegramBack=fn}}}};
  },spec);
  page.on("pageerror",e=>console.warn("App:",e.message));
  if(spec.scan)page.on("console",m=>{if(m.type()==="error"&&/RELAY STARTUP|RF02|Texture|Unable/i.test(m.text()))console.log("RF02 browser:",m.text().slice(0,600))});
  const activeIds=fieldBoards[spec.frontBoard??0];
  const pathRoot="/world-map-v3/24v-rc1/";
  let assets=0, citadelCandidateRequests=0, failed=false, forgeReads=0, releaseHost,frontReads=0, networkOffline=false;
  const authorityCalls=[],detailPaths=[],mapAssetPaths=[];
  let scanState="available", frontierCalls=[], relaySaved=false;
  let resultRouteFixture=null,sheetReadHold=null;
  if(spec.scan)page.on("dialog",dialog=>dialog.accept());
  const unlockHost=new Promise(resolve=>{releaseHost=resolve});
  let releaseArrival,arrivalFailure=false;
  const waitArrival=new Promise(resolve=>{releaseArrival=resolve});
  let releaseState;
  const unlockState=new Promise(resolve=>{releaseState=resolve});
  await page.route("**/*", async route=>{
   const r=route.request(), u=new URL(r.url());
   // Adaptive Home imports lightweight shared selectors, not the renderer or its imagery.
   if(u.pathname.startsWith(pathRoot)&&!new Set(["js/shattered-front.js","js/world-intel.mjs","js/faction-legacy.mjs","js/lunar.mjs","js/lunar-intel.mjs"]).has(u.pathname.slice(pathRoot.length))){assets++;mapAssetPaths.push(u.pathname)}
   if(u.pathname.includes("-near-v2-"))detailPaths.push(u.pathname.split("/").at(-1));
   if(spec.slow&&u.pathname===pathRoot+"js/game-host.js")await unlockHost;
   if(spec.slow&&(u.pathname==="/map.json"||u.pathname==="/webapp/state"))await unlockState;
   if(spec.frontierAssetFail&&["continent-night-010-v1.webp","living-night-010.webp","expanded-night-010.webp"].some(n=>u.pathname===pathRoot+"assets/world/"+n)){failed=true;return route.fulfill({status:503,body:"QA forced unavailable"});}
   if(u.pathname.startsWith(pathRoot+"assets/citadel-continuous-v1/"))citadelCandidateRequests++;
   if(spec.citadelProjectionMismatch&&u.pathname===pathRoot+"assets/citadel-continuous-v1/views.json"){
    const views=JSON.parse(readFileSync("world-map-v3/24v-rc1/assets/citadel-continuous-v1/views.json","utf8"));
    views[0].pins.vault_forge[0]+=.1; // Valid JSON/angles, wrong canonical geometry.
    failed=true;return route.fulfill({json:views});
   }
   if(spec.citadelMotionFail&&u.pathname===pathRoot+"assets/citadel-continuous-v1/motion.json"){failed=true;return route.fulfill({status:503,body:"QA motion manifest unavailable"});}
   if((spec.fail||spec.citadelAssetFail)&&u.pathname===pathRoot+"assets/citadel-continuous-v1/view-025.webp"){failed=true;return route.fulfill({status:503,body:"QA forced unavailable"});}
   if(spec.fail&&u.pathname===pathRoot+"assets/citadel/view-025.webp"){failed=true;return route.fulfill({status:503,body:"QA forced unavailable"});}
   if(process.env.CONTINUITY_MOTION_TIER==="272"&&u.pathname.endsWith("/rotation-day-v1.webp"))return route.fulfill({status:503,body:"QA varied network failure"});
   if(spec.continuity&&process.env.CONTINUITY_FAILURE&&u.pathname.endsWith("/shared-world-continuity-v2/citadel.json"))return route.fulfill({status:503,body:"QA continuity unavailable"});
   if(spec.assetFail&&u.pathname.endsWith('/shattered-front-terrain-v1/views.json'))return route.fulfill({status:503,body:"QA atlas unavailable"});
   if(spec.shattered && u.pathname.endsWith("/shattered-front") && r.method()==="POST"){
    frontReads++;
    if(spec.sheet&&sheetReadHold)await sheetReadHold;
    if(spec.arrival){
     await waitArrival;
     if(spec.arrival==="deny")return route.fulfill({headers:{"access-control-allow-origin":"*"},status:401,json:{ok:false,code:"unauthorized"}});
     if(spec.arrival==="retry"&&!arrivalFailure)return route.fulfill({headers:{"access-control-allow-origin":"*"},status:503,json:{ok:false}});
    }
    if(spec.offline&&networkOffline)return route.fulfill({headers:{"access-control-allow-origin":"*"},status:503,json:{ok:false}});
    const data={schema:"shattered-front.v1",available:true,dominantFaction:"rogue_byte",nextResolutionAt:2000000000,sectors:
     sectorCases.map(([sector,,missionId],i)=>({sector,state:i<3?"controlled":"contested",
      owner:i<3?"rogue_byte":null,fieldRotationAvailable:activeIds.includes(missionId),missionId,personalObjectiveComplete:i===0,influence:i===3?{rogue_byte:2,inner_howl:2}:{}}))};
    if(spec.impact){
      data.dominantFaction=null;
      data.nextResolutionAt=(Math.floor(Date.now()/172800000)+1)*172800;
      data.myContribution={window:data.nextResolutionAt/172800-1,limit:1,used:true,sector:'signal_recovery',recordedFaction:'rogue_byte'};
      data.sectors.forEach((s,i)=>Object.assign(s,{state:['active','active','neutral','contested'][i],owner:i===3?'echo_wardens':null,influence:[{rogue_byte:1},{inner_howl:2},{},{rogue_byte:1,pack_burners:2}][i]}));
      if(spec.sheet)data.sectors[3].influence={rogue_byte:1,inner_howl:2,echo_wardens:1,pack_burners:2};
      if(spec.matrix==="multi"){
       data.sectors.forEach((s,i)=>Object.assign(s,{state:['controlled','controlled','contested','contested'][i],owner:['pack_burners','inner_howl',null,null][i],
        influence:[{},{rogue_byte:1},{echo_wardens:2,pack_burners:1,rogue_byte:1},{echo_wardens:2,pack_burners:1,rogue_byte:2,inner_howl:1}][i]}));
       data.myContribution={window:data.nextResolutionAt/172800-1,limit:1,used:false,sector:null,recordedFaction:null};
      }
     }
    if(resultRouteFixture){
     const tick=Math.floor(Date.now()/172800000);data.nextResolutionAt=(tick+1)*172800;data.syncPending=false;
     const {sector,missionId,runId}=resultRouteFixture;
     const affected=data.sectors.find(v=>v.sector===sector);affected.influence={rogue_byte:1};affected.personalObjectiveComplete=true;affected.state=affected.owner?"controlled":"active";
     if(r.postDataJSON()?.runId===runId)data.operationImpact={schema:'shattered-operation-impact.v1',runId,missionId,sector,personalObjectiveComplete:true,recordedFaction:'rogue_byte',contributionStatus:'recorded',reason:null,window:tick};
    }
    return route.fulfill({headers:{"access-control-allow-origin":"*"},json:data});
   }
   if(r.method()==="OPTIONS")return route.fulfill({status:204,headers:{"access-control-allow-origin":"*","access-control-allow-methods":"POST","access-control-allow-headers":"authorization,content-type"}});
   if(spec.scan&&u.pathname.startsWith("/webapp/world-exploration/")){
    const reply=json=>route.fulfill({headers:{"access-control-allow-origin":"*"},json});
    if(u.pathname.endsWith("/frontier/start")){
     frontierCalls.push("start");
     return reply({ok:true,run:{id:"fixture-frontier-map",version:1,stage:0,status:"active",
       build:{combatProfile:scanFixture[scanState].combatProfile,revision:0,playerGrowth:{version:1,heroes:[]}}}});
    }
    if(u.pathname.endsWith("/frontier/abandon")){
     frontierCalls.push("abandon");
     return reply({ok:true});
    }
    if(u.pathname.endsWith("/state"))return reply({...scanFixture[scanState],frontierEnabled:true});
    const data=r.postDataJSON();
    if(u.pathname.endsWith("/scan/start")){
     assert.equal(scanState,"available");assert.equal(data.sectorId,"relay_fringe_02");
     assert.ok(data.requestId);scanState="claimable";return reply({ok:true,scan:scanFixture.scan});
    }
    if(u.pathname.endsWith("/scan/claim")){
     assert.equal(scanState,"claimable");assert.equal(data.scanId,scanFixture.scan.scan_id);
     assert.ok(data.requestId);scanState="claimed";return reply(scanFixture.receipt);
    }
    throw Error("Unexpected exploration mutation: "+u.pathname);
   }
   if(u.pathname.startsWith("/webapp/")){
    if(u.pathname==="/webapp/profile")return route.fulfill({headers:{"access-control-allow-origin":"*"},json:{ok:true,profile:{nickname:"Map QA",level:10,skin:null}}});
    if(u.pathname.includes("/forge/"))forgeReads++;
    if(spec.review&&u.pathname.startsWith("/webapp/tactical"))authorityCalls.push(u.pathname);
    if(spec.review&&u.pathname==="/webapp/tactical-foundation/state"){
     const payload=structuredClone(deploymentFixture);
     if(spec.shattered){
      const field=payload.data.fieldOps;
      const cycleId=88+(spec.frontBoard??0);
      Object.assign(field.board,{cycleId,nextRotationAt:Math.floor(Date.now()/1000)+900,activeMissionIds:activeIds});
      field.region.cycleId=cycleId;
      field.veteranOpportunity.cycleId=cycleId;
      if(spec.frontBoard===1)field.rotationProgress={cycleId,total:3,securedCount:0,
       clearedMissionIds:[],challengeMissionIds:[],advancedMissionIds:[],frontSecured:false};
     }
     if(spec.relayPersonal){
      const field=payload.data.fieldOps;
      field.board={...field.board,reportVersion:3,nextRotationAt:Math.floor(Date.now()/1000)+900,
        activeMissionIds:['field-relay-recovery','field-relay-hold','field-squad-survival']};
      field.lastResult=relaySaved?{...field.lastResult,runId:'field_recover_v1_'+ '1'.repeat(32),missionId:'field-relay-recovery',victory:true,
        regionalApplied:true,pressureBefore:2,pressureAfter:1,settlementReceipt:{version:1,status:'CONFIRMED',rewardMode:'earned',
        missionId:'field-relay-recovery',runId:'field_recover_v1_'+ '1'.repeat(32),receiptId:'tops_settle_'+'a'.repeat(64)}}:null;
     }
     return route.fulfill({headers:{"access-control-allow-origin":"*"},json:payload});
    }
    return route.fulfill({headers:{"access-control-allow-origin":"*"},json:{ok:false}});
   }
   return u.origin===url?route.continue():route.abort();
  });
  try {
   await page.goto(url+"/__world_map_v3"+(spec.query||((process.env.CONTINUITY_BASELINE&&spec.continuity)?"?continuity=baseline":spec.frontierBaseline?"?frontier=baseline":spec.citadelRollback?"?citadel=baseline":""))+(!spec.continuity&&spec.frontBoard==null?((spec.query||spec.frontierBaseline||spec.citadelRollback)?"&":"?")+"continuity=baseline":""),{waitUntil:"domcontentloaded"});
   await page.waitForFunction(()=>window.HomeNav&&window.MapSectionsV2&&window.closeMapCanonical&&window.DevFresh);
   if(spec.safe) {
    await page.evaluate(()=>window.DevFresh.init({apiPost:async()=>({ok:true,eligible:true,active:false})}));
    await page.waitForFunction(()=>window.DevFresh.isEligible());
    assert.equal(await page.locator("#ahDevFreshRoot").isVisible(),false,"inactive owner control must not cover the production chrome");
    assert.equal(await page.locator("#dbg").count(),0,"boot status must not render under the bottom nav");
   }
   if(spec.safe)await page.evaluate(()=>{
    // A known progression gate (not a substitute for the native entry router).
    const getSnapshot=window.WorldExploration.getSnapshot;
    window.WorldExploration.getSnapshot=()=>({...getSnapshot(),valid:true,canOpenRelay7:false,relay7Available:true});
   });
   if(spec.factionIntel)await page.evaluate(()=>{
    const read=window.AHMap.getNodeRuntimeState;
    window.AHMap.getNodeRuntimeState=id=>{
     if(id==="edge_of_chain")return {display:{displayStatus:"HOT"}, sources:{leadersMap:{ownerFaction:"rogue_byte"}}};
     if(id==="phantom_nodes")return {display:{displayStatus:"HOT"}, ownerFaction:"inner_howl",
        sources:{leadersMap:{copyMode:"pack_vs_wasteland",wastelandPressure:83}}};
     return read(id);
    };
   });
   assert.equal(assets,0,"World Map must not load at game startup "+JSON.stringify(mapAssetPaths));
   const open=async()=>{
    const dock=page.locator('#hubBack[data-open="1"] [data-hub-route="map"][data-go="map"]');
    if(await dock.isVisible())await dock.tap();else{
     try{await dock.waitFor({state:'visible',timeout:3000});await dock.tap();}
     catch{await page.locator("#ahBottomNav").getByRole("button",{name:"Map",exact:true}).tap();}
    }
   };
   const native=page.locator("#mapV2Mount");
   const v2region=native.locator("button.map-v2-region-label[data-map-v2-section-id='citadel']");
   const frameElement=native.locator("iframe");
   const frame=frameElement.contentFrame();
   const started=Date.now();
   await open();
   if(spec.slow){
    await native.getByRole("status").filter({hasText:"Opening World Map"}).waitFor();
    assert.equal(await v2region.count(),0,"no V2 even while V3 module request is delayed");
    releaseHost();
    await frameElement.waitFor({state:"visible",timeout:15000});
    console.log("PASS delayed V3 opens direct without V2, even with catalog and state pending");
    continue;
   }
   if(spec.query||spec.kill){
    await v2region.tap();
    releaseHost();
    await page.waitForTimeout(200);
    assert.equal(await native.getAttribute("data-map-v2-surface"),"citadel","V2 tap/kill switch must retain selected region");
    assert.equal(await frameElement.count(),0);
    if(!spec.slow)assert.equal(assets,0,"explicit V2 and global kill switch must skip all V3 assets");
    console.log("PASS native V2",JSON.stringify(spec));
    continue;
   }
   await frameElement.waitFor({state:"visible",timeout:15000});
   if(spec.continuity){
    const baseline=process.env.CONTINUITY_BASELINE==='1';
    await page.evaluate(()=>window.LunarWorld.ingest({data:{worldLunarState:{
     phase:"rising",nextPhase:"convergence",nextTransitionAt:Math.floor(Date.now()/1000)+7200
    }}}));
    await frame.locator("#moon-read").tap();
    const lunar=frame.locator("#lunar-intel");
    await lunar.getByText("NEXT ASTRONOMICAL FULL MOON").waitFor();
    assert.equal(await lunar.locator("#moon-game-state").innerText(),"Rising");
    assert.match(await lunar.locator("#moon-game-next").innerText(),/^Convergence /);
    await lunar.getByText("Next resolution",{exact:true}).waitFor({timeout:7000});
    assert.match(await lunar.locator("#moon-faction-state").innerText(),/Next resolution/);
    assert.match(await lunar.locator("#moon-faction-time").innerText(),/18 May 2033.*03:33 UTC/);
    if(evidence&&spec.width===390)await page.screenshot({path:evidence+"/lunar-intel-three-clocks.png"});
    const detailLighting=process.env.CONTINUITY_DETAIL_MATRIX;
    if(detailLighting)await lunar.getByRole("button",{name:detailLighting==="night"?"Night":"Day",exact:true}).tap();
    else await lunar.getByRole("button",{name:"Close sky"}).tap();
    const get=()=>frame.locator("#stage").evaluate(()=>({yaw:window.__livingQA.angle,zoom:window.__livingQA.zoom,motion:window.__livingQA.motionReady,cache:window.__livingQA.cache}));
    for(const id of ["citadel","blackglass_reach","iron_march","locked_horizons"]){
     const entryAssetIndex=mapAssetPaths.length;
     const openedAt=Date.now();
     await frame.locator('#world-labels [data-region="'+id+'"]').tap();
     const stage=frame.locator("#stage");
     await stage.locator('#canvas-host canvas').waitFor();
     await frame.locator("#loading").waitFor({state:"hidden",timeout:18000});
     const readyMs=Date.now()-openedAt;
     const ctx=await stage.getAttribute("data-regional-context");
     if(process.env.CONTINUITY_FAILURE){
      assert.equal(ctx,"citadel");assert.equal(await frame.locator("#pins > button").count(),7);
      console.log("PASS unavailable shared atlas: native old Citadel and its seven POIs remain available");
      break;
     }
     if(!baseline)assert.equal(ctx,"continuous-world",id);
     if(process.env.CONTINUITY_MOTION_TIER){
      const canvas=stage.locator("#canvas-host canvas");
      const expectedWidth=Number(process.env.CONTINUITY_MOTION_TIER);
      await canvas.evaluate(async(node,expected)=>{
       const until=performance.now()+8000;
       while(performance.now()<until){
        if(window.__livingQA?.motionTileWidth===expected&&window.__livingQA?.nightMotionReady)return;
        await new Promise(r=>setTimeout(r,35));
       }
       throw Error('Expected orbit tile '+expected+', got '+window.__livingQA?.motionTileWidth);
      },expectedWidth);
     }
     await page.waitForTimeout(420);
     const state0=await get();assert(Math.abs(state0.zoom-1)<.04);
     if(detailLighting){
      const canvas=stage.locator("#canvas-host canvas");
      await stage.locator('canvas[data-close-detail="true"]').waitFor({state:"visible",timeout:9000});
      await page.waitForTimeout(350);
      if(process.env.CONTINUITY_LANDMARKS){
        const result=await stage.evaluate(async()=>{
          const until=performance.now()+4500;
          while(window.__livingQA.landmarkStrokes===0&&performance.now()<until)await new Promise(r=>setTimeout(r,45));
          return {strokes:window.__livingQA.landmarkStrokes,pins:window.__livingQA.pins};
        });
        assert(result.strokes>0&&result.strokes<=10,JSON.stringify({id,result}));
        assert(result.pins>=4,id);
        const places=frame.getByRole("button",{name:"Places",exact:true});
        await places.tap();
        await frame.getByRole("button",{name:"Hide map pins",exact:true}).tap();
        assert.equal(await frame.locator("#pins").isHidden(),true);
        assert.equal((await get()).yaw,state0.yaw);
        assert.equal((await get()).zoom,state0.zoom);
        if(evidence&&spec.width===390)await page.screenshot({path:evidence+"/architecture-"+detailLighting+"-"+id+".png"});
        await places.tap();
        await frame.getByRole("button",{name:"Show map pins",exact:true}).tap();
        assert.equal(await frame.locator("#pins").isVisible(),true);
        console.log("PASS projected infrastructure and pin toggle",id,detailLighting,spec.width,result);
      }
      if(process.env.CONTINUITY_ENTRY){
       const paths=mapAssetPaths.slice(entryAssetIndex);
       assert(!paths.some(path=>/\/(citadel-continuous-v1|shattered-front-terrain-v1|iron-march-continuous-v1|blackglass-continuous-v1)\/(view|night)-025\.webp$/.test(path)),paths.join(' '));
       assert(paths.some(path=>path.includes('/landmark-data/'+id+'.json')),paths.join(' '));
       if(id==='locked_horizons')assert(!paths.some(path=>path.endsWith('/locked_horizons/scene.json')),paths.join(' '));
      }
      const current=await stage.evaluate(()=>window.__livingQA.detail);
      assert(current.bytes>0&&current.bytes+current.reserved<=16*1024*1024);
      const nearNames=detailPaths.filter(name=>name.startsWith(id+"-near-v2-"));
      assert(nearNames.some(name=>name.includes(detailLighting==="night"?"night-025":"view-025")),JSON.stringify({detailPaths,nearNames}));
      assert(!nearNames.some(name=>name.includes(detailLighting==="night"?"view-025":"night-025")));
      const nearTransfer=nearNames.map(pick=>({pick,size:readFileSync("world-map-v3/24v-rc1/assets/shared-world-continuity-v2/"+pick).byteLength}));
      if(evidence&&spec.width===390)await page.screenshot({path:evidence+"/detail-"+detailLighting+"-"+id+".png"});
      let finalAngle=25;
      if(process.env.CONTINUITY_DETAIL_ARC){
        const box=await stage.boundingBox(),sx=box.x+box.width*.54,sy=box.y+Math.min(150,box.height*.24);
        const raf=stage.evaluate(()=>new Promise(done=>{
          const samples=[];let start=0,previous=0;
          const tick=t=>{if(!start)start=t;if(previous)samples.push(t-previous);previous=t;
            if(t-start<850)requestAnimationFrame(tick);else done(samples);};
          requestAnimationFrame(tick);
        }));
        await page.mouse.move(sx,sy);await page.mouse.down();
        await page.mouse.move(sx-161,sy,{steps:16});await page.mouse.up();
        await stage.locator('canvas[data-close-detail="true"]').waitFor({state:"visible",timeout:9000});
        finalAngle=115;
        assert.equal((await get()).yaw,finalAngle);
        assert(detailPaths.includes(id+"-near-v2-"+(detailLighting==="night"?"night":"view")+"-115.webp"));
        const steps=(await raf).sort((a,b)=>a-b);
        const detailStats=await stage.evaluate(()=>window.__livingQA.detail);
        assert(detailStats.bytes+detailStats.reserved<=16*1024*1024);
        console.log("PASS matched quarter-turn",id,detailLighting,"Chromium RAF samples",steps.length,"p95ms",steps[Math.min(steps.length-1,Math.floor(steps.length*.95))],"detail cache",detailStats);
      }
      if(process.env.CONTINUITY_FULL_ORBIT){
        const orbitStart=performance.now();let peak=0;const settles=[];
        const box=await stage.boundingBox();
        const sx=box.x+box.width*.23,sy=box.y+Math.min(148,box.height*.24);
        for(let n=1;n<=24;n++){
          const angle=(25+n*15)%360;
          const started=performance.now();
          // Real drag; 27 CSS pixels crosses exactly one authored 15-degree step.
          await page.mouse.move(sx,sy);await page.mouse.down();
          await page.mouse.move(sx-27,sy,{steps:4});await page.mouse.up();
          await frame.locator('#stage').evaluate(async(stage,angle)=>{
            const until=performance.now()+9000;
            while(performance.now()<until){
              if(window.__livingQA?.angle===angle&&stage.querySelector('canvas[data-close-detail="true"]'))return;
              await new Promise(resolve=>setTimeout(resolve,30));
            }
            throw Error('Matched detail does not appear at '+angle+' (last angle '+window.__livingQA?.angle+')');
          },angle);
          const check=await stage.evaluate(()=>window.__livingQA);
          assert.equal(check.angle,angle);
          assert(check.detail.bytes>0&&check.detail.bytes+check.detail.reserved<=16*1024*1024);
          peak=Math.max(peak,check.detail.bytes+check.detail.reserved);
          const kind=detailLighting==="night"?"night":"view";
          const asset=id+"-near-v2-"+kind+"-"+String(angle).padStart(3,"0")+".webp";
          assert(detailPaths.includes(asset),asset);
          settles.push(performance.now()-started);
          if(evidence&&[115,205,295].includes(angle))await page.screenshot({path:evidence+"/detail-"+detailLighting+"-"+id+"-"+angle+".png"});
        }
        console.log("PASS complete near orbit",id,detailLighting,"detail cache peak bytes",peak,"scripted seconds",((performance.now()-orbitStart)/1000).toFixed(2),"p95 drag-to-matched-draw ms",Math.round(settles.sort((a,b)=>a-b)[22]));
      }
      await frame.getByRole("button",{name:"Zoom out",exact:true}).tap();
      await page.waitForTimeout(350);
      const faded=Number(await canvas.getAttribute("data-near-opacity"));
      assert(faded>0&&faded<1,"detail crossfade is continuous through intermediate zoom");
      for(let i=0;i<4;i++)await frame.getByRole("button",{name:"Zoom out",exact:true}).tap();
      await stage.locator('canvas[data-close-detail="true"]').waitFor({state:"hidden"});
      assert.equal((await get()).yaw,finalAngle);
      await frame.locator("#world").tap();
      await frame.getByRole("heading",{name:"The Frontier",exact:true}).waitFor();
      console.log("PASS near matrix first pose",spec.width,id,detailLighting,"fractional step",faded,"cache",current.bytes,"transfer",nearTransfer);
      continue;
     }
     if(process.env.CONTINUITY_DETAIL_PILOT){
      await stage.locator('canvas[data-close-detail="true"]').waitFor({state:"visible",timeout:5000});
      if(evidence)await page.screenshot({path:evidence+"/detail-pilot-"+id+"-default.png"});
      console.log("PASS on-demand matched near tile "+id);
      break;
     }
     if(evidence&&spec.width===390)await page.screenshot({path:evidence+"/"+(baseline?"before":"after")+"-"+id+"-default.png"});
     const minus=frame.getByRole("button",{name:"Zoom out",exact:true});
     for(let i=0;i<6;i++)await minus.tap();
     const zoomMin=await get();assert(Math.abs(zoomMin.zoom-.68)<.04);
     await page.waitForTimeout(300);
     const alphaHoles=await stage.locator('#canvas-host canvas').evaluate(c=>{
      const d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let total=0,clear=0;
      for(let y=3;y<c.height;y+=11)for(let x=3;x<c.width;x+=11){total++;if(d[(y*c.width+x)*4+3]<235)clear++;}
      return (clear/Math.max(1,total)*100).toFixed(2);
     });
     if(!baseline)assert(Number(alphaHoles)<.15,"Uncovered runtime viewport "+id+" "+alphaHoles);
     if(evidence&&spec.width===390)await page.screenshot({path:evidence+"/"+(baseline?"before":"after")+"-"+id+"-min.png"});
     const box=await stage.boundingBox();
     const sx=box.x+box.width*.53,sy=box.y+box.height*.48;
     await page.mouse.move(sx,sy);await page.mouse.down();
     await page.mouse.move(sx+90,sy+13,{steps:14});await page.mouse.up();
     await page.waitForTimeout(210);
     const turn=await get();assert.notEqual(turn.yaw,zoomMin.yaw);
     assert(turn.cache<=2);
     const plus=frame.getByRole("button",{name:"Zoom in",exact:true});
     for(let i=0;i<15;i++)await plus.tap();
     const zoomMax=await get();assert(Math.abs(zoomMax.zoom-3.1)<.1);
     await frame.getByRole("button",{name:"Reset view",exact:true}).tap();
     await frame.getByRole("button",{name:"Places",exact:true}).tap();
     assert((await frame.locator('#place-list > button').count())>=4);
     await frame.getByRole("button",{name:"Close places",exact:true}).tap();
     await frame.locator("#world").tap();
     await frame.getByRole("heading",{name:"The Frontier",exact:true}).waitFor();
     console.log("PASS",baseline?"baseline":"continuous",spec.width,id,"zoom .68→3.1, angle",zoomMin.yaw,"→",turn.yaw,"cache",turn.cache,"region ready ms",readyMs,"clear pixels %",alphaHoles);
    }
    await page.close();continue;
   }
     if(spec.arrival){
    const region=frame.locator("#region"), marker=frame.locator('#world-labels button[data-region="locked_horizons"]');
    const note=frame.locator("#front-arrival");
    await marker.tap();
    assert.match(await note.innerText(),/Checking Shattered Front/);
    assert(await region.isHidden());
    if(spec.arrival==="cancel"){
      await page.keyboard.press("Escape");
      assert.equal(await note.innerText(),"");
    }
    releaseArrival();
    if(spec.arrival==="deny"){
      await note.filter({hasText:"unavailable for this session"}).waitFor();
      assert(await region.isHidden());
    }else{
      if(spec.arrival==="retry"){
       await note.filter({hasText:"Tap the region to retry"}).waitFor();
       assert(await region.isHidden());
       arrivalFailure=true;await marker.tap();
      }else if(spec.arrival==="cancel"){
       await marker.and(frame.locator(".shattered-open")).waitFor();
       assert(await region.isHidden());
       await marker.tap();
      }
      await region.getByRole("heading",{name:"Shattered Front",exact:true}).waitFor();
      await region.locator("#stage[data-regional-context='continuous-world']").waitFor();
      assert.equal(await region.locator("#pins button").count(),4);
      assert.equal(await region.locator("dialog").count(),0);
      await frame.locator("#world").tap();
      await marker.tap();
      await region.locator("#stage[data-regional-context='continuous-world']").waitFor();
      assert.equal(await region.locator("#pins button").count(),4);
    }
    console.log("PASS authenticated Shattered Front arrival",spec.arrival);
    await page.close();continue;
   }
   if(spec.shattered){
    const label=frame.locator('#world-labels button[data-region="locked_horizons"].shattered-open');
    const overview=frame.locator("#world-stage");
    assert.equal(await overview.getAttribute("data-frontier-art"),"living");
    for(const neutral of ["Citadel","Blackglass Reach","Iron March"]){
     const entry=frame.locator("#world-labels button").filter({hasText:neutral});
     assert(await entry.isVisible());
     assert.equal(await entry.locator(".shattered-sigil").count(),0);
    }
    await label.waitFor({state:"visible"});
    assert.equal(await label.locator("img[alt='Rogue Byte']").count(),spec.impact?0:1);
    if(!spec.impact){
     const proof=await label.evaluate(b=>{const name=b.querySelector('.world-label-name'),img=name.querySelector('.shattered-sigil'),summary=b.querySelector('.shattered-summary');
      if(!img)return null;const a=img.getBoundingClientRect(),r=name.getBoundingClientRect(),n=summary.getBoundingClientRect();
      return {inline:a.x>=r.x&&a.right<=r.right&&a.y>=r.y&&a.bottom<=r.bottom,notOverlapping:a.bottom<=n.top+1,text:summary.textContent};});
     assert(proof?.inline&&proof?.notOverlapping,JSON.stringify(proof));assert.match(proof.text,/Held · Rogue Byte.*sector with influence/);
    }
    let cdp=null,shots=[];
    if(record){
     cdp=await page.context().newCDPSession(page);
     cdp.on("Page.screencastFrame", f=>{
      const n=shots.length;if(n<900){
       const file=record+"/"+String(n).padStart(4,"0")+".jpg";writeFileSync(file,Buffer.from(f.data,"base64"));shots.push([file,f.metadata.timestamp]);
      }
      void cdp.send("Page.screencastFrameAck",{sessionId:f.sessionId}).catch(()=>{});
     });
     await cdp.send("Page.startScreencast",{format:"jpeg",quality:80,maxWidth:390,maxHeight:844,everyNthFrame:1});
     await page.waitForTimeout(700);
    }
    if(evidence&&!spec.offline&&!spec.assetFail)await page.screenshot({path:evidence+"/Frontier_Overview_QA_"+spec.width+".png"});
    if(process.env.WORLD_INTEL_V3&&spec.frontBoard!=null&&!spec.impact){
     await frame.getByRole("button",{name:"Frontier Intel",exact:true}).tap();
     const situation=frame.locator(".world-intel");
     assert(await situation.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
     const signal=situation.locator(".world-intel-sector").filter({hasText:"Signal Relay"});
     const supply=situation.locator(".world-intel-sector").filter({hasText:"Supply Approach"});
     assert.match(await situation.innerText(),/Next resolution: .* UTC/);
     assert.match(await signal.innerText(),/Your PvE objective: completed/);
     assert.match(await signal.innerText(),/Communications · restore a usable relay signal/);
     assert.equal(await supply.getAttribute("data-available"),String(spec.frontBoard===1));
     assert.match(await supply.innerText(),/Your PvE objective: not yet completed/);
     assert.match(await supply.innerText(),/Window influence: Rogue Byte 2\/2 · Inner Howl 2\/2/);
     assert.match(await supply.innerText(),spec.frontBoard===1?/Available now/:/Not in the current Field Ops rotation/);
     if(evidence)await page.screenshot({path:evidence+"/world-intel-board-"+spec.frontBoard+".png"});
     const shortcut=situation.getByRole("button",{name:"Inspect available Supply Approach",exact:true});
     if(spec.frontBoard===1){assert(await shortcut.isVisible());await shortcut.tap()}
     else{assert(await shortcut.isHidden());await supply.getByRole("button",{name:"Inspect Supply Approach",exact:true}).tap()}
     await frame.locator("#region").getByRole("heading",{name:"Supply Approach",exact:true}).waitFor();
     assert.equal(await page.locator("#tacticalOpsRoot").isVisible(),false);
     assert.equal(await situation.isVisible(),false);
     console.log("PASS World Intel board",spec.frontBoard,"width",spec.width,"separate personal/shared state; inspect exact sector without starting");
     if(spec.intelOnly){await page.close();continue;}
    }else{
     if(spec.matrix){await frame.locator('#moon-read').tap();await frame.locator('#lunar-intel').getByRole('button',{name:'Day',exact:true}).tap();}
     await label.tap();
    }
    const region=frame.locator("#region");
    await region.waitFor({state:"visible"});
    const stage=region.locator("#stage");
    await stage.locator("#canvas-host canvas").waitFor();
    if(spec.assetFail){
     await frame.getByText("Live sector terrain unavailable. Return to the overview and retry.",{exact:true}).waitFor({state:"attached"});
     assert.equal(await region.locator('#pins button').count(),0);
     console.log("PASS atlas failure: old orbit; no incorrect entry");
     await page.close();continue;
    }
    await region.locator("#front-cycle").filter({hasText:spec.impact?"No regional control":"Regional control: Rogue Byte"}).waitFor({state:"visible"});
    assert.equal(await region.locator("#pins button").count(),4);
    assert.equal(await region.locator("dialog").count(),0);
    if(evidence&&!spec.offline)await page.screenshot({path:evidence+"/Frontier_Region_QA_"+spec.width+".png"});
    if(process.env.HYBRID_BENCH){
     await page.waitForTimeout(1800);
     const areas=await region.locator('#pins button').evaluateAll(n=>n.map(b=>({id:b.dataset.id,width:b.offsetWidth,height:b.offsetHeight,area:b.offsetWidth*b.offsetHeight})));
     const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');
     const readMetrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
     const stageBox=await stage.boundingBox(),runs=[];
     for(let i=0;i<3;i++){
      const old=await readMetrics(),before=await stage.evaluate(()=>({frames:window.__livingQA.frames,paint:window.__livingQA.interactivePaints})),start=Date.now();
      for(let step=0;step<3;step++){
       const x=stageBox.x+stageBox.width*.60,y=stageBox.y+stageBox.height*.73;
       await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+105,y,{steps:35});await page.mouse.move(x,y,{steps:35});await page.mouse.up();
      }
      const elapsed=Date.now()-start,after=await stage.evaluate(()=>({frames:window.__livingQA.frames,paint:window.__livingQA.interactivePaints})),now=await readMetrics();
      const row={elapsed,interactivePaints:after.paint-before.paint,frames:after.frames-before.frames};
      for(const k of ['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration'])row[k]=Math.round((now[k]-old[k])*1000);
      row.jsHeap=now.JSHeapUsedSize;runs.push(row);await page.waitForTimeout(350);
     }
     await region.getByRole('button',{name:'Reset view',exact:true}).tap();await page.waitForTimeout(1600);
     if(evidence){await page.screenshot({path:evidence+'/bench_'+spec.width+'.png'});writeFileSync(evidence+'/bench_'+spec.width+'.json',JSON.stringify({areas,runs},null,2));}
     console.log('BENCH '+JSON.stringify({areas,runs}));await page.close();continue;
    }
    if(spec.sheet){
     const sheet=region.locator('#native-entry'),details=sheet.locator('#expand-entry'),close=sheet.locator('#close-entry'),action=sheet.locator('#enter-place'),body=sheet.locator('.entry-copy');
     const inspect=async name=>{await region.getByRole('button',{name:'Places',exact:true}).tap();await region.locator('#place-list').getByRole('button',{name:'Inspect '+name,exact:true}).tap();await sheet.getByRole('heading',{name,exact:true}).waitFor();};
     const read=()=>stage.evaluate(()=>({angle:window.__livingQA.angle,zoom:window.__livingQA.zoom}));
     const proof=async()=>{
      const report=await sheet.evaluate(el=>{const r=el.getBoundingClientRect(),s=document.querySelector('#stage').getBoundingClientRect(),controls=document.querySelector('.controls').getBoundingClientRect(),header=document.querySelector('.region-head').getBoundingClientRect(),b=el.querySelector('.entry-copy');return {height:r.height,mapHeight:s.height,aboveControls:r.bottom<=controls.top,belowHeader:r.top>=header.bottom,scrollHeight:b.scrollHeight,bodyHeight:b.clientHeight,right:r.right<=s.right,left:r.left>=s.left,touch:[...el.querySelectorAll('button')].every(n=>{const box=n.getBoundingClientRect();return box.width>=44&&box.height>=44&&n.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));})}});
      assert(report.aboveControls&&report.belowHeader&&report.right&&report.left&&report.touch,JSON.stringify(report));
      return report;
     };
     await inspect('Supply Approach');
     assert(await action.isDisabled());
     assert.match(await sheet.locator('#entry-status').innerText(),/Not in the current Field Ops rotation/);
     assert.match(await sheet.locator('#entry-summary').innerText(),/Held: Echo Wardens · Contested\nRB 1\/2 · IH 2\/2 · EW 1\/2 · PB 2\/2/);
     assert(await sheet.locator('#entry-details').isHidden());
     const compact=await proof();assert(compact.height<=compact.mapHeight*.40,JSON.stringify(compact));
     if(evidence)await page.screenshot({path:evidence+'/Sheet_compact_'+spec.width+'.png'});
     await details.tap();assert.equal(await details.getAttribute('aria-expanded'),'true');
     assert(await sheet.locator('#entry-details').isVisible());
     assert.match(await sheet.locator('#entry-faction-intel').innerText(),/Controlled · Echo Wardens.*Rogue Byte 1\/2.*Inner Howl 2\/2.*Echo Wardens 1\/2.*Pack Burners 2\/2/);
     assert.match(await sheet.locator('#entry-territory-personal').innerText(),/Your PvE objective: not yet completed/);
     const expanded=await proof();assert(expanded.height>=compact.height);
     if(expanded.scrollHeight>expanded.bodyHeight){await body.evaluate(n=>n.scrollTop=n.scrollHeight);assert(await body.evaluate(n=>n.scrollTop>0));await proof();}
     if(evidence)await page.screenshot({path:evidence+'/Sheet_expanded_'+spec.width+'.png'});
     await details.tap();assert(await sheet.locator('#entry-details').isHidden());
     const snapshot=await read();await close.tap();assert(await sheet.isHidden());assert.deepEqual(await read(),snapshot);
     if(evidence)await page.screenshot({path:evidence+'/Sheet_closed_'+spec.width+'.png'});
     await inspect('Signal Relay');assert(await action.isEnabled());
     // Rotate using a free canvas point above the compact sheet, not a marker.
     const free=await stage.evaluate(el=>{const s=el.getBoundingClientRect();for(let y=Math.floor(s.height*.36);y<s.height*.63;y+=8)for(let x=30;x<s.width-120;x+=8){if([0,45,90].every(dx=>document.elementFromPoint(s.x+x+dx,s.y+y)?.tagName==='CANVAS'))return {x:s.x+x,y:s.y+y};}return null;});
     assert(free,'free canvas path');const outer=await frameElement.boundingBox(),pt={x:outer.x+free.x,y:outer.y+free.y};
     const before=await read();await page.mouse.move(pt.x,pt.y);await page.mouse.down();await page.mouse.move(pt.x+90,pt.y,{steps:8});await page.mouse.up();await page.waitForTimeout(550);
     assert.notEqual((await read()).angle,before.angle);assert(await sheet.isVisible(),'drag must not dismiss');
     await region.getByRole('button',{name:'Zoom in',exact:true}).tap();assert((await read()).zoom>before.zoom);
     // A stationary outside tap dismisses without resetting the camera.
     const current=await read();
     const outside=await stage.evaluate(el=>{const s=el.getBoundingClientRect();for(let y=Math.floor(s.height*.36);y<s.height*.63;y+=8)for(let x=10;x<s.width-10;x+=8)if(document.elementFromPoint(s.x+x,s.y+y)?.tagName==='CANVAS')return {x:s.x+x,y:s.y+y};return null;});
     assert(outside);await page.touchscreen.tap(outer.x+outside.x,outer.y+outside.y);await sheet.waitFor({state:'hidden'});
     assert.equal((await read()).zoom,current.zoom);
     await region.getByRole('button',{name:'Reset view',exact:true}).tap();
     await inspect('Signal Relay');
     if(spec.width===390){
      let release;sheetReadHold=new Promise(r=>release=r);
      await action.tap();
      await sheet.locator('#entry-status').getByText('Entering…',{exact:true}).waitFor();
      await close.tap();await sheet.waitFor({state:'hidden'});
      await inspect('Signal Relay');
      assert(await action.isDisabled(),'previous review remains single-flight');
      sheetReadHold=null;release();
      await action.waitFor();await page.waitForFunction(()=>document.querySelector('iframe[title="Alpha Husky — Living World"]')?.contentDocument?.querySelector('#enter-place')?.disabled===false);
      assert(await sheet.isVisible());assert(!(await page.locator("#tacticalOpsRoot").isVisible()),'dismissed selection must not navigate on late response');
      console.log('PASS dismissed and re-selected same sector cancels prior review');
     }
     await action.tap();
     await frameElement.waitFor({state:'detached',timeout:15000});
     await page.locator("#tacticalOpsRoot [data-operation-plate='briefing']").getByRole("heading",{name:'RELAY RECOVERY',exact:true}).waitFor({timeout:20000});
     assert(!authorityCalls.some(path=>/\/(start|resolve|claim|settle|action|command)(?:\/|$)/.test(path)),JSON.stringify(authorityCalls));
     if(evidence)writeFileSync(evidence+'/Sheet_'+spec.width+'.json',JSON.stringify({compact,expanded,stationaryDismiss:true,rotation:true,zoom:true,briefing:'RELAY RECOVERY',mutations:[]},null,2));
     console.log('PASS sector sheet '+spec.width+' · four-way prior owner, compact/expanded scroll, close, tap outside, drag and zoom, exact briefing without mutation',JSON.stringify({compact,expanded}));
     await page.close();continue;
    }
    if(spec.matrix){
     const seeds=spec.matrix==="mixed"?['building','threshold','neutral','contested']:['controlled','building','contested','contested'];
     const votes=spec.matrix==="mixed"?[1,1,0,2]:[0,1,3,4];
     const counts=spec.matrix==="mixed"?[1,2,0,3]:[0,1,4,6];
     const owners=spec.matrix==="mixed"?['','','','echo_wardens']:['pack_burners','inner_howl','',''];
     const pins=region.locator('#pins button'),canvas=region.locator('#canvas-host canvas');
     const check=async ()=>{
      const report=await stage.evaluate(el=>{
       const stage=el.getBoundingClientRect(),header=document.querySelector('.region-head').getBoundingClientRect(),controls=document.querySelector('.controls').getBoundingClientRect();
       const doc=getComputedStyle(document.documentElement),safe=side=>Math.max(0,parseFloat(doc.getPropertyValue('--map-safe-'+side))||0);
       return {angle:window.__livingQA.angle,zoom:window.__livingQA.zoom,paints:window.__livingQA.paints,interactivePaints:window.__livingQA.interactivePaints,
        safe:[safe('left'),safe('right'),safe('top'),safe('bottom')],
        visible:[...el.querySelectorAll('#pins button')].filter(b=>!b.hidden).map(b=>{const r=b.getBoundingClientRect();return {id:b.dataset.id,state:b.dataset.sectorState,owner:b.dataset.owner,votes:b.querySelectorAll('.pin-vote').length,filled:b.querySelectorAll('.pin-vote-pips .filled').length,label:b.getAttribute('aria-label'),x:r.x,y:r.y,w:r.width,h:r.height,
         bounds:r.x>=stage.left+safe('left')-1&&r.right<=stage.right-safe('right')+1&&r.top>=header.bottom-1&&r.bottom<=controls.top+1,overflow:b.scrollWidth>b.clientWidth+2};})};
      });
      for(const p of report.visible){assert(p.w>=44&&p.h>=44,'touch size '+JSON.stringify(p));assert(p.bounds,'safe area '+JSON.stringify({report,p}));assert(!p.overflow,'overflow '+JSON.stringify(p));}
      for(let i=0;i<report.visible.length;i++)for(let j=i+1;j<report.visible.length;j++){let a=report.visible[i],b=report.visible[j];assert(!(Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>1&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>1),'collision '+JSON.stringify(report));}
      if(report.zoom<=1.01)assert.equal(report.visible.length,4,'all four overview pins at reset zoom');
      return report;
     };
     const semantics=async ()=>{
      assert.deepEqual(await pins.evaluateAll(n=>n.map(b=>b.dataset.sectorState)),seeds);
      assert.deepEqual(await pins.evaluateAll(n=>n.map(b=>b.dataset.owner)),owners);
      assert.deepEqual(await pins.evaluateAll(n=>n.map(b=>b.querySelectorAll('.pin-vote').length)),votes);
      assert.deepEqual(await pins.evaluateAll(n=>n.map(b=>b.querySelectorAll('.pin-vote-pips .filled').length)),counts);
      assert.match(await region.locator('#front-clock-text').innerText(),/Resolves in/);
      assert.match(await region.locator('#front-clock-text').getAttribute('title'),/UTC$/);
      assert.match(await region.locator('#front-quota').innerText(),spec.matrix==="mixed"?/Contribution recorded/:/Vote slot unused/);
      for(const img of await pins.locator('img').evaluateAll(n=>n.map(i=>({alt:i.alt,src:i.src,ok:i.complete&&i.naturalWidth>0}))))assert(img.ok&&/images\/factions\/.+_40.webp/.test(img.src),JSON.stringify(img));
     };
     const reports={day:[],night:[]};
     const sweep=async phase=>{
      await region.getByRole("button",{name:"Reset view",exact:true}).tap();
      await canvas.waitFor({state:'visible'});await page.waitForTimeout(400);await semantics();
      const visited=new Set();
      for(let i=0;i<24;i++){
       if(i){const before=await stage.evaluate(()=>window.__livingQA.angle);
        await canvas.press('ArrowRight');const expected=(before+15)%360;
        await canvas.evaluate(async (el,angle)=>{const start=performance.now();while(window.__livingQA.angle!==angle&&performance.now()-start<6500)await new Promise(r=>setTimeout(r,30));if(window.__livingQA.angle!==angle)throw Error('angle '+angle+' unavailable, saw '+window.__livingQA.angle)},expected);
       }
       await page.waitForTimeout(90);
       const r=await check();visited.add(r.angle);reports[phase].push(r);
      }
      assert.equal(visited.size,24,'all angles '+phase);
      await page.waitForTimeout(1250);
      if(evidence)await page.screenshot({path:evidence+'/Hybrid_'+spec.matrix+'_'+spec.width+'_'+phase+'.png'});
      for(let i=0;i<8;i++)await canvas.press('+');await page.waitForTimeout(350);
      assert((await check()).zoom>2.9,'max zoom reached');
      for(let i=0;i<12;i++)await canvas.press('-');await page.waitForTimeout(350);
      assert((await check()).zoom<.8,'min zoom reached');
     };
     await sweep('day');await region.locator('#world').tap();
     await frame.locator('#moon-read').tap();
     await frame.locator('#lunar-intel').getByRole('button',{name:'Night',exact:true}).tap();
     await label.tap();await region.locator('#stage #canvas-host canvas').waitFor();await pins.first().waitFor();
     await sweep('night');
     if(spec.matrix==="mixed"&&spec.width===320){
      // Control the test clock in the local iframe, not production or the rules.
      await region.getByRole("button",{name:"Reset view",exact:true}).tap();
      await canvas.evaluate(()=>{const iso=document.querySelector('#front-clock-text').title.replace('Resolution: ','').replace(' UTC','Z').replace(' ','T');window.__hybridRestoreNow=Date.now;window.__hybridEnd=Date.parse(iso);Date.now=()=>window.__hybridEnd-5*3600000});
      await region.locator('#front-cycle[data-urgent=true]').waitFor();
      assert.match(await region.locator('#front-clock-text').innerText(),/Resolves in 5h/);
      await canvas.evaluate(()=>{Date.now=()=>window.__hybridEnd+1000});
      await region.locator('#front-cycle[data-window-state=elapsed]').waitFor();
      assert.match(await region.locator('#front-quota').innerText(),/Contribution unconfirmed/);
      assert.equal(await region.locator('#pins .pin-rotation').count(),0);
      await region.locator('#pins button[data-id="signal_recovery"]').tap();
      assert(await region.getByRole('button',{name:'Review Operation for Signal Relay'}).isDisabled());
      assert.match(await region.locator('#entry-status').innerText(),/confirmed window resolution/);
      assert.equal(await region.locator('#pins button[data-id="defense_line"]').getAttribute('data-owner'),'');
      if(evidence)await page.screenshot({path:evidence+'/Hybrid_expired_320.png'});
      await canvas.evaluate(()=>{Date.now=window.__hybridRestoreNow;delete window.__hybridRestoreNow;delete window.__hybridEnd;});
      console.log('PASS local controlled clock: urgent, elapsed, no new ownership, no actionable stale rotation');
     }
     if(evidence)writeFileSync(evidence+'/Hybrid_'+spec.matrix+'_'+spec.width+'.json',JSON.stringify(reports,null,2));
     await page.close();console.log('PASS HYBRID '+spec.matrix+' '+spec.width+' · 48 distinct angle/day-night checks + zoom + safe/touch/overlap/semantic/identity/slot');continue;
    }
    if(spec.impact&&!process.env.IMPACT_BASELINE){
     const pins=region.locator('#pins button');
     assert.deepEqual(await pins.evaluateAll(nodes=>nodes.map(n=>n.dataset.sectorState)),['building','threshold','neutral','contested']);
     assert.equal(await pins.nth(0).getByRole('img',{name:'Rogue Byte'}).count(),1);
     assert.equal(await pins.nth(1).getByRole('img',{name:'Inner Howl'}).count(),1);
     assert.equal(await pins.nth(3).getByRole('img',{name:'Echo Wardens'}).count(),1);
     assert.match(await pins.nth(0).getAttribute('aria-label'),/Rogue Byte 1\/2/);
     assert.equal(await pins.nth(0).locator('.pin-vote-pips .filled').count(),1);
     assert.match(await pins.nth(1).getAttribute('aria-label'),/Inner Howl 2\/2/);
     assert.equal(await pins.nth(1).locator('.pin-vote-pips .filled').count(),2);
     assert.equal(await pins.nth(1).getAttribute('data-owner'),'');
     assert.equal(await pins.nth(3).getAttribute('data-owner'),'echo_wardens');
     if(evidence)await page.screenshot({path:evidence+'/Impact_states_'+spec.width+'.png'});
    }
    const read=()=>frame.locator("#stage").evaluate(()=>[window.__livingQA?.angle,window.__livingQA?.zoom,window.__livingQA?.cache,window.__livingQA?.motionReady]);
    await page.waitForTimeout(300);
    const before=await read();
    if(record)await page.waitForTimeout(800);
    const box=await stage.boundingBox();
    await page.mouse.move(box.x+box.width*.5,box.y+box.height*.61);
    await page.mouse.down();await page.mouse.move(box.x+box.width*.5+95,box.y+box.height*.61,{steps:10});await page.mouse.up();
    await page.waitForTimeout(460);
    const rotated=await read();
    assert.notEqual(rotated[0],before[0],"real canvas yaw updates");
    await region.getByRole("button",{name:"Zoom in",exact:true}).tap();
    assert((await read())[1]>rotated[1]);
    if(spec.impact){
     if(process.env.IMPACT_BASELINE){await page.close();console.log("CAPTURE BASELINE states "+spec.width);continue;}
     assert.equal(await region.locator('#pins [data-sector-state=threshold]').count(),1);
     if(evidence)await page.screenshot({path:evidence+'/Impact_rotated_'+spec.width+'.png'});
     await region.locator('#world').tap();
     await frame.locator('#moon-read').tap();
     await frame.locator('#lunar-intel').getByRole('button',{name:'Night',exact:true}).tap();
     await label.tap();
     await region.locator('#stage #canvas-host canvas').waitFor();
     await region.locator('#pins [data-sector-state=threshold]').waitFor();
     assert.equal(await region.locator('#pins [data-sector-state=threshold]').count(),1);
     if(evidence)await page.screenshot({path:evidence+'/Impact_night_'+spec.width+'.png'});
     await region.getByRole('button',{name:'Reset view',exact:true}).tap();
     await frame.getByRole('button',{name:'Frontier Intel',exact:true}).tap();
     const situation=frame.locator('.world-intel');assert.match(await situation.innerText(),/Your contribution recorded: Rogue Byte · Signal Relay/);
     assert.match(await situation.innerText(),/Threshold reached/);
     await page.close();console.log('PASS Player Impact states '+spec.width+' · building 1/2, threshold 2/2, neutral, contested with prior owner, canonical sigils, camera rotation & zoom and private contract');continue;
    }
    await region.getByRole("button",{name:"Reset view",exact:true}).tap();
    const openSector=async name=>{
     await region.getByRole("button",{name:"Places",exact:true}).tap();
     await region.locator("#place-list").getByRole("button",{name:"Inspect "+name,exact:true}).tap();
     await region.getByRole("heading",{name,exact:true}).waitFor({state:"visible"});
    };
    await openSector("Supply Approach");
    await region.locator("#expand-entry").tap();
    assert(await region.getByText("Contested · Window influence: Rogue Byte 2/2 · Inner Howl 2/2",{exact:true}).isVisible());
    assert.equal(await region.getByRole("button",{name:"Review Operation for Supply Approach"}).isEnabled(),activeIds.includes("field-rearguard"));
    await region.locator("#pins [data-id=signal_recovery]").tap();
    await region.getByRole("heading",{name:"Signal Relay",exact:true}).waitFor({state:"visible"});
    await region.locator("#expand-entry").tap();
    assert(await region.getByText(/Your PvE objective: completed/).isVisible());
    const chosen=region.getByRole("button",{name:"Review Operation for Signal Relay"});
    assert.equal(await chosen.isEnabled(),activeIds.includes("field-relay-recovery"));
    if(evidence&&!spec.offline)await page.screenshot({path:evidence+"/Frontier_Sector_QA_"+spec.width+".png"});
    assert(await region.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    if(spec.offline){
     if(process.env.WORLD_INTEL_V3){
      await frame.getByRole("button",{name:"Frontier Intel",exact:true}).tap();
      await frame.locator(".world-intel-sector").first().evaluate(e=>{e.dataset.qaStable="true"});
     }
     // Disconnect after the user has actually inspected confirmed data. Adaptive
     // Home may legitimately have already read the shared projection at startup.
     networkOffline=true;
     await page.evaluate(()=>window.dispatchEvent(new Event("ah:profile-updated")));
     await region.getByText("Last confirmed view · waiting for connection.",{exact:true}).waitFor({state:"visible"});
     assert(await chosen.isDisabled());
     assert(await region.getByText(/Your PvE objective: completed/).isVisible());
     assert.equal(await region.locator("#pins [data-id=signal_recovery]").count(),1);
     if(process.env.WORLD_INTEL_V3){
      const drawer=frame.locator(".world-intel");
      assert.match(await drawer.innerText(),/Last confirmed view/);
      assert.match(await drawer.locator('[data-qa-stable="true"]').innerText(),/Your PvE objective: completed/);
      assert.equal(await drawer.getByText(/Available now/).count(),0);
      assert.equal(await drawer.locator(".world-intel-quick:visible").count(),0);
      console.log("PASS stale World Intel retains its existing rows and private result");
     }
     console.log("PASS disconnect: retain same-account result, mark stale, disable operation");
     await page.close();continue;
    }
    const brief=page.locator("#tacticalOpsRoot [data-operation-plate='briefing']");
    const available=sectorCases.filter(([,,id])=>activeIds.includes(id));
    for(const [,name,id,title] of sectorCases){
     if(record&&!activeIds.includes(id))continue;
     if(name!=="Signal Relay"||!await region.getByRole("heading",{name,exact:true}).isVisible())await openSector(name);
     const button=region.getByRole("button",{name:"Review Operation for "+name,exact:true});
     if(!activeIds.includes(id)){
      assert(await button.isDisabled(),id+" must not open outside the server rotation");
      continue;
     }
     if(record)await page.waitForTimeout(950);
     await button.tap();
     await frameElement.waitFor({state:"detached",timeout:12000}).catch(async error=>{
      throw Error(id+" did not open: "+await region.locator("#entry-status").textContent().catch(()=>"unavailable"),{cause:error});
     });
     await brief.getByRole("heading",{name:title,exact:true}).waitFor({timeout:20000});
     assert.equal(await brief.locator(".t-kicker").textContent(),"FIELD OPS · BRIEFING");
     const overview=page.locator("#tacticalOpsRoot [aria-label='Mission overview']");
     if(id==="field-relay-intercept"){
      assert.match(await overview.innerText(),/defeat the courier before it reaches the marked exit/i);
      assert(await overview.getByRole("button",{name:"LOCK SQUAD · REVIEW FORMATION",exact:true}).isVisible());
     }
     if(id==="field-rearguard")assert.match(await overview.innerText(),/survive through round 5|through 5 rounds/i);
     // The brief may request established read-only projections, never start,
     // mutate, or settle a Tactical Ops operation.
     assert.deepEqual(authorityCalls.filter(path=>!["/webapp/tactical-foundation/state","/webapp/tactical-foundation/shattered-front",
      "/webapp/tactical-foundation/campaign/replay/state","/webapp/tactical-foundation/campaign/preview/state","/webapp/tactical-arena/state"].includes(path)),[]);
     if(record){
      await page.waitForTimeout(500);await cdp.send("Page.stopScreencast");
      writeFileSync(record+"/frames.txt",shots.map(([file,t],i)=>"file "+file+"\nduration "+(i+1<shots.length?Math.max(.033,Math.min(2,shots[i+1][1]-t)):.2)).join("\n")+"\nfile "+shots.at(-1)[0]+"\n");
      break;
     }
     if(process.env.IMPACT_RESULT_ROUTE==='1'){
      // The full application, production IIFE and native router are exercised.
      // The terminal receipt is a controlled fixture, not a played live battle.
      const sector=sectorCases.find(x=>x[2]===id)[0],runId='field_'+ 'e'.repeat(32);
      const receipt={...deploymentFixture.fieldResult,missionId:id,runId,recordedAt:Math.floor(Date.now()/1000),masteryChanges:[],settlementReceipt:{...deploymentFixture.fieldResult.settlementReceipt,runId,missionId:id}};
      resultRouteFixture={sector,missionId:id,runId};
      await page.evaluate(({receipt})=>{const store=window.__tactical,s=store.getState(),p=s.progression;store.setState({screen:'results',currentRunKey:receipt.runId,selectedMissionId:receipt.missionId,fieldResult:receipt,progressionCommitPending:false,progressionError:null,busy:false,battle:{...s.battle,results:{victory:true,turns:7,hostilesEliminated:3,squadStanding:3,squadDeployed:3,damageTaken:20,bonesRecovered:0}},progression:{...p,fieldOps:{...p.fieldOps,lastResult:receipt,lastCompletedMissionRunId:receipt.runId,activeMissionRun:null}}});},{receipt});
      const impact=page.getByRole('region',{name:'Shattered Front impact'});await impact.waitFor();
      await page.waitForFunction(()=>document.querySelector('.t-fr-world-impact')?.dataset.contribution==='recorded');
      assert.match(await impact.innerText(),/Rogue Byte contribution recorded/);
      await impact.getByRole('button',{name:'VIEW WORLD IMPACT'}).tap();
      await page.locator('#tacticalOpsRoot').waitFor({state:'hidden'});
      console.log('PASS compiled result → View World Impact → native map for '+id);
     } else {
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await page.locator("#tacticalOpsRoot").waitFor({state:"hidden"});
      await open();
     }
     await frameElement.waitFor({state:"visible"});
     await frame.getByRole("heading",{name,exact:true}).waitFor({timeout:15000});
     if(resultRouteFixture){
      await region.locator("#expand-entry").tap();
      assert.match(await region.locator('#entry-faction-intel').innerText(),/Rogue Byte 1\/2/);
      assert(await region.getByText(/Your PvE objective: completed/).isVisible());
      assert.deepEqual(authorityCalls.filter(p=>!["/webapp/tactical-foundation/state","/webapp/tactical-foundation/shattered-front","/webapp/tactical-foundation/campaign/replay/state","/webapp/tactical-foundation/campaign/preview/state","/webapp/tactical-arena/state"].includes(p)),[]);
      resultRouteFixture=null;
     }
    }
    if(!record){
     await frame.locator("#world").tap();
     await frame.getByRole("heading",{name:"The Frontier",exact:true}).waitFor({state:"visible"});
    }
    console.log("PASS Living Frontier "+spec.width+" board "+(spec.frontBoard??0)+": "+available.map(x=>x[2]).join(", ")+" exact briefs and sector return without mutation; camera yaw "+before[0]+" → "+rotated[0]+"; assets requested "+assets);
    await page.close();
    continue;
   }
   if(spec.factionIntel){
    await frame.locator('button.world-label[data-region="iron_march"]').tap();
    await frame.locator('#places').tap();
    await frame.locator('#place-list button[data-id="edge_of_chain"]').tap();
    const line=frame.locator('#entry-faction-intel');
    await line.waitFor({state:'visible'});
    assert.match(await line.innerText(),/Site control: Rogue Byte/i);
    await frame.locator('#places').tap();
    await frame.locator('#place-list button[data-id="phantom_nodes"]').tap();
    assert.match(await line.innerText(),/Wasteland pressure \(PvE\): 83\/100/i);
    assert.doesNotMatch(await line.innerText(),/Inner Howl/i);
    const [r,g]=await Promise.all([line.boundingBox(),frameElement.boundingBox()]);
    assert(r&&g&&r.width<=g.width&&r.x>=g.x&&r.y+r.height<=g.y+g.height,'focused intel fits');
    await page.close();
    console.log('PASS verified owner and separate PvE at '+spec.width);
    continue;
   }
   const worldMs=Date.now()-started;
   assert.ok((await frameElement.boundingBox()).width<=spec.width);
   const bounds=await page.locator("#ahBottomNav").evaluate(nav=>[...nav.querySelectorAll("button")].every(button=>{
    const b=button.getBoundingClientRect();return button.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
   }));
   assert.ok(bounds,"navigation controls must not be covered by V3");
   const regionStart=Date.now();
   assert.equal(await frame.locator("html").evaluate(n=>n.classList.contains("native-world")),true);
   assert.equal(await frame.locator("#open-frontier-intel").isVisible(),true);
   assert.equal(await frame.locator("#frontier-intel").isVisible(),false,"Intel does not obstruct the terrain by default");
   const scene=await frame.locator(".world-stage").boundingBox(), embed=await frameElement.boundingBox();
   assert.ok(scene.height>=embed.height*.98&&scene.width>=embed.width*.98,"terrain should fill the map viewport");
   if(spec.safe){
    const title=await frame.locator(".world-heading h1").boundingBox();
    assert.ok(title.y>=106,"map heading must clear simulated Telegram top chrome");
   }
   for(const label of ["Read-only game state","Game snapshot","Entry listed","Living Architecture"]){
    assert.equal(await frame.getByText(label,{exact:true}).isVisible(),false);
   }
   const fallback=spec.frontierBaseline||spec.frontierAssetFail;
   assert.equal(await frame.locator("#world-stage").getAttribute("data-frontier-art"),fallback?"baseline":"living");
   if(!fallback && spec.width<=430){
    // The terrain framing must leave more than a touch target: each surveyed
    // area's bounded inner scene (including east Blackglass structures) fits.
    const bbox=await frame.locator("#world-plate").evaluate(async plate=>{
     const [m]=await fetch("./assets/world/continent-views-v1.json").then(r=>r.json());
     const clip=plate.parentElement.getBoundingClientRect(), bounds=plate.getBoundingClientRect();
     const visible=p=>{
      const x=bounds.x+p[0]*bounds.width,y=bounds.y+p[1]*bounds.height;
      return x>=clip.x+5&&x<=clip.right-5&&y>=clip.y+6&&y<=clip.bottom-6;
     };
     return {pins:Object.values(m.pins).every(visible),
             east:m.beacons.filter(p=>p[0]>.52&&p[1]<.54).every(visible),
             eastCount:m.beacons.filter(p=>p[0]>.52&&p[1]<.54).length};
    });
    assert.ok(bbox.pins&&bbox.eastCount>=4&&bbox.east,"world landmarks clipped in the mobile overview: "+JSON.stringify(bbox));
   }
   if(spec.frontierAssetFail)assert.equal(failed,true,"expanded day/night failure must fall back to the complete V3 baseline pair");
   const markers=await frame.locator("#world-labels .world-label").all();
   assert.equal(markers.length,4);
   const geometry=[];
   for(const label of markers){
    assert.ok(await label.isVisible());
    const bb=await label.boundingBox();
    assert.ok(bb.x>=scene.x-1&&bb.x+bb.width<=scene.x+scene.width+1&&bb.y>=scene.y&&bb.y+bb.height<=scene.y+scene.height,"region target clipped: "+await label.getAttribute("data-region"));
    assert.ok(bb.width>=44&&bb.height>=44);
    geometry.push({...bb,key:await label.getAttribute("data-region")});
   }
   for(let i=0;i<geometry.length;i++)for(let j=i+1;j<geometry.length;j++){
    const a=geometry[i],b=geometry[j];
    assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y,"region targets overlap: "+JSON.stringify([a,b]));
   }
   if(evidence&&[320,390,430].includes(spec.width)&&!spec.safe&&!spec.gesture&&!spec.fail&&!spec.frontierAssetFail)
    await page.screenshot({path:evidence+"/frontier-"+(fallback?"baseline":"expanded")+"-"+spec.width+".png"});
   if(spec.scan){
    await frame.locator("#world-labels [data-region='blackglass_reach']").tap();
    await frame.locator("#stage[data-first-paint=true]").waitFor({timeout:20000});
    await frame.locator("#pins [data-id='world_exploration']").tap();
    const explorationStarted=performance.now();
    await frame.locator("#enter-place").tap();
    const dock=native.locator(".map-native-exploration");
    const originalFrame=await frameElement.elementHandle();
    await dock.locator('[data-we-surface-sector="relay_fringe_02"]').waitFor();
    console.log("PASS native Exploration catalog timing (ms)",Math.round(performance.now()-explorationStarted));
    assert.equal(await native.locator(".map-v2-view").count(),0,"no legacy map while exploring");
    await dock.locator('[data-we-surface-sector="relay_fringe_02"]').tap();
    await dock.getByRole("button",{name:"Start scan",exact:true}).tap();
    await dock.getByRole("button",{name:"Claim sector",exact:true}).tap({timeout:12000});
    await dock.getByRole("button",{name:"ENTER SECTOR",exact:true}).waitFor({timeout:12000});
    assert.equal(scanState,"claimed");
    assert.equal(await page.evaluate(()=>window.WorldExploration.canEnterSector("relay_fringe_02")),true);
    if(evidence)await page.screenshot({path:evidence+"/relay-fringe-02-claimed-390.png"});
    await dock.getByRole("button",{name:"ENTER SECTOR",exact:true}).tap();
    const room=page.locator("#alphaExplorationRoom");
    await room.locator("#alphaActionSectorCanvas canvas").waitFor({state:"visible",timeout:10000});
    await page.waitForFunction(()=>window.AlphaRelayFringe02Room?.isOpen?.(),{},{timeout:8000});
    const backButton=room.locator('[data-action-sector="back"]');
    await page.waitForFunction(()=>{
     const canvas=document.querySelector("#alphaActionSectorCanvas canvas");
     if(!canvas||getComputedStyle(document.querySelector("#mapBack")).visibility!=="hidden")return false;
     const b=canvas.getBoundingClientRect();
     return document.querySelector("#alphaExplorationRoom.ah-exploration-room--rf02-hud")!==null
      && Boolean(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest("#alphaExplorationRoom"));
    },{},{timeout:20000});
    if(evidence)await page.screenshot({path:evidence+"/relay-fringe-02-gameplay-390.png"});
    await backButton.tap({timeout:10000}).catch(async error=>{
     console.warn("RF02 final diagnostic",await page.locator(".map-v2-world-exploration-host").innerText().catch(()=>"unavailable"));throw error;
    });
    await room.waitFor({state:"detached"});
    await dock.locator(".map-native-exploration-content").waitFor({state:"visible"});
    await dock.getByRole("button",{name:"All sectors",exact:true}).tap();
    await dock.locator('[data-we-surface-sector="relay_fringe_01"]').tap();
    await dock.locator('[data-we-action="enter"]').tap();
    await room.locator("canvas").first().waitFor({state:"visible",timeout:15000});
    await page.waitForFunction(()=>window.AlphaExplorationRoom?.isOpen?.(),{},{timeout:8000});
    await room.getByRole("button",{name:/back/i}).tap();
    await room.waitFor({state:"detached"});
    await dock.getByRole("button",{name:"All sectors",exact:true}).tap();
    await dock.getByRole("button",{name:"Start expedition",exact:true}).tap();
    await room.locator("canvas").first().waitFor({state:"visible",timeout:15000});
    await page.waitForFunction(()=>window.AlphaRelayFrontier?.isOpen?.(),{},{timeout:8000});
    const abandon=page.waitForResponse(r=>r.url().endsWith("/frontier/abandon"));
    await room.locator('[data-action-sector="back"]').tap();
    await room.waitFor({state:"detached"});
    await dock.getByRole("button",{name:"Start expedition",exact:true}).waitFor();
    assert.equal((await abandon).ok(),true);
    assert.deepEqual(frontierCalls,["start","abandon"]);
    await dock.getByRole("button",{name:"← World Map",exact:true}).tap();
    await frameElement.waitFor({state:"visible",timeout:15000});
    assert.equal(await originalFrame.evaluate(el=>el.isConnected),true,"return retains the original V3 iframe");
    console.log("PASS real V3 → native Exploration → RF02 scan/claim → RF02/RF01/Frontier game canvases → return to same V3. Backend fixtures only.");
    continue;
   }
   if(spec.review){
    await frame.getByRole("button",{name:"Frontier Intel",exact:true}).tap();
    await frame.getByText("Guardian · available",{exact:true}).waitFor();
    if(spec.relayPersonal){
     await frame.getByText(/Available in the current Field Ops rotation/).waitFor();
     assert.equal(await frame.getByText(/Last confirmed recovery/).count(),0);
    }
    await frame.getByRole("button",{name:"Review War Table",exact:true}).tap();
    await frameElement.waitFor({state:"detached"});
    await page.locator("#tacticalOpsRoot .t-wtv2-wordmark").waitFor({timeout:20000});
    assert.equal(await page.locator("#mapBack").isHidden(),true);
    assert.ok(authorityCalls.length>0);
    assert.ok(!authorityCalls.some(path=>/\/(start|resolve|claim|settle|action|command)(?:\/|$)/.test(path)),JSON.stringify(authorityCalls));
    if(spec.relayPersonal){
     relaySaved=true;
     await page.reload({waitUntil:'domcontentloaded'});
     await page.waitForFunction(()=>window.HomeNav&&window.MapSectionsV2);
     await open();
     await frame.getByRole("button",{name:"Frontier Intel",exact:true}).tap();
     await frame.getByText(/Your Field Ops pressure: 2 → 1/).waitFor();
     assert(await frame.getByText(/does not change territory control/).isVisible());
     assert(!authorityCalls.some(path=>/\/(start|claim|settle|command)(?:\/|$)/.test(path)));
     console.log("PASS Personal Impact view: map to War Table, confirmed result after reload at "+spec.width+"; controlled receipt, no live battle");
    }else console.log("PASS real Frontier Intel to War Table; existing foundation read; no battle or claim.");
    continue;
   }
   if([320,430].includes(spec.width)||spec.safe){
    await frame.locator("#world-labels [data-region='blackglass_reach']").tap();
    await frame.locator("#stage[data-first-paint=true]").waitFor({timeout:20000});
    const explore=frame.locator("#pins [data-id='world_exploration']");
    await explore.waitFor();
    const marker=await explore.evaluate(b=>{
     const t=b.querySelector("span"),css=getComputedStyle(t);
     return {text:t.textContent,nowrap:css.whiteSpace==="nowrap",target:b.offsetWidth,span:t.offsetWidth};
    });
    assert.deepEqual([marker.text,marker.nowrap],["EXPLORE",true]);
    assert.ok(marker.target>=44&&marker.span<=marker.target);
    await explore.tap();
    const entry=frame.locator("#native-entry");
    await entry.waitFor();
    const card=await entry.boundingBox(),nav=await page.locator("#ahBottomNav").boundingBox();
    assert.ok(card.y+card.height<=nav.y,"location card must clear navigation");
    assert.ok(await frame.locator("#enter-place").evaluate(b=>b.offsetHeight>=44));
    if(evidence)await page.screenshot({path:evidence+"/exploration-"+spec.width+".png"});
    await frame.locator("#world").tap();
   }
   await frame.locator("#world-labels [data-region='citadel']").tap();
   if(spec.fail){
    await frameElement.waitFor({state:"detached"});
    assert.ok(failed);
    await v2region.tap();
    assert.equal(await native.getAttribute("data-map-v2-surface"),"citadel");
    const candidate=native.locator(".map-v2-poi[data-map-v2-node-id='vault_forge']");
    await candidate.tap();
    await page.locator("#ahForgeBack").first().waitFor();
    assert.equal(await page.locator("#mapBack").isHidden(),true);
    console.log("PASS forced first-region asset failure; native Forge displayed");
    continue;
   }
   await frame.locator("#loading").waitFor({state:"hidden"});
   const canvas=frame.locator("#canvas-host canvas");
   await canvas.waitFor();
   await frame.locator("#stage[data-first-paint=true]").waitFor();
   const lens=await canvas.evaluate(()=>({angles:window.__livingQA?.angleCount,ready:window.__livingQA?.ready}));
   assert.deepEqual(lens,{angles:24,ready:true});
   assert.equal(await frame.locator("#stage").getAttribute("data-regional-context"),spec.citadelAssetFail||spec.citadelRollback||spec.citadelProjectionMismatch?"baseline":"citadel");
   if(spec.citadelRollback)assert.equal(citadelCandidateRequests,0,"Citadel-only rollback never loads the new render pack");
   if(spec.citadelAssetFail)assert.ok(failed,"a failed candidate primary frame must fall back to LIVE V3 Citadel");
   if(spec.citadelProjectionMismatch)assert.ok(failed,"an altered projection must fall back instead of moving any POI");
   if(spec.citadelMotionFail){
    const subframe=await (await frameElement.elementHandle()).contentFrame();
    await subframe.waitForFunction(()=>window.__livingQA?.angle===25);
    await canvas.press("ArrowRight");
    await subframe.waitForFunction(()=>window.__livingQA?.angle===40);
    assert.ok(failed);
    assert.equal(await subframe.evaluate(()=>window.__livingQA?.motionReady),false,"without a motion manifest draw decoded HQ views, never an invented blend");
    console.log("PASS Citadel HQ-only fallback when motion metadata is unavailable");
   }


   const regionMs=Date.now()-regionStart;
   const board=await canvas.boundingBox(),toolbar=await frame.locator("#places").boundingBox();
   assert.ok(board.height>=embed.height*.98&&board.width>=embed.width*.98,"region art expands to the real viewport");
   assert.ok(toolbar.y+toolbar.height<=embed.y+embed.height,"controls stay above native navigation");
   const intelBounds=await frame.locator("#open-frontier-intel").boundingBox();
   assert.ok(toolbar.x+toolbar.width+3<=intelBounds.x,"Places and Intel must not overlap");
   for(const b of [toolbar,intelBounds])assert.ok(b.width>=44&&b.height>=44,"44px minimum touch controls");
   if([320,390,430].includes(spec.width)&&evidence&&!spec.safe&&!spec.gesture)
    await page.screenshot({path:evidence+"/map-v3-immersive-citadel-"+spec.width+".png"});
   if(spec.safe){
    const title=await frame.locator("#region-name").boundingBox();
    assert.ok(title.y>=106,"region heading must clear simulated Telegram top chrome");
    const intel=frame.locator("#open-frontier-intel");
    await intel.tap();
    await frame.locator("#frontier-intel").waitFor();
    assert.equal(await intel.getAttribute("aria-expanded"),"true");
    await frame.locator("#frontier-intel summary").press("Escape");
    await frame.locator("#frontier-intel").waitFor({state:"hidden"});
    await frame.locator('#open-frontier-intel[aria-expanded="false"]').waitFor();
    console.log("PASS simulated fullscreen Telegram safe areas and compact Intel dismissal");
   }
   // The frame receives Escape when focused: region -> world -> canonical map close.
   await canvas.press("Escape");
   await frame.locator("#overview").waitFor();
   await frame.locator("#world-a").press("Escape");
   await page.locator("#mapBack").waitFor({state:"hidden"});
   assert.equal(await frameElement.count(),0);
   await open();
   await frameElement.waitFor({state:"visible",timeout:15000});
   const selectRegion=async(id)=>{
    await frame.locator("#world-labels [data-region='"+id+"']").tap();
    await frame.locator("#canvas-host canvas").waitFor();
    await frame.locator("#loading").waitFor({state:"hidden"});
    assert.equal(await frame.locator("#canvas-host canvas").evaluate(()=>window.__livingQA?.angleCount),24);
   };
   const tapPoi=async(id)=>{
    const places=frame.locator("#places");
    if(await places.isVisible()&&await places.getAttribute("aria-expanded")!=="true")await places.tap();
    await frame.locator("#place-list [data-id='"+id+"']").tap();
    await frame.locator("#enter-place").tap();
   };
   if(spec.width===390){
    if(process.env.MAP_V3_EVIDENCE){
     await page.screenshot({path:process.env.MAP_V3_EVIDENCE+"/map-v3-world-390.png"});
    }
    await selectRegion("citadel");
    if(spec.gesture){
    const regionCanvas=frame.locator("#canvas-host canvas");
    const square=await regionCanvas.boundingBox();
    const x=Math.round(square.x+square.width*.68), y=Math.round(square.y+square.height*.37);
    const angleBefore=await regionCanvas.evaluate(()=>window.__livingQA.angle);
    const cdp=await page.context().newCDPSession(page);
    try {
      await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
      for(let delta=10;delta<=90;delta+=10)await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x-delta,y}]});
      await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      const subframe=await (await frameElement.elementHandle()).contentFrame();
      await subframe.waitForFunction(before=>window.__livingQA.angle!==before,angleBefore,{timeout:3500});
      const forge=frame.locator("#pins [data-id='vault_forge']");
      await frame.locator("#reset").tap();
      await subframe.waitForFunction(()=>window.__livingQA.angle===25,null,{timeout:5000});
      await forge.tap();
      assert.equal(await frame.locator("#entry-title").textContent(),"Forge");
      assert.equal(forgeReads,0,"one touch must inspect without opening Forge");
      const forgeCenter=await forge.boundingBox();
      const fx=Math.round(forgeCenter.x+forgeCenter.width/2),fy=Math.round(forgeCenter.y+forgeCenter.height/2);
      await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:fx,y:fy}]});
      await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:fx+21,y:fy}]});
      await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      assert.equal(await page.locator("#mapBack").isVisible(),true,"drag beginning on a POI must never open it");
      assert.equal(forgeReads,0);
      await frame.locator("#reset").tap();
      await subframe.waitForFunction(()=>window.__livingQA.angle===25&&window.__livingQA.zoom===1,null,{timeout:5000});
      const zoomBefore=await regionCanvas.evaluate(()=>window.__livingQA.zoom);
      await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{id:1,x:x-20,y},{id:2,x:x+20,y}]});
      await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{id:1,x:x-32,y},{id:2,x:x+32,y}]});
      await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{id:1,x:x-52,y},{id:2,x:x+52,y}]});
      await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await subframe.waitForFunction(before=>window.__livingQA.zoom>before,zoomBefore,{timeout:3500});
      assert.equal(forgeReads,0,"pinch must never route to a POI");
      await frame.locator("#reset").tap();
      await subframe.waitForFunction(()=>window.__livingQA.angle===25&&window.__livingQA.zoom===1,null,{timeout:5000});
      await forge.tap();
      await page.waitForTimeout(440); // must expire, not become a delayed open
      await forge.tap();
      assert.equal(await page.locator("#mapBack").isVisible(),true,"a late second tap only inspects");
      if(evidence)await page.screenshot({path:evidence+"/map-v3-immersive-inspect-390.png"});
      await page.waitForTimeout(460);
      const rush=await forge.boundingBox();
      const pin={x:Math.round(rush.x+rush.width/2),y:Math.round(rush.y+rush.height/2)};
      for(let i=0;i<2;i++){
       await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[pin]});
       await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      }
      await page.locator("#ahForgeBack").waitFor();
      assert.equal(await page.locator("#mapBack").isHidden(),true,"only a rapid repeat on the same POI enters Forge");
    } finally {await cdp.detach();}
     console.log("PASS real CDP rotate + pinch, POI drag and late tap protected, native Forge opens on double tap at 390px");
     continue;
    }
    const forge=frame.locator("#pins [data-id='vault_forge']");
    await forge.press("Enter");
    await forge.press("Enter");
    assert.equal(await page.locator("#mapBack").isVisible(),true,"keyboard repeats do not trigger double-touch entry");
    await frame.locator("#enter-place").press("Enter");
    await page.locator("#ahForgeBack").waitFor();
    assert.equal(await page.locator("#mapBack").isHidden(),true);
    await page.getByRole("button",{name:"Close forge"}).tap();
    await page.locator("#ahForgeBack").waitFor({state:"hidden"});
    await open();
    await frameElement.waitFor({state:"visible",timeout:15000});
    // Return reopens the same region for the same account.
    await frame.locator("#canvas-host canvas").waitFor();
    await frame.locator("#loading").waitFor({state:"hidden"});
    await frame.locator("#world").tap();
    for(const id of ["locked_horizons","iron_march","blackglass_reach"]){
     await selectRegion(id);
     if(id==="locked_horizons")assert.equal(await frame.locator("#place-list > button").count(),0);
     if(id!=="blackglass_reach")await frame.locator("#world").tap();
    }
    const locked=frame.locator("#pins [data-id='dead_relay_exchange']");
    // Native projection provides the lock when server-backed state is known.
    if(spec.safe){
     await frame.locator("#pins [data-id='dead_relay_exchange'][data-access='locked']").waitFor();
     await locked.tap();
     await locked.tap();
     assert.equal(await frame.locator("#enter-place").textContent(),"View sectors");
     assert.match(await frame.locator("#entry-status").textContent(),/Check Relay Fringe/);
     assert.equal(await page.locator("#mapBack").isVisible(),true);
     console.log("PASS native relay progression stays locked after double-tap");
    }
    if(spec.safe)await frame.getByRole("button",{name:"View World Exploration sectors",exact:true}).tap();
    else await tapPoi("world_exploration");
    await native.locator(".map-native-exploration").waitFor();
    assert.equal(await native.locator(".map-v2-campaign-dock").count(),0);
    assert.equal(await frameElement.count(),1,"Exploration retains original renderer");
    assert.equal(await frameElement.isHidden(),true);
    await page.evaluate(()=>window.__mapQaTelegramBack());
    await frameElement.waitFor({state:"visible",timeout:15000});
   }
   if(spec.width===430){
    assert.equal(await frame.locator("#world-a").isVisible(),false);
    console.log("PASS public V2 launcher absent (explicit URL and failure fallback remain)");
   }
   console.log("PASS default V3",JSON.stringify({width:spec.width,worldMs,regionMs,assets,forgeReads}));
  } finally { releaseHost();releaseState();await page.close(); }
 }
} finally {await browser?.close();await server.close();}
