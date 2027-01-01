/** P3-B.1: Hub entry + standalone lifecycle. P3-B DTO and rewards remain unchanged. */
(function (global) {
  "use strict";
  if (global.RewardGuide) return;
  const ID = "rewardGuideBack";
  const ENTRY = "[data-reward-guide-open]";
  const PATH = "/webapp/reward-catalog/state";
  const CAMPAIGN_REPLAY_PATH = "/webapp/tactical-foundation/campaign/replay/guide";
  const CAMPAIGN_REWARDS_PATH = "/webapp/tactical-foundation/campaign/ladder/state";
  const DEFENSE_CONTENT_PATH = "/webapp/tactical-foundation/squad-defense-authority/state";
  let dialog = null, host = null, active = null;

  // Never persist an owner response or pass a target UID. Use the same authenticated
  // API as the rest of the game, and discard results if the session changes.
  function identity() {
    const session = global.__ahAlphaAccountSession;
    const token = String(session?.sessionToken || session?.session_token || "");
    return token || String(global.Telegram?.WebApp?.initData ||
      global.Telegram?.WebApp?.initDataUnsafe?.user?.id || "");
  }
  function hubVisible(hub) {
    return !!hub?.isConnected && !hub.hidden && getComputedStyle(hub).display !== "none";
  }
  function isCurrent(s) {
    return active === s && !!dialog?.open && hubVisible(s.hub) && s.identity === identity();
  }
  function close({ restoreFocus = true } = {}) {
    const s = active;
    if (!s) return false;
    active = null; // invalidate loads and destination preparation first
    s.observer?.disconnect();
    s.dispose?.();
    host.replaceChildren();
    if (dialog.open) dialog.close();
    global.navClose?.(ID);
    if (restoreFocus && hubVisible(s.hub)) s.launch.focus({ preventScroll: true });
    return true;
  }
  function ensureDialog() {
    if (dialog?.isConnected) return dialog;
    dialog = document.createElement("dialog");
    dialog.id = ID;
    dialog.setAttribute("aria-labelledby", "rgShellTitle");
    dialog.innerHTML = '<header class="rg-shell-head">' +
      '<button type="button" class="rg-shell-control" data-rg-close aria-label="Back to Hub">‹</button>' +
      '<div><span class="rg-shell-label">Hub // Reward intelligence</span><h2 id="rgShellTitle">Reward Guide</h2></div>' +
      '<button type="button" class="rg-shell-control" data-rg-close aria-label="Close Reward Guide">×</button>' +
      '</header><div class="rg-shell-scroll"><div class="rg-shell-host"></div></div>';
    document.body.append(dialog);
    host = dialog.querySelector(".rg-shell-host");
    dialog.addEventListener("click", e => {
      if (e.target.closest("[data-rg-close]")) close();
    });
    dialog.addEventListener("cancel", e => { e.preventDefault(); close(); });
    // Protect against an external native dialog close. Never let a late close
    // event from a previous opening dispose a newer session.
    dialog.addEventListener("close", () => { if (!dialog.open) close(); });
    return dialog;
  }
  function renderStatus(message, retry = null) {
    const status = document.createElement("div");
    status.className = "rg-shell-status";
    status.setAttribute("role", "status");
    const text = document.createElement("span");
    text.textContent = message;
    status.append(text);
    if (retry) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = "Try again";
      b.addEventListener("click", retry, { once: true });
      status.append(b);
    }
    host.replaceChildren(status);
  }
  function api() {
    const fn = global.apiPost || global.S?.apiPost;
    if (typeof fn !== "function") throw Object.assign(new Error("Session unavailable"), { status: 401 });
    return fn;
  }
  async function read(s, path, body) {
    if (!isCurrent(s) || (path !== PATH && path !== CAMPAIGN_REWARDS_PATH && path !== CAMPAIGN_REPLAY_PATH && path !== DEFENSE_CONTENT_PATH) || !body || Object.keys(body).length)
      throw new Error("Inactive reward guide");
    const raw = await api()(path, {});
    if (!isCurrent(s)) {
      if (active === s) close({ restoreFocus: false });
      throw new Error("Inactive reward guide");
    }
    return raw;
  }
  function notify(message) {
    if (typeof global.AlphaToast?.show === "function")
      global.AlphaToast.show({ type: "error", title: "Reward Guide", message });
    else if (typeof global.Telegram?.WebApp?.showAlert === "function") global.Telegram.WebApp.showAlert(message);
    else global.alert(message);
  }
  async function resolveDestination(destination) {
    // Closed allowlist. Load only the owning modules and use canonical open methods.
    if (destination === "war-table" && typeof global.ensureTacticalOpsLoaded === "function")
      await global.ensureTacticalOpsLoaded(api(), global.Telegram?.WebApp, !!global.DBG);
    if (destination === "skins" && typeof global.ensureSkinsLoaded === "function")
      await global.ensureSkinsLoaded(api(), global.Telegram?.WebApp, !!global.DBG);
    if (destination === "moon-lab" && typeof global.ensureFortressLoaded === "function")
      await global.ensureFortressLoaded(api(), global.Telegram?.WebApp, !!global.DBG);
    if (destination === "adopt" && typeof global.ensureAdoptLoaded === "function")
      await global.ensureAdoptLoaded(api(), global.Telegram?.WebApp, !!global.DBG);
    if (destination === "my-pets" && typeof global.ensureMyPetsLoaded === "function")
      await global.ensureMyPetsLoaded(api(), global.Telegram?.WebApp, !!global.DBG);
    switch (destination) {
      case "adopt": return typeof global.Adopt?.open === "function" ? () => global.Adopt.open() : null;
      case "my-pets": return typeof global.MyPets?.open === "function" ? () => global.MyPets.open() : null;
      case "moon-lab": return typeof global.Fortress?.open === "function" ? () => global.Fortress.open() : null;
      case "war-table": return typeof global.TacticalOps?.open === "function" ? () => global.TacticalOps.open() : null;
      case "quests": return typeof global.Quests?.open === "function" ? () => global.Quests.open() : null;
      case "shop": return typeof global.Shop?.open === "function" ? () => global.Shop.open() : null;
      case "forge": return typeof global.Forge?.open === "function" ? () => global.Forge.open({ buildingId: "forgotten_tokens_vault_forge", name: "Forgotten Tokens’ Vault" }) : null;
      case "skins": return typeof global.Skins?.open === "function" ? () => global.Skins.open() : null;
      case "badges": return typeof global.openBadgeWallModal === "function" ? () => global.openBadgeWallModal() :
        (typeof global.Badges?.open === "function" ? () => global.Badges.open() : null);
      default: return null;
    }
  }
  async function navigate(s, destination) {
    if (!isCurrent(s) || s.navigating) return;
    s.navigating = true;
    try {
      const open = await resolveDestination(destination);
      if (!isCurrent(s)) return;
      if (!open || typeof global.HomeNav?.closeAll !== "function") throw new Error("Source screen unavailable");
      // Source screens retain their existing navigation semantics. Close the guide
      // and Hub only after the intended destination has been resolved.
      close({ restoreFocus: false });
      try {
        global.HomeNav.closeAll();
        if (await open() === false) throw new Error("Source refused to open");
      } catch (_) {
        notify("Could not open that reward source. Open it from the game menu to retry.");
      }
    } finally {
      s.navigating = false;
    }
  }
  async function mount(s) {
    if (!isCurrent(s)) return;
    renderStatus("Loading Reward Guide…");
    try {
      const { mountRewardGuide } = await import("/js/reward_guide_v1.js?v=campaign-replay-p2-loot-authority-v1-acquisition-pet-routes-v2-defense-content-v1-armory-wardrobe-v1");
      if (!isCurrent(s)) return;
      s.dispose = mountRewardGuide(host, {
        apiPost: (path, body) => read(s, path, body),
        onNavigate: destination => navigate(s, destination)
      });
    } catch (_) {
      if (isCurrent(s)) renderStatus("Reward Guide is temporarily unavailable.", () => { void mount(s); });
    }
  }
  function openFromHub(launch = document.querySelector(ENTRY)) {
    const hub = launch?.closest("#hubBack");
    if (!hubVisible(hub) || active) return false;
    ensureDialog();
    if (typeof dialog.showModal !== "function" || typeof global.navOpen !== "function") {
      notify("Reward Guide is unavailable in this client. Reopen the game to retry.");
      return false;
    }
    const s = { launch, hub, identity: identity(), dispose: null, navigating: false, observer: null };
    active = s;
    try {
      dialog.showModal(); // native top layer; underlying Hub cannot receive taps/Tab
      global.navOpen(ID, { close: () => close(), isOpen: () => !!dialog.open, fallback: false });
    } catch (_) {
      close();
      notify("Reward Guide could not open. Try again.");
      return false;
    }
    dialog.querySelector("[data-rg-close]").focus({ preventScroll: true });
    dialog.querySelector(".rg-shell-scroll").scrollTop = 0;
    s.observer = new MutationObserver(() => {
      if (active === s && (!hubVisible(hub) || !global.AH_NAV?.stack?.includes(ID))) close({ restoreFocus: false });
    });
    s.observer.observe(hub, { attributes: true, attributeFilter: ["style", "hidden", "class"] });
    if (hub.parentElement) s.observer.observe(hub.parentElement, { childList: true });
    s.observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    void mount(s);
    return true;
  }
  function syncIdentity() {
    if (active && active.identity !== identity()) close({ restoreFocus: false });
  }
  document.addEventListener("click", event => {
    const launch = event.target.closest?.(ENTRY);
    if (!launch) return;
    event.preventDefault();
    openFromHub(launch);
  });
  global.addEventListener("ah:session-state-changed", syncIdentity);
  global.addEventListener("storage", syncIdentity);
  global.addEventListener("pagehide", () => close({ restoreFocus: false }));
  document.addEventListener("visibilitychange", syncIdentity);
  // Create only the shell; the catalog module and its request remain lazy.
  ensureDialog();
  global.RewardGuide = Object.freeze({ openFromHub, close, isOpen: () => !!active && !!dialog?.open });
})(window);
