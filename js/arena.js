/* Pet Arena presents the existing server duel and passive contracts. No client combat simulation. */
(function (w) {
  "use strict";

  const API = "/webapp/pet-arena";
  const ART_SHEET = "/css/pet_arena.css?v=pet-arena-ranking-hall-match-search-v1-mobile-1-frostbound-v7-arena-v2-composed-review-experience-v1-mobile-motion-named-v2-unified-hall-v1-frostbound-sanctuary-v1-identity-v1-hall-r2-ring-premium-v1-final-r1-decision-c1";
  const ART_ROOT = "/images/pet_arena/v1";
  const FROSTBOUND_ART = "/images/pet_arena/frostbound-v1";
  const RING_EMBLEMS = Object.freeze({
    duel:"icons/battle", passives:"icons/companion", ranking:"icons/leaderboard",
    history:"icons/history", target:"icons/target", defense:"results/defense",
    victory:"results/victory", defeat:"results/defeat", equipped:"status/equipped",
    "rune-dust":"resources/rune-dust", "moonstone-orb":"resources/moonstone-orb"
  });
  const ringEmblem = key => Object.hasOwn(RING_EMBLEMS,key)
    ? `<img class="pa-ring-emblem" alt="" width="24" height="24" decoding="async" src="${FROSTBOUND_ART}/${RING_EMBLEMS[key]}.webp">`
    : "";
  // The canonical local adult portraits face left in their source files.
  // This set selects the canonical Alpha artwork and authored motion only.
  const LEFT_FACING_DUEL_ART = new Set(["husky_alpha", "icywolf_alpha"]);
  // Exact canonical match only. Atlas rows share a planted four-paw registration.
  const ALPHA_MOTION = Object.freeze({
    frameW:192, frameH:192, cols:10, rows:Object.freeze({
      idle:{row:0,frames:9,fps:7}, attack:{row:1,frames:10,fps:24},
      hurt:{row:2,frames:7,fps:24}, dodge:{row:3,frames:10,fps:24},
      defeat:{row:4,frames:7,fps:24}, victory:{row:5,frames:9,fps:12}
    })
  });
  const LUNGE = [0,-.05,-.07,.08,.62,1,.86,.59,.23,0];
  const EVADE = [0,-.05,.18,.51,.88,1,.65,.31,.10,0];
  const ATTACK_LIFT = [0,0,0,-.008,-.039,0,-.027,-.019,0,0];
  const DODGE_LIFT = [0,0,0,-.012,-.02,0,-.016,-.008,0,0];
  // Registered mouth and forward-shoulder points in the exact two battle atlases.
  const HIT_ANCHORS = {
    husky_alpha: {jaw:32,pelage:42,impactY:63},
    icywolf_alpha:{jaw:21,pelage:32,impactY:65},
  };
  const motionPlans = new WeakMap();
  function advanceClip(container, clip, frame) {
    const motion=motionPlans.get(container);
    if (!motion || motion.clip!==clip) {
      if (container.hasAttribute("data-pa-travel")) {
        delete container.dataset.paTravel;
        container.style.removeProperty("translate");
        container.closest("[data-actor]")?.style.removeProperty("--pa-shadow-shift");
      }
      return;
    }
    const progress=(clip === "attack" ? LUNGE : EVADE)[frame] || 0;
    const lift=(clip === "attack" ? ATTACK_LIFT : DODGE_LIFT)[frame] || 0;
    // The penultimate key re-plants the near hind paw on its neutral
    // mark. Its local atlas offset is canceled by the mirrored root.
    const replantOffset = frame === 8 ? (clip === "attack" ? 4 : 2) : null;
    const dx = replantOffset === null ? motion.dx*progress
      : Math.sign(motion.dx)*motion.size*replantOffset/192;
    container.dataset.paTravel=String(frame);
    container.closest("[data-actor]")?.style.setProperty("--pa-shadow-shift", dx.toFixed(2)+"px");
    container.style.translate=`${dx.toFixed(2)}px ${(motion.size*lift).toFixed(2)}px`;
  }
  function choreography(source, target, dodge) {
    // Layout or sprite readiness can change between recorded exchanges.
    for (const unit of [source, target]) {
      const art = unit?.el?.parentElement;
      if (art) motionPlans.delete(art);
    }
    if (!source?.ready || !target?.ready || !source.el.dataset.paSpecies || !target.el.dataset.paSpecies) return;
    const sourceArt=source.el.parentElement, targetArt=target.el.parentElement;
    const left=sourceArt.closest("[data-actor]").dataset.actor==="player";
    const sourceBounds=source.canvas.getBoundingClientRect(), targetBounds=target.canvas.getBoundingClientRect();
    const size=Math.min(sourceBounds.width,sourceBounds.height);
    const rivalSize=Math.min(targetBounds.width,targetBounds.height);
    if (!size || !rivalSize) return;
    const xAt=(rect,displaySize,coord,mirrored)=>rect.left+rect.width/2+(coord/192-.5)*displaySize*(mirrored?-1:1);
    const src=HIT_ANCHORS[source.el.dataset.paSpecies], dest=HIT_ANCHORS[target.el.dataset.paSpecies];
    const muzzle=xAt(sourceBounds,size,src.jaw,left);
    const shoulder=xAt(targetBounds,rivalSize,dest.pelage,!left);
    const travel=shoulder-muzzle;
    // Visual relocation is possible only on the two registered, decoded sprites.
    // Do not overshoot or move a legacy/proxy sprite.
    if (Math.abs(travel)>size*.80 || travel*(left?1:-1)<0) return;
    const stage=sourceArt.closest(".pa-arena-view").getBoundingClientRect();
    const contactPoint={
      x:shoulder-stage.left,
      y:targetBounds.bottom-(1-dest.impactY/192)*rivalSize-stage.top
    };
    motionPlans.set(sourceArt,{clip:"attack",size,dx:travel,contactPoint});
    if (dodge) motionPlans.set(targetArt,{clip:"dodge",size:rivalSize,dx:(left?1:-1)*rivalSize*.105});
    else motionPlans.delete(targetArt);
  }
  const ALPHA_CONTACT_MS = Math.round(5 * 1000 / ALPHA_MOTION.rows.attack.fps);
  const PASSIVE_ART = new Set(["savage_execute","iron_fur","blood_rage","phantom_step","backstab","venom_fang","void_howl","soul_drain","glitch_burst"]);
  function crest(key, className = "") {
    const id = text(key).toLowerCase();
    return Object.hasOwn(ROLE,id) ? `<img class="pa-crest ${className}" src="${ART_ROOT}/archetypes/${id}.webp" alt="" decoding="async">` : "";
  }
  function passiveIcon(key, className = "") {
    return PASSIVE_ART.has(key) ? `<img class="pa-passive-icon ${className}" src="${ART_ROOT}/passives/${key}.webp" alt="" decoding="async" loading="lazy">` : "";
  }
  const state = {
    open: false, view: 0, read: 0, tab: "duel", selectedPetId: "", model: null, compatibility: false, findOpen: false,
    loading: false, pending: null, busy: false, note: "", onReturn: null, returnLabel: "", navStack: false, battle: null, battleSeenId: null,
    queueDeadline: null, queueSignalDeadline: 0, queueSync: false, queueBaseline: null, queueTimer: 0, poll: 0, timer: 0, contact: 0, run: 0, step: 0, playing: false, sprites: [], overflow: "",
    opener: null, back: null, reviewKey: null, ranking: null, rankLoading: false, rankNotice: "", practiceFromRanking: "", rankRead: 0
  };
  const reduced = w.matchMedia?.("(prefers-reduced-motion: reduce)");
  const mobileLite = w.matchMedia?.("(pointer: coarse), (max-width: 768px)");
  const lite = () => document.documentElement.classList.contains("ah-perf-lite");
  const pkg2 = () => root()?.dataset.paPkg2 === "on" && w.ArenaDuelEvolution?.isActive?.() === true;
  let pkg2Pending = null;
  function loadPkg2Script() {
    if (w.ArenaDuelEvolution) return Promise.resolve(true);
    if (pkg2Pending) return pkg2Pending;
    pkg2Pending = new Promise(resolve => {
      const script = document.createElement("script");
      script.src = "/js/arena_duel_evolution.js?v=duel-evolution-v3";
      const finish = ok => {
        w.clearTimeout(timeout);
        script.onload = script.onerror = null;
        if (!ok) script.remove();
        resolve(ok);
      };
      const timeout = w.setTimeout(() => finish(false), 4000);
      script.onload = () => finish(Boolean(w.ArenaDuelEvolution));
      script.onerror = () => finish(false);
      document.head.append(script);
    }).finally(() => { pkg2Pending = null; });
    return pkg2Pending;
  }
  function pkg2Requested() {
    try {
      const query = new URLSearchParams(w.location.search || "");
      if (w.AH_PET_ARENA_DUEL_EVOLUTION === false || query.get("pkg2") === "0" || query.get("ahPkg2") === "0") return false;
      if (w.AH_PET_ARENA_DUEL_EVOLUTION === true || query.get("pkg2") === "1" || query.get("ahPkg2") === "1") return true;
      return w.localStorage?.getItem("ah.petArena.duelEvolution") === "1";
    } catch (_) {
      return false;
    }
  }
  async function preparePkg2(view) {
    if (!pkg2Requested()) return false;
    if (!await loadPkg2Script() || !pkg2Requested() || view !== state.view || !state.open) return false;
    if (!await w.ArenaDuelEvolution?.prepare?.() || !pkg2Requested() || view !== state.view || !state.open) return false;
    // Never rebuild in-flight combat or a pending command. Wait until the next
    // natural lobby render; this helper may be slow or unavailable.
    if (state.battle && state.step === 0 && el(".pa-arena-view")) {
      root()?.setAttribute("data-pa-pkg2", "on");
      w.ArenaDuelEvolution.mountBattle(root(),state.battle);
    } else if (!state.battle && !state.busy && !state.pending) {
      root()?.setAttribute("data-pa-pkg2", "on");
      if (!state.loading) render();
    }
    return true;
  }
  // The app automatically selects Lite on normal phones. Keep their combat
  // portraits responsive without loading atlases or overriding Reduced Motion.
  const staticMotion = () => reduced?.matches || (lite() && !(mobileLite?.matches ?? w.innerWidth <= 768));
  const spriteMotion = () => !staticMotion() && !lite();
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
  const SHARED_CHALLENGE_LIMIT = "Ranked and practice share the companion challenge limit.";
  function decisionRole(raw) {
    const role = text(raw).toLowerCase();
    if (!Object.hasOwn(ROLE,role)) return "";
    return `<span class="pa-decision-role"><img class="pa-crest" width="24" height="24" src="${ART_ROOT}/decision-emblems/${role}.webp" alt="" decoding="async">${e(label(role))}</span>`;
  }
  function decisionMatchup(player, rival) {
    const a = text(player?.archetype).toLowerCase(), b = text(rival?.archetype).toLowerCase();
    if (!Object.hasOwn(ARENA_MATCHUP,a) || !Object.hasOwn(ARENA_MATCHUP,b)) return "";
    const edge = a === b ? "neutral" : ARENA_MATCHUP[a] === b ? "advantage" : "disadvantage";
    const modifier = edge === "neutral" ? "No attack power modifier" : (edge === "advantage" ? "+10%" : "−10%") + " attack power";
    return `<section class="pa-decision-detail pa-decision-matchup" data-pa-advantage="${edge}"><h4>Arena matchup</h4>
      <strong>${edge === "neutral" ? "Same archetype" : e(label(edge) + " vs " + label(b))} · ${modifier}</strong>
      <p class="pa-muted">For your companion. Not a guaranteed outcome.</p></section>`;
  }
  function rivalStats(stats, preview, ownPet) {
    // Only the six fields of the public Async preview snapshot. Do not join
    // this with catalog seeds or compare it with the differently shaped own-pet DTO.
    if (pkg2() && preview) return w.ArenaDuelEvolution.rivalPreviewMarkup(preview, ownPet);
    const fields = ["strength","agility","defense","vitality","luck","intelligence"];
    const known = stats && !Array.isArray(stats) && typeof stats === "object" &&
      fields.every(k => Object.hasOwn(stats,k) && Number.isSafeInteger(stats[k]));
    return known ? `<details class="pa-decision-detail"><summary>Rival combat stats</summary><dl class="pa-decision-stats">${fields.map(k=>`<div><dt>${label(k)}</dt><dd>${stats[k]}</dd></div>`).join("")}</dl></details>`
      : '<p class="pa-muted pa-decision-detail">Rival stats unavailable.</p>';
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
          <button type="button" data-pa-tab="duel" aria-pressed="true">${ringEmblem("duel")}<span>Battle</span></button>
          <button type="button" data-pa-tab="passives" aria-pressed="false">${ringEmblem("passives")}<span>My Companion</span></button>
          <button type="button" data-pa-tab="ranking" aria-pressed="false" hidden>${ringEmblem("ranking")}<span>Leaderboard</span></button>
          <button type="button" data-pa-tab="history" aria-pressed="false">${ringEmblem("history")}<span>Battle History</span></button>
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
    w.addEventListener("pagehide", () => w.ArenaDuelEvolution?.stopMotion?.());
    document.addEventListener("visibilitychange", () => {
      root().toggleAttribute("data-pa-background", document.hidden);
      if (document.hidden) {
        w.ArenaDuelEvolution?.stopMotion?.();
        if (state.playing) pause();
      }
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

  // Art aliases only. Do not use this resolver for battle rules or IDs.
  const ARENA_ART_ALIASES = Object.freeze({
    icywolf_pet: "icywolf", icy_wolf_alpha: "icywolf_alpha", icywolf_alpha_pet: "icywolf_alpha",
    husky_alpha_pet: "husky_alpha"
  });
  const artSpecies = key => typeof key === "string" &&
    Object.hasOwn(ARENA_ART_ALIASES, key) ? ARENA_ART_ALIASES[key] : key;
  function arenaArtIdentity(pet) {
    const fields = [pet.species, pet.pet_key].filter(key => typeof key === "string" && key);
    if (!fields.length && typeof pet.type === "string") fields.push(pet.type);
    const first = artSpecies(fields[0]);
    return fields.every(key => artSpecies(key) === first) ? first : null;
  }

  // Facing belongs to the actual image, not a displayed name or assumed
  // species orientation. These source assets were inspected unmirrored.
  const LEFT_FACING_DUEL_PORTRAITS = new Set([
    "/images/pet_progression/v1/defaultpup.webp",
    "/images/pet_progression/v1/default_alpha.webp",
    "/images/pet_progression/v1/husky_alpha.webp",
    "/images/pet_progression/v1/icywolf_alpha.webp",
    "/images/pet_progression/v1/rustfang.webp",
    "/images/pet_motion/v2/icywolf-master-1.webp"
  ]);
  const CLOUD_DUEL_PORTRAITS = Object.freeze({
    fracture_sentinel_pet: "left", fracture_sentinel_pup: "left", icywolf: "left",
    robopup: "left", rustypup: "left", shadowpup: "left",
    arclynxkit: "right", armadrone_alpha: "right", armadronepup: "right",
    crowpup: "right", cyberboar: "right", cyberboar_alpha: "right",
    darkhuskypup: "right", frostfawn: "right", malamute_alpha: "right",
    malamutepup: "right", nebulapup: "right", raccoon_alpha: "right", raccoonpup: "right"
  });
  function portraitFacing(url) {
    if (!url) return null;
    const {origin, pathname} = new URL(url, w.location.href);
    if (origin === w.location.origin && LEFT_FACING_DUEL_PORTRAITS.has(pathname)) return "left";
    if (origin !== "https://res.cloudinary.com") return null;
    const match = pathname.match(/^\/dnjwvxinh\/image\/upload\/(?:f_auto,q_auto,w_256,c_limit\/)?(?:v\d+\/)?pets\/([a-z0-9_]+)\.(?:png|webp)$/i);
    return match && Object.hasOwn(CLOUD_DUEL_PORTRAITS,match[1]) ? CLOUD_DUEL_PORTRAITS[match[1]] : null;
  }

  function faceDuelArt(node, nativeFacing, opponentSide) {
    if (!node) return;
    // Undeclared external art retains the previously assumed right-facing
    // contract. Do not guess from labels, or mirror a wrapper/effects/UI.
    const face = opponentSide ? "left" : "right";
    node.style.transform = (nativeFacing || "right") === face ? "" : "scaleX(-1)";
  }

  function renderArt(container, pet, animate = false, mirror = false, orientPreview = false) {
    if (!container || !pet) return null;
    let art = safeArtUrl(pet.icon || pet.img || pet.pet_img || pet.pet_icon || pet.image);
    const cloud = "https://res.cloudinary.com/dnjwvxinh/image/upload/";
    const species = arenaArtIdentity(pet);
    const adultPath = LEFT_FACING_DUEL_ART.has(species) ? `/images/pet_progression/v1/${species}.webp` : "";
    const localAdult = adultPath ? safeArtUrl(adultPath) : "";
    const basePortrait = species === "icywolf" ? safeArtUrl(w.PetSprite?.baseIcyWolfPortrait?.(pet)) : "";
    if (localAdult) art = localAdult;
    else if (species === "icywolf") art = safeArtUrl(cloud + "pets/icywolf.png");
    if (art.startsWith(cloud) && /^(v\d+\/)?pets\/[\w-]+\.(png|webp|jpe?g)$/i.test(art.slice(cloud.length))) {
      art = cloud + "f_auto,q_auto,w_256,c_limit/" + art.slice(cloud.length);
    }
    const baseFallback = basePortrait ? art : "";
    if (basePortrait) art = basePortrait;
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
    const localMotion = animate && spriteMotion() && localAdult && art === localAdult
      && w.PetSprite?.supportsTimedClips === true;
    const spriteSheetUrl = localMotion ? (species === "icywolf_alpha" ? "/images/pet_arena/motion-v2/icywolf_alpha-shoulder-pilot-1.webp" : species === "husky_alpha" ? "/images/pet_arena/motion-v2/husky_alpha-organic-q82-1.webp" : `/images/pet_arena/motion-v2/${species}-7.webp`)
      : safeArtUrl(pet.spriteSheetUrl || pet.sprite_sheet_url);
    const spritePet = localMotion ? {...pet,spriteSheetUrl,sprite:ALPHA_MOTION} : {...pet,spriteSheetUrl};
    if (!basePortrait && animate && spriteMotion() && art && spriteSheetUrl && w.PetSprite?.hasSprite?.(spritePet)) {
      try {
        const api = w.PetSprite.mount(container, spritePet, {state:"idle",fallbackUrl:art,
          timedClips:Boolean(localMotion), alt:text(pet.name),
          ...(localMotion ? {onClipFrame:(clip,i)=>advanceClip(container,clip,i)} : {})});
        if(api&&localMotion) api.el.dataset.paSpecies=species;
        if (api) {
          state.sprites.push(api);
          const fallback = api.fallback;
          // The decoded atlas and loading/failed-decode portrait may have
          // different native directions. Keep their transforms independent.
          const atlasFacing = localMotion ? "left" : null;
          faceDuelArt(api.canvas, atlasFacing, mirror);
          faceDuelArt(fallback, portraitFacing(art) || atlasFacing, mirror);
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
      if (animate || orientPreview) {
        const facing = portraitFacing(src);
        if (animate || facing) faceDuelArt(image, facing, mirror);
        else image.style.transform = "";
      }
      image.src = src;
    };
    image.addEventListener("error", () => {
      if (localAdult && image.src !== localAdult) {
        image.addEventListener("error", fallback, {once:true});
        usePortrait(localAdult);
      } else if (baseFallback && image.src !== baseFallback) {
        image.addEventListener("error", fallback, {once:true});
        usePortrait(baseFallback);
      } else fallback();
    }, {once: true});
    usePortrait(art);
    container.append(image);
    return null;
  }

  function clearTimers() {
    w.clearInterval(state.queueTimer); state.queueTimer = 0;
    w.clearTimeout(state.poll); state.poll = 0;
    w.clearTimeout(state.rivalryTimer); state.rivalryTimer = 0;
  }

  function destroySprites() {
    w.ArenaDuelEvolution?.teardown?.(root());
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
    root().removeAttribute("data-pa-pkg2");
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
    root().removeAttribute("data-pa-pkg2");
    if (pkg2Requested() && w.ArenaDuelEvolution?.isActive?.()) root().setAttribute("data-pa-pkg2", "on");
    else void preparePkg2(state.view).catch(() => {});
    root().dataset.paScene = "entrance";
    state.onReturn = typeof options.onReturn === "function" ? options.onReturn : null;
    state.returnLabel = ["Hub", "My Pets", "War Table", "Field Mailbox"].includes(options.returnLabel) ? options.returnLabel : "War Table";
    state.tab = options.tab === "passives" ? "passives" : "duel";
    state.findOpen = false;
    state.selectedPetId = text(options.petId);
    state.reviewKey = null;
    state.battle = null;
    state.battleSeenId = null;
    state.fieldReport = "";
    state.offline = freshOffline();
    state.model = null;
    state.queueBaseline = null;
    state.ranking = null; state.rankLoading = false; state.rankNotice = ""; state.practiceFromRanking = ""; state.rankRead++;
    state.compatibility = false;
    state.loading = true;
    setNote(state.pending ? "There’s a request whose result wasn’t received. Retry it safely to confirm the result." : "");
    render();
    el("[data-pa-close]")?.focus();
    if (options.battleId) {
      await loadLegacyReplay(options.battleId);
      return true;
    }
    if (options.fieldReport) {
      const id = typeof options.fieldReport === "string" ? options.fieldReport : "";
      if (!/^[0-9a-f]{32}$/.test(id)) { await loadState(); return false; }
      const current = state.view;
      state.tab = "history";
      if (!await loadState() || current !== state.view || queueInfo() || state.pending) return false;
      state.busy = true;
      render();
      let confirmed = null;
      try {
        const payload = await boundedCommand({path:ASYNC+"replay",body:{battle:id}});
        if (current === state.view && payload.battle === id && payload.role === "defense" && payload.unranked === false) {
          confirmed = adaptOfflineReplay(payload);
        }
      } catch (_) {} finally {
        if (current === state.view) { state.busy = false; render(); }
      }
      if (current !== state.view) return false;
      if (!confirmed) { setNote("This defense replay is not available right now."); render(); return false; }
      state.fieldReport = id;
      showBattle(confirmed);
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
      if (!background) void probeOfflineAvailability();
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

  const ASYNC = API + "/async/";
  const opaque = value => typeof value === "string" && /^[0-9a-f]{32}$/.test(value);
  const digest = value => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
  const sane = value => Number.isSafeInteger(value) && value >= 0;
  const offlineCard = card => card && opaque(card.rival) && opaque(card.revision) &&
    typeof card.species === "string" && ["feral","trickster","mystic"].includes(card.archetype) && sane(card.level);
  const isAsyncBattle = battle => battle?.mode === "offline practice" || battle?.mode === "ranked async";
  const isRankedBattle = battle => battle?.mode === "ranked" || battle?.mode === "ranked async";
  const REWARD_SHARD_SLOTS = new Set(["weapon","armor","fangs","cloak","collar","helmet","ring","offhand"]);
  const historyKeys = new Set(["battle","role","unranked","winner","reward","rankChange","masteryGrant"]);
  const SETTLED_ASYNC_MASTERY = Symbol("settled async mastery");
  const ARENA_MASTERY_BADGES = Object.freeze({
    ARENA_ROOKIE: ["Arena Rookie", false],
    ARENA_VETERAN: ["Arena Veteran", false],
    ARENA_CHAMPION: ["Arena Champion", true],
    APEX_PREDATOR: ["Apex Predator", true],
  });
  const confirmedMasteryKey = grant => grant && typeof grant === "object" && !Array.isArray(grant) &&
    Object.keys(grant).length === 1 && Object.hasOwn(grant,"badgeKey") && typeof grant.badgeKey === "string" &&
    Object.hasOwn(ARENA_MASTERY_BADGES,grant.badgeKey) ? grant.badgeKey : null;
  const validChallengeOutcome = winner => ["attacker","defender","draw"].includes(winner);
  const settledHistoryRow = row => row && opaque(row.battle) && ["attack","defense"].includes(row.role) &&
    typeof row.unranked === "boolean" && validChallengeOutcome(row.winner) && Object.keys(row).every(key => historyKeys.has(key) && (!row.unranked || !["reward","rankChange"].includes(key)));
  function readDefenseMode(result) {
    if (result?.mode === "automatic") {
      const row = result.defense;
      return row === null || (row && typeof row.species === "string" && !!row.species &&
        ["feral","trickster","mystic"].includes(row.archetype) && sane(row.level) &&
        row.stats && typeof row.stats === "object" && !Array.isArray(row.stats)) ? "automatic" : "";
    }
    return result && !Object.hasOwn(result,"mode") && (result.defense === null || offlineCard(result.defense)) ? "legacy" : "";
  }
  function settledChallengeRank(value) {
    if (!value || ![value.before,value.after,value.delta].every(Number.isSafeInteger) ||
        value.after - value.before !== value.delta) return null;
    return {delta:value.delta,pointsAfter:value.after};
  }
  const validRankSelector = value => typeof value === "string" && /^[0-9a-f]{96}$/.test(value);
  const validRankTicket = value => typeof value === "string" && /^[0-9a-f]{80}$/.test(value);
  function rankedRivalry(value) {
    const r = value?.rematch;
    const time = v => v === null || (Number.isSafeInteger(v) && v > 0 && v < 4102444800);
    return Number.isSafeInteger(r?.limit) && r.limit > 0 && r.limit <= 100 &&
      Number.isSafeInteger(r.remaining) && r.remaining >= 0 && r.remaining <= r.limit &&
      time(r.resetAt) && time(r.availableAt) && r.serverNow !== null && time(r.serverNow)
      ? {...r, observedAt:w.performance.now()} : null;
  }

  function rivalryCountdown(until) {
    const minutes = Math.ceil((until - w.performance.now()) / 60000);
    if (minutes <= 0) return "Check availability again.";
    const hours = Math.floor(minutes / 60);
    return "Recheck in " + (hours ? hours + "h " : "") + (minutes % 60) + "m.";
  }

  function rivalryMarkup(info, denied = false) {
    if (!info) return "";
    const stamp = denied ? info.availableAt : null;
    const until = stamp === null ? null : info.observedAt + (stamp - info.serverNow)*1000;
    const copy = denied ? 'Ranked starts left against this rival at last check: ' + info.remaining + '.'
      : 'You can start ' + info.remaining + ' more ranked ' + (info.remaining === 1 ? 'challenge' : 'challenges') + ' against this rival.';
    return '<p class="pa-muted" data-pa-rivalry-status>' + e(copy) + ' Up to ' + info.limit + ' per pair in 24 hours.' +
      (until ? ' <span data-pa-rivalry-until="' + until + '">' + e(rivalryCountdown(until)) + '</span>' : '') + '</p>';
  }

  function scheduleRivalryCountdown() {
    const node = el("[data-pa-rivalry-until]");
    if (!node) return;
    const until = Number(node.dataset.paRivalryUntil);
    const update = () => {
      if (!node.isConnected || !state.open) return;
      node.textContent = rivalryCountdown(until);
      if (until > w.performance.now()) state.rivalryTimer = w.setTimeout(update,1000);
    };
    update();
  }

  function explicitRankedPreview(value) {
    return value?.available === true && validRankTicket(value.ticket) && sane(value.expiresAt) &&
      value.expiresAt > Math.floor(Date.now()/1000) ? {ticket:value.ticket,expiresAt:value.expiresAt,rivalry:rankedRivalry(value)} : null;
  }
  function settledChallengeReward(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    if (value.status === "none") return {status:"none"};
    if (value.status !== "confirmed" || !sane(value.petXp) || !sane(value.shards) ||
        !(value.petXp || value.shards) || (value.shards > 0 && !REWARD_SHARD_SLOTS.has(value.shardSlot))) return null;
    return {status:"confirmed",petXp:value.petXp,shards:value.shards,shardSlot:value.shardSlot};
  }
  const offlineError = error => text(error?.data?.error || error?.message).toUpperCase();
  const freshOffline = () => ({loaded:false, defense:null, defenseMode:"", discoveryRanked:false, rankedAccountNotice:"", rivals:[], history:[], preview:null, pending:null, pendingRanked:false, previewOrigin:"", practiceFromHistory:"", status:"", message:"", discoverFailed:false, discoverEligibility:"", historyFailed:false, nextCursor:null, available:false, probing:false});

  function offlineOutcome(role, winner) {
    return winner === "draw" ? "draw" : (role === "attack" ? winner === "attacker" : winner === "defender") ? "victory" : "defeat";
  }

  // Exact Arena species keys only; never consume a rival-controlled artwork URL.
  // Match the existing companion serializer's Cloudinary convention; prefer shipped local art.
  const CHALLENGE_SPECIES = new Set((
    "defaultpup rustypup robopup crowpup darkhuskypup icywolf fennecfox shadowpup husky " +
    "alphalord howliday_gecko crow_alpha darkhusky_alpha fennecfox_alpha default_alpha husky_alpha " +
    "robo_alpha shadow_alpha icywolf_alpha rustypup_alpha armadronepup armadrone_alpha cyberboar " +
    "cyberboar_alpha malamutepup malamute_alpha raccoonpup raccoon_alpha rustfang nebulapup arclynxkit " +
    "frostfawn nebula_warden arclynx_stalker glacier_stag"
  ).split(" "));
  const CHALLENGE_NAMES = Object.freeze({
    defaultpup: "Default Pup", rustypup: "Rusty Pup", robopup: "Robo Pup", crowpup: "Crow Pup",
    darkhuskypup: "Dark Husky Pup", darkhusky_alpha: "Dark Husky Alpha", icywolf: "Icy Wolf",
    icywolf_alpha: "Icy Wolf Alpha", fennecfox: "Fennec Fox", fennecfox_alpha: "Fennec Fox Alpha",
    shadowpup: "Shadow Pup", alphalord: "Alpha Lord", armadronepup: "Arma Drone Pup",
    malamutepup: "Malamute Pup", raccoonpup: "Raccoon Pup", nebulapup: "Nebula Pup",
    arclynxkit: "Arc Lynx Kit", arclynx_stalker: "Arc Lynx Stalker", frostfawn: "Frost Fawn"
  });
  const CHALLENGE_OVERRIDES = Object.freeze({
    fracture_sentinel: "v1779700496/pets/fracture_sentinel_pet.png",
    fracture_sentinel_pup: "v1779700496/pets/fracture_sentinel_pup.png",
    alpha_spirit: "v1782668778/pets/alpha_spirit.png",
    alpha_spirit_pup: "v1782668778/pets/alpha_spirit_pup.png"
  });
  function challengePet(row) {
    const species = artSpecies(row.species);
    let image;
    if (Object.hasOwn(CHALLENGE_OVERRIDES, species)) {
      image = "https://res.cloudinary.com/dnjwvxinh/image/upload/" + CHALLENGE_OVERRIDES[species];
    } else if (species === "rustypup_alpha") {
      // Legacy alias of Rustfang, the one authored Rusty Pup evolution.
      image = "/images/pet_progression/v1/rustfang.webp";
    } else if (LEFT_FACING_DUEL_ART.has(species) || ["defaultpup","default_alpha","rustfang"].includes(species)) {
      image = `/images/pet_progression/v1/${species}.webp`;
    } else if (CHALLENGE_SPECIES.has(species)) {
      image = `https://res.cloudinary.com/dnjwvxinh/image/upload/pets/${species}.png`;
    }
    return {name:Object.hasOwn(CHALLENGE_NAMES,species) ? CHALLENGE_NAMES[species] : label(species),
      species, type:species, archetype:row.archetype, level:row.level, hpMax:row.maxHp, image};
  }
  const offlineEligibility = code => ({
    WRONG_PET: "Equip a companion in Battle, then refresh your opponents.",
    PET_STATS_UNAVAILABLE: "Your equipped companion’s battle stats could not be confirmed.",
    UNSUPPORTED_COMPANION: "Your equipped companion isn’t eligible for these challenges."
  })[code];

  function adaptOfflineReplay(payload) {
    const {battle:id, role, result} = payload;
    if (!opaque(id) || typeof payload.unranked !== "boolean" || !["attack","defense"].includes(role) ||
        !validChallengeOutcome(result?.winner) || !Array.isArray(result.steps) || !result.steps.length) return null;
    const {attacker:a, defender:d} = result.combatants || {};
    const fighter = row => row && typeof row.species === "string" && typeof row.archetype === "string" &&
      sane(row.level) && Number.isSafeInteger(row.maxHp) && row.maxHp > 0;
    if (!fighter(a) || !fighter(d)) return null;
    const forward = role === "attack";
    const side = raw => (raw === "player") === forward ? "player" : "opponent";
    const validSide = value => value === "player" || value === "enemy";
    const events = [];
    for (const row of result.steps) {
      if (!row || !validSide(row.who) || !sane(row.dmg) || !sane(row.playerHp) || !sane(row.enemyHp) ||
          row.playerHpMax !== a.maxHp || row.enemyHpMax !== d.maxHp || row.playerHp > a.maxHp || row.enemyHp > d.maxHp) return null;
      const effects = (Array.isArray(row.arenaEffects) ? row.arenaEffects : [])
        .filter(x => x && validSide(x.who) && typeof x.key === "string")
        .map(x => ({key:x.key, side:side(x.who), amount:sane(x.amount) ? x.amount : undefined}));
      for (const [key, amount] of [["Poison damage",row.dotSelf],["Poison applied",row.poisonApplied],["Glitch",row.glitch],["Healing",row.heal]]) {
        if (sane(amount) && amount > 0) effects.push(key + " · " + amount);
      }
      events.push({actor:side(row.who), damage:row.dmg, dodge:row.dodged === true, critical:row.crit === true,
        effects, playerHp:forward ? row.playerHp : row.enemyHp, opponentHp:forward ? row.enemyHp : row.playerHp});
    }
    const ranked = payload.unranked === false;
    const outcome = offlineOutcome(role,result.winner);
    const mastery = ranked && outcome === "victory" ? confirmedMasteryKey(payload.masteryGrant) : null;
    return {id, mode:ranked ? "ranked async" : "offline practice", outcome, reason:result.reason,
      ...(mastery ? {[SETTLED_ASYNC_MASTERY]:mastery} : {}),
      ...(ranked ? {rewards:settledChallengeReward(payload.reward),rankChange:settledChallengeRank(payload.rankChange)} : {}),
      player:challengePet(forward ? a : d), opponent:challengePet(forward ? d : a), events};
  }

  const offlineButton = (action, copy, id = "", primary = false) =>
    `<button type="button" ${primary ? 'class="pa-primary"' : ""} data-pa-offline="${action}" ${id ? 'data-pa-offline-id="'+e(id)+'"' : ""}${state.busy ? " disabled" : ""}>${copy}</button>`;

  function recentPracticeDefense(history) {
    if (!Array.isArray(history)) return null;
    return history.find(row => row?.role === "defense" && row.unranked === true && opaque(row.battle)
      && ["attacker", "defender", "draw"].includes(row.winner)) || null;
  }

  function ownerAvatar(identity, namedCurrent) {
    if (typeof identity?.skinKey !== "string") return "";
    return w.AHPlayerIdentity?.markup(identity, {variant:"avatar", namedCurrent, className:"pa-owner-avatar"}) || "";
  }

  // Owner art comes only from the named leaderboard/preview projection.
  // Anonymous and historical flows do not resolve current player appearance.
  function ownerBadge(identity) {
    const avatar = ownerAvatar(identity, true);
    return avatar ? `<span class="pa-owner-badge">${avatar}<span>Owner</span></span>` : "";
  }

  function renderDefenseReport(row,hasRanked) {
    if (!row) return "";
    const outcome = offlineOutcome("defense", row.winner);
    const verdict = outcome === "victory" ? "Defense held" : outcome === "defeat" ? "Defense lost" : "Defense drawn";
    const copy = outcome === "victory" ? "Replay what held, then try your companion against a fresh matchup."
      : outcome === "defeat" ? "Watch where your defense gave way, then preview a different matchup."
      : "Replay the close fight, then test your companion in a different matchup.";
    const reportTitle = hasRanked ? "Latest practice defense" : "Latest confirmed defense";
    return `<section class="pa-card pa-compact pa-defense-brief" aria-label="${reportTitle}">
      <div class="pa-ring-heading">${ringEmblem("defense")}<div><span class="pa-kicker">${reportTitle}</span><h4>${verdict}</h4></div></div>
      <p class="pa-muted">Unranked practice · no ranking or reward changes.</p><p>${copy}</p>
      <div class="pa-actions">${offlineButton("replay","Watch replay",row.battle)}
      ${!queueInfo() && !state.pending && !state.offline.pending && text(state.model?.equippedPetId) ? offlineButton("open","Browse practice opponents") : ""}</div>
    </section>`;
  }

  function renderHistory(target) {
    const x = state.offline;
    const latestDefense = recentPracticeDefense(x.history);
    const hasRanked = Boolean(state.fieldReport) || x.history.some(h => h.unranked === false);
    const rows = role => x.historyFailed ? '<p class="pa-muted">Challenge results could not be loaded.</p>'
      : x.history.filter(h => h.role === role && h !== latestDefense).map(h => {
        const outcome = offlineOutcome(role,h.winner);
        const seal = ["attacker","defender","draw"].includes(h.winner) ? ringEmblem(outcome) : "";
        return `<div class="pa-history-entry pa-history-receipt" data-pa-history-outcome="${outcome}">
          <div class="pa-history-verdict">${seal}<div><strong>${label(outcome)}</strong><p class="pa-muted">${h.unranked ? "Unranked practice" : "Ranked companion challenge"}</p></div></div>
          <div class="pa-actions">${offlineButton("replay","Watch replay",h.battle)}
          ${h.unranked === false && canPreviewHistory(h.battle) ?
            offlineButton("check-rematch",outcome === "defeat" ? "Check revenge" : "Check rematch",h.battle) : ""}</div>
        </div>`;
      }).join("") || '<p class="pa-muted">No confirmed results yet.</p>';
    target.innerHTML = `<section class="pa-card pa-compact pa-archive-heading"><div class="pa-ring-heading">${ringEmblem("history")}<div><span class="pa-kicker">Arena Archive</span><h3 data-pa-offline-heading tabindex="-1">Battle History</h3></div></div>
      ${x.message && (x.available || state.fieldReport) ? '<p role="status" data-pa-rematch-notice tabindex="-1">'+e(x.message)+'</p>' : ""}
      ${x.message ? rivalryMarkup(x.rivalry,true) : ""}
      ${x.rivalry && canPreviewHistory(x.rivalrySelector) ?
        offlineButton("check-rematch","Recheck ranked availability",x.rivalrySelector) : ""}
      ${x.practiceFromHistory && canPreviewHistory(x.practiceFromHistory) ?
        offlineButton("practice-rematch","Preview unranked rematch",x.practiceFromHistory) : ""}
      <div class="pa-actions"><button type="button" data-pa-legacy ${state.busy || state.pending ? "disabled" : ""}>Watch last live duel</button></div></section>
      ${x.available ? `<section class="pa-card pa-compact pa-archive-records"><h3>Companion Challenges</h3><p class="pa-muted">${hasRanked ? "Ranked results and unranked practice" : "Unranked · no rewards"}</p>
        ${state.busy ? '<p role="status">Loading…</p>' : x.status || x.historyFailed ? offlineButton("refresh","Try again")
          : `<h4>Your challenges</h4>${rows("attack")}<h4>Your defenses</h4>${renderDefenseReport(latestDefense,hasRanked)}${!latestDefense || x.history.some(h => h.role === "defense" && h !== latestDefense) ? rows("defense") : ""}`}</section>` : ""}`;
  }

  function renderOffline(target) {
    const x = state.offline, button = offlineButton;
    const title = `<section class="pa-card pa-compact"><h3 data-pa-offline-heading tabindex="-1">${x.discoveryRanked && !x.previewOrigin ? "Ranked companions" : "Companion Challenges"}</h3>
      <p class="pa-muted">${x.discoveryRanked && !x.previewOrigin ? "Challenge equipped companions without waiting for their players. Ranking is checked in each preview." : x.previewOrigin ? "Battle another player’s companion while they’re away. No live queue." : "Battle another player’s companion while they’re away. Unranked, no rewards, no live queue."}</p>
      ${x.message ? '<p role="status">'+e(x.message)+'</p>' : x.discoveryRanked && x.rankedAccountNotice ? '<p role="status">Last ranked check: '+e(x.rankedAccountNotice)+' Preview a rival to recheck.</p>' : ""}
      ${x.message && !x.preview ? rivalryMarkup(x.rivalry,true) : ""}
      ${x.rivalry && x.discoveryRanked && x.rivals.some(r => r.rival === x.rivalrySelector) ?
        button("preview","Recheck ranked availability",x.rivalrySelector) : ""}
      ${x.loaded && !x.status && !x.previewOrigin ? '<div class="pa-actions">'+button("refresh","Refresh opponents")+'</div>' : ""}</section>`;
    if (!x.loaded || x.status) {
      target.innerHTML = title + (x.status !== "off" && x.status !== "queue" ? `<div class="pa-actions">${button("refresh",state.busy ? "Loading…" : "Try again")}</div>` : "");
      return;
    }
    const hasPet = !!text(state.model?.equippedPetId), active = x.defense?.available === true;
    const automatic = x.defenseMode === "automatic";
    const defense = automatic ? (x.defense ? "Your equipped companion can defend automatically while you’re away."
      : "No eligible equipped companion is available for automatic defense.") : x.defense ? (active ? "Other players can challenge your companion." :
      "Your shared companion is no longer eligible. Share an eligible equipped companion or stop sharing.") :
      "Your companion is not available to others.";
    const portraits = [];
    const identity = (row, namedPreview = false) => {
      const pet = challengePet(row), index = portraits.push(pet) - 1;
      return `<div class="pa-current"><div class="pa-art" data-pa-challenge-art="${index}" aria-hidden="true"></div>
        <div><strong>${e(pet.name)}</strong><p class="pa-muted">Lv ${shown(row.level)} · ${e(label(row.archetype))}</p>${namedPreview ? ownerBadge(row.ownerIdentity) : ""}</div></div>`;
    };
    const optIn = x.defenseMode === "legacy" && hasPet && !active && !x.pending ? button("register","Share equipped companion") : "";
    const rivals = x.rivals.map(card => `<div class="pa-card pa-compact">${identity(card)}
      <div class="pa-actions">${x.pending ? "" : button("preview",x.discoveryRanked ? "Check ranked challenge" : "Preview opponent",card.rival)}</div></div>`).join("");
    const rated = x.pending ? x.pendingRanked : Boolean(x.preview?.ranked);
    const equipped = x.preview && state.model?.pets?.find(pet => text(pet.id) === text(state.model?.equippedPetId));
    const fighter = (pet, rival, owner = "") => {
      const side = rival ? "Rival companion" : "Your companion";
      const index = portraits.push(pet) - 1;
      return `<div class="pa-fr-showdown-fighter"><span class="pa-kicker">${side}</span>
        <div class="pa-art" data-pa-challenge-art="${index}" data-pa-face-opponent="${rival}" aria-hidden="true"></div>
        <strong>${e(pet.name)}</strong><div class="pa-decision-meta"><span>Lv ${shown(pet.level)}</span>${decisionRole(pet.archetype)}</div>${owner}</div>`;
    };
    const opponentCard = x.preview ? fighter(challengePet(x.preview), true,
      x.previewOrigin === "ranking" ? ownerBadge(x.preview.ownerIdentity) : "") : "";
    const preview = x.preview ? `<section class="pa-card pa-compact pa-rival-brief pa-fr-showdown"><div class="pa-ring-heading">${ringEmblem("target")}<div><span class="pa-kicker">Opponent preview</span><h3 data-pa-challenge-preview tabindex="-1">${x.pending ? "Confirm previous battle" : rated ? "Ranked companion challenge" : "Practice challenge"}</h3></div></div>
      <div class="pa-fr-showdown-ring${equipped ? "" : " pa-fr-showdown-solo"}">
        ${equipped ? fighter(equipped, false) + '<span class="pa-fr-showdown-vs" aria-hidden="true">VS</span>' : ""}
        ${opponentCard}</div>
      ${!x.pending ? decisionMatchup(equipped,x.preview) + rivalStats(x.preview.stats, x.preview, equipped) + rivalryMarkup(x.preview.ranked?.rivalry) : ""}
      ${(automatic || rated) && !x.pending ? '<p class="pa-muted">'+SHARED_CHALLENGE_LIMIT+'</p>' : ""}
      <p class="pa-muted">${rated ? "Ranked companion challenge · affects Arena standings." : "Unranked · no rewards"}</p><div class="pa-actions">${button("start",x.pending ? (rated ? "Confirm ranked result" : "Confirm previous battle") : (rated ? "Start ranked battle" : automatic ? "Start practice" : "Start battle"), "", true)}
      ${x.pending ? "" : button("dismiss",x.previewOrigin === "history" ? "Back to Battle History" : x.previewOrigin ? "Back to Leaderboard" : "Choose a different opponent")}</div></section>` : "";
    target.innerHTML = (!x.preview || x.message ? title : "") + preview +
      (x.preview ? "" : `<section class="pa-card pa-compact"><h3>Choose an opponent</h3>${!hasPet ? '<p>Equip a companion in My Companion or Battle to challenge someone.</p>'
        : x.discoverFailed ? '<p>'+e(x.discoverEligibility || 'Could not check available opponents. Refresh to try again.')+'</p>'
        : rivals || (x.nextCursor ? '<p>More companions to check.</p>' : (x.defenseMode === "legacy" ? '<p>No eligible opponents have shared a companion right now.</p>' : '<p>No companions are available right now.</p>'))}
        ${x.nextCursor ? `<div class="pa-actions">${button("more","Load more opponents")}</div>` : ""}</section>`) +
      (x.previewOrigin ? "" : `<section class="pa-card pa-compact"><h3>Your defense</h3><p>${defense}</p>${x.defense ? identity(x.defense) : ""}
      <p class="pa-muted">${automatic ? "Only your companion’s battle stats are used, not your account identity." : "Only your companion’s battle stats are shared, not your account identity. Stop sharing any time."}</p>
      <div class="pa-actions">${optIn}${x.defenseMode === "legacy" && x.defense ? button("withdraw","Stop sharing companion") : ""}</div></section>`);
    target.querySelectorAll("[data-pa-challenge-art]").forEach(node =>
      renderArt(node, portraits[node.dataset.paChallengeArt], false,
        node.dataset.paFaceOpponent === "true", Object.hasOwn(node.dataset,"paFaceOpponent")));
  }

  async function probeOfflineAvailability() {
    const x = state.offline, view = state.view;
    if (!x || x.probing || queueInfo() || state.tab !== "duel") return;
    const previouslyAvailable = x.available, previousMode = x.defenseMode;
    x.probing = true;
    try {
      const result = await boundedCommand({path:ASYNC+"defense",body:{}});
      if (view !== state.view) return;
      x.defenseMode = readDefenseMode(result);
      x.available = Boolean(x.defenseMode);
      x.defense = x.available ? result.defense : null;
    } catch (_) {
      if (view === state.view) { x.available = false; x.defenseMode = ""; x.defense = null; }
    } finally {
      if (view === state.view) {
        x.probing = false;
        if ((x.available !== previouslyAvailable || x.defenseMode !== previousMode) && state.tab === "duel" && !state.battle && !state.busy && !state.loading && !queueInfo()) render();
      }
    }
  }

  async function loadOffline({keepPending = false, focus = false} = {}) {
    const x = state.offline, view = state.view;
    if (state.busy || !["offline","history"].includes(state.tab)) return;
    const historyOnly = state.tab === "history";
    if (queueInfo() || state.pending) {
      x.status = "queue"; x.message = "Finish or leave your live match search before opening companion challenges.";
      render(); return;
    }
    state.busy = true;
    if (!keepPending || !x.pending) { x.preview = null; x.pending = null; x.pendingRanked = false; x.previewOrigin = ""; x.practiceFromHistory = ""; }
    x.message = ""; x.status = "Loading"; render();
    try {
      const read = action => boundedCommand({path:ASYNC+action,body:{}});
      const defense = historyOnly ? null : await read("defense");
      const mode = historyOnly ? x.defenseMode : readDefenseMode(defense);
      if (!historyOnly && !mode) throw new Error("INVALID_RESPONSE");
      const [discover,history] = await Promise.allSettled([historyOnly ? Promise.resolve(null) : read("discover"),read("history")]);
      if (view !== state.view) return;
      x.available = true;
      if (!historyOnly) {
        x.defenseMode = mode;
        if (mode !== "automatic") x.discoveryRanked = false;
        x.defense = defense.defense;
        x.discoverFailed = discover.status !== "fulfilled" || !Array.isArray(discover.value.rivals) ||
          (discover.value.partial === true && !opaque(discover.value.nextCursor));
        x.discoverEligibility = discover.status === "rejected" ? offlineEligibility(offlineError(discover.reason)) : "";
        x.rivals = x.discoverFailed ? [] : discover.value.rivals.filter(offlineCard);
        x.nextCursor = !x.discoverFailed && discover.value.partial === true && opaque(discover.value.nextCursor) ? discover.value.nextCursor : null;
      }
      x.historyFailed = history.status !== "fulfilled" || !Array.isArray(history.value.history);
      x.history = x.historyFailed ? [] : history.value.history.filter(settledHistoryRow);
      x.loaded = true; x.status = "";
    } catch(err) {
      if (view !== state.view) return;
      const code = offlineError(err);
      if (!historyOnly && x.pending && x.preview && code !== "NOT_FOUND" && Number(err?.status) !== 404) {
        x.status = ""; x.message = "The battle result wasn’t confirmed. Confirm the same battle or check Battle History."; return;
      }
      x.status = code === "NOT_FOUND" || Number(err?.status) === 404 ? "off" : "error";
      if (x.status === "off") x.available = false;
      x.message = x.status === "off" ? "Companion challenges are unavailable. You can still use live matchmaking."
        : "Could not refresh companion challenges. Try again.";
    } finally {
      if (view === state.view) { state.busy = false; render(); if (focus) el("[data-pa-offline-heading]")?.focus(); }
    }
  }

  async function offlineAction(action, id) {
    const x = state.offline, view = state.view;
    if (state.busy || !(state.tab === "offline" || (state.tab === "history" && ["replay","refresh"].includes(action)))) return;
    if (action === "refresh") { x.rivalry = null; await loadOffline({keepPending:true}); return; }
    if (!x.loaded || x.status || queueInfo() || state.pending) return;
    if (action === "dismiss") {
      if (!x.pending) {
        x.preview = null;
        if (x.previewOrigin) { state.tab = x.previewOrigin; x.previewOrigin = ""; }
        render();
      }
      return;
    }
    const petId = text(state.model?.equippedPetId);
    let body = {}, rankedStart = false;
    if (action === "more") {
      if (!x.nextCursor) return;
      body = {cursor:x.nextCursor};
    } else if (action === "register") {
      if (x.defenseMode !== "legacy" || !petId || x.defense?.available || x.pending) return;
      body = {petId, consent:true};
    } else if (action === "withdraw") {
      if (x.defenseMode !== "legacy" || !x.defense) return;
    } else if (action === "preview") {
      if (x.pending || !petId || !x.rivals.some(r => r.rival === id)) return;
      x.rivalry = null; x.rivalrySelector = id; x.preview = null; body = x.discoveryRanked ? {rival:id,mode:"ranked"} : {rival:id};
    } else if (action === "start") {
      const p = x.preview;
      if (!p || !petId) return;
      if (!x.pending) {
        if (p.ranked && p.ranked.expiresAt <= Math.floor(Date.now()/1000)) {
          returnFromPreview("The ranked preview expired. Check your opponent again.", "The ranked preview expired. Refresh the leaderboard and preview again.");
          render(); return;
        }
        x.pendingRanked = Boolean(p.ranked);
        x.pending = {rival:p.rival, revision:p.revision, attackerRevision:p.attackerRevision, run_id:requestId(),
          ...(x.pendingRanked ? {rankedTicket:p.ranked.ticket} : {})};
      }
      rankedStart = x.pendingRanked;
      body = x.pending;
    } else if (action === "replay") {
      if (!x.history.some(h => h.battle === id)) return;
      body = {battle:id};
    } else return;
    state.busy = true; x.message = ""; render();
    let refresh = false, battle = null, message = "";
    try {
      const result = await boundedCommand({path:ASYNC+(rankedStart ? "ranked-start" : action === "more" ? "discover" : action), body});
      if (view !== state.view) return;
      if (action === "more") {
        if (!Array.isArray(result.rivals) || (result.partial === true && (!opaque(result.nextCursor) || result.nextCursor === body.cursor))) throw new Error("INVALID_RESPONSE");
        const merged = new Map(x.rivals.map(r => [r.rival,r]));
        for (const card of result.rivals.filter(offlineCard)) merged.set(card.rival,card);
        x.rivals = Array.from(merged.values());
        x.nextCursor = result.partial === true && opaque(result.nextCursor) && result.nextCursor !== body.cursor ? result.nextCursor : null;
      } else if (action === "preview") {
        if (!offlineCard(result) || result.rival !== id || !digest(result.attackerRevision)) throw new Error("INVALID_RESPONSE");
        const ranked = x.discoveryRanked ? explicitRankedPreview(result.ranked) : null;
        if (x.discoveryRanked && !ranked) {
          const denial = rankedPreviewDenial(result.ranked);
          x.rivalry = rankedPairDenial(result.ranked);
          x.rankedAccountNotice = denial.global ? denial.message : "";
          x.message = denial.message + (denial.practice ? (denial.global ? " Return to Battle to choose unranked practice." : " Try another opponent or choose unranked practice in Battle.") : " Return to Battle for live matchmaking.");
        } else { if (ranked) x.rankedAccountNotice = ""; x.preview = {...result,ranked}; }
      } else if (action === "start" || action === "replay") {
        const row = action === "replay" ? x.history.find(entry => entry.battle === id) : null;
        if ((action === "start" && (result.role !== "attack" || result.unranked !== !rankedStart)) ||
            (action === "replay" && (!row || result.battle !== id || result.unranked !== row.unranked ||
              result.role !== row.role || result.result?.winner !== row.winner))) throw new Error("INVALID_RESPONSE");
        battle = adaptOfflineReplay(result);
        if (!battle) throw new Error("INVALID_RESPONSE");
        if (action === "start") { x.pending = null; x.preview = null; x.pendingRanked = false; }
      } else {
        if (result.registered !== (action === "register")) throw new Error("INVALID_RESPONSE");
        refresh = true;
        message = action === "register" ? "Your companion is now available for challenges." : "Your companion is no longer shared.";
      }
    } catch (err) {
      if (view !== state.view) return;
      const code = offlineError(err);
      const stale = ["RIVAL_UNAVAILABLE","ATTACKER_UNAVAILABLE","PREVIEW_STALE","WRONG_PET","PET_STATS_UNAVAILABLE","UNSUPPORTED_COMPANION","REQUEST_CONFLICT"].includes(code);
      const unavailable = code === "NOT_FOUND" || code === "NO_RESULT";
      // Refusal codes are authoritative; transient failures retain the exact original route, ticket and run ID.
      const rivalryRefusal = ["ASYNC_RANK_REPEAT_LIMIT","ASYNC_RANK_INITIATOR_LIMIT","ASYNC_RANK_PAIR_COOLDOWN"].includes(code);
      const rankedRefusal = rankedStart && (rivalryRefusal || code === "ASYNC_RANK_CLOSED" || code === "ASYNC_RANK_MASTERY_POLICY_REQUIRED" || code === "ASYNC_RANK_PAID_RECOVERY_REQUIRED" ||
        code === "RANKED_PREVIEW_STALE" || code === "RANKED_PREVIEW_REQUIRED");
      const admission = action === "start" ? {
        ASYNC_START_POLICY_CLOSED: "New companion challenges are not available right now.",
        ASYNC_START_ACCOUNT_LIMIT: "You’ve reached your companion challenge limit.",
        ASYNC_START_PILOT_FULL: "New companion challenges are at capacity right now."
      }[code] : null;
      const eligibility = action === "register" ? offlineEligibility(code) : "";
      if (rankedStart && (rankedRefusal || stale || unavailable || typeof admission === "string")) {
        x.pending = null; x.pendingRanked = false;
        returnFromPreview(
          rivalryRefusal ? rankedPreviewDenial({available:false,reason:code}).message + " Check availability again." : "Ranked challenge could not start. Check the rematch again.",
          rivalryRefusal ? rankedPreviewDenial({available:false,reason:code}).message + " Check availability again."
            : "Ranked challenge could not start. Refresh the leaderboard for a new preview."
        );
      } else if (action === "start" && x.previewOrigin && (stale || unavailable || typeof admission === "string")) {
        x.pending = null; x.pendingRanked = false;
        returnFromPreview("The rematch could not start. Check current availability again.",
          "This practice challenge could not start. Refresh the leaderboard for a new preview.");
      } else if (eligibility) x.message = eligibility;
      else if (typeof admission === "string") {
        // The server checks for any committed duplicate before denying new admission.
        x.pending = null; x.preview = null; x.pendingRanked = false;
        x.message = admission + (x.defenseMode === "legacy" && x.defense ? " You can still view Battle History or stop sharing your companion." : " You can still view Battle History.");
      } else if (action === "start" && !stale && !unavailable) x.message = "The battle result wasn’t confirmed. Confirm the same battle or check Battle History.";
      else {
        if (action === "start") { x.pending = null; x.preview = null; x.pendingRanked = false; }
        x.message = stale ? "A companion changed since the preview. Refresh opponents and preview again." :
          unavailable ? "This challenge or replay is no longer available." : "That action wasn’t confirmed. Refresh to check again.";
      }
    } finally {
      if (view === state.view) { state.busy = false; render(); }
    }
    if (view !== state.view) return;
    if (battle) showBattle(battle);
    else if (action === "preview" && x.preview) el("[data-pa-challenge-preview]")?.focus();
    if (refresh) {
      await loadOffline({keepPending:true});
      if (view === state.view && !x.status) { x.message = message; render(); }
    }
  }

  function render() {
    if (!state.open) return;
    if (state.battle) { renderBattle(); return; }
    root().toggleAttribute("data-pa-pkg2", false);
    if (pkg2Requested() && w.ArenaDuelEvolution?.isActive?.()) root().setAttribute("data-pa-pkg2", "on");
    destroySprites();
    clearTimers();
    const selector = el("[data-pa-selector]"), content = el("[data-pa-content]"), footer = el("[data-pa-footer]");
    el(".pa-tabs").hidden = !state.model || state.compatibility;
    el(".pa-tabs").classList.toggle("pa-tabs-ranked", state.model?.rankingAvailable === true);
    root().querySelectorAll("[data-pa-tab]").forEach(tab => {
      if (tab.dataset.paTab === "ranking") tab.hidden = state.model?.rankingAvailable !== true;
      if (tab.dataset.paTab === "history") tab.hidden = Boolean(queueInfo());
      tab.setAttribute("aria-pressed", String(tab.dataset.paTab === state.tab || (tab.dataset.paTab === "duel" && state.tab === "offline")));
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
    if (state.tab === "ranking") { renderRanking(content); scheduleRivalryCountdown(); return; }
    if (state.tab === "offline") { renderOffline(content); scheduleRivalryCountdown(); return; }
    if (state.tab === "history") { renderHistory(content); scheduleRivalryCountdown(); return; }
    const { pets } = state.model;
    if (!pets.length) {
      content.innerHTML = `<article class="pa-card"><h3>No companions yet</h3><p class="pa-muted">Adopt a pet first. Then you can enter the Arena, train its passives and use it in Tactical Ops.</p>${offlineHistoryEntry()}</article>`;
      return;
    }
    const pet = pets.find(p => text(p.id) === state.selectedPetId);
    selector.innerHTML = `<label class="pa-select pa-card"><span class="pa-kicker">Owned companions</span>
      <select data-pa-pet ${state.busy || state.pending ? "disabled" : ""}>
        ${!pet ? '<option value="" selected disabled>Choose a companion</option>' : ""}
        ${pets.map(p => `<option value="${e(p.id)}" ${text(p.id) === state.selectedPetId ? "selected" : ""}>${e(p.name)} · Lv ${shown(p.level)}${text(p.id) === text(state.model.equippedPetId) ? " (Equipped)" : ""}</option>`).join("")}
      </select>
    </label>`;
    if (!pet) { content.innerHTML = '<p class="pa-muted">Choose an owned companion to continue.</p>' + offlineHistoryEntry(); return; }
    const role = text(pet.archetype).toLowerCase();
    const statNames = [["STR","str","strength"],["AGI","agi","agility"],["DEF","def","defense"],["VIT","vit","vitality"],["INT","int","intelligence"],["LUCK","luk","luck"]];
    const stats = statNames.map(([name,short,long]) => [name,integer(pet.stats?.[short] ?? pet.stats?.[long])])
      .filter(([,value]) => value !== null).map(([name,value]) => `${name} ${value}`).join(" · ");
    const equipped = text(pet.id) === text(state.model.equippedPetId);
    const hero = state.tab === "duel" ? "battle" : "companion";
    const card = `<article class="pa-card pa-current pa-fr-hero" data-pa-featured="${state.tab === "duel"}" data-pa-fr-hero="${hero}">
      <div class="pa-art" data-pa-preview></div>
      <div class="pa-fr-hero-copy">
        <p class="pa-kicker">${hero === "battle" ? (equipped ? "Your Arena companion" : "Selected companion") : "Pack fighter"}</p>
        <h3>${e(pet.name)}</h3>
        <div class="pa-fr-identity-meta">
          ${Object.hasOwn(ROLE,role) ? `<span class="pa-badge pa-chip">${hero === "battle" ? decisionRole(role) : crest(role)+e(label(role))}</span>` : ""}
          <span class="pa-level">Lv ${shown(pet.level)}</span>
          ${equipped ? `<span class="pa-badge pa-fr-equipped">${ringEmblem("equipped")}Equipped</span>` : ""}
        </div>
        ${pet.specialization ? `<p class="pa-muted">${e(pet.specialization)}</p>` : ""}
        ${pkg2() ? w.ArenaDuelEvolution.ownStatsMarkup(pet) : stats ? `<details class="pa-stats"><summary>Current pet stats</summary><span class="pa-muted">${e(stats)}</span></details>` : ""}
      </div>
      <p class="pa-muted pa-fr-role">${e(ROLE[role] || "This companion uses its existing Tactical Ops role.")}</p>
    </article>`;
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
    const material = (value, name, key) => `<span class="pa-fr-material">${ringEmblem(key)}<span><strong>${shown(value)}</strong> ${name}</span></span>`;
    target.innerHTML = `<section class="pa-compact pa-fr-companion">${card}
      <section class="pa-card pa-materials pa-fr-materials">
        <h3>Arena materials</h3>
        <div class="pa-fr-resource-row">
          ${material(resources.runeDust,"Rune Dust","rune-dust")}
          ${material(resources.moonstoneOrb,"Moonstone Orb","moonstone-orb")}
        </div>
      </section>
      <div class="pa-fr-passives-header"><h3>Arena passives</h3>
        <p class="pa-muted">These passives affect Arena duels, not Tactical Ops. Check Campaign Rewards for available Rune Dust.</p></div>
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
          ${pkg2() ? w.ArenaDuelEvolution.passiveHelpMarkup(p) : ""}
          ${p.upgradeNote ? `<p class="pa-muted">${e(p.upgradeNote)}</p>` : ""}
          ${p.cost ? `<div class="pa-actions"><span class="pa-cost">${e(costText(p.cost))}</span>
           ${active ? `<button type="button" data-pa-dismiss>Cancel</button><button type="button" class="pa-primary" data-pa-upgrade="${e(p.key)}" ${canUpgrade ? "" : "disabled"}>Confirm Lv ${(level ?? 0)+1}</button>`
             : `<button type="button" data-pa-review="${e(p.key)}" ${canUpgrade ? "" : "disabled"}>${canUpgrade ? "Upgrade" : "Unavailable"}</button>`}</div>` : ""}</article>`;
      }).join("") || '<p class="pa-muted">No Arena passives are available for this companion.</p>'}</div>
      </section>`;
  }

  const score = value => Number.isSafeInteger(value) ? value : null;
  const leaderboardPreviewable = row => row && !row.you && validRankSelector(row.challengeSelector) &&
    !!text(state.model?.equippedPetId) && !queueInfo() && !state.pending && !state.offline?.pending;

  function canPreviewHistory(id) {
    return Boolean(opaque(id) && text(state.model?.equippedPetId) && !queueInfo() &&
      !state.pending && !state.offline?.pending &&
      (state.fieldReport === id || state.offline?.history.some(row => row.battle === id && row.unranked === false)));
  }

  function returnFromPreview(historyNotice, leaderboardNotice) {
    const x = state.offline;
    if (x.discoveryRanked && !x.previewOrigin) {
      x.preview = null; x.message = historyNotice; return;
    }
    const back = x.previewOrigin === "history" ? "history" : "ranking";
    x.previewOrigin = ""; x.preview = null;
    state.tab = back;
    if (back === "history") x.message = historyNotice;
    else state.rankNotice = leaderboardNotice;
  }

  function rankedPairDenial(value) {
    return value?.available === false && ["ASYNC_RANK_REPEAT_LIMIT","ASYNC_RANK_PAIR_COOLDOWN","ASYNC_RANK_INITIATOR_LIMIT"].includes(value.reason)
      ? rankedRivalry(value) : null;
  }

  function rankedPreviewDenial(value) {
    const reason = value?.available === false ? value.reason : "";
    const messages = {
      ASYNC_START_POLICY_CLOSED: "New companion battles are closed right now.",
      ASYNC_START_ACCOUNT_LIMIT: "You’ve reached your companion battle limit. It covers ranked and unranked companion challenges.",
      ASYNC_START_PILOT_FULL: "New companion battles are at capacity right now.",
      ASYNC_RANK_INITIATOR_LIMIT: "You’ve reached your ranked challenge limit against this rival.",
      ASYNC_RANK_PAIR_COOLDOWN: "This rival is still on ranked cooldown.",
      ASYNC_RANK_REPEAT_LIMIT: "You’ve reached the ranked battle limit against this rival.",
      ASYNC_RANK_CLOSED: "Ranked companion battles are closed right now.",
      RANKED_OFF: "Ranked companion battles are off right now.",
      AUTO_DEFENSE_INDEX_UNREADY: "Companion availability couldn’t be checked right now.",
      RANK_STORE_UNAVAILABLE: "Arena standings couldn’t be checked right now.",
      ASYNC_RANK_PAID_RECOVERY_REQUIRED: "Ranked companion battles are unavailable right now.",
      ASYNC_RANK_MASTERY_POLICY_REQUIRED: "Ranked companion battles are unavailable right now.",
      PLAYER_UNAVAILABLE: "Ranked couldn’t confirm a current eligible companion."
    };
    const account = ["ASYNC_START_POLICY_CLOSED","ASYNC_START_ACCOUNT_LIMIT","ASYNC_START_PILOT_FULL"].includes(reason);
    const global = account || ["RANKED_OFF","ASYNC_RANK_CLOSED","RANK_STORE_UNAVAILABLE","AUTO_DEFENSE_INDEX_UNREADY","ASYNC_RANK_PAID_RECOVERY_REQUIRED","ASYNC_RANK_MASTERY_POLICY_REQUIRED"].includes(reason);
    return {global, message: Object.hasOwn(messages,reason) ? messages[reason] : "Ranked availability couldn’t be confirmed for this rival.",
      practice: !account};
  }

  async function previewFromArena(origin, selector, wantsRanked) {
    if (state.tab !== origin || state.busy ||
        (origin === "ranking" ? state.rankLoading || !state.ranking?.rows.some(row => row.challengeSelector === selector && leaderboardPreviewable(row))
          || (!wantsRanked && state.practiceFromRanking !== selector)
          : !canPreviewHistory(selector) || (!wantsRanked && state.offline.practiceFromHistory !== selector))) return;
    const x = state.offline, view = state.view, fromHistory = origin === "history";
    const notice = value => { if (fromHistory) x.message = value; else state.rankNotice = value; };
    x.rivalry = null; x.rivalrySelector = selector; state.busy = true; notice(""); x.practiceFromHistory = ""; state.practiceFromRanking = "";
    render();
    try {
      const input = fromHistory ? {battle:selector} : {rankSelector:selector};
      const result = await boundedCommand({path:ASYNC+"preview",body:wantsRanked ? {...input, mode:"ranked"} : input});
      if (view !== state.view) return;
      if (!offlineCard(result) || !digest(result.attackerRevision)) throw new Error("INVALID_RESPONSE");
      const ranked = wantsRanked ? explicitRankedPreview(result.ranked) : null;
      if (wantsRanked && !ranked) {
        const denial = rankedPreviewDenial(result.ranked);
        x.rivalry = rankedPairDenial(result.ranked);
        x.rankedAccountNotice = denial.global ? denial.message : "";
        if (denial.practice) {
          if (fromHistory) x.practiceFromHistory = selector;
          else state.practiceFromRanking = selector;
        }
        notice(denial.message + (denial.practice ? " You can check unranked practice separately." : ""));
        return;
      }
      if (ranked) x.rankedAccountNotice = "";
      x.loaded = true; x.available = true; x.previewOrigin = origin; x.status = ""; x.message = "";
      x.preview = {...result,ranked};
      state.tab = "offline";
    } catch (err) {
      const code = offlineError(err);
      const eligibility = offlineEligibility(code);
      if (view === state.view) notice(eligibility || (fromHistory ? "This companion is no longer available for a rematch. You can find other opponents in Battle."
        : "Could not check this opponent. Refresh the leaderboard for a new preview."));
    } finally {
      if (view === state.view) {
        state.busy = false; render();
        el(state.tab === "offline" ? "[data-pa-challenge-preview]" : fromHistory ? "[data-pa-rematch-notice]" : "[data-pa-ranking-notice]")?.focus();
      }
    }
  }

  function renderRanking(target) {
    const model = state.ranking;
    if (state.rankLoading) { target.innerHTML = '<p role="status" data-pa-rank-status>Loading rankings…</p>'; return; }
    if (!model) {
      target.innerHTML = '<section class="pa-card pa-compact"><p role="status">Rankings could not be loaded.</p><button type="button" data-pa-rank-refresh>Retry</button>' +
        (state.offline.defenseMode === "automatic" && !queueInfo() && !state.pending && !state.offline.pending ? '<button type="button" data-pa-offline="open-ranked">Browse anonymous companions</button>' : "") + '</section>';
      return;
    }
    const entry = (row, content) => leaderboardPreviewable(row) ?
      `<button type="button" class="pa-rank-entry" data-pa-rank-preview="${e(row.challengeSelector)}"${state.busy ? " disabled" : ""}
        aria-label="Preview challenge against ${e(row.name)}">${content}<span class="pa-rank-chevron" aria-hidden="true">›</span></button>` :
      `<div class="pa-rank-entry">${content}</div>`;
    const named = state.offline.defenseMode === "automatic";
    const canDiscover = named && state.offline.available && !queueInfo() && !state.pending && !state.offline.pending;
    const companions = [];
    const podiumCompanion = row => {
      if (!row.companion || typeof row.companion.species !== "string") return "";
      const pet = challengePet(row.companion);
      if (!pet.image) return "";
      const name = pet.name;
      const i = companions.push(pet) - 1;
      return `<span class="pa-podium-companion" aria-hidden="true"><span class="pa-art" data-pa-podium-art="${i}"></span></span><span class="pa-podium-companion-name" title="${e(name)}">${e(name)}</span>`;
    };
    const rankOwner = row => `<span class="pa-rank-owner">${ownerAvatar(row.ownerIdentity, named)}<strong title="${e(row.name)}">${e(row.name)}</strong></span>`;
    const podium = model.rows.slice(0, 3).map(row =>
      `<li class="pa-podium-slot" data-place="${row.position}" ${row.you ? 'data-you="true"' : ''}>${entry(row,
        `${podiumCompanion(row)}<span class="pa-podium-place">#${row.position}</span>${rankOwner(row)}<span class="pa-rank-points">${row.points} pts</span>`)}
      </li>`).join("");
    const table = model.rows.slice(3).map(row =>
      `<li class="pa-rank-row" ${row.you ? 'data-you="true"' : ''}>${entry(row,
        `<span>#${row.position}</span>${rankOwner(row)}<span class="pa-rank-points">${row.points} pts</span>`)}</li>`).join("");
    const own = model.self ? `<p class="pa-standing-record"><span><strong>#${model.self.position}</strong><small>Place</small></span><span><strong>${model.self.points}</strong><small>Points</small></span><span><strong>${model.self.wins} W / ${model.self.losses} L</strong><small>Record</small></span></p>`
      : '<p class="pa-muted">Finish a ranked duel to place. Practice is not ranked.</p>';
    target.innerHTML = `<section class="pa-hall" data-pa-ranking>
      <div class="pa-hall-sanctuary">
        <header class="pa-rank-heading"><span class="pa-kicker">Frostbound · Pet Arena</span><h3 tabindex="-1">Hall of Champions</h3></header>
        ${podium ? `<ol class="pa-podium" aria-label="Top three">${podium}</ol>` : '<p class="pa-hall-empty pa-muted">No ranked contenders yet.</p>'}
      </div>
      <div class="pa-hall-standings">
        ${state.rankNotice ? `<div class="pa-compact pa-hall-notice"><p role="status" tabindex="-1" data-pa-ranking-notice>${e(state.rankNotice)}</p>${rivalryMarkup(state.offline.rivalry,true)}<div class="pa-actions"><button type="button" data-pa-rank-refresh>Refresh leaderboard</button>${state.offline.rivalry && model.rows.some(row => row.challengeSelector === state.offline.rivalrySelector && leaderboardPreviewable(row)) ? '<button type="button" data-pa-rank-preview="'+e(state.offline.rivalrySelector)+'">Recheck ranked availability</button>' : ""}${state.practiceFromRanking ? '<button type="button" data-pa-rank-practice>Preview unranked practice</button>' : ""}</div></div>` : ""}
        ${state.offline.rankedAccountNotice && !state.rankNotice ? '<p class="pa-hall-notice" role="status">Last ranked check: '+e(state.offline.rankedAccountNotice)+' Preview a rival to recheck.</p>' : ""}
        ${named ? '<p class="pa-muted pa-hall-hint">Select a rival to preview their companion. Battles never start from the Hall.</p>' : ""}
        ${named && !model.rows.some(leaderboardPreviewable) ? '<p class="pa-muted">No ranked rival previews are available here right now.</p>' : ""}
        <div class="pa-hall-own" data-pa-your-rank><span class="pa-kicker">Your position</span>${own}</div>
        ${table ? `<ol class="pa-rank-table" aria-label="Other placements" start="4">${table}</ol>` : ""}
        <div class="pa-actions">${canDiscover ? '<button type="button" data-pa-offline="open-ranked">Browse anonymous companions</button>' : ""}<button type="button" data-pa-rank-queue>Go to live matchmaking</button></div>
      </div>
    </section>`;
    target.querySelectorAll("[data-pa-podium-art]").forEach(node => renderArt(node, companions[node.dataset.paPodiumArt]));
  }

  async function loadRanking() {
    if (!state.open || state.tab !== "ranking" || state.model?.rankingAvailable !== true) return;
    const view = state.view, read = ++state.rankRead;
    state.offline.rivalry = null; state.rankLoading = true; state.ranking = null; state.rankNotice = ""; state.practiceFromRanking = "";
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

  const offlineHistoryEntry = () => state.offline?.available === true && state.tab === "duel" && !queueInfo()
    ? '<div class="pa-actions"><button type="button" data-pa-offline="open">Companion Challenges</button></div>' : "";

  function renderLobby(target, card) {
    const model = state.model, queue = queueInfo(), rank = model.rank;
    const disabled = state.busy || !!state.pending;
    const ready = model.available !== false && model.canQueue !== false && (integer(model.freeLeft) ?? 0) > 0;
    const freeLiveEntries = integer(model.freeLeft);
    const liveUnavailable = model.available === false || (model.canQueue === false && freeLiveEntries !== 0);
    const liveLabel = ready ? "Join live queue" : liveUnavailable ? "Live Arena unavailable"
      : freeLiveEntries === null ? "Live availability unknown" : "No free entries available";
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
    target.innerHTML = `<section class="pa-compact pa-fr-lobby">${queue ? search : card}
      ${queue ? "" : `<div class="pa-card pa-compact pa-fr-find">
        ${!state.findOpen
          ? `<button type="button" class="pa-primary pa-fr-find-button" data-pa-find ${disabled ? "disabled" : ""}>Find opponent</button>
             <p class="pa-muted" role="status" data-pa-waiting></p>`
          : `<h4 tabindex="-1" data-pa-find-heading>Choose how to battle</h4>
        ${state.offline.pending ? '<div class="pa-actions"><button type="button" class="pa-primary" data-pa-offline="open">Resume previous battle</button></div>' :
        `${state.offline.defenseMode === "automatic" ? `<section class="pa-mode-choice pa-mode-ranked">
          <h5>Ranked challenge</h5><p class="pa-muted">Challenge a companion without waiting. Affects Arena standings; eligibility is checked per opponent.</p>
          ${!equipped && model.equippedPetId ? '<p class="pa-muted">Companion challenges use your equipped companion, not the one selected here.</p>' : ""}
          ${model.equippedPetId ? `<div class="pa-actions"><button type="button" class="pa-primary" data-pa-offline="open-ranked" ${disabled ? "disabled" : ""}>Browse anonymous companions</button>${model.rankingAvailable === true ? '<button type="button" data-pa-tab="ranking">Browse ranked rivals</button>' : ""}</div>` : '<p class="pa-muted">Equip a companion to challenge a ranked rival.</p>'}
          </section>
          <p class="pa-muted">${SHARED_CHALLENGE_LIMIT}</p>` : ""}
        ${state.offline?.available === true ? `<section class="pa-mode-choice"><h5>${state.offline.defenseMode === "automatic" ? "Practice challenge" : "Companion Challenges"}</h5>
          <p class="pa-muted">No ranking changes or rewards.</p><div class="pa-actions"><button type="button" data-pa-offline="open" ${disabled ? "disabled" : ""}>${state.offline.defenseMode === "automatic" ? "Unranked practice" : "Companion Challenges"}</button></div></section>` : ""}
        <section class="pa-mode-choice"><h5>Live matchmaking</h5>
        <p class="pa-muted">Wait for another player${freeLiveEntries !== null ? " · "+freeLiveEntries+" free live entries left" : ""}.</p>
        <p class="pa-muted" role="status" data-pa-waiting></p>
        ${!equipped ? '<p class="pa-muted">Equip this pet to join the live queue. This also changes your Tactical Ops companion.</p>' : ""}
        <div class="pa-actions">${ready && !equipped
          ? `<button type="button" data-pa-equip ${disabled ? "disabled" : ""}>Equip companion</button>`
          : `<button type="button" data-pa-queue ${disabled || !ready ? "disabled" : ""}>${liveLabel}</button>`}</div></section>
        ${state.offline.defenseMode === "automatic" ? `<p class="pa-muted">${state.offline.defense ? "Your equipped companion can defend automatically while you’re away." : "No eligible equipped companion is available for automatic defense."} See Battle History for results.</p>` : ""}`}
        <div class="pa-actions"><button type="button" data-pa-find-cancel>Back</button></div>` }
      </div>`}
      ${queue ? card : ""}
      ${rank?.name ? `<div class="pa-card pa-card-title pa-fr-rank"><strong>${e(rank.name)}</strong><span class="pa-muted">${points} pts · ${shown(rank.wins)} W / ${shown(rank.losses)} L</span></div>` : ""}
      <div class="pa-actions">
        ${receipt?.mode === "ranked" && receipt.id !== state.battleSeenId ? '<button type="button" data-pa-legacy>Watch duel result</button>' : ""}
        <button type="button" data-pa-tab="passives" ${state.busy ? "disabled" : ""}>Improve this pet</button>
        ${!queue && !disabled && w.PackSignal?.preferencesAvailable?.() ? '<button type="button" data-pa-alerts>Arena alerts</button>' : ""}</div></section>`;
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
      : count === null ? ""
      : count === 0 ? "No opponents waiting right now."
      : count === 1 ? "1 opponent waiting."
      : `${count} opponents waiting.`;
    // Keep focus and avoid repeating the same announcement during polling.
    if (node.textContent !== message) node.textContent = message;
  }

  function syncQueueCountdown() {
    const countdown = el("[data-pa-countdown]"), practice = el("[data-pa-practice]");
    const signal = el("[data-pa-signal]");
    if (signal) signal.hidden = !state.queueSync || state.busy || !!state.pending || performance.now() >= state.queueSignalDeadline;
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
    const offline = isAsyncBattle(battle);
    if (state.tab !== "history") state.tab = offline ? "offline" : "duel";
    state.battle = battle;
    if (!offline) state.battleSeenId = battle.id;
    state.step = 0;
    renderBattle();
    el("[data-pa-battle-heading]")?.focus({preventScroll:true});
    el("[data-pa-scroll]").scrollTop = 0;
    if (!battle.events.length) { finish(); return; }
    if (!staticMotion()) {
      state.playing = true;
      renderControls();
      const run = state.run;
      state.timer = w.setTimeout(() => {
        if (run !== state.run) return;
        stepOnce();
      }, 670);
    }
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
    if (state.step === 0 && pkg2Requested() && w.ArenaDuelEvolution?.isActive?.()) root().setAttribute("data-pa-pkg2", "on");
    el(".pa-tabs").hidden = true;
    el("[data-pa-selector]").innerHTML = "";
    el("[data-pa-footer]").innerHTML = returnButton();
    const b = state.battle;
    const tag = b.mode === "offline practice" ? "Practice challenge" : b.mode === "ranked async" ? "Ranked companion challenge" : b.mode === "ranked" ? "Ranked live duel" : b.mode ? label(b.mode) : "Confirmed duel";
    const matchup = b.mode === "practice" ? "Practice · no archetype matchup bonus" : b.mode === "ranked" ? matchupLine(b.player,b.opponent) : "";
    root().dataset.paScene = "faceoff";
    el("[data-pa-content]").innerHTML = `<div class="pa-duel">
      <div class="pa-duel-caption"><h3 tabindex="-1" data-pa-battle-heading>${e(tag)}</h3>
        ${integer(b.wager) !== null ? `<span class="pa-muted">${integer(b.wager) ? shown(b.wager) + " Bones wager" : "No wager"}</span>` : ""}</div>
      <div class="pa-stage">
        <div class="pa-combatants">${fighterMarkup(b.player,"player")}${fighterMarkup(b.mode === "practice" ? {...b.opponent, archetype: null} : b.opponent,"opponent")}</div>
        <div class="pa-arena-view">
          <div class="pa-ground" aria-hidden="true"></div>
          <div class="pa-ring-light" aria-hidden="true"></div>
          <div class="pa-ice-haze" aria-hidden="true"></div>
          <div class="pa-lens-bed" aria-hidden="true"></div>
          <span class="pa-versus" aria-hidden="true">VS</span>
          <div class="pa-actor" data-actor="player"><span class="pa-actor-footprint" aria-hidden="true"></span><div class="pa-art"></div></div>
          <div class="pa-actor" data-actor="opponent"><span class="pa-actor-footprint" aria-hidden="true"></span><div class="pa-art"></div></div>
          <div class="pa-contact" aria-hidden="true"></div>
          <div class="pa-strike-cue" data-pa-strike-cue aria-hidden="true" hidden></div>
        </div>
        ${isAsyncBattle(b) ? decisionMatchup(b.player,b.opponent) : matchup ? `<p class="pa-matchup">${e(matchup)}</p>` : ""}
        <div class="pa-event"><span class="pa-event-count" data-pa-event-count ${b.events.length ? "" : "hidden"}>0 / ${b.events.length}</span><span class="pa-effect-icons" aria-hidden="true" data-pa-effect-icons></span><p data-pa-event>${b.events.length ? "Combatants ready" : "No action log is available for this duel."}</p></div>
      </div>
      <div class="pa-card pa-result" data-pa-result role="status" aria-atomic="true" hidden></div>
      <div class="pa-actions" data-pa-battle-controls></div>
      <details class="pa-log pa-card"><summary>Confirmed battle log</summary><ol data-pa-log></ol></details></div>`;
    state.playerSprite = renderArt(el('[data-actor="player"] .pa-art'), b.player, true);
    state.opponentSprite = renderArt(el('[data-actor="opponent"] .pa-art'), b.opponent, true, true);
    if (pkg2()) w.ArenaDuelEvolution.mountBattle(root(), b);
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

  function portraitOnly(actor, sprite) {
    if (!actor || (sprite?.ready && sprite.canvas?.getClientRects().length)) return false;
    const image = actor.querySelector(".pa-art img:not(.pa-art-fallback)");
    return !!image?.complete && image.naturalWidth > 0;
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
      if (!(animate && unit === attacked && unit.dataset.phase === "attack")) delete unit.dataset.phase;
      delete unit.dataset.recordedRole;
      delete unit.dataset.confirmedPassive;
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
      const event = el(".pa-event"), contact = el(".pa-contact");
      delete contact.dataset.kind;
      delete contact.dataset.side;
      delete contact.dataset.impactPinned;
      contact.style.removeProperty("--pa-impact-x");
      contact.style.removeProperty("--pa-impact-y");
      const passiveSide = Array.isArray(step.effects)
        ? step.effects.find(effect => PASSIVE_ART.has(effect?.key) && (effect.side === "player" || effect.side === "opponent"))?.side : "";
      if (spriteMotion() && animate && (kind || passiveSide)) {
        // Match the rendered position to a recorded attack or passive, never a predicted roll.
        contact.getAnimations?.().forEach(a => a.cancel());
        contact.dataset.side = kind ? target.dataset.actor : passiveSide;
        contact.dataset.kind = kind || "passive";
        const sourceArt=attacked?.querySelector(".pa-art");
        const pin=sourceArt?.dataset.paTravel==="5" ? motionPlans.get(sourceArt)?.contactPoint : null;
        if (pin && (kind==="hit" || kind==="critical")) {
          contact.dataset.impactPinned="true";
          contact.style.setProperty("--pa-impact-x",pin.x.toFixed(2)+"px");
          contact.style.setProperty("--pa-impact-y",pin.y.toFixed(2)+"px");
        }
        contact.animate?.([{opacity:0,transform:"scale(.76)"},{opacity:1,transform:"scale(1)",offset:.36},{opacity:0,transform:"scale(1.18)"}], {duration:330,easing:"ease-out"});
      }
      event.dataset.emphasis = step.critical === true && damage > 0 ? "critical" : step.dodge === true ? "dodge" : effects.length ? "passive" : damage > 0 ? "hit" : "";
      const actual = Array.isArray(step.effects) ? [...new Set(step.effects.map(a => a?.key).filter(a => PASSIVE_ART.has(a)))] : [];
      for (const effect of Array.isArray(step.effects) ? step.effects : []) {
        const anchor = effect?.side === "player" ? player : effect?.side === "opponent" ? opponent : null;
        if (anchor && PASSIVE_ART.has(effect.key)) anchor.dataset.confirmedPassive = effect.key;
      }
      el("[data-pa-effect-icons]").innerHTML = actual.map(key => passiveIcon(key, "pa-trigger-icon")).join("");
    }
    updateHp("player", step.playerHp, integer(b.player.hpMax ?? b.player.maxHp ?? b.player.max_hp));
    updateHp("opponent", step.opponentHp, integer(b.opponent.hpMax ?? b.opponent.maxHp ?? b.opponent.max_hp));
    if (pkg2()) w.ArenaDuelEvolution.onEvent(root(), b, step, {animate, announce});
    else if (root().dataset.paPkg2 === "on") {
      w.ArenaDuelEvolution?.teardown?.(root()); root().removeAttribute("data-pa-pkg2");
    }
    if (animate && attacked && target && !staticMotion()) {
      const targetSprite = step.actor === "player" ? state.opponentSprite : state.playerSprite;
      if (step.dodge === true) {
        if (portraitOnly(target,targetSprite)) target.dataset.phase = "dodge";
      } else if (damage > 0) {
        if (portraitOnly(target,targetSprite)) target.dataset.phase = "hurt";
        targetSprite?.play?.("hurt");
      }
    }
  }

  function normalizeOutcome(input) {
    const value = text(input).toLowerCase();
    return value === "win" || value === "won" || value === "victory" ? "victory"
      : value === "loss" || value === "lost" || value === "defeat" ? "defeat"
        : value === "draw" ? "draw" : null;
  }

  function canOpenBattleRanking() {
    return isRankedBattle(state.battle) && state.model?.rankingAvailable === true;
  }

  function renderControls() {
    if (!state.battle || !el("[data-pa-battle-controls]")) return;
    const controls = el("[data-pa-battle-controls]");
    const done = state.step >= state.battle.events.length;
    const active = document.activeElement?.getAttribute("data-pa-battle-action");
    const output = done
      ? `<button type="button" class="pa-primary" data-pa-battle-action="lobby">${state.tab === "history" || (isAsyncBattle(state.battle) && state.offline.previewOrigin === "history") ? "Back to Battle History" : state.battle.mode === "ranked async" && state.offline.discoveryRanked && !state.offline.previewOrigin ? "Back to ranked companions" : state.battle.mode === "ranked async" || (isAsyncBattle(state.battle) && state.offline.previewOrigin === "ranking") ? "Back to Leaderboard" : state.battle.mode === "offline practice" ? "Find another opponent" : state.model ? "Back to Battle" : "Arena lobby"}</button>
        ${canOpenBattleRanking() && (state.battle.mode !== "ranked async" || state.tab === "history") ? '<button type="button" data-pa-battle-action="ranking">Leaderboard</button>' : ""}
        ${!state.onReturn && typeof w.HomeNav?.openHub === "function" ? '<button type="button" data-pa-battle-action="hub">Return to Hub</button>' : ""}
        ${state.battle.mode === "offline practice" ? "" : '<button type="button" data-pa-battle-action="passives">Improve pet</button>'}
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
    if (battle.mode === "ranked async" && battle.rewards?.status === "none") {
      return battle[SETTLED_ASYNC_MASTERY] ? "No pet XP or shards awarded for this challenge." : "No reward was granted for this challenge.";
    }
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

  function arenaMasteryText(battle, mastery) {
    if (normalizeOutcome(battle?.outcome) !== "victory") return "";
    const key = battle.mode === "ranked async" ? battle[SETTLED_ASYNC_MASTERY] : battle.masteryGranted;
    if (!Object.hasOwn(ARENA_MASTERY_BADGES,key) || (battle.mode !== "ranked async" &&
        (battle.mode !== "ranked" || !Array.isArray(mastery?.owned) || !mastery.owned.includes(key)))) return "";
    const [name, title] = ARENA_MASTERY_BADGES[key];
    return title ? name + " badge earned in this duel. Equip the " + name + " title in Badge Wall → Titles."
      : name + " badge earned in this duel. View it in Badge Wall.";
  }

  function finish(animate = false) {
    w.clearTimeout(state.timer); state.timer = 0; state.playing = false;
    if (!state.battle || !el("[data-pa-result]")) return;
    const b = state.battle, result = el("[data-pa-result]"), outcome = normalizeOutcome(b.outcome);
    const award = awardText(b);
    const mastery = arenaMasteryText(b, state.model?.mastery);
    const detail = FINISH[text(b.reason).toLowerCase()];
    if (root().dataset.paScene === "verdict") return;
    w.ArenaDuelEvolution?.stopMotion?.();
    root().dataset.paScene = "verdict";
    const change = isRankedBattle(b) ? b.rankChange : null;
    const delta = score(change?.delta), points = score(change?.pointsAfter);
    el("[data-pa-strike-cue]").hidden = true;
    el(".pa-contact").getAnimations?.().forEach(a => a.cancel());
    el(".pa-arena-view").querySelectorAll(".pa-actor").forEach(unit => {
      delete unit.dataset.phase;
      delete unit.dataset.recordedRole;
      delete unit.dataset.confirmedPassive;
    });
    result.hidden = false;
    result.dataset.outcome = outcome || "";
    result.innerHTML = `<div class="pa-verdict-copy pa-fr-verdict"><span class="pa-kicker">${b.mode === "ranked async" ? "RANKED CHALLENGE" : b.mode === "offline practice" ? "UNRANKED PRACTICE" : "CONFIRMED DUEL"}</span>
      <h3>${outcome ? label(outcome) : "Duel complete"}</h3>
      ${detail ? `<p class="pa-muted">${e(detail)}</p>` : ""}</div>
      ${b.mode === "offline practice" ? '<p class="pa-muted">Unranked · no rewards or ranking changes. Choose another opponent to test this companion again.</p>' : ""}
      ${b.id === state.fieldReport && canPreviewHistory(b.id) ? '<button type="button" data-pa-battle-action="field-rematch">Check rematch</button>' : ""}
      ${award ? `<p class="pa-verdict-award">${e(award)}</p>` : ""}
      ${mastery ? `<p class="pa-verdict-award" data-pa-mastery-granted>${e(mastery)}</p>` : ""}
      ${delta !== null && points !== null ? `<p data-pa-rank-delta>Ranking: ${delta > 0 ? "+" : ""}${delta} pts · ${points} pts after duel</p>` : ""}`;
    if (outcome === "victory" || outcome === "defeat") {
      const winner = outcome === "victory" ? "player" : "opponent";
      const loser = winner === "player" ? "opponent" : "player";
      el(`[data-actor="${winner}"]`).dataset.phase = "victory";
      el(`[data-actor="${loser}"]`).dataset.phase = "defeat";
      if (!staticMotion()) {
        const victor = winner === "player" ? state.playerSprite : state.opponentSprite;
        const other = winner === "player" ? state.opponentSprite : state.playerSprite;
        if (victor?.el?.dataset.petTimedClips) {
          if (animate) victor.play("victory");
          else victor.park?.();
        }
        else victor?.play?.("victory");
        // Only a confirmed KO gets a supported settled silhouette. A duel
        // decided by HP can leave both companions standing.
        if (text(b.reason).toLowerCase() === "ko" && other?.el?.dataset.petTimedClips) {
          if (animate) other.play("defeat");
          else other.park("defeat",ALPHA_MOTION.rows.defeat.frames-1);
        } else other?.park?.();
      }
    }
    renderControls();
  }

  function releaseContact(animate = false) {
    if (!state.battle || state.step >= state.battle.events.length) return;
    w.clearTimeout(state.contact); state.contact = 0;
    const battle = state.battle;
    const event = battle.events[state.step++];
    if (animate && (event.actor==="player" || event.actor==="opponent")) {
      const primary=event.actor==="player" ? state.playerSprite : state.opponentSprite;
      const secondary=event.actor==="player" ? state.opponentSprite : state.playerSprite;
      primary?.syncClipFrame?.("attack",5);
      if(event.dodge===true) secondary?.syncClipFrame?.("dodge",5);
    }
    applyEvent(event, animate);
    const run = state.run;
    if (state.step === battle.events.length) {
      if (animate && state.playing) state.timer = w.setTimeout(() => { if (run === state.run) finish(true); }, 410);
      else finish();
      return;
    }
    if (state.playing) state.timer = w.setTimeout(() => { if (run === state.run) stepOnce(); }, 505);
    else renderControls();
  }

  function stepOnce(animate = true) {
    if (!state.battle || state.step >= state.battle.events.length) return;
    if (state.contact) { releaseContact(false); return; }
    const event = state.battle.events[state.step];
    const active = event.actor === "player" || event.actor === "opponent" ? event.actor : "";
    root().dataset.paScene = "exchange";
    state.playerSprite?.play?.("idle");
    state.opponentSprite?.play?.("idle");
    if (!animate || staticMotion() || !active || !(event.dodge === true || integer(event.damage) > 0)) {
      releaseContact(animate && !staticMotion());
      return;
    }
    for (const actor of root().querySelectorAll(".pa-actor")) {
      delete actor.dataset.phase;
      delete actor.dataset.recordedRole;
    }
    el("[data-pa-strike-cue]").hidden = true;
    const sourceSprite = active === "player" ? state.playerSprite : state.opponentSprite;
    const targetSprite = active === "player" ? state.opponentSprite : state.playerSprite;
    const source = el(`[data-actor="${active}"]`);
    source.dataset.recordedRole = "preparing";
    if (portraitOnly(source,sourceSprite)) source.dataset.phase = "attack";
    choreography(sourceSprite,targetSprite,event.dodge===true);
    sourceSprite?.play?.("attack");
    if (event.dodge === true && targetSprite?.ready && targetSprite.el.dataset.petTimedClips) targetSprite.play("dodge");
    const contactDelay = sourceSprite?.ready && sourceSprite.el.dataset.petTimedClips ? ALPHA_CONTACT_MS : 145;
    const run = state.run;
    state.contact = w.setTimeout(() => { if (run === state.run) releaseContact(true); }, contactDelay);
  }

  function pause() {
    w.ArenaDuelEvolution?.stopMotion?.();
    state.playing = false;
    state.run++;
    w.clearTimeout(state.timer); state.timer = 0;
    w.clearTimeout(state.contact); state.contact = 0;
    state.playerSprite?.park?.(); state.opponentSprite?.park?.();
    for (const actor of root()?.querySelectorAll(".pa-actor") || []) {
      if (actor.dataset.recordedRole === "preparing") delete actor.dataset.recordedRole;
      if (["attack","hurt","dodge"].includes(actor.dataset.phase)) delete actor.dataset.phase;
    }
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

  async function backToLobby(tab = "duel") {
    pause(); destroySprites();
    state.battle = null;
    root().dataset.paScene = "entrance";
    state.tab = tab;
    state.reviewKey = null;
    const view = state.view;
    if (await loadState() && view === state.view && state.tab === "ranking"
        && state.model?.rankingAvailable === true) {
      await loadRanking();
      if (view === state.view && state.tab === "ranking")
        (el("[data-pa-ranking] h3") || el("[data-pa-rank-refresh]"))?.focus({preventScroll:true});
    }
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
    if (btn.hasAttribute("data-pa-find") || btn.hasAttribute("data-pa-find-cancel")) {
      if (queueInfo() || state.pending || state.tab !== "duel") return;
      state.findOpen = btn.hasAttribute("data-pa-find");
      render(); el(state.findOpen ? "[data-pa-find-heading]" : "[data-pa-find]")?.focus({preventScroll:true});
      return;
    }
    const action = btn.getAttribute("data-pa-offline");
    if (action === "open" || action === "open-ranked") {
      if (queueInfo() || state.pending || (!state.offline.pending &&
          (!state.offline.available || (action === "open-ranked" && state.offline.defenseMode !== "automatic")))) return;
      if (!state.offline.pending) state.offline.discoveryRanked = action === "open-ranked";
      state.offline.rivalry = null; state.findOpen = false; state.tab = "offline"; void loadOffline({keepPending:true,focus:true}); return;
    }
    if (action === "check-rematch" || action === "practice-rematch") {
      void previewFromArena("history",btn.dataset.paOfflineId,action === "check-rematch"); return;
    }
    if (action) { void offlineAction(action,btn.dataset.paOfflineId); return; }
    const tab = btn.getAttribute("data-pa-tab");
    if (tab) {
      if (state.tab !== tab) {
        state.offline.rivalry = null; state.tab = tab; state.reviewKey = null; state.findOpen = false;
        if (tab === "ranking") { state.offline.discoveryRanked = false; void loadRanking(); }
        else if (tab === "history" && state.offline?.available && !queueInfo() && !state.pending) void loadOffline({keepPending:true,focus:true});
        else if (state.model && !(tab === "duel" && queueInfo())) render();
        else void loadState();
        el(`.pa-tabs [data-pa-tab="${tab}"]`)?.focus({preventScroll:true});
      }
      return;
    }
    if (btn.dataset.paRankPreview) { void previewFromArena("ranking",btn.dataset.paRankPreview,true); return; }
    if (btn.hasAttribute("data-pa-rank-practice")) { void previewFromArena("ranking",state.practiceFromRanking,false); return; }
    if (btn.hasAttribute("data-pa-rank-refresh")) { void loadRanking(); return; }
    if (btn.hasAttribute("data-pa-rank-queue")) {
      state.tab = "duel";
      state.findOpen = true;
      void loadState({focus: "[data-pa-queue], [data-pa-leave], [data-pa-equip]"});
      return;
    }
    if (btn.hasAttribute("data-pa-return")) { close({returnToHost:true}); return; }
    if (btn.hasAttribute("data-pa-refresh")) { void loadState({focus: "[data-pa-refresh], [data-pa-pet]"}); return; }
    if (btn.hasAttribute("data-pa-alerts")) {
      if (!w.PackSignal?.preferencesAvailable?.() || !w.HomeNav?.openArenaAlerts) return;
      if (close({returnToHost:false})) w.HomeNav.openArenaAlerts();
      return;
    }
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
      case "field-rematch": {
        const id = state.fieldReport;
        if (root().dataset.paScene !== "verdict" || state.battle?.id !== id || !canPreviewHistory(id) || state.busy) break;
        pause(); destroySprites(); state.battle = null; state.tab = "history";
        root().dataset.paScene = "entrance";
        void previewFromArena("history",id,true);
        break;
      }
      case "play": if (state.playing) pause(); else play(); break;
      case "step": stepOnce(false); break;
      case "skip": skip(); break;
      case "replay": showBattle(state.battle); break;
      case "lobby":
        if (state.tab !== "history" && isAsyncBattle(state.battle) && state.offline.previewOrigin === "history") {
          pause(); destroySprites(); state.battle = null; state.tab = "history";
          root().dataset.paScene = "entrance"; void loadOffline({keepPending:true,focus:true}); break;
        }
        if (state.tab !== "history" && isAsyncBattle(state.battle) && ((state.battle.mode === "ranked async" && !state.offline.discoveryRanked) || state.offline.previewOrigin === "ranking")) {
          state.offline.previewOrigin = ""; void backToLobby("ranking"); break;
        }
        if (state.tab === "history" && !isAsyncBattle(state.battle)) { void backToLobby("history"); break; }
        if (isAsyncBattle(state.battle)) { pause(); destroySprites(); state.battle = null; root().dataset.paScene = "entrance"; void loadOffline({keepPending:true}); }
        else void backToLobby();
        break;
      case "ranking":
        if (canOpenBattleRanking() && root().dataset.paScene === "verdict") void backToLobby("ranking");
        break;
      case "hub": if (close({returnToHost:false})) w.HomeNav?.openHub?.(); break;
      case "passives": backToLobby("passives"); break;
    }
  }

  w.Arena = Object.freeze({
    init(deps = {}) { apiPost = deps.apiPost || apiPost; tg = deps.tg || tg || w.Telegram?.WebApp || null; },
    open, close,
    openFieldReport(id, {onReturn} = {}) { return open({fieldReport:id, onReturn, returnLabel:"Field Mailbox"}); }
  });
})(window);
