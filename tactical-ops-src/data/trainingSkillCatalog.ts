import type { SkillDef } from "../combat/types";

/** Session-only prototypes. These IDs are deliberately separate from all
 * account-owned skills, accepted snapshots and persisted growth. */
export const TRAINING_VARIANT_IDS = [
 "alpha-frostfang-sweep-training-v1",
 "alpha-snare-rend-training-v1",
 "cnc-frostlock-training-v1",
 "shadow-sanctuary-pulse-training-v1",
 "pet-fracture-cascade-training-v1",
 "alpha-dominance-training-v1",
 "cnc-piercing-advance-training-v1",
 "shadow-spirit-link-training-v1",
 "pet-pack-guardian-training-v1",
] as const;
export type TrainingVariantId = typeof TRAINING_VARIANT_IDS[number];
export type TrainingVariantOwner = "alpha" | "ally-02" | "ally-03" | "mystic-pet" | "feral-pet";
export type TrainingSkillVariant = Readonly<{
 id: TrainingVariantId;
 owner: TrainingVariantOwner;
 slot: SkillDef["slot"];
 name: string;
 desc: string;
 tradeoff: string;
 skill: SkillDef;
}>;

const definitions = {
 "alpha-frostfang-sweep-training-v1": {
  id:"alpha-frostfang-sweep-training-v1", name:"FROSTFANG SWEEP",
  desc:"Aim at an enemy within 2 cells. Cleave enemies in a directional cone.",
  slot:"A2", cooldownMax:4, targetType:"ENEMY_SINGLE", minRange:1, maxRange:2, radius:0,
  geometry:{shape:"cone",length:2}, realtime:{cooldown:4,durationScale:1},
  effects:[{kind:"damage",multiplier:.95,on:"hits"}],
 },
 "alpha-snare-rend-training-v1": {
  id:"alpha-snare-rend-training-v1", name:"SNARE REND",
  desc:"Strike an adjacent enemy, reducing speed by 50% instead of applying Bleed.",
  slot:"A2", cooldownMax:3, targetType:"ENEMY_SINGLE", minRange:1, maxRange:1, radius:0,
  realtime:{cooldown:3,durationScale:1},
  effects:[{kind:"damage",multiplier:1.2,on:"hits"},{kind:"status",status:"SPD_DOWN",duration:2,value:.5,on:"hits"}],
 },
 "cnc-frostlock-training-v1": {
  id:"cnc-frostlock-training-v1", name:"FROSTLOCK FIELD",
  desc:"Aim at an enemy within 3 cells. Slow enemies around its cell (radius 1) by 40%; no damage.",
  slot:"A3", cooldownMax:4, targetType:"AREA_RADIUS", minRange:1, maxRange:3, radius:1,
  realtime:{cooldown:4,durationScale:1.5},
  effects:[{kind:"status",status:"SPD_DOWN",duration:2,value:.4,on:"hits"}],
 },
 "shadow-sanctuary-pulse-training-v1": {
  id:"shadow-sanctuary-pulse-training-v1", name:"SANCTUARY PULSE",
  desc:"Target an ally within 3 cells. Guard that ally and allies within 1 cell; no damage or healing.",
  slot:"A3", cooldownMax:4, targetType:"ALLY_SINGLE", minRange:0, maxRange:3, radius:1,
  geometry:{shape:"radius",team:"ally"}, realtime:{cooldown:4,durationScale:2},
  effects:[{kind:"status",status:"GUARD",duration:1,value:.5,on:"hits"}],
 },
 "pet-fracture-cascade-training-v1": {
  id:"pet-fracture-cascade-training-v1", name:"FRACTURE CASCADE",
  desc:"Mystic only. Target an enemy within 3 cells; fracture armor across up to 3 linked enemies, weakening each successive pulse.",
  slot:"A2", cooldownMax:4, targetType:"ENEMY_SINGLE", minRange:1, maxRange:3, radius:0,
  geometry:{shape:"chain",maxTargets:3,hopRange:2,scales:[1,.7,.45]},
  realtime:{cooldown:4,durationScale:1.5},
  effects:[{kind:"status",status:"DEF_DOWN",duration:2,value:.3,on:"hits"}],
 },
 "alpha-dominance-training-v1": {
  id:"alpha-dominance-training-v1", name:"DOMINANCE",
  desc:"Roar weakens enemy ATK by 25% within 2 cells for 2 personal turns. No damage or ally boosts.",
  slot:"A3", cooldownMax:4, targetType:"ENEMY_AOE", minRange:0, maxRange:0, radius:2,
  realtime:{cooldown:5,durationScale:1.5},
  effects:[{kind:"status",status:"ATK_DOWN",duration:2,value:.25,on:"hits"}],
 },
 "cnc-piercing-advance-training-v1": {
  id:"cnc-piercing-advance-training-v1", name:"PIERCING ADVANCE",
  desc:"Attack along one straight grid ray up to 3 cells: first enemy 110% ATK, following enemies 70%. No movement.",
  slot:"A2", cooldownMax:3, targetType:"ENEMY_SINGLE", minRange:1, maxRange:3, radius:0,
  geometry:{shape:"line",length:3,scales:[1,7/11]}, realtime:{cooldown:4,durationScale:1},
  effects:[{kind:"damage",multiplier:1.1,on:"hits"}],
 },
 "shadow-spirit-link-training-v1": {
  id:"shadow-spirit-link-training-v1", name:"SPIRIT LINK",
  desc:"Heal a wounded ally up to 3 cells away, then up to two unique wounded allies within 2 cells of the previous target. Prioritize missing HP.",
  slot:"A2", cooldownMax:3, targetType:"ALLY_SINGLE", minRange:0, maxRange:3, radius:0,
  geometry:{shape:"chain",team:"ally",woundedOnly:true,maxTargets:3,hopRange:2,scales:[1,.65,.4]},
  realtime:{cooldown:3.5,durationScale:1},
  effects:[{kind:"heal",base:22,scale:.25,on:"hits"}],
 },
 "pet-pack-guardian-training-v1": {
  id:"pet-pack-guardian-training-v1", name:"PACK GUARDIAN",
  desc:"Prepare protection for a nearby ally (range 1–2). Halve its next unprotected hostile skill hit; expires by its second activation start. No damage, no healing.",
  slot:"A2", cooldownMax:4, targetType:"ALLY_SINGLE", minRange:1, maxRange:2, radius:0,
  realtime:{cooldown:5,durationScale:1},
  effects:[{kind:"status",status:"PACK_GUARDIAN",duration:2,value:.5,on:"primary"}],
 },
} satisfies Record<TrainingVariantId, SkillDef>;

export const TRAINING_SKILL_DEFINITIONS: Record<TrainingVariantId, SkillDef> = definitions;
const variantMeta: Record<TrainingVariantId, {owner:TrainingVariantOwner;tradeoff:string}> = {
 "alpha-frostfang-sweep-training-v1":{owner:"alpha",tradeoff:"95% ATK per enemy. Hits a cone but loses Rend's Bleed and focused burst; cooldown 4."},
 "alpha-snare-rend-training-v1":{owner:"alpha",tradeoff:"120% ATK and 50% slow. Trades Rend's 145% strike and Bleed for control."},
 "cnc-frostlock-training-v1":{owner:"ally-02",tradeoff:"40% area slow. Gives up Pressure's damage and attack weakening; cooldown 4."},
 "shadow-sanctuary-pulse-training-v1":{owner:"ally-03",tradeoff:"50% damage reduction at a remote ally cluster. No group heal or defense boost; shorter than Warden's guard."},
 "pet-fracture-cascade-training-v1":{owner:"mystic-pet",tradeoff:"30% defense reduction, then 21% and 13.5%. No damage and no attack weakening; cooldown 4."},
 "alpha-dominance-training-v1":{owner:"alpha",tradeoff:"25% enemy ATK reduction in radius 2. Gives up Howl's ally attack and speed buffs. 4-turn / 5-second cooldown."},
 "cnc-piercing-advance-training-v1":{owner:"ally-02",tradeoff:"110% ATK first enemy, 70% each following enemy in one straight 3-cell ray. Less single-target damage than Heavy Lunge."},
 "shadow-spirit-link-training-v1":{owner:"ally-03",tradeoff:"22 + 25% ATK heal, then 65% and 40% to wounded allies. Lower single-target heal and longer cooldown than Mend."},
 "pet-pack-guardian-training-v1":{owner:"feral-pet",tradeoff:"One nearby ally receives a one-hit 50% reduction; no self-protection, bite or healing. Cannot stack with Guard. Window: two target turn starts / 2 seconds."},
};
export const TRAINING_SKILL_VARIANTS: readonly TrainingSkillVariant[] = TRAINING_VARIANT_IDS.map(id => {
 const skill=TRAINING_SKILL_DEFINITIONS[id];
 return {id,...variantMeta[id],slot:skill.slot,name:skill.name,desc:skill.desc,skill};
});
