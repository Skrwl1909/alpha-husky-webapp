/* Pet Arena presents the existing server duel and passive contracts. No client combat simulation. */
(function (w) {
  "use strict";

  const API = "/webapp/pet-arena";
  const ART_SHEET = "/css/pet_arena.css?v=pet-arena-ranking-hall-own-signal-v1";
  const ART_ROOT = "/images/pet_arena/v1";
  // The canonical local adult portraits face left in their source files.
  // Unknown/alternate art and sprite sheet orientation keep the existing contract.
  const LEFT_FACING_DUEL_ART = new Set(["husky_alpha", "icywolf_alpha"]);
  const PASSIVE_ART = new Set(["savage_execute","iron_fur","blood_rage","phantom_step","backstab","venom_fang","void_howl","soul_drain","glitch_burst"]);
  function crest(key, className = "") {
    const id = text(key).toLowerCase();
    return Object.hasOwn(ROLE,id) ? `<img class="pa-crest ${className}" src="${ART_ROOT}/archetypes/${id}.webp" alt="" decoding="async">` : "";
  }
  function passiveIcon(key, className = "") {
    return PASSIVE_ART.has(key) ? `<img class="pa-passive-icon ${className}" src="${ART_ROOT}/passives/${key}.webp" alt="" decoding="async" loading="lazy">` : "";
  }
  const state = {
    open: false, view: 0, read: 0, tab: "duel", selectedPetId: "", model: null, compatibility: false,
    loading: false, pending: null, busy: false, note: "", onReturn: null, returnLabel: "", navStack: false, battle: null, battleSeenId: null,
    queueDeadline: null, queueSignalDeadline: 0, queueSync: false, queueBaseline: null, queueTimer: 0, poll: 0, timer: 0, step: 0, playing: false, sprites: [], overflow: "",
    opener: null, back: null, reviewKey: null, ranking: null, rankLoading: false, rankRead: 0
  };
  const reduced = w.matchMedia?.("(prefers-reduced-motion: reduce)");
  const staticMotion = () => reduced?.matches || document.documentElement.classList.contains("ah-perf-lite");
  const root = () => document.getElementById("petArenaModal");
  const el = sel => root()?.querySelector(sel);
  const text = val => String(val ?? "");
  const e = val => text(val).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const integer = val => val != null && val !== "" && Number.isFinite(Number(val)) ? Math.max(0, Math.trunc(Number(val))) : null;
  const shown = val => integer(val) ?? "—";
  const label = val => text(val).replace(/[_-]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  const requestId = () => w.crypto?.randomUUID?.() || `pet-arena-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let apiPost, tg;

  const ROLE = Object.freeze({
    feral: "In eligible Tactical Ops: Brace helps this companion hold position.",
    trickster: "In eligible Tactical Ops: Hamstring slows the target.",
    mystic: "In eligible Tactical Ops: Dampen reduces the target’s attack."
  });
  // Descriptive only: the canonical matchup rule remains in backend arena.py.
  // Do not infer an archetype from art/name or predict the result.
  const ARENA_MATCHUP = Object.freeze({feral:"trickster",trickster:"mystic",mystic:"feral"});
  function matchupLine(player, opponent) {
    const a = text(player?.archetype).toLowerCase(), b = text(opponent?.archetype).toLowerCase();
    if (!Object.hasOwn(ARENA_MATCHUP,a) || !Object.hasOwn(ARENA_MATCHUP,b)) return "";
    if (a === b) return "Same archetype · no matchup edge";
    return `${label(ARENA_MATCHUP[a] === b ? a : b)} has the archetype edge`;
  }
  const FINISH = Object.freeze({
    ko: "Decided by knockout.", time_hp: "Decided by remaining HP when the round limit was reached.",
    time_dmg: "Decided by total damage after both pets finished on the same HP.",
    time_tie: "Tied on HP and damage. The Arena applied its existing tie-break."
  });
  const MESSAGE = Object.freeze({
    no_pet: "Choose a companion you own.", pet_not_found: "That companion is no longer available.",
    pet_not_owned: "Choose a companion you own.", invalid_passive: "That passive is unavailable for this companion.",
    level_changed: "The passive changed. Review the current level before upgrading.", stale_level: "The passive changed. Review the current level before upgrading.",
    insufficient_resources: "You don’t have enough materials for this upgrade.", not_enough_resources: "You don’t have enough materials for this upgrade.",
    max_level: "This passive is already fully upgraded.", queue_active: "You already have a match search in progress.",
    practice_not_ready: "Keep searching. Practice is not available yet.", queue_expired: "That match search has ended. Start a new one if eligible.",
    free_limit: "No free Arena entries remain today.", daily_limit: "No free Arena entries remain today.",
    unavailable: "That action is not available right now.", busy: "Arena is busy. Please try again.",
    guest_unavailable: "Sign in to enter Pet Arena.", unauthorized: "Sign in to enter Pet Arena.",
    no_user: "Open the game and create a player profile before entering the Arena.",
    no_free_battles: "No free Arena entries remain today.", equip_pet_first: "Equip this pet before entering the queue.",
    arena_already_queued: "Another Arena search is already in progress. It must resolve or expire first.",
    arena_unavailable_on_dev_fresh: "This isolated account can inspect the Arena but cannot enter or spend materials.",
    practice_free_only: "This search is not eligible for free practice.", match_unavailable: "The match is no longer available.",
    leave_free_only: "This entry can’t be cancelled here.",
    queue_unavailable: "The matchmaker could not start a search right now.", insufficient_dust: "The pending upgrade needs more Rune Dust.",
    pending_conflict: "An earlier upgrade is awaiting confirmation. Finish that request first.",
    request_conflict: "This request no longer matches the server’s record. Refresh the Arena and check the result.",
    invalid_passive_level: "This saved level needs to be checked before another upgrade.",
    inventory_inconsistent: "The server couldn't confirm your materials. No new upgrade can be started right now."
  });

  function mount() {
    if (root()) return;
    if (!document.getElementById("petArenaStyles")) {
      const css = document.createElement("link");
      css.id = "petArenaStyles";
      css.rel = "stylesheet";
      css.href = ART_SHEET;
      document.head.append(css);
    }
    const shell = document.createElement("div");
    shell.id = "petArenaModal";
    shell.hidden = true;
    shell.innerHTML = `
      <section class="pa-panel" role="dialog" aria-modal="true" aria-labelledby="paTitle">
        <header class="pa-head">
          <div><p class="pa-kicker">Frostbound Ring</p><h2 id="paTitle">Pet Arena</h2></div>
          <button type="button" data-pa-close aria-label="Close Pet Arena">×</button>
        </header>
        <nav class="pa-tabs" aria-label="Pet Arena sections">
          <button type="button" data-pa-tab="duel" aria-pressed="true">Arena</button>
          <button type="button" data-pa-tab="passives" aria-pressed="false">Passives</button>
          <button type="button" data-pa-tab="ranking" aria-pressed="false" hidden>Ranking</button>
        </nav>
        <div class="pa-scroll" data-pa-scroll>
          <div class="pa-note" role="status" aria-atomic="true" data-pa-note></div>
          <div data-pa-selector></div>
          <div data-pa-content></div>
          <div class="pa-actions" data-pa-footer></div>
        </div>
      </section>`;
    shell.addEventListener("click", click);
    shell.addEventListener("change", evt => {
      if (!evt.target.matches("[data-pa-pet]") || state.busy || state.pending) return;
      state.selectedPetId = evt.target.value;
      state.reviewKey = null;
      setNote("");
      void loadState({focus:"[data-pa-pet]"});
    });
    document.body.append(shell);
    document.addEventListener("keydown", evt => {
      if (!state.open) return;
      if (evt.key === "Escape") {
        evt.preventDefault(); evt.stopImmediatePropagation(); close();
      } else if (evt.key === "Tab") {
        const focusable = Array.from(root().querySelectorAll("button:not(:disabled),select:not(:disabled),summary")).filter(x => x.getClientRects().length);
        if (!focusable.length) return;
        const first = focusable[0], last = focusable.at(-1);
        if (evt.shiftKey && (document.activeElement === first || !root().contains(document.activeElement))) {
          evt.preventDefault(); last.focus();
        } else if (!evt.shiftKey && (document.activeElement === last || !root().contains(document.activeElement))) {
          evt.preventDefault(); first.focus();
        }
      }
    }, true);
    document.addEventListener("visibilitychange", () => {
      root().toggleAttribute("data-pa-background", document.hidden);
      if (document.hidden && state.playing) pause();
    });
  }

  function setNote(msg) {
    state.note = msg;
    const box = el("[data-pa-note]");
    if (box) box.textContent = msg;
  }

  function errorMessage(error) {
    const code = text(error?.data?.error || error?.data?.reason || error?.reason || error?.message).toLowerCase();
    if (Object.hasOwn(MESSAGE, code)) return MESSAGE[code];
    if (error?.status === 401 || error?.status === 403) return "Sign in to enter Pet Arena.";
    return "Pet Arena could not complete that request.";
  }

  function post(path, data = {}) {
    const fn = apiPost || w.apiPost || w.S?.apiPost || w.AH?.apiPost;
    if (typeof fn !== "function") return Promise.reject(new Error("connection_unavailable"));
    return Promise.resolve().then(() => fn(path, data)).then(response => {
      if (response?.ok !== true) throw Object.assign(new Error(response?.reason || "invalid_response"), { data: response, status: response?.status });
      return response;
    });
  }

  function boundedCommand(action) {
    let timeout;
    const waiting = new Promise((_,reject) => {
      timeout = w.setTimeout(() => reject(new Error("confirmation_timeout")), 15000);
    });
    // A lost connection can still commit server-side. Timeout keeps the same
    // request body available for retry; it never claims the first call failed.
    return Promise.race([post(action.path, action.body), waiting]).finally(() => w.clearTimeout(timeout));
  }

  function safeArtUrl(url) {
    if (typeof url !== "string" || !url.trim()) return "";
    try {
      const parsed = new URL(url, w.location.href);
      return parsed.origin === w.location.origin || parsed.protocol === "https:" ? parsed.href : "";
    } catch (_) {
      return "";
    }
  }

  function renderArt(container, pet, animate = false, mirror = false) {
    if (!container || !pet) return null;
    let art = safeArtUrl(pet.icon || pet.img || pet.pet_img || pet.pet_icon || pet.image);
    const cloud = "https://res.cloudinary.com/dnjwvxinh/image/upload/";
    const species = pet.species ?? pet.pet_key;
    const canonicalAdult = LEFT_FACING_DUEL_ART.has(species);
    const adultPath = canonicalAdult ? `/images/pet_progression/v1/${species}.webp` : "";
    const localAdult = adultPath ? safeArtUrl(adultPath) : "";
    if (localAdult && (!art || art === "https://alphahusky.win" + adultPath
        || art === "https://app.alphahusky.win" + adultPath
        || (art.startsWith(cloud) && art.slice(cloud.length).replace(/^v\d+\//, "") === `pets/${species}.png`))) art = localAdult;
    if (art.startsWith(cloud) && /^(v\d+\/)?pets\/[\w-]+\.(png|webp|jpe?g)$/i.test(art.slice(cloud.length))) {
      art = cloud + "f_auto,q_auto,w_256,c_limit/" + art.slice(cloud.length);
    }
    const role = text(pet.archetype || pet.pet_type).toLowerCase();
    const fallbackMark = () => {
      const mark = document.createElement(Object.hasOwn(ROLE,role) ? "img" : "span");
      mark.className = "pa-art-fallback";
      mark.setAttribute("aria-hidden","true");
      if (mark.tagName === "IMG") {
        mark.alt = ""; mark.src = ART_ROOT + "/archetypes/" + role + ".webp";
        mark.addEventListener("error", () => {
          const basic = document.createElement("span");
          basic.className = mark.className; basic.textContent = "◆"; basic.setAttribute("aria-hidden","true");
          mark.replaceWith(basic);
        }, {once:true});
      } else mark.textContent = "◆";
      return mark;
    };
    const spriteSheetUrl = safeArtUrl(pet.spriteSheetUrl || pet.sprite_sheet_url);
    if (animate && !staticMotion() && art && spriteSheetUrl && w.PetSprite?.hasSprite?.({...pet, spriteSheetUrl})) {
      try {
        const api = w.PetSprite.mount(container, {...pet, spriteSheetUrl}, {state:"idle", fallbackUrl:art, mirror, alt:text(pet.name)});
        if (api) {
          state.sprites.push(api);
          const fallback = api.fallback;
          if (fallback.tagName === "IMG") fallback.addEventListener("error", () => {
            const mark = fallbackMark();
            mark.classList.add("pa-sprite-missing");
            fallback.after(mark);
          }, {once:true});
          return api;
        }
      } catch (_) { /* static fallback */ }
    }
    container.replaceChildren();
    const fallback = () => container.replaceChildren(fallbackMark());
    if (!art) { fallback(); return null; }
    const image = document.createElement("img");
    image.alt = "";
    image.loading = "lazy"; image.decoding = "async"; image.referrerPolicy = "no-referrer";
    const usePortrait = src => {
      const knownLeftFacing = animate && localAdult && src === localAdult;
      image.style.transform = (knownLeftFacing ? !mirror : mirror) ? "scaleX(-1)" : "";
      image.src = src;
    };
    image.addEventListener("error", () => {
      if (localAdult && image.src !== localAdult) {
        image.addEventListener("error", fallback, {once:true});
        usePortrait(localAdult);
      } else fallback();
    }, {once: true});
    usePortrait(art);
    container.append(image);
    return null;
  }

  function clearTimers() {
    w.clearInterval(state.queueTimer); state.queueTimer = 0;
    w.clearTimeout(state.poll); state.poll = 0;
  }

  function destroySprites() {
    state.sprites.splice(0).forEach(sprite => sprite.destroy?.());
  }

  function canClose() {
    if (!state.busy) return true;
    setNote("Waiting for the server to confirm. Stay here to keep your action safe.");
    return false;
  }

  function close({returnToHost = true} = {}) {
    if (!state.open || !canClose()) return false;
    const callback = state.onReturn;
    const opener = state.opener;
    state.onReturn = null; state.open = false; state.view++; state.read++;
    pause(); clearTimers(); destroySprites();
    root().hidden = true;
    document.body.style.overflow = state.overflow;
    if (state.navStack) w.navClose?.("petArenaModal");
    else {
      try {
        if (state.back) tg?.BackButton?.offClick(state.back);
        tg?.BackButton?.hide();
      } catch (_) {}
    }
    state.navStack = false;
    state.back = null;
    if (returnToHost && callback) void Promise.resolve().then(callback).catch(error => console.warn("[Arena] Could not return", error));
    else if (opener?.isConnected) opener.focus?.({preventScroll:true});
    return true;
  }

  function returnButton() {
    return state.onReturn
      ? `<button type="button" data-pa-return${state.busy ? " disabled" : ""}>Back to ${e(state.returnLabel)}</button>`
      : "";
  }

  async function open(options = {}) {
    mount();
    if (state.busy) return false;
    if (typeof options === "string") options = { battleId: options };
    if (!options || typeof options !== "object") options = {};
    if (!state.open) {
      state.open = true;
      state.opener = document.activeElement;
      state.overflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      root().hidden = false;
      state.navStack = typeof w.navOpen === "function" && typeof w.navClose === "function";
      if (state.navStack) w.navOpen("petArenaModal", {isOpen: () => state.open, canClose, close: () => close(), fallback:false});
      else {
        try { state.back = () => close(); tg?.BackButton?.onClick(state.back); tg?.BackButton?.show(); } catch (_) {}
      }
    }
    state.view++; state.read++;
    pause(); clearTimers(); destroySprites();
    state.onReturn = typeof options.onReturn === "function" ? options.onReturn : null;
    state.returnLabel = ["Hub", "My Pets", "War Table"].includes(options.returnLabel) ? options.returnLabel : "War Table";
    state.tab = options.tab === "passives" ? "passives" : "duel";
    state.selectedPetId = text(options.petId);
    state.reviewKey = null;
    state.battle = null;
    state.battleSeenId = null;
    state.model = null;
    state.queueBaseline = null;
    state.ranking = null; state.rankLoading = false; state.rankRead++;
    state.compatibility = false;
    state.loading = true;
    setNote(state.pending ? "There’s a request whose result wasn’t received. Retry it safely to confirm the result." : "");
    render();
    el("[data-pa-close]")?.focus();
    if (options.battleId) {
      await loadLegacyReplay(options.battleId);
      return true;
    }
    await loadState();
    return true;
  }

  function queueInfo(model = state.model) {
    return model?.queue?.id ? model.queue : null;
  }

  function normalizeReceipt(response) {
    const battle = response?.battle || response?.receipt?.battle || response?.lastBattle;
    if (!battle || !battle.id || !battle.player || !battle.opponent || !Array.isArray(battle.events)) return null;
    return battle;
  }

  function applyModel(model, requestedAt) {
    if (!model || !Array.isArray(model.pets) || !Array.isArray(model.passives)) return false;
    state.model = model;
    state.selectedPetId = text(model.selectedPetId || "");
    const q = queueInfo(model);
    state.queueSync = !!q;
    const signal = q?.packSignalVisibility;
    state.queueSignalDeadline = q && !q.resolving && signal?.state === "eligible_viewers"
      && Number.isInteger(signal.ttlMs) && signal.ttlMs > 0 && signal.ttlMs <= 9500
      ? requestedAt + Math.max(0, signal.ttlMs - 1000) : 0;
    if (q && state.queueBaseline?.id !== q.id) state.queueBaseline = {id:q.id,last:battleIdOf(model)};
    else if (!q) state.queueBaseline = null;
    const second = integer(q?.practiceIn);
    state.queueDeadline = q && !q.resolving && (integer(q.wager) ?? 0) === 0 && second !== null ? Date.now() + second * 1000 : null;
    return true;
  }

  async function loadState({background = false, focus} = {}) {
    if (!state.open) return false;
    const view = state.view, read = ++state.read;
    const hadQueue = !!queueInfo();
    const previousQueue = queueInfo()?.id;
    const previousResolving = queueInfo()?.resolving;
    const previousBattle = state.queueBaseline?.last ?? battleIdOf(state.model);
    if (!background) { state.loading = true; render(); }
    try {
      const requestedAt = performance.now();
      const res = await post(API + "/state", state.selectedPetId ? { petId: state.selectedPetId } : {});
      if (view !== state.view || read !== state.read) return false;
      if (!applyModel(res.state || res, requestedAt)) throw new Error("invalid_response");
      if (state.compatibility) setNote("");
      state.loading = false; state.compatibility = false;
      const battle = normalizeReceipt(res.state || res);
      if (battle && state.tab === "duel" && hadQueue && !queueInfo() && battle.id !== previousBattle && battle.id !== state.battleSeenId) {
        showBattle(battle);
        return true;
      }
      if (!background || previousQueue !== queueInfo()?.id || previousResolving !== queueInfo()?.resolving) {
        render();
        if (focus) el(focus)?.focus({preventScroll:true});
      } else {
        syncWaitingStatus();
        syncQueueCountdown();
        schedulePoll();
      }
      return true;
    } catch (err) {
      if (view !== state.view || read !== state.read) return false;
      state.loading = false;
      if (!background) {
        const status = Number(err?.status ?? err?.data?.status ?? 0);
        state.compatibility = (status === 404 && !err?.data?.error) || status === 405 || status === 501;
        // A failed refresh must never leave stale controls for purchases or queueing.
        state.model = null;
        state.queueDeadline = null;
        setNote(state.compatibility ? "" : errorMessage(err));
        render();
        if (focus) el(focus)?.focus({preventScroll:true});
      } else {
        state.queueSync = false;
        syncWaitingStatus(false);
        syncQueueCountdown();
        schedulePoll();
      }
      return false;
    }
  }

  function battleIdOf(model) {
    return text(model?.lastBattle?.id || model?.lastBattle?.battle_id || model?.lastBattleId || "");
  }

  function render() {
    if (!state.open) return;
    if (state.battle) { renderBattle(); return; }
    destroySprites();
    clearTimers();
    const selector = el("[data-pa-selector]"), content = el("[data-pa-content]"), footer = el("[data-pa-footer]");
    el(".pa-tabs").hidden = !state.model || state.compatibility;
    el(".pa-tabs").classList.toggle("pa-tabs-ranked", state.model?.rankingAvailable === true);
    root().querySelectorAll("[data-pa-tab]").forEach(tab => {
      if (tab.dataset.paTab === "ranking") tab.hidden = state.model?.rankingAvailable !== true;
      tab.setAttribute("aria-pressed", String(tab.dataset.paTab === state.tab));
      tab.disabled = state.busy;
    });
    selector.innerHTML = "";
    const ambiguous = !!state.pending && !state.busy;
    footer.innerHTML = `${ambiguous && state.model ? '<button type="button" class="pa-primary" data-pa-retry-action>Confirm previous action</button>' : ""}
      ${returnButton()}
      ${state.onReturn ? "" : '<button type="button" data-pa-my-pets' + (state.busy || ambiguous ? ' disabled' : '') + '>Back to My Pets</button>'}`;
    if (state.loading) {
      content.innerHTML = '<p role="status">Connecting to Pet Arena…</p>';
      return;
    }
    if (!state.model) {
      content.innerHTML = state.compatibility
        ? `<article class="pa-card pa-compact"><h3>Pet Arena</h3><p class="pa-muted" role="status">Pet Arena is currently unavailable. You can reconnect or watch your last confirmed duel.</p><div class="pa-actions"><button type="button" class="pa-primary" data-pa-refresh>Try again</button><button type="button" data-pa-legacy>Watch last duel</button></div></article>`
        : '<button type="button" data-pa-refresh>Try again</button>';
      return;
    }
    if (state.tab === "ranking") { renderRanking(content); return; }
    const { pets } = state.model;
    if (!pets.length) {
      content.innerHTML = '<article class="pa-card"><h3>No companions yet</h3><p class="pa-muted">Adopt a pet first. Then you can enter the Arena, train its passives and use it in Tactical Ops.</p></article>';
      return;
    }
    const pet = pets.find(p => text(p.id) === state.selectedPetId);
    selector.innerHTML = `<label class="pa-select pa-card"><span class="pa-kicker">Owned companions</span>
      <select data-pa-pet ${state.busy || state.pending ? "disabled" : ""}>
        ${!pet ? '<option value="" selected disabled>Choose a companion</option>' : ""}
        ${pets.map(p => `<option value="${e(p.id)}" ${text(p.id) === state.selectedPetId ? "selected" : ""}>${e(p.name)} · Lv ${shown(p.level)}${text(p.id) === text(state.model.equippedPetId) ? " (Equipped)" : ""}</option>`).join("")}
      </select>
    </label>`;
    if (!pet) { content.innerHTML = '<p class="pa-muted">Choose an owned companion to continue.</p>'; return; }
    const role = text(pet.archetype).toLowerCase();
    const statNames = [["STR","str","strength"],["AGI","agi","agility"],["DEF","def","defense"],["VIT","vit","vitality"],["INT","int","intelligence"],["LUCK","luk","luck"]];
    const stats = statNames.map(([name,short,long]) => [name,integer(pet.stats?.[short] ?? pet.stats?.[long])])
      .filter(([,value]) => value !== null).map(([name,value]) => `${name} ${value}`).join(" · ");
    const card = `<div class="pa-card pa-current" data-pa-featured="${state.tab === "duel"}">
      <div class="pa-art" data-pa-preview></div><div><span class="pa-badge">${crest(role)}<span class="pa-chip">${e(label(role))}</span></span><h3>${e(pet.name)}</h3><span class="pa-level">Lv ${shown(pet.level)}${text(pet.id) === text(state.model.equippedPetId) ? " · Equipped" : ""}</span>
        ${pet.specialization ? `<p class="pa-muted">${e(pet.specialization)}</p>` : ""}
        <p class="pa-muted">${e(ROLE[role] || "This companion uses its existing Tactical Ops role.")}</p>
        ${stats ? `<details class="pa-stats"><summary>Current pet stats</summary><span class="pa-muted">${e(stats)}</span></details>` : ""}</div></div>`;
    if (state.tab === "passives") renderPassives(content, card);
    else renderLobby(content, card);
    renderArt(el("[data-pa-preview]"), pet);
  }

  function summarizeEffect(effect) {
    if (typeof effect === "string") return effect;
    if (effect && typeof effect.text === "string") return effect.text;
    if (effect && typeof effect.description === "string") return effect.description;
    return "";
  }

  function costText(cost) {
    if (!cost) return "";
    const dust = integer(cost.runeDust), orb = integer(cost.moonstoneOrb);
    if (dust === null || orb === null) return "Cost unavailable";
    const parts = [];
    if (dust) parts.push(dust + " Rune Dust");
    if (orb) parts.push(orb + (orb === 1 ? " Moonstone Orb" : " Moonstone Orbs"));
    return parts.join(" + ") || "No materials";
  }

  function renderPassives(target, card) {
    const resources = state.model.resources || {};
    const pending = state.model.pendingUpgrade;
    target.innerHTML = `<section class="pa-compact">${card}
      <div class="pa-card pa-card-title pa-materials"><strong>Arena materials</strong><span class="pa-muted">${shown(resources.runeDust)} Rune Dust · ${shown(resources.moonstoneOrb)} Moonstone Orb</span></div>
      <p class="pa-muted">These passives affect Arena duels, not Tactical Ops. Check Campaign Rewards for available Rune Dust.</p>
      ${state.model.available === false ? '<p class="pa-muted">Arena entry and upgrades unavailable on this account.</p>' : ""}
      ${pending?.requestId && !state.pending ? `<div class="pa-card pa-compact">
        <p>A previous upgrade is waiting for confirmation.</p><button type="button" data-pa-resume-upgrade>Finish pending upgrade</button></div>` : ""}
      <div class="pa-passives">${state.model.passives.map(p => {
        const level = integer(p.level), max = integer(p.maxLevel);
        const active = state.reviewKey === p.key;
        const canUpgrade = p.canUpgrade === true && !state.busy && !state.pending && level !== null && !!p.cost;
        return `<article class="pa-card pa-passive">
          <div class="pa-card-title"><span class="pa-badge">${passiveIcon(p.key)}<h4>${e(p.name)}</h4></span><span class="pa-chip">Lv ${level ?? "—"}/${max ?? "—"}</span></div>
          <dl><div><dt>Current</dt><dd>${e(summarizeEffect(p.currentEffect) || "No effect listed")}</dd></div>
            <div class="pa-passive-next"><dt>${level !== null && level === max ? "Status" : "Next level"}</dt><dd>${e(level !== null && level === max ? "Fully upgraded" : summarizeEffect(p.nextEffect) || "Unavailable")}</dd></div></dl>
          ${p.upgradeNote ? `<p class="pa-muted">${e(p.upgradeNote)}</p>` : ""}
          ${p.cost ? `<div class="pa-actions"><span class="pa-cost">${e(costText(p.cost))}</span>
           ${active ? `<button type="button" data-pa-dismiss>Cancel</button><button type="button" class="pa-primary" data-pa-upgrade="${e(p.key)}" ${canUpgrade ? "" : "disabled"}>Confirm Lv ${(level ?? 0)+1}</button>`
             : `<button type="button" data-pa-review="${e(p.key)}" ${canUpgrade ? "" : "disabled"}>${canUpgrade ? "Upgrade" : "Unavailable"}</button>`}</div>` : ""}</article>`;
      }).join("") || '<p class="pa-muted">No Arena passives are available for this companion.</p>'}</div></section>`;
  }

  const score = value => Number.isSafeInteger(value) ? value : null;
  function renderRanking(target) {
    const model = state.ranking;
    if (state.rankLoading) { target.innerHTML = '<p role="status" data-pa-rank-status>Loading rankings…</p>'; return; }
    if (!model) {
      target.innerHTML = '<section class="pa-card pa-compact"><p role="status">Rankings could not be loaded.</p><button type="button" data-pa-rank-refresh>Retry</button></section>';
      return;
    }
    const podium = model.rows.slice(0, 3).map(row =>
      `<li class="pa-card pa-podium-slot" data-place="${row.position}" ${row.you ? 'data-you="true"' : ''}>
        <span class="pa-podium-place">#${row.position}</span>
        <strong>${e(row.name)}</strong><span>${row.points} pts</span>
      </li>`).join("");
    const table = model.rows.slice(3).map(row =>
      `<li class="pa-rank-row" ${row.you ? 'data-you="true"' : ''}><span>#${row.position}</span><strong>${e(row.name)}</strong><span>${row.points} pts</span></li>`).join("");
    const own = model.self ? `<p><strong>#${model.self.position}</strong> · ${model.self.points} pts · ${model.self.wins} W / ${model.self.losses} L</p>`
      : '<p class="pa-muted">Finish a ranked duel to place. Practice is not ranked.</p>';
    target.innerHTML = `<section class="pa-compact" data-pa-ranking>
      <header class="pa-rank-heading"><span class="pa-kicker">Pet Arena Rankings</span><h3>Hall of Champions</h3></header>
      ${podium ? `<ol class="pa-podium" aria-label="Top three">${podium}</ol>` : '<p class="pa-muted">No ranked contenders yet.</p>'}
      <div class="pa-card pa-compact" data-pa-your-rank><span class="pa-kicker">Your position</span>${own}</div>
      ${table ? `<ol class="pa-rank-table" aria-label="Other placements" start="4">${table}</ol>` : ""}
      <button type="button" class="pa-primary" data-pa-rank-queue>Go to matchmaking</button>
    </section>`;
  }

  async function loadRanking() {
    if (!state.open || state.tab !== "ranking" || state.model?.rankingAvailable !== true) return;
    const view = state.view, read = ++state.rankRead;
    state.rankLoading = true; state.ranking = null;
    render();
    try {
      const res = await post(API + "/ranking");
      const valid = row => row && typeof row.name === "string" && Number.isSafeInteger(row.position) && row.position > 0 &&
        score(row.points) !== null && score(row.wins) !== null && score(row.losses) !== null && typeof row.you === "boolean";
      if (!Array.isArray(res.rows) || res.rows.length > 20 || !res.rows.every(valid) || (res.self !== null && !valid(res.self))) throw new Error("invalid_ranking");
      if (view !== state.view || read !== state.rankRead) return;
      state.ranking = res;
    } catch (_) {
      if (view !== state.view || read !== state.rankRead) return;
      state.ranking = null;
    }
    state.rankLoading = false;
    if (state.tab === "ranking") render();
  }

  function renderLobby(target, card) {
    const model = state.model, queue = queueInfo(), rank = model.rank;
    const disabled = state.busy || !!state.pending;
    const ready = model.available !== false && model.canQueue !== false && (integer(model.freeLeft) ?? 0) > 0;
    const equipped = state.selectedPetId === text(model.equippedPetId);
    const queuedPet = model.pets.find(p => text(p.id) === text(queue?.petId));
    const receipt = normalizeReceipt(model);
    const points = typeof rank?.points === "number" && Number.isInteger(rank.points) ? rank.points : shown(rank?.points);
    const petName = queue?.petName || queuedPet?.name;
    const search = queue ? `<section class="pa-search" aria-label="Match search" data-pa-search>
      <div class="pa-search-display">
        <div class="pa-search-radar" aria-hidden="true"><i></i></div>
        <div class="pa-search-copy">
          <p class="pa-kicker">Frostbound Ring</p>
          <h3><span role="status" data-pa-waiting></span></h3>
          ${petName ? `<p class="pa-muted pa-search-pet">${e(petName)}</p>` : ""}
          <div class="pa-search-time" data-pa-countdown></div>
          <p class="pa-muted" data-pa-signal hidden>Pack Signal active · Eligible players can see this search in game.</p>
        </div>
      </div>
      <div class="pa-actions">
        ${state.queueDeadline !== null ? '<button type="button" class="pa-primary" data-pa-practice disabled>Enter practice</button>' : ""}
        ${queue.canLeave === true ? `<button type="button" data-pa-leave ${disabled ? "disabled" : ""}>Leave queue</button>` : ""}
      </div>
    </section>` : "";
    target.innerHTML = `<section class="pa-compact">${search}${card}
      ${rank?.name ? `<div class="pa-card pa-card-title"><strong>${e(rank.name)}</strong><span class="pa-muted">${points} pts · ${shown(rank.wins)} W / ${shown(rank.losses)} L</span></div>` : ""}
      ${queue ? "" : `<div class="pa-card pa-compact"><div class="pa-card-title"><h3>Free Duel</h3><span class="pa-chip">${shown(model.freeLeft)} free left</span></div>
        <p class="pa-muted" role="status" data-pa-waiting></p>
        ${!equipped ? '<p class="pa-muted">Equip this pet to enter. This also changes your Tactical Ops companion.</p>' : ""}
        ${ready && !equipped
          ? `<button type="button" data-pa-equip ${disabled ? "disabled" : ""}>Equip companion</button>`
          : `<button type="button" class="pa-primary" data-pa-queue ${disabled || !ready ? "disabled" : ""}>${ready ? "Find opponent" : model.available === false ? "Arena unavailable" : "No free entries available"}</button>`}
        ${ready && equipped ? '<p class="pa-muted">No match? Practice unlocks after a short wait.</p>' : ""}
      </div>`}
      <div class="pa-actions"><button type="button" data-pa-legacy ${disabled ? "disabled" : ""}>${receipt?.mode === "ranked" && receipt.id !== state.battleSeenId ? "Watch duel result" : "Watch last duel"}</button>
        <button type="button" data-pa-tab="passives" ${state.busy ? "disabled" : ""}>Improve this pet</button></div></section>`;
    syncWaitingStatus();
    if (queue) {
      syncQueueCountdown();
      state.queueTimer = w.setInterval(syncQueueCountdown, 1000);
    }
    schedulePoll();
  }

  function syncWaitingStatus(connected = !queueInfo() || state.queueSync) {
    const node = el("[data-pa-waiting]");
    if (!node) return;
    const count = integer(state.model?.waitingCount);
    const q = queueInfo();
    const search = el("[data-pa-search]");
    if (search) search.dataset.phase = !connected ? "reconnecting" : q.resolving ? "resolving" : "searching";
    const message = !connected ? "Reconnecting…"
      : q?.resolving ? "Match found. Finishing your duel…"
      : q ? "Searching for an opponent…"
      : count === null ? "Search for a match in Pet Arena."
      : count === 0 ? "No opponents waiting right now."
      : count === 1 ? "1 opponent waiting."
      : `${count} opponents waiting.`;
    // Keep focus and avoid repeating the same announcement during polling.
    if (node.textContent !== message) node.textContent = message;
  }

  function syncQueueCountdown() {
    const countdown = el("[data-pa-countdown]"), practice = el("[data-pa-practice]");
    const signal = el("[data-pa-signal]");
    if (signal) signal.hidden = !state.queueSync || performance.now() >= state.queueSignalDeadline;
    if (!countdown) return;
    if (!state.queueSync || state.queueDeadline === null) {
      const message = !state.queueSync ? "Checking your search with the Arena." : "";
      if (countdown.textContent !== message) countdown.textContent = message;
      if (practice) practice.disabled = true;
      return;
    }
    const seconds = Math.max(0, Math.ceil((state.queueDeadline - Date.now()) / 1000));
    const message = seconds > 0 ? `Practice unlocks in ${seconds}s` : "Practice ready · Or keep searching";
    if (countdown.textContent !== message) countdown.textContent = message;
    if (practice) practice.disabled = seconds > 0 || state.busy || !!state.pending;
  }

  function schedulePoll() {
    w.clearTimeout(state.poll);
    if (state.open && state.tab === "duel" && !state.battle && state.model?.available !== false &&
        (queueInfo() || integer(state.model?.waitingCount) !== null)) {
      state.poll = w.setTimeout(() => {
        if (document.hidden || state.busy || state.pending) schedulePoll();
        else void loadState({background:true});
      }, queueInfo() ? 3500 : 5000);
    }
  }

  function normalizeLegacy(data, battleId) {
    if (!data || !data.p1 || !data.p2 || !Array.isArray(data.steps) || typeof data.you_are_p1 !== "boolean") return null;
    const youAreP1 = data.you_are_p1;
    const player = youAreP1 ? data.p1 : data.p2, opponent = youAreP1 ? data.p2 : data.p1;
    const winner = text(data.winner_uid), own = text(youAreP1 ? data.p1_uid : data.p2_uid), foe = text(youAreP1 ? data.p2_uid : data.p1_uid);
    return {
      id: battleId,
      outcome: winner && own && winner === own ? "victory" : winner && foe && winner === foe ? "defeat" : null,
      player, opponent, legacy: true, wager: data.match_wager, reason: data.winner_reason,
      events: data.steps.map(s => ({
        actor: s.who === "player" ? (youAreP1 ? "player" : "opponent") : s.who === "enemy" ? (youAreP1 ? "opponent" : "player") : null,
        playerHp: youAreP1 ? (s.playerHp ?? s.pHp) : (s.enemyHp ?? s.eHp),
        opponentHp: youAreP1 ? (s.enemyHp ?? s.eHp) : (s.playerHp ?? s.pHp),
        damage: s.dmg, critical: s.crit === true, dodge: s.dodged === true || s.dodge === true,
        effects: Array.isArray(s.effects) ? s.effects : []
      }))
    };
  }

  async function loadLegacyReplay(id = null) {
    const view = state.view;
    ++state.read;
    state.loading = true;
    clearTimers();
    setNote("");
    render();
    try {
      const modern = normalizeReceipt(state.model || {});
      if (modern && (!id || modern.id === id)) {
        state.loading = false;
        showBattle(modern);
        return;
      }
      let battleId = id || battleIdOf(state.model);
      if (!battleId) {
        const last = await post("/webapp/arena/last");
        battleId = last.battle_id || last.data?.battle_id;
      }
      if (!battleId) {
        if (view !== state.view) return;
        state.loading = false;
        setNote("No confirmed Arena duel is available to watch yet.");
        render();
        return;
      }
      const res = await post("/webapp/arena/replay", {battle_id: battleId});
      if (view !== state.view) return;
      const receipt = normalizeLegacy(res.data, battleId);
      if (!receipt) throw new Error("invalid_receipt");
      state.loading = false;
      showBattle(receipt);
    } catch (_) {
      if (view !== state.view) return;
      state.loading = false;
      setNote("No confirmed Arena duel was found.");
      render();
    }
  }

  function showBattle(battle) {
    if (!battle || !Array.isArray(battle.events)) return;
    pause(); clearTimers(); destroySprites();
    state.tab = "duel"; state.battle = battle; state.battleSeenId = battle.id; state.step = 0;
    renderBattle();
    el("[data-pa-battle-heading]")?.focus();
    if (!staticMotion() && battle.events.length) play();
    else if (!battle.events.length) finish();
  }

  function fighterMarkup(p, side) {
    const max = integer(p.hpMax ?? p.maxHp ?? p.max_hp);
    return `<div class="pa-fighter" data-side="${side}">
      <div class="pa-label"><strong>${e(p.pet_name || p.name || (side === "player" ? "Your companion" : "Opponent"))}</strong>
      ${p.archetype ? `<div class="pa-badge pa-badge-center">${crest(p.archetype)}<span class="pa-chip">${e(label(p.archetype))}</span></div>` : ""}
      <progress aria-label="${side === "player" ? "Your pet HP" : "Opponent HP"}" max="${Math.max(1, max ?? 1)}" value="${max ?? 0}" ${max === null ? "hidden" : ""}></progress>
      <div data-pa-hp class="pa-hp-value">${max === null ? "HP unavailable" : max + " / " + max + " HP"}</div></div></div>`;
  }

  function renderBattle() {
    destroySprites();
    el(".pa-tabs").hidden = true;
    el("[data-pa-selector]").innerHTML = "";
    el("[data-pa-footer]").innerHTML = returnButton();
    const b = state.battle;
    const tag = b.mode ? label(b.mode) : "Confirmed duel";
    const matchup = b.mode === "practice" ? "Practice · no archetype matchup bonus" : b.mode === "ranked" ? matchupLine(b.player,b.opponent) : "";
    el("[data-pa-content]").innerHTML = `<div class="pa-duel">
      <div class="pa-card-title"><h3 tabindex="-1" data-pa-battle-heading>${e(tag)}</h3>
        ${integer(b.wager) !== null ? `<span class="pa-muted">${integer(b.wager) ? shown(b.wager) + " Bones wager" : "No wager"}</span>` : ""}</div>
      <div class="pa-stage">
        <div class="pa-combatants">${fighterMarkup(b.player,"player")}${fighterMarkup(b.mode === "practice" ? {...b.opponent, archetype: null} : b.opponent,"opponent")}</div>
        <div class="pa-arena-view">
          <span class="pa-versus" aria-hidden="true">VS</span>
          <div class="pa-ground" aria-hidden="true"></div>
          <div class="pa-actor" data-actor="player"><span class="pa-actor-footprint" aria-hidden="true"></span><div class="pa-art"></div></div>
          <div class="pa-actor" data-actor="opponent"><span class="pa-actor-footprint" aria-hidden="true"></span><div class="pa-art"></div></div>
          <div class="pa-strike-cue" data-pa-strike-cue aria-hidden="true" hidden></div>
        </div>
        ${matchup ? `<p class="pa-matchup">${e(matchup)}</p>` : ""}
        <div class="pa-event"><span class="pa-event-count" data-pa-event-count ${b.events.length ? "" : "hidden"}>0 / ${b.events.length}</span><span class="pa-effect-icons" aria-hidden="true" data-pa-effect-icons></span><p data-pa-event>${b.events.length ? "Combatants ready" : "No action log is available for this duel."}</p></div>
      </div>
      <div class="pa-card pa-result" data-pa-result role="status" aria-atomic="true" hidden></div>
      <div class="pa-actions" data-pa-battle-controls></div>
      <details class="pa-log pa-card"><summary>Confirmed battle log</summary><ol data-pa-log></ol></details></div>`;
    state.playerSprite = renderArt(el('[data-actor="player"] .pa-art'), b.player, true);
    state.opponentSprite = renderArt(el('[data-actor="opponent"] .pa-art'), b.opponent, true, true);
    renderControls();
  }

  function effectText(effect) {
    if (typeof effect === "string") return label(effect);
    if (!effect || typeof effect.key !== "string") return "";
    const name = effect.side === "player" ? text(state.battle.player.pet_name || state.battle.player.name) : effect.side === "opponent" ? text(state.battle.opponent.pet_name || state.battle.opponent.name) : "";
    const amount = integer(effect.amount);
    return `${name ? name + ": " : ""}${effect.name || label(effect.key)}${amount !== null ? " (" + amount + ")" : ""}`;
  }

  function updateHp(side, hp, max) {
    const v = integer(hp);
    if (v === null) return;
    const fighter = el(`[data-side="${side}"]`);
    const prog = fighter.querySelector("progress");
    if (max !== null) { prog.value = v; prog.setAttribute("aria-valuetext", `${v} of ${max} HP`); }
    const field = fighter.querySelector("[data-pa-hp]");
    field.textContent = `${v}${max === null ? "" : " / " + max} HP`;
  }

  function applyEvent(step, animate, announce = true) {
    const b = state.battle;
    const player = el('[data-actor="player"]'), opponent = el('[data-actor="opponent"]');
    const attacked = step.actor === "player" ? player : step.actor === "opponent" ? opponent : null;
    const target = step.actor === "player" ? opponent : step.actor === "opponent" ? player : null;
    const name = step.actor === "player" ? b.player.pet_name || b.player.name : step.actor === "opponent" ? b.opponent.pet_name || b.opponent.name : null;
    const damage = integer(step.damage);
    const effects = Array.isArray(step.effects) ? step.effects.map(effectText).filter(Boolean) : [];
    const parts = [];
    if (name && step.dodge === true) parts.push(text(name) + "’s attack was dodged");
    else if (name && damage !== null && (damage > 0 || !effects.length)) parts.push(`${name}: ${damage} damage${step.critical === true ? " · Critical" : ""}`);
    if (effects.length) parts.push(effects.join(" · "));
    if (!parts.length) parts.push("Recorded combat event");
    const log = parts.join(" • ");
    const line = document.createElement("li");
    line.textContent = log;
    el("[data-pa-log]").append(line);
    [player, opponent].forEach(unit => {
      delete unit.dataset.phase;
      delete unit.dataset.recordedRole;
    });
    if (announce) {
      // Spatial echo of the authoritative event, not a damage calculation.
      const cue = el("[data-pa-strike-cue]");
      const kind = !target ? "" : step.dodge === true ? "dodge" : damage > 0 ? (step.critical === true ? "critical" : "hit") : "";
      if (kind && attacked) {
        attacked.dataset.recordedRole = "source";
        target.dataset.recordedRole = kind;
      }
      cue.hidden = !kind;
      cue.dataset.kind = kind;
      cue.dataset.side = target?.dataset.actor || "";
      cue.textContent = kind === "dodge" ? "Dodge" : kind ? (kind === "critical" ? "Critical · " : "") + damage + " dmg" : "";
      el("[data-pa-event]").textContent = log;
      el("[data-pa-event-count]").textContent = `${state.step} / ${b.events.length}`;
      const event = el(".pa-event");
      event.dataset.emphasis = step.critical === true && damage > 0 ? "critical" : step.dodge === true ? "dodge" : effects.length ? "passive" : damage > 0 ? "hit" : "";
      const actual = Array.isArray(step.effects) ? [...new Set(step.effects.map(a => a?.key).filter(a => PASSIVE_ART.has(a)))] : [];
      el("[data-pa-effect-icons]").innerHTML = actual.map(key => passiveIcon(key, "pa-trigger-icon")).join("");
    }
    updateHp("player", step.playerHp, integer(b.player.hpMax ?? b.player.maxHp ?? b.player.max_hp));
    updateHp("opponent", step.opponentHp, integer(b.opponent.hpMax ?? b.opponent.maxHp ?? b.opponent.max_hp));
    if (animate && attacked && target && !staticMotion()) {
      // Skip synthetic reactions: replay animates only a recorded hit or dodge.
      if (step.dodge === true || damage > 0) {
        void attacked.offsetWidth;
        const sourceSprite = step.actor === "player" ? state.playerSprite : state.opponentSprite;
        const targetSprite = step.actor === "player" ? state.opponentSprite : state.playerSprite;
        // Sprite-native motion already articulates the animal. Do not add a whole-art slide on top.
        if (sourceSprite) sourceSprite.play?.("attack");
        else attacked.dataset.phase = "attack";
        if (step.dodge !== true && targetSprite) targetSprite.play?.("hurt");
        else target.dataset.phase = step.dodge === true ? "dodge" : "hurt";
      }
    }
  }

  function normalizeOutcome(input) {
    const value = text(input).toLowerCase();
    return value === "win" || value === "won" || value === "victory" ? "victory"
      : value === "loss" || value === "lost" || value === "defeat" ? "defeat"
        : value === "draw" ? "draw" : null;
  }

  function renderControls() {
    if (!state.battle || !el("[data-pa-battle-controls]")) return;
    const controls = el("[data-pa-battle-controls]");
    const done = state.step >= state.battle.events.length;
    const active = document.activeElement?.getAttribute("data-pa-battle-action");
    const output = done
      ? `<button type="button" data-pa-battle-action="lobby">${state.model ? "Back to Arena" : "Arena lobby"}</button>
        <button type="button" data-pa-battle-action="passives">Improve pet</button>
        ${state.battle.events.length ? '<button type="button" data-pa-battle-action="replay">Replay duel</button>' : ""}`
      : `<button type="button" data-pa-battle-action="play">${state.playing ? "Pause" : "Play"}</button>
        ${state.playing ? "" : '<button type="button" data-pa-battle-action="step">Next event</button>'}
        <button type="button" data-pa-battle-action="skip">Skip to result</button>`;
    if (controls.innerHTML !== output) {
      controls.innerHTML = output;
      if (active) (Array.from(controls.querySelectorAll("button")).find(b => b.dataset.paBattleAction === active) || controls.querySelector("button"))?.focus({preventScroll:true});
    }
  }

  function awardText(battle) {
    if (!battle.rewards || typeof battle.rewards !== "object") return null;
    const items = [];
    for (const [name, ...keys] of [["Scrap","scrap"],["pet XP","petXp","pet_xp"],["Arena points","arenaPoints","rankPts","rank_pts"],["Bones","bones"],["XP","playerXp","xp"]]) {
      const qty = integer(keys.map(key => battle.rewards[key]).find(value => value != null));
      if (qty > 0) items.push(`+${qty} ${name}`);
    }
    const shards = integer(battle.rewards.shards);
    if (shards > 0 && battle.rewards.shardSlot) items.push(`+${shards} ${label(battle.rewards.shardSlot)} shard${shards === 1 ? "" : "s"}`);
    return items.length ? "Confirmed rewards: " + items.join(" · ")
      : battle.rewards.status === "cooldown" ? "No payout: the practice reward is on cooldown."
      : battle.rewards.status === "cap" ? "No payout: the daily practice reward limit was reached." : null;
  }

  function finish() {
    w.clearTimeout(state.timer); state.timer = 0; state.playing = false;
    if (!state.battle || !el("[data-pa-result]")) return;
    const b = state.battle, result = el("[data-pa-result]"), outcome = normalizeOutcome(b.outcome);
    const award = awardText(b);
    const detail = FINISH[text(b.reason).toLowerCase()];
    const change = b.mode === "ranked" ? b.rankChange : null;
    const delta = score(change?.delta), points = score(change?.pointsAfter);
    el("[data-pa-strike-cue]").hidden = true;
    el(".pa-arena-view").querySelectorAll(".pa-actor").forEach(unit => {
      delete unit.dataset.phase;
      delete unit.dataset.recordedRole;
    });
    result.hidden = false;
    result.dataset.outcome = outcome || "";
    result.innerHTML = `<h3>${outcome ? label(outcome) : "Duel complete"}</h3>
      ${detail ? `<p class="pa-muted">${e(detail)}</p>` : ""}
      ${award ? `<p>${e(award)}</p>` : ""}
      ${delta !== null && points !== null ? `<p data-pa-rank-delta>Ranking: ${delta > 0 ? "+" : ""}${delta} pts · ${points} pts after duel</p>` : ""}`;
    if (outcome === "victory" || outcome === "defeat") {
      const winner = outcome === "victory" ? "player" : "opponent";
      const loser = winner === "player" ? "opponent" : "player";
      el(`[data-actor="${winner}"]`).dataset.phase = "victory";
      el(`[data-actor="${loser}"]`).dataset.phase = "defeat";
      if (!staticMotion()) (winner === "player" ? state.playerSprite : state.opponentSprite)?.play?.("victory");
    }
    renderControls();
  }

  function stepOnce(animate = true) {
    if (!state.battle || state.step >= state.battle.events.length) return;
    state.playerSprite?.play?.("idle");
    state.opponentSprite?.play?.("idle");
    const step = state.battle.events[state.step++];
    applyEvent(step, animate);
    if (state.step === state.battle.events.length) {
      if (animate && state.playing) state.timer = w.setTimeout(finish, 320);
      else finish();
      return;
    }
    if (state.playing) state.timer = w.setTimeout(stepOnce, 490);
    else renderControls();
  }

  function pause() {
    state.playing = false;
    w.clearTimeout(state.timer); state.timer = 0;
    if (state.battle && state.step >= state.battle.events.length) finish();
    else renderControls();
  }

  function play() {
    if (!state.battle || state.playing || state.step >= state.battle.events.length) return;
    state.playing = true;
    renderControls();
    stepOnce();
  }

  function skip() {
    pause();
    if (!state.battle) return;
    const events = state.battle.events;
    while (state.step < events.length) applyEvent(events[state.step++], false, state.step === events.length);
    finish();
  }

  function backToLobby(tab = "duel") {
    pause(); destroySprites();
    state.battle = null;
    state.tab = tab;
    state.reviewKey = null;
    void loadState();
  }

  async function mutate(path, body, description) {
    if (state.busy) return;
    if (state.pending && path) return;
    if (!state.pending && path) state.pending = {path, body:{...body,run_id:requestId()}, description};
    const action = state.pending;
    if (!action) return;
    const view = state.view;
    state.busy = true;
    state.read++;
    clearTimers();
    setNote("Waiting for confirmation…");
    render();
    try {
      const requestedAt = performance.now();
      const result = await boundedCommand(action);
      if (view !== state.view) return;
      state.pending = null;
      state.busy = false;
      state.reviewKey = null;
      const model = result.state || result;
      const battle = result.battle || result.receipt?.battle;
      const note = result.queueRequestExpired ? "The original search ended. No new entry was started."
        : result.leaveStatus === "settling" ? "Your match was already found. The duel is finishing."
        : result.leaveStatus === "matched" ? "Your duel is ready."
        : result.leaveStatus === "ended" ? "That search has already ended."
        : action.path.endsWith("/queue") && model.queue?.id ? "" : action.description;
      if (applyModel(model, requestedAt)) render();
      else await loadState();
      if (view !== state.view) return;
      setNote(note);
      if (battle?.id && battle.player && battle.opponent && Array.isArray(battle.events)) showBattle(battle);
      if (action.path.endsWith("/passive/upgrade") || action.path.endsWith("/pets/set") || battle) {
        try { void Promise.resolve(w.loadProfile?.()).catch(() => {}); } catch (_) {}
        try { void Promise.resolve(w.loadPlayerState?.()).catch(() => {}); } catch (_) {}
        try { void Promise.resolve(w.PetQuickActions?.refresh?.()).catch(() => {}); } catch (_) {}
      }
    } catch (error) {
      if (view !== state.view) return;
      state.busy = false;
      const status = Number(error?.status ?? error?.data?.status ?? 0);
      if ((status >= 400 && status < 500) || (error?.data?.ok === false && status < 500)) {
        state.pending = null;
        state.reviewKey = null;
        setNote(errorMessage(error));
        await loadState();
      } else {
        setNote("Could not confirm the result. Use Confirm previous action to retry the same request safely.");
        render();
      }
    }
  }

  function click(evt) {
    const btn = evt.target.closest?.("button");
    if (evt.target === root() || btn?.hasAttribute("data-pa-close")) { close(); return; }
    if (!btn || btn.disabled || state.busy) return;
    const tab = btn.getAttribute("data-pa-tab");
    if (tab) {
      if (state.tab !== tab) {
        state.tab = tab; state.reviewKey = null;
        if (tab === "ranking") void loadRanking();
        else if (state.model && !(tab === "duel" && queueInfo())) render();
        else void loadState();
        el(`.pa-tabs [data-pa-tab="${tab}"]`)?.focus({preventScroll:true});
      }
      return;
    }
    if (btn.hasAttribute("data-pa-rank-refresh")) { void loadRanking(); return; }
    if (btn.hasAttribute("data-pa-rank-queue")) {
      state.tab = "duel";
      void loadState({focus: "[data-pa-queue], [data-pa-leave], [data-pa-equip]"});
      return;
    }
    if (btn.hasAttribute("data-pa-return")) { close({returnToHost:true}); return; }
    if (btn.hasAttribute("data-pa-refresh")) { void loadState({focus: "[data-pa-refresh], [data-pa-pet]"}); return; }
    if (btn.hasAttribute("data-pa-legacy")) { void loadLegacyReplay(); return; }
    if (btn.hasAttribute("data-pa-retry-action")) { void mutate(); return; }
    if (btn.hasAttribute("data-pa-resume-upgrade")) {
      const pending = state.model?.pendingUpgrade;
      if (pending?.requestId && pending.petId && pending.passiveKey && integer(pending.oldLevel) !== null) {
        state.pending = {path:API + "/passive/upgrade", body:{petId:pending.petId,passiveKey:pending.passiveKey,
          expectedLevel:pending.oldLevel,run_id:pending.requestId}, description:"Upgrade confirmed by the server."};
        void mutate();
      }
      return;
    }
    if (btn.hasAttribute("data-pa-my-pets")) { close({returnToHost:false}); void w.MyPets?.open?.(); return; }
    if (btn.hasAttribute("data-pa-review")) {
      state.reviewKey = btn.dataset.paReview;
      render();
      el("[data-pa-upgrade]")?.focus({preventScroll:true});
      return;
    }
    if (btn.hasAttribute("data-pa-dismiss")) {
      state.reviewKey = null; render(); return;
    }
    if (btn.hasAttribute("data-pa-upgrade")) {
      const passive = state.model?.passives.find(p => p.key === btn.dataset.paUpgrade && p.canUpgrade === true);
      if (passive && passive.key === state.reviewKey) void mutate(API + "/passive/upgrade",
        {petId:state.selectedPetId,passiveKey:passive.key,expectedLevel:passive.level}, "Upgrade confirmed by the server.");
      return;
    }
    if (btn.hasAttribute("data-pa-equip")) {
      void mutate("/webapp/pets/set", {petId:state.selectedPetId}, "Companion equipped.");
      return;
    }
    if (btn.hasAttribute("data-pa-queue")) {
      if (state.selectedPetId === text(state.model?.equippedPetId)) void mutate(API + "/queue",
        {petId:state.selectedPetId}, "Arena entry confirmed.");
      return;
    }
    if (btn.hasAttribute("data-pa-leave")) {
      const q = queueInfo();
      if (q?.canLeave === true && !q.resolving) void mutate(API + "/leave", {queueId:q.id}, "Left the queue.");
      return;
    }
    if (btn.hasAttribute("data-pa-practice")) {
      const q = queueInfo();
      if (q && state.queueSync && state.queueDeadline !== null && Date.now() >= state.queueDeadline) void mutate(API + "/practice",
        {queueId:q.id}, "Practice confirmed.");
      return;
    }
    switch (btn.dataset.paBattleAction) {
      case "play": if (state.playing) pause(); else play(); break;
      case "step": stepOnce(false); break;
      case "skip": skip(); break;
      case "replay": showBattle(state.battle); break;
      case "lobby": backToLobby(); break;
      case "passives": backToLobby("passives"); break;
    }
  }

  w.Arena = Object.freeze({
    init(deps = {}) { apiPost = deps.apiPost || apiPost; tg = deps.tg || tg || w.Telegram?.WebApp || null; },
    open, close
  });
})(window);
