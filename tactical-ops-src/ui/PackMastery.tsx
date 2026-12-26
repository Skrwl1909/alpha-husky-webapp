import { FIELD_OPTIONS,FIELD_RECOGNITION,frameworkUnlocked,frameworkDistinction,crossFamilies,fieldMasteryUnlocked,parseFieldMasteryOpportunity, type CareerKind } from "../data/fieldMastery";
import { useBattleStore } from "../store/battleStore";
import { masteryDef, masteryRecord, companionRunLocked, type PackMastery, type MasteryChange } from "../data/packMastery";
import { unresolvedOperation } from "../host/operationAuthority";
import { getMissionDef } from "../data/operations";
import { parseVeteranOpportunity, veteranReceiptReason } from "../data/progressionOpportunity";
import { UNIT_DEFS } from "../data/units";
import { portraitFallback } from "./PlayerIdentity";
import { VETERAN_OPTIONS, veteranRequirement } from "../data/veteran";
import { Shield, Award, Compass, Swords, LockKeyhole, Check, Info, ChevronRight, Target, Sparkles } from "lucide-react";
import { createContext, useContext, useId, useRef, useState } from "react";
import { squadGoal, squadGoalUnavailable, type SquadGoal } from "./squadDevelopment";
import { savedMasteryProof, alternateMasteryProof } from "./s3PowerProof";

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

type CareerPage = "foundation" | "veteran" | "field" | "service";
const PackInfoContext=createContext<{open:string|null;setOpen:(label:string|null)=>void}>({open:null,setOpen:()=>{}});
function InfoCard({label, children}:{label:string;children:React.ReactNode}) {
 const {open,setOpen}=useContext(PackInfoContext), id=useId(), toggle=useRef<HTMLButtonElement>(null), shown=open===label;
 const close=()=>{setOpen(null);toggle.current?.focus()};
 return <div className="t-pm-info" data-open={shown?"1":"0"} onKeyDown={e=>{if(e.key==="Escape"&&shown){e.preventDefault();close()}}}>
  <button ref={toggle} type="button" className="t-pm-info-toggle" aria-label={label} aria-expanded={shown} aria-controls={shown?id:undefined} onClick={()=>setOpen(shown?null:label)}><Info size={20}/></button>
  {shown?<div id={id} className="t-pm-info-body"><button type="button" className="t-pm-info-close" aria-label="Close information" onClick={close}>Close ×</button>{children}</div>:null}
 </div>;
}
function AbilityTile({name,icon,state,effect,disabled,onClick}:{name:string;icon:string;state:"equipped"|"unlocked"|"available"|"locked";effect:string;disabled?:boolean;onClick?:()=>void}) {
 const contents=<><img src={"/images/tactical_ops/actions/action_"+icon+".png"} alt=""/><span className="t-pm-tile-name">{name}</span><small className="t-pm-tile-effect">{effect}</small><span className="t-pm-state">{state==="locked"?<LockKeyhole size={12}/>:state==="equipped"?<Check size={12}/>:<Sparkles size={12}/>} {state}</span></>;
 return onClick?<button type="button" className={"t-pm-tile is-"+state} aria-label={name+" · "+state} aria-pressed={state==="equipped"} disabled={disabled} onClick={onClick}>{contents}</button>:<div className={"t-pm-tile is-"+state}>{contents}</div>;
}

export function PackMasteryPanel({ snapshot, initialId, onOpenGoal,onSelectUnit }: { snapshot?: PackMastery; initialId?:string; onOpenGoal?:(goal:SquadGoal)=>void;onSelectUnit?:(id:string)=>void }) {
 const progression = useBattleStore((s) => s.progression);
 const ready = useBattleStore(s=>s.progressionStatus==="ready"&&!s.progressionError&&!s.busy&&!s.progressionCommitPending);
 const pending = useBattleStore((s) => s.progressionCommitPending || s.busy);
 const select = useBattleStore((s) => s.selectMastery);
 const pet=progression?.equippedPet;
 const [selectedId,setSelectedId]=useState(initialId==="alpha"?"ally-02":initialId??"ally-02");
 const [page,setPage]=useState<CareerPage|null>(null);
 const [openInfo,setOpenInfo]=useState<string|null>(null);
 const ids=["ally-02","ally-03",...(pet?["pet:"+pet.id]:[])];
 const id=ids.includes(selectedId)?selectedId:ids[0];
 const def=masteryDef(id)!;
 const m=masteryRecord(snapshot||progression?.packMastery,id);
 const role=companionRole(id,pet?.name), kind=role.label as CareerKind;
 const locked=Boolean(snapshot)||companionRunLocked(progression,id);
 const career=m.fieldMastery, framework=career?.framework, petRole=id.startsWith("pet:")?pet?.frameworkRole:undefined;
 const petCareer=petRole?career?.petFramework?.[petRole]:undefined;
 const frameworkAvailable=progression?.fieldOps?.masteryFrameworkAvailable===true;
 const careerAvailable=progression?.fieldOps?.fieldMasteryAvailable===true;
 const cross=crossFamilies(career,kind), careerUnlocked=fieldMasteryUnlocked(career,kind);
 const service=career?.rotations||0, breadth=career?.missionIds.length||0;
 const nextRecognition=FIELD_RECOGNITION.find(n=>n>service);
 const recognition=FIELD_RECOGNITION.filter(n=>n<=service).at(-1);
 const missingFamily=(kind==="SHADOW"?["RECOVER","INTERCEPT"]:["HOLD","SURVIVE"]).filter(f=>!cross.has(f));
 const board=progression?.fieldOps?.board, activeOperation=!!unresolvedOperation(progression);
 const currentGoal=!locked&&!activeOperation&&board&&board.nextRotationAt*1000>Date.now()?parseVeteranOpportunity(progression?.fieldOps?.companionVeteranOpportunities?.[id],board.cycleId):undefined;
 const careerGoal=parseFieldMasteryOpportunity(progression?.fieldOps?.companionFieldMasteryOpportunities?.[id],board?.cycleId);
 const frameworkGoal=progression?.fieldOps?.companionFrameworkOpportunities?.[id];
 const actionableGoal=!snapshot&&onOpenGoal&&ready?squadGoal(progression,id):null;
 const unavailable=progression?squadGoalUnavailable(progression,id):"Progression unavailable.";
 const proof=snapshot?null:savedMasteryProof(id,{packMastery:progression?.packMastery,kodaSidegrade:progression?.kodaSidegrade,shadowSidegrade:progression?.shadowSidegrade},pet,progression?.playerGrowth);
 const alternate=snapshot?[]:alternateMasteryProof(id,{packMastery:progression?.packMastery,kodaSidegrade:progression?.kodaSidegrade,shadowSidegrade:progression?.shadowSidegrade},pet,progression?.playerGrowth);
 const savedAdvanced=petCareer?.selected?petRole==="feral"?"Pack Brace":petRole==="trickster"?"Scatter Snare":"Fracture":
 framework?.selected?kind==="CNC"?"Close Watch":"Remote Shelter":
 career?.enabled?FIELD_OPTIONS[kind].name:m.veteran?.enabled?VETERAN_OPTIONS[kind].name:null;
 const frameworkName=petRole==="feral"?"Pack Brace":petRole==="trickster"?"Scatter Snare":petRole==="mystic"?"Fracture":kind==="CNC"?"Close Watch":"Remote Shelter";
 const goalTitle=actionableGoal?.label==="Field cross-training"&&!careerUnlocked?"Toward "+FIELD_OPTIONS[kind].name:actionableGoal?.label==="Veteran credit"||actionableGoal?.label==="Veteran diversity"?"Toward "+VETERAN_OPTIONS[kind].name:actionableGoal?.label==="Career proof"&&!frameworkUnlocked(petRole?petCareer:framework)?"Toward "+frameworkName:actionableGoal?.label;
 const selectedPage=page??(m.stage<3?"foundation":m.stage<4?"veteran":breadth<6?"field":frameworkDistinction(petRole?petCareer:framework)!=="MASTER"?"field":"service");
 const actionIcon=(c?:"A"|"B")=>kind==="CNC"?"cnc_pressure":kind==="SHADOW"?(c==="A"?"shadow_mend":"shadow_pack_support"):(c==="B"?"system_move":c==="A"?"pet_hamstring":"system_recover");
 const advIcon=(tier:"veteran"|"field"|"framework")=>kind==="CNC"?"cnc_pressure":kind==="SHADOW"?(tier==="field"?"shadow_mend":"shadow_pack_support"):tier==="veteran"?"system_recover":"pet_hamstring";
 const portrait=(u:string)=>u.startsWith("pet:")?pet?.img||UNIT_DEFS["ally-03"].portrait:u==="ally-03"?"/images/tactical_ops/ally03-portrait.png":UNIT_DEFS[u].portrait;
 const foundationState=(c:"A"|"B")=>m.stage<3?"locked":m.selected===c?"equipped":locked?"unlocked":"available";
 const veteranState=m.stage!==4?"locked":m.veteran?.enabled?"equipped":locked?"unlocked":"available";
 const fieldState=!careerUnlocked?"locked":career?.enabled?"equipped":!careerAvailable||locked?"unlocked":"available";
 const frameworkState=!frameworkUnlocked(framework)?"locked":framework?.selected?"equipped":!frameworkAvailable||locked?"unlocked":"available";
 const petState=!frameworkUnlocked(petCareer)?"locked":petCareer?.selected?"equipped":!progression?.fieldOps?.rosterFrameworkAvailable||locked?"unlocked":"available";
 const careerNodes:{key:CareerPage;name:string;value:string;done:boolean;current:boolean;Icon:typeof Shield}[]=[
 {key:"foundation",name:"Foundation",value:m.progress+"/8",done:m.progress===8,current:m.progress<8,Icon:Shield},
 {key:"veteran",name:"Veteran",value:m.progress===8&&m.veteran?m.veteran.credits+"/12":"—",done:m.stage===4,current:m.stage===3,Icon:Swords},
 {key:"field",name:"Field",value:m.stage===4?breadth+"/6":"—",done:breadth===6,current:m.stage===4&&breadth<6,Icon:Compass},
 {key:"service",name:"Service",value:m.stage===4?String(service):"—",done:service>0,current:breadth===6,Icon:Award}
 ];
 return <PackInfoContext.Provider value={{open:openInfo,setOpen:setOpenInfo}}><section className="t-panel t-brief-block t-pack-mastery t-pack-mastery-premium t-pack-mastery-v29 t-mastery-dossier t-pm-career-visual" aria-label="Pack Mastery">
   <div className="t-pm-hero-head"><h2 className="t-title">PACK MASTERY</h2><InfoCard label="How Mastery works"><p>Earn Foundation with a first clear (+2) or qualifying challenge (+1). At 3 Mastery your first upgrade is unlocked; at 8 choose one specialization.</p><p>Veteran and Field Mastery unlock tactical alternatives. Service is recognition only, no additional combat power.</p></InfoCard></div>
   <nav className="t-premium-mastery-roster" aria-label="Select companion mastery">
   {ids.map(u=><button type="button" key={u} aria-label={companionRole(u,pet?.name).label} aria-pressed={u===id} className={u===id?"is-selected":""} onClick={()=>{setSelectedId(u);setPage(null);setOpenInfo(null);onSelectUnit?.(u)}}><img src={portrait(u)} alt="" onError={portraitFallback}/><strong>{companionRole(u,pet?.name).label}</strong><small>{masteryRecord(snapshot||progression?.packMastery,u).progress}/8</small></button>)}
   </nav>
   <article className="t-pm-career-card" data-mastery-companion={id}>
   <div className="t-pm-unit-line"><span>{role.sublabel}</span>{locked?<LockKeyhole size={16} aria-label="Locked for active run"/>:null}</div>
   <ol className="t-pm-career t-pm-career-click" aria-label="Companion career">
   {careerNodes.map(({key,name,value,done,current,Icon})=><li key={key} className={done?"is-earned":current?"is-current":"is-locked"}><button type="button" className={key===selectedPage?"is-focused":""} aria-pressed={key===selectedPage} aria-label={name+" "+value+(done?" earned":current?" current":" locked")} onClick={()=>{setPage(key);setOpenInfo(null)}}><span><Icon size={24}/>{done?<Check className="t-pm-tick" size={12}/>:!current?<LockKeyhole className="t-pm-tick" size={10}/>:null}</span><strong>{name}</strong><small>{value}</small></button></li>)}
   </ol>
   <div className="t-pm-loadout"><span><Shield size={15}/>{m.stage>=3&&m.selected?def.options[m.selected].name:m.stage>=2?def.trained.name:"No mastery yet"}</span>{savedAdvanced?<span><Sparkles size={15}/>Saved: {savedAdvanced}</span>:null}</div>
   {actionableGoal?<div className="t-pm-next" data-career-goal={id}><div><span><Target size={15}/> {goalTitle}</span><strong>{getMissionDef(actionableGoal.missionId)?.name}</strong><small>ADVANCED</small></div><InfoCard label="Objective requirements"><p>{actionableGoal.label}: {actionableGoal.requirement}</p></InfoCard><button type="button" className="t-btn" onClick={()=>onOpenGoal?.(actionableGoal)}>Review briefing <ChevronRight size={16}/></button></div>:
    <div className="t-pm-next is-wait"><div><span><Target size={15}/> Next objective</span><strong>{snapshot?"Frozen run":locked||activeOperation?"Finish current run":m.progress<8?"Earn Foundation":!ready?"Refresh progression":"No confirmed operation"}</strong></div><InfoCard label="Why no career briefing"><p>{snapshot?"This accepted run uses its frozen mastery.":unavailable}</p></InfoCard></div>}
   <div className="t-pm-stage-pane" key={id+"-"+selectedPage}>
    {selectedPage==="foundation"?<>
      <div className="t-pm-stage-heading"><strong>FOUNDATION · {m.progress}/8</strong><InfoCard label="Foundation mechanics"><p>{def.trained.name}: {def.trained.copy}</p>{(["A","B"] as const).map(c=><p key={c}>{def.options[c].name}: {kind==="SHADOW"&&c==="A"&&progression?.playerGrowth?.version===2?"MEND cooldown -1, floor 1. With MEDIC at the floor: +8 base healing instead.":kind==="PET"&&c==="A"?"Your companion's second ability reaches 1 cell farther.":def.options[c].copy}</p>)}<p>At 8 Mastery choose one A/B specialization. Foundation remains when switching advanced options.</p>{m.stage>=3?<><p>{snapshot?"FROZEN":"SAVED"} {m.selected} → ALTERNATE {m.selected==="A"?"B":"A"}</p>{alternate.map(row=><p key={row}>{row}</p>)}</>:null}{proof?<><p>POWER PROOF · {proof.comparison}</p>{proof.changes.map(change=><p key={change}>{change}</p>)}</>:null}{locked?<p>Finish the accepted operation before changing specialization.</p>:null}</InfoCard></div>
      <div className="t-pm-foundation-path"><AbilityTile name={def.trained.name} icon={actionIcon()} state={m.stage>=2?"unlocked":"locked"} effect={m.stage>=2?compactEffect(def.trained):"3 Mastery"}/><div className="t-pm-fork"><span/></div><div className="t-pm-tiles">{(["A","B"] as const).map(c=><AbilityTile key={c} name={def.options[c].name} icon={actionIcon(c)} state={foundationState(c)} effect={m.stage>=3?compactEffect(def.options[c]):"8 Mastery"} disabled={pending||locked} onClick={m.stage>=3?()=>void select(id,c):undefined}/>)}</div></div>
    </>:selectedPage==="veteran"?<>
     <div className="t-pm-stage-heading"><strong>VETERAN · {m.veteran?.credits??0}/12</strong><InfoCard label="Veteran mechanics"><p>{m.veteran?veteranRequirement(m.veteran,kind):"Complete Foundation 8/8 to begin Veteran progression when available."}</p><p>{VETERAN_OPTIONS[kind].copy}</p><p>Unlock: 12 eligible rotation credits across both objective families. Participation, not verified skill-use proof.</p><p>One eligible rotation credit; win with this companion and all three allies standing. {currentGoal?.reason==="DIVERSITY_AVAILABLE"?"Diversity only, no extra credit.":""}</p><p>{actionableGoal&&actionableGoal.label.startsWith("Veteran")?actionableGoal.requirement:unavailable}</p><p>Replaces other optional advanced capability. Foundation A/B stays.</p></InfoCard></div>
     <progress className="t-progress" value={m.veteran?.credits??0} max={12} aria-label="Veteran Mastery"/>
     <div className="t-pm-tiles one"><AbilityTile name={VETERAN_OPTIONS[kind].name} icon={advIcon("veteran")} state={veteranState} effect={kind==="CNC"?"Area · No damage · CD +1":kind==="SHADOW"?"Guard 3t · No heal · CD +1":"Recover 3 · A2 CD +1"} disabled={pending||locked} onClick={m.veteran&&m.stage===4?()=>void select(id,m.veteran!.enabled?"VETERAN_OFF":"VETERAN_ON"):undefined}/></div>
    </>:selectedPage==="field"?<>
     <div className="t-pm-stage-heading"><strong>FIELD · {breadth}/6</strong><InfoCard label="Field mastery mechanics"><p>{cross.size}/2 new objective families · {breadth}/6 distinct Advanced operations.</p><p>{!careerUnlocked?"Win Advanced "+missingFamily.join(" and ")+" with "+role.label+" to unlock an alternate tactical capability.":breadth<6?"Complete remaining Advanced operations with this companion to earn Field Master recognition.":"Every qualifying rotation adds permanent service."}</p>{careerGoal&&board&&board.nextRotationAt*1000>Date.now()&&!locked&&!activeOperation?<p>Current recorded opportunity: {getMissionDef(careerGoal.recommendedMissionId)?.name}.</p>:null}<p>{FIELD_OPTIONS[kind].copy} Replaces optional Veteran capability; Foundation A/B retained. The accepted operation determines effective availability. Supported Field Ops only.</p>{!careerAvailable?<p>Field capability currently inactive.</p>:null}<p>Career proofs: timed Advanced Relay Recovery or Isolated Hold and protected Advanced RECOVER, HOLD or INTERCEPT with all three standing in a different operation. One new proof per run.</p>{frameworkGoal&&actionableGoal?.label==="Career proof"?<p>Current: {getMissionDef(frameworkGoal.missionId)?.name} · {frameworkGoal.proofId.startsWith("timed:")?"meet the existing turn limit":"win with three allies standing"}.</p>:null}{petRole?<p>{petRole==="feral"?"PACK BRACE · Guard an adjacent ally instead of your pet; no bite damage.":petRole==="trickster"?"SCATTER SNARE · Slow enemies around an adjacent target for one turn; no bite damage, +1 cooldown.":"FRACTURE · Lower enemy defense by 15% for two turns; no bite damage or attack weakening."} Active only in certified Standard Relay Hold or Squad Survival role kits.</p>:<p>{kind==="CNC"?"CLOSE WATCH · Adjacent PRESSURE, no direct damage, protects CNC 25% for two personal turns. +1 cooldown (minimum 3).":"REMOTE SHELTER · PACK SUPPORT protects one ally up to 4 cells away. No group coverage; +1 cooldown. Silent Shelter remains non-healing."} Replaces other advanced option.</p>}{(petRole?petCareer:framework)?.proofs.map(p=><p key={p}>{p.replace("field-","").replaceAll("-"," ").replace(":"," · ")}</p>)}<p>Expert · four different proofs across two objective families. Master · six proofs across three families.</p></InfoCard></div>
     <progress className="t-progress" value={breadth} max={6} aria-label="Distinct advanced operations"/>
     <div className="t-pm-tiles">
       <AbilityTile name={FIELD_OPTIONS[kind].name} icon={advIcon("field")} state={m.stage===4?fieldState:"locked"} effect={kind==="CNC"?"Range +1 · No damage · CD +1":kind==="SHADOW"?"Reach ↑ · CD +1":"Status +1t · No damage · CD +1"} disabled={locked||pending} onClick={m.stage===4&&careerUnlocked&&careerAvailable?()=>void select(id,career?.enabled?"FIELD_OFF":"FIELD_ON"):undefined}/>
       {petRole?<AbilityTile name={petRole==="feral"?"PACK BRACE":petRole==="trickster"?"SCATTER SNARE":"FRACTURE"} icon={advIcon("framework")} state={m.stage===4&&breadth===6?petState:"locked"} effect={(petCareer?.proofs.length??0)+"/6 · "+(petRole==="feral"?"Ally guard · No bite":petRole==="trickster"?"Area slow · No bite · CD +1":"DEF -15% · No bite")} disabled={locked||pending} onClick={m.stage===4&&breadth===6&&frameworkUnlocked(petCareer)&&progression?.fieldOps?.rosterFrameworkAvailable?()=>void select(id,petCareer?.selected?"PET_ROLE_OFF":"PET_ROLE_ON"):undefined}/>:kind!=="PET"?<AbilityTile name={kind==="CNC"?"CLOSE WATCH":"REMOTE SHELTER"} icon={advIcon("framework")} state={m.stage===4&&breadth===6?frameworkState:"locked"} effect={(framework?.proofs.length??0)+"/6 · "+(kind==="CNC"?"Guard 25% · No damage · CD +1":"One ally · Range 4 · CD +1")} disabled={locked||pending} onClick={m.stage===4&&breadth===6&&frameworkUnlocked(framework)&&frameworkAvailable?()=>void select(id,kind==="CNC"?(framework?.selected?"CLOSE_WATCH_OFF":"CLOSE_WATCH_ON"):(framework?.selected?"REMOTE_SHELTER_OFF":"REMOTE_SHELTER_ON")):undefined}/>:null}
     </div><small className="t-pm-alt-caption">One advanced alternative · Foundation stays</small>
    </>:<>
      <div className="t-pm-stage-heading"><strong>SERVICE</strong><InfoCard label="Service recognition"><p>Permanent service · {service} eligible rotations. {nextRecognition?"Next service distinction: "+nextRecognition+".":"Legacy service record continues without a power cap or extra power."} Recognition only, no additional combat power.</p></InfoCard></div>
      <div className="t-pm-service-medal"><Award size={46}/><strong>{service}</strong><span>Eligible rotations</span><small>Recognition only · No combat bonus</small>{recognition?<b>{recognition} · Distinction</b>:null}{nextRecognition?<progress className="t-progress" aria-label="Next recognition" value={service} max={nextRecognition}/>:null}</div>
    </>}
   </div>
   </article>
   {!snapshot&&progression?.fieldOps?.commander?.rank===4&&(progression.fieldOps.rosterFrameworkAvailable||progression.fieldOps.commanderFramework)?<details className="t-pm-commander-compact"><summary><img src={UNIT_DEFS["alpha"].portrait} alt=""/> Alpha · Commander <span>{progression.fieldOps.commanderFramework?.proofs.length??0}/6</span><Info size={20}/></summary><p>ALPHA · COMMANDER REPERTOIRE · {frameworkDistinction(progression.fieldOps.commanderFramework)??(frameworkUnlocked(progression.fieldOps.commanderFramework)?"PROVEN":"PROOFS")}</p><p>6 verified accomplishments · timed and protected Advanced objectives in different missions.</p>{progression.fieldOps.commanderFrameworkOpportunity?<p>Current opportunity: Advanced {getMissionDef(progression.fieldOps.commanderFrameworkOpportunity.missionId)?.name}</p>:null}{ready&&onOpenGoal&&squadGoal(progression,"alpha")?<button type="button" className="t-btn" onClick={()=>{const goal=squadGoal(progression,"alpha");if(goal)onOpenGoal(goal)}}>Review Advanced career briefing</button>:null}<p>DIRECTED SIGNAL · HOWL reaches one other ally up to 4 cells away; gives up group and caster coverage. Earned caster-only effects remain.</p>{frameworkUnlocked(progression.fieldOps.commanderFramework)&&progression.fieldOps.rosterFrameworkAvailable?<button type="button" className="t-btn" disabled={pending||companionRunLocked(progression,"alpha")} aria-pressed={!!progression.fieldOps.commanderFramework?.selected} onClick={()=>void select("alpha",progression.fieldOps.commanderFramework?.selected?"DIRECTED_SIGNAL_OFF":"DIRECTED_SIGNAL_ON")}>{progression.fieldOps.commanderFramework?.selected?"DIRECTED SIGNAL ON · DISABLE":"ENABLE DIRECTED SIGNAL"}</button>:null}</details>:null}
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
