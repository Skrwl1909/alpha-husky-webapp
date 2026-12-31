import {withTacticalPetArchetype} from "../data/tacticalPetArchetypes";
import {validatePermanentBattle,withPermanentSpecializations,parseFrozenPermanentSkills,permanentSelectionPairs} from "../data/permanentSkillSpecializations";
/** OP03 Cold Approach, isolated graybox worker. Uses the unchanged Tactical Core.
 * This is a new mission identity, not an alias for Breach or an existing payout path.
 */
import { advanceToNext, startBattle } from "./battle";
import { applyRunCombatProfile, parseCombatProfileV3 } from "./combatProfileV3";
import { getStatusSequence, resetStatusSeq } from "./effects";
import { selectAcceptedIntentRules, TACTICAL_VNEXT_RULESET } from "./intentContract";
import { emptyThreatCycle, interruptLockedThreatAfterControl, markAlliedReaction, pruneInvalidThreats, type ThreatCycle } from "./intentScheduler";
import { selectAcceptedBattleRules, type BattleEvent, type BattleState } from "./types";
import { commanderSpawnsForSquad } from "../data/operations";
import { withTeammateSidegrades } from "../data/shadowSidegrade";
import { enemyActivation, legalAlliedAction, type RecoverCommand, type RecoverFrame } from "./recoverAuthority";

export const COLD_ID = "silent-route-cold-approach";
export const COLD_CONTEXT = { version:1, definitionRevision:1, operationId:"silent-route",
  beatId:COLD_ID, mode:"CANONICAL", rewardPolicy:"NONE" } as const;
type Snapshot = {battle:BattleState; cycle:ThreatCycle; statusSequence:number};

function configure(run: any) {
  if(run.specializationPetRole!==undefined){const frozen=parseFrozenPermanentSkills(run.skillSpecializationsV1);const expected=run.specializationPetRole==="mystic"?"pet-fracture-cascade-v1":run.specializationPetRole==="feral"&&frozen?.version===2?"pet-pack-guardian-v1":null;if(!expected||!permanentSelectionPairs(frozen).some(([id,skill])=>id.startsWith("pet:")&&skill===expected))throw Error("invalid_permanent_pet_role");}
  const r=run.rulesContract;
  const ctx=run.campaignExtensionContext;
  if (run.missionId !== COLD_ID || !/^campaign_c1_cold_[a-f0-9]{32}$/.test(run.runId)
      || !r || r.missionId!==COLD_ID || r.missionRevision!==1 || r.rulesetVersion!==TACTICAL_VNEXT_RULESET
      || r.combatProfileVersion!==3 || r.masterySnapshotVersion!==1
      || r.rewardPolicyVersion!==1 || r.source!=="BACKEND_SNAPSHOT"
      || !ctx || Object.keys(ctx).length!==Object.keys(COLD_CONTEXT).length
      || Object.entries(COLD_CONTEXT).some(([k,v])=>ctx[k]!==v)
      || run.fieldContext || run.campaignContext || run.chapterIntel || run.commanderPower
      || !Array.isArray(run.squadIds) || !run.squadIds.every((id:unknown)=>typeof id==="string"))
    throw Error("invalid_cold_approach_encounter");
  selectAcceptedBattleRules(r); selectAcceptedIntentRules(r);
  const profile=parseCombatProfileV3(run.combatProfileV3);
  if(!profile) throw Error("invalid_cold_approach_profile");
  const formation=commanderSpawnsForSquad(run.squadIds,run.combatProfileV2?.pet);
  if(!formation) throw Error("invalid_cold_approach_roster");
  // Authored 8x5 coordinates transformed by the existing VNext board topology.
  // Two scouts, no boss, no trace carrier, no reinforcements, no canon claim.
  const allies=formation.filter(s=>run.squadIds.includes(s.id));
  const spawns=[...allies,
    {defId:"hostile",id:"cold-scout-west",c:4,r:1},
    {defId:"hostile",id:"cold-scout-east",c:6,r:3}];
  return applyRunCombatProfile(withPermanentSpecializations(withTeammateSidegrades(withTacticalPetArchetype(spawns,run.specializationPetRole),run),run.skillSpecializationsV1,run.specializationPetRole),profile,run.combatProfileV2);
}

export function stepColdApproach(run:any, saved?:Snapshot, command?:RecoverCommand) {

  const spawns=configure(run);
  if (!!saved!==!!command || (saved && saved.battle.outcome!=="ongoing")) return null;
  const initial=saved?null:startBattle(null,spawns,null,null,null,null,run.playerGrowth);
  if(saved) resetStatusSeq(saved.statusSequence);
  let battle=saved?.battle ?? initial!.state;
  if(run.skillSpecializationsV1&&run.skillSpecializationsV1.revision!==run.playerGrowth?.revision)throw Error("permanent_skill_snapshot_revision_mismatch");
  validatePermanentBattle(battle,run.skillSpecializationsV1);
  let cycle=saved?.cycle ?? emptyThreatCycle();
  const frames:RecoverFrame[]=[];
  const frame=(events:BattleEvent[],skillId?:string,interrupted?:boolean)=>{
    frames.push({battle,threats:cycle.pending.map(t=>t.plan),events,skillId,interrupted});
  };
  const advance=()=>{
    const next=advanceToNext(battle); battle=next.state;
    cycle=markAlliedReaction(pruneInvalidThreats(cycle,battle),battle); frame(next.events);
  };
  if(command) {
    // ELIMINATE never accepts an interaction with an imaginary terminal.
    if(command.type==="recover") return null;
    const action=legalAlliedAction(battle,command);
    if(!action) return null;
    const interrupt=command.type==="skill" && command.targetId
      ? interruptLockedThreatAfterControl(cycle,battle,action.state,action.actor.id,command.targetId,command.skillId,action.events)
      : {cycle,interrupted:false};
    battle=action.state;
    cycle=command.type==="move"?interrupt.cycle:pruneInvalidThreats(interrupt.cycle,battle);
    frame(action.events,command.type==="skill"?command.skillId:undefined,interrupt.interrupted);
    if(battle.outcome==="ongoing"&&command.type!=="move") advance();
  } else if(initial) frame(initial.events);
  for(let count=0;battle.outcome==="ongoing";count++) {
    const actor=battle.units.find(u=>u.id===battle.activeId);
    if(actor?.team==="ally")break;
    if(!actor||count===64)throw Error("cold_approach_activation_limit");
    const step=enemyActivation(battle,cycle);
    battle=step.state;cycle=step.cycle;
    frame(step.events,"skillId" in step?step.skillId:undefined);
    if(battle.outcome==="ongoing")advance();
  }
  let report=null;
  if(battle.outcome!=="ongoing") {
    if(!battle.results)throw Error("cold_missing_results");
    const liveAllies=battle.units.filter(u=>u.team==="ally"&&!u.defeated&&u.hp>0);
    const liveEnemies=battle.units.filter(u=>u.team==="enemy"&&!u.defeated&&u.hp>0);
    const victory=battle.outcome==="victory";
    if(victory?!(liveAllies.length>0&&liveEnemies.length===0):liveAllies.length!==0)
      throw Error("cold_terminal_mismatch");
    // The shared ELIMINATE core contains historical display-only Bones values.
    // New preview never shows or settles them.
    battle={...battle,results:{...battle.results,bonesRecovered:0,objectiveComplete:victory}};
    report={victory,turns:battle.round,squadStanding:liveAllies.length,
      squadDeployed:run.squadIds.length,objectiveComplete:victory};
    // Remove display-only Bones from final frames as well.
    for(const f of frames)if(f.battle.results)f.battle={...f.battle,results:
      {...f.battle.results,bonesRecovered:0,objectiveComplete:victory}};
  }
  return {battle,cycle:{...cycle,ledger:[]},statusSequence:getStatusSequence(),report,frames};
}
