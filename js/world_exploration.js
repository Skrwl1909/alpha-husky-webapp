(function () {
  "use strict";

  const ROOT_ID = "worldExplorationOverlay";
  const PANEL_ID = "worldExplorationPanel";
  const CANONICAL_FRAGMENT_ID = "map_key_fragment";
  const FRAGMENT_ICON_PATH = "/images/ui/map_key_fragment.webp";
  const REGION_ASSET_PATH = "/images/map/exploration/map_region.webp";
  const LOCK_ASSET_PATH = "/images/map/exploration/lock_region.webp";
  // Keep this aligned with the map pan threshold: a sector tap must never win after map panning begins.
  const TAP_MOVE_PX = 10;
  const TAP_MAX_DURATION_MS = 700;
  const RELAY_STARTUP_TIMEOUT_MS = 8000;
  // RF02 loads a separate full scene on first entry. Keep a bounded rollback.
  const RF02_COLD_START_TIMEOUT_MS = 18000;
  const RELAY_ROOM_ROOT_ID = "alphaExplorationRoom";
  const runtimeRegistry = window.AlphaSectorRuntimeRegistry || (() => {
    const runtimes = new Map();
    return window.AlphaSectorRuntimeRegistry = Object.freeze({
      register: (sectorId, runtime) => { if (typeof sectorId === "string" && runtime && typeof runtime.open === "function") runtimes.set(sectorId, runtime); },
      has: sectorId => runtimes.has(String(sectorId || "")),
      get: sectorId => runtimes.get(String(sectorId || "")),
      open: (sectorId, options) => runtimes.get(String(sectorId || ""))?.open?.(options),
    });
  })();
  runtimeRegistry.register("relay_fringe_01", {
    load: async (stage) => {
      const ensure = window.ensureExplorationRoomLoaded || window.AHBootLoaders?.ensureExplorationRoomLoaded;
      if (typeof ensure !== "function") throw new Error("Sector room loader is unavailable.");
      await ensure(apiPost(), window.Telegram?.WebApp || window.tg, window.DBG, stage);
    },
    open: options => window.AlphaExplorationRoom?.open?.(options),
    close: options => window.AlphaExplorationRoom?.close?.(options),
    isOpen: () => window.AlphaExplorationRoom?.isOpen?.(),
  });
  runtimeRegistry.register("relay_fringe_02", {
    load: async (stage) => {
      const ensure = window.ensureRelayFringe02RoomLoaded || window.AHBootLoaders?.ensureRelayFringe02RoomLoaded;
      if (typeof ensure !== "function") throw new Error("Sector room loader is unavailable.");
      await ensure(apiPost(), window.Telegram?.WebApp || window.tg, window.DBG, stage);
    },
    open: options => window.AlphaRelayFringe02Room?.open?.(options),
    close: options => window.AlphaRelayFringe02Room?.close?.(options),
    isOpen: () => window.AlphaRelayFringe02Room?.isOpen?.(),
  });
  const state = {
    initialized: false,
    valid: false,
    projection: null,
    serverOffsetMs: 0,
    selectedSectorId: null,
    refreshing: null,
    requestBusy: false,
    pendingLabel: "",
    relayStartupStage: "",
    requestIds: Object.create(null),
    lastMessage: "",
    renderGeneration: 0,
    overlayFingerprint: "",
    actionGeneration: 0,
    refreshGeneration: 0,
    mapActive: false,
    timerId: null,
    timerRefreshPending: false,
    mapObserver: null,
    keyHandler: null,
    visibilityHandler: null,
    lastSectorTap: { sectorId: "", until: 0 },
    threatTierBySector: Object.create(null),
    surfaceHost: null,
  };
  const snapshotSubscribers = new Set();

  function byId(id) { return document.getElementById(id); }
  function apiPost() { return window.S?.apiPost || window.apiPost || window.AH?.apiPost || null; }
  function mapStage() { return byId("mapStage"); }
  function inputNow() { return typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now(); }
  function mapIsOpen() {
    const mapBack = byId("mapBack");
    return !!mapBack && (mapBack.style.display === "flex" || getComputedStyle(mapBack).display !== "none");
  }
  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function asObject(value) { return value && typeof value === "object" && !Array.isArray(value) ? value : null; }
  function number(value) { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : null; }
  function plural(value, noun) { return `${value} ${noun}${value === 1 ? "" : "s"}`; }
  function cloneReadonlySnapshotValue(value, seen = new WeakMap()) {
    if (value == null || typeof value !== "object") return value;
    if (seen.has(value)) return seen.get(value);
    const copy = Array.isArray(value) ? [] : {};
    seen.set(value, copy);
    for (const key of Object.keys(value)) copy[key] = cloneReadonlySnapshotValue(value[key], seen);
    return Object.freeze(copy);
  }
  function accountScope() {
    return window.__ahAlphaAccountSession?.sessionToken || window.__ahAlphaAccountSession?.session_token ||
      window.Telegram?.WebApp?.initDataUnsafe?.user?.id || window.Telegram?.WebApp?.initData || null;
  }
  function getSnapshot() {
    if (state.projectionAccount !== accountScope() || !state.valid || !state.projection) return null;
    return cloneReadonlySnapshotValue({ ...state.projection, valid: true });
  }
  function notifySnapshotSubscribers(reason) {
    if (!snapshotSubscribers.size) return;
    const snapshot = getSnapshot();
    if (!snapshot) return;
    const event = Object.freeze({ reason: String(reason || "update"), snapshot });
    for (const listener of Array.from(snapshotSubscribers)) {
      try { listener(event); } catch (error) { console.warn("[WorldExploration] snapshot subscriber failed", error); }
    }
  }
  function subscribe(listener, options = {}) {
    if (typeof listener !== "function") return () => {};
    snapshotSubscribers.add(listener);
    if (options?.emitCurrent) {
      const snapshot = getSnapshot();
      if (snapshot) {
        try { listener(Object.freeze({ reason: "current", snapshot })); } catch (error) { console.warn("[WorldExploration] snapshot subscriber failed", error); }
      }
    }
    let active = true;
    return () => {
      if (!active) return false;
      active = false;
      return snapshotSubscribers.delete(listener);
    };
  }
  function hasSurfaceHost() { return !!state.surfaceHost?.container; }
  function isV2MapActive() { return !!byId("mapBack")?.classList?.contains("is-map-v2-active"); }
  function hideLegacyPresentation() {
    const overlay = byId(ROOT_ID);
    if (overlay) overlay.hidden = true;
    const panel = byId(PANEL_ID);
    if (panel) {
      panel.hidden = true;
      panel.setAttribute("aria-hidden", "true");
    }
    pathModule()?.setMapVisible?.(false);
  }
  function makeRequestId(kind, id) {
    const key = `${kind}:${id}`;
    if (!state.requestIds[key]) {
      const random = (window.crypto?.getRandomValues ? Array.from(window.crypto.getRandomValues(new Uint32Array(1)))[0].toString(36) : Math.random().toString(36).slice(2));
      state.requestIds[key] = `we_${kind}_${Date.now()}_${random}`.slice(0, 128);
    }
    return state.requestIds[key];
  }
  function clearRequestId(kind, id) { delete state.requestIds[`${kind}:${id}`]; }

  function relayStartupError(stage, error) {
    const failure = error instanceof Error ? error : new Error(String(error || stage));
    failure.relayStage = stage;
    return failure;
  }

  function relayRuntimeFacts() {
    const mount = byId(RELAY_ROOM_ROOT_ID);
    const canvasParent = byId("alphaExplorationRoomCanvas");
    const rect = (canvasParent || mount)?.getBoundingClientRect?.();
    let expanded = null;
    try { expanded = window.Telegram?.WebApp?.isExpanded; } catch (_) {}
    return {
      phaser: typeof window.Phaser,
      roomApi: typeof window.AlphaExplorationRoom,
      mountExists: !!mount,
      mountWidth: Math.round(rect?.width || 0),
      mountHeight: Math.round(rect?.height || 0),
      canvasCount: document.querySelectorAll("#" + RELAY_ROOM_ROOT_ID + " canvas").length,
      visibility: document.visibilityState,
      telegramExpanded: expanded,
    };
  }

  function ensureRelayStartupMount() {
    let root = byId(RELAY_ROOM_ROOT_ID);
    if (!root) {
      root = document.createElement("section");
      root.id = RELAY_ROOM_ROOT_ID;
      root.style.cssText = "position:fixed;inset:0;z-index:12060;display:grid;min-width:1px;min-height:1px;background:#071019;color:#9cb2c3;pointer-events:auto";
      root.innerHTML = '<div style="display:grid;place-items:center;min-width:0;min-height:0;font:800 12px/1.4 system-ui,sans-serif;letter-spacing:.12em;text-align:center;text-transform:uppercase">ENTERING SIGNAL APPROACH...</div>';
      document.body.appendChild(root);
    }
    root.style.display = "grid";
    root.style.pointerEvents = "auto";
    return root;
  }

  function suspendRelayMapPresentation() {
    const panel = byId(PANEL_ID);
    if (!panel) return;
    panel.hidden = true;
    panel.setAttribute("aria-hidden", "true");
    try { panel.inert = true; } catch (_) {}
  }

  function restoreRelayMapPresentation() {
    const panel = byId(PANEL_ID);
    if (!panel) return;
    panel.hidden = false;
    panel.setAttribute("aria-hidden", "false");
    try { panel.inert = false; } catch (_) {}
  }

  function suspendActivePresentation() {
    const map = byId("mapBack");
    const wasInert = !!map?.inert;
    const host = hasSurfaceHost() ? state.surfaceHost : null;
    const panelWasOpen = byId(PANEL_ID)?.hidden === false;
    if (map) {
      map.classList.add("is-action-sector-suspended");
      map.inert = true;
    }
    if (host) host.container.hidden = true;
    else suspendRelayMapPresentation();

    let restored = false;
    return () => {
      if (restored) return;
      restored = true;
      if (map) {
        map.classList.remove("is-action-sector-suspended");
        map.inert = wasInert;
      }
      if (host && state.surfaceHost === host) {
        host.container.hidden = false;
        renderSurface();
      } else if (!host && panelWasOpen && mapIsOpen()) restoreRelayMapPresentation();
    };
  }

  function waitForRelayLayout() {
    return new Promise((resolve) => {
      let frames = 0;
      const next = () => {
        frames += 1;
        if (frames >= 2 || typeof window.requestAnimationFrame !== "function") return resolve();
        window.requestAnimationFrame(next);
      };
      if (typeof window.requestAnimationFrame !== "function") return resolve();
      window.requestAnimationFrame(next);
    });
  }

  function worldBounds(raw) {
    const bounds = asObject(raw?.worldBounds);
    const width = number(bounds?.width);
    const height = number(bounds?.height);
    if (!(width > 0 && height > 0)) return null;
    return { width, height };
  }

  function validProjection(raw) {
    const payload = asObject(raw?.state) || asObject(raw?.data?.state) || asObject(raw?.data) || asObject(raw);
    const bounds = worldBounds(payload);
    const sectorCatalog = Array.isArray(payload?.sectorCatalog) ? payload.sectorCatalog : null;
    const serverNow = number(payload?.serverNow);
    if (!payload || payload.ok === false || !bounds || !sectorCatalog || !(serverNow > 0)) return null;
    const sectors = sectorCatalog.filter((sector) => {
      const geometry = asObject(sector?.geometry);
      const values = ["x", "y", "width", "height"].map((key) => number(geometry?.[key]));
      return !!String(sector?.id || "").trim() && values.every((value) => value != null) && values[2] > 0 && values[3] > 0
        && values[0] >= 0 && values[1] >= 0 && values[0] + values[2] <= bounds.width && values[1] + values[3] <= bounds.height;
    });
    if (!sectors.length) return null;
    return { ...payload, worldBounds: bounds, sectorCatalog: sectors };
  }

  function formatSectorName(sector) {
    const supplied = String(sector?.name || "").trim();
    if (supplied) return supplied;
    return String(sector?.id || "Unknown sector").replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
  }
  function formatDuration(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    if (hours) return `${hours}h${minutes ? ` ${minutes}m` : ""}`;
    return `${minutes}m`;
  }
  function formatRemaining(seconds) {
    const total = Math.max(0, Math.ceil(Number(seconds) || 0));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    return hours ? `${hours}h ${String(minutes).padStart(2, "0")}m` : `${minutes}m ${String(secs).padStart(2, "0")}s`;
  }
  function sectorFor(id) { return state.projectionAccount === accountScope() ? state.projection?.sectorCatalog?.find((sector) => String(sector.id) === String(id)) || null : null; }
  function sectorFromProjection(projection, id) {
    return projection?.sectorCatalog?.find?.((sector) => String(sector?.id || "") === String(id || "")) || null;
  }
  function pathModule() { return window.WorldExplorationPath || null; }
  function pathVersion(sector) { return Math.max(0, Number(sector?.pathOfProof?.version) || 0); }
  function activeScanFor(sector) {
    const active = asObject(state.projection?.activeScan);
    return active && String(active.sector_id || active.sectorId || "") === String(sector?.id || "") ? active : null;
  }
  function remainingFor(sector) {
    const scan = activeScanFor(sector);
    const endsAt = number(scan?.ends_at ?? scan?.endsAt);
    if (!(endsAt > 0)) return Math.max(0, Number(state.projection?.secondsRemaining) || 0);
    return Math.max(0, Math.ceil((endsAt * 1000 - (Date.now() + state.serverOffsetMs)) / 1000));
  }
  function humanReason(reason) {
    const known = {
      sector_locked: "Prerequisite route not unlocked.",
      prerequisite_sector_not_completed: "Complete Relay Fringe 01 first.",
      missing_relay7_credits: "Relay-7 credits required.",
    };
    if (known[reason]) return known[reason];
    const text = String(reason || "").replace(/_/g, " ").trim();
    return text ? text.replace(/^./, (letter) => letter.toUpperCase()) : "Requirements are not met.";
  }

  function ensureOverlay() {
    const stage = mapStage();
    if (!stage) return null;
    let overlay = byId(ROOT_ID);
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = ROOT_ID;
      overlay.className = "world-exploration-overlay";
      overlay.setAttribute("aria-label", "World exploration sectors");
      const pins = byId("pins");
      stage.insertBefore(overlay, pins || null);
    } else if (overlay.parentElement !== stage) {
      const pins = byId("pins");
      stage.insertBefore(overlay, pins || null);
    }
    return overlay;
  }

  function ensurePanel() {
    let panel = byId(PANEL_ID);
    if (panel || !document.body) return panel;
    panel = document.createElement("div");
    panel.id = PANEL_ID;
    panel.className = "world-exploration-panel-shell";
    panel.hidden = true;
    panel.innerHTML = '<div class="world-exploration-backdrop" data-we-close="1"></div><section class="world-exploration-panel" role="dialog" aria-modal="true" aria-labelledby="worldExplorationTitle"><button class="world-exploration-close" type="button" data-we-close="1" aria-label="Close sector details">&times;</button><div id="worldExplorationPanelContent"></div></section>';
    panel.addEventListener("click", (event) => handlePresentationClick(event, byId("worldExplorationPanelContent")));
    document.body.appendChild(panel);
    return panel;
  }

  function sectorVisualHtml(sector) {
    const status = String(sector?.status || "locked");
    const phase = String(sector?.pathOfProof?.phase || "");
    const pathCopy = {
      LOCKED: ["Unknown signal", "Locked"],
      ELIGIBLE: ["Signal detected", "Trace ready"],
      SCOUT_SELECTION: ["Path of Proof", "Select scout"],
      TRACE_CHOICE: ["Path of Proof", "Scout assigned"],
      ENCOUNTER_READY: ["Path of Proof", "Route traced"],
      ENCOUNTER_ACTIVE: ["Hostile contact", "Survive"],
      ANCHOR_CHOICE: ["Dead Relay", "Anchor ready"],
      UNLOCKED: ["Route proven", "Pack network"],
    }[phase];
    const copy = pathCopy || {
      locked: ["Unknown signal", "Locked"],
      available: ["Scan available", "Ready"],
      scanning: ["Signal scan", "Scanning"],
      claimable: ["Signal claim", "Claimable"],
      unlocked: ["Sector clear", "Unlocked"],
    }[status] || [formatSectorName(sector), status.toUpperCase()];
    const echoes = [1, 2, 3].map((index) => (
      `<span class="world-exploration-sector-echo world-exploration-sector-echo--${index}" aria-hidden="true"><span class="world-exploration-sector-echo-core"></span><span class="world-exploration-sector-interference"></span></span>`
    )).join("");
    return `<span class="world-exploration-sector-visual" aria-hidden="true"><img class="world-exploration-region-asset" src="${REGION_ASSET_PATH}" alt="" draggable="false" decoding="async" aria-hidden="true"><span class="world-exploration-sector-shade"></span>${echoes}<img class="world-exploration-lock-asset" src="${LOCK_ASSET_PATH}" alt="" draggable="false" decoding="async" aria-hidden="true"></span><span class="world-exploration-sector-label"><strong>${escapeHtml(formatSectorName(sector))}</strong><em>${escapeHtml(`${copy[0]} · ${copy[1]}`)}</em></span>`;
  }

  function canonicalSectorState(sector) {
    const phase = String(sector?.pathOfProof?.phase || "").toUpperCase();
    if (phase === "LOCKED") return "LOCKED";
    if (phase === "ELIGIBLE") return "SIGNAL DETECTED";
    if (["SCOUT_SELECTION", "TRACE_CHOICE", "ENCOUNTER_READY", "ENCOUNTER_ACTIVE", "ANCHOR_CHOICE"].includes(phase)) return "PATH ACTIVE";
    if (phase === "UNLOCKED") return "ROUTE PROVEN";
    return ({ locked: "LOCKED", available: "SIGNAL DETECTED", scanning: "PATH ACTIVE", claimable: "PATH ACTIVE", unlocked: "ROUTE PROVEN" })[String(sector?.status || "").toLowerCase()] || "LOCKED";
  }

  function sectorMarkerHtml(sector) {
    const canonicalState = canonicalSectorState(sector);
    const requirement = Math.max(0, Number(asObject(sector?.itemRequirements)?.[CANONICAL_FRAGMENT_ID]) || 0);
    const balance = Math.max(0, Number(state.projection?.currentFragmentBalance) || 0);
    const progress = canonicalState === "LOCKED" && requirement ? `<small>${escapeHtml(`${balance} / ${requirement} FRAGMENTS`)}</small>` : "";
    return `<span class="world-exploration-sector-marker-icon" aria-hidden="true"><img src="${LOCK_ASSET_PATH}" alt="" draggable="false" decoding="async"></span><span class="world-exploration-sector-marker-copy"><strong>${escapeHtml(formatSectorName(sector))}</strong><em>${escapeHtml(canonicalState)}</em>${progress}</span>`;
  }

  function bindSectorMarkerInput(marker, sectorId) {
    let tap = null;
    const clearTap = () => { tap = null; };
    marker.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
      tap = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, startedAt: inputNow(), moved: false, panned: false, cancelled: false };
    });
    marker.addEventListener("pointermove", (event) => {
      if (!tap || tap.pointerId !== event.pointerId) return;
      tap.moved ||= Math.hypot(event.clientX - tap.startX, event.clientY - tap.startY) >= TAP_MOVE_PX;
      // The parent map uses this same threshold before it captures a pan, so a drag is disqualified first.
      tap.panned ||= tap.moved || !!mapStage()?.classList?.contains("is-panning");
    });
    marker.addEventListener("pointerup", (event) => {
      if (!tap || tap.pointerId !== event.pointerId) return;
      const completed = tap;
      clearTap();
      if (completed.cancelled || completed.moved || completed.panned || inputNow() - completed.startedAt > TAP_MAX_DURATION_MS) return;
      state.lastSectorTap = { sectorId, until: inputNow() + 700 };
      openSector(sectorId);
    });
    marker.addEventListener("pointercancel", clearTap);
    marker.addEventListener("lostpointercapture", clearTap);
    marker.addEventListener("click", (event) => {
      if (state.lastSectorTap.sectorId === sectorId && state.lastSectorTap.until > inputNow()) {
        event.preventDefault();
        return;
      }
      openSector(sectorId);
    });
  }

  function renderOverlay({ previousProjection = null, animate = false } = {}) {
    const overlay = ensureOverlay();
    if (!overlay) return;
    state.renderGeneration += 1;
    if (!state.valid || !state.projection) {
      state.overlayFingerprint = "";
      overlay.replaceChildren();
      overlay.hidden = true;
      pathModule()?.destroyRoute?.();
      syncDeadRelayMarker();
      syncLockedSectorNodePresentation();
      syncNetworkBridge();
      return;
    }
    overlay.hidden = false;
    const bounds = state.projection.worldBounds;
    const fingerprint = JSON.stringify({
      currentFragmentBalance: state.projection.currentFragmentBalance,
      relay7LifetimeCredits: state.projection.relay7LifetimeCredits,
      sectorCatalog: state.projection.sectorCatalog,
    });
    if (state.overlayFingerprint !== fingerprint || !overlay.querySelector(".world-exploration-sector")) {
      state.overlayFingerprint = fingerprint;
      overlay.replaceChildren();
      state.projection.sectorCatalog.forEach((sector) => {
        if (!sector.visible) return;
        const geometry = sector.geometry;
        const sectorShell = document.createElement("div");
        sectorShell.className = "world-exploration-sector";
        sectorShell.dataset.sectorId = sector.id;
        sectorShell.dataset.status = String(sector.status || "locked");
        sectorShell.style.left = `${(geometry.x / bounds.width) * 100}%`;
        sectorShell.style.top = `${(geometry.y / bounds.height) * 100}%`;
        sectorShell.style.width = `${(geometry.width / bounds.width) * 100}%`;
        sectorShell.style.height = `${(geometry.height / bounds.height) * 100}%`;
        sectorShell.innerHTML = sectorVisualHtml(sector);
        const marker = document.createElement("button");
        marker.type = "button";
        marker.className = "world-exploration-sector-marker";
        marker.dataset.sectorId = sector.id;
        marker.dataset.markerState = canonicalSectorState(sector).toLowerCase().replace(/\s+/g, "-");
        marker.setAttribute("aria-label", `Open ${formatSectorName(sector)}: ${canonicalSectorState(sector)}`);
        marker.innerHTML = sectorMarkerHtml(sector);
        bindSectorMarkerInput(marker, sector.id);
        sectorShell.appendChild(marker);
        overlay.appendChild(sectorShell);
      });
    }
    const panelOpen = !byId(PANEL_ID)?.hidden;
    const selected = panelOpen ? sectorFor(state.selectedSectorId) : null;
    const routeSector = selected || state.projection.sectorCatalog.find((sector) => {
      const path = sector?.pathOfProof;
      return pathModule()?.isPathSector?.(sector) && path?.pathId && !["LOCKED", "ELIGIBLE"].includes(String(path.phase || ""));
    });
    if (routeSector && pathModule()?.isPathSector?.(routeSector) && routeSector?.pathOfProof?.pathId) {
      pathModule().renderRoute({
        host: overlay,
        sector: routeSector,
        previousSector: sectorFromProjection(previousProjection, routeSector.id),
        projection: state.projection,
        animate,
      });
    } else {
      pathModule()?.destroyRoute?.();
    }
    syncDeadRelayMarker();
    syncLockedSectorNodePresentation();
    syncNetworkBridge();
  }

  function requirementsHtml(sector) {
    const itemRequirements = asObject(sector?.itemRequirements) || {};
    const requirement = Number(itemRequirements[CANONICAL_FRAGMENT_ID] || 0);
    const fragmentBalance = Math.max(0, Number(state.projection?.currentFragmentBalance) || 0);
    const creditsNeeded = Math.max(0, Number(asObject(sector?.progressionCreditRequirements)?.relay7) || 0);
    const credits = Math.max(0, Number(state.projection?.relay7LifetimeCredits) || 0);
    const rows = [];
    if (requirement) {
      const recovery = asObject(state.projection?.fragmentRecovery);
      const name = String(recovery?.itemId || "") === CANONICAL_FRAGMENT_ID
        ? String(recovery?.itemName || "Map Key Fragments")
        : "Map Key Fragments";
      rows.push(`<li><img src="${FRAGMENT_ICON_PATH}" alt="" onerror="this.hidden=true"><span>${escapeHtml(name)}</span><b>${fragmentBalance} / ${requirement}</b></li>`);
    }
    if (creditsNeeded) rows.push(`<li><span>Relay-7 credits</span><b>${credits} / ${creditsNeeded}</b></li>`);
    if (sector?.prerequisiteSectorId) rows.push(`<li><span>Prerequisite</span><b>${escapeHtml(formatSectorName({ id: sector.prerequisiteSectorId }))}</b></li>`);
    return rows.length ? `<ul class="world-exploration-requirements">${rows.join("")}</ul>` : '<p class="world-exploration-no-requirements">No item requirements.</p>';
  }

  function fragmentRecoveryHtml(sector) {
    const required = Math.max(0, Number(asObject(sector?.itemRequirements)?.[CANONICAL_FRAGMENT_ID]) || 0);
    if (!required) return "";
    const recovery = asObject(state.projection?.fragmentRecovery);
    if (String(recovery?.itemId || "") !== CANONICAL_FRAGMENT_ID) return "";
    const sources = Array.isArray(recovery.sources) ? recovery.sources.filter(asObject) : [];
    const source = sources.find((entry) => String(entry.id || "") === "standard_missions") || sources[0];
    if (!source) {
      return `<section class="world-exploration-recovery"><h3>HOW TO RECOVER</h3><p>${escapeHtml(String(recovery.fallbackMessage || "No active recovery source is currently available."))}</p></section>`;
    }
    const cta = asObject(source.cta);
    const sourceOrder = ["standard_missions", "chain_abandoned_wallets_expedition", "chain_broken_contracts_expedition"];
    const ordered = sourceOrder.map((id) => sources.find((entry) => String(entry.id || "") === id)).filter(Boolean);
    const sourceList = ordered.length ? ordered : sources;
    const button = cta?.target && cta?.label
      ? `<button class="world-exploration-action world-exploration-recovery-action" type="button" data-we-recovery-source="${escapeHtml(String(source.id || ""))}" data-we-recovery-target="${escapeHtml(String(cta.target))}" data-we-recovery-building-id="${escapeHtml(String(cta.buildingId || ""))}">${escapeHtml(String(cta.label))}</button>`
      : "";
    return `<section class="world-exploration-recovery"><h3>MAP KEY FRAGMENTS</h3><p class="world-exploration-recovery-balance">${escapeHtml(`${Math.max(0, Number(state.projection?.currentFragmentBalance) || 0)} / ${required}`)}</p><p>Recovered through:</p><ul>${sourceList.map((entry) => `<li>${escapeHtml(String(entry.title || "Recovery route"))}</li>`).join("")}</ul>${button}</section>`;
  }

  async function openFragmentRecovery(button) {
    const target = String(button?.dataset?.weRecoveryTarget || "");
    const buildingId = String(button?.dataset?.weRecoveryBuildingId || "");
    try {
      if (target === "chain_building") {
        const open = window.openMapKeyFragmentRecovery;
        if (typeof open !== "function") throw new Error("Recovery expeditions are unavailable.");
        closePanel();
        await Promise.resolve(open({ buildingId }));
        return;
      }
      if (target !== "missions") return;
      closePanel();
      const mapBack = byId("mapBack");
      if (mapBack && getComputedStyle(mapBack).display !== "none") {
        if (typeof window.closeMapCanonical === "function") {
          await window.closeMapCanonical({ source: "world-exploration-missions" });
        } else {
          mapBack.style.display = "none";
          try { window.navClose?.("mapBack"); } catch (_) {}
          await new Promise((resolve) => window.requestAnimationFrame ? window.requestAnimationFrame(resolve) : window.setTimeout(resolve, 0));
        }
      }
      const ensure = window.ensureMissionsLoaded;
      if (typeof ensure === "function") await ensure(apiPost(), window.Telegram?.WebApp || window.tg, !!window.DBG);
      if (typeof window.Missions?.open === "function") {
        window.Missions.open();
        return;
      }
      if (typeof window.openMissions === "function") {
        window.openMissions();
        return;
      }
      throw new Error("Missions are unavailable.");
    } catch (error) {
      state.lastMessage = "Missions could not be opened. Please try again.";
      try { window.toast?.(state.lastMessage); } catch (_) {}
      if (hasSurfaceHost() || !byId(PANEL_ID)?.hidden) renderCurrentPresentation();
    }
  }

  function panelActionHtml(sector) {
    if (state.requestBusy) return '<button class="world-exploration-action" type="button" disabled>Processing…</button>';
    const status = String(sector?.status || "locked");
    const activeScan = activeScanFor(sector);
    const remaining = remainingFor(sector);
    if (status === "available" && sector?.canStartScan) return '<button class="world-exploration-action" type="button" data-we-action="start">Start scan</button>';
    if (status === "scanning" || (activeScan && remaining > 0)) return `<button class="world-exploration-action" type="button" disabled>Scanning · ${escapeHtml(formatRemaining(remaining))}</button>`;
    if (status === "claimable" && state.projection?.canClaimScan && activeScan) return '<button class="world-exploration-action is-claim" type="button" data-we-action="claim">Claim sector</button>';
    if (canEnterSector(sector?.id)) return relayEntryActionHtml(sector);
    if (status === "unlocked" && sector?.actionRunPlayable && !runtimeRegistry.has(sector?.id)) return '<div class="world-exploration-complete">SECTOR ROUTE PROVEN<br>Gameplay sector not yet available</div>';
    if (status === "unlocked") return '<div class="world-exploration-complete">Sector unlocked</div>';
    const reason = (sector?.blockingReasons || [])[0] || "Requirements are not met.";
    return `<button class="world-exploration-action" type="button" disabled>${escapeHtml(humanReason(reason))}</button>`;
  }

  function relayEntryActionHtml(sector) {
    const completed = sector?.runProgress?.completed === true;
    const progress = completed ? `<div class="world-exploration-complete">CLEARED<br>Best: ${escapeHtml(formatDuration(sector?.runProgress?.bestDuration || 0))}<br>Clears: ${escapeHtml(sector?.runProgress?.clearCount || 1)}</div>` : "";
    const developerPreview = hasRelayFringeDeveloperPreview(sector);
    const publicPlaytest = hasRelayFringePublicPlaytest(sector);
    const entryLabel = developerPreview ? "ENTER SECTOR · DEV PREVIEW" : publicPlaytest ? "ENTER SECTOR · PUBLIC PLAYTEST" : completed ? "RUN AGAIN" : "ENTER SECTOR";
    const notice = publicPlaytest ? '<p class="world-exploration-confirmation">TEMPORARY PLAYTEST — MAP KEY FRAGMENTS ARE NOT SPENT. TEST RUN REWARDS AND PROGRESSION ARE NOT SAVED.</p>' : "";
    return `${progress}${notice}${threatSelectorHtml(sector)}<button class="world-exploration-action is-claim" type="button" data-we-action="enter">${entryLabel}</button>`;
  }

  function selectedThreatTier(sectorId) {
    return window.AlphaSectorCombatConfig?.normalizeThreatTier?.(state.threatTierBySector[String(sectorId || "")])?.id || "standard";
  }

  function threatSelectorHtml(sector) {
    const api = window.AlphaSectorCombatConfig;
    if (!api?.THREAT_TIERS) return "";
    const profile = api.normalizeCombatProfile?.(state.projection?.combatProfile);
    const recommended = api.recommendThreatTier?.(profile, [58])?.id || "standard";
    const selected = selectedThreatTier(sector?.id);
    const options = Object.values(api.THREAT_TIERS).map(tier => {
      const active = tier.id === selected, recommendation = tier.id === recommended ? " <small>RECOMMENDED</small>" : "";
      return `<button type="button" data-we-threat-tier="${escapeHtml(tier.id)}" data-we-sector-id="${escapeHtml(sector.id)}" aria-pressed="${active}" style="min-height:34px;border:1px solid ${active ? "rgba(101,232,255,.9)" : "rgba(151,188,207,.32)"};border-radius:7px;background:${active ? "#174755" : "#101a25"};color:#e5fdff;font:800 10px system-ui;letter-spacing:.05em">${escapeHtml(tier.label)}${recommendation}</button>`;
    }).join("");
    return `<section aria-label="Threat level" style="margin:14px 0"><strong style="display:block;margin-bottom:7px;font-size:11px;letter-spacing:.08em">THREAT LEVEL</strong><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px">${options}</div><p style="margin:7px 0 0;color:#8aa3b2;font-size:11px">Selection is fixed when the run begins. STANDARD keeps progression payoff.</p></section>`;
  }

  function surfaceStateLabel(sector) {
    const status = String(sector?.status || "locked").toUpperCase();
    const phase = String(sector?.pathOfProof?.phase || "").toUpperCase();
    return phase ? `${status} · PATH OF PROOF: ${phase}` : status;
  }

  function surfaceRequirementsSummary(sector) {
    const rows = [];
    const duration = Number(sector?.scanDurationSeconds);
    if (duration > 0) rows.push(`Scan ${formatDuration(duration)}`);
    const requirement = Math.max(0, Number(asObject(sector?.itemRequirements)?.[CANONICAL_FRAGMENT_ID]) || 0);
    if (requirement) rows.push(`${Math.max(0, Number(state.projection?.currentFragmentBalance) || 0)} / ${requirement} fragments`);
    const credits = Math.max(0, Number(asObject(sector?.progressionCreditRequirements)?.relay7) || 0);
    if (credits) rows.push(`${Math.max(0, Number(state.projection?.relay7LifetimeCredits) || 0)} / ${credits} Relay-7 credits`);
    if (sector?.prerequisiteSectorId) rows.push(`Requires ${formatSectorName({ id: sector.prerequisiteSectorId })}`);
    if (String(sector?.status || "") === "scanning") rows.push(`${formatRemaining(remainingFor(sector))} remaining`);
    if (sector?.runProgress?.completed === true) rows.push(`Cleared · ${Math.max(1, Number(sector.runProgress.clearCount) || 1)} clears`);
    if (sector?.relayFringeDevPreview === true) rows.push("Developer preview");
    if (sector?.relayFringePublicPlaytest === true) rows.push("Public playtest");
    const reason = Array.isArray(sector?.blockingReasons) ? sector.blockingReasons[0] : "";
    if (reason) rows.push(humanReason(reason));
    return rows.length ? rows.join(" · ") : "No additional requirements supplied.";
  }

  function surfaceDetailMarkup(sector) {
    const path = pathModule();
    if (path?.isPathSector?.(sector)) {
      const markup = path.renderPanel({
        sector,
        projection: state.projection,
        busy: state.requestBusy,
        busyLabel: state.pendingLabel,
        message: state.lastMessage,
        requirementsHtml,
        fragmentRecoveryHtml,
      }).replace('id="worldExplorationTitle"', 'id="worldExplorationSurfaceTitle"');
      return canEnterSector(sector.id) ? `${markup}<div class="world-exploration-panel-body">${relayEntryActionHtml(sector)}</div>` : markup;
    }
    const status = String(sector.status || "locked");
    const description = typeof sector.description === "string" && sector.description.trim()
      ? sector.description.trim()
      : "No sector description is supplied by the current backend catalog.";
    const duration = formatDuration(sector.scanDurationSeconds);
    const scanning = status === "scanning" ? `<p class="world-exploration-timer">${escapeHtml(formatRemaining(remainingFor(sector)))} remaining</p>` : "";
    return `<header class="world-exploration-panel-head"><span>WORLD EXPLORATION</span><h2 id="worldExplorationSurfaceTitle">${escapeHtml(formatSectorName(sector))}</h2><p class="world-exploration-status" data-status="${escapeHtml(status)}">${escapeHtml(status.toUpperCase())}</p></header><div class="world-exploration-panel-body"><p class="world-exploration-description">${escapeHtml(description)}</p><dl class="world-exploration-details"><div><dt>Scan duration</dt><dd>${escapeHtml(duration)}</dd></div><div><dt>Current status</dt><dd>${escapeHtml(status)}</dd></div></dl>${scanning}<h3>Requirements</h3>${requirementsHtml(sector)}<p class="world-exploration-confirmation">Starting a scan spends its listed fragments. That cost is not refunded.</p>${panelActionHtml(sector)}<p class="world-exploration-message" aria-live="polite">${escapeHtml(state.lastMessage)}</p></div>`;
  }

  function renderSurface(snapshot = getSnapshot()) {
    const host = state.surfaceHost;
    if (!host?.container || host.container.hidden) return;
    const container = host.container;
    if (!snapshot) {
      container.innerHTML = `<section class="world-exploration-v2-surface"><h3>World Exploration</h3><p class="world-exploration-v2-empty" role="status">${host.loading ? "Checking available sectors…" : "World Exploration is unavailable."}</p>${host.loading ? "" : '<button class="world-exploration-v2-open" type="button" data-we-surface-retry>Try again</button>'}</section>`;
      return;
    }
    const selected = host.view === "detail" ? sectorFor(state.selectedSectorId) : null;
    if (selected) {
      container.innerHTML = `<section class="world-exploration-v2-surface world-exploration-v2-detail"><button class="world-exploration-v2-back" type="button" data-we-surface-back="1">All sectors</button><div id="worldExplorationSurfaceContent">${surfaceDetailMarkup(selected)}</div></section>`;
      const content = byId("worldExplorationSurfaceContent");
      const path = pathModule();
      if (path?.isPathSector?.(selected)) {
        void path.afterPanelRender({ sector: selected, projection: state.projection, panel: content, panelOpen: true });
      } else {
        path?.destroyTacticalStage?.("surface_detail");
      }
      return;
    }
    const visibleSectors = snapshot.sectorCatalog.filter((sector) => sector.visible !== false);
    const sectors = visibleSectors.map((sector) => {
      const description = typeof sector?.description === "string" && sector.description.trim() ? sector.description.trim() : "No sector description supplied.";
      return `<article class="world-exploration-v2-sector" data-sector-id="${escapeHtml(sector.id)}"><div><p class="world-exploration-v2-state">${escapeHtml(surfaceStateLabel(sector))}</p><h4>${escapeHtml(formatSectorName(sector))}</h4><p>${escapeHtml(description)}</p><p class="world-exploration-v2-meta">${escapeHtml(surfaceRequirementsSummary(sector))}</p></div><button class="world-exploration-v2-open" type="button" data-we-surface-sector="${escapeHtml(sector.id)}">View sector</button></article>`;
    }).join("");
    container.innerHTML = `<section class="world-exploration-v2-surface"><header class="world-exploration-v2-head"><h3>WORLD EXPLORATION</h3><span>${escapeHtml(`${visibleSectors.length} sector${visibleSectors.length === 1 ? "" : "s"}`)}</span></header><div class="world-exploration-v2-list">${frontierEnabled() ? '<article class="world-exploration-v2-sector"><div><p class="world-exploration-v2-state">REAL-TIME EXPEDITION</p><h4>Relay Frontier</h4><p>Clear three arenas to earn character XP. Starting again replaces an unfinished run.</p></div>' + (frontierVeteranUnlocked() ? '<div>' : '') + '<button class="world-exploration-v2-open" type="button" data-we-frontier>Start expedition</button>' + (frontierVeteranUnlocked() ? '<button class="world-exploration-v2-open" type="button" data-we-frontier="veteran">Enter Veteran</button></div>' : '') + '</article>' : ""}${sectors}</div></section>`;
    pathModule()?.destroyTacticalStage?.("surface_catalog");
  }

  function renderCurrentPresentation() {
    if (hasSurfaceHost()) renderSurface();
    else renderPanel();
  }

  async function refreshMountedSurface(host) {
    if (!host || host !== state.surfaceHost) return;
    host.loading = true;
    if (!getSnapshot()) renderSurface();
    try { await refreshState(); }
    finally {
      host.loading = false;
      if (host === state.surfaceHost && !getSnapshot()) renderSurface();
    }
  }
  function handlePresentationClick(event, content) {
    if (event.target?.closest?.("[data-we-surface-retry]")) { void refreshMountedSurface(state.surfaceHost); return; }
    if (event.target?.closest?.("[data-we-close]")) { closePanel(); return; }
    const surfaceBack = event.target?.closest?.("[data-we-surface-back]");
    if (surfaceBack) { event.preventDefault(); closePanelView(); return; }
    const frontierButton = event.target?.closest?.("[data-we-frontier]");
    if (frontierButton) { event.preventDefault(); void openFrontier({opener:frontierButton,veteran:frontierButton.dataset.weFrontier==="veteran"}); return; }
    const sectorButton = event.target?.closest?.("[data-we-surface-sector]");
    if (sectorButton) { event.preventDefault(); openSector(sectorButton.getAttribute("data-we-surface-sector")); return; }
    const threatButton = event.target?.closest?.("[data-we-threat-tier]");
    if (threatButton) {
      event.preventDefault();
      const sectorId = String(threatButton.getAttribute("data-we-sector-id") || state.selectedSectorId || "");
      const tier = window.AlphaSectorCombatConfig?.normalizeThreatTier?.(threatButton.getAttribute("data-we-threat-tier"));
      if (sectorId && tier) { state.threatTierBySector[sectorId] = tier.id; renderCurrentPresentation(); }
      return;
    }
    if (event.target?.closest?.("[data-we-action='enter']")) { event.preventDefault(); void enterSelected(); return; }
    const pathButton = event.target?.closest?.("[data-we-path-action]");
    if (pathButton) { event.preventDefault(); void submitPathAction(pathButton, content); return; }
    const recoveryButton = event.target?.closest?.("[data-we-recovery-source]");
    if (recoveryButton) { event.preventDefault(); void openFragmentRecovery(recoveryButton); return; }
    if (event.target?.closest?.("[data-we-action='start']")) void startSelected();
    if (event.target?.closest?.("[data-we-action='claim']")) void claimSelected();
  }

  function renderPanel() {
    const panel = ensurePanel();
    const content = byId("worldExplorationPanelContent");
    const sector = sectorFor(state.selectedSectorId);
    if (!panel || !content || !sector) return;
    const path = pathModule();
    if (path?.isPathSector?.(sector)) {
      content.innerHTML = path.renderPanel({
        sector,
        projection: state.projection,
        busy: state.requestBusy,
        busyLabel: state.pendingLabel,
        message: state.lastMessage,
        requirementsHtml,
        fragmentRecoveryHtml,
      });
      if (canEnterSector(sector.id)) {
        content.insertAdjacentHTML("beforeend", `<div class="world-exploration-panel-body">${relayEntryActionHtml(sector)}</div>`);
      }
      void path.afterPanelRender({
        sector,
        projection: state.projection,
        panel: content,
        panelOpen: !panel.hidden,
      });
      return;
    }
    path?.destroyTacticalStage?.("legacy_panel");
    const status = String(sector.status || "locked");
    const description = typeof sector.description === "string" && sector.description.trim()
      ? sector.description.trim()
      : "No sector description is supplied by the current backend catalog.";
    const duration = formatDuration(sector.scanDurationSeconds);
    const scanning = status === "scanning" ? `<p class="world-exploration-timer">${escapeHtml(formatRemaining(remainingFor(sector)))} remaining</p>` : "";
    content.innerHTML = `<header class="world-exploration-panel-head"><span>WORLD EXPLORATION</span><h2 id="worldExplorationTitle">${escapeHtml(formatSectorName(sector))}</h2><p class="world-exploration-status" data-status="${escapeHtml(status)}">${escapeHtml(status.toUpperCase())}</p></header><div class="world-exploration-panel-body"><p class="world-exploration-description">${escapeHtml(description)}</p><dl class="world-exploration-details"><div><dt>Scan duration</dt><dd>${escapeHtml(duration)}</dd></div><div><dt>Current status</dt><dd>${escapeHtml(status)}</dd></div></dl>${scanning}<h3>Requirements</h3>${requirementsHtml(sector)}<p class="world-exploration-confirmation">Starting a scan spends its listed fragments. That cost is not refunded.</p>${panelActionHtml(sector)}<p class="world-exploration-message" aria-live="polite">${escapeHtml(state.lastMessage)}</p></div>`;
  }

  async function enterSector(id) {
    try { await refreshState({ force: true }); } catch (_) {}
    openSector(id);
    if (!canEnterSector(id)) {
      state.lastMessage = "This sector is not currently available.";
      renderCurrentPresentation();
      return false;
    }
    await enterSelected();
    return true;
  }
  function openSector(id) {
    const sector = sectorFor(id);
    if (!sector) return;
    if (hasSurfaceHost()) {
      state.selectedSectorId = sector.id;
      state.lastMessage = "";
      state.surfaceHost.view = "detail";
      renderSurface();
      return;
    }
    const panel = ensurePanel();
    if (!panel) return;
    const wasOpen = !panel.hidden;
    state.selectedSectorId = sector.id;
    state.lastMessage = "";
    panel.hidden = false;
    panel.setAttribute("aria-hidden", "false");
    try { panel.inert = false; } catch (_) {}
    renderOverlay();
    renderPanel();
    if (!wasOpen) {
      try {
        const meta = { isOpen: () => !panel.hidden, close: closePanelView, fallback: false };
        if (window.AlphaNav?.push) window.AlphaNav.push(PANEL_ID, meta);
        else { window.navRegister?.(PANEL_ID, meta); window.navOpen?.(PANEL_ID); }
      } catch (_) {}
    }
  }
  function backSurface() {
    if (state.surfaceHost?.view !== "detail") return false;
    closePanelView();
    return true;
  }

  function closePanelView() {
    if (hasSurfaceHost()) {
      state.surfaceHost.view = "catalog";
      state.selectedSectorId = null;
      pathModule()?.destroyTacticalStage?.("surface_closed");
      renderSurface();
      return;
    }
    const panel = byId(PANEL_ID);
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    pathModule()?.destroyTacticalStage?.("panel_closed");
    renderOverlay();
  }
  function closePanel() {
    const panel = byId(PANEL_ID);
    if (!panel || panel.hidden) return;
    try {
      if (window.AlphaNav?.close?.(PANEL_ID, { source: "world-exploration-close" })) return;
      window.navClose?.(PANEL_ID);
    } catch (_) {}
    closePanelView();
  }
  function showMessage(message) {
    state.lastMessage = String(message || "");
    if (hasSurfaceHost()) { renderSurface(); return; }
    const target = byId("worldExplorationPanelContent")?.querySelector(".world-exploration-message");
    if (target) target.textContent = state.lastMessage;
  }
  function confirmStart(sector) {
    const amount = Number((asObject(sector.itemRequirements) || {})[CANONICAL_FRAGMENT_ID] || 0);
    const message = `Start ${formatSectorName(sector)}? Scan duration: ${formatDuration(sector.scanDurationSeconds)}. ${amount ? `${amount} map key fragments will be spent and are not refunded.` : ""}`;
    return new Promise((resolve) => {
      const tg = window.Telegram?.WebApp || window.tg;
      if (typeof tg?.showConfirm === "function") { tg.showConfirm(message, (ok) => resolve(!!ok)); return; }
      resolve(window.confirm(message));
    });
  }
  async function submit(path, body) {
    const post = apiPost();
    if (typeof post !== "function") throw new Error("Connection is not ready.");
    const response = await post(path, body);
    if (!response || response.ok === false) {
      const error = new Error(response?.reason || response?.code || "Request failed.");
      error.response = response;
      throw error;
    }
    return response;
  }
  function pathBusyLabel(action) {
    return {
      BEGIN: "Tracing…",
      SELECT_SCOUT: "Assigning…",
      CHOOSE_TRACE: "Tracing…",
      START_ENCOUNTER: "Resolving contact…",
      RETRY_ENCOUNTER: "Resolving contact…",
      TACTICAL_ACTION: "Resolving contact…",
      SELECT_ANCHOR_PROTOCOL: "Anchoring…",
    }[String(action || "").toUpperCase()] || "Processing…";
  }
  async function confirmPathBegin(sector) {
    const amount = Number((asObject(sector?.itemRequirements) || {})[CANONICAL_FRAGMENT_ID] || 0);
    const message = `Begin the Path of Proof for ${formatSectorName(sector)}? ${amount} map key fragment${amount === 1 ? "" : "s"} will be consumed once. No timer or claim step follows.`;
    return new Promise((resolve) => {
      const tg = window.Telegram?.WebApp || window.tg;
      if (typeof tg?.showConfirm === "function") { tg.showConfirm(message, (ok) => resolve(!!ok)); return; }
      resolve(window.confirm(message));
    });
  }
  async function submitPathAction(button, contentRoot = byId("worldExplorationPanelContent")) {
    const sector = sectorFor(state.selectedSectorId);
    const path = pathModule();
    if (!sector || !path?.isPathSector?.(sector) || state.requestBusy) return;
    const spec = path.buildAction(button, contentRoot);
    if (!spec) return;
    if (spec.error) {
      showMessage(spec.error);
      return;
    }
    if (spec.action === "BEGIN" && !(await confirmPathBegin(sector))) return;

    const previousProjection = state.projection;
    const previousSector = sectorFromProjection(previousProjection, sector.id);
    const expectedVersion = pathVersion(previousSector);
    const requestKey = `${sector.id}:${spec.action}:${expectedVersion}`;
    const generation = ++state.actionGeneration;
    state.requestBusy = true;
    state.pendingLabel = pathBusyLabel(spec.action);
    state.lastMessage = "";
    renderCurrentPresentation();
    try {
      const raw = await submit("/webapp/world-exploration/path/action", {
        sectorId: sector.id,
        action: spec.action,
        payload: spec.payload || {},
        requestId: makeRequestId("path", requestKey),
        expectedVersion,
      });
      const projection = validProjection(raw);
      if (!projection) throw new Error("The returned Path state is invalid.");
      const incomingSector = sectorFromProjection(projection, sector.id);
      const currentSector = sectorFor(sector.id);
      const incomingPathId = String(incomingSector?.pathOfProof?.pathId || "");
      const currentPathId = String(currentSector?.pathOfProof?.pathId || "");
      const stale = (
        incomingPathId
        && currentPathId
        && (
          incomingPathId !== currentPathId
          || pathVersion(incomingSector) < pathVersion(currentSector)
        )
      );
      if (!stale) {
        state.valid = true;
        state.projection = projection;
        state.serverOffsetMs = projection.serverNow * 1000 - Date.now();
        notifySnapshotSubscribers("path_action");
      }
      clearRequestId("path", requestKey);
      if (generation !== state.actionGeneration) return;
      if (hasSurfaceHost()) {
        if (stale) renderSurface();
      } else { renderOverlay({ previousProjection, animate: true }); renderPanel(); }
      const canonicalSector = sectorFor(sector.id);
      await path.playCanonicalRound(previousSector, canonicalSector);
    } catch (error) {
      state.projection = previousProjection;
      state.valid = !!previousProjection;
      state.lastMessage = humanReason(error?.response?.code || error?.message || "Unable to continue the Path.");
      if (hasSurfaceHost()) renderSurface();
      else { renderOverlay(); renderPanel(); }
      try { await refreshState({ force: true }); } catch (_) {}
    } finally {
      if (generation === state.actionGeneration) {
        state.requestBusy = false;
        state.pendingLabel = "";
        renderCurrentPresentation();
      }
    }
  }
  async function startSelected() {
    const sector = sectorFor(state.selectedSectorId);
    if (!sector || state.requestBusy || !sector.canStartScan) return;
    if (!(await confirmStart(sector))) return;
    state.requestBusy = true; renderCurrentPresentation();
    try {
      await submit("/webapp/world-exploration/scan/start", { sectorId: sector.id, requestId: makeRequestId("start", sector.id) });
      clearRequestId("start", sector.id);
      state.lastMessage = "";
      await refreshState({ force: true });
    } catch (error) {
      showMessage(error?.message || "Unable to start scan.");
    } finally {
      state.requestBusy = false; renderCurrentPresentation();
    }
  }
  async function claimSelected() {
    const sector = sectorFor(state.selectedSectorId);
    const scan = activeScanFor(sector);
    const scanId = String(scan?.scan_id || scan?.scanId || "");
    if (!sector || !scanId || state.requestBusy || !state.projection?.canClaimScan) return;
    state.requestBusy = true; renderCurrentPresentation();
    try {
      await submit("/webapp/world-exploration/scan/claim", { scanId, requestId: makeRequestId("claim", scanId) });
      clearRequestId("claim", scanId);
      state.lastMessage = "";
      await refreshState({ force: true });
    } catch (error) {
      showMessage(error?.message || "Unable to claim this sector.");
    } finally {
      state.requestBusy = false; renderCurrentPresentation();
    }
  }

  function hasProductionRelayAccess(sector) {
    if (!sector || sector.canEnterSector !== true) return false;
    const phase = String(sector?.pathOfProof?.phase || "").toUpperCase();
    const status = String(sector.status || "").toLowerCase();
    return status === "unlocked" && (!phase || phase === "UNLOCKED");
  }

  function hasRelayFringeDeveloperPreview(sector) {
    return sector?.relayFringeDevPreview === true && (String(sector?.id || "") === "relay_fringe_01" || String(sector?.id || "") === "relay_fringe_02");
  }

  function hasRelayFringePublicPlaytest(sector) {
    return sector?.relayFringePublicPlaytest === true && (String(sector?.id || "") === "relay_fringe_01" || String(sector?.id || "") === "relay_fringe_02");
  }

  function canEnterSector(sectorId) {
    if (!state.valid || !state.projection) return false;
    const sector = sectorFor(sectorId);
    return runtimeRegistry.has(sectorId) && (hasProductionRelayAccess(sector) || hasRelayFringeDeveloperPreview(sector) || hasRelayFringePublicPlaytest(sector));
  }

  function actionCombatProfileNormalizer() {
    const normalize = window.AlphaSectorCombatConfig?.normalizeCombatProfile;
    if (typeof normalize !== "function") {
      throw relayStartupError("COMBAT_PROFILE_NORMALIZER_UNAVAILABLE", new Error("Action combat profile normalizer is unavailable."));
    }
    return normalize;
  }

  function relayEntryFailureMessage(sector, error) {
    const stage = String(error?.relayStage || "ROOM OPEN FAILED").trim() || "ROOM OPEN FAILED";
    if (hasRelayFringeDeveloperPreview(sector)) {
      try { console.error("[WorldExploration] Relay developer preview failed", error); } catch (_) {}
      if (stage === "RELAY STARTUP TIMEOUT") return `RELAY STARTUP TIMEOUT · LAST STAGE: ${String(error?.relayLastStage || state.relayStartupStage || "UNKNOWN")}`;
      if (stage === "CANVAS_NOT_VISIBLE_AFTER_READY") {
        const failures = Array.isArray(error?.relayPresentationFailures) ? error.relayPresentationFailures.filter(Boolean) : [];
        return `DEV PREVIEW · ${stage}${failures.length ? ` · ${failures.join(", ")}` : ""}`;
      }
      return `DEV PREVIEW · ${stage}`;
    }
    return humanReason(error?.message || "Unable to enter this sector.");
  }

  async function runRelayStartup(selected, preview) {
    const runtime = runtimeRegistry.get(selected);
    if (!runtime) throw new Error("Gameplay sector not yet available.");
    let currentStage = "ENTRY_HANDLER";
    let timedOut = false;
    let watchdogId = null;
    let restorePresentation = null;
    const updateStage = (stage) => {
      currentStage = String(stage || currentStage);
      state.relayStartupStage = currentStage;
      if (preview) {
        state.pendingLabel = `ENTERING SIGNAL APPROACH... DEV STAGE: ${currentStage}`;
        const root = byId(RELAY_ROOM_ROOT_ID);
        const loading = root?.querySelector?.(".ah-exploration-room__loading") || root?.firstElementChild;
        if (loading) loading.textContent = `ENTERING SIGNAL APPROACH... DEV STAGE: ${currentStage}`;
        if (hasSurfaceHost() || !byId(PANEL_ID)?.hidden) renderCurrentPresentation();
      }
    };
    const rollback = async () => {
      try { await runtime.close?.({ relayStartupRollback: true }); } catch (_) {}
      byId(RELAY_ROOM_ROOT_ID)?.remove();
      restorePresentation?.();
    };
    const startupBudget = selected === "relay_fringe_02" ? RF02_COLD_START_TIMEOUT_MS : RELAY_STARTUP_TIMEOUT_MS;
    const timeout = new Promise((_, reject) => {
      watchdogId = window.setTimeout(() => {
        timedOut = true;
        const facts = relayRuntimeFacts();
        const failure = relayStartupError("RELAY STARTUP TIMEOUT", new Error("Relay startup exceeded " + startupBudget / 1000 + " seconds."));
        failure.relayLastStage = currentStage;
        failure.relayFacts = facts;
        try { console.error("[WorldExploration] Relay startup timeout", { lastStage: currentStage, ...facts }); } catch (_) {}
        reject(failure);
      }, startupBudget);
    });
    const previousTrace = window.__AH_RELAY_STARTUP_TRACE;
    const previousPreview = window.__AH_RELAY_STARTUP_DEV_PREVIEW;
    window.__AH_RELAY_STARTUP_TRACE = updateStage;
    window.__AH_RELAY_STARTUP_DEV_PREVIEW = preview;
    updateStage("ENTRY_HANDLER");
    const startup = (async () => {
      await refreshState({ force: true });
      if (timedOut) throw relayStartupError("RELAY STARTUP TIMEOUT");
      if (!canEnterSector(selected)) throw new Error("This sector is not currently authorized for entry.");
      const root = ensureRelayStartupMount();
      updateStage("MOUNT_CREATED");
      try { (window.Telegram?.WebApp || window.tg)?.expand?.(); } catch (_) {}
      await waitForRelayLayout();
      const rect = root.getBoundingClientRect();
      if (!(rect.width > 0 && rect.height > 0)) throw relayStartupError("MOUNT_HAS_ZERO_SIZE", new Error("Relay gameplay mount has no usable size."));
      updateStage("MOUNT_SIZED");
      await runtime.load?.(updateStage);
      if (timedOut) throw relayStartupError("RELAY STARTUP TIMEOUT");
      if (!canEnterSector(selected)) throw new Error("This sector authorization is no longer current.");
      const normalizeCombatProfile = actionCombatProfileNormalizer();
      const combatProfile = normalizeCombatProfile(state.projection?.combatProfile);
      if (!combatProfile) throw relayStartupError("COMBAT_PROFILE_INVALID", new Error("Unable to load combat profile. Retry."));
      const threatTier = window.AlphaSectorCombatConfig?.normalizeThreatTier?.(selectedThreatTier(selected));
      if (!threatTier) throw relayStartupError("THREAT_TIER_INVALID", new Error("Unable to load threat level. Retry."));
      if (window.DBG) try { console.debug("[WorldExploration] resolved action combat profile", combatProfile); } catch (_) {}
      // The sector detail panel is z-index:1000002. It must be out before the Room Ready visibility test,
      // not after open() resolves, otherwise it physically covers the Relay root (z-index:12060).
      restorePresentation = suspendActivePresentation();
      updateStage("ROOM_OPEN_CALLED");
      let openedResult = false;
      try {
        const opened = await runtime.open({
          sectorId: selected,
          combatProfile,
          threatTier: threatTier.id,
          resolveCombatProfile: async () => {
            await refreshState({ force: true });
            const refreshed = actionCombatProfileNormalizer()(state.projection?.combatProfile);
            if (!refreshed) throw relayStartupError("COMBAT_PROFILE_INVALID", new Error("Unable to load combat profile. Retry."));
            return refreshed;
          },
          onClose: async () => { restorePresentation?.(); try { await refreshState({ force: true }); } catch (_) {} },
        });
        openedResult = opened;
      } catch (error) {
        throw relayStartupError(error?.relayStage || "ROOM_OPEN_REJECTED", error);
      }
      if (timedOut) throw relayStartupError("RELAY STARTUP TIMEOUT");
      if (!openedResult) throw relayStartupError("ROOM_OPEN_FALSE", new Error("Sector room open() returned false for " + selected));
      return true;
    })();
    // Late completion is always torn down; it cannot mount behind the restored World Map.
    void startup.then(() => timedOut && rollback(), () => timedOut && rollback());
    try {
      return await Promise.race([startup, timeout]);
    } catch (error) {
      await rollback();
      throw error;
    } finally {
      if (watchdogId != null) window.clearTimeout(watchdogId);
      if (window.__AH_RELAY_STARTUP_TRACE === updateStage) window.__AH_RELAY_STARTUP_TRACE = previousTrace;
      if (window.__AH_RELAY_STARTUP_DEV_PREVIEW === preview) window.__AH_RELAY_STARTUP_DEV_PREVIEW = previousPreview;
    }
  }

  let frontierOpening = false;
  const frontierEnabled = () => state.projectionAccount === accountScope() && state.projection?.frontierEnabled === true;
  const frontierVeteranUnlocked = () => frontierEnabled() && state.projection?.frontierVeteranUnlocked === true;
  async function openFrontier({opener, fromHub=false, suspend, veteran=false}={}) {
    if (veteran&&!frontierVeteranUnlocked()) return false;
    if ((!fromHub && !frontierEnabled()) || frontierOpening || state.requestBusy || byId(RELAY_ROOM_ROOT_ID)) return false;
    const post=apiPost();
    if (typeof post!=="function") return false;
    frontierOpening=true;
    const session=accountScope();
    const sourceHost=state.surfaceHost;
    const sourceIsCurrent=()=>fromHub
      ? !opener || (opener.isConnected && opener.getClientRects().length>0)
      : !!sourceHost && state.surfaceHost===sourceHost && sourceHost.view==="catalog" &&
        sourceHost.container.isConnected && !sourceHost.container.hidden && frontierEnabled();
    let restore=null;
    const returnToSource=()=>{
      const next=restore;restore=null;
      next?.();
    };
    const oldLabel=opener?.textContent;
    if(opener){opener.disabled=true;opener.textContent="Loading expedition…";}
    try {
      const current=()=>session===accountScope();
      const request=(action,body)=>current()?post(`/webapp/world-exploration/frontier/${action}`,body):Promise.reject(new Error("session_changed"));
      const game=await window.AHBootLoaders?.ensureRelayFrontierLoaded?.(post,window.Telegram?.WebApp);
      if(!game || !current() || !sourceIsCurrent() || byId(RELAY_ROOM_ROOT_ID)) return false;
      if(veteran&&(!await game.verifyVeteranAccess?.(request)||!current()||!sourceIsCurrent()))throw new Error("Veteran unavailable");
      const raw=await request("start",veteran?{restart:true,difficulty:"veteran"}:{restart:true});
      const run=(raw?.data||raw)?.run;
      if(raw?.ok!==true||!run||(veteran?(run.difficulty!=="veteran"||run.encounterVersion!=="veteran-1"):!!run.difficulty))throw new Error("Expedition unavailable");
      if(!current()||!sourceIsCurrent()){
        void request("abandon",veteran?{runId:run.id,difficulty:"veteran"}:{runId:run.id}).catch(()=>{});return false;
      }
      restore=fromHub?suspend?.():suspendActivePresentation();
      try { window.Telegram?.WebApp?.expand?.(); } catch (_) {}
      const ok=await game.open(run,request,returnToSource,(raw?.data||raw).progress);
      if(!ok)void request("abandon",veteran?{runId:run.id,difficulty:"veteran"}:{runId:run.id}).catch(()=>{});
      if(!ok)returnToSource();
      return ok;
    }catch(_){
      returnToSource();
      if(opener?.isConnected)opener.textContent="Unable to load · retry";
      return false;
    }finally{
      frontierOpening=false;
      if(opener){opener.disabled=false;if(opener.textContent==="Loading expedition…")opener.textContent=oldLabel;}
    }
  }

  async function enterSelected() {
    const selected = String(state.selectedSectorId || "");
    if (!selected || state.requestBusy || !canEnterSector(selected)) return;
    state.requestBusy = true;
    state.pendingLabel = "Validating routeâ€¦";
    renderCurrentPresentation();
    try {
      await runRelayStartup(selected, hasRelayFringeDeveloperPreview(sectorFor(selected)));
    } catch (error) {
      state.lastMessage = relayEntryFailureMessage(sectorFor(selected), error);
      renderCurrentPresentation();
    } finally {
      state.requestBusy = false;
      state.pendingLabel = "";
      if (!runtimeRegistry.get(selected)?.isOpen?.()) renderCurrentPresentation();
    }
  }

  function syncDeadRelayMarker() {
    const locked = !canOpenDeadRelay();
    document.querySelectorAll('[data-node-id="dead_relay_exchange"], [data-building-id="dead_relay_exchange"]').forEach((element) => {
      element.classList.toggle("is-world-exploration-locked", locked);
      element.classList.toggle("map-state-locked", locked);
      if (locked) element.classList.remove("map-state-known");
      else element.classList.add("map-state-known");
      element.setAttribute("aria-disabled", locked ? "true" : "false");
      if (locked) element.title = "Dead Relay Exchange locked — prove and anchor Relay Fringe 01 first.";
    });
  }
  function syncLockedSectorNodePresentation() {
    const bounds = state.projection?.worldBounds;
    const lockedSectors = (state.projection?.sectorCatalog || []).filter((sector) => (
      sector?.visible && String(sector?.status || "locked") === "locked" && asObject(sector?.geometry)
    ));
    document.querySelectorAll("#pins .map-pin").forEach((element) => {
      const x = Number.parseFloat(element.style.left);
      const y = Number.parseFloat(element.style.top);
      const obscured = !!bounds && Number.isFinite(x) && Number.isFinite(y) && lockedSectors.some((sector) => {
        const geometry = sector.geometry;
        const worldX = (x / 100) * bounds.width;
        const worldY = (y / 100) * bounds.height;
        return worldX >= geometry.x && worldX <= geometry.x + geometry.width
          && worldY >= geometry.y && worldY <= geometry.y + geometry.height;
      });
      element.classList.toggle("is-world-exploration-obscured", obscured);
    });
  }
  function syncNetworkBridge() {
    const svg = byId("pathsSVG");
    if (!svg) return;
    svg.querySelectorAll(".map-signal-bridge").forEach((element) => element.remove());
    const bounds = state.projection?.worldBounds;
    const sector = (state.projection?.sectorCatalog || []).find((entry) => (
      entry?.visible && String(entry?.status || "locked") !== "unlocked" && asObject(entry?.geometry)
    ));
    const archive = document.querySelector('[data-node-id="burned_archive"]');
    const relay = document.querySelector('[data-node-id="dead_relay_exchange"]');
    if (!bounds || !sector || !archive || !relay) return;
    const pointFor = (element) => ({
      x: (Number.parseFloat(element.style.left) / 100) * bounds.width,
      y: (Number.parseFloat(element.style.top) / 100) * bounds.height,
    });
    const archivePoint = pointFor(archive);
    const relayPoint = pointFor(relay);
    if (![archivePoint.x, archivePoint.y, relayPoint.x, relayPoint.y].every(Number.isFinite)) return;
    const geometry = sector.geometry;
    const boundary = {
      x: geometry.x,
      y: Math.max(geometry.y, Math.min(relayPoint.y, geometry.y + geometry.height)),
    };
    const makePath = (points, stateClass) => {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
      path.setAttribute("points", points.map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`).join(" "));
      path.setAttribute("class", `path map-signal-bridge ${stateClass}`);
      path.setAttribute("aria-hidden", "true");
      svg.appendChild(path);
    };
    makePath([archivePoint, relayPoint], "map-signal-dormant");
    makePath([relayPoint, { x: (relayPoint.x + boundary.x) / 2, y: relayPoint.y }, boundary], "map-signal-broken");
  }

  function mountSurface(container) {
    if (!container || typeof container.addEventListener !== "function") return false;
    unmountSurface();
    const host = {
      container,
      view: "catalog",
      onClick: null,
      unsubscribe: null,
      loading: false,
    };
    host.onClick = (event) => handlePresentationClick(event, host.container);
    container.addEventListener("click", host.onClick);
    state.surfaceHost = host;
    host.unsubscribe = subscribe(() => renderSurface(), { emitCurrent: true });
    state.mapActive = true;
    startTimer();
    hideLegacyPresentation();
    void refreshMountedSurface(host);
    return true;
  }

  function unmountSurface() {
    const host = state.surfaceHost;
    if (!host) return false;
    try { host.unsubscribe?.(); } catch (_) {}
    try { host.container?.removeEventListener?.("click", host.onClick); } catch (_) {}
    try { host.container?.replaceChildren?.(); } catch (_) {}
    pathModule()?.destroyTacticalStage?.("surface_unmount");
    stopTimer();
    state.surfaceHost = null;
    state.selectedSectorId = null;
    state.lastMessage = "";
    state.mapActive = false;
    state.refreshGeneration += 1;
    state.refreshing = null;
    state.timerRefreshPending = false;
    return true;
  }

  function canOpenDeadRelay() { return !!(state.projectionAccount === accountScope() && state.valid && state.projection?.canOpenRelay7 === true && state.projection?.relay7Available === true); }
  function showDeadRelayLocked() {
    openSector("relay_fringe_01");
  }

  function stopTimer() { if (state.timerId) clearInterval(state.timerId); state.timerId = null; }
  function startTimer() { if (!state.timerId) state.timerId = window.setInterval(tick, 1000); }
  function tick() {
    if (state.surfaceHost?.container?.hidden || !state.valid || !state.mapActive || !mapIsOpen()) return;
    const active = asObject(state.projection?.activeScan);
    if (active) {
      if (hasSurfaceHost()) renderSurface();
      else {
        renderOverlay();
        if (!byId(PANEL_ID)?.hidden) renderPanel();
      }
    }
    const endsAt = number(active?.ends_at ?? active?.endsAt);
    if (endsAt > 0 && endsAt * 1000 <= Date.now() + state.serverOffsetMs && !state.timerRefreshPending) {
      state.timerRefreshPending = true;
      void refreshState({ force: true }).finally(() => { state.timerRefreshPending = false; });
    }
  }
  async function refreshState({ force = false } = {}) {
    const account = accountScope();
    if (state.refreshing && state.refreshAccount === account) return state.refreshing;
    if (state.refreshing) state.refreshGeneration += 1;
    state.refreshAccount = account;
    const post = apiPost();
    if (typeof post !== "function") { state.valid = false; syncDeadRelayMarker(); return null; }
    const generation = state.refreshGeneration;
    const task = (async () => {
      const previousProjection = state.projectionAccount === account ? state.projection : null;
      let acceptedProjection = false;
      try {
        const raw = await post("/webapp/world-exploration/state", {});
        if (generation !== state.refreshGeneration || account !== accountScope()) return null;
        const projection = validProjection(raw);
        state.valid = !!projection;
        state.projection = projection;
        state.projectionAccount = account;
        if (projection) {
          state.serverOffsetMs = projection.serverNow * 1000 - Date.now();
          acceptedProjection = true;
        }
      } catch (_) {
        if (generation !== state.refreshGeneration || account !== accountScope()) return null;
        // Keep the last good projection mounted: a transient refresh failure
        // must not turn an already-open world into an empty or unstable shell.
        state.valid = !!previousProjection;
        state.projection = previousProjection;
      }
      if (hasSurfaceHost()) {
        if (!acceptedProjection) renderSurface();
      } else {
        renderOverlay({ previousProjection, animate: false });
        if (!byId(PANEL_ID)?.hidden && !state.valid) closePanel();
        else if (!byId(PANEL_ID)?.hidden) renderPanel();
      }
      if (acceptedProjection) notifySnapshotSubscribers("state_refresh");
      return state.projection;
    })();
    state.refreshing = task;
    try { return await task; } finally { if (state.refreshing === task) state.refreshing = null; }
  }
  function onMapOpened() {
    if (isV2MapActive() && !hasSurfaceHost()) {
      state.mapActive = false;
      hideLegacyPresentation();
      return Promise.resolve(state.projection);
    }
    if (state.mapActive) return state.refreshing || Promise.resolve(state.projection);
    state.mapActive = true;
    startTimer();
    if (hasSurfaceHost()) {
      hideLegacyPresentation();
      return refreshState();
    }
    pathModule()?.setMapVisible?.(true);
    ensureOverlay();
    const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    return refreshState().finally(() => {
      if (window.DBG) {
        try { console.debug("[map:timing]", "world-exploration-state-complete", { at: startedAt }); } catch (_) {}
      }
    });
  }
  function onMapClosed() {
    if (!state.mapActive && !mapIsOpen()) return;
    if (hasSurfaceHost()) unmountSurface();
    stopTimer();
    state.mapActive = false;
    state.refreshGeneration += 1;
    state.refreshing = null;
    state.timerRefreshPending = false;
    closePanel();
    pathModule()?.setMapVisible?.(false);
  }
  function onMapVisibilityChanged() {
    const open = mapIsOpen();
    if (open) void onMapOpened();
    else onMapClosed();
  }
  function init() {
    if (state.initialized) return;
    state.initialized = true;
    pathModule()?.init?.({
      apiPost: apiPost(),
      tg: window.Telegram?.WebApp || window.tg,
      dbg: !!window.DBG,
      getSelectedSector: () => sectorFor(state.selectedSectorId),
      log: (...args) => { if (window.DBG) console.debug("[WorldExplorationPath]", ...args); },
    });
    ensurePanel();
    state.keyHandler = (event) => { if (event.key === "Escape" && !byId(PANEL_ID)?.hidden) closePanel(); };
    state.visibilityHandler = () => {
      const presentationActive = !isV2MapActive() || hasSurfaceHost();
      pathModule()?.setMapVisible?.(!document.hidden && mapIsOpen() && presentationActive && !hasSurfaceHost());
      if (!document.hidden && mapIsOpen() && presentationActive) void refreshState();
    };
    document.addEventListener("keydown", state.keyHandler);
    document.addEventListener("visibilitychange", state.visibilityHandler);
    state.mapObserver = new MutationObserver(onMapVisibilityChanged);
    state.mapObserver.observe(byId("mapBack") || document.body, { attributes: true, attributeFilter: ["style"] });
    if (mapIsOpen()) onMapOpened();
    else pathModule()?.setMapVisible?.(false);
  }

  function destroy() {
    stopTimer();
    unmountSurface();
    state.actionGeneration += 1;
    state.refreshGeneration += 1;
    state.mapActive = false;
    state.refreshing = null;
    try { state.mapObserver?.disconnect?.(); } catch (_) {}
    state.mapObserver = null;
    if (state.keyHandler) document.removeEventListener("keydown", state.keyHandler);
    if (state.visibilityHandler) document.removeEventListener("visibilitychange", state.visibilityHandler);
    state.keyHandler = null;
    state.visibilityHandler = null;
    pathModule()?.destroy?.();
    byId(ROOT_ID)?.remove?.();
    byId(PANEL_ID)?.remove?.();
    state.initialized = false;
    state.requestBusy = false;
    state.pendingLabel = "";
    snapshotSubscribers.clear();
  }

  window.WorldExploration = { init, destroy, openFrontier, onMapOpened, onMapClosed, refreshState, getSnapshot, subscribe, mountSurface, unmountSurface, backSurface, canOpenDeadRelay, canEnterSector, showDeadRelayLocked, syncLockedSectorNodePresentation, syncNetworkBridge, openSector, enterSector, closePanel };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
