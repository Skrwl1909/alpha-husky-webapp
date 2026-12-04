import {useEffect,useState} from "react";
import {
  CAMPAIGN_ORIGIN_BEATS,CAMPAIGN_ORIGIN_SCENES,type CampaignOriginBeatId,type CampaignOriginSceneId,
} from "../data/campaignOriginNarrative";
import {originMediaEligible,originTraceBeat} from "../data/campaignOriginAuthority";
import {useBattleStore} from "../store/battleStore";
import {CampaignTransmission} from "./CampaignTransmission";
import {OriginCinematic} from "./OriginCinematic";

const isScene=(id:CampaignOriginBeatId):id is CampaignOriginSceneId=>Object.prototype.hasOwnProperty.call(CAMPAIGN_ORIGIN_SCENES,id);
// Presentation only, scoped to this WebView session. This never grants a scene
// or writes progress. Accepted runs do not auto-play an opening on resume.
const seenOpenings=new Set<string>();

export function OriginScene({scene,mode,onDone}:{scene:CampaignOriginSceneId;mode:"first"|"archive";onDone:()=>void}){
  const {title,lines}=CAMPAIGN_ORIGIN_SCENES[scene];
  return <OriginCinematic sceneId={scene} title={title} lines={lines} mode={mode} onDone={onDone}/>;
}

export function OriginOpening({scene,accepted}:{scene:CampaignOriginSceneId;accepted:boolean}){
  const progress=useBattleStore(s=>s.progression);
  const identity=useBattleStore(s=>s.identity);
  const eligible=!accepted&&originMediaEligible(progress,scene,"first");
  const key=JSON.stringify([scene, progress?.playerIdentity?.playerId??identity.nickname]);
  const [playing,setPlaying]=useState(false);
  useEffect(()=>{
    if(!eligible){setPlaying(false);return;}
    // Opening once per session/identity, with explicit replay until it is earned
    // in Archive. Never mark progression or dispatch a network write.
    if(!seenOpenings.has(key)){seenOpenings.add(key);setPlaying(true);}
  },[eligible,key]);
  if(!eligible) return null;
  const title=CAMPAIGN_ORIGIN_SCENES[scene].title;
  return <section aria-label="Operation opening">
    <button type="button" className="t-btn" onClick={()=>setPlaying(true)}>Watch opening · {title}</button>
    {playing?<OriginScene scene={scene} mode="first" onDone={()=>setPlaying(false)}/>:null}
  </section>;
}

export function OriginTransmission({id,context,field=false,autoStart=true}:{
  id:CampaignOriginBeatId;context?:string;field?:boolean;autoStart?:boolean;
}){
  const beat=CAMPAIGN_ORIGIN_BEATS[id];
  return <CampaignTransmission id={context?context+":"+id:id} title={beat.title} lines={beat.lines}
    variant={field?"field":"full"} autoStart={autoStart}/>;
}

export function OriginResultTransmission({id,runId}:{id:CampaignOriginBeatId;runId:string}){
  const [playing,setPlaying]=useState(()=>isScene(id));
  if(!isScene(id))return <OriginTransmission id={id} context={runId}/>;
  return <>
    <button className="t-btn" type="button" onClick={()=>setPlaying(true)}>Replay · {CAMPAIGN_ORIGIN_SCENES[id].title}</button>
    {playing?<OriginScene scene={id} mode="first" onDone={()=>setPlaying(false)}/>:null}
  </>;
}


// The field strip is in normal flow, below the board. It reads the accepted
// snapshot; a briefing prediction or standalone RECON bonus is not Trace.
export function OriginHoldTransmission(){
  const p=useBattleStore(s=>s.progression);
  const runId=useBattleStore(s=>s.currentRunKey);
  const mission=useBattleStore(s=>s.selectedMissionId);
  const round=useBattleStore(s=>s.battle.reinforcement?.triggerRound);
  const chapter=useBattleStore(s=>s.chapterMode);
  const replay=useBattleStore(s=>Boolean(s.replayRun&&s.replayRun.runId===s.currentRunKey));
  const run=p?.operations?.["dead-relay"]?.activeMissionRun;
  const beat=!chapter && !replay && mission && runId && run?.runId===runId ? originTraceBeat(p,mission,run,round):undefined;
  return beat && runId ? <OriginTransmission key={runId+":"+beat} id={beat} context={runId} field/>:null;
}
