// Alpha Husky — Living Network Hub V2.
// Presentation only. Canonical progression belongs to StoryDelivery, Stats and CTA;
// game actions remain owned by HomeNav and existing game systems.
(function () {
  "use strict";
  if (window.__ahHubNetworkV2Bound) return;
  window.__ahHubNetworkV2Bound = true;

  const ROOT_ID = "hubBack";
  const DRAWER_ID = "hubSystemsDrawer";
  let root = null;
  let storyObserver = null;
  let syncToken = 0;
  let signalConfirmed = false;
  let signalActor, signalInFlight;
  const actor = () => {
    const session=window.__ahAlphaAccountSession;
    const token=session?.sessionToken || session?.session_token;
    const tg=window.Telegram?.WebApp;
    return token ? "session:"+token : tg?.initData ? "telegram:"+tg.initData+":"+String(tg.initDataUnsafe?.user?.id||"") : session || null;
  };
  let initialized = false, adaptive = null, adaptiveLoading = null;
  let clickTimer = 0;
  const SIGNAL_WAIT_MS = 3500;

  // Read-only inventory attention. Never infer a drop from visual cosmetics.
  const INV_SEEN_PREFIX = "ah.hub.v2.inventorySeen.v1.";
  let invOwner = "";
  let invBaseline = null;
  let invRequest = 0;

  function inventoryActor() {
    const tg = window.Telegram?.WebApp?.initDataUnsafe?.user?.id;
    // Use an account identifier only when actually supplied; never key by a shared device.
    const account = window.__ahAlphaAccountSession?.user_id ??
      window.__ahAlphaAccountSession?.userId ??
      window.PROFILE?.user_id ?? window.PROFILE?.uid ??
      window.PLAYER_STATE?.user?.id ?? window.PLAYER_STATE?.profile?.uid;
    const raw = String(tg ?? account ?? "").trim();
    return /^[a-zA-Z0-9_-]{1,96}$/.test(raw)
      ? (tg != null ? "tg:" : "account:") + raw : "";
  }

  function inventorySnapshot(slots) {
    if (!Array.isArray(slots)) return null;
    const out = Object.create(null);
    for (const item of slots) {
      if (!item || typeof item !== "object") continue;
      const key = String(item.key ?? item.item_key ?? item.item ?? "").trim();
      if (!key || key.length > 160) continue;
      const raw = Number(item.quantity ?? item.amount ?? item.stackQty ?? item.qty ?? 1);
      const qty = Number.isFinite(raw) ? Math.max(1, Math.trunc(raw)) : 1;
      out[key] = Math.min(1000000, (out[key] || 0) + qty);
    }
    return out;
  }

  function inventoryLastViewed(actor) {
    if (actor !== invOwner) { invOwner = actor; invBaseline = null; }
    if (invBaseline) return invBaseline;
    try {
      const raw = window.localStorage?.getItem(INV_SEEN_PREFIX + actor);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed?.version === 1 && parsed.items && typeof parsed.items === "object"
          && !Array.isArray(parsed.items)) invBaseline = parsed.items;
    } catch (_) {} // No alert when storage is unavailable or corrupted.
    return invBaseline;
  }

  function inventoryRememberViewed(actor, snapshot) {
    invOwner = actor;
    invBaseline = snapshot;
    if (!actor) return;
    try { window.localStorage?.setItem(INV_SEEN_PREFIX + actor,
      JSON.stringify({version:1,items:snapshot})); } catch (_) {}
  }

  function inventoryPaintAttention(unseen) {
    const node = root?.querySelector(".ahn-node--inventory");
    if (!node) return;
    node.dataset.nodeStatus = unseen ? "new" : "normal";
    node.setAttribute("aria-label", unseen ?
      "Open Inventory, new items available" : "Open Inventory");
    const label = node.querySelector(".ahn-node-unseen");
    if (label) label.hidden = !unseen;
  }

  function onInventoryViewed(event) {
    const snapshot = inventorySnapshot(event?.detail?.slots);
    const actor = inventoryActor();
    if (!snapshot || !actor) return;
    ++invRequest; // Invalidate any older fetch completing after the player viewed items.
    inventoryRememberViewed(actor, snapshot);
    inventoryPaintAttention(false);
  }

  async function refreshInventoryAttention() {
    if (!isOpen()) return false;
    const actor = inventoryActor();
    const seq = ++invRequest;
    if (!actor) { inventoryPaintAttention(false); return false; }
    if (actor !== invOwner) inventoryPaintAttention(false);
    const api = window.apiPost || window.S?.apiPost;
    if (typeof api !== "function") return false;
    try {
      const response = await api("/webapp/inventory/state", {});
      if (seq !== invRequest || actor !== inventoryActor() || !isOpen()) return false;
      if (response?.ok !== true || !Array.isArray(response.slots)) return false;
      const current = inventorySnapshot(response.slots);
      if (!current) return false;
      const seen = inventoryLastViewed(actor);
      if (!seen) {
        // First verified snapshot establishes a baseline, never a fake new-loot alert.
        inventoryRememberViewed(actor, current);
        inventoryPaintAttention(false);
        return true;
      }
      const hasNew = Object.keys(current).some(key => current[key] > Number(seen[key] || 0));
      inventoryPaintAttention(hasNew);
      return true;
    } catch (err) {
      console.warn("[HubNetworkV2] Inventory attention unavailable", err);
      return false;
    }
  }


  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const isOpen = () => !!root && root.dataset.open === "1" && root.style.display !== "none";
  const isLite = () => document.documentElement.classList.contains("ah-perf-lite")
    || document.body.classList.contains("ah-perf-lite")
    || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  function cacheDom() {
    root = document.getElementById(ROOT_ID);
    return !!(root && $(`#${DRAWER_ID}`, root) && $("#ahnNetworkStage", root));
  }

  function resetDeck() {
    const scroll = $(isCommandOpen() ? "#hubCommandView" : "#ahnHubScroll", root || document);
    if (scroll) scroll.scrollTop = 0;
  }
  function setCard() { resetDeck(); }

  const v4 = () => root?.classList.contains("ah-command-v4");
  const setText = (selector, value) => {
    const node = $(selector, root);
    if (node && node.textContent !== value) node.textContent = value;
  };
  function paintV4Activity() {
    if (!v4() || !isOpen()) return;
    const mailbox = window.Mailbox?.getHubAttention?.();
    const count = mailbox?.total || 0;
    const unread = mailbox?.defenseUnread || 0;
    const badge = $("[data-ah4-mail-count]", root);
    badge.hidden = count <= 0;
    setText("[data-ah4-mail-count]", count > 99 ? "99+" : String(count));
    badge.parentElement.setAttribute("aria-label", count ? `Open Field Mailbox, ${count} to review` : "Open Field Mailbox");
    const defense = $("[data-ah4-defense]", root);
    defense.hidden = unread <= 0;
    setText("[data-ah4-defense]", `${unread} unread defense ${unread === 1 ? "report" : "reports"} ›`);
    const recognition = $("[data-ah4-recognition]", root);
    if (recognition) recognition.hidden = mailbox?.recognitionUnread !== 1;
    const live = $("[data-ah4-live]", root);
    live.hidden = $("[data-pack-signal-status]", root)?.hidden !== false;
    const daily = $("[data-ah4-daily]", root);
    daily.hidden = window.ContextualDiscovery?.nextMoveFacts?.().daily !== true;
    $("[data-ah4-notifications]", root).hidden = window.PackSignal?.preferencesAvailable?.() !== true;
    $(".ah4-activity", root).hidden = defense.hidden && live.hidden && daily.hidden && recognition?.hidden !== false;
  }
  function paintV4Header() {
    if (!v4() || !isOpen()) return;
    const identity = window.AHPlayerIdentity;
    const subject = identity?.currentRecord();
    const p = subject && window.__AH_PROFILE_SESSION_REF__ === (window.__ahAlphaAccountSession || null) ? window.__PROFILE__ : null;
    identity?.mount($("[data-ah4-avatar]", root), subject || {}, {
      variant: "avatar", privateSelf: true, allowPlaceholder: false,
    });
    const hero = $("[data-lh-hero]", root);
    const stage = $("[data-lh-stage]", root);
    const neutral = $("[data-lh-neutral]", root);
    if (hero && stage && neutral) {
      const legacyBody=subject&&!identity.ownVisual?identity.resolve(subject,{variant:"fullBody",privateSelf:true}):null;
      const art = subject ? (identity.ownVisual?.("fullBody") ??
        {...legacyBody,src:identity?.homePoster(legacyBody)||"",format:"fullBody"}) : null;
      const primary = art?.src || "", fallback = art?.fallbackSrc || "";
      const intent = primary+"|"+fallback;
      if (hero.dataset.identityIntent !== intent) {
        hero.dataset.identityIntent = intent;
        delete hero.dataset.identityFallback;
      }
      let src = hero.dataset.identityFallback ? fallback : primary;
      const old = hero.getAttribute("src");
      // A failed full-body still can use its own canonical portrait/avatar rather
      // than an unrelated Alpha default. Do not retry a failed primary on every paint.
      if (src && old===src && hero.complete && !hero.naturalWidth && fallback &&
          fallback!==src && fallback!=="/assets/player_identity/unavailable.svg") {
        hero.dataset.identityFallback="1"; src=fallback;
      }
      if (old !== (src || null)) {
        hero.hidden = true;
        stage.dataset.art = src ? "loading" : "pending";
        if (src) hero.setAttribute("src",src); else hero.removeAttribute("src");
      }
      const format=hero.dataset.identityFallback?art?.fallbackFormat:art?.format;
      stage.dataset.body = format==="fullBody"&&["hearthkeeper","token_supporter"].includes(art?.skinKey) ? "full" : "portrait";
      if (src && hero.complete && hero.naturalWidth > 0) {
        hero.hidden = false;
        stage.dataset.art = "ready";
      } else if (!src || hero.complete) {
        hero.hidden = true;
        stage.dataset.art = src ? "unavailable" : "pending";
      }
      neutral.hidden = stage.dataset.art === "ready";
      neutral.textContent = subject ? "Equipped appearance unavailable" : "Syncing your character…";
      if (stage.dataset.art === "loading") neutral.textContent = "Loading your character…";
    }
    const name = String(subject?.nickname || subject?.name || p?.nickname || "").trim();
    const level = subject ? subject.level ?? p?.level : null;
    const isLevel = level != null && Number.isInteger(Number(level)) && Number(level) >= 1;
    const progress = subject ? window.Stats?.getHubProgress?.() : null;
    const xp = progress?.xp;
    const max = progress?.needed;
    // Stats cache is not bound to Telegram initData; leave XP to the dedicated Stats surface.
    const showXP = !root.classList.contains("ah-living-hero-v1") && !!subject && Number.isFinite(xp) && xp >= 0 && Number.isFinite(max) && max > 0;
    setText("[data-ah4-name]", name || "Syncing identity…");
    $("[data-ah4-name]", root).title = name;
    $("[data-ah4-level]", root).hidden = !isLevel;
    setText("[data-ah4-level]", isLevel ? `Lv. ${level}` : "");
    $("[data-ah4-xp]", root).hidden = !showXP;
    setText("[data-ah4-xp]", showXP ? `${xp.toLocaleString("en")} / ${max.toLocaleString("en")} XP` : "");
    const meter = $("[data-ah4-progress]", root);
    meter.hidden = !showXP;
    if (showXP) { meter.max = max; meter.value = Math.min(xp,max); }
    const factionValue = subject?.faction ?? subject?.faction_key ?? subject?.factionKey;
    const faction = subject && window.FactionIdentity?.get(factionValue);
    const row = $("[data-lh-faction]",root), sigil = $("[data-lh-sigil]",root);
    row.hidden = !subject || (!faction && !["faction","faction_key","factionKey"].some(key => Object.hasOwn(subject,key)));
    sigil.hidden = !faction;
    if (faction) sigil.setAttribute("src",faction.icon40); else sigil.removeAttribute("src");
    setText("[data-lh-faction-name]", faction?.name || (factionValue ? "Faction unconfirmed" : "UNBOUND"));
    setText("[data-lh-faction-route]", faction ? "Faction HQ" : "Factions");
    const rank = subject && (subject.rankLabel || subject.rankName || (typeof subject.rank === "string" ? subject.rank : typeof subject.rank?.name === "string" ? subject.rank.name : ""));
    const rankNode = $("[data-lh-rank]",root);
    if (rankNode) { rankNode.hidden = !rank; rankNode.textContent = rank || ""; }
    const tag = subject && subject.activeTag ? String(subject.displayTag || subject.activeTag).trim() : "";
    const title = subject && subject.activeTitle ? String(subject.displayTitle || subject.activeTitle).trim() : "";
    for (const [selector,value] of [["[data-lh-tag]",tag],["[data-lh-title]",tag?"":title]]) {
      const label=$(selector,root); if(label){label.hidden=!value;label.textContent=value;label.title=value;}
    }
    paintWalletIdentity(subject);

    const lunar = window.LunarWorld?.getLiveState?.();
    const stale = lunar?.nextTransitionAt && lunar.nextTransitionAt <= Date.now() / 1000;
    const phase = !stale && lunar?.phaseLabel;
    setText("[data-ah4-phase]", phase || "Open Tower");
    $(".ah4-moon", root).dataset.phase = phase ? lunar.phase : "";
  }
  function paintWalletIdentity(subject = window.AHPlayerIdentity?.currentRecord?.()) {
    const status = subject ? window.Support?.getWalletIdentity?.() : null;
    const wallet=$("[data-lh-wallet]",root), howl=$("[data-lh-howl]",root);
    if(!wallet||!howl)return;
    const states={checking:"Wallet · Checking",connected:"Wallet · Linked",disconnected:"Wallet · Not linked",unavailable:"Wallet · Unavailable"};
    const walletLabel=status?.freshness==="stale"?(status.status==="connected"?"Wallet · Last linked":"Wallet · Last not linked"):states[status?.status]||"Wallet · Checking";
    if(wallet.textContent!==walletLabel)wallet.textContent=walletLabel;
    wallet.dataset.freshness=status?.freshness||"pending";
    wallet.dataset.walletState=status?.status || "checking";
    if(status?.status==="connected") wallet.setAttribute("aria-label","Manage linked Solana wallet");
    else if(status?.status==="disconnected") wallet.setAttribute("aria-label","Connect Solana wallet");
    else wallet.setAttribute("aria-label","Open wallet settings");
    const signal=subject?.howlSignal || subject?.signal;
    const verified=!!status?.verifiedHowl;
    const active=signal?.active===true;
    const previous=status?.freshness==="stale"&&status?.lastVerifiedHowl===true;
    howl.hidden=!verified&&!previous&&!active;
    const howlLabel=verified?"HOWL verified":previous?"HOWL last verified":active?(signal.stripText||signal.title||"SIGNAL VERIFIED - HOWL"):"";
    if(howl.textContent!==howlLabel)howl.textContent=howlLabel;
  }
  let hubVisit = 0, recoverySerial = 0;
  async function refreshV4Rank(visit) {
    setText("#ahnPetArenaReason", "Companion duels");
    const session = window.__ahAlphaAccountSession;
    const tg = window.Telegram?.WebApp;
    const owner = tg?.initDataUnsafe?.user?.id;
    const post = window.apiPost || window.S?.apiPost;
    if (typeof post !== "function" || (!session && !tg?.initData)) return;
    try {
      const res = await post("/webapp/pet-arena/ranking", {});
      if (hubVisit !== visit || !isOpen() || session !== window.__ahAlphaAccountSession ||
          owner !== window.Telegram?.WebApp?.initDataUnsafe?.user?.id) return;
      const rank = res?.self;
      if (rank?.you === true && Number.isSafeInteger(rank.position) && rank.position > 0)
        setText("#ahnPetArenaReason", `Your rank #${rank.position}`);
    } catch (_) {} // Legacy backend, no eligibility or network error: no invented rank.
  }
  function paintV4Objective(story) {
    if (!v4() || !story) return;
    const list = $(".ahs-activity-list", story);
    if (!list || list.dataset.ah4Ready) return;
    list.dataset.ah4Ready = "1";
    const rows = Array.from(list.children);
    if (rows.length < 2) return;
    rows.slice(1).forEach(row => {row.hidden = !row.contains(document.activeElement);});
    let expanded = rows.some((row,index) => index > 0 && !row.hidden);
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "ah4-alternatives";
    list.id = "ah4AvailableActivities";
    toggle.setAttribute("aria-controls", list.id);
    const paint = () => {
      toggle.textContent = expanded ? "Hide other activities" : "Other activities";
      toggle.setAttribute("aria-expanded", String(expanded));
      rows.slice(1).forEach(row => {row.hidden = !expanded;});
    };
    toggle.addEventListener("click", () => {expanded = !expanded; paint();});
    list.after(toggle);
    paint();
  }
  // Read-only gateway, scoped to the canonical refreshed return projection.
  // The existing navigation owns all actual admission and resume behaviour.
  function paintHomeTacticalGateway() {
    const node = $("[data-lh-tactical-gateway]", root);
    if (!node) return;
    // Operational kill switch (default enabled). No stored preference or service.
    if (window.__AH_HOME_TACTICAL_GATEWAY_V1__ === false) {
      node.hidden = true; node.dataset.mode = "browse"; node.dataset.action = "tactical_ops"; return;
    }
    const story = window.StoryDelivery;
    const canonical = signalConfirmed && signalActor === actor() ? story?.hubAdaptiveContext?.() : null;
    const confirmed = canonical?.confirmed && !canonical.freshness;
    const resume = confirmed && canonical.kind === "resume" && canonical.destination === "tactical";
    const onboarding = confirmed && canonical.kind === "onboarding";
    node.hidden = !!onboarding; // preserve the player's actual first-session objective
    node.dataset.mode = resume ? "resume" : "browse";
    if (resume) node.removeAttribute("data-action"); else node.dataset.action = "tactical_ops";
    const title = node.querySelector("[data-lh-command-title]");
    const detail = node.querySelector("[data-lh-command-detail]");
    if(title) title.textContent = resume ? "Resume operation" : "Open War Table";
    if(detail) detail.textContent = resume ? canonical.detail :
      (confirmed ? (typeof story?.getHomeTacticalCue === "function" ? story.getHomeTacticalCue() : story?.getHubTacticalContext?.()) || "Tactical Ops · prepare your squad" : "Tactical Ops · prepare your squad");
  }
  function syncStoryPriority() {
    if (!root) return;
    const story = $("#hubStoryRoot", root);
    const hasStory = !!story && story.childElementCount > 0
      && String(story.textContent || "").trim().length > 0;
    root.classList.toggle("ahp-has-story", hasStory);
    paintV4Objective(story);
    paintHomeTacticalGateway();
    if (v4()) {
      const context = window.StoryDelivery?.getHubTacticalContext?.();
      setText("#ah4OpsContext", context || "Turn-based squad tactics");
    }
    paintV4Activity();
    if (signalConfirmed && v4()) paintConfirmedObjective();
  }
  function observeStory() {
    const story = $("#hubStoryRoot", root);
    if (!story || storyObserver || !window.MutationObserver) return;
    storyObserver = new MutationObserver(syncStoryPriority);
    storyObserver.observe(story, { childList: true, subtree: true, characterData: true });
    if (v4()) for (const selector of ["#hubGoalRoot", "#hubPursuitRoot"]) {
      const panel = $(selector, root);
      if (panel) storyObserver.observe(panel, { childList:true, subtree:true, attributes:true, attributeFilter:["hidden","data-confirmed-objective"] });
    }
    syncStoryPriority();
  }

  const COMMAND_ID = "hubCommandView";
  function drawer() { return root && $(`#${DRAWER_ID}`, root); }
  function command() { return root && $(`#${COMMAND_ID}`, root); }
  function isSystemsOpen() { return drawer()?.dataset.open === "1"; }
  function isCommandOpen() { return !!root && root.dataset.homeView !== "hero"; }
  let directoryOpener = null;
  function paintFooter() {
    const active = isCommandOpen();
    $$(".ahn-footer [data-go]", root).forEach(button => {
      const current = active && button.dataset.go === "hub";
      button.classList.toggle("is-current", current);
      if (current) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
  }
  function paintHomeView(view) {
    root.dataset.homeView = view;
    const hero = $("#ahnHubScroll",root), brief = $("#lhCommandIdentityAnchor",root);
    const homeAnchor = $("#lhHomeIdentityAnchor",root);
    const identity = $(".ah4-identity",root);
    const anchor = view === "hero" ? homeAnchor : brief;
    if (identity && anchor && anchor.nextElementSibling !== identity) anchor.after(identity);
    hero?.toggleAttribute("inert",view !== "hero");
    command()?.toggleAttribute("inert",view !== "hub");
    paintFooter();
  }
  function openCommand({opener = null} = {}) {
    if (!command()) return false;
    if (isSystemsOpen()) closeSystems({restoreFocus:false});
    if (isCommandOpen()) return true;
    paintHomeView("hub");
    command().scrollTop = 0;
    if (document.body.classList.contains("ah-home-active")) window.navOpen?.(COMMAND_ID,{
      isOpen:isCommandOpen, close:()=>closeCommand(), fallback:false
    });
    $("[data-hub-close-command]",root)?.focus({preventScroll:true});
    return true;
  }
  function closeCommand(opts) {
    if (!isCommandOpen()) return false;
    closeSystems({restoreFocus:false});
    paintHomeView("hero");
    if (window.AH_NAV?.stack?.includes(COMMAND_ID)) window.navClose?.(COMMAND_ID);
    if (opts?.restoreFocus !== false)
      $("[data-hub-nav=hub]",root)?.focus({preventScroll:true});
    return true;
  }
  function openSystems({ section = "systems", opener = null } = {}) {
    const panel = drawer();
    if (!panel) return false;
    if (section === "strengthen") {
      openCommand({opener});
      $("#ah4Strengthen",root)?.scrollIntoView({block:"start"});
      return true;
    }
    if (!isCommandOpen()) openCommand();
    const scroll = $(".ah-hub-systems-scroll", panel);
    const wasOpen = isSystemsOpen();
    if (!wasOpen) directoryOpener = opener || document.activeElement;
    panel.removeAttribute("inert");
    panel.dataset.open = "1";
    panel.setAttribute("aria-hidden", "false");
    root.classList.add("ahp-systems-open");
    $$("[data-hub-open-systems],[data-hub-open-pack]", root).forEach(el => el.setAttribute("aria-expanded", "true"));
    paintHomeView("systems");
    const target = section === "pack" ? $("[data-hub-pack-section] [data-hub-route]", panel)
      : $("[data-hub-close-systems]", panel);
    target?.focus({preventScroll:true});
    if (scroll) {
      if (!wasOpen) scroll.scrollTop = 0;
      const pack = $("[data-hub-pack-section]", panel);
      if (section === "pack" && pack) scroll.scrollTop = pack.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 8;
    }
    if (!wasOpen && document.body.classList.contains("ah-home-active")) window.navOpen?.(DRAWER_ID, {
      isOpen:isSystemsOpen, close:() => closeSystems(), fallback:false
    });
    return true;
  }
  function closeSystems(opts) {
    const panel = drawer();
    if (!panel || panel.dataset.open !== "1") return false;
    panel.setAttribute("inert", "");
    panel.dataset.open = "0";
    panel.setAttribute("aria-hidden", "true");
    root.classList.remove("ahp-systems-open");
    $$("[data-hub-open-systems],[data-hub-open-pack]", root).forEach(el => el.setAttribute("aria-expanded", "false"));
    paintHomeView("hub");
    if (opts?.restoreFocus !== false) (directoryOpener?.isConnected && directoryOpener.getClientRects().length ? directoryOpener : $(".ahn-directory-trigger",root))?.focus({preventScroll:true});
    else if (panel.contains(document.activeElement)) document.activeElement.blur();
    directoryOpener = null;
    if (window.AH_NAV?.stack?.includes(DRAWER_ID)) window.navClose?.(DRAWER_ID);
    return true;
  }

  function signalStatus(kind) {
    if (!root) return;
    const element = $("#ahnSignalLoading", root);
    const btn = root.querySelector("[data-hub-retry]");
    const escape = root.querySelector("[data-hub-signal-systems]");
    const failed = ["error","network","session","contract","unavailable","timeout"].includes(kind);
    if (!element) return;
    root.dataset.signalReady = kind === "ready" ? "1" : "0";
    element.dataset.state = kind;
    if (btn) btn.hidden = !failed;
    if (escape) escape.hidden = kind === "ready" || kind === "loading";
    const wave = element.querySelector(".ahn-loading-wave");
    if (wave) wave.hidden = kind !== "loading" && kind !== "slow";
    const message = element.querySelector("span:not(.ahn-loading-wave)");
    if (message) message.textContent = kind === "session" ? "Your session could not be verified. Reopen the game or retry."
      : kind === "contract" ? "Objective response was incomplete. You can still explore."
      : kind === "network" ? "Connection unavailable. You can still explore."
      : kind === "timeout" ? "Objective sync timed out. Retry or explore."
      : kind === "unavailable" || kind === "error"
      ? "Could not sync your current objective."
      : kind === "slow" ? "Taking longer than usual. You can still explore."
        : kind === "none" ? "No confirmed objective right now."
          : "Checking your next objective…";
    element.setAttribute("aria-hidden", kind === "ready" ? "true" : "false");
  }

  function paintConfirmedObjective() {
    const state = window.StoryDelivery?.hubObjectiveState?.();
    if (state === "unknown") return;
    const secondary = root.querySelector('#hubPursuitRoot:not([hidden]) button, #hubGoalRoot[data-confirmed-objective="1"] button.ahp-primary-action');
    const kind = state === "none" && !secondary ? "none" : "ready";
    if ($("#ahnSignalLoading", root)?.dataset.state !== kind) signalStatus(kind);
  }

  function syncCanonicalSignal() {
    if (!root) return Promise.resolve(false);
    const owner = actor();
    // The authenticated shell may open before deferred CTA/Campaign/Story
    // initialization. That is pending, not a network or session error.
    if (!window.__storyDeliveryInited || !owner || !window.__ahBootDefer?.ready) {
      paintHomeTacticalGateway();
      signalStatus("loading");
      return Promise.resolve(false);
    }
    if (signalActor !== owner || !owner) {
      signalActor = owner; signalConfirmed = false; signalInFlight = null;
      ++syncToken;
      window.StoryDelivery?.hubObjectiveState?.(); // Clear stale account DOM before showing a new objective.
      paintHomeTacticalGateway();
    }
    if (signalInFlight) return signalInFlight;
    const seq = ++syncToken;
    const warm = !!owner && signalConfirmed;
    if (!warm) signalStatus("loading");
    const status = $("#ah-hub-objective-freshness", root) || document.createElement("small");
    status.id = "ah-hub-objective-freshness";
    status.setAttribute("role", "status");
    const content = $(".ahn-signal-content", root);
    if (content && !status.parentNode) content.before(status);
    status.hidden = !warm;
    status.textContent = warm ? "Last confirmed · updating…" : "";
    const deadline = window.setTimeout(() => {
      if (!warm && seq === syncToken && actor() === owner && isOpen()) signalStatus("slow");
    }, SIGNAL_WAIT_MS);
    signalInFlight = Promise.resolve().then(() => window.StoryDelivery?.refreshReturn?.())
      .then(value => value === true, () => false)
      .then(success => {
        if (seq !== syncToken || actor() !== owner) return false;
        signalConfirmed = success || warm;
        if (!isOpen()) return success;
        status.hidden = success || !warm;
        status.textContent = success ? "" : "Last confirmed · refresh unavailable";
        if (!signalConfirmed || !v4()) signalStatus(signalConfirmed ? "ready" : (window.StoryDelivery?.hubObjectiveIssue?.() || "error"));
        syncStoryPriority();
        if(!adaptiveLoading) adaptiveLoading=import('./adaptive_world_signal.mjs?v=impact-v2-startup1-runtime1').then(module=>{adaptive=module.mountAdaptiveSignal(root);}).catch(()=>{adaptiveLoading=null;});
        adaptiveLoading?.then(()=>{void adaptive?.refresh?.();});
        return success;
      }).finally(() => {
        window.clearTimeout(deadline);
        if (seq === syncToken) signalInFlight = null;
      });
    return signalInFlight;
  }

  function focusNetwork() {
    if (!root) return;
    const scroll = $("#ahnHubScroll", root);
    if (scroll) scroll.scrollTop = 0;
  }

  function confirmedFaction() {
    const subject = window.AHPlayerIdentity?.currentRecord?.();
    if (subject && ["faction","faction_key","factionKey"].some(key => Object.hasOwn(subject,key)))
      return window.FactionIdentity?.get(subject.faction ?? subject.faction_key ?? subject.factionKey) || null;
    return window.Factions?.getMyFactionKey?.() || null;
  }
  function openExistingRoute(key) {
    // Existing open methods often return void on success. Do not report them
    // unavailable merely because they have no boolean return value.
    const home = window.HomeNav;
    let open = null;
    switch (key) {
      case "map": open = home?.openMap; break;
      case "inventory": open = home?.openInventory; break;
      case "factions": {
        const member=confirmedFaction();
        if(member && typeof window.FactionHQ?.open==="function"){
          void Promise.resolve(window.FactionHQ.open()).catch(err=>console.warn("[HubNetworkV2] Faction HQ failed",err));
          return true;
        }
        if(typeof window.Factions?.open==="function"){window.Factions.open({mode:"auto"});return true;}
        if(!member&&typeof window.FactionChamber?.open==="function"){window.FactionChamber.open();return true;}
        return false;
      }
      case "oracle":
      case "siege": {
        const visit = hubVisit, view = root.dataset.homeView;
        const loader = key === "oracle" ? window.ensureOracleLoaded : window.ensureSiegeLoaded;
        const canOpen = () => isOpen() && !root.inert && hubVisit === visit && root.dataset.homeView === view;
        void (async () => {
          await loader?.();
          if (!canOpen()) return;
          const owner = key === "oracle" ? window.Oracle : window.Siege;
          if (typeof owner?.open !== "function") throw new Error("Unavailable");
          owner.open();
        })().catch(() => {
          if (canOpen()) window.toast?.(`${key === "oracle" ? "Oracle" : "Siege"} could not be opened. Try again.`);
        });
        return true;
      }
      case "bloodmoon":
        void (async () => {
          await window.ensureBloodMoonLoaded?.();
          if (typeof window.BloodMoon?.open !== "function") throw new Error("Unavailable");
          await window.BloodMoon.open();
        })().catch(() => window.toast?.("Blood Moon Tower could not be opened."));
        return true;
      case "pack_comms": open = window.PackComms?.openFromLauncher; break;
      case "recovery": {
        const router = window.MapActivityRouter;
        if (typeof router?.openRecoveryFromHub !== "function") return false;
        const visit = hubVisit;
        if (root.dataset.recoveryOpening === "1") return true;
        const serial = ++recoverySerial;
        const canProceed = () => isOpen() && hubVisit === visit && recoverySerial === serial;
        root.dataset.recoveryOpening = "1";
        const unavailable = () => {
          if (canProceed()) {
            const message = "Lucky Wheel is unavailable right now. Try again.";
            if (typeof window.toast === "function") window.toast(message);
            else window.Telegram?.WebApp?.showAlert?.(message);
          }
        };
        void router.openRecoveryFromHub({
          canProceed,
          onNavigate: () => home?.closeAll?.(),
        }).then(opened => { if (!opened) unavailable(); }, unavailable)
          .finally(() => { if (serial === recoverySerial) delete root.dataset.recoveryOpening; });
        return true;
      }
      default: return false;
    }
    if (typeof open !== "function") return false;
    // Use the owning object for APIs that depend on 'this'.
    const owner = key === "map" || key === "inventory" ? home
      : key === "oracle" ? window.Oracle
      : key === "siege" ? window.Siege
      : key === "pack_comms" ? window.PackComms : window.Factions;
    const result = open.call(owner);
    return result !== false;
  }
  function routeClicked(event) {
    const route = event.target.closest("[data-hub-route]");
    if (!route || !root.contains(route)) return;
    event.preventDefault();
    event.stopPropagation();
    const key = route.dataset.hubRoute;
    // Do not invent destinations or rewrite game state.
    if (key !== "recovery") window.HomeNav?.closeAll?.();
    const opened = openExistingRoute(key);
    if (opened === false) console.warn("[HubNetworkV2] route unavailable", key);
  }

  function touchFeedback(event) {
    const node = event.target.closest(".ahn-node,.ahn-core,.ahn-directory-trigger,.ahn-footer-core,.ahn-footer-item");
    if (!node || !root?.contains(node) || isLite()) return;
    node.classList.remove("ahn-tapped");
    void node.offsetWidth;
    node.classList.add("ahn-tapped");
    window.clearTimeout(clickTimer);
    clickTimer = window.setTimeout(() => node.classList.remove("ahn-tapped"), 180);
    try { window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("light"); } catch (_) {}
  }

  // The legacy dock remains the existing owner of unread/discovery indicators.
  // Mirror its projection rather than create another count, service or poll.
  function wireDockBadges() {
    for (const key of ["hub","quests"]) {
      const source = document.querySelector(`#ahBottomNav [data-badge="${key}"]`);
      const target = root.querySelector(`[data-lh-dock-badge="${key}"]`);
      if (!source || !target) continue;
      const paint = () => {
        target.hidden = source.hidden;
        target.textContent = source.textContent;
        const description = source.getAttribute("aria-label") || "";
        if (description) target.setAttribute("aria-label",description);
        else target.removeAttribute("aria-label");
      };
      paint();
      if (window.MutationObserver) new MutationObserver(paint).observe(source,{
        attributes:true,attributeFilter:["hidden","aria-label"],childList:true,subtree:true,characterData:true
      });
    }
  }

  function wireControls() {
    if (!root || initialized) return;
    initialized = true;
    wireDockBadges();
    root.addEventListener("pointerdown", touchFeedback, {passive:true});
    root.addEventListener("click", (event) => {
      const gateway = event.target.closest("[data-lh-tactical-gateway]");
      if (gateway?.dataset.mode === "resume" && root.contains(gateway)) {
        event.preventDefault(); event.stopPropagation();
        if (gateway.disabled) return;
        const owner = actor();
        gateway.disabled = true;
        Promise.resolve(window.StoryDelivery?.openAdaptiveResume?.("tactical",
          () => actor() === owner && isOpen() && root.dataset.homeView === "hero" && !root.inert))
          .catch(() => false).finally(() => {
            gateway.disabled = false;
            if (isOpen()) void syncCanonicalSignal();
          });
        return;
      }
      const retry = event.target.closest("[data-hub-retry]");
      if (retry) { void syncCanonicalSignal(); return; }
      const opener = event.target.closest("[data-hub-open-systems]");
      if (opener && root.contains(opener)) {
        event.preventDefault();
        openSystems({section:"systems",opener});
        return;
      }
      if (event.target.closest("[data-hub-close-command]")) { if(isSystemsOpen()) closeSystems(); else closeCommand(); return; }
      const closer = event.target.closest("[data-hub-close-systems]");
      if (closer && root.contains(closer)) { closeSystems(); return; }
      const strengthen = event.target.closest("[data-hub-scroll-pack]");
      if (strengthen && root.contains(strengthen)) {
        openSystems({section:"strengthen",opener:strengthen});
        const section = $("#ah4Strengthen", root);
        section?.scrollIntoView({block:"start",behavior:"auto"});
        section?.focus({preventScroll:true});
        paintFooter("strengthen");
        return;
      }
      const pack = event.target.closest("[data-hub-open-pack]");
      if (pack && root.contains(pack)) { openSystems({section:"pack", opener:pack}); return; }
      if (event.target.closest('[data-hub-nav="hub"]')) {
        openCommand({opener:event.target.closest('[data-hub-nav="hub"]')});
        return;
      }
      routeClicked(event);
    });
    root.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && isCommandOpen()) {
        event.preventDefault();
        event.stopPropagation();
        if(isSystemsOpen()) closeSystems(); else closeCommand();
      }
    });
    window.addEventListener("ah:inventory-viewed", onInventoryViewed);
    window.addEventListener("ah:recovery-closed", () => { ++recoverySerial; delete root.dataset.recoveryOpening; });
    window.addEventListener("ah:wallet-identity-changed",()=>{if(isOpen())paintWalletIdentity();});
    window.addEventListener("ah:objective-runtime-ready",()=>{if(isOpen())void syncCanonicalSignal();});
    window.addEventListener("ah:session-state-changed", () => {
      if (!isOpen()) return;
      if (actor() !== signalActor) {
        const compact = $("[data-pack-legacy=compact]",root);
        if (compact) { compact.hidden=true; compact.replaceChildren(); }
        paintHomeTacticalGateway();
        void syncCanonicalSignal();
      }
      paintV4Header();
      paintV4Activity();
      void refreshInventoryAttention();
    });
    window.addEventListener("ah:hero-return", () => {
      if (!isOpen()) return;
      paintV4Header();
      paintV4Activity();
      if(window.__supportInited)void window.Support?.refreshIdentity?.();
      void syncCanonicalSignal();
    });
    window.addEventListener("online", () => {
      // Reconnection is a new connection event, not an automatic retry loop.
      if (isOpen() && !root.inert) {if(window.__supportInited)void window.Support?.refreshIdentity?.();void syncCanonicalSignal();}
    });
    window.addEventListener("ah:browser-guest-ready", () => {
      if (isOpen()) void syncCanonicalSignal();
    });
    if (v4()) {
      const hero = $("[data-lh-hero]",root);
      hero?.addEventListener("load",paintV4Header);
      hero?.addEventListener("error",paintV4Header);
      ["ah:profile-updated","ah:hub-progress-changed","ah:lunar-state-changed"].forEach(
        event => window.addEventListener(event, paintV4Header));
      window.addEventListener("ah:mailbox-attention-changed",paintV4Activity);
      if (window.MutationObserver) {
        const status = $("[data-pack-signal-status]",root);
        const notifications = $("[data-pack-signal]",root);
        const observer = new MutationObserver(paintV4Activity);
        [status,notifications].filter(Boolean).forEach(node => observer.observe(node,{attributes:true,attributeFilter:["hidden","data-confirmed-objective"]}));
      }
    }
    // Never store a fake node availability. Only the real destination decides.
  }

  function activate() {
    if (!init()) return false;
    const n=root.querySelector(".ahn-node--factions");
    if(n){
      const member=!!confirmedFaction();
      const label=n.querySelector(".ahn-node-label");
      const sub=n.querySelector(".ahn-node-sub");
      if(label)label.textContent=member?"Faction HQ":"Factions";
      if(sub)sub.textContent=member?"YOUR FACTION":"CHOOSE A FACTION";
    }
    if (v4()) {
      paintFooter("hub");
      paintV4Header();
      paintV4Activity();
      if(window.__supportInited) void window.Support?.refreshIdentity?.();
      void window.LunarWorld?.refresh?.();
      void refreshV4Rank(++hubVisit);
    }
    void refreshInventoryAttention();
    void syncCanonicalSignal();
    return true;
  }

  function init() {
    if (!cacheDom()) return false;
    root.classList.add("ah-hub-premium","ah-hub-network-v2");
    wireControls();
    observeStory();
    return true;
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true});
  else init();
  window.HubPremium = Object.freeze({
    init,activate,resetDeck,openCommand,closeCommand,isCommandOpen,openSystems,closeSystems,isSystemsOpen,setCard
  });
})();
