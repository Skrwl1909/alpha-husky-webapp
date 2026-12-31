import type { CombatUnit } from "../combat/types";
import { canonicalGrowthSkillId } from "./playerGrowth";
import { getSkill } from "./skills";
import { TRAINING_SKILL_VARIANTS, type TrainingVariantId, type TrainingSkillVariant } from "./trainingSkillCatalog";
export { TRAINING_SKILL_VARIANTS, TRAINING_VARIANT_IDS, type TrainingVariantId, type TrainingSkillVariant } from "./trainingSkillCatalog";

/** Choices are a session-local map keyed by the actual roster's unit ID.
 * Undefined/omitted means retain that unit's confirmed or loaned base kit. */
export type TrainingVariantChoices = Readonly<Record<string, TrainingVariantId | undefined>>;
export type TrainingChoices = TrainingVariantChoices;

function slotIds(unit: CombatUnit, slot: TrainingSkillVariant["slot"]):string[] {
 return unit.skillIds.filter(id=>getSkill(id).slot===slot);
}

/** Explicit Mystic role alone is not proof: the base kit must contain the
 * canonical Mystic pet skill, including its native mastery wrapper. */
export function trainingVariantsFor(unit:CombatUnit,petRole?:string|null):readonly TrainingSkillVariant[]{
 if(unit.team!=="ally"||unit.id!==unit.defId)return [];
 const pet=unit.id.startsWith("pet:")&&unit.role==="companion";
 return TRAINING_SKILL_VARIANTS.filter(variant=>{
  if(variant.owner==="mystic-pet"){
   if(!pet||petRole!=="mystic")return false;
   const a2=slotIds(unit,"A2");
   return a2.length===1&&a2[0].split(":mastery:")[0]==="pet-dampen";
  }
  if(unit.defId!==variant.owner)return false;
  const slot=slotIds(unit,variant.slot);
  if(slot.length!==1)return false;
  const expected=variant.owner==="alpha"?"alpha-rend":variant.owner==="ally-02"?"u02-suppress":"u03-pack";
  return canonicalGrowthSkillId(slot[0])===expected;
 });
}

/** Pure application to a fresh training roster only; never mutate account
 * state, use already-replaced prototypes as a source, or reset cooldowns. */
export function applyTrainingVariants(kit:readonly CombatUnit[],choices:TrainingVariantChoices,petRole?:string|null):CombatUnit[]{
 const ids=new Set(kit.map(unit=>unit.id));
 if(ids.size!==kit.length)throw Error("training_duplicate_unit");
 if(Object.entries(choices).some(([unitId,id])=>id!==undefined&&!ids.has(unitId)))throw Error("training_choice_unit_missing");
 return kit.map(unit=>{
  const out=structuredClone(unit);
  const choice=Object.hasOwn(choices,unit.id)?choices[unit.id]:undefined;
  if(choice===undefined)return out;
  const variant=trainingVariantsFor(unit,petRole).find(option=>option.id===choice);
  if(!variant)throw Error("training_choice_ineligible");
  const old=slotIds(unit,variant.slot)[0];
  out.skillIds=out.skillIds.map(id=>id===old?variant.id:id);
  const remaining=out.cooldowns[old]??0;
  delete out.cooldowns[old];
  out.cooldowns[variant.id]=remaining;
  return out;
 });
}
