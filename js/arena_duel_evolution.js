/* Package 2: Pet Arena duel evolution. Presentation only. No combat simulation. */
(function (w) {
  "use strict";

  const FLAG_KEY = "ah.petArena.duelEvolution";
  const CSS_HREF = "/css/pet_arena_duel_evolution.css?v=pkg2-duel-evolution-v1";
  const GSAP_SRC = "/vendor/gsap/3.12.5/gsap.min.js?v=pkg2-duel-evolution-v1";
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
      why: "Venom Fang applied poison. Later poison ticks come from that recorded application."
    },
    void_howl: {
      name: "Void Howl",
      why: "Void Howl added armor penetration on this attack, in addition to base penetration."
    },
    soul_drain: {
      name: "Soul Drain",
      why: "Soul Drain restored HP from damage dealt, without exceeding max HP."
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
  const integer = val => val != null && val !== "" && Number.isFinite(Number(val)) ? Math.trunc(Number(val)) : null;
  const reduced = () => w.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;

  function requested() {
    try {
      if (w.AH_PET_ARENA_DUEL_EVOLUTION === true) return true;
      if (w.AH_PET_ARENA_DUEL_EVOLUTION === false) return false;
      const query = new URLSearchParams(w.location.search || "");
      if (query.get("pkg2") === "0" || query.get("ahPkg2") === "0") return false;
      if (query.get("pkg2") === "1" || query.get("ahPkg2") === "1") return true;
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
    return Number.isSafeInteger(value) ? value : integer(value);
  }

  function statRows(stats) {
    const rows = STATS.map(([longKey, shortKey, label]) => {
      const value = readStat(stats, longKey, shortKey);
      return value === null ? "" : `<div><dt>${label}</dt><dd>${value}</dd></div>`;
    }).filter(Boolean);
    return rows.length ? `<dl class="pa-pkg2-stat-grid">${rows.join("")}</dl>` : "";
  }

  function rivalPreviewMarkup(preview, ownPet) {
    if (!preview || typeof preview !== "object") return "";
    const rivalStats = statRows(preview.stats);
    const ownStats = statRows(ownPet?.stats);
    const expires = integer(preview.expiresAt);
    const expiry = expires !== null && expires > 0
      ? `<p class="pa-muted">This preview expires at the server time already attached to the challenge card.</p>`
      : preview.expiresAt === null
        ? `<p class="pa-muted">This automatic defense preview has no expiry stamp.</p>`
        : "";
    return `<section class="pa-pkg2-preview" data-pa-pkg2-preview>
      <h4>Rival combat snapshot</h4>
      <p class="pa-muted">These six values are the public Async preview stats. They are not mixed with roster seeds.</p>
      ${rivalStats || '<p class="pa-muted">Rival stats unavailable.</p>'}
      ${expiry}
      ${ownStats ? `<div class="pa-pkg2-own-stats"><h4>Your equipped companion roster stats</h4>
        <p class="pa-muted">Shown from Pet Arena state. These roster values are a different projection from the rival combat snapshot, so they are not subtracted here.</p>
        ${ownStats}</div>` : ""}
    </section>`;
  }

  function ownStatsMarkup(pet) {
    const rows = statRows(pet?.stats);
    if (!rows) return "";
    return `<section class="pa-pkg2-own-stats" data-pa-pkg2-own-stats>
      <h4>Companion stats</h4>
      ${rows}
    </section>`;
  }

  function passiveHelpMarkup(passives) {
    if (!Array.isArray(passives) || !passives.length) return "";
    const cards = passives.map(row => {
      const spec = PASSIVES[row?.key];
      if (!spec) return "";
      const effect = typeof row.currentEffect === "string" ? row.currentEffect : "";
      return `<article class="pa-pkg2-why-card">${icon(row.key)}<div>
        <strong>${e(row.name || spec.name)}</strong>
        <p class="pa-pkg2-passive-help">${e(effect || spec.why)}</p>
      </div></article>`;
    }).filter(Boolean);
    return cards.length ? `<section class="pa-pkg2-why" data-pa-pkg2-passive-help>
      <h4>How these Arena passives change a duel</h4>
      ${cards.join("")}
    </section>` : "";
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
    if (step?.dodge === true) {
      const tagged = Array.isArray(step.effects) && step.effects.some(effect => effect?.key === "phantom_step");
      cards.push({
        key: tagged ? "phantom_step" : "",
        title: tagged ? "Phantom Step" : "Dodge",
        why: tagged ? PASSIVES.phantom_step.why : "The defender’s recorded dodge succeeded, so this attack dealt no strike damage."
      });
    } else if (step?.critical === true && integer(step.damage) > 0) {
      const tagged = Array.isArray(step.effects) && step.effects.some(effect => effect?.key === "blood_rage");
      cards.push({
        key: tagged ? "blood_rage" : "",
        title: tagged ? "Blood Rage" : "Critical hit",
        why: tagged ? PASSIVES.blood_rage.why : "The server recorded a critical hit on this action."
      });
    }
    for (const effect of Array.isArray(step?.effects) ? step.effects : []) {
      const key = typeof effect === "string" ? "" : effect?.key;
      const spec = key && PASSIVES[key];
      if (!spec) {
        if (typeof effect === "string" && effect) {
          cards.push({key: "", title: effect, why: "This line is copied from the confirmed replay event."});
        }
        continue;
      }
      if (cards.some(card => card.key === key)) continue;
      const amount = integer(effect.amount);
      const who = effect.side === "player" || effect.side === "opponent" ? sideName(battle, effect.side) : "";
      cards.push({
        key,
        title: spec.name,
        why: `${who ? who + ": " : ""}${spec.why}${amount !== null ? " Recorded amount: " + amount + "." : ""}`
      });
    }
    return cards;
  }

  function whyMarkup(battle, step) {
    const cards = explainEvent(battle, step);
    if (!cards.length) return "";
    return `<h4>Why this happened</h4>${cards.map(card => `<article class="pa-pkg2-why-card">${icon(card.key)}<div>
      <strong>${e(card.title)}</strong><p>${e(card.why)}</p></div></article>`).join("")}`;
  }

  const runtime = {
    canvas: null,
    ctx: null,
    tweens: [],
    lastHp: {player: null, opponent: null}
  };

  function killTweens() {
    for (const tween of runtime.tweens) {
      try { tween.kill?.(); } catch (_) {}
    }
    runtime.tweens = [];
  }

  function ensureCss() {
    if (document.getElementById("petArenaPkg2Styles")) return;
    const link = document.createElement("link");
    link.id = "petArenaPkg2Styles";
    link.rel = "stylesheet";
    link.href = CSS_HREF;
    document.head.append(link);
  }

  function mountBattle(root, battle) {
    if (!isActive() || !root) return;
    root.dataset.paPkg2 = "on";
    ensureCss();
    const view = root.querySelector(".pa-arena-view");
    if (!view) return;
    view.querySelectorAll(".pa-pkg2-fx,.pa-pkg2-delta").forEach(node => node.remove());
    const canvas = document.createElement("canvas");
    canvas.className = "pa-pkg2-fx";
    canvas.setAttribute("aria-hidden", "true");
    view.append(canvas);
    runtime.canvas = canvas;
    runtime.ctx = canvas.getContext("2d");
    runtime.lastHp = {
      player: integer(battle?.player?.hpMax ?? battle?.player?.maxHp),
      opponent: integer(battle?.opponent?.hpMax ?? battle?.opponent?.maxHp)
    };
    resizeCanvas();
    let why = root.querySelector("[data-pa-pkg2-why]");
    if (!why) {
      why = document.createElement("section");
      why.className = "pa-pkg2-why";
      why.dataset.paPkg2Why = "";
      why.hidden = true;
      root.querySelector(".pa-stage")?.append(why);
    }
  }

  function resizeCanvas() {
    const canvas = runtime.canvas;
    if (!canvas) return;
    const box = canvas.parentElement?.getBoundingClientRect();
    const width = Math.max(1, Math.round(box?.width || 1));
    const height = Math.max(1, Math.round(box?.height || 1));
    const ratio = Math.min(2, w.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    runtime.ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function flash(kind, side) {
    if (reduced() || !runtime.ctx || !runtime.canvas) return;
    resizeCanvas();
    const ctx = runtime.ctx;
    const width = runtime.canvas.clientWidth;
    const height = runtime.canvas.clientHeight;
    const x = side === "opponent" ? width * 0.8 : width * 0.2;
    const y = height * 0.58;
    ctx.clearRect(0, 0, width, height);
    ctx.beginPath();
    ctx.fillStyle = kind === "dodge" ? "#9be4f455" : kind === "critical" ? "#f6cf8b66" : "#ffb19955";
    ctx.arc(x, y, kind === "critical" ? 28 : 20, 0, Math.PI * 2);
    ctx.fill();
    w.setTimeout(() => {
      if (runtime.ctx && runtime.canvas) runtime.ctx.clearRect(0, 0, runtime.canvas.clientWidth, runtime.canvas.clientHeight);
    }, 180);
  }

  function showDelta(root, side, before, after) {
    if (reduced() || before === null || after === null || before === after) return;
    const view = root.querySelector(".pa-arena-view");
    if (!view) return;
    view.querySelectorAll(`.pa-pkg2-delta[data-side="${side}"]`).forEach(node => node.remove());
    const delta = after - before;
    const chip = document.createElement("div");
    chip.className = "pa-pkg2-delta";
    chip.dataset.side = side;
    chip.dataset.kind = delta > 0 ? "heal" : "hit";
    chip.textContent = (delta > 0 ? "+" : "") + delta + " HP";
    view.append(chip);
    w.setTimeout(() => chip.remove(), 700);
  }

  function lunge(root, step) {
    if (reduced() || !step || (step.actor !== "player" && step.actor !== "opponent")) return;
    const source = root.querySelector(`[data-actor="${step.actor}"] .pa-art`);
    const target = root.querySelector(`[data-actor="${step.actor === "player" ? "opponent" : "player"}"] .pa-art`);
    if (!source || source.dataset.paTravel) return;
    const facing = step.actor === "player" ? 1 : -1;
    const gsap = w.gsap;
    killTweens();
    if (gsap?.fromTo) {
      runtime.tweens.push(gsap.fromTo(source, {x: 0}, {x: facing * 16, duration: 0.12, yoyo: true, repeat: 1, ease: "power2.out"}));
      if (target && step.dodge !== true) {
        runtime.tweens.push(gsap.fromTo(target, {x: 0}, {x: facing * -8, duration: 0.1, yoyo: true, repeat: 1, ease: "power1.out"}));
      } else if (target && step.dodge === true) {
        runtime.tweens.push(gsap.fromTo(target, {x: 0}, {x: facing * 10, duration: 0.12, yoyo: true, repeat: 1, ease: "power1.out"}));
      }
    } else {
      source.style.transition = "transform 120ms ease-out";
      source.style.transform = `translateX(${facing * 16}px)`;
      w.setTimeout(() => { source.style.transform = ""; }, 160);
    }
  }

  function onEvent(root, battle, step) {
    if (!isActive() || !root || !step) return;
    const why = root.querySelector("[data-pa-pkg2-why]");
    if (why) {
      const markup = whyMarkup(battle, step);
      why.hidden = !markup;
      why.innerHTML = markup;
    }
    const playerHp = integer(step.playerHp);
    const opponentHp = integer(step.opponentHp);
    showDelta(root, "player", runtime.lastHp.player, playerHp);
    showDelta(root, "opponent", runtime.lastHp.opponent, opponentHp);
    if (playerHp !== null) runtime.lastHp.player = playerHp;
    if (opponentHp !== null) runtime.lastHp.opponent = opponentHp;
    const target = step.actor === "player" ? "opponent" : step.actor === "opponent" ? "player" : "";
    if (target) flash(step.dodge === true ? "dodge" : step.critical === true ? "critical" : "hit", target);
    lunge(root, step);
  }

  function teardown(root) {
    killTweens();
    runtime.canvas = null;
    runtime.ctx = null;
    runtime.lastHp = {player: null, opponent: null};
    root?.querySelectorAll(".pa-pkg2-fx,.pa-pkg2-delta,[data-pa-pkg2-why]").forEach(node => node.remove());
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = Array.from(document.scripts).find(script => script.src.includes(src.split("?")[0]));
      if (existing) return resolve();
      const script = document.createElement("script");
      script.src = src;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Failed to load " + src));
      document.head.append(script);
    });
  }

  async function prepare() {
    if (!requested()) return false;
    ensureCss();
    try { await loadScript(GSAP_SRC); } catch (_) { /* CSS fallback remains available */ }
    w.ArenaDuelEvolution.ready = true;
    return true;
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
    explainEvent
  };
})(window);
