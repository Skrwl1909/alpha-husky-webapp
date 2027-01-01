import type {PermanentSkillId} from "../data/permanentSkillCatalog";
import {PermanentSkillLane,usePermanentSkillProjection} from "./signalAtlas/PermanentSkillControls";
import { FIELD_OPTIONS,frameworkUnlocked,frameworkDistinction,parseFieldMasteryOpportunity } from "../data/fieldMastery";
import { useBattleStore } from "../store/battleStore";
import { masteryDef, companionRunLocked, type PackMastery, type MasteryChange } from "../data/packMastery";
import { unresolvedOperation } from "../host/operationAuthority";
import { getMissionDef } from "../data/operations";
import { parseVeteranOpportunity, veteranReceiptReason } from "../data/progressionOpportunity";
import { UNIT_DEFS } from "../data/units";
import { CanonicalUnitPortrait } from "./PlayerIdentity";
import { VETERAN_OPTIONS, veteranRequirement } from "../data/veteran";
import { Shield, Award, Compass, Swords, LockKeyhole, Check, Info, ChevronRight, Target, Sparkles, Flag, Star, Mountain } from "lucide-react";
import { createContext, useContext, useId, useEffect, useRef, useState } from "react";
import { squadGoal, squadGoalUnavailable, type SquadGoal } from "./squadDevelopment";
import { savedMasteryProof, alternateMasteryProof } from "./s3PowerProof";
import renaissanceCss from "./masteryRenaissance.css?raw";
import { masteryJourney, type CareerPage } from "./masteryPresentation";
import {projectCareer,type CareerEvolutionView} from "./careerEvolutionView";

function compactEffect(unlock: NonNullable<ReturnType<typeof masteryDef>>["trained"]) {
  const labels: Record<string, string> = {
    "REACH CONTROL": "PRESSURE +1 RANGE", "WIDE SHELTER": "PACK SUPPORT +1 RANGE",
    "RELAY SCOUT": "RECOVER FROM 2 CELLS", "RELENTLESS": "PRESSURE COOLDOWN -1 TURN",
    "PIN DOWN": "PRESSURE DEBUFFS +1 TURN", "STEADY HAND": "MEND COOLDOWN -1 TURN",
    "SILENT SHELTER": "PACK SUPPORT: NO HEALING / IGNORE DISRUPTION",
    "REACHING SNARE": "COMPANION A2 +1 RANGE", "PATHFINDER": "MOVE +1 CELL",
  };
  return labels[unlock.name] || unlock.copy;
}

function masteryReason(change: MasteryChange) {
  if (change.gained === 3) return "FIRST CLEAR + CHALLENGE";
  if (change.progress < 8) return change.gained === 2 ? "FIRST CLEAR" : "CHALLENGE";
  return "FIRST CLEAR / CHALLENGE / CAP REACHED";
}

function companionRole(id: string, petName?: string | null) {
  if (id === "ally-02") return { label: "CNC", sublabel: "RELAY SCOUT" };
  if (id === "ally-03") return { label: "SHADOW", sublabel: "STEALTH OPERATIVE" };
  return { label: "PET", sublabel: petName || "COMPANION" };
}

const PackInfoContext=createContext<{open:string|null;setOpen:(label:string|null)=>void}>({open:null,setOpen:()=>{}});
function InfoCard({label, children}:{label:string;children:React.ReactNode}) {
 const {open,setOpen}=useContext(PackInfoContext), id=useId(), toggle=useRef<HTMLButtonElement>(null), shown=open===label;
 const close=()=>{setOpen(null);toggle.current?.focus()};
 return <div className="t-pm-info" data-open={shown?"1":"0"} onKeyDown={e=>{if(e.key==="Escape"&&shown){e.preventDefault();close()}}}>
  <button ref={toggle} type="button" className="t-pm-info-toggle" aria-label={label} aria-expanded={shown} aria-controls={shown?id:undefined} onClick={()=>setOpen(shown?null:label)}><Info size={20}/></button>
  {shown?<div id={id} className="t-pm-info-body"><button type="button" className="t-pm-info-close" aria-label="Close information" onClick={close}>Close ×</button>{children}</div>:null}
 </div>;
}
function AbilityTile({name,icon,state,effect,need,disabled,onClick}:{name:string;icon:string;state:"equipped"|"unlocked"|"available"|"locked";effect:string;need?:string;disabled?:boolean;onClick?:()=>void}) {
 const contents=<><img src={"/images/tactical_ops/actions/action_"+icon+".png"} alt=""/><span className="t-pm-tile-name">{name}</span><small className="t-pm-tile-effect">{effect}</small>{state==="locked"&&need?<small className="t-pm-tile-need">{need}</small>:null}<span className="t-pm-state">{state==="locked"?<LockKeyhole size={12}/>:state==="equipped"?<Check size={12}/>:<Sparkles size={12}/>} {state}</span></>;
 return onClick?<button type="button" className={"t-pm-tile is-"+state} aria-label={name+" · "+state} aria-pressed={state==="equipped"} disabled={disabled} onClick={onClick}>{contents}</button>:<div className={"t-pm-tile is-"+state}>{contents}</div>;
}

const careerGlyphs=[Shield,Swords,Flag,Star,Mountain,Award];
/** A visual guide to the existing milestones; no new ranks, grants or writes.
 * Elite/Ascendant show existing Expert/Master proof, Pack Legend stays future. */
function CareerRoute({view,onStep,selectedPage}:{view:CareerEvolutionView;onStep?:(id:string)=>void;selectedPage?:string}){
 const layout=["foundation","veteran","field","expert","master","legacy"];
 const stateName=(state:string,id:string)=>id==="legacy"?"Future":state==="earned"?"Recorded":state==="current"?"Current":state==="later"?"Ahead":"Unconfirmed";
 return <section className="t-pm-road" aria-label="Career milestones">
   <header><strong>Career path</strong><small>Six milestones</small></header>
   <ol className="t-pm-road-track">
    <svg viewBox="0 0 300 233" preserveAspectRatio="none" className="t-pm-road-line" aria-hidden="true"><path d="M50 28H250V149H50" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="3 4"/></svg>
    {layout.map(id=>{const index=view.steps.findIndex(x=>x.id===id),step=view.steps[index];if(!step)return null;const Icon=careerGlyphs[index],state=stateName(step.state,step.id);
      const body=<><span className="t-pm-road-icon"><Icon size={25}/><i>{step.state==="earned"?<Check size={10}/>:step.id==="legacy"||step.state==="later"?<LockKeyhole size={10}/>:step.state==="unconfirmed"?"?":"●"}</i></span><strong>{step.title}</strong><small>{step.value==="Unconfirmed"?"No record":step.value}</small><em>{state}</em></>;
      return <li key={id} data-state={step.state} data-milestone={id}>{onStep?<button type="button" aria-label={step.title+" "+step.value+" "+state} aria-pressed={selectedPage===id} title={step.detail} onClick={()=>onStep(id)}>{body}</button>:<div title={step.detail}>{body}</div>}</li>})}
   </ol>
   <small className="t-pm-road-note">Elite / Ascendant reflect existing Expert / Master proofs. Pack Legend is a future title.</small>
   {view.quality?<div className="t-pm-road-note" aria-label="Confirmed quality service"><strong>Quality service</strong> · {view.quality.qualifiedWeeks} qualified weeks · {view.quality.synergyWeeks} coordinated weeks.<br/>Latest recorded week: {Math.min(3,view.quality.proofCount)}/3 operations · {Math.min(2,view.quality.types.length)}/2 proof types · {Math.min(2,view.quality.families.length)}/2 objective families. {view.quality.qualified?"Qualified":"In progress"}.</div>:null}
 </section>;
}
export function PackMasteryPanel({ snapshot, initialId, initialPermanentSkill, onOpenGoal,onSelectUnit,onBrowseFieldOps,embedded=false,readOnly=false }: { snapshot?: PackMastery; initialId?:string;initialPermanentSkill?:PermanentSkillId; onOpenGoal?:(goal:SquadGoal)=>void;onSelectUnit?:(id:string)=>void;onBrowseFieldOps?:()=>void;embedded?:boolean;readOnly?:boolean }) {
 const permanentProjection=usePermanentSkillProjection();
 const progression = useBattleStore((s) => s.progression);
 const ready = useBattleStore(s=>s.progressionStatus==="ready"&&!s.progressionError&&!s.busy&&!s.progressionCommitPending);
 const pending = useBattleStore((s) => s.progressionCommitPending || s.busy);
 const select = useBattleStore((s) => s.selectMastery);
 const pet=progression?.equippedPet;
 useEffect(()=>{if(initialPermanentSkill&&permanentProjection)requestAnimationFrame(()=>document.querySelector<HTMLElement>('[data-permanent-skill="'+initialPermanentSkill+'"]')?.scrollIntoView({block:"center"}));},[initialPermanentSkill,permanentProjection]);
 const [selectedId,setSelectedId]=useState(initialId??"ally-02");
 const commanderFocused=selectedId==="alpha"&&!snapshot;
 const [page,setPage]=useState<CareerPage|null>(initialPermanentSkill?"foundation":null);
 const [milestoneFocus,setMilestoneFocus]=useState<string|null>(null);
 const [openInfo,setOpenInfo]=useState<string|null>(null);
 const [expandedCareer,setExpandedCareer]=useState(Boolean(initialPermanentSkill));
 const [serviceOpen,setServiceOpen]=useState(false);
 const ids=["ally-02","ally-03",...(pet?["pet:"+pet.id]:[])];
 const id=ids.includes(selectedId)?selectedId:ids[0];
 const petRole=id.startsWith("pet:")?pet?.frameworkRole:undefined;
 const {definition:def,record:m,kind,career,framework,petCareer,cross,careerUnlocked,service,breadth,nextRecognition,recognition,
   savedAdvanced,frameworkName,currentChapter,early,firstUpgrade,nextMilestone,milestoneTitle,repertoire,proofUnlocked,fieldComplete,chapters,pendingMilestone,specialization,trained}=masteryJourney(snapshot||progression?.packMastery,id,petRole)!;
 const role=companionRole(id,pet?.name);
 const recordSource=snapshot??progression?.packMastery,foundationConfirmed=!!recordSource&&Object.hasOwn(recordSource,id);
 const locked=Boolean(snapshot)||!!progression?.squadDefenseActiveV1||companionRunLocked(progression,id);
 const frameworkAvailable=progression?.fieldOps?.masteryFrameworkAvailable===true;
 const careerAvailable=progression?.fieldOps?.fieldMasteryAvailable===true;
 const missingFamily=(kind==="SHADOW"?["RECOVER","INTERCEPT"]:["HOLD","SURVIVE"]).filter(f=>!cross.has(f));
 const board=progression?.fieldOps?.board, activeOperation=!!unresolvedOperation(progression);
 const currentGoal=!locked&&!activeOperation&&board&&board.nextRotationAt*1000>Date.now()?parseVeteranOpportunity(progression?.fieldOps?.companionVeteranOpportunities?.[id],board.cycleId):undefined;
 const careerGoal=parseFieldMasteryOpportunity(progression?.fieldOps?.companionFieldMasteryOpportunities?.[id],board?.cycleId);
 const frameworkGoal=progression?.fieldOps?.companionFrameworkOpportunities?.[id];
 const actionableGoal=!snapshot&&onOpenGoal&&ready?squadGoal(progression,id):null;
 const commanderGoal=ready&&!snapshot&&onOpenGoal?squadGoal(progression,"alpha"):null;
 const unavailable=progression?squadGoalUnavailable(progression,id):"Progression unavailable.";
 const proof=snapshot?null:savedMasteryProof(id,{packMastery:progression?.packMastery,kodaSidegrade:progression?.kodaSidegrade,shadowSidegrade:progression?.shadowSidegrade},pet,progression?.playerGrowth);
 const alternate=snapshot?[]:alternateMasteryProof(id,{packMastery:progression?.packMastery,kodaSidegrade:progression?.kodaSidegrade,shadowSidegrade:progression?.shadowSidegrade},pet,progression?.playerGrowth);
 const goalTitle=actionableGoal?.label==="Field cross-training"&&!careerUnlocked?"Toward "+FIELD_OPTIONS[kind].name:actionableGoal?.label==="Veteran credit"||actionableGoal?.label==="Veteran diversity"?"Toward "+VETERAN_OPTIONS[kind].name:actionableGoal?.label==="Career proof"&&!frameworkUnlocked(petRole?petCareer:framework)?"Toward "+frameworkName:actionableGoal?.label;
 const selectedPage=page??currentChapter;
 const canBrowseFieldOps=early&&!snapshot&&!locked&&!activeOperation&&ready&&progression?.completed===true&&!!onBrowseFieldOps;
 const upgradeBenefit=kind==="CNC"?"PRESSURE controls enemies from 1 cell farther.":kind==="SHADOW"?"PACK SUPPORT reaches allies 1 cell farther.":"Recover the relay from 2 cells away.";
 const goalCondition=actionableGoal?.label==="Career proof"?(actionableGoal.requirement.includes("turn-limit")?"Meet the turn-limit challenge":"Win with all three allies standing"):actionableGoal?.label==="Veteran credit"||actionableGoal?.label==="Veteran diversity"?"Win with all three allies standing":"Win with "+role.label+" in your squad";
 const actionIcon=(c?:"A"|"B")=>kind==="CNC"?"cnc_pressure":kind==="SHADOW"?(c==="A"?"shadow_mend":"shadow_pack_support"):(c==="B"?"system_move":c==="A"?"pet_hamstring":"system_recover");
 const advIcon=(tier:"veteran"|"field"|"framework")=>kind==="CNC"?"cnc_pressure":kind==="SHADOW"?(tier==="field"?"shadow_mend":"shadow_pack_support"):tier==="veteran"?"system_recover":"pet_hamstring";
 const portrait=(u:string)=>u.startsWith("pet:")?pet?.img:u==="ally-03"?"/images/tactical_ops/ally03-portrait.png":UNIT_DEFS[u].portrait;
 const foundationState=(c:"A"|"B")=>m.stage<3?"locked":m.selected===c?"equipped":locked?"unlocked":"available";
 const veteranState=m.stage!==4?"locked":m.veteran?.enabled?"equipped":locked?"unlocked":"available";
 const fieldState=!careerUnlocked?"locked":career?.enabled?"equipped":!careerAvailable||locked?"unlocked":"available";
 const frameworkState=!frameworkUnlocked(framework)?"locked":framework?.selected?"equipped":!frameworkAvailable||locked?"unlocked":"available";
 const petState=!frameworkUnlocked(petCareer)?"locked":petCareer?.selected?"equipped":!progression?.fieldOps?.rosterFrameworkAvailable||locked?"unlocked":"available";
 const careerView=projectCareer(snapshot?{packMastery:snapshot} as Parameters<typeof projectCareer>[0]:progression??{} as Parameters<typeof projectCareer>[0],id);
 const commanderView=!snapshot&&progression?projectCareer(progression,"alpha"):null;
 const goalKind=actionableGoal?.label;
 const goalReward=goalKind==="Veteran credit"||goalKind==="Veteran diversity"?VETERAN_OPTIONS[kind].name:goalKind==="Field cross-training"?FIELD_OPTIONS[kind].name:goalKind==="Operational breadth"?"Field Master recognition":goalKind==="Career proof"?(proofUnlocked?"Career distinction":frameworkName):goalKind==="Permanent service"?"Service recognition":goalTitle;
 const goalBenefit=goalKind==="Veteran credit"||goalKind==="Veteran diversity"?(kind==="CNC"?"Control an area, not one enemy. No damage; shorter range and longer cooldown.":kind==="SHADOW"?"Guard allies for 3 turns. No healing; smaller area and longer cooldown.":"Recover from 3 cells. Second ability recharges 1 turn slower."):goalKind==="Field cross-training"?(kind==="CNC"?"Control threats 1 cell farther. No direct damage; +1 turn cooldown.":kind==="SHADOW"?"Heal from farther away. +1 turn cooldown.":"Status effects last 1 turn longer. No direct damage; +1 cooldown."):goalKind==="Operational breadth"?"Complete six different Advanced operations.":goalKind==="Career proof"?(proofUnlocked?"Earn recognition for verified tactical accomplishments.":kind==="CNC"?"Guard CNC by 25% with adjacent Pressure. No damage; +1 cooldown.":kind==="SHADOW"?"Protect one ally up to 4 cells away. No group coverage; +1 cooldown.":petRole==="feral"?"Guard an adjacent ally instead of your pet. No bite damage.":petRole==="trickster"?"Slow nearby enemies. No bite damage; +1 cooldown.":"Lower enemy defense 15% for 2 turns. No bite damage.") :goalKind==="Permanent service"?"Record another eligible rotation. Recognition only.":"";
 const goalIcon=goalKind==="Veteran credit"||goalKind==="Veteran diversity"?advIcon("veteran"):goalKind==="Field cross-training"?advIcon("field"):goalKind==="Career proof"&&!proofUnlocked?advIcon("framework"):null;
 const objectiveName=(family:string)=>({RECOVER:"Recovery",INTERCEPT:"Interception",HOLD:"Defense",SURVIVE:"Survival"} as Record<string,string>)[family]??family;
 const goalProgress=goalKind?.startsWith("Veteran")?(m.veteran?.credits??0)+"/12 credits":goalKind==="Field cross-training"?cross.size+"/2 objective families":goalKind==="Operational breadth"?breadth+"/6 operations":goalKind==="Career proof"?(repertoire?.proofs.length??0)+"/6 recorded proofs":goalKind==="Permanent service"?service+" rotations":"";
 const unitChapter=(u:string)=>{const journey=masteryJourney(snapshot||progression?.packMastery,u,u.startsWith("pet:")?pet?.frameworkRole:undefined);return journey?.chapters.find(c=>c.key===journey.currentChapter)?.name??"Foundation";};
 const openChapter=(key:CareerPage)=>{setPage(key);setMilestoneFocus(key);setExpandedCareer(true);setOpenInfo(null)};
 const openMilestone=(key:string)=>{
   if(key==="legacy"){setMilestoneFocus(key);setServiceOpen(true);setOpenInfo(null);requestAnimationFrame(()=>document.querySelector<HTMLElement>(".t-pm-honors-detail")?.scrollIntoView({block:"nearest"}));return}
   openChapter(key==="foundation"||key==="veteran"?key:"field");setMilestoneFocus(key);
   requestAnimationFrame(()=>document.querySelector<HTMLElement>(".t-pm-stage-pane")?.scrollIntoView({block:"nearest"}));
 };
 return <PackInfoContext.Provider value={{open:openInfo,setOpen:setOpenInfo}}><section className={"t-panel t-brief-block t-pack-mastery t-pack-mastery-premium t-pack-mastery-v29 t-mastery-dossier t-pm-career-visual t-pm-player-guide t-pm-journey"+(early?" is-early":"")} aria-label="Pack Mastery"><style>{renaissanceCss}</style>
   <div className="t-pm-hero-head"><h2 className="t-title">Mastery</h2><InfoCard label="How Mastery works"><p>Earn Foundation with a first clear (+2) or qualifying challenge (+1). At 3 Mastery your first upgrade is unlocked; at 8 choose one specialization.</p><p>Veteran and Field Mastery unlock tactical alternatives. Service is recognition only, no additional combat power.</p></InfoCard></div>
   
   {!embedded&&<nav className="t-premium-mastery-roster" aria-label="Select companion mastery">
   {ids.map(u=><button type="button" key={u} aria-label={companionRole(u,pet?.name).label} aria-pressed={!commanderFocused&&u===id} className={!commanderFocused&&u===id?"is-selected":""} onClick={()=>{setSelectedId(u);setPage(null);setMilestoneFocus(null);setOpenInfo(null);setExpandedCareer(false);setServiceOpen(false);onSelectUnit?.(u)}}><CanonicalUnitPortrait unitId={u} fallbackUrl={portrait(u)} historical={!!snapshot}/><strong>{companionRole(u,pet?.name).label}</strong><small>{unitChapter(u)}</small></button>)}
   </nav>}
   {!commanderFocused?<article className="t-pm-career-card" data-mastery-companion={id}>
   <div className="t-pm-unit-line"><span className="t-pm-member-art"><CanonicalUnitPortrait unitId={id} fallbackUrl={portrait(id)} variant="portrait" historical={!!snapshot}/></span><div className="t-pm-member-title"><strong>{role.label}</strong><small>{role.sublabel}</small><span className="t-pm-chapter-tag">{currentChapter==="field"?<Flag size={15}/>:currentChapter==="veteran"?<Swords size={15}/>:<Shield size={15}/>} {currentChapter==="field"?(careerUnlocked?"Field specialist":"Field journey"):currentChapter==="veteran"?"Veteran":"Foundation"}</span><small className="t-pm-foundation-count">{foundationConfirmed?`Foundation ${m.progress}/8${m.progress===8?" · complete":""}`:"Foundation record unconfirmed"}</small></div>{locked||readOnly?<LockKeyhole size={16} aria-label={readOnly?"Read-only account preview":"Locked for active run"}/>:null}</div>
   {!early||!firstUpgrade?<div className="t-pm-loadout"><span><Shield size={15}/>{specialization??trained??"No mastery yet"}</span>{savedAdvanced?<span><Sparkles size={15}/>Saved: {savedAdvanced}</span>:null}</div>:null}

   {early?<div className="t-pm-begin" data-foundation-guide={id}><div className="t-pm-milestone"><img src={"/images/tactical_ops/actions/action_"+actionIcon()+".png"} alt=""/><div><span className="t-pm-guide-label">NEXT UNLOCK</span><strong>{milestoneTitle}</strong><small>{firstUpgrade?upgradeBenefit:"Choose one of two combat upgrades. Your first upgrade stays."}</small><span className="t-pm-progress-caption">{foundationConfirmed?`${m.progress}/${nextMilestone} Mastery`:"Foundation record not confirmed"}</span>{foundationConfirmed&&<progress value={m.progress} max={nextMilestone} aria-label="Progress to next mastery unlock"/>}{firstUpgrade?<small>At 8 Mastery, choose a specialization.</small>:null}</div></div><div className="t-pm-earn"><strong>Win with {role.label} in Field Ops</strong><div className="t-pm-earn-rules"><span><b>+2</b> First win</span><span><b>+1</b> Challenge</span></div><small>Eligible mission / rotation only. Practice does not count.</small></div>{snapshot||locked||activeOperation?<small className="t-pm-guide-status">{snapshot?"Frozen run.": "Finish your current operation first."}</small>:!ready?<small className="t-pm-guide-status">Refresh progression before choosing a mission.</small>:!progression?.completed?<small className="t-pm-guide-status">Finish initial Tactical Ops training to enter Field Ops.</small>:canBrowseFieldOps?<>{!board||board.nextRotationAt*1000<=Date.now()?<small className="t-pm-guide-status">Refresh the field board to confirm opportunities.</small>:null}<button type="button" className="t-btn t-pm-guide-primary" onClick={onBrowseFieldOps}>{!board||board.nextRotationAt*1000<=Date.now()?"Open Field Ops":"Find a Field Op"} <ChevronRight size={16}/></button></>:null}</div>:actionableGoal?<div className="t-pm-next t-pm-journey-objective" data-career-goal={id}><div className="t-pm-goal-reward"><span><Target size={15}/> {goalKind==="Permanent service"?"NEXT RECORD":"YOUR NEXT OBJECTIVE"}</span><div className="t-pm-goal-name">{goalIcon?<img src={"/images/tactical_ops/actions/action_"+goalIcon+".png"} alt=""/>:null}<div><strong>{goalReward}</strong><small>{goalBenefit}</small></div></div>{goalProgress?<span className="t-pm-goal-progress">{goalProgress}</span>:null}</div><InfoCard label="Objective requirements"><p>{actionableGoal.label}: {actionableGoal.requirement}</p>{goalKind==="Field cross-training"?<p>Remaining: {missingFamily.join(" + ")}. The alternate replaces your optional Veteran ability, not Foundation.</p>:null}{goalKind==="Career proof"?<p>Two different proof types in different missions to unlock. Four or six qualifying proofs can earn Expert or Master recognition.</p>:null}</InfoCard><div className="t-pm-goal-mission"><span>ADVANCED</span><strong>{getMissionDef(actionableGoal.missionId)?.name}</strong><small>{goalCondition}{actionableGoal.label==="Veteran diversity"?" · Diversity only, no extra credit":""}</small>{goalKind==="Field cross-training"?<small>Remaining: {missingFamily.map(objectiveName).join(" + ")}</small>:goalKind==="Career proof"&&!proofUnlocked?<small>Timed + protected challenges, in different operations.</small>:null}</div><button type="button" className="t-btn" onClick={()=>onOpenGoal?.(actionableGoal)}>Review briefing <ChevronRight size={16}/></button></div>:
    <div className="t-pm-next is-wait"><div><span><Target size={15}/> {snapshot?"FROZEN CAREER":fieldComplete?"CAREER MILESTONES EARNED":"NEXT MILESTONE"}</span><strong>{snapshot?"Frozen run":pendingMilestone}</strong>{!snapshot&&(locked||activeOperation||!ready)?<small>{locked||activeOperation?"Finish current run":"Refresh progression"}</small>:null}{!snapshot&&ready&&!locked&&!activeOperation?<small>{!board||board.nextRotationAt*1000<=Date.now()?"Refresh War Table":!progression?.fieldOps?.commander?.unlockedDirectiveTiers?.includes("advanced")?"Reach Commander Rank 3":currentGoal?.reason==="ROTATION_CREDIT_USED"?"Credit already earned this rotation":"No eligible operation now"}</small>:null}</div><InfoCard label="Why no career briefing"><p>{snapshot?"This accepted run uses its frozen mastery.":unavailable}</p></InfoCard></div>}

   {careerView&&<CareerRoute view={careerView} selectedPage={milestoneFocus??selectedPage} onStep={openMilestone}/>}
   {early&&!expandedCareer?<button type="button" className="t-pm-career-reveal" onClick={()=>openChapter("foundation")}>Inspect abilities <ChevronRight size={14}/></button>:null}
   {!early||expandedCareer?<div className="t-pm-stage-pane" key={id+"-"+selectedPage}>
    {selectedPage==="foundation"?<>
      <div className="t-pm-stage-heading"><strong>01 · FOUNDATION · {foundationConfirmed?`${m.progress}/8`:"UNCONFIRMED"}</strong><InfoCard label="Foundation mechanics"><p>{def.trained.name}: {def.trained.copy}</p>{(["A","B"] as const).map(c=><p key={c}>{def.options[c].name}: {kind==="SHADOW"&&c==="A"&&progression?.playerGrowth?.version===2?"MEND cooldown -1, floor 1. With MEDIC at the floor: +8 base healing instead.":kind==="PET"&&c==="A"?"Your companion's second ability reaches 1 cell farther.":def.options[c].copy}</p>)}<p>At 8 Mastery choose one of two specializations. Foundation remains when switching advanced options.</p>{m.stage>=3?<><p>{snapshot?"FROZEN":"SAVED"} {m.selected} → ALTERNATE {m.selected==="A"?"B":"A"}</p>{alternate.map(row=><p key={row}>{row}</p>)}</>:null}{proof?<><p>POWER PROOF · {proof.comparison}</p>{proof.changes.map(change=><p key={change}>{change}</p>)}</>:null}{locked?<p>Finish the accepted operation before changing specialization.</p>:null}</InfoCard></div>
      <div className="t-pm-foundation-path"><AbilityTile name={def.trained.name} icon={actionIcon()} state={m.stage>=2?"unlocked":"locked"} effect={m.stage>=2?compactEffect(def.trained):"3 Mastery"}/><div className="t-pm-fork"><span/></div><div className="t-pm-tiles">{(["A","B"] as const).map(c=><AbilityTile key={c} name={def.options[c].name} icon={actionIcon(c)} state={foundationState(c)} effect={m.stage>=3?compactEffect(def.options[c]):"8 Mastery"} disabled={readOnly||pending||locked} onClick={m.stage>=3?()=>void select(id,c):undefined}/>)}</div></div>
      {kind==="PET"&&!snapshot&&permanentProjection?.entries.some(e=>e.unitId===id&&e.skillId==="pet-fracture-cascade-v1")&&<PermanentSkillLane unitId={id} baseId="pet-dampen" readOnly={readOnly||locked||pending}/>}
      {kind==="PET"&&!snapshot&&permanentProjection?.entries.some(e=>e.unitId===id&&e.skillId==="pet-pack-guardian-v1")&&<PermanentSkillLane unitId={id} baseId="pet-brace" readOnly={readOnly||locked||pending}/>}
      {kind==="SHADOW"&&!snapshot&&permanentProjection?.entries.some(e=>e.unitId===id&&e.skillId==="shadow-spirit-link-v1")&&<PermanentSkillLane unitId={id} baseId="u03-mend" readOnly={readOnly||locked||pending}/>}
    </>:selectedPage==="veteran"?<>
     <div className="t-pm-stage-heading"><strong>02 · VETERAN · {m.veteran?.credits??0}/12</strong><InfoCard label="Veteran mechanics"><p>{m.veteran?veteranRequirement(m.veteran,kind):"Complete Foundation 8/8 to begin Veteran progression when available."}</p><p>{VETERAN_OPTIONS[kind].copy}</p><p>Unlock: 12 eligible rotation credits across both objective families. Participation, not verified skill-use proof.</p><p>One eligible rotation credit; win with this companion and all three allies standing. {currentGoal?.reason==="DIVERSITY_AVAILABLE"?"Diversity only, no extra credit.":""}</p><p>{actionableGoal&&actionableGoal.label.startsWith("Veteran")?actionableGoal.requirement:unavailable}</p><p>Replaces other optional advanced capability. Foundation A/B stays.</p></InfoCard></div>
     <small className="t-pm-chapter-explain">{m.stage<3?"Complete Foundation to begin.":"Earn eligible Advanced rotation credits. Unlock a role-specific alternative."}</small>
     <progress className="t-progress" value={m.veteran?.credits??0} max={12} aria-label="Veteran Mastery"/>
     <div className="t-pm-tiles one"><AbilityTile name={VETERAN_OPTIONS[kind].name} icon={advIcon("veteran")} state={veteranState} effect={kind==="CNC"?"Area · No damage · CD +1":kind==="SHADOW"?"Guard 3t · No heal · CD +1":"Recover 3 · A2 CD +1"} disabled={readOnly||pending||locked} onClick={m.veteran&&m.stage===4?()=>void select(id,m.veteran!.enabled?"VETERAN_OFF":"VETERAN_ON"):undefined}/></div>
    </>:selectedPage==="field"?<>
     <div className="t-pm-stage-heading"><strong>03 · FIELD</strong><InfoCard label="Field mastery mechanics"><p>{cross.size}/2 new objective families · {breadth}/6 distinct Advanced operations.</p><p>{!careerUnlocked?"Win Advanced "+missingFamily.join(" and ")+" with "+role.label+" to unlock an alternate tactical capability.":breadth<6?"Complete remaining Advanced operations with this companion to earn Field Master recognition.":"Every qualifying rotation adds permanent service."}</p>{careerGoal&&board&&board.nextRotationAt*1000>Date.now()&&!locked&&!activeOperation?<p>Current recorded opportunity: {getMissionDef(careerGoal.recommendedMissionId)?.name}.</p>:null}<p>{FIELD_OPTIONS[kind].copy} Replaces optional Veteran capability; Foundation A/B retained. The accepted operation determines effective availability. Supported Field Ops only.</p>{!careerAvailable?<p>Field capability currently inactive.</p>:null}<p>{(petRole?petCareer:framework)?.proofs.length??0}/6 recorded proofs. Two different types across different missions unlock this option. Career proofs: timed Advanced Relay Recovery or Isolated Hold and protected Advanced RECOVER, HOLD or INTERCEPT with all three standing in a different operation. One new proof per run.</p>{frameworkGoal&&actionableGoal?.label==="Career proof"?<p>Current: {getMissionDef(frameworkGoal.missionId)?.name} · {frameworkGoal.proofId.startsWith("timed:")?"meet the existing turn limit":"win with three allies standing"}.</p>:null}{petRole?<p>{petRole==="feral"?"PACK BRACE · Guard an adjacent ally instead of your pet; no bite damage.":petRole==="trickster"?"SCATTER SNARE · Slow enemies around an adjacent target for one turn; no bite damage, +1 cooldown.":"FRACTURE · Lower enemy defense by 15% for two turns; no bite damage or attack weakening."} Active only in certified Standard Relay Hold or Squad Survival role kits.</p>:<p>{kind==="CNC"?"CLOSE WATCH · Adjacent PRESSURE, no direct damage, protects CNC 25% for two personal turns. +1 cooldown (minimum 3).":"REMOTE SHELTER · PACK SUPPORT protects one ally up to 4 cells away. No group coverage; +1 cooldown. Silent Shelter remains non-healing."} Replaces other advanced option.</p>}{(petRole?petCareer:framework)?.proofs.map(p=><p key={p}>{p.replace("field-","").replaceAll("-"," ").replace(":"," · ")}</p>)}<p>Expert · four different proofs across two objective families. Master · six proofs across three families.</p></InfoCard></div>
     <small className="t-pm-chapter-explain">{m.stage<4?"Complete Veteran to begin.":"Broaden your tactical repertoire, then prove it in combat."}</small>
     <div className="t-pm-field-records"><div><span>Cross-training</span><b>{cross.size}/2</b><progress value={cross.size} max={2} aria-label="Objective families"/></div><div><span>Advanced operations</span><b>{breadth}/6</b><progress value={breadth} max={6} aria-label="Distinct advanced operations"/></div>{(kind!=="PET"||petRole)&&breadth===6?<div><span>Career proofs</span><b>{repertoire?.proofs.length??0}/6</b><progress value={repertoire?.proofs.length??0} max={6} aria-label="Career proofs"/></div>:null}</div>
     <div className="t-pm-tiles">
       <AbilityTile name={FIELD_OPTIONS[kind].name} icon={advIcon("field")} state={m.stage===4?fieldState:"locked"} effect={kind==="CNC"?"Range +1 · No damage · CD +1":kind==="SHADOW"?"Reach ↑ · CD +1":"Status +1t · No damage · CD +1"} need={m.stage<4?"Finish Veteran":!careerUnlocked?"Win Advanced "+missingFamily.join(" + "):undefined} disabled={readOnly||locked||pending} onClick={m.stage===4&&careerUnlocked&&careerAvailable?()=>void select(id,career?.enabled?"FIELD_OFF":"FIELD_ON"):undefined}/>
       {petRole?<AbilityTile name={petRole==="feral"?"PACK BRACE":petRole==="trickster"?"SCATTER SNARE":"FRACTURE"} icon={advIcon("framework")} state={m.stage===4&&breadth===6?petState:"locked"} effect={(petRole==="feral"?"Ally guard · No bite":petRole==="trickster"?"Area slow · No bite · CD +1":"DEF -15% · No bite")} need={m.stage<4?"Finish Veteran":breadth<6?"Complete 6 Field missions":"Timed + protected proofs"} disabled={readOnly||locked||pending} onClick={m.stage===4&&breadth===6&&frameworkUnlocked(petCareer)&&progression?.fieldOps?.rosterFrameworkAvailable?()=>void select(id,petCareer?.selected?"PET_ROLE_OFF":"PET_ROLE_ON"):undefined}/>:kind!=="PET"?<AbilityTile name={kind==="CNC"?"CLOSE WATCH":"REMOTE SHELTER"} icon={advIcon("framework")} state={m.stage===4&&breadth===6?frameworkState:"locked"} effect={(kind==="CNC"?"Guard 25% · No damage · CD +1":"One ally · Range 4 · CD +1")} need={m.stage<4?"Finish Veteran":breadth<6?"Complete 6 Field missions":"Timed + protected proofs"} disabled={readOnly||locked||pending} onClick={m.stage===4&&breadth===6&&frameworkUnlocked(framework)&&frameworkAvailable?()=>void select(id,kind==="CNC"?(framework?.selected?"CLOSE_WATCH_OFF":"CLOSE_WATCH_ON"):(framework?.selected?"REMOTE_SHELTER_OFF":"REMOTE_SHELTER_ON")):undefined}/>:null}
     </div><small className="t-pm-alt-caption">One advanced alternative · Foundation stays</small>
    </>:null}
    </div>:null}
    <section className="t-pm-honors" aria-label="Service honors">
     <button type="button" className="t-pm-honors-toggle" aria-expanded={serviceOpen} onClick={()=>{setServiceOpen(x=>!x);setOpenInfo(null)}}><Award size={24}/><span><strong>Service honors</strong><small>Recognition · No combat bonus</small></span><b>{service>0?service+" rotations": "Not earned"}</b><ChevronRight size={16}/></button>
     {serviceOpen?<div className="t-pm-honors-detail"><div className="t-pm-stage-heading"><strong>PERMANENT SERVICE</strong><InfoCard label="Service recognition"><p>Permanent service · {service} eligible rotations. {nextRecognition?"Next service distinction: "+nextRecognition+".":"Legacy service record continues without a power cap or extra power."} Recognition only, no additional combat power.</p></InfoCard></div>
     <div className="t-pm-service-medal"><Award size={38}/><strong>{service}</strong><span>Eligible rotations</span><small>Recognition only · No combat bonus</small>{recognition?<b>{recognition} · Distinction</b>:null}{nextRecognition?<><span>Next distinction · {nextRecognition}</span><progress className="t-progress" aria-label="Next recognition" value={service} max={nextRecognition}/></>:null}</div></div>:null}
    </section>
   </article>:null}
   {commanderFocused&&commanderView&&<article className="t-pm-commander-road">
     <div className="t-pm-unit-line"><span className="t-pm-member-art"><CanonicalUnitPortrait unitId="alpha" fallbackUrl={UNIT_DEFS.alpha.portrait} variant="portrait"/></span><div className="t-pm-member-title"><strong>Alpha</strong><small>Pack Commander</small><span className="t-pm-chapter-tag">{progression?.fieldOps?.commander? "Commander Rank "+progression.fieldOps.commander.rank:"Rank unconfirmed"}</span></div></div>
     {commanderGoal&&<div className="t-pm-next t-pm-journey-objective"><div className="t-pm-goal-reward"><span><Target size={15}/> NEXT OBJECTIVE</span><div className="t-pm-goal-name"><div><strong>{commanderGoal.label}</strong><small>{commanderGoal.requirement}</small></div></div></div><div className="t-pm-goal-mission"><strong>{getMissionDef(commanderGoal.missionId)?.name}</strong></div><button type="button" className="t-btn" onClick={()=>onOpenGoal?.(commanderGoal)}>Review briefing <ChevronRight size={16}/></button></div>}
     <CareerRoute view={commanderView}/>
   </article>}
   {!snapshot&&(commanderFocused||progression?.fieldOps?.commander?.rank===4&&(progression.fieldOps.rosterFrameworkAvailable||progression.fieldOps.commanderFramework))?<details className="t-pm-commander-compact" open={commanderFocused||undefined}><summary><CanonicalUnitPortrait unitId="alpha" fallbackUrl={UNIT_DEFS.alpha.portrait}/> Alpha · Commander <span>{progression?.fieldOps?.commander?.rank===4&&(progression.fieldOps.rosterFrameworkAvailable||progression.fieldOps.commanderFramework)?`${progression.fieldOps.commanderFramework?.proofs.length??0}/6`:progression?.fieldOps?.commander?.rank?`Rank ${progression.fieldOps.commander.rank}`:"—"}</span><Info size={20}/></summary>{progression?.fieldOps?.commander?.rank===4&&(progression.fieldOps.rosterFrameworkAvailable||progression.fieldOps.commanderFramework)?<><p>ALPHA · COMMANDER REPERTOIRE · {frameworkDistinction(progression?.fieldOps?.commanderFramework)??(frameworkUnlocked(progression?.fieldOps?.commanderFramework)?"PROVEN":"PROOFS")}</p><p>6 verified accomplishments · timed and protected Advanced objectives in different missions.</p>{commanderGoal?<><p>Current opportunity: Advanced {getMissionDef(commanderGoal.missionId)?.name}</p><button type="button" className="t-btn" onClick={()=>onOpenGoal?.(commanderGoal)}>Review Advanced career briefing</button></>:null}<p>DIRECTED SIGNAL · HOWL reaches one other ally up to 4 cells away; gives up group and caster coverage. Earned caster-only effects remain.</p>{frameworkUnlocked(progression?.fieldOps?.commanderFramework)&&progression?.fieldOps?.rosterFrameworkAvailable?<button type="button" className="t-btn" disabled={readOnly||pending||companionRunLocked(progression,"alpha")} aria-pressed={!!progression?.fieldOps?.commanderFramework?.selected} onClick={()=>void select("alpha",progression?.fieldOps?.commanderFramework?.selected?"DIRECTED_SIGNAL_OFF":"DIRECTED_SIGNAL_ON")}>{progression?.fieldOps?.commanderFramework?.selected?"DIRECTED SIGNAL ON · DISABLE":"ENABLE DIRECTED SIGNAL"}</button>:null}</>:<p>Alpha follows Commander Rank and Signal Atlas, not the companion career. Unlock Advanced through Commander certification.</p>}</details>:null}
   {!pet?<small className="t-pack-pet-note">Equip a PET to unlock its career.</small>:null}
 </section></PackInfoContext.Provider>;
}

export function MasteryFeedback({ changes, victory }: { changes?: MasteryChange[]; victory: boolean }) {
  if (!changes?.length) return null;
  return <section className="t-mastery-feedback" aria-label="Pack Mastery"><div className="t-kicker">PACK MASTERY</div>{changes.map((change) => {
    const def = masteryDef(change.unitId);
    if (!def) return null;
    return <div className={`t-mastery-row t-mastery-reward ${change.beforeStage !== change.stage ? "is-unlock" : ""}`} key={change.unitId} data-mastery-unit={change.unitId}>
      <div className="t-mastery-heading"><strong>{def.name}</strong><span>{change.stage === 4 ? "VETERAN COMPLETE" : change.stage === 3 ? "FOUNDATION COMPLETE" : `STAGE ${change.beforeStage !== change.stage ? `${change.beforeStage} → ` : ""}${change.stage}`}</span>{change.gained > 0 || change.stage < 3 ? <b>+{change.gained} MASTERY</b> : null}</div>
      {change.gained > 0 ? <small>{masteryReason(change)}</small> : null}
      <progress className="t-progress" aria-label={`${def.name} mastery`} value={change.progress} max={8} />
      {change.beforeStage < 2 && change.stage >= 2 ? <div className="t-mastery-unlock"><strong>AWAKENED · {def.trained.name}</strong><p>{def.trained.copy}</p></div> : null}
      {change.newOptions.length ? <div className="t-mastery-unlock is-signature"><strong>SIGNATURE EVOLUTION · 8/8</strong><p>{def.options.A.name} / {def.options.B.name}</p><p>Specializations unlocked. Choose outside an active run.</p></div> : null}
      {change.veteran ? <p data-veteran-delta={change.unitId}>VETERAN {change.veteran.before} → {change.veteran.after}/12 · {change.veteran.unlocked ? "OPTION UNLOCKED" : veteranReceiptReason(change.veteran.reason)}</p> : null}
      {change.fieldMastery ? <p data-field-mastery-delta={change.unitId}>FIELD MASTERY · {change.fieldMastery.before} → {change.fieldMastery.after} service rotations · {change.fieldMastery.missionIds.length}/6 missions{change.fieldMastery.unlocked?" · OPTION UNLOCKED":""}{change.fieldMastery.fieldMaster?" · FIELD MASTER":""}{change.fieldMastery.recognition.length? ` · SERVICE DISTINCTION ${change.fieldMastery.recognition.join(", ")}`:""}</p> : null}
      {change.fieldMastery&&change.fieldMastery.reason!=="CAREER_RECORDED"?<small>{({
        ELIGIBLE_ADVANCED_CLEAR_REQUIRED:"This run did not meet the eligible Advanced career-clear conditions.",
        NO_NEW_CAREER_CREDIT:"No new service rotation or distinct operation was recorded.",
        OLDER_ROTATION:"An older rotation cannot increase current service credit.",
        OBJECTIVE_NOT_ELIGIBLE:"This operation did not qualify for Field Mastery."
      } as Record<string,string>)[change.fieldMastery.reason]??"This receipt contains no new career credit."}</small>:null}
      {change.fieldMastery?.framework?<p data-framework-proof={change.unitId}>CAREER PROOF · {change.fieldMastery.framework.earned.replace("field-","").replaceAll("-"," ").replace(":"," · ")}{change.fieldMastery.framework.unlocked?(change.unitId==="ally-02"?" · CLOSE WATCH UNLOCKED":" · REMOTE SHELTER UNLOCKED"):""}{change.fieldMastery.framework.distinction?" · "+change.fieldMastery.framework.distinction:""}</p>:null}
      {change.fieldMastery?.petFramework?<p data-pet-framework-proof={change.unitId}>{change.fieldMastery.petFramework.role.toUpperCase()} · {change.fieldMastery.petFramework.proofs.length}/6 CAREER PROOFS{change.fieldMastery.petFramework.unlocked?" · ROLE OPTION UNLOCKED":""}{change.fieldMastery.petFramework.distinction?" · "+change.fieldMastery.petFramework.distinction:""}</p>:null}
      {!change.gained && !change.fieldMastery ? <small>{!victory ? "Defeat did not qualify for Mastery credit."
        : change.progress >= 8 ? "Foundation complete. Veteran, Field or career credit is recorded separately when eligible."
        : "This receipt records no qualifying Mastery credit."}</small> : null}
    </div>;
  })}</section>;
}
