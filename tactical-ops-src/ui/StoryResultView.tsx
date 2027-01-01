import {ReplayResult} from "./CampaignReplay";
import type {ReplayBinding} from "../host/campaignReplay";
import {CampaignLadderResult} from "./CampaignLadder";
import type {ReactNode} from "react";
import { TacticalLootReveal } from "./TacticalLootHonors";
import { parseLootHonors } from "../data/lootHonors";
import { OperationPlate } from "./OperationPresentation";
type StoryResultViewProps = {
  title: string;
  mission: string;
  art: string;
  phase: "unsaved" | "saving" | "failed" | "saved";
  op02Ready: boolean;
  op02Cleared: boolean;
  nextMission: string | null;
  nextReason?: string;
  onReturn?: () => void;
  turns: number;
  squadStanding: number;
  squadDeployed: number;
  onAction: () => void;
  transmission?: ReactNode;
  lootAndHonors?: unknown;
  atlasPointsGranted?: number;
  runId?: string | null;
  replayRun?: ReplayBinding|null;
  missionId?: string | null;
};

export function StoryResultView({
  title, mission, art, phase, op02Ready, op02Cleared, nextMission, nextReason, onReturn,
  turns, squadStanding, squadDeployed, onAction, transmission, lootAndHonors, atlasPointsGranted, runId, missionId, replayRun,
}: StoryResultViewProps) {
  const confirmed = phase === "saved";
  const rewards = parseLootHonors(lootAndHonors,runId??null,missionId??null,confirmed);
  const status = confirmed ? "VICTORY SAVED" : phase === "saving" ? "SAVING…" :
    phase === "failed" ? "SAVE FAILED" : "READY TO SAVE";
  return <main className="t-fill t-story-result-root" aria-label="Operation result" data-story-save={phase}>
    <div className="t-story-result-shade" aria-hidden="true" />
    <section className="t-story-result-card" aria-label={mission}>
      <OperationPlate frame="t-story-result-hero" context={`OPERATION 01 / ${mission}`} title={title} large
        art={<img src={art} alt="" aria-hidden="true" />}/>
      <div className="t-story-result-body">
        <div className={`t-story-result-status is-${phase}`} role="status" aria-live="polite">
          <span className="t-story-result-status-mark" aria-hidden="true">{confirmed ? "✓" : "◆"}</span>
          <span>{status}</span>
        </div>
        <TacticalLootReveal result={rewards} />
        {confirmed&&replayRun&&replayRun.runId===runId&&replayRun.missionId===missionId?<ReplayResult run={replayRun} confirmed/>:null}
        {confirmed && runId && missionId ? <CampaignLadderResult key={runId} runId={runId} rewardId={missionId}/> : null}
        {confirmed && atlasPointsGranted===1 ? <p className="t-story-result-unlock">+1 SIGNAL ATLAS POINT · FIRST VERIFIED CLEAR</p> : null}
        {op02Ready ? <p className="t-story-result-unlock">{op02Cleared ? "OP 02 CLEARED" : "OP 02 READY"}</p> : null}
        {confirmed && atlasPointsGranted===0 ? <p className="t-story-result-unlock">NO NEW SIGNAL ATLAS POINT RECORDED</p> : null}
        {confirmed ? transmission : null}
        {confirmed && (nextMission || nextReason) ? <div className="t-story-result-next"><small>{nextMission ? "UP NEXT" : "NEXT CHOICE"}</small>{nextMission ? <strong>{nextMission}</strong> : null}{nextReason ? <p>{nextReason}</p> : null}</div> : null}
        <button type="button" className="t-story-result-action" disabled={phase === "saving"} onClick={onAction}>
          {phase === "saving" ? "SAVING…" : confirmed ? nextMission ? "NEXT MISSION" : "RETURN TO WAR TABLE" : phase === "failed" ? "RETRY SAVE" : "SAVE VICTORY"}
          <span aria-hidden="true">{confirmed ? "→" : "›"}</span>
        </button>
        {confirmed && nextMission && onReturn ? <button type="button" className="t-btn" onClick={onReturn}>WAR TABLE</button> : null}
        <details className="t-story-result-details">
          <summary>BATTLE DETAILS</summary>
          <div><span>Turns</span><strong>{turns}</strong></div>
          <div><span>Squad standing</span><strong>{squadStanding}/{squadDeployed}</strong></div>
        </details>
      </div>
    </section>
  </main>;
}
