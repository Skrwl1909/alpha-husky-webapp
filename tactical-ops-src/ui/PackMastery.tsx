import { FIELD_OPTIONS,FIELD_RECOGNITION,frameworkUnlocked,frameworkDistinction,PET_FRAMEWORK_OPTIONS,crossFamilies,fieldMasteryUnlocked,parseFieldMasteryOpportunity, type CareerKind } from "../data/fieldMastery";
import { useBattleStore } from "../store/battleStore";
import { masteryDef, masteryRecord, companionRunLocked, type PackMastery, type MasteryChange } from "../data/packMastery";
import { unresolvedOperation } from "../host/operationAuthority";
import { getMissionDef } from "../data/operations";
import { parseVeteranOpportunity, veteranReceiptReason } from "../data/progressionOpportunity";
import { UNIT_DEFS } from "../data/units";
import { portraitFallback } from "./PlayerIdentity";
import { VETERAN_OPTIONS, veteranRequirement } from "../data/veteran";
import { useState } from "react";
import { squadGoal, type SquadGoal } from "./squadDevelopment";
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

export function PackMasteryPanel({ snapshot, initialId, onOpenGoal,onSelectUnit }: { snapshot?: PackMastery; initialId?:string; onOpenGoal?:(goal:SquadGoal)=>void;onSelectUnit?:(id:string)=>void }) {
  const progression = useBattleStore((s) => s.progression);
  const ready = useBattleStore(s=>s.progressionStatus==="ready"&&!s.progressionError&&!s.busy&&!s.progressionCommitPending);
  const pending = useBattleStore((s) => s.progressionCommitPending || s.busy);
  const select = useBattleStore((s) => s.selectMastery);
  const pet = progression?.equippedPet;
  const [selectedId, setSelectedId] = useState(initialId==="alpha"?"ally-02":initialId??"ally-02");
  const ids = ["ally-02", "ally-03", ...(pet ? [`pet:${pet.id}`] : [])];


  return (
    <section className="t-panel t-brief-block t-pack-mastery t-pack-mastery-premium t-pack-mastery-v29" aria-label="Pack Mastery">
      <div className="t-pack-head">
        <div>
          <div className="t-kicker">Your squad</div>
          <h2 className="t-title">PACK MASTERY</h2>
          <p>Foundation unlocks a specialization. Veteran, Field Mastery and career proofs add tactical alternatives; permanent service records your legacy.</p>
        </div>
        <small>Foundation only: first clear +2 · challenge +1</small>
      </div>

      {!snapshot&&(progression?.fieldOps?.commander?.rank===4&&(progression.fieldOps.rosterFrameworkAvailable||progression.fieldOps.commanderFramework))?<div className="t-growth-delta" data-commander-framework>
       <strong>ALPHA · COMMANDER REPERTOIRE · {frameworkDistinction(progression.fieldOps.commanderFramework)??(frameworkUnlocked(progression.fieldOps.commanderFramework)?"PROVEN":"PROOFS")}</strong>
       <small>{progression.fieldOps.commanderFramework?.proofs.length??0}/6 verified accomplishments · timed and protected Advanced objectives in different missions.</small>
       {progression.fieldOps.commanderFrameworkOpportunity?<small>Current opportunity: Advanced {getMissionDef(progression.fieldOps.commanderFrameworkOpportunity.missionId)?.name}</small>:null}
       {ready&&onOpenGoal&&squadGoal(progression,"alpha")?<button type="button" className="t-btn" onClick={()=>{const goal=squadGoal(progression,"alpha");if(goal)onOpenGoal(goal);}}>Review Advanced career briefing</button>:null}
       <small>DIRECTED SIGNAL · HOWL reaches one other ally up to 4 cells away; gives up group and caster coverage. Earned caster-only effects remain.</small>
       {frameworkUnlocked(progression.fieldOps.commanderFramework)&&progression.fieldOps.rosterFrameworkAvailable?<button type="button" className="t-btn" disabled={pending||companionRunLocked(progression,"alpha")} aria-pressed={!!progression.fieldOps.commanderFramework?.selected} onClick={()=>void select("alpha",progression.fieldOps.commanderFramework?.selected?"DIRECTED_SIGNAL_OFF":"DIRECTED_SIGNAL_ON")}>{progression.fieldOps.commanderFramework?.selected?"DIRECTED SIGNAL ON · DISABLE":"ENABLE DIRECTED SIGNAL"}</button>:null}
      </div>:null}
      <nav className="t-premium-mastery-roster" aria-label="Select companion mastery">
        {ids.map(id => <button type="button" key={id} className={selectedId === id ? "is-selected" : ""} aria-pressed={selectedId === id} onClick={() => {setSelectedId(id);onSelectUnit?.(id);}}><img src={id.startsWith("pet:") ? pet?.img || UNIT_DEFS["ally-03"].portrait : id==="ally-03"?"/images/tactical_ops/ally03-portrait.png":UNIT_DEFS[id].portrait} alt="" onError={portraitFallback} /><strong>{companionRole(id,pet?.name).label}</strong></button>)}
      </nav>
      <div className="t-pack-list t-premium-mastery-selected">
        {ids.map((id) => {
          const def = masteryDef(id);
          if (!def || (ids.includes(selectedId) && id !== selectedId) || (!ids.includes(selectedId) && id !== ids[0])) return null;
          const m = masteryRecord(snapshot || progression?.packMastery, id);
          const locked = Boolean(snapshot) || companionRunLocked(progression,id);
          const active = m.stage >= 3 && m.selected ? def.options[m.selected] : null;
          const role = companionRole(id, pet?.name);
          const kind = role.label as CareerKind;
          const career=m.fieldMastery;
          const framework=career?.framework;
          const petRole=id.startsWith("pet:")?pet?.frameworkRole:undefined;
          const petCareer=petRole?career?.petFramework?.[petRole]:undefined;
          const frameworkAvailable=progression?.fieldOps?.masteryFrameworkAvailable===true;
          const frameworkGoal=progression?.fieldOps?.companionFrameworkOpportunities?.[id];
          const careerAvailable=progression?.fieldOps?.fieldMasteryAvailable===true;
          const cross=crossFamilies(career,kind);
          const careerUnlocked=fieldMasteryUnlocked(career,kind);
          const service=career?.rotations||0;
          const breadth=career?.missionIds.length||0;
          const nextRecognition=FIELD_RECOGNITION.find(n=>n>service);
          const missingFamily = (kind==="SHADOW"?["RECOVER","INTERCEPT"]:["HOLD","SURVIVE"]).filter(f=>!cross.has(f));
          const careerGoal=parseFieldMasteryOpportunity(progression?.fieldOps?.companionFieldMasteryOpportunities?.[id],progression?.fieldOps?.board?.cycleId);
          const nextCareer=careerGoal && progression?.fieldOps?.board && progression.fieldOps.board.nextRotationAt*1000>Date.now() && !locked && !unresolvedOperation(progression) && !snapshot
             ? getMissionDef(careerGoal.recommendedMissionId):null;
          const activeUnlock = active || (m.stage >= 2 ? def.trained : null);
          const nextAt = m.stage < 2 ? 3 : m.stage < 3 ? 8 : null;
          const actionableGoal=!snapshot&&onOpenGoal&&ready?squadGoal(progression,id):null;
          const board = progression?.fieldOps?.board;
          const activeOperation = !!unresolvedOperation(progression);
          const currentGoal = !locked && !activeOperation && board && board.nextRotationAt * 1000 > Date.now() ?
            parseVeteranOpportunity(progression?.fieldOps?.companionVeteranOpportunities?.[id],board.cycleId) : undefined;
          const nextVeteranMission = currentGoal?.status === "eligible" && currentGoal.recommendedMissionId &&
            board?.activeMissionIds.includes(currentGoal.recommendedMissionId) ? getMissionDef(currentGoal.recommendedMissionId) : null;
          const proof = snapshot ? null : savedMasteryProof(id, { packMastery: progression?.packMastery, kodaSidegrade: progression?.kodaSidegrade, shadowSidegrade: progression?.shadowSidegrade }, pet, progression?.playerGrowth);
          const alternate = snapshot ? [] : alternateMasteryProof(id, { packMastery: progression?.packMastery, kodaSidegrade: progression?.kodaSidegrade, shadowSidegrade: progression?.shadowSidegrade }, pet, progression?.playerGrowth);
          const savedAdvanced=petCareer?.selected ? petRole==="feral"?"Pack Brace":petRole==="trickster"?"Scatter Snare":"Fracture":
            framework?.selected ? kind==="CNC"?"Close Watch":"Remote Shelter":
            career?.enabled ? FIELD_OPTIONS[kind].name :
            m.veteran?.enabled ? VETERAN_OPTIONS[kind].name : null;
          const nextCopy = m.stage < 2
            ? compactEffect(def.trained)
            : m.stage < 3
              ? "Choose a specialization"
              : "Foundation options unlocked";

          return (
            <article key={id} className="t-mastery-row t-mastery-premium-row t-mastery-card-v29" data-mastery-companion={id}>
              <div className="t-mastery-avatar t-premium-avatar" aria-hidden="true"><img src={id.startsWith("pet:") ? pet?.img || UNIT_DEFS["ally-03"].portrait : id==="ally-03"?"/images/tactical_ops/ally03-portrait.png":UNIT_DEFS[id].portrait} alt="" onError={portraitFallback} /></div>
              <div className="t-mastery-main">
                {m.stage >= 2 ? <div className={`t-mastery-combat-badge ${m.stage >= 3 ? "is-signature" : "is-trained"}`}>{m.stage >= 3 ? "SIGNATURE EVOLUTION · 8/8" : "AWAKENED · 3/8"}</div> : null}
                <div className="t-mastery-topline">
                  <div>
                    <strong>{role.label}</strong>
                    <span>{role.sublabel}</span>
                  </div>
                  <div className="t-mastery-status">
                    <span>{m.progress}/8 FOUNDATION</span>
                    <b>{m.stage === 4 ? "VETERAN COMPLETE" : m.stage === 3 ? "FOUNDATION COMPLETE" : `STAGE ${m.stage}`}</b>
                  </div>
                </div>

                {actionableGoal?<div className="t-growth-delta" data-career-goal={id}>
                  <strong>{actionableGoal.label} · Advanced {getMissionDef(actionableGoal.missionId)?.name}</strong>
                  <small>Deploy {role.label}. {actionableGoal.requirement} Result must be confirmed by the server.</small>
                  <button type="button" className="t-btn" onClick={()=>onOpenGoal?.(actionableGoal)}>Review Advanced briefing</button>
                </div>:null}
                <div className="t-mastery-progressline">
                  <progress className="t-progress" aria-label={`${def.name} mastery`} value={m.progress} max={8} />
                </div>

                {savedAdvanced?<p><b>Saved advanced alternative: {savedAdvanced}</b><br/><small>Replaces the other advanced option. The accepted operation determines effective availability; Foundation A/B is retained.</small></p>:null}
                {m.veteran && m.progress===8 ? <details className="t-growth-delta t-sq-mastery-detail" data-veteran-mastery={id} open={m.stage!==4}>
                  <summary>VETERAN {m.veteran.credits}/12 {m.stage===4?"· COMPLETE":""}</summary>
                  <progress className="t-progress" value={m.veteran.credits} max={12} aria-label="Veteran Mastery" />
                  <small>{veteranRequirement(m.veteran,id==="ally-03"?"SHADOW":id.startsWith("pet:")?"PET":"CNC")}</small>
                  <small data-companion-veteran-goal={nextVeteranMission ? id : undefined}>{locked || activeOperation ? "Finish the accepted operation before choosing another Veteran objective."
                    : nextVeteranMission ? `Next: Advanced ${nextVeteranMission.name} with ${role.label} and all three allies standing. ${currentGoal?.reason === "DIVERSITY_AVAILABLE" ? "Adds missing diversity, not extra credit." : "The result confirms any credit."}`
                    : currentGoal?.reason === "VETERAN_COMPLETE" ? (careerAvailable?"Veteran completed. Continue with Field Mastery below.":"Veteran completed. Field Mastery is not currently available.")
                    : currentGoal?.reason === "COMMANDER_CERTIFICATION_REQUIRED" ? "Reach Commander Rank 3 to unlock eligible Advanced objectives."
                    : currentGoal?.reason === "NO_MEANINGFUL_OBJECTIVE" ? "No new role-specific Veteran objective is confirmed in this rotation."
                    : m.veteran.lastCycle===board?.cycleId ? "This rotation's credit is recorded. Your next eligible rotation can add one."
                    : "Win an eligible Advanced objective with this companion and all three allies standing; refresh to confirm the next opportunity."}</small>
                  <b>{VETERAN_OPTIONS[id==="ally-03"?"SHADOW":id.startsWith("pet:")?"PET":"CNC"].name}</b>
                  <small>{VETERAN_OPTIONS[id==="ally-03"?"SHADOW":id.startsWith("pet:")?"PET":"CNC"].copy}</small>
                  {m.stage===4 ? <button type="button" className="t-btn" disabled={pending||locked} aria-pressed={m.veteran.enabled} onClick={()=>void select(id,m.veteran!.enabled?"VETERAN_OFF":"VETERAN_ON")}>{m.veteran.enabled?"VETERAN OPTION ON · DISABLE":"ENABLE VETERAN OPTION"}</button> : <small>Unlock: 12 eligible rotation credits across both objective families. Participation, not verified skill-use proof.</small>}
                </details> : null}
                {m.stage===4 && (careerAvailable||career) ? <div className="t-growth-delta" data-field-mastery={id}>
                  <strong>FIELD MASTERY · {breadth===6?"FIELD MASTER":careerUnlocked?"FIELD SPECIALIST":"CROSS-TRAINING"}</strong>
                  <small>{cross.size}/2 new objective families · {breadth}/6 distinct Advanced operations</small>
                  <progress className="t-progress" value={breadth} max={6} aria-label="Distinct advanced operations"/>
                  <small>{!careerUnlocked ? `Next: win Advanced ${missingFamily.join(" and ")} with ${role.label} to unlock an alternate tactical capability.` : breadth<6 ? "Complete the remaining Advanced operations with this companion to earn Field Master recognition." : "All objectives mastered. Every new qualifying rotation adds to your permanent service record."}</small>
                  <small>{nextCareer ? `Current opportunity: Advanced ${nextCareer.name}.` : ""}</small>
                  {petRole&&breadth===6&&(progression?.fieldOps?.rosterFrameworkAvailable||petCareer)?<div data-pet-framework={petRole}>
                    <strong>{petRole.toUpperCase()} · {frameworkDistinction(petCareer)??(frameworkUnlocked(petCareer)?"PROVEN":"PROOFS")} · {petCareer?.proofs.length??0}/6</strong>
                    {actionableGoal?.label==="Career proof"&&frameworkGoal&&board&&board.nextRotationAt*1000>Date.now()&&!locked?<small>Current opportunity: Advanced {getMissionDef(frameworkGoal.missionId)?.name} · {frameworkGoal.proofId.startsWith("timed:")?"meet the existing turn limit":"win with three allies standing"}.</small>:null}
                    <small>Complete timed and protected Advanced objectives in different missions with this equipped companion. No proof from historical totals.</small>
                    <small>{petRole==="feral"?"PACK BRACE · Guard one adjacent ally instead of your pet; no bite damage.":petRole==="trickster"?"SCATTER SNARE · Slow enemies around an adjacent target for one turn; no bite damage, +1 cooldown.":"FRACTURE · Lower enemy defense by 15% for two turns, no bite damage or attack weakening."} Active only in certified Standard Relay Hold or Squad Survival role kits.</small>
                    {frameworkUnlocked(petCareer)&&progression?.fieldOps?.rosterFrameworkAvailable?<button type="button" className="t-btn" disabled={locked||pending} aria-pressed={!!petCareer?.selected} onClick={()=>void select(id,petCareer?.selected?"PET_ROLE_OFF":"PET_ROLE_ON")}>{petCareer?.selected?"ROLE OPTION ON · DISABLE":"ENABLE ROLE OPTION"}</button>:null}
                  </div>:null}
                  {["ally-02","ally-03"].includes(id)&&breadth===6&&(frameworkAvailable||framework)?<div data-mastery-framework={id==="ally-02"?"CNC":"SHADOW"}>
                    <strong>TACTICAL REPERTOIRE · {frameworkDistinction(framework)??(frameworkUnlocked(framework)?"PROVEN":"PROOFS")}</strong>
                    {actionableGoal?.label==="Career proof"&&frameworkGoal&&progression?.fieldOps?.board&&progression.fieldOps.board.nextRotationAt*1000>Date.now()&&!locked?<small>Current opportunity: Advanced {getMissionDef(frameworkGoal.missionId)?.name} · {frameworkGoal.proofId.startsWith("timed:")?"meet the existing turn limit":"win with three allies standing"}.</small>:null}
                    <small>{framework?.proofs.length??0}/6 recorded accomplishments. Earn a timed Advanced Relay Recovery or Isolated Hold challenge and a protected Advanced RECOVER, HOLD or INTERCEPT with all three standing in a different operation. One new proof per run.</small>
                    <small>{id==="ally-02"?"CLOSE WATCH · Adjacent PRESSURE, no direct damage, protects CNC 25% for two personal turns. +1 cooldown (minimum 3).":"REMOTE SHELTER · PACK SUPPORT protects one ally up to 4 cells away. No group coverage; +1 cooldown. Silent Shelter remains non-healing."} Replaces your other advanced option.</small>
                    {frameworkUnlocked(framework)&&frameworkAvailable?<button className="t-btn" type="button" disabled={locked||pending} aria-pressed={!!framework?.selected} onClick={()=>void select(id,id==="ally-02"?(framework?.selected?"CLOSE_WATCH_OFF":"CLOSE_WATCH_ON"):(framework?.selected?"REMOTE_SHELTER_OFF":"REMOTE_SHELTER_ON"))}>{id==="ally-02"?(framework?.selected?"CLOSE WATCH ON · DISABLE":"ENABLE CLOSE WATCH"):(framework?.selected?"REMOTE SHELTER ON · DISABLE":"ENABLE REMOTE SHELTER")}</button>:null}
                    {frameworkUnlocked(framework)?<small>Next distinction: {frameworkDistinction(framework)==="MASTER"?"Career portfolio complete; explore another build or keep recording service.":frameworkDistinction(framework)==="EXPERT"?"Master · six different proofs across three objective families.":"Expert · four different proofs across two objective families."}</small>:null}
                    {framework?.proofs.map(p=><small key={p}>{p.replace("field-","").replaceAll("-"," ").replace(":"," · ")}</small>)}
                  </div>:null}
                  <b>{FIELD_OPTIONS[kind].name}</b><small>{FIELD_OPTIONS[kind].copy} Replaces the optional Veteran capability; Foundation A/B is kept. Available in supported Field Ops.</small>
                  {careerUnlocked && careerAvailable ? <button type="button" className="t-btn" disabled={pending||locked} aria-pressed={career?.enabled===true} onClick={()=>void select(id,career?.enabled?"FIELD_OFF":"FIELD_ON")}>{career?.enabled?"FIELD OPTION ON · DISABLE":"ENABLE FIELD OPTION"}</button> : <small>{careerUnlocked?"Saved. Field capability currently inactive.":"Unlock through cross-training, not extra XP."}</small>}
                  <small>Permanent service: {service} eligible rotations. {nextRecognition?`Next service distinction: ${nextRecognition}.`:"Legacy service record continues without a power cap or extra power."} Recognition only.</small>
                  {FIELD_RECOGNITION.filter(n=>n<=service).length>0 ? <b>Service distinction · {FIELD_RECOGNITION.filter(n=>n<=service).at(-1)} rotations</b>:null}
                </div> : null}
                <div className="t-mastery-now-next">
                  <div>
                    <span className="t-kicker">Foundation specialization</span>
                    <strong>{activeUnlock ? activeUnlock.name : "NO MASTERY YET"}</strong>
                    <small>{activeUnlock ? id === "ally-03" && m.selected === "A" && progression?.playerGrowth?.version === 2 && progression.playerGrowth.heroes.find(h => h.heroId === id)?.discipline === "medic" ? "MEND +8 BASE HEAL · COOLDOWN 1" : compactEffect(activeUnlock) : "Earn 3 Mastery to unlock the first ability."}</small>
                  </div>
                  <div>
                    <span className="t-kicker">Next</span>
                    <strong>{nextAt ? `AT ${nextAt} MASTERY` : m.stage===4 && careerAvailable ? !careerUnlocked?"FIELD SPECIALIST":breadth<6?"FIELD MASTER":frameworkGoal?"CAREER PROOF":nextRecognition?`SERVICE ${nextRecognition}`:"PERMANENT SERVICE" : m.stage===3?"VETERAN PROGRESSION":"FOUNDATION COMPLETE"}</strong>
                    <small>{m.stage===4 && careerAvailable ? "Continue your companion’s service through eligible Advanced Field Ops." : nextCopy}</small>
                  </div>
                </div>

                {m.stage >= 2 ? <p><small>TRAINED · {def.trained.name}: {def.trained.copy}</small></p> : null}
                {m.stage >= 3 ? <details className="t-growth-delta t-sq-mastery-detail" aria-label="Saved versus alternate Mastery"><summary>Compare Foundation alternatives</summary><small>{snapshot ? "FROZEN" : "SAVED"} {m.selected} → ALTERNATE {m.selected === "A" ? "B" : "A"}</small>{alternate.length ? alternate.map(row => <b key={row}>{row}</b>) : <small>{snapshot ? "This run uses its frozen A/B. Compare alternatives in the War Table." : "No additional effective change in this composition."}</small>}<small>{id === "ally-02" ? "INTERCEPT: recharge sooner or keep control longer." : id === "ally-03" ? "HOLD: compare MEND timing against healing-free, disruption-safe shelter. MEDIC + STEADY HAND in V2 adds 8 base healing at the cooldown floor." : "RECOVER / INTERCEPT: choose objective mobility or a longer-range companion A2."} Foundation 8/8 is complete. Veteran and Field options above are alternatives, not stacked bonuses.</small></details> : null}
                {proof ? <details className="t-growth-delta t-sq-mastery-detail" aria-label="Saved Pack Mastery power proof"><summary>Inspect saved power proof</summary><small>POWER PROOF · {proof.comparison}</small>{proof.changes.map(change => <b key={change}>{change}</b>)}</details> : null}
                <details className="t-detail t-mastery-detail">
                  <summary>{m.stage >= 3 ? "Specialization" : "Ability details"}</summary>
                  <p>{m.stage >= 2 ? "TRAINED" : "AT 3 MASTERY"}: {def.trained.name} / {def.trained.copy}</p>
                  {m.stage >= 3 ? (
                    <>
                      <div className="t-brief-actions">
                        {(["A", "B"] as const).map((choice) => (
                          <button
                            key={choice}
                            type="button"
                            className={`t-btn ${m.selected === choice ? "t-btn-primary" : ""}`}
                            aria-pressed={m.selected === choice}
                            disabled={pending || locked}
                            onClick={() => void select(id, choice)}
                          >
                            {def.options[choice].name}{m.selected === choice ? " / ACTIVE" : ""}
                          </button>
                        ))}
                      </div>
                      {(["A", "B"] as const).map((choice) => <p key={choice}><small>{def.options[choice].name}: {id === "ally-03" && choice === "A" && progression?.playerGrowth?.version === 2 ? "MEND cooldown -1, floor 1. With MEDIC at the floor: +8 base healing instead." : id.startsWith("pet:") && choice === "A" ? "Your companion’s second ability reaches 1 cell farther." : def.options[choice].copy}</small></p>)}
                    </>
                  ) : (
                    <p><small>Specializations unlock at 8 Mastery.</small></p>
                  )}
                </details>
                {locked ? <small className="t-mastery-locked">Finish this companion's current run before changing specialization.</small> : null}
              </div>
            </article>
          );
        })}
      </div>

      {!pet ? <small className="t-pack-pet-note">Equip a PET to add it to Pack Mastery.</small> : null}
    </section>
  );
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
