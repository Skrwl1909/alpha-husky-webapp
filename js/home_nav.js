// js/home_nav.js - BottomNav + Sheets router (integrates with window.navOpen/navClose/navCloseTop)
// - Quests uses your existing #quests-launcher (wired by quests.js)
// - Sheets (hubBack/charBack/shareBack) are compatible with Telegram BackButton stack
// - BackButton closes our sheets AND unlocks body scroll (patches navCloseTop)

(function () {
  if (window.__ahLegacyHomeNavBound) {
    return;
  }
  if (window.__ahHomeNavBound) {
    return;
  }
  window.__ahHomeNavBound = true;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const HUB_ICON_MAP = Object.freeze({
    shop: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783590700/alpha_ui/icons/hub-icons/shop.webp",
    support: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783590704/alpha_ui/icons/hub-icons/support.webp",
    faq: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783590699/alpha_ui/icons/hub-icons/faq.webp",
    adopt: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783590699/alpha_ui/icons/hub-icons/adopt.webp",
    arena: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783590699/alpha_ui/icons/hub-icons/arena.webp",
    referrals: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783590700/alpha_ui/icons/hub-icons/referrals.webp",
    howlboard: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783590699/alpha_ui/icons/hub-icons/howlboard.webp",
    profile: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783590700/alpha_ui/icons/hub-icons/profile.webp",
    mailbox: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783590700/alpha_ui/icons/hub-icons/mailbox.webp",
    whats_new: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783590704/alpha_ui/icons/hub-icons/whats_new.webp",
    add_home: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783590699/alpha_ui/icons/hub-icons/add_home.webp",
    share: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783590700/alpha_ui/icons/hub-icons/share.webp"
  });

  const HUB_ICON_ID_ALIASES = Object.freeze({
    whatsnew: "whats_new",
    add_to_home: "add_home"
  });

  function normalizeHubIconId(value) {
    const id = String(value || "").trim().toLowerCase();
    return HUB_ICON_ID_ALIASES[id] || id;
  }

  function renderHubIcon(tileId) {
    const src = HUB_ICON_MAP[normalizeHubIconId(tileId)];

    if (!src) {
      return '<span class="ah-hub-icon-fallback" aria-hidden="true">&bull;</span>';
    }

    return `
      <img
        class="ah-hub-icon-img"
        src="${src}"
        alt=""
        loading="lazy"
        decoding="async"
        aria-hidden="true"
      />
    `;
  }

  function hydrateHubIcons() {
    $$("#hubBack [data-action]").forEach((tile) => {
      const icon = Array.from(tile.children).find((child) => child.classList?.contains("ah-hub-tile-icon"));
      if (!icon) return;
      icon.innerHTML = renderHubIcon(tile.dataset.hubIcon || tile.dataset.action);
    });
  }

  const IS_OUR_SHEET = (id) => id === "hubBack" || id === "charBack" || id === "shareBack" || id === "supportBack" || id === "statsBack" || id === "settingsBack";

  function setBodyLock(on) {
    document.body.classList.toggle("ah-sheet-open", !!on);
    document.body.style.overflow = on ? "hidden" : "";
    document.body.style.touchAction = on ? "manipulation" : "";
  }

  function anyOurSheetOpen() {
    return ["hubBack", "charBack", "shareBack", "supportBack", "statsBack", "settingsBack"].some((id) => {
      if (id === "hubBack" && document.body.classList.contains("ah-home-active")) return false;
      const el = document.getElementById(id);
      return el && el.style.display !== "none" && el.dataset.open === "1";
    });
  }

  function navOpenId(id) {
    try { window.navOpen?.(id); } catch (_) {}
  }
  function navCloseId(id) {
    try { window.navClose?.(id); } catch (_) {}
  }

  function openBack(id) {
    const el = document.getElementById(id);
    if (!el) return;

    el.style.display = "flex";
    el.dataset.open = "1";
    if (id === "hubBack" && window.__ahBootDefer?.ready) {
      // The authenticated home is the base view, not a dismissible modal.
      document.body.classList.add("ah-home-active", "ah-hub-open");
      el.inert = !!window.AH_NAV?.stack?.some(id => id !== "hubBack" && id !== "hubCommandView" && id !== "hubSystemsDrawer");
      return;
    }
    setBodyLock(true);
    if (id === "hubBack") { document.body.style.touchAction = "manipulation"; document.body.classList.add("ah-hub-open"); }
    navOpenId(id);
  }

  function closeBack(id) {
    const el = document.getElementById(id);
    if (!el) return;

    if (id === "hubBack") {
      if (document.body.classList.contains("ah-home-active")) return;
      try { window.HubPremium?.closeSystems?.({ restoreFocus: false }); } catch (_) {}
    }

    if (id === "shareBack" && typeof window.ShareCard?.hide === "function" && el.style.display !== "none") {
      window.ShareCard.hide();
      delete el.dataset.open;
      if (!anyOurSheetOpen()) setBodyLock(false);
      return;
    }

    el.style.display = "none";
    if(id==="settingsBack") { const security=el.querySelector("[data-settings-security]"); if(security){security.hidden=true;security.replaceChildren();} }
    delete el.dataset.open;
    if(id==="hubBack")document.body.classList.remove("ah-hub-open");
    navCloseId(id);

    if (!anyOurSheetOpen()) setBodyLock(false);
  }

  function closeAllBacks() {
    ["hubBack", "charBack", "shareBack", "supportBack", "statsBack", "settingsBack"].forEach(closeBack);
    setBodyLock(false);
    if (!document.body.classList.contains("ah-home-active")) document.body.classList.remove("ah-hub-open");
  }

  function wireBackdropClose(id) {
    const back = document.getElementById(id);
    if (!back) return;
    back.addEventListener("click", (e) => {
      if (e.target === back) closeBack(id);
    });
  }

  function wireCloseButtons() {
    $$("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-close");
        if (id === "hubBack" && document.body.classList.contains("ah-home-active")) {
          if (window.HubPremium?.isSystemsOpen?.()) window.HubPremium.closeSystems();
          else openHome();
        } else if (id) closeBack(id);
      });
    });
  }

  // ---------- legacy click fallback (hidden old columns/buttons) ----------
  function clickLegacy(selector) {
    const el = $(selector);
    if (el) { el.click(); return true; }
    return false;
  }

  // ---------- open targets (prefer direct APIs if you have them) ----------
  function openMap() {
    if (typeof window.openMap === "function") return window.openMap();
    if (typeof window.Map?.open === "function") return window.Map.open();
    return clickLegacy(".btn.map") || clickLegacy("button.btn.map");
  }

  function openMissions() {
    if (typeof window.openMissions === "function") return window.openMissions();
    if (typeof window.Missions?.open === "function") return window.Missions.open();
    if (typeof window.ensureMissionsLoaded === "function") return window.ensureMissionsLoaded(window.apiPost || window.S?.apiPost,window.Telegram?.WebApp,false)
      .then(()=>window.Missions?.open?.()).catch(()=>window.toast?.("Missions could not open. Try again."));
    return clickLegacy(".btn.mission") || clickLegacy("button.btn.mission");
  }

  function openQuests() {
    if (typeof window.openQuests === "function") return window.openQuests();
    if (typeof window.Quests?.open === "function") return window.Quests.open();
    if (clickLegacy("#quests-launcher")) return true;
    const qb = document.getElementById("qBack");
    if (qb) { qb.style.display = "flex"; navOpenId("qBack"); return true; }
    return false;
  }

  function openInventory() {
    if (typeof window.openInventory === "function") return window.openInventory();
    if (typeof window.Inventory?.open === "function") return window.Inventory.open();
    return clickLegacy(".btn.inventory") || clickLegacy("button.btn.inventory");
  }

  async function openTacticalOps({ beforeOpen } = {}) {
    try {
      if (typeof window.ensureTacticalOpsLoaded === "function") {
        await window.ensureTacticalOpsLoaded(
          window.apiPost || window.S?.apiPost,
          window.Telegram?.WebApp,
          false
        );
      }
      if (typeof window.TacticalOps?.open === "function") {
        if (typeof beforeOpen === "function" && await beforeOpen() === false) return false;
        await window.TacticalOps.open();
        return true;
      }
    } catch (err) {
      console.warn("[HomeNav] Tactical Ops open failed", err);
    }
    try { window.Telegram?.WebApp?.showAlert?.("Tactical Ops is still loading. Try again in a moment."); } catch (_) {}
    return false;
  }

  let tacticalArenaOpening = false;
  async function openTacticalArena(opener) {
    if (tacticalArenaOpening) return;
    tacticalArenaOpening = true;
    let hubClosed = false;
    if (opener) opener.disabled = true;
    try {
      await window.ensureTacticalOpsLoaded?.(window.apiPost || window.S?.apiPost, window.Telegram?.WebApp, false);
      const stillAtHub = () => document.getElementById("hubBack")?.dataset.open === "1";
      if (!stillAtHub()) return;
      if (typeof window.TacticalOps?.openArenaFromHub !== "function") {
        closeBack("hubBack");
        if (!await openTacticalOps()) openHub();
        return;
      }
      const result = await window.TacticalOps.openArenaFromHub(stillAtHub,()=>{ closeBack("hubBack"); hubClosed=true; });
      if (result === "resume_operation") window.toast?.("Finish or exit your current Tactical Ops session first.");
      if (result === "unavailable") window.toast?.("Tactical Arena is unavailable right now. Try again from the War Table.");
    } catch (_) {
      if (hubClosed) openHub();
      window.toast?.("Tactical Arena could not open. Try again.");
    } finally {
      tacticalArenaOpening = false;
      if (opener) opener.disabled = false;
    }
  }

  function openArenaAlerts() {
    if (!window.PackSignal?.preferencesAvailable?.() || !window.HubPremium?.openSystems) return false;
    openHub();
    window.HubPremium.openSystems({section:"pack"});
    const section = document.querySelector("[data-pack-signal]");
    const detail = section?.querySelector("details");
    if (detail) detail.open = true;
    const focus = () => {
      if (section?.hidden || !window.HubPremium?.isSystemsOpen?.()) return;
      const summary=detail?.querySelector("summary");
      summary?.scrollIntoView({block:"nearest"});
      summary?.focus({preventScroll:true});
    };
    requestAnimationFrame(focus);
    if (section?.hidden) {
      const observer=new MutationObserver(()=>{if (!section.hidden) {observer.disconnect();focus();}});
      observer.observe(section,{attributes:true,attributeFilter:["hidden"]});
      setTimeout(()=>observer.disconnect(),4300);
    }
    return true;
  }

  function openForge() {
    try {
      if (typeof window.Forge?.open === "function") {
        void window.Forge.open({
          buildingId: "forgotten_tokens_vault_forge",
          name: "Forgotten Tokens’ Vault",
        });
        return true;
      }
      if (clickLegacy(".btn.forge") || clickLegacy("button.btn.forge")) return true;
    } catch (err) {
      console.warn("[HomeNav] Forge open failed", err);
    }
    try { window.Telegram?.WebApp?.showAlert?.("Forge is still loading. Try again in a moment."); } catch (_) {}
    return false;
  }

  async function openMoonLab() {
    try {
      if (typeof window.ensureFortressLoaded === "function") {
        await window.ensureFortressLoaded(window.apiPost || window.S?.apiPost, window.Telegram?.WebApp, false);
      }
      if (typeof window.Fortress?.open === "function") {
        window.Fortress.open();
        return true;
      }
    } catch (err) {
      console.warn("[HomeNav] MoonLab open failed", err);
    }
    try { window.Telegram?.WebApp?.showAlert?.("MoonLab is still loading. Try again in a moment."); } catch (_) {}
    return false;
  }

  let frontierHubScope, frontierHubReady = false, frontierHubRefresh = null;
  function openHost() {
    openBack("hubBack");
    const frontier = document.querySelector('#hubBack [data-action="relay_frontier"]');
    if (frontier) {
      const access = () => window.__ahAlphaAccountSession || window.Telegram?.WebApp?.initData || null;
      const scope = access(), post = window.S?.apiPost || window.apiPost;
      if (scope !== frontierHubScope || !scope) {
        frontierHubScope = scope; frontierHubReady = false; frontierHubRefresh = null;
      }
      frontier.hidden = !frontierHubReady;
      if (post && !frontierHubRefresh) {
        const job = Promise.resolve().then(() => post("/webapp/world-exploration/frontier/state",{}))
          .then(reply => {
            if (scope !== access() || frontierHubRefresh !== job) return;
            frontierHubReady = reply?.ok===true && (reply.data||reply).enabled===true;
            frontier.hidden = !frontierHubReady;
          }, () => {}).finally(() => { if (frontierHubRefresh === job) frontierHubRefresh = null; });
        frontierHubRefresh = job;
      }
    }
    try { window.HubPremium?.activate?.(); } catch (_) {}
    try { window.StoryDelivery?.refreshHub?.(); } catch (_) {}
    try { window.Stats?.refreshHubGoal?.(); } catch (_) {}
    try { window.ActivePursuit?.refreshHub?.("hub_open"); } catch (_) {}
    try { window.LivingWorld?.activate?.(); } catch (_) {}
  }
  function openHome() {
    openHost();
    window.HubPremium?.closeCommand?.({restoreFocus:false});
  }
  function openHub() {
    openHost();
    window.HubPremium?.openCommand?.();
  }
  function openCharSheet() { openBack("charBack"); }
  function openShareSheet() {
    closeBack("hubBack");
    if (typeof window.ShareCard?.open === "function") return window.ShareCard.open("hub");
    openBack("shareBack");
  }

  function syncBadgeMenuCopy() {
    const row = document.querySelector('#charBack [data-action="badges"]');
    if (!row) return;

    const title = row.querySelector(".ah-character-title");
    const sub = row.querySelector(".ah-character-sub");

    if (title) title.textContent = "Badges, Auras & Tags";
    if (sub) sub.textContent = "Manage prestige badges, titles, equipped auras and tags";
  }

  // ---------- Hub/Char actions ----------
  let arenaOpening = null;
  async function openHubArena(opener, petId) {
    if (arenaOpening) return;
    const opening = {};
    arenaOpening = opening;
    if (opener) opener.disabled = true;
    try {
      await window.ensureArenaLoaded?.();
      if (document.getElementById("hubBack")?.dataset.open !== "1") return;
      if (typeof window.Arena?.open !== "function") throw new Error("Arena unavailable");
      const fromDirectory = window.HubPremium?.isSystemsOpen?.();
      closeAllBacks();
      if (opener) opener.disabled = false;
      const opened = await window.Arena.open({ petId, returnLabel: "Hub", onReturn: () => {
        // Persistent Hub already remains behind this overlay. Do not reset its
        // directory or start another host refresh after the player closes Arena.
        if (!window.HomeNav?.returnToContext?.()) {
          openHub();
          if (fromDirectory) window.HubPremium?.openSystems?.({opener:document.querySelector(".ahn-directory-trigger")});
        }
        if (arenaOpening === opening) {
          arenaOpening = null;
          if (opener) opener.disabled = false;
        }
        if (opener?.getClientRects().length) opener.focus({preventScroll:true});
      }});
      if (opened === false && arenaOpening === opening && !window.HomeNav?.returnToContext?.()) openHub();
      return opened !== false;
    } catch (error) {
      console.warn("[HomeNav] Could not open Pet Arena", error);
      if (arenaOpening === opening) {
        if (document.getElementById("hubBack")?.dataset.open !== "1") openHub();
        window.toast?.("Pet Arena could not be opened. Try again.");
      }
    } finally {
      if (arenaOpening === opening) {
        arenaOpening = null;
        if (opener) opener.disabled = false;
      }
    }
  }

  function routeAction(action, opener) {
    const A = String(action || "").toLowerCase();

    if (A === "relay_frontier") {
      void window.WorldExploration?.openFrontier({opener,fromHub:true,suspend:()=>{
        closeBack("hubBack");
        return () => openHub();
      }});
      return;
    }
    if (A === "share") {
      openShareSheet();
      return;
    }
    if (A === "support") {
      closeBack("hubBack");
      if (typeof window.Support?.open === "function") window.Support.open({focusWallet:opener?.matches("[data-lh-wallet]")===true});
      else openBack("supportBack");
      return;
    }
    if (A === "settings") {
      closeAllBacks();
      openBack("settingsBack");
      const settings=document.getElementById("settingsBack");
      const security=settings?.querySelector("[data-settings-security]");
      if(security && window.AlphaBrowserGuestV1?.secureContext?.())
        window.AlphaBrowserGuestV1.mountSecurity(security);
      const alerts=settings?.querySelector("[data-settings-alerts]");
      if(alerts) alerts.hidden=window.PackSignal?.preferencesAvailable?.()!==true;
      return;
    }
    if (A === "stats") {
      closeBack("charBack");
      openBack("statsBack");
      try { window.Stats?.refresh?.(); } catch(_) {}
      return;
    }

    switch (A) {
      case "moonlab":
        openMoonLab();
        break;

      case "quests":
        openQuests();
        break;

      case "missions":
        openMissions();
        break;

      case "tactical_arena":
        void openTacticalArena(opener);
        return;

      case "tactical_ops":
        void openTacticalOps();
        break;

      case "forge":
        openForge();
        break;

      case "shop":
        if (typeof window.Shop?.open === "function") window.Shop.open();
        else clickLegacy(".btn.shop") || clickLegacy("button.btn.shop");
        break;

      case "adopt":
        if (typeof window.Adopt?.open === "function") window.Adopt.open();
        else clickLegacy(".btn.adopt") || clickLegacy("button.btn.adopt");
        break;

      case "arena":
        if (opener?.closest("#hubBack")) { void openHubArena(opener); return; }
        if (typeof window.Arena?.open === "function") window.Arena.open();
        else clickLegacy(".btn.arena") || clickLegacy("button.btn.arena");
        break;

      case "referrals":
        if (typeof window.ensureReferralsLoaded === "function") {
          window.ensureReferralsLoaded()
            .then(() => {
              if (typeof window.Referrals?.open === "function") window.Referrals.open();
              else clickLegacy(".btn.referral") || clickLegacy("button.btn.referral");
            })
            .catch(() => {
              clickLegacy(".btn.referral") || clickLegacy("button.btn.referral");
            });
        } else if (typeof window.Referrals?.open === "function") window.Referrals.open();
        else clickLegacy(".btn.referral") || clickLegacy("button.btn.referral");
        break;

      case "howlboard":
        if (typeof window.Howlboard?.open === "function") window.Howlboard.open();
        else clickLegacy(".btn.howlboard") || clickLegacy("button.btn.howlboard");
        break;

      case "arena_alerts":
        openArenaAlerts();
        return;

      case "mailbox":
        if (typeof window.Mailbox?.open === "function") window.Mailbox.open();
        else clickLegacy(".btn.mailbox") || clickLegacy("button.btn.mailbox");
        break;

      case "campaign":
        if (typeof window.Campaign?.open === "function") window.Campaign.open();
        else {
          const tg = window.Telegram?.WebApp;
          tg?.showAlert?.("Campaign signal is still syncing.");
        }
        break;

      case "faq":
        if (typeof window.openFaqModal === "function") window.openFaqModal();
        else clickLegacy(".btn.faq") || clickLegacy("button.btn.faq");
        break;

      case "profile":
      case "field_record":
        void window.FieldRecord?.openSelf?.();
        break;

      case "support":
        if (typeof window.Support?.open === "function") window.Support.open();
        else if (typeof window.openSupport === "function") window.openSupport();
        else if (clickLegacy(".btn.support") || clickLegacy("button.btn.support")) {}
        else {
          const tg = window.Telegram?.WebApp;
          tg?.showAlert?.("Support is loading...");
        }
        break;

      case "whatsnew":
        if (typeof window.WhatsNew?.open === "function") window.WhatsNew.open();
        else clickLegacy("#btnWhatsNew") || clickLegacy(".btn.whatsnew");
        break;

      case "feed":
        if (typeof window.Feed?.open === "function") window.Feed.open();
        else clickLegacy(".btn.feed") || clickLegacy("button.btn.feed");
        break;

      case "add_to_home":
        if (typeof window.promptInstallPWA === "function") window.promptInstallPWA();
        else if (typeof window.promptAddToHome === "function") window.promptAddToHome();
        else {
          const tg = window.Telegram?.WebApp;
          tg?.showAlert?.("Add to Home is not available on this device yet.");
        }
        break;

      // Character sheet actions
      case "character":
        closeAllBacks();
        openCharSheet();
        return;

      case "armory":
        closeAllBacks();
        openInventory();
        return;

      case "equipped":
        if (typeof window.Equipped?.open === "function") window.Equipped.open();
        else clickLegacy(".btn.equipped") || clickLegacy("button.btn.equipped");
        break;

      case "skins":
        if (typeof window.openSkinsModal === "function") void window.openSkinsModal();
        else if (typeof window.Skins?.open === "function") window.Skins.open();
        else clickLegacy(".btn.skins") || clickLegacy("button.btn.skins");
        break;

      case "frames":
        void window.openFramesModal?.();
        break;
      case "badges":
        void window.openBadgeWallModal?.();
        break;
      case "avatar":
        clickLegacy(".btn.avatar") || clickLegacy("button.btn.avatar");
        break;

      case "pets":
        if (typeof window.MyPets?.open === "function") window.MyPets.open();
        else clickLegacy(".btn.mypets") || clickLegacy("button.btn.mypets");
        break;

      default:
        break;
    }

    closeAllBacks();
  }

  // ---------- BottomNav routing ----------
  async function routeGo(go) {
    const G = String(go || "").toLowerCase();
    if (G !== "map" && document.getElementById("mapBack")?.style.display === "flex")
      await window.closeMapCanonical?.({source:"primary-navigation"});
    closeAllBacks();

    switch (G) {
      case "map": openMap(); break;
      case "missions": openMissions(); break;
      case "tactical_ops": void openTacticalOps(); break;
      case "quests": openQuests(); break;
      case "inventory": openInventory(); break;
      case "hub": openHub(); break;
      default: break;
    }
  }

  // ---------- Patch navCloseTop so BackButton unlocks body when closing our sheets ----------
  function patchNavCloseTop() {
    if (typeof window.navCloseTop !== "function") return;

    const orig = window.navCloseTop;
    window.navCloseTop = function (opts) {
      const meta = (opts && typeof opts === "object") ? opts : {};
      const source = meta.source || "back";
      const st = window.AH_NAV?.stack;
      const topId = st && st.length ? st[st.length - 1] : null;

      if (topId === "hubBack" && source !== "history" && window.HubPremium?.isSystemsOpen?.()) {
        window.HubPremium.closeSystems();
        return true;
      }

      if (topId && IS_OUR_SHEET(topId)) {
        if (window.AH_NAV) window.AH_NAV.popClosing = source === "history";
        closeBack(topId);
        if (window.AH_NAV) window.AH_NAV.popClosing = false;
        return true;
      }
      return orig(meta);
    };
  }

  function init() {
    syncBadgeMenuCopy();
    hydrateHubIcons();

    // backdrops
    wireBackdropClose("hubBack");
    wireBackdropClose("charBack");
    wireBackdropClose("shareBack");
    wireBackdropClose("supportBack");
    wireBackdropClose("statsBack");
    wireBackdropClose("settingsBack");
    document.getElementById("settingsBack")?.addEventListener("click", e=>{
      const btn=e.target.closest("[data-action]");
      if(!btn)return;
      closeBack("settingsBack");
      routeAction(btn.dataset.action,btn);
    });

    wireCloseButtons();
    patchNavCloseTop();

    // BottomNav
    const nav = document.getElementById("ahBottomNav");
    if (nav) {
      nav.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-go]");
        if (!btn) return;
        routeGo(btn.getAttribute("data-go"));
      });
    }

    // Hub actions
    const hub = document.getElementById("hubBack");
    hub?.addEventListener("click", (e) => {
      const dock = e.target.closest(".lh-primary [data-go]");
      if (dock) {
        // Map is handled by HubPremium's existing data-hub-route.
        if (!dock.hasAttribute("data-hub-route") && dock.dataset.go !== "hub") void routeGo(dock.dataset.go);
        return;
      }
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      routeAction(btn.getAttribute("data-action"), btn);
    });

    // Refresh the live command cards when gameplay reports a meaningful state change.
    window.addEventListener("ah:session-state-changed", () => {
      const hub = document.getElementById("hubBack");
      if (!hub || hub.dataset.open !== "1") return;
      try { window.StoryDelivery?.refreshHub?.("session_state_changed"); } catch (_) {}
      try { window.Stats?.refreshHubGoal?.(); } catch (_) {}
      try { window.LivingWorld?.refresh?.(); } catch (_) {}
    });

    // Char actions
    const ch = document.getElementById("charBack");
    ch?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      routeAction(btn.getAttribute("data-action"));
    });

    // Tap hero frame -> Character sheet
    const hero = document.getElementById("heroFrame");
    if (hero) {
      hero.style.cursor = "pointer";
      hero.addEventListener("click", () => openCharSheet());
    }
  }
  // real function
  function openCharSheet() {
    openBack("charBack");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  // optional helpers
  window.HomeNav = {
    openHub: () => openHub(),
    openHome: () => openHome(),
    activityHost: id => {
      if (!document.body.classList.contains("ah-home-active")) return null;
      const route=String(id||"");
      if (!["inventory","equipped-root","shopView"].includes(route)) return null;
      let host=document.getElementById("ahActivityHost-"+route);
      if(!host){host=document.createElement("div");host.id="ahActivityHost-"+route;host.className="ah-activity-host";host.dataset.ahActivityHost=route;document.body.appendChild(host);}
      return host;
    },
    closeActivityHost: id => {
      const host=document.getElementById("ahActivityHost-"+id);
      if(host){host.remove();return true;}
      return false;
    },
    returnToContext: () => {
      if (!document.body.classList.contains("ah-home-active")) return false;
      window.AlphaNav?.syncUi?.();
      return true;
    },
    openQuests: () => openQuests(),
    openMissions: () => openMissions(),
    openMap: () => openMap(),
    openInventory: () => openInventory(),
    openTacticalOps,
    openArenaAlerts,
    openPetArenaFromHub: petId => openHubArena(document.querySelector("#hubBack .ahn-node--arena"), petId),
    openForge: () => openForge(),
    openMoonLab: () => openMoonLab(),
    openSupport: () => routeAction("support"),
    openStats: () => routeAction("stats"),
    openBuild: () => {
      if (!document.getElementById("statsBack") || typeof window.Stats?.open !== "function") return false;
      closeAllBacks();
      openBack("statsBack");
      window.Stats.open({ tab: "build" });
      return true;
    },
    closeAll: () => closeAllBacks(),
    closeHomeForAccountChange: () => {
      window.HubPremium?.closeCommand?.({restoreFocus:false});
      if(document.getElementById("ahActivityHost-shopView")) window.Shop?._teardownView?.();
      if(document.getElementById("ahActivityHost-inventory")) window.Inventory?.closeItem?.();
      if(document.getElementById("ahActivityHost-equipped-root")) {window.Equipped?.closeInspect?.();window.Equipped?._restoreContainer?.();}
      document.querySelectorAll("[data-ah-activity-host]").forEach(el=>el.remove());
      document.body.classList.remove("ah-home-active");
      closeAllBacks();
    },
  };
})();
