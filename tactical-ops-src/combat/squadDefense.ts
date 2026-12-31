/** Stationary, deterministic Relay Siege practice. Uses ordinary engine actions,
 * cooldowns, initiative, skills and damage, but a separate local defense objective. */
import {advanceToNext,createBattle,deployHostiles,tryMove,trySkill,trySkip} from "./battle";
import {availableSkills,unitSkills} from "./skills";
import {resolveSkillTargets,skillNeedsTargetPick} from "./targeting";
import {cellKey,chebyshev,reachableCells,canOccupy} from "./movement";
import {selectAcceptedBattleRules,type Cell,type CombatUnit,type BattleState,type BattleEvent} from "./types";
import {selectAcceptedIntentRules,TACTICAL_VNEXT_RULESET} from "./intentContract";
import {scaleCell} from "./battlefieldTopology";
import {resetStatusSeq,getStatusSequence} from "./effects";
import {UNIT_DEFS,type SpawnSpec} from "../data/units";
import {tacticalPetDef} from "../data/companion";
import type {GrowthSnapshot} from "../data/playerGrowth";
export const SQUAD_DEFENSE_ID="relay-siege-squad-defense";
export function squadDefenseEnabled(){return typeof window==="undefined"||(window as Window&{__AH_SQUAD_DEFENSE_V1__?:boolean}).__AH_SQUAD_DEFENSE_V1__!==false;}
const pup=tacticalPetDef({id:"siege-defense-pup",name:"PUP",img:"/images/pet_progression/v1/defaultpup.webp"});
export const DEFENDERS=["alpha","ally-02",pup.defId] as const;
export type DefenderId=typeof DEFENDERS[number];
export type DefensePlacement=Record<DefenderId,Cell|null>;
const growth:GrowthSnapshot={version:2,revision:0,heroes:[{heroId:"alpha",discipline:"vanguard",ranks:{}},{heroId:"ally-02",discipline:null,ranks:{}},{heroId:"ally-03",discipline:null,ranks:{}}]};
export type Lane="north"|"center"|"south";
type Arrival={id:string;lane:Lane;round:number;wave:number;kind:"runner"|"skirmisher"|"disruptor"};
const west=(r:number,from:number,to:number)=>Array.from({length:from-to+1},(_,i)=>({c:from-i,r}));
export const DEFENSE_MAP={cols:10,rows:7,relay:{c:1,r:3},legacy:{cols:8,rows:5},zone:{minC:2,maxC:8,minR:0,maxR:6},ingress:{north:{c:7,r:0},center:{c:7,r:2},south:{c:7,r:4}},paths:{
  north:[{c:9,r:0},...west(1,9,1),{c:1,r:2}],
  center:west(3,9,2),
  south:[{c:9,r:6},...west(5,9,1),{c:1,r:4}]
},arrivals:[
  {id:"sd-1-runner",lane:"north",round:1,wave:1,kind:"runner"},
  {id:"sd-2-runner",lane:"south",round:1,wave:1,kind:"runner"},
  {id:"sd-3-h4",lane:"center",round:3,wave:2,kind:"skirmisher"},
  {id:"sd-4-runner",lane:"north",round:3,wave:2,kind:"runner"},
  {id:"sd-5-h3",lane:"south",round:5,wave:3,kind:"disruptor"},
  {id:"sd-6-runner",lane:"center",round:5,wave:3,kind:"runner"},
] as Arrival[],integrity:3};
const pathKeys=new Set(Object.values(DEFENSE_MAP.paths).flat().map(p=>cellKey(p.c,p.r)));
export const DEFENSE_CELLS:Cell[]=Array.from({length:DEFENSE_MAP.cols*DEFENSE_MAP.rows},(_,i)=>({c:i%DEFENSE_MAP.cols,r:Math.floor(i/DEFENSE_MAP.cols)})).filter(p=>p.c>=DEFENSE_MAP.zone.minC&&p.c<=DEFENSE_MAP.zone.maxC&&p.r>=DEFENSE_MAP.zone.minR&&p.r<=DEFENSE_MAP.zone.maxR&&!pathKeys.has(cellKey(p.c,p.r)));
export const blankPlacement=():DefensePlacement=>({"alpha":null,"ally-02":null,[pup.defId]:null} as DefensePlacement);
export function legalPlacement(placement:DefensePlacement,id:DefenderId,cell:Cell):boolean{return DEFENDERS.includes(id)&&DEFENSE_CELLS.some(p=>p.c===cell.c&&p.r===cell.r)&&DEFENDERS.every(k=>k===id||!placement[k]||cellKey(placement[k]!.c,placement[k]!.r)!==cellKey(cell.c,cell.r));}
function validateMap(){
  for(const key of Object.keys(DEFENSE_MAP.paths) as Lane[]){
    const path=DEFENSE_MAP.paths[key],entry=scaleCell(DEFENSE_MAP.ingress[key],DEFENSE_MAP.legacy,DEFENSE_MAP);
    const d=(a:Cell,b:Cell)=>Math.abs(a.c-b.c)+Math.abs(a.r-b.r);
    if(d(entry,path[0])!==0||d(path[path.length-1],DEFENSE_MAP.relay)!==1||path.some((p,i)=>p.c<0||p.r<0||p.c>=DEFENSE_MAP.cols||p.r>=DEFENSE_MAP.rows||i>0&&d(p,path[i-1])!==1))throw Error("invalid_defense_map");
  }
}
validateMap();
function rules(){const v={rulesetVersion:TACTICAL_VNEXT_RULESET};selectAcceptedBattleRules(v);selectAcceptedIntentRules(v);}
function allySpawns():SpawnSpec[]{return [{defId:"alpha",id:"alpha",c:2,r:1},{defId:"ally-02",id:"ally-02",c:3,r:1},{defId:pup.defId,id:pup.defId,c:4,r:1,unitDef:pup}];}
const neutralObjective={type:"RECOVER" as const,terminal:{c:1,r:2},completed:false};
export function defenseSetupBattle(placement:DefensePlacement){
  rules();
  const state=createBattle(null,allySpawns(),neutralObjective,null,null,null,growth);
  return {...state,activeId:null,mode:"locked" as const,units:state.units.filter(u=>placement[u.id as DefenderId]).map(u=>({...u,...placement[u.id as DefenderId]!}))};
}
export function defenseKit(){
  rules();
  return createBattle(null,allySpawns(),neutralObjective,null,null,null,growth).units;
}
export type DefenseCoverage={id:string;name:string;slot:string;support:boolean;cells:Cell[];pathCells:number};
export function defenseCoverage(unit:CombatUnit,at:Cell):DefenseCoverage[]{
  return unitSkills(unit).map(skill=>{
    const support=skill.targetType==="ALLY_AOE"||skill.targetType==="ALLY_SINGLE"||skill.targetType==="SELF";
    const cells=Array.from({length:DEFENSE_MAP.cols*DEFENSE_MAP.rows},(_,i)=>({c:i%DEFENSE_MAP.cols,r:Math.floor(i/DEFENSE_MAP.cols)})).filter(p=>{
      const d=chebyshev(at,p);
      return skill.targetType==="ALLY_AOE"||skill.targetType==="ENEMY_AOE"?d<=skill.radius:skill.targetType==="SELF"?d===0:d>=skill.minRange&&d<=skill.maxRange;
    });
    return {id:skill.id,name:skill.name,slot:skill.slot,support,cells,pathCells:support?0:cells.filter(p=>pathKeys.has(cellKey(p.c,p.r))).length};
  });
}
export function squadLaneCoverage(kit:CombatUnit[],placement:DefensePlacement){
  const covered=new Set<string>();
  for(const u of kit){const at=placement[u.id as DefenderId];if(!at)continue;
    for(const skill of defenseCoverage(u,at))if(!skill.support)for(const p of skill.cells){const key=cellKey(p.c,p.r);if(pathKeys.has(key))covered.add(key);}
  }
  return {covered:covered.size,total:pathKeys.size,cells:[...new Map(Object.values(DEFENSE_MAP.paths).flat().filter(q=>covered.has(cellKey(q.c,q.r))).map(q=>[cellKey(q.c,q.r),q])).values()]};
}
type Contribution={casts:Record<string,number>;directDamage:number;statusApplications:number;directStops:number};
export type DefenseFrame={before:BattleState;battle:BattleState;events:BattleEvent[];skillId?:string;actorId?:string};
export type DefenseView={revision:number;status:"ACTIVE"|"VICTORY"|"DEFEAT";battle:BattleState;wave:number;integrity:number;stopped:number;breaches:number;total:number;arrived:number;remaining:number;contributions:Record<string,Contribution>;placement:DefensePlacement;reason:string|null;nextWave:number|null;nextRound:number|null;frames?:DefenseFrame[]};
const arrivalById=new Map(DEFENSE_MAP.arrivals.map(a=>[a.id,a]));
function routeProgress(u:CombatUnit){const a=arrivalById.get(u.id);return a?DEFENSE_MAP.paths[a.lane].findIndex(p=>p.c===u.c&&p.r===u.r):-1;}
function remaining(u:CombatUnit){const a=arrivalById.get(u.id);return a?DEFENSE_MAP.paths[a.lane].length-1-routeProgress(u):999;}
function spawnSpec(a:Arrival):SpawnSpec{return {defId:"hostile",id:a.id,...DEFENSE_MAP.ingress[a.lane],...(a.kind==="runner"?{unitDef:{...UNIT_DEFS.hostile,defId:"signal-courier",name:"HOUND RUNNER"}}:{})};}
export class SquadDefense{
  private battle:BattleState;private revision=0;private status:DefenseView["status"]="ACTIVE";private integrity=DEFENSE_MAP.integrity;
  private stopped=0;private breaches=0;private wave=1;private reason:string|null=null;private entered=new Set<string>();private resolved=new Set<string>();private frames:DefenseFrame[]=[];private statusSeq=0;
  private contributions:Record<string,Contribution>=Object.fromEntries(DEFENDERS.map(id=>[id,{casts:{},directDamage:0,statusApplications:0,directStops:0}]));
  constructor(private placement:DefensePlacement){
    for(const id of DEFENDERS)if(!placement[id]||!legalPlacement(placement,id,placement[id]!))throw Error("illegal_defense_placement");
    rules();this.placement=structuredClone(placement);
    this.battle=defenseSetupBattle(this.placement);
    this.arrive();this.battle={...this.battle,actionsLeftInRound:this.battle.units.length};this.advance();this.statusSeq=getStatusSequence();
  }
  view(frames=false):DefenseView{const next=DEFENSE_MAP.arrivals.find(a=>!this.entered.has(a.id));return{revision:this.revision,status:this.status,battle:this.battle,wave:this.wave,integrity:this.integrity,stopped:this.stopped,breaches:this.breaches,total:DEFENSE_MAP.arrivals.length,arrived:this.entered.size,remaining:DEFENSE_MAP.arrivals.length-this.resolved.size,contributions:structuredClone(this.contributions),placement:this.placement,reason:this.reason,nextWave:next?.wave??null,nextRound:next?.round??null,...(frames?{frames:this.frames}:{})};}
  private record(before:BattleState,events:BattleEvent[],actor?:CombatUnit,skillId?:string){
    this.frames.push({before,battle:this.battle,events,skillId,actorId:actor?.id});
    if(actor?.team==="ally"&&skillId){
      const c=this.contributions[actor.id];c.casts[skillId]=(c.casts[skillId]??0)+1;
      for(const e of events){const target=before.units.find(u=>u.id===e.unitId);if(e.type==="damage"&&target?.team==="enemy")c.directDamage+=Math.min(e.amount??0,target.hp);if(e.type==="status")c.statusApplications++;if(e.type==="defeat"&&target?.team==="enemy")c.directStops++;}
    }
  }
  private arrive(){
    for(const a of DEFENSE_MAP.arrivals){
      if(this.entered.has(a.id)||this.battle.round<a.round)continue;
      const entry=DEFENSE_MAP.paths[a.lane][0];
      if(!canOccupy(this.battle.units,entry.c,entry.r))continue;
      const before=this.battle;this.battle=deployHostiles(this.battle,[spawnSpec(a)]);
      const spawned=this.battle.units.find(u=>u.id===a.id)!;
      if(spawned.c!==entry.c||spawned.r!==entry.r)throw Error("lane_entry_mismatch");
      this.entered.add(a.id);this.wave=Math.max(this.wave,a.wave);
      this.record(before,[{type:"ticker",text:"WAVE "+a.wave+" · "+a.lane.toUpperCase()+" INBOUND"}]);
    }
  }
  private reconcile(){
    for(const u of this.battle.units)if(u.team==="enemy"&&u.defeated&&!this.resolved.has(u.id)){this.resolved.add(u.id);this.stopped++;}
    if(this.integrity<=0)this.finish("DEFEAT","Relay breached");
    else if(!this.battle.units.some(u=>u.team==="ally"&&!u.defeated))this.finish("DEFEAT","Squad defeated");
    else if(this.resolved.size===DEFENSE_MAP.arrivals.length)this.finish("VICTORY","All attacks resolved");
  }
  private finish(status:"VICTORY"|"DEFEAT",reason:string){
    if(this.status!=="ACTIVE")return;this.status=status;this.reason=reason;
    const before=this.battle,victory=status==="VICTORY";
    this.battle={...before,activeId:null,actionSkillId:null,mode:"locked",outcome:victory?"victory":"defeat",results:{victory,turns:before.round,hostilesEliminated:before.hostilesEliminated,squadStanding:before.units.filter(u=>u.team==="ally"&&!u.defeated).length,squadDeployed:3,damageTaken:before.damageTaken,bonesRecovered:0,objectiveComplete:victory}};
    this.record(before,[{type:"ticker",text:reason.toUpperCase()}]);
  }
  private advance(){
    const before=this.battle,step=advanceToNext(before);this.battle=step.state;this.record(before,step.events);this.reconcile();if(this.status==="ACTIVE")this.arrive();
  }
  private skill(actor:CombatUnit,id:string,target?:string){
    const before=this.battle,res=trySkill(before,id,target);
    if(!res.ok)throw Error("illegal_auto_skill:"+id);
    this.battle=res.state;this.record(before,res.events,actor,id);
  }
  private skip(){const before=this.battle,res=trySkip(before);if(!res.ok)throw Error("illegal_auto_skip");this.battle=res.state;this.record(before,res.events);}
  private ally(actor:CombatUnit){
    const foes=this.battle.units.filter(u=>u.team==="enemy"&&!u.defeated).sort((a,b)=>remaining(a)-remaining(b)||a.hp-b.hp||a.id.localeCompare(b.id));
    const skills=availableSkills(this.battle,actor).filter(s=>s.ready);
    const lead=foes.find(f=>skills.some(s=>s.targetType==="ENEMY_SINGLE"&&s.targets.includes(f.id)));
    const buff=skills.find(s=>s.targetType==="ALLY_AOE"&&s.effects.some(e=>e.kind==="status"&&e.status==="ATK_UP"));
    const direct=lead?skills.filter(s=>s.targetType==="ENEMY_SINGLE"&&s.targets.includes(lead.id)&&s.effects.some(e=>e.kind==="damage")).sort((a,b)=>Math.max(...b.effects.map(e=>e.kind==="damage"?e.multiplier:0))-Math.max(...a.effects.map(e=>e.kind==="damage"?e.multiplier:0))):[];
    if(buff){
      const allies=resolveSkillTargets(this.battle.units,actor,buff).filter(u=>u.id!==actor.id&&!u.statuses.some(s=>s.type==="ATK_UP")&&foes.some(f=>availableSkills(this.battle,u).some(s=>s.targetType==="ENEMY_SINGLE"&&s.targets.includes(f.id))));
      // Only buff if another defender actually covers present danger, and no direct imminent breach.
      if(allies.length>=1&&(!lead||remaining(lead)>3)&&foes.length)this.skill(actor,buff.id);
      else if(lead&&direct[0])this.skill(actor,direct[0].id,lead.id);
      else this.skip();
      return;
    }
    if(!lead){this.skip();return;}
    const slowSkill=skills.find(s=>s.targetType==="ENEMY_SINGLE"&&s.targets.includes(lead.id)&&s.effects.some(e=>e.kind==="status"&&e.status==="SPD_DOWN"));
    if(!lead.statuses.some(s=>s.type==="SPD_DOWN")&&remaining(lead)>0&&slowSkill){this.skill(actor,slowSkill.id,lead.id);return;}
    const weaken=skills.find(s=>s.targetType==="ENEMY_SINGLE"&&s.targets.includes(lead.id)&&s.effects.some(e=>e.kind==="status"&&e.status==="ATK_DOWN"));
    if(lead.hp>30&&remaining(lead)>4&&!lead.statuses.some(s=>s.type==="ATK_DOWN")&&this.battle.units.some(u=>u.team==="ally"&&!u.defeated&&chebyshev(u,lead)<=1)&&direct[0]?.cooldownMax===0&&weaken){this.skill(actor,weaken.id,lead.id);return;}
    if(direct[0])this.skill(actor,direct[0].id,lead.id);else this.skip();
  }

  private enemy(actor:CombatUnit){
    const a=arrivalById.get(actor.id)!;const route=DEFENSE_MAP.paths[a.lane],i=routeProgress(actor);
    if(i<0)throw Error("enemy_off_lane");
    const reachable=reachableCells(actor,this.battle.units);let next=route[i];
    for(let j=i+1;j<Math.min(route.length,i+actor.move+1);j++){
      const p=route[j];if(!canOccupy(this.battle.units,p.c,p.r,actor.id)||!reachable.some(x=>x.c===p.c&&x.r===p.r))break;next=p;
    }
    if(next!==route[i]){const before=this.battle,result=tryMove(before,next.c,next.r);if(!result.ok)throw Error("illegal_lane_move");this.battle=result.state;this.record(before,result.events);}
    const cur=this.battle.units.find(u=>u.id===actor.id)!;
    if(routeProgress(cur)===route.length-1){
      this.skip();const before=this.battle;this.integrity--;this.breaches++;this.resolved.add(actor.id);
      this.battle={...before,units:before.units.filter(u=>u.id!==actor.id),activeId:null,mode:"locked"};this.record(before,[{type:"ticker",text:"RELAY BREACHED · "+a.lane.toUpperCase()+" "+(a.kind==="runner"?"RUNNER":a.kind.toUpperCase())+" · "+this.integrity+"/"+DEFENSE_MAP.integrity}]);return;
    }
    const target=this.battle.units.filter(u=>u.team==="ally"&&!u.defeated).sort((a,b)=>a.hp-b.hp||a.id.localeCompare(b.id));
    const skills=availableSkills(this.battle,cur).filter(s=>s.ready&&s.targetType==="ENEMY_SINGLE").reverse();
    for(const skill of skills){const t=target.find(t=>skill.targets.includes(t.id));if(t){this.skill(cur,skill.id,t.id);return;}}
    this.skip();
  }
  step():DefenseView{
    if(this.status!=="ACTIVE")return this.view();
    rules();resetStatusSeq(this.statusSeq);this.frames=[];
    const actor=this.battle.units.find(u=>u.id===this.battle.activeId);
    if(actor&&!actor.defeated){if(actor.team==="ally")this.ally(actor);else this.enemy(actor);}
    this.reconcile();
    if(this.status==="ACTIVE")this.advance();
    if(this.revision>400&&this.status==="ACTIVE")throw Error("defense_activation_limit");
    this.statusSeq=getStatusSequence();this.revision++;return this.view(true);
  }
}
