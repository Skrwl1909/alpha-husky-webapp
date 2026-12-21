// Read-only projection and single-flight native routing. No credentials leave the host.
import {projectFrontier,REGION_NODES,NODE_IDS} from './progression.js?v=world-reclamation-v1-faction-intel-v1-relay-field-v1';
import {parseFront} from "./shattered-front.js?v=3";
const safe=fn=>{try{return fn()}catch{return null}};
const validFoundation=f=>f&&f.version===1&&Number.isSafeInteger(f.revision)&&f.revision>=0&&['solo-1','solo-2','ally-koda','full-broken-signal','completed'].includes(f.foundationStage);
export function createGameSession({host,readFoundation,readPets=null,readShatteredFront=null,openNode,openSurface,onFallback,readAccount=()=>null}){
 if(![readFoundation,openNode,openSurface,onFallback].every(f=>typeof f==='function'))throw Error('Native callbacks required');
 let disposed=false,suspended=false,busy=false,generation=0,foundation=null,petSnapshot=null,front=null,account=readAccount(),last='',view=null,queued=false;const listeners=new Set(),off=[];
 function checkAccount(){const next=readAccount();if(next!==account){account=next;foundation=null;petSnapshot=null;front=null;generation++;onFallback();return false}return true}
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
 const field=foundation?.fieldOps;
 const pressure=field?.region?.pressure;
 const currentPressure=(Number.isSafeInteger(pressure)&&pressure>=0&&pressure<=3&&
  field?.board?.cycleId===field?.region?.cycleId&&Number.isSafeInteger(field?.board?.cycleId)&&
  Number.isSafeInteger(field?.board?.nextRotationAt)&&field.board.nextRotationAt>Date.now()/1000) ? pressure : null;
 view.shatteredFront=front?{...front,personalPvePressure:currentPressure}:null;
 const key=JSON.stringify(view);if(key!==last){last=key;for(const fn of [...listeners])safe(()=>fn(view))}
 }
 function invalidate(){if(disposed||suspended||queued)return;queued=true;queueMicrotask(()=>{queued=false;publish()})}
 async function refresh(){if(disposed||suspended||!checkAccount())return;const ticket=++generation;foundation=null;petSnapshot=null;publish();const accept=()=>!disposed&&!suspended&&ticket===generation&&checkAccount();const f=Promise.resolve(safe(readFoundation)).then(x=>{if(accept()){foundation=validFoundation(x)?x:null;publish()}},()=>{});const p=readPets?Promise.resolve(safe(readPets)).then(x=>{if(accept()&&x&&typeof x==='object'&&!Array.isArray(x)){petSnapshot=x;publish()}},()=>{}):Promise.resolve();const s=readShatteredFront?Promise.resolve(safe(readShatteredFront)).then(x=>{if(accept()){front=parseFront(x);publish()}},()=>{if(accept()){front=null;publish()}}):Promise.resolve();await Promise.all([f,p,s])}
 for(const service of [host.MapRuntimeData,host.AHMap,host.WorldExploration,host.CTA]){const unsub=safe(()=>service?.subscribe?.(invalidate));if(typeof unsub==='function')off.push(unsub)}
 for(const [event,fn] of [['ah:profile-updated',refresh],['ah:pursuit-state-changed',invalidate]]){host.addEventListener?.(event,fn);off.push(()=>host.removeEventListener?.(event,fn))}
 publish();void refresh();
 return Object.freeze({subscribe(fn){if(disposed||typeof fn!=='function')return()=>{};listeners.add(fn);if(view)fn(view);return()=>listeners.delete(fn)},refresh,setSuspended(value){if(disposed||suspended===!!value)return;suspended=!!value;if(suspended)generation++;else void refresh()},
 async enter(region,id){if(disposed||suspended||busy||!Object.hasOwn(REGION_NODES,region)||!REGION_NODES[region].includes(id))return false;if(!checkAccount())return false;busy=true;try{const result=await(id==='world_exploration'?openSurface(id):openNode(id));return result!==false}catch{return false}finally{busy=false}},
 fallback(){if(!disposed)onFallback()},dispose(){if(disposed)return;disposed=true;generation++;foundation=null;petSnapshot=null;front=null;view=null;listeners.clear();for(const fn of off)safe(fn);off.length=0}});
}
