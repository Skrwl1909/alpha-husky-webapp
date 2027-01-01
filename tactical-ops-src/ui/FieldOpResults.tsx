import { FIELD_OPTIONS } from "../data/fieldMastery";
import { contractName, FIELD_HONOR, REACH_REND_TRADEOFF } from "../data/fieldContracts";
import type { FieldLegacyMilestone } from "../data/fieldLegacy";
import { useEffect, useState, type ReactNode } from "react";
import { Check, Shield, AlertTriangle, ShieldCheck, Hammer, ArrowRight } from "lucide-react";
import type { FieldResult } from "../data/fieldOps";
import { fieldResultPurpose } from "./returnPurpose";
import type { FieldLossAdvice } from "./fieldLossAdvice";
import { masteryReceiptLabel } from "./masteryPresentation";
import { veteranReceiptReason } from "../data/progressionOpportunity";
import { recordedImpact } from "./afterActionImpact";
import { CommanderPortrait } from "./PlayerIdentity";
import { tacticalActionImageForSkill } from "./tacticalActionIcons";
import { getHost, type ForgeUpgrade } from "../host/bridge";
import { TacticalLootReveal, TacticalHonorsCollection, PermanentHonorReveal, RewardMaterials, SpoilsHeading } from "./TacticalLootHonors";
import { legacyCurrencyRewards, parseLootHonors } from "../data/lootHonors";
import { takeRewardBeat } from "./rewardPresentation";
import { OperationPlate, OperationRecord } from "./OperationPresentation";
import { FrontierOperationImpact } from "./FrontierOperationImpact";
import { sectorForMission } from "./frontierOperationImpact";

function LegacyRewardReveal({milestone}:{milestone:FieldLegacyMilestone|null}) {
  if (!milestone || milestone.status==="UNAVAILABLE") return null;
  if (milestone.kind==="FIRST_RECOVERY_SUPPLY") return milestone.status==="AWARDED"
    ? <section className="t-fr-consequence t-fr-legacy" data-legacy="first-awarded" aria-label="Confirmed First Recovery Supply">
        <span className="t-kicker">FIELD LEGACY · FIRST RECOVERY</span>
        <strong>+12 SCRAP</strong>
        <p>Saved · Ready for Forge.</p>
      </section>
    : <section className="t-fr-consequence t-fr-legacy t-fr-legacy-history" data-legacy="first-previously-awarded" aria-label="First Recovery Supply previously awarded">
        <span className="t-kicker">FIELD LEGACY</span>
        <strong>SUPPLY ALREADY CLAIMED</strong>
        <p>One-time grant on record · +0 Scrap this run.</p>
      </section>;
  const {record,status}=milestone;
  return <section className="t-fr-consequence t-fr-legacy" data-legacy={status==="AWARDED"?"veteran-awarded":status==="IMPROVED"?"veteran-improved":"veteran-record"} aria-label="Confirmed Veteran Service Distinction">
    <span className="t-kicker">FIELD LEGACY · VETERAN SERVICE</span>
    <strong>{status==="AWARDED"?"WEEKLY DISTINCTION EARNED":status==="IMPROVED"?"PERSONAL BEST IMPROVED":"WEEKLY DISTINCTION RECORDED"}</strong>
    <p>{record.utcWeek} · {record.squadStanding}/3 standing · {record.bestRounds} rounds</p>
    <small>{status==="ALREADY_AWARDED"?"Existing weekly best preserved. No new award.":"Server-confirmed service record. No EXP or currency awarded."}</small>
  </section>;
}

function NextForgeUpgrade() {
  const forge = getHost().forge;
  const [upgrade, setUpgrade] = useState<ForgeUpgrade | null | "unavailable" | "loading">("loading");
  useEffect(() => {
    if (!forge) return;
    let current = true;
    forge.nextUpgrade().then(
      result => { if (current) setUpgrade(result); },
      () => { if (current) setUpgrade("unavailable"); },
    );
    return () => { current = false; };
  }, [forge]);

  const rows = upgrade && typeof upgrade === "object" ? upgrade.rows : [];
  const materialsKnown = rows.length > 0;
  const materialsReady = materialsKnown && rows.every(row => row.missing <= 0);
  const missingMaterials = materialsKnown ? rows.filter(row => row.missing > 0) : [];
  const inspectInventory = missingMaterials.some(row => row.label === "Scrap" || row.label === "Rune Dust")
    ? getHost().openInventory : undefined;
  return <section className="t-fr-consequence t-fr-forge" aria-label="Next Forge upgrade"
    data-materials={materialsKnown ? (materialsReady ? "ready" : "needed") : "unknown"}>
    <span className="t-kicker">NEXT UPGRADE</span>
    {forge && upgrade && typeof upgrade === "object" ? <>
      <div className="t-fr-forge-head">
        <span className="t-fr-forge-symbol" data-rarity={upgrade.rarity || "common"} aria-hidden="true">
          <Hammer />
          {upgrade.imageUrl ? <img key={upgrade.key + ":" + upgrade.imageUrl} className="t-fr-forge-item-art"
            src={upgrade.imageUrl} alt="" loading="lazy" decoding="async"
            onError={event => { event.currentTarget.hidden = true; }} /> : null}
        </span>
        <div className="t-fr-forge-identity">
          <strong>{upgrade.name} · ★{upgrade.stars}</strong>
          <span className="t-fr-forge-readiness">{materialsKnown ? (materialsReady ? "READY TO UPGRADE" : "MATERIALS MISSING") : "CHECK MATERIALS IN FORGE"}</span>
        </div>
      </div>
      <ul>{upgrade.rows.map(row => <li key={row.label} data-ready={row.missing <= 0 ? "yes" : "no"}>
        <span>{row.label} <b>{row.have.toLocaleString()} / {row.need.toLocaleString()}</b></span>
        {row.missing > 0 ? <small>Missing {row.missing.toLocaleString()}</small> : null}
      </li>)}</ul>
      <button type="button" className="t-btn" onClick={() => forge.openUpgrade(upgrade.key)}>{materialsReady ? "UPGRADE IN FORGE" : "VIEW UPGRADE IN FORGE"}</button>
      {materialsKnown && !materialsReady && getHost().openRewardGuide ? <button type="button" className="t-fr-forge-inventory" onClick={() => getHost().openRewardGuide?.()}>FIND MATERIAL SOURCES <ArrowRight aria-hidden="true" /></button>
      : inspectInventory ? <button type="button" className="t-fr-forge-inventory" onClick={() => inspectInventory()}>CHECK INVENTORY <ArrowRight aria-hidden="true" /></button> : null}
    </> : <p role="status">{!forge || upgrade === "unavailable" ? "Forge details are unavailable. You can still choose your next operation."
      : upgrade === null ? "No equipped upgrade could be confirmed."
      : "Checking equipped gear and materials…"}</p>}
  </section>;
}

/** Presentation only. Receipt ownership is checked by Results before passing it here. */
export function FieldOpResults({ victory, missionName, plate, receipt, milestone, pending, error, failure,
  consequence, nextObjective, reachRendNext, actions, children, defeatAdvice }: {
  victory: boolean; missionName: string; plate: string; receipt: FieldResult | null; milestone: FieldLegacyMilestone | null;
  pending: boolean; error: string | null; failure: string;
  consequence: { label: string; detail: string } | null;
  nextObjective?: string;
  reachRendNext?: string;
  defeatAdvice?: FieldLossAdvice | null;
  actions: ReactNode; children: ReactNode;
}) {
  const enhanced = parseLootHonors(receipt?.lootAndHonors,receipt?.runId??null,receipt?.missionId??null,receipt?.victory===true);
  const beatKey = receipt?.victory && enhanced.state === "absent" ? `field:${receipt.runId}` : null;
  const [confirmedBeat,setConfirmedBeat] = useState<string | null>(null);
  useEffect(() => {
    if (!beatKey || !takeRewardBeat(beatKey)) return;
    setConfirmedBeat(beatKey);
    const timer = window.setTimeout(() => setConfirmedBeat(null), 400);
    return () => window.clearTimeout(timer);
  },[beatKey]);
  const award = receipt?.victory ? receipt.contractAward : undefined;
  const reachReward = award?.reward === "reach-rend";
  const rewardIcon = reachReward ? tacticalActionImageForSkill("alpha-reach-rend") : null;
  const state = receipt ? "confirmed" : pending ? "pending" : error ? "failed" : "unrecorded";
  const meaning = receipt ? fieldResultPurpose(receipt) : null;
  const tacticalOnly = receipt?.rewardAmountsAvailable !== false && receipt?.xpGranted === 0 && receipt.bonesGranted === 0;
  const amountsAvailable = enhanced.state === "absent" && receipt && (receipt.victory || tacticalOnly) && receipt.rewardAmountsAvailable !== false &&
    Number.isSafeInteger(receipt.xpGranted) && receipt.xpGranted >= 0 &&
    Number.isSafeInteger(receipt.bonesGranted) && receipt.bonesGranted >= 0;
  const nativeScrap = receipt?.victory && milestone?.runId === receipt.runId &&
    milestone.kind === "FIRST_RECOVERY_SUPPLY" && milestone.status === "AWARDED" ? milestone.award.scrap : 0;
  const materialRows = enhanced.state === "absent" ? legacyCurrencyRewards(receipt) : [];
  if (nativeScrap > 0 && enhanced.state === "absent") {
    const scrap = materialRows.find(row => row.kind === "scrap");
    if (scrap) scrap.amount += nativeScrap;
    else materialRows.push({kind:"scrap",amount:nativeScrap});
  }
  const payout = receipt?.victory && materialRows.some(row => row.amount > 0) ? receipt : null;
  // Read-only presentation priority. No estimated thresholds or local-outcome rewards.
  const masteryMilestone = receipt?.masteryChanges?.find(change => change.veteran?.unlocked || change.stage > change.beforeStage);
  const masteryMilestoneName = masteryMilestone ? masteryReceiptLabel(masteryMilestone) : null;
  const rankAdvance = receipt && receipt.rankAfter > receipt.rankBefore;
  const hasProgressionMilestone = Boolean(award?.reward || receipt?.veteranCareer?.unlocked || rankAdvance || masteryMilestone);
  const careerAdvance = receipt?.veteranCareer && receipt.veteranCareer.after > receipt.veteranCareer.before;
  const masteryGain = receipt?.masteryChanges?.some(change => change.gained > 0);
  // Only show confirmed, meaningful movement in an existing companion track.
  // Foundation 8 is one track, not completion of all Mastery.
  const masteryProgress = receipt?.victory ? (receipt.masteryChanges??[]).flatMap(change=>{
    const name=masteryReceiptLabel(change);
    if(!name)return [];
    if(change.veteran && Number.isInteger(change.veteran.before)&&Number.isInteger(change.veteran.after)&&change.veteran.after>change.veteran.before&&change.veteran.after<=12&&change.veteran.before>=0)
      return [{id:change.unitId,name,track:"Veteran",progress:change.veteran.after,maximum:12,gained:change.veteran.after-change.veteran.before}];
    if(Number.isInteger(change.progress)&&Number.isInteger(change.gained)&&change.gained>0&&change.progress>=change.gained&&change.progress<=8)
      return [{id:change.unitId,name,track:"Foundation",progress:change.progress,maximum:8,gained:change.gained}];
    return [];
  }):[];
  const missionImpact = receipt ? recordedImpact(receipt, consequence) : null;
  const impact = award ? null : missionImpact;
  const confirmedPressureDelta = receipt?.victory === true && impact?.kind === "world" && receipt.regionalApplied &&
    Number.isInteger(receipt.pressureBefore) && Number.isInteger(receipt.pressureAfter) &&
    receipt.pressureBefore >= 0 && receipt.pressureAfter >= 0 && receipt.pressureBefore !== receipt.pressureAfter;
  // The dedicated before/after tiles already show this exact confirmed pair.
  // Keep the gameplay effect sentence, without printing the pressure values twice.
  const pressurePrefix = confirmedPressureDelta && receipt ? `Pressure ${receipt.pressureBefore} → ${receipt.pressureAfter}. ` : null;
  const impactDetail = pressurePrefix && impact?.detail.startsWith(pressurePrefix)
    ? impact.detail.slice(pressurePrefix.length) : impact?.detail;
  const achievement = receipt?.veteranCareer?.unlocked ? "VETERAN EARNED"
    : rankAdvance ? `RANK ${receipt.rankAfter} EARNED`
    : masteryMilestone ? (masteryMilestoneName ? `${masteryMilestoneName} · ${masteryMilestone.veteran?.unlocked ? "VETERAN" : `STAGE ${masteryMilestone.stage}`}` : "MASTERY RECORD UPDATED")
    : careerAdvance ? "VETERAN CAREER ADVANCED"
    : masteryGain ? "PACK MASTERY RECORDED"
    : receipt && receipt.progressEarned > 0 ? `+${receipt.progressEarned} COMMANDER ${receipt.progressEarned === 1 ? "POINT" : "POINTS"}`
    : "RUN RECORDED";
  const progressOnly = impact?.kind === "recorded" && (masteryGain || (receipt?.progressEarned ?? 0) > 0);
  const majorUnlock = award?.reward === "field-tested" ? `FIELD HONOR · ${FIELD_HONOR}`
    : receipt?.veteranCareer?.unlocked || rankAdvance || masteryMilestone ? achievement : null;
  const primaryAction = <div className="t-brief-actions t-result-actions">{actions}</div>;
  return <div className={`t-modal t-panel t-results t-field-results ${victory ? "is-victory" : "is-failure"}`} data-reach-reward={reachReward || undefined} data-recording={state} data-milestone={hasProgressionMilestone ? "confirmed" : undefined}>
    {reachReward ? <section className="t-fr-reach-reward" aria-label="Confirmed field contract">
      <div className="t-fr-reward-commander" aria-label="Your equipped Alpha"><CommanderPortrait variant="full-body" /></div>
      <div className="t-fr-reward-copy">
        <span className="t-kicker">VICTORY · ALPHA / A2</span>
        {rewardIcon ? <img className="t-fr-reward-icon" src={rewardIcon} alt="" /> : null}
        <h2>Reach Rend</h2>
        <strong>Unlocked</strong>
        <p className="t-fr-reward-stats">{REACH_REND_TRADEOFF}</p>
        <p>{reachRendNext}</p>
        {nextObjective ? <p>{nextObjective}</p> : null}
        {primaryAction}
        <small>{missionName} · {contractName(award.id)} completed · {award.count}/3</small>
      </div>
    </section> : <OperationPlate frame={`t-outcome-hero${victory ? " t-fr-triumph" : ""}`} title={victory ? "VICTORY" : "DEFEAT"}
        context={missionName} art={<img className="t-results-plate" src={plate} alt="" aria-hidden="true" />}
        badge={victory ? <span className="t-fr-triumph-emblem" aria-hidden="true"><ShieldCheck /></span> : null}>
        {!victory ? <p className="t-fr-outcome">{failure}</p> : null}
      </OperationPlate>}
    <OperationRecord state={state} icon={receipt ? <Check aria-hidden="true" /> : state === "failed" ? <AlertTriangle aria-hidden="true" /> : <Shield aria-hidden="true" />} />
    {state === "failed" ? <p className="t-fr-error" role="alert">{error}</p> : null}
    {receipt && !receipt.victory && defeatAdvice ? <section className="t-fr-consequence" aria-label="Recorded tactical learning" data-field-loss-intel="courier">
      <span className="t-kicker">FIELD INTEL · COURIER ESCAPE</span>
      <strong>{defeatAdvice.evidence}</strong>
      <p>{defeatAdvice.action}</p>
      {defeatAdvice.kit.length ? <><small>DEPLOYED KIT · FOR REFERENCE</small>{defeatAdvice.kit.map(line=><p key={line}>{line}</p>)}</> : null}
    </section> : null}
    {receipt && enhanced.state === "absent" ? <section className={payout?"t-loot-reveal t-spoils-reveal t-field-spoils":"t-fr-consequence"} aria-label="Character payout">
      {payout ? <SpoilsHeading note="Confirmed payout"/>
        : <span className="t-kicker">{tacticalOnly ? "TACTICAL RESULT" : "CHARACTER PAYOUT"}</span>}
      {payout ? <div data-reward-impulse={beatKey && confirmedBeat === beatKey ? "yes" : undefined}>
        <RewardMaterials rewards={materialRows} field />
      </div> : <p>{tacticalOnly
          ? "No EXP or Bones awarded for this result." : "Character payout amounts are unavailable."}</p>}
    </section> : null}
    <TacticalLootReveal result={enhanced}/>
    {masteryProgress.length>0?<section className="t-spoils-mastery-progress" aria-label="Confirmed Mastery progress">
      <span>PACK MASTERY · PROGRESS RECORDED</span>
      {masteryProgress.map(row=><div key={row.id} className="t-spoils-mastery-row">
        <div><strong>{row.name} · {row.track}</strong><small>+{row.gained} · {row.progress}/{row.maximum}</small></div>
        <progress aria-label={row.name+" "+row.track+" progress"} value={row.progress} max={row.maximum}/>
      </div>)}
    </section>:null}
    {receipt?.victory && receipt.atlasPointsGranted === 1 ? <p className="t-reward-supply-note" data-atlas-first-clear="true">
      +1 SIGNAL ATLAS POINT · Lifetime first clear. Review your specialization in the War Table before deploying again.
    </p> : null}
    {receipt?.victory ? receipt.masteryChanges?.filter(change=>change.fieldMastery?.reason==="CAREER_RECORDED").map(change=>{
      const career=change.fieldMastery!, role=change.unitId==="ally-02"?"CNC":change.unitId==="ally-03"?"SHADOW":"PET";
      return <p key={change.unitId} className="t-reward-supply-note" data-field-career-receipt={change.unitId}>
        {role} · {career.unlocked?`FIELD OPTION UNLOCKED: ${FIELD_OPTIONS[role].name}`:career.fieldMaster?"FIELD MASTER EARNED":career.recognition.length?`SERVICE DISTINCTION · ${career.recognition.join(", ")}`:"FIELD MASTERY RECORDED"} · {career.after} service rotations · {career.missionIds.length}/6 Advanced operations
      </p>;
    }) : null}
    {receipt?.victory ? receipt.masteryChanges?.filter(change=>change.fieldMastery?.framework).map(change=>{
      const proof=change.fieldMastery!.framework!;
      return <p key={change.unitId} className="t-reward-supply-note" data-framework-receipt={change.unitId}>{change.unitId==="ally-02"?"CNC":"SHADOW"} · {proof.earned.replace("field-","").replaceAll("-"," ").replace(":"," · ")} · {proof.proofs.length}/6 career proofs{proof.unlocked?(change.unitId==="ally-02"?" · CLOSE WATCH UNLOCKED":" · REMOTE SHELTER UNLOCKED"):""}{proof.distinction?" · "+proof.distinction+" DISTINCTION":""}</p>;
    }) : null}
    {receipt?.victory?receipt.masteryChanges?.filter(x=>x.fieldMastery?.petFramework).map(x=>{const d=x.fieldMastery!.petFramework!;return <p key={x.unitId} className="t-reward-supply-note" data-pet-framework-receipt={x.unitId}>{d.role.toUpperCase()} · {d.proofs.length}/6 verified career proofs{d.unlocked?" · ROLE OPTION UNLOCKED":""}{d.distinction?" · "+d.distinction:""}</p>}):null}
    {receipt?.victory&&receipt.commanderFrameworkDelta?<p className="t-reward-supply-note" data-commander-framework-receipt>ALPHA · {receipt.commanderFrameworkDelta.proofs.length}/6 commander proofs{receipt.commanderFrameworkDelta.unlocked?" · DIRECTED SIGNAL UNLOCKED":""}{receipt.commanderFrameworkDelta.distinction?" · "+receipt.commanderFrameworkDelta.distinction+" FIELD DISTINCTION":""}</p>:null}
    {receipt?.victory && award?.reward === "field-tested" ? <PermanentHonorReveal key={receipt.runId} honorKey="field-tested"/> : null}
    {receipt?.firstUpgradeScrapGranted === 8 && receipt.victory ? <p className="t-reward-supply-note">First Upgrade Supply included · Rustfang Fangs upgrade in Forge.</p> : null}
    {receipt?.victory && milestone?.kind === "FIRST_RECOVERY_SUPPLY" && milestone.status === "AWARDED"
      ? <p className="t-reward-supply-note">First Recovery Supply recorded.</p>
      : receipt?.victory ? <LegacyRewardReveal milestone={milestone} /> : null}
    {award && !reachReward ? <section className="t-fr-consequence t-field-contract" aria-label="Confirmed field contract">
      <div className="t-kicker">{contractName(award.id)} completed · {award.count}/3</div>
      <strong className={majorUnlock ? "t-fr-major-unlock" : undefined}>{award.reward === "field-tested" ? `Field Honor earned · ${FIELD_HONOR}` : "One more contract unlocks Reach Rend"}</strong>
    </section> : null}
    {majorUnlock && !award && !impact ? <div className="t-fr-major-unlock">{majorUnlock}</div> : null}
    {receipt && impact ? <section className="t-fr-consequence t-fr-impact" data-impact-kind={impact.kind} data-impact-beat={impact.beat} aria-label="Confirmed gameplay consequence">
      <span className="t-fr-impact-overline">{confirmedPressureDelta ? "FIELD OPS IMPACT" : "OPERATION CONSEQUENCE"}</span>
      <strong className="t-fr-impact-title">{progressOnly ? achievement : impact.title}</strong>
      {confirmedPressureDelta ?
        <div className="t-fr-pressure-change" data-confirmed-pressure="true"
          aria-label={`Confirmed pressure ${receipt.pressureBefore} to ${receipt.pressureAfter}`}>
          <span><small>PRESSURE · BEFORE</small><strong>{receipt.pressureBefore}</strong></span>
          <ArrowRight aria-hidden="true" />
          <span><small>PRESSURE · AFTER</small><strong>{receipt.pressureAfter}</strong></span>
        </div> : null}
      <p>{progressOnly ? "Saved in your mission record." : impactDetail}</p>
      {impact.kind === "world" ? <small>Your Field Ops PvE pressure · separate from faction influence and territory control.</small> : null}
    </section> : null}
    {receipt ? sectorForMission(receipt.missionId) ? <FrontierOperationImpact key={receipt.runId} receipt={receipt} /> : <p className="t-fr-eligibility">This Field Op is outside the four Shattered Front sector objectives. Personal mission progression is separate.</p> : null}
    {receipt && !reachReward ? <div className="t-fr-next"><span className="t-kicker">WHAT’S NEXT</span>{nextObjective ? <p>{nextObjective}</p> : null}</div> : null}
    {!reachReward ? primaryAction : null}
    {(payout || (receipt?.victory && enhanced.state === "confirmed" && enhanced.receipt.currencies.some(row => row.amount > 0))) && !pending ? <NextForgeUpgrade key={receipt?.runId} /> : null}
    {receipt ? <details className="t-fr-ledger">
      <summary><span>MISSION RECORD</span><small>Commander · Veteran · Mastery · Rewards</small></summary>
      <section className="t-fr-earned" aria-label="Confirmed mission earnings">
        <div className="t-fr-spotlight">
          <span className="t-fr-insignia" aria-hidden="true">{receipt.rankAfter}</span>
          <div className="t-fr-spotlight-copy">
            <h3>{hasProgressionMilestone ? "MILESTONE CONFIRMED" : "RECORDED THIS RUN"}</h3>
            <strong className="t-fr-achievement">{achievement}</strong>
            <div className="t-fr-rank"><span>COMMANDER</span><strong>RANK {receipt.rankBefore !== receipt.rankAfter ? `${receipt.rankBefore} → ` : ""}{receipt.rankAfter}</strong>
              <small>{receipt.progressBefore} → {receipt.progressAfter} total points · rank shown by this receipt</small></div>
          </div>
        </div>
        {receipt.veteranCareer?.unlocked ? <p className="t-fr-delta" data-veteran-career-delta="true">VETERAN CAREER {receipt.veteranCareer.before} → {receipt.veteranCareer.after}/12 · RANK 4 · PACK EXTRACTION UNLOCKED</p> : null}
        {receipt.veteranCareer && !receipt.veteranCareer.unlocked ? <div className="t-pi-career" aria-label="Veteran Career progress" data-progress-identity="results">
          <div className="t-pi-career-head"><span>VETERAN CAREER · TOWARD RANK 4</span><strong data-veteran-career-delta="true">{receipt.veteranCareer.before !== receipt.veteranCareer.after ? `${receipt.veteranCareer.before} → ` : ''}{receipt.veteranCareer.after}/12</strong></div>
          <div className="t-pi-track" role="progressbar" aria-label="Veteran career credits" aria-valuemin={0} aria-valuemax={12} aria-valuenow={receipt.veteranCareer.after}><span style={{ width: `${Math.min(100, Math.max(0, receipt.veteranCareer.after / 12 * 100))}%` }} /></div>
          <p>{veteranReceiptReason(receipt.veteranCareer.reason)}</p>
          <small>Rank 4 also requires mission and objective diversity. Check the War Table for the next confirmed opportunity.</small>
        </div> : null}
        <dl className="t-fr-rewards">
          <div data-muted={!amountsAvailable || receipt.xpGranted === 0 ? "true" : undefined}><dt>EXP</dt><dd aria-label={amountsAvailable ? undefined : "EXP amount unavailable"}>{amountsAvailable ? `+${receipt.xpGranted}` : "—"}</dd></div>
          <div data-muted={!amountsAvailable || receipt.bonesGranted === 0 ? "true" : undefined}><dt>Bones</dt><dd aria-label={amountsAvailable ? undefined : "Bones amount unavailable"}>{amountsAvailable ? `+${receipt.bonesGranted}` : "—"}</dd></div>
          <div data-muted={receipt.progressEarned === 0 ? "true" : undefined}><dt>Commander points</dt><dd>+{receipt.progressEarned}</dd></div>
        </dl>
        {!amountsAvailable ? <p>{enhanced.state==="confirmed"?"See the confirmed rewards above.":enhanced.state==="replayed"?"Previously recorded receipt; no new payout.":"Character reward amounts were not supplied by this receipt."}</p> : null}
        <p className="t-fr-eligibility">{meaning?.exhausted}</p>
        {receipt.masteryChanges?.map(change => <p className="t-fr-delta" key={change.unitId}><strong>{masteryReceiptLabel(change) || "Unit identity unavailable"}</strong> {change.gained > 0 ? `+${change.gained} Mastery earned` : "No new Foundation Mastery"} · Foundation {change.progress}/8{change.beforeStage !== change.stage ? ` · Stage ${change.beforeStage} → ${change.stage}` : ""}{change.veteran && (change.veteran.unlocked || change.veteran.after > change.veteran.before) ? ` · Veteran ${change.veteran.before} → ${change.veteran.after}/12 · ${change.veteran.unlocked ? "New option unlocked" : veteranReceiptReason(change.veteran.reason)}` : ""}</p>)}
      </section>
    </details> : null}
    <TacticalHonorsCollection />
    <div className="t-fr-details">{children}</div>
  </div>;
}


/**
 * Receipt-truthful, compact aftermath for optional Lockdown / Pack Extraction.
 * The local victory is never confused with server-recorded permanent access.
 * Existing detailed evidence and gameplay actions are passed through unchanged.
 */
export function SpecialFieldOpResults({ victory, missionName, plate, receipt, milestone, pending, error, failure,
  kind, nextObjective, actions, children }: {
  victory: boolean; missionName: string; plate: string; receipt: FieldResult | null; milestone: FieldLegacyMilestone | null;
  pending: boolean; error: string | null; failure: string;
  kind: "lockdown" | "extraction"; nextObjective?: string; actions: ReactNode; children: ReactNode;
}) {
  const state = receipt ? "confirmed" : pending ? "pending" : error ? "failed" : "unrecorded";
  const enhanced = parseLootHonors(receipt?.lootAndHonors,receipt?.runId??null,receipt?.missionId??null,receipt?.victory===true);
  const lockdown = kind === "lockdown";
  const savedLockdownCompletion = lockdown && Boolean(receipt?.firstLockdownClear);
  const newLockdownMilestone = savedLockdownCompletion && receipt?.lockdownFirstClear === true;
  const plan = receipt?.lockdownPlan === "anchor" ? "ANCHOR" : receipt?.lockdownPlan === "crosslink" ? "CROSSLINK" : null;
  return <div className={`t-modal t-panel t-results t-field-results t-special-field-results ${victory ? "is-victory" : "is-failure"}`}
    data-special-result={kind} data-recording={state}
    data-milestone={newLockdownMilestone ? "confirmed" : undefined}>
    <OperationPlate frame="t-outcome-hero" title={victory ? "VICTORY" : "DEFEAT"} context={missionName}
      art={<img className="t-results-plate" src={plate} alt="" aria-hidden="true" />}>
      {!victory ? <p className="t-fr-outcome">{failure}</p> : null}
    </OperationPlate>
    <OperationRecord state={state} icon={receipt ? <Check aria-hidden="true" /> : state === "failed" ? <AlertTriangle aria-hidden="true" /> : <Shield aria-hidden="true" />} />
    {state === "failed" ? <p className="t-fr-error" role="alert">{error}</p> : null}
    {receipt ? <>
      <section className="t-special-achievement" aria-label="Server-confirmed special operation result">
        <span className="t-kicker">WHAT CHANGED</span>
        <strong>{savedLockdownCompletion ? "LOCKDOWN COMPLETION RECORDED" :
          lockdown ? "LOCKDOWN RUN RECORDED" : "PACK EXTRACTION RUN RECORDED"}</strong>
        <p>{savedLockdownCompletion ? newLockdownMilestone ? "Relay Mastery 1/1 · first completion saved permanently." : "Relay Mastery 1/1 · previously recorded completion preserved. No new progression reward." :
          lockdown ? `Optional practice accepted${plan ? ` · ${plan} plan` : ""}. No new currency or progression rewards.` :
          "Optional Veteran practice accepted. No currency, Commander, Veteran or Pack Mastery progress."}</p>
      </section>
      {receipt.victory ? <LegacyRewardReveal milestone={milestone} /> : null}
      <TacticalLootReveal result={enhanced}/>
      {receipt.victory && savedLockdownCompletion ? <PermanentHonorReveal key={receipt.runId} honorKey="relay_sentinel"/> : null}
      <div className="t-fr-next"><span className="t-kicker">WHAT’S NEXT</span>{nextObjective ? <p>{nextObjective}</p> : null}</div>
    </> : null}
    <div className="t-brief-actions t-result-actions">{actions}</div>
    <div className="t-fr-details">{children}</div>
  </div>;
}
