import { useEffect, useState } from 'react';
import type { FieldResult } from '../data/fieldOps';
import { getHost } from '../host/bridge';
import { contributionCopy, FACTION_NAME, parseOperationImpact, sectorForMission, SECTOR_NAME, type Impact } from './frontierOperationImpact';

type Identity = {privateScope?:()=>unknown[]|null;samePrivateScope?:(scope:unknown[])=>boolean};
const identity=()=> (window as unknown as {AHPlayerIdentity?:Identity}).AHPlayerIdentity;
const currentScope=()=>identity()?.privateScope?.()??null;
async function readImpact(runId:string):Promise<unknown>{
 const w=window as unknown as {apiPost?:unknown;S?:{apiPost?:unknown};AH?:{apiPost?:unknown}};
 const post=w.apiPost||w.S?.apiPost||w.AH?.apiPost;
 if(typeof post!=='function')throw Error('World state unavailable');
 return post('/webapp/tactical-foundation/shattered-front',{runId});
}
const sameScope=(scope:unknown[]|null)=>!!scope&&identity()?.samePrivateScope?.(scope)===true;
type View = {kind:'checking'} | {kind:'settled';value:Impact|null};
type Read = {
 scope:unknown[]; key:string; view:View; generation:number; inFlight:boolean;
 listeners:Set<(view:View)=>void>; timer:ReturnType<typeof setTimeout>|null;
};
const CHECKING:View={kind:'checking'};
const UNAVAILABLE:View={kind:'settled',value:null};
// Only the most recent operation is retained in memory, bound to the exact
// authenticated session. Never persist a private receipt or a shared snapshot.
let activeRead:Read|null=null;
const receiptKey=(r:FieldResult)=>JSON.stringify([r.runId,r.missionId,r.recordedAt,r.victory]);
const terminal=(view:View)=>view.kind==='settled'&&(view.value?.status==='recorded'||view.value?.status==='not_recorded');
function publish(entry:Read,view:View){
 entry.view=view;
 for(const listener of entry.listeners)listener(view);
}
function invalidate(entry:Read){
 if(activeRead!==entry&&entry.view===UNAVAILABLE)return;
 if(entry.timer!==null)clearTimeout(entry.timer);
 entry.timer=null;entry.generation++;entry.inFlight=false;
 if(activeRead===entry)activeRead=null;
 publish(entry,UNAVAILABLE);
}
function startRead(entry:Read,receipt:FieldResult){
 if(activeRead!==entry||!sameScope(entry.scope)||entry.inFlight||terminal(entry.view))return;
 entry.inFlight=true;
 const generation=++entry.generation;
 publish(entry,CHECKING);
 const finish=(value:Impact|null)=>{
  if(activeRead!==entry||generation!==entry.generation)return;
  if(!sameScope(entry.scope)){invalidate(entry);return;}
  if(entry.timer!==null)clearTimeout(entry.timer);
  entry.timer=null;entry.inFlight=false;
  // Advance the generation even on deadline: the original host read may
  // still complete after a retry. It must never update the newer view.
  entry.generation++;
  publish(entry,{kind:'settled',value});
 };
 // This is a read-only lookup, not a settlement. Keep a hung request
 // recoverable without issuing another request until the player retries.
 entry.timer=setTimeout(()=>finish(null),8000);
 void readImpact(receipt.runId).then(raw=>parseOperationImpact(raw,receipt)).then(finish,()=>finish(null));
}
function getRead(receipt:FieldResult,scope:unknown[]):Read{
 const key=receiptKey(receipt);
 if(activeRead?.key===key&&sameScope(activeRead.scope))return activeRead;
 if(activeRead)invalidate(activeRead);
 return activeRead={scope,key,view:CHECKING,generation:0,inFlight:false,listeners:new Set(),timer:null};
}
/** One read-only consequence per exact settled run. No settlement writes. */
export function FrontierOperationImpact({receipt}:{receipt:FieldResult}){
 const sector=sectorForMission(receipt.missionId);
 const key=receiptKey(receipt);
 const [binding,setBinding]=useState(()=>({key,scope:currentScope()}));
 const [snapshot,setSnapshot]=useState<{key:string;scope:unknown[]|null;view:View}>(()=>({
  key,scope:binding.scope,view:binding.scope&&activeRead?.key===key&&sameScope(activeRead.scope)?activeRead.view:binding.scope?CHECKING:UNAVAILABLE
 }));
 useEffect(()=>{
  if(!sector)return;
  if(binding.key!==key){setBinding({key,scope:currentScope()});return;}
  const scope=binding.scope;
  if(!scope){
   setSnapshot({key,scope,view:UNAVAILABLE});
   // A settled result can mount before the host exposes its authenticated
   // identity. The exact run lookup is still server-authorized when ready.
   const bindWhenReady=()=>{const next=currentScope();if(next)setBinding({key,scope:next});};
   window.addEventListener('ah:profile-updated',bindWhenReady);
   window.addEventListener('ah:session-state-changed',bindWhenReady);
   bindWhenReady();
   return ()=>{window.removeEventListener('ah:profile-updated',bindWhenReady);window.removeEventListener('ah:session-state-changed',bindWhenReady);};
  }
  if(!sameScope(scope)){setSnapshot({key,scope,view:UNAVAILABLE});return;}
  const entry=getRead(receipt,scope);
  const update=(view:View)=>setSnapshot({key,scope,view});
  entry.listeners.add(update);
  update(entry.view);
  // Coalesce remounts and duplicate callbacks. A confirmed result is
  // immutable for its exact run; a non-terminal failure remains retryable.
  if(entry.view.kind==='checking')startRead(entry,receipt);
  const checkScope=()=>{if(!sameScope(scope))invalidate(entry);};
  window.addEventListener('ah:profile-updated',checkScope);
  window.addEventListener('ah:session-state-changed',checkScope);
  document.addEventListener('visibilitychange',checkScope);
  return ()=>{
   entry.listeners.delete(update);
   window.removeEventListener('ah:profile-updated',checkScope);
   window.removeEventListener('ah:session-state-changed',checkScope);
   document.removeEventListener('visibilitychange',checkScope);
  };
 },[key,sector,binding]);
 if(!sector)return null;
 const validBinding=binding.key===key&&sameScope(binding.scope);
 const view=validBinding?(snapshot.key===key&&snapshot.scope===binding.scope?snapshot.view:CHECKING):UNAVAILABLE;
 const pending=view.kind==='checking';
 const confirmed=validBinding&&terminal(view);
 const state=view.kind==='settled'?view.value:null;
 const retry=()=>{
  if(!validBinding||!binding.scope||!sameScope(binding.scope))return;
  startRead(getRead(receipt,binding.scope),receipt);
 };
 const open=getHost().openWorldImpact;
 const latest=state?.shared&&state.shared.resolution>Date.now()/1000?state.shared:null;
 const reason=state?.reason==='not_eligible'&&receipt.victory?
   receipt.directiveTier==='advanced'?'Advanced victories do not award Shattered Front influence.':
   receipt.firstCycleSecure===false?'This was not a first clear of the mission in the active Field Ops rotation.':null:null;
 const resolves=latest?new Date(latest.resolution*1000).toISOString().slice(0,16).replace('T',' ')+' UTC':null;
 return <section className="t-fr-consequence t-fr-world-impact" aria-label="Shattered Front impact" aria-busy={pending} data-contribution={state?.status??(pending?'checking':'unknown')}>
   <div className="t-kicker">SHATTERED FRONT · {SECTOR_NAME[sector]}</div>
   <strong>FACTION INFLUENCE</strong>
   <p className={pending?undefined:"t-fr-world-status"} role="status" aria-atomic="true">{!validBinding?(binding.scope?'Player session changed. Reopen the result after reconnecting.':'Waiting for the authenticated player session.'):pending?'Checking faction impact…':state?reason||contributionCopy(state):'Faction impact could not be confirmed for this operation.'}</p>
   {validBinding&&!pending?<div className="t-fr-world-window"><small>SHARED INFLUENCE AT CHECK · NOT A PERSONAL TOTAL</small>
     {latest?<><b>{FACTION_NAME[latest.faction]} · {latest.value}/2</b><p>{latest.value===2?'Threshold reached. Control is decided at resolution.':latest.value===1?'One more qualifying contribution is needed to reach the threshold.':'No influence recorded here for this faction in the current window.'}</p><small>RESOLVES {resolves}</small></>:<b>Not confirmed</b>}
   </div>:null}
   {!pending?<small className="t-fr-world-personal">{state?.personal===true?'Your personal sector objective is recorded independently.':null}</small>:null}
   {!pending?<div className="t-fr-world-actions">
    {open&&confirmed?<button className="t-btn" type="button" onClick={()=>{if(validBinding&&sameScope(binding.scope))open(sector);}}>VIEW WORLD IMPACT</button>:null}
    {validBinding&&!pending&&(!state||state.status==='pending'||state.status==='unknown')?<button className="t-btn t-btn-ghost" type="button" onClick={retry}>CHECK IMPACT AGAIN</button>:null}
   </div>:null}
 </section>;
}
