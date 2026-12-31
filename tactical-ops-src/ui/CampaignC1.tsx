import {permanentProtocol} from "../data/permanentSkillSpecializations";
import {CampaignLadderResult} from "./CampaignLadder";
import {loadC11State} from "../host/campaignC11";
import {C11PlanningTransmission,C11WarTable} from "./CampaignC11";
import {LegacyChapterRecovery} from "./LegacyChapterRecovery";
import {FoundationProgressionError} from "../host/foundationProgression";
import {settlementGuidance,unresolvedOperation} from "../host/operationAuthority";
import {getMissionDef} from "../data/operations";
import {useEffect,useLayoutEffect,useState,type ReactNode} from "react";
import {useBattleStore} from "../store/battleStore";
import {loadC1Preview,openC1Preview,finishC1,compareC1Plan,c1Error,type Plan} from "../host/campaignC1";

import {OP03Cinematic} from "./OP03Cinematic";
import {CampaignTransmission} from "./CampaignTransmission";
import {OP03_LINES} from "../data/op03Narrative";

export function C1ArrivalCinematic(){
  const [runId,setRunId]=useState(()=>{
    const s=useBattleStore.getState();
    return s.c1ArrivalRunId===s.currentRunKey?s.c1ArrivalRunId:null;
  });
  useLayoutEffect(()=>{
    if(runId&&useBattleStore.getState().c1ArrivalRunId===runId){
      useBattleStore.setState({c1ArrivalRunId:null});
    }
  },[runId]);
  return runId?<OP03Cinematic scene="arrival" runId={runId} onDismiss={()=>setRunId(null)}/>:null;
}

const ART_ROOT="/images/tactical_ops/presentation/campaign/op03/";
const art={
  operation:"op03-silent-route-key-art.webp",
  cold:"op03-c01-cold-approach.webp",
  victory:"op03-c01-victory.webp",
  defeat:"op03-c01-defeat.webp",
  record:"op03-c02-unverified-record.webp",
  direct:"op03-c03-direct-approach.webp",
  staged:"op03-c03-staged-approach.webp",
  report:"op03-c04-signed-report.webp",
} as const;

const plans = [
  {id:"direct-approach",name:"Direct Approach",label:"Direct",art:"direct",copy:"Reach the terminal sooner. Expect a more demanding extraction."},
  {id:"staged-approach",name:"Staged Approach",label:"Staged",art:"staged",copy:"Face more pressure on the way in. Expect an easier extraction."},
] as const;

function Scene({name,lazy=false}:{name:keyof typeof art;lazy?:boolean}){
  return <img className="c1v-scene" src={ART_ROOT+art[name]} alt="" decoding="async"
    loading={lazy?"lazy":"eager"} onError={e=>{e.currentTarget.hidden=true;}}/>;
}

function Header({title,scene,chapter,badge="Campaign"}:{
  title:string;scene:keyof typeof art;chapter?:string;badge?:string;
}){
  return <header className="c1v-hero">
    <Scene key={scene} name={scene}/>
    <div className="c1v-folio"><span>Operation 03{chapter?" / "+chapter:""}</span><span>{badge}</span></div>
    <div className="c1v-heading"><span>Blackglass Reach</span><h2>{title}</h2>
      {title!=="The Silent Route"?<p>The Silent Route</p>:null}</div>
  </header>;
}

function Brief({label,title,children}:{label:string;title:string;children?:ReactNode}){
  return <div className="c1v-brief"><span>{label}</span><h3>{title}</h3>{children}</div>;
}

function Route({count,current,finalStatusUnknown=false}:{count:number;current:number;finalStatusUnknown?:boolean}){
  return <div className="c1v-route" aria-label="Operation progress">
    <div className="c1v-route-heading"><span>Operation route</span><strong>{finalStatusUnknown ? "2 confirmed · final status unavailable" : `${count} / 4 complete`}</strong></div>
    <ol>{["Cold Approach","Unverified Record","Dead Air","Signed Report"].map((name,i)=>{
      const done=i<count;
      const active=i===current;
      const unknown=finalStatusUnknown&&i>=2;
      return <li key={name} data-status={done?"done":unknown?"locked":active?"current":"locked"} aria-current={active&&!unknown?"step":undefined}>
        <span>{String(i+1).padStart(2,"0")} · {done?"Done":unknown?"Unconfirmed":active?i===2?"Compare":"Current":"Locked"}</span><strong>{name}</strong>
      </li>;
    })}</ol>
  </div>;
}

function Action({children,disabled,onClick,secondary=false,pressed}:{
  children:ReactNode;disabled:boolean;onClick:()=>void;secondary?:boolean;pressed?:boolean;
}){
  return <button type="button" className={secondary?"c1v-button c1v-secondary":"c1v-button"}
    disabled={disabled} onClick={onClick} aria-pressed={pressed}>{children}</button>;
}

export function C1CampaignCard({ladderEnabled=false,replayResumeAvailable=false,refreshReplay}:{
  ladderEnabled?:boolean;replayResumeAvailable?:boolean;refreshReplay?:()=>void;
}={}){
  const progression=useBattleStore(s=>s.progression);
  const offer=progression?.campaignC1Preview;
  const staleRunHint=useBattleStore(s=>s.progressionError===settlementGuidance("run_not_active"));
  const p=useBattleStore(s=>s.c1Preview);
  const deadAir=useBattleStore(s=>s.c11State?.campaignRevision===s.c1Preview?.revision?s.c11State:null);
  const error=useBattleStore(s=>s.c1Error);
  const busy=useBattleStore(s=>s.busy);
  const enter=useBattleStore(s=>s.enterC1);
  const [pending,setPending]=useState(false);
  const [plan,setPlan]=useState<Plan|null>(null);
  const [confirm,setConfirm]=useState(false);
  const [recordScene,setRecordScene]=useState(false);
  const [conflictSeen,setConflictSeen]=useState(false);
  const update=useBattleStore.setState;
  const refresh=async()=>{
    setPending(true);
    setPlan(null);setConfirm(false);
    try{
      // Refresh the Foundation projection as well: it owns accepted runs
      // outside OP03 and is the only way to reconcile a stale global hint.
      const store=useBattleStore.getState();
      refreshReplay?.();
      await store.loadFoundationProgression();
      const preview=await loadC1Preview();
      update({c1Preview:preview,c1Error:null});
      if(preview.eligible)try{
        const status=await loadC11State();
        update({c11State:status});
        if(status.availableToStart||status.blockingMode===null)setConflictSeen(false);
      }catch{update({c11State:null});}
      else {update({c11State:null});setConflictSeen(false);}
    }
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
  },[offer?.version,offer?.activeRunId,progression?.revision]);
  useEffect(()=>{
    if(!offer||!p?.eligible)return;
    let current=true;
    void loadC11State().then(state=>{if(current)update({c11State:state});})
      .catch(()=>{if(current)update({c11State:null});});
    return()=>{current=false;};
  },[offer?.version,offer?.activeRunId,p?.eligible,p?.completed,p?.revision,progression?.revision]);
  const c11=Boolean(deadAir&&(deadAir.newStartsEnabled||deadAir.availableToStart||deadAir.activeAttempt||deadAir.canonicalReport));
  const activeHowl=progression?.lastHowl?.status==="ACTIVE" ? progression.lastHowl : null;
  const pausedHowl=activeHowl?.newStartsEnabled===false;
  const activeRun=unresolvedOperation(progression);
  const blockMode=deadAir?.blockingMode;
  const legacyChapter=progression?.chapterActiveMission?.recovery==="abandon_only";
  const savedField=blockMode==="field_ops" ? progression?.fieldOps?.activeMissionRun : null;
  const savedFieldMission=savedField ? getMissionDef(savedField.missionId) : null;
  const blocked=Boolean(p?.eligible&&!p.resumeRunId&&!deadAir?.activeAttempt&&
    (blockMode||activeRun||conflictSeen||deadAir?.availabilityReason==="mission_run_active"));
  const recordReady=Boolean(offer&&p?.eligible&&p.opened&&p.completed===1&&p.recordAvailable);
  useEffect(()=>{if(!recordReady)setRecordScene(false);},[recordReady]);
  if(!offer)return null;
  const disabled=busy||pending||Boolean(p&&progression&&p.progressionRevision<progression.revision);
  const mutate=async(action:"open"|"record"|"abandon")=>{
    if(!p||disabled)return;
    setPending(true);setPlan(null);setConfirm(false);update({busy:true,c1Error:null});
    try{
      const next=action==="open"?await openC1Preview(p):(await finishC1(p,action,action==="abandon"?p.resumeRunId!:undefined,permanentProtocol(useBattleStore.getState().progression))).preview;
      update({c1Preview:next});
      await useBattleStore.getState().loadFoundationProgression();
    }catch(e){
      update({c1Error:c1Error(e)});
      if(e instanceof FoundationProgressionError&&e.code==="mission_run_active"){
        setConflictSeen(true);
        void useBattleStore.getState().loadFoundationProgression();
      }
      try{update({c1Preview:await loadC1Preview()});}catch{}
    }finally{update({busy:false});setPending(false);}
  };
  // Present the exact existing actions. The store/host still own access, writes and receipts.
  const ready=Boolean(p?.opened&&p.eligible);
  const count=deadAir?.canonicalReport&&p?.completed===2?4:p?.completed??0;
  const current=ready&&p&&count<4?p.completed:-1;
  const record=p?.completed===1;
  const compare=p?.completed===2;
  const cold=current===0||Boolean(p?.resumeRunId);
  const scene=record?"record":cold?"cold":"operation";
  const title=compare&&deadAir?.canonicalReport?"Signed Report":compare?"Dead Air":record?"Unverified Record":cold?"Cold Approach":"The Silent Route";
  const choosePlan=async(id:Plan)=>{
    if(!p||disabled)return;
    setPending(true);setPlan(null);
    try{setPlan(await compareC1Plan(p,id));update({c1Error:null});}
    catch(e){
      update({c1Error:c1Error(e)});
      if(e instanceof FoundationProgressionError&&e.code==="mission_run_active"){
        setConflictSeen(true);
        void useBattleStore.getState().loadFoundationProgression();
        try{update({c11State:await loadC11State()});}catch{}
      }
    }
    finally{setPending(false);}
  };

  const resumeBlocker=()=>{
    const store=useBattleStore.getState(), canonical=store.progression;
    if(canonical?.lastHowl?.status==="ACTIVE"&&canonical.lastHowl.runId) {
      void store.openLastHowl("state",canonical.lastHowl.runId);return;
    }
    if(canonical?.signalTrials?.activeRun){store.openTrialBrief(canonical.signalTrials.activeRun.level);return;}
    if(canonical?.chapterActiveMission){store.openChapterBrief();return;}
    if(canonical?.counterstrike?.activeRunId){store.openCounterstrikeBrief();return;}
    if(blockMode==="campaign_replay"){
      const resume=document.querySelector<HTMLButtonElement>("#tacticalOpsRoot [data-campaign-replay-resume]");
      if(resume){resume.scrollIntoView({block:"center"});resume.focus({preventScroll:true});return;}
      void refresh();return;
    }
    const run=unresolvedOperation(canonical);
    if(run&&getMissionDef(run.missionId)){store.openOperationBrief(run.missionId);return;}
    void refresh();
  };
  const visibleBlocker=blockMode==="campaign_replay"?replayResumeAvailable:
    Boolean(activeHowl||progression?.signalTrials?.activeRun||progression?.chapterActiveMission||
      progression?.counterstrike?.activeRunId||(activeRun&&getMissionDef(activeRun.missionId)));
  const blockedCopy=activeHowl||blockMode==="last_howl"
    ? pausedHowl ? "Your paused Last Howl run is still active. Review it to choose whether to keep or abandon it."
      : "A Last Howl run is already active. Resolve it before starting a campaign mission."
    : blockMode==="campaign_replay"&&!replayResumeAvailable
      ? "The server reports an unresolved campaign replay. Refresh the War Table to check its resume status."
      : savedFieldMission
        ? `Field Ops · ${savedFieldMission.name} is still active. Open its saved brief to resume with the accepted squad.`
        : "A server-accepted attempt is still active. Resolve it before starting another mission.";
  const unavailableCopy=deadAir?.availabilityReason==="campaign_combat_unavailable"
    ? "Dead Air combat is temporarily unavailable. Refresh to check again."
    : deadAir?.availabilityReason==="feature_disabled"
      ? "New Dead Air deployments are currently unavailable. You can still compare approaches."
      : deadAir?.availabilityReason==="campaign_predecessor_missing"
        ? "Secure The Dead Relay to unlock Dead Air."
        : deadAir?.availabilityReason==="campaign_beat_locked"
          ? "Dead Air is not ready for deployment yet. Refresh campaign to check your recorded steps."
          : "Dead Air deployment is not currently available. Refresh campaign to check again.";

  return <section className="t-panel t-wt-section c1v" data-campaign-c1="preview"
    data-tone={record?"record":"field"} aria-label="The Silent Route">
    <Header title={title} scene={scene} chapter={current>=0?String(current+1).padStart(2,"0"):undefined}
      badge={deadAir?.canonicalReport?"Operation complete":c11?"Operation 03":compare&&!deadAir?"Status not confirmed":p?.completed===2?"Planning":"Campaign"}/>
    <div className="c1v-body">
      {error?<p className="c1v-feedback" role="alert">{error}</p>:null}
      {pending?<p className="c1v-status" role="status">Syncing campaign…</p>:null}
      {blocked?<Brief label="Accepted run" title="Resolve your saved attempt first">
        {legacyChapter ? <LegacyChapterRecovery disabled={busy||pending}/> : <>
          <p>{blockedCopy}</p>
          <Action secondary disabled={disabled} onClick={resumeBlocker}>
            {pausedHowl?"Review paused Last Howl":activeHowl?"Resume Last Howl":visibleBlocker?"Review accepted run":"Refresh War Table and campaign"}
          </Action>
        </>}
      </Brief>:(!p?.opened&&staleRunHint?<Brief label="Refresh required" title="Check your last recorded attempt">
        <p>Refresh your War Table and campaign state before opening a new operation.</p>
        <Action secondary disabled={disabled} onClick={()=>void refresh()}>Refresh War Table and campaign</Action>
      </Brief>:null)}
      {!p&&!pending?<><Brief label="Campaign status" title="Campaign unavailable"><p>Refresh to recover the latest operation status.</p></Brief>
        <Action disabled={disabled} onClick={()=>void refresh()}>Refresh campaign</Action></>:null}
      {p?<>
        {!p.eligible?<Brief label="Operation locked" title="Complete The Dead Relay first"><p>Secure Operation 02 to open this route.</p></Brief>:null}
        {!p.opened&&p.eligible?<Brief label="Operation briefing" title="Beyond the Dead Relay"><p>An isolated terminal lies beyond a guarded approach.</p>
          {!p.enabled?<p>Deployment is unavailable.</p>:null}</Brief>:null}
        {(cold||p.resumeRunId)&&!record&&!compare?<><Brief
          label={p.resumeRunId?"Attempt in progress":"Mission objective"}
          title={p.resumeRunId?"Your squad is still in the field":"Eliminate the patrol"}>
          <p>{p.resumeRunId?"Return to the same attempt.":"Clear the local approach. The rest of the route remains unverified."}</p>
        </Brief><p className="c1v-squad">Squad <strong>Howler / CNC / Shadow</strong></p></>:null}
        {ready&&current===0&&!p.resumeRunId?<CampaignTransmission id="cold-prologue" title="Cold Approach" lines={OP03_LINES.prologue}/>:null}
        {record?<Brief label="Record available" title="The record points to an isolated terminal">
          <p>Its authenticity, timing and meaning remain unverified. Acknowledging the record does not verify the signal or route.</p>
        </Brief>:null}
        {recordReady?<CampaignTransmission id="record-discovery" title="Unverified Record" lines={OP03_LINES.record}/>:null}
        {compare&&!deadAir?.canonicalReport&&!deadAir?.activeAttempt?<>{c11&&deadAir?<C11PlanningTransmission state={deadAir}/>:null}<Brief label={c11?"Deployment planning":"Planning only"} title={c11?"Choose an approach":"Two approaches. No deployment."}>
          <p>{blocked?"A saved attempt must be resolved before planning another deployment.":"Record acknowledged. Compare the approaches before choosing one."}</p></Brief>
          <div className="c1v-plans">{plans.map(item=><div className="c1v-plan" key={item.id} data-viewed={plan===item.id}>
            <div className="c1v-plan-art"><Scene name={item.art} lazy/></div>
            <div className="c1v-plan-body"><h3>{item.name}</h3><p>{item.copy}</p>
              <Action secondary disabled={disabled||!p.enabled||blocked} pressed={plan===item.id}
                onClick={()=>void choosePlan(item.id)}>Compare {item.label}</Action></div>
          </div>)}</div>
          {plan?<p className="c1v-status" role="status">{plan==="direct-approach"?"DIRECT":"STAGED"} · Comparison verified by server. Not accepted.</p>:null}
          {!deadAir?.availableToStart&&!blocked?<><p className="c1v-lock-note">{unavailableCopy}</p>
          <aside className="c1v-report" aria-label="Signed Report locked">
            <div className="c1v-report-art"><Scene name="report" lazy/></div>
            <span><strong>Signed Report</strong><small>Locked · Requires a verified Dead Air encounter.</small></span>
          </aside></>:null}
        </>:null}
        {compare&&c11&&deadAir?<C11WarTable state={deadAir} selected={plan} disabled={disabled||blocked}/>:null}
        {!p.opened&&p.eligible?<Action disabled={disabled||!p.enabled||blocked||staleRunHint} onClick={()=>void mutate("open")}>Open operation</Action>:null}
        {p.resumeRunId?<><Action disabled={disabled} onClick={()=>void enter(p)}>Resume Cold Approach</Action>
          {confirm?<div className="c1v-confirm"><p>Abandon this attempt? Its combat progress will be lost; campaign progress is unchanged.</p>
            <div className="c1v-action-row"><Action secondary disabled={disabled} onClick={()=>setConfirm(false)}>Keep attempt</Action>
              <Action secondary disabled={disabled} onClick={()=>void mutate("abandon")}>Confirm abandon</Action></div>
          </div>:<Action secondary disabled={disabled} onClick={()=>setConfirm(true)}>Abandon attempt</Action>}</>:null}
        {p.opened&&p.completed===0&&!p.resumeRunId?<><Action disabled={disabled||!p.startAvailable||blocked}
          onClick={()=>void enter(p)}>Deploy Cold Approach</Action>
          {!p.startAvailable&&!blocked?<p className="c1v-lock-note">{!p.enabled?"Deployment is unavailable.":!p.workerAvailable?"Combat worker unavailable.":"Resolve any existing operation before starting."}</p>:null}</>:null}
        {p.completed===1?<Action disabled={disabled||!p.recordAvailable||blocked}
          onClick={()=>void mutate("record")}>Acknowledge record</Action>:null}
        {recordReady?<Action secondary disabled={disabled} onClick={()=>setRecordScene(true)}>Watch discovery scene</Action>:null}
        {recordReady&&recordScene?<OP03Cinematic scene="record" onDismiss={()=>setRecordScene(false)}/>:null}
        {ladderEnabled ? <p className="c1v-meta">First-clear rewards and the Operation Cache are recorded in Campaign Rewards.</p>
          : <p className="c1v-meta">No campaign rewards are available for this operation right now.</p>}
      </>:null}
    </div>
    {p?<><Route count={count} current={current} finalStatusUnknown={compare&&!deadAir}/><div className="c1v-tools">
      <Action secondary disabled={disabled} onClick={()=>void refresh()}>Refresh campaign</Action>
    </div></>:null}
  </section>;
}

export function C1CampaignResults(){
  // The host verifies request ID, outcome and run ID before the store accepts settlement.
  // Never let a pending, rejected or different run's result change this presentation.
  const receipt=useBattleStore(s=>{
    const r=s.c1Receipt;
    return r && r.runId===s.currentRunKey &&
      (r.action==="COLD_CLEAR"||r.action==="COLD_DEFEAT") ? r : null;
  });
  const battle=useBattleStore(s=>s.battle);
  const error=useBattleStore(s=>s.c1Error);
  const busy=useBattleStore(s=>s.busy);
  const back=useBattleStore(s=>s.backToHub);
  const settle=useBattleStore(s=>s.settleC1);
  const won=receipt?.action==="COLD_CLEAR";
  return <section className="t-panel t-wt-section c1v c1v-result" aria-label="Cold Approach result" data-campaign-c1="result">
    <Header title={receipt?(won?"Approach secured":"Attempt defeated"):"Cold Approach"}
      scene={receipt?(won?"victory":"defeat"):"cold"} chapter="01"/>
    <div className="c1v-body">
      <Brief label="After-action report" title={receipt?(won?"Victory confirmed":"Defeat confirmed"):"Combat ended · Confirming result"}>
        <p>Round {battle.round} · {battle.units.filter(u=>u.team==="ally"&&!u.defeated).length} allies standing</p>
        <p>{receipt?(won?"Server-confirmed first clear. Read Unverified Record at the War Table.":"Server-confirmed defeat. Retry from the War Table."):"Only a confirmed server receipt can unlock campaign progress."}</p>
      </Brief>
      {receipt?<CampaignTransmission id={won?"cold-clear":"cold-defeat"} title="Cold Approach" lines={won?OP03_LINES.clear:OP03_LINES.defeat}/>:null}
      {won && receipt ? <CampaignLadderResult key={receipt.runId} runId={receipt.runId} rewardId="cold-approach"
        fallback={<p className="c1v-meta">Rewards · None</p>}/> : <p className="c1v-meta">Rewards · None</p>}
      {error?<p className="c1v-feedback" role="alert">{error}</p>:null}
      {busy?<p className="c1v-status" role="status">Recording result…</p>:null}
      {!receipt&&!busy?<Action disabled={false} onClick={()=>void settle()}>Retry confirmation</Action>:null}
      <Action secondary={!receipt} disabled={busy} onClick={back}>Return to War Table</Action>
      {!receipt?<p className="c1v-lock-note">If confirmation fails, refresh the War Table to recover the accepted run or recorded progress.</p>:null}
    </div>
    {receipt?<Route count={won?1:0} current={won?1:0}/>:null}
  </section>;
}
