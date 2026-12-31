/** Isolated DEV candidate. Permanent IDs never alias a training ID in a
 * persisted record or accepted skill command. Same authored balance values. */
import {TRAINING_SKILL_VARIANTS,type TrainingVariantId} from "./trainingSkillCatalog";
import type {SkillDef} from "../combat/types";
export const PERMANENT_SKILL_IDS=[
 "alpha-frostfang-sweep-v1","alpha-snare-rend-v1","cnc-frostlock-v1","shadow-sanctuary-pulse-v1","pet-fracture-cascade-v1",
 "alpha-dominance-v1","cnc-piercing-advance-v1","shadow-spirit-link-v1","pet-pack-guardian-v1"
] as const;
export type PermanentSkillId=typeof PERMANENT_SKILL_IDS[number];
const prereq=[
 {baseId:"alpha-rend",rank:2,requirement:"Rend Rank II"},
 {baseId:"alpha-rend",rank:1,requirement:"Rend Rank I"},
 {baseId:"u02-suppress",rank:1,requirement:"Pressure Rank I"},
 {baseId:"u03-pack",rank:1,requirement:"Pack Support Rank I"},
 {baseId:"pet-dampen",rank:0,requirement:"Owned Mystic · Foundation Mastery complete"},
 {baseId:"alpha-howl",rank:1,requirement:"Howl Rank I"},
 {baseId:"u02-burst",rank:1,requirement:"Lunge Rank I"},
 {baseId:"u03-mend",rank:1,requirement:"Mend Rank I or Shadow Foundation Mastery 8/8"},
 {baseId:"pet-brace",rank:0,requirement:"Owned Feral · Foundation Mastery complete"}
] as const;
export const PERMANENT_SKILL_VARIANTS=PERMANENT_SKILL_IDS.map((id,i)=>{
 const training=TRAINING_SKILL_VARIANTS[i];
 const skill:SkillDef={...structuredClone(training.skill),id};
 return {...training,id,skill,trainingId:training.id,wave:(i<5?1:2) as 1|2,...prereq[i]};
});
export const PERMANENT_SKILL_DEFINITIONS:Record<string,SkillDef>=Object.fromEntries(PERMANENT_SKILL_VARIANTS.map(v=>[v.id,v.skill]));
export const permanentSkill=(id:unknown)=>PERMANENT_SKILL_VARIANTS.find(v=>v.id===id);
export function prototypeBehaviorId(id:string):string|TrainingVariantId{
 return permanentSkill(id)?.trainingId??id;
}

export const isWave2PermanentSkill=(id:unknown):boolean=>permanentSkill(id)?.wave===2;
