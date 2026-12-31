import {TRAINING_VARIANT_IDS} from "./trainingSkillCatalog";
import type {BattleState,SkillSlot} from "../combat/types";
import {PERMANENT_SKILL_IDS,permanentSkill,type PermanentSkillId} from "./permanentSkillCatalog";
import {canonicalGrowthSkillId} from "./playerGrowth";
import {getSkill} from "./skills";
import {UNIT_DEFS,type SpawnSpec} from "./units";
import type {TacticalPetArchetype} from "./tacticalPetArchetypes";
export type PermanentAction="unlock"|"equip";
export type PermanentChoice=PermanentSkillId|"base";
export type PermanentSlot="A2"|"A3";
export type PermanentProtocol=1|2|false;
export interface PermanentEntry{unitId:string;skillId:PermanentSkillId;owned:boolean;eligible:boolean;equipped:boolean;reason:string|null}
type SlotSelections=Record<string,Partial<Record<PermanentSlot,PermanentSkillId>>>;
type FlatSelections=Record<string,PermanentSkillId>;
export type PermanentProjection=({version:1;equipped:FlatSelections}|{version:2;equipped:SlotSelections})&{revision:number;entries:PermanentEntry[];effective:false};
export type FrozenPermanentSkills=({version:1;contractVersion:"skill-specializations-v1";equipped:FlatSelections}|{version:2;contractVersion:"skill-specializations-v2";equipped:SlotSelections})&{revision:number;effective:true};
type SelectionProjection=Pick<PermanentProjection,"version"|"equipped">|Pick<FrozenPermanentSkills,"version"|"equipped">;
const object=(raw:unknown):Record<string,unknown>=>{if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("invalid_permanent_skill_projection");return raw as Record<string,unknown>};
const exact=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const revision=(n:unknown):number=>{if(!Number.isSafeInteger(n)||(n as number)<0)throw Error("invalid_permanent_skill_revision");return n as number};
export const isWave2PermanentSkill=(id:unknown)=>permanentSkill(id)?.wave===2;
export function validPermanentOwner(unit:unknown,id:unknown):boolean{const v=permanentSkill(id);if(!v||typeof unit!=="string")return false;return v.owner==="mystic-pet"||v.owner==="feral-pet"?/^pet:[^\s]{1,124}$/.test(unit):unit===v.owner;}
function flat(raw:unknown):FlatSelections{const x=object(raw),out:FlatSelections={};for(const [unit,id] of Object.entries(x)){if(!validPermanentOwner(unit,id)||isWave2PermanentSkill(id))throw Error("invalid_permanent_skill_owner");out[unit]=id as PermanentSkillId;}return out;}
function slots(raw:unknown):SlotSelections{const x=object(raw),out:SlotSelections={};for(const [unit,value] of Object.entries(x)){const row=object(value);if(!Object.keys(row).length)throw Error("invalid_permanent_skill_slot");const target:Partial<Record<PermanentSlot,PermanentSkillId>>={};for(const [slot,id] of Object.entries(row)){if((slot!=="A2"&&slot!=="A3")||!validPermanentOwner(unit,id)||permanentSkill(id)?.slot!==slot)throw Error("invalid_permanent_skill_slot");target[slot]=id as PermanentSkillId;}out[unit]=target;}return out;}
export function permanentSelectedForUnit(p:SelectionProjection|undefined|null,unit:string):PermanentSkillId[]{if(!p)return [];if(p.version===1){const id=(p.equipped as FlatSelections)[unit];return id?[id]:[];}const selected=(p.equipped as SlotSelections)[unit];return ([selected?.A2,selected?.A3].filter(Boolean)) as PermanentSkillId[];}
export function permanentSelectionAtSlot(p:SelectionProjection|undefined|null,unit:string,slot:SkillSlot):PermanentSkillId|undefined{return permanentSelectedForUnit(p,unit).find(id=>permanentSkill(id)?.slot===slot)}
export function permanentSelectionPairs(p:SelectionProjection|undefined|null):[string,PermanentSkillId][]{return p?Object.keys(p.equipped).flatMap(unit=>permanentSelectedForUnit(p,unit).map(id=>[unit,id] as [string,PermanentSkillId])):[];}
export const hasWave2Selections=(p:SelectionProjection|undefined|null)=>permanentSelectionPairs(p).some(([,id])=>isWave2PermanentSkill(id));
export function parsePermanentProjection(raw:unknown):PermanentProjection{
 const x=object(raw);if(!exact(x,["version","revision","entries","equipped","effective"])||(x.version!==1&&x.version!==2)||x.effective!==false||!Array.isArray(x.entries))throw Error("invalid_permanent_skill_projection");
 const selection=x.version===1?{version:1 as const,equipped:flat(x.equipped)}:{version:2 as const,equipped:slots(x.equipped)};const seen=new Set<string>();
 const entries=x.entries.map(raw=>{const r=object(raw);if(!exact(r,["unitId","skillId","owned","eligible","equipped","reason"])||!validPermanentOwner(r.unitId,r.skillId)||(x.version===1&&isWave2PermanentSkill(r.skillId))||typeof r.owned!=="boolean"||typeof r.eligible!=="boolean"||typeof r.equipped!=="boolean"||(r.reason!==null&&(typeof r.reason!=="string"||!/^[-a-zA-Z_0-9]{1,64}$/.test(r.reason))))throw Error("invalid_permanent_skill_entry");const unitId=r.unitId as string,skillId=r.skillId as PermanentSkillId,key=unitId+"|"+skillId;if(seen.has(key)||r.equipped!==permanentSelectedForUnit(selection,unitId).includes(skillId)||r.equipped&&!r.owned)throw Error("invalid_permanent_skill_entry");seen.add(key);return {unitId,skillId,owned:r.owned,eligible:r.eligible,equipped:r.equipped,reason:r.reason as string|null};});
 if(permanentSelectionPairs(selection).some(([u,id])=>!entries.some(e=>e.unitId===u&&e.skillId===id&&e.owned)))throw Error("invalid_permanent_skill_choice");return {...selection,revision:revision(x.revision),entries,effective:false};
}
export function parseFrozenPermanentSkills(raw:unknown):FrozenPermanentSkills|undefined{
 if(raw===undefined)return undefined;const x=object(raw);if(!exact(x,["version","contractVersion","revision","equipped","effective"])||x.effective!==true)throw Error("invalid_permanent_skill_snapshot");
 if(x.version===1&&x.contractVersion==="skill-specializations-v1"){const equipped=flat(x.equipped);if(!Object.keys(equipped).length)throw Error("invalid_permanent_skill_snapshot");return {version:1,contractVersion:"skill-specializations-v1",revision:revision(x.revision),equipped,effective:true};}
 if(x.version===2&&x.contractVersion==="skill-specializations-v2"){const equipped=slots(x.equipped);if(!hasWave2Selections({version:2,equipped}))throw Error("invalid_permanent_skill_snapshot");return {version:2,contractVersion:"skill-specializations-v2",revision:revision(x.revision),equipped,effective:true};}
 throw Error("invalid_permanent_skill_snapshot");
}
/** Only a validated frozen V2 marker can imply a new Feral archetype when a
 * historical compatible worker has no role argument. Old V1 runs unchanged. */
export function frozenSpecializationPetRole(frozen:FrozenPermanentSkills|undefined):TacticalPetArchetype|undefined{
 if(frozen?.version!==2)return undefined;
 const pet=permanentSelectionPairs(frozen).find(([unit])=>unit.startsWith("pet:"));if(!pet)return undefined;
 const owner=permanentSkill(pet[1])?.owner;return owner==="feral-pet"?"feral":owner==="mystic-pet"?"mystic":undefined;
}
export function validatePermanentBattle(battle:BattleState,frozen:FrozenPermanentSkills|undefined):void{
 const accepted=parseFrozenPermanentSkills(frozen),pairs=permanentSelectionPairs(accepted);
 if(pairs.some(([id])=>!battle.units.some(u=>u.id===id&&u.team==="ally")))throw Error("permanent_skill_snapshot_unit_missing");
 for(const u of battle.units){if(u.skillIds.some(id=>id.endsWith("-training-v1")||(TRAINING_VARIANT_IDS as readonly string[]).includes(id)))throw Error("training_skill_in_authority");const actual=u.skillIds.filter(id=>(PERMANENT_SKILL_IDS as readonly string[]).includes(id));const expected=permanentSelectedForUnit(accepted,u.id);if(actual.length!==expected.length||new Set(actual).size!==actual.length||actual.some(id=>!expected.includes(id as PermanentSkillId))||actual.length&&u.team!=="ally")throw Error("permanent_skill_snapshot_mismatch");}
}
/** Only from immutable accepted server marker, never a mutable account projection. */
export function withPermanentSpecializations(spawns:SpawnSpec[],frozen:FrozenPermanentSkills|undefined,petRole?:TacticalPetArchetype):SpawnSpec[]{
 if(!frozen)return spawns;const build=parseFrozenPermanentSkills(frozen)!;const units=new Set(spawns.map(s=>s.id));if(permanentSelectionPairs(build).some(([id])=>!units.has(id)))throw Error("permanent_skill_unit_not_deployed");
 return spawns.map(spawn=>{const ids=permanentSelectedForUnit(build,spawn.id);if(!ids.length)return spawn;const def=spawn.unitDef||UNIT_DEFS[spawn.defId];if(!def||def.team!=="ally"||spawn.id!==spawn.defId)throw Error("permanent_skill_invalid_unit");let skillIds=[...def.skillIds];
  for(const id of ids){const v=permanentSkill(id)!;const expectedRole=v.owner==="mystic-pet"?"mystic":v.owner==="feral-pet"?"feral":null;
   const legacyMystic=build.version===1&&expectedRole==="mystic"&&petRole===undefined&&spawn.id.startsWith("pet:")&&def.role==="companion";
   if(expectedRole&&(!spawn.id.startsWith("pet:")||petRole!==expectedRole&&!legacyMystic||def.role!=="companion"))throw Error("permanent_skill_pet_role_required");
   const slot=skillIds.filter(k=>getSkill(k).slot===v.slot);if(slot.length!==1||(canonicalGrowthSkillId(slot[0])!==v.baseId&&!(legacyMystic&&canonicalGrowthSkillId(slot[0])==="pet-hamstring")))throw Error("permanent_skill_invalid_slot");skillIds=skillIds.map(k=>k===slot[0]?id:k);
  }return {...spawn,unitDef:{...def,skillIds}};
 });
}
export function permanentDevEnabled(){return typeof window!=="undefined"&&(window as Window&{__AH_PERMANENT_SKILL_SPECIALIZATIONS_DEV__?:boolean}).__AH_PERMANENT_SKILL_SPECIALIZATIONS_DEV__===true;}
export type PermanentCapability={skillSpecializationsAvailable?:true;skillSpecializationsProtocolVersion?:1;skillSpecializationsWave2ProtocolVersion?:2;skillSpecializationsWave2Available?:true};
export function permanentSkillsEnabled(state?:PermanentCapability|null){return state?.skillSpecializationsAvailable===true||permanentDevEnabled()}
export function permanentProtocol(state?:PermanentCapability|null):PermanentProtocol{return state?.skillSpecializationsWave2ProtocolVersion===2?2:state?.skillSpecializationsProtocolVersion===1||permanentSkillsEnabled(state)?1:false;}
export const permanentSkillProtocolVersion=permanentProtocol;
export function confirmedPermanentAction(p:PermanentProjection,action:PermanentAction,unitId:string,skillId:PermanentChoice,slot?:SkillSlot):boolean{
 const entry=p.entries.find(e=>e.unitId===unitId&&e.skillId===skillId);if(skillId==="base")return action==="equip"&&(p.version===1?permanentSelectedForUnit(p,unitId).length===1&&(!slot||!!permanentSelectionAtSlot(p,unitId,slot)):!!slot&&!!permanentSelectionAtSlot(p,unitId,slot));
 if(slot&&permanentSkill(skillId)?.slot!==slot)return false;if(action==="unlock")return !!entry?.eligible&&!entry.owned;return !!entry?.eligible&&entry.owned&&!entry.equipped;
}
