import {usePermanentSkillProjection} from "./signalAtlas/PermanentSkillControls";
import {PERMANENT_SKILL_VARIANTS,permanentSkill,type PermanentSkillId} from "../data/permanentSkillCatalog";
import {confirmedPermanentAction,permanentProtocol,permanentSelectionAtSlot,type PermanentChoice,type PermanentProjection} from "../data/permanentSkillSpecializations";
import {TREE_EQUIPMENT_BRANCHES,treeEquipmentEnabled,treeEquipmentSelection,treeEquipmentUnlocked,type TreeEquipmentChoice} from "../data/skillTreeEquipment";
import {withTeammateSidegrades} from "../data/shadowSidegrade";
import {withFieldRend} from "../data/fieldContracts";
import type {FieldRend} from "../data/fieldContracts";
import type {KodaSidegrade} from "../data/kodaSidegrade";
import type {SkillSlot} from "../combat/types";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, Crosshair, HeartPulse, LockKeyhole, Medal, RefreshCw, Shield, Swords, Users, Zap } from "lucide-react";
import { useBattleStore } from "../store/battleStore";
import { loadPersonalDefense, personalDefenseEnabled, personalDefenseErrorMessage, type PersonalDefense } from "../host/realtimePersonalLoadout";
import { canSelectLungeDoctrine, canonicalGrowthSkillId, growthHero, WIDE_LUNGE, type LungeDoctrine } from "../data/playerGrowth";
import { masteryDef, masteryRecord } from "../data/packMastery";
import type { SquadGoal } from "./squadDevelopment";
import { unitSkills } from "../combat/skills";
import { inSkillRange,skillGeometryCells } from "../combat/targeting";
import { STATUS_LABEL } from "../combat/effects";
import { unresolvedOperation } from "../host/operationAuthority";
import type { CombatUnit, SkillDef } from "../combat/types";
import type { HeroId } from "../data/playerGrowth";
import { UNIT_DEFS } from "../data/units";
import { PackMasteryPanel } from "./PackMastery";
import { SkillbookPanel } from "./Skillbook";
import { PetSkillAtlas } from "./signalAtlas/PetSkillAtlas";
import { tacticalActionImageForSkill } from "./tacticalActionIcons";
import { CanonicalUnitPortrait } from "./PlayerIdentity";
import { skillEffectView } from "./skillEffectView";
import css from "./canonicalSquadManagement.css?raw";

type View = "loadout"|"skill-tree"|"mastery";
const VIEWS: {id:View;name:string;Icon:typeof Shield}[]=[
  {id:"loadout",name:"LOADOUT",Icon:Swords},{id:"skill-tree",name:"SKILL TREE",Icon:BookOpen},{id:"mastery",name:"MASTERY",Icon:Medal}
];
const titles:Record<string,string>={alpha:"Alpha","ally-02":"CNC","ally-03":"Shadow"};
const roleName:Record<string,string>={alpha:"Pack command","ally-02":"Control / offense","ally-03":"Support / sustain"};
const cardName=(sk:SkillDef)=>({
  "alpha-frostfang-sweep-v1":"Sweep","alpha-snare-rend-v1":"Snare","cnc-frostlock-v1":"Frostlock",
  "shadow-sanctuary-pulse-v1":"Sanctuary","pet-fracture-cascade-v1":"Cascade",
  "alpha-dominance-v1":"Dominance","cnc-piercing-advance-v1":"Piercing","shadow-spirit-link-v1":"Spirit Link","pet-pack-guardian-v1":"Guardian"
 } as Record<string,string>)[sk.id]??sk.name;
const label=(u:CombatUnit)=>u.id==="alpha"?u.name:titles[u.id]??u.name;
const isHero=(id:string):id is HeroId=>id==="alpha"||id==="ally-02"||id==="ally-03";
const role=(u:CombatUnit,petRole?:string|null)=>roleName[u.id]??(petRole?petRole+" companion":"Companion");

// One static SVG, grouped by visual state. Same canonical target resolver and
// legend as V1; avoids laying out and reconciling an element per battlefield tile.
const SkillFootprint=memo(function SkillFootprint({skill}:{skill:SkillDef}) {
 const aimed=skill.targetType==="AREA_RADIUS"||skill.targetType==="ENEMY_SINGLE"||skill.targetType==="ALLY_SINGLE";
 const zone=skill.geometry?.shape==="cone"||skill.geometry?.shape==="line"||skill.geometry?.shape==="radius"||skill.targetType==="AREA_RADIUS"||skill.targetType==="ENEMY_AOE"||skill.targetType==="ALLY_AOE";
 const support=skill.targetType==="ALLY_SINGLE"||skill.targetType==="ALLY_AOE"||skill.targetType==="SELF";
 const span=Math.max(2,skill.maxRange+(skill.targetType==="AREA_RADIUS"||skill.geometry?.shape==="radius"?skill.radius:0),skill.radius,(skill.geometry?.shape==="cone"||skill.geometry?.shape==="line")?skill.geometry.length:0);
 const side=span*2+1, extent=side*10;
 const caster={c:0,r:0} as CombatUnit, target={c:aimed?skill.maxRange:0,r:0};
 const footprint=new Set(skillGeometryCells(caster,skill,target).map(q=>q.c+":"+q.r));
 const paths={neutral:[],reach:[],hit:[],support:[],origin:[]} as Record<string,string[]>;
 for(let i=0;i<side*side;i++){
  const q={c:i%side-span,r:Math.floor(i/side)-span};
  const origin=q.c===0&&q.r===0, aim=aimed&&q.c===target.c&&q.r===target.r;
  const reach=aimed&&inSkillRange(caster,q,skill);
  const hit=footprint.has(q.c+":"+q.r);
  const state=origin?"origin":hit?(support?"support":"hit"):reach?"reach":"neutral";
  paths[state].push(`M${(q.c+span)*10+.5} ${(q.r+span)*10+.5}h9v9h-9z`);
 }
 const view=skillEffectView(skill), cx=span*10+5, cy=span*10+5, ax=(span+target.c)*10+5;
 const colors:Record<string,[string,string]>={neutral:["#172b37","#203f4c"],reach:["#235574","#4c91b0"],hit:["#bf9e66","#f0ca83"],support:["#79b9ad","#9fdec5"],origin:["#c9e3ed","#e6f8fb"]};
 return <div className="ssm-footprint" aria-label={view.geometry+". Illustrative target at maximum activation range."}>
  <svg className="ssm-tile-grid" viewBox={`0 0 ${extent} ${extent}`} aria-hidden="true" focusable="false">
   {Object.entries(paths).filter(([,d])=>d.length).map(([state,d])=><path key={state} data-footprint-state={state} d={d.join("")} fill={colors[state][0]} stroke={colors[state][1]} strokeWidth="0.55"/>)}
   <path d={`M${cx} ${cy-2}l2 2-2 2-2-2z`} fill="#245769"/>
   {aimed&&<><rect x={ax-4.5} y={cy-4.5} width="9" height="9" fill="none" stroke="#f7ead4" strokeWidth="0.75"/><path d={`M${ax} ${cy-2}l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z`} fill="#122c36"/></>}
  </svg>
  <div className="ssm-key" aria-hidden="true"><span><i className="ssm-key-origin"/>You</span>{aimed&&<span><i className="ssm-key-reach"/>Aim range</span>}<span><i className={support?"ssm-key-support":"ssm-key-hit"}/>{zone?"Effect area":skill.targetType==="SELF"?"Self":"Example target"}</span></div>
  {aimed&&<small className="ssm-map-note">{skill.geometry?.shape==="chain"?"Anchor shown; hops depend on nearby valid units.":"Target shown at max reach."}</small>}
 </div>;
});
// The equipped SkillDef is resolved with saved growth/sidegrade/mastery. Its
// static desc may still quote the ORIGINAL range, cooldown and duration.
// Render the actual values instead of guessing from the authored sentence.
const targetCopy:Record<SkillDef["targetType"],string>={
 SELF:"Yourself", ENEMY_SINGLE:"One enemy", ALLY_SINGLE:"One ally",
 ALLY_AOE:"Allies around you", ENEMY_AOE:"Enemies around you", AREA_RADIUS:"Enemies near target",
};
const percent=(v:number)=>Math.round(v*100)+"%";
const timeCopy=(n:number,seconds:number=n)=>n===0&&seconds===0?"None":n+"T / "+seconds+"s";
function skillReachCopy(skill:SkillDef){
 if(skill.targetType==="SELF")return "Self";
 if(skill.targetType==="ENEMY_AOE"||skill.targetType==="ALLY_AOE")return skill.radius+"-cell radius";
 const range=skill.minRange===skill.maxRange?String(skill.maxRange):skill.minRange+"–"+skill.maxRange;
 const cells=range==="1"?" cell":" cells";
 return range+cells+(skill.targetType==="AREA_RADIUS"?" + "+skill.radius+"-cell radius":"");
}
function effectRows(skill:SkillDef,unit:CombatUnit){
 const rows=skill.effects.map(e=>{
  const recipient=e.on==="self"?"Self":e.on==="aoe_allies"?"Allies in area":e.on==="aoe_enemies"?"Enemies in area":e.on==="primary"?"Selected target":skill.targetType==="SELF"?"Self":skill.targetType.endsWith("AOE")||skill.targetType==="AREA_RADIUS"?"Each valid target":"Selected target";
  const conditions=[e.condition==="stationary"?"Before moving":e.condition==="moved"?"After moving":null,e.requiresStatus?"Target has "+STATUS_LABEL[e.requiresStatus]:null,e.maxHpRatio!==undefined?"At ≤"+percent(e.maxHpRatio)+" HP":null].filter(Boolean);
  if(e.kind==="damage")return {title:"Damage",value:skill.geometry?.shape==="line"?skill.geometry.scales.map(v=>percent(v*(e.multiplier??1))).join(" / ")+" ATK":percent(e.multiplier??1)+" ATK",detail:[recipient,...conditions].join(" · "),kind:"damage"};
  if(e.kind==="heal"){
   const base=e.base??0,scale=e.scale??0;
   const value=[base?base+" HP":null,scale?percent(scale)+" ATK":null].filter(Boolean).join(" + ")||"0 HP";
   return {title:"Healing",value,detail:[recipient,"Up to missing HP",skill.geometry?.shape==="chain"?skill.geometry.scales.map(percent).join(" / ")+" per hop":"",...conditions].filter(Boolean).join(" · "),kind:"heal"};
  }
  const duration=e.duration??1,val=e.value??0;
  const names:Record<string,string>={ATK_UP:"Attack up",ATK_DOWN:"Attack down",DEF_UP:"Defense up",DEF_DOWN:"Defense down",SPD_UP:"Speed up",SPD_DOWN:"Slow",GUARD:"Guard",PACK_GUARDIAN:"One-use protection",BLEED:"Bleed"};
  const magnitude=e.status==="PACK_GUARDIAN"?percent(val)+" less damage · next hit":e.status==="BLEED"?Math.max(1,Math.round(val))+" HP / tick":e.status==="GUARD"?percent((unit.growth?.rulesVersion??1)>=2?Math.min(.5,Math.max(0,val)):.5)+" less damage":(e.status?.endsWith("_DOWN")?"−":"+")+percent(val);
  return {title:names[e.status??""]??"Status",value:magnitude,detail:[recipient,timeCopy(duration,Math.round(duration*(skill.realtime?.durationScale??1)*10)/10),...conditions].join(" · "),kind:"status"};
 });
 const skillId=canonicalGrowthSkillId(skill.id);
 if(unit.defId==="alpha"&&skillId==="alpha-strike"&&unit.growth?.bloodScent==="blood-scent-v1")rows.push({title:"Blood Scent",value:"REND cooldown −1",detail:"Once per fight · hit a bleeding enemy while REND cools down",kind:"status"});
 if(unit.defId==="alpha"&&skillId==="alpha-howl"&&unit.growth?.packLink==="pack-link-v1")rows.push({title:"Pack Link",value:"25% Guard",detail:"Once per fight · allies hit within 1 cell · 1 turn / 1s",kind:"status"});
 return rows;
}
// Missing canonical artwork: show a truthful semantic icon rather than
// borrowing unrelated art from another ability.
function SkillFallbackIcon({skill,size}:{skill:SkillDef;size:number}){
 const Icon=skill.effects.some(e=>e.status==="GUARD"||e.status==="PACK_GUARDIAN"||e.status==="DEF_UP")?Shield:
  skill.effects.some(e=>e.kind==="heal")?HeartPulse:
  skill.effects.some(e=>e.kind==="status"&&e.status?.endsWith("_DOWN"))?Zap:Crosshair;
 return <Icon size={size} aria-hidden="true"/>;
}
function SkillVariantBadge({skill}:{skill:SkillDef}){
 if(!permanentSkill(skill.id))return null;
 const Icon=skill.geometry?.shape==="cone"?Swords:skill.effects.some(e=>e.kind==="heal")?HeartPulse:skill.geometry?.shape==="chain"?Crosshair:skill.effects.some(e=>e.status==="GUARD"||e.status==="PACK_GUARDIAN")?Shield:Zap;
 return <span className="ssm-variant-badge" aria-hidden="true"><Icon size={12}/></span>;
}
const SkillDetails=memo(function SkillDetails({skill,unit}:{skill:SkillDef;unit:CombatUnit}){
 const picture=tacticalActionImageForSkill(skill.id);
 const area=!!skill.geometry||["AREA_RADIUS","ALLY_AOE","ENEMY_AOE"].includes(skill.targetType);
 const effects=effectRows(skill,unit);
 const hasDamage=skill.effects.some(e=>e.kind==="damage");
 const hasControl=skill.effects.some(e=>e.kind==="status"&&e.status?.endsWith("_DOWN"));
 const hasBuff=skill.effects.some(e=>e.kind==="status"&&(e.status?.endsWith("_UP")||e.status==="GUARD"||e.status==="PACK_GUARDIAN"));
 const supportive=skill.effects.some(e=>e.kind==="heal")||["SELF","ALLY_SINGLE","ALLY_AOE"].includes(skill.targetType);
 const roleText=supportive?"Support":hasControl&&hasDamage?"Damage & control":hasControl?"Control":hasBuff&&hasDamage?"Damage & buff":hasDamage?"Damage":hasBuff?"Support":"Utility";
 // Turn duration is the actual saved cooldown; RT uses one simulated second
 // per personal turn. Action intervals and scenario modifiers still apply.
 const unitRank=unit.growth?.ranks[canonicalGrowthSkillId(skill.id)]??0;
 return <section className="ssm-skill-detail" aria-label={skill.name+" geometry"}>
  <div className="ssm-skill-detail-head">{picture?<img src={picture} alt="" loading="lazy" onError={e=>{e.currentTarget.hidden=true}}/>:<SkillFallbackIcon skill={skill} size={28}/>}<div><h4>{skill.name}</h4><span>{skill.slot} · {roleText}{unitRank?" · Rank "+unitRank:""}</span></div><span className="ssm-pill">{area?"MULTI-TARGET":skill.targetType==="SELF"?"SELF":"SINGLE"}</span></div>
  <div className="ssm-skill-facts" aria-label="Resolved ability values">
   <div><small>Targets</small><strong data-ssm-fact="target">{skill.geometry?.shape==="line"?"Enemies in line":skill.geometry?.shape==="chain"?(skill.targetType==="ALLY_SINGLE"?"Wounded allies":"Chained enemies"):targetCopy[skill.targetType]}</strong></div>
   <div><small>{skill.targetType.endsWith("AOE")?"Area":"Reach"}</small><strong data-ssm-fact="reach">{skillReachCopy(skill)}</strong></div>
   <div><small>Cooldown</small><strong data-ssm-fact="cooldown">{timeCopy(skill.cooldownMax,skill.realtime?.cooldown??skill.cooldownMax)}</strong></div>
  </div>
  <div className="ssm-skill-detail-body">
   <SkillFootprint skill={skill}/>
   <div className="ssm-effect-list" aria-label="Resolved ability effects">{effects.map((e,i)=><div key={i} data-ssm-effect={e.kind}><small>{e.title}</small><strong>{e.value}</strong><span>{e.detail}</span></div>)}</div>
  </div>
  <p className="ssm-skill-note">{hasDamage?"Damage scales before enemy defense. ":""}Turns = Tactical Ops; seconds = Squad Defense.{skill.ignoreDisruption?" Ignores support disruption.":""}</p>
 </section>;
});
/** Independently reversible; existing app/accepted combat rules never depend on
 * this presentation flag. Native selector receipts remain the only writes. */
export function canonicalSquadManagerEnabled():boolean{
 return typeof window!=="undefined"&&(window as Window&{__AH_CANONICAL_SQUAD_MANAGER_V1__?:boolean}).__AH_CANONICAL_SQUAD_MANAGER_V1__!==false;
}
type Store=ReturnType<typeof useBattleStore.getState>;
type ReadSnapshot={roster:PersonalDefense;session:unknown};
const sessionIdentity=()=>typeof window==="undefined"?null:(window as Window&{__ahAlphaAccountSession?:unknown}).__ahAlphaAccountSession??null;
function activeRun(s:Store){
 return !!s.progression?.squadDefenseActiveV1||!!s.progression?.activeRunId||!!unresolvedOperation(s.progression)||!!s.squadDefense||!!s.siegePractice||!!s.lastHowl||!!s.replayRun;
}
function pending(s:Store){
 return s.busy||s.progressionCommitPending||s.kodaSavePending||s.shadowSavePending||s.fieldRendSavePending;
}
function readable(s:Store){
 return canonicalSquadManagerEnabled()&&personalDefenseEnabled()&&s.foundationCompleted&&!!s.progression?.personalSquadDefenseV1&&
   s.progressionStatus==="ready"&&!s.progressionError&&!pending(s)&&!activeRun(s)&&["war-table","brief"].includes(s.screen);
}
function writable(s:Store,snapshot:ReadSnapshot|null){
 return readable(s)&&!!snapshot&&snapshot.session===sessionIdentity()&&snapshot.roster.accountRevision===s.progression?.revision;
}
function lungePreview(unit:CombatUnit,choice:LungeDoctrine){
 if(!unit.growth)return undefined;
 const growth={...unit.growth};
 if(choice===WIDE_LUNGE)growth.lungeDoctrine=WIDE_LUNGE;else delete growth.lungeDoctrine;
 return unitSkills({...unit,growth}).find(skill=>skill.slot==="A2");
}
type Choice={kind:"lunge";id:LungeDoctrine;title:string;reason:string;skill?:SkillDef;selected:boolean;unlocked:boolean}|{kind:"mastery";id:"A"|"B";title:string;reason:string;selected:boolean;unlocked:boolean};
function nativeChoices(unit:CombatUnit,s:Store):Choice[]{
 const p=s.progression;
 const out:Choice[]=[];
 if(unit.id==="ally-02"){
  const hero=growthHero(p?.playerGrowth,"ally-02");
  const proof=canSelectLungeDoctrine(hero);
  const synchronized=canSelectLungeDoctrine(unit.growth)&&(unit.growth?.rulesVersion??0)>=2&&(hero?.lungeDoctrine??"heavy")===(unit.growth?.lungeDoctrine??"heavy");
  const eligible=p?.lungeDoctrineAvailable===true&&proof&&synchronized;
  for(const choice of ["heavy",WIDE_LUNGE] as const){
   const selected=(unit.growth?.lungeDoctrine??"heavy")===choice;
   const skill=lungePreview(unit,choice);
   out.push({kind:"lunge",id:choice,title:choice==="heavy"?"HEAVY LUNGE":"WIDE LUNGE",selected,unlocked:eligible,
    skill,reason:!p?.lungeDoctrineAvailable?"Unavailable for this account.":!proof?"Requires Pursuer discipline and Lunge rank I.":!synchronized?"Current build not confirmed. Refresh to retry.":choice==="heavy"?"Focused attack against one target.":"Area attack. Trades focused damage for coverage."});
  }
 }
 const def=masteryDef(unit.id);
 if(def&&unit.id==="ally-02"){
  const m=masteryRecord(p?.packMastery,unit.id),current=unit.combatMastery;
  for(const id of ["A","B"] as const){
   const selected=current?.selected===id;
   const unlocked=m.stage>=3&&m.unlockedOptions.includes(id)&&!!current&&current.stage===m.stage&&current.selected===m.selected;
   const option=def.options[id];
   out.push({kind:"mastery",id,title:option.name,selected,unlocked,reason:(!unlocked?(m.stage<3?"Requires Foundation Mastery 8/8. ":"Current build or unlock not confirmed. Refresh to retry. "):"")+option.copy});
  }
 }
 return out;
}
function ChoiceCard({choice,unit,disabled,onChoose}:{choice:Choice;unit:CombatUnit;disabled:boolean;onChoose:()=>void}){
 const geometry=choice.kind==="lunge"&&choice.skill?skillEffectView(choice.skill,unit.growth).geometry:undefined;
 return <button data-ssm-choice={choice.kind+"-"+choice.id} className={choice.selected?"is-picked":""}
  disabled={disabled||!choice.unlocked||choice.selected} aria-pressed={choice.selected} onClick={onChoose}>
  <span className="ssm-alternative-icon">{choice.selected?<Check size={19}/>:!choice.unlocked?<LockKeyhole size={18}/>:<Zap size={18}/>}</span>
  <span><strong>{choice.title}</strong>{geometry?<small>{geometry}</small>:null}<em>{choice.reason}</em></span>
  <span className="ssm-choice-state">{choice.selected?"Saved":choice.unlocked?"Equip":"Locked"}</span>
 </button>;
}
type DirectAction={kind:"permanent";id:PermanentChoice}|{kind:"tree";id:TreeEquipmentChoice;clearOverride?:true}|{kind:"native";choice:Choice};
type DirectOption={key:string;title:string;skill:SkillDef;detail:string;status:"Equipped"|"Available"|"Locked";action?:DirectAction};
// Alternative kits use the same canonical definitions, growth and mastery as
// the confirmed base projection. Never infer permanent ownership from ranks.
function directOptions(unit:CombatUnit,current:SkillDef,baseUnit:CombatUnit|undefined,projection:PermanentProjection|undefined,s:Store,petRole:string|null,paused=false):DirectOption[]{
 const p=s.progression,slot=current.slot,replacement=permanentSkill(current.id),base=baseUnit&&unitSkills(baseUnit).find(sk=>sk.slot===slot);
 const saved=permanentSelectionAtSlot(projection,unit.id,slot);
 const result:DirectOption[]=[{key:"equipped",title:current.name,skill:current,detail:paused?"Base preview · saved specialization paused":"Equipped now",status:paused?"Locked":"Equipped"}];
 if(paused&&saved&&projection&&confirmedPermanentAction(projection,"equip",unit.id,"base",slot)){
  result.push({key:"base",title:"Restore Base",skill:current,detail:"Clear saved "+(permanentSkill(saved)?.name??"specialization")+" in this slot. Ownership retained.",status:"Available",action:{kind:"permanent",id:"base"}});
 }
 if(paused)return result;
 if(replacement&&base&&permanentSelectionAtSlot(projection,unit.id,slot)===replacement.id)result.push({key:"base",title:base.name,skill:base,detail:"Restore your saved base upgrades and mastery.",status:"Available",action:{kind:"permanent",id:"base"}});
 if(p?.skillSpecializationsAvailable)for(const variant of PERMANENT_SKILL_VARIANTS){
  if(variant.slot!==slot||variant.id===current.id||!(variant.owner===unit.id||unit.id.startsWith("pet:")&&((variant.owner==="mystic-pet"&&petRole==="mystic")||(variant.owner==="feral-pet"&&petRole==="feral"))))continue;
  const entry=projection?.entries.find(e=>e.unitId===unit.id&&e.skillId===variant.id);
  if(!entry&&!p.skillSpecializationsWave2Available&&["alpha-dominance-v1","cnc-piercing-advance-v1","shadow-spirit-link-v1","pet-pack-guardian-v1"].includes(variant.id))continue;
  const available=!!projection&&confirmedPermanentAction(projection,"equip",unit.id,variant.id,slot);
  result.push({key:variant.id,title:variant.name,skill:variant.skill,detail:available?variant.tradeoff:entry?.owned?"Owned · temporarily unavailable · "+variant.requirement:entry?.eligible?"Unlock in Skill Tree / Mastery · "+variant.requirement:variant.requirement,status:available?"Available":"Locked",action:available?{kind:"permanent",id:variant.id}:undefined});
 }
 if(isHero(unit.id)&&treeEquipmentEnabled()&&(unit.id==="alpha"?slot==="A2":slot==="A2"||slot==="A3")){
  const h=unit.id,branch=TREE_EQUIPMENT_BRANCHES[h],choice=treeEquipmentSelection(p,h),clearOverride=!!replacement&&permanentSelectionAtSlot(projection,h,slot)===replacement.id;
  // The existing role kit is a shared account choice, not independent A2/A3
  // picks. Its save may change the other slot; explain this explicitly.
  for(const option of branch.options){
   if(option.id===choice)continue;
   let spawns=[{id:h,defId:h,c:0,r:0}];
   const preview=withTeammateSidegrades(withFieldRend(spawns,h==="alpha"?option.id as FieldRend:p?.fieldOps?.fieldContracts?.selection),{
    kodaSidegrade:h==="ally-02"?option.id as KodaSidegrade:p?.kodaSidegrade,
    shadowSidegrade:h==="ally-03"?option.id as KodaSidegrade:p?.shadowSidegrade,packMastery:p?.packMastery
   })[0];
   const previewSkills=unitSkills({...unit,skillIds:(preview.unitDef??UNIT_DEFS[h]).skillIds});
   const sk=previewSkills.find(v=>v.slot===slot);
   if(!sk||sk.id===(base??current).id)continue;
   const unlocked=treeEquipmentUnlocked(p,h)&&(!replacement||clearOverride&&!!base);
   const requirement=h==="alpha"&&p?.fieldOps?.fieldContracts?.sidegrade==="reach-rend"?"Refresh Field Contracts rotation.":branch.unlock;
   const linkedChanges=unitSkills(unit).filter(v=>v.slot!==slot).flatMap(v=>{
     const other=previewSkills.find(o=>o.slot===v.slot);
     if(permanentSelectionAtSlot(projection,h,v.slot))return [v.slot+" "+v.name+" stays equipped"];
     if(other&&other.id!==v.id)return [v.slot+" "+v.name+" → "+other.name];
     return [];
   });
   const consequence=h==="alpha"?"Field variant":linkedChanges.length?linkedChanges.join(" · "):"Changes the shared role kit";
   result.push({key:"kit-"+option.id,title:sk.name===current.name||sk.name===base?.name?sk.name+" · "+option.title:sk.name,skill:sk,detail:!unlocked?(replacement&&(!clearOverride||!base)?"Checking confirmed base ability.":requirement):option.title+" · "+consequence+(clearOverride?" · replaces current specialization; unlock retained":""),status:unlocked?"Available":"Locked",action:unlocked?{kind:"tree",id:option.id,...(clearOverride?{clearOverride:true as const}:{})}:undefined});
  }
 }
 if(!replacement&&unit.id==="ally-02"&&slot==="A2")for(const c of nativeChoices(unit,s)){
  if(c.kind!=="lunge"||c.selected||c.unlocked&&(!c.skill||c.skill.slot!==slot||JSON.stringify(c.skill)===JSON.stringify(current)))continue;
  result.push({key:"lunge-"+c.id,title:c.title,skill:c.skill??current,detail:c.reason,status:c.unlocked?"Available":"Locked",action:c.unlocked?{kind:"native",choice:c}:undefined});
 }
 return result;
}
function DirectSkillSelector({unit,current,options,selection,onSelect,onEquip,onUnlock,onClose,blocked,basePending}:{unit:CombatUnit;current:SkillDef;options:DirectOption[];selection:string|null;onSelect:(key:string)=>void;onEquip:(option:DirectOption)=>void;onUnlock:(id:PermanentSkillId)=>void;onClose:()=>void;blocked:boolean;basePending:boolean}){
 const candidate=options.find(o=>o.key===selection&&o.status==="Available");
 const compareRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(candidate)requestAnimationFrame(()=>compareRef.current?.scrollIntoView({block:"nearest"}));},[candidate?.key]);
 const summary=(skill:SkillDef)=>[skillEffectView(skill,unit.growth).geometry,...effectRows(skill,unit).slice(0,2).map(e=>e.title+" "+e.value)].join(" · ");
 return <section className="ssm-direct" aria-label={`${label(unit)} ${current.slot} skill selector`}>
  <header><div><span className="ssm-kicker">{label(unit)} · {current.slot}</span><h3>Choose ability</h3></div><button type="button" className="t-btn ssm-direct-close" onClick={onClose} aria-label="Close skill selector">×</button></header>
  <div className="ssm-direct-options">{options.map(o=>{const icon=tacticalActionImageForSkill(o.skill.id);return <div key={o.key} className="ssm-direct-choice-wrap"><button type="button" data-direct-choice={o.key} className="ssm-direct-choice" aria-pressed={o.key===selection||!selection&&o.status==="Equipped"} onClick={()=>onSelect(o.key)} disabled={blocked||o.status!=="Available"}>
   <span className="ssm-direct-icon">{icon?<img src={icon} alt="" onError={e=>{e.currentTarget.hidden=true}}/>:<SkillFallbackIcon skill={o.skill} size={22}/>}<SkillVariantBadge skill={o.skill}/></span>
   <span className="ssm-direct-label"><strong>{o.title}</strong><small>{o.detail}</small></span><span className={'ssm-direct-state state-'+o.status.toLowerCase()}>{o.status==="Equipped"?<Check size={12}/>:o.status==="Locked"?<LockKeyhole size={12}/>:<Zap size={12}/>}<span>{o.status}</span></span>
  </button>{o.status==="Locked"&&permanentSkill(o.key)&&!blocked?<button type="button" className="ssm-unlock-link" onClick={()=>onUnlock(o.key as PermanentSkillId)}>View unlock →</button>:null}</div>})}</div>
  {basePending?<small>Checking original ability…</small>:options.length===1?<small>No alternative confirmed</small>:null}
  {candidate&&<div ref={compareRef} className="ssm-direct-compare" aria-label="Ability comparison"><div><small>EQUIPPED · {current.name}</small><span>{summary(current)}</span></div><div><small>SELECTED · {candidate.title}</small><span>{summary(candidate.skill)}</span></div><button className="t-btn t-btn-primary" data-direct-equip={candidate.key} disabled={blocked} onClick={()=>onEquip(candidate)}>EQUIP {candidate.title}</button></div>}
  {blocked&&<small>Loadout changes are unavailable until the account is confirmed and no operation is active.</small>}
 </section>;
}
export function CanonicalSquadManagement({initialUnit="alpha",onChoose,initialView="loadout",onBack,backLabel,briefName,deployedIds,onOverview,onOpenGoal,onBrowseFieldOps}:{initialUnit?:string;onChoose?:(id:string)=>void;initialView?:View;onBack?:()=>void;backLabel?:string;briefName?:string;deployedIds?:readonly string[];onOverview?:()=>void;onOpenGoal?:(goal:SquadGoal)=>void;onBrowseFieldOps?:()=>void}){
 const progression=useBattleStore(s=>s.progression);
 const canRead=useBattleStore(readable);
 const blockedRun=useBattleStore(activeRun);
 const storePending=useBattleStore(pending);
 const progressionStatus=useBattleStore(s=>s.progressionStatus);
 const progressionError=useBattleStore(s=>s.progressionError);
 const personalError=useBattleStore(s=>s.personalDefenseError);
 const revision=progression?.revision;
 const accountSession=sessionIdentity();
 const [snapshot,setSnapshot]=useState<ReadSnapshot|null>(null);
 const [loading,setLoading]=useState(false);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState("");
 const [saveError,setSaveError]=useState("");
 const [feedback,setFeedback]=useState("");
 const [view,setView]=useState<View>(initialView);
 const [unitId,setUnitId]=useState(initialUnit);
 const [focus,setFocus]=useState<string>("A1");
 const projection=usePermanentSkillProjection();
 const [direct,setDirect]=useState<{unitId:string;slot:SkillSlot}|null>(null);
 const [directSelection,setDirectSelection]=useState<string|null>(null);
 const [unlockTarget,setUnlockTarget]=useState<PermanentSkillId|undefined>();
 const [baseSnapshot,setBaseSnapshot]=useState<ReadSnapshot|null>(null);
 const [baseFailed,setBaseFailed]=useState(false);
 const directRef=useRef<HTMLDivElement>(null);
 const skillDetailRef=useRef<HTMLDivElement>(null);
 const generation=useRef(0);
 const mutation=useRef(false);
 const verification=useRef<null|{kind:Choice["kind"]|"direct";id:string;unitId:string;title:string;revision:number;session:unknown}>(null);
 const mounted=useRef(true);
 const capabilityRefresh=useRef<{session:unknown;revision:number}|null>(null);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current++;};},[]);
 const refresh=useCallback(async()=>{
   const s=useBattleStore.getState();
   if(!readable(s))return;
   const rev=s.progression!.revision;
   const session=sessionIdentity();
   const gen=++generation.current;
   setSnapshot(null);setLoading(true);setError("");
   try{
    const roster=await loadPersonalDefense(s.identity,permanentProtocol(s.progression));
    const current=useBattleStore.getState();
    if(gen!==generation.current||!mounted.current)return;
    if(session!==sessionIdentity()||current.progression?.revision!==rev||roster.accountRevision!==rev||!readable(current)){
     setError("Account changed while loading. Refresh before changing your build.");return;
    }
    const expected=verification.current;
    if(expected){
      if(expected.session===session&&expected.revision===rev){
        const actual=roster.available.find(u=>u.id===expected.unitId);
        const confirmed=actual&&(expected.kind==="direct"?unitSkills(actual).some(sk=>sk.id===expected.id):expected.kind==="lunge"?(actual.growth?.lungeDoctrine??"heavy")===expected.id:actual.combatMastery?.selected===expected.id);
        if(!confirmed){setError("The confirmed account loadout does not match the selection receipt. Refresh before changing it.");return;}
        setFeedback(expected.title+" saved and verified.");
      }else if(expected.session!==session||expected.revision<rev){setFeedback("");}
      verification.current=null;
    }
    setSnapshot({roster,session});
   }catch(e){
    if(gen===generation.current&&mounted.current)setError(personalDefenseErrorMessage(e));
   }finally{if(gen===generation.current&&mounted.current)setLoading(false);}
 },[]);
 useEffect(()=>{
   if(!canRead){generation.current++;setSnapshot(null);setLoading(false);return;}
   if(!saving)void refresh();
   return()=>{generation.current++;};
 },[canRead,revision,accountSession,saving,refresh]);
 // Native Atlas/Mastery panels can also emit save receipts without the
 // state-only feature capability. One canonical re-read restores it, or the
 // manager remains locked. No auto-retry and never while an operation is active.
 useEffect(()=>{
   if(saving||briefName||blockedRun||storePending||progressionStatus!=="ready"||progressionError||progression?.personalSquadDefenseV1===true||revision===undefined)return;
   if(capabilityRefresh.current?.session===accountSession&&capabilityRefresh.current?.revision===revision)return;
   capabilityRefresh.current={session:accountSession,revision};
   void useBattleStore.getState().loadFoundationProgression();
 },[saving,briefName,blockedRun,storePending,progressionStatus,progressionError,progression?.personalSquadDefenseV1,revision,accountSession]);
 const actual=snapshot&&snapshot.session===accountSession&&snapshot.roster.accountRevision===revision?snapshot.roster:null;
 const fresh=!!actual&&canRead&&!loading&&!saving;
 const editBlocked=!fresh||storePending;
 const available=actual?.available??[];
 const active=available.find(u=>u.id===unitId)??available[0];
 const selected=active?.id??unitId;
 const rosterSkills=useMemo(()=>new Map((actual?.available??[]).map(unit=>[unit.id,unitSkills(unit)])),[actual]);
 const skills=active?rosterSkills.get(active.id)??[]:[];
 const activeSkill=skills.find(sk=>sk.slot===focus)??skills[0];
 const directUnit=direct&&available.find(u=>u.id===direct.unitId);
 const directSkill=directUnit&&rosterSkills.get(directUnit.id)?.find(sk=>sk.slot===direct?.slot);
 const needsBase=!!permanentSkill(directSkill?.id);
 const baseUnit=needsBase?baseSnapshot?.session===accountSession&&baseSnapshot?.roster.accountRevision===revision?baseSnapshot.roster.available.find(u=>u.id===directUnit?.id):undefined:directUnit;
 const directRows=directUnit&&directSkill?directOptions(directUnit,directSkill,baseUnit,projection,useBattleStore.getState(),actual?.petRole??null,!!actual?.specializationsPaused):[];
 useEffect(()=>{
  if(!direct||!needsBase||!canRead||saving||revision===undefined)return;
  let alive=true;const session=accountSession;setBaseFailed(false);
  void loadPersonalDefense(useBattleStore.getState().identity,false).then(roster=>{
   if(alive&&sessionIdentity()===session&&roster.accountRevision===revision&&useBattleStore.getState().progression?.revision===revision&&!activeRun(useBattleStore.getState()))setBaseSnapshot({roster,session});
  }).catch(()=>{if(alive)setBaseFailed(true)});return()=>{alive=false};
 },[direct,needsBase,canRead,saving,revision,accountSession]);
 useEffect(()=>{if(direct&&view==="loadout")requestAnimationFrame(()=>directRef.current?.scrollIntoView({block:"start"}));},[direct,view]);
 const heroId=isHero(selected)?selected:null;
 const knownIds=["alpha","ally-02","ally-03",...(progression?.equippedPet?[("pet:"+progression.equippedPet.id)]:[])];
 const names=available.length?available.map(u=>u.id):knownIds;
 const nameFor=(id:string)=>available.find(u=>u.id===id)?label(available.find(u=>u.id===id)!):titles[id]??progression?.equippedPet?.name??"Companion";
 const portraitFor=(id:string)=>available.find(u=>u.id===id)?.portrait??(isHero(id)?UNIT_DEFS[id].portrait:progression?.equippedPet?.img);
 const chooseUnit=(id:string,slot="A1")=>{setUnlockTarget(undefined);setUnitId(id);onChoose?.(id);setFocus(slot);setDirect(null);setDirectSelection(null);};
 const shownDeployment=briefName&&deployedIds?.length?new Set(deployedIds):null;
 const viewActions=<nav className="ssm-tabs" aria-label="Selected member development">{VIEWS.map(({id,name,Icon})=><button key={id} aria-pressed={view===id} onClick={()=>{setView(id);setDirect(null);setDirectSelection(null)}}><Icon aria-hidden size={16}/>{name}</button>)}</nav>;
 async function saveChoice(choice:Choice){
   const before=useBattleStore.getState(),rev=before.progression?.revision,session=sessionIdentity();
   if(mutation.current||!writable(before,snapshot)||!active||rev===undefined)return;
   // Re-check the account and current unlock proof at the time of the click.
   const unit=snapshot!.roster.available.find(u=>u.id===active.id);
   const confirmed=unit&&nativeChoices(unit,before).find(c=>c.kind===choice.kind&&c.id===choice.id);
   if(!confirmed?.unlocked||confirmed.selected)return;
   mutation.current=true;setSaving(true);setSnapshot(null);setFeedback("");setError("");setSaveError("");
   try{
    const saved=choice.kind==="lunge"?await before.selectLungeDoctrine(choice.id):(await before.selectMastery(active.id,choice.id),true);
    const after=useBattleStore.getState();
    const persisted=choice.kind==="lunge"?(growthHero(after.progression?.playerGrowth,"ally-02")?.lungeDoctrine??"heavy")===choice.id:
      masteryRecord(after.progression?.packMastery,active.id).selected===choice.id;
    if(!mounted.current)return;
    if(saved&&sessionIdentity()===session&&after.progression&&after.progression.revision>rev&&!after.progressionError&&persisted){
      const receiptRevision=after.progression.revision;
      setFeedback(choice.title+" saved on your account. Checking updated abilities.");
      // The existing save response is authoritative for the choice, but does
      // not carry state-only capabilities. Confirm them through the native
      // read route before unlocking controls or re-reading personal combat.
      capabilityRefresh.current={session,revision:receiptRevision};
      await useBattleStore.getState().loadFoundationProgression();
      const refreshed=useBattleStore.getState();
      const stillPersisted=choice.kind==="lunge"?(growthHero(refreshed.progression?.playerGrowth,"ally-02")?.lungeDoctrine??"heavy")===choice.id:
        masteryRecord(refreshed.progression?.packMastery,active.id).selected===choice.id;
      if(!mounted.current)return;
      if(sessionIdentity()!==session||refreshed.progression?.revision!==receiptRevision||!readable(refreshed)||!stillPersisted){
       setFeedback("");setSaveError("Choice receipt received; refresh the account to confirm its current loadout.");return;
      }
      verification.current={kind:choice.kind,id:choice.id,unitId:active.id,title:choice.title,revision:receiptRevision,session};
      if(choice.kind==="lunge")setFocus("A2");
      else{const slot=masteryDef(active.id)?.options[choice.id].effect.slot;if(slot)setFocus(slot);}
    }else setSaveError(after.progressionError??"Change not confirmed. Refresh before trying again.");
   }catch{
     if(mounted.current)setSaveError("Change not confirmed. Refresh before trying again.");
   }finally{
    mutation.current=false;if(mounted.current)setSaving(false);
   }
 }
 async function saveDirect(option:DirectOption){
  if(!option.action||!direct||!directUnit||!directSkill)return;
  if(option.action.kind==="native"){setDirectSelection(null);await saveChoice(option.action.choice);return;}
  const before=useBattleStore.getState(),rev=before.progression?.revision,session=sessionIdentity();
  if(mutation.current||!writable(before,snapshot)||rev===undefined||activeRun(before))return;
  const unit=snapshot!.roster.available.find(u=>u.id===direct.unitId);
  const now=unit&&unitSkills(unit).find(sk=>sk.slot===direct.slot);
  const proof=unit&&now&&directOptions(unit,now,baseUnit,projection,before,actual?.petRole??null,!!actual?.specializationsPaused).find(o=>o.key===option.key&&o.status==="Available");
  if(!proof?.action||proof.action.kind!==option.action.kind||proof.action.kind==="native")return;
  const action=proof.action;
  if(action.kind==="permanent"&&(!projection||projection.revision!==rev||!confirmedPermanentAction(projection,"equip",direct.unitId,action.id,direct.slot)))return;
  if(action.kind==="tree"&&(!isHero(direct.unitId)||!treeEquipmentUnlocked(before.progression,direct.unitId)))return;
  mutation.current=true;setSaving(true);setSnapshot(null);setFeedback("");setError("");setSaveError("");
  try{
   let ok=false;
   if(action.kind==="permanent")ok=await before.selectPermanentSkill("equip",direct.unitId,action.id,direct.slot);
   else{
    // A legacy role kit and a permanent replacement have separate existing
    // receipts. Restore Base first only when this exact slot is overridden.
    // Never retry a write or claim an atomic result if the second save fails.
    if(action.clearOverride){
     if(!await before.selectPermanentSkill("equip",direct.unitId,"base",direct.slot)){setSaveError("Base change not confirmed. Refresh before retrying.");return;}
     const cleared=useBattleStore.getState();
     if(sessionIdentity()!==session||cleared.screen!==before.screen||cleared.progression?.revision!==rev+1||activeRun(cleared)||cleared.progressionError||permanentSelectionAtSlot(cleared.progression?.skillSpecializationsV1,direct.unitId,direct.slot)){
      setSaveError("Base was restored; refresh to confirm before changing the role kit.");return;
     }
    }
    ok=await useBattleStore.getState().selectTreeEquipment(direct.unitId as HeroId,action.id);
    if(!ok&&action.clearOverride){setSaveError("Base restored; the requested role kit was not confirmed. Refresh to check the actual loadout.");return;}
   }
   const after=useBattleStore.getState();
   if(!mounted.current)return;
   if(ok&&sessionIdentity()===session&&after.progression&&after.progression.revision>rev&&!after.progressionError&&!activeRun(after)){
    verification.current={kind:"direct",id:proof.skill.id,unitId:direct.unitId,title:proof.title,revision:after.progression.revision,session};
    setFeedback(proof.title+" saved. Checking confirmed loadout.");setDirectSelection(null);
   }else setSaveError(after.progressionError??"Change not confirmed. Refresh before retrying.");
  }catch{if(mounted.current)setSaveError("Change not confirmed. Refresh before retrying.");}
  finally{mutation.current=false;if(mounted.current)setSaving(false);}
 }
 const refreshAccount=()=>{if(blockedRun||storePending||saving)return;setSaveError("");if(canRead)void refresh();else if(!briefName)void useBattleStore.getState().loadFoundationProgression();};
 return <section className="ssm" data-manager-view={view} aria-label="Squad Management">
  <style>{css}</style>
  <header className="ssm-head"><div className="ssm-title-copy"><span className="ssm-kicker">THE PACK</span><h2>Squad</h2>{briefName&&<p>{briefName}</p>}</div>
    {onBack&&<button className="ssm-back" aria-label={backLabel??(briefName?"Back to mission briefing":"Back to operations")} disabled={saving} onClick={onBack}><ArrowLeft size={17}/><span>{backLabel?"Defense":briefName?"Briefing":"Operations"}</span></button>}
  </header>
  {viewActions}
  <div className="ssm-section-label"><strong>{shownDeployment?"Mission squad":"Your fighters"}</strong><span>{shownDeployment?shownDeployment.size+" selected":actual?available.length+" confirmed":"Account roster"}</span></div>
  <nav className="ssm-roster" aria-label="Inspect squad member">
   {names.map(id=>{
     const unit=available.find(u=>u.id===id), unitAbilities=rosterSkills.get(id);
     return <div key={id} className="ssm-roster-row" data-selected={selected===id} data-deployed={shownDeployment?shownDeployment.has(id):undefined}>
       <button type="button" className="ssm-roster-member" data-ssm-unit={id} aria-pressed={selected===id} onClick={()=>chooseUnit(id)}>
        <div className="ssm-portrait"><CanonicalUnitPortrait unitId={id} fallbackUrl={portraitFor(id)} variant={view==="mastery"?"avatar":"portrait"}/></div>
        <div className="ssm-member-copy"><strong>{nameFor(id)}</strong><small>{unit?role(unit,actual?.petRole):id==="alpha"?"Leader":id.startsWith("pet:")?"Companion":id==="ally-02"?"Control":"Support"}</small>{shownDeployment&&<span className="ssm-deployment-status">{shownDeployment.has(id)?"In squad":"Reserve"}</span>}</div>{selected===id&&<span className="ssm-picked-mark"><Check size={14}/><span className="ssm-sr">Selected</span></span>}
       </button>
       <div className="ssm-row-skills" aria-label={nameFor(id)+(actual?.specializationsPaused?" confirmed base preview; saved specializations paused":" confirmed equipped abilities")}>{unitAbilities?.length?unitAbilities.filter(sk=>["A1","A2","A3"].includes(sk.slot)).map(sk=>{
        const icon=tacticalActionImageForSkill(sk.id);
        return <button type="button" key={sk.slot} data-ssm-roster-skill={sk.id} aria-label={nameFor(id)+" "+sk.slot+" "+sk.name+(actual?.specializationsPaused?" (base preview)":"")} title={sk.name} aria-pressed={direct?.unitId===id&&direct?.slot===sk.slot&&view==="loadout"} onClick={()=>{chooseUnit(id,sk.slot);setView("loadout");setDirect({unitId:id,slot:sk.slot});setDirectSelection(null);}}>{icon?<img src={icon} alt="" loading="lazy" onError={e=>{e.currentTarget.hidden=true}}/>:<SkillFallbackIcon skill={sk} size={20}/>}<SkillVariantBadge skill={sk}/><small>{sk.slot}</small><span className="ssm-slot-name">{actual?.specializationsPaused&&permanentSelectionAtSlot(projection,id,sk.slot)?"Paused":cardName(sk)}</span></button>
       }):<span className="ssm-row-unknown">Unconfirmed</span>}</div>
     </div>;
   })}
  </nav>
  {view==="loadout"&&actual&&<div className="ssm-build-caption"><Swords size={15}/><span>Tap an equipped skill to change the build.</span></div>}
  {view==="loadout"&&direct&&directUnit&&directSkill&&<div ref={directRef}><DirectSkillSelector unit={directUnit} current={directSkill} options={directRows} selection={directSelection} onSelect={setDirectSelection} onEquip={o=>void saveDirect(o)} onUnlock={id=>{setUnlockTarget(id);setDirect(null);setDirectSelection(null);setView(heroId||active?.id.startsWith("pet:")?"skill-tree":"mastery")}} onClose={()=>{setDirect(null);setDirectSelection(null)}} blocked={editBlocked} basePending={needsBase&&!baseUnit&&!baseFailed}/>{needsBase&&baseFailed&&<p className="ssm-lock">Saved base preview unavailable. Refresh loadout to retry.</p>}</div>}
  {view==="loadout"?<>
   {blockedRun?<p className="ssm-lock" role="status"><LockKeyhole size={16}/> Finish the accepted operation before changing loadout.</p>:briefName?<p className="ssm-feedback" role="status">Edit skills before deploying. Accepted operations keep their original build.</p>:null}
   {saveError||error||progressionError?<p className="ssm-lock" role="alert">{saveError||error||progressionError}</p>:null}
   {actual?.specializationsPaused?<p className="ssm-lock" role="status">Wave II admission is temporarily paused. The base preview is not your selected build. Clear each saved selection to restore available operations; unlocks are retained.</p>:null}
   {feedback?<p className="ssm-feedback" role="status">{feedback}</p>:null}
   {!active||!actual?<><div className="ssm-empty" role="status"><strong>{loading?"Loading confirmed squad":"Account loadout unavailable"}</strong><p>{blockedRun?"Finish or resolve the accepted operation first.":loading?"Checking your hero, equipment, mastery and pet.":saving?"Saving selected ability.":"Refresh the War Table or the account loadout."}</p><button type="button" className="t-btn" disabled={blockedRun||storePending||saving||loading||progressionStatus==="loading"||!!briefName&&!canRead} onClick={refreshAccount}><RefreshCw size={16}/> REFRESH LOADOUT</button></div></>:<>


    {!briefName?<div className="ssm-deploy"><button className="t-btn t-btn-primary" disabled={editBlocked||actual.specializationsPaused} onClick={()=>void useBattleStore.getState().openPersonalDefense()}><Shield size={18}/> DEPLOY YOUR SQUAD <ArrowRight size={17}/></button><small>Defense practice · choose your mission squad.</small></div>:<div className="ssm-deploy"><button type="button" className="t-btn t-btn-primary" onClick={onBack}>RETURN TO MISSION BRIEFING <ArrowRight size={17}/></button></div>}
    {activeSkill&&<details className="ssm-detail-drawer"><summary>Inspect {activeSkill.name} <span aria-hidden="true">+</span></summary><div ref={skillDetailRef}><SkillDetails skill={activeSkill} unit={active}/></div></details>}
    <article className="ssm-unit"><details className="ssm-stats-drawer"><summary>Combat statistics <span aria-hidden="true">+</span></summary>
     <div className="ssm-stats" aria-label="Account combat statistics">{[["HP",active.maxHp],["ATK",active.atk],["DEF",active.def],["SPD",active.spd],["MOVE",active.move]].map(([stat,number])=><div key={stat}><small>{stat}</small><strong>{number}</strong></div>)}</div>
     {active.id==="alpha"?<small>Level {actual.alphaLevel}{actual.gearSummary?" · "+actual.gearSummary:""}</small>:active.combatMastery?<small>Foundation {active.combatMastery.progress}/8 · Career stage {active.combatMastery.stage}</small>:null}
    </details></article>
    {personalError?<p role="alert" className="ssm-lock">{personalError}</p>:null}
    <button type="button" className="ssm-refresh" onClick={refreshAccount} disabled={storePending||saving||loading||blockedRun}><RefreshCw size={15}/> Refresh confirmed account loadout</button>
   </>}
  </>:view==="skill-tree"?<div className="ssm-embedded">
    {editBlocked||briefName?<p className="ssm-readonly">Preview only until the account is ready and no operation is active.</p>:null}
    {heroId&&progression?.playerGrowth?<SkillbookPanel key={heroId} initialHero={heroId} initialPermanentSkill={unlockTarget} onClose={()=>setView("loadout")} onOpenLoadout={id=>{const v=permanentSkill(unlockTarget);const slot=v?.owner===id?v.slot:id==="ally-02"?"A2":"A1";chooseUnit(id,slot);if(v?.owner===id)setDirect({unitId:id,slot:v.slot});setView("loadout")}} onOpenMastery={id=>{if(id)chooseUnit(id);setView("mastery")}} onOpenPet={actual?.available.some(u=>u.id.startsWith("pet:"))?()=>{const pet=actual.available.find(u=>u.id.startsWith("pet:"));if(pet){chooseUnit(pet.id);setView("skill-tree")}}:undefined} embedded={false} readOnly={editBlocked||!!briefName}/>:heroId?<p className="ssm-empty">Confirmed Skill Tree unavailable. Refresh the War Table.</p>:active&&actual&&active.id.startsWith("pet:")?<PetSkillAtlas key={active.id} unit={active} petRole={actual.petRole} initialPermanentSkill={unlockTarget} readOnly={editBlocked||!!briefName} onOpenMastery={()=>setView("mastery")} onOpenHero={id=>{chooseUnit(id);setView("skill-tree")}} onOpenLoadout={()=>{const v=permanentSkill(unlockTarget);setView("loadout");if(v){setFocus(v.slot);setDirect({unitId:active.id,slot:v.slot})}}}/>:<div className="ssm-empty"><strong>Companion career</strong><p>Companions develop through Pack Mastery.</p><button className="t-btn" onClick={()=>setView("mastery")}>VIEW MASTERY</button></div>}
  </div>:<div className="ssm-embedded">
    {editBlocked||briefName?<p className="ssm-readonly">Preview only until the account is ready and no operation is active.</p>:null}
    {progression?<PackMasteryPanel key={selected} initialId={selected} initialPermanentSkill={unlockTarget} embedded readOnly={editBlocked||!!briefName} onOpenGoal={!briefName&&!blockedRun?onOpenGoal:undefined} onBrowseFieldOps={!briefName&&!blockedRun?onBrowseFieldOps:undefined}/>:<p className="ssm-empty">Mastery records unavailable.</p>}
  </div>}
  {onOverview?<button type="button" className="ssm-refresh" onClick={onOverview}>VIEW CAREER OVERVIEW <ArrowRight size={15}/></button>:null}
 </section>;
}
