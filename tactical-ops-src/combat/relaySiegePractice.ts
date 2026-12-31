/** Session-only Relay Siege defense. Existing combat actions, pathing, initiative and intents;
 * independent local objective wrapper, no accepted-run binding, grants or settlement. */
import { advanceToNext, applyAi, createBattle, deployHostiles, tryMove, trySkip } from "./battle";
import { chooseAiAction } from "./ai";
import { enemyActivation, legalAlliedAction, type RecoverCommand, type RecoverFrame } from "./recoverAuthority";
import { planCoordinatedEnemy } from "./squadCoordination";
import { selectAcceptedBattleRules, type BattleEvent, type BattleState, type Cell, type CombatUnit, type InterceptObjective } from "./types";
import { selectAcceptedIntentRules, TACTICAL_VNEXT_RULESET } from "./intentContract";
import { emptyThreatCycle, interruptLockedThreatAfterControl, markAlliedReaction, pruneInvalidThreats, type ThreatCycle } from "./intentScheduler";
import { scaleCell } from "./battlefieldTopology";
import { getStatusSequence, resetStatusSeq } from "./effects";
import { UNIT_DEFS, type SpawnSpec } from "../data/units";
import { tacticalPetDef } from "../data/companion";
import type { GrowthSnapshot } from "../data/playerGrowth";

export function relaySiegePracticeEnabled():boolean {
  return typeof window==="undefined"||(window as Window & {__AH_RELAY_SIEGE_PRACTICE_V1__?:boolean}).__AH_RELAY_SIEGE_PRACTICE_V1__!==false;
}
export const RELAY_SIEGE_PRACTICE_ID="relay-siege-defense-practice";
export const SIEGE_ASSAULTS=3, SIEGE_MAX_INTEGRITY=2;
export type SiegeFormation="north"|"south";
const relayLegacy:Cell={c:1,r:2};
const entryLegacy:Cell[]=[{c:5,r:0},{c:5,r:4},{c:6,r:2}];
const entryRounds=[1,2,3];
const entryName=["NORTH","SOUTH","CENTRE"];
const toBoard=(c:Cell)=>scaleCell(c,{cols:8,rows:5},{cols:10,rows:7});
const relay=toBoard(relayLegacy), dist=(a:Cell,b:Cell)=>Math.abs(a.c-b.c)+Math.abs(a.r-b.r);
const pet=tacticalPetDef({id:"siege-training-pup",name:"PUP",img:"/images/pet_progression/v1/defaultpup.webp"});
const growth:GrowthSnapshot={version:2,revision:0,heroes:[
  {heroId:"alpha",discipline:"vanguard",ranks:{}},{heroId:"ally-02",discipline:"disruptor",ranks:{}},
  {heroId:"ally-03",discipline:null,ranks:{}},
]};
const runnerId=(n:number)=>"siege-runner-"+n;
const objective=(id:string):InterceptObjective=>({type:"INTERCEPT",targetId:id,exit:relay,screenedEscape:true});
function assault(wave:number):SpawnSpec[]{
  const runner:SpawnSpec={...entryLegacy[wave-1],defId:"hostile",id:runnerId(wave),
    unitDef:{...UNIT_DEFS.hostile,defId:"signal-courier",name:"HOUND RUNNER"}};
  const escort:SpawnSpec=wave===1?{c:3,r:2,defId:"hostile",id:"siege-1-h4"}:
    wave===2?{c:4,r:1,defId:"hostile",id:"siege-2-h2"}:{c:4,r:3,defId:"hostile",id:"siege-3-h3"};
  return [runner,escort];
}
export type RelaySiegeView={
  revision:number;wave:number;integrity:number;stopped:number;breaches:number;
  formation:SiegeFormation;skillTraining?:true;status:"ACTIVE"|"VICTORY"|"DEFEAT";battle:BattleState;
  threats:RecoverFrame["threats"]; nextEntry:Cell|null; nextRound:number|null; activeRunners:string[]; frames?:RecoverFrame[];
};
function localRules(){const rules={rulesetVersion:TACTICAL_VNEXT_RULESET};selectAcceptedBattleRules(rules);selectAcceptedIntentRules(rules);}
export class RelaySiegePractice {
  private battle:BattleState;private cycle:ThreatCycle=emptyThreatCycle();private statusSequence=0;
  private wave=1;private integrity=SIEGE_MAX_INTEGRITY;private stopped=0;private breaches=0;
  private revision=0;private status:RelaySiegeView["status"]="ACTIVE";private frames:RecoverFrame[]=[];
  private resolved=new Set<string>();
  constructor(private formation:SiegeFormation,private trainingKit?:CombatUnit[]){
    if(formation!=="north"&&formation!=="south")throw Error("invalid_siege_formation");
    localRules();
    const allies:SpawnSpec[]=[{defId:"alpha",id:"alpha",c:2,r:2},
      {defId:"ally-02",id:"ally-02",c:2,r:formation==="north"?0:4},
      {defId:pet.defId,id:pet.defId,c:1,r:formation==="north"?4:0,unitDef:pet}];
    // The optional kit can only come from session-local specialization
    // preparation. Keep the canonical personal snapshot and legacy board;
    // no accepted operation, progression writer or reward API is involved.
    if(trainingKit){
      if(trainingKit.length!==3||trainingKit[0]?.id!=="alpha"||new Set(trainingKit.map(u=>u.id)).size!==3||
        trainingKit.some(u=>u.team!=="ally"||u.defeated||!u.skillIds.length))throw Error("invalid_skill_training_kit");
      this.trainingKit=structuredClone(trainingKit);
      const deployments=trainingKit.map((u,i):SpawnSpec=>({id:u.id,defId:u.defId,c:allies[i].c,r:allies[i].r,
        unitDef:{defId:u.defId,name:u.name,team:u.team,role:u.role,hp:u.maxHp,atk:u.atk,def:u.def,spd:u.spd,move:u.move,
          sprite:u.sprite,attackSprite:u.attackSprite,portrait:u.portrait,skillIds:[...u.skillIds],recoverRange:u.recoverRange,
          combatMastery:u.combatMastery,gearImpactV31:u.gearImpactV31}}));
      this.battle=createBattle(null,[...deployments,...assault(1)],{...objective(runnerId(1)),exit:relayLegacy});
      this.battle={...this.battle,units:this.battle.units.map(u=>{
        const source=trainingKit.find(t=>t.id===u.id);
        if(!source)return u;
        return {...structuredClone(source),c:u.c,r:u.r,hp:source.maxHp,statuses:[],cooldowns:Object.fromEntries(source.skillIds.map(id=>[id,0])),
          meter:0,hasMoved:false,hasActed:false,defeated:false,gearOffenseCarryV31:0,gearGuardCarryV31:0};
      })};
    }else this.battle=createBattle(null,[...allies,...assault(1)],{...objective(runnerId(1)),exit:relayLegacy},null,null,null,growth);
    this.advance();this.toPlayer();
  }
  private runners(){return this.battle.units.filter(u=>u.id.startsWith("siege-runner-")&&!u.defeated&&!this.resolved.has(u.id));}
  view(withFrames=false):RelaySiegeView{
    return {revision:this.revision,wave:this.wave,integrity:this.integrity,stopped:this.stopped,breaches:this.breaches,
      formation:this.formation,...(this.trainingKit?{skillTraining:true as const}:{}),status:this.status,battle:this.battle,threats:this.cycle.pending.map(x=>x.plan),
      activeRunners:this.runners().map(u=>u.id),nextEntry:this.wave<SIEGE_ASSAULTS?toBoard(entryLegacy[this.wave]):null,
      nextRound:this.wave<SIEGE_ASSAULTS?entryRounds[this.wave]:null,...(withFrames?{frames:this.frames}:{})};
  }
  private frame(events:BattleEvent[],skillId?:string,interrupted?:boolean){
    this.frames.push({battle:this.battle,threats:this.cycle.pending.map(x=>x.plan),events,skillId,interrupted});
  }
  private stop(status:"VICTORY"|"DEFEAT",events:BattleEvent[]){
    this.status=status;this.cycle=emptyThreatCycle();
    const alive=this.battle.units.filter(u=>u.team==="ally"&&!u.defeated).length,victory=status==="VICTORY";
    this.battle={...this.battle,outcome:victory?"victory":"defeat",activeId:null,mode:"locked",actionSkillId:null,
      results:{victory,turns:this.battle.round,hostilesEliminated:this.battle.hostilesEliminated,squadStanding:alive,
        squadDeployed:3,damageTaken:this.battle.damageTaken,bonesRecovered:0,objectiveComplete:victory}};
    this.frame(events);
  }
  private breach(id:string){
    if(this.resolved.has(id))throw Error("duplicate_siege_breach");
    this.resolved.add(id);this.integrity--;this.breaches++;
    // A breach is not a kill. Remove the runner, preserving every other unit.
    this.battle={...this.battle,units:this.battle.units.filter(u=>u.id!==id),activeId:null,actionSkillId:null,mode:"locked",outcome:"ongoing",results:null,failureReason:undefined};
    this.frame([{type:"ticker",text:"RELAY BREACHED · "+this.integrity+"/"+SIEGE_MAX_INTEGRITY}]);
    this.reconcile();
  }
  private reconcile(){
    if(this.status!=="ACTIVE")return;
    const events:BattleEvent[]=[];
    for(const u of this.battle.units){
      if(u.id.startsWith("siege-runner-")&&u.defeated&&!this.resolved.has(u.id)){
        this.resolved.add(u.id);this.stopped++;events.push({type:"ticker",text:"RUNNER STOPPED · "+this.stopped+"/"+SIEGE_ASSAULTS});
      }
    }
    if(this.integrity<=0||!this.battle.units.some(u=>u.team==="ally"&&!u.defeated)){this.stop("DEFEAT",events);return;}
    if(this.resolved.size===SIEGE_ASSAULTS){this.stop("VICTORY",events);return;}
    // The engine's single-route Intercept verdict is only a phase event here;
    // it must never trigger a server result or end the defense before all runners resolve.
    if(this.battle.outcome!=="ongoing"){
      if(this.battle.failureReason==="TARGET_ESCAPED"){
        const obj=this.battle.objective;
        if(obj?.type!=="INTERCEPT"||this.resolved.has(obj.targetId))throw Error("invalid_breach_outcome");
        this.breach(obj.targetId);return;
      }
      this.battle={...this.battle,outcome:"ongoing",results:null,failureReason:undefined,activeId:null,mode:"locked",actionSkillId:null};
    }
    while(this.wave<SIEGE_ASSAULTS&&this.battle.round>=entryRounds[this.wave]){
      this.wave++;this.battle=deployHostiles(this.battle,assault(this.wave));
      events.push({type:"ticker",text:"ASSAULT "+this.wave+" · "+entryName[this.wave-1]+" INBOUND"});
    }
    const nearest=this.runners().sort((a,b)=>dist(a,relay)-dist(b,relay)||a.id.localeCompare(b.id))[0];
    // Keep an unresolved local route until the next scheduled entry when no runner is alive.
    this.battle={...this.battle,objective:objective(nearest?.id??runnerId(this.wave+1))};
    this.cycle=pruneInvalidThreats(this.cycle,this.battle);
    if(events.length)this.frame(events);
  }
  private advance(){
    if(this.status!=="ACTIVE")return;
    const next=advanceToNext(this.battle,true);this.battle=next.state;
    this.cycle=markAlliedReaction(pruneInvalidThreats(this.cycle,this.battle),this.battle);
    this.frame(next.events);this.reconcile();
  }
  private playRunner(id:string){
    const actor=this.battle.units.find(u=>u.id===id);
    if(!actor||actor.defeated||actor.hasActed)throw Error("invalid_siege_runner");
    // For this actual runner only, reuse the engine's screened Intercept pathfinder.
    const scoped={...this.battle,objective:objective(id)};
    if(dist(actor,relay)<=1){
      const skipped=trySkip(scoped);if(!skipped.ok)throw Error("invalid_siege_breach");
      this.battle=skipped.state;this.breach(id);return;
    }
    const action=chooseAiAction(scoped);
    if(action.type==="move"&&dist(action.to,relay)<=1){
      const moved=tryMove(scoped,action.to.c,action.to.r);
      if(moved.ok){
        this.battle=moved.state;this.frame(moved.events);
        // Entering the exact relay tile is itself an absorbed breach; otherwise spend the
        // ordinary action on the relay. Never apply planned.then to an ally as well.
        if(this.battle.outcome==="ongoing"){
          const skipped=trySkip(this.battle);if(!skipped.ok)throw Error("invalid_siege_breach");
          this.battle=skipped.state;
        }else this.battle={...this.battle,failureReason:undefined,outcome:"ongoing",results:null};
        this.breach(id);return;
      }
    }
    const applied=applyAi(scoped,action);this.battle=applied.state;
    const skill=action.type==="skill"?action:action.type==="move"?action.then:undefined;
    this.frame(applied.events,skill?.type==="skill"?skill.skillId:undefined);this.reconcile();
  }
  private toPlayer(){
    for(let n=0;this.status==="ACTIVE";n++){
      if(n>=64)throw Error("siege_activation_limit");
      const actor=this.battle.units.find(u=>u.id===this.battle.activeId);
      if(actor?.team==="ally"&&!actor.defeated){this.statusSequence=getStatusSequence();return;}
      if(actor?.team==="enemy"&&!actor.defeated){
        if(actor.id.startsWith("siege-runner-"))this.playRunner(actor.id);
        else{
          const step=enemyActivation(this.battle,this.cycle,planCoordinatedEnemy);this.battle=step.state;this.cycle=step.cycle;
          this.frame(step.events,"skillId" in step?step.skillId:undefined);this.reconcile();
        }
      }
      if(this.status==="ACTIVE")this.advance();
    }
    this.statusSequence=getStatusSequence();
  }
  command(command:RecoverCommand):RelaySiegeView|null{
    if(this.status!=="ACTIVE"||!["skill","move","skip"].includes(command.type))return null;
    localRules();resetStatusSeq(this.statusSequence);
    const legal=legalAlliedAction(this.battle,command);if(!legal)return null;
    this.frames=[];
    const interrupt=command.type==="skill"&&command.targetId
      ?interruptLockedThreatAfterControl(this.cycle,this.battle,legal.state,legal.actor.id,command.targetId,command.skillId,legal.events)
      :{cycle:this.cycle,interrupted:false};
    this.battle=legal.state;this.cycle=pruneInvalidThreats(interrupt.cycle,this.battle);
    this.frame(legal.events,command.type==="skill"?command.skillId:undefined,interrupt.interrupted);this.reconcile();
    if(this.status==="ACTIVE"&&(command.type!=="move"||!this.battle.activeId))this.advance();
    if(this.status==="ACTIVE")this.toPlayer();
    this.revision++;this.statusSequence=getStatusSequence();
    return this.view(true);
  }
}
