import { ArrowRight, Radio } from "lucide-react";
import type { FoundationProgressionState } from "../host/foundationProgression";
import type { C1Preview } from "../host/campaignC1";
import type { C11State } from "../host/campaignC11";
import type { ReplayBinding } from "../host/campaignReplay";
import { getMissionDef } from "../data/operations";

export type SavedAction = {
  id: string;
  mode: "foundation"|"chapter"|"field"|"story"|"trial"|"counterstrike"|"howl"|"cold"|"dead-air"|"replay"|"op03-status";
  title: string;
  category: string;
  detail: string;
  label: string;
  missionId?: string;
  trial?: number;
};

/** Read-only view of accepted server state, including runs outside the current rotation. */
export function warTableSavedActions(p:FoundationProgressionState|null, preview:C1Preview|null, deadAir:C11State|null,
  replay:ReplayBinding|null|undefined):SavedAction[] {
  const rows:SavedAction[]=[];
  const add=(row:SavedAction)=>{ if(!rows.some(item=>item.id===row.id))rows.push(row); };
  const named=(missionId:string, fallback:string)=>getMissionDef(missionId)?.name||fallback;
  const chapter=p?.chapterActiveMission as (NonNullable<FoundationProgressionState["chapterActiveMission"]>&{recovery?:"abandon_only"})|undefined;
  const field=p?.fieldOps?.activeMissionRun;
  const trial=p?.signalTrials?.activeRun;
  const howl=p?.lastHowl as (NonNullable<FoundationProgressionState["lastHowl"]>&{newStartsEnabled?:boolean})|undefined;
  if(replay)add({id:replay.runId,mode:"replay",title:named(replay.missionId,"Campaign Replay"),category:"CAMPAIGN REPLAY",detail:"Keep the mode and target slot you chose.",label:"Resume replay"});
  if(preview?.eligible&&deadAir?.campaignRevision===preview.revision&&deadAir.activeAttempt){
    const attempt=deadAir.activeAttempt;
    add({id:attempt.runId,mode:"dead-air",title:"Dead Air",category:attempt.mode==="SIMULATION"?"TACTICAL SIMULATION":"CAMPAIGN · OPERATION 03",detail:"Pick up where you left off.",label:"Resume Dead Air"});
  }
  if(preview?.eligible&&preview.resumeRunId)add({id:preview.resumeRunId,mode:"cold",title:"Cold Approach",category:"CAMPAIGN · OPERATION 03",detail:"Pick up where you left off.",label:"Resume Cold Approach"});
  if(p?.campaignC1Preview?.activeRunId)add({id:p.campaignC1Preview.activeRunId,mode:"op03-status",title:"The Silent Route",category:"CAMPAIGN · OPERATION 03",detail:"Check The Silent Route for your next step.",label:"Review saved attempt"});
  if(chapter)add({id:chapter.runId,mode:"chapter",title:named(chapter.missionId,"Ghost Signal"),category:"GHOST SIGNAL · CHAPTER",
    detail:chapter.recovery==="abandon_only"?"This attempt can’t be played. Review your options.":"Return with your saved squad.",label:chapter.recovery==="abandon_only"?"Review saved attempt":"Review chapter brief"});
  for(const op of Object.values(p?.operations||{})){
    const run=op.activeMissionRun;
    if(run)add({id:run.runId,mode:"story",missionId:run.missionId,title:named(run.missionId,"Story mission"),category:"STORY CAMPAIGN",detail:"Return with your saved squad.",label:"View saved brief"});
  }
  if(field)add({id:field.runId,mode:"field",missionId:field.missionId,title:named(field.missionId,"Field Ops"),category:"FIELD OPS",detail:"Return with your saved squad, even after the rotation changes.",label:"Review field brief"});
  if(trial)add({id:trial.runId,mode:"trial",trial:trial.level,title:`Relay Pressure · Trial ${trial.level}`,category:"SIGNAL TRIALS",detail:"Return to the trial with your saved squad.",label:"Review trial brief"});
  if(p?.counterstrike?.activeRunId)add({id:p.counterstrike.activeRunId,mode:"counterstrike",title:"Counterstrike · The False Relay",category:"CHALLENGES",detail:"Resume with the squad and Intel from your deployment.",label:"View saved brief"});
  if(howl?.status==="ACTIVE"&&howl.runId)add({id:howl.runId,mode:"howl",title:"Last Howl",category:"CHALLENGES",
    detail:howl.newStartsEnabled===false?"New runs are paused; your saved attempt still needs a decision.":"Return to your last confirmed wave.",label:howl.newStartsEnabled===false?"Review paused run":"Resume Last Howl"});
  if(p?.activeRunId)add({id:p.activeRunId,mode:"foundation",title:"Tactical Foundation",category:"TRAINING",detail:"Review your saved Tactical Foundation encounter.",label:"Review training brief"});
  return rows;
}

export function WarTableAccepted({actions,busy,onSelect}:{actions:SavedAction[];busy:boolean;onSelect:(row:SavedAction)=>void}) {
  if(!actions.length)return null;
  return <section className="t-panel t-wtv3-accepted" aria-label="Accepted runs">
    <header><span className="t-wtv2-eyebrow"><Radio aria-hidden="true"/> IN PROGRESS</span><h2>Return to your mission</h2></header>
    <ul>{actions.map((row,index)=><li key={row.id} data-saved-mode={row.mode}>
      <div><small>{row.category}</small><h3>{row.title}</h3><p>{row.detail}</p></div>
      <button type="button" className={`t-btn${index===0?" t-btn-primary":""}`} disabled={busy} onClick={()=>onSelect(row)}>{row.label}<ArrowRight aria-hidden="true"/></button>
    </li>)}</ul>
  </section>;
}
