import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
const markup=`<html><main style="max-width:100%;overflow-wrap:anywhere"><details id="frontier-intel" open><div><select id="intel-profile"></select></div><div></div><p id="intel-summary"></p><p id="intel-mode"></p><div id="intel-body"></div></details></main><script type="module">
import {makeIntel} from '/world-map-v3/24v-rc1/js/frontier-intel.js?v=legacy-v1';
import {parseFront} from '/world-map-v3/24v-rc1/js/shattered-front.js?v=5';
import {projectFrontier} from '/world-map-v3/24v-rc1/js/progression.js?v=legacy-v1';
const module=makeIntel(()=>{}, {inspectSector:async()=>true});
window.applyLegacy=(raw)=>module.acceptGameView({...projectFrontier(),shatteredFront:parseFront(raw)});
</script></html>`;
const s=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{name:'legacy-intel-fixture',configureServer(v){v.middlewares.use((r,res,next)=>{if(!r.url.startsWith('/__legacy_intel'))return next();res.setHeader('Content-Type','text/html');res.end(markup);});}}]});await s.listen();
const origin='http://127.0.0.1:'+s.httpServer.address().port;
const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
const ids=['signal_recovery','defense_line','recon_outpost','supply_approach'],ms=['field-relay-recovery','field-relay-hold','field-relay-intercept','field-rearguard'],tick=Math.floor(Date.now()/172800000);
const raw={schema:'shattered-front.v1',available:true,dominantFaction:null,nextResolutionAt:(tick+1)*172800,syncPending:false,sectors:ids.map((sector,i)=>({sector,missionId:ms[i],state:'neutral',owner:null,influence:{},fieldRotationAvailable:i<2,personalObjectiveComplete:i===2}))};
const legacy={schema:'faction-legacy.v1',available:true,firstWindow:tick,sealedThrough:tick-1,pending:false,myFootprint:{id:'shattered-personal.v1/'+'a'.repeat(64),schema:'shattered-personal.v1',sector:'recon_outpost',settledAt:tick*172800+1,recordedFaction:'rogue_byte',personalObjectiveComplete:true,factionContributionRecorded:true,contributionWindow:tick},chronicle:[]};
try{for(const width of [320,390,430]){
 const page=await b.newPage({viewport:{width,height:700},isMobile:true,hasTouch:true});
 await page.goto(origin+'/__legacy_intel?embedded=1');
 await page.waitForFunction(()=>typeof window.applyLegacy==='function');
 await page.evaluate(raw=>window.applyLegacy(raw),raw);
 assert.equal(await page.getByText('MY FOOTPRINT · LAST CONFIRMED OPERATION',{exact:true}).isVisible(),false);
 await page.evaluate(raw=>window.applyLegacy(raw),{...raw,legacy});
 await page.getByText(/Your qualifying faction contribution was recorded for Rogue Byte/).waitFor();
 assert.equal(await page.locator('body').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
 await page.evaluate(raw=>window.applyLegacy(raw),{...raw,legacy:{...legacy,myFootprint:{...legacy.myFootprint,factionContributionRecorded:false,contributionWindow:null}}});
 await page.getByText(/No faction contribution was recorded for this operation/).waitFor();
 await page.evaluate(raw=>window.applyLegacy(raw),{...raw,legacy:{...legacy,myFootprint:null}});
 await page.getByText('MY FOOTPRINT · LAST CONFIRMED OPERATION',{exact:true}).waitFor({state:'hidden'});
 assert.equal(await page.getByRole('button',{name:'Inspect Recon Outpost',exact:true}).isVisible(),true);
 await page.evaluate(raw=>window.applyLegacy(raw),{...raw,legacy:{...legacy,available:false}});
 assert.equal(await page.getByText(/^Your qualifying faction contribution/).isVisible(),false);
 console.log('PASS World Intel real module DOM fixture',width,'BE61, vote/no vote, account-private receipt, unavailable fallback');await page.close();
}}finally{await b.close();await s.close();}
