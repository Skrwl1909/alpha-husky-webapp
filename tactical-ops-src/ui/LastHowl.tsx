import { parseAcceptedPowerDisplay } from "../host/acceptedPower";
import { useEffect, useState } from "react";
import type { LastHowlScore, LastHowlView } from "../combat/lastHowlAuthority";
import { getHost } from "../host/bridge";
import { useBattleStore } from "../store/battleStore";
import { buildIdentity } from "./skillEffectView";
import { LastHowlRewards, lastHowlWeekEnds } from "./lastHowlRewards";
import { useRewardCatalog, type RewardGuideModel } from "../host/useRewardCatalog";

const materials = [["bones","Bones"],["scrap","Scrap"],["rune_dust","Rune Dust"]] as const;
type SupplyState = {status:"loading"|"unknown"|"off"} | {
  status:"on"; week:string; reset:number; amounts:string[]|null; rows:{label:string;claimed:boolean|null}[];
};

function supplyFromCatalog(model: RewardGuideModel): SupplyState {
  if (!model.availability.lastHowlMode || !model.availability.lastHowlRewards) return {status:"off"};
  const id = "tactical:last-howl";
  if (model.source(id)?.status !== "conditional") return {status:"unknown"};
  const offers = model.offersForSource(id).filter(row => row.status === "conditional");
  const supply = offers.find(row => row.id === id+":top-runs");
  const d = supply?.details;
  const reset = lastHowlWeekEnds(d?.currentWeek);
  if (reset === null || reset <= Date.now()) return {status:"unknown"};
  const accumulated = materials.map(([key,name]) => {
    const used = d?.weeklyEarned?.[key], limit = d?.weeklyLimit?.[key];
    return Number.isSafeInteger(used) && Number.isSafeInteger(limit) && used >= 0 && used <= limit
      ? `${used}/${limit} ${name}` : null;
  });
  const rows = [3,5,7,10].flatMap(wave => {
    const offer = offers.find(row => row.id === id+":milestone:"+wave && row.details.currentWeek === d.currentWeek);
    if (!offer) return [];
    const bonus = offer.grants.map(grant => {
      const reward = model.reward(grant.rewardId);
      return reward && materials.some(([key]) => key === reward.key) && grant.quantityKind === "fixed" && grant.amount > 0
        ? `${grant.amount} ${reward.name}` : null;
    }).filter(Boolean);
    return bonus.length === offer.grants.length ? [{label:`Wave ${wave}: ${bonus.join(" · ")}`,claimed:offer.progress?.claimed ?? null}] : [];
  });
  return {status:"on",week:d.currentWeek,reset,amounts:accumulated.every(x=>x!==null)?accumulated:null,rows};
}

function LastHowlWeeklySupply() {
  const {state,check}=useRewardCatalog();
  const [,recheck]=useState(0);
  const supply=state.status==="ready" ? supplyFromCatalog(state.model) : null;
  const reset=supply?.status==="on" ? supply.reset : null;
  useEffect(()=>{
    if (reset===null || reset<=Date.now()) return;
    const timer=window.setTimeout(()=>recheck(n=>n+1),reset-Date.now());
    return ()=>window.clearTimeout(timer);
  },[reset]);
  const fresh=supply?.status==="on" && supply.reset>Date.now() ? supply : null;
  return <>
    <button className="t-btn" type="button" disabled={state.status==="loading"} onClick={()=>void check()}>CHECK WEEKLY SUPPLY</button>
    <div role="status" aria-label="Last Howl weekly supply">
      {state.status==="loading" ? <p>Checking the Reward Guide…</p> : null}
      {supply?.status==="off" ? <p>The server reports that new Last Howl rewards are disabled. Existing records are unaffected.</p> : null}
      {state.status==="error" || supply?.status==="unknown" || supply?.status==="on" && !fresh ? <p>Current supply could not be confirmed. Check again before deploying.</p> : null}
      {fresh ? <>
        <p>Weekly supply rules are enabled. The server confirms eligibility when a new run is accepted.</p>
        <p>{fresh.week} · Resets {new Date(fresh.reset).toISOString().slice(0,10)} at 00:00 UTC.</p>
        <p>{fresh.amounts ? `Earned this week: ${fresh.amounts.join(" · ")}.` : "No confirmed weekly totals were supplied. This does not mean zero earned."}</p>
        {fresh.rows.length ? <ul>{fresh.rows.map((row)=><li key={row.label}>{row.label} · {row.claimed===true?"claimed":row.claimed===false?"not claimed":"claim status unavailable"}</li>)}</ul> : null}
      </> : null}
    </div>
  </>;
}

function PersonalBest({ best }: { best: LastHowlScore | null }) {
  return <p>PERSONAL BEST {best ? `· ${best.completedWaves} WAVES · ${best.kills} KILLS` : "· —"}</p>;
}

export function LastHowlCard() {
  const summary = useBattleStore(s => s.progression?.lastHowl);
  const open = useBattleStore(s => s.openLastHowl);
  const busy = useBattleStore(s => s.busy || s.progressionStatus === "loading");
  if (!summary) return null;
  const active = summary.status === "ACTIVE";
  const paused = summary.newStartsEnabled === false;
  if (paused && !active) return null;
  const acceptedPower = parseAcceptedPowerDisplay(summary.acceptedPower);
  return <section className="t-panel t-last-howl-card t-cdv2-operation" aria-label="Last Howl" data-run-status={active ? "active" : "ready"}>
    <img className="t-cdv2-operation-scene" src="/images/tactical_ops/presentation/war_table_v2/war_table_last_howl_v1.webp" alt="" aria-hidden="true" loading="lazy" decoding="async" onError={event => { const image = event.currentTarget; if (image.dataset.fallback) image.hidden = true; else { image.dataset.fallback = "1"; image.src = "/images/tactical_ops/presentation/command_deck/operations/alpha_wartable_fracture_front_v1.webp"; } }} />
    <div className="t-cdv2-operation-content">
      <div className="t-cdv2-operation-top"><span className="t-cdv2-overline">ENDLESS PROTOCOL <i aria-hidden="true" /> {active ? "RUN ACTIVE" : "SURVIVAL OPERATION"}</span>
        <img src="/images/tactical_ops/presentation/command_deck/mission_emblems/alpha_emblem_survive_v1_256.webp" alt="" aria-hidden="true" decoding="async" />
      </div>
      <h2>LAST HOWL <span>· ENDLESS</span></h2>
      <p className="t-cdv2-operation-line">Survive the waves. Outlast your record.</p>
      <div className="t-cdv2-operation-record" aria-label="Personal best">
        <span><small>BEST WAVES</small><strong>{summary.best?.completedWaves ?? "—"}</strong></span>
        <span><small>BEST KILLS</small><strong>{summary.best?.kills ?? "—"}</strong></span>
        <span className="t-cdv2-record-badge">{active ? "IN PROGRESS" : "ENDLESS RUN"}</span>
      </div>
      <p className="t-cdv2-build-note">{paused ? "This run is paused, but it is still active. Review it to keep it or explicitly abandon it."
        : active ? "Resume with the build saved at deployment." : "New deployment · uses your current saved skills."}</p>
      <details className="t-detail">
        <summary>Run goals &amp; reward rules</summary>
        <p>{summary.best ? <>Personal challenge: clear wave {summary.best.completedWaves + 1} to improve your waves record.</>
          : "Personal challenge: finish a run to set your first survival record."}</p>
        <LastHowlWeeklySupply />
        <p>Last Result shows what was confirmed for that run, not your live balance.</p>
        <p>When a run is eligible for weekly supply, finish with at least 3 waves cleared. Only the best three runs earn supply; a better run pays the difference. Milestones at waves 3, 5, 7 and 10 pay once per week.</p>
        <p>Weekly cap: 96 Bones, 25 Scrap, 2 Rune Dust. The week starts Monday at 00:00 UTC; an eligible run counts toward the week it started. Abandoning pays nothing. Scrap and Rune Dust can go toward equipment upgrades in Forge.</p>
      </details>
      {active && acceptedPower ? <dl className="t-run-power-inline" aria-label="Server-confirmed combat power" data-power-source="accepted-meaningful-power">
        <div><dt>POWER V1 (TEST)</dt><dd>LOCKED</dd></div>
        {(["hp","atk","def","spd"] as const).map(stat => <div key={stat}><dt>{stat.toUpperCase()}</dt><dd>{acceptedPower.alpha[stat]}</dd></div>)}
      </dl> : null}
    </div>
    <div className="t-last-howl-actions t-cdv2-operation-actions">
      <button type="button" className="t-btn t-btn-primary" disabled={busy}
        onClick={() => void open(active ? "state" : "start", summary.runId)}>
        {paused ? "REVIEW PAUSED RUN" : active ? "RESUME" : "DEPLOY"}<span aria-hidden="true">↗</span>
      </button>
      {summary.runId && !active ? <button type="button" className="t-btn" disabled={busy}
        onClick={() => void open("state", summary.runId)}>LAST RESULT</button> : null}
    </div>
  </section>;
}

export function LastHowlHud({ view }: { view: LastHowlView }) {
  const acceptedPower = parseAcceptedPowerDisplay(view.acceptedPower);
  const battle = useBattleStore(s => s.battle);
  const busy = useBattleStore(s => s.busy);
  const error = useBattleStore(s => s.progressionError);
  const paused = useBattleStore(s => s.progression?.lastHowl?.newStartsEnabled === false);
  const abandon = useBattleStore(s => s.abandonLastHowl);
  const leave = useBattleStore(s => s.backToHub);
  const [confirm, setConfirm] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const eliteSignal = view.eliteEntries.length > 0;
  useEffect(() => {
    setAnnouncement(`WAVE ${view.wave}${eliteSignal ? " · ELITE SIGNAL DETECTED" : ""}`);
    const timer = window.setTimeout(() => setAnnouncement(""), 1800);
    return () => window.clearTimeout(timer);
  }, [view.wave, eliteSignal]);
  const squad = battle.units.filter(u => u.team === "ally");
  const standing = squad.filter(u => !u.defeated).length;
  const pet = squad.find(unit => unit.defId.startsWith("pet:") && (unit.recoverRange ?? 1) > 1);
  return <div className="t-hud-card t-last-howl-hud" data-wave={view.wave}>
    <div className="t-last-howl-stats"><b>WAVE {view.wave}</b><b>KILLS {view.kills}</b><span>SQUAD {standing}/{squad.length}</span></div>
    {acceptedPower ? <dl className="t-run-power-inline" aria-label="Server-confirmed combat power" data-power-source="accepted-meaningful-power">
      {(["hp","atk","def","spd"] as const).map(stat => <div key={stat}><dt>{stat.toUpperCase()}</dt><dd>{acceptedPower.alpha[stat]}</dd></div>)}
    </dl> : null}
    {pet && view.wave === 1 ? <small>PET · {buildIdentity(pet, undefined, false)}</small> : null}
    {paused ? <p role="status">Last Howl is paused. You can exit without changing the save, or explicitly abandon the run.</p> : null}
    <div className="t-last-howl-controls">
      <small>{eliteSignal ? "ELITE SIGNAL DETECTED" : `NEXT ELITE ${view.nextElite}`}</small>
      <button type="button" className="t-btn" onClick={leave}>EXIT</button>
      <button type="button" className="t-btn" disabled={busy} aria-expanded={confirm} aria-controls="t-last-howl-abandon-confirm" onClick={() => setConfirm(!confirm)}>{confirm ? "CANCEL" : "ABANDON RUN"}</button>
    </div>
    {confirm ? <div className="t-last-howl-confirm" id="t-last-howl-abandon-confirm" role="group" aria-label="Confirm abandoning Last Howl"><span>End this run without a record?</span>
      <button type="button" className="t-btn" disabled={busy} onClick={() => { setConfirm(false); void abandon(); }}>CONFIRM ABANDON</button>
    </div> : null}
    <span className="t-last-howl-sr" role="status">{announcement}</span>
    {error ? <small role="alert">{error}</small> : null}
  </div>;
}

export function LastHowlResults({ view, reviewSpecialOps }: { view: LastHowlView; reviewSpecialOps?: () => void }) {
  const open = useBattleStore(s => s.openLastHowl);
  const [previewRun, setPreviewRun] = useState<string | null>(null);
  const preview = previewRun === view.runId;
  const [checking, setChecking] = useState(false);
  const [availabilityError, setAvailabilityError] = useState(false);
  const busy = useBattleStore(s => s.busy);
  const error = useBattleStore(s => s.progressionError);
  const leave = useBattleStore(s => s.backToHub);
  const forge = getHost().openForge;
  const canStart = useBattleStore(s => Boolean(s.progression?.lastHowl && s.progression.lastHowl.newStartsEnabled !== false && (s.progression.lastHowl.status !== "ACTIVE" || s.progression.lastHowl.runId === view.runId)));
  const waveGoal = view.best && Number.isSafeInteger(view.best.completedWaves) && view.best.completedWaves >= 0
    ? view.best.completedWaves + 1 : null;
  async function deployNext() {
    if (checking || busy) return;
    setChecking(true);
    setAvailabilityError(false);
    try {
      await useBattleStore.getState().loadFoundationProgression();
      const state = useBattleStore.getState();
      if (state.screen !== "results" || state.lastHowl?.runId !== view.runId) return;
      const summary = state.progression?.lastHowl;
      if (state.progressionStatus !== "ready" || !summary || summary.newStartsEnabled === false || summary.status === "ACTIVE") {
        setAvailabilityError(true);
        return;
      }
      await open("start", view.runId);
    } finally {
      setChecking(false);
    }
  }
  return <div className="t-fill t-last-howl-results"><section className="t-panel">
    <h1>LAST HOWL</h1>
    <p>{view.status === "ABANDONED" ? "RUN ABANDONED" : "SQUAD DOWN"}</p>
    <dl>
      <div><dt>WAVES CLEARED</dt><dd>{view.completedWaves}</dd></div>
      <div><dt>KILLS</dt><dd>{view.kills}</dd></div>
      <div><dt>ELITES</dt><dd>{view.eliteKills}</dd></div>
    </dl>
    {view.newRecord ? <strong>NEW RECORD</strong> : null}
    <PersonalBest best={view.best} />
    <LastHowlRewards value={(view as unknown as { rewards?: unknown }).rewards} runId={view.runId} waves={view.completedWaves} abandoned={view.status === "ABANDONED"} />
    {error ? <p role="alert">{error}</p> : null}
    {availabilityError ? <p role="status">A new Last Howl run could not be confirmed. Return to Special Operations or check again.</p> : null}
    <div className="t-last-howl-actions">
      {canStart && !preview ? <button type="button" className="t-btn t-btn-primary" disabled={busy} onClick={() => setPreviewRun(view.runId)}>PREVIEW NEXT RUN</button> : null}
      {canStart && preview ? <section className="t-panel" aria-label="Next Last Howl run">
        <strong>{waveGoal !== null ? `Next goal: clear wave ${waveGoal}` : "Next goal: set a personal best"}</strong>
        <p>{waveGoal !== null ? "Clear that wave to beat your recorded wave count." : "Survive as many waves as you can."} The next run starts at wave 1.</p>
        <button type="button" className="t-btn t-btn-primary" disabled={busy || checking} onClick={() => void deployNext()}>{checking ? "CHECKING AVAILABILITY…" : "DEPLOY NEXT RUN"}</button>
        <button type="button" className="t-btn" disabled={busy || checking} onClick={() => setPreviewRun(null)}>CANCEL PREVIEW</button>
      </section> : null}
      <button type="button" className="t-btn" disabled={!forge} onClick={forge}>UPGRADE IN FORGE</button>
      <button type="button" className="t-btn" disabled={busy} onClick={reviewSpecialOps ?? leave}>{reviewSpecialOps ? "SPECIAL OPERATIONS" : "WAR TABLE"}</button>
    </div>
  </section></div>;
}
