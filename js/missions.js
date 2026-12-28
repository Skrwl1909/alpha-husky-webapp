// js/missions.js — WebApp Missions (EXPEDITIONS) UI
// Contract:
//   POST /webapp/missions/state  { run_id }
//   POST /webapp/missions/action { action:"refresh_offers"|"start"|"resolve", tier?, offerId?, run_id }

(function () {
  const esc = (s) => String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

  function rid(prefix = "missions") {
    try { return `${prefix}:${crypto.randomUUID()}`; } catch {
      return `${prefix}:${Date.now()}:${Math.floor(Math.random() * 1e6)}`;
    }
  }

  const el = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  // ===========
  // Assets (Cloudinary mapping for /assets/*)
  // ===========
  const CLOUD_BASE = (window.CLOUDINARY_BASE || "https://res.cloudinary.com/dnjwvxinh/image/upload/");
  const MISSIONS_UI_ICONS = Object.freeze({
    blue_signal_fragment: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1780054311/alpha_ui/icons/blue_event/alpha_icon_blue_signal_fragment_v1_128.png",
    rare_bonus_signal: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1780054311/alpha_ui/icons/blue_event/alpha_icon_rare_bonus_signal_v1_128.png"
  });
  const MISSION_DEBRIEF_LINES = Object.freeze({
    scoutSuccess: Object.freeze([
      "Hostile trace cleared. Route is safe for now.",
      "Clean contact. No second signal detected.",
      "Target dropped before the breach widened."
    ]),
    scoutRough: Object.freeze([
      "Contact broke ugly. Pull back and reset.",
      "Signal resisted the push. We mark it and move.",
      "You made it out. That counts."
    ]),
    wardenSuccess: Object.freeze([
      "Clean return. The Pack marks this one.",
      "The line holds another hour.",
      "Every cleared signal keeps the dark outside."
    ]),
    wardenRough: Object.freeze([
      "Fall back. The front is not won in one push.",
      "The line bent, but it did not break.",
      "You survived the trace. Learn from it."
    ])
  });
  const MISSION_DUEL_MOON_HUNTER_SCOUT_URL = "https://raw.githubusercontent.com/Skrwl1909/alpha-husky-webapp/main/images/bosses/moon_hunter_scout.png";
  const MISSION_DUEL_RUST_MARAUDER_URL = "https://raw.githubusercontent.com/Skrwl1909/alpha-husky-webapp/main/images/bosses/rust_marauder.png";
  const MISSION_DUEL_NAMED_ENEMY_VISUALS = Object.freeze({
    "moon hunter scout": Object.freeze({
      src: MISSION_DUEL_MOON_HUNTER_SCOUT_URL,
      source: "remote Moon Hunter Scout fallback art",
      displayName: "Moon Hunter Scout"
    }),
    "rust marauder": Object.freeze({
      src: MISSION_DUEL_RUST_MARAUDER_URL,
      source: "remote Rust Marauder fallback art",
      displayName: "Rust Marauder"
    })
  });
  const MISSION_DUEL_CORRUPTED_RELAY_URL = "https://raw.githubusercontent.com/Skrwl1909/alpha-husky-webapp/main/images/bosses/enemy_corrupted_relay_v1.png";
  const MISSION_DUEL_CORRUPTED_RELAY_NAME = "Corrupted Relay";
  const MISSION_DUEL_CORRUPTED_RELAY_KEYWORDS = Object.freeze([
    "signal",
    "relay",
    "corrupted",
    "transmission",
    "cache",
    "hostile trace",
    "phantom"
  ]);
const MISSION_DUEL_BOSS_ASSET_MAP = Object.freeze({
  atrium_sentinel: "images/bosses/atrium_sentinel.png",
  core_custodian: "images/bosses/core_custodian.png",
  echo_revenant: "images/bosses/echo_revenant.png",
  flux_scorpion: "images/bosses/flux_scorpion.png",
  gleam_warden: "images/bosses/gleam_warden.png",
  ion_sentry: "images/bosses/ion_sentry.png",
  lunar_myrmidon: "images/bosses/lunar_myrmidon.png",
  neon_goliath: "images/bosses/neon_goliath.png",
  pale_tyrant: "images/bosses/pale_tyrant.png",
  phase_knight: "images/bosses/phase_knight.png",
  shatter_hound: "images/bosses/shatter_hound.png"
});

function missionBossAssetVersion() {
  return textOrEmpty(window.WEBAPP_VER || window.__WEBAPP_VER || window.APP_VERSION || "");
}

function missionBossAssetUrl(path) {
  const base = assetUrl(path);
  if (!base) return "";
  if (/^(?:https?:|data:)/i.test(base)) return base;
  const version = missionBossAssetVersion();
  if (!version) return base;
  return base.includes("?")
    ? `${base}&v=${encodeURIComponent(version)}`
    : `${base}?v=${encodeURIComponent(version)}`;
}

function normalizeMissionBossAssetKey(value) {
  return textOrEmpty(value)
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .trim();
}

function resolveMissionDuelBossAssetVisual(payload, last, enemyBlock) {
  const bossKeys = missionDuelUniqueStrings([
    enemyBlock?.bossAsset,
    enemyBlock?.boss_asset,
    enemyBlock?.visualKey,
    enemyBlock?.visual_key,
    enemyBlock?.key,
    enemyBlock?.code,
    last?.bossAsset,
    last?.boss_asset,
    last?.visualKey,
    last?.visual_key,
    payload?.bossAsset,
    payload?.boss_asset,
    payload?.visualKey,
    payload?.visual_key,
  ]);
  for (const rawKey of bossKeys) {
    const key = normalizeMissionBossAssetKey(rawKey);
    const mappedPath = MISSION_DUEL_BOSS_ASSET_MAP[key];
    if (!mappedPath) continue;
    return {
      src: missionBossAssetUrl(mappedPath),
      source: "local mission boss asset mapping",
      displayName: titleizeWord(key.replaceAll("_", " "))
    };
  }
  return null;
}
  function assetUrl(p) {
    p = String(p || "");
    if (!p) return "";
    if (p.startsWith("http://") || p.startsWith("https://")) return p;
    if (p.startsWith("data:")) return p;
    if (p.startsWith("/assets/")) return CLOUD_BASE + p.slice("/assets/".length);
    return p;
  }

  function missionUiIconUrl(key) {
    return assetUrl(MISSIONS_UI_ICONS[String(key || "")] || "");
  }

  function renderDecorativeIcon(iconKey, className = "") {
    const url = missionUiIconUrl(iconKey);
    if (!url) return "";
    const klass = ["m-ui-icon", className].filter(Boolean).join(" ");
    return `<span class="${klass}" aria-hidden="true"><img src="${esc(url)}" alt="" loading="lazy" decoding="async" onerror="this.parentNode && this.parentNode.remove && this.parentNode.remove();" /></span>`;
  }

  function textOrEmpty(v) {
    if (v == null) return "";
    if (typeof v === "string") return v.trim();
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
    if (typeof v === "boolean") return v ? "Yes" : "No";
    return "";
  }

  function titleizeWord(v) {
    const s = textOrEmpty(v).toLowerCase();
    if (!s) return "";
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function normalizeModifierLabel(v) {
    return textOrEmpty(v);
  }

  function n(v, d = 0) {
    const x = Number(v);
    return Number.isFinite(x) ? x : d;
  }

  function toText(v, fallback = "") {
    const s = textOrEmpty(v);
    return s || String(fallback || "");
  }

  function getStatsPayload(res) {
    if (!res || typeof res !== "object") return null;
    if (res.ok === true && res.data && typeof res.data === "object") return res.data;
    if (res.data && typeof res.data === "object") return res.data;
    if (res.stats && typeof res.stats === "object") return res.stats;
    if (res.state && typeof res.state === "object") return res.state;
    return null;
  }

  // Fallback only when progression_v1 is absent; backend progression_v1 is source of truth when present.
  const SIGNAL_THRESHOLDS = [
    { value: 500, label: "MoonLab Stabilization" },
    { value: 1000, label: "First Wall Break" },
    { value: 1500, label: "Elite Missions Tier I Preview" },
    { value: 2500, label: "Iron Siege Bracket Preview" },
    { value: 3500, label: "Relay Directive Missions Preview" },
    { value: 5000, label: "Deep Signal Interference" },
    { value: 6500, label: "Corrupted Signal Wall" },
    { value: 8000, label: "False Alpha Signal Prestige Wall" },
  ];

  function normalizeBackendThresholds(raw) {
    const list = Array.isArray(raw) ? raw : [];
    const out = [];
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const value = Math.max(0, n(item.value, 0));
      const label = toText(item.label, "");
      if (value > 0 && label) out.push({ value, label });
    }
    return out.length ? out : null;
  }

  function resolveSignalThresholds(raw) {
    if (!raw || typeof raw !== "object") return SIGNAL_THRESHOLDS;
    const fromBackend = normalizeBackendThresholds(raw.thresholds);
    return fromBackend || SIGNAL_THRESHOLDS;
  }

  function getNextThreshold(signalPower, thresholds) {
    const items = Array.isArray(thresholds) && thresholds.length ? thresholds : SIGNAL_THRESHOLDS;
    for (const item of items) {
      if (signalPower < item.value) return item;
    }
    return items[items.length - 1];
  }

  function normalizeBossWallPreview(raw) {
    if (!raw || typeof raw !== "object") return null;
    const boss = (raw.currentBoss && typeof raw.currentBoss === "object") ? raw.currentBoss : {};
    return {
      available: !!raw.available,
      previewOnly: raw.previewOnly !== false,
      isPreview: raw.isPreview !== false,
      currentFloor: Math.max(0, n(raw.currentFloor, 0)),
      highestClearedFloor: Math.max(0, n(raw.highestClearedFloor, 0)),
      maxFloor: Math.max(0, n(raw.maxFloor, 0)),
      sector: Math.max(0, n(raw.sector, 0)),
      sectorFloor: Math.max(0, n(raw.sectorFloor, 0)),
      ready: !!raw.ready,
      cooldownLeftSec: Math.max(0, n(raw.cooldownLeftSec, 0)),
      statusText: toText(raw.statusText, "Syncing"),
      currentBoss: {
        name: toText(boss.name, ""),
        requiredSignalPower: Math.max(0, n(boss.requiredSignalPower, 0)),
        playerSignalPower: Math.max(0, n(boss.playerSignalPower, 0)),
        missingPower: Math.max(0, n(boss.missingPower, 0)),
        status: toText(boss.status, ""),
        rewardPreview: toText(boss.rewardPreview, ""),
        recommendedAction: toText(boss.recommendedAction, ""),
        readyCopy: toText(boss.readyCopy, ""),
        notReadyCopy: toText(boss.notReadyCopy, ""),
      },
    };
  }

  function formatBossPrepStatusFromPreview(preview) {
    if (!preview || !preview.available) return "Syncing";
    const status = toText(preview.currentBoss?.status, "");
    if (status === "cooldown") return "Cooling Down";
    if (status === "ready_preview") return "Ready";
    if (status === "not_ready") return "Locked";
    return toText(preview.statusText, "Preview");
  }

  function normalizeProgressionV1(raw) {
    if (!raw || typeof raw !== "object") return null;

    const breakdown = (raw.breakdown && typeof raw.breakdown === "object") ? raw.breakdown : {};
    const thresholds = resolveSignalThresholds(raw);
    const signalPower = Math.max(0, n(raw.signalPower ?? breakdown.total, 0));
    const fallbackThreshold = getNextThreshold(signalPower, thresholds);
    const wall = (raw.moonlabWall && typeof raw.moonlabWall === "object") ? raw.moonlabWall : {};
    const nextThreshold = Math.max(0, n(raw.nextThreshold, fallbackThreshold.value));
    const missingPower = Math.max(0, n(raw.missingPower, Math.max(0, nextThreshold - signalPower)));

    return {
      signalPower,
      nextThreshold,
      missingPower,
      nextUnlockLabel: toText(raw.nextUnlockLabel, fallbackThreshold.label),
      recommendedAction: toText(raw.recommendedAction, "Complete missions to stabilize your signal."),
      thresholds,
      breakdown: {
        levelPower: Math.max(0, n(breakdown.levelPower, 0)),
        badgePower: Math.max(0, n(breakdown.badgePower, 0)),
        petPower: Math.max(0, n(breakdown.petPower, 0)),
        total: signalPower,
      },
      moonlabWall: {
        available: !!wall.available,
        currentFloor: Math.max(0, n(wall.currentFloor ?? wall.floor, 0)),
        bestFloor: Math.max(0, n(wall.bestFloor, 0)),
        bossName: toText(wall.bossName, ""),
        bossPower: Math.max(0, n(wall.bossPower, 0)),
        bossDanger: Math.max(0, n(wall.bossDanger ?? wall.danger, 0)),
        cooldownLeftSec: Math.max(0, n(wall.cooldownLeftSec ?? wall.cooldown, 0)),
        ready: !!wall.ready,
      },
      nextAlphaGoal: (raw.nextAlphaGoal && typeof raw.nextAlphaGoal === "object") ? raw.nextAlphaGoal : null,
      elitePreviewHints: (raw.elitePreviewHints && typeof raw.elitePreviewHints === "object") ? {
        previewOnly: raw.elitePreviewHints.previewOnly !== false,
        eliteUnlockThreshold: Math.max(0, n(raw.elitePreviewHints.eliteUnlockThreshold, 0)),
        eliteUnlockLabel: toText(raw.elitePreviewHints.eliteUnlockLabel, ""),
        eliteLockedLabel: toText(raw.elitePreviewHints.eliteLockedLabel, "Locked Preview"),
        eliteReadyLabel: toText(raw.elitePreviewHints.eliteReadyLabel, "Read-only Preview"),
        safetyCopy: toText(raw.elitePreviewHints.safetyCopy, "Preview only — standard routes below still handle rewards."),
        source: toText(raw.elitePreviewHints.source, "progression_v1"),
      } : null,
      bossWallPreview: normalizeBossWallPreview(raw.bossWallPreview),
      eliteOperationsPreview: normalizeEliteOperationsPreview(raw.eliteOperationsPreview),
      signalMilestones: (raw.signalMilestones && typeof raw.signalMilestones === "object") ? raw.signalMilestones : null,
    };
  }

  function normalizeEliteOperationsPreview(raw) {
    if (!raw || typeof raw !== "object") return null;
    const safety = (raw.safety && typeof raw.safety === "object") ? raw.safety : {};
    const operations = Array.isArray(raw.operations) ? raw.operations.map((item) => {
      if (!item || typeof item !== "object") return null;
      const requires = (item.requires && typeof item.requires === "object") ? item.requires : {};
      const rewards = Array.isArray(item.rewardPreview)
        ? item.rewardPreview.map((entry) => toText(entry, "")).filter(Boolean)
        : [];
      return {
        key: toText(item.key, ""),
        type: toText(item.type, ""),
        operationType: toText(item.operationType || item.type, ""),
        typeLabel: toText(item.typeLabel, ""),
        impactProfile: toText(item.impactProfile, ""),
        impactPreview: (item.impactPreview && typeof item.impactPreview === "object") ? item.impactPreview : null,
        title: toText(item.title, ""),
        status: toText(item.status, "preview"),
        requires: {
          level: Math.max(0, n(requires.level, 0)),
          signalPower: Math.max(0, n(requires.signalPower, 0)),
          bossWallVisible: requires.bossWallVisible === true,
        },
        rewardPreview: rewards,
        purpose: toText(item.purpose, ""),
        linkedBossKey: item.linkedBossKey ? toText(item.linkedBossKey, "") : null,
        linkedBossName: item.linkedBossName ? toText(item.linkedBossName, "") : null,
        linkedTargetKind: item.linkedTargetKind ? toText(item.linkedTargetKind, "") : null,
        linkedTargetId: item.linkedTargetId ? toText(item.linkedTargetId, "") : null,
        linkedTargetName: item.linkedTargetName ? toText(item.linkedTargetName, "") : null,
        readinessState: toText(item.readinessState, ""),
        readiness: (item.readiness && typeof item.readiness === "object") ? item.readiness : null,
        missingRequirements: Array.isArray(item.missingRequirements) ? item.missingRequirements.map((entry) => toText(entry, "")).filter(Boolean) : [],
        missingLevel: Math.max(0, n(item.missingLevel, 0)),
        missingSignalPower: Math.max(0, n(item.missingSignalPower, 0)),
        startable: item.startable === true,
        startsRealMission: item.startsRealMission === true,
        realRewardsEnabled: item.realRewardsEnabled === true,
        durationSec: Math.max(0, n(item.durationSec, 0)),
        bossPrepProgress: Math.max(0, n(item.bossPrepProgress, 0)),
        bossPrepProgressTotal: Math.max(0, n(item.bossPrepProgressTotal, 0)),
        bossPrepMax: Math.max(1, n(item.bossPrepMax || item.readiness?.bossPrepMax, 3)),
        intel: Math.max(0, n(item.intel || item.bossProgressState?.intel, 0)),
        gateProgress: Math.max(0, n(item.gateProgress || item.bossProgressState?.gateProgress, 0)),
        nextRecommendedAction: toText(item.nextRecommendedAction, ""),
        cta: toText(item.cta, "Preview"),
      };
    }).filter(Boolean) : [];

    return {
      version: toText(raw.version, "p0.9a"),
      status: toText(raw.status, "locked"),
      tier: toText(raw.tier, "Tier I"),
      requiredLevel: Math.max(0, n(raw.requiredLevel, 0)),
      requiredSignalPower: Math.max(0, n(raw.requiredSignalPower, 0)),
      playerLevel: Math.max(0, n(raw.playerLevel, 0)),
      playerSignalPower: Math.max(0, n(raw.playerSignalPower, 0)),
      missingLevel: Math.max(0, n(raw.missingLevel, 0)),
      missingSignalPower: Math.max(0, n(raw.missingSignalPower, 0)),
      isReady: !!raw.isReady,
      lockedReason: raw.lockedReason ? toText(raw.lockedReason, "") : null,
      headline: toText(raw.headline, ""),
      summary: toText(raw.summary, ""),
      recommendedAction: toText(raw.recommendedAction, ""),
      progressSummary: (raw.progressSummary && typeof raw.progressSummary === "object") ? raw.progressSummary : null,
      bossPrepSummary: (raw.bossPrepSummary && typeof raw.bossPrepSummary === "object") ? raw.bossPrepSummary : null,
      operations,
      safety: {
        previewOnly: safety.previewOnly !== false,
        realRewardsEnabled: safety.realRewardsEnabled === true,
        startsRealMission: safety.startsRealMission === true,
      },
    };
  }

  // Fallback when backend progression_v1.elitePreviewHints is absent.
  const ELITE_HUNT_SIGNAL_THRESHOLD_FALLBACK = 1500;

  function resolveEliteUnlockThreshold(progression) {
    const hints = progression?.elitePreviewHints;
    const fromBackend = Math.max(0, n(hints?.eliteUnlockThreshold, 0));
    if (fromBackend > 0) return fromBackend;
    return ELITE_HUNT_SIGNAL_THRESHOLD_FALLBACK;
  }

  function getMoonlabBossPressure(wall) {
    if (!wall || !wall.available) return 0;
    return Math.max(0, n(wall.bossPower, 0), n(wall.bossDanger, 0));
  }

  function formatBossPrepStatus(wall, signalPower) {
    if (!wall || !wall.available) return "Syncing";
    if (Math.max(0, n(wall.cooldownLeftSec, 0)) > 0) return "Cooling Down";
    if (getMoonlabBossPressure(wall) > Math.max(0, n(signalPower, 0))) return "Locked";
    if (wall.ready) return "Ready";
    return "Preview";
  }

  function resolveBossPrepBestMove(wall, signalPower, recommendedAction) {
    const fallback = toText(recommendedAction, "Complete standard routes and strengthen your profile.");
    if (!wall || !wall.available) return fallback;
    if (Math.max(0, n(wall.cooldownLeftSec, 0)) > 0) return fallback;
    if (getMoonlabBossPressure(wall) > Math.max(0, n(signalPower, 0))) {
      return "Build Signal Power before your next MoonLab run.";
    }
    if (wall.ready) return "Enter MoonLab and clear the wall.";
    return fallback;
  }

  function elitePreviewCtaLabel(status, locked) {
    if (locked || status === "Locked") return "Locked Preview";
    if (status === "Ready") return "Read-only Preview";
    return "Preview";
  }

  function normalizeOutcomeTier(last) {
    const direct = textOrEmpty(last?.outcomeTier || last?.outcome_tier);
    if (direct) return direct;
    const result = textOrEmpty(last?.result);
    if (result === "victory") return "Success";
    if (result === "defeat" || result === "failure" || result === "failed") return "Failed";
    return "";
  }

  function normalizeOutcomeTone(outcomeTier) {
    const key = textOrEmpty(outcomeTier).toLowerCase();
    if (key === "critical success") return "critical";
    if (key === "partial success") return "partial";
    if (key === "failed") return "failed";
    return "success";
  }

  function normalizeStatsText(v) {
    if (Array.isArray(v)) {
      const parts = v.map((x) => textOrEmpty(x).toUpperCase()).filter(Boolean);
      return parts.join(" / ");
    }
    return textOrEmpty(v).toUpperCase();
  }

  function normalizePetMatchLabel(last) {
    const direct = textOrEmpty(last?.activePetMatchLabel || last?.petMatchLabel);
    if (direct) return direct;
    const assist = textOrEmpty(last?.activePetAssistLabel || last?.petAssistLabel);
    if (assist) return assist.replace(/\s+match$/i, "");
    const matchKey = textOrEmpty(last?.activePetMatch || last?.petMatch);
    return matchKey ? titleizeWord(matchKey) : "";
  }

  function normalizePercentNumber(v) {
    if (typeof v === "number" && Number.isFinite(v)) return Math.max(0, Math.min(100, Math.round(v)));
    const s = textOrEmpty(v);
    if (!s) return null;
    const m = s.match(/-?\d+/);
    if (!m) return null;
    const n = Number(m[0]);
    if (!Number.isFinite(n)) return null;
    return Math.max(0, Math.min(100, Math.round(n)));
  }

  function normalizeProgressLine(last) {
    const direct = textOrEmpty(last?.progressLine);
    if (direct) return direct;
    const pct = normalizePercentNumber(last?.progressPercent);
    if (pct == null) return "";
    if (pct >= 100 && normalizeOutcomeTone(normalizeOutcomeTier(last)) !== "partial" && normalizeOutcomeTone(normalizeOutcomeTier(last)) !== "failed") {
      return "";
    }
    return `Recovery secured: ${pct}%`;
  }

  function normalizeShortfallLine(last) {
    const direct = textOrEmpty(last?.shortfallLine);
    if (direct) return direct;
    const pct = normalizePercentNumber(last?.shortByPercent);
    return pct == null || pct <= 0 ? "" : `Short by: ${pct}%`;
  }

  function normalizeRareChanceLabel(v) {
    const raw = textOrEmpty(v).replace(/\s+/g, " ").trim();
    if (!raw) return "";
    let core = raw.replace(/\s+chance$/i, "").trim();
    if (core && !/cache/i.test(core) && /vault/i.test(core)) core = `${core} cache`;
    return core;
  }

  function normalizeRecommendedLine(last) {
    const stats = normalizeStatsText(last?.recommendedStatsText || last?.recommendedStatLabels || last?.recommendedStats);
    return stats ? `Recommended: ${stats}` : "";
  }

  function normalizePetFitEffect(last) {
    const direct = textOrEmpty(last?.petFitEffect);
    if (direct) return `Effect: ${direct}`;
    const matchKey = textOrEmpty(last?.activePetMatch || last?.petMatch).toLowerCase();
    if (matchKey === "strong") return "Effect: stronger pet assist";
    if (matchKey === "neutral") return "Effect: steady pet assist";
    if (matchKey === "weak") return "Effect: weaker pet assist";
    return "";
  }

  function normalizeBonusFoundChip(last) {
    if (!(last?.bonusFound || last?.rareHit)) return "";
    const label = textOrEmpty(last?.bonusFoundLabel) || "Rare Cache";
    const details = normalizeRewardList(last?.bonusFoundDetails);
    return details.length
      ? `Bonus found: ${label} (${details.join(", ")})`
      : `Bonus found: ${label}`;
  }

  function normalizeMissionSignalNote(last) {
    if (last?.bonusFound || last?.rareHit) return "";
    const rareHint = normalizeRareChanceLabel(last?.rareHint);
    if (rareHint) return `Route signal: ${rareHint}. Rare Bonus Signal only - route hint, not loot and not stored progress.`;
    return "";
  }

  function normalizeRewardList(v) {
    if (Array.isArray(v)) {
      return v
        .map((item) => {
          if (typeof item === "string") return item.trim();
          if (typeof item === "number" && Number.isFinite(item)) return String(item);
          if (item && typeof item === "object") {
            const label = textOrEmpty(item.label || item.name || item.text || item.value);
            return label;
          }
          return "";
        })
        .filter(Boolean);
    }
    const text = textOrEmpty(v);
    return text ? [text] : [];
  }

  // A settled failure's legacy "No rewards ... mission failed" text is outcome
  // metadata, not an item. Keep every actual granted reward/fragment intact.
  function isMissionNoRewardStatus(value, tone) {
    return tone === "failed" && /^no rewards(?:[.!]?| granted[.!]?|[^\r\n]*mission failed[.!]?)$/i.test(textOrEmpty(value));
  }

  // Standard victory receipts list rolled materials separately from base XP/Bones
  // and structured bonus grants. Only the canonical settled Materials line is
  // projected here; elite/partial already include equivalent structured rewards.
  function missionRouteLoot(last, tone) {
    if (!["success", "critical"].includes(tone) || !normalizeRewardList(last?.recoveredRewards).length
        || last?.eliteMissionReport || last?.eliteOperation || last?.elite_mission_report || last?.elite_operation) return [];
    const raw = textOrEmpty(last?.lootMsg || last?.loot_msg);
    const materialLines = raw.split(/\r?\n/).map(line => line.match(/(?:^|\s)Materials:\s*(.+)$/)).filter(Boolean);
    if (materialLines.length !== 1) return [];
    const labels = materialLines[0][1].split(",").map(label => label.trim());
    // Match the deployed material-roll formatter, without interpreting bonus,
    // chance, no-loot, and miss text as actual awards.
    return labels.every(label => /^\+[1-9]\d* (?:Bones|Scrap|Rune Dust|(?:Weapon|Armor|Fangs|Cloak|Collar|Helmet|Ring|Offhand|Gloves) Shard)$/.test(label))
      ? labels : [];
  }

  function missionRecoveredLines(last, tone) {
    const explicit = normalizeRewardList(last?.recoveredRewards);
    const values = explicit.length ? explicit : [
      ...normalizeRewardList(last?.rewardMsg || last?.reward_msg),
      ...normalizeRewardList(last?.lootMsg || last?.loot_msg),
      ...normalizeRewardList(last?.tokenLootMsg || last?.token_loot_msg),
    ];
    return { lines: values.filter(line => !isMissionNoRewardStatus(line, tone)),
      noRewardStatus: values.some(line => isMissionNoRewardStatus(line, tone)) };
  }

  function splitLastResolveRewards(list) {
    const baseRewards = [];
    const eventRewards = [];
    const extraRecovered = [];

    (Array.isArray(list) ? list : []).forEach((raw) => {
      const item = textOrEmpty(raw);
      if (!item) return;
      const lower = item.toLowerCase();
      if (lower.includes("blue signal fragment")) {
        eventRewards.push(item);
        return;
      }
      if (/\bxp\b/i.test(item) || /\bbones\b/i.test(item)) {
        baseRewards.push(item);
        return;
      }
      extraRecovered.push(item);
    });

    return { baseRewards, eventRewards, extraRecovered };
  }

  function showMissionProgressToast(config, fallbackText) {
    const input = (config && typeof config === "object") ? config : {};
    try {
      if (window.AlphaToast && typeof window.AlphaToast.showProgressSummary === "function") {
        if (window.AlphaToast.showProgressSummary({
          type: input.type || "success",
          title: input.title || "Mission Result",
          lines: Array.isArray(input.lines) ? input.lines.filter(Boolean) : [],
          message: input.message || "",
          meta: input.meta || "",
          ttl: input.ttl || 3900,
        })) {
          return true;
        }
      }
    } catch (_) {}
    if (fallbackText && typeof window.toast === "function") {
      try { window.toast(fallbackText); return true; } catch (_) {}
    }
    return false;
  }

  function pushMissionToastLine(lines, value) {
    const text = textOrEmpty(value).replace(/\s+/g, " ").trim();
    if (!text || lines.includes(text)) return;
    lines.push(text);
  }

  function extractMissionSignalDelta(payload) {
    const progression = normalizeProgressionV1(
      payload?.progression_v1
      || payload?.stats?.progression_v1
      || getStatsPayload(payload)?.progression_v1
      || payload?.progression
    );
    const nextSignal = Math.max(0, n(progression?.signalPower, 0));
    const previousSignal = Math.max(0, n(_progressionV1?.signalPower, 0));
    if (nextSignal > previousSignal && previousSignal > 0) return nextSignal - previousSignal;
    return Math.max(0, n(payload?.signalPowerDelta ?? payload?.signal_power_delta ?? progression?.signalPowerDelta ?? progression?.signal_power_delta, 0));
  }

  function parseMissionRewardTextToLines(lines, value) {
    const entries = normalizeRewardList(value);
    entries.forEach((entry) => {
      const lower = entry.toLowerCase();
      if (!entry) return;
      const xpMatch = entry.match(/xp[^0-9]*([0-9]+)/i);
      if (xpMatch) {
        pushMissionToastLine(lines, `XP +${xpMatch[1]}`);
        return;
      }
      const bonesMatch = entry.match(/bones?[^0-9]*([0-9]+)/i);
      if (bonesMatch) {
        pushMissionToastLine(lines, `Bones +${bonesMatch[1]}`);
        return;
      }
      const signalMatch = entry.match(/signal power[^0-9]*([0-9]+)/i);
      if (signalMatch) {
        pushMissionToastLine(lines, `Signal Power +${signalMatch[1]}`);
        return;
      }
      const cleaned = entry.replace(/^(recovered|reward|loot|drop|found|bonus found)\s*:?\s*/i, "").trim();
      if (cleaned) pushMissionToastLine(lines, `Item found: ${cleaned}`);
    });
  }

  function buildMissionResolveToast(res) {
    const payload = normalizePayload(res) || res || {};
    const last = payload?.lastResolve || payload?.last_resolve || null;
    if (!last || typeof last !== "object") return null;
    const lines = [];
    const fragmentDrop = (res && typeof res === "object") ? (res.mapKeyFragmentDrop || res.map_key_fragment_drop) : null;
    if (fragmentDrop?.awarded === true && String(fragmentDrop.asset || "") === "map_key_fragment") {
      pushMissionToastLine(lines, "Map Key Fragment +1");
    }
    const tone = normalizeOutcomeTone(normalizeOutcomeTier(last));
    const parse = value => parseMissionRewardTextToLines(lines,
      normalizeRewardList(value).filter(line => !isMissionNoRewardStatus(line, tone)));
    parse(last?.recoveredRewards);
    if (!lines.length) parse(last?.rewardMsg || last?.reward_msg);
    if (!lines.length) parse(last?.lootMsg || last?.loot_msg);
    const signalDelta = extractMissionSignalDelta(payload);
    if (signalDelta > 0) pushMissionToastLine(lines, `Signal Power +${signalDelta}`);
    const title = tone === "failed" ? "Mission Failed" : tone === "partial" ? "Partial Success" : "Mission Completed";
    if (!lines.length) {
      const fallback = textOrEmpty(last?.rewardMsg || last?.reward_msg || last?.lootMsg || last?.loot_msg);
      if (fallback && !isMissionNoRewardStatus(fallback, tone)) pushMissionToastLine(lines, fallback);
    }
    // The Field Debrief explains a failure. Do not emit a congratulatory
    // progress/drop toast when the server confirms that nothing was recovered.
    if (tone === "failed" && !lines.length) return null;
    return {
      title,
      type: lines.some((line) => /^Item found:/i.test(line)) ? "drop" : "success",
      lines,
    };
  }
  function missionDebriefOutcome(last) {
    const tier = normalizeOutcomeTier(last);
    if (!textOrEmpty(tier)) return { label: "Resolved", tone: "success", rough: false };
    const tone = normalizeOutcomeTone(tier);
    if (tone === "failed") return { label: "Failed", tone: "failed", rough: true };
    if (tone === "partial") return { label: "Partial", tone: "partial", rough: true };
    if (tone === "critical" || tone === "success") return { label: "Success", tone: tone === "critical" ? "critical" : "success", rough: false };
    return { label: textOrEmpty(tier) || "Resolved", tone: "success", rough: false };
  }

  function missionDebriefPick(list, seedText, salt) {
    const items = Array.isArray(list) ? list.filter(Boolean) : [];
    if (!items.length) return "";
    const seed = hashPlaybackSeed(`${seedText || "mission-debrief"}|${salt || "line"}`);
    return items[Math.abs(seed) % items.length] || items[0];
  }

  function missionDebriefAsset(raw, keys) {
    if (!raw || typeof raw !== "object") return "";
    for (const key of keys) {
      const url = textOrEmpty(raw?.[key]);
      if (url) return assetUrl(url);
    }
    return "";
  }

  function buildMissionDebriefModel(resultData) {
    const payload = normalizePayload(resultData) || resultData || {};
    const last = payload?.lastResolve || payload?.last_resolve || resultData?.lastResolve || resultData?.last_resolve || null;
    if (!last || typeof last !== "object") return null;

    const operation = toText(
      last?.operationName || last?.operation_name || last?.title || last?.name || payload?.missionTitle || payload?.mission_title,
      "Field Operation"
    );
    const outcome = missionDebriefOutcome(last);
    const recovered = missionRecoveredLines(last, outcome.tone);
    const rewards = recovered.lines.slice();
    const fragmentDrop = (resultData && typeof resultData === "object") ? (resultData.mapKeyFragmentDrop || resultData.map_key_fragment_drop) : null;
    if (fragmentDrop?.awarded === true && String(fragmentDrop.asset || "") === "map_key_fragment") {
      rewards.push("Map Key Fragment +1");
    }
    const signalDelta = extractMissionSignalDelta(payload);
    if (signalDelta > 0 && !rewards.some((line) => /signal power/i.test(line))) rewards.push(`Signal Power +${signalDelta}`);

    const seedText = [operation, outcome.label, textOrEmpty(last?.enemyName || last?.enemy_name || last?.targetName || last?.target_name)].join("|");
    const scoutPack = outcome.rough ? MISSION_DEBRIEF_LINES.scoutRough : MISSION_DEBRIEF_LINES.scoutSuccess;
    const wardenPack = outcome.rough ? MISSION_DEBRIEF_LINES.wardenRough : MISSION_DEBRIEF_LINES.wardenSuccess;
    const npcAssets = (payload?.npcAssets && typeof payload.npcAssets === "object") ? payload.npcAssets : {};
    const scoutAvatar = missionDebriefAsset(last, ["scoutAvatar", "scout_avatar", "scoutImage", "scout_image"])
      || missionDebriefAsset(npcAssets, ["scoutAvatar", "scout_avatar", "scoutImage", "scout_image"]);
    const wardenSigil = missionDebriefAsset(last, ["wardenSigil", "warden_sigil", "wardenImage", "warden_image"])
      || missionDebriefAsset(npcAssets, ["wardenSigil", "warden_sigil", "wardenImage", "warden_image"]);

    return {
      visible: true,
      missionName: operation,
      outcome: outcome.label,
      outcomeTone: outcome.tone,
      recoveredText: rewards.join(" - "),
      routeLootText: missionRouteLoot(last, outcome.tone).join(" · "),
      noRewardStatus: recovered.noRewardStatus && rewards.length === 0,
      // This is the returned resolution, not an estimated success chance or
      // a claim that one factor alone caused a loss.
      progressLine: outcome.rough ? normalizeProgressLine(last) : "",
      shortfallLine: outcome.rough ? normalizeShortfallLine(last) : "",
      petFit: outcome.rough ? normalizePetMatchLabel(last) : "",
      petContribution: outcome.rough ? textOrEmpty(last?.activePetContribution || last?.petAssistLine) : "",
      recommended: outcome.rough ? normalizeRecommendedLine(last) : "",
      missedText: outcome.rough ? normalizeRewardList(last?.missedRewards).join(" · ") : "",
      scoutLine: missionDebriefPick(scoutPack, seedText, "scout"),
      wardenLine: missionDebriefPick(wardenPack, seedText, "warden"),
      scoutAvatar,
      wardenSigil,
    };
  }

  const MISSION_DEBRIEF_NPC_ASSETS = {
    scout: {
      label: "SCOUT",
      avatarUrl: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783676038/alpha_ui/missions/mission_npc_scout_avatar.webp"
    },
    warden: {
      label: "WARDEN",
      avatarUrl: "https://res.cloudinary.com/dnjwvxinh/image/upload/v1783676221/alpha_ui/missions/mission_npc_warden_avatar.webp"
    }
  };

  function normalizeMissionDebriefSpeakerKey(value) {
    const key = textOrEmpty(value).trim().toLowerCase();
    return MISSION_DEBRIEF_NPC_ASSETS[key] ? key : "";
  }

  function renderMissionDebriefVoice(speaker, line, fallbackLine) {
    const speakerKey = normalizeMissionDebriefSpeakerKey(speaker);
    const asset = MISSION_DEBRIEF_NPC_ASSETS[speakerKey];
    const label = asset?.label || textOrEmpty(speaker);
    const initial = label.slice(0, 1).toUpperCase();
    return `
      <div class="m-debrief-voice">
        ${asset?.avatarUrl ? `<img class="m-debrief-avatar" src="${esc(asset.avatarUrl)}" alt="" loading="lazy" decoding="async" onerror="this.hidden=true;this.nextElementSibling.hidden=false;this.onerror=null;">` : ""}
        ${asset?.avatarUrl ? `<span class="m-debrief-avatar-fallback" aria-hidden="true" hidden>${esc(initial)}</span>` : ""}
        <div class="m-debrief-copy"><div class="m-report-label">${esc(label)}</div><div class="m-debrief-line">${esc(line || fallbackLine)}</div></div>
      </div>
    `;
  }
  function renderMissionDebriefGate(model) {
    const m = model || buildMissionDebriefModel(_state) || { visible: true, missionName: "Field Operation", outcome: "Resolved", recoveredText: "", scoutLine: "Hostile trace cleared. Route is safe for now.", wardenLine: "Clean return. The Pack marks this one." };
    const tone = textOrEmpty(m?.outcomeTone) || "success";
    const recovered = textOrEmpty(m?.recoveredText);
    const rough = tone === "failed" || tone === "partial";
    const routeIntel = rough && (m?.progressLine || m?.shortfallLine || m?.petFit || m?.petContribution || m?.recommended || m?.missedText);
    const details = routeIntel ? `
      <div class="m-report-section" data-mission-route-intel>
        <div class="m-report-label">Field Intel</div>
        <div class="m-report-values">${esc([m?.progressLine, m?.shortfallLine].filter(Boolean).filter((line, i, a) => a.indexOf(line) === i).join(" · "))}</div>
        ${m?.petFit ? `<div class="m-report-line">Pet fit: <b>${esc(m.petFit)}</b></div>` : ""}
        ${m?.petContribution ? `<div class="m-report-line">${esc(m.petContribution)}</div>` : ""}
        ${m?.recommended ? `<div class="m-report-line">${esc(m.recommended)}</div>` : ""}
        ${m?.missedText ? `<div class="m-report-line">Missed: ${esc(m.missedText)}</div>` : ""}
      </div>` : "";
    const haul = recovered || (m?.noRewardStatus ? "No rewards granted." : "");
    const routeLoot = textOrEmpty(m?.routeLootText);
    const routeLootSection = routeLoot ? `<div class="m-report-section" data-mission-route-loot><div class="m-report-label">Route loot</div><div class="m-report-values">${esc(routeLoot)}</div></div>` : "";
    const next = routeIntel && (m?.petFit || m?.recommended)
      ? "Use this field intel when choosing your next route. Compare the recommended stats and companion fit; rewards are not guaranteed."
      : "Recheck the Command Deck against your live player state. It will surface the next actionable objective from current progression.";

    const field = m.encounter && m.encounter.scene !== "combat" ? m.encounter : null;
    const summary = field ? `
          <div class="m-field-return" data-scene="${esc(field.scene)}" data-tone="${esc(tone)}">
            <div class="m-field-title">${esc(field.title)}</div>
            <strong role="status">${esc(field.tier)}</strong>
          </div>
          ${field.report ? `<div class="m-field-story">${esc(field.report)}</div>` : ""}
          ${haul ? `<div class="m-field-haul"><div class="m-report-label">${rough ? "Rewards" : "Recovered"}</div>
             <strong>${esc(haul)}</strong></div>` : ""}
          ${routeLootSection}
          ${details}
          ${routeIntel ? `<div class="m-debrief-next"><div class="m-debrief-next-label">Next Signal</div><div class="m-debrief-next-copy">${esc(next)}</div></div>` : ""}
    ` : `
          <div class="m-outcome" data-tone="${esc(tone)}">
            <div class="m-outcome-mark" aria-hidden="true"></div>
            <div style="min-width:0;">
              <div class="m-report-title">${esc(tone === "failed" ? "Mission failed" : tone === "partial" ? "Partial success" : "Mission complete")}</div>
              <div class="m-muted">${esc(routeIntel ? (m?.missionName || "Field Operation") : (m?.outcome || "Resolved"))}</div>
            </div>
            <div class="m-outcome-badge" data-tone="${esc(tone)}">${esc(m?.outcome || "Resolved")}</div>
          </div>
          ${!routeIntel ? `<div class="m-report-section"><div class="m-report-label">Operation</div><div class="m-report-values">${esc(m?.missionName || "Field Operation")}</div></div>
          <div class="m-report-section"><div class="m-report-label">Outcome</div><div class="m-report-values">${esc(m?.outcome || "Resolved")}</div></div>` : ""}
          ${haul ? `<div class="m-report-section"><div class="m-report-label">${rough ? "Rewards" : "Recovered"}</div><div class="m-report-values">${esc(haul)}</div></div>` : ""}
          ${routeLootSection}
          ${details}
          ${!routeIntel ? `<div class="m-debrief-voices">
            ${renderMissionDebriefVoice("Scout", m?.scoutLine, "Hostile trace cleared. Route is safe for now.")}
            ${renderMissionDebriefVoice("Warden", m?.wardenLine, "Clean return. The Pack marks this one.")}
          </div>` : ""}
          <div class="m-debrief-next">
            <div class="m-debrief-next-label">Next Signal</div>
            <div class="m-debrief-next-copy">${esc(next)}</div>
          </div>
    `;
    return `
      <div class="m-stage m-stage-debrief">
        <div class="m-card m-debrief-card${field ? " m-field-card" : ""}">
          <div class="m-kicker">Field Debrief</div>
          ${summary}
          ${m.encounter && !prefersReducedMotion() ? '<button class="btn" type="button" data-act="replay_cinematic">Replay cinematic</button>' : ""}
          <div class="m-actions m-debrief-actions">
            <button type="button" class="btn primary m-debrief-next-action" data-act="review_next_move">Review Next Move</button>
            <button type="button" class="btn m-debrief-return" data-act="continue_mission_debrief">Return to Missions</button>
          </div>
        </div>
      </div>
    `;
  }
  function rewardIconKeyFromLabel(label) {
    const lower = textOrEmpty(label).toLowerCase();
    if (!lower) return "";
    if (lower.includes("blue signal fragment")) return "blue_signal_fragment";
    return "";
  }

  function renderTagWithIcon(text, iconKey = "") {
    const label = textOrEmpty(text);
    if (!label) return "";
    return `<span class="m-tag m-tag-with-icon">${renderDecorativeIcon(iconKey, "m-tag-icon")}<span>${esc(label)}</span></span>`;
  }

  function renderClarityHint(opts = {}) {
    const eyebrow = textOrEmpty(opts.eyebrow);
    const title = textOrEmpty(opts.title);
    const body = textOrEmpty(opts.body);
    const tone = textOrEmpty(opts.tone);
    if (!title && !body) return "";
    return `
      <div class="m-clarity${tone ? ` is-${esc(tone)}` : ""}">
        ${renderDecorativeIcon(opts.iconKey, "m-clarity-icon")}
        <div class="m-clarity-copy">
          ${eyebrow ? `<div class="m-clarity-eyebrow">${esc(eyebrow)}</div>` : ""}
          ${title ? `<div class="m-clarity-title">${esc(title)}</div>` : ""}
          ${body ? `<div class="m-clarity-body">${esc(body)}</div>` : ""}
        </div>
      </div>
    `;
  }

  function renderRewardRows(list) {
    const items = Array.isArray(list) ? list.map((item) => textOrEmpty(item)).filter(Boolean) : [];
    if (!items.length) return "";
    return `<div class="m-reward-list">${items.map((item) => {
      const iconKey = rewardIconKeyFromLabel(item);
      return `<div class="m-reward-row">${renderDecorativeIcon(iconKey, "m-reward-icon")}<span class="m-reward-text">${esc(item)}</span></div>`;
    }).join("")}</div>`;
  }

  let _apiPost = null;
  let _tg = null;
  let _dbg = false;

  let _modal = null; // #missionsBack or #missionsModal
  let _root = null;  // #missionsRoot
  let _tick = null;
  let _state = null;
  let _stateLoadedAt = 0;
  let _missionsHelpOpen = false;
  const MISSIONS_STATE_STALE_MS = 10 * 1000;

  let _progressionV1 = null;
  let _progressionStatus = "syncing";
  let _progressionLoadedAt = 0;

  // ✅ start sync guard (prevents "blink back to offers")
  let _pendingStart = null; // { tier, offerId, startedClientSec, durationSec, title, untilMs, rareDrop? }
  let _missionDebriefState = null;
  let _eliteBriefingState = null;
  let _eliteBriefingBusy = false;
  let _eliteTacticalBusy = false;
  let _eliteOperationComplete = null;
  let _eliteOperationDismissedId = "";
  let _eliteDismissBusy = false;
  let _eliteReadyRefreshOperationId = "";
  let _eliteTacticalFeedback = null;
  let _eliteStageHydrationSeq = 0;
  let _eliteStageHydrationPromise = null;
  let _eliteTacticalRequestSeq = 0;
  let _missionDuelPlaybackSeq = 0;
  let _missionsCompactTab = "";
  let _missionsCompactTabManual = false;

  function log(...a) { if (_dbg) console.log("[Missions]", ...a); }

  // === TELEGRAM ANALYTICS HELPER (bezpieczny) ===
  function track(eventName, data = {}) {
    if (typeof window.telegramAnalytics?.trackEvent === "function") {
      window.telegramAnalytics.trackEvent(eventName, data);
    }
    // else { quietly ignore - SDK jeszcze się ładuje }
  }

  // =========================
  // Styles (S&F vibe inside Missions content; + full-screen for #missionsBack)
  // =========================
  function ensureStyles() {
    if (document.getElementById("missions-ui-css")) return;

    const st = document.createElement("style");
    st.id = "missions-ui-css";
    st.textContent = `
      :root{
        /* ✅ ZMIEŃ jeśli pliki są w innym folderze względem index.html */
        --missions-bg: url("mission_bg.webp");
        --missions-wait-bg: url("mission_waiting_bg.webp");
        --missions-dust: url("dust.png");
      }

      #missionsRoot{ display:block !important; }

      /* ✅ FULL SCREEN sheet — Missions feels like its own screen (not a popup) */
      #missionsBack{
        position:fixed !important;
        inset:0 !important;
        z-index: 99999999 !important;
        display:none; /* JS sets display:flex */
        align-items:stretch !important;
        justify-content:stretch !important;
        padding:0 !important;

        /* full-screen background */
        background:
          radial-gradient(circle at 18% 10%, rgba(0,229,255,.10), transparent 55%),
          radial-gradient(circle at 82% 92%, rgba(255,176,0,.10), transparent 58%),
          linear-gradient(to bottom, rgba(6,10,14,.88), rgba(6,10,14,.94)),
          var(--missions-bg);
        background-position:center;
        background-size:cover;
        background-repeat:no-repeat;
      }
      #missionsBack.is-open{ display:flex !important; }

      /* wipe ALL typical modal wrappers inside missionsBack */
      #missionsBack > *,
      #missionsBack .modal,
      #missionsBack .panel,
      #missionsBack .sheet,
      #missionsBack .modal-panel,
      #missionsBack #missionsModal{
        width:100% !important;
        height:100% !important;
        max-width:none !important;
        max-height:none !important;
        margin:0 !important;
        border-radius:0 !important;
        box-shadow:none !important;
        background: transparent !important;
        border:0 !important;

        display:flex !important;
        flex-direction:column !important;
        min-height:0 !important;
      }

      /* content scroll area */
      #missionsBack #missionsRoot{
        flex: 1 1 auto !important;
        min-height:0 !important;
        overflow-y:auto !important;
        -webkit-overflow-scrolling:touch;
        padding: 10px 10px calc(12px + env(safe-area-inset-bottom)) 10px !important;
      }

      /* if you have a bottom button row from index, keep it sticky */
      #missionsBack .btn-row{
        display:none !important;
      }

      /* Base stage (offers screen) */
      #missionsRoot .m-stage{
        position:relative;
        border:1px solid rgba(36,50,68,.95);
        border-radius:16px;
        padding:10px;
        background:
          radial-gradient(circle at 18% 10%, rgba(0,229,255,.10), transparent 55%),
          radial-gradient(circle at 82% 92%, rgba(255,176,0,.10), transparent 58%),
          linear-gradient(to bottom, rgba(6,10,14,.55), rgba(6,10,14,.86)),
          var(--missions-bg);
        background-position:center;
        background-size:cover;
        background-repeat:no-repeat;
        box-shadow:
          0 18px 48px rgba(0,0,0,.62),
          inset 0 1px 0 rgba(255,255,255,.08),
          inset 0 0 0 1px rgba(0,229,255,.06);
        outline:1px solid rgba(0,229,255,.08);
        overflow:hidden;
      }

      /* WAITING mode = whole screen switches background */
      #missionsRoot .m-stage.m-stage-wait{
        background:
          radial-gradient(circle at 18% 10%, rgba(0,229,255,.10), transparent 55%),
          radial-gradient(circle at 82% 92%, rgba(255,176,0,.10), transparent 58%),
          linear-gradient(to bottom, rgba(6,10,14,.55), rgba(6,10,14,.86)),
          var(--missions-wait-bg);
        background-position:center;
        background-size:cover;
        background-repeat:no-repeat;
      }

      #missionsRoot .m-stage::before{
        content:"";
        position:absolute; inset:0;
        pointer-events:none;
        z-index:0;
        background:
          radial-gradient(circle at 50% 40%, rgba(0,0,0,.06), rgba(0,0,0,.56) 78%, rgba(0,0,0,.74) 100%),
          repeating-linear-gradient(
            to bottom,
            rgba(255,255,255,.030),
            rgba(255,255,255,.030) 1px,
            rgba(0,0,0,0) 3px,
            rgba(0,0,0,0) 6px
          );
        opacity:.28;
        mix-blend-mode: overlay;
      }

      #missionsRoot .m-stage::after{
        content:"";
        position:absolute; inset:0;
        pointer-events:none;
        z-index:0;
        background: var(--missions-dust);
        background-size: cover;
        background-position: center;
        opacity: .18;
        mix-blend-mode: screen;
      }

      #missionsRoot .m-stage > *{ position:relative; z-index:1; }

      #missionsRoot .m-card{
        border: 1px solid rgba(255,255,255,.10);
        border-radius: 12px;
        padding: 10px;
        background: rgba(0,0,0,.20);
        color: rgba(255,255,255,.92);
        backdrop-filter: blur(10px);
        box-shadow: 0 12px 28px rgba(0,0,0,.28);
      }

      #missionsRoot .m-title{
        font-weight:900;
        letter-spacing:.2px;
        overflow-wrap:anywhere;
        word-break:break-word;
      }
      #missionsRoot .m-muted{
        opacity:.78;
        font-size:12.5px;
        line-height:1.35;
        overflow-wrap:anywhere;
        word-break:break-word;
      }
      #missionsRoot .m-kicker{
        font-size: 11px;
        letter-spacing: .45px;
        text-transform: uppercase;
        opacity: .72;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-tag-row{
        display:flex;
        flex-wrap:wrap;
        gap:5px;
        margin-top:6px;
      }
      #missionsRoot .m-tag{
        display:inline-flex;
        align-items:center;
        min-height:19px;
        padding:0 7px;
        border-radius:999px;
        border:1px solid rgba(255,255,255,.10);
        background: rgba(255,255,255,.05);
        font-size:10.5px;
        line-height:1.2;
        opacity:.9;
        white-space:normal;
        max-width:100%;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-tag-with-icon{
        gap:6px;
        padding:3px 8px 3px 5px;
      }
      #missionsRoot .m-ui-icon{
        display:inline-flex;
        align-items:center;
        justify-content:center;
        flex:0 0 auto;
        pointer-events:none;
      }
      #missionsRoot .m-ui-icon img{
        display:block;
        width:100%;
        height:100%;
        object-fit:contain;
        transform:translateZ(0);
      }
      #missionsRoot .m-tag-icon{
        width:16px;
        height:16px;
      }
      #missionsRoot .m-clarity{
        display:flex;
        align-items:flex-start;
        gap:10px;
        margin-top:10px;
        padding:9px 10px;
        border-radius:12px;
        border:1px solid rgba(255,255,255,.10);
        background:rgba(255,255,255,.04);
      }
      #missionsRoot .m-clarity.is-fragment{
        border-color:rgba(76,176,255,.22);
      }
      #missionsRoot .m-clarity.is-signal{
        border-color:rgba(120,196,255,.18);
      }
      #missionsRoot .m-clarity-icon{
        width:34px;
        height:34px;
      }
      #missionsRoot .m-clarity-copy{
        min-width:0;
        flex:1 1 auto;
      }
      #missionsRoot .m-clarity-eyebrow{
        font-size:10.5px;
        font-weight:900;
        letter-spacing:.38px;
        text-transform:uppercase;
        opacity:.74;
      }
      #missionsRoot .m-clarity-title{
        margin-top:2px;
        font-size:12.5px;
        font-weight:900;
        line-height:1.28;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-clarity-body{
        margin-top:3px;
        font-size:11.5px;
        line-height:1.35;
        opacity:.84;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-reward-list{
        display:grid;
        gap:8px;
        margin-top:6px;
      }
      #missionsRoot .m-reward-row{
        display:flex;
        align-items:center;
        gap:10px;
        min-width:0;
      }
      #missionsRoot .m-reward-icon{
        width:30px;
        height:30px;
      }
      #missionsRoot .m-reward-text{
        min-width:0;
        line-height:1.42;
        overflow-wrap:anywhere;
      }

      #missionsRoot .m-row{
        display:flex;
        align-items:flex-start;
        justify-content:space-between;
        gap:8px;
        min-width:0;
      }

      #missionsRoot .m-hr{
        height:1px;
        background: rgba(255,255,255,.08);
        margin:8px 0;
      }

      #missionsRoot .m-shell-head{
        display:flex;
        flex-direction:column;
        gap:3px;
        margin-bottom:8px;
      }
      #missionsRoot .m-shell-top{
        display:flex;
        align-items:flex-start;
        justify-content:space-between;
        gap:10px;
      }
      #missionsRoot .m-shell-sub{
        font-size:12px;
        opacity:.76;
        line-height:1.3;
      }
      #missionsRoot .m-inline-status{
        margin-top:2px;
        font-size:12px;
        opacity:.82;
        line-height:1.3;
      }
      #missionsRoot .m-head-btn{
        flex:0 0 auto;
      }
      #missionsRoot .m-compact-btn{
        min-height:34px;
        padding:7px 12px;
        font-size:12px;
      }
      #missionsRoot .m-help-btn{
        min-width:34px;
        padding:7px 10px;
        border-radius:999px;
        font-weight:900;
      }
      #missionsRoot .m-help{
        margin-top:8px;
        border:1px solid rgba(255,255,255,.10);
        border-radius:12px;
        padding:10px;
        background:rgba(255,255,255,.04);
      }
      #missionsRoot .m-help-title{
        font-size:12px;
        font-weight:900;
        letter-spacing:.4px;
        text-transform:uppercase;
        opacity:.88;
      }
      #missionsRoot .m-help-copy{
        margin-top:7px;
        font-size:12px;
        line-height:1.38;
        opacity:.84;
      }

      /* Offers */
      #missionsRoot .m-offer{
        border:1px solid rgba(255,255,255,.10);
        background: rgba(0,0,0,.18);
        border-radius:12px;
        padding:9px 10px;
        overflow:hidden;
      }
      #missionsRoot .m-offer + .m-offer{ margin-top:8px; }
      #missionsRoot .m-offer:hover{
        border-color: rgba(0,229,255,.18);
        box-shadow: 0 10px 22px rgba(0,0,0,.26);
      }
      #missionsRoot .m-offer-main{
        display:flex;
        align-items:flex-start;
        gap:10px;
        min-width:0;
      }
      #missionsRoot .m-offer-copy{
        flex:1 1 auto;
        min-width:0;
      }
      #missionsRoot .m-offer-top{
        display:flex;
        align-items:center;
        gap:6px;
        flex-wrap:wrap;
        margin-bottom:4px;
      }
      #missionsRoot .m-offer-title{
        font-size:15px;
        font-weight:900;
        line-height:1.18;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-offer-body{
        margin-top:4px;
        display:-webkit-box;
        -webkit-box-orient:vertical;
        -webkit-line-clamp:2;
        overflow:hidden;
      }
      #missionsRoot .m-offer-helper{
        margin-top:5px;
        font-size:11.5px;
        opacity:.82;
        line-height:1.3;
      }
      #missionsRoot .m-offer-reward{
        margin-top:5px;
        font-size:11.5px;
        opacity:.8;
        line-height:1.3;
      }
      #missionsRoot .m-offer-cta{
        flex:0 0 auto;
        align-self:center;
      }
      #missionsRoot .m-offer-cta .btn{
        min-height:34px;
        padding:7px 12px;
      }
      #missionsRoot button[disabled]{ opacity:.55; cursor:not-allowed; }

      /* WAITING UI */
      #missionsRoot .m-wait-center{
        min-height: 360px;
        display:flex;
        flex-direction:column;
        align-items:center;
        justify-content:center;
        text-align:center;
        gap:10px;
        padding:18px;
      }

      #missionsRoot .m-clock{
        font-size: 52px;
        font-weight: 950;
        letter-spacing: 1px;
        text-shadow: 0 10px 26px rgba(0,0,0,.60);
      }

      #missionsRoot .m-clock-sub{
        font-size: 12.5px;
        opacity: .86;
      }

      #missionsRoot .m-bar{
        height:10px;
        border-radius:999px;
        overflow:hidden;
        background: rgba(255,255,255,.10);
        border: 1px solid rgba(255,255,255,.10);
        width: min(520px, 92%);
        margin-top: 10px;
      }
      #missionsRoot .m-bar-fill{
        height:100%;
        width:0%;
        background: linear-gradient(90deg, rgba(0,229,255,.65), rgba(43,139,217,.92));
        transition: width .25s linear;
      }

      /* ✅ Possible rare drop card */
      #missionsRoot .m-rare{
        width: min(520px, 92%);
        border-radius: 14px;
        border: 1px solid rgba(255,255,255,.10);
        background: rgba(0,0,0,.24);
        backdrop-filter: blur(10px);
        box-shadow: 0 16px 34px rgba(0,0,0,.32);
        padding: 10px 10px;
        margin-top: 10px;
        text-align:left;
        position:relative;
        overflow:hidden;
      }
      #missionsRoot .m-rare::before{
        content:"";
        position:absolute; inset:0;
        pointer-events:none;
        background:
          radial-gradient(circle at 22% 18%, rgba(255,255,255,.10), transparent 55%),
          radial-gradient(circle at 92% 88%, rgba(0,229,255,.10), transparent 58%);
        opacity:.55;
        mix-blend-mode: overlay;
      }
      #missionsRoot .m-rare > *{ position:relative; z-index:1; }

      #missionsRoot .m-rare-top{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:10px;
        margin-bottom: 8px;
      }
      #missionsRoot .m-rare-tag{
        font-size: 11px;
        letter-spacing: .4px;
        text-transform: uppercase;
        opacity: .86;
      }
      #missionsRoot .m-rare-chance{
        font-size: 11px;
        opacity: .82;
        white-space:nowrap;
      }

      #missionsRoot .m-rare-row{
        display:flex;
        gap:10px;
        align-items:center;
        min-width:0;
      }
      #missionsRoot .m-rare-ico{
        width: 46px;
        height: 46px;
        border-radius: 12px;
        border: 1px solid rgba(255,255,255,.12);
        background: rgba(255,255,255,.06);
        display:flex;
        align-items:center;
        justify-content:center;
        overflow:hidden;
        flex: 0 0 auto;
        box-shadow: inset 0 1px 0 rgba(255,255,255,.08);
      }
      #missionsRoot .m-rare-ico img{
    width: 100%;
    height: 100%;
    object-fit: contain;
    transform: translateZ(0);
    filter: drop-shadow(0 10px 18px rgba(0,0,0,.35));
  }
  #missionsRoot .m-rare-ico .m-rare-fallback{
    font-weight: 950;
    opacity: .95;
    font-size: 20px;
    color: rgba(255,255,255,.92);
    text-shadow: 0 10px 22px rgba(0,0,0,.55);
  }
      #missionsRoot .m-rare-meta{
        min-width:0;
        display:flex;
        flex-direction:column;
        gap:2px;
      }
      #missionsRoot .m-rare-name{
        font-weight: 900;
        letter-spacing: .15px;
        white-space:nowrap;
        overflow:hidden;
        text-overflow:ellipsis;
      }
      #missionsRoot .m-rare-sub{
        font-size: 12px;
        opacity: .84;
        white-space:nowrap;
        overflow:hidden;
        text-overflow:ellipsis;
      }

      /* rarity accents (subtle) */
      #missionsRoot .m-rare[data-rarity="uncommon"]{ border-color: rgba(120,255,120,.18); box-shadow: 0 16px 34px rgba(0,0,0,.32), inset 0 0 0 1px rgba(120,255,120,.06); }
      #missionsRoot .m-rare[data-rarity="rare"]{ border-color: rgba(80,180,255,.18); box-shadow: 0 16px 34px rgba(0,0,0,.32), inset 0 0 0 1px rgba(80,180,255,.06); }
      #missionsRoot .m-rare[data-rarity="epic"]{ border-color: rgba(200,120,255,.18); box-shadow: 0 16px 34px rgba(0,0,0,.32), inset 0 0 0 1px rgba(200,120,255,.06); }
      #missionsRoot .m-rare[data-rarity="legendary"]{ border-color: rgba(255,200,90,.18); box-shadow: 0 16px 34px rgba(0,0,0,.32), inset 0 0 0 1px rgba(255,200,90,.06); }

      #missionsRoot .m-actions{
        display:flex;
        gap:10px;
        flex-wrap:wrap;
        justify-content:center;
        margin-top: 10px;
      }

      #missionsRoot .m-report{
        border:1px solid rgba(120,160,190,.16);
        background:
          linear-gradient(180deg, rgba(6,10,14,.42), rgba(6,10,14,.70)),
          radial-gradient(circle at top right, rgba(0,229,255,.08), transparent 42%);
      }
      #missionsRoot .m-outcome-badge{
        display:inline-flex;
        align-items:center;
        justify-content:center;
        min-height:24px;
        padding:4px 10px;
        border-radius:999px;
        font-size:11px;
        font-weight:900;
        letter-spacing:.45px;
        text-transform:uppercase;
        border:1px solid rgba(255,255,255,.14);
        background:rgba(255,255,255,.06);
        color:rgba(255,255,255,.95);
        max-width:100%;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-outcome-badge[data-tone="critical"]{
        border-color:rgba(255,208,96,.38);
        background:rgba(255,176,0,.12);
        color:rgba(255,232,188,.98);
      }
      #missionsRoot .m-outcome-badge[data-tone="success"]{
        border-color:rgba(92,222,180,.28);
        background:rgba(47,161,125,.14);
      }
      #missionsRoot .m-outcome-badge[data-tone="partial"]{
        border-color:rgba(120,188,255,.28);
        background:rgba(52,108,168,.16);
      }
      #missionsRoot .m-outcome-badge[data-tone="failed"]{
        border-color:rgba(255,128,128,.28);
        background:rgba(122,48,48,.18);
      }
      #missionsRoot .m-report-head{
        display:flex;
        align-items:flex-start;
        justify-content:space-between;
        gap:10px;
        min-width:0;
      }
      #missionsRoot .m-report-title{
        font-size:15px;
        font-weight:900;
        letter-spacing:.15px;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-report-sub{
        margin-top:4px;
        font-size:12px;
        opacity:.78;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-report-line{
        margin-top:8px;
        font-size:12.5px;
        line-height:1.42;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-report-chipline{
        display:flex;
        flex-wrap:wrap;
        gap:6px;
        margin-top:8px;
      }
      #missionsRoot .m-report-chip{
        display:inline-flex;
        align-items:center;
        min-height:22px;
        padding:0 8px;
        border-radius:999px;
        border:1px solid rgba(255,255,255,.10);
        background:rgba(255,255,255,.05);
        font-size:11px;
        line-height:1.2;
        white-space:normal;
        max-width:100%;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-report-section{
        margin-top:10px;
        padding-top:10px;
        border-top:1px solid rgba(255,255,255,.08);
      }
      #missionsRoot .m-report-label{
        font-size:11px;
        font-weight:900;
        letter-spacing:.45px;
        text-transform:uppercase;
        opacity:.72;
      }
      #missionsRoot .m-report-values{
        margin-top:6px;
        font-size:12.5px;
        line-height:1.42;
        overflow-wrap:anywhere;
      }

      #missionsRoot .m-stage-debrief{
        min-height:100%;
        display:flex;
        align-items:center;
        justify-content:center;
        padding:10px 0;
      }
      #missionsRoot .m-debrief-card .m-outcome-badge{flex:0 0 auto;max-width:42%}
      #missionsRoot .m-debrief-card{
        width:min(560px, 100%);
        margin:0 auto;
        border-color:rgba(255,196,128,.16);
        box-shadow:0 16px 42px rgba(0,0,0,.32), inset 0 0 0 1px rgba(255,196,128,.05);
      }
      #missionsRoot .m-field-card{font:14px/1.4 system-ui;overflow-wrap:anywhere}
      #missionsRoot .m-field-return{
        margin:10px 0;padding:14px;min-height:104px;display:flex;flex-direction:column;justify-content:flex-end;
        border:1px solid #405a66;border-radius:12px;background:#102230 center/cover;
        background-image:linear-gradient(0deg,#03101dfc,rgba(3,16,29,.14)),var(--field-back);
      }
      #missionsRoot .m-field-return[data-scene=cache]{--field-back:url("/images/tactical_ops/presentation/campaign/op03/op03-c02-unverified-record.webp")}
      #missionsRoot .m-field-return[data-scene=echo]{--field-back:url("/images/tactical_ops/presentation/campaign/op03/op03-c03-direct-approach.webp")}
      #missionsRoot .m-field-return[data-scene=search]{--field-back:url("/images/tactical_ops/presentation/campaign/op03/op03-c01-defeat.webp")}
      #missionsRoot .m-field-title{color:white;font-size:clamp(18px,5vw,23px);font-weight:700;text-shadow:0 2px 4px #000}
      #missionsRoot .m-field-return strong{color:#83f6ea;font-size:16px}
      #missionsRoot .m-field-return[data-tone=failed] strong{color:#ffae99}
      #missionsRoot .m-field-return:is([data-tone=critical],[data-tone=partial]) strong{color:#ffdb90}
      #missionsRoot .m-field-story{margin:12px 0;color:#d7e5ee}
      #missionsRoot .m-field-haul{padding:10px 12px;border-left:3px solid #ffca74;background:#c88c2815;color:#ffdc91}
      #missionsRoot .m-field-haul strong{display:block;font-size:16px;margin-top:4px;white-space:pre-line}
      #missionsRoot .m-field-card .btn{width:100%;min-height:44px}
      #missionsRoot .m-field-card > .btn{margin-top:12px}
      #missionsRoot .m-debrief-voices{
        display:flex;
        flex-direction:column;
        gap:10px;
        margin-top:12px;
      }
      #missionsRoot .m-debrief-voice{
        display:flex;
        align-items:flex-start;
        gap:10px;
        padding:10px;
        border-radius:14px;
        border:1px solid rgba(255,255,255,.08);
        background:rgba(255,255,255,.035);
        min-width:0;
      }
      #missionsRoot .m-debrief-avatar,
      #missionsRoot .m-debrief-avatar-fallback{
        flex:0 0 48px;
        width:48px;
        height:48px;
        border-radius:10px;
        border:1px solid rgba(72,200,232,.28);
        background:rgba(5,17,24,.88);
        box-shadow:inset 0 0 0 1px rgba(0,0,0,.28);
      }
      #missionsRoot .m-debrief-avatar{
        display:block;
        object-fit:cover;
      }
      #missionsRoot .m-debrief-avatar-fallback{
        place-items:center;
        color:rgba(152,231,248,.86);
        font-size:15px;
        font-weight:900;
        line-height:1;
      }
      #missionsRoot .m-debrief-avatar-fallback:not([hidden]){
        display:grid;
      }
      #missionsRoot .m-debrief-copy{
        min-width:0;
        max-width:100%;
      }
      #missionsRoot .m-debrief-line{
        margin-top:5px;
        font-size:13px;
        line-height:1.42;
        color:rgba(244,247,251,.88);
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-debrief-actions{
        margin-top:14px;
        justify-content:flex-end;
      }
      #missionsRoot .m-debrief-actions .btn{
        min-height:42px;
        padding:10px 14px;
        width:100%;
      }
      #missionsRoot .m-elite-wrap{
        margin-top:10px;
        border-color:rgba(255,176,0,.14);
        box-shadow:0 12px 28px rgba(0,0,0,.24), inset 0 0 0 1px rgba(255,176,0,.05);
      }
      #missionsRoot .m-elite-kicker{
        font-size:11px;
        letter-spacing:.42px;
        text-transform:uppercase;
        opacity:.72;
      }
      #missionsRoot .m-elite-head{
        display:flex;
        align-items:flex-start;
        justify-content:space-between;
        gap:8px;
        margin-top:4px;
        min-width:0;
      }
      #missionsRoot .m-elite-tier-status{
        flex:0 0 auto;
        font-size:10.5px;
        font-weight:900;
        letter-spacing:.35px;
        text-transform:uppercase;
        padding:3px 8px;
        border-radius:999px;
        border:1px solid rgba(255,255,255,.12);
        background:rgba(255,255,255,.05);
        white-space:nowrap;
      }
      #missionsRoot .m-elite-tier-status.is-ready{
        border-color:rgba(92,222,180,.28);
        background:rgba(47,161,125,.14);
      }
      #missionsRoot .m-elite-tier-status.is-locked{
        border-color:rgba(255,128,128,.22);
        background:rgba(122,48,48,.14);
      }
      #missionsRoot .m-elite-tier-status.is-preview{
        border-color:rgba(120,188,255,.24);
        background:rgba(52,108,168,.14);
      }
      #missionsRoot .m-elite-req{
        margin-top:6px;
        font-size:11.5px;
        line-height:1.35;
        opacity:.84;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-elite-safety{
        margin-top:6px;
        font-size:11.5px;
        opacity:.76;
        line-height:1.35;
      }
      #missionsRoot .m-elite-sync{
        margin-top:10px;
        padding:9px 10px;
        border-radius:10px;
        border:1px dashed rgba(255,255,255,.12);
        background:rgba(255,255,255,.03);
        font-size:12px;
        opacity:.82;
      }
      #missionsRoot .m-elite-cards{
        display:grid;
        gap:8px;
        margin-top:10px;
      }
      #missionsRoot .m-elite-card{
        border:1px solid rgba(255,255,255,.10);
        border-radius:12px;
        padding:9px 10px;
        background:rgba(0,0,0,.16);
      }
      #missionsRoot .m-elite-card.is-locked{
        opacity:.88;
        border-color:rgba(255,255,255,.08);
      }
      #missionsRoot .m-elite-card-top{
        display:flex;
        align-items:flex-start;
        justify-content:space-between;
        gap:8px;
        min-width:0;
      }
      #missionsRoot .m-elite-card-title{
        font-size:14px;
        font-weight:900;
        line-height:1.22;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-elite-status{
        flex:0 0 auto;
        font-size:10.5px;
        font-weight:900;
        letter-spacing:.35px;
        text-transform:uppercase;
        padding:3px 7px;
        border-radius:999px;
        border:1px solid rgba(255,255,255,.12);
        background:rgba(255,255,255,.05);
        opacity:.92;
        white-space:nowrap;
      }
      #missionsRoot .m-elite-status.is-ready{
        border-color:rgba(92,222,180,.28);
        background:rgba(47,161,125,.14);
      }
      #missionsRoot .m-elite-status.is-locked{
        border-color:rgba(255,128,128,.22);
        background:rgba(122,48,48,.14);
      }
      #missionsRoot .m-elite-status.is-recommended,
      #missionsRoot .m-elite-status.is-preview{
        border-color:rgba(120,188,255,.24);
        background:rgba(52,108,168,.14);
      }
      #missionsRoot .m-elite-line{
        margin-top:6px;
        font-size:11.5px;
        line-height:1.35;
        opacity:.86;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-elite-line b{
        opacity:.95;
      }
      #missionsRoot .m-elite-choice-row{
        margin-top:6px;
        display:flex;
        flex-wrap:wrap;
        gap:6px;
      }
      #missionsRoot .m-elite-choice-chip{
        display:inline-flex;
        align-items:center;
        min-height:28px;
        border:1px solid rgba(255,255,255,.14);
        border-radius:999px;
        padding:0 8px;
        background:rgba(255,255,255,.05);
        font-size:11px;
        font-weight:800;
        line-height:1;
        cursor:pointer;
        user-select:none;
      }
      #missionsRoot .m-elite-choice-chip input{
        position:absolute;
        opacity:0;
        pointer-events:none;
      }
      #missionsRoot .m-elite-choice-chip:has(input:checked){
        border-color:rgba(125,211,252,.72);
        background:rgba(125,211,252,.14);
        color:#e0f2fe;
      }
      #missionsRoot .m-elite-cta{
        margin-top:8px;
        display:flex;
        justify-content:flex-end;
      }
      #missionsRoot .m-elite-cta .btn{
        min-height:32px;
        padding:6px 11px;
        font-size:11.5px;
      }
      #missionsRoot .m-elite-combat-stage{
        position:relative;
        width:100%;
        height:clamp(250px, 68vw, 370px);
        min-height:250px;
        margin:12px 0 9px;
        overflow:hidden;
        border:1px solid rgba(123,183,206,.20);
        border-radius:14px;
        background:linear-gradient(180deg, #0a1119, #05080c);
      }
      #missionsRoot .m-elite-static-fallback{
        height:100%;
        min-width:0;
        padding:8px;
      }
      #missionsRoot .m-elite-static-fallback .m-elite-duel{
        height:100%;
        margin:0;
        align-items:stretch;
      }
      #missionsRoot .m-elite-static-fallback .m-elite-duel-side{
        display:flex;
        min-height:0;
        flex-direction:column;
      }
      #missionsRoot .m-elite-static-fallback .m-duel-visual{
        flex:1 1 auto;
      }
     #missionsRoot .m-elite-duel{
        display:grid;
        grid-template-columns:minmax(0,1fr) minmax(0,1fr);
        gap:8px;
        margin:12px 0 8px;
      }
      #missionsRoot .m-elite-duel-side{ min-width:0; }
      #missionsRoot .m-elite-duel-label{
        margin:0 0 5px;
        font-size:10px;
        font-weight:900;
        letter-spacing:.08em;
        opacity:.68;
        text-transform:uppercase;
        overflow:hidden;
        text-overflow:ellipsis;
        white-space:nowrap;
      }
      #missionsRoot .m-elite-duel .m-duel-visual{ min-height:142px; border-radius:12px; }
      #missionsRoot .m-elite-duel .m-duel-stamp{ font-size:9px; }
      #missionsRoot .m-elite-duel.is-strike .m-elite-duel-side.is-player .m-duel-visual{ animation:mEliteStrike .42s ease-out both; }
      #missionsRoot .m-elite-duel.is-strike .m-elite-duel-side.is-target .m-duel-visual{ animation:mEliteImpact .42s ease-out both; }
      #missionsRoot .m-elite-duel.is-guard .m-elite-duel-side.is-player .m-duel-visual::after{ content:""; position:absolute; inset:10%; z-index:4; border:2px solid rgba(125,211,252,.82); border-radius:50%; animation:mEliteGuard .62s ease-out both; pointer-events:none; }
      #missionsRoot .m-elite-duel.is-exploit .m-elite-duel-side.is-target .m-duel-visual::after{ content:""; position:absolute; inset:18%; z-index:4; border:1px solid rgba(250,204,21,.92); border-radius:50%; animation:mEliteExploit .65s ease-out both; pointer-events:none; }
      #missionsRoot .m-elite-meters.is-updated .m-elite-line{ animation:mEliteMeter .42s ease-out both; }
      @keyframes mEliteMeter{ from{ opacity:.35; transform:scale(.96); } 55%{ opacity:1; transform:scale(1.025); } to{ transform:none; } }
      @keyframes mEliteStrike{ 45%{ transform:translateX(14px) scale(1.03); } 100%{ transform:none; } }
      @keyframes mEliteImpact{ 20%,60%{ transform:translateX(-5px); filter:brightness(1.8); } 40%,80%{ transform:translateX(5px); } 100%{ transform:none; filter:none; } }
      @keyframes mEliteGuard{ from{ opacity:0; transform:scale(.55); } 45%{ opacity:1; } to{ opacity:0; transform:scale(1.15); } }
      @keyframes mEliteExploit{ from{ opacity:0; transform:scale(.45); box-shadow:0 0 0 rgba(250,204,21,0); } 45%{ opacity:1; box-shadow:0 0 22px rgba(250,204,21,.8); } to{ opacity:0; transform:scale(1.2); } }
      @media (max-width:420px){
        #missionsRoot .m-elite-duel .m-duel-visual{ min-height:118px; }
        #missionsRoot .m-elite-combat-stage{ height:244px; min-height:244px; }
      }      .m-duel-overlay{
        position:absolute;
        inset:0;
        z-index:12;
        display:flex;
        align-items:stretch;
        justify-content:center;
        padding:16px;
        background:
          radial-gradient(circle at top, rgba(255,255,255,.04), transparent 40%),
          linear-gradient(180deg, rgba(4,6,10,.74), rgba(4,6,10,.95));
        overflow:hidden;
      }
      .m-duel-overlay::before{
        content:"";
        position:absolute;
        inset:0;
        background:
          repeating-linear-gradient(180deg, rgba(255,255,255,.042) 0 1px, transparent 1px 4px),
          linear-gradient(90deg, transparent 0, rgba(255,255,255,.05) 48%, transparent 54%);
        opacity:.34;
        pointer-events:none;
      }
      .m-duel-shell{
        position:relative;
        z-index:1;
        width:min(980px, 100%);
        min-height:100%;
        display:flex;
        flex-direction:column;
        gap:14px;
        padding:18px 18px 16px;
        border:1px solid rgba(255,255,255,.10);
        border-radius:24px;
        background:
          radial-gradient(circle at top center, rgba(56,189,248,.08), transparent 28%),
          linear-gradient(180deg, rgba(12,16,24,.95), rgba(7,9,14,.98));
        box-shadow:0 26px 90px rgba(0,0,0,.58), inset 0 0 0 1px rgba(255,255,255,.03);
        overflow:hidden;
      }
      .m-duel-shell::after{
        content:"";
        position:absolute;
        inset:auto -6% -90px;
        height:180px;
        background:radial-gradient(circle, rgba(255,255,255,.08), transparent 64%);
        opacity:.22;
        pointer-events:none;
      }
      .m-duel-head,
      .m-duel-stage-meta,
      .m-duel-panel-top,
      .m-duel-log-head,
      .m-duel-footer{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:12px;
      }
      .m-duel-head{
        align-items:flex-start;
      }
      .m-duel-kicker{
        font-size:10px;
        letter-spacing:.32em;
        text-transform:uppercase;
        color:rgba(125,211,252,.78);
      }
      .m-duel-title{
        margin-top:6px;
        font-size:28px;
        font-weight:900;
        letter-spacing:.05em;
        color:#f4f7fb;
      }
      .m-duel-sub{
        margin-top:4px;
        font-size:12px;
        line-height:1.45;
        color:rgba(225,233,244,.68);
      }
      .m-duel-stage{
        position:relative;
        flex:1 1 auto;
        display:flex;
        flex-direction:column;
        gap:14px;
      }
      .m-duel-arena{
        position:relative;
        display:grid;
        grid-template-columns:minmax(0,1fr) clamp(120px, 16vw, 172px) minmax(0,1fr);
        align-items:stretch;
        gap:18px;
      }
      .m-duel-panel{
        position:relative;
        display:flex;
        flex-direction:column;
        gap:12px;
        min-height:340px;
        padding:16px 16px 14px;
        border-radius:20px;
        border:1px solid rgba(255,255,255,.08);
        background:
          linear-gradient(180deg, rgba(255,255,255,.035), rgba(255,255,255,.015)),
          rgba(6,9,14,.84);
        box-shadow:inset 0 0 0 1px rgba(255,255,255,.02);
        transition:transform .18s ease, box-shadow .18s ease, border-color .18s ease, filter .18s ease;
        overflow:hidden;
      }
      .m-duel-panel::before{
        content:"";
        position:absolute;
        inset:0;
        background:linear-gradient(180deg, rgba(255,255,255,.05), transparent 24%, transparent 76%, rgba(255,255,255,.03));
        opacity:.4;
        pointer-events:none;
      }
      .m-duel-panel::after{
        content:"";
        position:absolute;
        inset:auto -10% -40px;
        height:130px;
        background:radial-gradient(circle, rgba(255,255,255,.08), transparent 62%);
        opacity:.34;
        pointer-events:none;
      }
      .m-duel-panel.is-player{
        border-color:rgba(132,208,255,.18);
      }
      .m-duel-panel.is-enemy{
        border-color:rgba(255,132,118,.18);
      }
      .m-duel-panel.is-hit{
        box-shadow:0 0 0 1px rgba(255,255,255,.04), inset 0 0 0 1px rgba(255,255,255,.04), 0 0 0 2px rgba(255,118,118,.14);
        filter:brightness(1.08);
      }
      .m-duel-panel.is-player.is-hit{
        background:
          linear-gradient(180deg, rgba(255,255,255,.038), rgba(255,255,255,.015)),
          rgba(40,17,18,.88);
      }
      .m-duel-panel.is-enemy.is-hit{
        background:
          linear-gradient(180deg, rgba(255,255,255,.038), rgba(255,255,255,.015)),
          rgba(74,23,19,.9);
      }
      .m-duel-panel.is-shake{
        animation:m-duel-shake .32s linear;
      }
      .m-duel-panel-top{
        position:relative;
        display:flex;
        justify-content:space-between;
        gap:10px;
        z-index:1;
        min-width:0;
        align-items:flex-start;
      }
      .m-duel-panel-top > :first-child{
        min-width:0;
        flex:1 1 auto;
      }
      .m-duel-side{
        font-size:10px;
        letter-spacing:.24em;
        text-transform:uppercase;
        color:rgba(220,227,236,.58);
        white-space:nowrap;
        overflow:hidden;
        text-overflow:ellipsis;
      }
      .m-duel-name{
        margin-top:4px;
        font-size:22px;
        font-weight:900;
        line-height:1.06;
        color:#fbfdff;
        max-width:100%;
        white-space:normal;
        overflow:visible;
        text-overflow:unset;
        overflow-wrap:anywhere;
        word-break:break-word;
      }
      .m-duel-state{
        flex:0 0 auto;
        max-width:42%;
        padding:6px 9px;
        border-radius:999px;
        border:1px solid rgba(255,255,255,.08);
        background:rgba(255,255,255,.05);
        font-size:10px;
        letter-spacing:.18em;
        text-transform:uppercase;
        color:rgba(255,255,255,.8);
        white-space:nowrap;
        overflow:hidden;
        text-overflow:ellipsis;
      }
      .m-duel-visual{
        position:relative;
        display:grid;
        place-items:center;
        flex:1 1 auto;
        min-height:184px;
        border-radius:18px;
        border:1px solid rgba(255,255,255,.06);
        background:
          radial-gradient(circle at center, rgba(255,255,255,.10), transparent 55%),
          linear-gradient(180deg, rgba(255,255,255,.03), rgba(255,255,255,.01));
        overflow:hidden;
      }
      .m-duel-visual.has-image{
        background:
          radial-gradient(circle at center, rgba(255,255,255,.06), transparent 56%),
          linear-gradient(180deg, rgba(255,255,255,.018), rgba(255,255,255,.01));
      }
      .m-duel-portrait{
        position:absolute;
        inset:0;
        z-index:2;
        width:100%;
        height:100%;
        object-fit:cover;
        object-position:center top;
      }
      .m-duel-panel.is-player .m-duel-portrait{
        object-fit:cover;
        object-position:center 22%;
        transform:scale(1.01);
      }
      .m-duel-panel.is-enemy .m-duel-portrait{
        object-position:center 18%;
      }
      .m-duel-visual.is-relay-visual .m-duel-portrait{
        object-fit:cover;
        object-position:56% 48%;
        transform:scale(1.09);
      }
      .m-duel-visual-fallback{
        position:absolute;
        inset:0;
        z-index:1;
        display:grid;
        place-items:center;
      }
      .m-duel-sigil{
        position:relative;
        width:112px;
        height:112px;
        border-radius:999px;
        border:1px solid rgba(255,255,255,.12);
        background:radial-gradient(circle, rgba(255,255,255,.08), rgba(255,255,255,.01) 60%, transparent 75%);
        box-shadow:0 0 28px rgba(0,0,0,.32), inset 0 0 22px rgba(255,255,255,.05);
      }
      .m-duel-sigil::before,
      .m-duel-sigil::after{
        content:"";
        position:absolute;
        inset:18px;
        border-radius:999px;
        border:1px solid rgba(255,255,255,.12);
      }
      .m-duel-sigil::after{
        inset:36px;
        border-color:rgba(255,255,255,.18);
      }
      .m-duel-sigil-core{
        position:absolute;
        inset:50%;
        width:18px;
        height:18px;
        margin:-9px 0 0 -9px;
        transform:rotate(45deg);
        background:rgba(255,255,255,.78);
        box-shadow:0 0 18px rgba(255,255,255,.18);
      }
      .m-duel-sigil-lines{
        position:absolute;
        inset:18px;
      }
      .m-duel-sigil-lines::before,
      .m-duel-sigil-lines::after{
        content:"";
        position:absolute;
        left:50%;
        top:0;
        bottom:0;
        width:1px;
        margin-left:-.5px;
        background:linear-gradient(180deg, transparent, rgba(255,255,255,.28), transparent);
      }
      .m-duel-sigil-lines::after{
        top:50%;
        left:0;
        right:0;
        width:auto;
        height:1px;
        margin:0;
        background:linear-gradient(90deg, transparent, rgba(255,255,255,.28), transparent);
      }
      .m-duel-panel.is-player .m-duel-sigil{
        border-color:rgba(120,198,255,.24);
        box-shadow:0 0 28px rgba(43,128,217,.18), inset 0 0 22px rgba(120,198,255,.08);
      }
      .m-duel-panel.is-enemy .m-duel-sigil{
        border-color:rgba(255,142,108,.24);
        box-shadow:0 0 28px rgba(204,66,66,.18), inset 0 0 22px rgba(255,142,108,.08);
      }
      .m-duel-stamp{
        position:absolute;
        left:14px;
        bottom:12px;
        z-index:3;
        max-width:calc(100% - 28px);
        padding:5px 8px;
        border-radius:999px;
        border:1px solid rgba(255,255,255,.08);
        background:rgba(5,8,12,.58);
        font-size:10px;
        letter-spacing:.18em;
        text-transform:uppercase;
        color:rgba(240,244,250,.82);
        backdrop-filter:blur(4px);
        white-space:nowrap;
        overflow:hidden;
        text-overflow:ellipsis;
      }
      .m-duel-panel.is-player .m-duel-stamp{
        border-color:rgba(120,198,255,.16);
      }
      .m-duel-panel.is-enemy .m-duel-stamp{
        border-color:rgba(255,142,108,.18);
      }
      .m-duel-hp{
        font-size:11px;
        letter-spacing:.14em;
        text-transform:uppercase;
        color:rgba(230,236,244,.74);
      }
      .m-duel-bar{
        position:relative;
        height:14px;
        border-radius:999px;
        overflow:hidden;
        background:rgba(255,255,255,.08);
        border:1px solid rgba(255,255,255,.06);
      }
      .m-duel-bar-fill{
        height:100%;
        width:100%;
        transition:width .52s cubic-bezier(.2,.8,.2,1), background .32s ease;
        background:linear-gradient(90deg, rgba(145,250,182,.96), rgba(41,169,109,.96));
      }
      .m-duel-panel.is-enemy .m-duel-bar-fill{
        background:linear-gradient(90deg, rgba(255,173,97,.95), rgba(214,62,62,.98));
      }
      .m-duel-bar.is-critical .m-duel-bar-fill{
        background:linear-gradient(90deg, rgba(255,214,97,.96), rgba(227,64,64,.99));
      }
      .m-duel-damage{
        position:absolute;
        top:16px;
        right:14px;
        z-index:4;
        padding:6px 10px;
        border-radius:999px;
        background:rgba(255,255,255,.08);
        border:1px solid rgba(255,255,255,.12);
        font-size:14px;
        font-weight:900;
        letter-spacing:.08em;
        color:#fff6f6;
        opacity:0;
        transform:translateY(12px) scale(.82);
        pointer-events:none;
      }
      .m-duel-damage.is-visible{
        opacity:1;
        transform:translateY(0) scale(1);
        transition:opacity .18s ease, transform .18s ease;
      }
      .m-duel-damage.is-player-hit{
        background:rgba(255,94,94,.14);
        border-color:rgba(255,148,148,.22);
      }
      .m-duel-damage.is-enemy-hit{
        background:rgba(255,176,92,.16);
        border-color:rgba(255,196,148,.24);
      }
      .m-duel-clash{
        position:relative;
        display:flex;
        flex-direction:column;
        align-items:center;
        justify-content:center;
        gap:12px;
        min-height:340px;
      }
      .m-duel-clash::before{
        content:"";
        position:absolute;
        inset:18px 50% 18px auto;
        width:1px;
        margin-right:-.5px;
        background:linear-gradient(180deg, transparent, rgba(255,255,255,.08), transparent);
      }
      .m-duel-label{
        display:inline-flex;
        align-items:center;
        gap:8px;
        padding:7px 11px;
        border-radius:999px;
        background:rgba(255,255,255,.05);
        border:1px solid rgba(255,255,255,.08);
        font-size:11px;
        text-transform:uppercase;
        letter-spacing:.18em;
        color:rgba(244,247,251,.82);
      }
      .m-duel-label::before{
        content:"";
        width:7px;
        height:7px;
        border-radius:999px;
        background:rgba(125,211,252,.92);
        box-shadow:0 0 10px rgba(56,189,248,.55);
      }
      .m-duel-vs{
        position:relative;
        width:100%;
        display:flex;
        align-items:center;
        justify-content:center;
      }
      .m-duel-vs-ring{
        position:relative;
        width:108px;
        height:108px;
        border-radius:999px;
        border:1px solid rgba(255,255,255,.12);
        background:
          radial-gradient(circle, rgba(255,255,255,.08), rgba(255,255,255,.015) 60%, transparent 78%);
        box-shadow:0 0 28px rgba(0,0,0,.28), inset 0 0 22px rgba(255,255,255,.06);
        display:grid;
        place-items:center;
      }
      .m-duel-vs-ring::before,
      .m-duel-vs-ring::after{
        content:"";
        position:absolute;
        inset:-18px;
        border-radius:999px;
        border:1px solid rgba(255,255,255,.06);
      }
      .m-duel-vs-ring::after{
        inset:18px;
        border-color:rgba(255,255,255,.14);
      }
      .m-duel-vs-core{
        position:relative;
        z-index:1;
        font-size:30px;
        font-weight:900;
        letter-spacing:.22em;
        text-indent:.22em;
        color:rgba(255,255,255,.88);
      }
      .m-duel-clash-text{
        min-height:34px;
        max-width:170px;
        text-align:center;
        font-size:12px;
        line-height:1.4;
        letter-spacing:.14em;
        text-transform:uppercase;
        color:rgba(239,244,250,.82);
      }
      .m-duel-clash.is-player-strike .m-duel-vs-ring{
        border-color:rgba(120,198,255,.22);
        box-shadow:0 0 26px rgba(43,128,217,.18), inset 0 0 22px rgba(120,198,255,.08);
      }
      .m-duel-clash.is-enemy-strike .m-duel-vs-ring{
        border-color:rgba(255,142,108,.22);
        box-shadow:0 0 26px rgba(214,62,62,.18), inset 0 0 22px rgba(255,142,108,.08);
      }
      .m-duel-clash.is-critical .m-duel-vs-ring{
        transform:scale(1.06);
      }
      .m-duel-progress{
        font-size:11px;
        letter-spacing:.18em;
        text-transform:uppercase;
        color:rgba(221,229,238,.66);
      }
      .m-duel-result{
        opacity:0;
        transform:translateY(10px) scale(.96);
        transition:opacity .28s ease, transform .28s ease;
        padding:8px 12px;
        border-radius:14px;
        border:1px solid rgba(255,255,255,.08);
        background:rgba(255,255,255,.04);
        font-size:12px;
        line-height:1.2;
        letter-spacing:.18em;
        text-transform:uppercase;
        color:rgba(255,255,255,.82);
        text-align:center;
      }
      .m-duel-result.is-visible{
        opacity:1;
        transform:translateY(0) scale(1);
      }
      .m-duel-result[data-tone="victory"]{
        border-color:rgba(105,232,177,.24);
        background:rgba(39,115,88,.22);
        color:#dffaf0;
      }
      .m-duel-result[data-tone="defeat"]{
        border-color:rgba(255,116,116,.24);
        background:rgba(120,34,34,.24);
        color:#ffe7e7;
      }
      .m-duel-stage-meta{
        font-size:11px;
        letter-spacing:.1em;
        text-transform:uppercase;
        color:rgba(218,226,238,.68);
      }
      .m-duel-log{
        min-height:132px;
        max-height:164px;
        padding:12px 14px;
        border-radius:18px;
        border:1px solid rgba(255,255,255,.08);
        background:rgba(2,4,8,.54);
        display:flex;
        flex-direction:column;
        gap:10px;
      }
      .m-duel-log-head{
        font-size:11px;
        letter-spacing:.18em;
        text-transform:uppercase;
        color:rgba(235,240,247,.7);
      }
      .m-duel-log-lines{
        display:flex;
        flex-direction:column;
        gap:8px;
      }
      .m-duel-log-line{
        padding:8px 10px;
        border-radius:12px;
        background:rgba(255,255,255,.035);
        border:1px solid rgba(255,255,255,.05);
        font-size:12px;
        line-height:1.4;
        color:rgba(240,244,250,.82);
      }
      .m-duel-log-line.is-live{
        border-color:rgba(125,211,252,.22);
        background:rgba(255,255,255,.06);
        color:#e9fdff;
      }
      .m-duel-footer{
        font-size:11px;
        letter-spacing:.12em;
        text-transform:uppercase;
        color:rgba(225,232,240,.62);
      }
      .m-duel-footer-note{
        opacity:.84;
      }
      .m-duel-skip{
        flex:0 0 auto;
        min-height:28px;
        padding:5px 10px;
        border-color:rgba(255,255,255,.08);
        background:rgba(255,255,255,.035);
        font-size:11px;
        letter-spacing:.12em;
        text-transform:uppercase;
        color:rgba(240,244,250,.76);
        opacity:.78;
      }
      .m-duel-skip:hover{
        opacity:.96;
      }
      @keyframes m-duel-shake{
        0%{ transform:translate3d(0,0,0); }
        25%{ transform:translate3d(-4px,1px,0); }
        50%{ transform:translate3d(4px,-1px,0); }
        75%{ transform:translate3d(-3px,0,0); }
        100%{ transform:translate3d(0,0,0); }
      }

      @media (max-width: 520px){
        #missionsRoot .m-row,
        #missionsRoot .m-report-head,
        #missionsRoot .m-shell-top{
          flex-direction:column;
        }
        #missionsRoot .m-offer-main{
          flex-direction:column;
        }
        #missionsRoot .m-offer button.btn.primary{
          width:100%;
        }
        #missionsRoot .m-offer-cta{
          width:100%;
        }
        #missionsRoot .m-clock{
          font-size:42px;
        }
        #missionsRoot .m-clarity-icon{
          width:30px;
          height:30px;
        }
        #missionsRoot .m-reward-icon{
          width:28px;
          height:28px;
        }
        #missionsRoot .m-elite-card-top{
          flex-direction:column;
        }
        #missionsRoot .m-elite-cta .btn{
          width:100%;
        }
             .m-duel-overlay{
          padding:10px;
        }
        .m-duel-shell{
          padding:14px;
          border-radius:18px;
        }
        .m-duel-head,
        .m-duel-stage-meta,
        .m-duel-footer{
          flex-direction:column;
          align-items:stretch;
        }
        .m-duel-title{
          font-size:22px;
        }
        .m-duel-arena{
          gap:10px;
          grid-template-columns:minmax(0,1fr) 94px minmax(0,1fr);
        }
        .m-duel-panel{
          min-height:270px;
          padding:12px;
        }
        .m-duel-name{
          font-size:15px;
        }
        .m-duel-side,
        .m-duel-state,
        .m-duel-stamp{
          letter-spacing:.12em;
        }
        .m-duel-visual{
          min-height:138px;
        }
        .m-duel-panel.is-player .m-duel-portrait{
          transform:scale(1);
        }
        .m-duel-visual.is-relay-visual .m-duel-portrait{
          transform:scale(1.06);
        }
        .m-duel-vs-ring{
          width:78px;
          height:78px;
        }
        .m-duel-vs-core{
          font-size:23px;
          letter-spacing:.18em;
          text-indent:.18em;
        }
        .m-duel-clash-text{
          max-width:96px;
          font-size:10px;
        }
        .m-duel-progress,
        .m-duel-result{
          font-size:10px;
          letter-spacing:.12em;
        }
        .m-duel-log{
          min-height:120px;
          max-height:none;
        }
      }

      #missionsRoot .m-compact-tabs{
        display:grid;
        grid-template-columns:repeat(3, minmax(0, 1fr));
        gap:6px;
        margin:0 0 10px;
      }
      #missionsRoot .m-compact-tab{
        min-width:0;
        min-height:40px;
        padding:8px 6px;
        border:1px solid rgba(148,180,205,.22);
        border-radius:8px;
        background:rgba(9,16,24,.72);
        color:rgba(139,154,171,.96);
        font:inherit;
        font-size:12px;
        font-weight:800;
        letter-spacing:.14em;
        text-transform:uppercase;
      }
      #missionsRoot .m-compact-tab.is-active{
        border-color:rgba(125,211,252,.7);
        background:rgba(56,189,248,.14);
        color:#e9fdff;
        box-shadow:inset 0 0 0 1px rgba(125,211,252,.18);
      }
      #missionsRoot .m-compact-panel[hidden]{ display:none !important; }

      /* Production candidate visual system — existing AH stack, no remote fonts */
      #missionsBack{
        --missions-safe-top:max(var(--ah-chrome-top,0px),var(--ah-safe-top,0px),calc(max(env(safe-area-inset-top,0px),var(--tg-safe-area-inset-top,0px)) + var(--tg-content-safe-area-inset-top,0px)));
        --missions-safe-bottom:max(var(--ah-safe-bottom,0px),calc(max(env(safe-area-inset-bottom,0px),var(--tg-safe-area-inset-bottom,0px)) + var(--tg-content-safe-area-inset-bottom,0px)));
        --missions-safe-right:max(var(--ah-safe-right,0px),env(safe-area-inset-right,0px));
        --missions-safe-left:max(var(--ah-safe-left,0px),env(safe-area-inset-left,0px));
        background:
          radial-gradient(circle at 18% 10%, rgba(56,189,248,.10), transparent 55%),
          radial-gradient(circle at 82% 92%, rgba(8,16,24,.42), transparent 58%),
          linear-gradient(to bottom, rgba(6,10,14,.90), rgba(6,10,14,.96)),
          var(--missions-bg) !important;
        background-position:center !important;
        background-size:cover !important;
        padding:0 !important;
        align-items:stretch !important;
        justify-content:stretch !important;
      }
      /* Beat #missions-hotfix (#missionsBack .sheet-card { width:min(560px,100%) !important; background:rgba(14,16,18,.92) !important }) */
      #missionsBack.sheet-back > .sheet-card{
        width:100% !important;
        max-width:none !important;
        height:100% !important;
        max-height:none !important;
        margin:0 !important;
        padding:0 !important;
        border-radius:0 !important;
        box-shadow:none !important;
        background:transparent !important;
        border:0 !important;
        color:rgba(232,238,244,.94) !important;
        display:flex !important;
        flex-direction:column !important;
        min-height:0 !important;
        overflow:hidden !important;
      }
      #missionsBack.sheet-back > .sheet-card > div:first-of-type{
        position:absolute;
        top:calc(8px + var(--missions-safe-top));
        right:calc(8px + var(--missions-safe-right));
        z-index:6;
        flex:0 0 auto;
        display:flex;
        justify-content:flex-end;
        align-items:center;
        padding:0;
        width:auto;
        height:auto;
        background:transparent;
      }
      #missionsRoot .m-shell-top{
        padding-right:42px;
      }
      #missionsBack.sheet-back > .sheet-card > div:first-of-type > div:first-child{
        position:absolute;
        width:1px;
        height:1px;
        overflow:hidden;
        clip:rect(0,0,0,0);
      }
      #missionsBack.sheet-back > .sheet-card > p{ display:none !important; }
      #missionsBack #missionsRoot{
        display:block !important;
        margin-top:0 !important;
        gap:0 !important;
        overflow-x:hidden !important;
        padding:calc(8px + var(--missions-safe-top)) calc(10px + var(--missions-safe-right)) calc(12px + var(--missions-safe-bottom)) calc(10px + var(--missions-safe-left)) !important;
      }
      #missionsRoot .m-kicker{
        font-size:10px;
        font-weight:800;
        letter-spacing:.22em;
        text-transform:uppercase;
        opacity:.72;
      }
      #missionsRoot .m-shell-head .m-title{
        font-size:22px;
        font-weight:800;
        letter-spacing:.1em;
        text-transform:uppercase;
      }
      #missionsRoot .m-shell-sub{
        font-size:12px;
        letter-spacing:.04em;
        opacity:.76;
      }
      #missionsRoot .m-stage{
        background:
          radial-gradient(circle at 18% 10%, rgba(56,189,248,.10), transparent 55%),
          radial-gradient(circle at 82% 92%, rgba(8,16,24,.42), transparent 58%),
          linear-gradient(to bottom, rgba(6,10,14,.58), rgba(6,10,14,.88)),
          var(--missions-bg);
      }
      #missionsRoot .m-stage.m-stage-wait{
        background:
          radial-gradient(circle at 18% 10%, rgba(56,189,248,.10), transparent 55%),
          radial-gradient(circle at 82% 92%, rgba(8,16,24,.42), transparent 58%),
          linear-gradient(to bottom, rgba(6,10,14,.58), rgba(6,10,14,.88)),
          var(--missions-wait-bg);
      }
      #missionsRoot .m-title{
        font-weight:800;
        letter-spacing:.02em;
      }
      #missionsRoot .m-tag,
      #missionsRoot .m-chip{
        display:inline-flex;
        align-items:center;
        min-height:20px;
        padding:0 7px;
        border-radius:999px;
        border:1px solid rgba(148,180,205,.16);
        background:rgba(255,255,255,.04);
        font-size:10px;
        font-weight:700;
        letter-spacing:.08em;
        text-transform:uppercase;
        color:rgba(232,238,244,.86);
        white-space:nowrap;
        max-width:100%;
      }
      #missionsRoot .m-chip{
        text-transform:none;
        letter-spacing:.04em;
        color:rgba(232,238,244,.78);
        white-space:normal;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-tag.is-type{
        letter-spacing:.16em;
        color:#7dd3fc;
        border-color:rgba(125,211,252,.22);
      }
      #missionsRoot .m-tag.is-t1{
        border-color:rgba(125,211,252,.28);
        color:#cfefff;
      }
      #missionsRoot .m-tag.is-t2{
        border-color:rgba(125,211,252,.45);
        background:rgba(56,189,248,.1);
        color:#dff6ff;
      }
      #missionsRoot .m-tag.is-t3{
        border-color:rgba(125,211,252,.62);
        background:rgba(56,189,248,.16);
        color:#f0fbff;
      }
      #missionsRoot .m-offer{
        padding:8px;
        border-radius:12px;
        background:rgba(6,10,14,.62);
        box-shadow:inset 0 1px 0 rgba(255,255,255,.04);
      }
      #missionsRoot .m-offer-main{
        align-items:stretch;
        gap:8px;
      }
      #missionsRoot .m-offer-top{
        justify-content:space-between;
        flex-wrap:nowrap;
        gap:6px;
        margin-bottom:2px;
      }
      #missionsRoot .m-offer-top-right{
        display:flex;
        gap:4px;
        flex:0 0 auto;
      }
      #missionsRoot .m-offer-top > .m-tag.is-type{
        min-width:0;
        overflow:hidden;
        text-overflow:ellipsis;
      }
      #missionsRoot .m-offer-title{
        font-size:15px;
        font-weight:800;
        line-height:1.12;
        letter-spacing:.01em;
      }
      #missionsRoot .m-offer-cinematic{
        display:inline-block;
        margin-top:4px;
        color:#9edcf5;
        font-size:11px;
        font-weight:700;
        line-height:1.3;
      }
      #missionsRoot .m-offer-body{
        margin-top:2px;
        -webkit-line-clamp:1;
        font-size:11.5px;
        line-height:1.3;
      }
      #missionsRoot .m-intent{
        display:flex;
        flex-wrap:wrap;
        gap:4px;
        margin-top:4px;
      }
      #missionsRoot .m-offer-foot{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:8px;
        margin-top:4px;
        min-width:0;
      }
      #missionsRoot .m-offer-meta{
        min-width:0;
      }
      #missionsRoot .m-fit{
        font-size:10px;
        letter-spacing:.08em;
        text-transform:uppercase;
        color:#7dd3fc;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-stats{
        display:flex;
        gap:8px;
        font-variant-numeric:tabular-nums;
        font-size:11px;
        opacity:.86;
      }
      #missionsRoot .m-stats b{
        color:rgba(255,255,255,.96);
        font-weight:700;
      }
      #missionsRoot .m-offer-cta{
        flex:0 0 auto;
        align-self:center;
        width:auto;
      }
      #missionsRoot .m-offer-cta .btn{
        min-height:40px;
        padding:7px 12px;
        font-size:11px;
        font-weight:800;
        letter-spacing:.08em;
        text-transform:uppercase;
        background:transparent;
        border-color:rgba(125,211,252,.38);
        color:#d7f4ff;
      }
      #missionsRoot .m-dossier{
        display:flex;
        flex-direction:column;
        gap:10px;
        padding:6px 2px 8px;
      }
      #missionsRoot .m-dossier-title{
        font-size:24px;
        font-weight:800;
        letter-spacing:.02em;
        line-height:1.08;
        text-transform:none;
      }
      #missionsRoot .m-panel{
        padding:10px 12px;
        border:1px solid rgba(148,180,205,.16);
        border-radius:12px;
        background:rgba(6,10,14,.62);
      }
      #missionsRoot .m-empty{
        padding:18px 12px;
        text-align:center;
      }
      #missionsRoot .m-ready-block{
        display:flex;
        flex-direction:column;
        align-items:center;
        text-align:center;
        gap:6px;
        padding:8px 0 4px;
      }
      #missionsRoot .m-clock{
        font-size:48px;
        font-weight:800;
        letter-spacing:.18em;
        line-height:.95;
        text-shadow:0 10px 28px rgba(0,0,0,.55);
      }
      #missionsRoot .m-clock-sub{
        font-size:12px;
        opacity:.78;
      }
      #missionsRoot .m-bar{
        height:8px;
        width:min(520px, 92%);
        background:rgba(255,255,255,.08);
      }
      #missionsRoot .m-rare{
        display:grid;
        grid-template-columns:44px minmax(0,1fr) auto;
        gap:10px;
        align-items:center;
        width:100%;
        max-width:none;
        margin-top:0;
        padding:8px 10px;
        text-align:left;
        border-radius:12px;
        background:rgba(6,12,10,.7);
      }
      #missionsRoot .m-rare-ico{
        width:44px;
        height:44px;
        border-radius:10px;
      }
      #missionsRoot .m-rare-name{
        font-size:14px;
        font-weight:800;
        white-space:normal;
        overflow:visible;
        text-overflow:unset;
        overflow-wrap:anywhere;
      }
      #missionsRoot .m-rare-tag,
      #missionsRoot .m-rare-sub{
        font-size:10px;
        letter-spacing:.12em;
        text-transform:uppercase;
        opacity:.78;
        white-space:normal;
      }
      #missionsRoot .m-rare-chance{
        font-variant-numeric:tabular-nums;
        font-size:12px;
        font-weight:700;
        color:#7dd3fc;
        white-space:nowrap;
      }
      #missionsRoot .m-resolve-btn,
      #missionsRoot #mResolveBtn.m-resolve-btn{
        width:100%;
        min-height:48px;
        padding:10px 14px;
        font-size:16px;
        font-weight:800;
        letter-spacing:.14em;
        text-transform:uppercase;
        color:#1a0c04;
        background:linear-gradient(180deg,#fb923c,#ea580c);
        border:1px solid rgba(255,210,160,.28);
        box-shadow:0 10px 24px rgba(234,88,12,.28);
      }
      #missionsRoot .m-outcome{
        display:flex;
        align-items:center;
        gap:10px;
        padding:12px;
        border-radius:12px;
        border:1px solid rgba(52,211,153,.28);
        background:rgba(6,24,18,.7);
      }
      #missionsRoot .m-outcome[data-tone="failed"]{
        border-color:rgba(248,113,113,.3);
        background:rgba(32,10,12,.72);
      }
      #missionsRoot .m-outcome[data-tone="partial"]{
        border-color:rgba(125,211,252,.28);
        background:rgba(8,18,28,.72);
      }
      #missionsRoot .m-outcome[data-tone="partial"] .m-outcome-mark{
        background:rgba(125,211,252,.16);
      }
      #missionsRoot .m-outcome[data-tone="partial"] .m-outcome-mark::after{
        border-left-color:#7dd3fc;
        border-bottom-color:#7dd3fc;
      }
      #missionsRoot .m-outcome[data-tone="critical"]{
        border-color:rgba(251,191,36,.34);
        background:rgba(28,20,8,.72);
      }
      #missionsRoot .m-outcome-mark{
        width:28px;
        height:28px;
        border-radius:999px;
        flex:0 0 auto;
        background:rgba(52,211,153,.18);
        position:relative;
      }
      #missionsRoot .m-outcome-mark::after{
        content:"";
        position:absolute;
        left:8px;
        top:6px;
        width:10px;
        height:6px;
        border-left:2px solid #34d399;
        border-bottom:2px solid #34d399;
        transform:rotate(-45deg);
      }
      #missionsRoot .m-outcome[data-tone="failed"] .m-outcome-mark{
        background:rgba(248,113,113,.18);
      }
      #missionsRoot .m-outcome[data-tone="failed"] .m-outcome-mark::after{
        left:9px;
        top:9px;
        width:10px;
        height:0;
        border-left:0;
        border-bottom:2px solid #f87171;
        transform:none;
      }
      #missionsRoot .m-debrief-card .m-report-title{
        font-size:18px;
        font-weight:800;
        letter-spacing:.12em;
        text-transform:uppercase;
      }
      #missionsRoot .m-debrief-card .m-report-values{
        font-size:16px;
        font-weight:800;
      }
      #missionsRoot .m-debrief-return{
        width:100%;
        min-height:48px;
        font-size:15px;
        font-weight:800;
        letter-spacing:.12em;
        text-transform:uppercase;
        color:#06202c;
        background:linear-gradient(180deg,#7dd3fc,#38bdf8);
        border:1px solid rgba(186,230,253,.35);
      }
      #missionsRoot #mTacticalAccess{
        margin:0 0 10px !important;
        padding:8px 10px;
        border:1px solid rgba(125,211,252,.32) !important;
        border-radius:12px;
        background:linear-gradient(90deg, rgba(56,189,248,.1), rgba(8,14,20,.55));
        outline:none;
      }
      #missionsRoot #mTacticalAccess .btn{
        min-height:34px;
        padding:7px 12px;
        font-size:12px;
        font-weight:800;
        letter-spacing:.12em;
        text-transform:uppercase;
        background:transparent;
        border-color:rgba(125,211,252,.38);
        color:#d7f4ff;
      }
      #missionsRoot #mTacticalAccess .m-title{
        font-size:15px;
        letter-spacing:.14em;
        text-transform:uppercase;
      }
      #missionsRoot .m-elite-card-title,
      #missionsRoot .m-elite-kicker{
        font-weight:800;
        letter-spacing:.04em;
      }
      .m-duel-overlay{
        overflow-x:hidden;
      }
      .m-duel-shell{
        min-width:0;
      }
      .m-duel-frame{
        position:relative;
        min-width:0;
      }
      .m-duel-frame .m-duel-stamp{
        top:8px;
        bottom:auto;
        left:8px;
        max-width:calc(100% - 16px);
      }
      .m-duel-cap{
        position:absolute;
        left:0;
        right:0;
        bottom:0;
        z-index:3;
        padding:22px 8px 8px;
        background:linear-gradient(180deg, transparent, rgba(4,8,12,.9) 55%);
        pointer-events:none;
      }
      .m-duel-cap .m-duel-name{
        font-size:13px;
        font-weight:800;
        line-height:1.15;
        margin:0 0 4px;
        color:#f8fbff;
      }
      .m-duel-panel-top{
        align-items:center;
      }
      .m-duel-kicker{
        color:#7dd3fc;
        letter-spacing:.18em;
      }
      .m-duel-title{
        font-size:20px;
        font-weight:800;
        letter-spacing:.04em;
        overflow-wrap:anywhere;
        text-transform:none;
      }
      .m-duel-exchange-kicker{
        font-size:10px;
        font-weight:800;
        letter-spacing:.16em;
        text-transform:uppercase;
        color:rgba(139,154,171,.95);
      }
      .m-duel-name{
        font-size:16px;
        font-weight:800;
        line-height:1.15;
        white-space:normal;
        overflow:visible;
        text-overflow:unset;
        overflow-wrap:anywhere;
        word-break:break-word;
      }
      .m-duel-hp{
        margin-top:6px;
        font-size:11px;
        font-weight:700;
        letter-spacing:.08em;
        text-transform:uppercase;
        font-variant-numeric:tabular-nums;
        color:rgba(232,238,244,.82);
      }
      .m-duel-bar{
        height:8px;
        margin-top:4px;
        border:1px solid rgba(255,255,255,.12);
      }
      .m-duel-log{
        min-height:0;
        max-height:132px;
        overflow:hidden;
      }
      .m-duel-log-lines{
        flex:1 1 auto;
        min-height:0;
        overflow-y:auto;
        overscroll-behavior:contain;
        -webkit-overflow-scrolling:touch;
        scrollbar-width:thin;
      }
      .m-duel-log-head{
        color:rgba(139,154,171,.95);
      }
      .m-duel-log-line{
        padding:5px 0;
        border-radius:0;
        background:transparent;
        border:0;
        border-top:1px solid rgba(255,255,255,.05);
      }
      .m-duel-log-line.is-live{
        color:#e9fdff;
        border-color:rgba(125,211,252,.22);
      }
      @media (max-width: 520px){
        #missionsRoot .m-row,
        #missionsRoot .m-shell-top{
          flex-direction:row;
          align-items:center;
        }
        #missionsRoot .m-offer-main{
          flex-direction:row;
        }
        #missionsRoot .m-offer button.btn.primary,
        #missionsRoot .m-offer-cta .btn{
          width:auto;
        }
        #missionsRoot .m-offer-cta{
          width:auto;
        }
        #missionsRoot .m-clock{
          font-size:42px;
        }
        .m-duel-overlay{
          padding:10px;
        }
        .m-duel-shell{
          padding:12px;
          gap:10px;
          border-radius:16px;
        }
        .m-duel-arena{
          gap:8px;
          grid-template-columns:minmax(0,1fr) 72px minmax(0,1fr);
        }
        .m-duel-panel{
          min-height:0;
          min-width:0;
          padding:10px;
          gap:8px;
        }
        .m-duel-visual{
          min-height:110px;
        }
        .m-duel-name{
          font-size:13px;
        }
        .m-duel-clash{
          min-height:0;
          gap:8px;
        }
        .m-duel-vs-ring{
          width:56px;
          height:56px;
        }
        .m-duel-vs-core{
          font-size:16px;
        }
        .m-duel-clash-text{
          max-width:72px;
          font-size:9px;
        }
      }
      @media (max-width: 360px){
        #missionsRoot .m-offer-title{ font-size:14px; }
        #missionsRoot .m-stats{ gap:6px; font-size:10.5px; }
        .m-duel-arena{ grid-template-columns:minmax(0,1fr) 56px minmax(0,1fr); }
        .m-duel-label{ display:none; }
      }
      @media (prefers-reduced-motion: reduce){
        .m-duel-panel.is-shake,
        .m-duel-panel.is-hit,
        #missionsRoot .m-resolve-btn{
          animation:none;
          transition:none;
        }
      }

      /* Duel climax cleanup — overlay-scoped so Elite visuals stay unchanged */
      .m-duel-overlay{
        padding:8px;
        padding-top:max(8px, env(safe-area-inset-top));
        padding-bottom:max(8px, env(safe-area-inset-bottom));
        overflow:hidden;
      }
      .m-duel-overlay .m-duel-shell{
        min-height:100%;
        height:100%;
        gap:8px;
        padding:10px;
        border-radius:16px;
        overflow:hidden;
      }
      .m-duel-overlay .m-duel-head{
        align-items:center;
        gap:8px;
        flex:0 0 auto;
      }
      .m-duel-overlay .m-duel-kicker{
        flex:0 0 auto;
        letter-spacing:.16em;
      }
      .m-duel-overlay .m-duel-progress{
        flex:1 1 auto;
        min-width:0;
        text-align:center;
        font-size:10px;
        font-weight:800;
        letter-spacing:.14em;
        text-transform:uppercase;
        color:rgba(186,210,224,.88);
      }
      .m-duel-overlay .m-duel-skip{
        min-height:36px;
        min-width:56px;
        z-index:8;
      }
      .m-duel-overlay .m-duel-stage{
        flex:1 1 auto;
        min-height:0;
        gap:8px;
      }
      .m-duel-overlay .m-duel-arena{
        position:relative;
        flex:1 1 0;
        min-height:240px;
        max-height:min(58vh, 500px);
        display:grid;
        grid-template-columns:minmax(0,1fr) minmax(0,1fr);
        gap:6px;
        align-items:stretch;
      }
      .m-duel-overlay .m-duel-panel{
        min-height:0;
        min-width:0;
        padding:0;
        gap:0;
        border-radius:14px;
        background:rgba(5,9,14,.55);
      }
      .m-duel-overlay .m-duel-frame{
        position:relative;
        height:100%;
        min-height:0;
      }
      .m-duel-overlay .m-duel-visual{
        position:absolute;
        inset:0;
        min-height:100%;
        border-radius:14px;
        border:0;
      }
      .m-duel-overlay .m-duel-stamp,
      .m-duel-overlay .m-duel-label,
      .m-duel-overlay .m-duel-footer,
      .m-duel-overlay .m-duel-title,
      .m-duel-overlay .m-duel-sub{
        display:none !important;
      }
      .m-duel-overlay .m-duel-state,
      .m-duel-overlay .m-duel-stage-meta{
        position:absolute;
        width:1px;
        height:1px;
        overflow:hidden;
        clip:rect(0,0,0,0);
      }
      .m-duel-overlay .m-duel-side{
        position:absolute;
        top:8px;
        left:8px;
        z-index:4;
        max-width:calc(100% - 16px);
        padding:3px 7px;
        border-radius:999px;
        background:rgba(5,10,14,.62);
        border:1px solid rgba(255,255,255,.08);
        font-size:9px;
        letter-spacing:.14em;
        color:rgba(220,232,240,.78);
        white-space:nowrap;
        overflow:hidden;
        text-overflow:ellipsis;
      }
      .m-duel-overlay .m-duel-cap{
        padding:28px 10px 10px;
      }
      .m-duel-overlay .m-duel-cap .m-duel-name{
        font-size:14px;
        font-weight:800;
        line-height:1.2;
        margin:0 0 4px;
        overflow-wrap:anywhere;
      }
      .m-duel-overlay .m-duel-hp{
        margin-top:0;
        font-size:10px;
      }
      .m-duel-overlay .m-duel-bar{
        height:7px;
        margin-top:4px;
      }
      .m-duel-overlay .m-duel-portrait{
        transform:scale(1.12);
        object-position:center 16%;
      }
      .m-duel-overlay .m-duel-panel.is-enemy .m-duel-portrait{
        object-position:center 18%;
      }
      .m-duel-overlay .m-duel-clash{
        position:absolute;
        left:50%;
        top:44%;
        transform:translate(-50%,-50%);
        z-index:6;
        min-height:0;
        width:max-content;
        max-width:42%;
        gap:6px;
        pointer-events:none;
      }
      .m-duel-overlay .m-duel-clash::before{ display:none; }
      .m-duel-overlay .m-duel-vs-ring{
        width:52px;
        height:52px;
        background:rgba(6,10,14,.82);
        border:1px solid rgba(125,211,252,.38);
        box-shadow:0 8px 24px rgba(0,0,0,.45);
      }
      .m-duel-overlay .m-duel-vs-core{
        font-size:15px;
        letter-spacing:.16em;
        text-indent:.16em;
      }
      .m-duel-overlay .m-duel-clash-text{
        max-width:128px;
        font-size:10px;
        letter-spacing:.08em;
        line-height:1.3;
        padding:4px 7px;
        border-radius:8px;
        background:rgba(6,10,14,.78);
        color:#e8f4fb;
      }
      .m-duel-overlay .m-duel-result{
        max-width:128px;
        font-size:10px;
      }
      .m-duel-overlay .m-duel-log{
        flex:0 0 auto;
        min-height:72px;
        max-height:108px;
        overflow:hidden;
        padding:8px 10px;
        border-radius:12px;
      }
      .m-duel-overlay .m-duel-log-lines{
        max-height:68px;
        overflow-y:auto;
        -webkit-overflow-scrolling:touch;
        gap:0;
      }
      .m-duel-overlay .m-duel-log-line{
        padding:4px 0;
        font-size:12px;
        line-height:1.35;
        overflow-wrap:anywhere;
      }
      @media (max-width: 520px){
        .m-duel-overlay .m-duel-arena{
          min-height:220px;
          max-height:min(56vh, 420px);
          gap:5px;
          grid-template-columns:minmax(0,1fr) minmax(0,1fr);
        }
        .m-duel-overlay .m-duel-frame{ min-height:0; }
        .m-duel-overlay .m-duel-vs-ring{ width:48px; height:48px; }
        .m-duel-overlay .m-duel-vs-core{ font-size:14px; }
        .m-duel-overlay .m-duel-cap .m-duel-name{ font-size:13px; }
        .m-duel-overlay .m-duel-head{ flex-direction:row; align-items:center; }
      }
      @media (max-width: 360px){
        .m-duel-overlay .m-duel-arena{
          min-height:200px;
          max-height:min(52vh, 360px);
          grid-template-columns:minmax(0,1fr) minmax(0,1fr);
        }
        .m-duel-overlay .m-duel-frame{ min-height:0; }
        .m-duel-overlay .m-duel-clash-text{ max-width:108px; font-size:9px; }
      }
    `;
    document.head.appendChild(st);
  }

  // =========================
  // Modal wiring
  // =========================
  function bindOnceModalClicks() {
    if (!_modal) return;
    if (_modal.__AH_MISSIONS_BOUND) return;
    _modal.__AH_MISSIONS_BOUND = 1;

    _modal.addEventListener("click", (e) => {
      if (e.target === _modal) close();
    });

    _modal.addEventListener("click", (e) => {
      const btn = e.target?.closest?.("button[data-act], [data-act]");
      if (!btn) return;
      const act = btn.dataset.act;
      if (!act) return;
      if (act === "open_tactical_ops") return void openTacticalOps().catch(err => {
        const status = document.getElementById("mTacticalAccessStatus");
        if (status) status.textContent = String(err?.message || "Tactical Ops could not open. Try again.");
      });

      if (act === "guided_start" || act === "guided_relay" || act === "guided_gear") return void guidedAction(act);

      if (act === "missions_tab") { const tab = String(btn.dataset.tab || "").toLowerCase(); if (["active", "available", "elite"].includes(tab)) { _missionsCompactTab = tab; _missionsCompactTabManual = true; render(); } return; }
      if (act === "refresh") return void doRefresh();
      if (act === "start")   return void doStart(btn.dataset.tier || "", btn.dataset.offer || "");
      if (act === "elite_briefing") return void openEliteBriefing(btn.dataset.operationKey || btn.dataset.operation || "");
      if (act === "elite_select_plan") { if (_eliteBriefingState) { _eliteBriefingState.selectedPlan = normalizeTacticalChoiceKey(btn.dataset.plan || btn.value || ""); render(); } return; }
      if (act === "elite_start") return void doEliteStart(btn.dataset.operationKey || btn.dataset.operation || "", selectedTacticalChoiceForButton(btn));
      if (act === "elite_operation_begin") return void doEliteOperationBegin();
      if (act === "elite_operation_action") return void doEliteOperationAction(btn.dataset.tacticalAction || "", btn.dataset.expectedRound);
      if (act === "resolve") return void doResolve().then(async () => {
        if (!window.Onboarding?.getFirstSignal()?.eligible || window.Onboarding.getFirstSignal().state === "COMPLETED") return;
        await window.Onboarding?.refreshContinuity();
        window.StoryDelivery?.refreshHub("mission_resolved");
        render();
      }).catch(err => renderError("Refresh failed", String(err?.message || err)));
      if (act === "review_next_move") {
        _missionDebriefState = null;
        close();
        try {
          window.dispatchEvent(new CustomEvent("ah:session-state-changed", { detail: { source: "mission_resolved" } }));
        } catch (_) {}
        if (typeof window.HomeNav?.openHub === "function") return void window.HomeNav.openHub();
        return void document.querySelector('#ahBottomNav [data-go="hub"]')?.click();
      }
      if (act === "replay_cinematic" && _missionDebriefState?.encounter) return void playMissionScene(_missionDebriefState.encounter);
      if (act === "continue_mission_debrief") { _missionDebriefState = null; return void render(); }
      if (act === "elite_briefing_back") { _eliteBriefingState = null; _eliteBriefingBusy = false; return void render(); }
      if (act === "elite_operation_close") return void doEliteOperationDismiss(btn.dataset.operationId || "");
      if (act === "claim_blue_signal_frame") return void doClaimBlueSignalFrame();
      if (act === "open_frames") return void openFrames();
      if (act === "close")   return void close();
      if (act === "toggle_help") { _missionsHelpOpen = !_missionsHelpOpen; return void render(); }
      if (act === "back_to_offers") { _pendingStart = null; stopTick(); return void loadState({ force: true, reason: "back_to_offers" }); }
    });

    const closeBtn = el("closeMissions");
    if (closeBtn && !closeBtn.__AH_MISSIONS_BOUND) {
      closeBtn.__AH_MISSIONS_BOUND = 1;
      closeBtn.addEventListener("click", (e) => { e.preventDefault(); close(); });
    }

    const refreshBtn = el("missionsRefresh");
    if (refreshBtn && !refreshBtn.__AH_MISSIONS_BOUND) {
      refreshBtn.__AH_MISSIONS_BOUND = 1;
      refreshBtn.addEventListener("click", (e) => { e.preventDefault(); doRefresh(); });
    }

    const resolveBtn = el("missionsResolve");
    if (resolveBtn && !resolveBtn.__AH_MISSIONS_BOUND) {
      resolveBtn.__AH_MISSIONS_BOUND = 1;
      resolveBtn.addEventListener("click", (e) => { e.preventDefault(); doResolve(); });
    }
  }

  function ensureModal() {
    ensureStyles();

    _modal = el("missionsBack") || el("missionsModal");
    _root  = el("missionsRoot");

    if (_modal && _root) {
      bindOnceModalClicks();
      return;
    }

    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div id="missionsModal" style="position:fixed; inset:0; display:none; align-items:center; justify-content:center; padding:12px; background:rgba(0,0,0,.72); z-index:999999;">
        <div style="width:min(560px, 100%); max-height:calc(100vh - 24px); overflow:hidden; background:rgba(14,16,18,.92); border:1px solid rgba(255,255,255,.10); border-radius:16px; box-shadow:0 18px 60px rgba(0,0,0,.65); display:flex; flex-direction:column; min-height:0;">
          <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 12px 0 12px;">
            <div style="font-weight:900;color:#fff;">Missions</div>
            <button type="button" class="btn" data-act="close">×</button>
          </div>
          <div id="missionsRoot" style="padding:12px; overflow:auto; min-height:0;"></div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap.firstElementChild);

    _modal = el("missionsModal");
    _root  = el("missionsRoot");
    bindOnceModalClicks();
  }

  function open() {
    ensureModal();
    if (!_modal) return false;
    if (_modal.style.display !== "none" && _modal.classList.contains("is-open")) {
      return true;
    }
    
    // ANALYTICS: gracz otworzył ekran misji
    track("missions_opened");

    _modal.style.display = "flex";
    _modal.classList.add("is-open");
    document.body.classList.add("missions-open");

    try {
      window.navRegister?.(_modal.id, {
        close,
        isOpen: () => !!_modal && _modal.style.display !== "none",
      });
    } catch (_) {}
    try { window.navOpen?.(_modal.id); } catch (_) {}

    renderLoading("Loading missions…");
    loadState({ reason: "open" });
    void window.StoryDelivery?.refreshReturn();
    return true;
  }

  function close() {
    if (!_modal) return;
    _guidedFocus = false;
    _tacticalEntryFocused = false;

    missionScenePlayback?.abort();
    destroyEliteCombatStage("missions_close");
    _modal.classList.remove("is-open");
    _modal.style.display = "none";
    document.body.classList.remove("missions-open");

    stopTick();
    try { window.navClose?.(_modal.id); } catch (_) {}
  }

  // =========================
  // Server clock + helpers
  // =========================
  let _serverOffsetSec = 0;

  function _syncServerClock(payload) {
    const nowTs = Number(payload?.now_ts || payload?.nowTs || 0);
    if (!nowTs) return;
    const clientNow = Date.now() / 1000;
    _serverOffsetSec = nowTs - clientNow;
  }

  function _nowSec() { return (Date.now() / 1000) + _serverOffsetSec; }

  function _fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function _fmtClock(ts) {
    try {
      const d = new Date(Number(ts) * 1000);
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
    } catch (_) { return ""; }
  }

  // =========================
  // Rare Drop extraction (robust)
  // =========================
  function _normRarity(r) {
    r = String(r || "").toLowerCase().trim();
    if (!r) return "";
    if (r === "leg" || r === "legend") return "legendary";
    if (r === "epi") return "epic";
    return r;
  }

  function _chanceToPct(v) {
    if (v == null) return null;

    if (typeof v === "string") {
      const s = v.trim();

      const frac = s.match(/(\d+)\s*\/\s*(\d+)/);
      if (frac) {
        const a = Number(frac[1]), b = Number(frac[2]);
        if (Number.isFinite(a) && Number.isFinite(b) && b > 0) return (a * 100) / b;
      }

      const m = s.match(/([\d.]+)/);
      if (!m) return null;
      const n = Number(m[1]);
      if (!Number.isFinite(n)) return null;

      if (s.includes("%")) return n;
      if (n <= 1) return n * 100;
      return n;
    }

    if (typeof v === "number") {
      if (!Number.isFinite(v)) return null;
      if (v <= 1) return v * 100;
      return v;
    }

    return null;
  }

  function _fmtPct(pct) {
    if (pct == null || !Number.isFinite(pct)) return "";
    if (pct < 1) return `${pct.toFixed(2)}%`;
    if (pct < 10) return `${pct.toFixed(1)}%`;
    return `${Math.round(pct)}%`;
  }

  function _guessIconFromKey(key, slot) {
    key = String(key || "");
    slot = String(slot || "");
    if (!key) return "";

    if (key.startsWith("http://") || key.startsWith("https://") || key.startsWith("/")) return key;

    const ext = key.includes(".") ? "" : ".png";
    const base = key.replace(/^equip\//, "").replace(/^items\//, "");

    const isEquip =
      !!slot ||
      /weapon|armor|cloak|collar|helmet|ring|offhand|badge|pet|rune|gloves|fangs/i.test(base);

    const folder = isEquip ? "equip" : "items";
    return `/assets/${folder}/${base}${ext}`;
  }

  function _extractRareDrop(fromObj) {
  if (!fromObj || typeof fromObj !== "object") return null;

  // 1) Prefer nested object (ONLY if explicitly provided)
  const nested =
    fromObj.possibleRareDrop || fromObj.possible_rare_drop ||
    fromObj.rareDropPreview  || fromObj.rare_drop_preview ||
    fromObj.rareDrop         || fromObj.rare_drop ||
    fromObj.rareItem         || fromObj.rare_item ||
    fromObj.possibleDrop     || fromObj.possible_drop ||
    null;

  if (nested && typeof nested === "object") {
    return _normalizeRareDropObj(nested);
  }

  // 2) Allow FLAT fields, but ONLY if they look like real drop metadata
  const flatKey =
    fromObj.rare_item_key || fromObj.rareItemKey ||
    fromObj.rare_drop_key || fromObj.rareDropKey ||
    fromObj.rare_key      || fromObj.rareKey ||
    "";

  const flatIcon =
    fromObj.rare_icon_url || fromObj.rareIconUrl ||
    fromObj.rare_icon     || fromObj.rareIcon ||
    fromObj.rare_img      || fromObj.rareImg ||
    "";

  const flatChance =
    fromObj.rare_chance || fromObj.rareChance ||
    fromObj.rare_drop_chance || fromObj.rareDropChance ||
    fromObj.rare_pct || fromObj.rarePct ||
    fromObj.rare_percent || fromObj.rarePercent ||
    null;

  const flatRarity =
    fromObj.rare_rarity || fromObj.rareRarity ||
    fromObj.rare_quality || fromObj.rareQuality ||
    "";

  // ✅ IMPORTANT: if no key/icon/chance/rarity => DO NOT RENDER
  const hasAnySignal = !!(flatKey || flatIcon || flatChance != null || flatRarity);
  if (!hasAnySignal) return null;

  return _normalizeRareDropObj({
    item_key: flatKey,
    icon: flatIcon,
    chance: flatChance,
    rarity: flatRarity,
    name: fromObj.rare_name || fromObj.rareName || "",
    slot: fromObj.rare_slot || fromObj.rareSlot || "",
    note: fromObj.rare_note || fromObj.rareNote || "",
  });
}

// helper: requires real identity (key or icon). No more "title as item"
function _normalizeRareDropObj(obj) {
  if (!obj || typeof obj !== "object") return null;

  const key = String(obj.item_key || obj.itemKey || obj.key || obj.id || "");
  const iconRaw = String(obj.iconUrl || obj.icon_url || obj.icon || obj.img || obj.image || obj.url || "");

  // ✅ HARD GUARD: if neither key nor icon → not a real drop preview
  if (!key && !iconRaw) return null;

  const name = String(obj.name || obj.title || obj.label || obj.item_name || obj.itemName || key || "Rare Drop");
  const rarity = _normRarity(obj.rarity || obj.quality || obj.tier || obj.r || "");
  const chancePct = _chanceToPct(obj.chance ?? obj.chancePct ?? obj.pct ?? obj.percent ?? obj.odds ?? obj.prob ?? obj.probability);
  const slot = String(obj.slot || obj.item_slot || obj.itemSlot || "");
  const note = String(obj.note || obj.hint || obj.desc || obj.description || "");

  const icon = iconRaw || _guessIconFromKey(key, slot);

  return {
    name,
    rarity,
    chancePct,
    key,
    slot,
    note,
    iconUrl: assetUrl(icon),
    _raw: obj
  };
}

  function renderRareDropCard(rare) {
    if (!rare) return "";
    const rarity = _normRarity(rare.rarity);
    const chance = rare.chancePct != null ? _fmtPct(rare.chancePct) : "";
    const subParts = [];
    if (rarity) subParts.push(rarity.toUpperCase());
    if (rare.slot) subParts.push(String(rare.slot).toUpperCase());
    if (rare.note) subParts.push(rare.note);

    const sub = subParts.filter(Boolean).join(" · ");
    const img = rare.iconUrl ? `
      <img src="${esc(rare.iconUrl)}" alt="${esc(rare.name)}" loading="lazy" decoding="async"
        onerror="this.remove(); this.parentNode && this.parentNode.insertAdjacentHTML('beforeend','<div class=&quot;m-rare-fallback&quot;>★</div>');" />
    ` : `<div class="m-rare-fallback">★</div>`;

    return `
      <div class="m-rare" data-rarity="${esc(rarity || "")}">
        <div class="m-rare-ico">${img}</div>
        <div class="m-rare-meta">
          <div class="m-rare-tag">Possible rare drop</div>
          <div class="m-rare-name">${esc(rare.name || "Rare Drop")}</div>
          <div class="m-rare-sub">${esc(sub || "Keep an eye on the loot…")}</div>
        </div>
        <div class="m-rare-chance">${chance ? esc(chance) : `<span style="opacity:.8">Rare</span>`}</div>
      </div>
    `;
  }

  // =========================
  // Active parsing (improved)
  // =========================
  let _legacyAnchor = null;

  function _missionTimeInfo(m) {
    const started = Number(m?.started_ts || m?.start_ts || m?.start_time || m?.startTime || 0);
    const dur = Number(m?.duration_sec || m?.duration || m?.durationSec || 0);
    const ends =
      Number(m?.ends_ts || m?.ready_at_ts || m?.ready_at || m?.endsTs || 0) ||
      (started && dur ? (started + dur) : 0);

    const now = _nowSec();
    let remaining = 0;

    if (ends) remaining = ends - now;
    else {
      const rawLeft = (m?.leftSec ?? m?.left_sec);
      remaining = (typeof rawLeft === "number") ? rawLeft : Number(rawLeft || 0);
    }

    remaining = Number.isFinite(remaining) ? remaining : 0;

    const st = String(m?.state || m?.status || "").toLowerCase();
    const isRunning = (remaining > 1) || (st === "in_progress" || st === "running" || st === "active");
    const isReady = (remaining <= 1) && (st === "completed" || st === "ready" || st === "done" || st === "");

    return {
      started,
      dur,
      ends,
      remaining,
      isRunning,
      isReady,
      sortTs: ends || started || 0
    };
  }

  function _pickActiveFromList(list) {
    if (!Array.isArray(list) || !list.length) return null;

    let best = null;
    let bestScore = -1;
    let bestTs = -1;

    for (const m of list) {
      if (!m || typeof m !== "object") continue;
      const t = _missionTimeInfo(m);

      // score: RUNNING (30) > READY (10) > ignore (0)
      const score = t.isRunning ? 30 : (t.isReady ? 10 : 0);
      if (score <= 0) continue;

      if (score > bestScore || (score === bestScore && t.sortTs > bestTs)) {
        best = m;
        bestScore = score;
        bestTs = t.sortTs;
      }
    }
    return best || null;
  }

  function _primaryActive(payload) {
    return (
      payload?.active_mission ||
      payload?.activeMission ||
      payload?.active ||
      payload?.current_mission ||
      payload?.currentMission ||
      payload?.mission ||
      payload?.current ||
      null
    );
  }

  function getActive(payload) {
    const list =
      payload?.user_missions || payload?.userMissions || payload?.missions || null;

    const primary = _primaryActive(payload);
    const listPick = _pickActiveFromList(list);

    // if primary exists but looks READY while list has RUNNING → trust list
    let am = primary && typeof primary === "object" ? primary : null;
    if (!am && listPick) am = listPick;

    if (am && listPick && am !== listPick) {
      const pInfo = _missionTimeInfo(am);
      const lInfo = _missionTimeInfo(listPick);
      if (pInfo.isReady && lInfo.isRunning) am = listPick;
    }

    if (!am || typeof am !== "object") return { status: "NONE" };

    const title = am.title || am.name || am.label || "Mission";
    const subtitle = String(am.subtitle || "");
    const lore = String(am.lore || am.desc || "");
    const modifierLabel = String(am.modifierLabel || "");
    const rareHint = String(am.rareHint || "");
    const rewardIntent = Array.isArray(am.rewardIntent) ? am.rewardIntent : [];
    const eliteMission = am.eliteMission === true || !!am.eliteOperationKey;
    const tacticalChoice = normalizeTacticalChoiceKey(am.tacticalChoice || am.eliteTacticalChoice || "standard_plan");
    const activeTacticalChoiceLabel = String(am.tacticalChoiceLabel || am.eliteTacticalChoiceLabel || tacticalChoiceLabel(tacticalChoice));
    const tacticalEffectLine = String(am.tacticalEffectLine || am.eliteTacticalEffectLine || "");

    const started = Number(am.started_ts || am.start_ts || am.start_time || am.startTime || 0);
    const dur = Number(am.duration_sec || am.duration || am.durationSec || 0);
    const ends =
      Number(am.ends_ts || am.ready_at_ts || am.ready_at || am.endsTs || 0) ||
      (started && dur ? (started + dur) : 0);

    const stRaw = String(am.status || am.state || "").toUpperCase();

    if (ends) {
      const now = _nowSec();
      const total = dur || Math.max(1, ends - (started || ends));
      const remaining = Math.max(0, Math.ceil(ends - now));
      const pct = Math.min(1, Math.max(0, 1 - (remaining / total)));
      return {
        status: remaining > 0 ? "RUNNING" : "READY",
        title,
        subtitle,
        lore,
        modifierLabel,
        rareHint,
        rewardIntent,
        eliteMission,
        tacticalChoice,
        tacticalChoiceLabel: activeTacticalChoiceLabel,
        tacticalEffectLine,
        started_ts: started,
        duration_sec: dur || total,
        ends_ts: ends,
        remaining,
        total,
        pct,
        readyAt: am.readyAt || am.ready_at_label || _fmtClock(ends),
        __raw: am
      };
    }

    const rawLeft = (am.leftSec ?? am.left_sec);
    const left = (typeof rawLeft === "number") ? rawLeft : Number(rawLeft || 0);

    let status = stRaw;
    if (!status) status = (left > 0 ? "RUNNING" : "READY");
    if (status === "ACTIVE") status = "RUNNING";
    if (status === "COMPLETED") status = "READY";

    if (status === "RUNNING") {
      const now = _nowSec();
      if (!_legacyAnchor || _legacyAnchor.left !== left || _legacyAnchor.title !== title) {
        _legacyAnchor = { left, at: now, title };
      }
      const elapsed = Math.max(0, now - _legacyAnchor.at);
      const remaining = Math.max(0, Math.ceil(_legacyAnchor.left - elapsed));
      const total = Math.max(1, Number(am.duration_sec || am.duration || _legacyAnchor.left || 1));
      const pct = Math.min(1, Math.max(0, 1 - (remaining / total)));
      return { status: remaining > 0 ? "RUNNING" : "READY", title, subtitle, lore, modifierLabel, rareHint, rewardIntent, eliteMission, tacticalChoice, tacticalChoiceLabel: activeTacticalChoiceLabel, tacticalEffectLine, remaining, total, pct, readyAt: am.readyAt || "", __raw: am };
    }

    if (status === "READY") {
      return { status: "READY", title, subtitle, lore, modifierLabel, rareHint, rewardIntent, eliteMission, tacticalChoice, tacticalChoiceLabel: activeTacticalChoiceLabel, tacticalEffectLine, remaining: 0, total: Math.max(1, dur || 1), pct: 1, readyAt: am.readyAt || "", __raw: am };
    }

    return { status: "NONE" };
  }

  function _activeFromPending() {
    if (!_pendingStart) return { status: "NONE" };
    const now = _nowSec();
    const started = Number(_pendingStart.startedClientSec || now);
    const dur = Math.max(1, Number(_pendingStart.durationSec || 60));
    const ends = started + dur;
    const remaining = Math.max(0, Math.ceil(ends - now));
    const pct = Math.min(1, Math.max(0, 1 - (remaining / dur)));
    return {
      status: remaining > 0 ? "RUNNING" : "READY",
      title: _pendingStart.title || "Mission",
      subtitle: _pendingStart.subtitle || "",
      lore: _pendingStart.lore || "",
      modifierLabel: _pendingStart.modifierLabel || "",
      rareHint: _pendingStart.rareHint || "",
      rewardIntent: Array.isArray(_pendingStart.rewardIntent) ? _pendingStart.rewardIntent : [],
      started_ts: started,
      duration_sec: dur,
      ends_ts: ends,
      remaining,
      total: dur,
      pct,
      readyAt: _fmtClock(ends),
      __pending: true,
      __raw: null
    };
  }

  function _pendingValid() {
    return !!(_pendingStart && Date.now() < Number(_pendingStart.untilMs || 0));
  }

  // =========================
  // Tick
  // =========================
  function startTick() {
    stopTick();
    _tick = setInterval(() => {
      const payload = normalizePayload(_state);
      const real = payload ? getActive(payload) : { status: "NONE" };
      const a = (real.status === "NONE" && _pendingValid()) ? _activeFromPending() : real;
      if (a.status === "NONE") return;
      const tactical = a.__raw?.eliteOperation;
      const operationId = textOrEmpty(tactical?.operationId || a.__raw?.id);
      if (tactical?.tacticalEnabled && tactical?.phase === "preparing" && a.status === "READY" && operationId && _eliteReadyRefreshOperationId !== operationId) {
        _eliteReadyRefreshOperationId = operationId;
        stopTick();
        void loadState({ force: true, reason: "elite_timer_ready" });
        return;
      }
      paintWaiting(a);
    }, 1000);
  }

  function stopTick() {
    if (_tick) clearInterval(_tick);
    _tick = null;
  }

  // =========================
  // API + normalize (keeps extras)
  // =========================
  async function api(path, body) {
    if (!_apiPost) throw new Error("Missions: apiPost missing");
    const res = await _apiPost(path, body);

    if (res && typeof res === "object" && res.ok === false) {
      const msg = res.message || res.reason || res.error || "NOT_OK";
      const err = new Error(String(msg));
      err.data = res;
      throw err;
    }
    return res;
  }

  function _mergeExtras(base, src, skipSet) {
    if (!src || typeof src !== "object") return base;
    for (const k of Object.keys(src)) {
      if (skipSet && skipSet.has(k)) continue;
      if (base[k] === undefined) base[k] = src[k];
    }
    return base;
  }

  function normalizePayload(res) {
    if (!res || typeof res !== "object") return null;

    if (res.state && typeof res.state === "object") {
      const base = { ...res.state };
      _mergeExtras(base, res, new Set(["state", "ok"]));
      return base;
    }

    if (res.data && typeof res.data === "object") {
      const d = res.data;
      if (d.state && typeof d.state === "object") {
        const base = { ...d.state };
        _mergeExtras(base, d, new Set(["state", "ok"]));
        _mergeExtras(base, res, new Set(["data", "ok"]));
        return base;
      }
      const base = { ...d };
      _mergeExtras(base, res, new Set(["data", "ok"]));
      return base;
    }

    if (res.payload && typeof res.payload === "object") {
      const p = res.payload;
      if (p.state && typeof p.state === "object") {
        const base = { ...p.state };
        _mergeExtras(base, p, new Set(["state", "ok"]));
        _mergeExtras(base, res, new Set(["payload", "ok"]));
        return base;
      }
      const base = { ...p };
      _mergeExtras(base, res, new Set(["payload", "ok"]));
      return base;
    }

    if (res.result && typeof res.result === "object") {
      const r = res.result;
      if (r.state && typeof r.state === "object") {
        const base = { ...r.state };
        _mergeExtras(base, r, new Set(["state", "ok"]));
        _mergeExtras(base, res, new Set(["result", "ok"]));
        return base;
      }
      const base = { ...r };
      _mergeExtras(base, res, new Set(["result", "ok"]));
      return base;
    }

    return res;
  }

  function renderTags(parts = []) {
    const tags = parts
      .map((part) => String(part || "").trim())
      .filter(Boolean);
    if (!tags.length) return "";
    return `<div class="m-tag-row">${tags.map((tag) => `<span class="m-tag">${esc(tag)}</span>`).join("")}</div>`;
  }

  function blueSignalHuntProgress(payload) {
    const raw = payload?.blueSignalHunt || payload?.blue_signal_hunt || payload?.lastResolve?.blueSignalHunt || null;
    return raw && typeof raw === "object" ? raw : null;
  }

  // Blue Signal event is archived; keep helper/data compatibility but do not render in Missions.
  function renderBlueSignalHuntCard(progress) {
    if (!progress || typeof progress !== "object") return "";
    const eventEnabled = !!progress.eventEnabled;
    const eventArchived = !!progress.eventArchived || !eventEnabled;
    const fragments = Number(progress.fragments || 0);
    const frameRequirement = Number(progress.frameRequirement || 10);
    const fragmentCap = Number(progress.fragmentCap || 20);
    const frameClaimed = !!progress.frameClaimed;
    const canClaimFrame = !!progress.canClaimFrame && !eventArchived;
    const body = textOrEmpty(progress.body) || "Event ended. Blue Signal Hunt is now archived. Existing progress, claims, and history remain recorded.";
    const archiveCopy = textOrEmpty(progress.archiveCopy) || "Event ended. Blue Signal Hunt archived. No new Blue Signals can be earned.";
    const safetyLine = textOrEmpty(progress.safetyLine) || "Cosmetic only. No combat power.";
    const title = textOrEmpty(progress.eventName) || "Blue Signal Hunt";
    const shouldShow = eventEnabled || eventArchived || fragments > 0 || frameClaimed;
    if (!shouldShow) return "";

    let cta = "";
    if (frameClaimed) {
      cta = `<button type="button" class="btn primary" data-act="open_frames">Open Frames</button>`;
    } else if (canClaimFrame) {
      cta = `<button type="button" class="btn primary" data-act="claim_blue_signal_frame">Claim Frame</button>`;
    } else if (eventArchived) {
      cta = `<button type="button" class="btn" disabled>Event ended</button>`;
    } else if (eventEnabled) {
      cta = `<button type="button" class="btn" disabled>Need ${frameRequirement} Fragments</button>`;
    } else {
      cta = `<button type="button" class="btn" disabled>Event ended</button>`;
    }

    const progressText = `${fragments} / ${frameRequirement} fragments`;
    const subline = frameClaimed
      ? "Blue Signal Frame unlocked."
      : eventArchived
        ? archiveCopy
        : `Cap: ${fragmentCap} max fragments`;
    const fragmentClarity = renderClarityHint({
      iconKey: "blue_signal_fragment",
      eyebrow: eventArchived ? "Archived reward" : "Event progress",
      title: eventArchived ? "Blue Signal Hunt archived" : "Blue Signal Fragment",
      body: eventArchived
        ? "Event ended. No new Blue Signals can be earned. Existing progress and ownership remain recorded."
        : `${progressText}. Real event reward and progress item.`,
      tone: "fragment"
    });

    return `
      <div class="m-card" style="margin-top:10px;">
        <div class="m-row" style="align-items:flex-start; gap:12px;">
          <div style="min-width:0; flex:1;">
            <div class="m-title">${esc(title)}</div>
            <div class="m-muted" style="margin-top:6px;">${esc(body)}</div>
            ${fragmentClarity}
            <div class="m-tag-row" style="margin-top:10px;">
              ${renderTagWithIcon(progressText, "blue_signal_fragment")}
              <span class="m-tag">${frameClaimed ? "Frame claimed" : "Frame reward: Blue Signal Frame"}</span>
              ${eventArchived ? `<span class="m-tag">Event ended</span>` : ""}
            </div>
            <div class="m-muted" style="margin-top:8px;">${esc(subline)}</div>
            <div class="m-muted" style="margin-top:4px;">${esc(safetyLine)}</div>
          </div>
          <div style="display:flex; align-items:center; justify-content:flex-end;">
            ${cta}
          </div>
        </div>
      </div>
    `;
  }

  function renderHelpPanel() {
    if (!_missionsHelpOpen) return "";
    return `
      <div class="m-help">
        <div class="m-help-title">How Missions Work</div>
        <div class="m-help-copy">Pick a route. Each mission has a difficulty, reward focus and sometimes a special condition.</div>
        <div class="m-help-copy">Recommended stats: Stats like AGI / DEF show what helps on that route. They are not required, but they can improve the result.</div>
        <div class="m-help-copy">Mission completed = mission finished and rewards were resolved.</div>
        <div class="m-help-copy">Pet fit = how well your active pet matched recommended mission traits.</div>
        <div class="m-help-copy">Bonus found = extra result actually recovered during resolve.</div>
        <div class="m-help-copy">Outcomes: Critical Success = best result. Success = normal clear. Partial Success = you recovered something, but missed part of the reward. Failed = the route held. Return stronger.</div>
      </div>
    `;
  }


  function resolveNextMilestoneLabel(progression) {
    const milestones = progression?.signalMilestones;
    if (!milestones || typeof milestones !== "object") return "";
    const next = milestones.nextClaimable && typeof milestones.nextClaimable === "object"
      ? milestones.nextClaimable
      : (Array.isArray(milestones.milestones) ? milestones.milestones : []).find((m) => m && (m.status === "claimable" || m.status === "locked"));
    if (!next) return "";
    const label = toText(next.shortLabel || next.name, "");
    const missing = Math.max(0, n(next.missingPower, 0));
    if (!label) return "";
    return missing > 0 ? `Next milestone: ${label} — ${missing} missing` : `Next milestone: ${label}`;
  }

  function buildElitePreviewCards(progression) {
    if (!progression || typeof progression !== "object") return [];

    const sp = Math.max(0, n(progression.signalPower, 0));
    const bossPreview = progression.bossWallPreview;
    const wall = progression.moonlabWall || { available: false };
    const recommended = toText(progression.recommendedAction, "Complete standard routes and strengthen your profile.");
    const nextUnlock = toText(progression.nextUnlockLabel, "Next Signal threshold");
    const missingPower = Math.max(0, n(progression.missingPower, 0));
    const milestoneHint = resolveNextMilestoneLabel(progression);
    const cards = [];

    if (bossPreview && bossPreview.available) {
      const boss = bossPreview.currentBoss || {};
      const bossName = toText(boss.name, "Unknown Boss");
      const floorNum = Math.max(1, n(bossPreview.currentFloor, 1));
      const bossStatus = formatBossPrepStatusFromPreview(bossPreview);
      const bossLocked = bossStatus === "Locked" || bossStatus === "Cooling Down";
      const requiredPower = Math.max(0, n(boss.requiredSignalPower, 0));
      const bossMissing = Math.max(0, n(boss.missingPower, 0));
      const rewardPreview = toText(
        boss.rewardPreview,
        "MoonLab floor clear rewards remain handled by MoonLab."
      );
      const bestMove = boss.status === "ready_preview"
        ? toText(boss.readyCopy, "Your signal can challenge this chamber. Enter MoonLab from the Map/Hub.")
        : toText(boss.recommendedAction, resolveBossPrepBestMove(wall, sp, recommended));
      cards.push({
        title: `Boss Prep Preview: ${bossName} Pattern`,
        requires: `Requires: ${requiredPower} Signal Power`,
        purpose: "Study the current MoonLab wall before entering deeper.",
        link: bossMissing > 0
          ? `Missing: +${bossMissing} Signal Power`
          : `MoonLab Floor ${floorNum} · ${bossName}`,
        status: bossStatus,
        bestMove,
        rewardPreview,
        ctaLabel: elitePreviewCtaLabel(bossStatus, bossLocked),
        locked: bossLocked,
      });
    } else if (wall.available) {
      const bossName = toText(wall.bossName, "Unknown Boss");
      const floorNum = Math.max(1, n(wall.currentFloor, 1));
      const bossStatus = formatBossPrepStatus(wall, sp);
      const bossLocked = bossStatus === "Locked";
      cards.push({
        title: `Boss Prep: ${bossName} Pattern`,
        requires: "MoonLab Boss Wall active",
        purpose: "Study the current wall before entering MoonLab.",
        link: `MoonLab Floor ${floorNum} · ${bossName}`,
        status: bossStatus,
        bestMove: resolveBossPrepBestMove(wall, sp, recommended),
        ctaLabel: elitePreviewCtaLabel(bossStatus, bossLocked),
        locked: bossLocked,
      });
    } else {
      cards.push({
        title: "Boss Prep: MoonLab Wall Pattern",
        requires: "MoonLab wall syncing",
        purpose: "Study the current wall before entering MoonLab.",
        link: "MoonLab wall syncing…",
        status: "Syncing",
        bestMove: "Complete standard routes while MoonLab data loads.",
        ctaLabel: "Preview",
        locked: false,
      });
    }

    const eliteHints = progression.elitePreviewHints || {};
    const eliteThreshold = resolveEliteUnlockThreshold(progression);
    const eliteUnlockLabel = toText(eliteHints.eliteUnlockLabel, "Elite Missions Tier I Preview");
    const eliteLocked = sp < eliteThreshold;
    cards.push({
      title: "Elite Hunt: Red Static Trail",
      requires: `Eligibility · Progress toward ${eliteThreshold} Signal Power · ${eliteUnlockLabel}`,
      purpose: "Prepare for the Red Static Warden.",
      link: milestoneHint || `Next Signal Unlock — ${nextUnlock}`,
      status: eliteLocked ? "Locked" : "Ready",
      bestMove: "Build Signal Power through routes, badges, pets, and MoonLab progress.",
      ctaLabel: elitePreviewCtaLabel(eliteLocked ? "Locked" : "Ready", eliteLocked),
      locked: eliteLocked,
    });

    const recoveryRequires = missingPower > 0
      ? `Build ${missingPower} more Signal Power`
      : "Build more Signal Power";
    cards.push({
      title: "Signal Recovery: Broken Relay Cache",
      requires: recoveryRequires,
      purpose: "Strengthen your signal before the next wall.",
      link: `Signal Power ${sp} · growth path`,
      status: "Recommended",
      bestMove: recommended,
      ctaLabel: "Preview",
      locked: false,
    });

    const chainLocked = sp < Math.max(0, n(progression.nextThreshold, 0));
    const chainRequires = missingPower > 0
      ? `${Math.max(0, n(progression.nextThreshold, 0))} Signal Power`
      : "Higher Signal Power";
    cards.push({
      title: "Chain Noise Interference: Jammed Signal",
      requires: chainRequires,
      purpose: "Clear the noise around your next progression target.",
      link: `Future Signal threshold — ${nextUnlock}`,
      status: chainLocked ? "Locked" : "Preview",
      bestMove: "Keep building Signal Power.",
      ctaLabel: elitePreviewCtaLabel(chainLocked ? "Locked" : "Preview", chainLocked),
      locked: chainLocked,
    });

    return cards.slice(0, 4);
  }

  function eliteStatusClass(status) {
    const key = toText(status, "").toLowerCase();
    if (key === "ready") return "is-ready";
    if (key === "locked" || key === "cooling down") return "is-locked";
    if (key === "preview" || key === "recommended") return "is-preview";
    return "";
  }

  function formatEliteTierStatusLabel(status) {
    const key = toText(status, "preview").toLowerCase();
    if (key === "ready") return "Tier I Ready";
    if (key === "locked") return "Locked";
    return "Preview";
  }

  const ELITE_TACTICAL_CHOICES = [
    { key: "standard_plan", label: "Standard" },
    { key: "safe_route", label: "Safe Route" },
    { key: "force_breach", label: "Force Breach" },
    { key: "deep_scan", label: "Deep Scan" },
    { key: "secure_cache", label: "Secure Cache" },
  ];

  function normalizeTacticalChoiceKey(value) {
    const key = toText(value, "standard_plan").toLowerCase().replace(/[-\s]+/g, "_");
    return ELITE_TACTICAL_CHOICES.some((item) => item.key === key) ? key : "standard_plan";
  }

  function tacticalChoiceLabel(value) {
    const key = normalizeTacticalChoiceKey(value);
    return ELITE_TACTICAL_CHOICES.find((item) => item.key === key)?.label || "Standard";
  }

  function renderTacticalChoiceSelector(op, canStart) {
    if (!canStart || !op?.key) return "";
    const name = `elite_choice_${String(op.key).replace(/[^a-z0-9_:-]/gi, "_")}`;
    return `
      <div class="m-elite-line"><b>Tactical Choice:</b></div>
      <div class="m-elite-choice-row" data-elite-choice-row="${esc(op.key)}">
        ${ELITE_TACTICAL_CHOICES.map((choice, idx) => `
          <label class="m-elite-choice-chip">
            <input type="radio" name="${esc(name)}" value="${esc(choice.key)}" ${idx === 0 ? "checked" : ""}>
            <span>${esc(choice.label)}</span>
          </label>
        `).join("")}
      </div>
    `;
  }

  function selectedTacticalChoiceForButton(btn) {
    const card = btn?.closest?.(".m-elite-card");
    const checked = card?.querySelector?.('input[type="radio"][name^="elite_choice_"]:checked');
    return normalizeTacticalChoiceKey(checked?.value || btn?.dataset?.tacticalChoice || "standard_plan");
  }

  function formatEliteOperationRequires(op, preview) {
    if (!op || typeof op !== "object") return "";
    const requires = op.requires || {};
    const parts = [];
    if (requires.level > 0) parts.push(`Level ${requires.level}`);
    if (requires.signalPower > 0) parts.push(`${requires.signalPower} Signal Power`);
    if (requires.bossWallVisible) parts.push("Visible Boss Wall");
    if (!parts.length) return "Eligibility syncing…";
    const missing = [];
    if (requires.level > 0 && preview && preview.missingLevel > 0) {
      missing.push(`+${preview.missingLevel} Level`);
    }
    if (requires.signalPower > 0 && preview) {
      const playerSp = Math.max(0, n(preview.playerSignalPower, 0));
      const gap = Math.max(0, requires.signalPower - playerSp);
      if (gap > 0) missing.push(`+${gap} Signal Power`);
    }
    return missing.length ? `${parts.join(" · ")} · Missing: ${missing.join(", ")}` : parts.join(" · ");
  }


  function eliteOperationFromActive(active) {
    const operation = active?.__raw?.eliteOperation;
    return operation && operation.tacticalEnabled ? operation : null;
  }

  function renderElitePips(label, value) {
    const count = Math.max(0, Math.min(3, Number(value || 0)));
    return `<div class="m-elite-line"><b>${esc(label)}:</b> <span aria-label="${esc(label)} ${count} of 3">${"●".repeat(count)}${"○".repeat(3 - count)}</span></div>`;
  }

  function eliteIntentCopy(intent) {
    return {
      HEAVY_ASSAULT: "The enemy commits to a heavy assault.",
      FORTIFY: "The target braces behind reinforced defenses.",
      EXPOSED: "The target overextends and leaves an opening.",
    }[textOrEmpty(intent)] || "The enemy shifts in the dark.";
  }

  function elitePlanDescription(plan) {
    return {
      standard_plan: "No modifier.",
      safe_route: "The first incorrect response does not cost Control; final rewards are reduced.",
      force_breach: "STRIKE can hit an EXPOSED target harder, but a wrong STRIKE costs more Control.",
      deep_scan: "Warden guidance appears for rounds one and two.",
      secure_cache: "Starts with less Control; a non-failed operation secures the existing material cache.",
    }[normalizeTacticalChoiceKey(plan)] || "No modifier.";
  }

 function resolveEliteTacticalTargetVisual(operation) {
    const targetId = textOrEmpty(operation?.targetId);
    const targetName = textOrEmpty(operation?.targetName) || titleizeWord(targetId.replaceAll("_", " ")) || "Elite Target";
    const canonicalUrl = textOrEmpty(operation?.targetImageUrl);
    if (canonicalUrl) return { src: missionBossAssetUrl(canonicalUrl), source: "canonical Elite target art", displayName: targetName };
    if (targetId === "static_gate_i") {
      return { src: assetUrl("/assets/bosses/static_gate_i.png"), source: "Static Gate I future asset hook", displayName: targetName };
    }
    return { src: "", source: "generated signal sigil", displayName: targetName };
  }

  function missionsModalVisible() {
    return !!(_modal && _modal.classList.contains("is-open") && _modal.style.display !== "none");
  }

  function destroyEliteCombatStage(reason = "") {
    _eliteStageHydrationSeq += 1;
    _eliteStageHydrationPromise = null;
    try { window.EliteCombatStage?.destroy?.(); } catch (error) {
      log("elite stage destroy failed", reason, error?.message || error);
    }
  }

  function eliteCombatStageConfig(active, operation) {
    const playerVisual = resolveMissionDuelPlayerVisual(_state, null);
    const targetVisual = resolveEliteTacticalTargetVisual(operation);
    return {
      operationId: textOrEmpty(operation?.operationId),
      round: Math.max(1, Number(operation?.round || 1)),
      roundCount: Math.max(1, Number(operation?.roundCount || operation?.maxRounds || 3)),
      planLabel: tacticalChoiceLabel(operation?.selectedPlan || active?.tacticalChoice || "standard_plan"),
      player: {
        ...playerVisual,
        displayName: textOrEmpty(operation?.playerName) || "Alpha Pack",
      },
      enemy: {
        ...targetVisual,
        displayName: textOrEmpty(targetVisual?.displayName) || "Elite Target",
      },
      enemyIntent: textOrEmpty(operation?.enemyIntent) || "SIGNAL_SHIFT",
      enemyStability: Number(operation?.enemyStability ?? 0),
      operationControl: Number(operation?.operationControl ?? 0),
      reducedMotion: prefersReducedMotion(),
    };
  }

  function hydrateEliteCombatStage(active, operation) {
    const operationId = textOrEmpty(operation?.operationId);
    if (!operationId || operation?.phase !== "fighting" || !missionsModalVisible()) {
      destroyEliteCombatStage("not_fighting");
      return Promise.resolve(false);
    }
    const host = document.getElementById("eliteCombatStage");
    if (!host || host.dataset.operationId !== operationId) {
      destroyEliteCombatStage("host_mismatch");
      return Promise.resolve(false);
    }

    const seq = ++_eliteStageHydrationSeq;
    const config = eliteCombatStageConfig(active, operation);
    const task = (async () => {
      try {
        const ensureLoaded = window.ensureEliteCombatStageLoaded || window.AHBootLoaders?.ensureEliteCombatStageLoaded;
        if (typeof ensureLoaded !== "function") throw new Error("Elite stage loader is unavailable");
        await ensureLoaded(_apiPost, _tg, _dbg);
        if (seq !== _eliteStageHydrationSeq || !host.isConnected || host.dataset.operationId !== operationId) return false;
        window.EliteCombatStage?.init?.({ tg: _tg, dbg: _dbg });
        return await window.EliteCombatStage.mount(host, config);
      } catch (error) {
        log("elite stage hydration failed; static fallback retained", error?.message || error);
        if (seq === _eliteStageHydrationSeq) {
          try { window.EliteCombatStage?.destroy?.(); } catch (_) {}
        }
        return false;
      }
    })();
    _eliteStageHydrationPromise = task;
    task.finally(() => {
      if (_eliteStageHydrationPromise === task) _eliteStageHydrationPromise = null;
    });
    return task;
  }

  async function settleEliteVisual(promise, timeoutMs) {
    if (!promise || typeof promise.then !== "function") return false;
    let timer = null;
    try {
      return await Promise.race([
        Promise.resolve(promise).catch(() => false),
        new Promise((resolve) => {
          timer = setTimeout(() => resolve(false), Math.max(100, Number(timeoutMs) || 1200));
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function renderEliteTacticalShell(active, operation) {
    const phase = operation.phase === "preparing" && active.status === "READY" ? "ready" : operation.phase;
    const plan = normalizeTacticalChoiceKey(operation.selectedPlan || active.tacticalChoice || "standard_plan");
    const planLabel = tacticalChoiceLabel(plan);
    const feedback = _eliteTacticalFeedback?.operationId === operation.operationId ? _eliteTacticalFeedback : null;
    const latest = feedback?.entry || (Array.isArray(operation.roundLog) ? operation.roundLog[operation.roundLog.length - 1] : null);
    if (phase === "fighting") {
      const round = Number(operation.round || 1);
      const selectedAction = textOrEmpty(_eliteTacticalFeedback?.pendingAction);
      const playerVisual = resolveMissionDuelPlayerVisual(_state, null);
      const targetVisual = resolveEliteTacticalTargetVisual(operation);
      const targetName = targetVisual.displayName || "Elite Target";
      const feedbackLine = latest
        ? (latest.correct ? "Warden: Clean counter. Hold the line." : "Warden: The pressure lands. Regain control.")
        : "Warden: Read the intent, then commit.";
      return `
        <div class="m-stage"><div class="m-card m-elite-wrap">
          <div class="m-kicker">WARDEN · TACTICAL OPERATION</div>
          <div class="m-title" style="margin-top:5px;">${esc(active.title || "Elite Operation")}</div>
          <div id="eliteCombatStage" class="m-elite-combat-stage" data-operation-id="${esc(operation.operationId || "")}" role="img" aria-label="${esc(`Elite tactical combat: Alpha Pack versus ${targetName}`)}">
            <div class="m-elite-static-fallback">
              <div class="m-elite-duel" aria-label="Static Elite tactical fallback">
                <section class="m-elite-duel-side is-player"><div class="m-elite-duel-label">Player</div>${renderMissionDuelVisual(playerVisual, "player", "Player skin", "Pack Signal")}</section>
                <section class="m-elite-duel-side is-target"><div class="m-elite-duel-label">${esc(targetName)}</div>${renderMissionDuelVisual(targetVisual, "enemy", `${targetName} visual`, "Threat Trace")}</section>
              </div>
            </div>
          </div>
          <div class="m-elite-line"><b>Round:</b> ${esc(round)}/3 · <b>Plan:</b> ${esc(planLabel)}</div>
          <div class="m-elite-line">${esc(elitePlanDescription(plan))}</div>
          <div class="m-elite-line"><b>Enemy Intent:</b> ${esc(operation.enemyIntent || "Unknown")}</div>
          <div class="m-muted" style="margin-top:3px;">${esc(eliteIntentCopy(operation.enemyIntent))}</div>
          <div class="m-elite-meters">
            ${renderElitePips("Enemy Stability", operation.enemyStability)}
            ${renderElitePips("Operation Control", operation.operationControl)}
          </div>
          ${operation.recommendedAction ? `<div class="m-elite-line"><b>Warden recommends:</b> ${esc(operation.recommendedAction)}</div>` : ""}
          ${latest ? `<div class="m-elite-line"><b>Latest:</b> ${esc(latest.enemyIntent)} › ${esc(latest.action)} · ${latest.correct ? "Correct" : "Incorrect"}</div>` : ""}
          <div class="m-muted" style="margin-top:5px;">${esc(feedbackLine)}</div>
          <div class="m-actions" style="margin-top:12px;">
            ${["STRIKE", "GUARD", "EXPLOIT"].map((action) => `<button type="button" class="btn primary" data-act="elite_operation_action" data-tactical-action="${action}" data-expected-round="${esc(round)}" ${_eliteTacticalBusy ? "disabled" : ""}>${action === selectedAction ? `${action} · SELECTED` : action}</button>`).join("")}
          </div>
          <div class="m-actions" style="margin-top:8px;"><button type="button" class="btn" data-act="close">Close</button></div>
        </div></div>
      `;
    }
    const ready = phase === "ready";
    return `
      <div class="m-stage"><div class="m-card m-elite-wrap">
        <div class="m-kicker">WARDEN · ELITE OPERATION</div>
        <div class="m-title" style="margin-top:5px;">${esc(active.title || "Elite Operation")}</div>
        <div id="mClock" class="m-clock" style="margin-top:8px;">—</div>
        <div id="mClockSub" class="m-clock-sub">Preparing operation…</div>
        <div class="m-bar"><div id="mFill" class="m-bar-fill" style="width:0%"></div></div>
        ${ready ? `<div class="m-actions" style="margin-top:12px;"><button type="button" class="btn primary" data-act="elite_operation_begin" ${_eliteTacticalBusy ? "disabled" : ""}>${_eliteTacticalBusy ? "Opening…" : "PLAY OPERATION"}</button><button type="button" class="btn" data-act="close">Close</button></div>` : `<div class="m-actions" style="margin-top:10px;"><button type="button" class="btn" data-act="close">Close</button></div>`}
      </div></div>
    `;
  }
  function renderEliteOperationComplete(operation, last) {
    const result = textOrEmpty(operation?.result, "COMPLETE");
    const plan = tacticalChoiceLabel(operation?.selectedPlan || "standard_plan");
    const rewards = Array.isArray(last?.recoveredRewards) ? last.recoveredRewards.join(" · ") : textOrEmpty(last?.rewardMsg, "Rewards recorded.");
    const roundLog = Array.isArray(operation?.roundLog) ? operation.roundLog.slice(0, 3) : [];
    const closing = result === "FAILED_OPERATION" ? "Warden: Fall back. The line can be rebuilt." : "Warden: The Pack marks the return.";
    return `
      <div class="m-stage"><div class="m-card m-elite-wrap" style="max-height:100%; overflow:auto;">
        <div class="m-kicker">WARDEN DEBRIEF</div>
        <div class="m-title" style="margin-top:5px;">${esc(result.replaceAll("_", " "))}</div>
        <div class="m-elite-line"><b>Plan:</b> ${esc(plan)}</div>
        ${renderElitePips("Final Stability", operation?.enemyStability)}
        ${renderElitePips("Final Control", operation?.operationControl)}
        <div class="m-elite-line"><b>Rounds</b></div>
        ${roundLog.map((entry) => `<div class="m-elite-line">${esc(entry.enemyIntent)} → ${esc(entry.action)} · ${entry.correct ? "Correct" : "Incorrect"}</div>`).join("") || '<div class="m-muted">No round log returned.</div>'}
        <div class="m-elite-line"><b>Recovered:</b> ${esc(rewards || "No rewards granted.")}</div>
        <div class="m-muted" style="margin-top:8px;">${esc(closing)}</div>
        <div class="m-actions" style="margin-top:12px;"><button type="button" class="btn primary" data-act="elite_operation_close" data-operation-id="${esc(operation?.operationId || "")}" ${_eliteDismissBusy ? "disabled" : ""}>${_eliteDismissBusy ? "Returning…" : "Return to Missions"}</button><button type="button" class="btn" data-act="close">Close</button></div>
      </div></div>
    `;
  }
  function openEliteBriefing(operationKey) {
    const key = textOrEmpty(operationKey);
    const preview = _progressionV1?.eliteOperationsPreview;
    const operations = Array.isArray(preview?.operations) ? preview.operations : [];
    const op = operations.find((item) => textOrEmpty(item?.key) === key);
    const canStart = !!(op?.startable && op?.startsRealMission && preview?.safety?.startsRealMission);
    if (!key || !op || !canStart) return;
    _eliteBriefingState = { operationKey: key, op, preview, selectedPlan: "" };
    _eliteBriefingBusy = false;
    render();
  }

  function renderEliteBriefingShell(state) {
    const op = state?.op || {};
    const selectedPlan = textOrEmpty(state?.selectedPlan);
    const recommendedPlan = normalizeTacticalChoiceKey(op.recommendedPlan || op.recommended_plan || "STANDARD");
    const title = toText(op.title, "Elite Operation");
    const typeLabel = toText(op.typeLabel || op.operationType, "Elite Operation");
    const status = toText(op.status || op.readinessState, "Ready");
    const briefing = toText(op.purpose, "Warden assessment complete. Choose a plan before deployment.");
    const wardenAvatar = textOrEmpty(MISSION_DEBRIEF_NPC_ASSETS?.warden?.avatarUrl);
    const deployDisabled = !selectedPlan || _eliteBriefingBusy;

    return `
      <div class="m-stage">
        <div class="m-card m-elite-wrap">
          <div class="m-kicker">WARDEN</div>
          <div class="m-row" style="align-items:flex-start; gap:12px; margin-top:8px;">
            ${wardenAvatar ? `<img class="m-debrief-avatar" src="${esc(wardenAvatar)}" alt="Warden">` : ""}
            <div style="min-width:0; flex:1;">
              <div class="m-title">${esc(title)}</div>
              <div class="m-muted" style="margin-top:4px;">${esc(typeLabel)} · ${esc(status)}</div>
              <div class="m-muted" style="margin-top:8px;">${esc(briefing)}</div>
            </div>
          </div>
          <div class="m-elite-line" style="margin-top:14px;"><b>Choose Tactical Plan</b></div>
          <div class="m-elite-choice-row" data-elite-choice-row="${esc(state.operationKey)}">
            ${ELITE_TACTICAL_CHOICES.map((choice) => {
              const checked = selectedPlan === choice.key;
              const recommended = choice.key === recommendedPlan;
              return `
                <label class="m-elite-choice-chip">
                  <input type="radio" name="elite_choice_${esc(state.operationKey)}" value="${esc(choice.key)}" data-act="elite_select_plan" data-plan="${esc(choice.key)}" ${checked ? "checked" : ""}>
                  <span>${esc(choice.label)}${recommended ? " · RECOMMENDED" : ""}</span>
                </label>
              `;
            }).join("")}
          </div>
          <div class="m-actions" style="margin-top:16px;">
            <button type="button" class="btn" data-act="elite_briefing_back" ${_eliteBriefingBusy ? "disabled" : ""}>Back</button>
            <button type="button" class="btn primary" data-act="elite_start" data-operation-key="${esc(state.operationKey)}" data-tactical-choice="${esc(selectedPlan)}" ${deployDisabled ? "disabled" : ""}>${_eliteBriefingBusy ? "Deploying…" : "Deploy"}</button>
          </div>
        </div>
      </div>
    `;
  }
  function renderEliteOperationCard(op, preview) {
    if (!op || typeof op !== "object") return "";
    const title = toText(op.title, "Elite Operation");
    const status = toText(op.status, "preview");
    const canStart = !!(op.startable && op.startsRealMission && preview?.safety?.startsRealMission);
    const statusLabel = canStart ? "Ready" : (status.charAt(0).toUpperCase() + status.slice(1));
    const requires = formatEliteOperationRequires(op, preview);
    const purpose = toText(op.purpose, "");
    const rewards = Array.isArray(op.rewardPreview) ? op.rewardPreview.join(" · ") : "";
    const linkedBoss = toText(op.linkedBossName, "");
    const linkedTarget = toText(op.linkedTargetName || op.linkedBossName, "");
    const typeLabel = toText(op.typeLabel || op.operationType, "");
    const impactLabel = toText(op.impactPreview?.label, "") || ({ boss_prep: "Boss Prep advanced", gate_progress: "Gate Stability improved", intel: "Intel secured" }[toText(op.impactProfile, "")] || "");
    const readiness = toText(op.readinessState, "");
    const prepTotal = Math.max(0, n(op.bossPrepProgressTotal, 0));
    const prepMax = Math.max(1, n(op.bossPrepMax, 3));
    const intel = Math.max(0, n(op.intel, 0));
    const gateProgress = Math.max(0, n(op.gateProgress, 0));
    const ctaLabel = canStart ? "Briefing" : toText(op.cta, "Locked");
    const locked = status === "locked";
    const durationSec = Math.max(0, n(op.durationSec, 0));
    const duration = durationSec ? `${Math.max(1, Math.round(durationSec / 60))}m` : "Instant";
    const nextAction = toText(op.nextRecommendedAction, "");
    const missingParts = [];
    if (!canStart && Math.max(0, n(op.missingLevel, 0)) > 0) missingParts.push(`+${Math.max(0, n(op.missingLevel, 0))} Level`);
    if (!canStart && Math.max(0, n(op.missingSignalPower, 0)) > 0) missingParts.push(`+${Math.max(0, n(op.missingSignalPower, 0))} Signal Power`);
    const rawMissing = Array.isArray(op.missingRequirements) ? op.missingRequirements.join(" · ") : "";
    const missing = missingParts.length ? missingParts.join(" · ") : rawMissing;
    const stateLine = canStart
      ? "Real Tier I mission. Rewards are granted on resolve."
      : (missing ? `Locked until ${missing}.` : "Eligibility syncing from backend.");

    return `
      <div class="m-elite-card${locked ? " is-locked" : ""}">
        <div class="m-elite-card-top">
          <div class="m-elite-card-title">${esc(title)}</div>
          <div class="m-elite-status ${eliteStatusClass(status)}">${esc(statusLabel)}</div>
        </div>
        <div class="m-elite-line">${esc(stateLine)}</div>
        ${requires ? `<div class="m-elite-line"><b>Requires:</b> ${esc(requires)}</div>` : ""}
        ${missing && !canStart ? `<div class="m-elite-line"><b>Missing:</b> ${esc(missing)}</div>` : ""}
        ${typeLabel ? `<div class="m-elite-line"><b>Type:</b> ${esc(typeLabel)}</div>` : ""}
        ${purpose ? `<div class="m-elite-line"><b>Purpose:</b> ${esc(purpose)}</div>` : ""}
        ${duration ? `<div class="m-elite-line"><b>Duration:</b> ${esc(duration)}</div>` : ""}
        ${rewards ? `<div class="m-elite-line"><b>Reward Preview:</b> ${esc(rewards)}</div>` : ""}
        ${linkedTarget ? `<div class="m-elite-line"><b>Target:</b> ${esc(linkedTarget)}</div>` : (linkedBoss ? `<div class="m-elite-line"><b>Boss Wall Link:</b> ${esc(linkedBoss)}</div>` : "")}
        ${impactLabel ? `<div class="m-elite-line"><b>Impact:</b> ${esc(impactLabel)}</div>` : ""}
        ${readiness ? `<div class="m-elite-line"><b>Readiness:</b> ${esc(readiness)}</div>` : ""}
        <div class="m-elite-line"><b>Boss Prep:</b> ${esc(`${prepTotal}/${prepMax}`)}${intel ? ` | Intel ${esc(intel)}` : ""}${gateProgress ? ` | Gate ${esc(gateProgress)}` : ""}</div>
        ${nextAction ? `<div class="m-elite-line"><b>Next:</b> ${esc(nextAction)}</div>` : ""}
        <div class="m-elite-cta">
          <button type="button" class="btn${canStart ? " primary" : ""}"
            data-act="elite_briefing"
            data-operation-key="${esc(op.key)}"
            ${canStart ? "" : 'disabled aria-disabled="true"'}
          >${esc(ctaLabel)}</button>
        </div>
      </div>
    `;
  }

  function renderElitePreviewCard(card) {
    if (!card || typeof card !== "object") return "";
    const title = toText(card.title, "Elite Preview");
    const requires = toText(card.requires, "");
    const purpose = toText(card.purpose, "");
    const link = toText(card.link, "");
    const status = toText(card.status, "Preview");
    const bestMove = toText(card.bestMove, "");
    const ctaLabel = toText(card.ctaLabel, "Preview");
    const locked = !!card.locked;

    return `
      <div class="m-elite-card${locked ? " is-locked" : ""}">
        <div class="m-elite-card-top">
          <div class="m-elite-card-title">${esc(title)}</div>
          <div class="m-elite-status ${eliteStatusClass(status)}">${esc(status)}</div>
        </div>
        ${requires ? `<div class="m-elite-line"><b>Requires:</b> ${esc(requires)}</div>` : ""}
        ${purpose ? `<div class="m-elite-line"><b>Purpose:</b> ${esc(purpose)}</div>` : ""}
        ${card.rewardPreview ? `<div class="m-elite-line"><b>Reward Preview:</b> ${esc(card.rewardPreview)}</div>` : ""}
        ${link ? `<div class="m-elite-line"><b>Progression Link:</b> ${esc(link)}</div>` : ""}
        ${bestMove ? `<div class="m-elite-line"><b>Best Move:</b> ${esc(bestMove)}</div>` : ""}
        <div class="m-elite-cta">
          <button type="button" class="btn" disabled aria-disabled="true">${esc(ctaLabel)}</button>
        </div>
      </div>
    `;
  }

  function renderEliteMissionsPreview() {
    const ready = _progressionStatus === "ready" && !!_progressionV1;
    const eliteOps = ready ? _progressionV1.eliteOperationsPreview : null;
    const useBackendOps = !!(eliteOps && Array.isArray(eliteOps.operations) && eliteOps.operations.length);
    const fallbackCards = ready && !useBackendOps ? buildElitePreviewCards(_progressionV1) : [];
    const safetyCopy = toText(
      _progressionV1?.elitePreviewHints?.safetyCopy,
      "Preview only — standard routes below still handle rewards."
    );

    if (useBackendOps) {
      const tierStatus = toText(eliteOps.status, "preview");
      const tierClass = eliteStatusClass(tierStatus) || "is-preview";
      const reqParts = [];
      if (eliteOps.missingLevel > 0) reqParts.push(`+${eliteOps.missingLevel} Level`);
      if (eliteOps.missingSignalPower > 0) reqParts.push(`+${eliteOps.missingSignalPower} Signal Power`);
      const reqLine = reqParts.length
        ? `Missing: ${reqParts.join(" · ")}`
        : `Level ${eliteOps.playerLevel} · Signal Power ${eliteOps.playerSignalPower}`;
      const ops = eliteOps.operations.slice(0, 3);
      const bossPrepSummary = toText(eliteOps.bossPrepSummary?.summary || eliteOps.progressSummary?.summary, "");
      const realMissionLine = eliteOps.safety?.startsRealMission ? "Real Tier I missions are live. Rewards are granted only after resolve." : "Elite Operations are syncing.";

      return `
        <div class="m-card m-elite-wrap">
          <div class="m-elite-kicker">ELITE OPERATIONS · ${esc(toText(eliteOps.tier, "Tier I"))}</div>
          <div class="m-elite-head">
            <div class="m-muted" style="margin-top:0;">${esc(toText(eliteOps.headline, "Elite Operations Tier I"))}</div>
            <div class="m-elite-tier-status ${tierClass}">${esc(formatEliteTierStatusLabel(tierStatus))}</div>
          </div>
          <div class="m-muted" style="margin-top:6px;">${esc(toText(eliteOps.summary, ""))}</div>
          <div class="m-elite-req">${esc(reqLine)}</div>
          ${eliteOps.lockedReason ? `<div class="m-elite-req">${esc(eliteOps.lockedReason)}</div>` : ""}
          <div class="m-elite-safety">${esc(realMissionLine)}</div>
          <div class="m-elite-safety">${esc(safetyCopy)}</div>
          ${bossPrepSummary ? `<div class="m-elite-line" style="margin-top:8px;"><b>Boss Prep:</b> ${esc(bossPrepSummary)}</div>` : ""}
          <div class="m-elite-line" style="margin-top:8px;"><b>Recommended:</b> ${esc(toText(eliteOps.recommendedAction, ""))}</div>
          <div class="m-elite-cards">${ops.map((op) => renderEliteOperationCard(op, eliteOps)).join("")}</div>
        </div>
      `;
    }

    const signalHint = ready ? `Signal Power ${Math.max(0, n(_progressionV1.signalPower, 0))}` : "";

    return `
      <div class="m-card m-elite-wrap">
        <div class="m-elite-kicker">ELITE MISSIONS</div>
        <div class="m-muted" style="margin-top:6px;">High-risk operations tied to your Signal Power, MoonLab wall, and long-term path.</div>
        <div class="m-elite-safety">${esc(safetyCopy)}</div>
        ${signalHint ? `<div class="m-muted" style="margin-top:6px;">${esc(signalHint)}</div>` : ""}
        ${
          ready && fallbackCards.length
            ? `<div class="m-elite-cards">${fallbackCards.map((card) => renderElitePreviewCard(card)).join("")}</div>`
            : `<div class="m-elite-sync">Syncing progression link… Standard routes below are still live.</div>`
        }
      </div>
    `;
  }

  async function loadProgressionV1(options = {}) {
    const { force = false } = options || {};
    if (!force && _progressionV1 && _progressionLoadedAt && (Date.now() - _progressionLoadedAt) < MISSIONS_STATE_STALE_MS) {
      return _progressionV1;
    }

    if (!_apiPost) {
      _progressionV1 = null;
      _progressionStatus = "syncing";
      return null;
    }

    try {
      const res = await api("/webapp/stats/state", { run_id: rid("m:stats") });
      const stats = getStatsPayload(res);
      const progression = normalizeProgressionV1(stats?.progression_v1);
      if (progression) {
        _progressionV1 = progression;
        _progressionStatus = "ready";
        _progressionLoadedAt = Date.now();
        return progression;
      }
      _progressionV1 = null;
      _progressionStatus = "syncing";
      return null;
    } catch (e) {
      log("progression_v1 load failed", e?.message || e);
      _progressionV1 = null;
      _progressionStatus = "syncing";
      return null;
    }
  }

  // =========================
  // Rendering
  // =========================
  function renderLoading(msg) {
    if (!_root) return;
    const row = el("missionsRefresh")?.closest?.(".btn-row") || el("missionsResolve")?.closest?.(".btn-row");
    if (row) row.style.display = "none";
    _root.innerHTML = `
      <div class="m-stage">
        <div class="m-card">
          <div class="m-muted">${esc(msg)}</div>
        </div>
      </div>
    `;
  }

  function renderError(title, detail) {
    if (!_root) return;
    const row = el("missionsRefresh")?.closest?.(".btn-row") || el("missionsResolve")?.closest?.(".btn-row");
    if (row) row.style.display = "none";
    const safeTitle = "Can't reach missions right now.";
    const safeDetail = _dbg ? textOrEmpty(detail) : "";
    _root.innerHTML = `
      <div class="m-stage">
        <div class="m-card">
          <div class="m-title">${esc(safeTitle)}</div>
          ${safeDetail ? `<div class="m-muted" style="margin-top:8px; white-space:pre-wrap;">${esc(safeDetail)}</div>` : ""}
          <div style="margin-top:10px; display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn m-compact-btn" data-act="refresh">Retry</button>
            <button type="button" class="btn" data-act="close">Close</button>
          </div>
        </div>
      </div>
    `;
    stopTick();
  }

  function missionRouteHint(compact, match, recommended) {
    const hint = textOrEmpty(compact);
    return [
      hint,
      match && !/pet fit/i.test(hint) ? `Pet fit: ${match}` : "",
      recommended && !/recommended/i.test(hint) ? `Recommended: ${recommended}` : "",
    ].filter(Boolean).join(" · ");
  }

  function renderOffer(o, active) {
    const tier  = String(o?.tier || "");
    const label = String(o?.label || tier || "Tier");
    const subtitle = String(o?.subtitle || o?.archetype || "");
    const title = String(o?.title || o?.name || "");
    const lore = String(o?.lore || "");
    const desc  = String(o?.desc || "");
    const modifierLabel = normalizeModifierLabel(o?.modifierLabel);
    const rewardIntent = Array.isArray(o?.rewardIntent) ? o.rewardIntent.map((x) => String(x || "").trim()).filter(Boolean) : [];
    const rareHint = textOrEmpty(o?.rareHint);
    const body = lore || desc;

    const durSec = Number(o?.durationSec || o?.duration_sec || 0);
    const dur =
      o?.durationLabel ||
      (durSec ? `${Math.max(1, Math.round(durSec / 60))}m` : "") ||
      (o?.tierTime ? `${o.tierTime}` : "—");

    const reward = o?.reward || o?.rewardPreview || {};
    const xp = (reward.xp ?? o?.xp ?? "?");
    const bones = (reward.bones ?? o?.bones ?? "?");
    const rolls = (o?.lootRolls ?? o?.loot_rolls ?? reward.rolls ?? reward.loot_rolls ?? "?");
    const petMatchLabel = normalizePetMatchLabel(o);
    const recommended = normalizeStatsText(o?.recommendedStatsText || o?.recommendedStatLabels || o?.recommendedStats);
    const offerHint = missionRouteHint(o?.compactHint, petMatchLabel, recommended);

    const offerId = String(o?.offerId || o?.id || o?.offer_id || "");
    const cinematic = offerHasCinematic(o);

    const hasActive = !!(active?.status && active.status !== "NONE");
    const disabled = hasActive ? "disabled" : "";
    const tierKey = String(label || tier || "").toUpperCase();
    const tierClass = /\bT3\b/.test(tierKey) ? "is-t3" : /\bT2\b/.test(tierKey) ? "is-t2" : /\bT1\b/.test(tierKey) ? "is-t1" : "";
    return `
      <div class="m-offer">
        <div class="m-offer-main">
          <div class="m-offer-copy">
            <div class="m-offer-top">
              ${subtitle ? `<span class="m-tag is-type">${esc(subtitle)}</span>` : ""}
              <div class="m-offer-top-right">
                <span class="m-tag ${tierClass}">${esc(label)}</span>
                ${dur ? `<span class="m-tag">${esc(dur)}</span>` : ""}
              </div>
            </div>
            ${title ? `<div class="m-offer-title">${esc(title)}</div>` : ""}
            ${cinematic ? '<div class="m-offer-cinematic">Optional cinematic on Resolve</div>' : ""}
            ${body ? `<div class="m-muted m-offer-body">${esc(body)}</div>` : ""}
            ${(modifierLabel || rewardIntent.length) ? `<div class="m-intent">${modifierLabel ? `<span class="m-tag">${esc(modifierLabel)}</span>` : ""}${rewardIntent.map((item) => `<span class="m-chip">${esc(item)}</span>`).join("")}</div>` : ""}
            ${rareHint ? `<div class="m-offer-helper">${esc(rareHint)}</div>` : ""}
            <div class="m-offer-foot">
              <div class="m-offer-meta">
                ${offerHint ? `<div class="m-fit">${esc(offerHint)}</div>` : ""}
                <div class="m-stats">
                  <span>XP <b>${esc(xp)}</b></span>
                  <span>Bones <b>${esc(bones)}</b></span>
                  <span>Rolls <b>${esc(rolls)}</b></span>
                </div>
              </div>
              <div class="m-offer-cta">
                <button type="button" class="btn primary"
                  data-act="start"
                  data-tier="${esc(tier)}"
                  data-offer="${esc(offerId)}"
                  ${disabled}
                >Start</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderLast(last) {
    const result = String(last?.result || "");
    const victory = (result === "victory" || last?.victory) ? "✅ Victory" : "❌ Defeat";
    const ts = last?.ts ? new Date(Number(last.ts) * 1000).toLocaleString() : "";
    const title = String(last?.title || last?.name || "");
    const subtitle = String(last?.subtitle || "");
    const report = String(last?.report || "");
    const outcomeTier = String(last?.outcomeTier || last?.outcome_tier || ((result === "victory" || last?.victory) ? "Success" : "Failed"));
    const modifierLabel = String(last?.modifierLabel || "");
    const progressLine = String(last?.progressLine || "");
    const shortfallLine = String(last?.shortfallLine || "");
    const petLine = String(last?.activePetContribution || last?.petAssistLine || "");
    const recoveredRewards = Array.isArray(last?.recoveredRewards) ? last.recoveredRewards.map((x) => String(x || "").trim()).filter(Boolean) : [];
    const missedRewards = Array.isArray(last?.missedRewards) ? last.missedRewards.map((x) => String(x || "").trim()).filter(Boolean) : [];

    const rewardMsg = String(last?.rewardMsg || last?.reward_msg || "");
    const lootMsg = String(last?.lootMsg || last?.loot_msg || "");
    const tokenLootMsg = String(last?.tokenLootMsg || last?.token_loot_msg || "");

    return `
      <div class="m-card" style="margin-top:10px;">
        <div class="m-title">Last Resolve</div>
        ${subtitle ? `<div class="m-kicker" style="margin-top:8px;">${esc(subtitle)}</div>` : ""}
        ${title ? `<div class="m-title" style="margin-top:4px;">${esc(title)}</div>` : ""}
        <div class="m-muted" style="margin-top:8px;">
          ${esc(victory)} ${ts ? `· <b>${esc(ts)}</b>` : ""}
        </div>
        ${report ? `<div class="m-muted" style="margin-top:8px; white-space:pre-wrap;">${esc(report)}</div>` : ""}
        ${outcomeTier ? `<div class="m-muted" style="margin-top:6px;"><b>${esc(outcomeTier)}</b>${modifierLabel ? ` · ${esc(modifierLabel)}` : ""}</div>` : ""}
        ${progressLine ? `<div class="m-muted" style="margin-top:6px;">${esc(progressLine)}</div>` : ""}
        ${shortfallLine ? `<div class="m-muted" style="margin-top:4px;">${esc(shortfallLine)}</div>` : ""}
        ${petLine ? `<div class="m-muted" style="margin-top:6px;">${esc(petLine)}</div>` : ""}
        ${recoveredRewards.length ? `<div class="m-muted" style="margin-top:8px;">Recovered: ${esc(recoveredRewards.join(" · "))}</div>` : ""}
        ${missedRewards.length ? `<div class="m-muted" style="margin-top:4px;">Missed: ${esc(missedRewards.join(" · "))}</div>` : ""}
        ${rewardMsg ? `<div class="m-muted" style="margin-top:8px; white-space:pre-wrap;">${esc(rewardMsg)}</div>` : ""}
        ${lootMsg ? `<div class="m-muted" style="margin-top:6px; white-space:pre-wrap;">${esc(lootMsg)}</div>` : ""}
        ${tokenLootMsg ? `<div class="m-muted" style="margin-top:6px; white-space:pre-wrap;">${esc(tokenLootMsg)}</div>` : ""}
      </div>
    `;
  }

  function renderLast(last) {
    const ts = last?.ts ? new Date(Number(last.ts) * 1000).toLocaleString() : "";
    const title = textOrEmpty(last?.title || last?.name) || "Mission";
    const subtitle = textOrEmpty(last?.subtitle);
    const narrative = textOrEmpty(last?.narrativeLine || last?.report);
    const outcomeTier = normalizeOutcomeTier(last);
    const outcomeTone = normalizeOutcomeTone(outcomeTier);
    const modifierLabel = normalizeModifierLabel(last?.modifierLabel);
    const progressLine = normalizeProgressLine(last);
    const shortfallLine = normalizeShortfallLine(last);
    const petMatchLabel = normalizePetMatchLabel(last);
    const recommendedLine = normalizeRecommendedLine(last);
    const petFitEffect = normalizePetFitEffect(last);
    const recoveredRewards = normalizeRewardList(last?.recoveredRewards);
    const missedRewards = normalizeRewardList(last?.missedRewards);
    const rewardMsg = textOrEmpty(last?.rewardMsg || last?.reward_msg);
    const lootMsg = textOrEmpty(last?.lootMsg || last?.loot_msg);
    const tokenLootMsg = textOrEmpty(last?.tokenLootMsg || last?.token_loot_msg);
    const bonusFoundChip = normalizeBonusFoundChip(last);
    const missionSignalNote = normalizeMissionSignalNote(last);
    const petArchetype = "";
    const rareHint = "";
    const rareHit = false;
    const metaBits = [];
    if (modifierLabel) metaBits.push(modifierLabel);
    if (ts) metaBits.push(ts);

    const chipLines = [];
    if (progressLine) chipLines.push(progressLine);
    if (shortfallLine && shortfallLine !== progressLine) chipLines.push(shortfallLine);
    if (petMatchLabel) chipLines.push(`Pet Match: ${petMatchLabel}${petArchetype ? ` · ${petArchetype} assist` : ""}`);
    if (rareHit) chipLines.push("Rare cache recovered");
    else if (rareHint) chipLines.push(`Rare: ${rareHint}`);

    const petDetailLines = [];
    if (petMatchLabel && recommendedLine) petDetailLines.push(recommendedLine);
    if (petMatchLabel && petFitEffect) petDetailLines.push(petFitEffect);

    if (outcomeTone === "success" || outcomeTone === "critical") chipLines.unshift("Mission completed");
    for (let i = 0; i < chipLines.length; i += 1) {
      if (/^Pet Match:/i.test(chipLines[i])) chipLines[i] = `Pet fit: ${petMatchLabel}`;
    }
    chipLines.length = 0;
    if (outcomeTone === "success" || outcomeTone === "critical") chipLines.push("Mission completed");
    if (progressLine) chipLines.push(progressLine);
    if (shortfallLine && shortfallLine !== progressLine) chipLines.push(shortfallLine);
    if (petMatchLabel) chipLines.push(`Pet fit: ${petMatchLabel}`);
    if (bonusFoundChip) chipLines.push(bonusFoundChip);

    const fallbackRecovered = [];
    if (!recoveredRewards.length) {
      if (rewardMsg) fallbackRecovered.push(rewardMsg);
      if (lootMsg) fallbackRecovered.push(lootMsg);
      if (tokenLootMsg) fallbackRecovered.push(tokenLootMsg);
    }

    const showRecovered = recoveredRewards.length ? recoveredRewards : fallbackRecovered;
    const { baseRewards, extraRecovered } = splitLastResolveRewards(showRecovered);
    const showMissed = missedRewards.filter((x) => {
      if (!x) return false;
      if ((bonusFoundChip || missionSignalNote || last?.cacheSignalDetected || textOrEmpty(last?.rareHint)) && /cache/i.test(x)) return false;
      return true;
    });

    return `
      <div class="m-card m-report" style="margin-top:10px;">
        <div class="m-report-head">
          <div style="min-width:0;">
            <div class="m-title">Last Resolve</div>
            <div class="m-report-title" style="margin-top:8px;">${esc(title)}</div>
            ${(subtitle || metaBits.length) ? `<div class="m-report-sub">${esc([subtitle, ...metaBits].filter(Boolean).join(" · "))}</div>` : ""}
          </div>
          ${outcomeTier ? `<div class="m-outcome-badge" data-tone="${esc(outcomeTone)}">${esc(outcomeTier)}</div>` : ""}
        </div>
        ${narrative ? `<div class="m-report-line">${esc(narrative)}</div>` : ""}
        ${chipLines.length ? `<div class="m-report-chipline">${chipLines.map((chip) => `<span class="m-report-chip">${esc(chip)}</span>`).join("")}</div>` : ""}
        ${petDetailLines.length ? petDetailLines.map((line) => `<div class="m-report-line">${esc(line)}</div>`).join("") : ""}
        ${baseRewards.length ? `<div class="m-report-section"><div class="m-report-label">Base rewards</div><div class="m-report-values">${esc(baseRewards.join(" · "))}</div></div>` : ""}
        ${extraRecovered.length ? `<div class="m-report-section"><div class="m-report-label">Recovered</div><div class="m-report-values">${esc(extraRecovered.join(" · "))}</div></div>` : ""}
        ${showMissed.length ? `<div class="m-report-section"><div class="m-report-label">Missed</div><div class="m-report-values">${esc(showMissed.join(" · "))}</div></div>` : ""}
      </div>
    `;
  }
  function formatEliteReportRewardLines(report, last) {
    const fromReport = Array.isArray(report?.rewardLines) ? report.rewardLines : [];
    const cleanReport = fromReport.map((x) => textOrEmpty(x)).filter(Boolean);
    if (cleanReport.length) return cleanReport;
    const granted = Array.isArray(report?.rewardsGranted) ? report.rewardsGranted : [];
    const lines = [];
    for (const reward of granted) {
      if (!reward || typeof reward !== "object") continue;
      const amount = Math.max(0, n(reward.amount, 0));
      const label = textOrEmpty(reward.label || reward.asset || reward.type);
      if (amount > 0 && label) lines.push(`+${amount} ${label}`);
    }
    if (lines.length) return lines;
    return normalizeRewardList(last?.recoveredRewards);
  }

  function renderEliteMissionReport(last) {
    const report = (last?.eliteMissionReport && typeof last.eliteMissionReport === "object") ? last.eliteMissionReport : null;
    if (!report) return "";
    const title = textOrEmpty(report.reportTitle, "Elite Mission Report") || "Elite Mission Report";
    const operation = textOrEmpty(report.operationName || last?.title || last?.name, "Elite Operation");
    const result = textOrEmpty(report.resultLabel || last?.resultLabel || normalizeOutcomeTier(last), "Complete");
    const resultStatus = textOrEmpty(report.resultStatus || last?.result || "").toLowerCase();
    const resultTone = (resultStatus.includes("invalid") || resultStatus.includes("fail")) ? "failed" : "success";
    const narrative = textOrEmpty(last?.narrativeLine || last?.report);
    const rewardLines = formatEliteReportRewardLines(report, last);
    const typeLabel = textOrEmpty(report.operationTypeLabel, "");
    const linkedTarget = (report.linkedTarget && typeof report.linkedTarget === "object") ? report.linkedTarget : null;
    const targetBoss = (report.targetBoss && typeof report.targetBoss === "object") ? report.targetBoss : null;
    const targetName = textOrEmpty(targetBoss?.displayName || linkedTarget?.name || linkedTarget?.id, "");
    const planLabel = textOrEmpty(report.tacticalChoiceLabel || last?.tacticalChoiceLabel, "");
    const tacticalEffect = textOrEmpty(report.tacticalEffectLine || last?.tacticalEffectLine, "");
    const impactLine = textOrEmpty(report.impactLine || report.impactResult?.line, "");
    const readinessState = textOrEmpty(report.readinessState || report.impactResult?.readinessState, "");
    const bossPrep = (report.bossPrepProgress && typeof report.bossPrepProgress === "object") ? report.bossPrepProgress : {};
    const bossPrepGain = Math.max(0, n(report.bossPrepProgressGained ?? bossPrep.granted, 0));
    const bossPrepTotal = Math.max(0, n(report.bossPrepProgressTotal ?? bossPrep.total, 0));
    const bossPrepMax = Math.max(1, n(bossPrep.max || targetBoss?.state?.bossPrepMax, 3));
    const nextAction = textOrEmpty(report.nextRecommendedAction || last?.nextRecommendedAction, "Check Next Alpha Goal.");
    const req = (report.requirementsChecked && typeof report.requirementsChecked === "object") ? report.requirementsChecked : {};
    const reqLine = (n(req.level, 0) > 0 || n(req.signalPower, 0) > 0)
      ? `Level ${Math.max(0, n(req.playerLevel, 0))}/${Math.max(0, n(req.level, 0))} · Signal Power ${Math.max(0, n(req.playerSignalPower, 0))}/${Math.max(0, n(req.signalPower, 0))}`
      : "Requirements checked by backend";

    return `
      <div class="m-card m-report" style="margin-top:10px;">
        <div class="m-report-head">
          <div style="min-width:0;">
            <div class="m-title">${esc(title)}</div>
            <div class="m-report-title" style="margin-top:8px;">${esc(operation)}</div>
            <div class="m-report-sub">Elite Operations · Tier I</div>
          </div>
          <div class="m-outcome-badge" data-tone="${esc(resultTone)}">${esc(result)}</div>
        </div>
        ${narrative ? `<div class="m-report-line">${esc(narrative)}</div>` : ""}
        ${typeLabel ? `<div class="m-report-section"><div class="m-report-label">Operation type</div><div class="m-report-values">${esc(typeLabel)}</div></div>` : ""}
        ${targetName ? `<div class="m-report-section"><div class="m-report-label">Linked target</div><div class="m-report-values">${esc(targetName)}</div></div>` : ""}
        ${planLabel ? `<div class="m-report-section"><div class="m-report-label">Chosen plan</div><div class="m-report-values">${esc(planLabel)}</div></div>` : ""}
        ${tacticalEffect ? `<div class="m-report-section"><div class="m-report-label">Tactical effect</div><div class="m-report-values">${esc(tacticalEffect)}</div></div>` : ""}
        <div class="m-report-section"><div class="m-report-label">Requirements checked</div><div class="m-report-values">${esc(reqLine)}</div></div>
        <div class="m-report-section"><div class="m-report-label">Rewards granted</div><div class="m-report-values">${esc(rewardLines.length ? rewardLines.join(" | ") : "No rewards granted")}</div></div>
        ${impactLine ? `<div class="m-report-section"><div class="m-report-label">Impact result</div><div class="m-report-values">${esc(impactLine)}</div></div>` : ""}
        ${readinessState ? `<div class="m-report-section"><div class="m-report-label">Readiness</div><div class="m-report-values">${esc(readinessState)}</div></div>` : ""}
        ${bossPrepGain > 0 || bossPrepTotal > 0 ? `<div class="m-report-section"><div class="m-report-label">Boss Prep progress</div><div class="m-report-values">${esc(`${bossPrepGain > 0 ? `+${bossPrepGain} | ` : ""}Total ${bossPrepTotal}/${bossPrepMax}`)}</div></div>` : ""}
        ${nextAction ? `<div class="m-report-section"><div class="m-report-label">Next</div><div class="m-report-values">${esc(nextAction)}</div></div>` : ""}\n      </div>
    `;
  }

  function renderLastClarity(last) {
    const eliteReport = renderEliteMissionReport(last);
    if (eliteReport) return eliteReport;

    const ts = last?.ts ? new Date(Number(last.ts) * 1000).toLocaleString() : "";
    const title = textOrEmpty(last?.title || last?.name) || "Mission";
    const subtitle = textOrEmpty(last?.subtitle);
    const narrative = textOrEmpty(last?.narrativeLine || last?.report);
    const outcomeTier = normalizeOutcomeTier(last);
    const outcomeTone = normalizeOutcomeTone(outcomeTier);
    const modifierLabel = normalizeModifierLabel(last?.modifierLabel);
    const progressLine = normalizeProgressLine(last);
    const shortfallLine = normalizeShortfallLine(last);
    const petMatchLabel = normalizePetMatchLabel(last);
    const recommendedLine = normalizeRecommendedLine(last);
    const petFitEffect = normalizePetFitEffect(last);
    const missedRewards = normalizeRewardList(last?.missedRewards);
    const bonusFoundChip = normalizeBonusFoundChip(last);
    const missionSignalNote = normalizeMissionSignalNote(last);
    const metaBits = [];
    if (modifierLabel) metaBits.push(modifierLabel);
    if (ts) metaBits.push(ts);

    const chipLines = [];
    if (outcomeTone === "success" || outcomeTone === "critical") chipLines.push("Mission completed");
    if (progressLine) chipLines.push(progressLine);
    if (shortfallLine && shortfallLine !== progressLine) chipLines.push(shortfallLine);
    if (petMatchLabel) chipLines.push(`Pet fit: ${petMatchLabel}`);
    if (bonusFoundChip) chipLines.push(bonusFoundChip);

    const petDetailLines = [];
    if (petMatchLabel && recommendedLine) petDetailLines.push(recommendedLine);
    if (petMatchLabel && petFitEffect) petDetailLines.push(petFitEffect);

    const recovered = missionRecoveredLines(last, outcomeTone);
    const { baseRewards, extraRecovered } = splitLastResolveRewards(recovered.lines);
    const routeLoot = missionRouteLoot(last, outcomeTone);
    const showMissed = missedRewards.filter((x) => {
      if (!x) return false;
      if ((bonusFoundChip || missionSignalNote || last?.cacheSignalDetected || textOrEmpty(last?.rareHint)) && /cache/i.test(x)) return false;
      return true;
    });

    return `
      <div class="m-card m-report" style="margin-top:10px;">
        <div class="m-report-head">
          <div style="min-width:0;">
            <div class="m-title">Last Resolve</div>
            <div class="m-report-title" style="margin-top:8px;">${esc(title)}</div>
            ${(subtitle || metaBits.length) ? `<div class="m-report-sub">${esc([subtitle, ...metaBits].filter(Boolean).join(" - "))}</div>` : ""}
          </div>
          ${outcomeTier ? `<div class="m-outcome-badge" data-tone="${esc(outcomeTone)}">${esc(outcomeTier)}</div>` : ""}
        </div>
        ${narrative ? `<div class="m-report-line">${esc(narrative)}</div>` : ""}
        ${chipLines.length ? `<div class="m-report-chipline">${chipLines.map((chip) => `<span class="m-report-chip">${esc(chip)}</span>`).join("")}</div>` : ""}
        ${petDetailLines.length ? petDetailLines.map((line) => `<div class="m-report-line">${esc(line)}</div>`).join("") : ""}
        ${baseRewards.length ? `<div class="m-report-section"><div class="m-report-label">Base rewards</div><div class="m-report-values">${esc(baseRewards.join(" - "))}</div></div>` : ""}
        ${extraRecovered.length ? `<div class="m-report-section"><div class="m-report-label">Recovered</div><div class="m-report-values">${esc(extraRecovered.join(" - "))}</div></div>` : ""}
        ${routeLoot.length ? `<div class="m-report-section" data-mission-route-loot><div class="m-report-label">Route loot</div><div class="m-report-values">${esc(routeLoot.join(" · "))}</div></div>` : ""}
        ${recovered.noRewardStatus && !recovered.lines.length ? '<div class="m-report-section"><div class="m-report-label">Rewards</div><div class="m-report-values">No rewards granted.</div></div>' : ""}
        ${showMissed.length ? `<div class="m-report-section"><div class="m-report-label">Missed</div><div class="m-report-values">${esc(showMissed.join(" - "))}</div></div>` : ""}
      </div>
    `;
  }

  function prefersReducedMotion() {
    try {
      return !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    } catch (_) {
      return false;
    }
  }

  function clampNumber(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function hashPlaybackSeed(value) {
    const text = String(value || "mission-duel");
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function seededPlaybackUnit(seed, step = 0) {
    let x = (seed + Math.imul((step + 1), 374761393)) >>> 0;
    x ^= x >>> 13;
    x = Math.imul(x, 1274126177);
    x ^= x >>> 16;
    return (x >>> 0) / 4294967295;
  }

  function collectPlaybackText(value, out = [], seen = new Set()) {
    const addLine = (line) => {
      const text = sanitizeMissionDuelLine(line);
      if (!text) return;
      const key = text.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push(text);
    };

    if (value == null) return out;
    if (Array.isArray(value)) {
      value.forEach((item) => collectPlaybackText(item, out, seen));
      return out;
    }
    if (typeof value === "string" || typeof value === "number") {
      addLine(value);
      return out;
    }
    if (typeof value !== "object") return out;

    addLine(value.text || value.message || value.log || value.line || value.summary || value.action || value.report || value.outcome || value.result);
    if (Array.isArray(value.lines)) collectPlaybackText(value.lines, out, seen);
    if (Array.isArray(value.entries)) collectPlaybackText(value.entries, out, seen);
    if (Array.isArray(value.events)) collectPlaybackText(value.events, out, seen);
    if (Array.isArray(value.rounds)) collectPlaybackText(value.rounds, out, seen);
    return out;
  }

  function extractMissionPlaybackLines(payload, last) {
    const candidates = [
      last?.battleLog,
      last?.battle_log,
      last?.combatLog,
      last?.combat_log,
      last?.duelLog,
      last?.duel_log,
      last?.roundLog,
      last?.round_log,
      last?.rounds,
      payload?.battleLog,
      payload?.battle_log,
      payload?.combatLog,
      payload?.combat_log,
      payload?.duelLog,
      payload?.duel_log,
      payload?.rounds,
    ];
    for (const candidate of candidates) {
      const lines = collectPlaybackText(candidate);
      if (lines.length) return lines;
    }
    return [];
  }

  function buildDamageSlices(totalLoss, hitCount, seed) {
    if (hitCount <= 0) return [];
    if (hitCount === 1) return [Math.max(1, totalLoss)];
    const slices = [];
    let remaining = Math.max(hitCount, totalLoss);
    for (let i = 0; i < hitCount; i += 1) {
      const remainingHits = hitCount - i;
      if (remainingHits === 1) {
        slices.push(Math.max(1, remaining));
        break;
      }
      const base = Math.floor(remaining / remainingHits);
      const swing = Math.max(1, Math.floor(totalLoss * 0.13));
      let amount = base + Math.floor((seededPlaybackUnit(seed, i) - 0.32) * swing);
      const minAllowed = 1;
      const maxAllowed = remaining - (remainingHits - 1);
      amount = clampNumber(amount, minAllowed, Math.max(minAllowed, maxAllowed));
      slices.push(amount);
      remaining -= amount;
    }
    return slices;
  }

  function sanitizeMissionDuelLine(value) {
    let text = String(value ?? "");
    if (!text) return "";
    text = text.replace(/\uFFFD/g, "");
    text = text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
    const rawMojibakeHits = (text.match(/[ÃÂÄÅÆâ€ž€™œšžË]/g) || []).length;
    if (rawMojibakeHits >= 2) return "";
    text = text
      .replace(/â€™|â€˜/g, "'")
      .replace(/â€œ|â€�/g, '"')
      .replace(/â€“|â€”/g, "-")
      .replace(/Ã—/g, "x")
      .replace(/Â+/g, "");
    text = text.replace(/\s+/g, " ").trim();
    if (!text) return "";
    const letters = (text.match(/[A-Za-z]/g) || []).length;
    if (letters < 3) return "";
    const garbage = (text.match(/[ÃÂ]/g) || []).length;
    if (garbage >= 2 && garbage * 3 >= letters) return "";
    return text;
  }

  function isMissionTypeIdentity(text, subtitle) {
    const t = textOrEmpty(text).trim();
    if (!t) return true;
    const lower = t.toLowerCase();
    const sub = textOrEmpty(subtitle).trim().toLowerCase();
    if (sub && lower === sub) return true;
    if (/^(scout|signal|combat|raid|raider|recovery|hunt|elite)(\s*\/\s*(scout|signal|combat|raid|raider|recovery|hunt|elite))?$/i.test(t)) return true;
    if (/\s\/\s/.test(t) && /combat|scout|signal|raid/i.test(t) && t.length < 28) return true;
    return false;
  }

  function resolveMissionDuelEnemyDisplayName(last, payload, enemyVisual, subtitle) {
    const enemyBlock = last?.enemy || payload?.enemy || null;
    const candidates = [
      enemyVisual?.displayName,
      last?.enemyName,
      last?.enemy_name,
      enemyBlock?.displayName,
      enemyBlock?.display_name,
      enemyBlock?.name,
      last?.targetName,
      last?.target_name,
      payload?.enemyName,
      payload?.enemy_name,
      payload?.targetName,
      payload?.target_name,
    ];
    for (let i = 0; i < candidates.length; i += 1) {
      const text = textOrEmpty(candidates[i]);
      if (!text || isMissionTypeIdentity(text, subtitle)) continue;
      return text;
    }
    return "Hostile Trace";
  }

  function buildFallbackPlaybackLines(isVictory) {
    return isVictory
      ? [
          "Signal locked.",
          "Hostile trace engaged.",
          "Alpha cuts through the static.",
          "Enemy counterstrike blocked.",
          "Critical breach.",
          "Final threat collapsing.",
          "Signal cleared.",
        ]
      : [
          "Signal locked.",
          "Hostile trace engaged.",
          "Static pressure mounting.",
          "Alpha loses ground.",
          "Signal integrity collapsing.",
          "Pack retreating.",
          "Mission signal broken.",
        ];
  }

  function missionDuelUniqueStrings(values = []) {
    const seen = new Set();
    const out = [];
    values.forEach((value) => {
      const text = textOrEmpty(value);
      if (!text || seen.has(text)) return;
      seen.add(text);
      out.push(text);
    });
    return out;
  }

  function missionDuelImageValue(value) {
    if (!value) return "";
    if (typeof value === "string") return textOrEmpty(value);
    if (typeof value !== "object") return "";
    return textOrEmpty(
      value.url ||
      value.img ||
      value.src ||
      value.image ||
      value.icon ||
      value.avatarUrl ||
      value.avatar_url ||
      value.portraitUrl ||
      value.portrait_url ||
      value.skinUrl ||
      value.skin_url ||
      value.previewUrl ||
      value.preview_url
    );
  }

  function missionDuelProfileState() {
    return window.__PROFILE__ || window.PROFILE || window.lastProfile || window.profileState || window._profile || null;
  }

  function missionDuelUsesCorruptedRelay(payload, last, enemyBlock) {
    const haystack = missionDuelUniqueStrings([
      last?.title,
      last?.name,
      last?.subtitle,
      last?.description,
      last?.desc,
      last?.report,
      last?.enemyName,
      last?.enemy_name,
      last?.targetName,
      last?.target_name,
      last?.type,
      last?.missionType,
      last?.mission_type,
      last?.targetType,
      last?.target_type,
      enemyBlock?.name,
      enemyBlock?.title,
      enemyBlock?.type,
      enemyBlock?.description,
      enemyBlock?.desc,
      payload?.missionTitle,
      payload?.mission_title,
      payload?.missionSubtitle,
      payload?.mission_subtitle,
      payload?.description,
      payload?.desc,
      payload?.enemyName,
      payload?.enemy_name,
      payload?.targetName,
      payload?.target_name,
      payload?.missionType,
      payload?.mission_type,
      payload?.targetType,
      payload?.target_type,
    ]).join(" ").toLowerCase();
    return !!haystack && MISSION_DUEL_CORRUPTED_RELAY_KEYWORDS.some((keyword) => haystack.includes(keyword));
  }

  function missionDuelVisualVariantClass(visual) {
    return textOrEmpty(visual?.variant) === "relay" ? "is-relay-visual" : "";
  }

  function normalizeMissionDuelEnemyArtKey(value) {
    return textOrEmpty(value)
      .toLowerCase()
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function resolveMissionDuelNamedEnemyVisual(payload, last, enemyBlock) {
    const lookupValues = missionDuelUniqueStrings([
      enemyBlock?.id,
      enemyBlock?.key,
      enemyBlock?.slug,
      enemyBlock?.code,
      enemyBlock?.name,
      enemyBlock?.title,
      enemyBlock?.type,
      last?.enemyId,
      last?.enemy_id,
      last?.enemyKey,
      last?.enemy_key,
      last?.enemySlug,
      last?.enemy_slug,
      last?.enemyCode,
      last?.enemy_code,
      last?.enemyName,
      last?.enemy_name,
      last?.targetId,
      last?.target_id,
      last?.targetKey,
      last?.target_key,
      last?.targetSlug,
      last?.target_slug,
      last?.targetCode,
      last?.target_code,
      last?.targetName,
      last?.target_name,
      payload?.enemyId,
      payload?.enemy_id,
      payload?.enemyKey,
      payload?.enemy_key,
      payload?.enemySlug,
      payload?.enemy_slug,
      payload?.enemyCode,
      payload?.enemy_code,
      payload?.enemyName,
      payload?.enemy_name,
      payload?.targetId,
      payload?.target_id,
      payload?.targetKey,
      payload?.target_key,
      payload?.targetSlug,
      payload?.target_slug,
      payload?.targetCode,
      payload?.target_code,
      payload?.targetName,
      payload?.target_name,
    ]);
    for (const value of lookupValues) {
      const meta = MISSION_DUEL_NAMED_ENEMY_VISUALS[normalizeMissionDuelEnemyArtKey(value)];
      if (meta?.src) return meta;
    }
    return null;
  }

  function missionDuelQueryImage(selectors) {
    try {
      const node = document.querySelector(selectors);
      return textOrEmpty(node?.currentSrc || node?.src);
    } catch (_) {
      return "";
    }
  }

  function resolveMissionDuelPlayerVisual(resultData, last) {
    const payload = normalizePayload(resultData) || resultData || {};
    const profile = missionDuelProfileState();
    const skinCandidates = missionDuelUniqueStrings([
      missionDuelQueryImage("#player-skin"),
      missionDuelImageValue(last?.player?.skin),
      last?.player?.skinUrl,
      last?.player?.skin_url,
      last?.playerSkin,
      last?.player_skin,
      missionDuelImageValue(payload?.player?.skin),
      payload?.player?.skinUrl,
      payload?.player?.skin_url,
      payload?.playerSkin,
      payload?.player_skin,
      typeof profile?.skin === "string" ? profile.skin : "",
      missionDuelImageValue(profile?.skin),
      profile?.heroImg,
      profile?.heroPng,
      profile?.character,
      profile?.characterPng,
      profile?.skinKey ? `/assets/skins/${profile.skinKey}.webp` : "",
    ]);
    if (skinCandidates[0]) {
      return { src: assetUrl(skinCandidates[0]), source: "active skin / hero visual" };
    }

    const avatarCandidates = missionDuelUniqueStrings([
      missionDuelImageValue(last?.player?.avatar),
      last?.player?.avatarUrl,
      last?.player?.avatar_url,
      last?.playerAvatar,
      last?.player_avatar,
      missionDuelImageValue(payload?.player?.avatar),
      payload?.player?.avatarUrl,
      payload?.player?.avatar_url,
      payload?.playerAvatar,
      payload?.player_avatar,
      profile?.avatarPng,
      profile?.avatar,
      profile?.avatarUrl,
      profile?.avatar_url,
      profile?.profileAvatar,
      missionDuelQueryImage("#hero-frame img, #heroFrame img, img#hero-img, img#profile-avatar, #avatarMain img"),
      missionDuelQueryImage("#equippedRoot img, #equippedModal img"),
      window.Telegram?.WebApp?.initDataUnsafe?.user?.photo_url,
    ]);
    if (avatarCandidates[0]) {
      return { src: assetUrl(avatarCandidates[0]), source: "player avatar / profile visual" };
    }

    return {
      src: assetUrl("/assets/skins/lunarhowl_skin.webp"),
      source: "Alpha Husky fallback skin",
    };
  }

  function resolveMissionDuelEnemyVisual(resultData, last) {
    const payload = normalizePayload(resultData) || resultData || {};
    const enemyBlock = last?.enemy || payload?.enemy || null;
    const candidates = missionDuelUniqueStrings([
      missionDuelImageValue(enemyBlock?.visual),
      missionDuelImageValue(enemyBlock?.avatar),
      enemyBlock?.avatarUrl,
      enemyBlock?.avatar_url,
      enemyBlock?.portraitUrl,
      enemyBlock?.portrait_url,
      enemyBlock?.iconUrl,
      enemyBlock?.icon_url,
      enemyBlock?.image,
      enemyBlock?.img,
      enemyBlock?.emblemUrl,
      enemyBlock?.emblem_url,
      last?.bossImage,
      last?.boss_image,
      payload?.bossImage,
      payload?.boss_image,
      last?.enemyVisual,
      last?.enemy_visual,
      last?.enemyImage,
      last?.enemy_image,
      last?.enemyAvatar,
      last?.enemy_avatar,
      last?.enemyPortrait,
      last?.enemy_portrait,
      last?.enemyIcon,
      last?.enemy_icon,
      last?.enemyIconUrl,
      last?.enemy_icon_url,
      last?.targetImage,
      last?.target_image,
      last?.targetAvatar,
      last?.target_avatar,
      last?.targetIcon,
      last?.target_icon,
      last?.hostileImage,
      last?.hostile_image,
      payload?.enemyVisual,
      payload?.enemy_visual,
      payload?.enemyImage,
      payload?.enemy_image,
      payload?.enemyAvatar,
      payload?.enemy_avatar,
      payload?.enemyPortrait,
      payload?.enemy_portrait,
      payload?.enemyIcon,
      payload?.enemy_icon,
      payload?.enemyIconUrl,
      payload?.enemy_icon_url,
      payload?.targetImage,
      payload?.target_image,
      payload?.targetAvatar,
      payload?.target_avatar,
      payload?.targetIcon,
      payload?.target_icon,
    ]);
    if (candidates[0]) {
      return { src: missionBossAssetUrl(candidates[0]), source: "enemy art / icon" };
    }
    const mappedBossVisual = resolveMissionDuelBossAssetVisual(payload, last, enemyBlock);
    if (mappedBossVisual) {
      return mappedBossVisual;
    }
    const namedVisual = resolveMissionDuelNamedEnemyVisual(payload, last, enemyBlock);
    if (namedVisual) {
      return namedVisual;
    }
    if (missionDuelUsesCorruptedRelay(payload, last, enemyBlock)) {
      return {
        src: MISSION_DUEL_CORRUPTED_RELAY_URL,
        source: "remote Corrupted Relay fallback art",
        displayName: MISSION_DUEL_CORRUPTED_RELAY_NAME,
        variant: "relay"
      };
    }
    return { src: "", source: "generated signal sigil" };
  }

  function renderMissionDuelVisual(visual, side, alt, stamp) {
    const hasImage = !!textOrEmpty(visual?.src);
    const variantClass = missionDuelVisualVariantClass(visual);
    return `
      <div class="m-duel-visual ${hasImage ? "has-image" : ""} ${variantClass}">
        <div class="m-duel-visual-fallback" aria-hidden="true">
          <div class="m-duel-sigil">
            <div class="m-duel-sigil-lines"></div>
            <div class="m-duel-sigil-core"></div>
          </div>
        </div>
        ${
          hasImage
            ? `<img class="m-duel-portrait" src="${esc(visual.src)}" alt="${esc(alt)}" loading="eager" decoding="async" onerror="this.closest('.m-duel-visual') && this.closest('.m-duel-visual').classList.remove('has-image'); this.remove();">`
            : ""
        }
        ${
          textOrEmpty(stamp)
            ? `<div class="m-duel-stamp">${esc(stamp)}</div>`
            : ""
        }
      </div>
    `;
  }

  function buildMissionDuelModel(resultData) {
    const payload = normalizePayload(resultData) || resultData || {};
    const last = payload?.lastResolve || payload?.last_resolve || resultData?.lastResolve || resultData?.last_resolve || null;
    if (!last || typeof last !== "object") return null;

    const missionTitle = toText(last?.title || last?.name || payload?.missionTitle || payload?.mission_title, "Mission Signal");
    const subtitle = toText(last?.subtitle || payload?.missionSubtitle || payload?.mission_subtitle, "");
    const playerName = toText(
      last?.playerName || last?.player_name || payload?.playerName || payload?.player_name || payload?.alphaName || payload?.alpha_name,
      "Alpha"
    );
    const playerVisual = resolveMissionDuelPlayerVisual(resultData, last);
    const enemyVisual = resolveMissionDuelEnemyVisual(resultData, last);
    const enemyDisplayName = resolveMissionDuelEnemyDisplayName(last, payload, enemyVisual, subtitle);
    const outcomeTier = normalizeOutcomeTier(last);
    const outcomeTone = normalizeOutcomeTone(outcomeTier);
    const resultKey = toText(last?.result, "").toLowerCase();
    const isVictory = !!(last?.victory || resultKey === "victory" || outcomeTone === "success" || outcomeTone === "critical" || outcomeTone === "partial");
    const seed = hashPlaybackSeed([
      missionTitle,
      subtitle,
      playerName,
      enemyDisplayName,
      outcomeTier,
      resultKey,
      textOrEmpty(last?.report),
      textOrEmpty(last?.rewardMsg || last?.reward_msg),
      textOrEmpty(last?.lootMsg || last?.loot_msg),
    ].join("|"));
    const exchangeCount = 5 + Math.floor(seededPlaybackUnit(seed, 1) * 3);
    const winner = isVictory ? "player" : "enemy";
    const loser = isVictory ? "enemy" : "player";
    const labels = isVictory
      ? ["SIGNAL CLEARED", "THREAT NEUTRALIZED", "MISSION CLEARED"]
      : ["SIGNAL BROKEN", "PACK RETREATING", "MISSION FAILED"];
    const resultLabel = labels[Math.floor(seededPlaybackUnit(seed, 2) * labels.length)] || labels[0];

    const attackers = [];
    let winnerTurns = 0;
    let loserTurns = 0;
    for (let i = 0; i < exchangeCount; i += 1) {
      if (i === 0 || i === exchangeCount - 1) {
        attackers.push(winner);
        winnerTurns += 1;
        continue;
      }
      const attacker = seededPlaybackUnit(seed, 10 + i) > 0.36 ? winner : loser;
      attackers.push(attacker);
      if (attacker === winner) winnerTurns += 1;
      else loserTurns += 1;
    }
    if (loserTurns === 0 && exchangeCount > 2) {
      attackers[1] = loser;
      loserTurns = 1;
      winnerTurns = Math.max(1, winnerTurns - 1);
    }

    const enemyLossTotal = isVictory ? 100 : 18 + Math.floor(seededPlaybackUnit(seed, 30) * 22);
    const playerLossTotal = isVictory ? 24 + Math.floor(seededPlaybackUnit(seed, 31) * 32) : 100;
    const enemyHitCount = attackers.filter((attacker) => attacker === "player").length;
    const playerHitCount = attackers.filter((attacker) => attacker === "enemy").length;
    const enemySlices = buildDamageSlices(enemyLossTotal, enemyHitCount, seed + 101);
    const playerSlices = buildDamageSlices(playerLossTotal, playerHitCount, seed + 303);

    const backendLines = extractMissionPlaybackLines(payload, last);
    const fallbackLines = buildFallbackPlaybackLines(isVictory);
    const logLines = backendLines.length
      ? backendLines.slice(0, exchangeCount).concat(fallbackLines).slice(0, exchangeCount)
      : fallbackLines.slice(0, exchangeCount);

    const exchanges = [];
    let playerHp = 100;
    let enemyHp = 100;
    let playerHitsUsed = 0;
    let enemyHitsUsed = 0;

    for (let i = 0; i < exchangeCount; i += 1) {
      const attacker = attackers[i];
      const isFinal = i === exchangeCount - 1;
      let damage = 0;
      let target = "enemy";
      if (attacker === "player") {
        const hpBefore = enemyHp;
        damage = enemySlices[playerHitsUsed] ?? 1;
        playerHitsUsed += 1;
        enemyHp = clampNumber(enemyHp - damage, 0, 100);
        target = "enemy";
        if (isFinal) {
          damage = Math.max(1, hpBefore);
          enemyHp = 0;
        }
      } else {
        const hpBefore = playerHp;
        damage = playerSlices[enemyHitsUsed] ?? 1;
        enemyHitsUsed += 1;
        playerHp = clampNumber(playerHp - damage, 0, 100);
        target = "player";
        if (isFinal) {
          damage = Math.max(1, hpBefore);
          playerHp = 0;
        }
      }
      exchanges.push({
        attacker,
        target,
        damage: Math.max(1, damage),
        playerHp,
        enemyHp,
        critical: isFinal || damage >= 22,
        finalStrike: isFinal,
        logLine: sanitizeMissionDuelLine(logLines[i]) || fallbackLines[Math.min(i, fallbackLines.length - 1)],
      });
    }

    return {
      missionTitle,
      subtitle,
      playerName,
      enemyName: enemyDisplayName,
      playerVisual,
      enemyVisual,
      isVictory,
      resultLabel,
      exchangeCount,
      exchanges,
      fieldLine: isVictory ? "Resolved signal playback." : "Signal replay degraded.",
      statusLabel: isVictory ? "Threat response stabilized" : "Threat pressure escalating",
    };
  }

  // Standard missions only. Never use the legacy generated HP or exchanges
  // to select an ending, including when the cinematic cannot be loaded.
  let missionScenePlayback = null;
  function standardMissionScene(mission) {
    if (!mission || mission.eliteMissionReport || mission.eliteOperation || mission.elite_mission_report || mission.elite_operation) return null;
    return mission.title === "Signal Echo Trace" ? "echo"
      : mission.title === "Lost Pack Signal" ? "search"
      : mission.title === "Buried Supply Signal" ? "cache"
      : mission.title === "Old Guard Resistance" ? "combat" : null;
  }

  function supportsMissionScene(mission, scene) {
    return scene !== "combat" || (mission.bossAsset || mission.boss_asset) === "neon_goliath";
  }

  function offerHasCinematic(offer) {
    const id = String(offer?.offerId || offer?.id || offer?.offer_id || "").trim();
    if (!id || offer.eliteMission || offer.firstSignal) return false;
    const scene = standardMissionScene(offer);
    return !!scene && supportsMissionScene(offer, scene);
  }

  function missionSceneModel(resultData) {
    const payload = normalizePayload(resultData);
    const last = payload?.lastResolve || payload?.last_resolve;
    const scene = standardMissionScene(last);
    if (!scene) return null;
    const tier = last.outcomeTier || last.outcome_tier;
    const ending = tier === "Partial Success" ? "partial" : tier === "Failed" ? "retreat"
      : tier === "Success" || tier === "Critical Success" ? "cleared" : null;
    if (!ending || !supportsMissionScene(last, scene)) return { unavailable: true };
    return { scene, title: last.title, ending, tier,
      knight: scene === "echo" && (last.bossAsset || last.boss_asset) === "phase_knight",
      recovered: buildMissionDebriefModel(resultData)?.recoveredText,
      report: textOrEmpty(last.report) };
  }

  async function playMissionScene(model) {
    if (model.unavailable || !missionsModalVisible() || prefersReducedMotion() || missionScenePlayback) return;
    const session = new AbortController();
    missionScenePlayback = session;
    const timeout = setTimeout(() => session.abort(), 2500);
    try {
      const scene = await Promise.race([
        import("./old_guard_encounter.js?v=2"),
        new Promise(resolve => session.signal.addEventListener("abort", () => resolve(null), { once:true }))
      ]);
      clearTimeout(timeout);
      if (scene && !session.signal.aborted && missionsModalVisible()) await scene.play(session.signal, model);
    } catch (error) {
      log("Mission playback unavailable", error);
    } finally {
      clearTimeout(timeout);
      session.abort();
      if (missionScenePlayback === session) missionScenePlayback = null;
    }
  }

  async function triggerMissionDuelPlayback(resultData, showResultCardCallback) {
    const revealResultCard = (() => {
      let done = false;
      return (encounter) => {
        if (done) return;
        done = true;
        try { showResultCardCallback?.(encounter); } catch (_) {}
      };
    })();

    try {
      if (prefersReducedMotion()) {
        revealResultCard(missionSceneModel(resultData));
        return;
      }

      const cinematic = missionSceneModel(resultData);
      if (cinematic) {
        await playMissionScene(cinematic);
        revealResultCard(cinematic);
        return;
      }

      const model = buildMissionDuelModel(resultData);
      if (!model || !model.exchanges?.length || !_modal) {
        revealResultCard();
        return;
      }

      const seq = ++_missionDuelPlaybackSeq;
      const overlay = document.createElement("div");
      overlay.className = "m-duel-overlay";
      overlay.innerHTML = `
        <div class="m-duel-shell" role="dialog" aria-modal="true" aria-label="Mission duel playback">
          <div class="m-duel-head">
            <div class="m-duel-kicker">Signal feed</div>
            <div class="m-duel-exchange-kicker m-duel-progress">Exchange 0 / ${esc(model.exchangeCount)}</div>
            <button type="button" class="btn m-duel-skip">Skip</button>
          </div>
          <div class="m-duel-stage">
            <div class="m-duel-arena">
              <section class="m-duel-panel is-player" data-side="player">
                <div class="m-duel-frame">
                  ${renderMissionDuelVisual(model.playerVisual, "player", `${model.playerName} visual`, "")}
                  <div class="m-duel-side">Alpha Pack</div>
                  <div class="m-duel-state">Ready</div>
                  <div class="m-duel-cap">
                    <div class="m-duel-name">${esc(model.playerName)}</div>
                    <div class="m-duel-hp" data-hp="player">100 / 100 HP</div>
                    <div class="m-duel-bar"><div class="m-duel-bar-fill" data-bar="player" style="width:100%"></div></div>
                  </div>
                  <div class="m-duel-damage" data-damage="player"></div>
                </div>
              </section>
              <section class="m-duel-panel is-enemy" data-side="enemy">
                <div class="m-duel-frame">
                  ${renderMissionDuelVisual(model.enemyVisual, "enemy", `${model.enemyName} visual`, "")}
                  <div class="m-duel-side">Hostile Trace</div>
                  <div class="m-duel-state">Scanning</div>
                  <div class="m-duel-cap">
                    <div class="m-duel-name">${esc(model.enemyName)}</div>
                    <div class="m-duel-hp" data-hp="enemy">100 / 100 HP</div>
                    <div class="m-duel-bar"><div class="m-duel-bar-fill" data-bar="enemy" style="width:100%"></div></div>
                  </div>
                  <div class="m-duel-damage" data-damage="enemy"></div>
                </div>
              </section>
              <div class="m-duel-clash">
                <div class="m-duel-vs">
                  <div class="m-duel-vs-ring">
                    <div class="m-duel-vs-core">VS</div>
                  </div>
                </div>
                <div class="m-duel-clash-text">Signal locked.</div>
                <div class="m-duel-result" data-tone="${model.isVictory ? "victory" : "defeat"}">${esc(model.resultLabel)}</div>
              </div>
            </div>
            <div class="m-duel-stage-meta">
              <span>${esc(model.statusLabel)}</span>
              <span class="m-duel-live-status">Signal locked.</span>
            </div>
            <div class="m-duel-log">
              <div class="m-duel-log-head">
                <span>Field Report</span>
                <span>Playback trace</span>
              </div>
              <div class="m-duel-log-lines">
                <div class="m-duel-log-line">Signal locked.</div>
              </div>
            </div>
          </div>
        </div>
      `;

      const host = _modal || document.body;
      host.appendChild(overlay);
      if (_modal && !_modal.style.position) _modal.style.position = "fixed";

      const skipButton = overlay.querySelector(".m-duel-skip");
      const progressNode = overlay.querySelector(".m-duel-progress");
      const resultNode = overlay.querySelector(".m-duel-result");
      const liveStatusNode = overlay.querySelector(".m-duel-live-status");
      const clashNode = overlay.querySelector(".m-duel-clash");
      const clashTextNode = overlay.querySelector(".m-duel-clash-text");
      const logLinesNode = overlay.querySelector(".m-duel-log-lines");
      const playerPanel = overlay.querySelector('[data-side="player"]');
      const enemyPanel = overlay.querySelector('[data-side="enemy"]');
      const playerBar = overlay.querySelector('[data-bar="player"]');
      const enemyBar = overlay.querySelector('[data-bar="enemy"]');
      const playerHp = overlay.querySelector('[data-hp="player"]');
      const enemyHp = overlay.querySelector('[data-hp="enemy"]');
      const playerDamage = overlay.querySelector('[data-damage="player"]');
      const enemyDamage = overlay.querySelector('[data-damage="enemy"]');
      const damageTimers = new Set();

      const sleepSafe = async (ms) => {
        if (ms <= 0) return;
        await sleep(ms);
      };

      const cleanup = () => {
        damageTimers.forEach((timerId) => clearTimeout(timerId));
        damageTimers.clear();
        overlay.remove();
      };

      const finishPlayback = () => {
        if (seq !== _missionDuelPlaybackSeq) return;
        _missionDuelPlaybackSeq += 1;
        cleanup();
        revealResultCard();
      };

      const renderDamage = (target, damage, critical) => {
        const node = target === "player" ? playerDamage : enemyDamage;
        if (!node) return;
        node.textContent = `${critical ? "CRIT " : ""}-${damage}`;
        node.className = `m-duel-damage is-visible ${target === "player" ? "is-player-hit" : "is-enemy-hit"}`;
        const timerId = setTimeout(() => {
          node.className = `m-duel-damage ${target === "player" ? "is-player-hit" : "is-enemy-hit"}`;
          damageTimers.delete(timerId);
        }, 720);
        damageTimers.add(timerId);
      };

      const setHpState = (side, hpValue) => {
        const bar = side === "player" ? playerBar : enemyBar;
        const hpNode = side === "player" ? playerHp : enemyHp;
        if (!bar || !hpNode) return;
        const safeHp = clampNumber(Math.round(hpValue), 0, 100);
        bar.style.width = `${safeHp}%`;
        hpNode.textContent = `${safeHp} / 100 HP`;
        hpNode.classList.toggle("is-critical", safeHp <= 25);
        bar.parentElement?.classList.toggle("is-critical", safeHp <= 25);
      };

      const flashPanel = (panel, finalStrike) => {
        if (!panel) return;
        panel.classList.remove("is-hit", "is-shake");
        void panel.offsetWidth;
        panel.classList.add("is-hit", "is-shake");
        const timerId = setTimeout(() => {
          panel.classList.remove("is-hit", "is-shake");
          if (finalStrike) panel.classList.add("is-hit");
          damageTimers.delete(timerId);
        }, finalStrike ? 420 : 280);
        damageTimers.add(timerId);
      };

      const pushLogLine = (text, isLive = false) => {
        if (!logLinesNode) return;
        const clean = sanitizeMissionDuelLine(text);
        if (!clean) return;
        const line = document.createElement("div");
        line.className = `m-duel-log-line${isLive ? " is-live" : ""}`;
        line.textContent = clean;
        logLinesNode.appendChild(line);
        while (logLinesNode.children.length > 4) {
          logLinesNode.removeChild(logLinesNode.firstElementChild);
        }
        logLinesNode.scrollTop = logLinesNode.scrollHeight;
      };

      const setPanelState = (panel, text) => {
        const stateNode = panel?.querySelector(".m-duel-state");
        if (stateNode) stateNode.textContent = text;
      };

      const pulseClash = (exchange) => {
        if (!clashNode || !clashTextNode) return;
        clashNode.classList.remove("is-player-strike", "is-enemy-strike", "is-critical");
        void clashNode.offsetWidth;
        clashNode.classList.add(exchange.attacker === "player" ? "is-player-strike" : "is-enemy-strike");
        if (exchange.critical) clashNode.classList.add("is-critical");
        clashTextNode.textContent = exchange.finalStrike
          ? model.resultLabel
          : exchange.critical
            ? "Critical breach"
            : exchange.attacker === "player"
              ? `${model.playerName} engages`
              : `${model.enemyName} surges`;
        const timerId = setTimeout(() => {
          clashNode.classList.remove("is-player-strike", "is-enemy-strike", "is-critical");
          damageTimers.delete(timerId);
        }, exchange.finalStrike ? 520 : 280);
        damageTimers.add(timerId);
      };

      skipButton?.addEventListener("click", () => {
        finishPlayback();
      });

      await sleepSafe(900);
      if (seq !== _missionDuelPlaybackSeq) return;

      for (let i = 0; i < model.exchanges.length; i += 1) {
        if (seq !== _missionDuelPlaybackSeq) return;
        const exchange = model.exchanges[i];
        const targetPanel = exchange.target === "player" ? playerPanel : enemyPanel;
        const attackerPanel = exchange.attacker === "player" ? playerPanel : enemyPanel;
        progressNode.textContent = `Exchange ${i + 1} / ${model.exchangeCount}`;
        liveStatusNode.textContent = exchange.logLine;
        setPanelState(playerPanel, exchange.target === "player" ? "Under fire" : (exchange.finalStrike && model.isVictory ? "Final strike" : "Advancing"));
        setPanelState(enemyPanel, exchange.target === "enemy" ? "Breached" : (exchange.finalStrike && !model.isVictory ? "Final strike" : "Countering"));

        pulseClash(exchange);
        flashPanel(targetPanel, exchange.finalStrike);
        if (attackerPanel && attackerPanel !== targetPanel) {
          attackerPanel.classList.remove("is-shake");
          void attackerPanel.offsetWidth;
          attackerPanel.classList.add("is-shake");
          const timerId = setTimeout(() => {
            attackerPanel.classList.remove("is-shake");
            damageTimers.delete(timerId);
          }, 220);
          damageTimers.add(timerId);
        }
        renderDamage(exchange.target, exchange.damage, exchange.critical);
        setHpState("player", exchange.playerHp);
        setHpState("enemy", exchange.enemyHp);
        pushLogLine(exchange.logLine, true);

        if (exchange.finalStrike) {
          resultNode.classList.add("is-visible");
          liveStatusNode.textContent = model.resultLabel;
          if (clashTextNode) clashTextNode.textContent = model.resultLabel;
          setPanelState(playerPanel, model.isVictory ? "Stable" : "Critical");
          setPanelState(enemyPanel, model.isVictory ? "Collapsed" : "Dominant");
        }

        await sleepSafe(exchange.finalStrike ? 1680 : 1520);
      }

      if (seq !== _missionDuelPlaybackSeq) return;
      await sleepSafe(900);
      finishPlayback();
    } catch (err) {
      log("mission duel playback failed", err?.message || err);
      try {
        const staleOverlay = (_modal || document).querySelector?.(".m-duel-overlay");
        staleOverlay?.remove?.();
      } catch (_) {}
      revealResultCard();
    }
  }

  function paintWaiting(a) {
    const clockEl = el("mClock");
    const subEl = el("mClockSub");
    const fillEl = el("mFill");
    const resolveBtn = el("mResolveBtn");

    if (!clockEl || !subEl || !fillEl) return;

    const status = a?.status || "NONE";
    const remaining = Number(a.remaining || 0);
    const pct = Math.round((Number(a.pct || 0)) * 100);

    fillEl.style.width = `${pct}%`;

    if (status === "RUNNING") {
      clockEl.textContent = _fmtTime(remaining);
      const syncing = a.__pending ? ` · <span style="opacity:.9">Syncing…</span>` : "";
      subEl.innerHTML = `Progress <b>${esc(pct)}%</b>${a.readyAt ? ` · Ready at <b>${esc(a.readyAt)}</b>` : ""}${syncing}`;
      if (resolveBtn) resolveBtn.style.display = "none";
    } else {
      const tacticalReady = !!a?.__raw?.eliteOperation?.tacticalEnabled;
      clockEl.textContent = "READY";
      subEl.textContent = tacticalReady ? "Operation ready. Enter when prepared." : "Tap Resolve to claim rewards.";
      if (resolveBtn) resolveBtn.style.display = tacticalReady ? "none" : "";
    }

    const row = el("missionsRefresh")?.closest?.(".btn-row") || el("missionsResolve")?.closest?.(".btn-row");
    if (row) row.style.display = "none";
  }

  function _optimisticStart(tier, offerId) {
    const payload = normalizePayload(_state) || {};
    const offers = Array.isArray(payload.offers) ? payload.offers : [];
    const o = offers.find(x => String(x?.offerId || x?.id || x?.offer_id || "") === String(offerId));

    const durSec = Number(o?.durationSec || o?.duration_sec || 0) || 60;
    const started = Math.floor(_nowSec());
    const title = String(o?.title || o?.label || tier || "Mission");

    // ✅ rare drop can come from offer (recommended)
    const rareDrop = _extractRareDrop(o);

    _pendingStart = {
      tier,
      offerId,
      startedClientSec: started,
      durationSec: durSec,
      title,
      subtitle: String(o?.subtitle || o?.archetype || ""),
      lore: String(o?.lore || o?.desc || ""),
      modifierLabel: String(o?.modifierLabel || ""),
      rewardIntent: Array.isArray(o?.rewardIntent) ? o.rewardIntent : [],
      rareHint: String(o?.rareHint || ""),
      rareDrop,
      bossAsset: String(o?.bossAsset || ""),
      bossImage: String(o?.bossImage || ""),
      visualKey: String(o?.visualKey || ""),
      enemyVisual: String(o?.enemyVisual || o?.bossImage || ""),
      enemyImage: String(o?.enemyImage || o?.bossImage || ""),
      targetImage: String(o?.targetImage || o?.bossImage || ""),
      // ✅ keep optimistic timer until mission would be ready (+30s buffer)
      untilMs: Date.now() + (durSec * 1000) + 30000,
    };

    render(); // renders WAITING via pending
  }

  function resolveMissionsCompactTab(active, flowTab) {
    if (_missionsCompactTabManual && ["active", "available", "elite"].includes(_missionsCompactTab)) return _missionsCompactTab;
    if (flowTab) return flowTab;
    if (active?.status && active.status !== "NONE") return active.eliteMission ? "elite" : "active";
    return "available";
  }
  function renderMissionsCompactTabs(selected, activePanel, availablePanel, elitePanel) {
    const tabs = [["active", "Active"], ["available", "Available"], ["elite", "Elite"]];
    return `<div class="m-compact-tabs" role="tablist" aria-label="Mission views">${tabs.map(([key, label]) => `<button type="button" class="m-compact-tab${selected === key ? " is-active" : ""}" data-act="missions_tab" data-tab="${key}" role="tab" aria-selected="${selected === key ? "true" : "false"}">${label}</button>`).join("")}</div><section class="m-compact-panel" role="tabpanel"${selected === "active" ? "" : " hidden"}>${activePanel}</section><section class="m-compact-panel" role="tabpanel"${selected === "available" ? "" : " hidden"}>${availablePanel}</section><section class="m-compact-panel" role="tabpanel"${selected === "elite" ? "" : " hidden"}>${elitePanel}</section>`;
  }
  function renderFirstSignalOfferCard(realActive) {
    const signal = firstSignalViewState();
    // Oath V1 intentionally allows UNBOUND: faction is not a First Signal UI prerequisite.
    if (!signal?.eligible) return "";
    if (signal.state && signal.state !== "NOT_STARTED") return "";
    const hasActive = !!(realActive?.status && realActive.status !== "NONE");
    return `
      <div class="m-offer m-first-signal-offer" id="mFirstSignalOffer" style="border-color:rgba(159,214,255,.65);box-shadow:0 0 0 1px rgba(159,214,255,.12) inset;">
        <div class="m-offer-main">
          <div class="m-offer-copy">
            <div class="m-offer-top">
              <span class="m-tag is-type">STORY · FIRST MISSION</span>
              <div class="m-offer-top-right"><span class="m-tag is-t1">FIRST SIGNAL</span></div>
            </div>
            <div class="m-offer-title">First Signal</div>
            <div class="m-muted m-offer-body">A live trace just cut through the dead network. Follow it before it disappears.</div>
            <div class="m-offer-helper">Your first route stays pinned here until you start it.</div>
            <div class="m-offer-foot">
              <div class="m-offer-meta"><div class="m-fit">Story route · onboarding</div></div>
              <div class="m-offer-cta">
                <button type="button" class="btn primary" data-act="guided_start" ${hasActive ? "disabled" : ""}>Start First Signal</button>
                ${_guidedError ? `<div role="status" class="m-muted" style="margin-top:8px">${esc(_guidedError)}</div>` : ""}
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderMissionAvailablePanel(offers, realActive) {
    const firstSignalCard = renderFirstSignalOfferCard(realActive);
    const routeCards = offers.length
      ? offers.map((o) => renderOffer(o, realActive)).join("")
      : (firstSignalCard ? "" : '<div class="m-muted">No offers yet. Refresh to scan for routes.</div>');
    const guidance = offers.length === 0 ? "Routes rotate with modifier, reward intent, and rare cache signals."
      : offers.some(offerHasCinematic) ? "Look for the cinematic label. You can always skip the scene."
      : "No cinematic debriefs in this set. Look for the label on later offers.";
    return `<div class="m-card"><div class="m-row"><div style="min-width:0;"><div class="m-title">Offers</div><div class="m-muted" style="margin-top:4px;">${guidance}</div></div><button type="button" class="btn m-compact-btn m-head-btn" data-act="refresh">Refresh</button></div><div class="m-hr"></div><div>${firstSignalCard}${routeCards}</div></div>`;
  }
  function renderMissionActivePanel(active, payload) {
    if (!active?.status || active.status === "NONE") return '<div class="m-card m-empty">No active mission. Choose an available route.</div>';
    const rare = (active.__pending ? (_pendingStart?.rareDrop || null) : null) || _extractRareDrop(active.__raw) || _extractRareDrop(_primaryActive(payload)) || null;
    const match = normalizePetMatchLabel(active) || normalizePetMatchLabel(active.__raw);
    const recommended = normalizeStatsText(
      active.__raw?.recommendedStatsText ||
      active.__raw?.recommendedStatLabels ||
      active.__raw?.recommendedStats ||
      active.recommendedStatsText ||
      active.recommendedStatLabels ||
      active.recommendedStats
    );
    const hint = missionRouteHint(active.compactHint || active.__raw?.compactHint, match, recommended);
    const planLabel = active.eliteMission ? textOrEmpty(active.tacticalChoiceLabel || tacticalChoiceLabel(active.tacticalChoice), "") : "";
    const intent = Array.isArray(active.rewardIntent) ? active.rewardIntent.map((x) => String(x || "").trim()).filter(Boolean) : [];
    const tags = [];
    if (active.subtitle) tags.push({ text: active.subtitle, cls: "is-type" });
    if (active.modifierLabel) tags.push({ text: active.modifierLabel, cls: "" });
    return `<div class="m-stage m-stage-wait"><div class="m-dossier"><div class="m-kicker">Active mission</div><div class="m-title m-dossier-title">${esc(active.title || "Mission")}</div>${active.lore ? `<div class="m-muted">${esc(active.lore)}</div>` : ""}${tags.length ? `<div class="m-tag-row">${tags.map((tag) => `<span class="m-tag ${tag.cls}">${esc(tag.text)}</span>`).join("")}</div>` : ""}${intent.length || hint ? `<div class="m-panel">${intent.length ? `<div class="m-kicker">Reward intent</div><div class="m-intent" style="margin-top:6px;">${intent.map((item) => `<span class="m-chip">${esc(item)}</span>`).join("")}</div>` : ""}${hint ? `<div class="m-fit" style="margin-top:8px;">${esc(hint)}</div>` : ""}</div>` : ""}${planLabel ? `<div class="m-muted"><b>Plan locked:</b> ${esc(planLabel)}</div>` : ""}${rare ? renderRareDropCard(rare) : ""}<div class="m-ready-block"><div id="mClock" class="m-clock">-</div><div id="mClockSub" class="m-clock-sub">-</div><div class="m-bar"><div id="mFill" class="m-bar-fill" style="width:0%"></div></div></div><div class="m-actions"><button id="mResolveBtn" type="button" class="btn m-resolve-btn" data-act="resolve" style="display:none">Resolve</button>${active.__pending ? '<button type="button" class="btn" data-act="back_to_offers">Back</button>' : ""}</div></div></div>`;
  }
  let _guidedFocus = false, _guidedBusy = false, _guidedError = "";

  function firstSignalViewState() {
    const payload = normalizePayload(_state) || {};
    const missionSignal = payload?.firstSignal || payload?.first_signal || {};
    let onboardingSignal = {};
    let storySignal = {};
    try { onboardingSignal = window.Onboarding?.getFirstSignal?.() || {}; } catch (_) {}
    try {
      const inputs = window.StoryDelivery?.gatherInputs?.() || {};
      storySignal = inputs?.firstSignal || inputs?.tutorial?.first_signal || {};
    } catch (_) {}
    const state = textOrEmpty(missionSignal?.state || onboardingSignal?.state || storySignal?.state).toUpperCase();
    const status = textOrEmpty(missionSignal?.status || onboardingSignal?.status || storySignal?.status).toUpperCase();
    return {
      ...storySignal,
      ...onboardingSignal,
      ...missionSignal,
      eligible: missionSignal?.eligible === true || onboardingSignal?.eligible === true || storySignal?.eligible === true,
      faction_selected: missionSignal?.faction_selected === true || onboardingSignal?.faction_selected === true || storySignal?.faction_selected === true,
      state,
      status,
    };
  }

  function guidedLead() {
    const signal = firstSignalViewState();
    const campaign = window.Campaign?.state();
    const camp = campaign?.campaign;
    if (!signal?.eligible) return "";
    if (!signal.state || signal.state === "NOT_STARTED") return "first_signal";
    if (signal.state === "REWARD_RECEIVED") return "gear";
    if (signal.state === "COMPLETED" && !signal.world_discovery && !camp?.markLeft && !camp?.playerDirective && (campaign?.eligible || _guidedFocus)) return "relay";
    return "";
  }

  function renderGuidedLead() {
    const lead = guidedLead();
    if (!lead || lead === "first_signal") return;
    const title = lead === "first_signal" ? "FIRST SIGNAL" : lead === "gear" ? "Rustfang Fangs recovered" : "RELAY-7";
    const action = lead === "first_signal" ? "guided_start" : lead === "gear" ? "guided_gear" : "guided_relay";
    const label = lead === "first_signal" ? "Start First Mission" : lead === "gear" ? "Inspect recovered gear" : "Answer RELAY-7";
    _root.insertAdjacentHTML("afterbegin", `<div class="m-card" id="mGuidedLead" style="outline:2px solid #9fd6ff;outline-offset:2px;margin:8px 0 16px"><details><summary style="padding:12px;cursor:pointer;font-weight:900">${title}</summary><div class="m-actions"><button type="button" class="btn primary" data-act="${action}" ${_guidedBusy ? "disabled" : ""}>${label}</button></div></details>${_guidedError ? `<div role="status" class="m-muted">${esc(_guidedError)}</div>` : ""}</div>`);
  }

  async function openGuided() {
    const current = firstSignalViewState();
    if (window.FirstSignalV2?.available?.() && current.eligible &&
        (current.state === "NOT_STARTED" || current.interceptV2 === true || current.state === "REWARD_RECEIVED")) {
      return window.FirstSignalV2.open();
    }
    _guidedFocus = true;
    _guidedError = "";
    window.Onboarding?.close(false);
    if (!open()) return false;
    await window.Onboarding?.refreshContinuity();
    try { await window.Campaign?.refresh({ strict: true }); } catch (_) {}
    const signal = window.Onboarding?.getFirstSignal();
    _missionsCompactTab = signal?.state === "MISSION_STARTED" ? "active" : "available";
    _missionsCompactTabManual = true;
    await loadState({ force: true, reason: "guided_focus" });
    render();
    const target = document.getElementById("mFirstSignalOffer") || document.getElementById("mGuidedLead");
    target?.scrollIntoView({ block: "nearest" });
    target?.querySelector?.("button")?.focus?.({ preventScroll: true });
    return true;
  }

  async function guidedAction(action) {
    if (_guidedBusy) return;
    _guidedBusy = true;
    _guidedError = "";
    try {
      await window.Onboarding.refreshContinuity();
      const lead = guidedLead();
      if (action === "guided_start" && lead === "first_signal") {
        await doFirstSignalStart();
        _missionsCompactTab = "active";
        _missionsCompactTabManual = true;
      } else if (action === "guided_gear" && lead === "gear") {
        await window.Onboarding.openGuided();
      } else if (action === "guided_relay" && lead === "relay") {
        const live = await window.Campaign.refresh({ strict: true });
        if (!live?.eligible || live.ok === false || live.show === false) throw Error("RELAY-7 could not refresh. Try again.");
        close();
        await window.Campaign.open();
      }
      await window.Onboarding.refreshContinuity();
      window.StoryDelivery?.refreshHub("guided_action");
    } catch (err) { _guidedError = String(err?.message || "Could not refresh. Try again."); }
    finally { _guidedBusy = false; render(); }
  }

  function tacticalAccess(inputs) {
    const payload = normalizePayload(_state);
    const fs = inputs?.firstSignal || inputs?.tutorial?.first_signal || payload?.firstSignal || payload?.first_signal;
    const campaign = inputs?.campaign, camp = campaign?.campaign || {};
    // Unknown state stays quiet; veterans need no fresh-player or device-local markers.
    if (!fs && !(campaign?.ok === true && campaign.eligible === false)) return false;
    if (fs?.eligible && fs.state !== "COMPLETED") return false;
    if (fs?.eligible && fs.state === "COMPLETED" && fs.world_discovery) return fs.world_discovery === "done";
    if (campaign?.eligible && campaign.show !== false && !camp.markLeft) return false;
    if (fs?.eligible && (!campaign || campaign.ok === false)) return false;
    return true;
  }

  function renderTacticalAccess() {
    if (!tacticalAccess(window.StoryDelivery?.gatherInputs())) return;
    _root.insertAdjacentHTML("afterbegin", '<section class="m-card" id="mTacticalAccess" style="margin:8px 0 16px;border-color:#9fd6ff"><div class="m-row"><div><div class="m-title">TACTICAL OPS</div><div class="m-muted">Turn-based squad combat. Choose an operation.</div></div><button type="button" class="btn primary" data-act="open_tactical_ops">OPEN</button></div><div id="mTacticalAccessStatus" role="status" class="m-muted"></div></section>');
    if (_tacticalEntryFocused) document.getElementById("mTacticalAccess").style.outline = "2px solid #9fd6ff";
  }

  async function openTacticalEntry() {
    if (!await window.StoryDelivery.refreshReturn()) return false;
    if (!tacticalAccess(window.StoryDelivery.gatherInputs())) return false;
    _tacticalEntryFocused = true;
    if (!open()) return false;
    await loadState({ force: true, reason: "tactical_access" });
    render();
    const entry = document.getElementById("mTacticalAccess");
    if (!entry) return false;
    entry.style.outline = "2px solid #9fd6ff";
    entry.scrollIntoView({ block: "nearest" });
    entry.querySelector("button")?.focus({ preventScroll: true });
    return true;
  }

  // UI-only bridge. Backend owns Foundation entry and accepted runs.
  async function firstPlayableBridgeEligible() {
    const inputs = window.StoryDelivery?.gatherInputs?.();
    const fs = inputs?.firstSignal || inputs?.tutorial?.first_signal;
    if (!fs || fs.eligible !== true || fs.state !== "COMPLETED" ||
        fs.world_discovery !== "pending" || fs.completion?.completed !== true) return false;
    const apiPost = window.S?.apiPost || window.apiPost || _apiPost;
    if (typeof apiPost !== "function") return false;
    try {
      const response = await apiPost("/webapp/tactical-foundation/state", {});
      if (!response || response.ok !== true) return false;
      const foundation = response.data || response;
      return foundation.completed === false &&
        ["solo-1", "solo-2", "ally-koda", "full-broken-signal"].includes(foundation.foundationStage) &&
        (foundation.activeRunId == null || typeof foundation.activeRunId === "string");
    } catch (_) { return false; }
  }

  let _tacticalOpening = false, _tacticalEntryFocused = false;
  async function openTacticalOps(options = {}) {
    if (_tacticalOpening) return false;
    _tacticalOpening = true;
    try {
      const bridgeApproved = options.firstPlayableBridge === true && await firstPlayableBridgeEligible();
      const hubValidated = options.hubActivity === true && window.StoryDelivery?.validatedHubTacticalEntry?.();
      if (!bridgeApproved &&
          ((!hubValidated && !await window.StoryDelivery.refreshReturn()) || !tacticalAccess(window.StoryDelivery.gatherInputs()))) return false;
      const ensureLoaded = window.ensureTacticalOpsLoaded || window.AHBootLoaders?.ensureTacticalOpsLoaded;
      if (typeof ensureLoaded !== "function") throw Error("Tactical Ops is unavailable. Try again.");
      await ensureLoaded(window.S?.apiPost || window.apiPost, window.Telegram?.WebApp || null, false);
      if (!window.TacticalOps?.open) throw Error("Tactical Ops failed to load. Try again.");
      const opened = await window.TacticalOps.open();
      if (opened === false) return false;
      close();
      try {
        if (window.localStorage.getItem("ah.sd.tacticalDiscovery.v1") === "pending") window.StoryDelivery.consumeTacticalDiscovery();
      } catch (_) {}
      return true;
    } finally { _tacticalOpening = false; }
  }

  function render() {
    if (!_root) return; const payload = normalizePayload(_state); if (!payload || typeof payload !== "object") { renderError("Bad payload", JSON.stringify(_state).slice(0, 900)); return; }
    _syncServerClock(payload); const offers = Array.isArray(payload.offers) ? payload.offers : []; const realActive = getActive(payload); const active = (realActive.status === "NONE" && _pendingValid()) ? _activeFromPending() : realActive; const last = payload.lastResolve || payload.last_resolve || null; blueSignalHuntProgress(payload);
    const completed = _eliteOperationComplete || last?.eliteOperation, tactical = eliteOperationFromActive(active); let flow = "", activePanel = last ? renderLastClarity(last) : renderMissionActivePanel(null, payload), elitePanel = renderEliteMissionsPreview(), ticking = false;
    if (last?.eliteMissionReport && (!active.status || active.status === "NONE")) { flow = "elite"; activePanel = renderMissionActivePanel(null, payload); elitePanel = renderLastClarity(last); }
    if (completed?.tacticalEnabled && completed?.phase === "complete" && completed.operationId !== _eliteOperationDismissedId) { flow = "elite"; elitePanel = renderEliteOperationComplete(completed, last); }
    else if (_eliteBriefingState?.operationKey) { flow = "elite"; elitePanel = renderEliteBriefingShell(_eliteBriefingState); }
    else if (_missionDebriefState?.visible) { flow = "active"; activePanel = renderMissionDebriefGate(_missionDebriefState); }
    else if (tactical) { flow = "elite"; elitePanel = renderEliteTacticalShell(active, tactical); ticking = tactical.phase === "preparing" && active.status === "RUNNING"; if (active.status === "RUNNING") _eliteReadyRefreshOperationId = ""; }
    else if (active.status && active.status !== "NONE") { const panel = renderMissionActivePanel(active, payload); if (active.eliteMission) { flow = "elite"; elitePanel = panel; } else activePanel = panel; ticking = true; }
    const selected = resolveMissionsCompactTab(active, flow); _missionsCompactTab = selected; const row = el("missionsRefresh")?.closest?.(".btn-row") || el("missionsResolve")?.closest?.(".btn-row"); if (row) row.style.display = "none";
    _root.innerHTML = `<div class="m-stage"><div class="m-shell-head"><div class="m-shell-top"><div class="m-title">Missions</div><button type="button" class="btn m-compact-btn m-help-btn" data-act="toggle_help">?</button></div><div class="m-shell-sub">Pick a route. Start - Wait - Resolve.</div>${renderHelpPanel()}</div>${renderMissionsCompactTabs(selected, activePanel, renderMissionAvailablePanel(offers, realActive), elitePanel)}</div>`;
    renderGuidedLead();
    renderTacticalAccess();
    window.ScoutGuide?.refresh();
    if (tactical?.phase === "fighting" && flow === "elite") {
      hydrateEliteCombatStage(active, tactical);
    } else {
      destroyEliteCombatStage("missions_render");
    }
    if (ticking) { paintWaiting(active); startTick(); } else stopTick();
  }

  // =========================
  // Sync after start (poll state until backend confirms active)
  // =========================
  async function _syncAfterStart(maxMs = 6500, intervalMs = 450) {
    const t0 = Date.now();
    while (Date.now() - t0 < maxMs) {
      try {
        const res = await api("/webapp/missions/state", { run_id: rid("m:state") });
        _state = res;

        // debug snapshots
        try {
          window.__AH_MISSIONS_RAW = res;
          window.__AH_MISSIONS_PAYLOAD = normalizePayload(res);
        } catch (_) {}

        const p = normalizePayload(res);
        const a = p ? getActive(p) : { status: "NONE" };
        if (a.status && a.status !== "NONE") {
          _pendingStart = null;
          render();
          return true;
        }
      } catch (_) {}
      await sleep(intervalMs);
    }
    return false;
  }

  // =========================
  // Actions
  // =========================
  async function loadStateBase(options = {}) {
    const { force = false, reason = "auto" } = options || {};
    if (!force && _state && _stateLoadedAt && (Date.now() - _stateLoadedAt) < MISSIONS_STATE_STALE_MS) {
      log("skip missions/state; fresh cache", { reason, ageMs: Math.max(0, Date.now() - _stateLoadedAt) });
      render();
      return _state;
    }
    renderLoading("Loading missions…");
    try {
      const [res] = await Promise.all([
        api("/webapp/missions/state", { run_id: rid("m:state") }),
        loadProgressionV1({ force }),
      ]);
      _state = res;
      _stateLoadedAt = Date.now();

      // debug snapshots
      try {
        window.__AH_MISSIONS_RAW = res;
        window.__AH_MISSIONS_PAYLOAD = normalizePayload(res);
      } catch (_) {}

      const p = normalizePayload(_state);
      const a = p ? getActive(p) : { status: "NONE" };
      if (a.status && a.status !== "NONE") _pendingStart = null;

      render();
      return _state;
    } catch (e) {
      renderError("Missions backend error", String(e?.message || e || ""));
      return null;
    }
  }

  async function loadState(options = {}) {
    const perfT0 = window.__ahPerf?.now?.() || Date.now();
    const out = await loadStateBase(options);
    window.__ahPerf?.log?.("Missions.loadState", perfT0, { ok: !!out });
    return out;
  }

  async function doRefresh() {
    try {
      const refreshPromise = api("/webapp/missions/action", { action: "refresh_offers", run_id: rid("m:refresh") });
      const progressionPromise = loadProgressionV1({ force: true });
      const res = await refreshPromise;
      await progressionPromise.catch(() => null);
      if (res && typeof res === "object") {
        _state = res;
        _stateLoadedAt = Date.now();
        try {
          window.__AH_MISSIONS_RAW = res;
          window.__AH_MISSIONS_PAYLOAD = normalizePayload(res);
        } catch (_) {}
        render();
        if (res.message) {
          try { _tg?.HapticFeedback?.notificationOccurred?.("success"); } catch (_) {}
          try { _tg?.showAlert?.(String(res.message)); } catch (_) {}
        }
        return;
      }
      await loadState({ force: true, reason: "refresh_fallback" });
    } catch (e) {
      const msg = String(e?.data?.message || e?.message || e || "Refresh failed");
      try { _tg?.HapticFeedback?.notificationOccurred?.("error"); } catch (_) {}
      try { _tg?.showAlert?.(msg); } catch (_) {}
    }
  }

  async function doStart(tier, offerId) {
    try {
      const startRes = await api("/webapp/missions/action", {
        action: "start",
        tier,
        offerId,
        id: offerId,
        offer_id: offerId,
        run_id: rid("m:start"),
      });
      
      // optimistic wait immediately (prevents blink)
_optimisticStart(tier, offerId);

// ANALYTICS: rozpoczęcie misji (nie może psuć startu)
try {
  track("mission_started", {
    tier,
    offerId,
    title: String(_pendingStart?.title || tier || "Unknown Mission")
  });
} catch (err) {
  console.warn("[missions] track mission_started failed", err);
}

try { _tg?.HapticFeedback?.impactOccurred?.("light"); } catch (_) {}

      // if backend returned state with active, great — but still poll to confirm
      if (startRes && typeof startRes === "object") {
        _state = startRes;
        _stateLoadedAt = Date.now();
        try {
          window.__AH_MISSIONS_RAW = startRes;
          window.__AH_MISSIONS_PAYLOAD = normalizePayload(startRes);
        } catch (_) {}
        render();
        if (startRes.message) {
          try { _tg?.showAlert?.(String(startRes.message)); } catch (_) {}
        }
      }

      // poll state until backend confirms active (or timeout)
      const ok = await _syncAfterStart();
      if (!ok) {
        log("start: backend did not confirm active within window");
      }
      return;

    } catch (e) {
      const msg = String(e?.message || e || "");
      if (msg.toUpperCase() === "ACTIVE") {
        await loadState({ force: true, reason: "start_active" });
        return;
      }
      _pendingStart = null;
      renderError("Start failed", msg);
    }
  }
  async function doEliteStart(operationKey, tacticalChoice) {
    const key = textOrEmpty(operationKey);
    if (!key) return;
    const plan = normalizeTacticalChoiceKey(tacticalChoice);
    if (_eliteBriefingBusy) return;
    _eliteBriefingBusy = true;
    render();
    try {
      const res = await api("/webapp/missions/action", {
        action: "elite_start",
        operationKey: key,
        operation_key: key,
        tacticalChoice: plan,
        tactical_choice: plan,
        run_id: rid("m:elite:start"),
      });
      _pendingStart = null;
      if (res && typeof res === "object") {
        _state = res;
        _stateLoadedAt = Date.now();
        try {
          window.__AH_MISSIONS_RAW = res;
          window.__AH_MISSIONS_PAYLOAD = normalizePayload(res);
        } catch (_) {}
        await loadProgressionV1({ force: true }).catch(() => null);
        _eliteBriefingState = null;
        _eliteBriefingBusy = false;
        render();
        if (res.message) {
          try { _tg?.HapticFeedback?.impactOccurred?.("light"); } catch (_) {}
          try { _tg?.showAlert?.(String(res.message)); } catch (_) {}
        }
        await _syncAfterStart(3500, 500);
        return;
      }
      _eliteBriefingBusy = false;
      await loadState({ force: true, reason: "elite_start_fallback" });
    } catch (e) {
      const msg = String(e?.data?.message || e?.message || e || "Elite start failed");
      try { _tg?.HapticFeedback?.notificationOccurred?.("error"); } catch (_) {}
      try { _tg?.showAlert?.(msg); } catch (_) {}
      _eliteBriefingBusy = false;
      await loadState({ force: true, reason: "elite_start_error" });
    }
  }


  async function doEliteOperationBegin() {
    if (_eliteTacticalBusy) return;
    _eliteTacticalBusy = true;
    render();
    try {
      const res = await api("/webapp/missions/action", { action: "elite_operation_begin", run_id: rid("m:elite:begin") });
      _state = res;
      _stateLoadedAt = Date.now();
      _eliteTacticalBusy = false;
      render();
    } catch (e) {
      _eliteTacticalBusy = false;
      try { _tg?.showAlert?.(String(e?.data?.message || e?.message || "Operation could not begin.")); } catch (_) {}
      await loadState({ force: true, reason: "elite_operation_begin_error" });
    }
  }

  async function doEliteOperationAction(action, expectedRound) {
    if (_eliteTacticalBusy) return;
    const actionKey = String(action || "").toUpperCase();
    if (!["STRIKE", "GUARD", "EXPLOIT"].includes(actionKey)) return;
    const previousActive = getActive(normalizePayload(_state));
    const previousOperationRaw = eliteOperationFromActive(previousActive);
    const operationId = textOrEmpty(previousOperationRaw?.operationId);
    if (!operationId) return;
    const previousOperation = {
      operationId,
      phase: textOrEmpty(previousOperationRaw?.phase),
      round: Number(previousOperationRaw?.round || expectedRound || 0),
      enemyIntent: textOrEmpty(previousOperationRaw?.enemyIntent),
      enemyStability: Number(previousOperationRaw?.enemyStability ?? 0),
      operationControl: Number(previousOperationRaw?.operationControl ?? 0),
    };
    const requestSeq = ++_eliteTacticalRequestSeq;
    _eliteTacticalBusy = true;
    _eliteTacticalFeedback = { operationId, pendingAction: actionKey, entry: null };
    render();
    const pendingHydration = _eliteStageHydrationPromise;
    try {
      const res = await api("/webapp/missions/action", {
        action: "elite_operation_action",
        tacticalAction: actionKey,
        expectedRound: Number(expectedRound || 0),
        run_id: rid("m:elite:round"),
      });
      if (requestSeq !== _eliteTacticalRequestSeq) return;

      const payload = normalizePayload(res) || res || {};
      const responseOperation =
        res?.eliteOperation ||
        res?.data?.eliteOperation ||
        res?.result?.eliteOperation ||
        payload?.eliteOperation ||
        payload?.lastResolve?.eliteOperation ||
        null;
      const responseOperationId = textOrEmpty(responseOperation?.operationId);
      if (responseOperationId && responseOperationId !== operationId) {
        log("ignored stale Elite operation response", { operationId, responseOperationId });
        _eliteTacticalBusy = false;
        _eliteTacticalFeedback = null;
        await loadState({ force: true, reason: "elite_operation_action_stale" });
        return;
      }

      _state = res;
      _stateLoadedAt = Date.now();
      const canonicalActive = getActive(payload);
      const canonicalOperation = responseOperation || eliteOperationFromActive(canonicalActive);
      const latestRound =
        res?.latestRound ||
        res?.data?.latestRound ||
        res?.result?.latestRound ||
        payload?.latestRound ||
        (Array.isArray(canonicalOperation?.roundLog) ? canonicalOperation.roundLog[canonicalOperation.roundLog.length - 1] : null);
      const completed = canonicalOperation?.phase === "complete";
      let stageReady = false;

      if (completed) {
        stageReady = await settleEliteVisual(pendingHydration, 1300);
        if (stageReady && requestSeq === _eliteTacticalRequestSeq) {
          try {
            window.EliteCombatStage?.sync?.(eliteCombatStageConfig(previousActive, canonicalOperation));
          } catch (error) {
            log("elite completion sync failed", error?.message || error);
            stageReady = false;
          }
        }
      } else {
        _eliteTacticalFeedback = { operationId, pendingAction: actionKey, entry: latestRound || null };
        render();
        stageReady = await settleEliteVisual(_eliteStageHydrationPromise, 1300);
      }

      if (stageReady && latestRound && requestSeq === _eliteTacticalRequestSeq) {
        try {
          const previousEnemyStability = Number(latestRound?.stabilityBefore ?? previousOperation.enemyStability);
          const enemyStability = Number(latestRound?.stabilityAfter ?? canonicalOperation?.enemyStability ?? previousEnemyStability);
          const previousOperationControl = Number(latestRound?.controlBefore ?? previousOperation.operationControl);
          const operationControl = Number(latestRound?.controlAfter ?? canonicalOperation?.operationControl ?? previousOperationControl);
          const animation = window.EliteCombatStage?.playRound?.({
            operationId,
            round: Number(latestRound?.round || previousOperation.round || expectedRound || 1),
            nextRound: Number(canonicalOperation?.round || latestRound?.round || 1),
            action: actionKey,
            enemyIntent: textOrEmpty(latestRound?.enemyIntent) || previousOperation.enemyIntent,
            nextEnemyIntent: textOrEmpty(canonicalOperation?.enemyIntent) || "SIGNAL_SHIFT",
            correct: !!latestRound?.correct,
            previousEnemyStability,
            enemyStability,
            previousOperationControl,
            operationControl,
            stabilityDelta: enemyStability - previousEnemyStability,
            controlDelta: operationControl - previousOperationControl,
            critical: !!latestRound?.critical,
            dodged: !!latestRound?.dodged,
            resultText: textOrEmpty(latestRound?.resultText || latestRound?.result_text || res?.tacticalResultText),
            completed,
            operationResult: textOrEmpty(canonicalOperation?.result),
          });
          await settleEliteVisual(Promise.resolve(animation), 1700);
        } catch (error) {
          log("elite round animation failed; canonical state retained", error?.message || error);
        }
      }

      if (requestSeq !== _eliteTacticalRequestSeq) return;
      if (completed) _eliteOperationComplete = canonicalOperation;
      if (_eliteTacticalFeedback?.operationId === operationId) _eliteTacticalFeedback = null;
      _eliteTacticalBusy = false;
      render();
    } catch (e) {
      if (requestSeq !== _eliteTacticalRequestSeq) return;
      _eliteTacticalBusy = false;
      _eliteTacticalFeedback = null;
      try { _tg?.showAlert?.(String(e?.data?.message || e?.message || "Tactical action was rejected.")); } catch (_) {}
      try {
        await loadState({ force: true, reason: "elite_operation_action_error" });
      } catch (_) {
        render();
      }
    }
  }
  async function doEliteOperationDismiss(operationId) {
    const id = textOrEmpty(operationId || (_eliteOperationComplete || {}).operationId);
    if (!id || _eliteDismissBusy) return;
    _eliteDismissBusy = true;
    render();
    try {
      const res = await api("/webapp/missions/action", {
        action: "elite_operation_acknowledge",
        operationId: id,
        operation_id: id,
        run_id: rid("m:elite:ack"),
      });
      _eliteOperationDismissedId = id;
      _eliteOperationComplete = null;
      _eliteTacticalFeedback = null;
      _state = res;
      _stateLoadedAt = Date.now();
      stopTick();
    } catch (e) {
      try { _tg?.showAlert?.(String(e?.data?.message || e?.message || "Debrief could not be dismissed.")); } catch (_) {}
      await loadState({ force: true, reason: "elite_operation_acknowledge_error" });
    } finally {
      _eliteDismissBusy = false;
      render();
    }
  }
  let resolveInFlight = false;
  async function doResolve() {
    if (resolveInFlight) return;
    resolveInFlight = true;
    try {
      const res = await api("/webapp/missions/action", { action: "resolve", run_id: rid("m:resolve") });
      
      // ANALYTICS: ukończenie misji
      track("mission_resolved", {
        success: true,
        title: _state?.active_mission?.title || _pendingStart?.title || "Mission"
      });
      
      const resolvedPayload = normalizePayload(res) || res;
      const resolvedLast = resolvedPayload?.lastResolve || resolvedPayload?.last_resolve;
      const resolvedTone = normalizeOutcomeTone(normalizeOutcomeTier(resolvedLast));
      try { _tg?.HapticFeedback?.notificationOccurred?.(resolvedTone === "failed" ? "error" : resolvedTone === "partial" ? "warning" : "success"); } catch (_) {}
      const progressToast = buildMissionResolveToast(res);
      if (progressToast && Array.isArray(progressToast.lines) && progressToast.lines.length) {
        showMissionProgressToast(progressToast, progressToast.lines.join(" - "));
      }
      _pendingStart = null;
      if (res && typeof res === "object") {
        const payload = normalizePayload(res) || res;
        if (res.eliteMissionReport || payload?.lastResolve?.eliteMissionReport) {
          _state = res;
          _stateLoadedAt = Date.now();
          try {
            window.__AH_MISSIONS_RAW = res;
            window.__AH_MISSIONS_PAYLOAD = normalizePayload(res);
          } catch (_) {}
          await loadProgressionV1({ force: true }).catch(() => null);
          render();
          return;
        }
        const showResultCard = (encounter) => {
          _state = res;
          _stateLoadedAt = Date.now();
          _missionDebriefState = buildMissionDebriefModel(res);
          if (_missionDebriefState && encounter && !encounter.unavailable) _missionDebriefState.encounter = encounter;
          try {
            window.__AH_MISSIONS_RAW = res;
            window.__AH_MISSIONS_PAYLOAD = normalizePayload(res);
          } catch (_) {}
          render();
          try {
            window.dispatchEvent(new CustomEvent("ah:session-state-changed", { detail: { source: "mission_resolved" } }));
          } catch (_) {}
        };
        await triggerMissionDuelPlayback(res, showResultCard);
        return;
      }
      await loadState({ force: true, reason: "resolve_fallback" });
    } catch (e) {
      renderError("Resolve failed", String(e?.message || e || ""));
    } finally {
      resolveInFlight = false;
    }
  }

  async function doFirstSignalStart() {
    if (window.FirstSignalV2?.available?.()) return window.FirstSignalV2.open();
    const res = await api("/webapp/missions/action", { action: "first_signal_start", run_id: rid("m:first-signal:start") });
    await loadState({ force: true, reason: "first_signal_start" });
    return res;
  }

  async function doFirstSignalResolve() {
    const res = await api("/webapp/missions/action", { action: "resolve", run_id: rid("m:first-signal:resolve") });
    await loadState({ force: true, reason: "first_signal_resolve" });
    return res;
  }

  async function loadFirstSignalState() {
    const res = await api("/webapp/missions/state", { run_id: rid("m:first-signal:state") });
    _state = res;
    _stateLoadedAt = Date.now();
    return res;
  }

  async function doClaimBlueSignalFrame() {
    try {
      const res = await api("/webapp/blue-signal-hunt/claim", { run_id: rid("m:blue-signal-claim") });
      const progress = (res && (res.progress || res.blueSignalHunt || res.blue_signal_hunt)) || null;
      _state = { ...(_state || {}) };
      if (progress && typeof progress === "object") {
        _state.blueSignalHunt = progress;
      }
      _stateLoadedAt = Date.now();
      try { _tg?.HapticFeedback?.notificationOccurred?.("success"); } catch (_) {}
      render();
    } catch (e) {
      const progress = e?.data?.progress;
      if (progress && typeof progress === "object") {
        _state = { ...(_state || {}), blueSignalHunt: progress };
        _stateLoadedAt = Date.now();
        render();
        return;
      }
      renderError("Claim failed", String(e?.message || e || ""));
    }
  }

  function openFrames() {
    if (!window.Frames?.open) return;
    close();
    setTimeout(() => {
      try { window.Frames.open(); } catch (_) {}
    }, 30);
  }

  // =========================
  // Public API
  // =========================
  function openElite() {
    _missionsCompactTab = "elite";
    _missionsCompactTabManual = true;
    open();
  }

  function init({ apiPost, tg, dbg } = {}) {
    _apiPost = apiPost || _apiPost;
    _tg = tg || _tg;
    _dbg = !!dbg;
    ensureStyles();
    ensureModal();
    log("init ok");
  }

  window.Missions = {
    nextMoveObjective: raw => {
      if (!raw) return null;
      const active = getActive(normalizePayload(raw));
      if (!active || !["READY", "RUNNING"].includes(active.status)) return null;
      return {
        key: "mission:" + String(active.__raw?.id || active.readyAt || active.title) + ":" + active.status,
        title: active.title || "Active mission",
        action: active.status === "READY" ? "Return to your mission" : "Check your active mission",
        reason: active.status === "READY" ? "Your mission is ready for its next action." : "Your current mission is still underway."
      };
    },
    tacticalAccess,
    openTacticalEntry,
    openTacticalOps,
    openFirstPlayableBridge: () => openTacticalOps({ firstPlayableBridge: true }),
    openGuided,
    refreshGuided: () => { if (_modal?.classList.contains("is-open")) render(); },
    renderScoutVoice: line => { if (window.ScoutComms?.render) return window.ScoutComms.render(line); ensureStyles(); return renderMissionDebriefVoice("scout", line, ""); },
    init,
    open,
    openElite,
    close,
    reload: loadState,
    triggerMissionDuelPlayback,
    firstSignalStart: doFirstSignalStart,
    firstSignalResolve: doFirstSignalResolve,
    firstSignalState: loadFirstSignalState,
  };
})();
