import { ChevronRight, Shield } from "lucide-react";
import type { FoundationProgressionState } from "../host/foundationProgression";
import type { PackMastery } from "../data/packMastery";
import type { PetFrameworkRole } from "../data/fieldMastery";
import type { DirectiveTier } from "../data/fieldOps";
import { getMissionDef } from "../data/operations";
import { authoritySupported } from "../host/operationAuthority";
import { masteryJourney, effectiveAdvancedMastery } from "./masteryPresentation";
import { squadGoal, squadGoalForOperation } from "./squadDevelopment";

export type BriefMasteryUnit={defId:string;skillIds:readonly string[];name:string};
export type BriefMasteryContext={missionId:string;tier:DirectiveTier;fieldOp:boolean;ordinary:boolean;validDraft:boolean;ready:boolean;frozen:boolean;blockedByRun:boolean};

/** A projection of server opportunities for this exact draft. Never promises credit. */
export function briefCareerOpportunity(state:FoundationProgressionState|null,unitId:string,context:BriefMasteryContext,now=Date.now()) {
  if(context.frozen || context.blockedByRun)return {kind:"frozen" as const,here:null,elsewhere:null};
  if(!context.ordinary)return {kind:"other-mode" as const,here:null,elsewhere:context.ready?squadGoal(state,unitId,now):null};
  if(!context.ready||!context.validDraft)return {kind:"not-ready" as const,here:null,elsewhere:null};
  const local=context.fieldOp?squadGoalForOperation(state,unitId,context.missionId,now):null;
  const here=context.tier==="advanced"?local:null;
  const recommended=squadGoal(state,unitId,now);
  const elsewhere=recommended&&recommended.missionId!==context.missionId?recommended:null;
  if(here)return {kind:"here" as const,here,elsewhere:null};
  if(local)return {kind:"advanced" as const,here:null,elsewhere:null};
  if(elsewhere)return {kind:"elsewhere" as const,here:null,elsewhere};
  const board=state?.fieldOps?.board;
  const foundation=context.fieldOp&&state?.completed&&board&&board.nextRotationAt*1000>now&&
     board.activeMissionIds.includes(context.missionId)&&authoritySupported(state,context.missionId)&&unitId!=="alpha"&&masteryJourney(state.packMastery,unitId)?.early;
  return {kind:foundation?"foundation" as const:"unconfirmed" as const,here:null,elsewhere:null};
}

/**
 * Deliberately not an embedded Pack Mastery page. Show only selected units,
 * current operation's effective loadout and server-projected eligibility.
 * Never call a selection or settlement endpoint here.
 */
export function BriefMasteryPreview({units,state,snapshot,context,focusedUnit,petRole,commandOption,onReview}:{
  units:BriefMasteryUnit[];state:FoundationProgressionState|null;snapshot?:PackMastery;context:BriefMasteryContext;
  focusedUnit?:string;petRole?:PetFrameworkRole;commandOption?:string;onReview?:(id:string)=>void;
}) {
  const ordered=focusedUnit?[...units].sort((a,b)=>Number(b.defId===focusedUnit)-Number(a.defId===focusedUnit)):units;
  return <section className="t-brief-career-preview" aria-label="Pack Mastery for this operation">
    <header><strong>CAREER PREVIEW</strong><small>{context.frozen?"Frozen when this run was accepted":context.blockedByRun?"Finish accepted run to review another goal":"Selected squad only · Result confirms progress"}</small></header>
    {ordered.map(unit=>{
      const id=unit.defId, name=id==="alpha"?"ALPHA":id==="ally-02"?"CNC":id==="ally-03"?"SHADOW":unit.name;
      const unknownSnapshot=context.frozen&&id!=="alpha"&&!snapshot?.[id];
      const journey=unknownSnapshot?null:masteryJourney(context.frozen?snapshot:state?.packMastery,id,id.startsWith("pet:")?petRole:undefined);
      const chapter=journey?.chapters.find(c=>c.key===journey.currentChapter);
      const effective=effectiveAdvancedMastery(id,unit.skillIds,commandOption);
      const opportunity=briefCareerOpportunity(state,id,context);
      const loadoutCopy=[
        journey?.specialization||journey?.trained?`Foundation: ${[journey.trained,journey.specialization].filter(Boolean).join(" · ")}`:null,
        effective?`Advanced in this loadout: ${effective}`:journey?.savedAdvanced?`${journey.savedAdvanced} saved; not active in this loadout`:id==="alpha"?"Commander abilities: see Loadout":null,
        !effective&&!journey?.savedAdvanced&&!journey?.trained&&id!=="alpha"&&!unknownSnapshot?"Base abilities":null
      ].filter(Boolean).join(" · ");
      return <article key={id} className="t-brief-career-unit" data-career-preview-unit={id}>
        <div className="t-brief-career-name"><b>{name}</b><span>{id===focusedUnit?"Selected career":null}</span></div>
        {chapter?<><div className="t-brief-career-track" aria-label="Career chapters">{journey!.chapters.map(c=><span key={c.key} className={c.done?"is-earned":c.current?"is-current":"is-later"}><b>{c.name}</b><small>{c.value}</small></span>)}</div>
          <small>Service honors · {journey!.service} rotations · Recognition only</small></>:id==="alpha"?<small>{context.frozen?"Commander · Frozen loadout":state?.fieldOps?.commander?.rank===4&&(state.fieldOps.rosterFrameworkAvailable||state.fieldOps.commanderFramework)? `Commander repertoire · ${state.fieldOps.commanderFramework?.proofs.length??0}/6 proofs` : state?.fieldOps?.commander?.rank?`Commander Rank ${state.fieldOps.commander.rank}`:"Commander status unavailable"}</small>:<small>No mastery record was supplied in this accepted snapshot.</small>}
        {loadoutCopy?<div className="t-brief-career-loadout"><Shield size={15} aria-hidden/><small>{loadoutCopy}</small></div>:null}
        {opportunity.kind==="here"?<div className="t-brief-career-op is-here" data-career-eligibility="here"><b>This operation · {opportunity.here.label}</b><small>{opportunity.here.requirement}</small></div>:
          opportunity.kind==="advanced"?<div className="t-brief-career-op" data-career-eligibility="advanced"><b>Available here on Advanced</b><small>Select Advanced in Mission before deploying.</small></div>:
          opportunity.kind==="foundation"?<div className="t-brief-career-op" data-career-eligibility="foundation"><b>Foundation · {journey?.milestoneTitle}</b><small>Qualifying first win or challenge with this companion. No guaranteed credit.</small></div>:
          opportunity.kind==="frozen"?<div className="t-brief-career-op" data-career-eligibility="frozen"><small>Accepted conditions stay fixed. Settlement decides progress.</small></div>:
          opportunity.kind==="not-ready"?<div className="t-brief-career-op" data-career-eligibility="not-ready"><small>Confirm progression and a valid squad to review eligibility.</small></div>:
          <div className="t-brief-career-op" data-career-eligibility={opportunity.kind}><small>{opportunity.kind==="other-mode"?"No Field career credit promised for this mode.":opportunity.kind==="elsewhere"?"No confirmed Advanced career goal here.":"No confirmed career opportunity for this draft."}</small></div>}
        {opportunity.elsewhere?<div className="t-brief-career-alternate"><small>Elsewhere · Advanced {getMissionDef(opportunity.elsewhere.missionId)?.name} · {opportunity.elsewhere.label}</small></div>:null}
        {!context.frozen&&!context.blockedByRun&&context.ready&&onReview?<button type="button" className="t-brief-career-review" onClick={()=>onReview(id)}>Review {name} mastery · leave draft <ChevronRight size={15}/></button>:null}
      </article>;
    })}
  </section>;
}
