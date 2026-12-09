/** Server-owned Arena projection and replay contract. No API or account access. */
import {catalog as prototypeCatalog,createBoundArena,stepArena,trainingUnits,viewArena,type ArenaMatch,type ArenaSetup,type Side} from "../tactical-arena-prototype/engine";
import {stepCampaign} from "../../tactical-ops-src/combat/campaignAuthority";
import {parseCombatProfileV2} from "../../tactical-ops-src/combat/combatProfile";
import {parseCombatProfileV3} from "../../tactical-ops-src/combat/combatProfileV3";
import {parsePackMastery} from "../../tactical-ops-src/data/packMastery";
import {validateGrowthSnapshot} from "../../tactical-ops-src/data/playerGrowth";
import {parseTacticalPetArchetype} from "../../tactical-ops-src/data/tacticalPetArchetypes";
import {TACTICAL_VNEXT_RULESET} from "../../tactical-ops-src/combat/intentContract";
import {unitSkills} from "../../tactical-ops-src/combat/skills";
import type {CombatUnit} from "../../tactical-ops-src/combat/types";

export const ARENA_VERSION="tactical-arena-v1";
const ROLE_BY_PRESET={reach:"trickster",control:"mystic",guard:"feral"} as const;
type Build=keyof typeof ROLE_BY_PRESET;
type Role=(typeof ROLE_BY_PRESET)[Build];
const labels={reach:"Reach",control:"Control",guard:"Guard"} as const;
const projectionKeys=new Set(["squadIds","combatProfileV2","combatProfileV3","playerGrowth","packMastery","kodaSidegrade","shadowSidegrade","corePetArchetype"]);
const knownRoles=new Set(["feral","trickster","mystic"]);
const obj=(v:unknown)=>{if(!v||typeof v!=="object"||Array.isArray(v))throw Error("arena_invalid_object");return v as Record<string,unknown>;};
function choice(x:unknown):"A"|"B"|undefined {
  if(x==null)return;
  if(x!=="A"&&x!=="B")throw Error("arena_invalid_sidegrade");
  return x;
}
function projected(input:unknown){
  const p=obj(input);
  if(Object.keys(p).some(k=>!projectionKeys.has(k)))throw Error("arena_invalid_projection_key");
  const ids=p.squadIds;
  if(!Array.isArray(ids)||ids.length!==3||ids[0]!=="alpha"||new Set(ids).size!==3||!ids.every(x=>typeof x==="string"&&x.length<=132))throw Error("arena_invalid_roster");
  const v2=parseCombatProfileV2(p.combatProfileV2),v3=parseCombatProfileV3(p.combatProfileV3);
  if(!v2||!v3||v2.pet?.id!==v3.pet?.id||(v2.pet===null)!==(v3.pet===null))throw Error("arena_projection_mismatch");
  const chosenPet=ids.find(x=>x.startsWith("pet:"));
  const role=parseTacticalPetArchetype(p.corePetArchetype);
  if((p.corePetArchetype!=null&&!role)||chosenPet&&(!role||chosenPet!==`pet:${v2.pet?.id}`))throw Error("arena_invalid_companion");
  if(ids.some(x=>!["alpha","ally-02","ally-03"].includes(x)&&x!==chosenPet))throw Error("arena_invalid_roster");
  const growth=p.playerGrowth==null?null:validateGrowthSnapshot(p.playerGrowth);
  const mastery=parsePackMastery(p.packMastery);
  const run={
    missionId:"dead-relay-hold",squadIds:[...ids],playerGrowth:growth,packMastery:mastery,
    rulesContract:{missionId:"dead-relay-hold",missionRevision:2,rulesetVersion:TACTICAL_VNEXT_RULESET},
    campaignContext:{version:1 as const,courierTraceAcquired:true},combatProfileV2:v2,combatProfileV3:v3,
    kodaSidegrade:choice(p.kodaSidegrade),shadowSidegrade:choice(p.shadowSidegrade),
  } as Parameters<typeof stepCampaign>[0];
  const data=stepCampaign(run,undefined,undefined,undefined,undefined,role);
  if(!data)throw Error("arena_projection_rejected");
  const map=new Map(data.battle.units.filter(u=>u.team==="ally").map(u=>[u.id,u]));
  const units=ids.map(id=>map.get(id));
  if(units.some(u=>!u))throw Error("arena_projection_roster_mismatch");
  const discipline=units[1]?.growth?.discipline;
  const style:Build=ids.includes("ally-03")&&(discipline==="medic"||!ids.includes("ally-02"))?"guard":discipline==="disruptor"?"control":"reach";
  return {units:units as CombatUnit[],role:chosenPet?role??null:null,style};
}
type SetupInput={player:unknown;opponent:unknown;initiativeSide:Side;objective:"elimination"|"relay"};
function prepare(raw:unknown){
  const x=obj(raw);
  if(Object.keys(x).some(k=>!["player","opponent","initiativeSide","objective"].includes(k))||
      (x.initiativeSide!=="west"&&x.initiativeSide!=="east")||
      (x.objective!=null&&x.objective!=="elimination"&&x.objective!=="relay"))throw Error("arena_invalid_setup");
  const input={player:x.player,opponent:x.opponent,initiativeSide:x.initiativeSide,objective:x.objective??"relay"} as SetupInput;
  const p=projected(input.player);
  const enemy=obj(input.opponent);
  let o:{units:CombatUnit[]; role:Role|null;style:Build};
  let source:"training"|"snapshot";
  if(Object.hasOwn(enemy,"trainingId")){
    const id=enemy.trainingId as Build;
    if(Object.keys(enemy).length!==1||typeof id!=="string"||!Object.hasOwn(ROLE_BY_PRESET,id))throw Error("arena_invalid_training_id");
    const role=ROLE_BY_PRESET[id];
    o={units:trainingUnits(id,role),role,style:id};
    source="training";
  }else{
    o=projected(enemy);source="snapshot";
  }
  // Projected petless squads keep null publicly. Prototype runner requires a
  // role label in its config; actual units here always override that fixture.
  const setup:ArenaSetup={playerBuild:p.style,enemyBuild:o.style,playerRole:p.role??"trickster",enemyRole:o.role??"trickster",side:"west",objective:input.objective};
  const publicSetup={...setup,playerRole:p.role,enemyRole:o.role,opponentSource:source,initiativeSide:input.initiativeSide};
  return {input,setup,publicSetup,p,o};
}
function lineup(units:CombatUnit[]){
  return units.map(u=>({id:u.role==="companion"?"pet:companion":u.defId,name:u.name,role:u.role,hp:u.maxHp,atk:u.atk,def:u.def,spd:u.spd,move:u.move,sprite:u.sprite,portrait:u.portrait,discipline:u.growth?.discipline??null,
    skills:unitSkills(u).map(s=>({id:s.id,name:s.name,slot:s.slot,desc:s.desc}))}));
}
function publicView(match:ArenaMatch,params:ReturnType<typeof prepare>,replay=false){
  const v=viewArena(match);
  return {...v,setup:params.publicSetup,lineups:{ally:lineup(params.p.units),enemy:lineup(params.o.units)},
    battle:{...v.battle,units:v.battle.units.map(({growth,identitySource,...u})=>u)},
    log:replay?v.log:v.log.map(({frame,...row})=>row),
    ...(replay?{opening:match.bound?.opening}:{})};
}
export const productionCatalog={
  version:ARENA_VERSION,builds:prototypeCatalog.builds.map(b=>({...b,trainingRole:ROLE_BY_PRESET[b.id as Build]})),
  roles:prototypeCatalog.roles.filter(r=>knownRoles.has(r.id)),
  objectives:[
    {id:"relay",name:"Relay Control",summary:"Score by holding more central tiles than your rival at the end of a round. First to three, or lead after 10 rounds. Eliminations alone do not win."},
    {id:"elimination",name:"Elimination",summary:"Defeat all opponents. Stalemate after 10 rounds is a draw."},
  ],
};
type Saved={version:typeof ARENA_VERSION;setup:SetupInput;commands:unknown[]};
function unpack(raw:unknown){
  const v=obj(raw);
  if(Object.keys(v).sort().join(",")!=="commands,setup,version"||v.version!==ARENA_VERSION||!Array.isArray(v.commands)||v.commands.length>576)throw Error("arena_invalid_save");
  return v as Saved;
}
export function runProduction(raw:unknown){
  const v=obj(raw);
  if(v.op==="catalog")return {view:productionCatalog};
  if(v.op==="preview"){
    const p=prepare(v.setup);
    return {view:{setup:p.publicSetup,lineups:{ally:lineup(p.p.units),enemy:lineup(p.o.units)}}};
  }
  if(v.op!=="start"&&v.op!=="step"&&v.op!=="resume"&&v.op!=="replay")throw Error("arena_unknown_action");
  const saved=v.op==="start"?null:unpack(v.saved);
  const p=prepare(saved?.setup??v.setup);
  let m=createBoundArena(p.setup,{initiativeSide:p.input.initiativeSide,ally:p.p.units,enemy:p.o.units});
  for(const c of saved?.commands??[]){
    const n=stepArena(m,c);
    if(!n)throw Error("arena_replay_rejected");
    m=n;
  }
  if(v.op==="step"){
    const n=stepArena(m,v.command);
    if(!n)throw Error("arena_illegal_command");
    m=n;
  }
  if(v.op==="replay")return {view:publicView(m,p,true)};
  const state:Saved={version:ARENA_VERSION,setup:p.input,commands:m.commands};
  return {saved:state,view:publicView(m,p)};
}
