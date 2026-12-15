import {useState} from "react";
import {getHost} from "../host/bridge";
import {useRewardCatalog,type RewardGuideModel} from "../host/useRewardCatalog";
import {offerStatus,sourceStatus} from "../../js/reward_guide_v1.js";

/** Curated existing goals, not an entitlement or a new catalogue. */
const goals = [
  ["badge:relay_sentinel","mastery"],
  ["badge:field-tested","field"],
  ["frame:tops_fracture_vanguard_frame","field"],
  ["frame:oracle_signal","campaign"],
  ["skin:shardborn_wardener","forge"],
] as const;
type Goal = typeof goals[number][1];

export function tacticalCollectionGoals(model:RewardGuideModel) {
  return goals.flatMap(([id,target])=>{
    const reward=model.reward(id);
    if (!reward || reward.status!=="registered") return [];
    const offers=model.offersForReward(id).filter(offer=>offer.grants.some(
      grant=>grant.rewardId===id && grant.quantityKind==="unlock"));
    const offer=offers.find(row=>offerStatus(model,row)==="Rule documented" &&
      model.source(row.sourceId)?.status==="conditional" &&
      sourceStatus(model,model.source(row.sourceId))==="Rule documented");
    const blocked=offers.some(row=>row.status==="blocked");
    return [{id,target,name:reward.name,owned:reward.owned,offer,blocked}];
  });
}

export function TacticalCollection({openGoal,canReviewMastery}:{
  openGoal:(goal:Goal)=>void;canReviewMastery:boolean;
}) {
  // Unmount on close so abandoned reads cannot paint a later visit.
  const [open,setOpen]=useState(false);
  return <details className="t-detail" aria-label="Collection and mastery"
    onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary>Collection &amp; mastery</summary>
    {open ? <CollectionContents openGoal={openGoal} canReviewMastery={canReviewMastery}/> : null}
  </details>;
}

function CollectionContents({openGoal,canReviewMastery}:{
  openGoal:(goal:Goal)=>void;canReviewMastery:boolean;
}) {
  const {state,check}=useRewardCatalog();
  const guide=getHost().openRewardGuide;
  const rows=state.status==="ready"?tacticalCollectionGoals(state.model):[];
  const next=rows.find(row=>row.owned===false && row.offer &&
    (row.target!=="mastery" || canReviewMastery) && (row.target!=="forge" || getHost().openForge));
  const owned=rows.filter(row=>row.owned===true);
  return <>
    <p>Review permanent honors you’ve earned and challenges that can unlock more.</p>
    <div className="t-wtv2-link-row">
      <button type="button" className="t-btn" disabled={state.status==="loading"}
        onClick={()=>void check()}>CHECK COLLECTION</button>
      {guide ? <button type="button" className="t-btn" onClick={guide}>FULL REWARD GUIDE</button> : null}
    </div>
    {state.status==="loading" ? <p role="status">Checking your collection…</p> : null}
    {state.status==="error" || state.status==="ready"&&!rows.length ?
      <p role="status">Collection details are unavailable. No ownership or reward has been inferred.</p> : null}
    {next ? <p><strong>One goal to work toward: {next.name}</strong><br/>
      <button type="button" className="t-btn" onClick={()=>openGoal(next.target)}>
        {({mastery:"REVIEW RELAY MASTERY",field:"VIEW FIELD OPS BOARD",campaign:"REVIEW CAMPAIGN",forge:"OPEN FORGE"})[next.target]}
      </button></p> : null}
    {owned.length ? <p>Owned · {owned.map(row=>row.name).join(" · ")}</p> : null}
    {rows.length ? <ul>{rows.map(row=><li key={row.id}>
      <strong>{row.name}</strong> · {row.owned===true?"Owned":row.owned===false?"Not earned":"Ownership unconfirmed"}
      {row.offer && row.owned!==true ? <><br/>{row.offer.condition}
        {row.offer.progress && row.offer.progress.target>1 ?
          <><br/>Recorded progress: {row.offer.progress.current}/{row.offer.progress.target}</> : null}</> : null}
      {!row.offer && row.owned!==true ? <><br/>{row.blocked?"Acquisition unavailable":"Unlock path not confirmed"}</> : null}
    </li>)}</ul> : null}
  </>;
}
