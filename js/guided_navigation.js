(function (global) {
  "use strict";

  const KEY = "ah.ftue.guidedNavigation.v1";
  let saved = {}, target = null, notice = null, syncing = null, owner, storageKey, retryAfter = 0;
  function canonicalOwner() {
    const session = global.__ahAlphaAccountSession;
    const playerId = global.AHPlayerId?.currentId?.();
    if (playerId) return "player_" + playerId;
    if (session) return ""; // Never inherit Telegram/previous profile identity for a bearer session.
    const tg = global.Telegram?.WebApp;
    return tg?.initData && tg?.initDataUnsafe?.user?.id ? "telegram_" + tg.initDataUnsafe.user.id : "";
  }
  function useCurrentOwner() {
    const raw = String(canonicalOwner());
    const next = /^[A-Za-z0-9_-]{1,96}$/.test(raw) ? raw : "";
    if (next === owner) return;
    owner = next; retryAfter = 0;
    storageKey = next ? KEY + ":" + next : null;
    saved = {};
    if (!storageKey) return;
    try {
      saved = JSON.parse(global.localStorage.getItem(storageKey) || "{}");
      // The old key is device-wide and has no owner to safely migrate.
      // A server-confirmed completion still suppresses this hint for every device.
    } catch (_) {}
  }

  const POST_ROUTES = Object.freeze({
    character: Object.freeze({
      title: "FIND YOUR HUSKY",
      arrival: ["#charBack"],
      initial: "hero",
      message(step) {
        return step === "close_hub"
          ? "Your gear, skins, frames, badges, stats and pets live behind your Husky.\n\nCLOSE HUB, THEN TAP YOUR HUSKY"
          : "Your gear, skins, frames, badges, stats and pets live behind your Husky.\n\nTAP YOUR HUSKY";
      }
    }),
    forge: Object.freeze({
      title: "FIND WORKSMITH FORGE",
      arrival: ["#ahForgeBack"],
      initial: "map",
      message(step) {
        if (step === "open_activity") return "Map → Citadel → Worksmith Forge\n\nOPEN THE FORGE";
        if (step === "forge") return "Map → Citadel → Worksmith Forge\n\nSELECT WORKSMITH FORGE";
        if (step === "citadel") return "Map → Citadel → Worksmith Forge\n\nOPEN CITADEL";
        if (step === "sections") return "Map → Citadel → Worksmith Forge\n\nRETURN TO WORLD SECTIONS";
        if (step === "close_hub") return "The Forge is a place in the world, not a menu shortcut.\n\nCLOSE HUB, THEN OPEN MAP";
        return "The Forge is a place in the world, not a menu shortcut.\n\nOPEN MAP → CITADEL → WORKSMITH FORGE";
      }
    }),
    shop: Object.freeze({
      title: "FIND SHOP",
      arrival: [".ah-shop-wrap"],
      initial: "hub",
      message(step) {
        return step === "shop" ? "Useful supplies live in Hub.\n\nOPEN SHOP" : "Useful supplies live in Hub.\n\nOPEN HUB → ALL SYSTEMS → SHOP";
      }
    }),
    howlboard: Object.freeze({
      title: "FIND HOWLBOARD",
      arrival: ["#boardBack"],
      initial: "hub",
      message(step) {
        return step === "howlboard" ? "Pack rankings live in Hub.\n\nOPEN HOWLBOARD" : "Pack rankings live in Hub.\n\nOPEN HUB → ALL SYSTEMS → HOWLBOARD";
      }
    }),
    support: Object.freeze({
      title: "FIND SUPPORT",
      arrival: ["#supportBack"],
      initial: "hub",
      message(step) {
        return step === "support" ? "Project support and HOWL holder utilities live in Hub.\n\nOPEN SUPPORT" : "Project support and HOWL holder utilities live in Hub.\n\nOPEN HUB → ALL SYSTEMS → SUPPORT";
      }
    }),
    adopt: Object.freeze({
      title: "FIND ADOPT CENTER",
      arrival: [".adopt-backdrop"],
      initial: "hub",
      message(step) {
        return step === "adopt" ? "Companions can be found from Hub.\n\nOPEN ADOPT" : "Companions can be found from Hub.\n\nOPEN HUB → ALL SYSTEMS → ADOPT";
      }
    })
  });

  function persist() { if (storageKey) try { global.localStorage.setItem(storageKey, JSON.stringify(saved)); } catch (_) {} }
  function read(key) { try { return global.localStorage.getItem(key) || ""; } catch (_) { return ""; } }
  function inputs() { return global.StoryDelivery?.gatherInputs?.() || {}; }
  function firstSignal() { return inputs()?.firstSignal || inputs()?.tutorial?.first_signal || {}; }
  function routeScope(id) { return POST_ROUTES[id] ? "post" : (["bloodmoon", "tactical"].includes(id) ? "ftue" : ""); }

  function postFtueReady() {
    const current = inputs();
    try {
      if (global.FirstSessionSpine?.view?.(current)?.complete === true) return true;
    } catch (_) {}
    const fs = current?.firstSignal || current?.tutorial?.first_signal || {};
    const world = String(fs.world_discovery || fs.worldDiscovery || "").toLowerCase();
    if (fs?.eligible === false && current?.campaign?.eligible === false) return true;
    return fs?.state === "COMPLETED" && world === "done" && read("ah.sd.tacticalDiscovery.v1") === "consumed";
  }

  function terminal(id) {
    useCurrentOwner();
    if (routeScope(id) === "post") return false;
    if (["done", "dismissed"].includes(saved[id]?.status)) return true;
    if (id === "tactical") {
      try {
        return global.localStorage.getItem("ah.sd.tacticalDiscovery.v1") === "consumed"
          || global.localStorage.getItem("ah.sd.nextMoveDismissed.v1") === "tactical-first-attempt";
      } catch (_) {}
    }
    return false;
  }

  function legacyEligible(id) {
    const fs = firstSignal();
    if (!fs.eligible || fs.state !== "COMPLETED" || terminal(id)) return false;
    // Tactical training can graduate through the earlier playable bridge before
    // the player discovers the world. Its local receipt must not hide a still
    // pending server-owned Blood Moon handoff; acknowledgement still requires
    // the authenticated owner and the real destination (or explicit dismiss).
    if (id === "bloodmoon") return !!owner && fs.world_discovery === "pending" && fs.faction_selected === true;
    if (global.FirstSessionSpine?.view()?.complete) return false;
    const frame = global.StoryDelivery?.getState?.();
    return frame?.id === "S-TO-DISCOVERY" || frame?.nextMove?.key === "tactical-first-attempt";
  }

  function eligible(id) {
    const scope = routeScope(id);
    if (scope === "post") return postFtueReady();
    if (scope === "ftue") return legacyEligible(id);
    return false;
  }

  function notifyState() {
    try { global.DiscoveryGuide?.refresh?.(); } catch (_) {}
    try {
      if (typeof global.CustomEvent === "function" && global.dispatchEvent) {
        global.dispatchEvent(new global.CustomEvent("ah:guided-navigation-state", { detail: state() }));
      }
    } catch (_) {}
  }

  function deactivatePostRoutes(exceptId) {
    let changed = false;
    for (const id of Object.keys(POST_ROUTES)) {
      if (id !== exceptId && saved[id]?.status === "active") {
        saved[id] = { ...saved[id], status: "idle" };
        changed = true;
      }
    }
    if (changed) persist();
  }

  function start(id, options = {}) {
    useCurrentOwner();
    if (!eligible(id)) return false;
    const scope = routeScope(id);
    if (scope === "post") {
      deactivatePostRoutes(id);
      const route = POST_ROUTES[id];
      saved[id] = {
        ...saved[id],
        status: "active",
        step: route.initial,
        source: String(options.source || "post_ftue"),
        startedAt: Date.now()
      };
      persist();
      refresh();
      notifyState();
      return true;
    }
    if (!saved[id]) {
      saved[id] = { status: "active", step: id === "bloodmoon" ? "map" : "missions" };
      persist();
    }
    refresh();
    return true;
  }

  async function syncCompletion() {
    useCurrentOwner();
    const fs = firstSignal();
    const pendingOwner = owner, session = global.__ahAlphaAccountSession;
    if (!pendingOwner || Date.now() < retryAfter || syncing === pendingOwner || !terminal("bloodmoon") || fs.world_discovery !== "pending" || fs.faction_selected !== true) return;
    const api = global.S?.apiPost || global.apiPost;
    if (!api) return;
    syncing = pendingOwner; retryAfter = Date.now() + 5000;
    try {
      const result = await api("/webapp/tutorial/action", { action: "world_discovery_dismiss" });
      if (result?.ok && String(canonicalOwner()) === pendingOwner && session === global.__ahAlphaAccountSession) {
        await global.Onboarding?.refreshContinuity?.();
        if (String(canonicalOwner()) !== pendingOwner || session !== global.__ahAlphaAccountSession) return;
        global.StoryDelivery?.refreshHub?.("guided_navigation_complete");
        void global.CTA?.refresh?.();
        if (!saved.bloodmoon?.announced) {
          const dismissed = saved.bloodmoon?.status === "dismissed";
          saved.bloodmoon = { ...saved.bloodmoon, announced: true }; persist();
          global.AlphaToast?.show?.({
            type: "success",
            title: "WORLD OPEN",
            message: dismissed
              ? "Guidance ended. You know why the Pack exists. You've seen what this world became."
              : "You know why the Pack exists. You've seen what this world became.",
            meta: "From here, you choose where to move. What you do next becomes part of the record."
          });
        }
      }
    } catch (_) { /* Persisted completion is retried on the next user interaction/reload. */ }
    finally { if (syncing === pendingOwner) syncing = null; }
  }

  function finish(id, status = "done") {
    const scope = routeScope(id);
    if (!scope) return;
    if (scope === "ftue" && terminal(id)) return;
    saved[id] = { ...saved[id], status, step: "complete", reached: status === "done" ? true : saved[id]?.reached };
    persist();
    if (scope === "ftue") {
      if (id === "bloodmoon") void syncCompletion();
      else global.StoryDelivery?.consumeTacticalDiscovery?.();
    }
    paint(null);
    notifyState();
  }

  function dismiss(id) {
    const scope = routeScope(id);
    if (!scope) return;
    if (scope === "post") {
      if (saved[id]?.status === "active") {
        saved[id] = { ...saved[id], status: "dismissed" };
        persist();
        paint(null);
        notifyState();
      }
      return;
    }
    if (!eligible(id)) { paint(null); return; }
    if (saved[id]?.status === "active") finish(id, "dismissed");
  }

  function visible(el) {
    return !!(el && !el.hidden && el.getClientRects().length && global.getComputedStyle(el).visibility !== "hidden");
  }
  function find(selector) { return Array.from(document.querySelectorAll(selector)).find(visible) || null; }
  function findAny(selectors) {
    for (const selector of selectors || []) {
      const found = find(selector);
      if (found) return found;
    }
    return null;
  }

  function postStep(id) {
    const hub = find("#hubBack");
    const closeHub = find('#hubBack [data-close="hubBack"]');
    const bottomHub = find('#hubBack .lh-primary [data-go="hub"]') || find('#ahBottomNav [data-go="hub"]');
    const bottomMap = find('#ahBottomNav [data-go="map"]');

    if (id === "character") {
      if (document.body.classList.contains("ah-home-active")) {
        const character = find('#hubBack [data-action="character"]');
        if (character) return { step: "hero", target: character };
        return { step: "directory", target: find('#hubBack .lh-secondary [data-hub-open-systems]') };
      }
      if (hub && closeHub) return { step: "close_hub", target: closeHub };
      return { step: "hero", target: find("#heroFrame") };
    }

    if (["shop", "howlboard", "support", "adopt"].includes(id)) {
      const tile = hub ? find('#hubBack [data-action="' + id + '"]') : null;
      if (tile) return { step: id, target: tile };
      const directory = hub && (find("#hubBack .ahn-directory-trigger") || find("#hubBack .lh-secondary [data-hub-open-systems]"));
      if (directory) return { step: "directory", target: directory };
      return { step: "hub", target: bottomHub };
    }

    if (id === "forge") {
      let next = find('.map-v2-dock[data-map-v2-node-id="vault_forge"] .map-v2-primary-action');
      if (next) return { step: "open_activity", target: next };
      next = find('button[data-map-v2-node-id="vault_forge"]');
      if (next) return { step: "forge", target: next };
      next = find('[data-map-v2-section-id="citadel"] .map-v2-section-action') || find('[data-map-v2-section-id="citadel"]');
      if (next) return { step: "citadel", target: next };
      if (find("#mapBack")) {
        next = find(".map-v2-back");
        if (next) return { step: "sections", target: next };
      }
      if (document.body.classList.contains("ah-home-active")) return { step: "map", target: find('#hubBack .lh-primary [data-go="map"]') };
      if (hub && closeHub) return { step: "close_hub", target: closeHub };
      return { step: "map", target: bottomMap };
    }

    return { step: "", target: null };
  }

  function noticeText(id, step) {
    if (id === "bloodmoon") {
      if (step === "open_activity" || step === "tower") return "BLOOD MOON TOWER — TAP THE HIGHLIGHTED MARKER";
      if (step === "iron_march") return "ENTER IRON MARCH";
      if (step === "sections") return "RETURN TO WORLD → IRON MARCH";
      return "OPEN MAP → IRON MARCH → BLOOD MOON TOWER";
    }
    if (id === "tactical") return "FIND TACTICAL OPS";
    const route = POST_ROUTES[id];
    return route?.message?.(step) || route?.title || "FIND DESTINATION";
  }

  function paint(next, id, step) {
    if (target !== next) {
      target?.classList.remove("ah-guided-target");
      target = next;
      target?.classList.add("ah-guided-target");
    }
    if (!notice) return;
    notice.hidden = !next;
    if (next) {
      notice.dataset.destination = id || "";
      notice.dataset.step = step || "";
      notice.querySelector("span").textContent = noticeText(id, step);
      const go = notice.querySelector('[data-guide-go]');
      const close = notice.querySelector('[data-guide-dismiss]');
      go.hidden = id !== "tactical";
      go.onclick = id === "tactical" ? async () => {
        if (!eligible("tactical") || go.disabled) return;
        go.disabled = true;
        try {
          if (typeof global.ensureTacticalOpsLoaded === "function") {
            await global.ensureTacticalOpsLoaded();
          }
          if (typeof global.TacticalOps?.open !== "function") throw new Error("Tactical Ops unavailable");
          await global.TacticalOps.open();
          refresh();
        } catch (error) {
          console.warn("[GuidedNavigation] Tactical Ops direct entry failed", error);
          global.AlphaToast?.show?.({ type: "error", title: "TACTICAL OPS", message: "Could not open Tactical Ops. Try Missions." });
        } finally { go.disabled = false; }
      } : null;
      close.onclick = () => dismiss(id);
    } else {
      delete notice.dataset.destination;
      delete notice.dataset.step;
    }
  }

  function observePostArrivals() {
    let changed = false;
    for (const [id, route] of Object.entries(POST_ROUTES)) {
      if (!postFtueReady()) break;
      if (!findAny(route.arrival)) continue;
      if (!saved[id]?.reached) {
        saved[id] = { ...saved[id], reached: true, discoveredAt: Date.now() };
        changed = true;
      }
      if (saved[id]?.status === "active") {
        saved[id] = { ...saved[id], status: "done", step: "complete", reached: true };
        changed = true;
      }
    }
    if (changed) { persist(); notifyState(); }
    return changed;
  }

  function refresh() {
    useCurrentOwner();
    observePostArrivals();

    const fs = firstSignal();
    if (owner && fs.world_discovery === "pending" && terminal("bloodmoon")) void syncCompletion();
    // Never let a persisted later-stage target overlay a still-running first mission.
    if (fs.eligible && fs.state !== "COMPLETED") { paint(null); return; }
    if (fs.eligible && fs.state === "COMPLETED") {
      // Arrival is observed on the real destination, including alternate entry routes.
      for (const [id, selector] of [["bloodmoon", "#bloodMoonBack.show"], ["tactical", '#tacticalOpsRoot[data-open="1"]']]) {
        if (eligible(id) && find(selector)) {
          if (!saved[id]?.reached) {
            saved[id] = { ...saved[id], reached: true }; persist();
            global.FirstSessionSpine?.sync();
          }
          if (!terminal(id)) finish(id);
        }
      }
      if (fs.world_discovery === "done" && saved.bloodmoon?.status === "active") {
        saved.bloodmoon = { ...saved.bloodmoon, status: "done", step: "complete" }; persist();
      }
      for (const id of ["bloodmoon", "tactical"]) {
        if (eligible(id) && !saved[id]) {
          saved[id] = { status: "active", step: id === "bloodmoon" ? "map" : "missions" }; persist();
        }
      }
    }

    const legacyId = ["bloodmoon", "tactical"].find(id => saved[id]?.status === "active" && eligible(id));
    if (legacyId) {
      let step, next;
      if (legacyId === "bloodmoon") {
        next = find('.map-v2-dock[data-map-v2-node-id="blood_moon_tower"] .map-v2-primary-action'); step = "open_activity";
        if (!next) { next = find('button[data-map-v2-node-id="blood_moon_tower"]'); step = "tower"; }
        if (!next) { next = find('[data-map-v2-section-id="iron_march"] button') || find('[data-map-v2-section-id="iron_march"]'); step = "iron_march"; }
        if (!next && find("#mapBack")) { next = find(".map-v2-back"); step = "sections"; }
        if (!next) { next = find('#ahBottomNav [data-go="map"]'); step = "map"; }
      } else {
        next = find('#mTacticalAccess [data-act="open_tactical_ops"]'); step = "tactical_ops";
        if (!next) { next = find('#ahBottomNav [data-go="missions"]'); step = "missions"; }
      }
      if (next && saved[legacyId].step !== step) { saved[legacyId].step = step; persist(); }
      paint(next, legacyId, step);
      return;
    }

    if (!postFtueReady()) { paint(null); return; }
    const postId = Object.keys(POST_ROUTES).find(id => saved[id]?.status === "active");
    if (!postId) { paint(null); return; }
    const resolved = postStep(postId);
    if (resolved.target && saved[postId].step !== resolved.step) {
      saved[postId].step = resolved.step;
      persist();
    }
    paint(resolved.target, postId, resolved.step);
  }

  function reset() {
    saved = {};
    paint(null);
    if (storageKey) try { global.localStorage.removeItem(storageKey); } catch (_) {}
    notifyState();
  }

  function state() { useCurrentOwner(); return JSON.parse(JSON.stringify(saved)); }
  function reached(id) { useCurrentOwner(); return !!saved[id]?.reached; }
  function postRoutes() { return Object.keys(POST_ROUTES); }

  function init() {
    const style = document.createElement("style");
    style.textContent = '.ah-guided-target{outline:2px solid #9fd6ff!important;outline-offset:2px!important;box-shadow:0 0 0 4px rgba(159,214,255,.12)!important}#ahGuidedNavigation{position:fixed;top:max(12px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:2147483646;display:flex;align-items:flex-start;gap:10px;width:min(520px,90vw);padding:10px 12px;border:1px solid rgba(159,214,255,.22);border-radius:12px;background:#08121df2;color:#eef8ff;font:700 12px system-ui;pointer-events:none;box-shadow:0 14px 40px rgba(0,0,0,.35)}#ahGuidedNavigation[hidden]{display:none}#ahGuidedNavigation span{display:block;white-space:pre-line;line-height:1.42}#ahGuidedNavigation button{flex:0 0 auto;pointer-events:auto;min-height:44px;margin-left:auto;background:transparent;border:0;color:#bdd7e8;cursor:pointer}';
    style.textContent += '#ahGuidedNavigation button[data-guide-go]{border:1px solid rgba(159,214,255,.35);background:rgba(50,120,150,.24);border-radius:8px;padding:0 10px;color:#eefaff;font-weight:900}#ahGuidedNavigation button[data-guide-go][hidden]{display:none}#ahGuidedNavigation button[data-guide-dismiss]{font-size:22px;line-height:1;padding:0 4px;margin-left:0}#ahGuidedNavigation button:disabled{opacity:.55}';
    document.head.appendChild(style);
    notice = document.createElement("aside"); notice.id = "ahGuidedNavigation"; notice.hidden = true;
    notice.innerHTML = '<span role="status"></span><button type="button" data-guide-go hidden aria-label="Go to Tactical Ops">GO →</button><button type="button" data-guide-dismiss aria-label="Dismiss guidance">×</button>';
    document.body.appendChild(notice);
    let queued = false;
    new MutationObserver(records => {
      if (records.every(r => r.target === notice || notice.contains(r.target) || (r.type === "attributes" && r.attributeName === "class" && r.target === target))) return;
      if (!queued) { queued = true; global.requestAnimationFrame(() => { queued = false; refresh(); }); }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "class", "hidden", "data-open", "data-map-v2-surface"] });
    global.StoryDelivery?.subscribe?.(refresh);
    global.FirstSessionSpine?.subscribe?.(refresh);
    global.addEventListener("ah:profile-updated", refresh);
    document.addEventListener("click", () => { void syncCompletion(); });
    refresh(); void syncCompletion();
  }

  global.GuidedNavigation = {
    start, refresh, dismiss, reset, terminal, eligible, reached, postFtueReady, postRoutes, state
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})(window);
