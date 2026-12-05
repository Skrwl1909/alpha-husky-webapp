import {useState} from "react";
import {useBattleStore} from "../store/battleStore";

/** The server discloses the narrow rescue permission; this UI never infers it. */
export function LegacyChapterRecovery({disabled=false}:{disabled?:boolean}) {
  const attempt=useBattleStore(s=>s.progression?.chapterActiveMission);
  const busy=useBattleStore(s=>s.busy||s.progressionCommitPending||s.progressionStatus!=="ready");
  const abandon=useBattleStore(s=>s.abandonChapterRecovery);
  const [confirm,setConfirm]=useState<string|null>(null);
  if(attempt?.recovery!=="abandon_only")return null;
  const run=attempt.runId;
  return <section className="c1v-confirm" aria-label="Saved chapter run recovery">
    <p>The saved chapter Relay Recovery has no server combat to resume. You can leave it unchanged or abandon just this attempt. Recorded campaign progress and rewards stay unchanged.</p>
    <div className="t-brief-actions c1v-action-row">
    {confirm===run ? <>
      <button type="button" className="t-btn" disabled={disabled||busy} onClick={()=>setConfirm(null)}>Keep saved attempt</button>
      <button type="button" className="t-btn t-btn-primary" disabled={disabled||busy}
        onClick={()=>void abandon(run).then(ok=>{if(ok)setConfirm(null);})}>Confirm abandon saved attempt</button>
    </> : <button type="button" className="t-btn" disabled={disabled||busy} onClick={()=>setConfirm(run)}>
      Review abandonment of saved attempt
    </button>}
    </div>
  </section>;
}
