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
/** Only mounted with a verified run-matching receipt; never creates a settlement. */
export function FrontierOperationImpact({receipt}:{receipt:FieldResult}){
 const sector=sectorForMission(receipt.missionId);
 const [attempt,setAttempt]=useState(0);
 const [snapshot,setSnapshot]=useState<{scope:unknown[];runId:string;value:Impact|null}|null>(null);
 const [pending,setPending]=useState(false);
 useEffect(()=>{
  if(!sector)return;
  let alive=true;
  const scope=currentScope();
  setSnapshot(null);
  if(!scope){setPending(false);return;}
  setPending(true);
  const invalidate=()=>{if(!sameScope(scope)){alive=false;setSnapshot(null);setPending(false);}};
  window.addEventListener('ah:profile-updated',invalidate);
  window.addEventListener('ah:session-state-changed',invalidate);
  const onVisible=()=>{invalidate();};
  document.addEventListener('visibilitychange',onVisible);
  void readImpact(receipt.runId)
    .then(raw=>parseOperationImpact(raw,receipt))
    .then(value=>{if(alive&&sameScope(scope))setSnapshot({scope,runId:receipt.runId,value});},()=>{if(alive&&sameScope(scope))setSnapshot({scope,runId:receipt.runId,value:null});})
    .finally(()=>{if(alive&&sameScope(scope))setPending(false);});
  return ()=>{alive=false;window.removeEventListener('ah:profile-updated',invalidate);window.removeEventListener('ah:session-state-changed',invalidate);document.removeEventListener('visibilitychange',onVisible);};
 },[receipt.runId,receipt.missionId,receipt.recordedAt,receipt.victory,sector,attempt]);
 if(!sector)return null;
 const state=snapshot&&snapshot.runId===receipt.runId&&sameScope(snapshot.scope)?snapshot.value:null;
 const open=getHost().openWorldImpact;
 const latest=state?.shared&&state.shared.resolution>Date.now()/1000?state.shared:null;
 const reason=state?.reason==='not_eligible'&&receipt.victory?
   receipt.directiveTier==='advanced'?'Advanced victories do not award Shattered Front influence.':
   receipt.firstCycleSecure===false?'This was not a first clear of the mission in the active Field Ops rotation.':null:null;
 const resolves=latest?new Date(latest.resolution*1000).toISOString().slice(0,16).replace('T',' ')+' UTC':null;
 return <section className="t-fr-consequence t-fr-world-impact" aria-label="Shattered Front impact" data-contribution={state?.status??(pending?'checking':'unknown')}>
   <div className="t-kicker">SHATTERED FRONT · {SECTOR_NAME[sector]}</div>
   <strong>{state?.personal===true?'Personal sector objective secured':receipt.victory?'Operation recorded':'Operation result recorded'}</strong>
   <p>{pending?'Checking faction impact…':state?reason||contributionCopy(state):'Faction impact could not be confirmed for this operation.'}</p>
   {latest?<div className="t-fr-world-window"><small>CURRENT SHARED INFLUENCE · NOT A PERSONAL TOTAL</small><b>{FACTION_NAME[latest.faction]} · {latest.value}/2</b><p>{latest.value===2?'Threshold reached. Control is decided at resolution.':latest.value===1?'One more qualifying contribution is needed to reach the threshold.':'No influence recorded here for this faction in the current window.'}</p><small>RESOLVES {resolves}</small></div>:null}
   {state?.status==='not_recorded'&&state.personal===true?<small>Your personal sector objective is recorded independently.</small>:null}
   <div className="t-fr-world-actions">
    {open?<button className="t-btn" type="button" onClick={()=>{if(currentScope())open(sector);}}>VIEW WORLD IMPACT</button>:null}
    {!pending&&(!state||state.status==='pending'||state.status==='unknown')?<button className="t-btn t-btn-ghost" type="button" onClick={()=>setAttempt(v=>v+1)}>CHECK IMPACT AGAIN</button>:null}
   </div>
 </section>;
}
