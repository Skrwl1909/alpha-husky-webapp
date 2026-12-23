/** Real React results and host bridge, isolated fixture HTTP; NOT production/S26. */
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import vm from 'node:vm';
import {createServer} from 'vite';
import {chromium} from 'playwright';
const source=readFileSync('tools/verify_tactical_purpose_return_browser.mjs','utf8');
const scope={};vm.runInNewContext(source.slice(source.indexOf('const entry='),source.indexOf('\nconst server='))+';globalThis.entry=entry',scope);
const before=process.env.IMPACT_BEFORE==='1';
const out=process.env.IMPACT_OUT||'artifacts/frontier-impact';mkdirSync(out,{recursive:true});
const entry=scope.entry.replace('window.fixture={store};createRoot(document.getElementById(\'mount\')).render(React.createElement(TacticalApp));','')+`
import {setHost} from '/tactical-ops-src/host/bridge.ts';
const scenario=params.get('scenario')||'recorded';const f=params.get('faction')||'rogue_byte';
const mission=params.get('mission')||'field-relay-recovery';const idsByMission={'field-relay-recovery':'signal_recovery','field-relay-hold':'defense_line','field-relay-intercept':'recon_outpost','field-rearguard':'supply_approach'};
const sector=idsByMission[mission],tick=Math.floor(Date.now()/172800000),now=Math.floor(Date.now()/1000),r={...store.getState().fieldResult,missionId:mission,recordedAt:now};
let privateScope=['A'];window.AHPlayerIdentity={privateScope:()=>privateScope,samePrivateScope:s=>s===privateScope,resolve:()=>null};
window.fixture={store,calls:[],switchAccount:()=>{privateScope=['B'];window.dispatchEvent(new Event('ah:profile-updated'));}};
setHost({openWorldImpact:s=>fixture.calls.push(['map',s])});
let op={schema:'shattered-operation-impact.v1',runId:r.runId,missionId:mission,sector,personalObjectiveComplete:true,recordedFaction:f,contributionStatus:'recorded',reason:null,window:tick};
if(['limit','zero','defeat','expired','unbound','ineligible','practice'].includes(scenario)){
 const reason={limit:'window_limit_used',zero:'window_limit_used',defeat:'defeat',expired:'settled_after_window',unbound:'faction_unbound_or_changed',ineligible:'not_eligible',practice:'practice'}[scenario];
 Object.assign(op,{contributionStatus:'not_recorded',reason});if(scenario==='defeat'){r.victory=false;op.personalObjectiveComplete=null;}
 if(scenario==='unbound')op.recordedFaction=null;
 if(scenario==='expired')op.window=tick-1;
}
if(scenario==='pending')Object.assign(op,{contributionStatus:'pending',reason:null,personalObjectiveComplete:null});
if(scenario==='unknown')Object.assign(op,{contributionStatus:'unknown',personalObjectiveComplete:null,reason:null});
if(scenario==='mismatch')op.runId='other-run';
if(scenario==='unbound')op.recordedFaction=null;
const shared={schema:'shattered-front.v1',available:true,syncPending:false,nextResolutionAt:(tick+1)*172800,sectors:[{sector,influence:scenario==='zero'?{}:{[f]:scenario==='threshold'?2:1}}],operationImpact:op};
if(scenario.startsWith('legacy')){delete shared.operationImpact;const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(scenario==='legacy-wrong'?'other':r.runId))),b=>b.toString(16).padStart(2,'0')).join('');shared.legacy={schema:'faction-legacy.v1',available:true,myFootprint:{schema:'shattered-personal.v1',id:'shattered-personal.v1/'+hash,sector,settledAt:now,personalObjectiveComplete:true,recordedFaction:f,factionContributionRecorded:true,contributionWindow:tick}};}
window.apiPost=async(path,body)=>{fixture.calls.push([path,body]);if(path!=='/webapp/tactical-foundation/shattered-front')throw Error('unexpected read');if(scenario==='offline')throw Error('offline');if(scenario==='switch')await new Promise(r=>setTimeout(r,800));return shared;};
const ss=store.getState();store.setState({selectedMissionId:mission,fieldResult:scenario==='unsettled'?null:r,progressionCommitPending:scenario==='unsettled',battle:{...ss.battle,results:{...ss.battle.results,victory:r.victory}}});
createRoot(document.getElementById('mount')).render(React.createElement(TacticalApp));
`;
const resolved=before?entry.replaceAll('/tactical-ops-src/','/artifacts/baseline/tactical-ops-src/'):entry;
const server=await createServer({configFile:false,cacheDir:'/tmp/vite-impact-results',server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{name:'fixture',configureServer(s){s.middlewares.use((req,res,next)=>{if(!req.url?.startsWith('/impact-fixture'))return next();res.setHeader('Content-Type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#020b14}#qa{position:fixed;z-index:99999;color:#fff;background:#000;font:9px monospace;pointer-events:none}</style><div id="qa">LOCAL QA · FIXTURE · NO LIVE PLAYER</div><div id="tacticalOpsRoot" data-open="1"><div id="mount" style="height:100%"></div></div><script type="module" src="/@impact"></script>');});},resolveId(id){if(id==='/@impact')return '\0impact';},load(id){if(id==='\0impact')return resolved;}}]});
await server.listen();const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const cases=[];
try{
 const widths=before?[[390,844]]:[[320,568],[390,844],[430,932],[1280,900]];
 for(const [width,height] of widths){const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.stack)});p.on('console',m=>{if(m.type()==='error')console.error('CONSOLE',m.text().slice(0,250))});
 await p.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 const scenarios=before?['recorded']:['recorded','threshold','limit','zero','defeat','expired','unbound','ineligible','practice','pending','unknown','mismatch','legacy','legacy-wrong','offline','switch','unsettled'];
 for(const [i,scenario] of scenarios.entries()){
 const mission=['field-relay-recovery','field-relay-hold','field-relay-intercept','field-rearguard'][i%4];const faction=['rogue_byte','inner_howl','echo_wardens','pack_burners'][i%4];
 await p.goto('http://127.0.0.1:'+server.httpServer.address().port+'/impact-fixture?mode=results&scenario='+scenario+'&mission='+mission+'&faction='+faction);
 const panel=p.locator('.t-field-results');await panel.waitFor({timeout:15000});
 const impact=p.getByRole('region',{name:'Shattered Front impact'});
 if(before||scenario==='unsettled'){assert.equal(await impact.count(),0);if(before)await p.screenshot({path:out+'/before-390.png'});continue;}
 if(scenario==='switch'){await impact.waitFor();await p.evaluate(()=>fixture.switchAccount());}
 const status={recorded:'recorded',threshold:'recorded',limit:'not_recorded',zero:'not_recorded',defeat:'not_recorded',expired:'not_recorded',unbound:'not_recorded',ineligible:'not_recorded',practice:'not_recorded',pending:'pending',unknown:'unknown',mismatch:'unknown',legacy:'recorded','legacy-wrong':'unknown',offline:'unknown',switch:'unknown'}[scenario];
 await p.waitForFunction(s=>document.querySelector('.t-fr-world-impact')?.dataset.contribution===s,status);
 if(status==='recorded')assert.match(await impact.innerText(),/contribution recorded/);
 else assert.doesNotMatch(await impact.innerText(),/contribution recorded for that conflict window/);
 if(scenario==='threshold')assert.match(await impact.innerText(),/Threshold reached. Control is decided at resolution/);
 if(scenario==='zero'){assert.match(await impact.innerText(),/0\/2/);assert.match(await impact.innerText(),/No influence recorded here/);}
 if(scenario==='limit')assert.match(await impact.innerText(),/one faction contribution for this window was already recorded/);
 if(scenario==='switch'){await p.waitForTimeout(900);assert.equal(await impact.getAttribute('data-contribution'),'unknown');}
 assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await impact.scrollIntoViewIfNeeded();
 if(width===390&&['recorded','threshold','limit','unknown'].includes(scenario))await p.screenshot({path:out+'/after-'+scenario+'-390.png'});
 if(scenario==='recorded'){await impact.getByRole('button',{name:'VIEW WORLD IMPACT'}).click();assert.deepEqual(await p.evaluate(()=>fixture.calls.at(-1)),['map','signal_recovery']);}
 if(scenario==='offline'){await impact.getByRole('button',{name:'CHECK IMPACT AGAIN'}).click();await p.waitForFunction(()=>fixture.calls.length===2);}
 cases.push({width,scenario,status,mission,faction});console.log('PASS',width,scenario,status);
 }assert.deepEqual(errors,[]);await p.close();}
}finally{await b.close();await server.close();writeFileSync(out+(before?'/before.json':'/qa.json'),JSON.stringify(cases,null,2));}
