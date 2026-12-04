import {useEffect, useRef, useState, type ReactNode} from "react";
import {request} from "../host/foundationProgression";
import {LADDER_STATE,LADDER_CLAIM,OPERATIONS,parseLadderResponse,receiptForRun,rewardLine,slotLabel,visibleRewardLabel} from "../../js/campaign_ladder_model.js";

type LadderState = NonNullable<ReturnType<typeof parseLadderResponse>>;
type Row = LadderState["rewards"][number];

export function useCampaignLadder(active = true) {
  const [state,setState] = useState<LadderState|null>(null);
  const seq = useRef(0);
  async function reload() {
    const id = ++seq.current;
    try {
      const next = parseLadderResponse(await request(LADDER_STATE));
      if(id === seq.current) setState(next);
      return next;
    } catch {
      // Old or disconnected backends must not interrupt the rest of the War Table.
      if(id === seq.current) setState(null);
      return null;
    }
  }
  useEffect(()=>{
    if(active) void reload();
    else setState(null);
    return ()=>{seq.current++;};
  },[active]);
  function publish(next: LadderState) {
    // A slower state read must not replace a more recent confirmed claim response.
    ++seq.current;
    setState(next);
  }
  return {state, reload, publish};
}

export function CampaignLadder({model,onClaimed}:{
  model: ReturnType<typeof useCampaignLadder>;
  onClaimed: () => void;
}) {
  const {state,publish} = model;
  const [choices,setChoices] = useState<Record<string,string>>({});
  const [uncertain,setUncertain] = useState<{id:string;slot?:string}|null>(null);
  const [busy,setBusy] = useState(false);
  const [opened,setOpened] = useState<boolean|null>(null);
  const [error,setError] = useState(false);
  const pending = useRef(false);
  const alive = useRef(false);
  useEffect(()=>{alive.current=true;return ()=>{alive.current=false;};},[]);

  async function claim(row:Row) {
    if(!state?.enabled || row.status !== "claimable" || pending.current) return;
    const slot = choices[row.id];
    if(row.slots.length && !row.slots.includes(slot)) return;
    if(uncertain && (row.id !== uncertain.id || slot !== uncertain.slot)) return;
    pending.current = true;
    setBusy(true);
    setError(false);
    try {
      const next = parseLadderResponse(await request(LADDER_CLAIM, {rewardId:row.id, ...(slot ? {slot} : {})}));
      const confirmed = next?.rewards.find(reward=>reward.id === row.id && reward.status === "claimed")?.receipt;
      if(!next || !confirmed || confirmed.slot !== slot) throw new Error("missing_claim_receipt");
      if(alive.current) {
        publish(next);
        setUncertain(null);
        setOpened(true);
        onClaimed();
      }
    } catch {
      // This request may already have committed. Until the next fresh read, only
      // resend the exact same choice; the server is the source of truth.
      if(alive.current) {
        setUncertain({id:row.id,slot});
        setError(true);
      }
    } finally {
      pending.current = false;
      if(alive.current) setBusy(false);
    }
  }

  if(!state || (!state.enabled && !state.rewards.length)) return null;
  const retryLock = uncertain && state.rewards.some(row=>row.id===uncertain.id && row.status==="claimable");
  const eligible = state.rewards.filter(row=>row.status === "claimable").length;
  return <details className="t-panel t-ladder" data-campaign-ladder="phase-1" open={opened ?? eligible > 0} onToggle={event=>setOpened(event.currentTarget.open)}>
    <summary><strong>Campaign Rewards</strong><span>{eligible ? eligible + " ready to claim" : state.enabled ? "First clears & caches" : "Claim history"}</span></summary>
    <p>{state.enabled
      ? "One-time rewards for verified first clears and completed operations. Archive and Tactical Simulation award nothing."
      : "New claims are paused. Confirmed rewards remain yours."}</p>
    {error?<p role="alert">Claim not confirmed. Retry the same choice or refresh Campaign Rewards.</p>:null}
    {error?<button type="button" className="t-btn" disabled={busy} onClick={()=>{void model.reload().then(next=>{
      if(alive.current && next && next.rewards.some(row=>row.id===uncertain?.id && row.status==="claimed")){setUncertain(null);setError(false);onClaimed();}
    });}}>Refresh Campaign Rewards</button>:null}
    {OPERATIONS.map(operationId=>{
      const rows=state.rewards.filter(row=>row.operationId===operationId);
      return rows.length ? <section key={operationId} aria-label={"Operation "+operationId.slice(2)+" rewards"}>
        <h3>Operation {operationId.slice(2)}</h3>
        <ul>{rows.map(row=>{
          const available = state.enabled && row.status === "claimable";
          const locked = busy || Boolean(retryLock && uncertain?.id!==row.id);
          const currentSlot=choices[row.id] || "";
          return <li key={row.id} data-reward-id={row.id}>
            <div><strong>{visibleRewardLabel(row)}</strong><small>{row.status === "claimed" ? "Confirmed" : available ? "Ready to claim" : "Preview · not earned"}</small></div>
            <span>{rewardLine(row.receipt?.reward || row.reward,row.receipt?.slot)}</span>
            {!available && !row.receipt && row.slots.length ? <small>Choose one: {row.slots.map(slotLabel).join(" / ")}</small> : null}
            {row.receipt ? <small>Confirmed receipt: {row.receipt.id}</small> : null}
            {available && row.slots.length ? <label>
              Choose one slot
              <select aria-label={"Choose slot for " + row.label} value={currentSlot} disabled={locked || Boolean(retryLock)}
                onChange={event=>setChoices({...choices,[row.id]:event.target.value})}>
                <option value="">Select slot</option>
                {row.slots.map(slot=><option key={slot} value={slot}>{slotLabel(slot)}</option>)}
              </select>
              <small>The slot is permanent after confirmation.</small>
            </label> : null}
            {available ? <button type="button" className="t-btn" disabled={locked || Boolean(row.slots.length&&!currentSlot)}
                aria-label={(retryLock && uncertain?.id===row.id ? "Retry " : "Claim ") + row.label}
                onClick={()=>void claim(row)}>{busy ? "Checking…" : retryLock && uncertain?.id===row.id ? "Retry claim" : "Claim reward"}</button> : null}
          </li>;
        })}</ul>
      </section> : null;
    })}
  </details>;
}

/** Only a server receipt matching this verified, canonical victory is shown. */
export function CampaignLadderResult({runId,rewardId,fallback = null}:{
  runId: string;
  rewardId: string;
  fallback?: ReactNode;
}) {
  const {state}=useCampaignLadder(Boolean(runId));
  const row=receiptForRun(state,rewardId,runId);
  return row ? <div className="t-ladder-result" role="status" aria-label="Confirmed campaign reward">
    <strong>First-clear reward confirmed</strong>
    <span>{rewardLine(row.reward,row.slot)}</span>
    <small>Receipt: {row.id}</small>
  </div> : <>{!state?.enabled ? fallback : null}</>;
}
