import {useLayoutEffect,useState} from "react";
import {useBattleStore} from "../store/battleStore";
import {isDeadAirRun,finishC11,loadC11State,type C11State,type SignedReport} from "../host/campaignC11";
import {c1Error,type Plan} from "../host/campaignC1";
import {C11_LINES} from "../data/op03C11Narrative";
import type {StoryLine} from "../data/op03Narrative";
import {OP03Cinematic} from "./OP03Cinematic";

const planName=(plan:Plan)=>plan==="direct-approach"?"Direct":"Staged";
const bearerName=(id:string)=>({"alpha":"Alpha","ally-02":"CNC","ally-03":"Shadow"} as Record<string,string>)[id]??id;

export function CampaignComms({lines,label="Pack Comms"}:{lines:readonly StoryLine[];label?:string}){
  const [at,setAt]=useState(0);
  if(at>=lines.length)return <button type="button" className="c1v-button c1v-secondary" onClick={()=>setAt(0)}>Replay dialogue</button>;
  const line=lines[at];
  return <div className="c11-comms" aria-label={label}>
    <p aria-live="polite"><strong>{line.speaker==="COMMS"?"Pack Comms":"Howler"}</strong><span>{line.en}</span></p>
    <div><button type="button" className="c1v-button c1v-secondary" onClick={()=>setAt(at+1)}>{at+1===lines.length?"Close dialogue":"Continue dialogue"}</button>
      {at+1<lines.length?<button type="button" className="c1v-button c1v-secondary" onClick={()=>setAt(lines.length)}>Skip dialogue</button>:null}</div>
  </div>;
}

export function SignedReportCard({report}:{report:SignedReport}){
  return <section className="c11-report" aria-label="Signed Report">
    <h3>Signed Report</h3>
    <div className="c11-report-status"><strong>REPORT · SIGNED</strong><strong>ROUTE · UNVERIFIED</strong></div>
    <p>Report signed. Route remains unverified.</p>
    <dl>
      <div><dt>Operation</dt><dd>03 · The Silent Route</dd></div>
      <div><dt>Approach</dt><dd>{planName(report.planId)}</dd></div>
      <div><dt>Recovered record</dt><dd>Authentic signature · Outdated report</dd></div>
      <div><dt>Signal observation</dt><dd>No relay signal from Blackglass Reach at inspected terminal</dd></div>
      <div><dt>Key recovery</dt><dd>Recovered · Bearer extracted ({bearerName(report.carrierId)})</dd></div>
      <div><dt>Cause</dt><dd>Unknown</dd></div>
    </dl>
    <details><summary>Review the final transmission</summary>
      <CampaignComms key={report.runId} lines={C11_LINES["SR-01"]} label="Final transmission"/>
    </details>
  </section>;
}

export function C11WarTable({state,selected,disabled}:{state:C11State;selected:Plan|null;disabled:boolean}){
  const enter=useBattleStore(s=>s.enterC11);
  const [confirm,setConfirm]=useState(false);
  const [abandoned,setAbandoned]=useState(false);
  const [pending,setPending]=useState(false);
  const a=state.activeAttempt;
  const stop=async()=>{
    if(!a||pending||disabled)return;
    setPending(true);setAbandoned(false);
    try{
      const result=await finishC11(state,"abandon",a);
      useBattleStore.setState({c11State:result.state,c1Error:null});
      setConfirm(false);setAbandoned(true);
    }catch(error){
      useBattleStore.setState({c1Error:c1Error(error)});
      try{useBattleStore.setState({c11State:await loadC11State()});}catch{}
    }finally{setPending(false);}
  };
  return <div className="c11-table">
    {!state.canonicalReport&&!a&&state.availableToStart?<CampaignComms lines={C11_LINES["DA-00"]} label="Dead Air planning"/>:null}
    {state.availableToStart&&selected&&!a?<button type="button" className="c1v-button" disabled={pending||disabled}
      onClick={()=>{setAbandoned(false);void enter(state,{planId:selected,mode:"CANONICAL"});}}>Deploy Dead Air · {planName(selected)}</button>:null}
    {state.canonicalReport?<SignedReportCard report={state.canonicalReport}/>:null}
    {state.simulationStartAvailable&&state.simulationPlanId&&!a?<div className="c11-report">
      <p>Tactical Simulation — alternate approach. Your recorded operation stays unchanged.</p>
      <button type="button" className="c1v-button c1v-secondary" disabled={pending||disabled}
        onClick={()=>void enter(state,{planId:state.simulationPlanId!,mode:"SIMULATION"})}>Simulate {planName(state.simulationPlanId)} approach</button>
    </div>:null}
    {a?<div className="c11-report"><p>{a.mode==="SIMULATION"?"Simulation":"Active attempt"} · {planName(a.planId)}</p>
      <button type="button" className="c1v-button" disabled={disabled||pending} onClick={()=>void enter(state)}>Resume Dead Air</button>
      {confirm?<div><p>Abandon this attempt? Its combat progress will be lost.</p>
        <button type="button" className="c1v-button c1v-secondary" disabled={disabled||pending} onClick={()=>setConfirm(false)}>Keep attempt</button>
        <button type="button" className="c1v-button c1v-secondary" disabled={disabled||pending} onClick={()=>void stop()}>Confirm abandon Dead Air</button>
      </div>:<button type="button" className="c1v-button c1v-secondary" disabled={disabled||pending} onClick={()=>setConfirm(true)}>Abandon Dead Air</button>}
    </div>:null}
    {abandoned?<p role="status">Attempt abandoned · server-confirmed.</p>:null}
  </div>;
}

export function DeadAirArrival(){
  const [run,setRun]=useState(()=>{
    const s=useBattleStore.getState();
    return s.c11ArrivalRunId&&s.c11ArrivalRunId===s.currentRunKey?s.c11ArrivalRunId:null;
  });
  useLayoutEffect(()=>{
    if(run&&useBattleStore.getState().c11ArrivalRunId===run)useBattleStore.setState({c11ArrivalRunId:null});
  },[run]);
  return run?<OP03Cinematic scene="dead-air" runId={run} onDismiss={()=>setRun(null)}/>:null;
}

export function DeadAirResults(){
  const run=useBattleStore(s=>s.currentRunKey);
  const r=useBattleStore(s=>s.c11Receipt);
  const report=useBattleStore(s=>s.c11State?.canonicalReport);
  const error=useBattleStore(s=>s.c1Error);
  const busy=useBattleStore(s=>s.busy);
  const settle=useBattleStore(s=>s.settleC11);
  const back=useBattleStore(s=>s.backToHub);
  const receipt=r?.runId===run&&isDeadAirRun(run)?r:null;
  const canonical=receipt?.action==="DEAD_AIR_CLEAR"&&report?.runId===run?report:null;
  return <section className="t-panel c1v c11-report" aria-label="Dead Air result">
    <h2>Dead Air</h2>
    {!receipt?<p role="status">Outcome not confirmed. Reconnect to recover the operation state.</p>:null}
    {receipt?.mode==="CANONICAL"&&receipt.outcome==="defeat"?<CampaignComms lines={C11_LINES["DA-06_FAILURE"]}/>:null}
    {receipt?.mode==="SIMULATION"?<p>Simulation {receipt.outcome==="victory"?"complete":"ended"}. Your recorded operation stays unchanged.</p>:null}
    {canonical?<><CampaignComms lines={C11_LINES["SR-01"]} label="Final transmission"/><SignedReportCard report={canonical}/></>:null}
    {error?<p role="alert">{error}</p>:null}
    {!receipt&&!busy?<button type="button" className="c1v-button" onClick={()=>void settle()}>Retry Dead Air confirmation</button>:null}
    <button type="button" className="c1v-button c1v-secondary" disabled={busy} onClick={back}>Return to War Table</button>
  </section>;
}
