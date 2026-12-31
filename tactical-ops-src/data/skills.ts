import { applyPetFrameworkSkill,applyDirectedSignalSkill, applyCloseWatchSkill, applyRemoteShelterSkill, applyFieldMasterySkill, fieldSkillSlot, type CareerKind } from "./fieldMastery";
import type { SkillDef } from "../combat/types";
import { PERMANENT_SKILL_DEFINITIONS } from "./permanentSkillCatalog";
import { TRAINING_SKILL_DEFINITIONS } from "./trainingSkillCatalog";

export const SKILLS: Record<string, SkillDef> = {
  ...TRAINING_SKILL_DEFINITIONS,
  ...PERMANENT_SKILL_DEFINITIONS,
  "pet-bite": {
    id: "pet-bite", name: "BITE", desc: "Quick melee bite. Range 1.",
    slot: "A1", cooldownMax: 0, targetType: "ENEMY_SINGLE",
    minRange: 1, maxRange: 1, radius: 0,
    effects: [{ kind: "damage", multiplier: 1, on: "hits" }],
  },
  "pet-hamstring": {
    id: "pet-hamstring", name: "HAMSTRING",
    desc: "Melee bite. Slows enemy initiative by 50% for 2 turns, buying time to reach the relay.",
    slot: "A2", cooldownMax: 3, targetType: "ENEMY_SINGLE",
    minRange: 1, maxRange: 1, radius: 0,
    effects: [
      { kind: "damage", multiplier: 0.6, on: "hits" },
      { kind: "status", status: "SPD_DOWN", duration: 2, value: 0.5, on: "hits" },
    ],
  },
  "pet-brace": {
    id: "pet-brace", name: "BRACE", desc: "Bite and brace. GUARD protects this PET until its next activation.",
    slot: "A2", cooldownMax: 3, targetType: "ENEMY_SINGLE",
    minRange: 1, maxRange: 1, radius: 0,
    effects: [{ kind: "damage", multiplier: 0.6, on: "hits" },
      { kind: "status", status: "GUARD", duration: 1, value: 0.5, on: "self" }],
  },
  "pet-dampen": {
    id: "pet-dampen", name: "DAMPEN", desc: "Melee bite. Reduces the target's attack by 25% for 2 personal turns. Does not interrupt.",
    slot: "A2", cooldownMax: 3, targetType: "ENEMY_SINGLE",
    minRange: 1, maxRange: 1, radius: 0,
    effects: [{ kind: "damage", multiplier: 0.6, on: "hits" },
      { kind: "status", status: "ATK_DOWN", duration: 2, value: 0.25, on: "hits" }],
  },
  "alpha-strike": {
    id: "alpha-strike",
    name: "STRIKE",
    desc: "Melee hit. Range 1.",
    slot: "A1",
    cooldownMax: 0,
    targetType: "ENEMY_SINGLE",
    minRange: 1,
    maxRange: 1,
    radius: 0,
    effects: [{ kind: "damage", multiplier: 1, on: "hits" }],
  },
  "alpha-rend": {
    id: "alpha-rend",
    name: "REND",
    desc: "Heavy melee hit. Applies Bleed for 2 turns.",
    slot: "A2",
    cooldownMax: 3,
    targetType: "ENEMY_SINGLE",
    minRange: 1,
    maxRange: 1,
    radius: 0,
    effects: [
      { kind: "damage", multiplier: 1.45, on: "hits" },
      { kind: "status", status: "BLEED", duration: 2, value: 8, on: "hits" },
    ],
  },
  "alpha-reach-rend": {
    id: "alpha-reach-rend",
    name: "REACH REND",
    desc: "Cut from up to 2 cells away. Weaker direct hit than Rend, with the same Bleed.",
    slot: "A2",
    cooldownMax: 3,
    targetType: "ENEMY_SINGLE",
    minRange: 1,
    maxRange: 2,
    radius: 0,
    effects: [
      { kind: "damage", multiplier: 1.05, on: "hits" },
      { kind: "status", status: "BLEED", duration: 2, value: 8, on: "hits" },
    ],
  },
  "alpha-howl": {
    id: "alpha-howl",
    name: "HOWL",
    desc: "Squad pressure. Nearby allies gain ATK and SPD for 2 turns.",
    slot: "A3",
    cooldownMax: 4,
    targetType: "ALLY_AOE",
    minRange: 0,
    maxRange: 0,
    radius: 2,
    effects: [
      { kind: "status", status: "ATK_UP", duration: 2, value: 0.3, on: "aoe_allies" },
      { kind: "status", status: "SPD_UP", duration: 2, value: 0.3, on: "aoe_allies" },
    ],
  },
  "u02-shot": {
    id: "u02-shot",
    name: "THRUST",
    desc: "Polearm reach strike. Range 3.",
    slot: "A1",
    cooldownMax: 0,
    targetType: "ENEMY_SINGLE",
    minRange: 1,
    maxRange: 3,
    radius: 0,
    effects: [{ kind: "damage", multiplier: 1, on: "hits" }],
  },
  "u02-burst": {
    id: "u02-burst",
    name: "LUNGE",
    desc: "Heavy reach hit. Range 3.",
    slot: "A2",
    cooldownMax: 3,
    targetType: "ENEMY_SINGLE",
    minRange: 1,
    maxRange: 3,
    radius: 0,
    effects: [{ kind: "damage", multiplier: 1.55, on: "hits" }],
  },
  "u02-suppress": {
    id: "u02-suppress",
    name: "PRESSURE",
    desc: "Reach control. Lowers enemy ATK for 2 turns.",
    slot: "A3",
    cooldownMax: 3,
    targetType: "ENEMY_SINGLE",
    minRange: 1,
    maxRange: 3,
    radius: 0,
    effects: [
      { kind: "damage", multiplier: 0.7, on: "hits" },
      { kind: "status", status: "ATK_DOWN", duration: 2, value: 0.3, on: "hits" },
    ],
  },
  "u02-lunge-vanguard": {
    id: "u02-lunge-vanguard", name: "LUNGE", slot: "A2",
    desc: "VANGUARD: commit to range 1. Heavy hit; gain 50% initiative speed for 2 turns.",
    cooldownMax: 3, targetType: "ENEMY_SINGLE", minRange: 1, maxRange: 1, radius: 0,
    effects: [
      { kind: "damage", multiplier: 1.55, on: "hits" },
      { kind: "status", status: "SPD_UP", duration: 2, value: 0.5, on: "self" },
    ],
  },
  "u02-pressure-disruptor": {
    id: "u02-pressure-disruptor", name: "PRESSURE", slot: "A3",
    desc: "DISRUPTOR: range 3. No damage; lower enemy ATK by 30% and initiative speed by 40% for 2 turns.",
    cooldownMax: 3, targetType: "ENEMY_SINGLE", minRange: 1, maxRange: 3, radius: 0,
    effects: [
      { kind: "status", status: "ATK_DOWN", duration: 2, value: 0.3, on: "hits" },
      { kind: "status", status: "SPD_DOWN", duration: 2, value: 0.4, on: "hits" },
    ],
  },
  "u03-tap": {
    id: "u03-tap",
    name: "SWEEP",
    desc: "Staff contact. Range 2.",
    slot: "A1",
    cooldownMax: 0,
    targetType: "ENEMY_SINGLE",
    minRange: 1,
    maxRange: 2,
    radius: 0,
    effects: [{ kind: "damage", multiplier: 0.75, on: "hits" }],
  },
  "u03-mend": {
    id: "u03-mend",
    name: "MEND",
    desc: "Restore HP to one ally.",
    slot: "A2",
    cooldownMax: 2,
    targetType: "ALLY_SINGLE",
    minRange: 0,
    maxRange: 3,
    radius: 0,
    effects: [{ kind: "heal", base: 32, scale: 0.4, on: "primary" }],
  },
  "u03-pack": {
    id: "u03-pack",
    name: "PACK SUPPORT",
    desc: "Group mend. Nearby allies gain DEF for 2 turns.",
    slot: "A3",
    cooldownMax: 4,
    targetType: "ALLY_AOE",
    minRange: 0,
    maxRange: 0,
    radius: 2,
    effects: [
      { kind: "heal", base: 18, scale: 0.2, on: "aoe_allies" },
      { kind: "status", status: "DEF_UP", duration: 2, value: 0.4, on: "aoe_allies" },
    ],
  },
  "u03-mend-restorer": {
    id: "u03-mend-restorer", name: "MEND", slot: "A2",
    desc: "RESTORER: heal SHADOW and allies within 1 cell. Replaces the range-3 single-target heal.",
    cooldownMax: 2, targetType: "ALLY_AOE", minRange: 0, maxRange: 0, radius: 1,
    effects: [{ kind: "heal", base: 32, scale: 0.4, on: "aoe_allies" }],
  },
  "u03-pack-warden": {
    id: "u03-pack-warden", name: "PACK SUPPORT", slot: "A3",
    desc: "WARDEN: protect SHADOW and allies within 2 cells for 2 turns. Halves incoming damage; no healing or DEF boost.",
    cooldownMax: 4, targetType: "ALLY_AOE", minRange: 0, maxRange: 0, radius: 2,
    effects: [{ kind: "status", status: "GUARD", duration: 2, value: 0.5, on: "aoe_allies" }],
  },
  "hound-fortify": {
    id: "hound-fortify", name: "BULWARK GUARD",
    desc: "Protect the frontline by reducing incoming damage.",
    slot: "A2", cooldownMax: 3, targetType: "SELF",
    minRange: 0, maxRange: 0, radius: 0,
    effects: [{ kind: "status", status: "GUARD", duration: 2, value: 0.5, on: "self" }],
  },
  "hound-pulse": {
    id: "hound-pulse", name: "PULSE SHOT",
    desc: "Medium-to-long range signal pulse. Weak at close quarters.",
    slot: "A1", cooldownMax: 0, targetType: "ENEMY_SINGLE",
    minRange: 2, maxRange: 4, radius: 0,
    effects: [{ kind: "damage", multiplier: 0.85, on: "hits" }],
  },
  "hound-aim": {
    id: "hound-aim", name: "TARGET LOCK",
    desc: "Precise ranged attack which marks a vulnerable target.",
    slot: "A2", cooldownMax: 3, targetType: "ENEMY_SINGLE",
    minRange: 2, maxRange: 4, radius: 0,
    effects: [{ kind: "damage", multiplier: 1.2, on: "hits" }, { kind: "status", status: "DEF_DOWN", duration: 2, value: 0.2, on: "hits" }],
  },
  "hound-interference": {
    id: "hound-interference", name: "SIGNAL JAM",
    desc: "Jams one squad member and weakens their attack and speed.",
    slot: "A2", cooldownMax: 3, targetType: "ENEMY_SINGLE",
    minRange: 1, maxRange: 3, radius: 0,
    effects: [{ kind: "damage", multiplier: 0.35, on: "hits" },
      { kind: "status", status: "ATK_DOWN", duration: 2, value: 0.25, on: "hits" },
      { kind: "status", status: "SPD_DOWN", duration: 2, value: 0.2, on: "hits" }],
  },
  "hostile-strike": {
    id: "hostile-strike",
    name: "STRIKE",
    desc: "Melee contact.",
    slot: "A1",
    cooldownMax: 0,
    targetType: "ENEMY_SINGLE",
    minRange: 1,
    maxRange: 1,
    radius: 0,
    effects: [{ kind: "damage", multiplier: 1, on: "hits" }],
  },
  "hostile-maul": {
    id: "hostile-maul",
    name: "MAUL",
    desc: "Heavy melee. Lowers ATK for 1 turn.",
    slot: "A2",
    cooldownMax: 3,
    targetType: "ENEMY_SINGLE",
    minRange: 1,
    maxRange: 1,
    radius: 0,
    effects: [
      { kind: "damage", multiplier: 1.3, on: "hits" },
      { kind: "status", status: "ATK_DOWN", duration: 1, value: 0.25, on: "hits" },
    ],
  },
  "leader-strike": {
    id: "leader-strike",
    name: "STRIKE",
    desc: "Heavy melee contact.",
    slot: "A1",
    cooldownMax: 0,
    targetType: "ENEMY_SINGLE",
    minRange: 1,
    maxRange: 1,
    radius: 0,
    effects: [{ kind: "damage", multiplier: 1, on: "hits" }],
  },
  "leader-crush": {
    id: "leader-crush",
    name: "CRUSH",
    desc: "Devastating melee blow.",
    slot: "A2",
    cooldownMax: 3,
    targetType: "ENEMY_SINGLE",
    minRange: 1,
    maxRange: 1,
    radius: 0,
    effects: [{ kind: "damage", multiplier: 1.5, on: "hits" }],
  },
  "leader-intimidate": {
    id: "leader-intimidate",
    name: "INTIMIDATE",
    desc: "Tactical pressure. Lowers target ATK for 2 turns.",
    slot: "A3",
    cooldownMax: 4,
    targetType: "ENEMY_SINGLE",
    minRange: 1,
    maxRange: 2,
    radius: 0,
    effects: [
      { kind: "damage", multiplier: 0.55, on: "hits" },
      { kind: "status", status: "ATK_DOWN", duration: 2, value: 0.3, on: "hits" },
    ],
  },
};

export function getSkill(id: string): SkillDef {
  let s = SKILLS[id];
  const variant = !s && /^(pet-brace|pet-dampen):mastery:PET:(3:A|4:[AB]:veteran)$/.exec(id);
  if (variant) {
    s = structuredClone(SKILLS[variant[1]]);
    s.id = id;
    if (variant[2].split(":")[1] === "A") {
      s.maxRange += 1;
      s.desc += " Mastery / REACHING SNARE: Your A2 reaches 1 cell farther.";
    }
    if (id.endsWith(":veteran")) {
      s.cooldownMax += 1;
      s.desc += " Veteran option: reduced frequency; role-specific utility.";
    }
    SKILLS[id] = s;
  }
  const field = !s && /^([^:]+):mastery:(CNC|SHADOW|PET):4:([AB]):field$/.exec(id);
  if (field) {
    const base=SKILLS[field[1]],kind=field[2] as CareerKind,choice=field[3];
    if(base && base.slot===fieldSkillSlot(kind) && ((kind==="CNC"&&/^u02-(suppress|pressure-disruptor)$/.test(base.id))||(kind==="SHADOW"&&/^u03-mend(-restorer)?$/.test(base.id))||(kind==="PET"&&/^pet-(hamstring|brace|dampen)$/.test(base.id)))) {
      s=structuredClone(base);s.id=id;
      if(kind==="CNC"){s.maxRange+=1;if(choice==="A")s.cooldownMax=Math.max(0,s.cooldownMax-1);else for(const e of s.effects)if(e.kind==="status"&&e.duration)e.duration+=1;}
      if(kind==="SHADOW"&&choice==="A")s.cooldownMax=Math.max(0,s.cooldownMax-1);
      if(kind==="PET"&&choice==="A")s.maxRange+=1;
      applyFieldMasterySkill(s,kind);SKILLS[id]=s;
    }
  }
  const close=!s&&/^(u02-suppress|u02-pressure-disruptor):mastery:CNC:4:([AB]):close-watch-v1$/.exec(id);
  if(close){
    s=structuredClone(SKILLS[close[1]]);s.id=id;s.maxRange+=1;
    if(close[2]==="A")s.cooldownMax=Math.max(0,s.cooldownMax-1);
    else for(const e of s.effects)if(e.kind==="status"&&e.duration)e.duration+=1;
    applyCloseWatchSkill(s);SKILLS[id]=s;
  }
  const remote=!s&&/^(u03-pack|u03-pack-warden):mastery:SHADOW:4:([AB]):remote-shelter-v1$/.exec(id);
  if(remote){
    s=structuredClone(SKILLS[remote[1]]);s.id=id;s.radius+=1;
    if(remote[2]==="B"){s.effects=s.effects.filter(e=>e.kind!=="heal");s.ignoreDisruption=true;}
    applyRemoteShelterSkill(s);SKILLS[id]=s;
  }
  const pet=!s&&/^(pet-brace|pet-hamstring|pet-dampen):mastery:PET:4:([AB]):(pack-brace-v1|scatter-snare-v1|fracture-v1)$/.exec(id);
  if(pet){
    const role=pet[1]==="pet-brace"&&pet[3]==="pack-brace-v1"?"feral":pet[1]==="pet-hamstring"&&pet[3]==="scatter-snare-v1"?"trickster":pet[1]==="pet-dampen"&&pet[3]==="fracture-v1"?"mystic":undefined;
    if(role){s=structuredClone(SKILLS[pet[1]]);s.id=id;if(pet[2]==="A")s.maxRange+=1;applyPetFrameworkSkill(s,role);SKILLS[id]=s;}
  }
  if(!s&&id==="alpha-howl:mastery:ALPHA:directed-signal-v1"){s=applyDirectedSignalSkill(structuredClone(SKILLS["alpha-howl"]));SKILLS[id]=s;}
  if (!s) throw new Error(`Unknown skill ${id}`);
  return s;
}
