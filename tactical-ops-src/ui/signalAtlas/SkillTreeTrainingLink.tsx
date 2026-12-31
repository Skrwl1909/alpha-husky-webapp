import type {HeroId} from "../../data/playerGrowth";
import {TRAINING_SKILL_VARIANTS} from "../../data/trainingSkillCatalog";
import {skillTrainingEnabled,useBattleStore} from "../../store/battleStore";
import {hasActiveGrowthRun} from "./model";

/** Session-only link, not an unlock or a second Skill Tree. The existing
 * War Table admission validates the account again before opening training. */
export function SkillTreeTrainingLink({heroId,readOnly=false}:{heroId:HeroId;readOnly?:boolean}){
 const progression=useBattleStore(s=>s.progression);
 const screen=useBattleStore(s=>s.screen),status=useBattleStore(s=>s.progressionStatus);
 const busy=useBattleStore(s=>s.busy||s.progressionCommitPending||s.kodaSavePending||s.shadowSavePending||s.fieldRendSavePending);
 const blocked=useBattleStore(s=>!s.foundationCompleted||!!s.squadDefense||!!s.siegePractice||!!s.lastHowl||!!s.replayRun);
 const error=useBattleStore(s=>s.personalDefenseError);
 const own=progression?.personalSquadDefenseV1===true;
 if(!skillTrainingEnabled())return null;
 const variants=TRAINING_SKILL_VARIANTS.filter(v=>v.owner===heroId);
 if(!variants.length)return null;
 const disabled=readOnly||screen!=="war-table"||status!=="ready"||busy||blocked||hasActiveGrowthRun(progression)||progression?.lastHowl?.status==="ACTIVE";
 return <details key={heroId} data-skill-tree-training={heroId} style={{flexShrink:0,padding:"0 8px",background:"#14232a",borderBottom:"1px solid #596451",color:"#e6d8b1"}} aria-label="New training skills">
  <summary style={{minHeight:36,display:"flex",alignItems:"center",justifyContent:"space-between",gap:5,fontSize:11,cursor:"pointer"}}>
   <strong>{variants.map(v=>v.name).join(" / ")}</strong><span>TRAINING ▾</span>
  </summary>
  <div style={{display:"grid",gap:5,padding:"4px 0 8px",fontSize:11,lineHeight:1.3}}>
   <span>Try new abilities before permanent unlocks are established. Your saved build stays unchanged.</span>
   <button type="button" className="t-btn" disabled={disabled} onClick={()=>void useBattleStore.getState().openSkillTraining(own)}>{own?"TRY WITH YOUR SQUAD":"TRY WITH LOAN SQUAD"}</button>
   {own?<button type="button" className="t-btn t-btn-ghost" disabled={disabled} onClick={()=>void useBattleStore.getState().openSkillTraining(false)}>TRY WITH LOAN SQUAD</button>:null}
   {disabled?<span>Return to War Table with no operation in progress.</span>:null}{error?<span role="alert">{error}</span>:null}
  </div>
 </details>;
}
