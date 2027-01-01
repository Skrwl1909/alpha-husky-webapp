import {rtThrustSkill,type RTThrustPolicy} from "./rtThrustPolicy";
import {prototypeBehaviorId} from "../data/permanentSkillCatalog";
/** Real-time Squad Defense is an isolated training session, not a second combat
 * ruleset. Uses canonical roster, skills, targeting, effects and damage. No
 * initiative queue, backend commands, settlement, or persistent state.
 *
 * One fixed 100 ms simulation quantum; every mover progresses independently in
 * integer milli-cells and every ready actor may cast once in the same quantum.
 * Exact tie ordering: existing status expiry/DOT, spawn, movement, allied casts
 * (stable roster order), hostile casts (stable arrival order), breach resolution.
 * A lethal hit cancels a later tied cast; no per-render iteration or random input.
 */
import {applySkill,unitSkills,skillReady} from "./skills";
import {resolveSkillTargets,skillNeedsTargetPick,skillGeometryCells,inSkillRange} from "./targeting";
import {effectiveAtk,effectiveSpd,getStatusSequence,resetStatusSeq,STATUS_LABEL,cancelInvalidGuardian,incomingDamageMultiplier} from "./effects";
import {mitigatedDamage,computeHeal} from "./damage";
import {chebyshev,cellKey} from "./movement";
import type {BattleState,BattleEvent,Cell,CombatUnit,SkillDef,UnitDef} from "./types";
import {UNIT_DEFS} from "../data/units";
import {tacticalPetDef} from "../data/companion";
import {archetypeUnitDef,type EnemyArchetype} from "./enemyArchetypes";
import {DEFENDERS,type DefenseCoverage,type DefenseFrame} from "./squadDefense";
import {growthHero,validateGrowthSnapshot,type GrowthSnapshot} from "../data/playerGrowth";
import smallMap from "../data/maps/relay-rt-10x7.json";
import largeMap from "../data/maps/relay-rt-14x11.json";

export const REALTIME_DEFENSE_ID="relay-siege-realtime-defense";
export const RT_TICK_MS=100;
export function realtimeDefenseEnabled(){return typeof window==="undefined"||(window as Window&{__AH_REALTIME_DEFENSE_V1__?:boolean}).__AH_REALTIME_DEFENSE_V1__!==false;}

// Authored personal turn -> one simulated second for cooldown/status duration.
// Action interval itself is independent and depends on current effective SPD.
// Skill application remains the canonical applySkill routine.
const SECOND=1000;
export type RTKind="runner"|"skirmisher"|"disruptor"|"bulwark";
export type RTArrival={id:string;lane:string;atMs:number;wave:number;kind:RTKind};
export type RTMap={id:string;cols:number;rows:number;relay:Cell;integrity:number;placementCells:Cell[];paths:Record<string,Cell[]>;arrivals:RTArrival[];artKey?:string;thrustPolicy?:RTThrustPolicy};
export type RTPlacement=Record<string,Cell|null>;
export type RTDefenseView={
 revision:number;status:"ACTIVE"|"VICTORY"|"DEFEAT";battle:BattleState;wave:number;integrity:number;stopped:number;breaches:number;total:number;arrived:number;remaining:number;contributions:Record<string,RTContribution>;placement:RTPlacement;reason:string|null;nextWave:number|null;nextRound:number|null;nextWaveMs:number|null;elapsedMs:number;positions:Record<string,Cell>;frames?:DefenseFrame[];waveResults:RTWaveResult[];command?:{targetId:string|null;availableIds:string[]};
};
export type RTContribution={casts:Record<string,number>;directDamage:number;statusApplications:number;directStops:number;effectiveHeal?:number;guardianBlocked?:number;guardianSaved?:number;guardianCanceled?:number};
export type RTWaveResult={wave:number;total:number;stopped:number;breaches:number};
const K=(p:Cell)=>cellKey(p.c,p.r);
const same=(a:Cell,b:Cell)=>a.c===b.c&&a.r===b.r;
const manhattan=(a:Cell,b:Cell)=>Math.abs(a.c-b.c)+Math.abs(a.r-b.r);
const inMap=(map:Pick<RTMap,"cols"|"rows">,p:Cell)=>Number.isInteger(p.c)&&Number.isInteger(p.r)&&p.c>=0&&p.r>=0&&p.c<map.cols&&p.r<map.rows;

// Canonical, data-driven maps are plain checked-in JSON. The level editor is
// an offline authoring convenience only; gameplay never depends on its runtime.
const p=(c:number,r:number)=>({c,r});
export const RT_MAP_SMALL=smallMap as RTMap;
export const RT_MAP_LARGE=largeMap as RTMap;
export function validateRTMap(map:RTMap):void{
 if(map.thrustPolicy!==undefined && map.thrustPolicy!=="baseline" && (map.thrustPolicy!=="diamond" || (map.id!=="spatial-training-crossing-precision-v1"&&!map.id.startsWith("course7-"))))throw Error("invalid_realtime_thrust_policy");
 if(!map.id||map.cols<3||map.rows<3||!Number.isInteger(map.cols)||!Number.isInteger(map.rows)||map.cols*map.rows>1000||
   !inMap(map,map.relay)||!Number.isInteger(map.integrity)||map.integrity<1)throw Error("invalid_realtime_map");
 const pathKeys=new Set<string>();
 for(const [lane,path] of Object.entries(map.paths)){
  if(!lane||path.length<2||manhattan(path[path.length-1],map.relay)!==1)throw Error("invalid_realtime_lane");
  const keys=new Set<string>();
  for(let i=0;i<path.length;i++){
   const q=path[i];
   if(!inMap(map,q)||same(q,map.relay)||keys.has(K(q))||(i&&manhattan(q,path[i-1])!==1))throw Error("invalid_realtime_path");
   pathKeys.add(K(q));keys.add(K(q));
  }
 }
 const cells=new Set<string>();
 for(const q of map.placementCells){
  if(!inMap(map,q)||same(q,map.relay)||pathKeys.has(K(q))||cells.has(K(q)))throw Error("invalid_realtime_deployment");
  cells.add(K(q));
 }
 if(cells.size<DEFENDERS.length)throw Error("insufficient_realtime_deployment");
 const ids=new Set<string>(DEFENDERS);
 for(const a of map.arrivals){
  if(!a.id||ids.has(a.id)||!map.paths[a.lane]||!Number.isInteger(a.atMs)||a.atMs<0||a.atMs%RT_TICK_MS!==0||
    !Number.isInteger(a.wave)||a.wave<1||!["runner","skirmisher","disruptor","bulwark"].includes(a.kind))throw Error("invalid_realtime_arrival");
  ids.add(a.id);
 }
 if(!map.arrivals.length)throw Error("empty_realtime_arrivals");
}
validateRTMap(RT_MAP_SMALL);validateRTMap(RT_MAP_LARGE);

const pup=tacticalPetDef({id:"siege-defense-pup",name:"PUP",img:"/images/pet_progression/v1/defaultpup.webp"});
const growth=validateGrowthSnapshot({version:2,revision:0,heroes:[{heroId:"alpha",discipline:"vanguard",ranks:{}},{heroId:"ally-02",discipline:null,ranks:{}},{heroId:"ally-03",discipline:null,ranks:{}}]});
export function rtCombatUnit(id:string,def:UnitDef,at:Cell,archetype?:EnemyArchetype,roster:GrowthSnapshot=growth):CombatUnit{
 const u:CombatUnit={id,defId:def.defId,name:def.name,team:def.team,role:def.role,hp:def.hp,maxHp:def.hp,atk:def.atk,def:def.def,spd:def.spd,move:def.move,recoverRange:def.recoverRange,...at,
 statuses:[],cooldowns:Object.fromEntries(def.skillIds.map(k=>[k,0])),meter:0,hasMoved:false,hasActed:false,defeated:false,
 sprite:def.sprite,attackSprite:def.attackSprite,portrait:def.portrait,skillIds:[...def.skillIds],...(def.combatMastery?{combatMastery:{...def.combatMastery}}:{}),...(archetype?{archetype}:{}),...(def.gearImpactV31?{gearImpactV31:{...def.gearImpactV31},gearOffenseCarryV31:0,gearGuardCarryV31:0}:{})};
 const g=u.team==="ally"?growthHero(roster,u.defId):undefined;
 return g?{...u,growth:g}:u;
}
export function rtDefenseKit():CombatUnit[]{
 return [rtCombatUnit("alpha",UNIT_DEFS.alpha,p(0,0)),rtCombatUnit("ally-02",UNIT_DEFS["ally-02"],p(0,0)),rtCombatUnit(pup.defId,pup,p(0,0))];
}
export const rtBlankPlacement=(kit:CombatUnit[]=rtDefenseKit()):RTPlacement=>Object.fromEntries(kit.map(u=>[u.id,null]));
export function rtLegalPlacement(map:RTMap,placement:RTPlacement,id:string,cell:Cell):boolean{
 return Object.hasOwn(placement,id)&&map.placementCells.some(q=>same(q,cell))&&Object.keys(placement).every(k=>k===id||!placement[k]||!same(placement[k]!,cell));
}
const emptyBattle=(units:CombatUnit[],map:RTMap):BattleState=>({units,activeId:null,inspectId:null,actionSkillId:null,mode:"locked",round:1,unitTurn:0,actionsLeftInRound:0,outcome:"ongoing",damageTaken:0,healingActions:0,hostilesEliminated:0,results:null,objective:{type:"RECOVER",terminal:map.relay,completed:false},reinforcement:null,signalCarrierId:null,directive:null,routingTraceAcquired:false,seed:1});
export function rtSetupBattle(map:RTMap,placement:RTPlacement,kit:CombatUnit[]=rtDefenseKit()):BattleState{
 return emptyBattle(kit.filter(u=>placement[u.id]).map(u=>({...structuredClone(u),...placement[u.id]!})),map);
}
export function rtDefenseCoverage(map:RTMap,unit:CombatUnit,at:Cell):DefenseCoverage[]{
 const paths=new Set(Object.values(map.paths).flat().map(K));
 return unitSkills(unit).map(s=>rtThrustSkill(s,map.thrustPolicy)).map(skill=>{
  const support=skill.targetType==="ALLY_AOE"||skill.targetType==="ALLY_SINGLE"||skill.targetType==="SELF";
  const mapCells=Array.from({length:map.cols*map.rows},(_,i)=>p(i%map.cols,Math.floor(i/map.cols)));
  // Preview all possible anchor footprints, not an invented expanded radius.
  // A chain is enemy-dependent: with no actual targets, preview initial aim only.
  const footprint=trainingSkillIds.has(prototypeBehaviorId(skill.id))&&skill.geometry?.shape!=="chain"?new Set((skillNeedsTargetPick(skill)?(support?map.placementCells:mapCells.filter(q=>paths.has(K(q)))):[at]).filter(q=>{const d=chebyshev(at,q);return d>=skill.minRange&&d<=skill.maxRange;}).flatMap(q=>skillGeometryCells(at,skill,q)).filter(q=>inMap(map,q)).map(K)):null;
  const cells=mapCells.filter(q=>{
   if(footprint)return footprint.has(K(q));
   const d=chebyshev(at,q);
   return skill.targetType==="ALLY_AOE"||skill.targetType==="ENEMY_AOE"?d<=skill.radius:skill.targetType==="SELF"?d===0:
      skill.targetType==="AREA_RADIUS"?d<=skill.maxRange+skill.radius:inSkillRange(at,q,skill);
  });
  return {id:skill.id,name:skill.name,slot:skill.slot,support,cells,pathCells:support?0:cells.filter(q=>paths.has(K(q))).length};
 });
}
export function rtSquadLaneCoverage(map:RTMap,kit:CombatUnit[],placement:RTPlacement){
 const paths=new Set(Object.values(map.paths).flat().map(K)),covered=new Set<string>();
 for(const u of kit){const at=placement[u.id];if(!at)continue;for(const sk of rtDefenseCoverage(map,u,at))if(!sk.support)for(const q of sk.cells)if(paths.has(K(q)))covered.add(K(q));}
 return {covered:covered.size,total:paths.size,cells:[...new Map(Object.values(map.paths).flat().filter(q=>covered.has(K(q))).map(q=>[K(q),q])).values()]};
}
const arch:Record<RTKind,EnemyArchetype>={runner:"COURIER",skirmisher:"SKIRMISHER",disruptor:"DISRUPTOR",bulwark:"BULWARK"};
// Cells per second in milli-cells. Archetype variation is spatial, not HP inflation.
const movement:Record<RTKind,number>={runner:1450,skirmisher:1150,disruptor:900,bulwark:700};
const spawnEnemy=(a:RTArrival,map:RTMap)=>rtCombatUnit(a.id,archetypeUnitDef(a.kind==="runner"?{...UNIT_DEFS.hostile,defId:"signal-courier",name:"HOUND RUNNER"}:UNIT_DEFS.hostile,arch[a.kind]),map.paths[a.lane][0],arch[a.kind]);
const movementStep=(speed:number,unit:CombatUnit)=>Math.max(1,Math.round(speed*effectiveSpd(unit)/unit.spd*RT_TICK_MS/SECOND));
const actionInterval=(u:CombatUnit)=>Math.max(7,Math.round((u.team==="ally"?140:210)/effectiveSpd(u))); // steps; roughly 1-1.5s ally, 1.5-2s enemy
const quant=(n:number)=>Math.max(0,Math.round(n*10-1)/10);
const damageScore=(sk:SkillDef)=>sk.effects.reduce((n,e)=>n+(e.kind==="damage"?(e.multiplier??1):0),0);
const hasEffect=(sk:SkillDef,status:string)=>sk.effects.some(e=>e.kind==="status"&&e.status===status);
const living=(u:CombatUnit)=>!u.defeated;
const direct=(sk:SkillDef)=>sk.targetType==="ENEMY_SINGLE"&&damageScore(sk)>0;
type RTChoice={skill:SkillDef,target?:string};
// Explicitly scoped to this training pack; never absorb future/authoritative IDs accidentally.
const trainingSkillIds=new Set(["alpha-frostfang-sweep-training-v1","alpha-snare-rend-training-v1","cnc-frostlock-training-v1","shadow-sanctuary-pulse-training-v1","pet-fracture-cascade-training-v1","alpha-dominance-training-v1","cnc-piercing-advance-training-v1","shadow-spirit-link-training-v1","pet-pack-guardian-training-v1"]);
const trainingSkill=(sk:SkillDef)=>trainingSkillIds.has(prototypeBehaviorId(sk.id));
// Focus never replaces protection, healing, control, or multi-recipient skills.
const focusAttack=(sk:SkillDef)=>direct(sk)&&!sk.geometry&&!trainingSkill(sk)&&sk.effects.every(e=>(!e.on||e.on==="primary"||e.on==="hits")&&(e.kind==="damage"||(e.kind==="status"&&e.status==="BLEED")));
const hasStatus=(u:CombatUnit,status:string)=>u.statuses.some(s=>s.type===status&&s.duration>0);
export class RealtimeDefense{
 private battle:BattleState;private revision=0;private integrity:number;private status:RTDefenseView["status"]="ACTIVE";private reason:string|null=null;
 private elapsedMs=0;private stopped=0;private breaches=0;private wave=1;private frames:DefenseFrame[]=[];
 private readonly schedule:RTArrival[];private readonly byId:Map<string,RTArrival>;private readonly arrived=new Set<string>();private readonly resolved=new Set<string>();
 private readonly progress=new Map<string,number>();private readonly nextAction=new Map<string,number>();
 private readonly resolvedSkills=new Map<string,SkillDef[]>();
 private readonly contributions:Record<string,RTContribution>;private readonly waveResults:RTWaveResult[];
 private statusSeq=1;
 private readonly map:RTMap;private readonly placement:RTPlacement;private readonly defenderIds:string[];
 private readonly trainingPack:boolean;
 private readonly focusEnabled:boolean;private focusTargetId:string|null=null;
 constructor(map:RTMap,placement:RTPlacement,kit:CombatUnit[]=rtDefenseKit(),private readonly personal=false,focusTraining=false){
  this.focusEnabled=focusTraining&&!personal;
  validateRTMap(map);this.map=structuredClone(map);this.placement=structuredClone(placement);this.integrity=map.integrity;
  this.defenderIds=kit.map(u=>u.id);
  this.trainingPack=kit.some(u=>u.skillIds.some(id=>trainingSkillIds.has(prototypeBehaviorId(id))));
  if(kit.length!==3||this.defenderIds[0]!=="alpha"||new Set(this.defenderIds).size!==kit.length||
     kit.some(u=>u.team!=="ally"||u.id!==u.defId||!["alpha","ally-02","ally-03"].includes(u.id)&&!/^pet:[^\s]+$/.test(u.id))||
     kit.filter(u=>u.id.startsWith("pet:")).length>1||map.arrivals.some(a=>this.defenderIds.includes(a.id))||
     Object.keys(placement).length!==kit.length||!this.defenderIds.every(id=>placement[id]&&rtLegalPlacement(map,placement,id,placement[id]!)))
    throw Error("illegal_realtime_placement");
  this.battle=rtSetupBattle(map,this.placement,kit);
  this.schedule=[...this.map.arrivals].sort((a,b)=>a.atMs-b.atMs||a.id.localeCompare(b.id));this.byId=new Map(this.schedule.map(a=>[a.id,a]));
  this.contributions=Object.fromEntries(this.defenderIds.map(id=>[id,{casts:{},directDamage:0,statusApplications:0,directStops:0}]));
  this.waveResults=Array.from(new Set(this.schedule.map(a=>a.wave))).sort((a,b)=>a-b).map(wave=>({wave,total:this.schedule.filter(a=>a.wave===wave).length,stopped:0,breaches:0}));
  for(const id of this.defenderIds)this.nextAction.set(id,0);
  this.arrive();
 }
 private position(id:string):Cell|undefined{
  const a=this.byId.get(id),progress=this.progress.get(id);
  if(!a||progress===undefined)return undefined;
  const route=this.map.paths[a.lane],i=Math.min(route.length-1,Math.floor(progress/1000)),t=(progress%1000)/1000;
  const q=route[i],next=route[Math.min(route.length-1,i+1)];
  return {c:q.c+(next.c-q.c)*t,r:q.r+(next.r-q.r)*t};
 }
 // Selecting a priority consumes no action. Only canonical ready attacks may respond.
 private focusCanReach(u:CombatUnit):boolean{
  return this.status==="ACTIVE"&&u.team==="enemy"&&living(u)&&!this.resolved.has(u.id)&&this.battle.units.some(a=>a.team==="ally"&&living(a)&&this.skillsFor(a).some(sk=>focusAttack(sk)&&resolveSkillTargets(this.battle.units,a,sk,u.id).some(t=>t.id===u.id)));
 }
 private focusAvailableIds():string[]{
  return this.focusEnabled&&this.status==="ACTIVE"?this.battle.units.filter(u=>this.focusCanReach(u)).map(u=>u.id):[];
 }
 setFocusTarget(id:string|null):boolean{
  if(!this.focusEnabled||this.status!=="ACTIVE")return false;
  if(id!==null&&!this.focusAvailableIds().includes(id))return false;
  this.focusTargetId=id;return true;
 }
 private reconcileFocus(){
  if(this.focusTargetId!==null&&!this.battle.units.some(u=>u.id===this.focusTargetId&&this.focusCanReach(u)))this.focusTargetId=null;
 }
 view(frames=false):RTDefenseView{
  const next=this.schedule.find(a=>!this.arrived.has(a.id)),positions=Object.fromEntries(this.battle.units.map(u=>[u.id,this.position(u.id)??p(u.c,u.r)]));
  return {revision:this.revision,status:this.status,battle:this.battle,wave:this.wave,integrity:this.integrity,stopped:this.stopped,breaches:this.breaches,total:this.schedule.length,arrived:this.arrived.size,remaining:this.schedule.length-this.resolved.size,contributions:structuredClone(this.contributions),placement:this.placement,reason:this.reason,nextWave:next?.wave??null,nextRound:null,nextWaveMs:next?.atMs??null,elapsedMs:this.elapsedMs,positions,waveResults:structuredClone(this.waveResults),...(frames?{frames:this.frames}:{}),...(this.focusEnabled?{command:{targetId:this.focusTargetId,availableIds:this.focusAvailableIds()}}:{})};
 }
 private record(before:BattleState,events:BattleEvent[],actor?:CombatUnit,skillId?:string){
  if(events.length||skillId)this.frames.push({before,battle:this.battle,events,actorId:actor?.id,skillId});
  if(actor?.team==="ally"&&skillId){
   const c=this.contributions[actor.id];c.casts[skillId]=(c.casts[skillId]??0)+1;
   for(const e of events){const target=before.units.find(u=>u.id===e.unitId);if(e.type==="damage"&&target?.team==="enemy")c.directDamage+=Math.min(e.amount??0,target.hp);if(e.type==="status")c.statusApplications++;if(e.type==="defeat"&&target?.team==="enemy")c.directStops++;if(e.type==="heal"&&target?.team==="ally")c.effectiveHeal=(c.effectiveHeal??0)+(e.amount??0);}
  }
  // The confirmed consume receipt is emitted by the hostile attack, not the
  // original support cast. Attribute only the already-resolved mitigation to
  // its actual Guardian. Never infer a block from preparation or expiry.
  for(const e of events){
   if(!e.guardianSourceId)continue;
   const c=this.contributions[e.guardianSourceId];
   if(!c)continue;
   if(e.guardianReaction==="consumed"&&(e.amount??0)>0){
    c.guardianBlocked=(c.guardianBlocked??0)+1;
    c.guardianSaved=(c.guardianSaved??0)+(e.amount??0);
   }else if(e.guardianReaction==="canceled")c.guardianCanceled=(c.guardianCanceled??0)+1;
  }
 }
 private arrive(){
  for(const a of this.schedule){
   if(this.arrived.has(a.id)||a.atMs>this.elapsedMs)continue;
   const before=this.battle,unit=spawnEnemy(a,this.map);
   this.arrived.add(a.id);this.progress.set(a.id,0);this.nextAction.set(a.id,this.revision);this.wave=Math.max(this.wave,a.wave);
   this.battle={...before,units:[...before.units,unit]};
   this.record(before,[{type:"ticker",text:"WAVE "+a.wave+" · "+a.lane.toUpperCase()+" INBOUND"}],unit);
  }
 }
 private remaining(u:CombatUnit){const a=this.byId.get(u.id);return a?(this.map.paths[a.lane].length-1)*1000-(this.progress.get(u.id)??0):Number.MAX_SAFE_INTEGER;}
 private tickTimers(){
  const before=this.battle,events:BattleEvent[]=[];let hostilesEliminated=before.hostilesEliminated,damageTaken=before.damageTaken;
  let units=before.units.map(u=>{
   if(u.defeated)return u;
   let hp=u.hp,defeated=false;
   const statuses=u.statuses.flatMap(s=>{
    if(defeated)return [];
    const duration=quant(s.duration);
    if(s.type==="BLEED"&&Math.ceil(duration)<Math.ceil(s.duration)){
      const amount=Math.max(1,Math.round(s.value));hp=Math.max(0,hp-amount);if(u.team==="ally")damageTaken+=amount;
      events.push({type:"damage",unitId:u.id,amount,text:"-"+amount,kind:"dmg"},{type:"ticker",text:u.name+"  ·  BLEED"});
      if(!hp){defeated=true;if(u.team==="enemy")hostilesEliminated++;events.push({type:"defeat",unitId:u.id,text:"DOWN",kind:"info"});
       for(const guard of u.statuses.filter(s=>s.type==="PACK_GUARDIAN"))if(!events.some(e=>e.unitId===u.id&&e.guardianReaction==="canceled"&&e.guardianSourceId===guard.guardianSourceId))events.push({type:"expire",unitId:u.id,text:"PACK GUARDIAN canceled",kind:"info",guardianReaction:"canceled",guardianSourceId:guard.guardianSourceId});
       return [];}
    }
    if(duration<=0){events.push({type:"expire",unitId:u.id,text:STATUS_LABEL[s.type]+" ended",kind:"info",...(s.type==="PACK_GUARDIAN"?{guardianReaction:"canceled" as const,guardianSourceId:s.guardianSourceId}:{})});return [];}
    return [{...s,duration}];
   });
   return {...u,hp,defeated,statuses:defeated?[]:statuses,cooldowns:Object.fromEntries(Object.entries(u.cooldowns).map(([k,v])=>[k,quant(v)])),hasMoved:false,hasActed:false};
  });
  if(events.some(e=>e.type==="defeat"))units=cancelInvalidGuardian(units,events);
  this.battle={...before,units,hostilesEliminated,damageTaken};
  this.record(before,events);
 }
 private moveAll(){
  // Integer cell gameplay: round to nearest authored tile, while view positions
  // interpolate within each segment for smooth display. Overlap is allowed on
  // paths; enemies do not obstruct one another or enter defender placements.
  const before=this.battle,events:BattleEvent[]=[];
  const units=before.units.map(u=>{
   const a=this.byId.get(u.id);if(!a||u.defeated)return u;
   const n=(this.map.paths[a.lane].length-1)*1000;
   this.progress.set(u.id,Math.min(n,(this.progress.get(u.id)??0)+movementStep(movement[a.kind],u)));
   const q=this.position(u.id)!;const cell=p(Math.round(q.c),Math.round(q.r));
   if(same(cell,u))return {...u,hasMoved:true};
   events.push({type:"move",unitId:u.id});
   return {...u,...cell,hasMoved:true};
  });
  this.battle={...before,units};this.record(before,events);
 }
 private skillsFor(actor:CombatUnit):SkillDef[]{
  if(!this.personal&&!this.trainingPack&&!this.map.thrustPolicy)return unitSkills(actor); // preserve the exact accepted training path
  let skills=this.resolvedSkills.get(actor.id);
  if(!skills){skills=unitSkills(actor).map(s=>rtThrustSkill(s,this.map.thrustPolicy));this.resolvedSkills.set(actor.id,skills);}
  return skills;
 }
 private secondsToRelay(foe:CombatUnit){
  const a=this.byId.get(foe.id);return a?this.remaining(foe)/(movement[a.kind]*effectiveSpd(foe)/foe.spd):Infinity;
 }
 private hasFollowUp(actor:CombatUnit,foe:CombatUnit,windowSeconds:number){
  return this.battle.units.some(u=>u.team===actor.team&&u.id!==actor.id&&living(u)&&
   (this.nextAction.get(u.id)??0)-this.revision<windowSeconds*SECOND/RT_TICK_MS&&this.skillsFor(u).some(sk=>direct(sk)&&
   (u.cooldowns[sk.id]??0)<windowSeconds&&resolveSkillTargets(this.battle.units,u,sk,foe.id).some(h=>h.id===foe.id)));
 }
 private chooseTrainingAbility(actor:CombatUnit,foes:CombatUnit[],skills:SkillDef[]):RTChoice|null{
  const pack=skills.filter(trainingSkill);if(!pack.length||!foes.length&&!pack.some(s=>prototypeBehaviorId(s.id)==="shadow-spirit-link-training-v1"))return null;
  const units=this.battle.units,hits=(sk:SkillDef,target:string)=>resolveSkillTargets(units,actor,sk,target);
  const allies=units.filter(u=>u.team===actor.team&&living(u));
  const urgent=(foe:CombatUnit)=>1+Math.max(0,5-this.secondsToRelay(foe))/5;
  const damage=(sk:SkillDef,foe:CombatUnit)=>Math.min(foe.hp,mitigatedDamage(effectiveAtk(actor),damageScore(sk),foe));
  const bestAnchor=(sk:SkillDef,anchors:CombatUnit[],score:(h:CombatUnit[],anchor:CombatUnit)=>number):RTChoice|null=>{
   // Anchor input is deterministically sorted; exact ties retain the first anchor.
   let best:number=0,target:string|undefined;
   for(const anchor of anchors){const affected=hits(sk,anchor.id);if(!affected.length)continue;
    const n=score(affected,anchor);if(n>best){best=n;target=anchor.id;}}
   return target?{skill:sk,target}:null;
  };
  for(const sk of pack){
   const id=prototypeBehaviorId(sk.id);let choice:RTChoice|null=null;
   if(id==="alpha-frostfang-sweep-training-v1"){
    const basics=skills.filter(s=>!trainingSkill(s)&&direct(s));
    choice=bestAnchor(sk,foes,(affected)=>{
     if(affected.length<2)return 0;
     const total=affected.reduce((n,f)=>n+damage(sk,f),0);
     const normal=foes.reduce((m,f)=>Math.max(m,...basics.filter(s=>hits(s,f.id).length).map(s=>damage(s,f))),0);
     if(total<=normal*1.15)return 0;
     return affected.reduce((n,f)=>n+damage(sk,f)*urgent(f),0);
    });
   }else if(id==="alpha-snare-rend-training-v1"){
    const basics=skills.filter(s=>!trainingSkill(s)&&direct(s));
    choice=bestAnchor(sk,foes,(affected,anchor)=>{
     if(affected.length!==1||hasStatus(anchor,"SPD_DOWN")||this.remaining(anchor)<=0)return 0;
     const normal=Math.max(0,...basics.filter(s=>hits(s,anchor.id).length).map(s=>damage(s,anchor)));
     if(anchor.hp<=normal)return 0; // a basic kill is more valuable than a slow
     const time=this.secondsToRelay(anchor);
     const runner=this.byId.get(anchor.id)?.kind==="runner";
     const follow=this.hasFollowUp(actor,anchor,2);
     if(!runner&&!follow&&time>4)return 0;
     return urgent(anchor)*(runner?2:1)+(follow?2:0)+Math.min(anchor.hp,100)/100;
    });
   }else if(id==="cnc-frostlock-training-v1"){
    choice=bestAnchor(sk,foes,(affected)=>{
     if(affected.some(f=>hasStatus(f,"SPD_DOWN")))return 0; // never overwrite a stronger slow
     const useful=affected.filter(f=>this.remaining(f)>0&&f.hp>12);
     return useful.length>=2?useful.reduce((n,f)=>n+urgent(f),0):0;
    });
   }else if(id==="shadow-sanctuary-pulse-training-v1"){
    // Predict the actual existing hostile choice while it is still possible to
    // act before the calibrated guard expires. This works at full ally HP too.
    const windowSeconds=(sk.effects.find(e=>e.status==="GUARD")?.duration??1)*(sk.realtime?.durationScale??1);
    const incoming=new Map<string,number>();
    for(const foe of foes){if((this.nextAction.get(foe.id)??0)-this.revision>=windowSeconds*SECOND/RT_TICK_MS)continue;
     const next=this.chooseEnemy(foe);if(!next?.target||damageScore(next.skill)<=0)continue;
     const target=allies.find(u=>u.id===next.target);if(!target)continue;
     const expected=mitigatedDamage(effectiveAtk(foe),damageScore(next.skill),target);
     incoming.set(target.id,(incoming.get(target.id)??0)+expected);
    }
    choice=bestAnchor(sk,allies.slice().sort((a,b)=>a.id.localeCompare(b.id)),(affected)=>{
     if(affected.some(a=>hasStatus(a,"GUARD")))return 0; // do not replace a stronger guard
     return affected.reduce((sum,a)=>{const pressure=incoming.get(a.id)??0;
      if(pressure<Math.max(8,a.maxHp*.12))return sum;
      return sum+Math.min(pressure,a.hp)*(pressure>=a.hp?2:1);},0);
    });
   }else if(id==="pet-fracture-cascade-training-v1"){
    const windowSeconds=(sk.effects.find(e=>e.status==="DEF_DOWN")?.duration??1)*(sk.realtime?.durationScale??1);
    choice=bestAnchor(sk,foes,(affected)=>{
     if(affected.some(f=>hasStatus(f,"DEF_DOWN")))return 0;
     const useful=affected.filter(f=>f.hp>16&&this.hasFollowUp(actor,f,windowSeconds));
     return useful.length>=2?useful.reduce((n,f)=>n+urgent(f),0):0;
    });
   }else if(id==="alpha-dominance-training-v1"){
    const affected=resolveSkillTargets(units,actor,sk);
    const window=(sk.effects[0].duration??2)*(sk.realtime?.durationScale??1);
    const basics=skills.filter(s=>!trainingSkill(s)&&direct(s));
    const pressure: {target:CombatUnit;raw:number;saved:number}[]=[];
    for(const f of affected){
     const existing=f.statuses.find(s=>s.type==="ATK_DOWN"&&s.duration>0)?.value??0;
     if(existing>=.25||(this.nextAction.get(f.id)??0)-this.revision>=window*SECOND/RT_TICK_MS)continue;
     // A reachable basic kill removes all pressure instead of debuffing.
     if(basics.some(b=>hits(b,f.id).length&&damage(b,f)>=f.hp))continue;
     const next=this.chooseEnemy(f),target=allies.find(u=>u.id===next?.target);
     if(!next||!target||damageScore(next.skill)<=0)continue;
     const raw=mitigatedDamage(effectiveAtk(f),damageScore(next.skill),target)*incomingDamageMultiplier(target);
     const saved=raw*(.25-existing)/Math.max(.4,1-existing);
     if(saved>0)pressure.push({target,raw,saved});
    }
    const damageSaved=pressure.reduce((sum,x)=>sum+x.saved,0);
    if(pressure.length>=2&&damageSaved>=6||pressure.some(x=>x.raw>=x.target.hp&&x.raw-x.saved<x.target.hp))choice={skill:sk};
   }else if(id==="cnc-piercing-advance-training-v1"){
    const basics=skills.filter(s=>!trainingSkill(s)&&direct(s));
    const bestBasic=foes.reduce((m,f)=>Math.max(m,...basics.filter(s=>hits(s,f.id).length).map(s=>damage(s,f))),0);
    choice=bestAnchor(sk,foes,(affected)=>{
     const figures=affected.map((f,i)=>Math.min(f.hp,mitigatedDamage(effectiveAtk(actor),i?0.7:1.1,f)));
     const total=figures.reduce((n,d)=>n+d,0);
     const moreUsefulSingle=affected.length===1&&figures[0]>=affected[0].hp&&!basics.some(b=>hits(b,affected[0].id).length&&damage(b,affected[0])>=affected[0].hp);
     if(!moreUsefulSingle&&(affected.length<2||total<=bestBasic*1.15))return 0;
     return affected.reduce((n,f,i)=>n+figures[i]*urgent(f),0);
    });
   }else if(id==="shadow-spirit-link-training-v1"){
    choice=bestAnchor(sk,allies.slice().sort((a,b)=>(b.maxHp-b.hp)-(a.maxHp-a.hp)||a.id.localeCompare(b.id)),(affected)=>{
     const effect=sk.effects[0],geometry=sk.geometry;
     if(geometry?.shape!=="chain")return 0;
     const amounts=affected.map((u,i)=>computeHeal((effect.base??0)*geometry.scales[i],(effect.scale??0)*geometry.scales[i],effectiveAtk(actor),u));
     const total=amounts.reduce((sum,a)=>sum+a,0);
     if(total<6||!affected.some(u=>u.hp/u.maxHp<.85)&&total<20)return 0;
     return affected.reduce((sum,u,i)=>sum+amounts[i]*(u.hp/u.maxHp<.4?1.6:1),0);
    });
   }else if(id==="pet-pack-guardian-training-v1"){
    const window=(sk.effects[0].duration??2)*(sk.realtime?.durationScale??1);
    const basics=skills.filter(s=>!trainingSkill(s)&&direct(s));
    const incoming=new Map<string,number>();
    for(const f of foes.slice().sort((a,b)=>(this.nextAction.get(a.id)??0)-(this.nextAction.get(b.id)??0)||units.indexOf(a)-units.indexOf(b))){
     if((this.nextAction.get(f.id)??0)-this.revision>=window*SECOND/RT_TICK_MS)continue;
     if(basics.some(b=>hits(b,f.id).length&&damage(b,f)>=f.hp))continue;
     const next=this.chooseEnemy(f);
     if(!next?.target||damageScore(next.skill)<=0)continue;
     const target=allies.find(u=>u.id===next.target);
     if(!target)continue;
     // Use only the next strike, not the aggregate group damage: the reaction
     // is consumed by exactly one hit. Foes are sorted by actual action order.
     const raw=mitigatedDamage(effectiveAtk(f),damageScore(next.skill),target);
     const existing=incoming.get(target.id);
     if(existing===undefined)incoming.set(target.id,raw);
    }
    choice=bestAnchor(sk,allies.slice().sort((a,b)=>a.id.localeCompare(b.id)),(affected)=>{
     const a=affected[0],raw=incoming.get(a.id)??0;
     const normal=raw*incomingDamageMultiplier(a),saved=normal-raw*.5;
     if(saved<Math.max(4,a.maxHp*.04)||normal<8)return 0;
     return saved*(normal>=a.hp&&normal-saved<a.hp?3:1);
    });
   }
   if(choice)return choice;
  }
  return null;
 }
 private chooseAlly(actor:CombatUnit):RTChoice|null{
  const choice=this.chooseAllyAutomatic(actor);
  if(!this.focusTargetId||!choice||!focusAttack(choice.skill)||choice.target===this.focusTargetId)return choice;
  const marked=this.battle.units.find(u=>u.id===this.focusTargetId&&u.team==="enemy"&&living(u));
  // Keep the exact chosen skill and its cooldown/priority; do not substitute
  // another attack or waste a specialization just to satisfy the focus order.
  if(marked&&!this.resolved.has(marked.id)&&resolveSkillTargets(this.battle.units,actor,choice.skill,marked.id).some(t=>t.id===marked.id))return{...choice,target:marked.id};
  return choice;
 }
 private chooseAllyAutomatic(actor:CombatUnit):RTChoice|null{
  const foes=this.battle.units.filter(u=>u.team==="enemy"&&living(u)).sort((a,b)=>this.remaining(a)-this.remaining(b)||a.hp-b.hp||a.id.localeCompare(b.id));
  let skills=this.skillsFor(actor).filter(s=>skillReady(actor,s));
  if(this.trainingPack&&skills.some(trainingSkill)){
   const training=this.chooseTrainingAbility(actor,foes,skills);if(training)return training;
   // A reserved ability cannot accidentally fall through to the old single-
   // target damage/slow or support heuristics when its own policy declines.
   skills=skills.filter(s=>!trainingSkill(s));
  }
  const hits=(sk:SkillDef,target?:string)=>resolveSkillTargets(this.battle.units,actor,sk,target);
  const lead=foes.find(f=>skills.some(sk=>sk.targetType==="ENEMY_SINGLE"&&hits(sk,f.id).length>0));
  const directChoices=lead?skills.filter(sk=>direct(sk)&&hits(sk,lead.id).length>0).sort((a,b)=>damageScore(b)-damageScore(a)||a.slot.localeCompare(b.slot)):[];
  // Only support threatened/engaged allies, never spend HOWL into an empty lane.
  for(const sk of skills.filter(s=>s.targetType==="ALLY_AOE"||s.targetType==="ALLY_SINGLE"||s.targetType==="SELF")){
   const targets=sk.targetType==="ALLY_SINGLE"?this.battle.units.filter(u=>u.team==="ally"&&living(u)).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp):[actor];
   for(const target of targets){
    const allies=hits(sk,sk.targetType==="ALLY_SINGLE"?target.id:undefined);
    if(sk.effects.some(e=>e.kind==="heal")&&allies.some(u=>u.hp/u.maxHp<0.65))return{skill:sk,target:sk.targetType==="ALLY_SINGLE"?target.id:undefined};
    if(hasEffect(sk,"ATK_UP")&&(!lead||this.remaining(lead)>3000)&&allies.some(u=>u.id!==actor.id&&!u.statuses.some(s=>s.type==="ATK_UP")&&foes.some(f=>this.skillsFor(u).some(s=>s.targetType==="ENEMY_SINGLE"&&resolveSkillTargets(this.battle.units,u,s,f.id).length))))return{skill:sk,...(this.personal&&sk.targetType==="ALLY_SINGLE"?{target:target.id}:{})};
    if(hasEffect(sk,"GUARD")&&allies.some(u=>u.hp/u.maxHp<(this.personal ? .8 : .65)&&!u.statuses.some(s=>s.type==="GUARD")&&foes.some(f=>chebyshev(f,u)<=2)))return{skill:sk,target:sk.targetType==="ALLY_SINGLE"?target.id:undefined};
    if(this.personal&&hasEffect(sk,"DEF_UP")&&allies.some(u=>!u.statuses.some(s=>s.type==="DEF_UP")&&foes.some(f=>chebyshev(f,u)<=2)&&(u.hp/u.maxHp<.9||foes.filter(f=>chebyshev(f,u)<=2).length>=2)))return{skill:sk,target:sk.targetType==="ALLY_SINGLE"?target.id:undefined};
   }
  }
  for(const sk of skills.filter(s=>s.targetType==="ENEMY_AOE"||s.targetType==="AREA_RADIUS")){
   const target=sk.targetType==="AREA_RADIUS"?foes.find(f=>hits(sk,f.id).length>=2):undefined;
   if(this.personal&&sk.targetType==="AREA_RADIUS"&&!target)continue;
   const areaTargets=hits(sk,target?.id);
   if(areaTargets.length>=2&&damageScore(sk)>0)return{skill:sk,target:target?.id};
   if(this.personal&&areaTargets.length>=2&&sk.effects.some(e=>e.kind==="status"&&["SPD_DOWN","ATK_DOWN","DEF_DOWN"].includes(e.status??"")&&areaTargets.some(f=>!f.statuses.some(s=>s.type===e.status))))return{skill:sk,target:target?.id};
  }
  if(!lead)return null;
  if(this.personal){
    const protection=skills.find(sk=>sk.targetType==="ENEMY_SINGLE"&&hasEffect(sk,"GUARD")&&hits(sk,lead.id).length);
    if(protection&&actor.hp/actor.maxHp<.8&&!actor.statuses.some(s=>s.type==="GUARD")&&this.remaining(lead)>2000&&foes.some(f=>chebyshev(f,actor)<=1))return{skill:protection,target:lead.id};
    const fracture=skills.find(sk=>sk.targetType==="ENEMY_SINGLE"&&hasEffect(sk,"DEF_DOWN")&&hits(sk,lead.id).length&&!lead.statuses.some(s=>s.type==="DEF_DOWN"));
    if(fracture&&lead.hp>24&&this.remaining(lead)>1800&&this.battle.units.some(u=>u.team==="ally"&&u.id!==actor.id&&living(u)&&this.skillsFor(u).some(sk=>direct(sk)&&resolveSkillTargets(this.battle.units,u,sk,lead.id).length)))return{skill:fracture,target:lead.id};
  }
  const slow=skills.find(sk=>hasEffect(sk,"SPD_DOWN")&&hits(sk,lead.id).length&&!lead.statuses.some(s=>s.type==="SPD_DOWN"));
  if(slow&&this.remaining(lead)>0&&lead.hp>12)return{skill:slow,target:lead.id};
  const weak=skills.find(sk=>hasEffect(sk,"ATK_DOWN")&&hits(sk,lead.id).length&&!lead.statuses.some(s=>s.type==="ATK_DOWN"));
  if(weak&&lead.hp>25&&this.remaining(lead)>3000&&directChoices[0]?.cooldownMax===0&&this.battle.units.some(u=>u.team==="ally"&&living(u)&&chebyshev(u,lead)<=1))return{skill:weak,target:lead.id};
  return directChoices.length?{skill:directChoices[0],target:lead.id}:null;
 }
 private chooseEnemy(actor:CombatUnit):RTChoice|null{
  const allies=this.battle.units.filter(u=>u.team==="ally"&&living(u)).sort((a,b)=>a.hp-b.hp||a.id.localeCompare(b.id));
  const skills=this.skillsFor(actor).filter(sk=>skillReady(actor,sk)).sort((a,b)=>b.slot.localeCompare(a.slot));
  for(const sk of skills){
   if(sk.targetType==="SELF"){if(actor.hp<actor.maxHp*.8&&!actor.statuses.some(s=>s.type==="GUARD")&&hasEffect(sk,"GUARD"))return{skill:sk};continue;}
   if(sk.targetType!=="ENEMY_SINGLE")continue;
   const target=allies.find(u=>resolveSkillTargets(this.battle.units,actor,sk,u.id).length>0);
   if(target)return{skill:sk,target:target.id};
  }
  return null;
 }
 private cast(actor:CombatUnit,choice:RTChoice){
  const before=this.battle;
  // Canonical function needs an active actor as an argument carrier. It does
  // not perform initiative advancement; immediately restore neutral activeId.
  const input={...before,activeId:actor.id,units:before.units.map(u=>u.id===actor.id?{...u,hasActed:false}:u)};
  const previousSeq=getStatusSequence();resetStatusSeq(this.statusSeq);
  let result:ReturnType<typeof applySkill>;
  try{result=trainingSkill(choice.skill)?applySkill(input,choice.skill.id,choice.target,undefined,"realtime",this.map.thrustPolicy):applySkill(input,choice.skill.id,choice.target,undefined,undefined,this.map.thrustPolicy);}finally{this.statusSeq=getStatusSequence();resetStatusSeq(previousSeq);}
  if(!result.ok)throw Error("illegal_realtime_skill:"+choice.skill.id+":"+result.reason);
  this.battle={...result.state,activeId:null,mode:"locked",unitTurn:before.unitTurn+1};
  const current=this.battle.units.find(u=>u.id===actor.id)!;
  this.nextAction.set(actor.id,this.revision+actionInterval(current));
  this.record(before,result.events,actor,choice.skill.id);
 }
 private reconcileKills(){
  for(const u of this.battle.units){
   if(u.team!=="enemy"||!u.defeated||this.resolved.has(u.id))continue;
   this.resolved.add(u.id);this.stopped++;this.waveResults.find(w=>w.wave===this.byId.get(u.id)!.wave)!.stopped++;
  }
 }
 private breachAll(){
  const arriving=this.battle.units.filter(u=>u.team==="enemy"&&!u.defeated&&!this.resolved.has(u.id)&&this.remaining(u)<=0);
  for(const u of arriving){
   if(this.integrity<=0)break;
   const before=this.battle;this.integrity--;this.breaches++;this.resolved.add(u.id);
   const a=this.byId.get(u.id)!;this.waveResults.find(w=>w.wave===a.wave)!.breaches++;
   this.battle={...before,units:before.units.filter(q=>q.id!==u.id)};
   this.record(before,[{type:"ticker",text:"RELAY BREACHED · "+a.lane.toUpperCase()+" "+a.kind.toUpperCase()+" · "+this.integrity+"/"+this.map.integrity}],u);
  }
 }
 private finish(status:"VICTORY"|"DEFEAT",reason:string){
  this.status=status;this.reason=reason;const before=this.battle,victory=status==="VICTORY";
  this.battle={...before,activeId:null,actionSkillId:null,mode:"locked",outcome:victory?"victory":"defeat",results:{victory,turns:Math.ceil(this.elapsedMs/SECOND),hostilesEliminated:before.hostilesEliminated,squadStanding:before.units.filter(u=>u.team==="ally"&&!u.defeated).length,squadDeployed:this.defenderIds.length,damageTaken:before.damageTaken,bonesRecovered:0,objectiveComplete:victory}};
  this.record(before,[{type:"ticker",text:reason.toUpperCase()}]);
 }
 step():RTDefenseView{
  if(this.status!=="ACTIVE")return this.view();
  this.frames=[];this.revision++;this.elapsedMs=this.revision*RT_TICK_MS;
  this.battle={...this.battle,round:Math.floor(this.elapsedMs/SECOND)+1};
  this.tickTimers();this.reconcileKills();this.arrive();this.moveAll();
  const ordered=this.battle.units.map(u=>u.id); // allies, then authored arrival order
  for(const id of ordered){
   const u=this.battle.units.find(x=>x.id===id)!;
   if(u.defeated||(this.nextAction.get(id)??0)>this.revision)continue;
   const choice=u.team==="ally"?this.chooseAlly(u):this.chooseEnemy(u);
   if(choice)this.cast(u,choice);
  }
  this.reconcileKills();this.breachAll();
  if(this.integrity<=0)this.finish("DEFEAT","Relay breached");
  else if(!this.battle.units.some(u=>u.team==="ally"&&!u.defeated))this.finish("DEFEAT","Squad defeated");
  else if(this.resolved.size===this.schedule.length)this.finish("VICTORY","All attacks resolved");
  else if(this.revision>=1800)this.finish("DEFEAT","Defense time limit reached"); // fail closed pathological imported level
  if(this.focusEnabled)this.reconcileFocus();
  return this.view(true);
 }
}
