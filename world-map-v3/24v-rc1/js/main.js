const embedded=new URLSearchParams(location.search).get('embedded')==='1';
let hostAPI=null;try{if(embedded)hostAPI=window.frameElement?.frontierHost||null}catch{}
import {atlasRenderer} from './atlas.js?v=hybrid-front-v1-native-overlay-architecture2-light2-presence1-closure1-strategy1';
import {NATIVE_WORLD_FLAGS,normalizeRegionKey,resolveNativeRegionFlags,isNativeRegionEnabled,loadRegionNativeData,createNativeWorldInteraction} from './native-world-interaction.js?v=native-world-targeted-v3-active1-architecture2-light2-presence1-closure1';
import {timedFetch} from './resource.js';
import {makeIntel,statusText,styleLocation} from './frontier-intel.js?v=hybrid-front-v1-closure1';
import {projectFrontier} from './progression.js?v=hybrid-front-v1';
import {projectWorldIntel,personalConsequence} from './world-intel.mjs?v=hybrid-front-v1';

const R=[
 {id:'citadel',name:'Citadel',code:'CTL',description:'Command, treasury and Pack infrastructure.',count:'7 landmarks',short:'CITADEL',pins:{alpha_network_hq:'HQ',alpha_den:'DEN',vault_forge:'FORGE',howl_treasury:'TREASURY',chain_gate:'GATE',abandoned_wallets:'WALLETS',testnet_wastes_dojo:'DOJO'}},
 {id:'blackglass_reach',name:'Blackglass Reach',code:'BGR',description:'Fractured contracts, archive signals and campaign routes.',count:'3 landmarks · campaign route',short:'BLACKGLASS',pins:{broken_contracts:'CONTRACTS',burned_archive:'ARCHIVE',dead_relay_exchange:'RELAY-7',world_exploration:'EXPLORE'}},
 {id:'iron_march',name:'Iron March',code:'IRM',description:'Frontline pressure, siege and high-risk operations.',count:'5 landmarks',short:'IRON MARCH',pins:{edge_of_chain:'CHAIN EDGE',phantom_nodes:'PHANTOM',blood_moon_tower:'BLOOD MOON',moon_lab:'MOON LAB',oracle_void_doorway:'ORACLE'}},
 {id:'locked_horizons',name:'Locked Horizons',code:'LKH',description:'Uncharted regions beyond the active network.',count:'Uncharted · no active locations',short:'HORIZONS',pins:{}}
];
const $=id=>document.getElementById(id),mk=(tag,cls,txt)=>{let e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e};
const lo=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
function setIntelOpen(open){
 const drawer=$('frontier-intel');
 drawer.open=open;
 $('open-frontier-intel').setAttribute('aria-expanded',String(drawer.open));
}

const base=id=>new URL('../assets/'+id+'/',import.meta.url);
const citadelContext=embedded&&new URLSearchParams(location.search).get('citadel')!=='baseline';
const citadelContextBase=base('citadel-continuous-v1');
// Exact matched projection prevents mixed packs during a rolling deploy.
const unifiedContext=Object.freeze({
 blackglass_reach:['blackglass-continuous-v1','32ca4cf14f85ad8cb1dfd0a6ab788382b53d6e43cf52d8c9f5a29aacb32ca0eb'],
 iron_march:['iron-march-continuous-v1','daa23fe0d12f68d3b0dfe7f5939fac69f2fff2af26c886d8bfe13d6df250d764'],
 locked_horizons:['locked-horizons-continuous-v1','653fadf7832de97eb499681d35cea991da16ace61efbf2e77603f93b94f65b2e'],
});
const citadelProjectionSha='3ea1f6d5b428f60545f0936a88132df4577b4006b301aff7d9e3049d890ab63e';
const livingTerrain=base('shattered-front-terrain-v1');
const continuousWorld=base('shared-world-continuity-v2');
const continuityDigests={"citadel":"af0423f1f5175bc98c2e39bc149484c761e7d2116e8bc555e6651a78f7c6cbc8","blackglass_reach":"aac25f0903bda1fc3a92c72110b66c6a88d55e185fda00c87d3fa25ba635605a","iron_march":"891f217f779546a400a102a292f929c1064f6efe9ee810ca5435ec0acdafdf57","locked_horizons":"717aa8409cd68ed9ab697e587b88f9a54290c641d8644a69d95fe2e8764fd3dd"};
const continuityLoads=new Map();
function loadContinuousViews(id){
 if(!continuityLoads.has(id)){
  const load=loadContextViews([continuousWorld,continuityDigests[id]],id+'.json',5500).catch(error=>{
   continuityLoads.delete(id);throw error;
  });
  continuityLoads.set(id,load);
 }
 return continuityLoads.get(id);
}
function connectedFrames(frames,id,scene,expanding){
 if(!Array.isArray(frames)||frames.length!==24)throw Error('Continuous orbit incomplete');
 return frames.map((f,i)=>{
  const data=id==='locked_horizons'&&!expanding?{...f,pins:{},visiblePins:{},beacons:[],visibleBeacons:[],routes:[],visibleRoutes:[],smokes:[],visibleSmokes:[],effects:[],visibleEffects:[],territory:null}:f;
  const valid=(f.angle===(25+i*15)%360&&Array.isArray(f.size)&&Array.isArray(data?.center)&&
    Array.isArray(data.safeBounds)&&data.safeBounds.length===4&&data.safeBounds.every(n=>Number.isFinite(n)&&n>=0&&n<=1)&&data.relativeWidth>1&&data.projectionWidth>0&&Object.keys(scene.landmarks).every(key=>Array.isArray(data.pins?.[key]))&&
    ['routes','beacons','smokes','effects'].every(k=>scene[k]?.length===data?.[k]?.length));
  if(!valid)throw Error('Continuous projection does not match regional geometry');
  return {file:f.file,nightFile:f.nightFile,angle:f.angle,size:f.size,...data};
 });
}

const livingPack=[livingTerrain,'f2ba520e5478ac1ccd0a274529d939d9a96c81f60e95b46213a4ef9373524288'];
const contextFor=id=>id==='locked_horizons'&&frontView?livingPack:!embedded?null:id==='citadel'?(citadelContext?[citadelContextBase,citadelProjectionSha]:null):
 (Object.hasOwn(unifiedContext,id)?[base(unifiedContext[id][0]),unifiedContext[id][1]]:null);
async function loadContextViews([pack,expected],file='views.json',timeout=3000){
 if(!globalThis.crypto?.subtle)throw Error('Regional projection provenance unavailable');
 const source=await timedFetch(new URL(file,pack),timeout);
 const bytes=await source.arrayBuffer();
 const digest=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes));
 const sha=Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('');
 if(sha!==expected)throw Error('Regional context projection mismatch');
 return JSON.parse(new TextDecoder().decode(bytes));
}

let refs={};try{refs=await timedFetch(new URL('../images/landmarks.json',import.meta.url)).then(x=>x.json())}catch{}
let pinProjectionKey='',r=null,engine=null,meta=null,gen=0,frame=0,canvas=null,observer=null,metrics={},current={},target={},last=0,first=0,phase=embedded?'utc':'auto',cine=false,showPins=true,focus=null,isOriginal=false,ready=false,fit=1,w=0,h=0,prevCine=0,lastInteraction=performance.now(),pinNodes=[],pointers=new Map(),pinch=null,measuredEngine=null;
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const lite=embedded&&[parent.document.documentElement,parent.document.body].some(el=>el?.classList.contains('ah-perf-lite'));
const cards=$('cards'),nav=$('region-nav');
const worldClock=performance.now(),worldPlate=$('world-plate'),worldLabels=$('world-labels'),worldSectors=$('world-sectors');
let worldData=null,worldV2=null,worldArtFailed=false,worldOriginal=false,opening=false,openingTimer=0,lastRegion=null,worldTimer=0,worldFocus=null;
const worldNames={citadel:'PACK STRONGHOLD',blackglass_reach:'FRACTURED NETWORK',iron_march:'FRONTLINE',locked_horizons:'UNCHARTED'};
const worldButtons=new Map(),worldPolys=new Map();
let intelView=projectFrontier(),intelProfile='neutral',frontView=null,frontStatus='pending',pendingFront=null;
const TAP_MS=380, TAP_TRAVEL=12;
let inspectTap=null,lastTouch=null,blockedClick=false;
let selectionEpoch=0,identifyPlaces=false;
function setIdentify(value){identifyPlaces=!!value;const b=$('identify-places');b.setAttribute('aria-pressed',String(identifyPlaces));b.textContent=isFront()?(identifyPlaces?'Tap a sector · Hide names':'Tap sectors · Show names'):(identifyPlaces?'Tap a building · Hide names':'Tap lit buildings · Show names');}
function syncIdentify(){const active=embedded&&!!nativeInteraction&&!isOriginal;$('identify-places').hidden=!active;$('hint').hidden=active;if(!active)setIdentify(false);else setIdentify(identifyPlaces);}

const isFront=()=>r?.id==='locked_horizons'&&territoryGeometry();
const territoryGeometry=()=>!!meta?.territory;
const frontSector=id=>frontView?.list.find(s=>s.id===id);
const pinsFor=()=>r?.id==='locked_horizons'&&territoryGeometry()?territoryPins:r?.pins??{};
const blockEntry=id=>isFront()?conflictWindow(frontView).state!=='open'||frontSector(id)?.active!==true:['sealed','locked'].includes(intelView.locations[id]?.access);
function clearInspectTap(){inspectTap=null}
function activatePin(id,sequence){
 const now=performance.now();
 if(sequence&&inspectTap?.id===id&&focus===id&&now-inspectTap.time<=TAP_MS&&!blockEntry(id)&&!(id==='dead_relay_exchange'&&intelView.locations[id]?.access==='unknown')){
  clearInspectTap();void openPlace();return
 }
 inspectTap=sequence?{id,time:now}:null;
 choose(id);
}
function inspectPin(event,id){
 // Native pointer gestures are owned by the stage dispatcher, not a second
 // synthesized button click. Keyboard/assistive activation still selects.
 if(nativeInteraction||(architectureOnly()&&isFront())){if(event.detail===0)choose(id);return}
 if(!embedded){choose(id);return}
 // Touch is completed on pointerup, independent of WebView synthetic click
 // timing. Keep click for mouse and keyboard, and ignore the touch duplicate.
 if(event.detail!==0&&(blockedClick||event.pointerType==='touch'||lastTouch?.id===id&&performance.now()-lastTouch.time<650))return;
 activatePin(id,event.detail!==0)
}
// Labels are anchored near the approach below each district, leaving signatures visible.
const labelOffsets={citadel:[-.035,.18],blackglass_reach:[-.015,.12],iron_march:[-.005,.13],locked_horizons:[.00,.18]};
const expandedLabelOffsets={...labelOffsets,blackglass_reach:[-.045,.13]};
const livingLabelOffsets={citadel:[-.06,.17],blackglass_reach:[.02,.13],iron_march:[-.04,.13],locked_horizons:[.06,.16]};
R.forEach(item=>{
 const entry=mk('button','region-entry'+(item.id==='locked_horizons'?' locked':''));entry.dataset.region=item.id;entry.setAttribute('aria-label','Open '+item.name+' from directory');const copy=mk('div','entry-copy');copy.append(mk('b','',item.name),mk('small','',item.count),mk('small','intel-status'));entry.append(mk('span','entry-code',item.code),copy);entry.onclick=()=>enterRegion(item.id);cards.append(entry);
 const tab=mk('button','',item.name);tab.dataset.region=item.id;tab.onclick=()=>go(item.id);nav.append(tab);
 const label=mk('button','world-label'+(item.id==='locked_horizons'?' locked':''));label.dataset.region=item.id;label.setAttribute('aria-label','Explore '+item.name);label.append(mk('span','world-label-code',item.id==='locked_horizons'?'UNCHARTED':item.code),mk('span','world-label-name',item.name));label.onclick=()=>enterRegion(item.id);label.hidden=true;worldLabels.append(label);worldButtons.set(item.id,label);
 const poly=document.createElementNS('http://www.w3.org/2000/svg','polygon');poly.dataset.region=item.id;poly.classList.toggle('locked',item.id==='locked_horizons');poly.addEventListener('click',()=>enterRegion(item.id));worldSectors.append(poly);worldPolys.set(item.id,poly);
});
function refreshRegionIntel(){
 if(!r)return;
 if(isFront()){refreshTerritoryDetail();return;}
 $('front-cycle').hidden=true;$('front-native-status').hidden=true;$('front-legend').hidden=true;$('entry-territory-personal').hidden=true;
 for(const b of $('place-list').children){const node=intelView.locations[b.dataset.id];styleLocation(b,node);b.querySelector('small').textContent=intelProfile==='neutral'?'VIEW':statusText(node)}
 for(const {id,b} of pinNodes){const node=intelView.locations[id];styleLocation(b,node);b.setAttribute('aria-label','Inspect '+cardInfo(id).name+(intelProfile==='neutral'?'':' · '+statusText(node)));b.title=intelProfile==='neutral'?'':statusText(node)}
 const chip=$('region-intel-chip'),data=intelView.regions[r.id];
 chip.hidden=intelProfile==='neutral'||r.id==='locked_horizons';
 if(!chip.hidden){
  const comp=intelView.companion;
  const label=focus?cardInfo(focus).name+' · '+statusText(intelView.locations[focus]):r.id==='citadel'&&comp?'COMPANION · '+comp.name+(comp.level===null?'':' · LV '+comp.level):data.objective?'MAPPED OBJECTIVE'+(data.score>=60?' · '+data.label.toUpperCase():''):data.score>=0?data.label.toUpperCase():'STATUS UNAVAILABLE';
  chip.replaceChildren();if(!focus&&r.id==='citadel'&&comp?.portrait){const image=mk('img');image.src='images/companions/'+comp.portrait+'.webp';image.alt='';chip.append(image)}chip.append(mk('span','',label));
 }
 const focusIntel=focus?intelView.locations[focus]:null;
 $('focus-intel').textContent=focus?statusText(focusIntel):'';
 const entryIntel=$('entry-faction-intel');
 entryIntel.textContent=embedded&&focusIntel?.factionIntel||'';
 entryIntel.hidden=!entryIntel.textContent;
 $('focus-intel').hidden=!focus||intelProfile==='neutral';
 if(embedded&&focus){
  const relayHelp=focus==='dead_relay_exchange'&&['locked','unknown'].includes(intelView.locations[focus]?.access);
  $('enter-place').disabled=(blockEntry(focus)&&!relayHelp)||entryBusy;
  $('enter-place').textContent=focus==='world_exploration'||relayHelp?'View sectors':intelView.locations[focus]?.access==='requirements'?'View access':'Enter';
  $('enter-place').setAttribute('aria-label',relayHelp?'View World Exploration sectors':'Enter '+cardInfo(focus).name);
  const status=$('entry-status'), blocked=blockEntry(focus);
  if(!entryBusy&&(blocked||relayHelp)){
   status.dataset.accessNotice='true';
   status.textContent=focus==='dead_relay_exchange'
    ?'Check Relay Fringe in World Exploration for access requirements.'
    :intelView.locations[focus]?.access==='locked'?'Check regional access requirements.':'No playable activity is available here.';
  }else if(status.dataset.accessNotice){
   delete status.dataset.accessNotice;status.textContent='';
  }
 }
 engine?.setIntel(intelProfile==='neutral'?null:intelView);
}
function applyIntel(view,profile){
 intelView=view;intelProfile=profile;
 for(const item of R){
  const d=view.regions[item.id],tone=d.score>=60?d.tone:d.objective?'objective':d.tone;
  const label=worldButtons.get(item.id),entry=cards.querySelector('[data-region="'+item.id+'"]');
  const status=d.label==='Uncharted'?'Uncharted':d.objective?'Mapped objective'+(d.score>=60?' · '+d.label:''):d.label;
  for(const n of [label,entry])n.dataset.intelTone=tone;
  label.setAttribute('aria-label','Explore '+item.name+(profile==='neutral'?'':' · '+status));
  const info=entry.querySelector('.intel-status');info.hidden=profile==='neutral'||item.id==='locked_horizons';info.textContent=status;
  if(item.id==='citadel'&&view.companion&&!d.objective&&d.score<60)info.textContent='Companion · '+view.companion.name+(d.score>=0?' · '+d.label:'');
 }
 refreshRegionIntel();if(!r&&worldData)placeWorldLabels();
}
import {decorateFrontLabel,territoryPlaces,territoryPins,territoryStatus,territoryInfluence,factionAppearance,sectorPresentation,neutralMapTone,conflictWindow,parseFront} from './shattered-front.js?v=hybrid-front-v1';
const territoryCopy=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
let frontMinute=-1,frontWindowState='';
function paintFrontClock(){
 const view=frontView,clock=conflictWindow(view);
 const caption=$('front-cycle'),owner=factionAppearance(view?.faction);
 caption.hidden=false;
 caption.dataset.urgent=String(clock.urgent);
 const regional=!view?'Conflict state unavailable':owner?'Regional control: '+owner.name:'No regional control';
 territoryCopy($('front-clock-text'),clock.text);
 $('front-clock-text').title=clock.exact?'Resolution: '+clock.exact:'';
 territoryCopy($('front-region-status'),regional);
 const c=clock.state==='open'?view?.myContribution:null;
 territoryCopy($('front-quota'),c?.used?'✓ Contribution recorded':c?.used===false?'Vote slot unused':'Contribution unconfirmed');
 $('front-quota').title=c?.used?'Your qualifying contribution is already recorded for this window.':c?.used===false?'One contribution per 48-hour window. A faction and qualifying victory are required.':'Your remaining contribution is not confirmed.';
 const notice=$('front-native-status');
 territoryCopy(notice,clock.state==='elapsed'?'':view?.syncPending?'Syncing confirmed operations.':view?.stale?'Last confirmed view · waiting for connection.':'');
 notice.hidden=!notice.textContent;
 caption.dataset.windowState=clock.state;
 frontMinute=Math.floor(Date.now()/60000);pinProjectionKey='';syncEntryBounds();
 return clock.state;
}
function refreshTerritoryDetail(){
 const view=frontView;
 const windowState=paintFrontClock();
 frontWindowState=windowState;
 $('front-legend').hidden=!showPins;
 for(const {id,b} of pinNodes){
  const sector=frontSector(id), semantic=sectorPresentation(sector);
  b.dataset.sectorState=semantic.state;
  const active=windowState==='open'&&sector?.active===true;
  const detail='Inspect '+territoryPlaces[id].name+' · '+semantic.control+' · '+semantic.label+
   (sector?' · Window influence: '+territoryInfluence(sector)+' · '+(sector.personal?'Your PvE complete':'Your PvE incomplete'):'')+
   (active?' · In Field Ops rotation':'')+(windowState!=='open'?' · Last confirmed / unconfirmed window':'');
  b.setAttribute('aria-label',detail);b.title=detail;
  b.style.setProperty('--sector-color',semantic.tint||neutralMapTone);
  b.dataset.owner=sector?.owner||'';
  b.dataset.votes=String(semantic.votes.length);
  b.dataset.window=windowState;
  b.style.setProperty('--sector-owner',semantic.owner?.mapTone||neutralMapTone);
  const key=JSON.stringify([semantic,sector?.personal,active,windowState,identifyPlaces]);
  if(b.dataset.presentation!==key){
   b.dataset.presentation=key;
   const name=mk('b','pin-sector-name',identifyPlaces?territoryPlaces[id].name:territoryPins[id]);
   const header=mk('div','pin-sector-head');header.append(name);
   if(active){const arrow=mk('i','pin-rotation','›');arrow.title='In current Field Ops rotation';header.append(arrow);}
   if(sector?.personal){const check=mk('i','pin-personal','✓');check.title='Your PvE objective complete';header.append(check);}
   const wrap=mk('div','pin-sector-votes');
   const iconFor=appearance=>{const icon=mk('img');icon.src=appearance.sigil;icon.alt=appearance.name;return icon;};
   b.replaceChildren(header);
   if(semantic.owner){const own=mk('div','pin-owner');own.append(iconFor(semantic.owner),mk('b','','Held '+semantic.owner.short));b.append(own);}
   if(semantic.state==='contested')b.append(mk('div','pin-sector-state',semantic.votes.length>1?semantic.votes.length+'-way conflict':'Contested'));
   else if(semantic.state==='threshold')b.append(mk('div','pin-sector-state','Awaiting'));
   else if(semantic.state==='neutral'||semantic.state==='unknown')b.append(mk('div','pin-sector-state',semantic.label));
   for(const vote of [...semantic.votes].sort((a,b)=>a.short.localeCompare(b.short))){
    const token=mk('div','pin-vote');token.title=vote.name+' '+vote.count+'/2';
    token.style.setProperty('--vote-color',vote.mapTone);
    const row=mk('div','pin-vote-row');
    row.append(iconFor(vote),mk('b','pin-vote-short',vote.short),mk('b','pin-vote-count',vote.count+'/2'));
    const pips=mk('div','pin-vote-pips');pips.setAttribute('aria-hidden','true');
    for(let i=1;i<=2;i++)pips.append(mk('i',i<=vote.count?'filled':''));
    token.append(row,pips);wrap.append(token);
   }
   if(semantic.votes.length)b.append(wrap);
   const item=pinNodes.find(n=>n.id===id);if(item){item.wide=b.offsetWidth||88;item.tall=b.offsetHeight||44;}
   pinProjectionKey='';
  }
 }
 for(const b of $('place-list').children){const s=frontSector(b.dataset.id),p=sectorPresentation(s);b.querySelector('small').textContent=p.control+(s?.influence.length?' · '+p.label+' · '+territoryInfluence(s):'');}
 $('region-intel-chip').hidden=true;
 if(focus){
  const sector=frontSector(focus);
  const personal=sector?(sector.personal?'Your PvE objective: completed':'Your PvE objective: not yet completed'):'Your PvE objective: unavailable';
  const pressure=Number.isInteger(view?.personalPvePressure)?' · Field Ops pressure '+view.personalPvePressure+'/3':'';
  const presentation=sectorPresentation(sector);
  territoryCopy($('entry-faction-intel'),territoryStatus(sector)+(sector?' · Window influence: '+territoryInfluence(sector)+(presentation.state==='threshold'?' · Threshold reached — not yet resolved':presentation.state==='building'?' · Building influence':sector.owner&&presentation.state==='contested'?' · Current window contested':''):''));
  const summary=$('entry-summary');
  const control=presentation.owner?'Held: '+presentation.owner.name:sector?'No control':'Unconfirmed';
  const state=presentation.state==='controlled'?'':presentation.state==='threshold'?'Threshold · awaiting resolution':presentation.label;
  const heading=[control,state].filter(Boolean).join(' · ');
  const influence=presentation.votes.map(v=>(presentation.votes.length===1?v.name:v.short)+' '+v.count+'/2').join(' · ');
  territoryCopy(summary,heading+(influence?'\n'+influence:''));
  summary.title=territoryStatus(sector)+(sector?' · Window influence: '+territoryInfluence(sector):'');
  syncEntryDisclosure();
  territoryCopy($('entry-description'),territoryPlaces[focus].description);
  const receipt=personalConsequence(projectWorldIntel(intelView));
  territoryCopy($('entry-territory-personal'),personal+pressure+
    (receipt?.id===focus?' · '+receipt.own+'. '+receipt.note:''));

  $('entry-territory-personal').hidden=false;
  const action=$('enter-place');
  action.disabled=entryBusy||blockEntry(focus);
  territoryCopy(action,'Review Operation');
  action.setAttribute('aria-label','Review Operation for '+territoryPlaces[focus].name);
  if(!entryBusy&&$('entry-status').dataset.actionError!=='true')territoryCopy($('entry-status'),!sector?'Operation availability unconfirmed.':
   windowState==='elapsed'?'Waiting for confirmed window resolution.':view.syncPending?'Synchronizing confirmed operations…':windowState!=='open'?'Availability not confirmed.':sector.active?'':'Not in the current Field Ops rotation.');
 }
 engine?.setTerritory(view?.list.map(s=>{const p=sectorPresentation(s);return {id:s.id,state:p.state,ownerColor:p.owner?.mapTone||null,ownerTint:p.owner?.mapTint||null,windowColor:p.votes.length===1?p.votes[0].mapTone:null,windowTint:p.votes.length===1?p.votes[0].mapTint:null,votes:p.votes.length,ownerId:s.owner,participants:p.votes.map(v=>({id:v.id,color:v.mapTone,count:v.count})),confirmed:windowState==='open'};})||[]);
}

async function inspectFrontierIntelSector(id){
 if(!hostAPI||!frontView?.list.some(sector=>sector.id===id)||hostSuspended||entryBusy)return false;
 if(!isFront())await go('locked_horizons');
 if(!isFront()||!ready||!frontView?.list.some(sector=>sector.id===id))return false;
 setIntelOpen(false);
 choose(id);
 $('enter-place').focus({preventScroll:true});
 return true;
}
const intel=makeIntel(applyIntel,{reviewWarTable:hostAPI?.reviewWarTable,inspectSector:inspectFrontierIntelSector});
if(!embedded)window.__frontierIntelQA={select:profile=>intel.choose(profile),get view(){return intel.view},get profile(){return intel.profile}};
import {utcLight} from './lunar.mjs?v=1';
import {installSky} from './sky.js?v=world-excellence-v3-lunar';
let sky,skyTick=-Infinity,sharedLight=0;
function worldLight(now=performance.now()){
 const tick=now-skyTick>=500||now<skyTick;
 const utc=tick?Date.now():0;
 if(tick){skyTick=now;sharedLight=utcLight(utc)}
 const light=phase==='utc'?sharedLight:phase==='night'?1:phase==='day'?0:(.5-.5*Math.cos((now-worldClock)/1000*Math.PI/70))*.92;
 if(tick)sky?.update(phase,light,utc);
 return light;
}
let overviewFrontResolution=null;
function paintWorldLight(){if(Number.isSafeInteger(frontView?.resolution)&&frontView.resolution<=Date.now()/1000&&overviewFrontResolution!==frontView.resolution){overviewFrontResolution=frontView.resolution;decorateFrontLabel(worldButtons.get('locked_horizons'),cards.querySelector('[data-region="locked_horizons"]'),frontView);if(!r&&worldData)placeWorldLabels()}let light=worldLight();if(!worldOriginal)$('world-night').style.opacity=String(Math.round(light*32)/32);$('world-weather').textContent=worldOriginal?'ORIGINAL V2':light>.68?'NIGHT':light>.28?'TWILIGHT':'DAY'}
function worldAmbient(){if(r||document.hidden||worldTimer)return;paintWorldLight();worldTimer=setInterval(paintWorldLight,650)}
function stopWorldAmbient(){clearInterval(worldTimer);worldTimer=0}
function placeWorldLabels(){const f=worldOriginal?worldV2:worldData;if(!f)return;const w=worldPlate.clientWidth,h=worldPlate.clientHeight;
 const stage=worldPlate.closest('.world-stage'),expanded=['expanded','living'].includes(stage.dataset.frontierArt);
 const leftCrop=expanded?Math.max(0,(w-stage.clientWidth)/2):0;
 const topCrop=expanded?Math.max(0,(h-stage.clientHeight)/2):0;
 for(const item of R){
 const points=worldOriginal?f[item.id].polygon:f.sectors[item.id],pos=worldOriginal?f[item.id].label:f.pins[item.id];
 const poly=worldPolys.get(item.id);poly.setAttribute('points',points.map(p=>p.map(x=>Math.round(x*1000)).join(',')).join(' '));
 const label=worldButtons.get(item.id);label.hidden=false;
 const half=(label.offsetWidth||100)/2+5, hh=(label.offsetHeight||44)/2+7,delta=worldOriginal?[0,0]:(stage.dataset.frontierArt==='living'?livingLabelOffsets:expanded?expandedLabelOffsets:labelOffsets)[item.id];
 label.style.left=lo((pos[0]+delta[0])*w,leftCrop+half,w-leftCrop-half)+'px';label.style.top=lo(pos[1]*h+delta[1]*(expanded?w*1.023:h),topCrop+hh+17,h-topCrop-hh-17)+'px';label.classList.toggle('last',lastRegion===item.id);
 poly.classList.toggle('active',worldFocus===item.id);
 }}
function toggleWorldOriginal(value){worldOriginal=value;worldPlate.classList.toggle('original',value);$('world-a').setAttribute('aria-pressed',String(value));$('world-reference').hidden=!value;$('world-day').hidden=value;$('world-night').hidden=value;$('world-light').disabled=value;paintWorldLight();requestAnimationFrame(placeWorldLabels)}
function showWorldError(){if(embedded&&hostAPI){hostAPI.fallback();return}worldArtFailed=true;if(worldV2)toggleWorldOriginal(true);else $('world-loading').textContent='Map image unavailable. Use the region directory.'}
const worldFiles=Object.freeze({
 living:{manifest:'continent-views-v1.json',day:'continent-view-010-v1.webp',night:'continent-night-010-v1.webp'},
 previous:{manifest:'living-views.json',day:'living-view-010.webp',night:'living-night-010.webp'},
 baseline:{manifest:'views.json',day:'view-010.webp',night:'night-010.webp'},
 expanded:{manifest:'expanded-views.json',day:'expanded-view-010.webp',night:'expanded-night-010.webp'}
});
async function loadWorldArt(variant){
 const files=worldFiles[variant],root=base('world');
 const read=timedFetch(new URL(files.manifest,root)).then(x=>x.json());
 const day=$('world-day'),night=$('world-night');
 day.src=new URL(files.day,root);night.src=new URL(files.night,root);
 const [frames]=await Promise.all([read,day.decode(),night.decode()]);
 const f=frames[0],dims=f?.size;
 if(!Array.isArray(dims)||dims.length!==2||day.naturalWidth!==dims[0]||day.naturalHeight!==dims[1]
  ||night.naturalWidth!==dims[0]||night.naturalHeight!==dims[1]
  ||f.file!==files.day||f.nightFile!==files.night
  ||R.some(x=>!Array.isArray(f.sectors?.[x.id])||!Array.isArray(f.pins?.[x.id])))throw Error('Invalid world overview pair');
 return f;
}
async function initWorld(){
 $('world-loading').hidden=false;
 if(!embedded)$('world-reference').src=$('world-reference').dataset.src;
 const v2=embedded?Promise.resolve():timedFetch(new URL('../images/world-v2-geometry.json',import.meta.url)).then(x=>x.json()).then(x=>{worldV2=x;if(worldArtFailed)toggleWorldOriginal(true);else if(worldOriginal)placeWorldLabels()}).catch(()=>{});
 const preferExpanded=embedded&&new URLSearchParams(location.search).get('frontier')!=='baseline';
 let variant=preferExpanded?'living':'baseline';
 try{
  try{worldData=await loadWorldArt(variant)}catch(e){
   if(variant==='baseline')throw e;
   try{worldData=await loadWorldArt('previous')}catch{
    try{variant='expanded';worldData=await loadWorldArt(variant)}catch{variant='baseline';worldData=await loadWorldArt(variant)}
   }
  }
  worldPlate.style.setProperty('--art-ratio',worldData.size[0]+'/'+worldData.size[1]);
  worldPlate.style.setProperty('--art-height',String(worldData.size[1]/worldData.size[0]));
  worldPlate.closest('.world-stage').dataset.frontierArt=variant;
  $('world-loading').hidden=true;
  placeWorldLabels();
  worldAmbient();
 }catch{await v2;$('world-loading').hidden=!!worldV2;showWorldError()}
 const ro=new ResizeObserver(()=>{if(!r)placeWorldLabels()});ro.observe(worldPlate);
}
function usesContinuousWorld(id){return embedded&&qs.get('continuity')!=='baseline'&&(id!=='citadel'||citadelContext)}
function frontArrival(action){
 if(!embedded||!hostAPI||frontView)return true;
 const note=$('front-arrival');
 if(frontStatus==='unavailable'){
  note.textContent='Shattered Front is unavailable for this session.';
  pendingFront=null;return false;
 }
 pendingFront=action;note.textContent='Checking Shattered Front availability…';
 if(frontStatus==='error'){
  frontStatus='pending';
  void hostAPI.refreshFrontier?.();
 }
 return false;
}
function clearFrontArrival(){pendingFront=null;$('front-arrival').textContent='';}
function enterRegion(id){if(opening||r)return;
 if(id==='locked_horizons'&&!frontArrival(()=>enterRegion(id)))return;
 clearFrontArrival();
const item=R.find(x=>x.id===id);if(!item)return;opening=true;setIntelOpen(false);worldFocus=id;lastRegion=id;placeWorldLabels();
 const f=worldOriginal?worldV2:worldData,at=worldOriginal?f?.[id]?.label:f?.pins[id];worldPlate.style.transformOrigin=at?lo(at[0],.1,.9)*100+'% '+lo(at[1],.1,.9)*100+'%':'50% 50%';
 // The shared path never downloads legacy regional posters during descent.
 if(usesContinuousWorld(id))void loadContinuousViews(id).catch(()=>{});
 if(!reduced())worldPlate.classList.add('entering');
 openingTimer=setTimeout(()=>{opening=false;openingTimer=0;worldPlate.classList.remove('entering');worldFocus=null;go(id)},reduced()?0:285);
}
function setMode(value){
 phase=value;skyTick=-Infinity;
 $('light').textContent=phase==='auto'?'LIGHT':phase.toUpperCase();
 $('world-light').textContent=phase.toUpperCase();
 paintWorldLight();
}
function nextLight(){setMode(({auto:'day',day:'night',night:'utc',utc:'auto'})[phase])}
if(embedded){sky=installSky({setMode,embedded});setMode(phase)}
$('world-a').onclick=()=>embedded?hostAPI?.fallback():toggleWorldOriginal(!worldOriginal);$('world-light').onclick=nextLight;
const worldInitialization=initWorld();
function urlFor(id){const u=new URL(location.href);if(id)u.searchParams.set('region',id);else u.searchParams.delete('region');history.replaceState(null,'',u.pathname+u.search)}
let hostSuspended=false;
const nativeFlags=resolveNativeRegionFlags(location.search);
const architectureOnly=()=>!!r&&isNativeRegionEnabled(r.id, r.id==='locked_horizons'&&(isFront()||!!frontView),nativeFlags);
let nativeInteraction=null;
function suspend(){if(frame)cancelAnimationFrame(frame);frame=0;last=0}
function release(){setIdentify(false);$('identify-places').hidden=true;$('hint').hidden=false;clearInspectTap();lastTouch=null;blockedClick=false;$('entry-status').textContent='';$('enter-place').hidden=true;$('native-entry').hidden=true;suspend();$('stage').classList.remove('gesture');delete $('stage').dataset.firstPaint;$('stage').dataset.motionReady='false';$('stage').dataset.hqLoads='0';$('stage').dataset.interactivePaints='0';$('stage').dataset.skippedPaints='0';observer?.disconnect();observer=null;nativeInteraction=null;$('stage').classList.remove('native-hit-active','native-front-telemetry','strategic-front');engine?.dispose();engine=null;measuredEngine=null;canvas?.dispatchEvent(new Event('map:dispose'));canvas=null;meta=null;ready=false;pointers.clear();pinch=null;pinNodes=[];pinProjectionKey='';$('pins').replaceChildren();$('canvas-host').replaceChildren();focus=null;$('focus-note').hidden=true}
function markError(msg){if(embedded&&hostAPI){hostAPI.fallback();return}toggleOriginal(true);$('hint').textContent=msg}
function world(){gen++;clearTimeout(openingTimer);opening=false;openingTimer=0;worldPlate.classList.remove('entering');if(r)lastRegion=r.id;release();r=null;$('region').hidden=true;$('overview').hidden=false;$('region').querySelector('.panel').classList.remove('open');$('places').setAttribute('aria-expanded','false');urlFor(null);placeWorldLabels();worldAmbient()}
const POI_COPY={
 vault_forge:['Forge','Upgrade and reforge your gear.'],
 world_exploration:['World Exploration','Explore the frontier and follow campaign routes.'],
 moon_lab:['Moon Lab','Fight through the fortress one encounter at a time.'],
 dead_relay_exchange:['Dead Relay Exchange','Open Relay-7 to review the existing signals and contracts.'],
 edge_of_chain:['Edge of the Chain','Check the siege status and your faction’s options.'],
 phantom_nodes:['Phantom Nodes','Review frontline influence and current faction activity.'],
 blood_moon_tower:['Blood-Moon Tower','Check the current phase and the Tower’s available encounters.'],
 burned_archive:['Burned Archive','Inspect your faction’s archive signal and open its Campaign activity.'],
 testnet_wastes_dojo:['Training Dojo','Practice your attacks without costs or rewards.'],
 oracle_void_doorway:['Oracle’s Doorway','Review world signals and the current lunar focus.'],
 chain_gate:['Chain Gate','Compare expedition routes before starting an assignment.'],
 abandoned_wallets:['Recovery Terminal','Review access and the existing Recovery Wheel.'],
 alpha_den:['Alpha Den','Review Den projects, upgrades and companion training.'],
 howl_treasury:['HOWL Treasury','Visit the Pack’s public treasury.']
};
function cardInfo(id){
 const info=refs[id]||{name:id.replaceAll('_',' '),description:''},copy=embedded&&POI_COPY[id];
 return territoryPlaces[id]|| (copy?{...info,name:copy[0],description:copy[1]}:info)
}
function syncPinVisibility(){
 const native=architectureOnly(),strategic=isFront();
 $('stage').classList.toggle('strategic-front',strategic);
 $('pins').hidden=isOriginal||!showPins||(native&&!strategic);
 engine?.setStrategicPresentation?.(strategic&&showPins);
 $('label').hidden=native;
 $('label').setAttribute('aria-pressed',String(showPins&&(!native||strategic)));
 const toggle=$('place-pin-toggle');
 toggle.hidden=(native&&!strategic)||!embedded||!r||!Object.keys(pinsFor()).length;
 toggle.textContent=showPins?(strategic?'Hide sector signals':'Hide map pins'):(strategic?'Show sector signals':'Show map pins');
 if(strategic) for(const n of pinNodes){n.wide=n.b.offsetWidth||n.wide||80;n.tall=n.b.offsetHeight||n.tall||44;}
}
function buildPlaces(){syncPinVisibility();const list=$('place-list');list.replaceChildren();$('uncharted').hidden=r.id!=='locked_horizons'||isFront()||!!frontView;$('place-title').textContent=isFront()?'Strategic sectors':r.id==='locked_horizons'?'Beyond mapped network':'Points of interest';$('region-description').textContent=isFront()?'Choose a sector on the terrain or from the list.':r.id==='locked_horizons'&&frontView?'Live sector terrain unavailable. Return to the overview and retry.':r.description;
 for(let id of Object.keys(pinsFor())){const d=cardInfo(id),b=mk('button','place-row');b.dataset.id=id;b.setAttribute('aria-label','Inspect '+d.name);if(d.icon){let img=mk('img');img.src=d.icon;img.alt='';b.append(img)}else b.append(mk('span','glyph','◇'));b.append(mk('b','',d.name),mk('small','','VIEW'));b.onclick=()=>{clearInspectTap();choose(id);if(embedded)$('enter-place').focus()};list.append(b)}
 refreshRegionIntel();
}
function layout(){if(!engine)return;const stage=$('stage'),width=stage.clientWidth,height=stage.clientHeight;
 // ResizeObserver delivers an initial size after layout(); do not clear a
 // successfully drawn canvas again if the observed viewport did not change.
 if(!width||!height||(measuredEngine===engine&&w===width&&h===height))return;
 measuredEngine=engine;syncEntryBounds();const oldFit=fit;w=width;h=height;fit=Math.min(isFront()?1.15:1.02,h/w*1.01);engine.resize(w,h);last=0;pinProjectionKey='';for(let n of pinNodes){n.wide=n.b.offsetWidth||70;n.tall=n.b.offsetHeight||44;}if(target.zoom){target.zoom*=fit/oldFit;current.zoom*=fit/oldFit}else {target={yaw:25,pitch:meta.camera.pitch,zoom:fit,panX:0,panY:0,panZ:0};current={...target}}}
function syncEntryBounds(){
 if(!isFront()||$('native-entry').hidden)return;
 const head=document.querySelector('.region-head').getBoundingClientRect();
 const controls=document.querySelector('.controls').getBoundingClientRect();
 // The parent shell has already reserved its chrome; use actual rendered
 // edges, including Telegram-injected map insets, not screen height guesses.
 const available=Math.max(112,Math.floor(controls.top-head.bottom-12));
 const entry=$('native-entry'),value=available+'px';
 if(entry.style.getPropertyValue('--entry-available')!==value)entry.style.setProperty('--entry-available',value);
}
function syncEntryDisclosure(){
 const entry=$('native-entry'),sector=isFront();
 entry.dataset.sectorSheet=String(sector);
 $('close-entry').hidden=!embedded;
 $('expand-entry').hidden=!sector;
 const expanded=sector&&entry.dataset.expanded==='true';
 $('entry-summary').hidden=!sector||expanded;
 if(sector)$('entry-faction-intel').hidden=!expanded;
 entry.querySelector('.entry-copy').tabIndex=sector?0:-1;
 $('entry-details').hidden=sector&&!expanded;
 $('expand-entry').setAttribute('aria-expanded',String(expanded));
 $('expand-entry').textContent=expanded?'Less':'Details';
 syncEntryBounds();
}
function setEntryExpanded(value){
 const entry=$('native-entry');entry.dataset.expanded=String(value);syncEntryDisclosure();
 entry.querySelector('.entry-copy').scrollTop=0;
 pinProjectionKey='';
}
function dismissEntry(restoreFocus=false){
 const previous=focus;if(!previous)return;
 selectionEpoch++;clearInspectTap();focus=null;pinProjectionKey='';
 $('entry-status').textContent='';delete $('entry-status').dataset.actionError;
 $('native-entry').hidden=true;$('enter-place').hidden=true;$('focus-note').hidden=true;
 for(const item of $('place-list').children)item.removeAttribute('aria-current');
 setEntryExpanded(false);refreshRegionIntel();
 if(restoreFocus)pinNodes.find(n=>n.id===previous)?.b.focus({preventScroll:true});
}
function resetView(){setIdentify(false);selectionEpoch++;clearInspectTap();$('entry-status').textContent='';$('enter-place').hidden=true;$('native-entry').hidden=true;if(!meta)return;target={yaw:target.yaw??25,pitch:meta.camera.pitch,zoom:fit,panX:0,panY:0,panZ:0};focus=null;$('focus-note').hidden=true;for(let p of $('place-list').children)p.removeAttribute('aria-current');lastInteraction=performance.now();refreshRegionIntel()}
function choose(id){setIdentify(false);if(!ready||!meta?.landmarks[id]){if(isOriginal)toggleOriginal(false);if(!ready)return}if(isOriginal)toggleOriginal(false);let l=meta.landmarks[id],d=cardInfo(id);const changed=focus!==id||$('native-entry').hidden;if(changed)selectionEpoch++;focus=id;if(changed)setEntryExpanded(false);else syncEntryDisclosure();pinProjectionKey='';delete $('entry-status').dataset.accessNotice;delete $('entry-status').dataset.actionError;$('entry-status').textContent='';$('entry-title').textContent=d.name;$('entry-description').textContent=d.description;
 $('enter-place').textContent=id==='world_exploration'?'View sectors':'Enter';
 $('enter-place').setAttribute('aria-label','Enter '+d.name);
 $('enter-place').hidden=!hostAPI;$('native-entry').hidden=!hostAPI;
 // Keep the target under the finger for the second tap. The preview still
 // supports cinematic focus in the non-native art viewer.
 if(!embedded)target={...target,zoom:fit*1.84,panX:l.focus[0],panY:l.focus[1],panZ:l.focus[2]-meta.camera.centerZ};lastInteraction=performance.now();cine=false;$('cinema').setAttribute('aria-pressed','false');$('focus-note').hidden=false;$('focus-info').textContent=d.name+' · '+d.description;for(let p of $('place-list').children){p.setAttribute('aria-current',String(p.dataset.id===id))}if(embedded||$('shell').clientWidth<=760)$('region').querySelector('.panel').classList.remove('open');$('places').setAttribute('aria-expanded','false');refreshRegionIntel()}
function buildPins(){pinNodes=[];const host=$('pins');host.replaceChildren();if(architectureOnly()&&!isFront()){syncPinVisibility();refreshRegionIntel();return}for(let id of Object.keys(pinsFor())){if(!meta.landmarks[id])continue;let info=cardInfo(id),b=mk('button','pin');b.dataset.id=id;b.setAttribute('aria-label','Inspect '+info.name);if(info.icon){const icon=mk('img');icon.src=info.icon;icon.alt='';b.append(icon)}b.append(mk('span','',pinsFor()[id]));b.onclick=event=>inspectPin(event,id);host.append(b);pinNodes.push({id,b,wide:b.offsetWidth||70})}pinProjectionKey='';refreshRegionIntel()}
function projectPins(){if(!showPins||pinNodes.length===0)return;const key=[metrics.angle,Math.round(current.zoom*150),Math.round(current.panX*8),Math.round(current.panY*8),Math.round(current.panZ*8),focus,w,h].join(':');if(key===pinProjectionKey)return;pinProjectionKey=key;
 const front=isFront();
 let left=4,right=w-4,top=embedded?32:56,bottom=h-(embedded?105:54);
 if(front&&embedded){
  // The native shell owns actual device insets. The map's compact header and
  // bottom controls are measured rather than guessed from a fixed 132px band.
  const stage=$('stage').getBoundingClientRect(),chrome=getComputedStyle(document.documentElement);
  const safe=side=>Math.max(0,parseFloat(chrome.getPropertyValue('--map-safe-'+side))||0);
  left+=safe('left');right-=safe('right');
  top=Math.max(32,document.querySelector('.region-head').getBoundingClientRect().bottom-stage.top+6);
  const controlsTop=document.querySelector('.controls').getBoundingClientRect().top-stage.top;
  bottom=Math.min(h-safe('bottom')-5,controlsTop-6);
  // The 44px discovery control stays usable even on short safe-area phones.
  // Reserve its row before packing sector signals, including during gestures.
  if(!focus&&nativeInteraction)bottom=Math.min(bottom,controlsTop-54);
  const entry=$('native-entry');
  if(focus&&!entry.hidden){
   const available=entry.getBoundingClientRect().top-stage.top-5;
   if(available-top>=Math.max(...pinNodes.map(n=>n.tall||44))*2+10)bottom=Math.min(bottom,available);
  }
 }
 const bounds=n=>front&&embedded?({l:left+n.wide/2,r:right-n.wide/2,t:top+n.hh/2,b:bottom-n.hh/2}):({l:n.wide/2+4,r:w-n.wide/2-4,t:front?Math.max(56,n.hh/2+4):embedded?32:56,b:h-(embedded?Math.max(105,n.hh/2+75):Math.max(54,n.hh/2+4))});
 const clampAxis=(value,min,max)=>min<=max?lo(value,min,max):(min+max)/2;
 const contain=n=>{const b=bounds(n);n.x=clampAxis(n.x,b.l,b.r);n.y=clampAxis(n.y,b.t,b.b)};
 let pos=pinNodes.map(n=>{let q=engine.project(meta.landmarks[n.id].anchor,n.id),wide=n.wide||70,hh=n.tall||44;const hide=(embedded||!!focus)&&n.id!==focus&&(q.x<-wide/2||q.x>w+wide/2||q.y<0||q.y>h);n.b.hidden=hide;const row={...n,hide,wide,hh,q,x:q.x,y:q.y};contain(row);return row;}).filter(n=>!n.hide);
 // Existing deterministic relaxation, retaining the scene projection. Only
 // conflict pins use a nearest-free fallback if a constrained edge still overlaps.
 for(let step=0;step<10;step++){for(let i=0;i<pos.length;i++)for(let j=i+1;j<pos.length;j++){let a=pos[i],b=pos[j],dx=b.x-a.x,dy=b.y-a.y,ox=(a.wide+b.wide)/2+4-Math.abs(dx),oy=(a.hh+b.hh)/2+5-Math.abs(dy);if(ox>0&&oy>0){if(oy<ox||Math.abs(dx)<6){let d=(dy>=0?1:-1)*oy*.55;a.y-=d;b.y+=d}else{let d=(dx>=0?1:-1)*ox*.55;a.x-=d;b.x+=d}}}for(let n of pos)contain(n)}
 const overlaps=(a,b)=>Math.abs(a.x-b.x)<(a.wide+b.wide)/2+3&&Math.abs(a.y-b.y)<(a.hh+b.hh)/2+3;
 if(front&&pos.some((a,i)=>pos.slice(i+1).some(b=>overlaps(a,b)))){
  const ordered=[...pos].sort((a,b)=>Number(b.id===focus)-Number(a.id===focus));
  const placeOrder=order=>{
   const placed=[];
   for(const n of order){
    const box=bounds(n);let best=null,score=Infinity;
    const consider=(x,y)=>{const candidate={...n,x,y};if(placed.some(p=>overlaps(candidate,p)))return;
     const d=(x-n.q.x)**2+(y-n.q.y)**2;if(d<score){score=d;best=candidate;}};
    consider(n.x,n.y);
    // Finite candidate axes only: anchor, bounds and already placed edges.
    const xs=[box.l,box.r,clampAxis(n.q.x,box.l,box.r)],ys=[box.t,box.b,clampAxis(n.q.y,box.t,box.b)];
    for(const p of placed){const dx=(n.wide+p.wide)/2+5,dy=(n.hh+p.hh)/2+5;
     xs.push(clampAxis(p.x-dx,box.l,box.r),clampAxis(p.x+dx,box.l,box.r));ys.push(clampAxis(p.y-dy,box.t,box.b),clampAxis(p.y+dy,box.t,box.b));}
    for(const x of xs)for(const y of ys)consider(x,y);
    if(!best)return null;
    placed.push(best);
   }
   return placed;
  };
  let chosen=placeOrder(ordered);
  if(!chosen){
   // Four sectors only. A greedy fixed list can trap the final wide marker
   // even when a collision-free arrangement exists. Try finite orders only
   // on failed packing, preserving nearest projected anchors and full targets.
   let bestCost=Infinity;
   const explore=(prefix,remaining)=>{
    if(!remaining.length){
     const placed=placeOrder(prefix);if(!placed)return;
     const cost=placed.reduce((sum,n)=>sum+(n.x-n.q.x)**2+(n.y-n.q.y)**2,0);
     if(cost<bestCost){chosen=placed;bestCost=cost;}return;
    }
    for(let i=0;i<remaining.length;i++)explore([...prefix,remaining[i]],remaining.filter((_,j)=>i!==j));
   };
   // Prefer larger / selected marker first, reducing constrained placements.
   const large=[...ordered].sort((a,b)=>Number(b.id===focus)-Number(a.id===focus)||b.wide*b.hh-a.wide*a.hh);
   chosen=placeOrder(large);
   if(!chosen)explore([],large);
  }
  // On a short safe-area screen the nearest-free search can exhaust its
  // anchor candidates although a two-row packing still fits. Use the closest
  // feasible row partition only as a final fallback, with full touch sizes.
  if(!chosen&&embedded&&pos.length>1){
   let best=Infinity;const gap=7;
   const rowsFor=(order,split)=>{
    const rows=[order.slice(0,split),order.slice(split)].filter(x=>x.length);
    const sizes=rows.map(row=>({w:row.reduce((sum,n)=>sum+n.wide,0)+gap*(row.length-1),h:Math.max(...row.map(n=>n.hh))}));
    const height=sizes.reduce((sum,x)=>sum+x.h,0)+gap*(rows.length-1);
    if(height>bottom-top||sizes.some(x=>x.w>right-left))return;
    let y=lo(order.reduce((sum,n)=>sum+n.q.y,0)/order.length-height/2,top,bottom-height);
    const packed=[];
    for(let i=0;i<rows.length;i++){
     const row=rows[i],size=sizes[i];let x=lo(row.reduce((sum,n)=>sum+n.q.x,0)/row.length-size.w/2,left,right-size.w);
     for(const n of row){packed.push({...n,x:x+n.wide/2,y:y+size.h/2});x+=n.wide+gap;}
     y+=size.h+gap;
    }
    if(packed.some((n,i)=>packed.slice(i+1).some(other=>overlaps(n,other))))return;
    const score=packed.reduce((sum,n)=>sum+(n.x-n.q.x)**2+(n.y-n.q.y)**2,0);
    if(score<best){best=score;chosen=packed;}
   };
   const permute=(order,rest)=>{if(!rest.length){for(let i=1;i<order.length;i++)rowsFor(order,i);return;}for(let i=0;i<rest.length;i++)permute([...order,rest[i]],rest.filter((_,j)=>j!==i));};
   permute([],pos);
  }
  if(chosen)for(const n of pos){const placed=chosen.find(p=>p.id===n.id);n.x=placed.x;n.y=placed.y;}
 }
 for(let n of pos){n.b.style.transform='translate3d('+Math.round(n.x)+'px,'+Math.round(n.y)+'px,0) translate(-50%,-50%)';n.b.classList.toggle('selected',focus===n.id);n.b.setAttribute('aria-pressed',String(focus===n.id));n.b.classList.toggle('occluded',n.q.occluded)}
}
function loop(now){if(!ready||hostSuspended||document.hidden||isOriginal)return;frame=requestAnimationFrame(loop);const moving=pointers.size>0||Math.abs(target.zoom-current.zoom)>.003||Math.abs(target.yaw-current.yaw)>.5||Math.abs(target.panX-current.panX)>.08||Math.abs(target.panY-current.panY)>.08||Math.abs(target.panZ-current.panZ)>.08;if(last&&now-last<(moving?14:(reduced()||lite?250:66)))return;const dt=last?Math.min(.16,(now-last)/1000):.04;last=now;const k=reduced()||pointers.size>0?1:1-Math.exp(-dt*13);
 if(cine&&!reduced()&&now-lastInteraction>2600&&now-prevCine>3400){target.yaw+=30;prevCine=now}
 for(let key of Object.keys(current))current[key]=mix(current[key],target[key],k);
 const t=(now-first)/1000,light=worldLight(now);try{
 if(isFront()&&frontMinute!==Math.floor(Date.now()/60000)){const status=paintFrontClock();if(status!==frontWindowState)refreshTerritoryDetail();}
 engine.render(current,t,light,dt,!reduced()&&!lite,moving);metrics.frames=(metrics.frames||0)+1;projectPins();const stage=$('stage');
 if(!stage.dataset.firstPaint){
  const drawn=gen;stage.dataset.firstPaint='pending';
  // Canvas2D may submit asynchronously. Keep the approved poster under the
  // first frame until the next compositor tick, not until JS marks it loaded.
  requestAnimationFrame(()=>{if(ready&&gen===drawn&&!isOriginal){stage.dataset.firstPaint='true';$('region-poster').hidden=true}})
 }
 if(stage.classList.contains('gesture')!==moving)stage.classList.toggle('gesture',moving);const mr=String(!!metrics.motionReady),ml=String(metrics.imageLoads||0);if(stage.dataset.motionReady!==mr)stage.dataset.motionReady=mr;if(stage.dataset.hqLoads!==ml)stage.dataset.hqLoads=ml;if(moving){stage.dataset.interactivePaints=String(metrics.interactivePaints||0);stage.dataset.skippedPaints=String(metrics.skippedPaints||0)}const weather=light>.68?'NIGHT':light>.28?'TWILIGHT':'DAY',angle=(metrics.angle??25)+'° · '+Math.round(current.zoom/fit*100)+'%';if($('weather').textContent!==weather)$('weather').textContent=weather;if($('angle').textContent!==angle)$('angle').textContent=angle}catch(e){markError('Renderer unavailable — original map retained');console.warn(e)}}
function resume(){if(ready&&!frame&&!hostSuspended&&!document.hidden&&!isOriginal){last=0;frame=requestAnimationFrame(loop)}}
let frontAtlasTarget=false;
async function go(id,force=false){
 const data=R.find(x=>x.id===id);if(!data)return;if(data===r&&engine&&!force){return}
 const token=++gen;stopWorldAmbient();release();setIntelOpen(false);r=data;const expanding=id==='locked_horizons'&&!!frontView;frontAtlasTarget=expanding;$('front-cycle').hidden=true;$('front-native-status').hidden=true;$('front-legend').hidden=true;$('stage').dataset.regionalContext='baseline';$('angle').textContent='25° · 100%';isOriginal=false;cine=false;showPins=true;$('region').hidden=false;$('overview').hidden=true;$('region').querySelector('.panel').classList.remove('open');$('places').setAttribute('aria-expanded','false');$('region-code').textContent=r.code+' // LIVING REGION';$('region-name').textContent=expanding?'Shattered Front':r.name;$('loading').hidden=false;$('loading').textContent='Preparing '+r.name+'…';const poster=$('region-poster'),startImage=worldLight()>.6?'night-025.webp':'view-025.webp';
 const regionalContext=contextFor(id),useContinuity=usesContinuousWorld(id);
 poster.hidden=true;poster.removeAttribute('src');poster.onerror=null;
 const showFallbackPoster=()=>{
  if(token!==gen||!poster.hidden)return;
  poster.onerror=regionalContext?()=>{poster.onerror=null;if(token===gen)poster.src=new URL(startImage,base(id));}:null;
  poster.src=new URL(startImage,regionalContext?.[0]||base(id));poster.hidden=false;
 };
 if(!useContinuity)showFallbackPoster();$('reference').hidden=true;$('pins').hidden=false;$('canvas-host').hidden=false;$('angle').hidden=false;$('weather').hidden=false;for(let n of ['minus','plus','reset','light','cinema','label'])$(n).disabled=false;if(!embedded)$('reference').src='images/'+id+'-reference.webp';$('label').setAttribute('aria-pressed','true');$('label').disabled=Object.keys(pinsFor()).length===0;$('cinema').setAttribute('aria-pressed','false');$('original').setAttribute('aria-pressed','false');$('living').setAttribute('aria-pressed','true');$('light').textContent=phase==='auto'?'LIGHT':phase.toUpperCase();$('places').setAttribute('aria-expanded','false');$('render-tag').textContent='ARCHITECTURAL SURVEY';$('hint').textContent=embedded?'Drag to rotate · Pinch to zoom':'DRAG TO ROTATE · PINCH TO ZOOM';for(let n of nav.children)n.setAttribute('aria-current',String(n.dataset.region===id));buildPlaces();urlFor(id);metrics={};current={};target={};lastInteraction=performance.now();first=performance.now();
 try{const regionBase=base(id);
 const baselinePack=()=>timedFetch(new URL('views.json',regionBase)).then(x=>x.json());
 let regionMeta;
 const readRegion=()=>regionMeta??=timedFetch(new URL('scene.json',regionBase)).then(x=>x.json());
 const readExpanded=()=>timedFetch(new URL('scene.json',livingTerrain),3000).then(x=>x.json());
 let m;
 let c=mk('canvas');c.tabIndex=0;c.setAttribute('aria-label','Tap illuminated buildings, rotate and zoom '+(expanding?'Shattered Front':data.name));$('canvas-host').append(c);let instance,f;
 if(useContinuity){
  try{
   const [aim,shared]=await Promise.all([expanding?readExpanded():readRegion(),loadContinuousViews(id)]);if(token!==gen)return;
   f=connectedFrames(shared,id,aim,expanding);
   const logicalCamera={...aim.camera,pitch:39,ortho:f[0].projectionWidth};
   instance=await atlasRenderer(c,{...aim,camera:logicalCamera,livingLandmarks:id!=='locked_horizons'||expanding?id:null},f,continuousWorld,metrics);
   m={...aim,camera:logicalCamera};
   if(token===gen)$('stage').dataset.regionalContext='continuous-world';
  }catch(error){console.warn('Continuous world fallback',error.message)}
 }
 if(!instance){
  if(token!==gen)return;
  showFallbackPoster();
  m=await readRegion();if(token!==gen)return;
 }
 const contextualPack=!instance&&regionalContext?loadContextViews(regionalContext).catch(()=>null):null;
 if(contextualPack){
  try{
   f=await contextualPack;if(token!==gen)return;
   if(!f)throw Error('Regional projection unavailable');
   const expandedMeta=expanding?await timedFetch(new URL('scene.json',regionalContext[0]),3000).then(x=>x.json()):null;
   if(token!==gen)return;
   if(expanding&&(!expandedMeta?.territory||Object.keys(territoryPins).some(k=>!expandedMeta.landmarks?.[k]||!f.every(a=>a.pins[k]&&a.territory?.[k]))))throw Error('Territory data unavailable');
   instance=await atlasRenderer(c,expandedMeta||m,f,regionalContext[0],metrics);
   if(expandedMeta)m=expandedMeta;
   if(token===gen)$('stage').dataset.regionalContext=id;
  }catch(error){console.warn('Context asset fallback',error.message)}
 }
 if(!instance){
  if(token!==gen)return;
  f=await baselinePack();if(token!==gen)return;
  instance=await atlasRenderer(c,m,f,regionBase,metrics);
 };if(token!==gen){instance.dispose();return};meta=m;engine=instance;engine.setNativePresentation?.(architectureOnly());canvas=c;fit=1;layout();buildPlaces();buildPins();$('label').disabled=Object.keys(pinsFor()).length===0;bindCanvas(c);observer=new ResizeObserver(layout);observer.observe($('stage'));ready=true;refreshRegionIntel();$('loading').hidden=true;
 const nativeKey=normalizeRegionKey(id,isFront());
 if(nativeKey&&isNativeRegionEnabled(id,isFront(),nativeFlags)){
  void loadRegionNativeData(nativeKey).then(ds=>{
   if(token!==gen||!engine||!ds)return;
   nativeInteraction=createNativeWorldInteraction({
    regionKey:nativeKey,dataset:ds,
    getFocus:()=>focus,getHover:()=>null,getIntel:()=>intelView,
    getNames:()=>identifyPlaces&&(!isFront()||!showPins)?Object.fromEntries(Object.keys(pinsFor()).map(id=>[id,cardInfo(id).name])):null,
    getTerritory:()=>frontView,getFrameState:()=>engine?.getFrameState?.(),
    isFront:()=>isFront(),
   });
   engine.setNativeOverlay(nativeInteraction.render);
   $('stage').classList.add('native-hit-active');
   $('stage').dataset.nativeHit='active';syncIdentify();
   for(const n of pinNodes){n.wide=n.b.offsetWidth||80;n.tall=n.b.offsetHeight||44;}
   pinProjectionKey='';projectPins();
  }).catch(err=>{console.warn('Native geometry unavailable; Places remains available',err?.message||err);});
 }else{
  delete $('stage').dataset.nativeHit;
 }$('render-tag').textContent=isFront()?'FACTION THEATER':id==='locked_horizons'?(expanding?'TERRAIN UNAVAILABLE':'UNCHARTED · NO ACTIVITY'):'LIVING ARCHITECTURE';resume();first=performance.now();window.__livingQA={get region(){return r?.id},get frames(){return metrics.frames},get cache(){return metrics.atlasFrames},get detail(){return metrics.detail},get landmarkStrokes(){return metrics.landmarkStrokes||0},get angle(){return metrics.angle},get zoom(){return target.zoom/fit},get ready(){return ready},get pins(){return pinNodes.length},get mode(){return isOriginal?'A':'B'},get motionReady(){return metrics.motionReady},get motionTileWidth(){return metrics.motionTileWidth},get nightMotionReady(){return metrics.nightMotionReady},get imageLoads(){return metrics.imageLoads},get angleCount(){return f.length},get paints(){return metrics.paints||0},get skippedPaints(){return metrics.skippedPaints||0},get interactivePaints(){return metrics.interactivePaints||0},get nativeFlags(){return {...nativeFlags}},get nativeInteraction(){return nativeInteraction?{...nativeInteraction.getMetrics(),enabled:true,hitTest:(x,y)=>nativeInteraction.hitTest(x,y),getTargets:()=>nativeInteraction.getTargets()}:{enabled:false}},get focus(){return focus},setAngle(deg){target.yaw=deg;current.yaw=deg;last=0},setZoom(rel){target.zoom=fit*lo(rel,.68,3.1);current.zoom=target.zoom;last=0},setLight(mode){setMode(mode)},choose(id){choose(id)},resetView(){resetView()},setPreviewFront(raw){if(embedded)return false;const parsed=parseFront(raw);if(!parsed)return false;frontView=parsed;if(isFront())refreshTerritoryDetail();return true}}}
 catch(e){if(token===gen)markError('Visual atlas unavailable — original map retained');console.warn(e)}
}
function toggleOriginal(v){isOriginal=v;$('region-poster').hidden=true;$('reference').hidden=!v;$('pins').hidden=v||!showPins||(architectureOnly()&&!isFront());$('canvas-host').hidden=v;$('original').setAttribute('aria-pressed',String(v));$('living').setAttribute('aria-pressed',String(!v));$('render-tag').textContent=v?'WORLD MAP V2 · REFERENCE':r?.id==='locked_horizons'?'UNCHARTED · NO ACTIVITY':'LIVING ARCHITECTURE';$('hint').textContent=v?'ORIGINAL ART CROP':'DRAG TO ROTATE · PINCH TO ZOOM';$('angle').hidden=v;$('weather').hidden=v;$('loading').hidden=true;for(let n of ['minus','plus','reset','light','cinema','label'])$(n).disabled=v||(n==='label'&&r?.id==='locked_horizons');if(v)suspend();else if(ready)resume();else{const id=r?.id;r=null;if(id)go(id)}}
function zoom(f){if(!ready||isOriginal)return;target.zoom=lo(target.zoom*f,fit*.68,fit*3.1);lastInteraction=performance.now()}
function bindCanvas(c){
 // Keep one listener owner. Standalone legacy pins continue using their
 // prior click route; native mode also captures gestures starting on labels.
 const surface=$('stage');
 const local=new AbortController();c.addEventListener('map:dispose',()=>local.abort(),{once:true});
 const on=(name,fn,options={})=>surface.addEventListener(name,fn,{...options,signal:local.signal});
 on('pointerdown',e=>{
  if(isOriginal||(!embedded&&!nativeInteraction&&e.target!==c)||(e.target!==c&&!e.target.closest?.('#pins .pin')))return;
  if((embedded||nativeInteraction)&&pointers.size===0){blockedClick=false;if(e.target===c)clearInspectTap()}
  const capture=e.target.closest?.('#pins .pin')||c;capture.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,pin:capture.dataset.id,time:performance.now()});
  if((embedded||nativeInteraction)&&pointers.size>=2){blockedClick=true;clearInspectTap()}
  pinch=null;lastInteraction=performance.now();cine=false;$('cinema').setAttribute('aria-pressed','false')
 });
 on('pointermove',e=>{let old=pointers.get(e.pointerId);if(!old)return;
  const moved=old.moved||Math.hypot(e.clientX-old.startX,e.clientY-old.startY)>TAP_TRAVEL;
  if((embedded||nativeInteraction)&&moved){blockedClick=true;clearInspectTap()}
  if((embedded||nativeInteraction)&&!moved&&pointers.size===1)return;
  pointers.set(e.pointerId,{...old,x:e.clientX,y:e.clientY,moved});lastInteraction=performance.now();if(pointers.size>=2){let [a,b]=[...pointers.values()],dist=Math.hypot(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;if(pinch){zoom(dist/pinch.dist);const a=target.yaw*Math.PI/180,px=(mx-pinch.x)*meta.camera.ortho/(w*target.zoom),py=(my-pinch.y)*meta.camera.ortho/(w*target.zoom);target.panX-=px*Math.cos(a);target.panY-=px*Math.sin(a);target.panZ+=py/Math.cos(meta.camera.pitch*Math.PI/180)}pinch={dist,x:mx,y:my};return}
  if(e.shiftKey||e.buttons===2){let a=target.yaw*Math.PI/180,k=meta.camera.ortho/(w*target.zoom);target.panX-= (e.clientX-old.x)*k*Math.cos(a);target.panY-=(e.clientX-old.x)*k*Math.sin(a);target.panZ+=(e.clientY-old.y)*k}else target.yaw-=(e.clientX-old.x)*.56});
 for(let name of ['pointerup','pointercancel','lostpointercapture'])on(name,e=>{
  const down=pointers.get(e.pointerId);if(!down)return;
  if(e.type!=='pointerup'){blockedClick=true;clearInspectTap()}
  if(embedded&&!nativeInteraction&&!architectureOnly()&&e.pointerType==='touch'&&down.pin){
   lastTouch={id:down.pin,time:performance.now()};
   if(!blockedClick&&!down.moved&&e.type==='pointerup'&&lastTouch.time-down.time<=500&&
      Math.hypot(e.clientX-down.startX,e.clientY-down.startY)<=TAP_TRAVEL)activatePin(down.pin,true)
  }
  const isCleanTap=!blockedClick&&!down.moved&&pointers.size===1&&e.type==='pointerup'&&performance.now()-down.time<=500&&Math.hypot(e.clientX-down.startX,e.clientY-down.startY)<=TAP_TRAVEL;
  if((nativeInteraction||(architectureOnly()&&isFront()))&&isCleanTap){
   // Pointer capture retargets pointerup to the start element. Check the
   // actual visible surface under the ending coordinates instead. A label
   // is an explicit semantic button: never reinterpret its tap as terrain.
   const end=document.elementFromPoint(e.clientX,e.clientY);
   const endLabel=end?.closest?.('#pins .pin');
   let id=null,validSurface=false;
   if(down.pin!=null){
    if(endLabel?.dataset.id===down.pin){id=down.pin;validSurface=true}
   }else if(end===c&&nativeInteraction){
    const rect=c.getBoundingClientRect();
    id=nativeInteraction.hitTest(e.clientX-rect.left,e.clientY-rect.top)?.id||null;validSurface=true;
   }
   if(id){choose(id);if(embedded&&hostAPI&&focus===id){$('enter-place')?.focus?.({preventScroll:true})}}
   else if(validSurface&&focus){if(embedded)dismissEntry();else resetView();}
  }else if(embedded&&isFront()&&down.pin==null&&focus&&isCleanTap)dismissEntry();
  pointers.delete(e.pointerId);pinch=null
 });
 c.addEventListener('wheel',e=>{e.preventDefault();clearInspectTap();zoom(Math.exp(-e.deltaY*.0011))},{passive:false});c.addEventListener('contextmenu',e=>e.preventDefault());
 on('pointermove',e=>{
  if(!nativeInteraction||pointers.size>0||e.pointerType==='touch'||(e.target!==c&&!e.target.closest?.('#pins .pin')))return;
  const label=e.target.closest?.('#pins .pin');
  const rect=c.getBoundingClientRect();
  const id=label?.dataset.id||nativeInteraction.hitTest(e.clientX-rect.left,e.clientY-rect.top)?.id||null;
  nativeInteraction.setHover(id);
  c.style.cursor=id?'pointer':'';
 });
 c.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')target.yaw-=15;else if(e.key==='ArrowRight')target.yaw+=15;else if(e.key==='+'||e.key==='=')zoom(1.21);else if(e.key==='-')zoom(.84);else if(e.key==='Home')resetView();else return;e.preventDefault();lastInteraction=performance.now()})
}
$('world').onclick=world;$('original').onclick=()=>embedded?hostAPI?.fallback():toggleOriginal(true);$('living').onclick=()=>toggleOriginal(false);$('minus').onclick=()=>zoom(.84);$('plus').onclick=()=>zoom(1.19);$('reset').onclick=()=>{resetView();target.yaw=25};$('exit-focus').onclick=resetView;
$('light').onclick=nextLight;
$('cinema').onclick=()=>{cine=!cine;$('cinema').setAttribute('aria-pressed',String(cine));lastInteraction=performance.now()-4000;prevCine=0;if(cine){resetView();lastInteraction=performance.now()-4000}};
function toggleMapPins(){if(!ready||isOriginal||(architectureOnly()&&!isFront())||!pinNodes.length)return false;showPins=!showPins;pinProjectionKey='';syncPinVisibility();if(isFront())refreshTerritoryDetail();projectPins();return true}
$('label').onclick=toggleMapPins;
$('place-pin-toggle').onclick=()=>{if(toggleMapPins())$('close-places').click()};
$('close-places').onclick=()=>{$('region').querySelector('.panel').classList.remove('open');$('places').setAttribute('aria-expanded','false');$('places').focus()};
$('places').onclick=()=>{let open=$('region').querySelector('.panel').classList.toggle('open');$('places').setAttribute('aria-expanded',String(open))};
document.addEventListener('visibilitychange',()=>{skyTick=-Infinity;if(document.hidden){suspend();stopWorldAmbient()}else if(r)resume();else worldAmbient()});document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(embedded&&hostAPI){e.preventDefault();hostAPI.back();return}let panel=$('region').querySelector('.panel');if(panel.classList.contains('open')){$('close-places').click();}else if(focus)resetView();else if(r)world()}});const qs=new URLSearchParams(location.search);const viewport=qs.get('viewport');if(['320','390','430'].includes(viewport)){$('shell').classList.add('qa-viewport');$('shell').style.setProperty('--viewwidth',viewport+'px');$('shell').style.setProperty('--viewheight',({320:680,390:844,430:900})[viewport]+'px')}const requested=qs.get('region');if(!embedded&&qs.get('front')==='1'&&!frontView){const resAt=Math.ceil(Date.now()/1000/172800)*172800;frontView=parseFront({schema:'shattered-front.v1',available:true,nextResolutionAt:resAt,dominantFaction:'pack_burners',sectors:[{sector:'signal_recovery',state:'neutral',owner:null,influence:{},fieldRotationAvailable:true,missionId:'field-relay-recovery',personalObjectiveComplete:false},{sector:'defense_line',state:'active',owner:null,influence:{inner_howl:1},fieldRotationAvailable:true,missionId:'field-relay-hold',personalObjectiveComplete:false},{sector:'recon_outpost',state:'contested',owner:'echo_wardens',influence:{rogue_byte:1,pack_burners:1},fieldRotationAvailable:true,missionId:'field-relay-intercept',personalObjectiveComplete:true},{sector:'supply_approach',state:'controlled',owner:'pack_burners',influence:{pack_burners:2},fieldRotationAvailable:false,missionId:'field-rearguard',personalObjectiveComplete:false}]});}if(!embedded&&R.some(x=>x.id===requested))go(requested);

// Production renderer exposes only presentation callbacks; all dispatch remains native.
let entryBusy=false,restoreSector=null;
function restoreFrontFocus(){
 if(isFront()&&restoreSector&&Object.hasOwn(territoryPins,restoreSector))choose(restoreSector);
 if(isFront())restoreSector=null;
}
async function openPlace(){
 const relayHelp=focus==='dead_relay_exchange'&&['locked','unknown'].includes(intelView.locations[focus]?.access);
 if(!hostAPI||!r||!focus||entryBusy||(blockEntry(focus)&&!relayHelp))return;
 const region=r.id,id=focus,token=gen,selection=selectionEpoch,isCurrent=()=>gen===token&&r?.id===region&&focus===id&&selectionEpoch===selection;
 entryBusy=true;delete $('entry-status').dataset.actionError;clearInspectTap();$('enter-place').disabled=true;$('entry-status').textContent='Entering…';
 try{const ok=await (isFront()?hostAPI.reviewFieldOp(id,isCurrent):hostAPI.enter(region,relayHelp?'world_exploration':id));if(isCurrent()){$('entry-status').dataset.actionError=String(!ok);$('entry-status').textContent=ok?'':isFront()?'This operation could not be verified. Check your connection or open War Table to resume an accepted operation.':'Could not open this location. Try again.'}}
 catch{if(isCurrent()){$('entry-status').dataset.actionError='true';$('entry-status').textContent='Could not enter. Try again.'}}
 finally{entryBusy=false;if(focus)refreshRegionIntel()}
}
function restoreRegion(saved){
 if(!saved?.region||!R.some(x=>x.id===saved.region))return;
 if(saved.region==='locked_horizons'&&!frontArrival(()=>restoreRegion(saved)))return;
 restoreSector=saved.region==='locked_horizons'?saved.sector:null;
 void go(saved.region).then(()=>{
  if(r?.id!==saved.region||!ready)return;
  if(Number.isFinite(saved.yaw))target.yaw=saved.yaw;
  if(Number.isFinite(saved.zoom))target.zoom=fit*lo(saved.zoom,.68,3.1);
  restoreFrontFocus();
 });
}
if(embedded){
 document.documentElement.classList.add('native-world');
 $('world-a').hidden=true;$('world-a').style.display='none';$('original').hidden=true;$('original').style.display='none';$('world').textContent='‹ Frontier';
 $('reset').textContent='↺';$('places').textContent='Places';
 // A quick tap after drag can suppress a WebView's synthesized click.
 // This action is idempotent; only a stationary touch on the reset button
 // can invoke the native click callback in that interval.
 const reset=$('reset');let resetPress=null;
 reset.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')resetPress={id:e.pointerId,x:e.clientX,y:e.clientY}});
 reset.addEventListener('pointercancel',()=>{resetPress=null});
 reset.addEventListener('pointerup',e=>{
  if(resetPress?.id===e.pointerId&&!reset.disabled&&Math.hypot(e.clientX-resetPress.x,e.clientY-resetPress.y)<=TAP_TRAVEL)reset.onclick();
  resetPress=null
 });
 document.querySelector('.world-heading h1').textContent='The Frontier';
 $('hint').textContent='Drag to rotate · Pinch to zoom';$('hint').setAttribute('aria-hidden','true');
 document.addEventListener('click',e=>{if(!e.target.closest?.('#pins .pin'))clearInspectTap()},{capture:true});
 $('identify-places').onclick=()=>{clearInspectTap();if(nativeInteraction&&!focus){setIdentify(!identifyPlaces);if(isFront())refreshTerritoryDetail()}};
 $('enter-place').onclick=openPlace;
 $('close-entry').onclick=()=>dismissEntry(true);
 $('expand-entry').onclick=()=>setEntryExpanded($('native-entry').dataset.expanded!=='true');
 const intelButton=$('open-frontier-intel'),intelDrawer=$('frontier-intel');
 intelButton.hidden=false;intelButton.textContent='Intel';intelButton.setAttribute('aria-label','Frontier Intel');
 intelButton.onclick=()=>{clearInspectTap();setIntelOpen(!intelDrawer.open);if(intelDrawer.open)intelDrawer.querySelector('summary').focus()};
 intelDrawer.addEventListener('toggle',()=>intelButton.setAttribute('aria-expanded',String(intelDrawer.open)));
 $('region').querySelector('.panel').setAttribute('aria-label','Places in this region');
 $('region').querySelector('.panel').setAttribute('role','region');
 $('places').setAttribute('aria-controls','place-list');
 if(hostAPI){const unsubscribe=hostAPI.subscribe(v=>{
  frontView=v.shatteredFront;frontStatus=v.shatteredFrontStatus;
  if(pendingFront&&frontView){
   const action=pendingFront;clearFrontArrival();queueMicrotask(()=>{if(!hostSuspended)action();});
  }else if(pendingFront&&frontStatus!=='pending'){
   pendingFront=null;
   $('front-arrival').textContent=frontStatus==='unavailable'?'Shattered Front is unavailable for this session.':'Could not confirm Shattered Front. Tap the region to retry.';
  }
  sky?.updateFrontier(frontView);
  if(frontView&&r?.id==='locked_horizons'&&!frontAtlasTarget){
   const yaw=target.yaw,relative=target.zoom/fit;void go(r.id,true).then(()=>{
    if(r?.id!=='locked_horizons'||!isFront())return;
    if(Number.isFinite(yaw))target.yaw=yaw;
    if(Number.isFinite(relative))target.zoom=fit*lo(relative,.68,3.1);
    restoreFrontFocus();
   });
  }
  intel.acceptGameView(v);
  if(isFront())refreshTerritoryDetail();
  decorateFrontLabel(worldButtons.get('locked_horizons'),cards.querySelector('[data-region="locked_horizons"]'),v.shatteredFront);
  if(!r&&worldData)placeWorldLabels();
 });
 window.addEventListener('pagehide',()=>{unsubscribe();stopWorldAmbient();release()},{once:true});
 await worldInitialization;
 try{await $('world-day').decode()}catch{worldArtFailed=true;hostAPI.fallback()}
 if(worldData&&!worldArtFailed)hostAPI.ready({setSuspended(value){hostSuspended=!!value;if(hostSuspended)suspend();else resume()},back(){if(pendingFront){clearFrontArrival();return true}if(sky?.close())return true;if($('frontier-intel').open){setIntelOpen(false);$('open-frontier-intel').focus();return true}if(!r)return false;if($('region').querySelector('.panel').classList.contains('open')){$('close-places').click();return true}if(focus){dismissEntry(true);return true}if(identifyPlaces){setIdentify(false);return true}world();return true},snapshot(){return r?{region:r.id,yaw:target.yaw,...(isFront()?{zoom:target.zoom/fit,sector:focus}:null)}:null},
 restore(saved){restoreRegion(saved)}});

 }else{$('world-loading').textContent='Open World Map from Alpha Husky.'}
}
