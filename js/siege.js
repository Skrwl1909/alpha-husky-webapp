// js/siege.js
(function () {
  const Siege = {};
  const SIEGE_P2A_ASSETS = Object.freeze({
    frontlineHeader: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783603824/alpha_ui/siege/siege_frontline_header_bg.webp",
    factionClash: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783603824/alpha_ui/siege/siege_faction_clash_strip_bg.webp",
    duelReplayStage: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783603823/alpha_ui/siege/siege_duel_replay_stage_bg.webp",
    watchSlotEmpty: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783603824/alpha_ui/siege/siege_watch_slot_empty_icon.webp",
    watchSlotDefender: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783603824/alpha_ui/siege/siege_watch_slot_defender_icon.webp",
    attackerRole: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783603823/alpha_ui/siege/siege_attacker_role_icon.webp",
    callToArms: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783603823/alpha_ui/siege/siege_call_to_arms_icon.webp",
    overlayCooldown: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783604611/alpha_ui/siege/siege_overlay_cooldown.png",
    overlayLive: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783604611/alpha_ui/siege/siege_overlay_live.png",
    overlayHot: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783604611/alpha_ui/siege/siege_overlay_hot.png",
    overlayFortified: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783604611/alpha_ui/siege/siege_overlay_fortified.png"
  });
  let _apiPost = null;
  let _tg = null;
  let _dbg = false;

  const ACTION_IDS = [
    "siegeRefresh",
    "siegeWatch",
    "siegeUnwatch",
    "siegeStart",
    "siegeJoin",
    "siegeLaunch",
    "siegeCTA",
    "siegeNext"
  ];

  const DEFAULT_LABELS = {
    siegeRefresh: "Refresh",
    siegeWatch: "Take Watch",
    siegeUnwatch: "Leave Watch",
    siegeStart: "Start Siege",
    siegeJoin: "Join Siege",
    siegeLaunch: "Launch",
    siegeCTA: "Call to Arms",
    siegeNext: "Next Fight"
  };

  const SIEGE_ACTION_HINTS = {
    siegeWatch: "+5 base Siege Participation. Holds a defensive slot.",
    siegeJoin: "+12 base Siege Participation. Joins the clash.",
    siegeLaunch: "+10 base Siege Participation. Starts the fight.",
    siegeNext: "+10 base Siege Participation. Advances the clash.",
    result: "+25 base result credit for eligible fighters."
  };

  let _lastRaw = null;
  let _busy = false;
  let _busyBtnId = "";
  let _busyBtnLabel = "Processing...";
  let _inlineResultHint = "";

  function getApiPost() {
    const fn =
      _apiPost ||
      window.apiPost ||
      window.S?.apiPost ||
      null;

    return typeof fn === "function" ? fn : null;
  }

  function qs(id) {
    return document.getElementById(id);
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (m) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[m]));
  }

  function rid(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function showAlert(msg) {
    const text = String(msg || "Unknown error");
    try {
      _tg?.showAlert?.(text);
    } catch (_) {
      try { alert(text); } catch (_) {}
    }
  }

  function getSiegeParticipationPoints(payload) {
    const candidates = [
      payload?.siegeParticipationPoints,
      payload?.data?.siegeParticipationPoints,
      payload?.siegeNode?.siegeParticipationPoints,
      payload?.state?.siegeParticipationPoints
    ];
    for (const value of candidates) {
      if (Number.isFinite(Number(value))) {
        return Number(value);
      }
    }
    return null;
  }

  function buildSiegeSuccessFeedback(prefix, payload) {
    if (!["siege_watch", "siege_join", "siege_launch", "siege_next"].includes(String(prefix || ""))) {
      return "";
    }
    const points = getSiegeParticipationPoints(payload);
    const line1 = points > 0
      ? `Siege Participation +${Math.trunc(points)}`
      : "Siege Participation updated.";
    const line2Map = {
      siege_watch: "Watch confirmed.",
      siege_join: "Joined the siege.",
      siege_launch: "Siege launched.",
      siege_next: "Next fight advanced."
    };
    return `${line1}\n${line2Map[prefix] || "Siege status refreshed."}`;
  }

  function setInlineResultHint(text) {
    _inlineResultHint = String(text || "").trim();
    const resultEl = qs("siegeResultHint");
    if (resultEl) resultEl.textContent = _inlineResultHint || SIEGE_ACTION_HINTS.result;
  }

  function normFaction(v) {
  const s = String(v || "").trim().toLowerCase();
  if (!s) return "";

  if (s === "rb" || s === "rogue_byte" || s === "rogue byte") return "rb";
  if (s === "ew" || s === "echo_wardens" || s === "echo wardens") return "ew";
  if (s === "pb" || s === "pack_burners" || s === "pack burners") return "pb";
  if (s === "ih" || s === "inner_howl" || s === "inner howl") return "ih";

  return s;
}

  function factionLabel(f) {
  const key = normFaction(f);
  const map = {
    rb: "Rogue Byte",
    ew: "Echo Wardens",
    pb: "Pack Burners",
    ih: "Inner Howl",
    rogue_byte: "Rogue Byte",
    echo_wardens: "Echo Wardens",
    pack_burners: "Pack Burners",
    inner_howl: "Inner Howl"
  };
  if (!key) return "Neutral";
  return map[key] || key.split("_").map(x => (x ? x[0].toUpperCase() + x.slice(1) : "")).join(" ");
  }

  function canonicalFactionKey(raw) {
    const key = normFaction(raw);
    if (key === "rb") return "rogue_byte";
    if (key === "ew") return "echo_wardens";
    if (key === "pb") return "pack_burners";
    if (key === "ih") return "inner_howl";
    return "";
  }

  function getFactionStore() {
    const existing = window.__AHFactionStore;
    if (
      existing &&
      typeof existing.get === "function" &&
      typeof existing.set === "function" &&
      typeof existing.clear === "function"
    ) {
      return existing;
    }

    const store = {
      get() {
        let cachedFaction = "";
        try { cachedFaction = localStorage.getItem("ah_faction") || ""; } catch (_) {}
        return canonicalFactionKey(window.currentUserFaction || cachedFaction || "");
      },
      set(raw) {
        const next = canonicalFactionKey(raw);
        try {
          if (next) localStorage.setItem("ah_faction", next);
          else localStorage.removeItem("ah_faction");
        } catch (_) {}
        try { window.currentUserFaction = next; } catch (_) {}
        try { window.AHMap?.reapplyLastLeaders?.(); } catch (_) {}
        return next;
      },
      clear() {
        try { localStorage.removeItem("ah_faction"); } catch (_) {}
        try { window.currentUserFaction = ""; } catch (_) {}
        try { window.AHMap?.reapplyLastLeaders?.(); } catch (_) {}
        return "";
      }
    };

    window.__AHFactionStore = store;
    return store;
  }

  function getCanonicalFaction() {
    return canonicalFactionKey(getFactionStore().get());
  }

  function promoteFactionTruth(raw) {
    const next = canonicalFactionKey(raw);
    if (!next) return getCanonicalFaction();

    try {
      if (window.Influence?.setFaction) {
        window.Influence.setFaction(next);
        return canonicalFactionKey(window.Influence.getFaction?.() || next);
      }
    } catch (_) {}

    try { return canonicalFactionKey(getFactionStore().set(next) || next); } catch (_) {}
    return next;
  }

  function unwrap(raw) {
    let cur = raw || null;

    for (let i = 0; i < 5; i++) {
      if (!cur || typeof cur !== "object") break;
      if (cur.ok === false) return cur;

      const d = cur.data;
      if (!d || typeof d !== "object") break;

      if (
        "ok" in d ||
        "reason" in d ||
        "data" in d ||
        "nodeId" in d ||
        "ownerFaction" in d ||
        "currentSiege" in d ||
        "siegeFeed" in d ||
        "youFaction" in d ||
        "guardSlotsUsed" in d
      ) {
        cur = d;
        continue;
      }

      break;
    }

    return cur || {};
  }

  function findFailure(raw) {
    let cur = raw || null;

    for (let i = 0; i < 5; i++) {
      if (!cur || typeof cur !== "object") break;
      if (cur.ok === false) return cur;
      cur = cur.data;
    }

    return null;
  }

  function getNode(raw) {
    const out = unwrap(raw) || {};

    if (out.siegeNode && typeof out.siegeNode === "object") return out.siegeNode;
    if (out.data?.siegeNode && typeof out.data.siegeNode === "object") return out.data.siegeNode;
    if (out.node && typeof out.node === "object") return out.node;

    if (
      out.data &&
      typeof out.data === "object" &&
      (out.data.nodeId || out.data.ownerFaction || out.data.currentSiege || out.data.siegeFeed)
    ) {
      return out.data;
    }

    if (out.nodeId || out.ownerFaction || out.currentSiege || out.siegeFeed) return out;

    return {};
  }

  function getCurrentSiege(node) {
    return node?.currentSiege || node?.siege || node?.activeSiege || null;
  }

  function getSiegeStatus(node) {
    const cur = getCurrentSiege(node);
    return String(cur?.status || node?.siegeStatus || node?.currentSiegeStatus || "").trim().toUpperCase();
  }

  function isNeutralNode(node) {
    const owner = normFaction(node?.ownerFaction || node?.owner || "");
    return !owner;
  }

  function getYouFaction(raw, node) {
    const out = unwrap(raw) || {};
    return normFaction(out?.you?.faction || out?.youFaction || node?.youFaction || getCanonicalFaction() || "");
  }

  function getYouUid(raw, node) {
    const out = unwrap(raw) || {};
    const tgUid =
      _tg?.initDataUnsafe?.user?.id ||
      window.Telegram?.WebApp?.initDataUnsafe?.user?.id ||
      "";

    return String(out?.you?.uid || out?.youUid || node?.youUid || tgUid || "").trim();
  }

  function defendersList(node) {
    if (Array.isArray(node?.siegeDefenders)) return node.siegeDefenders;
    if (Array.isArray(node?.defenders)) return node.defenders;
    if (Array.isArray(node?.watchers)) return node.watchers;
    return [];
  }

  function attackersList(node) {
    const cur = getCurrentSiege(node);
    return Array.isArray(cur?.attackers) ? cur.attackers : [];
  }

  function curDefendersList(node) {
    const cur = getCurrentSiege(node);
    return Array.isArray(cur?.defenders) ? cur.defenders : [];
  }

  function fatigueLabel(entity) {
    return String(entity?.fatigueLabel || "").trim();
  }

  function fatigueAgeMinutes(entity) {
    const n = Number(entity?.fatigueAgeMinutes);
    return Number.isFinite(n) && n >= 0 ? Math.trunc(n) : null;
  }

  function fatigueSuffix(entity) {
    const label = fatigueLabel(entity);
    if (!label) return "";
    const ageMin = fatigueAgeMinutes(entity);
    return ageMin != null ? `${label} · ${ageMin}m` : label;
  }

  function fightsList(node) {
    const cur = getCurrentSiege(node);
    return Array.isArray(cur?.fightHistory) ? cur.fightHistory : [];
  }

  function siegeFeedList(node) {
    if (Array.isArray(node?.siegeFeed)) return node.siegeFeed;
    if (Array.isArray(node?.feed)) return node.feed;
    return [];
  }

  function isYouWatching(raw, node) {
    const youUid = getYouUid(raw, node);
    if (!youUid) return false;
    return defendersList(node).some(x => String(x?.uid || "").trim() === youUid);
  }

  function guardUsed(node) {
    const explicit = Number(node?.guardSlotsUsed);
    if (Number.isFinite(explicit) && explicit >= 0) return explicit;
    return defendersList(node).length;
  }

  function guardMax(node) {
    const explicitA = Number(node?.guardSlotsMax);
    if (Number.isFinite(explicitA) && explicitA > 0) return explicitA;
    const explicitB = Number(node?.guardSlots);
    if (Number.isFinite(explicitB) && explicitB > 0) return explicitB;
    return 4;
  }

  function cooldownLeftSec(node) {
    const explicitA = Number(node?.cooldownLeftSec);
    if (Number.isFinite(explicitA) && explicitA >= 0) return explicitA;

    const explicitB = Number(node?.siegeCooldownLeftSec);
    if (Number.isFinite(explicitB) && explicitB >= 0) return explicitB;

    const until = Number(node?.siegeCooldownUntil || 0);
    const now = Math.floor(Date.now() / 1000);
    return Math.max(0, until - now);
  }

  function cooldownLabel(node) {
    const left = cooldownLeftSec(node);
    if (left <= 0) return "Ready";
    const m = Math.floor(left / 60);
    const s = left % 60;
    if (m > 0) return `${m}m ${String(s).padStart(2, "0")}s`;
    return `${s}s`;
  }

  function getNodeOwnerFaction(node) {
    return normFaction(node?.effectiveOwnerFaction || node?.ownerFaction || node?.owner || "");
  }

  function normalizeDisplayStatus(raw) {
    const key = String(raw || "").trim().toUpperCase();
    if (!key) return "";
    if (key === "SIEGE_LIVE" || key === "UNDER_ATTACK" || key === "RUNNING") return "SIEGE_LIVE";
    if (key === "SIEGE_FORMING" || key === "CLAIMING" || key === "FORMING") return "SIEGE_FORMING";
    if (key === "SIEGE_COOLDOWN" || key === "COOLDOWN") return "SIEGE_COOLDOWN";
    if (key === "CONTESTED") return "CONTESTED";
    if (key === "HOT") return "HOT";
    if (key === "FORTIFIED" || key === "SECURED") return "FORTIFIED";
    if (key === "CALM" || key === "NEUTRAL") return "CALM";
    return "";
  }

  function fallbackDisplayStatus(node) {
    const siegeStatus = getSiegeStatus(node);
    if (siegeStatus === "RUNNING") return "SIEGE_LIVE";
    if (siegeStatus === "FORMING") return "SIEGE_FORMING";
    if (siegeStatus === "COOLDOWN" || cooldownLeftSec(node) > 0) return "SIEGE_COOLDOWN";
    if (node?.isContested || node?.contested) return "CONTESTED";
    if (node?.hot || Number(node?.heatLevel || 0) >= 1 || Number(node?.pressurePeak || 0) >= 50) return "HOT";
    if (node?.fortified || Number(node?.guardSlotsUsed || 0) >= Math.max(1, guardMax(node))) return "FORTIFIED";
    return "CALM";
  }

  function resolveSiegeOverlayKey(raw) {
    const node = getNode(raw);
    const displayStatus = normalizeDisplayStatus(node?.displayStatus) || fallbackDisplayStatus(node);
    const siegeStatus = getSiegeStatus(node);

    if (siegeStatus === "RUNNING" || displayStatus === "SIEGE_LIVE") return "live";
    if (siegeStatus === "COOLDOWN" || siegeStatus === "FINISHED" || displayStatus === "SIEGE_COOLDOWN" || cooldownLeftSec(node) > 0) return "cooldown";
    if (displayStatus === "FORTIFIED") return "fortified";
    if (displayStatus === "HOT" || displayStatus === "CONTESTED") return "hot";
    return null;
  }
  function uxDisplayLabel(displayStatus) {
    const key = String(displayStatus || "").trim().toUpperCase();
    if (key === "SIEGE_LIVE") return "LIVE";
    if (key === "SIEGE_FORMING") return "FORMING";
    if (key === "SIEGE_COOLDOWN") return "COOLDOWN";
    if (key === "CONTESTED") return "CONTESTED";
    if (key === "HOT") return "HOT";
    if (key === "FORTIFIED") return "FORTIFIED";
    return "CALM";
  }

  function uxStatusText(displayStatus) {
    const key = String(displayStatus || "").trim().toUpperCase();
    if (key === "SIEGE_LIVE") return "A live battle for this node is underway.";
    if (key === "SIEGE_FORMING") return "An assault is gathering here.";
    if (key === "SIEGE_COOLDOWN") return "This frontline is resetting after a siege.";
    if (key === "CONTESTED") return "Control is being actively challenged.";
    if (key === "HOT") return "Pressure is rising here.";
    if (key === "FORTIFIED") return "This node is strongly secured.";
    return "This node is stable right now.";
  }

  function uxValueLabel(valueTier) {
    const key = String(valueTier || "").trim().toUpperCase();
    if (key === "STRATEGIC") return "Strategic";
    if (key === "HIGH_VALUE") return "High value";
    return "";
  }

  function uxStatusStyle(displayStatus) {
    const key = String(displayStatus || "").trim().toUpperCase();
    if (key === "SIEGE_LIVE") return "background:rgba(255,96,96,.16);border:1px solid rgba(255,96,96,.34);color:#ffd4d4;";
    if (key === "SIEGE_FORMING") return "background:rgba(255,184,77,.16);border:1px solid rgba(255,184,77,.30);color:#ffd89b;";
    if (key === "SIEGE_COOLDOWN") return "background:rgba(150,220,255,.12);border:1px solid rgba(150,220,255,.24);color:#d3f4ff;";
    if (key === "CONTESTED") return "background:rgba(255,154,76,.16);border:1px solid rgba(255,154,76,.30);color:#ffd0a3;";
    if (key === "HOT") return "background:rgba(255,210,120,.16);border:1px solid rgba(255,210,120,.26);color:#ffe5a8;";
    if (key === "FORTIFIED") return "background:rgba(110,220,255,.14);border:1px solid rgba(110,220,255,.28);color:#d8f7ff;";
    return "background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);color:#f4f4f4;";
  }

  function uxValueStyle(valueTier) {
    const key = String(valueTier || "").trim().toUpperCase();
    if (key === "STRATEGIC") return "background:rgba(255,210,120,.12);border:1px solid rgba(255,210,120,.18);color:#ffe9b8;";
    if (key === "HIGH_VALUE") return "background:rgba(185,150,255,.12);border:1px solid rgba(185,150,255,.18);color:#e4d8ff;";
    return "";
  }

  function fallbackActionHint(displayStatus, ownerFaction, youFaction) {
    const status = String(displayStatus || "").trim().toUpperCase();
    const owner = normFaction(ownerFaction);
    const you = normFaction(youFaction);
    const sameOwner = !!owner && !!you && owner === you;
    const neutral = !owner;

    if (status === "SIEGE_LIVE") return "Join now";
    if (status === "SIEGE_FORMING") return "Join siege";
    if (status === "SIEGE_COOLDOWN") {
      if (sameOwner) return "Hold";
      if (you && owner && owner !== you) return "Low priority";
      return "Patrol";
    }
    if (status === "CONTESTED") {
      if (sameOwner) return "Defend";
      if (you) return "Push";
      return "Respond";
    }
    if (status === "HOT") {
      if (sameOwner) return "Defend";
      if (neutral) return "Patrol";
      if (you) return "Pressure";
      return "Patrol";
    }
    if (status === "FORTIFIED") {
      if (sameOwner) return "Hold";
      if (you && owner && owner !== you) return "Low priority";
      return "Hold";
    }
    if (sameOwner || neutral) return "Patrol";
    if (you) return "Scout";
    return "Patrol";
  }

  function getNodeUx(raw, node) {
    const displayStatus = normalizeDisplayStatus(node?.displayStatus) || fallbackDisplayStatus(node);
    const valueTier = String(node?.valueTier || (displayStatus.startsWith("SIEGE_") ? "STRATEGIC" : "LOW_VALUE")).trim().toUpperCase() || "LOW_VALUE";
    const ownerFaction = getNodeOwnerFaction(node);
    const youFaction = getYouFaction(raw, node);

    return {
      displayStatus,
      displayLabel: String(node?.displayLabel || uxDisplayLabel(displayStatus)).trim() || uxDisplayLabel(displayStatus),
      actionHint: String(node?.actionHint || fallbackActionHint(displayStatus, ownerFaction, youFaction)).trim() || "Patrol",
      urgency: String(node?.urgency || "").trim().toLowerCase(),
      valueTier,
      reasonText: String(node?.reasonText || "This node is a key frontline position.").trim(),
      rewardText: String(node?.rewardText || "Helping here supports Siege Participation and Faction Control.").trim(),
      statusText: uxStatusText(displayStatus),
    };
  }

  function feedKindLabel(kind) {
    const key = String(kind || "").trim().toLowerCase();
    const map = {
      watch_join: "Watch Joined",
      watch_leave: "Watch Left",
      siege_start: "Siege Started",
      siege_join: "Joined Siege",
      siege_launch: "Siege Launched",
      next_fight: "Next Fight",
      cta: "Call to Arms",
      fight: "Fight",
      result: "Result",
      claim: "Claimed",
      event: "Event"
    };
    return map[key] || (key ? key.replaceAll("_", " ") : "Event");
  }

  function fmtClock(ts) {
    try {
      const n = Number(ts || 0);
      if (!n) return "";
      return new Date(n * 1000).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch (_) {
      return "";
    }
  }

  function renderFeedHTML(feed) {
    const rows = Array.isArray(feed) ? feed : [];
    return `
      <div class="siege-card">
        <div style="font-weight:800;margin-bottom:8px">Siege Participation Feed</div>
        ${
          rows.length
            ? `
              <div class="siege-feed-list">
                ${rows.map(item => {
                  const kind = esc(feedKindLabel(item?.kind));
                  const time = esc(fmtClock(item?.ts));
                  const name = esc(item?.name || "");
                  const faction = esc(item?.faction ? factionLabel(item.faction) : "");
                  const text = esc(item?.text || "");
                  return `
                    <div class="siege-feed-item">
                      <div class="siege-feed-meta">
                        <span class="siege-feed-kind">${kind}</span>
                        ${time ? `<span class="siege-feed-time">${time}</span>` : ""}
                        ${name ? `<span class="siege-feed-name">${name}</span>` : ""}
                        ${faction ? `<span class="siege-feed-faction">${faction}</span>` : ""}
                      </div>
                      <div class="siege-feed-text">${text || "—"}</div>
                    </div>
                  `;
                }).join("")}
              </div>
            `
            : `<div class="siege-muted">No siege activity yet.</div>`
        }
      </div>
    `;
  }

  function setBtn(id, visible, label) {
    const el = qs(id);
    if (!el) return;
    const nextLabel = label || DEFAULT_LABELS[id] || el.textContent || "";
    el.hidden = !visible;
    el.style.display = visible ? "" : "none";
    el.disabled = !visible;
    if (id === "siegeCTA") {
      const icon = el.querySelector(".siege-cta-icon");
      const labelEl = el.querySelector(".siege-cta-label");
      if (icon && labelEl) {
        labelEl.textContent = nextLabel;
      } else {
        el.textContent = nextLabel;
      }
    } else {
      el.textContent = nextLabel;
    }
    el.dataset.baseLabel = nextLabel;
    el.title = SIEGE_ACTION_HINTS[id] || "";
  }

  function applyBusyState() {
    ACTION_IDS.forEach((id) => {
      const el = qs(id);
      if (!el) return;
      el.classList.remove("is-busy");
    });

    if (!_busy) return;

    ACTION_IDS.forEach((id) => {
      const el = qs(id);
      if (!el) return;
      el.disabled = true;
    });

    if (_busyBtnId) {
      const btn = qs(_busyBtnId);
      if (btn) {
        btn.hidden = false;
        btn.style.display = "";
        btn.disabled = true;
        btn.classList.add("is-busy");
        btn.textContent = _busyBtnLabel || "Processing...";
      }
    }
  }

  function setBusyState(isBusy, btnId = "", busyLabel = "Processing...") {
    _busy = !!isBusy;
    _busyBtnId = _busy ? String(btnId || "") : "";
    _busyBtnLabel = _busy ? String(busyLabel || "Processing...") : "Processing...";

    if (_lastRaw) {
      updateActionBar(_lastRaw);
    } else if (_busy) {
      applyBusyState();
    } else {
      resetActionBar();
    }
  }

  function resetActionBar() {
    setBtn("siegeRefresh", true, "Refresh");
    setBtn("siegeWatch", false, "Take Watch");
    setBtn("siegeUnwatch", false, "Leave Watch");
    setBtn("siegeStart", false, "Start Siege");
    setBtn("siegeJoin", false, "Join Siege");
    setBtn("siegeLaunch", false, "Launch");
    setBtn("siegeCTA", false, "Call to Arms");
    setBtn("siegeNext", false, "Next Fight");
    applyBusyState();
    updateActionHints();
  }

  function updateActionHints() {
    const primaryEl = qs("siegeActionHint");
    const resultEl = qs("siegeResultHint");
    if (resultEl) resultEl.textContent = _inlineResultHint || SIEGE_ACTION_HINTS.result;
    if (!primaryEl) return;

    const priority = ["siegeWatch", "siegeJoin", "siegeLaunch", "siegeNext"];
    let text = "";
    for (const id of priority) {
      const el = qs(id);
      if (el && !el.hidden && el.style.display !== "none" && !el.disabled) {
        text = SIEGE_ACTION_HINTS[id] || "";
        break;
      }
    }

    primaryEl.textContent = text;
    primaryEl.style.display = text ? "block" : "none";
  }

  function updateActionBar(raw) {
  const out = raw || {};
  const fail = findFailure(out);
  if (fail) {
    resetActionBar();
    return;
  }

  const node = getNode(out);
  const cur = getCurrentSiege(node);
  const status = getSiegeStatus(node);

  const youFactionRaw = getYouFaction(out, node);
  const youFaction = normFaction(youFactionRaw);
  const ownerFactionRaw = node?.ownerFaction || node?.owner || "";
  const ownerFaction = normFaction(ownerFactionRaw);
  const attackerFactionRaw = cur?.attackerFaction || "";
  const attackerFaction = normFaction(attackerFactionRaw);
  const neutral = !ownerFaction;
  const youWatching = isYouWatching(out, node);

  const hasForming = status === "FORMING";
  const hasRunning = status === "RUNNING";
  const hasActiveSiege = hasForming || hasRunning;

  const showWatch =
    !neutral &&
    !hasActiveSiege &&
    !!ownerFaction &&
    youFaction === ownerFaction &&
    !youWatching;

  const showUnwatch =
    !neutral &&
    !hasActiveSiege &&
    !!ownerFaction &&
    youFaction === ownerFaction &&
    youWatching;

  const showStart =
    !!youFaction &&
    !hasActiveSiege &&
    (
      neutral ||
      (!!ownerFaction && ownerFaction !== youFaction)
    );

  const showJoin =
    !!youFaction &&
    hasForming &&
    !!attackerFaction &&
    attackerFaction === youFaction;

  const showLaunch =
    hasForming &&
    !!attackerFaction &&
    attackerFaction === youFaction;

  const showNext = hasRunning;
  const showCTA = hasForming && !!attackerFaction && attackerFaction === youFaction;

  setBtn("siegeRefresh", true, "Refresh");
  setBtn("siegeWatch", showWatch, "Take Watch");
  setBtn("siegeUnwatch", showUnwatch, "Leave Watch");
  setBtn("siegeStart", showStart, neutral ? "Claim Node" : "Start Siege");
  setBtn("siegeJoin", showJoin, "Join Siege");
  setBtn("siegeLaunch", showLaunch, "Launch");
  setBtn("siegeCTA", showCTA, "Call to Arms");
  setBtn("siegeNext", showNext, "Next Fight");

  applyBusyState();
  updateActionHints();
}

  function getLastReplay(raw, node, cur) {
    const replay =
      raw?.lastReplay ||
      raw?.replay ||
      raw?.state?.lastReplay ||
      raw?.data?.lastReplay ||
      node?.lastReplay ||
      node?.replay ||
      cur?.lastReplay ||
      cur?.replay ||
      null;

    return replay && typeof replay === "object" ? replay : null;
  }

  function getLastClashReplay(raw, node, cur) {
    const clash =
      raw?.lastClashReplay ||
      raw?.clashReplay ||
      raw?.state?.lastClashReplay ||
      raw?.data?.lastClashReplay ||
      node?.lastClashReplay ||
      node?.clashReplay ||
      cur?.lastClashReplay ||
      cur?.clashReplay ||
      null;

    const bouts = Array.isArray(clash?.bouts)
      ? clash.bouts.filter(it => it && typeof it === "object")
      : [];

    if (!clash || typeof clash !== "object" || bouts.length < 2) return null;
    return { ...clash, bouts };
  }

  function getBattleReplay(raw, node, cur) {
    return getLastClashReplay(raw, node, cur) || getLastReplay(raw, node, cur);
  }

  function fighterLabel(x, fallback = "Unknown") {
    return String(
      x?.name ||
      x?.displayName ||
      x?.uid ||
      fallback
    );
  }

 function cleanupBattleStage() {
  try { window.SiegePixi?.destroy?.(); }
  catch (err) { if (_dbg) console.warn("[SIEGE][PIXI DESTROY ERR]", err); }

  const stage = qs("siegeBattleStage");
  if (stage) stage.innerHTML = "";
}
  function replayPick(...vals) {
  for (const v of vals) {
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return null;
}

function replaySideHpMax(side) {
  return Number(replayPick(
    side?.hpMax,
    side?.hp_max,
    side?.maxHp,
    side?.max_hp,
    side?.playerHpMax,
    side?.player_hp_max,
    side?.youHpMax,
    side?.you_hp_max,
    side?.targetHpMax,
    side?.target_hp_max,
    side?.hpStart,
    side?.hp_start,
    side?.hp,
    side?.currentHp,
    0
  )) || 0;
}

function replaySideAvatar(side) {
  return String(replayPick(
    side?.avatarUrl,
    side?.avatar_url,
    side?.portraitUrl,
    side?.portrait_url,
    side?.img,
    side?.image,
    side?.icon,
    side?.iconUrl,
    side?.icon_url,
    ""
  ) || "");
}

function replaySideInitial(side, fallback) {
  const raw = String(replayPick(
    side?.name,
    side?.displayName,
    side?.label,
    fallback || "?"
  ) || fallback || "?").trim();

  if (!raw) return (fallback || "?").toUpperCase();

  const parts = raw.split(/\s+/).filter(Boolean).slice(0, 2);
  const out = parts.map(p => p.charAt(0)).join("").toUpperCase();
  return out || (fallback || "?").toUpperCase();
}

function renderBattlePanelHTML(raw, node, cur) {
  const clash = getLastClashReplay(raw, node, cur);
  const replay = clash || getLastReplay(raw, node, cur);
  const siegeStatus = String(getSiegeStatus(node) || "").trim().toUpperCase();
  const isSiegeResolved = siegeStatus === "FINISHED" || siegeStatus === "COOLDOWN";
  const isClash = !!clash;
  const bouts = Array.isArray(clash?.bouts) ? clash.bouts : [];
  const previewReplay = isClash ? (bouts[bouts.length - 1] || null) : replay;

  const hasReplay = !!replay;
  const left = previewReplay?.left || {};
  const right = previewReplay?.right || {};
  const turns = Array.isArray(previewReplay?.events)
    ? previewReplay.events
    : Array.isArray(previewReplay?.turns)
      ? previewReplay.turns
      : [];
  const fightNo = Number(previewReplay?.fightNo || previewReplay?.fight_no || cur?.currentFight || 0);
  const maxRounds = Number(previewReplay?.maxRounds || previewReplay?.max_rounds || 0);
  const roundCount = Number(previewReplay?.rounds || previewReplay?.roundCount || previewReplay?.round_count || 0) || new Set(turns.map(t => Number(t?.turn || t?.round || 0)).filter(Boolean)).size || turns.length;
  const turnsLabel = maxRounds > 0 ? `Turns: ${hasReplay ? roundCount : 0} / ${maxRounds}` : `Turns: ${hasReplay ? roundCount : 0}`;
  const firstFightNo = Number(bouts?.[0]?.fightNo || bouts?.[0]?.fight_no || fightNo || 0);
  const boutCount = bouts.length;

  const leftName = hasReplay
    ? (isClash ? factionLabel(clash?.attackerFaction || left?.faction || "") : fighterLabel(left, "Left Fighter"))
    : "Waiting";
  const rightName = hasReplay
    ? (isClash ? factionLabel(clash?.defenderFaction || right?.faction || "") : fighterLabel(right, "Right Fighter"))
    : "Waiting";

  const leftFaction = hasReplay
    ? (isClash ? `Latest fighter: ${fighterLabel(left, "Attacker")}` : String(left?.faction || "Unknown"))
    : "No resolved fight yet";
  const rightFaction = hasReplay
    ? (isClash ? `Latest fighter: ${fighterLabel(right, "Defender")}` : String(right?.faction || "Unknown"))
    : "No resolved fight yet";

  const leftHpMax = replaySideHpMax(left);
  const rightHpMax = replaySideHpMax(right);

  const leftAvatar = replaySideAvatar(left);
  const rightAvatar = replaySideAvatar(right);
  const leftInitial = replaySideInitial(left, "A");
  const rightInitial = replaySideInitial(right, "D");

  const winnerKey = String(previewReplay?.winner || "").trim().toLowerCase();
  const winnerName = isClash
    ? factionLabel(clash?.finalWinner || "")
    : winnerKey === "left"
      ? leftName
      : winnerKey === "right"
        ? rightName
        : String(previewReplay?.winnerName || "-");
  const outcomeLabel = isClash ? (isSiegeResolved ? "Result" : "Lead") : "Winner";

  let badgeClass = "idle";
  let badgeText = "NO REPLAY";
  let subtitle = "Latest duel replay will appear here";
  let stageTitle = "Battle Viewer Ready";
  let stageHint = "After the next resolved duel, this stage will show the replay.";

  if (hasReplay) {
    badgeClass = isSiegeResolved ? "finished" : siegeStatus === "RUNNING" ? "running" : "ready";
    badgeText = isClash
      ? (isSiegeResolved ? "FINAL CLASH" : "RECENT CLASH")
      : (isSiegeResolved ? "FINAL DUEL" : "LATEST DUEL");
    subtitle = isClash
      ? (isSiegeResolved
          ? "Latest clash replay from the finished siege"
          : `Recent clash replay from the last ${boutCount} duels`)
      : (siegeStatus === "RUNNING"
          ? "Latest resolved duel while the siege is running"
          : "Latest resolved duel replay");
    stageTitle = isClash
      ? (isSiegeResolved ? "Final Clash Replay Ready" : "Clash Replay Ready")
      : (isSiegeResolved ? "Final Duel Replay Ready" : "Duel Replay Ready");
    stageHint = isClash
      ? (isSiegeResolved
          ? "Play clash to review the decisive exchange."
          : "Play clash to review the latest exchange.")
      : "Play replay to review the latest duel.";
  }

  return `
    <div class="siege-card siege-battle-card ${hasReplay ? "has-replay" : "no-replay"} ${badgeClass}">
      <div class="siege-battle-head">
        <div>
          <div class="siege-battle-title">Battle Viewer</div>
          <div class="siege-muted">${esc(subtitle)}</div>
        </div>
        <div class="siege-battle-badge ${badgeClass}">${esc(badgeText)}</div>
      </div>

      <div id="siegeBattleMeta" class="siege-battle-meta">
        <span class="siege-pill">${esc(isClash ? `Bouts: ${hasReplay ? boutCount : 0}` : `Fight: ${hasReplay ? (fightNo || "-") : "-"}`)}</span>
        <span class="siege-pill">${esc(isClash ? `Fights: ${hasReplay ? `${firstFightNo || fightNo || "-"}-${fightNo || "-"}` : "-"}` : turnsLabel)}</span>
        <span class="siege-pill">${esc(`${outcomeLabel}: ${hasReplay ? winnerName : "-"}`)}</span>
        <span class="siege-pill">Siege: ${esc(siegeStatus || "-")}</span>
      </div>

      <div class="siege-battle-summary">
        <div class="siege-battle-fighter left">
          <div class="siege-battle-fighter-head">
            <div class="siege-battle-avatar ${leftAvatar ? "has-img" : ""}">
              ${
                leftAvatar
                  ? `<img src="${esc(leftAvatar)}" alt="${esc(leftName)}">`
                  : esc(leftInitial)
              }
            </div>
            <div class="siege-battle-fighter-main">
              <div class="siege-battle-fighter-label"><img class="siege-attacker-role-icon" src="${SIEGE_P2A_ASSETS.attackerRole}" alt="" aria-hidden="true" onerror="this.hidden=true">ATTACKER</div>
              <div class="siege-battle-fighter-name">${esc(leftName)}</div>
              <div class="siege-battle-fighter-sub ${hasReplay ? "" : "siege-muted"}">${esc(leftFaction)}</div>
            </div>
          </div>
          <div class="siege-battle-fighter-stat">${esc(isClash ? `Wins: ${Number(clash?.attackerWins || 0)}` : `Max HP: ${hasReplay ? (leftHpMax || "-") : "-"}`)}</div>
        </div>

        <div class="siege-battle-vs">VS</div>

        <div class="siege-battle-fighter right">
          <div class="siege-battle-fighter-head">
            <div class="siege-battle-avatar ${rightAvatar ? "has-img" : ""}">
              ${
                rightAvatar
                  ? `<img src="${esc(rightAvatar)}" alt="${esc(rightName)}">`
                  : esc(rightInitial)
              }
            </div>
            <div class="siege-battle-fighter-main">
              <div class="siege-battle-fighter-label">DEFENDER</div>
              <div class="siege-battle-fighter-name">${esc(rightName)}</div>
              <div class="siege-battle-fighter-sub ${hasReplay ? "" : "siege-muted"}">${esc(rightFaction)}</div>
            </div>
          </div>
          <div class="siege-battle-fighter-stat">${esc(isClash ? `Wins: ${Number(clash?.defenderWins || 0)}` : `Max HP: ${hasReplay ? (rightHpMax || "-") : "-"}`)}</div>
        </div>
      </div>

      <div id="siegeBattleStage" class="siege-battle-stage">
        <div class="siege-battle-stage-empty">
          <div class="siege-battle-stage-title">${esc(stageTitle)}</div>
          <div class="siege-muted">${esc(stageHint)}</div>
        </div>
      </div>

      <div id="siegeBattleControls" class="siege-battle-controls">
        <button id="siegeBattlePlay" class="siege-btn" ${hasReplay ? "" : "disabled"}>${esc(isClash ? "PLAY CLASH" : "PLAY REPLAY")}</button>
      </div>
    </div>
  `;
}

  function getSlotAction(raw, node, cur, occupant, side = "defender") {
  const status = getSiegeStatus(node);
  const youFaction = normFaction(getYouFaction(raw, node));
  const youUid = getYouUid(raw, node);
  const ownerFaction = getNodeOwnerFaction(node);
  const attackerFaction = normFaction(cur?.attackerFaction || "");
  const hasForming = status === "FORMING";
  const hasRunning = status === "RUNNING";
  const hasActiveSiege = hasForming || hasRunning;
  const youWatching = isYouWatching(raw, node);

  if (occupant) {
    const occUid = String(occupant?.uid || "").trim();

    if (side === "attacker") {
      return {
        clickId: "",
        statusText: occUid && occUid === youUid ? "YOU • JOINED" : "JOINED ASSAULT",
        icon: "⚔️",
        clickable: false
      };
    }

    if (!hasActiveSiege && occUid && occUid === youUid) {
      return {
        clickId: "siegeUnwatch",
        statusText: "YOUR SLOT • TAP TO LEAVE",
        icon: "🛡️",
        clickable: true
      };
    }

    return {
      clickId: "",
      statusText: "WATCHING",
      icon: "🛡️",
      clickable: false
    };
  }

  if (side === "attacker") {
    if (hasForming && attackerFaction && youFaction === attackerFaction) {
      return {
        clickId: "siegeJoin",
        statusText: "AVAILABLE • TAP TO JOIN",
        icon: "⚔️",
        clickable: true
      };
    }

    return {
      clickId: "",
      statusText: "AVAILABLE",
      icon: "⚔️",
      clickable: false
    };
  }

  if (!hasActiveSiege && ownerFaction && youFaction === ownerFaction && !youWatching) {
    return {
      clickId: "siegeWatch",
      statusText: "AVAILABLE • TAP TO JOIN",
      icon: "+",
      clickable: true
    };
  }

  return {
    clickId: "",
    statusText: "AVAILABLE",
    icon: "+",
    clickable: false
  };
  }

  function ensureModal() {
    if (qs("siegeBack")) return;

    const wrap = document.createElement("div");
    wrap.id = "siegeBack";
    wrap.style.cssText = `
      position:fixed; inset:0; display:none; z-index:2147483647;
      background:rgba(0,0,0,.66);
      align-items:center; justify-content:center;
      padding: calc(env(safe-area-inset-top,0px) + 12px) 10px calc(env(safe-area-inset-bottom,0px) + 16px);
      box-sizing:border-box;
    `;
    wrap.innerHTML = `
      <div id="siegeModal" style="
        width:min(92vw,460px);
        max-height:min(86vh,760px);
        overflow:hidden;
        display:flex; flex-direction:column;
        background:rgba(15,16,22,.98);
        border:1px solid rgba(255,255,255,.10);
        border-radius:18px;
        box-shadow:0 20px 60px rgba(0,0,0,.45);
      ">
        <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 14px 10px;border-bottom:1px solid rgba(255,255,255,.08)">
          <div>
            <div style="font-weight:800;font-size:17px">Edge of the Chain</div>
            <div id="siegeSub" style="opacity:.72;font-size:12px">Siege Participation - control node</div>
          </div>
          <button id="closeSiege" style="
            border:0; border-radius:10px; padding:8px 10px; cursor:pointer;
            background:rgba(255,255,255,.08); color:#fff;
          ">✕</button>
        </div>
        <div id="siegeRoot" style="flex:1 1 auto;min-height:0;padding:10px;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;"></div>
        <div id="siegeActions" class="siege-actionbar" style="display:flex;gap:8px;flex-wrap:wrap;padding:10px 12px;border-top:1px solid rgba(255,255,255,.08)">
          <button id="siegeRefresh" class="siege-btn">Refresh</button>
          <button id="siegeWatch" class="siege-btn">Take Watch</button>
          <button id="siegeUnwatch" class="siege-btn">Leave Watch</button>
          <button id="siegeStart" class="siege-btn">Start Siege</button>
          <button id="siegeJoin" class="siege-btn">Join Siege</button>
          <button id="siegeLaunch" class="siege-btn">Launch</button>
          <button id="siegeCTA" class="siege-btn"><img class="siege-cta-icon" src="${SIEGE_P2A_ASSETS.callToArms}" alt="" aria-hidden="true" onerror="this.hidden=true"><span class="siege-cta-label">Call to Arms</span></button>
          <button id="siegeNext" class="siege-btn">Next Fight</button>
        </div>
        <div class="siege-hint-stack">
          <div id="siegeActionHint" class="siege-hint"></div>
          <div id="siegeResultHint" class="siege-hint">${SIEGE_ACTION_HINTS.result}</div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const style = document.createElement("style");
    style.textContent = `
      .siege-btn{
        border:0; border-radius:12px; padding:10px 12px; cursor:pointer;
        background:rgba(255,255,255,.08); color:#fff; font-weight:700;
      }
      .siege-btn:hover{ background:rgba(255,255,255,.14); }
      .siege-btn[hidden]{ display:none !important; }
      .siege-btn:disabled{
        opacity:.58;
        pointer-events:none;
      }
      .siege-btn.is-busy{
        background:rgba(255,255,255,.16);
      }
      .siege-actionbar{
        flex:0 0 auto;
        background:rgba(15,16,22,.98);
      }
      .siege-actionbar .siege-btn{
        min-height:38px;
      }
      .siege-card{
        border:1px solid rgba(255,255,255,.08);
        background:rgba(255,255,255,.03);
        border-radius:8px;
        padding:10px 12px;
        margin-bottom:8px;
      }
      .siege-command-shell{
        border-radius:8px;
        background-color:rgba(10,12,22,.92);
        background-image:linear-gradient(180deg,rgba(8,10,18,.42),rgba(8,10,18,.94)),url(${SIEGE_P2A_ASSETS.frontlineHeader});
        background-size:cover;
        background-position:center;
        padding:12px;
      }
      .siege-command-header{
        position:relative;
        isolation:isolate;
        overflow:hidden;
        border-radius:inherit;
      }
      .siege-command-header .siege-command-overlay{
        position:absolute;
        inset:0;
        z-index:0;
        pointer-events:none;
        border-radius:inherit;
        background:
          linear-gradient(180deg,var(--siege-edge-top),transparent 24px),
          radial-gradient(ellipse 20% 56% at 0 0, var(--siege-edge-glow), transparent 74%),
          radial-gradient(ellipse 20% 56% at 100% 0, var(--siege-edge-glow), transparent 74%);
        box-shadow:
          inset 0 0 0 1px var(--siege-edge-line),
          inset 0 0 26px var(--siege-edge-soft);
      }
      .siege-command-overlay--hot{
        --siege-edge-glow:rgba(255,152,80,.23);
        --siege-edge-line:rgba(255,142,72,.56);
        --siege-edge-soft:rgba(255,96,64,.15);
        --siege-edge-top:rgba(255,142,72,.09);
      }
      .siege-command-overlay--live{
        --siege-edge-glow:rgba(255,92,92,.23);
        --siege-edge-line:rgba(255,92,92,.56);
        --siege-edge-soft:rgba(255,72,72,.15);
        --siege-edge-top:rgba(255,92,92,.09);
      }
      .siege-command-overlay--cooldown{
        --siege-edge-glow:rgba(88,200,255,.20);
        --siege-edge-line:rgba(112,212,255,.50);
        --siege-edge-soft:rgba(88,190,255,.13);
        --siege-edge-top:rgba(112,212,255,.08);
      }
      .siege-command-overlay--fortified{
        --siege-edge-glow:rgba(82,220,165,.20);
        --siege-edge-line:rgba(96,230,180,.50);
        --siege-edge-soft:rgba(72,205,150,.13);
        --siege-edge-top:rgba(96,230,180,.08);
      }
      .siege-command-header > :not(.siege-command-overlay){
        position:relative;
        z-index:1;
      }
      .siege-command-top{
        display:flex;
        justify-content:space-between;
        gap:10px;
        align-items:flex-start;
      }
      .siege-command-node{
        min-width:0;
      }
      .siege-command-kicker{
        font-size:10px;
        line-height:1;
        letter-spacing:.08em;
        text-transform:uppercase;
        opacity:.62;
        font-weight:800;
      }
      .siege-command-name{
        margin-top:4px;
        font-size:16px;
        line-height:1.12;
        font-weight:900;
        color:#f6f8ff;
        overflow-wrap:anywhere;
      }
      .siege-command-pills{
        display:flex;
        flex-wrap:wrap;
        justify-content:flex-end;
        gap:6px;
      }
      .siege-command-copy{
        margin-top:8px;
        font-size:12px;
        line-height:1.32;
        opacity:.86;
      }
      .siege-command-meta{
        display:flex;
        flex-wrap:wrap;
        gap:6px;
        margin-top:9px;
      }
      .siege-kv{
        display:flex;
        justify-content:space-between;
        align-items:flex-start;
        gap:10px;
        margin:4px 0;
      }
      .siege-list{
        margin:6px 0 0;
        padding-left:18px;
        opacity:.92;
      }
      .siege-muted{
        opacity:.68;
        font-size:12px;
      }
      .siege-row{
        display:flex;
        flex-wrap:wrap;
        gap:8px;
      }
      .siege-pill{
        padding:6px 8px;
        border-radius:999px;
        font-size:12px;
        background:rgba(255,255,255,.07);
        border:1px solid rgba(255,255,255,.08);
      }
      .siege-note{
        margin-top:8px;
        font-size:12px;
        line-height:1.35;
        opacity:.82;
      }
      .siege-hint-stack{
        display:grid;
        gap:6px;
        padding:0 12px 12px;
      }
      .siege-hint{
        font-size:12px;
        line-height:1.35;
        white-space:pre-line;
        color:rgba(221,238,255,.82);
        padding:8px 10px;
        border-radius:12px;
        border:1px solid rgba(255,255,255,.08);
        background:rgba(255,255,255,.03);
      }

      .siege-battle-card{
        padding:10px;
      }
      .siege-battle-head{
        display:flex;
        justify-content:space-between;
        align-items:flex-start;
        gap:10px;
        margin-bottom:8px;
      }
      .siege-battle-title{
        font-weight:800;
        font-size:15px;
        line-height:1.1;
      }
      .siege-battle-badge{
        padding:6px 10px;
        border-radius:999px;
        font-size:11px;
        font-weight:800;
        letter-spacing:.8px;
        border:1px solid rgba(255,255,255,.10);
      }
      .siege-battle-badge.idle{
        color:#cfd6e4;
        background:rgba(255,255,255,.06);
      }
      .siege-battle-badge.ready{
        color:#00eaff;
        background:rgba(0,234,255,.10);
        border-color:rgba(0,234,255,.28);
        box-shadow:0 0 16px rgba(0,234,255,.12);
      }
      .siege-battle-meta{
        display:flex;
        flex-wrap:wrap;
        gap:6px;
        margin-bottom:8px;
        padding:7px 8px;
        border:1px solid rgba(255,255,255,.10);
        border-radius:8px;
        background:linear-gradient(135deg,rgba(12,15,26,.82),rgba(22,25,38,.62));
      }
      .siege-battle-stage{
        background-color:rgba(8,10,18,.94);
        background-image:linear-gradient(180deg,rgba(8,10,18,.30),rgba(8,10,18,.82)),url(${SIEGE_P2A_ASSETS.duelReplayStage});
        background-size:cover;
        background-position:center;
        position:relative;
        min-height:132px;
        height:132px;
        border-radius:8px;
        overflow:hidden;
        margin-bottom:8px;
        border:1px solid rgba(255,255,255,.08);
        display:flex
        align-items:center
        justify-content:center
      }
      .siege-battle-stage .ah-siege-viewer-root,
      .siege-battle-stage #ah-siege-stage,
      .siege-battle-stage #ah-siege-stage-bg{
        background:transparent !important;
      }
      .siege-battle-stage #ah-siege-stage canvas{
        opacity:0;
        pointer-events:none;
      }
      .siege-battle-stage-empty{
        text-align:center;
        padding:16px;
        font-weight:700;
        line-height:1.4;
        opacity:.92;
      }
      .siege-battle-controls{
        display:flex;
        flex-wrap:wrap;
        gap:8px;
      }

      .siege-feed-list{
        display:flex;
        flex-direction:column;
        gap:8px;
        max-height:220px;
        overflow:auto;
      }
      .siege-feed-item{
        padding:9px 10px;
        border-radius:12px;
        background:rgba(255,255,255,.035);
        border:1px solid rgba(255,255,255,.06);
      }
      .siege-feed-meta{
        display:flex;
        flex-wrap:wrap;
        gap:6px;
        align-items:center;
        margin-bottom:5px;
      }
      .siege-feed-kind,
      .siege-feed-time,
      .siege-feed-name,
      .siege-feed-faction{
        font-size:11px;
        line-height:1;
        padding:4px 7px;
        border-radius:999px;
        background:rgba(255,255,255,.07);
        border:1px solid rgba(255,255,255,.08);
        opacity:.92;
      }
      .siege-feed-text{
        font-size:13px;
        line-height:1.35;
        opacity:.95;
      }

      .siege-vs-header {
        background-color:rgba(8,10,18,.9);
        background-image:linear-gradient(90deg,rgba(8,10,18,.76),rgba(8,10,18,.42),rgba(8,10,18,.76)),url(${SIEGE_P2A_ASSETS.factionClash});
        background-size:cover;
        background-position:center;
        display:flex;
        align-items:center;
        justify-content:center;
        gap:10px;
        padding:10px 8px;
        margin-bottom:8px;
        border:1px solid rgba(255,255,255,.08);
        border-radius:8px;
        background:linear-gradient(90deg, rgba(0,255,255,0.07), rgba(255,0,255,0.07));
        font-size:15px;
        font-weight:800;
        text-transform:uppercase;
        letter-spacing:.04em;
      }
      .siege-faction {
        display:flex;
        align-items:center;
        gap:8px;
      }
      .siege-faction-short {
        font-size:22px;
        font-weight:900;
        letter-spacing:.08em;
        line-height:1;
      }
      .siege-faction-full {
        font-size:11px;
        opacity:.85;
        letter-spacing:1px;
        margin-top:-2px;
      }
      .vs {
        font-size:16px;
        color:#fff;
        opacity:.75;
        padding:0 4px;
      }

      .siege-defender-slots {
        margin:8px 0;
        padding:10px;
        background:rgba(10,12,22,0.9);
        border:1px solid rgba(0,234,255,0.22);
        border-radius:8px;
      }
      .slots-title {
        text-align:center;
        font-size:12px;
        font-weight:800;
        color:#00eaff;
        margin-bottom:6px;
        letter-spacing:.06em;
      }
      .slots-grid {
        display:grid;
        grid-template-columns:repeat(4, minmax(0, 1fr));
        gap:6px;
      }
      .defender-slot {
        background:rgba(255,255,255,0.03);
        border:1px solid rgba(255,255,255,0.15);
        border-radius:8px;
        padding:8px 6px;
        text-align:center;
        min-height:72px;
        display:flex;
        flex-direction:column;
        align-items:center;
        justify-content:center;
        transition:all 0.2s;
      }
      .defender-slot.clickable {
        cursor:pointer;
      }
      .defender-slot.clickable:hover {
        transform:translateY(-1px);
        box-shadow:0 0 20px rgba(0,255,170,0.5);
      }
      .defender-slot.occupied {
        border-color:#00ffaa;
        box-shadow:0 0 15px rgba(0,255,170,0.18);
      }
      .defender-slot.empty {
        border-style:dashed;
        opacity:0.75;
      }
      .slot-icon { font-size:20px; margin-bottom:4px; }
      .siege-slot-icon-image { width:48px; height:48px; object-fit:contain; pointer-events:none; }
      .siege-attacker-role-icon { width:32px; height:32px; object-fit:contain; pointer-events:none; vertical-align:middle; margin-right:5px; }
      .siege-btn .siege-cta-icon { width:20px; height:20px; object-fit:contain; pointer-events:none; vertical-align:middle; margin-right:4px; }
      .siege-btn .siege-cta-label { vertical-align:middle; }
      .slot-name { font-weight:700; font-size:11px; line-height:1.12; color:#fff; overflow-wrap:anywhere; }
      .slot-status { font-size:9px; line-height:1.1; opacity:.7; }
      .slot-fatigue{
        margin-top:5px;
        font-size:10px;
        font-weight:800;
        letter-spacing:.04em;
        color:#c9fff0;
      }
      .siege-pill-fatigue{
        opacity:.88;
        font-size:11px;
      }

      .status-badge {
        text-align:center;
        padding:10px 24px;
        margin:8px 0 16px;
        font-size:18px;
        font-weight:900;
        letter-spacing:2px;
        border-radius:999px;
        background:rgba(255,50,50,0.15);
        border:2px solid #ff3366;
        color:#ff3366;
        text-shadow:0 0 15px #ff3366;
        animation:pulse 2s infinite;
      }
      @keyframes pulse {
        0%, 100% { opacity:1; transform:scale(1); }
        50% { opacity:0.85; transform:scale(1.03); }
      }
      @media (max-width:420px){
      .siege-command-top{
          flex-direction:column;
        }
        .siege-command-pills{
          justify-content:flex-start;
        }
        .siege-actionbar .siege-btn{
          flex:1 1 calc(50% - 8px);
          padding:9px 8px;
        }
        .siege-battle-summary{
          gap:6px;
        }
        .siege-battle-stage{
          min-height:112px;
          height:112px;
        }
        .slots-grid{
          grid-template-columns:repeat(2, minmax(0, 1fr));
        }
      }
    `;
    document.head.appendChild(style);

    qs("closeSiege").onclick = close;
    wrap.addEventListener("click", (e) => {
      if (e.target === wrap) close();
    });

    qs("siegeRefresh").onclick = () => {
      if (_busy) return;
      setBusyState(true, "siegeRefresh", "Refreshing...");
      loadState(true).finally(() => setBusyState(false));
    };

    qs("siegeWatch").onclick = () => act("/webapp/siege/watch", "siege_watch", {
      btnId: "siegeWatch",
      busyLabel: "Taking Watch..."
    });

    qs("siegeUnwatch").onclick = () => act("/webapp/siege/unwatch", "siege_unwatch", {
      btnId: "siegeUnwatch",
      busyLabel: "Leaving Watch..."
    });

    qs("siegeStart").onclick = () => act("/webapp/siege/start", "siege_start", {
      btnId: "siegeStart",
      busyLabel: "Starting..."
    });

    qs("siegeJoin").onclick = () => act("/webapp/siege/join", "siege_join", {
      btnId: "siegeJoin",
      busyLabel: "Joining..."
    });

    qs("siegeLaunch").onclick = () => act("/webapp/siege/launch", "siege_launch", {
      btnId: "siegeLaunch",
      busyLabel: "Launching..."
    });

    qs("siegeCTA").onclick = () => act("/webapp/siege/cta", "siege_cta", {
      btnId: "siegeCTA",
      busyLabel: "Calling...",
      successAlert: "Call to Arms sent."
    });

    qs("siegeNext").onclick = () => act("/webapp/siege/next", "siege_next", {
      btnId: "siegeNext",
      busyLabel: "Processing..."
    });

    resetActionBar();
  }

  function open() {
    ensureModal();
    setInlineResultHint("");
    const back = qs("siegeBack");
    if (back) back.style.display = "flex";
    window.navOpen?.("siegeBack",{isOpen:()=>back?.style.display==="flex",close,fallback:false});
    loadState();
  }

  function close() {
    setInlineResultHint("");
    cleanupBattleStage();
    const el = qs("siegeBack");
    if (el) el.style.display = "none";
    window.navClose?.("siegeBack");
  }

  function render(raw) {
    _lastRaw = raw || null;

    const root = qs("siegeRoot");
    if (!root) return;

    cleanupBattleStage();

    const fail = findFailure(raw);
    if (fail) {
      const reason = fail.reason || "UNKNOWN";
      if (qs("siegeSub")) qs("siegeSub").textContent = "Siege Participation - control node";
      root.innerHTML = `
        <div class="siege-card">
          Failed to load siege state.<br>
          <span class="siege-muted">${esc(reason)}</span>
        </div>
      `;
      resetActionBar();
      return;
    }

    const out = unwrap(raw) || {};
    const node = getNode(raw);
    promoteFactionTruth(out?.you?.faction || out?.youFaction || node?.youFaction || "");

    const cur = getCurrentSiege(node);
    const status = getSiegeStatus(node);
    const defenders = defendersList(node);
    const attackers = attackersList(node);
    const curDefs = curDefendersList(node);
    const fights = fightsList(node);
    const feed = siegeFeedList(node);
    const ownerFaction = getNodeOwnerFaction(node);
    const neutral = !ownerFaction;
    const ownerText = factionLabel(ownerFaction);
    const watchText = `${guardUsed(node)} / ${guardMax(node)}`;
    const cooldownText = cooldownLabel(node);
    const nodeName = String(node?.name || node?.nodeName || node?.title || node?.nodeId || "Edge of the Chain").trim() || "Edge of the Chain";
    const ux = getNodeUx(raw, node);
    const overlayKey = resolveSiegeOverlayKey(raw);
    const overlayHtml = overlayKey
      ? `<div class="siege-command-overlay siege-command-overlay--${overlayKey}" aria-hidden="true"></div>`
      : "";

    if (qs("siegeSub")) qs("siegeSub").textContent = `Siege Participation - ${ux.displayLabel} / ${ux.actionHint}`;

    const factionShort = (f) => {
      const key = normFaction(f);
      const map = { rb: "RB", ew: "EW", pb: "PB", ih: "IH" };
      return map[key] || (key ? key.slice(0, 2).toUpperCase() : "??");
    };
    const factionClass = (f) => `faction-${normFaction(f)}`;

    const leftFactionFull = cur ? factionLabel(cur.attackerFaction || "") : (neutral ? "Neutral" : ownerText);
    const rightFactionFull = cur ? factionLabel(cur.defenderFaction || "") : "Neutral";
    const leftShort = factionShort(cur ? cur.attackerFaction : (neutral ? "" : ownerFaction));
    const rightShort = factionShort(cur ? cur.defenderFaction : "");
    const leftClass = factionClass(cur ? cur.attackerFaction : (neutral ? "" : ownerFaction));
    const rightClass = factionClass(cur ? cur.defenderFaction : "");

    const maxSlots = guardMax(node);
    const hasForming = status === "FORMING";
    const slotMode = hasForming ? "attacker" : "defender";
    const slotPool = slotMode === "attacker" ? attackers : defenders;
    const slotsHTML = Array.from({ length: maxSlots }, (_, i) => {
      const occupant = slotPool[i];
      const slotCfg = getSlotAction(raw, node, cur, occupant, slotMode);
      const clickHtml = slotCfg.clickId
        ? ` onclick="document.getElementById('${slotCfg.clickId}')?.click()"`
        : "";

      const slotIconHtml = slotMode === "defender"
        ? `<img class="siege-slot-icon-image" src="${SIEGE_P2A_ASSETS[occupant ? "watchSlotDefender" : "watchSlotEmpty"]}" alt="" aria-hidden="true" onerror="this.hidden=true">`
        : `<div class="slot-icon">${esc(slotCfg.icon || (slotMode === "attacker" ? "A" : "+"))}</div>`;

      if (occupant) {
        const fatigueText = fatigueSuffix(occupant);
        return `
          <div class="defender-slot occupied ${slotCfg.clickable ? "clickable" : ""}"${clickHtml}>
            ${slotIconHtml}
            <div class="slot-name">${esc(occupant.name || occupant.displayName || occupant.uid || "Unknown")}</div>
            <div class="slot-status">${esc(slotCfg.statusText || (slotMode === "attacker" ? "JOINED ASSAULT" : "WATCHING"))}</div>
            ${fatigueText ? `<div class="slot-fatigue">${esc(fatigueText)}</div>` : ""}
          </div>
        `;
      }

      return `
        <div class="defender-slot empty ${slotCfg.clickable ? "clickable" : ""}"${clickHtml}>
          ${slotIconHtml}
          <div class="slot-name">EMPTY SLOT</div>
          <div class="slot-status">${esc(slotCfg.statusText || "AVAILABLE")}</div>
        </div>
      `;
    }).join("");

    const slotCountText = `${Math.min(slotPool.length, maxSlots)}/${maxSlots}`;
    const slotsTitleReadable = slotMode === "attacker"
      ? `${String(ux.actionHint || "Join siege").toUpperCase()} - ASSAULT SLOTS ${slotCountText}`
      : `${String(ux.actionHint || "Hold").toUpperCase()} - WATCH SLOTS ${slotCountText}`;
    const slotsNote = slotMode === "attacker"
      ? "Fill assault slots before launch to strengthen the push."
      : neutral
        ? "This node is open. Pressure here can start the claim."
        : "Keep watch slots filled to hold the frontline.";
    const valueLabel = uxValueLabel(ux.valueTier);
    const statusPillStyle = `display:inline-flex;align-items:center;justify-content:center;min-height:24px;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;${uxStatusStyle(ux.displayStatus)}`;
    const actionPillStyle = "display:inline-flex;align-items:center;justify-content:center;min-height:24px;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;background:rgba(120,255,220,.12);border:1px solid rgba(120,255,220,.22);color:#dffff3;";
    const valuePillStyle = `display:inline-flex;align-items:center;justify-content:center;min-height:20px;padding:3px 8px;border-radius:999px;font-size:10px;font-weight:800;${uxValueStyle(ux.valueTier)}`;
    const frontlineMetaHtml = [
      `Owner: ${ownerText}`,
      `Watch: ${watchText}`,
      `Cooldown: ${cooldownText}`,
    ].map((text) => `<span class="siege-pill">${esc(text)}</span>`).join("");
    const rosterTitle = slotMode === "attacker" ? "Assault roster" : "Watch roster";
    const rosterEmptyText = slotMode === "attacker"
      ? "No attackers committed yet."
      : neutral
        ? "No watch roster yet. Neutral node."
        : "No defenders assigned yet.";
    const rosterHtml = slotPool.length
      ? `<ul class="siege-list">${slotPool.map(x => `<li>${esc(x?.name || x?.displayName || x?.uid || "Unknown")}${fatigueSuffix(x) ? ` - ${esc(fatigueSuffix(x))}` : ""}</li>`).join("")}</ul>`
      : `<div class="siege-muted">${esc(rosterEmptyText)}</div>`;
    const attackersHtml = attackers.length
      ? `<div class="siege-row">${attackers.map(x => `<span class="siege-pill">${esc(x?.name || x?.displayName || x?.uid || "Unknown")}${x?.alive === false ? " OUT" : ""}</span>`).join("")}</div>`
      : `<div class="siege-muted">No attackers yet.</div>`;
    const curDefsHtml = curDefs.length
      ? `<div class="siege-row">${curDefs.map(x => `<span class="siege-pill">${esc(x?.name || x?.displayName || x?.uid || "Unknown")}${x?.alive === false ? " OUT" : ""}</span>${fatigueSuffix(x) ? `<span class="siege-pill siege-pill-fatigue">${esc(fatigueSuffix(x))}</span>` : ""}`).join("")}</div>`
      : `<div class="siege-muted">${neutral ? "Neutral node. Defenders may stay empty." : "Defenders will lock in on launch."}</div>`;
    const fightsHtml = fights.length
      ? `<ul class="siege-list">${fights.slice(-8).reverse().map(f => `<li>Fight ${Number(f?.fightNo || 0)} - winner: ${esc(f?.winnerName || f?.winnerUid || "-")}</li>`).join("")}</ul>`
      : `<div class="siege-muted">No fights resolved yet.</div>`;
    const frontlineStateHtml = cur ? `
        <div class="siege-kv"><strong>Phase</strong><span>${esc(ux.displayLabel)}</span></div>
        <div class="siege-kv"><strong>Attacker</strong><span>${esc(factionLabel(cur.attackerFaction))}</span></div>
        <div class="siege-kv"><strong>Defender</strong><span>${esc(cur.defenderFaction ? factionLabel(cur.defenderFaction) : "Neutral")}</span></div>
        <div class="siege-kv"><strong>Fight</strong><span>${Number(cur.currentFight || 0)}</span></div>
        <div style="margin-top:10px;font-weight:700">Attackers</div>
        ${attackersHtml}
        <div style="margin-top:10px;font-weight:700">Defenders in siege</div>
        ${curDefsHtml}
        <div style="margin-top:10px;font-weight:700">Fight history</div>
        ${fightsHtml}
      ` : `
        <div class="siege-kv"><strong>Phase</strong><span>${esc(ux.displayLabel)}</span></div>
        <div class="siege-kv"><strong>Owner</strong><span>${esc(ownerText)}</span></div>
        <div class="siege-kv"><strong>Action</strong><span>${esc(ux.actionHint)}</span></div>
        <div class="siege-muted">No active siege.</div>
      `;

    root.innerHTML = `
      <div class="siege-card siege-command-shell">
        <div class="siege-command-header">
          ${overlayHtml}
          <div class="siege-command-top">
          <div class="siege-command-node">
            <div class="siege-command-kicker">Node</div>
            <div class="siege-command-name">${esc(nodeName)}</div>
          </div>
          <div class="siege-command-pills">
            <span style="${statusPillStyle}">${esc(ux.displayLabel)}</span>
            <span style="${actionPillStyle}">${esc(ux.actionHint)}</span>
            ${valueLabel ? `<span style="${valuePillStyle}">${esc(valueLabel)}</span>` : ""}
          </div>
        </div>
        <div class="siege-command-copy">${esc(`${ux.statusText} ${ux.reasonText}`)}</div>
          <div class="siege-command-meta">
            ${frontlineMetaHtml}
          </div>
        </div>
      </div>

      <div class="siege-vs-header">
        <div class="siege-faction ${leftClass}">
          <span class="siege-faction-short">${esc(leftShort)}</span>
          <div><span class="siege-faction-full ${leftClass}">${esc(leftFactionFull)}</span></div>
        </div>
        <div class="vs">VS</div>
        <div class="siege-faction ${rightClass}">
          <div><span class="siege-faction-full ${rightClass}">${esc(rightFactionFull)}</span></div>
          <span class="siege-faction-short">${esc(rightShort)}</span>
        </div>
      </div>

      ${renderBattlePanelHTML(raw, node, cur)}

      <div class="siege-defender-slots">
        <div class="slots-title">${esc(slotsTitleReadable)}</div>
        <div class="siege-muted" style="text-align:center;margin-bottom:10px;">${esc(slotsNote)}</div>
        <div class="slots-grid">
          ${slotsHTML}
        </div>
      </div>

      <div class="siege-card">
        <div style="font-weight:800;margin-bottom:6px">Frontline state</div>
        ${frontlineStateHtml}
        <div style="margin-top:10px;font-weight:700">${esc(rosterTitle)}</div>
        ${rosterHtml}
      </div>

      ${renderFeedHTML(feed)}
    `;

    const battlePlayBtn = qs("siegeBattlePlay");
    if (battlePlayBtn) {
      battlePlayBtn.onclick = async () => {
        const replay = getBattleReplay(raw, node, cur);
        if (!replay) {
          showAlert("No replay yet.");
          return;
        }

        const stage = qs("siegeBattleStage");
        if (!stage) return;

        if (!window.SiegePixi) {
          showAlert("siege_pixi.js not loaded.");
          return;
        }

        try {
          const isSiegeResolved = status === "FINISHED" || status === "COOLDOWN";
          const clashCount = Array.isArray(replay?.bouts) ? replay.bouts.length : 0;

          await window.SiegePixi.init(stage, { dbg: _dbg, tg: _tg });
          await window.SiegePixi.play(replay, {
            dbg: _dbg,
            clashFinal: isSiegeResolved,
            stepMs: 760,
            introMs: clashCount >= 2 ? 120 : 160,
            clashIntroMs: clashCount === 2 ? 280 : 420,
            clashPauseMs: clashCount === 2 ? 180 : 240,
          });
        } catch (err) {
          if (_dbg) console.warn("[SIEGE][BATTLE PLAY ERR]", err);
          showAlert(`Replay failed: ${err?.message || err}`);
        }
      };
    }

    updateActionBar(raw);
  }

  async function loadState(force = false) {
    if (_busy && !force) return null;

    try {
      const apiPost = getApiPost();
      if (!apiPost) throw new Error("apiPost not ready");

      const out = await apiPost("/webapp/siege/state", {
        nodeId: "edge_of_chain",
        run_id: rid("siege_state")
      });

      if (_dbg) console.log("[SIEGE][STATE RAW]", out);
      render(out);
      return out;
    } catch (err) {
      const root = qs("siegeRoot");
      if (root) {
        root.innerHTML = `
          <div class="siege-card">
            Failed to load siege state.<br>
            <span class="siege-muted">${esc(err?.message || err)}</span>
          </div>
        `;
      }
      if (qs("siegeSub")) qs("siegeSub").textContent = "Siege Participation - control node";
      resetActionBar();
      return null;
    }
  }

  async function act(path, prefix, opts = {}) {
    if (_busy) return;

    const btnId = String(opts.btnId || "");
    const busyLabel = String(opts.busyLabel || "Processing...");
    const successAlert = String(opts.successAlert || "");
    const extraBody = (opts.body && typeof opts.body === "object") ? opts.body : null;

    try {
      const apiPost = getApiPost();
      if (!apiPost) throw new Error("apiPost not ready");

      setBusyState(true, btnId, busyLabel);

      const reqBody = {
        nodeId: "edge_of_chain",
        run_id: rid(prefix),
        ...(extraBody || {})
      };

      const rawOut = await apiPost(path, reqBody);
      if (_dbg) console.log("[SIEGE][ACT RAW]", path, rawOut);

      const fail = findFailure(rawOut);
      if (fail) {
        showAlert(fail.message || `Siege action failed: ${fail.reason || "UNKNOWN"}`);
        return;
      }

      render(rawOut);
      try {
        const leaders =
          rawOut?.leadersMap ||
          rawOut?.data?.leadersMap ||
          rawOut?.state?.leadersMap ||
          null;
        if (leaders && typeof leaders === "object") {
          window.AHMap?.applyLeaders?.(leaders);
        }
      } catch (_) {}

      if (successAlert && (rawOut?.ctaSent || rawOut?.data?.ctaSent)) {
        showAlert(successAlert);
      } else {
        const feedback = buildSiegeSuccessFeedback(prefix, rawOut);
        if (feedback) {
          setInlineResultHint(feedback);
        }
        try { _tg?.HapticFeedback?.impactOccurred?.("light"); } catch (_) {}
      }
    } catch (err) {
      if (_dbg) console.warn("[SIEGE][ERR]", path, err);
      showAlert(`Siege action failed. Refresh and try again.`);
    } finally {
      setBusyState(false);
      const state = await loadState(true);
      try {
        const leaders =
          state?.leadersMap ||
          state?.data?.leadersMap ||
          state?.state?.leadersMap ||
          null;
        if (leaders && typeof leaders === "object") {
          window.AHMap?.applyLeaders?.(leaders);
        } else {
          window.AHMap?.refreshLeaders?.({ force: true, reason: "siege_action" });
        }
      } catch (_) {}
    }
  }

  Siege.init = function ({ apiPost, tg, dbg } = {}) {
    _apiPost =
      (typeof apiPost === "function" && apiPost) ||
      (typeof window.apiPost === "function" && window.apiPost) ||
      (typeof window.S?.apiPost === "function" && window.S.apiPost) ||
      null;

    _tg = tg || window.Telegram?.WebApp || null;
    _dbg = !!dbg;

    if (_dbg) {
      console.log("[SIEGE][INIT]", {
        hasApiPost: typeof _apiPost === "function"
      });
    }

    ensureModal();
    return Siege;
  };

  Siege.open = open;
  Siege.close = close;
  Siege.refresh = loadState;

  window.Siege = Siege;
})();


