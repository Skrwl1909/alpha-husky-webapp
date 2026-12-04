import {useEffect,useRef,useState} from "react";
import {FoundationProgressionError,request} from "../host/foundationProgression";
import {REPLAY_PREFIX,REPLAY_STATE,MISSIONS,parseReplay,replayModeLabel,replayReceipt,replayRewardLine,title,utc,itemName,equipmentReceipt} from "../../js/campaign_replay_model.js";

import type {ReplayMode,ReplayOperation,ReplayPick,ReplayBinding,ReplayReceipt} from "../host/campaignReplay";
const OP_LABELS={op01:"Broken Signal",op02:"The Dead Relay",op03:"The Silent Route"};
type ReplayModel=NonNullable<ReturnType<typeof parseReplay>>;

export function useReplay(active=true){
 const [state,setState]=useState<ReplayModel|null>(null);
 const seq=useRef(0);
 async function reload(){
  const token=++seq.current;
  try{const next=parseReplay(await request(REPLAY_STATE));if(token===seq.current)setState(next);}
  catch{if(token===seq.current)setState(null);}
 }
 function publish(next:ReplayModel){seq.current++;setState(next);}
 useEffect(()=>{if(active)void reload();else setState(null);return()=>{seq.current++;};},[active]);
 return {state,reload,publish};
}

export function ReplayReceiptCard({receipt}:{receipt:ReplayReceipt}){
 const gear=receipt.gear;
 const status=gear?.pendingId?"Sent to pending equipment":gear && /scrap|salvag|convert/i.test(gear.disposition)?"Salvage converted":"Collected";
 return <section className="t-replay-receipt" aria-label="Confirmed replay reward">
  <strong>Rewarded Replay · confirmed</strong>
  <span>{replayRewardLine(receipt.reward)}</span>
  {receipt.reward.shards>0?<small>Target slot: {title(receipt.targetSlot)}</small>:null}
  {gear?<p>Equipment: {itemName(gear.itemId)} · {status}{gear.expiresAt!=null?" · collect by "+utc(gear.expiresAt):""}</p>:null}
  <small>Receipt: {receipt.id}</small>
 </section>;
}

export function ReplayResult({run,confirmed,receipt}:{run:ReplayBinding;confirmed:boolean;receipt?:ReplayReceipt|null}){
 const {state}=useReplay(confirmed&&run.mode==="REPLAY_REWARDED"&&!receipt);
 const reward=receipt?.runId===run.runId&&receipt.missionId===run.missionId ? receipt
   :state?.receipts.find(row=>row.runId===run.runId&&row.missionId===run.missionId);
 if(!confirmed)return null;
 if(run.mode==="TRAINING")return <p className="t-replay-receipt">Training · no campaign replay rewards. Existing Loot &amp; Honors rules are unchanged.</p>;
 return reward?<ReplayReceiptCard receipt={reward}/>:<p className="t-replay-receipt">Rewarded Replay · check confirmed receipts at the War Table.</p>;
}

export function CampaignReplay({model,busy,openReplay,resumeReplay,abandonReplay}:{model:ReturnType<typeof useReplay>;busy:boolean;
 openReplay:(operationId:ReplayOperation,missionId:string,pick:ReplayPick)=>void;resumeReplay:(run:ReplayBinding)=>void;abandonReplay?:(run:ReplayBinding)=>void;}){
 const {state,publish}=model;
 const [choices,setChoices]=useState<Record<string,string>>({});
 const [modes,setModes]=useState<Record<string,ReplayMode>>({});
 const [pending,setPending]=useState("");
 const [message,setMessage]=useState("");
 const [abandon,setAbandon]=useState("");
 const [error,setError]=useState("");
 const busyRef=useRef(false),alive=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function collect(id:string){
  if(!state?.pendingGear.some(row=>row.id===id)||busyRef.current||busy)return;
  busyRef.current=true;setPending(id);setMessage("");setError("");
  try{
   const raw=await request(REPLAY_PREFIX+"collect",{pendingId:id});
   const next=parseReplay(raw);
   const confirmed=equipmentReceipt(raw.receipt);
   if(!next||next.pendingGear.some(row=>row.id===id)||confirmed?.pendingId!==id)throw Error("unconfirmed");
   if(alive.current){publish(next);setMessage(confirmed.disposition==="expired"?
    "Equipment expired · +"+confirmed.scrap+" Scrap confirmed.":"Equipment collected · server confirmed.");}
  }catch(error){if(alive.current)setError(error instanceof FoundationProgressionError&&error.code==="campaign_replay_backpack_full"?
   "Backpack full. Free a slot, then retry this item.":"Collection not confirmed. Refresh or retry the same item.");}
  finally{busyRef.current=false;if(alive.current)setPending("");}
 }
 if(!state||(!state.enabled&&!state.activeRun&&!state.pendingGear.length&&!state.receipts.length&&!state.equipmentReceipts.length))return null;
 const reward=state.reward;
 const running=state.activeRun as ReplayBinding|null;
 const withGear=reward&&state.enabled;
 return <section className="t-panel t-replay" aria-label="Campaign Replay" data-campaign-replay="phase-2">
  <header><span className="t-kicker">WAR TABLE / AFTER ACTION</span><h2>Campaign Replay</h2>
   <p>Return to secured operations without changing the story or awarding additional Atlas points.</p>
  </header>
  {state.enabled?<div className="t-replay-quota">
   <strong>{state.remaining} rewarded wins left</strong><span>{state.used} used of {state.available} this week</span>
   <small>Resets {utc(state.resetAt)} · unused wins roll over, up to 20 available.</small>
   {withGear?<small>{state.weeklyGearDropped?"Weekly equipment awarded. Pity pauses until reset.":`Account gear guarantee: ${state.gearPity} / ${reward.pityAt} eligible rolls · ${reward.equipmentChance*100}% gear chance`}.</small>:null}
  </div>:<p>New replay deployments are paused. Accepted runs, earned equipment and confirmed records remain available.</p>}
  {running?<div className="t-replay-quota"><strong>{replayModeLabel(running.mode)} · {MISSIONS[running.missionId]}</strong>
   <small>Target locked: {title(running.targetSlot)}</small><button type="button" disabled={busy||!!pending} className="t-btn" onClick={()=>resumeReplay(running)}>Resume accepted replay</button>
   {running.operationId==="op03"&&abandonReplay?<>{abandon!==running.runId
    ?<button type="button" className="t-btn" disabled={busy} onClick={()=>setAbandon(running.runId)}>Abandon replay</button>
    :<><p>Abandon this attempt? It will grant no campaign rewards.</p>
      <button type="button" className="t-btn" disabled={busy} onClick={()=>setAbandon("")}>Keep attempt</button>
      <button type="button" className="t-btn" disabled={busy} onClick={()=>{setAbandon("");abandonReplay(running);}}>Confirm abandon replay</button></>}</>:null}
  </div>:null}
  {state.enabled&&reward?<p className="t-replay-preview">Rewarded victory: {replayRewardLine(reward)}. One targeted shard every {reward.shardEvery}th rewarded win; Supply grants Rune Dust every {reward.runeDustEvery} rewarded wins per operation. Training never consumes quota or advances Supply or pity.</p>:null}
  <div className="t-replay-operations">
   {state.enabled&&state.operations.map(op=>op.unlocked?<details key={op.id} className="t-replay-track">
    <summary><strong>{OP_LABELS[op.id]}</strong><small>OP {op.id.slice(2)}</small></summary>
    <div className="t-replay-trackbody">
     {reward?<p>Supply progress: {op.supplyWins % reward.runeDustEvery}/{reward.runeDustEvery} · 1 Rune Dust at the next milestone.</p>:null}
     {op.id==="op01"?<p>Signal Commander keeps Loot &amp; Honors; there is no additional replay equipment roll.</p>:null}
     {op.id==="op03"?<p>Replay uses the recorded canonical route, never Tactical Simulation or Cinematic Archive.</p>:null}
     <label>Replay mode <select aria-label={"Replay mode for "+OP_LABELS[op.id]} disabled={!!running||busy||!state.remaining}
      value={state.remaining?(modes[op.id]??"REPLAY_REWARDED"):"TRAINING"}
      onChange={event=>setModes({...modes,[op.id]:event.target.value as ReplayMode})}>
      {state.remaining>0?<option value="REPLAY_REWARDED">Rewarded Replay</option>:null}<option value="TRAINING">Training</option>
     </select></label>
     <label>Target slot <select aria-label={"Target slot for "+OP_LABELS[op.id]} disabled={!!running||busy}
      value={choices[op.id]??op.defaultTargetSlot??""} onChange={event=>setChoices({...choices,[op.id]:event.target.value})}>
      <option value="">Select slot</option>{op.slots.map(slot=><option key={slot} value={slot}>{title(slot)}</option>)}
     </select><small>The accepted target cannot change during combat.</small></label>
     {op.missions.map(missionId=>{
      const targetSlot=choices[op.id]??op.defaultTargetSlot??"";
      const mode=state.remaining?(modes[op.id]??"REPLAY_REWARDED"):"TRAINING";
      return <button type="button" key={missionId} className="t-btn" disabled={busy||!!running||!op.slots.includes(targetSlot)}
       onClick={()=>openReplay(op.id,missionId,{mode,targetSlot})}>{replayModeLabel(mode)} · {MISSIONS[missionId]}</button>;
     })}
    </div>
   </details>:null)}
  </div>
  {state.pendingGear.length?<section className="t-replay-pending" aria-label="Pending replay equipment">
   <h3>Pending equipment</h3><p>Collect within seven days. Uncollected pieces convert to Scrap; expiry is handled by the server.</p>
   {state.pendingGear.map(row=><div key={row.id}><strong>{itemName(row.itemId)}</strong><small>{title(row.slot)} · expires {utc(row.expiresAt)}</small>
    <button type="button" className="t-btn" aria-label={"Collect "+itemName(row.itemId)} disabled={busy||!!pending} onClick={()=>void collect(row.id)}>
      {pending===row.id?"Confirming…":"Collect equipment"}</button></div>)}
  </section>:null}
  {state.equipmentReceipts.length?<details className="t-replay-track"><summary>Equipment collection and expiry</summary>
    <div className="t-replay-trackbody">{state.equipmentReceipts.slice(0,8).map(row=><div key={row.id}>
     <strong>{itemName(row.itemId)}</strong><p>{row.disposition==="expired"?"Expired · +"+row.scrap+" Scrap confirmed":"Collected"}</p>
     <small>Receipt: {row.id}</small>
    </div>)}</div>
   </details>:null}
  {error?<p role="alert">{error}</p>:null}{message?<p role="status">{message}</p>:null}
  {state.receipts.length?<details className="t-replay-track"><summary>Confirmed replay receipts</summary>
   <div className="t-replay-trackbody">{[...state.receipts].sort((a,b)=>b.awardedAt-a.awardedAt).slice(0,8).map(row=><ReplayReceiptCard key={row.id} receipt={row}/>)}</div>
  </details>:null}
 </section>;
}
