import {PermanentSkillLane} from "./signalAtlas/PermanentSkillControls";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, Crosshair, HeartPulse, LockKeyhole, Medal, RefreshCw, Shield, Swords, Users, Zap } from "lucide-react";
import { useBattleStore } from "../store/battleStore";
import { loadPersonalDefense, personalDefenseEnabled, personalDefenseErrorMessage, type PersonalDefense } from "../host/realtimePersonalLoadout";
import { canSelectLungeDoctrine, canonicalGrowthSkillId, growthHero, WIDE_LUNGE, type LungeDoctrine } from "../data/playerGrowth";
import { masteryDef, masteryRecord } from "../data/packMastery";
import type { SquadGoal } from "./squadDevelopment";
import { unitSkills } from "../combat/skills";
import { chebyshev } from "../combat/movement";
import { inSkillRange } from "../combat/targeting";
import { STATUS_LABEL } from "../combat/effects";
import { unresolvedOperation } from "../host/operationAuthority";
import type { CombatUnit, SkillDef } from "../combat/types";
import type { HeroId } from "../data/playerGrowth";
import { UNIT_DEFS } from "../data/units";
import { PackMasteryPanel } from "./PackMastery";
import { SkillbookPanel } from "./Skillbook";
import { tacticalActionImageForSkill } from "./tacticalActionIcons";
import { portraitFallback } from "./PlayerIdentity";
import { skillEffectView } from "./skillEffectView";
import css from "./canonicalSquadManagement.css?raw";

type View = "loadout"|"skill-tree"|"mastery";
const VIEWS: {id:View;name:string;Icon:typeof Shield}[]=[
  {id:"loadout",name:"LOADOUT",Icon:Swords},{id:"skill-tree",name:"SKILL TREE",Icon:BookOpen},{id:"mastery",name:"MASTERY",Icon:Medal}
];
const titles:Record<string,string>={alpha:"Alpha","ally-02":"CNC","ally-03":"Shadow"};
const roleName:Record<string,string>={alpha:"Pack command","ally-02":"Control / offense","ally-03":"Support / sustain"};
const label=(u:CombatUnit)=>u.id==="alpha"?u.name:titles[u.id]??u.name;
const isHero=(id:string):id is HeroId=>id==="alpha"||id==="ally-02"||id==="ally-03";
const role=(u:CombatUnit,petRole?:string|null)=>roleName[u.id]??(petRole?petRole+" companion":"Companion");

// One static SVG, grouped by visual state. Same canonical target resolver and
// legend as V1; avoids laying out and reconciling an element per battlefield tile.
const SkillFootprint=memo(function SkillFootprint({skill}:{skill:SkillDef}) {
 const aimed=skill.targetType==="AREA_RADIUS"||skill.targetType==="ENEMY_SINGLE"||skill.targetType==="ALLY_SINGLE";
 const zone=skill.targetType==="AREA_RADIUS"||skill.targetType==="ENEMY_AOE"||skill.targetType==="ALLY_AOE";
 const support=skill.targetType==="ALLY_SINGLE"||skill.targetType==="ALLY_AOE"||skill.targetType==="SELF";
 const span=Math.max(2,skill.maxRange+(skill.targetType==="AREA_RADIUS"?skill.radius:0),skill.radius);
 const side=span*2+1, extent=side*10;
 const caster={c:0,r:0} as CombatUnit, target={c:aimed?skill.maxRange:0,r:0};
 const paths={neutral:[],reach:[],hit:[],support:[],origin:[]} as Record<string,string[]>;
 for(let i=0;i<side*side;i++){
  const q={c:i%side-span,r:Math.floor(i/side)-span};
  const origin=q.c===0&&q.r===0, aim=aimed&&q.c===target.c&&q.r===target.r;
  const reach=aimed&&inSkillRange(caster,q,skill);
  const hit=zone?chebyshev(target,q)<=skill.radius:skill.targetType==="SELF"?origin:aim;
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
  {aimed&&<small className="ssm-map-note">Target shown at max reach.</small>}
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
const timeCopy=(n:number)=>n===0?"None":n+" turn"+(n===1?"":"s")+" / "+n+"s";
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
  if(e.kind==="damage")return {title:"Damage",value:percent(e.multiplier??1)+" ATK",detail:[recipient,...conditions].join(" · "),kind:"damage"};
  if(e.kind==="heal"){
   const base=e.base??0,scale=e.scale??0;
   const value=[base?base+" HP":null,scale?percent(scale)+" ATK":null].filter(Boolean).join(" + ")||"0 HP";
   return {title:"Healing",value,detail:[recipient,"Up to missing HP",...conditions].join(" · "),kind:"heal"};
  }
  const duration=e.duration??1,val=e.value??0;
  const names:Record<string,string>={ATK_UP:"Attack up",ATK_DOWN:"Attack down",DEF_UP:"Defense up",DEF_DOWN:"Defense down",SPD_UP:"Speed up",SPD_DOWN:"Slow",GUARD:"Guard",BLEED:"Bleed"};
  const magnitude=e.status==="BLEED"?Math.max(1,Math.round(val))+" HP / tick":e.status==="GUARD"?percent((unit.growth?.rulesVersion??1)>=2?Math.min(.5,Math.max(0,val)):.5)+" less damage":(e.status?.endsWith("_DOWN")?"−":"+")+percent(val);
  return {title:names[e.status??""]??"Status",value:magnitude,detail:[recipient,timeCopy(duration),...conditions].join(" · "),kind:"status"};
 });
 const skillId=canonicalGrowthSkillId(skill.id);
 if(unit.defId==="alpha"&&skillId==="alpha-strike"&&unit.growth?.bloodScent==="blood-scent-v1")rows.push({title:"Blood Scent",value:"REND cooldown −1",detail:"Once per fight · hit a bleeding enemy while REND cools down",kind:"status"});
 if(unit.defId==="alpha"&&skillId==="alpha-howl"&&unit.growth?.packLink==="pack-link-v1")rows.push({title:"Pack Link",value:"25% Guard",detail:"Once per fight · allies hit within 1 cell · 1 turn / 1s",kind:"status"});
 return rows;
}
// Missing canonical artwork: show a truthful semantic icon rather than
// borrowing unrelated art from another ability.
function SkillFallbackIcon({skill,size}:{skill:SkillDef;size:number}){
 const Icon=skill.effects.some(e=>e.status==="GUARD"||e.status==="DEF_UP")?Shield:
  skill.effects.some(e=>e.kind==="heal")?HeartPulse:
  skill.effects.some(e=>e.kind==="status"&&e.status?.endsWith("_DOWN"))?Zap:Crosshair;
 return <Icon size={size} aria-hidden="true"/>;
}
const SkillDetails=memo(function SkillDetails({skill,unit}:{skill:SkillDef;unit:CombatUnit}){
 const picture=tacticalActionImageForSkill(skill.id);
 const area=["AREA_RADIUS","ALLY_AOE","ENEMY_AOE"].includes(skill.targetType);
 const effects=effectRows(skill,unit);
 const hasDamage=skill.effects.some(e=>e.kind==="damage");
 const hasControl=skill.effects.some(e=>e.kind==="status"&&e.status?.endsWith("_DOWN"));
 const hasBuff=skill.effects.some(e=>e.kind==="status"&&(e.status?.endsWith("_UP")||e.status==="GUARD"));
 const supportive=skill.effects.some(e=>e.kind==="heal")||["SELF","ALLY_SINGLE","ALLY_AOE"].includes(skill.targetType);
 const roleText=supportive?"Support":hasControl&&hasDamage?"Damage & control":hasControl?"Control":hasBuff&&hasDamage?"Damage & buff":hasDamage?"Damage":hasBuff?"Support":"Utility";
 // Turn duration is the actual saved cooldown; RT uses one simulated second
 // per personal turn. Action intervals and scenario modifiers still apply.
 const unitRank=unit.growth?.ranks[canonicalGrowthSkillId(skill.id)]??0;
 return <section className="ssm-skill-detail" aria-label={skill.name+" geometry"}>
  <div className="ssm-skill-detail-head">{picture?<img src={picture} alt="" loading="lazy" onError={e=>{e.currentTarget.hidden=true}}/>:<SkillFallbackIcon skill={skill} size={28}/>}<div><h4>{skill.name}</h4><span>{skill.slot} · {roleText}{unitRank?" · Rank "+unitRank:""}</span></div><span className="ssm-pill">{area?"MULTI-TARGET":skill.targetType==="SELF"?"SELF":"SINGLE"}</span></div>
  <div className="ssm-skill-facts" aria-label="Resolved ability values">
   <div><small>Targets</small><strong data-ssm-fact="target">{targetCopy[skill.targetType]}</strong></div>
   <div><small>{skill.targetType.endsWith("AOE")?"Area":"Reach"}</small><strong data-ssm-fact="reach">{skillReachCopy(skill)}</strong></div>
   <div><small>Cooldown</small><strong data-ssm-fact="cooldown">{timeCopy(skill.cooldownMax)}</strong></div>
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
 return !!s.progression?.activeRunId||!!unresolvedOperation(s.progression)||!!s.squadDefense||!!s.siegePractice||!!s.lastHowl;
}
function pending(s:Store){
 return s.busy||s.progressionCommitPending||s.kodaSavePending||s.shadowSavePending||s.fieldRendSavePending;
}
function readable(s:Store){
 return canonicalSquadManagerEnabled()&&personalDefenseEnabled()&&s.foundationCompleted&&!!s.progression?.personalSquadDefenseV1&&
   s.progressionStatus==="ready"&&!s.progressionError&&!pending(s)&&!activeRun(s)&&["war-table","brief"].includes(s.screen);
}
function writable(s:Store,snapshot:ReadSnapshot|null){
 return readable(s)&&s.screen==="war-table"&&!!snapshot&&snapshot.session===sessionIdentity()&&snapshot.roster.accountRevision===s.progression?.revision;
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
   const skill=choice==="heavy"||eligible?lungePreview(unit,choice):undefined;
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
export function CanonicalSquadManagement({initialUnit="alpha",onChoose,initialView="loadout",onBack,briefName,deployedIds,onOverview,onOpenGoal,onBrowseFieldOps}:{initialUnit?:string;onChoose?:(id:string)=>void;initialView?:View;onBack?:()=>void;briefName?:string;deployedIds?:readonly string[];onOverview?:()=>void;onOpenGoal?:(goal:SquadGoal)=>void;onBrowseFieldOps?:()=>void}){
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
 const skillDetailRef=useRef<HTMLDivElement>(null);
 const generation=useRef(0);
 const mutation=useRef(false);
 const verification=useRef<null|{kind:Choice["kind"];id:string;unitId:string;title:string;revision:number;session:unknown}>(null);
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
    const roster=await loadPersonalDefense(s.identity,s.progression?.skillSpecializationsAvailable===true);
    const current=useBattleStore.getState();
    if(gen!==generation.current||!mounted.current)return;
    if(session!==sessionIdentity()||current.progression?.revision!==rev||roster.accountRevision!==rev||!readable(current)){
     setError("Account changed while loading. Refresh before changing your build.");return;
    }
    const expected=verification.current;
    if(expected){
      if(expected.session===session&&expected.revision===rev){
        const actual=roster.available.find(u=>u.id===expected.unitId);
        const confirmed=actual&&(expected.kind==="lunge"?(actual.growth?.lungeDoctrine??"heavy")===expected.id:actual.combatMastery?.selected===expected.id);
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
 const editBlocked=!fresh||!!briefName||storePending;
 const available=actual?.available??[];
 const active=available.find(u=>u.id===unitId)??available[0];
 const selected=active?.id??unitId;
 const rosterSkills=useMemo(()=>new Map((actual?.available??[]).map(unit=>[unit.id,unitSkills(unit)])),[actual]);
 const skills=active?rosterSkills.get(active.id)??[]:[];
 const activeSkill=skills.find(sk=>sk.slot===focus)??skills[0];
 const alternatives=useMemo(()=>active?nativeChoices(active,useBattleStore.getState()):[],[active,progression]);
 const heroId=isHero(selected)?selected:null;
 const knownIds=["alpha","ally-02","ally-03",...(progression?.equippedPet?[("pet:"+progression.equippedPet.id)]:[])];
 const names=available.length?available.map(u=>u.id):knownIds;
 const nameFor=(id:string)=>available.find(u=>u.id===id)?label(available.find(u=>u.id===id)!):titles[id]??progression?.equippedPet?.name??"Companion";
 const portraitFor=(id:string)=>available.find(u=>u.id===id)?.portrait??(isHero(id)?UNIT_DEFS[id].portrait:progression?.equippedPet?.img);
 const chooseUnit=(id:string,slot="A1")=>{setUnitId(id);onChoose?.(id);setFocus(slot);};
 const shownDeployment=briefName&&deployedIds?.length?new Set(deployedIds):null;
 const viewActions=<nav className="ssm-tabs" aria-label="Selected member development">{VIEWS.map(({id,name,Icon})=><button key={id} aria-pressed={view===id} onClick={()=>setView(id)}><Icon aria-hidden size={16}/>{name}</button>)}</nav>;
 async function saveChoice(choice:Choice){
   const before=useBattleStore.getState(),rev=before.progression?.revision,session=sessionIdentity();
   if(mutation.current||!writable(before,snapshot)||!active||briefName||rev===undefined)return;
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
 const refreshAccount=()=>{if(blockedRun||storePending||saving)return;setSaveError("");if(canRead)void refresh();else if(!briefName)void useBattleStore.getState().loadFoundationProgression();};
 return <section className="ssm" aria-label="Squad Management">
  <style>{css}</style>
  <header className="ssm-head"><div><span className="ssm-kicker">WAR TABLE</span><h2>Squad</h2><p>{briefName?`Preparing: ${briefName}`:"Manage your available fighters."}</p></div>
    {onBack&&<button className="ssm-back" aria-label={briefName?"Back to mission briefing":"Back to operations"} onClick={onBack}><ArrowLeft size={17}/><span>{briefName?"Briefing":"Operations"}</span></button>}
  </header>
  <div className="ssm-section-label"><strong>{shownDeployment?"Mission squad":"Available roster"}</strong><span>{shownDeployment?shownDeployment.size+" selected":actual?available.length+" available":"Account roster"}</span></div>
  <nav className="ssm-roster" aria-label="Inspect squad member">
   {names.map(id=>{
     const unit=available.find(u=>u.id===id), unitAbilities=rosterSkills.get(id);
     return <div key={id} className="ssm-roster-row" data-selected={selected===id} data-deployed={shownDeployment?shownDeployment.has(id):undefined}>
       <button type="button" className="ssm-roster-member" data-ssm-unit={id} aria-pressed={selected===id} onClick={()=>{chooseUnit(id);setView("loadout")}}>
        <div className="ssm-portrait">{portraitFor(id)?<img src={portraitFor(id)} alt="" loading="lazy" onError={portraitFallback}/>:<Users size={26}/>}</div>
        <div className="ssm-member-copy"><strong>{nameFor(id)}</strong><small>{unit?role(unit,actual?.petRole):id==="alpha"?"Leader":id.startsWith("pet:")?"Companion":id==="ally-02"?"Control":"Support"}</small>{shownDeployment&&<span className="ssm-deployment-status">{shownDeployment.has(id)?"In squad":"Reserve"}</span>}</div>
       </button>
       <div className="ssm-row-skills" aria-label={nameFor(id)+" confirmed equipped abilities"}>{unitAbilities?.length?unitAbilities.filter(sk=>["A1","A2","A3"].includes(sk.slot)).map(sk=>{
        const icon=tacticalActionImageForSkill(sk.id);
        return <button type="button" key={sk.slot} data-ssm-roster-skill={sk.id} aria-label={nameFor(id)+" "+sk.slot+" "+sk.name} title={sk.name} aria-pressed={selected===id&&activeSkill?.slot===sk.slot&&view==="loadout"} onClick={()=>{chooseUnit(id,sk.slot);setView("loadout");requestAnimationFrame(()=>skillDetailRef.current?.scrollIntoView({block:"nearest"}));}}>{icon?<img src={icon} alt="" loading="lazy" onError={e=>{e.currentTarget.hidden=true}}/>:<SkillFallbackIcon skill={sk} size={20}/>}<small>{sk.slot}</small></button>
       }):<span className="ssm-row-unknown">Unconfirmed</span>}</div>
     </div>;
   })}
  </nav>
  {view==="loadout"?<>
   {blockedRun?<p className="ssm-lock" role="status"><LockKeyhole size={16}/> Finish the accepted operation before changing loadout.</p>:briefName?<p className="ssm-lock" role="status"><LockKeyhole size={16}/> Review only in this briefing. Save account choices from War Table before deployment.</p>:null}
   {saveError||error||progressionError?<p className="ssm-lock" role="alert">{saveError||error||progressionError}</p>:null}
   {feedback?<p className="ssm-feedback" role="status">{feedback}</p>:null}
   {!active||!actual?<><div>{viewActions}</div><div className="ssm-empty" role="status"><strong>{loading?"Loading confirmed squad":"Account loadout unavailable"}</strong><p>{blockedRun?"Finish or resolve the accepted operation first.":loading?"Checking your hero, equipment, mastery and pet.":saving?"Saving selected ability.":"Refresh the War Table or the account loadout."}</p><button type="button" className="t-btn" disabled={blockedRun||storePending||saving||loading||progressionStatus==="loading"||!!briefName&&!canRead} onClick={refreshAccount}><RefreshCw size={16}/> REFRESH LOADOUT</button></div></>:<>
    <article className="ssm-unit"><header><div><span className="ssm-kicker">{role(active,actual.petRole)}</span><h3>{label(active)}</h3></div><span className="ssm-pill">SERVER CONFIRMED</span></header>
     <div className="ssm-stats" aria-label="Account combat statistics">{[["HP",active.maxHp],["ATK",active.atk],["DEF",active.def],["SPD",active.spd],["MOVE",active.move]].map(([stat,number])=><div key={stat}><small>{stat}</small><strong>{number}</strong></div>)}</div>
     {active.id==="alpha"?<small>Level {actual.alphaLevel}{actual.gearSummary?" · "+actual.gearSummary:""}</small>:active.combatMastery?<small>Mastery {active.combatMastery.progress}/8 · Stage {active.combatMastery.stage}</small>:null}
    </article>
    {viewActions}
    {activeSkill&&<div ref={skillDetailRef}><SkillDetails skill={activeSkill} unit={active}/></div>}
    {activeSkill&&(!selected.startsWith("pet:")||actual.petRole==="mystic")&&<PermanentSkillLane unitId={selected} baseId={activeSkill.slot==="A2"&&selected==="alpha"?"alpha-rend":activeSkill.slot==="A3"&&selected==="ally-02"?"u02-suppress":activeSkill.slot==="A3"&&selected==="ally-03"?"u03-pack":activeSkill.slot==="A2"&&selected.startsWith("pet:")?"pet-dampen":canonicalGrowthSkillId(activeSkill.id)} readOnly={editBlocked}/>}
    {alternatives.length?<div className="ssm-section-label"><strong>Specializations</strong></div>:null}
    {alternatives.some(c=>c.kind==="lunge")?<div className="ssm-alternatives" aria-label="Lunge doctrine">{alternatives.filter(c=>c.kind==="lunge").map(c=><ChoiceCard key={c.kind+c.id} choice={c} unit={active} disabled={editBlocked} onChoose={()=>void saveChoice(c)}/>)}</div>:null}
    {alternatives.some(c=>c.kind==="mastery")?<><div className="ssm-section-label"><strong>Foundation Mastery</strong><span>One active choice</span></div><div className="ssm-alternatives" aria-label="Foundation mastery options">{alternatives.filter(c=>c.kind==="mastery").map(c=><ChoiceCard key={c.kind+c.id} choice={c} unit={active} disabled={editBlocked} onChoose={()=>void saveChoice(c)}/>)}</div></>:null}
    {!briefName?<div className="ssm-deploy"><button className="t-btn t-btn-primary" disabled={editBlocked} onClick={()=>void useBattleStore.getState().openPersonalDefense()}><Shield size={18}/> DEPLOY YOUR SQUAD <ArrowRight size={17}/></button><small>Defense practice · choose your mission squad.</small></div>:<div className="ssm-deploy"><button type="button" className="t-btn t-btn-primary" onClick={onBack}>RETURN TO MISSION BRIEFING <ArrowRight size={17}/></button></div>}
    {personalError?<p role="alert" className="ssm-lock">{personalError}</p>:null}
    <button type="button" className="ssm-refresh" onClick={refreshAccount} disabled={storePending||saving||loading||blockedRun}><RefreshCw size={15}/> Refresh confirmed account loadout</button>
   </>}
  </>:view==="skill-tree"?<div className="ssm-embedded">{viewActions}<div className="ssm-section-label"><strong>Signal Atlas</strong><span>Unlock & specialize</span></div>
    {editBlocked?<p className="ssm-readonly">Preview only until the account is ready and no operation is active.</p>:null}
    {heroId&&progression?.playerGrowth?<SkillbookPanel key={heroId} initialHero={heroId} onClose={()=>setView("loadout")} onOpenLoadout={id=>{chooseUnit(id);if(id==="ally-02")setFocus("A2");setView("loadout")}} onOpenMastery={id=>{if(id)chooseUnit(id);setView("mastery")}} embedded={false} readOnly={editBlocked}/>:heroId?<p className="ssm-empty">Confirmed Skill Tree unavailable. Refresh the War Table.</p>:<div className="ssm-empty"><strong>Companion career</strong><p>Companions develop through Pack Mastery.</p><button className="t-btn" onClick={()=>setView("mastery")}>VIEW MASTERY</button></div>}
  </div>:<div className="ssm-embedded">{viewActions}<div className="ssm-section-label"><strong>Pack Mastery</strong><span>Develop combat roles</span></div>
    {editBlocked?<p className="ssm-readonly">Preview only until the account is ready and no operation is active.</p>:null}
    {progression?<PackMasteryPanel key={selected} initialId={selected} embedded readOnly={editBlocked} onOpenGoal={!briefName&&!blockedRun?onOpenGoal:undefined} onBrowseFieldOps={!briefName&&!blockedRun?onBrowseFieldOps:undefined}/>:<p className="ssm-empty">Mastery records unavailable.</p>}
  </div>}
  {onOverview?<button type="button" className="ssm-refresh" onClick={onOverview}>VIEW CAREER OVERVIEW <ArrowRight size={15}/></button>:null}
 </section>;
}
