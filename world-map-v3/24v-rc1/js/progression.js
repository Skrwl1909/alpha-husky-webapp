import {projectFieldFootprint} from './world-intel.mjs?v=player-impact-v1';
/** Read-only frontier view. No API calls, storage, account identifiers or game writes.
 * Source contract: MapRuntimeData, AHMap, MapObjectiveResolver, WorldExploration,
 * Equipped's active pet contract, and confirmed Tactical Ops progression.
 * Unknown is intentionally different from locked, none, zero, and ready.
 */
export const REGION_NODES=Object.freeze({
 citadel:Object.freeze(['alpha_network_hq','alpha_den','vault_forge','howl_treasury','chain_gate','abandoned_wallets','testnet_wastes_dojo']),
 blackglass_reach:Object.freeze(['broken_contracts','burned_archive','dead_relay_exchange','world_exploration']),
 iron_march:Object.freeze(['edge_of_chain','phantom_nodes','blood_moon_tower','moon_lab','oracle_void_doorway']),
 locked_horizons:Object.freeze([])
});
export const NODE_IDS=Object.freeze(Object.values(REGION_NODES).flat());
export const PET_ART=Object.freeze(['defaultpup','default_alpha','icywolf_alpha','rustfang','husky_alpha']);
const str=(x,max=100)=>typeof x==='string'?x.trim().slice(0,max):'';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max?x:null;
const call=(fn)=>{try{return fn()}catch{return null}};
const has=(o,k)=>obj(o)&&Object.hasOwn(o,k);
const boolean=x=>typeof x==='boolean'?x:null;
const OP_NAMES={'broken-signal':'Broken Signal','dead-relay':'The Dead Relay'};

const FACTION_LABELS=Object.freeze({inner_howl:'Inner Howl',rogue_byte:'Rogue Byte',echo_wardens:'Echo Wardens',pack_burners:'Pack Burners'});
const WAR_NODES=new Set(['edge_of_chain','phantom_nodes','blood_moon_tower']);
function factionIntel(id,runtime){
 const src=runtime?.sources?.leadersMap;
 if(!WAR_NODES.has(id)||!obj(src))return null;
 if(src.isFrontlinePressure===true||src.copyMode==='pack_vs_wasteland'){
  const pressure=integer(src.wastelandPressure,0,100);
  return pressure===null?'Wasteland threat (PvE)':`Wasteland pressure (PvE): ${pressure}/100`;
 }
 const a=str(src.ownerFaction,28).toLowerCase(),b=str(src.owner,28).toLowerCase();
 if(a&&b&&a!==b)return null;
 const owner=a||b;
 return Object.hasOwn(FACTION_LABELS,owner)?`Site control: ${FACTION_LABELS[owner]}`:null;
}
const MISSION_NAMES={'broken-signal-breach':'Breach','broken-signal-recover':'Recover Signal','broken-signal-commander':'Commander','dead-relay-courier':'Courier','dead-relay-hold':'Hold','dead-relay-guardian':'Guardian'};
export function activePet(payload){
 if(!obj(payload))return {known:false,pet:null,id:null};
 const direct=payload.activePet??payload.active_pet;
 const list=obj(payload.pets)||Array.isArray(payload.pets)?Object.values(payload.pets):null;
 const id=str(payload.activePetId??payload.active_pet_id);
 const petId=p=>str(p?.id??p?.petId??p?.pet_id);
 let p=obj(direct)&& (petId(direct)||str(direct.name)||str(direct.pet_key))?direct:null;
 if(!p&&list&&id)p=list.find(x=>petId(x)===id);
 if(!p&&list)p=list.find(x=>x&&(x.is_active===true||x.isActive===true));
 // A stale/missing active record is not evidence that no companion is equipped.
 if(!p)return {known:!!list&&!id,pet:null,id:null};
 const key=str(p.type||p.pet_key||p.pet_public_id||p.resolvedPetKey,55);
 return {known:true,id:petId(p)||id||null,pet:{name:str(p.name||p.petName,60)||'Equipped companion',type:key,level:integer(p.level,1,999),portrait:PET_ART.includes(key)?key:null}};
}
function signal(runtime){
 if(!obj(runtime))return {tone:'unknown',label:'Status unavailable',score:-1};
 const status=str(runtime.display?.displayStatus).toUpperCase(),urgency=str(runtime.display?.urgency).toLowerCase(),siege=str(runtime.siege?.siegeStatus).toLowerCase();
 if(status==='SIEGE_LIVE'||siege==='running'||urgency==='critical')return {tone:'critical',label:'Critical siege',score:100};
 if(status==='SIEGE_FORMING'||siege==='forming'||runtime.contested===true||urgency==='high')return {tone:'alert',label:'Frontline pressure',score:80};
 if(runtime.hot===true||status==='HOT'||urgency==='medium')return {tone:'hot',label:'Pressure',score:60};
 if(runtime.fortified===true||status==='FORTIFIED')return {tone:'fortified',label:'Fortified',score:30};
 if(status==='')return {tone:'unknown',label:'Status unavailable',score:-1};
 if(status==='CALM')return {tone:'quiet',label:'Stable',score:10};
 return {tone:'active',label:status,score:20};
}
function access(id,node,input){
 const objective=input.objective;
 const canonical=input.entryAccess?.[id];
 if(canonical==='ready'&&(objective?.resolved===true&&objective.nodeId===id||id==='blood_moon_tower'&&input.firstSessionBloodMoon===true))return 'objective';
 if(['ready','unknown','locked','sealed','requirements'].includes(canonical))return canonical;
 if(id==='dead_relay_exchange'&&(input.exploration?.valid!==true||boolean(input.exploration.canOpenDeadRelay)===null))return 'unknown';
 if(id==='dead_relay_exchange'&&input.exploration.canOpenDeadRelay===false)return 'locked';
 if(objective?.resolved===true&&objective.nodeId===id)return 'objective';
 if(id==='blood_moon_tower'&&input.firstSessionBloodMoon===true)return 'objective';
 if(id==='world_exploration')return input.exploration?.valid===true?'ready':'unknown';
 if(!obj(node))return 'unknown';
 if(str(node.action).toLowerCase()==='coming_soon')return 'sealed';
 if(id==='dead_relay_exchange'){
  if(input.exploration?.valid!==true)return 'unknown';
  const allowed=boolean(input.exploration.canOpenDeadRelay);
  if(allowed===null)return 'unknown';
  if(!allowed)return 'locked';
 }
 // Same V2 access presentation, NOT a statement about cooldowns/permissions/router.
 return str(node.action)?'ready':'unknown';
}
export function relayFieldProjection(foundation, nowSeconds){
 if(foundation?.foundationStage!=="completed"||!Number.isSafeInteger(nowSeconds)||nowSeconds<=0)return null;
 const f=foundation.fieldOps,b=f?.board,r=f?.lastResult;
 const available=b?.reportVersion===3&&Number.isSafeInteger(b.nextRotationAt)&&b.nextRotationAt>nowSeconds
   &&Array.isArray(b.activeMissionIds)&&b.activeMissionIds.includes("field-relay-recovery");
 const receipt=r?.settlementReceipt;
 const isValidPressure=x=>Number.isInteger(x)&&x>=0&&x<=100;
 const sameRun=typeof r?.runId==="string"&&r.runId.length>0&&receipt?.runId===r.runId;
 const done=r?.missionId==="field-relay-recovery"&&r.victory===true&&r.regionalApplied===true&&sameRun
   &&receipt?.status==="CONFIRMED"&&receipt.version===1&&receipt.rewardMode==="earned"
   &&receipt.missionId===r.missionId&&/^tops_settle_[a-f0-9]{64}$/.test(receipt.receiptId??"")
   &&isValidPressure(r.pressureBefore)&&isValidPressure(r.pressureAfter);
 if(!available&&!done)return null;
 return Object.freeze({objective:available?"Recover the relay during a signal window":null,
    lastRecovery:done?Object.freeze({label:"Your Field Ops pressure",before:r.pressureBefore,after:r.pressureAfter}):null});
}

export const ACCESS_LABELS=Object.freeze({objective:'Objective',sealed:'Sealed',locked:'Locked',ready:'Entry listed',unknown:'Unverified',requirements:'Requirements'});
export function projectFrontier(raw={}){
 const input=obj(raw)?raw:{};
 const comp=activePet(input.pets);
 const progression=input.tactical?.progressionStatus==='ready'&&!input.tactical.progressionError&&input.tactical.progressionCommitPending!==true&&obj(input.tactical.progression)?input.tactical.progression:null;
 const mastery={};
 if(progression&&obj(progression.packMastery)){
  for(const [role,id] of [['CNC','ally-02'],['SHADOW','ally-03'],['PET',comp.id?'pet:'+comp.id:null]]){
   const m=id?progression.packMastery[id]:null;if(!obj(m))continue;
   const stage=integer(m.stage,1,4),progress=integer(m.progress,0,8);
   if(stage!==null&&progress!==null)mastery[role]={stage,progress,signature:stage>=3&&['A','B'].includes(m.selected)?m.selected:null};
  }
 }
 let operations=null;
 if(progression&&obj(progression.operations)){
  operations=[];
  for(const [id,op] of Object.entries(progression.operations).slice(0,24)){
   if(!obj(op)||!['active','cleared'].includes(op.status)||!obj(op.missions))continue;
   const states=Object.entries(op.missions).filter(([k,v])=>['locked','available','cleared'].includes(v)&&str(k)).slice(0,32);
   if(!states.length)continue;
   const missions=states.map(([id,state])=>({name:MISSION_NAMES[id]||str(id,70).replaceAll('-',' '),state}));
   operations.push({name:OP_NAMES[id]||str(id,70).replaceAll('-',' '),status:op.status,missions});
  }
 }
 const locations={},regions={};
 for(const [region,ids] of Object.entries(REGION_NODES)){
  let highest={tone:'unknown',label:'Status unavailable',score:-1},objective=false,known=0;
  for(const id of ids){
   const a=access(id,input.catalog?.[id],input),rt=signal(input.runtime?.[id]);
   let archive=id==='burned_archive'&&obj(input.runtime?.[id]?.archive)?str(input.runtime[id].archive.statusLabel,60):'';
   locations[id]={access:a,...rt,archive,factionIntel:factionIntel(id,input.runtime?.[id])};
   if(rt.score>highest.score)highest=rt;
   if(a==='objective')objective=true;
   if(a!=='unknown'||rt.score>=0)known++;
  }
  regions[region]=ids.length?{...highest,objective,known}:{tone:'locked',label:'Uncharted',score:-1,objective:false,known:0};
 }
 return {companion:comp.pet,companionKnown:comp.known,mastery,operations,locations,regions,footprint:projectFieldFootprint(progression),relayField:relayFieldProjection(progression,Math.floor(Date.now()/1000))};
}
/** Same-document integration only. Inject *fresh* authenticated state from the
 * existing pet/tactical owners. No implicit fetch, no debug store as authority.
 * subscribeExtra must report pet equips/switches, tactical confirmation, logout.
 * On logout call dispose(); never retain a previous account's view.
 */
export function attachFrontierProgression(host,{readPets=()=>null,readTactical=()=>null,subscribeExtra=()=>()=>{},publish=()=>{}}={}){
 let closed=false,queued=false,unsubs=[];
 const refresh=()=>{
  if(closed)return;
  const map=host.MapRuntimeData,world=host.WorldExploration,objective=call(()=>host.MapObjectiveResolver?.getCurrent?.());
  const catalog={},runtime={};
  for(const id of NODE_IDS){if(id==='world_exploration')continue;catalog[id]=call(()=>map?.getNode?.(id));runtime[id]=call(()=>host.AHMap?.getNodeRuntimeState?.(id))}
  const snapshot=call(()=>world?.getSnapshot?.()),fs=call(()=>host.Onboarding?.getFirstSignal?.()),story=call(()=>host.StoryDelivery?.getState?.());
  const worldDiscovery=str(fs?.world_discovery||fs?.worldDiscovery).toLowerCase();
  const firstSessionBloodMoon=worldDiscovery!=='done'&&fs?.faction_selected===true&&((fs.eligible===true&&fs.state==='COMPLETED'&&worldDiscovery==='pending')||story?.id==='S-FS-WORLD');
  publish(projectFrontier({catalog,runtime,objective,firstSessionBloodMoon,
   exploration:snapshot?.valid===true?{valid:true,canOpenDeadRelay:call(()=>world.canOpenDeadRelay())}:null,
   pets:call(readPets),tactical:call(readTactical)}));
 };
 const schedule=()=>{if(closed||queued)return;queued=true;queueMicrotask(()=>{queued=false;refresh()})};
 for(const target of [host.MapRuntimeData,host.AHMap,host.WorldExploration,host.CTA])if(typeof target?.subscribe==='function'){
  const unsub=call(()=>target.subscribe(schedule));if(typeof unsub==='function')unsubs.push(unsub)
 }
 const unsub=call(()=>subscribeExtra(schedule));if(typeof unsub==='function')unsubs.push(unsub);
 host.addEventListener?.('ah:pursuit-state-changed',schedule);refresh();
 return {refresh,dispose(){closed=true;unsubs.forEach(x=>call(x));unsubs=[];host.removeEventListener?.('ah:pursuit-state-changed',schedule);publish(projectFrontier())}};
}
