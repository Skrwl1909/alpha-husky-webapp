import type { SkillDef } from "../combat/types";
import { OBJECTIVE_FAMILIES } from "./veteran";
export type CareerKind = "CNC" | "SHADOW" | "PET";
export const FRAMEWORK_PROOFS = ["timed:field-relay-recovery","timed:field-isolated-hold","protected:field-relay-recovery","protected:field-relay-intercept","protected:field-relay-hold","protected:field-isolated-hold"] as const;
export interface FrameworkRecord {version:1;proofs:string[];selected:"close-watch-v1"|"remote-shelter-v1"|"directed-signal-v1"|"pack-brace-v1"|"scatter-snare-v1"|"fracture-v1"|null;runIds?:Record<string,string>}
export interface FrameworkDelta {earned:string;proofs:string[];unlocked:boolean;distinction:"EXPERT"|"MASTER"|null}
export const frameworkUnlocked=(v:FrameworkRecord|undefined)=>Boolean(v?.proofs.some(a=>v.proofs.some(b=>a.split(":")[0]!==b.split(":")[0]&&a.split(":")[1]!==b.split(":")[1])));
export const frameworkDistinction=(v:FrameworkRecord|undefined)=>{if(!frameworkUnlocked(v))return null;const p=v?.proofs??[];const n=new Set(p.map(x=>OBJECTIVE_FAMILIES[x.split(":")[1]])).size;return p.length>=6&&n>=3?"MASTER":p.length>=4&&n>=2?"EXPERT":null;};
export function parseFramework(raw:unknown):FrameworkRecord|undefined{
 if(!raw||typeof raw!=="object")return;
 const v=raw as FrameworkRecord;
 if(v.version!==1||!Array.isArray(v.proofs)||v.proofs.length>6||!v.proofs.every(p=>(FRAMEWORK_PROOFS as readonly string[]).includes(p))||new Set(v.proofs).size!==v.proofs.length||![null,"close-watch-v1","remote-shelter-v1","directed-signal-v1","pack-brace-v1","scatter-snare-v1","fracture-v1"].includes(v.selected))return;
 if(v.selected&&!frameworkUnlocked(v))return;
 if(v.runIds!==undefined&&(!v.runIds||typeof v.runIds!=="object"||Array.isArray(v.runIds)||Object.entries(v.runIds).some(([p,id])=>!v.proofs.includes(p)||typeof id!=="string"||!/^field_(?:verified_v1_|recover_v1_)?[0-9a-f]{32}$/.test(id))))return;
 return {...v,proofs:[...v.proofs]};
}
export function applyCloseWatchSkill(s:SkillDef){
 s.maxRange=1;s.minRange=1;s.radius=0;s.targetType="ENEMY_SINGLE";s.cooldownMax+=1;
 s.effects=s.effects.filter(e=>e.kind!=="damage");
 s.effects.push({kind:"status",status:"GUARD",duration:2,value:.25,on:"self"});
 s.desc+=" Close Watch: adjacent threat only, no direct damage, own 25% Guard for two personal turns, +1 cooldown.";
 return s;
}
export function applyRemoteShelterSkill(s:SkillDef) {
 s.targetType="ALLY_SINGLE";s.minRange=1;s.maxRange=4;s.radius=0;s.cooldownMax+=1;
 s.effects=s.effects.map(e=>e.on==="aoe_allies"?{...e,on:"primary"}:e);
 s.desc+=" Remote Shelter: protects one ally up to 4 cells away, loses group coverage, +1 cooldown.";
 return s;
}
export const PET_FRAMEWORK_OPTIONS={feral:"pack-brace-v1",trickster:"scatter-snare-v1",mystic:"fracture-v1"} as const;
export type PetFrameworkRole=keyof typeof PET_FRAMEWORK_OPTIONS;
export function parsePetFramework(raw:unknown):Partial<Record<PetFrameworkRole,FrameworkRecord>>|undefined{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return;
 const values:Partial<Record<PetFrameworkRole,FrameworkRecord>>={};
 for(const role of Object.keys(PET_FRAMEWORK_OPTIONS) as PetFrameworkRole[]){
  const record=parseFramework((raw as Record<string,unknown>)[role]);
  if(record&&[null,PET_FRAMEWORK_OPTIONS[role]].includes(record.selected))values[role]=record;
 }
 return values;
}
export function applyPetFrameworkSkill(skill:SkillDef,role:PetFrameworkRole){
 skill.effects=skill.effects.filter(e=>e.kind!=="damage");
 if(role==="feral"){
   skill.targetType="ALLY_SINGLE";skill.minRange=1;skill.maxRange=1;skill.radius=0;
   skill.effects=skill.effects.map(e=>({...e,on:"primary"}));
   skill.desc="PACK BRACE · Guard one adjacent ally instead of yourself. No bite damage.";
 }else if(role==="trickster"){
   skill.targetType="AREA_RADIUS";skill.minRange=1;skill.maxRange=1;skill.radius=1;skill.cooldownMax+=1;
   skill.effects=skill.effects.map(e=>({...e,duration:1}));
   skill.desc="SCATTER SNARE · Slow enemies around an adjacent target for one turn. No bite damage, +1 cooldown.";
 }else{
   skill.effects=skill.effects.map(e=>({...e,status:"DEF_DOWN",value:.15,duration:2}));
   skill.desc="FRACTURE · Lower enemy defense by 15% for two turns. No bite damage or attack weakening.";
 }
 return skill;
}
export interface FieldMastery { version:1; rotations:number; missionIds:string[]; lastCycle:number|null; enabled:boolean; framework?:FrameworkRecord;petFramework?:Partial<Record<PetFrameworkRole,FrameworkRecord>> }
export interface FieldMasteryDelta { before:number; after:number; missionIds:string[]; reason:string; unlocked:boolean; fieldMaster:boolean; recognition:number[]; framework?:FrameworkDelta;petFramework?:FrameworkDelta&{role:PetFrameworkRole} }
const HOME_FAMILIES: Record<CareerKind,string[]> = { CNC:["RECOVER","INTERCEPT"], SHADOW:["HOLD","SURVIVE"], PET:["RECOVER","INTERCEPT"] };
export const FIELD_RECOGNITION = [24,72,144,288] as const;
export function parseFieldMastery(raw:unknown): FieldMastery|undefined {
 if (!raw || typeof raw!=="object") return;
 const v=raw as FieldMastery;
 if (v.version!==1 || !Number.isSafeInteger(v.rotations) || v.rotations<0 || !Array.isArray(v.missionIds) || !v.missionIds.every(m=>Object.hasOwn(OBJECTIVE_FAMILIES,m)) || (v.lastCycle!==null&&!Number.isSafeInteger(v.lastCycle)) || typeof v.enabled!=="boolean") return;
 return {...v,missionIds:[...new Set(v.missionIds)],...(v.framework?{framework:parseFramework(v.framework)}:{}),...(v.petFramework?{petFramework:parsePetFramework(v.petFramework)}:{})};
}
export function crossFamilies(value:FieldMastery|undefined, kind:CareerKind) {
 return new Set((value?.missionIds||[]).map(m=>OBJECTIVE_FAMILIES[m]).filter(f=>!HOME_FAMILIES[kind].includes(f)));
}
export const fieldMasteryUnlocked=(value:FieldMastery|undefined, kind:CareerKind)=>crossFamilies(value,kind).size===2;
export const FIELD_OPTIONS = {
 CNC:{name:"LONG WATCH",copy:"PRESSURE reaches 1 cell farther, loses direct damage and recharges 1 turn slower. Control threats without moving closer."},
 SHADOW:{name:"FIELD TRIAGE",copy:"MEND reaches 2 cells farther (RESTORER radius +1) but recharges 1 turn slower. Rescue allies from a wider position."},
 PET:{name:"TENACIOUS",copy:"Second ability's status lasts 1 extra personal turn, with no direct damage and 1 extra cooldown turn. Works with Hamstring, Brace or Dampen."},
} as const;
export function fieldSkillSlot(kind:CareerKind) { return kind==="CNC"?"A3":"A2"; }
/** A field option replaces the Veteran option; Foundation A/B remains. */
export function applyFieldMasterySkill(skill: SkillDef, kind:CareerKind) {
 skill.cooldownMax += 1;
 if(kind==="CNC"){skill.maxRange+=1;skill.effects=skill.effects.filter(e=>e.kind!=="damage");}
 else if(kind==="SHADOW"){if(skill.targetType==="ALLY_AOE")skill.radius+=1;else skill.maxRange+=2;}
 else {skill.effects=skill.effects.filter(e=>e.kind!=="damage");for(const e of skill.effects)if(e.kind==="status"&&e.duration)e.duration+=1;}
 skill.desc += ` Field Mastery / ${FIELD_OPTIONS[kind].name}: ${FIELD_OPTIONS[kind].copy}`;
 return skill;
}

export interface FieldMasteryOpportunity {version:1;cycleId:number;missionIds:string[];recommendedMissionId:string;reason:"CROSS_TRAINING"|"NEW_MISSION"|"SERVICE_RECORD"}
export function parseFieldMasteryOpportunity(raw:unknown,cycleId:number|undefined):FieldMasteryOpportunity|undefined {
 if(!raw||typeof raw!=="object")return;
 const v=raw as FieldMasteryOpportunity;
 if(v.version!==1||v.cycleId!==cycleId||!Array.isArray(v.missionIds)||!v.missionIds.every(m=>Object.hasOwn(OBJECTIVE_FAMILIES,m))||!v.missionIds.includes(v.recommendedMissionId)||!["CROSS_TRAINING","NEW_MISSION","SERVICE_RECORD"].includes(v.reason))return;
 return {...v,missionIds:[...v.missionIds]};
}

export function applyDirectedSignalSkill(s:SkillDef){
 s.id="alpha-howl:mastery:ALPHA:directed-signal-v1";s.targetType="ALLY_SINGLE";s.minRange=1;s.maxRange=4;s.radius=0;
 s.effects=s.effects.map(e=>e.on==="aoe_allies"?{...e,on:"primary"}:e);
 s.desc="DIRECTED SIGNAL: command a single other ally up to 4 cells away. Lose group and caster coverage; retain earned caster-only effects.";
 return s;
}
