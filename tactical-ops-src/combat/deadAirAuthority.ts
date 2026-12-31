import {withTacticalPetArchetype} from "../data/tacticalPetArchetypes";
import {validatePermanentBattle,withPermanentSpecializations,parseFrozenPermanentSkills,permanentSelectionPairs} from "../data/permanentSkillSpecializations";
/** OP03 C1.1 isolated worker. The encounter and snapshot are supplied by the
 * strict-store server adapter, never by the browser. Each interaction consumes
 * the active ally's action and returns an authoritative objective projection.
 */
import { advanceToNext, deployHostiles, startBattle } from "./battle";
import { scaleCell } from "./battlefieldTopology";
import { applyRunCombatProfile, parseCombatProfileV3 } from "./combatProfileV3";
import { getStatusSequence, resetStatusSeq } from "./effects";
import { selectAcceptedIntentRules, TACTICAL_VNEXT_RULESET } from "./intentContract";
import { emptyThreatCycle, interruptLockedThreatAfterControl, markAlliedReaction, pruneInvalidThreats, type ThreatCycle } from "./intentScheduler";
import { selectAcceptedBattleRules, GRID_COLS, GRID_ROWS, type BattleEvent, type BattleState, type Cell, type CombatUnit } from "./types";
import { DEAD_AIR_ENCOUNTERS, DEAD_AIR_ID, DEAD_AIR_PLANS, type DeadAirPlan } from "../data/deadAirEncounter";
import { commanderSpawnsForSquad } from "../data/operations";
import { withTeammateSidegrades } from "../data/shadowSidegrade";
import { enemyActivation, legalAlliedAction, type RecoverCommand, type RecoverFrame } from "./recoverAuthority";

type Interaction = "inspect" | "pickup" | "extract";
export type DeadAirCommand = Exclude<RecoverCommand,{type:"recover"|"skip"}> | {type:"skip"|Interaction};
export interface DeadAirObjective {
  phase: "inspect" | "pickup" | "extract" | "extracted";
  carrierId: string | null;
  terminal: Cell;
  key: Cell | null;
  extraction: Cell | null;
}
type Snapshot = {battle:BattleState; cycle:ThreatCycle; statusSequence:number; objective:DeadAirObjective};
type Frame = RecoverFrame & {objective:DeadAirObjective};

const point = (cell:Cell) => scaleCell(cell,{cols:8,rows:5},{cols:GRID_COLS,rows:GRID_ROWS});
const sameCell = (a:Cell|null,b:Cell|null) => a === null || b === null ? a === b : a.c===b.c && a.r===b.r;
const distance = (a:Cell,b:Cell) => Math.abs(a.c-b.c)+Math.abs(a.r-b.r);
const living = (u:CombatUnit) => !u.defeated && u.hp>0;
const eligible = (u:CombatUnit) => u.team==="ally" && !u.id.startsWith("pet:") && living(u);

function configure(run:any) {
  if(run.specializationPetRole!==undefined){const frozen=parseFrozenPermanentSkills(run.skillSpecializationsV1);const expected=run.specializationPetRole==="mystic"?"pet-fracture-cascade-v1":run.specializationPetRole==="feral"&&frozen?.version===2?"pet-pack-guardian-v1":null;if(!expected||!permanentSelectionPairs(frozen).some(([id,skill])=>id.startsWith("pet:")&&skill===expected))throw Error("invalid_permanent_pet_role");}
  const rules = run.rulesContract, context = run.campaignExtensionContext;
  if (run.missionId !== DEAD_AIR_ID || typeof run.runId!=="string"
      || !/^campaign_c11_dead_[a-f0-9]{32}$/.test(run.runId)
      || !rules || rules.missionId!==DEAD_AIR_ID || rules.missionRevision!==1
      || rules.rulesetVersion!==TACTICAL_VNEXT_RULESET || rules.combatProfileVersion!==3
      || rules.masterySnapshotVersion!==1 || rules.rewardPolicyVersion!==1 || rules.source!=="BACKEND_SNAPSHOT"
      || !context || Object.keys(context).length!==7 || context.version!==2 || context.definitionRevision!==1
      || context.operationId!=="silent-route" || context.beatId!==DEAD_AIR_ID || context.rewardPolicy!=="NONE"
      || !DEAD_AIR_PLANS.includes(context.planId) || !["CANONICAL","SIMULATION"].includes(context.mode)
      || run.fieldContext || run.campaignContext || run.chapterIntel || run.commanderPower
      || !Array.isArray(run.squadIds) || !run.squadIds.every((id:unknown)=>typeof id==="string"))
    throw Error("invalid_dead_air_encounter");
  selectAcceptedBattleRules(rules);
  selectAcceptedIntentRules(rules);
  const profile = parseCombatProfileV3(run.combatProfileV3);
  if (!profile) throw Error("invalid_dead_air_profile");
  const squad = commanderSpawnsForSquad(run.squadIds,run.combatProfileV2?.pet);
  if (!squad) throw Error("invalid_dead_air_roster");
  const layout = DEAD_AIR_ENCOUNTERS[context.planId as DeadAirPlan];

  const spawns = applyRunCombatProfile(withPermanentSpecializations(withTeammateSidegrades(withTacticalPetArchetype([
    ...squad.filter(spawn=>run.squadIds.includes(spawn.id)), ...layout.initial,
  ],run.specializationPetRole),run),run.skillSpecializationsV1,run.specializationPetRole),profile,run.combatProfileV2);
  return {spawns, layout, terminal:point(layout.terminal), key:point(layout.key), exit:point(layout.exit)};
}

function validateCommand(command:DeadAirCommand):boolean {
  if (!command || typeof command!=="object" || Array.isArray(command)) return false;
  const keys = Object.keys(command);
  switch(command.type) {
    case "move": return keys.length===3 && Number.isInteger(command.c) && Number.isInteger(command.r);
    case "skill": return typeof command.skillId==="string"
      && (keys.length===2 && !("targetId" in command) || keys.length===3 && typeof command.targetId==="string");
    case "skip": case "inspect": case "pickup": case "extract": return keys.length===1;
    default: return false;
  }
}

function terminalState(battle:BattleState,victory:boolean):BattleState {
  return {...battle,outcome:victory?"victory":"defeat",activeId:null,actionSkillId:null,mode:"locked",
    results:{victory,turns:battle.round,hostilesEliminated:battle.hostilesEliminated,
      squadStanding:battle.units.filter(u=>u.team==="ally"&&living(u)).length,
      squadDeployed:battle.units.filter(u=>u.team==="ally").length,
      damageTaken:battle.damageTaken,bonesRecovered:0,objectiveComplete:victory}};
}

export function stepDeadAir(run:any,saved?:Snapshot,command?:DeadAirCommand) {
  const {spawns,layout,terminal,key,exit} = configure(run);
  if (!!saved!==!!command || (saved && !saved.objective) || (command && !validateCommand(command))
      || (saved && saved.battle.outcome!=="ongoing")) return null;
  // RECOVER is only the shared engine's pressure/targeting marker and prevents
  // its ELIMINATE shortcut. Never set completed and never execute RECOVER.
  const initial = saved ? null : startBattle(null,spawns,{type:"RECOVER",terminal:layout.terminal,completed:false},
    null,null,null,run.playerGrowth);
  if (saved) resetStatusSeq(saved.statusSequence);
  let battle = saved?.battle ?? initial!.state;
  if(run.skillSpecializationsV1&&run.skillSpecializationsV1.revision!==run.playerGrowth?.revision)throw Error("permanent_skill_snapshot_revision_mismatch");
  validatePermanentBattle(battle,run.skillSpecializationsV1);
  let cycle = saved?.cycle ?? emptyThreatCycle();
  let objective:DeadAirObjective = saved?.objective ?? {phase:"inspect",carrierId:null,terminal,key:null,extraction:null};
  if (!objective || !sameCell(objective.terminal,terminal)
      || !["inspect","pickup","extract"].includes(objective.phase)
      || !sameCell(objective.key,objective.phase==="pickup"?key:null)
      || !sameCell(objective.extraction,objective.phase==="extract"?exit:null)
      || (objective.phase==="extract"
        ? !battle.units.some(u=>u.id===objective.carrierId&&eligible(u))
        : objective.carrierId!==null)
      || battle.objective?.type!=="RECOVER" || battle.objective.completed
      || !sameCell(battle.objective.terminal,objective.key??objective.extraction??terminal))
    throw Error("invalid_dead_air_snapshot");
  const frames:Frame[] = [];
  const frame = (events:BattleEvent[],skillId?:string,interrupted?:boolean) => {
    frames.push({battle,objective,threats:cycle.pending.map(t=>t.plan),events,skillId,interrupted});
  };
  const evaluateCarrier = () => {
    // No key transfer, replacement or recovery from a fallen bearer. Pets can
    // still fight alongside the designated heroes but cannot work the terminal.
    const lostCarrier = objective.phase==="extract" && !battle.units.some(u=>u.id===objective.carrierId&&eligible(u));
    const noHeroes = !battle.units.some(eligible);
    if (battle.outcome==="ongoing" && (lostCarrier || noHeroes)) battle=terminalState(battle,false);
  };
  const advance = () => {
    const next=advanceToNext(battle); battle=next.state; evaluateCarrier();
    cycle=markAlliedReaction(pruneInvalidThreats(cycle,battle),battle); frame(next.events);
  };
  if (command) {
    if (command.type==="inspect" || command.type==="pickup" || command.type==="extract") {
      const active=battle.units.find(u=>u.id===battle.activeId);
      if (!active || !eligible(active) || active.hasActed) return null;
      let copy:string;
      if (command.type==="inspect") {
        if (objective.phase!=="inspect" || distance(active,terminal)>1) return null;
        objective={...objective,phase:"pickup",key};
        copy="TERMINAL INSPECTED";
        battle={...battle,objective:{type:"RECOVER",terminal:key,completed:false}};
      } else if(command.type==="pickup") {
        if (objective.phase!=="pickup" || !sameCell(active,key)) return null;
        objective={...objective,phase:"extract",carrierId:active.id,key:null,extraction:exit};
        copy="KEY RECOVERED";
        battle={...battle,objective:{type:"RECOVER",terminal:exit,completed:false}};
        if(layout.afterPickup.length) battle=deployHostiles(battle,[...layout.afterPickup]);
      } else {
        if (objective.phase!=="extract" || objective.carrierId!==active.id || !sameCell(active,exit)) return null;
        objective={...objective,phase:"extracted"};
        copy="BEARER EXTRACTED";
      }
      battle={...battle,units:battle.units.map(u=>u.id===active.id?{...u,hasActed:true}:u),actionSkillId:null,mode:"locked"};
      if (objective.phase==="extracted") battle=terminalState(battle,true);
      cycle=pruneInvalidThreats(cycle,battle);
      frame([{type:"ticker",text:copy}]);
      if (battle.outcome==="ongoing") advance();
    } else {
      const combatCommand:RecoverCommand = command.type==="skip"?{type:"skip"}:command as RecoverCommand;
      const action=legalAlliedAction(battle,combatCommand);
      if(!action) return null;
      const interrupt=command.type==="skill" && command.targetId
        ? interruptLockedThreatAfterControl(cycle,battle,action.state,action.actor.id,command.targetId,command.skillId,action.events)
        : {cycle,interrupted:false};
      battle=action.state; evaluateCarrier();
      cycle=command.type==="move"?interrupt.cycle:pruneInvalidThreats(interrupt.cycle,battle);
      frame(action.events,command.type==="skill"?command.skillId:undefined,interrupt.interrupted);
      if(battle.outcome==="ongoing"&&command.type!=="move") advance();
    }
  } else if (initial) frame(initial.events);

  for(let count=0;battle.outcome==="ongoing";count++) {
    const actor=battle.units.find(u=>u.id===battle.activeId);
    if(actor?.team==="ally") break;
    if(!actor||count===64) throw Error("dead_air_activation_limit");
    const step=enemyActivation(battle,cycle);
    battle=step.state; cycle=step.cycle; evaluateCarrier();
    frame(step.events,"skillId" in step?step.skillId:undefined);
    if(battle.outcome==="ongoing") advance();
  }
  let report=null;
  if (battle.outcome!=="ongoing") {
    const victory=battle.outcome==="victory";
    if (!battle.results || victory !== (objective.phase==="extracted"))
      throw Error("dead_air_terminal_mismatch");
    battle={...battle,results:{...battle.results,bonesRecovered:0,objectiveComplete:victory}};
    report={victory,turns:battle.round,squadStanding:battle.results!.squadStanding,
      squadDeployed:run.squadIds.length,objectiveComplete:victory,carrierId:objective.carrierId};
    for (const f of frames) if(f.battle.results) f.battle={...f.battle,results:
      {...f.battle.results,bonesRecovered:0,objectiveComplete:victory}};
  }
  return {battle,cycle:{...cycle,ledger:[]},statusSequence:getStatusSequence(),objective,report,frames};
}
