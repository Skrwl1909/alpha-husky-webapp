// Read-only projection and single-flight native routing. No credentials leave the host.
import {projectFrontier,REGION_NODES,NODE_IDS} from './progression.js?v=hybrid-front-v1';
import {projectFieldFootprint} from './world-intel.mjs?v=hybrid-front-v1';
import {parseFront} from "./shattered-front.js?v=hybrid-front-v1-runtime1";
import {reviewFrontSector} from "./frontier-command.mjs?v=hybrid-front-v1-runtime1";
const safe=fn=>{try{return fn()}catch{return null}};
const read=fn=>{try{return Promise.resolve(fn())}catch(error){return Promise.reject(error)}};
const denied=r=>[401,403].includes(r?.status??r?.statusCode)||['unauthorized','forbidden','http_401','http_403'].includes(String(r?.code??r?.data?.code??r?.message??'').toLowerCase());
const validFoundation=f=>f&&f.version===1&&Number.isSafeInteger(f.revision)&&f.revision>=0&&['solo-1','solo-2','ally-koda','full-broken-signal','completed'].includes(f.foundationStage);
export function createGameSession({host,readFoundation,readPets=null,readShatteredFront=null,openNode,openSurface,openFieldBrief,onFallback,readAccount=()=>null}){
 if(![readFoundation,openNode,openSurface,onFallback].every(f=>typeof f==='function'))throw Error('Native callbacks required');
 let disposed=false,suspended=false,busy=false,generation=0,foundation=null,petSnapshot=null,front=null,pressure=null,footprint=null,frontStale=false,frontStatus='pending',account=readAccount(),last='',view=null,queued=false,refreshQueued=false,refreshFlight=null,refreshAgain=false;const listeners=new Set(),off=[];
 function checkAccount(){const next=readAccount();if(next!==account){account=next;foundation=null;petSnapshot=null;front=null;pressure=null;footprint=null;frontStale=false;frontStatus='pending';generation++;refreshFlight=null;refreshAgain=false;view=null;last="";onFallback();return false}return true}
 function publish(){if(disposed||suspended||!checkAccount())return;const catalogList=safe(()=>host.MapRuntimeData?.getCatalog?.()?.nodes)||safe(()=>host.DATA?.nodes)||[];
 const catalog=Object.fromEntries((Array.isArray(catalogList)?catalogList:[]).filter(n=>NODE_IDS.includes(n?.id)).map(n=>[n.id,n]));
 const entryAccess=Object.fromEntries(Object.entries(catalog).map(([id,node])=>[id,safe(()=>host.MapActivityRouter?.entryAccess?.(id,node))]));
 const runtime=Object.fromEntries(NODE_IDS.filter(id=>id!=='world_exploration').map(id=>[id,safe(()=>host.AHMap?.getNodeRuntimeState?.(id))]));
 const w=safe(()=>host.WorldExploration?.getSnapshot?.()), relay=w?.valid===true&&typeof w.canOpenRelay7==='boolean'&&typeof w.relay7Available==='boolean'?w.canOpenRelay7&&w.relay7Available:null;
 const fs=safe(()=>host.Onboarding?.getFirstSignal?.()),story=safe(()=>host.StoryDelivery?.getState?.()), discovery=String(fs?.world_discovery||fs?.worldDiscovery||'').toLowerCase();
 const pet=foundation?.equippedPet;const pets=petSnapshot??(pet&&typeof pet.id==='string'&&typeof pet.name==='string'?{activePet:pet}:null);
 view=projectFrontier({catalog,runtime,entryAccess,objective:safe(()=>host.MapObjectiveResolver?.getCurrent?.()),firstSessionBloodMoon:discovery!=='done'&&fs?.faction_selected===true&&((fs.eligible===true&&fs.state==='COMPLETED'&&discovery==='pending')||story?.id==='S-FS-WORLD'),exploration:w?.valid===true?{valid:true,canOpenDeadRelay:relay}:null,pets,tactical:foundation?{progressionStatus:'ready',progression:foundation}:null});
 // Absence is confirmed only if a valid response explicitly contains null.
 if(!petSnapshot&&foundation&&Object.hasOwn(foundation,'equippedPet')&&pet===null)view.companionKnown=true;
 const now=Date.now()/1000;
 view.footprint=footprint;
 view.shatteredFrontStatus=frontStatus;
 view.shatteredFront=front?{...front,stale:frontStale||(front.resolution!==null&&front.resolution<=now),
   personalPvePressure:pressure?.until>now?pressure.value:null}:null;
 const key=JSON.stringify(view);if(key!==last){last=key;for(const fn of [...listeners])safe(()=>fn(view))}
 }
 function invalidate(){if(disposed||suspended||queued)return;queued=true;queueMicrotask(()=>{queued=false;publish()})}
 // Each feed keeps its last accepted value while a newer read is in flight.
 // The private pressure row is independent of other Foundation panels and
 // expires at its own Field Ops rotation, not the faction window.
 function applyFoundation(x){
  if(!validFoundation(x))return;
  if(foundation&&x.revision<foundation.revision)return;
  foundation=x;
  footprint=projectFieldFootprint(foundation);
  const field=foundation.fieldOps,until=field?.board?.nextRotationAt,value=field?.region?.pressure;
  pressure=Number.isSafeInteger(value)&&value>=0&&value<=3&&
    Number.isSafeInteger(field?.board?.cycleId)&&field.board.cycleId===field?.region?.cycleId&&
    Number.isSafeInteger(until)&&until>Date.now()/1000?{value,until}:null;
 }
 async function refresh(){
  if(disposed||suspended||!checkAccount())return;
  const ticket=++generation;
  const accept=()=>!disposed&&!suspended&&ticket===generation&&checkAccount();
  const f=read(readFoundation).then(x=>{if(accept()){applyFoundation(x);publish()}},err=>{
   if(accept()){if(denied(err)){foundation=null;pressure=null;footprint=null;petSnapshot=null;}publish()}
  });
  const p=readPets?read(readPets).then(x=>{if(accept()&&x&&typeof x==='object'&&!Array.isArray(x)){petSnapshot=x;publish()}},()=>{}):null;
  function updateFront(x){
   if(!accept())return;
   const next=parseFront(x);
   if(next){
    // A pending reconciliation is not a replacement for the last accepted
    // board; older UTC windows can never overwrite a newer one.
    if(front&&Number.isSafeInteger(front.resolution)&&Number.isSafeInteger(next.resolution)&&next.resolution<front.resolution)return;
    if(next.syncPending&&front){front={...front,syncPending:true};frontStale=true;}
    else {front=next;frontStale=next.syncPending===true;}
    frontStatus='ready';
   }
   else if(denied(x)||(x?.schema==='shattered-front.v1'&&x.available===false)){front=null;pressure=null;footprint=null;frontStale=false;frontStatus='unavailable'}
   else if(front){frontStale=true}
   else frontStatus='error';
   publish();
  }
  const s=readShatteredFront?read(readShatteredFront).then(updateFront,updateFront):null;
  const pending=Promise.all([f,p,s]);refreshFlight=pending;
  try{await pending;}finally{if(refreshFlight===pending){refreshFlight=null;if(refreshAgain){refreshAgain=false;requestRefresh();}}}
 }
 function requestRefresh(){if(disposed||suspended)return;if(refreshFlight){refreshAgain=true;return;}if(refreshQueued)return;refreshQueued=true;queueMicrotask(()=>{refreshQueued=false;if(!disposed&&!suspended)void refresh()})}
 function onVisible(){if(!host.document?.hidden)requestRefresh()}
 for(const service of [host.MapRuntimeData,host.AHMap,host.WorldExploration,host.CTA]){const unsub=safe(()=>service?.subscribe?.(invalidate));if(typeof unsub==='function')off.push(unsub)}
 for(const [event,fn] of [['ah:profile-updated',requestRefresh],['ah:pursuit-state-changed',invalidate],['ah:session-state-changed',invalidate],['online',requestRefresh]]){host.addEventListener?.(event,fn);off.push(()=>host.removeEventListener?.(event,fn))}
 host.document?.addEventListener?.('visibilitychange',onVisible);
 off.push(()=>host.document?.removeEventListener?.('visibilitychange',onVisible));
 publish();void refresh();
 return Object.freeze({subscribe(fn){if(disposed||typeof fn!=='function')return()=>{};listeners.add(fn);if(view)fn(view);return()=>listeners.delete(fn)},refresh,setSuspended(value){if(disposed||suspended===!!value)return;suspended=!!value;if(suspended){generation++;refreshAgain=false;refreshFlight=null;}else void refresh()},
 async enter(region,id){if(disposed||suspended||busy||!Object.hasOwn(REGION_NODES,region)||!REGION_NODES[region].includes(id))return false;if(!checkAccount())return false;busy=true;try{const result=await(id==='world_exploration'?openSurface(id):openNode(id));return result!==false}catch{return false}finally{busy=false}},
 async reviewFieldOp(id,selected){
  if(disposed||suspended||busy||account===null||typeof selected!=='function'||typeof openFieldBrief!=='function'||!checkAccount())return false;
  const current=()=>!disposed&&!suspended&&checkAccount()&&selected();
  busy=true;
  try{
   return await reviewFrontSector({read:readShatteredFront,open:openFieldBrief,current,id});
  }catch{return false}finally{busy=false}
 },
 fallback(){if(!disposed)onFallback()},dispose(){if(disposed)return;disposed=true;generation++;foundation=null;petSnapshot=null;front=null;pressure=null;footprint=null;view=null;listeners.clear();for(const fn of off)safe(fn);off.length=0}});
}
