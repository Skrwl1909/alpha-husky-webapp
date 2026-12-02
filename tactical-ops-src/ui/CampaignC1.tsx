import {useEffect,useState} from "react";
import {useBattleStore} from "../store/battleStore";
import {loadC1Preview,openC1Preview,finishC1,compareC1Plan,c1Error,type Plan} from "../host/campaignC1";

const plans = [
  {id:"direct-approach" as const,name:"DIRECT APPROACH",copy:"Reach the terminal sooner. Expect a more demanding extraction."},
  {id:"staged-approach" as const,name:"STAGED APPROACH",copy:"Absorb greater pressure during the approach. Prepare a safer extraction."},
];

export function C1CampaignCard(){
  const offer=useBattleStore(s=>s.progression?.campaignC1Preview);
  const p=useBattleStore(s=>s.c1Preview);
  const error=useBattleStore(s=>s.c1Error);
  const busy=useBattleStore(s=>s.busy);
  const enter=useBattleStore(s=>s.enterC1);
  const [pending,setPending]=useState(false);
  const [plan,setPlan]=useState<Plan|null>(null);
  const [confirm,setConfirm]=useState(false);
  const update=useBattleStore.setState;
  const refresh=async()=>{
    setPending(true);
    setPlan(null);setConfirm(false);
    try{update({c1Preview:await loadC1Preview(),c1Error:null});}
    catch(e){update({c1Error:c1Error(e),c1Preview:null});}
    finally{setPending(false);}
  };
  useEffect(()=>{
    if(!offer)return;
    let mounted=true;
    setPending(true);
    loadC1Preview().then(preview=>{if(mounted)update({c1Preview:preview,c1Error:null});})
      .catch(e=>{if(mounted)update({c1Preview:null,c1Error:c1Error(e)});})
      .finally(()=>{if(mounted)setPending(false);});
    return()=>{mounted=false;};
  },[offer?.version,offer?.activeRunId]);
  if(!offer)return null;
  const disabled=busy||pending;
  const mutate=async(action:"open"|"record"|"abandon")=>{
    if(!p||disabled)return;
    setPending(true);setPlan(null);setConfirm(false);update({busy:true,c1Error:null});
    try{
      const next=action==="open"?await openC1Preview(p):(await finishC1(p,action,action==="abandon"?p.resumeRunId!:undefined)).preview;
      update({c1Preview:next});
      await useBattleStore.getState().loadFoundationProgression();
    }catch(e){
      update({c1Error:c1Error(e)});
      try{update({c1Preview:await loadC1Preview()});}catch{}
    }finally{update({busy:false});setPending(false);}
  };
  return <section className="t-panel t-wt-section" aria-label="The Silent Route QA" data-campaign-c1="preview">
    <div className="t-wt-section-head"><div><div className="t-kicker">STORY CAMPAIGN · OPERATION 03 · QA RC1</div><h2 className="t-title">THE SILENT ROUTE</h2></div><strong>{p?.completed===2?"QA SLICE COMPLETE":"QA PREVIEW"}</strong></div>
    <div className="t-brief-block">
      <p>Beyond Dead Relay, a silent route leads towards an isolated terminal. Secure the approach before investigating the record.</p>
      <small>Server-authoritative · No XP, loot, currency or Atlas rewards</small>
    </div>
    {error?<p role="alert">{error}</p>:null}
    {pending?<p role="status">Syncing campaign…</p>:null}
    {!p&&!pending?<button className="t-btn" onClick={()=>void refresh()} disabled={disabled}>Refresh campaign</button>:null}
    {p?<div className="t-brief-grid">
      <div className="t-brief-block">
        <div className="t-kicker">01 · COMBAT</div><h3>COLD APPROACH</h3>
        <p>{p.completed>0?"SECURED · Server-confirmed":p.resumeRunId?"ATTEMPT ACTIVE":"Eliminate the patrol. Fixed QA squad: ALPHA / CNC / SHADOW."}</p>
        {!p.eligible?<small>LOCKED · Secure OP02 Dead Relay first.</small>:null}
        {!p.opened&&p.eligible?<button className="t-btn t-btn-primary" disabled={disabled||!p.enabled} onClick={()=>void mutate("open")}>Open campaign preview</button>:null}
        {p.resumeRunId?<><button className="t-btn t-btn-primary" disabled={disabled} onClick={()=>void enter(p)}>Resume Cold Approach</button>
          {confirm?<><p>Abandon this attempt? Its combat progress will be lost; campaign progress is unchanged.</p><button className="t-btn" disabled={disabled} onClick={()=>void mutate("abandon")}>Confirm abandon</button><button className="t-btn" disabled={disabled} onClick={()=>setConfirm(false)}>Keep attempt</button></>:<button className="t-btn" disabled={disabled} onClick={()=>setConfirm(true)}>Abandon attempt</button>}</>:null}
        {p.opened&&p.completed===0&&!p.resumeRunId?<><button className="t-btn t-btn-primary" disabled={disabled||!p.startAvailable} onClick={()=>void enter(p)}>Deploy Cold Approach</button>
          {!p.startAvailable?<small>{!p.enabled?"QA preview disabled.":!p.workerAvailable?"Combat worker unavailable.":"Resolve any existing operation before starting."}</small>:null}</>:null}
      </div>
      <div className="t-brief-block">
        <div className="t-kicker">02 · STORY</div><h3>UNVERIFIED RECORD</h3>
        {p.completed>0?<><p>The recovered record points towards an isolated terminal. Its authenticity, timing and meaning remain unverified. Inspect the terminal before drawing conclusions about the signal or route.</p>
          <p>{p.completed===2?"ACKNOWLEDGED · Server-confirmed":"RECORD AVAILABLE"}</p>
          {p.completed===1?<button className="t-btn t-btn-primary" disabled={disabled||!p.recordAvailable} onClick={()=>void mutate("record")}>Acknowledge record</button>:null}</>:<small>LOCKED · Secure Cold Approach.</small>}
      </div>
      <div className="t-brief-block">
        <div className="t-kicker">03 · TACTICAL DECISION</div><h3>DEAD AIR</h3>
        {p.completed===2?<><p>Compare the planned approaches. No deployment or plan is accepted in this build.</p>
          {plans.map(item=><div key={item.id} style={{marginBlock:"10px"}}><strong>{item.name}</strong><p>{item.copy}</p>
            <button className="t-btn" disabled={disabled||!p.enabled} onClick={async()=>{setPending(true);setPlan(null);try{setPlan(await compareC1Plan(p,item.id));update({c1Error:null});}catch(e){update({c1Error:c1Error(e)});}finally{setPending(false);}}}>Compare {item.id==="direct-approach"?"Direct":"Staged"}</button></div>)}
          {plan?<p role="status">{plan==="direct-approach"?"DIRECT":"STAGED"} · Comparison verified by server. Not accepted.</p>:null}</>:<small>LOCKED · Acknowledge the record first.</small>}
        <p><strong>DEPLOYMENT LOCKED · C1.1</strong></p>
      </div>
      <div className="t-brief-block"><div className="t-kicker">04 · STORY</div><h3>SIGNED REPORT</h3><small>LOCKED · Requires the verified Dead Air encounter.</small></div>
      <button className="t-btn" disabled={disabled} onClick={()=>void refresh()}>Refresh campaign</button>
    </div>:null}
  </section>;
}

export function C1CampaignResults(){
  const receipt=useBattleStore(s=>s.c1Receipt);
  const battle=useBattleStore(s=>s.battle);
  const error=useBattleStore(s=>s.c1Error);
  const busy=useBattleStore(s=>s.busy);
  const back=useBattleStore(s=>s.backToHub);
  const settle=useBattleStore(s=>s.settleC1);
  const won=receipt?.action==="COLD_CLEAR";
  return <div className="t-panel t-wt-section" aria-label="Cold Approach result" data-campaign-c1="result" style={{margin:"12px"}}>
    <div className="t-kicker">OP03 · COLD APPROACH · QA RC1</div>
    <h2 className="t-title">{receipt?(won?"APPROACH SECURED":"ATTEMPT DEFEATED"):"COMBAT ENDED · CONFIRMING RESULT"}</h2>
    <p>Round {battle.round} · {battle.units.filter(u=>u.team==="ally"&&!u.defeated).length} allies standing</p>
    <p>{receipt?(won?"Server-confirmed first clear. Read Unverified Record at the War Table.":"Server-confirmed defeat. Retry from the War Table."):"Only a confirmed server receipt can unlock campaign progress."}</p>
    <p><strong>REWARDS · NONE</strong></p>
    {error?<p role="alert">{error}</p>:null}
    {busy?<p role="status">Recording result…</p>:null}
    {!receipt&&!busy?<button className="t-btn t-btn-primary" onClick={()=>void settle()}>Retry confirmation</button>:null}
    <button className="t-btn t-btn-primary" disabled={busy} onClick={back}>Return to War Table</button>
    {!receipt?<small>If confirmation fails, refresh the War Table to recover the accepted run or recorded progress.</small>:null}
  </div>;
}
