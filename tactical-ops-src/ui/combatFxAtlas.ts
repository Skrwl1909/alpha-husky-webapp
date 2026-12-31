import { canonicalGrowthSkillId } from "../data/playerGrowth";
import { GRID_COLS, GRID_ROWS, type BattleEvent, type Cell, type CombatUnit } from "../combat/types";
import { unitSkills } from "../combat/skills";
import { confirmedSkillCue, withSkillCueFootprint, type SkillCue } from "./confirmedSkillCue";
export const FX_ROOT = "/images/tactical_ops/combat_fx/v1/";
export const LIVING_FX_ROOT = "/images/tactical_ops/combat_fx/living-v1/";
const PREMIUM_LIVING_SHEETS = new Set(["alpha_strike","alpha_rend","cnc_pressure","shadow_mend","shadow_pack_def_only","pet_bite"]);
export const premiumLivingAtlas = (name:string) => PREMIUM_LIVING_SHEETS.has(name);
export const directionalLivingAtlas = (name:string) => ["alpha_strike","alpha_rend","cnc_pressure","pet_bite"].includes(name);
/** Only confirmed roster capabilities are warmed, never the full art pack. */
export function livingAtlasRoster(units: readonly CombatUnit[]) {
 const living=units.filter(u=>u.team==="ally"&&!u.defeated&&u.hp>0);
 return [
  ...(living.some(u=>u.role==="alpha")?["alpha_strike","alpha_rend"]:[]),
  ...(living.some(u=>u.defId==="ally-02")?["cnc_pressure"]:[]),
  ...(living.some(u=>u.defId==="ally-03")?["shadow_mend","shadow_pack_def_only"]:[]),
  ...(living.some(u=>u.role==="companion")?["pet_bite"]:[]),
 ].join(",");
}
export function mayLoadLivingAtlas() {
 return !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !document.querySelector("html.ah-perf-lite,body.ah-perf-lite");
}
const warmLivingPaths=new Set<string>();
export function queueLivingAtlasWarm(roster:string) {
 if(!roster||!mayLoadLivingAtlas())return;
 const work=()=>{
  if(document.visibilityState==="hidden"||!mayLoadLivingAtlas())return;
  for(const name of roster.split(",")){
   if(!PREMIUM_LIVING_SHEETS.has(name)||warmLivingPaths.has(name))continue;
   const image=new Image();
   image.decoding="async";image.fetchPriority="low";
   warmLivingPaths.add(name);
   image.onerror=()=>warmLivingPaths.delete(name);
   image.src=LIVING_FX_ROOT+name+".webp";
   // Decode at idle; only the small URL set is retained, never active image nodes.
   void image.decode?.().catch(()=>warmLivingPaths.delete(name));
  }
 };
 if(typeof window.requestIdleCallback==="function"){
  const handle=window.requestIdleCallback(work,{timeout:650});
  return ()=>window.cancelIdleCallback(handle);
 }
 const handle=window.setTimeout(work,450);
 return ()=>window.clearTimeout(handle);
}

const DURATIONS: Record<string, number> = {
 alpha_strike:540,alpha_rend:680,alpha_howl:820,alpha_guard:640,
 cnc_thrust:500,cnc_lunge:580,cnc_pressure:720,cnc_interrupt:760,
 shadow_sweep:520,shadow_mend:760,shadow_pack_heal_def:820,shadow_pack_def_only:820,shadow_pack_guard:820,
 pet_bite:500,pet_hamstring:740,pet_pathfinder:660,objective_recover:880,
};
export type CombatFxName = keyof typeof DURATIONS;
export const COMBAT_FX_VISUAL_CLASSES: Readonly<Record<string,string>> = {
    "alpha_strike": "fx-alpha fx-hit fx-strike",
    "alpha_rend": "fx-alpha fx-hit fx-rend",
    "alpha_howl": "fx-alpha fx-howl",
    "alpha_guard": "fx-alpha fx-guard",
    "cnc_thrust": "fx-cnc fx-hit fx-thrust",
    "cnc_lunge": "fx-cnc fx-hit fx-lunge",
    "cnc_pressure": "fx-cnc fx-control",
    "cnc_interrupt": "fx-cnc fx-interrupt",
    "shadow_sweep": "fx-shadow fx-hit fx-sweep",
    "shadow_mend": "fx-shadow fx-mend",
    "shadow_pack_heal_def": "fx-shadow fx-pack",
    "shadow_pack_def_only": "fx-shadow fx-pack",
    "shadow_pack_guard": "fx-shadow fx-pack",
    "pet_bite": "fx-pet fx-hit fx-bite",
    "pet_hamstring": "fx-pet fx-hit fx-hamstring",
    "pet_pathfinder": "fx-pet fx-pathfinder",
    "objective_recover": "fx-objective fx-recover"
};

/** Rendering identity only. Never schedules a combat effect or changes its gameplay outcome. */
export function combatFxVisualClasses(name: string): string { return COMBAT_FX_VISUAL_CLASSES[name] ?? ""; }

/** Only real contact actions travel; support never teleports across the field. */
export function combatFxTravelKind(name:string): "dash"|"beam"|"none" {
  if (["alpha_strike","alpha_rend","shadow_sweep","pet_bite","pet_hamstring"].includes(name))return "dash";
  if (["cnc_thrust","cnc_lunge","cnc_pressure","cnc_interrupt"].includes(name))return "beam";
  return "none";
}
/** Contact timing is presentation-only and derived from existing atlas duration.
 * Support, healing and objectives remain immediate; only physical travel is delayed. */
export function combatFxContactMs(effects: readonly CombatFx[]): number {
  const traveling=effects.find(e=>combatFxTravelKind(e.name)!=="none");
  if(!traveling)return 0;
  return Math.max(80,Math.round(traveling.durationMs*(combatFxTravelKind(traveling.name)==="beam"?.46:.37)));
}
export type TrainingCueKind = "sweep"|"snare"|"frostlock"|"sanctuary"|"cascade"|"dominance"|"piercing"|"spirit-link"|"guardian-ready"|"guardian-hit";
export interface TrainingCue { kind:TrainingCueKind; targets:readonly string[]; footprint?:{aim:Cell;cells:readonly Cell[]}; }
const TRAINING_CUES:Readonly<Record<string,{kind:TrainingCueKind;atlas:string;event:string}>>={
 "alpha-frostfang-sweep-training-v1":{kind:"sweep",atlas:"alpha_rend",event:"damage"},
 "alpha-frostfang-sweep-v1":{kind:"sweep",atlas:"alpha_rend",event:"damage"},
 "alpha-snare-rend-training-v1":{kind:"snare",atlas:"alpha_rend",event:"SPD DOWN"},
 "alpha-snare-rend-v1":{kind:"snare",atlas:"alpha_rend",event:"SPD DOWN"},
 "cnc-frostlock-training-v1":{kind:"frostlock",atlas:"cnc_pressure",event:"SPD DOWN"},
 "cnc-frostlock-v1":{kind:"frostlock",atlas:"cnc_pressure",event:"SPD DOWN"},
 "shadow-sanctuary-pulse-training-v1":{kind:"sanctuary",atlas:"shadow_pack_guard",event:"GUARD"},
 "shadow-sanctuary-pulse-v1":{kind:"sanctuary",atlas:"shadow_pack_guard",event:"GUARD"},
 "pet-fracture-cascade-training-v1":{kind:"cascade",atlas:"cnc_pressure",event:"DEF DOWN"},
 "pet-fracture-cascade-v1":{kind:"cascade",atlas:"cnc_pressure",event:"DEF DOWN"},
 "alpha-dominance-v1":{kind:"dominance",atlas:"alpha_howl",event:"ATK DOWN"},
 "alpha-dominance-training-v1":{kind:"dominance",atlas:"alpha_howl",event:"ATK DOWN"},
 "cnc-piercing-advance-v1":{kind:"piercing",atlas:"cnc_lunge",event:"damage"},
 "cnc-piercing-advance-training-v1":{kind:"piercing",atlas:"cnc_lunge",event:"damage"},
 "shadow-spirit-link-v1":{kind:"spirit-link",atlas:"shadow_mend",event:"heal"},
 "shadow-spirit-link-training-v1":{kind:"spirit-link",atlas:"shadow_mend",event:"heal"},
 "pet-pack-guardian-v1":{kind:"guardian-ready",atlas:"shadow_pack_guard",event:"guardian-prepared"},
 "pet-pack-guardian-training-v1":{kind:"guardian-ready",atlas:"shadow_pack_guard",event:"guardian-prepared"}
};
export interface CombatFx { id:number; name:string; targetId?:string; terminal?:{c:number;r:number}; durationMs:number; actorId?:string; confirmedCue?:SkillCue; confirmedCueSibling?:boolean; from?:{c:number;r:number}; trainingCue?:TrainingCue; }
export function fx(name:string,id:number,targetId?:string,terminal?:{c:number;r:number}): CombatFx {
 if (!(name in DURATIONS)) throw Error("Unknown combat FX "+name);
 return {id,name,targetId,terminal,durationMs:DURATIONS[name]};
}
export function spriteEvents(actor:CombatUnit,skillId:string,events:readonly BattleEvent[],id:number,interrupted:boolean,grid?:{cols:number;rows:number}):CombatFx[] {
 const canonical=canonicalGrowthSkillId(skillId);
 const realAmount=(amount:unknown)=>typeof amount==="number"&&Number.isFinite(amount)&&amount>0;
 const status=(label:string)=>events.some(e=>e.type==="status" && (e.text||"").toUpperCase()===label);
 const recipients=(type:string)=>[...new Set(events.filter(e=>e.type===type && e.unitId && ((type!=="damage"&&type!=="heal")||realAmount(e.amount))).map(e=>e.unitId!))];
 const target=recipients("damage")[0]||recipients("status")[0]||recipients("heal")[0];
 const list:CombatFx[]=[];
 const add=(name:string,recipient?:string)=>list.push({ ...fx(name,id+list.length,recipient||actor.id), actorId:actor.id, from:{c:actor.c,r:actor.r} });
 const damage=recipients("damage").length>0, heal=recipients("heal").length>0;
 // New training skills use one existing contact atlas plus a single lightweight
 // SVG for their separately confirmed recipients. Never infer a hit from aim.
 const training = Object.hasOwn(TRAINING_CUES,skillId)?TRAINING_CUES[skillId]:undefined;
 if(training){
   const targets = training.event==="damage" ? recipients("damage") :
     training.event==="heal"?recipients("heal"):
     training.event==="guardian-prepared"?[...new Set(events.filter(e=>e.type==="status"&&e.unitId&&e.guardianReaction==="prepared"&&e.guardianSourceId===actor.id).map(e=>e.unitId!))]:
     [...new Set(events.filter(e=>e.type==="status"&&e.unitId&&(e.text||"").trim().toUpperCase()===training.event).map(e=>e.unitId!))];
   // Snare's physical hit can still be confirmed even if the target is defeated
   // before the slow was applied. The slow marker must not imply a status.
   const physical = training.kind==="snare" ? recipients("damage") : [];
   if(targets.length || physical.length){
     add(training.atlas,targets[0]||physical[0]);
     if(targets.length){
       const footprint=events.find(e=>e.trainingFootprint)?.trainingFootprint;
       const clipped=footprint?.cells.filter(c=>c.c>=0&&c.c<(grid?.cols??GRID_COLS)&&c.r>=0&&c.r<(grid?.rows??GRID_ROWS));
       list[0].trainingCue={kind:training.kind,targets,...(footprint&&clipped?.length?{footprint:{aim:footprint.aim,cells:clipped}}:{})};
     }
   }
   return list;
 }
 switch(canonical){
 case "alpha-strike":if(damage)add("alpha_strike",target);break;
 case "alpha-rend":if(damage)add("alpha_rend",target);break;
 case "alpha-howl":
   if(status("ATK UP")||status("SPD UP"))add("alpha_howl");
   if(status("GUARD")){for(const r of recipients("status").filter(uid=>events.some(e=>e.type==="status"&&e.unitId===uid&&e.kind==="guard")))add("alpha_guard",r);}
   break;
 case "u02-shot":if(damage)add("cnc_thrust",target);break;
 case "u02-burst":if(damage)add("cnc_lunge",target);break;
 case "u02-suppress":
   if(status("ATK DOWN"))add("cnc_pressure",target);
   if(interrupted)add("cnc_interrupt",target);break;
 case "u03-tap":if(damage)add("shadow_sweep",target);break;
 case "u03-mend":if(heal){for(const recipient of recipients("heal"))add("shadow_mend",recipient);}break;
 case "u03-pack":
   if(heal && status("DEF UP"))add("shadow_pack_heal_def");
   else if(status("DEF UP"))add("shadow_pack_def_only");
   if(status("GUARD"))add("shadow_pack_guard");break;
 case "pet-bite":if(damage)add("pet_bite",target);break;
 case "pet-hamstring":if(status("SPD DOWN"))add("pet_hamstring",target);break;
 }
 const cue=confirmedSkillCue(skillId,actor,events,interrupted);
 if(cue&&list.length){
   const lead=list.find(e=>e.name==="cnc_interrupt")??list[0];
   const resolved = actor.skillIds && (cue.kind==="howl"||cue.kind==="pack") ? unitSkills(actor).find(skill=>skill.id===skillId) : undefined;
   const display = resolved?.targetType==="ALLY_AOE" ? withSkillCueFootprint(cue,resolved.radius,grid?.cols??GRID_COLS,grid?.rows??GRID_ROWS) : cue;
   for(const e of list){if(e===lead){e.confirmedCue=display;if(cue.kind==="suppression")e.targetId=cue.targets[0].id;}else e.confirmedCueSibling=true;}
 }
 // One-use Guardian can be consumed during a hostile's cast. Display only
 // its confirmed saving receipt, and never fabricate a second pet cast.
 const protectedIds=[...new Set(events.filter(e=>e.type==="status"&&e.guardianReaction==="consumed"&&e.unitId&&realAmount(e.amount)).map(e=>e.unitId!))];
 if(protectedIds.length){
  list.push({...fx("shadow_pack_guard",id+list.length,protectedIds[0]),trainingCue:{kind:"guardian-hit",targets:protectedIds}});
 }
 return list;
}
/** The Battle renderer owns one impact per exact recipient. Pack protection
 * and healing can coexist in a receipt without being the same unit's effect. */
export function livingImpactAtlases(effect: CombatFx): readonly {name:string;targetId?:string;terminal?:{c:number;r:number}}[] {
 const cue=effect.confirmedCue;
 if(effect.confirmedCueSibling||cue?.kind==="howl")return [];
 if(!cue)return [{name:effect.name,targetId:effect.targetId,terminal:effect.terminal}];
 if(cue.kind==="pack")return cue.targets.map(({id,mark})=>({
   name:mark==="heal-ward"||mark==="heal"?"shadow_mend":"shadow_pack_def_only",
   targetId:id,
 }));
 return cue.targets.map(({id,mark})=>({
   name:cue.kind==="rend"?"alpha_rend":mark==="interrupt"?"cnc_interrupt":"cnc_pressure",targetId:id,
 }));
}
export function pathfinderFx(actor:CombatUnit,moved:CombatUnit,id:number):CombatFx[] {
 if(!actor.defId.startsWith("pet:")||actor.combatMastery?.stage!==3||actor.combatMastery.selected!=="B")return [];
 if(actor.c===moved.c&&actor.r===moved.r)return [];
 // A signature trail appears only if extra movement was actually used.
 const length=Math.abs(actor.c-moved.c)+Math.abs(actor.r-moved.r);
 return length>4?[fx("pet_pathfinder",id,actor.id)]:[];
}
