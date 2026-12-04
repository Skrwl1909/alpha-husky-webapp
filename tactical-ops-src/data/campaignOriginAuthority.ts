import {campaignOriginMissionBeats,type CampaignOriginBeatId,type CampaignOriginSceneId} from "./campaignOriginNarrative";
import type {CampaignResult, FoundationProgressionState, OperationMissionRun} from "../host/foundationProgression";
import type {StorySave} from "../ui/storyResultTruth";
import {authoritySupported} from "../host/operationAuthority";

const gate={
  "O1-00":{operation:"broken-signal",mission:"broken-signal-breach",epilogue:false},
  "O1-06":{operation:"broken-signal",mission:"broken-signal-commander",epilogue:true},
  "O2-00":{operation:"dead-relay",mission:"dead-relay-courier",epilogue:false},
  "O2-06":{operation:"dead-relay",mission:"dead-relay-guardian",epilogue:true},
} as const;
export const originOperation = (missionId:string) => missionId.startsWith("broken-signal-") ? "broken-signal" : "dead-relay";

export function originMediaEligible(p:FoundationProgressionState|null|undefined,scene:CampaignOriginSceneId,mode:"first"|"archive") {
  if(!p?.completed) return false;
  const {operation,mission,epilogue}=gate[scene];
  const op=p.operations?.[operation];
  if(!op || (operation==="dead-relay" && p.operations?.["broken-signal"]?.status!=="cleared")) return false;
  if(mode==="archive" || epilogue) return op.missions[mission]==="cleared" && (!epilogue || op.status==="cleared");
  return op.missions[mission]==="available" && !op.activeMissionRun && authoritySupported(p,mission);
}

export function originReadyBrief(p:FoundationProgressionState|null,missionId:string,chapter:boolean) {
  const beats=campaignOriginMissionBeats(missionId);
  if(!beats || chapter || !p?.completed || !authoritySupported(p,missionId)) return;
  const op=p.operations?.[originOperation(missionId)];
  const status=op?.missions[missionId];
  if(status==="available" || status==="cleared") return beats;
}

export function originTraceBeat(p:FoundationProgressionState|null,missionId:string,run:OperationMissionRun|null|undefined,acceptedReinforcementRound:number|null|undefined) {
  if(missionId!=="dead-relay-hold" || run?.missionId!==missionId ||
     run.campaignContext?.courierTraceAcquired!==true || p?.campaignIntel?.["dead-relay"]?.courierTraceAcquired!==true ||
     (acceptedReinforcementRound!==3)) return;
  return campaignOriginMissionBeats(missionId)?.briefTrace;
}

export function originResultBeat(p:FoundationProgressionState|null,runId:string|null,missionId:string|null,
    receipt:CampaignResult|null,storySave:StorySave,chapter:boolean,pending:boolean):CampaignOriginBeatId|undefined {
  if(!runId || !missionId || chapter || pending || !p?.completed) return;
  const beats=campaignOriginMissionBeats(missionId);
  const op=beats && p.operations?.[originOperation(missionId)];
  if(!beats || !op || op.lastCompletedMissionRunId!==runId || op.activeMissionRun?.runId===runId) return;
  const proof=receipt?.settlementReceipt;
  const recorded=receipt?.runId===runId && receipt.missionId===missionId && proof?.version===1 &&
    proof.status==="CONFIRMED" && proof.runId===runId && proof.missionId===missionId;
  // Signal Commander retains the existing authoritative VNext result path,
  // which confirms the saved run via progression plus the server continuation receipt.
  const commander=missionId==="broken-signal-commander" && storySave?.runId===runId &&
    storySave.missionId===missionId && storySave.firstClear;
  if(!recorded && !commander) return;
  if(recorded && !receipt!.victory) return op.missions[missionId]==="available" ? beats.defeat : undefined;
  if(op.missions[missionId]!=="cleared" || (recorded && (!receipt!.firstClear || !receipt!.objectiveComplete))) return;
  if(beats.successTrace){
    const trace = p.campaignIntel?.["dead-relay"]?.courierTraceAcquired;
    if(typeof trace!=="boolean") return;
    return trace ? beats.successTrace : beats.success;
  }
  if(beats.success==="O1-06" || beats.success==="O2-06"){
    return originMediaEligible(p,beats.success,"first") ? beats.success : undefined;
  }
  return beats.success;
}
