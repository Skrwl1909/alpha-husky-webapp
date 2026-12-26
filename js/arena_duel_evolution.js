/* Package 2: Pet Arena duel evolution. Presentation only. No combat simulation. */
(function (w) {
  "use strict";

  const FLAG_KEY = "ah.petArena.duelEvolution";
  const CSS_HREF = "/css/pet_arena_duel_evolution.css?v=pkg2-duel-evolution-v3";
  const LOADER_SRC = "/js/ah_gsap_loader_v1.js";
  const STATS = [
    ["strength", "str", "Strength"],
    ["agility", "agi", "Agility"],
    ["defense", "def", "Defense"],
    ["vitality", "vit", "Vitality"],
    ["intelligence", "int", "Intelligence"],
    ["luck", "luk", "Luck"]
  ];
  const PASSIVES = Object.freeze({
    savage_execute: {
      name: "Savage Execute",
      why: "Savage Execute added damage because the target was at 30% HP or less."
    },
    iron_fur: {
      name: "Iron Fur",
      why: "Iron Fur reduced the damage this companion received. This is damage reduction, not a separate shield pool."
    },
    blood_rage: {
      name: "Blood Rage",
      why: "Blood Rage increased critical damage on this confirmed critical hit."
    },
    phantom_step: {
      name: "Phantom Step",
      why: "Phantom Step raised this companion’s dodge, so the incoming attack missed."
    },
    backstab: {
      name: "Backstab",
      why: "Backstab increased damage because this action was in the first 2 rounds."
    },
    venom_fang: {
      name: "Venom Fang",
      why: "Venom Fang applied poison to the target. Later poison ticks are recorded separately."
    },
    void_howl: {
      name: "Void Howl",
      why: "Void Howl added armor penetration on this attack, in addition to base penetration."
    },
    soul_drain: {
      name: "Soul Drain",
      why: "The replay records Soul Drain healing. HP bars show the confirmed change."
    },
    glitch_burst: {
      name: "Glitch Burst",
      why: "Glitch Burst added bonus damage after the confirmed hit."
    },
    poison_tick: {
      name: "Poison tick",
      why: "Recorded poison damaged the acting companion at the start of this action."
    }
  });

  const text = val => String(val ?? "");
  const e = val => text(val).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const integer = val => Number.isSafeInteger(val) && val >= 0 ? val : null;
  const reduced = () => w.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
  const staticMotion = () => reduced() || document.hidden || document.documentElement.classList.contains("ah-perf-lite");

  function requested() {
    try {
      const query = new URLSearchParams(w.location.search || "");
      if (w.AH_PET_ARENA_DUEL_EVOLUTION === false || query.get("pkg2") === "0" || query.get("ahPkg2") === "0") return false;
      if (w.AH_PET_ARENA_DUEL_EVOLUTION === true || query.get("pkg2") === "1" || query.get("ahPkg2") === "1") return true;
      return w.localStorage?.getItem(FLAG_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function isActive() {
    return requested() && w.ArenaDuelEvolution?.ready === true;
  }

  function readStat(stats, longKey, shortKey) {
    if (!stats || typeof stats !== "object" || Array.isArray(stats)) return null;
    const value = Object.hasOwn(stats, longKey) ? stats[longKey] : stats[shortKey];
    return integer(value);
  }

  function statRows(stats, strict = false) {
    const rows = STATS.map(([longKey, shortKey, label]) => {
      const value = readStat(stats, longKey, shortKey);
      return value === null ? "" : `<div><dt>${label}</dt><dd>${value}</dd></div>`;
    }).filter(Boolean);
    return rows.length && (!strict || rows.length === STATS.length) ? `<dl class="pa-pkg2-stat-grid">${rows.join("")}</dl>` : "";
  }

  function rivalPreviewMarkup(preview, ownPet) {
    if (!preview || typeof preview !== "object") return "";
    const rivalStats = preview.stats && STATS.every(([key]) => Object.hasOwn(preview.stats,key) && integer(preview.stats[key]) !== null) ? statRows(preview.stats, true) : "";
    const ownStats = statRows(ownPet?.stats);
    const expires = integer(preview.expiresAt);
    const expiry = expires !== null && expires > 0
      ? `<p class="pa-muted">Preview expiry: ${e(new Date(expires * 1000).toLocaleString())}.</p>`
      : preview.expiresAt === null
        ? `<p class="pa-muted">Automatic defense. Rechecked on entry.</p>`
        : "";
    return `<section class="pa-pkg2-preview" data-pa-pkg2-preview>
      <h4>Rival combat snapshot</h4>
      <p class="pa-muted">Recorded async combat stats. Rival passive levels unavailable.</p>
      ${rivalStats || '<p class="pa-muted">Rival stats unavailable.</p>'}
      ${expiry}
      ${ownStats ? `<details class="pa-pkg2-own-stats pa-stats"><summary>Your equipped companion roster stats</summary>
        <p class="pa-muted">Your roster values use a different stat projection. Compare roles and build, not raw totals.</p>
        ${ownStats}</details>` : ""}
    </section>`;
  }

  function ownStatsMarkup(pet) {
    const rows = statRows(pet?.stats);
    if (!rows) return "";
    return `<details class="pa-pkg2-own-stats pa-stats" data-pa-pkg2-own-stats><summary>Current companion stats</summary>
      ${rows}
    </details>`;
  }

  const PURPOSE = Object.freeze({
    savage_execute: "Finisher: bonus damage against opponents at 30% HP or less.",
    iron_fur: "Protection: reduces incoming damage, not a shield pool.",
    blood_rage: "Burst: increases damage when a critical hit occurs.",
    phantom_step: "Evasion: increases base dodge before enemy counters.",
    backstab: "Opener: improves damage during the first two rounds.",
    venom_fang: "Attrition: poison damages opponents on later actions.",
    void_howl: "Armor counter: extra penetration beyond base penetration.",
    soul_drain: "Sustain: heals from damage dealt, capped at max HP.",
    glitch_burst: "Burst: chance for bonus damage after a hit."
  });
  function passiveHelpMarkup(row) {
    return Object.hasOwn(PURPOSE, row?.key)
      ? `<p class="pa-pkg2-passive-help" data-pa-pkg2-passive-help>${e(PURPOSE[row.key])}</p>`
      : "";
  }
  function icon(key) {
    return PASSIVES[key] && key !== "poison_tick"
      ? `<img class="pa-passive-icon" src="/images/pet_arena/v1/passives/${key}.webp" alt="" decoding="async" loading="lazy">`
      : `<span class="pa-passive-icon" aria-hidden="true"></span>`;
  }

  function sideName(battle, side) {
    const pet = side === "player" ? battle?.player : side === "opponent" ? battle?.opponent : null;
    return text(pet?.pet_name || pet?.name || (side === "player" ? "Your companion" : "Opponent"));
  }

  function explainEvent(battle, step) {
    const cards = [];
    const effects = Array.isArray(step?.effects) ? step.effects : [];
    const actualTag = key => effects.some(effect => effect && typeof effect === "object" && effect.key === key);
    if (step?.dodge === true && !actualTag("phantom_step")) {
      cards.push({key:"", title:"Dodge", why:"The recorded dodge succeeded. The strike dealt no damage."});
    } else if (step?.critical === true && integer(step.damage) > 0 && !actualTag("blood_rage")) {
      cards.push({key:"", title:"Critical hit", why:"The recorded action dealt critical damage."});
    }
    const seen = new Set();
    for (const effect of effects) {
      const key = typeof effect === "string" ? "" : effect?.key;
      const spec = key && Object.hasOwn(PASSIVES, key) ? PASSIVES[key] : null;
      if (!spec) {
        // Amount-only legacy replay fields are confirmed events, not proof of
        // a named passive. Do not infer passive activation or levels.
        const matchesTag = typeof effect === "string" && [["Poison applied","venom_fang"],["Glitch","glitch_burst"],["Healing","soul_drain"]].some(([prefix,tag])=>effect.startsWith(prefix+" · ") && actualTag(tag));
        if (typeof effect === "string" && effect && !matchesTag && !seen.has(effect)) {
          seen.add(effect);
          cards.push({key:"", title:effect, why:"Recorded replay effect. Its source passive is not confirmed here."});
        }
        continue;
      }
      if (!["player","opponent"].includes(effect.side)) continue;
      const identity = key + ":" + effect.side;
      if (seen.has(identity)) continue;
      seen.add(identity);
      const amount = integer(effect.amount);
      cards.push({key, title:spec.name,
        why:sideName(battle, effect.side) + ": " + spec.why + (amount === null ? "" : " Recorded effect amount: " + amount + ".")});
    }
    return cards;
  }

  function whyMarkup(battle, step) {
    const cards = explainEvent(battle, step);
    if (!cards.length) return "";
    return `<h4>Why this happened</h4>${cards.map(card => `<article class="pa-pkg2-why-card">${icon(card.key)}<div>
      <strong>${e(card.title)}</strong><p>${e(card.why)}</p></div></article>`).join("")}`;
  }

  let runtime = null;
  const motionAllowed = () => !staticMotion() && isActive();
  function later(run, fn, ms) {
    const id = w.setTimeout(() => {
      run.timers.delete(id);
      if (runtime === run) fn();
    }, ms);
    run.timers.add(id);
  }

  function stopMotion() {
    const run = runtime;
    if (!run) return;
    for (const timer of run.timers) w.clearTimeout(timer);
    run.timers.clear();
    for (const tween of run.tweens) {
      try { tween.kill?.(); } catch (_) {}
    }
    run.tweens.clear();
    run.root.querySelectorAll(".pa-pkg2-delta").forEach(node => node.remove());
    run.ctx?.clearRect(0, 0, run.canvas?.width || 0, run.canvas?.height || 0);
  }
  let cssPending = null;
  function ensureCss() {
    const existing = document.getElementById("petArenaPkg2Styles");
    if (existing?.dataset.ready === "1") return Promise.resolve(true);
    if (cssPending) return cssPending;
    const link = document.createElement("link");
    link.id = "petArenaPkg2Styles";
    link.rel = "stylesheet";
    link.href = CSS_HREF;
    cssPending = new Promise(resolve => {
      const finish = ok => {
        w.clearTimeout(timeout);
        link.onload = link.onerror = null;
        if (ok) link.dataset.ready = "1";
        else link.remove();
        resolve(ok);
      };
      const timeout = w.setTimeout(() => finish(false), 3000);
      link.onload = () => finish(true);
      link.onerror = () => finish(false);
      document.head.append(link);
    }).finally(() => { cssPending = null; });
    return cssPending;
  }

  function loadSharedGSAP() {
    if (typeof w.AHLoadGSAP === "function") return w.AHLoadGSAP();
    if (!w.__AH_GSAP_LOADER_READY_V1__) {
      const tag = document.createElement("script");
      tag.src = LOADER_SRC;
      w.__AH_GSAP_LOADER_READY_V1__ = new Promise(resolve => {
        const finish = ok => {
          w.clearTimeout(timeout);
          tag.onload = tag.onerror = null;
          if (!ok) tag.remove();
          resolve(ok);
        };
        const timeout = w.setTimeout(() => finish(false), 4000);
        tag.onload = () => finish(typeof w.AHLoadGSAP === "function");
        tag.onerror = () => finish(false);
        document.head.append(tag);
      }).then(ok => {
        if (!ok) w.__AH_GSAP_LOADER_READY_V1__ = null;
        return ok;
      });
    }
    // Promise is the shared bootstrap barrier. Check the actual export, not
    // its boolean result, to interoperate with other compatible consumers.
    return w.__AH_GSAP_LOADER_READY_V1__.then(() => typeof w.AHLoadGSAP === "function" ? w.AHLoadGSAP() : null);
  }

  function mountBattle(root, battle) {
    teardown(root);
    if (!isActive() || !root || root.hidden) return;
    const view = root.querySelector(".pa-arena-view");
    if (!view) return;
    const why = document.createElement("section");
    why.className = "pa-pkg2-why";
    why.dataset.paPkg2Why = "";
    why.hidden = true;
    root.querySelector(".pa-stage")?.append(why);
    const run = runtime = {root, battle, why, canvas:null, ctx:null, gsap:null, timers:new Set(), tweens:new Set(),
      lastHp: {player:integer(battle?.player?.hpMax ?? battle?.player?.maxHp ?? battle?.player?.max_hp),
      opponent:integer(battle?.opponent?.hpMax ?? battle?.opponent?.maxHp ?? battle?.opponent?.max_hp)}};
    if (motionAllowed()) {
      // Load on replay entry, not at boot or for pure stats inspection.
      void loadSharedGSAP().then(gsap => {
        if (runtime === run && motionAllowed()) run.gsap = gsap;
      }).catch(() => {});
    }
  }

  function flash(run, kind, side) {
    if (!motionAllowed() || runtime !== run) return;
    const view = run.root.querySelector(".pa-arena-view");
    if (!view || !view.isConnected) return;
    if (!run.canvas) {
      run.canvas = document.createElement("canvas");
      run.canvas.className = "pa-pkg2-fx";
      run.canvas.setAttribute("aria-hidden", "true");
      view.append(run.canvas);
      run.ctx = run.canvas.getContext("2d");
    }
    if (!run.ctx) return;
    const box = view.getBoundingClientRect(), ratio = Math.min(2, w.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(box.width)), height = Math.max(1, Math.round(box.height));
    run.canvas.width = Math.round(width * ratio);
    run.canvas.height = Math.round(height * ratio);
    run.ctx.setTransform(ratio,0,0,ratio,0,0);
    const ctx = run.ctx;
    ctx.clearRect(0,0,width,height);
    ctx.beginPath();
    ctx.fillStyle = kind === "dodge" ? "#9be4f455" : kind === "critical" ? "#f6cf8b66" : "#ffb19955";
    ctx.arc(width * (side === "opponent" ? .8 : .2),height * .58,kind === "critical" ? 28 : 20,0,Math.PI*2);
    ctx.fill();
    later(run, () => ctx.clearRect(0,0,width,height), 180);
  }

  function showDelta(run, side, before, after) {
    if (!motionAllowed() || before === null || after === null || before === after) return;
    const view = run.root.querySelector(".pa-arena-view");
    if (!view) return;
    const delta = after - before;
    const chip = document.createElement("div");
    chip.className = "pa-pkg2-delta";
    chip.dataset.side = side;
    chip.dataset.kind = delta > 0 ? "heal" : "hit";
    chip.setAttribute("aria-hidden","true");
    chip.textContent = (delta > 0 ? "+" : "") + delta + " HP";
    view.append(chip);
    // Only a presentation chip moves. Canonical sprite choreography/geometry
    // and game events remain entirely in arena.js. Do not clear global GSAP.
    const gsap = run.gsap;
    if (gsap?.fromTo) {
      const tween = gsap.fromTo(chip, {opacity:.25,y:5}, {opacity:1,y:0,duration:.16,ease:"power2.out"});
      run.tweens.add(tween);
    } else chip.classList.add("pa-pkg2-fallback");
    later(run, () => chip.remove(), 550);
  }

  function onEvent(root, battle, step, {animate = false, announce = true} = {}) {
    const run = runtime;
    if (!run || !step || run.root !== root || run.battle !== battle || !isActive()) { stopMotion(); return; }
    stopMotion();
    if (announce && run.why?.isConnected) {
      const markup = whyMarkup(battle,step);
      run.why.hidden = !markup;
      run.why.innerHTML = markup;
    }
    const playerHp = integer(step.playerHp), opponentHp = integer(step.opponentHp);
    if (animate && announce && motionAllowed()) {
      showDelta(run,"player",run.lastHp.player,playerHp);
      showDelta(run,"opponent",run.lastHp.opponent,opponentHp);
      const target = step.actor === "player" ? "opponent" : step.actor === "opponent" ? "player" : "";
      if (target && (step.dodge === true || integer(step.damage) > 0))
        flash(run,step.dodge === true ? "dodge" : step.critical === true ? "critical" : "hit",target);
    }
    run.lastHp = {player:playerHp, opponent:opponentHp};
  }

  function teardown(root) {
    stopMotion();
    runtime?.root.querySelectorAll(".pa-pkg2-fx,.pa-pkg2-delta,[data-pa-pkg2-why]").forEach(node => node.remove());
    runtime = null;
    root?.querySelectorAll(".pa-pkg2-fx,.pa-pkg2-delta,[data-pa-pkg2-why]").forEach(node => node.remove());
  }

  async function prepare() {
    if (!requested()) return false;
    const ready = await ensureCss();
    w.ArenaDuelEvolution.ready = ready;
    return ready && requested();
  }

  w.ArenaDuelEvolution = {
    ready: false,
    flagKey: FLAG_KEY,
    requested,
    isActive,
    prepare,
    rivalPreviewMarkup,
    ownStatsMarkup,
    passiveHelpMarkup,
    mountBattle,
    onEvent,
    teardown,
    stopMotion,
    explainEvent
  };
})(window);
