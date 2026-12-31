import {TRAINING_VARIANT_IDS} from "./trainingSkillCatalog";
import type {BattleState} from "../combat/types";
import {PERMANENT_SKILL_IDS,permanentSkill,type PermanentSkillId} from "./permanentSkillCatalog";
import {canonicalGrowthSkillId} from "./playerGrowth";
import {getSkill} from "./skills";
import {UNIT_DEFS,type SpawnSpec} from "./units";
import type {TacticalPetArchetype} from "./tacticalPetArchetypes";
export type PermanentAction="unlock"|"equip";
export type PermanentChoice=PermanentSkillId|"base";
export interface PermanentEntry{
 unitId:string;skillId:PermanentSkillId;owned:boolean;eligible:boolean;equipped:boolean;reason:string|null
}
export interface PermanentProjection{
 version:1;revision:number;entries:PermanentEntry[];equipped:Record<string,PermanentSkillId>;effective:false
}
export interface FrozenPermanentSkills{
 version:1;contractVersion:"skill-specializations-v1";revision:number;equipped:Record<string,PermanentSkillId>;effective:true
}
const object=(raw:unknown):Record<string,unknown>=>{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("invalid_permanent_skill_projection");
 return raw as Record<string,unknown>
};
const exact=(value:Record<string,unknown>,keys:string[])=>Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const revision=(n:unknown):number=>{
 if(!Number.isSafeInteger(n)||(n as number)<0)throw Error("invalid_permanent_skill_revision");return n as number
};
export function validPermanentOwner(unit:unknown,id:unknown):boolean{
 const v=permanentSkill(id);if(!v||typeof unit!=="string")return false;
 return v.owner==="mystic-pet"?/^pet:[^\s]{1,128}$/.test(unit):unit===v.owner;
}
function equipped(raw:unknown):Record<string,PermanentSkillId>{
 const value=object(raw),out:Record<string,PermanentSkillId>={};
 for(const [unit,id] of Object.entries(value)){
  if(!validPermanentOwner(unit,id))throw Error("invalid_permanent_skill_owner");
  out[unit]=id as PermanentSkillId;
 }
 return out
}
export function parsePermanentProjection(raw:unknown):PermanentProjection{
 const x=object(raw);
 if(!exact(x,["version","revision","entries","equipped","effective"])||x.version!==1||x.effective!==false||!Array.isArray(x.entries))throw Error("invalid_permanent_skill_projection");
 const choices=equipped(x.equipped),seen=new Set<string>();
 const entries=x.entries.map(raw=>{
  const row=object(raw);
  if(!exact(row,["unitId","skillId","owned","eligible","equipped","reason"])||!validPermanentOwner(row.unitId,row.skillId)||
     typeof row.owned!=="boolean"||typeof row.eligible!=="boolean"||typeof row.equipped!=="boolean"||
     (row.reason!==null&&(typeof row.reason!=="string"||!/^[-a-zA-Z_0-9]{1,64}$/.test(row.reason))))throw Error("invalid_permanent_skill_entry");
  const unitId=row.unitId as string,skillId=row.skillId as PermanentSkillId,key=unitId+"|"+skillId;
  if(seen.has(key)||row.equipped!==(choices[unitId]===skillId)||row.equipped&&!row.owned)throw Error("invalid_permanent_skill_entry");
  seen.add(key);return {unitId,skillId,owned:row.owned,eligible:row.eligible,equipped:row.equipped,reason:row.reason as string|null}
 });
 if(Object.entries(choices).some(([u,id])=>!entries.some(e=>e.unitId===u&&e.skillId===id&&e.owned)))throw Error("invalid_permanent_skill_choice");
 return {version:1,revision:revision(x.revision),entries,equipped:choices,effective:false}
}
export function parseFrozenPermanentSkills(raw:unknown):FrozenPermanentSkills|undefined{
 if(raw===undefined)return undefined;
 const x=object(raw);
 if(!exact(x,["version","contractVersion","revision","equipped","effective"])||x.version!==1||x.contractVersion!=="skill-specializations-v1"||x.effective!==true)throw Error("invalid_permanent_skill_snapshot");
 return {version:1,contractVersion:"skill-specializations-v1",revision:revision(x.revision),equipped:equipped(x.equipped),effective:true}
}
/** Defense-in-depth for restored worker snapshots: no training IDs, and
 * no permanent ability unless the exact frozen accepted selection grants it. */
export function validatePermanentBattle(battle:BattleState,frozen:FrozenPermanentSkills|undefined):void{
 const choices=frozen?parseFrozenPermanentSkills(frozen)!.equipped:{};
 if(Object.keys(choices).some(id=>!battle.units.some(u=>u.id===id&&u.team==="ally")))throw Error("permanent_skill_snapshot_unit_missing");
 for(const u of battle.units){
  if(u.skillIds.some(id=>id.endsWith("-training-v1")||(TRAINING_VARIANT_IDS as readonly string[]).includes(id)))throw Error("training_skill_in_authority");
  const actual=u.skillIds.filter(id=>(PERMANENT_SKILL_IDS as readonly string[]).includes(id));
  const expected=choices[u.id];
  if(expected?(actual.length!==1||actual[0]!==expected||u.team!=="ally"):actual.length!==0)throw Error("permanent_skill_snapshot_mismatch");
 }
}
/** ONLY from an immutable server-accepted encounter, after certified worker
 * selection. Account projection is never accepted. No recomputation from UI. */
export function withPermanentSpecializations(spawns:SpawnSpec[],frozen:FrozenPermanentSkills|undefined,petRole?:TacticalPetArchetype):SpawnSpec[]{
 if(!frozen)return spawns; // old runs byte-for-byte unchanged
 const build=parseFrozenPermanentSkills(frozen)!;
 const units=new Set(spawns.map(s=>s.id));
 if(Object.keys(build.equipped).some(id=>!units.has(id)))throw Error("permanent_skill_unit_not_deployed");
 return spawns.map(spawn=>{
  const id=build.equipped[spawn.id];
  if(!id)return spawn;
  const v=permanentSkill(id)!;
  const def=spawn.unitDef||UNIT_DEFS[spawn.defId];
  if(!def||def.team!=="ally"||spawn.id!==spawn.defId)throw Error("permanent_skill_invalid_unit");
  // The accepted marker is emitted only by server-validated frozen Mystic
  // ownership. Some legacy ordinary workers do not carry an archetype context.
  // An explicit non-Mystic context must always fail; do not enable archetype
  // modifiers or unrelated skills in these legacy workers.
  const legacyMystic=v.owner==="mystic-pet"&&petRole===undefined&&spawn.id.startsWith("pet:")&&def.role==="companion";
  if(v.owner==="mystic-pet"&&(!spawn.id.startsWith("pet:")||(petRole!=="mystic"&&!legacyMystic)||def.role!=="companion"))throw Error("permanent_skill_mystic_required");
  const slot=def.skillIds.filter(s=>getSkill(s).slot===v.slot);
  if(slot.length!==1||(canonicalGrowthSkillId(slot[0])!==v.baseId&&!(legacyMystic&&canonicalGrowthSkillId(slot[0])==="pet-hamstring")))throw Error("permanent_skill_invalid_slot");
  return {...spawn,unitDef:{...def,skillIds:def.skillIds.map(s=>s===slot[0]?id:s)}}
 });
}
export function permanentDevEnabled():boolean{
 return typeof window!=="undefined"&&(window as Window&{__AH_PERMANENT_SKILL_SPECIALIZATIONS_DEV__?:boolean}).__AH_PERMANENT_SKILL_SPECIALIZATIONS_DEV__===true
}
export function permanentSkillsEnabled(state?:{skillSpecializationsAvailable?:true}|null):boolean{
 return state?.skillSpecializationsAvailable===true||permanentDevEnabled();
}
export function confirmedPermanentAction(p:PermanentProjection,action:PermanentAction,unitId:string,skillId:PermanentChoice):boolean{
 const entry=p.entries.find(e=>e.unitId===unitId&&e.skillId===skillId);
 if(action==="unlock")return !!entry?.eligible&&!entry.owned;
 if(skillId==="base")return !!p.equipped[unitId];
 return !!entry?.eligible&&entry.owned&&!entry.equipped;
}
