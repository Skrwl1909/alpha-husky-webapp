import type { FoundationProgressionState } from "../host/foundationProgression";
import { authoritySupported, unresolvedOperation } from "../host/operationAuthority";
import { getMissionDef } from "../data/operations";
import { masteryRecord } from "../data/packMastery";
import { FRAMEWORK_PROOFS, parseFieldMasteryOpportunity } from "../data/fieldMastery";
import { parseVeteranOpportunity } from "../data/progressionOpportunity";
import { masteryJourney } from "./masteryPresentation";

export type SquadGoal = { unitId:string; missionId:string; label:string; requirement:string; tier:"advanced" };

/** Read only the server's unit-specific opportunity for this rotation. No local credit prediction. */
function confirmedSquadGoal(state:FoundationProgressionState|null|undefined, unitId:string, now:number, missionId?:string):SquadGoal|null {
  const f=state?.fieldOps, b=f?.board;
  if(!state?.completed || !f || !b || b.nextRotationAt*1000<=now || unresolvedOperation(state) ||
     state.activeRunId || !f.commander?.certificationComplete || !f.commander?.unlockedDirectiveTiers?.includes("advanced") ||
     (unitId.startsWith("pet:") && unitId!==`pet:${state.equippedPet?.id}`)) return null;
  function valid(id:string) {
    const mission=getMissionDef(id);
    return (!missionId||id===missionId) && b!.activeMissionIds.includes(id) && mission?.activity==="FIELD_OP" && mission.executable &&
      mission.squadCap===3 && authoritySupported(state,id);
  }
  const record=masteryRecord(state.packMastery,unitId);
  const proof = unitId==="alpha" ? f.rosterFrameworkAvailable&&f.commander?.rank===4&&f.commanderFrameworkOpportunity :
    record.stage===4 && record.fieldMastery?.missionIds.length===6 &&
    (unitId.startsWith("pet:")?f.rosterFrameworkAvailable:f.masteryFrameworkAvailable) &&
    (f.companionFrameworkOpportunities?.[unitId] ?? (unitId==="ally-02"?f.masteryFrameworkOpportunity:undefined));
  if(proof && proof.version===1 && proof.cycleId===b.cycleId && valid(proof.missionId) &&
    (FRAMEWORK_PROOFS as readonly string[]).includes(proof.proofId) && proof.proofId.split(":")[1]===proof.missionId) {
    return {unitId,missionId:proof.missionId,label:"Career proof",tier:"advanced",
      requirement:proof.proofId.startsWith("timed:")?"Meet this operation’s existing turn-limit challenge.":"Win with all three allies standing."};
  }
  if(unitId==="alpha")return null;
  if(record.stage===4 && f.fieldMasteryAvailable) {
    const goal=parseFieldMasteryOpportunity(f.companionFieldMasteryOpportunities?.[unitId],b.cycleId);
    const eligible=goal&&(missionId?goal.missionIds.includes(missionId)?missionId:null:goal.recommendedMissionId);
    if(goal && eligible && valid(eligible)) return {unitId,missionId:eligible,tier:"advanced",
      label:goal.reason==="CROSS_TRAINING"?"Field cross-training":goal.reason==="NEW_MISSION"?"Operational breadth":"Permanent service",
      requirement:"Deploy this companion and win the eligible Advanced operation. The result confirms progress."};
  }
  const veteran=parseVeteranOpportunity(f.companionVeteranOpportunities?.[unitId],b.cycleId);
  const eligible=veteran&&(missionId?veteran.missionIds.includes(missionId)?missionId:null:veteran.recommendedMissionId);
  if(f.veteranProgressionAvailable && record.progress===8 && record.stage<4 && veteran?.status==="eligible" && eligible && valid(eligible)) {
    return {unitId,missionId:eligible,tier:"advanced",label:veteran.reason==="DIVERSITY_AVAILABLE"?"Veteran diversity":"Veteran credit",
      requirement:veteran.reason==="DIVERSITY_AVAILABLE"?"Win with this companion and all three allies standing. Diversity only, no extra credit.":"Win with this companion and all three allies standing."};
  }
  return null;
}

/** Keep the approved server-recommended career link on the main screens. */
export function squadGoal(state:FoundationProgressionState|null|undefined,unitId:string,now=Date.now()):SquadGoal|null {
  return confirmedSquadGoal(state,unitId,now);
}

/** Inspect an explicit operation against the server's eligible list, not client reward prediction. */
export function squadGoalForOperation(state:FoundationProgressionState|null|undefined,unitId:string,missionId:string,now=Date.now()):SquadGoal|null {
  return confirmedSquadGoal(state,unitId,now,missionId);
}

export function squadStage(state:FoundationProgressionState, unitId:string):string {
  const f=state.fieldOps;
  if(unitId==="alpha") return f?.commander?.rank===4 && (f.rosterFrameworkAvailable || f.commanderFramework) ?
     `Commander repertoire · ${f.commanderFramework?.proofs.length??0}/6 proofs` :
     f?.commander?.rank ? `Commander Rank ${f.commander.rank}` : "Commander status unavailable";
  const journey=masteryJourney(state.packMastery,unitId,unitId.startsWith("pet:")?state.equippedPet?.frameworkRole:undefined);
  if(!journey)return "Progression unavailable";
  const chapter=journey.chapters.find(c=>c.key===journey.currentChapter)!;
  if(journey.currentChapter==="veteran"&&!journey.record.veteran)return "Foundation complete · Veteran not yet available";
  if(journey.currentChapter==="field"&&!f?.fieldMasteryAvailable&&!journey.career)return "Veteran complete · Field Mastery not available";
  return `${chapter.name} · ${chapter.value}`;

}

export function squadGoalUnavailable(state:FoundationProgressionState,unitId:string,now=Date.now()):string {
 const f=state.fieldOps,b=f?.board,m=masteryRecord(state.packMastery,unitId);
 if(unresolvedOperation(state)||state.activeRunId)return "Finish the accepted operation to review a new career goal.";
 if(!b || b.nextRotationAt*1000<=now)return "Rotation data is unavailable or expired. Refresh the War Table.";
 if(unitId!=="alpha"&&m.progress<8)return "Build Foundation through first clears and qualifying challenges with this companion.";
 if(!f?.commander?.unlockedDirectiveTiers?.includes("advanced"))return "Advanced objectives require Commander certification (Rank 3).";
 if(unitId!=="alpha"&&m.stage<4){
  const v=parseVeteranOpportunity(f?.companionVeteranOpportunities?.[unitId],b.cycleId);
  if(v?.reason==="ROTATION_CREDIT_USED")return "Veteran credit is recorded for this rotation. No second credit is promised.";
  if(v?.reason==="NO_MEANINGFUL_OBJECTIVE")return "No new role-specific Veteran objective is available this rotation.";
 }
 if(unitId!=="alpha"&&m.stage===4&&!f.fieldMasteryAvailable)return "Veteran complete. Field Mastery is not available in the current server state.";
 return "No eligible unit-specific career operation is confirmed in this rotation. Your recorded progress remains.";
}
