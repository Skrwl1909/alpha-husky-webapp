// js/stats.js — Stats modal (WebApp)
// Layout polish version: cleaner hero panel, stat cards, gear summary, active sets
// Source of truth stays on backend: /webapp/stats/state + /webapp/mystats/state
(function () {
  const Stats = {};
  let _apiPost = null, _tg = null, _dbg = false;
  let _loading = false;
  let _mobileSyncLoading = false;
  let _mobileSyncPanel = { state: "idle", code: "", expiryNote: "", message: "" };
  let _inited = false;
  let _loadSeq = 0;
  let _hubGoalSeq = 0;
  let _lastStats = null;
  let _hubStatsSession;
  let _hubStats = null;
  let _lastMystats = null;
  let _progressionExtras = {
    badgeCount: 0,
    fortress: null,
  };

  // Fallback only when progression_v1 is absent; backend progression_v1 is source of truth when present.
  const SIGNAL_THRESHOLDS = [
    { value: 500, label: "First Signal Break" },
    { value: 1000, label: "Rustfang Frequency" },
    { value: 1600, label: "Red Static Trail" },
    { value: 2500, label: "Iron Signal" },
    { value: 3500, label: "Relay-Broken Signal" },
    { value: 4700, label: "Archive Signal" },
    { value: 6200, label: "Chain Noise Resistance" },
    { value: 8000, label: "False Alpha Breaker" },
  ];

  function qs(id){ return document.getElementById(id); }

  function esc(s){
    return String(s ?? "").replace(/[&<>"']/g, m => ({
      "&":"&amp;",
      "<":"&lt;",
      ">":"&gt;",
      '"':"&quot;",
      "'":"&#39;"
    }[m]));
  }

  function n(v, d = 0){
    const x = Number(v);
    return Number.isFinite(x) ? x : d;
  }

  function clampPct(v){
    return Math.max(0, Math.min(100, n(v, 0)));
  }

  function asArray(v){
    return Array.isArray(v) ? v : [];
  }

  function toText(v, fallback = ""){
    return String(v ?? fallback).trim();
  }

  function getOkPayload(res){
    if (!res || typeof res !== "object") return null;
    if (res.ok === true && res.data && typeof res.data === "object") return res.data;
    if (res.data && typeof res.data === "object") return res.data;
    return res.ok === false ? null : res;
  }

  function normalizeBadgeCount(res){
    const payload = getOkPayload(res);
    if (!payload || typeof payload !== "object") return 0;
    if (Number.isFinite(Number(payload.total))) return Math.max(0, Number(payload.total));
    const list = asArray(payload.badges);
    return list.reduce((acc, badge) => acc + (badge?.owned === false ? 0 : 1), 0);
  }

  function normalizeFortressState(res){
    const st = getOkPayload(res);
    if (!st || typeof st !== "object") return null;

    const currentFloor = Math.max(1, n(st.currentFloor, 1));
    const bestFloor = Math.max(0, n(st.highestClearedFloor ?? st.bestFloor, 0));
    const maxFloor = Math.max(0, n(st.maxFloor, 30));
    const sector = Math.max(1, n(st.sector, currentFloor > 20 ? 3 : currentFloor > 10 ? 2 : 1));
    const sectorFloor = Math.max(1, n(st.sectorFloor, ((currentFloor - 1) % 10) + 1));
    const boss = (st.boss && typeof st.boss === "object") ? st.boss : {};
    const bossName = toText(
      boss.name || st.nextEncounterName || st.bossName || st.nextName || st.nextId || "Unknown"
    );
    const bossPower = Math.max(0, n(boss.power ?? boss.danger, 0));
    const bossDanger = Math.max(0, n(boss.danger ?? boss.power, 0));
    const cooldownLeftSec = Math.max(0, n(st.cooldownLeftSec ?? st.cooldownSec ?? st.cooldownSeconds ?? st.cooldown, 0));
    return {
      ready: !!(st.ready ?? st.canFight ?? st.canStart ?? cooldownLeftSec <= 0),
      cooldownLeftSec,
      currentFloor,
      bestFloor,
      maxFloor,
      sector,
      sectorFloor,
      bossName,
      bossPower,
      bossDanger,
      bossFloorNumber: Math.max(1, n(boss.floorNumber ?? currentFloor, currentFloor)),
      rewardPreview: st.rewardPreview && typeof st.rewardPreview === "object" ? st.rewardPreview : null,
    };
  }

  function normalizeBackendThresholds(raw){
    const list = asArray(raw);
    const out = [];
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const value = Math.max(0, n(item.value, 0));
      const label = toText(item.label, "");
      if (value > 0 && label) out.push({ value, label });
    }
    return out.length ? out : null;
  }

  function resolveSignalThresholds(raw){
    if (!raw || typeof raw !== "object") return SIGNAL_THRESHOLDS;
    const fromBackend = normalizeBackendThresholds(raw.thresholds);
    return fromBackend || SIGNAL_THRESHOLDS;
  }

  function getNextThreshold(signalPower, thresholds){
    const items = Array.isArray(thresholds) && thresholds.length ? thresholds : SIGNAL_THRESHOLDS;
    for (const item of items) {
      if (signalPower < item.value) return item;
    }
    return items[items.length - 1];
  }

  function summarizeRewardPreview(rewardPreview){
    if (!rewardPreview || typeof rewardPreview !== "object") return "No reward preview exposed yet.";
    const parts = [];
    const addItems = (items) => {
      for (const item of asArray(items)) {
        const text = toText(item);
        if (!text || parts.includes(text)) continue;
        parts.push(text);
        if (parts.length >= 4) break;
      }
    };

    addItems(rewardPreview.summary);
    addItems(rewardPreview.firstClear);
    addItems(rewardPreview.possibleDrops);
    addItems(rewardPreview.milestone);
    addItems(rewardPreview.replay);

    return parts.length ? parts.join(" / ") : "Reward preview ready in MoonLab.";
  }

  function normalizeMoonlabWallFromFortress(fortress){
    if (!fortress || typeof fortress !== "object") return { available: false };
    return {
      available: true,
      currentFloor: Math.max(0, n(fortress.currentFloor, 0)),
      bestFloor: Math.max(0, n(fortress.bestFloor, 0)),
      highestClearedFloor: Math.max(0, n(fortress.highestClearedFloor ?? fortress.bestFloor, 0)),
      maxFloor: Math.max(0, n(fortress.maxFloor, 30)),
      sector: Math.max(0, n(fortress.sector, 0)),
      sectorFloor: Math.max(0, n(fortress.sectorFloor, 0)),
      bossName: toText(fortress.bossName, ""),
      bossPower: Math.max(0, n(fortress.bossPower, 0)),
      bossDanger: Math.max(0, n(fortress.bossDanger, 0)),
      cooldownLeftSec: Math.max(0, n(fortress.cooldownLeftSec, 0)),
      ready: !!fortress.ready,
    };
  }

  function getMoonlabBossPressure(wall){
    if (!wall || !wall.available) return 0;
    return Math.max(0, n(wall.bossPower, 0), n(wall.bossDanger, 0));
  }

  function formatMoonlabStatus(wall, signalPower){
    if (!wall || !wall.available) return "Syncing";
    if (Math.max(0, n(wall.cooldownLeftSec, 0)) > 0) return "Cooling Down";
    if (getMoonlabBossPressure(wall) > Math.max(0, n(signalPower, 0))) return "Boss Overpowers Signal";
    if (wall.ready) return "Ready";
    return "Chamber Active";
  }

  function normalizeBossWallPreview(raw){
    if (!raw || typeof raw !== "object") return null;
    const boss = (raw.currentBoss && typeof raw.currentBoss === "object") ? raw.currentBoss : {};
    return {
      available: !!raw.available,
      previewOnly: raw.previewOnly !== false,
      isPreview: raw.isPreview !== false,
      source: toText(raw.source, "fortress_state"),
      buildingId: toText(raw.buildingId, "moonlab_fortress"),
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
        key: toText(boss.key, ""),
        power: Math.max(0, n(boss.power, 0)),
        danger: Math.max(0, n(boss.danger, 0)),
        requiredSignalPower: Math.max(0, n(boss.requiredSignalPower, 0)),
        playerSignalPower: Math.max(0, n(boss.playerSignalPower, 0)),
        missingPower: Math.max(0, n(boss.missingPower, 0)),
        status: toText(boss.status, ""),
        rewardPreview: toText(boss.rewardPreview, ""),
        recommendedAction: toText(boss.recommendedAction, ""),
        notReadyCopy: toText(boss.notReadyCopy, ""),
        readyCopy: toText(boss.readyCopy, ""),
        bossPrep: Math.max(0, n(boss.bossPrep ?? boss.bossPrepProgress, 0)),
        bossPrepMax: Math.max(1, n(boss.bossPrepMax, 3)),
        readinessState: toText(boss.readinessState, "Untracked"),
        readinessLevel: Math.max(0, n(boss.readinessLevel, 0)),
        intel: Math.max(0, n(boss.intel, 0)),
        gateProgress: Math.max(0, n(boss.gateProgress, 0)),
        readinessMicrocopy: toText(boss.readinessMicrocopy, ""),
        isMiniMilestone: !!boss.isMiniMilestone,
        isMilestoneBoss: !!boss.isMilestoneBoss,
        role: toText(boss.role, "MoonLab Boss Wall"),
      },
    };
  }

  function formatBossWallStatusChip(preview){
    if (!preview || !preview.available) return "SYNCING";
    const status = toText(preview.currentBoss?.status, "");
    if (status === "cooldown") return "COOLING DOWN";
    if (status === "ready_preview") return "READY TO INSPECT";
    if (status === "not_ready") return "NOT READY";
    return toText(preview.statusText, "Syncing").toUpperCase();
  }

  function wallFromBossWallPreview(preview){
    if (!preview || !preview.available) return { available: false };
    const boss = preview.currentBoss || {};
    return {
      available: true,
      currentFloor: preview.currentFloor,
      highestClearedFloor: preview.highestClearedFloor,
      maxFloor: preview.maxFloor,
      sector: preview.sector,
      sectorFloor: preview.sectorFloor,
      bossName: toText(boss.name, "Unknown"),
      bossId: toText(boss.bossId || boss.key, ""),
      bossPrep: Math.max(0, n(boss.bossPrep ?? boss.bossPrepProgress, 0)),
      bossPrepMax: Math.max(1, n(boss.bossPrepMax, 3)),
      readinessState: toText(boss.readinessState, "Untracked"),
      readinessLevel: Math.max(0, n(boss.readinessLevel, 0)),
      intel: Math.max(0, n(boss.intel, 0)),
      gateProgress: Math.max(0, n(boss.gateProgress, 0)),
      readinessMicrocopy: toText(boss.readinessMicrocopy, ""),
      bossPower: Math.max(0, n(boss.power, 0)),
      bossDanger: Math.max(0, n(boss.danger, 0)),
      cooldownLeftSec: Math.max(0, n(preview.cooldownLeftSec, 0)),
      ready: !!preview.ready,
    };
  }

  function getMoonlabWallContext(stats, extras, goal){
    const progression = normalizeProgressionV1(stats?.progression_v1);
    if (progression) {
      const bossPreview = progression.bossWallPreview;
      if (bossPreview && bossPreview.available) {
        const boss = bossPreview.currentBoss || {};
        const alphaGoal = progression.nextAlphaGoal;
        return {
          bossWallPreview: bossPreview,
          wall: wallFromBossWallPreview(bossPreview),
          wallSummary: alphaGoal?.moonlabWallSummary,
          signalPower: Math.max(0, n(boss.playerSignalPower, progression.signalPower)),
          missingPower: Math.max(0, n(boss.missingPower, 0)),
          requiredSignalPower: Math.max(0, n(boss.requiredSignalPower, 0)),
          nextUnlockLabel: toText(alphaGoal?.nextUnlockLabel, progression.nextUnlockLabel),
          recommendedAction: toText(
            boss.recommendedAction,
            alphaGoal?.recommendedAction,
            progression.recommendedAction
          ),
          isPreview: bossPreview.isPreview === true,
        };
      }

      const alphaGoal = progression.nextAlphaGoal;
      if (alphaGoal && typeof alphaGoal === "object") {
        return {
          wall: progression.moonlabWall,
          wallSummary: alphaGoal.moonlabWallSummary,
          signalPower: Math.max(0, n(alphaGoal.signalPower, progression.signalPower)),
          missingPower: Math.max(0, n(alphaGoal.missingPower, progression.missingPower)),
          nextUnlockLabel: toText(alphaGoal.nextUnlockLabel, progression.nextUnlockLabel),
          recommendedAction: toText(alphaGoal.recommendedAction, progression.recommendedAction),
          isPreview: alphaGoal.isPreview === true,
        };
      }
      return {
        wall: progression.moonlabWall,
        signalPower: progression.signalPower,
        missingPower: progression.missingPower,
        nextUnlockLabel: progression.nextUnlockLabel,
        recommendedAction: progression.recommendedAction,
      };
    }

    const wall = goal?.fortress ? normalizeMoonlabWallFromFortress(goal.fortress) : { available: false };
    const nextThreshold = goal?.nextThreshold;
    return {
      wall,
      signalPower: Math.max(0, n(goal?.signalPower, 0)),
      missingPower: Math.max(0, n(goal?.missingPower, 0)),
      nextUnlockLabel: toText(
        typeof nextThreshold === "object" ? nextThreshold?.label : "",
        ""
      ),
      recommendedAction: toText(goal?.bestMove, "Complete missions to stabilize your signal."),
    };
  }

  function resolveHubBestMove(ctx){
    const wall = ctx?.wall || { available: false };
    const signalPower = Math.max(0, n(ctx?.signalPower, 0));
    const fallback = toText(
      ctx?.recommendedAction,
      "Complete missions to stabilize your signal."
    );

    if (!wall.available) return fallback;
    if (Math.max(0, n(wall.cooldownLeftSec, 0)) > 0) return fallback;
    if (getMoonlabBossPressure(wall) > signalPower) return fallback;
    if (wall.ready) return "Enter MoonLab and break the wall.";
    return fallback;
  }

  function resolveStatsMoonlabRecommended(ctx){
    const wall = ctx?.wall || { available: false };
    const signalPower = Math.max(0, n(ctx?.signalPower, 0));
    const fallback = toText(
      ctx?.recommendedAction,
      "Complete missions to stabilize your signal."
    );

    if (!wall.available) {
      return "Progression data is not available yet.";
    }
    if (Math.max(0, n(wall.cooldownLeftSec, 0)) > 0) return fallback;
    if (getMoonlabBossPressure(wall) > signalPower) {
      return "Build signal power before your next MoonLab run.";
    }
    if (wall.ready) return "Enter MoonLab and clear the wall.";
    return fallback;
  }

  function normalizeProgressionV1(raw){
    if (!raw || typeof raw !== "object") return null;

    const breakdown = (raw.breakdown && typeof raw.breakdown === "object") ? raw.breakdown : {};
    const thresholds = resolveSignalThresholds(raw);
    const signalPower = Math.max(0, n(raw.signalPower ?? breakdown.total, 0));
    const fallbackThreshold = getNextThreshold(signalPower, thresholds);
    const wall = (raw.moonlabWall && typeof raw.moonlabWall === "object") ? raw.moonlabWall : {};
    const nextThreshold = Math.max(0, n(raw.nextThreshold, fallbackThreshold.value));
    const missingPower = Math.max(0, n(raw.missingPower, Math.max(0, nextThreshold - signalPower)));
    const nextAlphaGoalRaw = (raw.nextAlphaGoal && typeof raw.nextAlphaGoal === "object") ? raw.nextAlphaGoal : null;
    const eliteHintsRaw = (raw.elitePreviewHints && typeof raw.elitePreviewHints === "object") ? raw.elitePreviewHints : null;
    const wallSummaryRaw = nextAlphaGoalRaw?.moonlabWallSummary;
    const wallSummary = (wallSummaryRaw && typeof wallSummaryRaw === "object") ? {
      available: !!wallSummaryRaw.available,
      bossName: toText(wallSummaryRaw.bossName, ""),
      bossPower: Math.max(0, n(wallSummaryRaw.bossPower, 0)),
      missingPower: Math.max(0, n(wallSummaryRaw.missingPower, 0)),
      status: toText(wallSummaryRaw.status, "Syncing"),
    } : null;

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
        currentFloor: Math.max(0, n(wall.currentFloor, 0)),
        bestFloor: Math.max(0, n(wall.bestFloor, 0)),
        highestClearedFloor: Math.max(0, n(wall.highestClearedFloor, 0)),
        maxFloor: Math.max(0, n(wall.maxFloor, 0)),
        sector: Math.max(0, n(wall.sector, 0)),
        sectorFloor: Math.max(0, n(wall.sectorFloor, 0)),
        bossName: toText(wall.bossName, ""),
        bossPower: Math.max(0, n(wall.bossPower, 0)),
        bossDanger: Math.max(0, n(wall.bossDanger, 0)),
        cooldownLeftSec: Math.max(0, n(wall.cooldownLeftSec, 0)),
        ready: !!wall.ready,
      },
      nextAlphaGoal: nextAlphaGoalRaw ? {
        state: toText(nextAlphaGoalRaw.state, "next_threshold"),
        message: toText(nextAlphaGoalRaw.message, ""),
        headline: toText(nextAlphaGoalRaw.headline, ""),
        signalPower: Math.max(0, n(nextAlphaGoalRaw.signalPower, signalPower)),
        nextThreshold: Math.max(0, n(nextAlphaGoalRaw.nextThreshold, nextThreshold)),
        missingPower: Math.max(0, n(nextAlphaGoalRaw.missingPower, missingPower)),
        nextUnlockLabel: toText(nextAlphaGoalRaw.nextUnlockLabel, toText(raw.nextUnlockLabel, fallbackThreshold.label)),
        recommendedAction: toText(nextAlphaGoalRaw.recommendedAction, toText(raw.recommendedAction, "Complete missions to stabilize your signal.")),
        preparedAttemptActive: !!nextAlphaGoalRaw.preparedAttemptActive,
        preparedAttemptHint: toText(nextAlphaGoalRaw.preparedAttemptHint, ""),
        claimableMilestone: (nextAlphaGoalRaw.claimableMilestone && typeof nextAlphaGoalRaw.claimableMilestone === "object") ? nextAlphaGoalRaw.claimableMilestone : null,
        nextBoss: (nextAlphaGoalRaw.nextBoss && typeof nextAlphaGoalRaw.nextBoss === "object") ? {
          name: toText(nextAlphaGoalRaw.nextBoss.name, ""),
          milestoneName: toText(nextAlphaGoalRaw.nextBoss.milestoneName, ""),
        } : null,
        blockerBossId: toText(nextAlphaGoalRaw.blockerBossId, ""),
        blockerDisplayName: toText(nextAlphaGoalRaw.blockerDisplayName, ""),
        bossPrep: Math.max(0, n(nextAlphaGoalRaw.bossPrep, 0)),
        bossPrepMax: Math.max(1, n(nextAlphaGoalRaw.bossPrepMax, 3)),
        readiness: toText(nextAlphaGoalRaw.readiness, "Untracked"),
        readinessLevel: Math.max(0, n(nextAlphaGoalRaw.readinessLevel, 0)),
        intel: Math.max(0, n(nextAlphaGoalRaw.intel, 0)),
        gateProgress: Math.max(0, n(nextAlphaGoalRaw.gateProgress, 0)),
        suggestedElitePlan: (nextAlphaGoalRaw.suggestedElitePlan && typeof nextAlphaGoalRaw.suggestedElitePlan === "object") ? {
          key: toText(nextAlphaGoalRaw.suggestedElitePlan.key, "standard_plan"),
          label: toText(nextAlphaGoalRaw.suggestedElitePlan.label, "Standard Plan"),
        } : null,
        nextAction: toText(nextAlphaGoalRaw.nextAction, ""),
        moonlabWallSummary: wallSummary || { available: false, bossName: "", bossPower: 0, missingPower: 0, status: "Syncing" },
        isPreview: nextAlphaGoalRaw.isPreview !== false,
      } : null,
      elitePreviewHints: eliteHintsRaw ? {
        previewOnly: eliteHintsRaw.previewOnly !== false,
        eliteUnlockThreshold: Math.max(0, n(eliteHintsRaw.eliteUnlockThreshold, 0)),
        eliteUnlockLabel: toText(eliteHintsRaw.eliteUnlockLabel, ""),
        eliteLockedLabel: toText(eliteHintsRaw.eliteLockedLabel, "Locked Preview"),
        eliteReadyLabel: toText(eliteHintsRaw.eliteReadyLabel, "Read-only Preview"),
        safetyCopy: toText(eliteHintsRaw.safetyCopy, "Preview only — standard routes below still handle rewards."),
        source: toText(eliteHintsRaw.source, "progression_v1"),
      } : null,
      bossWallPreview: normalizeBossWallPreview(raw.bossWallPreview),
      eliteOperationsPreview: (raw.eliteOperationsPreview && typeof raw.eliteOperationsPreview === "object") ? {
        status: toText(raw.eliteOperationsPreview.status, "locked"),
        tier: toText(raw.eliteOperationsPreview.tier, "Tier I"),
        headline: toText(raw.eliteOperationsPreview.headline, ""),
        summary: toText(raw.eliteOperationsPreview.summary, ""),
        requiredSignalPower: Math.max(0, n(raw.eliteOperationsPreview.requiredSignalPower, 0)),
        missingSignalPower: Math.max(0, n(raw.eliteOperationsPreview.missingSignalPower, 0)),
        missingLevel: Math.max(0, n(raw.eliteOperationsPreview.missingLevel, 0)),
        isReady: !!raw.eliteOperationsPreview.isReady,
      } : null,
      signalMilestones: normalizeSignalMilestones(raw.signalMilestones, signalPower),
    };
  }

  function isEliteMissionsNextUnlock(stats){
    const progression = normalizeProgressionV1(stats?.progression_v1);
    if (!progression) return false;
    const alphaGoal = progression.nextAlphaGoal;
    const unlockLabel = toText(alphaGoal?.nextUnlockLabel, progression.nextUnlockLabel).toLowerCase();
    if (unlockLabel.includes("elite missions")) return true;
    const eliteThreshold = Math.max(0, n(progression.elitePreviewHints?.eliteUnlockThreshold, 0));
    const nextThreshold = Math.max(0, n(alphaGoal?.nextThreshold, progression.nextThreshold));
    return eliteThreshold > 0 && nextThreshold === eliteThreshold;
  }

  function renderEliteMissionsBridge(stats){
    if (!isEliteMissionsNextUnlock(stats)) return "";
    const progression = normalizeProgressionV1(stats?.progression_v1);
    const eliteOps = progression?.eliteOperationsPreview;
    const summary = toText(
      eliteOps?.summary,
      "Elite Operations Tier I are visible in Missions."
    );
    return `
      <div class="ahg-move" style="margin-top:8px;">
        <b>Elite Path:</b> ${esc(summary)} Open <b>Missions</b> for Elite Operations detail.
      </div>
    `;
  }

  function normalizeSignalMilestones(raw, signalPower){
    const sp = Math.max(0, n(signalPower, 0));
    if (!raw || typeof raw !== "object") {
      return { currentSignalPower: sp, nextClaimable: null, claimableCount: 0, milestones: [] };
    }
    const milestones = asArray(raw.milestones).map((item) => {
      if (!item || typeof item !== "object") return null;
      return {
        id: toText(item.id, ""),
        threshold: Math.max(0, n(item.threshold, 0)),
        name: toText(item.name, ""),
        shortLabel: toText(item.shortLabel, item.name),
        description: toText(item.description, ""),
        status: toText(item.status, "locked"),
        missingPower: Math.max(0, n(item.missingPower, 0)),
        iconUrl: toText(item.iconUrl || item.assetUrls?.icon, ""),
        frameUrl: toText(item.frameUrl || item.assetUrls?.frame, ""),
        assetUrls: (item.assetUrls && typeof item.assetUrls === "object") ? item.assetUrls : {},
        rewardsPreview: asArray(item.rewardsPreview),
        claimedAt: item.claimedAt ?? null,
        isPreviewOnly: !!item.isPreviewOnly,
        eligibilityNote: toText(item.eligibilityNote, ""),
      };
    }).filter(Boolean);
    return {
      currentSignalPower: Math.max(0, n(raw.currentSignalPower, sp)),
      nextClaimable: raw.nextClaimable && typeof raw.nextClaimable === "object" ? raw.nextClaimable : null,
      claimableCount: Math.max(0, n(raw.claimableCount, 0)),
      milestones,
    };
  }

  function formatMilestoneRewardsPreview(rewardsPreview){
    const labels = asArray(rewardsPreview).map((item) => {
      if (!item || typeof item !== "object") return "";
      return toText(item.label, "");
    }).filter(Boolean);
    return labels.length ? labels.join(", ") : "Rewards syncing…";
  }

  function safeMilestoneAssetUrl(value){
    const url = toText(value, "");
    return /^https:\/\/res\.cloudinary\.com\/dnjwvxinh\//.test(url) ? url : "";
  }

  function rewardPreviewUrl(milestone, type){
    const direct = type === "icon" ? milestone?.iconUrl : milestone?.frameUrl;
    const safeDirect = safeMilestoneAssetUrl(direct);
    if (safeDirect) return safeDirect;
    const item = asArray(milestone?.rewardsPreview).find((entry) => entry && entry.type === type);
    return safeMilestoneAssetUrl(item?.url);
  }

  function renderMilestoneIcon(milestone){
    const url = rewardPreviewUrl(milestone, "icon");
    if (!url) return "";
    const label = toText(milestone?.shortLabel || milestone?.name, "Signal Milestone");
    return `<img class="ahs-ms-icon" src="${esc(url)}" alt="${esc(label)}" loading="lazy" onerror="this.style.display='none'">`;
  }

  function renderMilestoneFramePreview(milestone){
    const url = rewardPreviewUrl(milestone, "frame");
    if (!url) return "";
    const label = toText(milestone?.shortLabel || milestone?.name, "Signal Milestone");
    return `<img class="ahs-ms-frame-preview" src="${esc(url)}" alt="${esc(label)} frame" loading="lazy" onerror="this.style.display='none'">`;
  }

  function getSignalBreakdown(stats, extras){
    const progression = normalizeProgressionV1(stats?.progression_v1);
    if (progression) return {
      levelPower: progression.breakdown.levelPower,
      badgePower: progression.breakdown.badgePower,
      petPower: progression.breakdown.petPower,
      signalPower: progression.breakdown.total,
      hasActivePet: progression.breakdown.petPower > 0,
      petLevel: 0,
      badgeCount: 0,
    };

    const level = Math.max(0, n(stats?.level, 0));
    const pet = (stats && typeof stats.pet === "object") ? stats.pet : {};
    const petName = toText(pet?.name, "None");
    const petLevel = Math.max(0, n(pet?.level, 0));
    const hasActivePet = petName.toLowerCase() !== "none";
    const badgeCount = Math.max(0, n(extras?.badgeCount, 0));
    const fortress = extras?.fortress || null;

    const levelPower = level * 10;
    const badgePower = badgeCount * 15;
    const petPower = hasActivePet ? petLevel * 5 : 0;
    const signalPower = levelPower + badgePower + petPower;

    return {
      levelPower,
      badgePower,
      petPower,
      signalPower,
      hasActivePet,
      petLevel,
      badgeCount,
    };
  }

  function buildGoalState(stats, extras){
    const progression = normalizeProgressionV1(stats?.progression_v1);
    if (progression) {
      const alphaGoal = progression.nextAlphaGoal;
      const useGoal = alphaGoal && typeof alphaGoal === "object";
      const bossPreview = progression.bossWallPreview;
      const wall = bossPreview?.available
        ? wallFromBossWallPreview(bossPreview)
        : (progression.moonlabWall || {});
      const wallBossName = toText(
        wall.bossName || bossPreview?.currentBoss?.name || alphaGoal?.moonlabWallSummary?.bossName,
        "Unknown"
      );
      const wallLabel = wall.available
        ? `MoonLab Floor ${Math.max(1, wall.currentFloor || 1)} - ${wallBossName}`
        : "MoonLab wall syncing...";
      const signalPower = useGoal ? Math.max(0, n(alphaGoal.signalPower, progression.signalPower)) : progression.signalPower;
      const nextThresholdValue = useGoal ? Math.max(0, n(alphaGoal.nextThreshold, progression.nextThreshold)) : progression.nextThreshold;
      const nextUnlockLabel = useGoal ? toText(alphaGoal.nextUnlockLabel, progression.nextUnlockLabel) : progression.nextUnlockLabel;
      const missingPower = useGoal ? Math.max(0, n(alphaGoal.missingPower, progression.missingPower)) : progression.missingPower;
      const bestMove = useGoal ? toText(alphaGoal.recommendedAction, progression.recommendedAction) : progression.recommendedAction;
      return {
        state: useGoal ? toText(alphaGoal.state, "next_threshold") : "next_threshold",
        message: useGoal ? toText(alphaGoal.message, "") : "",
        headline: useGoal ? toText(alphaGoal.headline, "") : "",
        preparedAttemptActive: useGoal ? !!alphaGoal.preparedAttemptActive : false,
        preparedAttemptHint: useGoal ? toText(alphaGoal.preparedAttemptHint, "") : "",
        claimableMilestone: useGoal ? alphaGoal.claimableMilestone : null,
        nextBoss: useGoal ? alphaGoal.nextBoss : null,
        signalPower,
        nextThreshold: { value: nextThresholdValue, label: nextUnlockLabel },
        missingPower,
        bestMove,
        blockerBossId: useGoal ? toText(alphaGoal.blockerBossId, "") : "",
        blockerDisplayName: useGoal ? toText(alphaGoal.blockerDisplayName, "") : "",
        bossPrep: useGoal ? Math.max(0, n(alphaGoal.bossPrep, 0)) : 0,
        bossPrepMax: useGoal ? Math.max(1, n(alphaGoal.bossPrepMax, 3)) : 3,
        readiness: useGoal ? toText(alphaGoal.readiness, "Untracked") : "Untracked",
        suggestedElitePlan: useGoal ? alphaGoal.suggestedElitePlan : null,
        nextAction: useGoal ? toText(alphaGoal.nextAction, "") : "",
        fortress: wall.available ? {
          currentFloor: wall.currentFloor,
          bestFloor: wall.bestFloor,
          maxFloor: wall.maxFloor,
          sector: wall.sector,
          sectorFloor: wall.sectorFloor,
          bossName: wall.bossName,
          bossPower: wall.bossPower,
          bossDanger: wall.bossDanger,
          cooldownLeftSec: wall.cooldownLeftSec,
          ready: wall.ready,
        } : null,
        nextWallLabel: wallLabel,
        rewardPreviewText: "",
        levelPower: progression.breakdown.levelPower,
        badgePower: progression.breakdown.badgePower,
        petPower: progression.breakdown.petPower,
        isPreview: useGoal ? alphaGoal.isPreview === true : false,
      };
    }

    const breakdown = getSignalBreakdown(stats, extras);
    const fortress = extras?.fortress || null;

    const nextThreshold = getNextThreshold(breakdown.signalPower);
    const missingPower = Math.max(0, nextThreshold.value - breakdown.signalPower);
    const bossPower = Math.max(0, n(fortress?.bossPower ?? fortress?.bossDanger, 0));
    const moonlabCoolingDown = Math.max(0, n(fortress?.cooldownLeftSec, 0)) > 0;

    let bestMove = "Complete missions to stabilize your signal.";
    if (missingPower <= 150) {
      bestMove = "You are close. Push one more mission cycle.";
    } else if (moonlabCoolingDown) {
      bestMove = "MoonLab is cooling down. Run missions while the chamber stabilizes.";
    } else if (bossPower > breakdown.signalPower) {
      bestMove = "MoonLab boss is stronger than your current signal. Build power before the next run.";
    } else if (breakdown.hasActivePet) {
      bestMove = "Complete missions or upgrade your active pet.";
    }

    const nextWallFloor = Math.max(1, n(fortress?.bossFloorNumber ?? fortress?.currentFloor, 1));
    const nextWallLabel = fortress
      ? `MoonLab Floor ${nextWallFloor} - ${toText(fortress.bossName, "Unknown")}`
      : "MoonLab wall syncing...";

    return {
      ...breakdown,
      nextThreshold,
      missingPower,
      bestMove,
      fortress,
      nextWallLabel,
      rewardPreviewText: summarizeRewardPreview(fortress?.rewardPreview),
    };
  }

  function statLabel(k){
    const map = {
      strength: "STR",
      agility: "AGI",
      defense: "DEF",
      vitality: "VIT",
      intelligence: "INT",
      luck: "LUCK"
    };
    return map[k] || String(k || "").toUpperCase();
  }

  function statFullName(k){
    const map = {
      strength: "Strength",
      agility: "Agility",
      defense: "Defense",
      vitality: "Vitality",
      intelligence: "Intelligence",
      luck: "Luck"
    };
    return map[k] || String(k || "");
  }


  function renderStatTraining(training){
    if (!training || typeof training !== "object" || typeof training.enabled !== "boolean") return "";
    const cost = training.nextCost && typeof training.nextCost === "object" ? Object.entries(training.nextCost).map(([k,v]) => `${k.replace("_", " ")}: ${v}`).join(" · ") : "";
    const balances = training.balances && typeof training.balances === "object" ? Object.entries(training.balances).map(([k,v]) => `${k.replace("_", " ")}: ${v}`).join(" · ") : "";
    const reason = String(training.lockedReason || "");
    const label = !training.enabled ? "TRAINING OFFLINE" : training.maxed ? "MAX TRAINING REACHED" : reason === "level_locked" ? `REACH LEVEL ${(Number(training.nextRank) || 1) * 10}` : reason === "insufficient_resources" ? "INSUFFICIENT RESOURCES" : "TRAIN";
    const canRecover=training.enabled&&!training.canPurchase&&(Number(training.rank)>0||Number(training.unlockedRank)>0);
    return `<div class="ahs-combat-snapshot"><div class="ahs-combat-snapshot-title">STAT TRAINING</div><div class="ahs-combat-snapshot-scope">Training Rank: ${esc(training.rank)} / 10 · Unlocked by Level: ${esc(training.unlockedRank)}</div><div class="ahs-combat-snapshot-note">Next Rank grants: +1 Stat Point${cost ? `<br>Cost: ${esc(cost)}` : ""}${balances ? `<br>Balances: ${esc(balances)}` : ""}</div><button type="button" class="ahs-plus" data-action="stat-training-purchase" ${training.canPurchase ? "" : "disabled"} style="margin-top:8px;width:100%;font-size:12px">${esc(label)}</button>${canRecover ? '<button type="button" class="ahs-plus" data-action="stat-training-purchase" data-recover-only="1" style="margin-top:8px;width:100%;font-size:12px">Recover interrupted training</button>' : ""}</div>`;
  }
  function getCombatBreakdown(stats){
    const breakdown = stats?.statBreakdown;
    const snapshot = breakdown?.snapshot;
    const display = snapshot?.display;
    const perStat = breakdown?.stats;
    if (!breakdown || typeof breakdown !== "object" || !snapshot || typeof snapshot !== "object") return null;
    if (!display || typeof display !== "object" || !perStat || typeof perStat !== "object") return null;
    const required = ["maxHp", "attack", "baseDefenseReduction", "dodge", "crit", "defensePenetration"];
    if (required.some((key) => typeof display[key] !== "string" || !display[key])) return null;
    return breakdown;
  }

  function renderCombatSnapshot(breakdown){
    if (!breakdown) return "";
    const scope = breakdown.scope && typeof breakdown.scope === "object" ? breakdown.scope : {};
    const display = breakdown.snapshot.display;
    const systems = Array.isArray(scope.systems) ? scope.systems.filter((item) => typeof item === "string" && item) : [];
    const items = [["Max HP", display.maxHp], ["Attack", display.attack], ["Base Reduction", display.baseDefenseReduction], ["Dodge", display.dodge], ["Crit", display.crit], ["Defense Penetration", display.defensePenetration]];
    return `<div class="ahs-combat-snapshot"><div class="ahs-combat-snapshot-title">COMBAT SNAPSHOT</div><div class="ahs-combat-snapshot-scope">${esc(String(scope.label || "Shared Combat"))}${systems.length ? ` / ${esc(systems.join(" + "))}` : ""}</div><div class="ahs-combat-snapshot-grid">${items.map(([label, value]) => `<div class="ahs-combat-snapshot-item"><span class="ahs-combat-snapshot-label">${esc(label)}</span><span class="ahs-combat-snapshot-value">${esc(value)}</span></div>`).join("")}</div>${scope.note ? `<div class="ahs-combat-snapshot-note">${esc(String(scope.note))}</div>` : ""}</div>`;
  }
  function stats3HostChrome(back){
    if (!back || !STATS3_ENABLED) return;
    const tg = window.Telegram?.WebApp;
    // Do not impose Telegram-specific top spacing on standalone Android/Web.
    const platform = String(tg?.platform || "").toLowerCase();
    const isTelegram = !!(tg && ((typeof tg.initData === "string" && !!tg.initData) || (platform && platform !== "unknown")));
    back.classList.toggle("s3-telegram-host", isTelegram);
  }

  function show(){
    const b = qs("statsBack");
    if (!b) return;
    stats3HostChrome(b);
    if ("hidden" in b) b.hidden = false;
    b.style.display = "flex";
    b.dataset.open = "1";
  }

  function hide(){
    const b = qs("statsBack");
    if (!b) return;
    if ("hidden" in b) b.hidden = true;
    b.style.display = "none";
    delete b.dataset.open;
  }

  function bindClickOnce(el, fn){
    if (!el) return;
    if (el.dataset.statsBound === "1") return;
    el.addEventListener("click", fn);
    el.dataset.statsBound = "1";
  }

  function normalizeSet(s){
    if (Array.isArray(s)) {
      return {
        name: s[0] ?? "Set",
        count: n(s[1], 0),
        bonus: (s[2] && typeof s[2] === "object") ? s[2] : {},
        totalParts: n(s[3], 0)
      };
    }
    if (s && typeof s === "object") {
      return {
        name: s.name ?? "Set",
        count: n(s.count, 0),
        bonus: (s.bonus && typeof s.bonus === "object") ? s.bonus : {},
        totalParts: n(s.totalParts, 0)
      };
    }
    return {
      name: "Set",
      count: 0,
      bonus: {},
      totalParts: 0
    };
  }

  function getPayload(res){
    if (!res || typeof res !== "object") return null;
    if (res.ok === true && res.data && typeof res.data === "object") return res.data;
    if (res.data && typeof res.data === "object") return res.data;
    return null;
  }

  function ensureStyles(){
    if (document.getElementById("ah-stats-styles")) return;

    const style = document.createElement("style");
    style.id = "ah-stats-styles";
    style.textContent = `
      #statsRoot {
        color: #e9edf6;
        overflow-x: hidden;
        max-width: 100%;
        box-sizing: border-box;
      }

      .ahs-wrap{
        display:flex;
        flex-direction:column;
        gap:12px;
        padding:2px 2px 8px;
        min-width:0;
        max-width:100%;
        box-sizing:border-box;
      }

      .ahs-card{
        position:relative;
        border:1px solid rgba(255,255,255,.10);
        border-radius:16px;
        background:
          linear-gradient(180deg, rgba(17,20,28,.96), rgba(10,12,18,.94));
        box-shadow:
          0 8px 24px rgba(0,0,0,.24),
          inset 0 1px 0 rgba(255,255,255,.04);
        overflow:hidden;
        min-width:0;
        max-width:100%;
        box-sizing:border-box;
      }

      .ahs-card::before{
        content:"";
        position:absolute;
        inset:0 0 auto 0;
        height:1px;
        background:linear-gradient(90deg, transparent, rgba(120,180,255,.25), transparent);
        pointer-events:none;
      }

      .ahs-pad{
        padding:14px;
        min-width:0;
        max-width:100%;
        box-sizing:border-box;
      }
      .ahs-section-title{
        font-size:13px;
        font-weight:800;
        letter-spacing:.08em;
        text-transform:uppercase;
        color:#9fb6d9;
        margin-bottom:10px;
      }

      .ahs-hero-top{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:10px;
        margin-bottom:12px;
      }

      .ahs-title{
        display:flex;
        flex-direction:column;
        gap:4px;
      }

      .ahs-title-main{
        font-size:16px;
        font-weight:900;
        line-height:1.1;
        color:#f3f7ff;
      }

      .ahs-title-sub{
        font-size:12px;
        color:rgba(220,230,255,.62);
      }

      .ahs-badges{
        display:flex;
        gap:8px;
        flex-wrap:wrap;
        justify-content:flex-end;
      }

      .ahs-badge{
        display:inline-flex;
        align-items:center;
        justify-content:center;
        min-height:28px;
        padding:0 10px;
        border-radius:999px;
        font-size:12px;
        font-weight:800;
        border:1px solid rgba(255,255,255,.10);
        background:rgba(255,255,255,.04);
        color:#eaf1ff;
      }

      .ahs-badge.-level{
        background:linear-gradient(180deg, rgba(55,95,160,.34), rgba(30,54,92,.28));
        border-color:rgba(120,170,255,.28);
      }

      .ahs-badge.-unspent{
        background:linear-gradient(180deg, rgba(130,92,24,.42), rgba(78,53,12,.34));
        border-color:rgba(255,200,100,.28);
        color:#ffe8b8;
      }

      .ahs-grid-3{
        display:grid;
        grid-template-columns:1fr;
        gap:10px;
      }

      .ahs-mini{
        border:1px solid rgba(255,255,255,.08);
        border-radius:14px;
        background:rgba(255,255,255,.03);
        padding:10px 10px 9px;
      }

      .ahs-mini-top{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:8px;
        margin-bottom:6px;
      }

      .ahs-mini-label{
        font-size:12px;
        font-weight:800;
        color:#c7d7f2;
      }

      .ahs-mini-value{
        font-size:12px;
        font-weight:800;
        color:#f4f7ff;
      }

      .ahs-bar{
        position:relative;
        height:9px;
        border-radius:999px;
        overflow:hidden;
        background:rgba(255,255,255,.06);
        box-shadow: inset 0 1px 2px rgba(0,0,0,.35);
      }

      .ahs-bar-fill{
        position:absolute;
        inset:0 auto 0 0;
        border-radius:999px;
      }

      .ahs-bar-fill.-hp{
        background:linear-gradient(90deg, #8f3036, #e45d67);
      }

      .ahs-bar-fill.-xp{
        background:linear-gradient(90deg, #2d578f, #59a1ff);
      }

      .ahs-bar-fill.-pet{
        background:linear-gradient(90deg, #5a3a8f, #a774ff);
      }

      .ahs-mini-foot{
        margin-top:6px;
        font-size:11px;
        color:rgba(228,235,248,.58);
        display:flex;
        justify-content:flex-end;
      }

      .ahs-stats-grid{
        display:grid;
        grid-template-columns:1fr;
        gap:10px;
        min-width:0;
        max-width:100%;
        width:100%;
      }

      .ahs-stat{
        border:1px solid rgba(255,255,255,.08);
        border-radius:14px;
        background:
          linear-gradient(180deg, rgba(255,255,255,.035), rgba(255,255,255,.02));
        padding:11px 11px 10px;
        min-width:0;
        max-width:100%;
        width:100%;
        box-sizing:border-box;
      }

      .ahs-stat-head{
        display:flex;
        align-items:flex-start;
        justify-content:space-between;
        gap:8px;
        margin-bottom:8px;
        min-width:0;
      }

      .ahs-stat-head > div:first-child{
        min-width:0;
        flex:1 1 auto;
      }

      .ahs-stat-right{
        display:flex;
        align-items:flex-start;
        gap:8px;
        flex:0 0 auto;
      }

      .ahs-plus{
        width:28px;
        height:28px;
        border-radius:10px;
        border:1px solid rgba(255,255,255,.10);
        background:linear-gradient(180deg, rgba(120,170,255,.18), rgba(70,110,180,.14));
        color:#eef4ff;
        font-size:18px;
        font-weight:900;
        line-height:1;
        display:inline-flex;
        align-items:center;
        justify-content:center;
        cursor:pointer;
        box-shadow: inset 0 1px 0 rgba(255,255,255,.06);
      }

      .ahs-plus:disabled{
        opacity:.38;
        cursor:default;
      }

      .ahs-stat-code{
        font-size:12px;
        font-weight:900;
        letter-spacing:.06em;
        color:#eef4ff;
      }

      .ahs-stat-name{
        font-size:11px;
        color:rgba(220,230,255,.56);
        margin-top:2px;
      }

      .ahs-stat-total{
        font-size:22px;
        font-weight:900;
        line-height:1;
        color:#f7fbff;
      }

      .ahs-stat-break{
        display:grid;
        grid-template-columns:repeat(3, minmax(0, 1fr));
        gap:6px;
        min-width:0;
      }

      .ahs-chip{
        border-radius:10px;
        border:1px solid rgba(255,255,255,.08);
        background:rgba(255,255,255,.035);
        padding:6px 6px 5px;
        text-align:center;
      }

      .ahs-chip-label{
        display:block;
        font-size:10px;
        text-transform:uppercase;
        letter-spacing:.06em;
        color:rgba(215,225,245,.48);
        margin-bottom:3px;
      }

      .ahs-chip-value{
        display:block;
        font-size:12px;
        font-weight:800;
        color:#eaf2ff;
      }


      .ahs-combat-snapshot{margin-top:10px;border:1px solid rgba(120,170,255,.20);border-radius:13px;background:rgba(82,123,188,.08);padding:10px;min-width:0}
      .ahs-combat-snapshot-title{font-size:11px;font-weight:900;letter-spacing:.08em;color:#dbeaff}
      .ahs-combat-snapshot-scope,.ahs-combat-snapshot-note{margin-top:3px;font-size:11px;line-height:1.35;color:rgba(220,230,255,.66)}
      .ahs-combat-snapshot-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:9px}
      .ahs-combat-snapshot-item{min-width:0;border-radius:9px;background:rgba(255,255,255,.035);padding:6px}
      .ahs-combat-snapshot-label{display:block;overflow-wrap:anywhere;font-size:10px;color:rgba(220,230,255,.54)}
      .ahs-combat-snapshot-value{display:block;margin-top:2px;overflow-wrap:anywhere;font-size:12px;font-weight:800;color:#eff6ff}
      .ahs-stat-effect{display:grid;gap:5px;margin-top:8px;min-width:0}
      .ahs-stat-effect-row{min-width:0;font-size:11px;line-height:1.35;color:rgba(222,233,250,.78);overflow-wrap:anywhere}
      .ahs-stat-effect-label{display:block;margin-bottom:1px;font-size:9px;font-weight:900;letter-spacing:.07em;color:rgba(159,182,217,.72)}
      .ahs-list{
        display:flex;
        flex-direction:column;
        gap:8px;
      }

      .ahs-row{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:10px;
        padding:10px 12px;
        border:1px solid rgba(255,255,255,.08);
        border-radius:12px;
        background:rgba(255,255,255,.03);
      }

      .ahs-row-left{
        display:flex;
        flex-direction:column;
        gap:2px;
      }

      .ahs-row-title{
        font-size:13px;
        font-weight:800;
        color:#edf4ff;
      }

      .ahs-row-sub{
        font-size:11px;
        color:rgba(220,230,255,.5);
      }

      .ahs-row-value{
        font-size:14px;
        font-weight:900;
        color:#f4f7ff;
      }

      .ahs-sets{
        display:flex;
        flex-direction:column;
        gap:10px;
      }

      .ahs-set{
        border:1px solid rgba(255,255,255,.08);
        border-radius:14px;
        background:rgba(255,255,255,.03);
        padding:12px;
      }

      .ahs-set-head{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:8px;
        margin-bottom:8px;
      }

      .ahs-set-name{
        font-size:13px;
        font-weight:900;
        color:#f0f5ff;
      }

      .ahs-set-count{
        font-size:11px;
        font-weight:800;
        color:#a8bddf;
        border:1px solid rgba(255,255,255,.08);
        background:rgba(255,255,255,.04);
        border-radius:999px;
        padding:4px 8px;
      }

      .ahs-set-bonuses{
        display:flex;
        flex-wrap:wrap;
        gap:6px;
      }

      .ahs-pill{
        display:inline-flex;
        align-items:center;
        gap:6px;
        min-height:28px;
        padding:0 9px;
        border-radius:999px;
        border:1px solid rgba(255,255,255,.08);
        background:rgba(255,255,255,.04);
        color:#e9f1ff;
        font-size:12px;
        font-weight:800;
      }

      .ahs-empty{
        font-size:12px;
        color:rgba(220,230,255,.52);
        padding:2px 0;
      }

      .ahs-note{
        margin-top:10px;
        font-size:11px;
        color:rgba(255,235,190,.72);
      }

      .ahs-breakdown{
        display:grid;
        grid-template-columns:1fr;
        gap:8px;
      }

      .ahs-breakdown-row{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:12px;
        padding:10px 12px;
        border:1px solid rgba(255,255,255,.08);
        border-radius:12px;
        background:rgba(255,255,255,.03);
      }

      .ahs-breakdown-row span{
        font-size:12px;
        color:#c7d7f2;
      }


      .ahs-ms-row{
        display:flex;
        justify-content:space-between;
        gap:10px;
        font-size:12px;
        margin-top:8px;
      }
      .ahs-ms-row b{ color:#f4f8ff; }
      .ahs-ms-section{
        margin-top:10px;
        font-size:10px;
        letter-spacing:.08em;
        text-transform:uppercase;
        color:#8ea6c8;
      }
      .ahs-ms-claimed{
        display:flex;
        align-items:center;
        gap:7px;
        min-height:24px;
        font-size:12px;
        color:#9fd6b4;
        margin-top:4px;
      }
      .ahs-ms-next-head{
        display:flex;
        align-items:center;
        gap:9px;
        min-width:0;
      }
      .ahs-ms-icon{
        width:24px;
        height:24px;
        flex:0 0 24px;
        object-fit:contain;
        border-radius:6px;
        background:rgba(255,255,255,.05);
        border:1px solid rgba(255,255,255,.08);
      }
      .ahs-ms-frame-preview{
        display:block;
        width:100%;
        max-height:92px;
        object-fit:contain;
        margin-top:8px;
        border-radius:8px;
        background:rgba(255,255,255,.035);
        border:1px solid rgba(255,255,255,.08);
      }
      .ahs-ms-muted{
        font-size:12px;
        color:rgba(220,230,255,.55);
        margin-top:4px;
      }
      .ahs-ms-next{
        margin-top:6px;
        padding:10px;
        border-radius:10px;
        border:1px solid rgba(120,160,220,.18);
        background:rgba(8,14,24,.45);
      }
      .ahs-ms-next-title{
        font-size:13px;
        font-weight:700;
        color:#f4f8ff;
      }
      .ahs-ms-rewards{
        margin-top:6px;
        font-size:11px;
        color:rgba(220,230,255,.78);
        line-height:1.35;
      }
      .ahs-ms-note{
        margin-top:6px;
        font-size:10px;
        color:#9fb6d9;
        line-height:1.3;
      }
      .ahs-ms-status{
        margin-top:8px;
        font-size:11px;
        font-weight:600;
      }
      .ahs-ms-status.is-claimed{ color:#9fd6b4; }
      .ahs-ms-status.is-locked{ color:#d6a06a; }
      .ahs-ms-claim-btn{
        margin-top:10px;
        width:100%;
        border:0;
        border-radius:10px;
        padding:10px 12px;
        font-size:12px;
        font-weight:700;
        color:#061018;
        background:linear-gradient(180deg,#7ce0ff,#39b7ff);
        cursor:pointer;
      }
      .ahs-ms-claim-btn:disabled{ opacity:.55; cursor:default; }
      .ahs-ms-compact{ margin-top:10px; }

      .ahs-breakdown-row b{
        font-size:13px;
        color:#f3f7ff;
        text-align:right;
      }

      #hubGoalRoot{
        padding:0 14px 12px;
      }

      .ahg-card{
        position:relative;
        overflow:hidden;
        border-radius:16px;
        border:1px solid rgba(173,206,242,.16);
        background:
          radial-gradient(circle at 12% -10%, rgba(97,140,194,.18), transparent 42%),
          radial-gradient(circle at 100% 120%, rgba(118,92,52,.14), transparent 50%),
          linear-gradient(180deg, rgba(14,20,31,.92), rgba(9,13,21,.96));
        box-shadow:
          0 12px 28px rgba(0,0,0,.28),
          inset 0 1px 0 rgba(255,255,255,.05);
      }

      .ahg-card::before{
        content:"";
        position:absolute;
        inset:0 0 auto 0;
        height:1px;
        background:linear-gradient(90deg, transparent, rgba(120,180,255,.26), transparent);
        pointer-events:none;
      }

      .ahg-pad{
        padding:14px;
      }

      .ahg-head{
        display:flex;
        align-items:flex-start;
        justify-content:space-between;
        gap:10px;
        margin-bottom:10px;
      }

      .ahg-kicker{
        font-size:11px;
        font-weight:900;
        letter-spacing:.12em;
        text-transform:uppercase;
        color:#9fb6d9;
      }

      .ahg-sub{
        margin-top:4px;
        font-size:11px;
        color:rgba(220,230,255,.56);
      }

      .ahg-tag{
        flex:0 0 auto;
        min-height:28px;
        padding:0 10px;
        border-radius:999px;
        border:1px solid rgba(110,174,255,.20);
        background:linear-gradient(180deg, rgba(44,81,126,.34), rgba(21,38,64,.28));
        color:#dcebff;
        font-size:12px;
        font-weight:900;
        display:inline-flex;
        align-items:center;
      }

      .ahg-grid{
        display:grid;
        grid-template-columns:1fr;
        gap:8px;
      }

      .ahg-row{
        display:flex;
        align-items:flex-start;
        justify-content:space-between;
        gap:12px;
        padding:10px 12px;
        border-radius:12px;
        border:1px solid rgba(255,255,255,.08);
        background:rgba(255,255,255,.03);
      }

      .ahg-row span{
        flex:1 1 auto;
        font-size:12px;
        color:#c7d7f2;
      }

      .ahg-row b{
        flex:0 1 58%;
        font-size:13px;
        line-height:1.35;
        color:#f3f7ff;
        text-align:right;
        overflow-wrap:anywhere;
      }

      .ahg-move{
        margin-top:10px;
        padding:10px 12px;
        border-radius:12px;
        border:1px solid rgba(255,214,140,.16);
        background:linear-gradient(180deg, rgba(82,60,24,.28), rgba(42,30,10,.20));
        color:#ffe7b6;
        font-size:12px;
        line-height:1.4;
      }

      .ahs-goal-head{
        display:flex;
        align-items:flex-start;
        justify-content:space-between;
        gap:10px;
        margin-bottom:10px;
      }

      .ahs-goal-kicker{
        font-size:12px;
        font-weight:900;
        letter-spacing:.08em;
        text-transform:uppercase;
        color:#9fb6d9;
      }

      .ahs-goal-sub{
        margin-top:4px;
        font-size:11px;
        color:rgba(220,230,255,.58);
      }

      .ahs-goal-tag{
        flex:0 0 auto;
        min-height:28px;
        padding:0 10px;
        border-radius:999px;
        border:1px solid rgba(110,174,255,.20);
        background:linear-gradient(180deg, rgba(44,81,126,.34), rgba(21,38,64,.28));
        color:#dcebff;
        font-size:12px;
        font-weight:900;
        display:inline-flex;
        align-items:center;
      }

      .ahs-goal-grid{
        display:grid;
        grid-template-columns:1fr;
        gap:8px;
      }

      .ahs-goal-row{
        display:flex;
        align-items:flex-start;
        justify-content:space-between;
        gap:12px;
        padding:10px 12px;
        border:1px solid rgba(255,255,255,.08);
        border-radius:12px;
        background:rgba(255,255,255,.03);
      }

      .ahs-goal-row span{
        flex:1 1 auto;
        font-size:12px;
        color:#c7d7f2;
      }

      .ahs-goal-row b{
        flex:0 1 58%;
        font-size:13px;
        color:#f3f7ff;
        text-align:right;
        line-height:1.35;
        overflow-wrap:anywhere;
      }

      .ahs-goal-wall{
        margin-top:10px;
        border:1px solid rgba(255,255,255,.08);
        border-radius:14px;
        background:rgba(255,255,255,.03);
        padding:12px;
      }

      .ahs-goal-wall-title{
        font-size:12px;
        font-weight:900;
        letter-spacing:.06em;
        text-transform:uppercase;
        color:#dcebff;
        margin-bottom:8px;
      }

      .ahs-goal-empty{
        font-size:12px;
        color:rgba(220,230,255,.58);
      }

      .ahs-moonlab-head{
        font-size:15px;
        font-weight:900;
        color:#f3f7ff;
        margin-bottom:8px;
        line-height:1.25;
      }

      .ahs-moonlab-meta{
        font-size:12px;
        color:#c7d7f2;
        line-height:1.4;
        margin-bottom:10px;
      }

      .ahs-moonlab-section{
        margin-top:10px;
        font-size:11px;
        font-weight:900;
        letter-spacing:.08em;
        text-transform:uppercase;
        color:#9fb6d9;
      }

      .ahs-moonlab-copy{
        margin-top:6px;
        font-size:12px;
        color:rgba(220,230,255,.72);
        line-height:1.4;
      }

      .ahs-goal-move{
        margin-top:10px;
        padding:10px 12px;
        border-radius:12px;
        border:1px solid rgba(255,214,140,.16);
        background:linear-gradient(180deg, rgba(82,60,24,.28), rgba(42,30,10,.20));
        color:#ffe7b6;
        font-size:12px;
        line-height:1.4;
      }

      .ahs-error{
        padding:14px;
      }

      .ahs-mobile-sync-copy{
        font-size:12px;
        color:rgba(220,230,255,.72);
        line-height:1.45;
        margin-bottom:10px;
      }

      .ahs-mobile-sync-btn{
        width:100%;
        min-height:38px;
        border-radius:12px;
        border:1px solid rgba(120,170,255,.28);
        background:linear-gradient(180deg, rgba(55,95,160,.34), rgba(30,54,92,.28));
        color:#eaf1ff;
        font-size:12px;
        font-weight:800;
        cursor:pointer;
      }

      .ahs-mobile-sync-btn:disabled{
        opacity:.55;
        cursor:default;
      }

      .ahs-mobile-sync-panel{
        margin-top:10px;
        font-size:12px;
        line-height:1.45;
        color:rgba(220,230,255,.78);
      }

      .ahs-mobile-sync-panel.-loading{ color:#9fb6d9; }
      .ahs-mobile-sync-panel.-success{ color:#d8f0ff; }
      .ahs-mobile-sync-panel.-error{ color:#ffb8a8; }

      .ahs-mobile-sync-code{
        margin-top:8px;
        padding:10px 12px;
        border-radius:12px;
        border:1px dashed rgba(120,170,255,.35);
        background:rgba(255,255,255,.04);
        font-size:18px;
        font-weight:900;
        letter-spacing:.18em;
        text-align:center;
        color:#f3f7ff;
        user-select:all;
        word-break:break-all;
      }

      .ahs-mobile-sync-note{
        margin-top:8px;
        font-size:11px;
        color:rgba(220,230,255,.62);
      }

      @media (min-width: 430px){
        .ahs-grid-3{
          grid-template-columns:repeat(3, 1fr);
        }
      }

      @media (min-width: 561px){
        .ahs-stats-grid{
          grid-template-columns:1fr 1fr;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function renderError(msg){
    ensureStyles();
    const root = qs("statsRoot");
    if (!root) return;

    root.innerHTML = `
      <div class="ahs-wrap">
        <div class="ahs-card">
          <div class="ahs-error">
            <div class="ahs-section-title">Stats</div>
            <div class="ahs-empty">${esc(msg || "Failed to load stats.")}</div>
          </div>
        </div>
      </div>
    `;
  }

  function renderBarBlock(label, cur, max, cls, percent, foot){
    return `
      <div class="ahs-mini">
        <div class="ahs-mini-top">
          <div class="ahs-mini-label">${esc(label)}</div>
          <div class="ahs-mini-value">${esc(cur)} / ${esc(max)}</div>
        </div>
        <div class="ahs-bar">
          <div class="ahs-bar-fill ${cls}" style="width:${percent.toFixed(1)}%"></div>
        </div>
        <div class="ahs-mini-foot">${foot}</div>
      </div>
    `;
  }

  function renderHubGoalLoading(msg){
    const root = qs("hubGoalRoot");
    if (!root) return;
    root.innerHTML = `
      <div class="ahp-objective ahp-skeleton" aria-label="Loading next move">
        <div class="ahp-kicker">Next Move</div>
        <div class="ahp-skeleton-line -short"></div>
        <div class="ahp-skeleton-line"></div>
        <div class="ahp-skeleton-line -short"></div>
        <div class="ahp-skeleton-line"></div>
      </div>
    `;
  }

  function renderHubSignalLoading(msg){
    const root = qs("hubSignalRoot");
    if (!root) return;
    root.innerHTML = `
      <div class="ahp-signal-card ahp-skeleton" aria-label="Loading Signal Path">
        <div class="ahp-signal-kicker">Signal Path</div>
        <div class="ahp-skeleton-line -short"></div>
        <div class="ahp-skeleton-line"></div>
        <div class="ahp-signal-empty">${esc(msg || "Syncing Signal progression...")}</div>
      </div>
    `;
  }

  function hubProgressPercent(current, target){
    const cur = Math.max(0, n(current, 0));
    const max = Math.max(0, n(target, 0));
    if (!max) return 0;
    return Math.max(0, Math.min(100, (cur / max) * 100));
  }

  function renderHubGoalCard(stats, extras){
    const root = qs("hubGoalRoot");
    if (!root || !stats) return;

    const goal = buildGoalState(stats, extras);
    const ctx = getMoonlabWallContext(stats, extras, goal);
    const wall = ctx.wall || { available: false };
    const signalPower = Math.max(0, n(ctx.signalPower, n(goal.signalPower, 0)));
    const requiredPower = Math.max(0, n(ctx.requiredSignalPower, 0));
    const nextThreshold = Math.max(0, n(goal.nextThreshold?.value, ctx.nextThreshold, 0));
    const gateTarget = requiredPower || nextThreshold || Math.max(1, signalPower);
    const gatePct = hubProgressPercent(signalPower, gateTarget);

    const floor = wall.available ? Math.max(1, n(wall.currentFloor, 1)) : 0;
    const maxFloor = wall.available ? Math.max(floor || 1, n(wall.maxFloor, 30)) : 30;
    const objectiveTitle = wall.available
      ? toText(goal.blockerDisplayName || goal.nextBoss?.name || wall.bossName, "MoonLab Signal Wall")
      : toText(goal.headline || goal.message || goal.nextThreshold?.label, "Build Your Signal");
    const context = wall.available ? `MoonLab · Floor ${floor} / ${maxFloor}` : "Signal Objective";
    const prep = Math.max(0, n(goal.bossPrep, n(wall.bossPrep, 0)));
    const prepMax = Math.max(1, n(goal.bossPrepMax, n(wall.bossPrepMax, 3)));
    const readiness = toText(goal.readiness || wall.readinessState, formatMoonlabStatus(wall, signalPower));
    const missing = Math.max(0, gateTarget - signalPower);
    const bestMove = toText(goal.nextAction, toText(goal.bestMove, resolveHubBestMove(ctx)));
    const primaryAction = wall.available ? "moonlab" : "missions";
    const primaryLabel = wall.available ? "Open MoonLab" : "Open Missions";

    root.innerHTML = `
      <div class="ahp-objective">
        <div class="ahp-kicker">Next Move</div>
        <div class="ahp-objective-context">${esc(context)}</div>
        <div class="ahp-objective-title">${esc(objectiveTitle)}</div>

        <div class="ahp-objective-meta">
          ${wall.available ? `
            <div class="ahp-meta-chip">
              <span class="ahp-meta-label">Boss Prep</span>
              <span class="ahp-meta-value">${esc(`${prep} / ${prepMax}`)}</span>
            </div>
            <div class="ahp-meta-chip">
              <span class="ahp-meta-label">Readiness</span>
              <span class="ahp-meta-value">${esc(readiness)}</span>
            </div>
          ` : `
            <div class="ahp-meta-chip">
              <span class="ahp-meta-label">Signal Power</span>
              <span class="ahp-meta-value">${esc(signalPower)}</span>
            </div>
            <div class="ahp-meta-chip">
              <span class="ahp-meta-label">To Next</span>
              <span class="ahp-meta-value">${esc(missing)}</span>
            </div>
          `}
        </div>

        <div class="ahp-gate">
          <div class="ahp-gate-head"><span>Signal Gate</span><b>${esc(signalPower)} / ${esc(gateTarget)}</b></div>
          <div class="ahp-progress"><i style="--ahp-progress:${gatePct.toFixed(1)}%"></i></div>
        </div>

        ${bestMove ? `<div class="ahp-objective-copy">${esc(bestMove)}</div>` : ""}
        <button type="button" class="ahp-primary-action" data-action="${primaryAction}">${primaryLabel}</button>
      </div>
    `;
  }

  function renderHubSignalPathCard(stats, extras){
    const root = qs("hubSignalRoot");
    if (!root || !stats) return;

    const progression = normalizeProgressionV1(stats?.progression_v1);
    const goal = buildGoalState(stats, extras);
    const milestonesState = progression?.signalMilestones || { currentSignalPower: 0, milestones: [], nextClaimable: null };
    const milestones = asArray(milestonesState.milestones);
    const signalPower = Math.max(0, n(milestonesState.currentSignalPower, n(progression?.signalPower, n(goal.signalPower, 0))));
    const focus = milestones.find((m) => m.status === "claimable")
      || milestones.find((m) => m.status === "locked")
      || milestonesState.nextClaimable
      || null;
    const target = Math.max(0, n(focus?.threshold, n(goal.nextThreshold?.value, n(progression?.nextThreshold, 0))));
    const pct = hubProgressPercent(signalPower, target || Math.max(signalPower, 1));
    const focusName = toText(focus?.shortLabel || focus?.name, toText(goal.nextThreshold?.label, "Next Signal Milestone"));
    const status = toText(focus?.status, target && signalPower >= target ? "ready" : "locked").toLowerCase();
    const missing = Math.max(0, n(focus?.missingPower, Math.max(0, target - signalPower)));
    const statusText = status === "claimable"
      ? "Ready to claim"
      : status === "claimed"
        ? "Claimed"
        : missing > 0 ? `${missing} Signal to go` : "Signal synced";
    const art = rewardPreviewUrl(focus, "icon") || rewardPreviewUrl(focus, "frame");
    const rewards = asArray(focus?.rewardsPreview)
      .map((item) => toText(item?.label, ""))
      .filter(Boolean);
    const shownRewards = rewards.slice(0, 2);
    const remainingRewards = Math.max(0, rewards.length - shownRewards.length);

    root.innerHTML = `
      <div class="ahp-signal-card">
        <div class="ahp-signal-kicker">Signal Path</div>
        <div class="ahp-signal-title">${esc(focusName)}</div>

        <div class="ahp-signal-progress-block">
          <div class="ahp-signal-headline"><span>Signal Power</span><b>${esc(signalPower)}${target ? ` / ${esc(target)}` : ""}</b></div>
          <div class="ahp-progress"><i style="--ahp-progress:${pct.toFixed(1)}%"></i></div>
        </div>

        ${focus ? `
          <div class="ahp-milestone-focus">
            ${art ? `<img class="ahp-milestone-art" src="${esc(art)}" alt="" loading="lazy" decoding="async" onerror="this.style.display='none'">` : `<div class="ahp-milestone-art" aria-hidden="true"></div>`}
            <div class="ahp-milestone-copy">
              <div class="ahp-milestone-name">${esc(focusName)}</div>
              <div class="ahp-milestone-state">${esc(statusText)}</div>
              ${shownRewards.length || remainingRewards ? `<div class="ahp-reward-preview">
                ${shownRewards.map((label) => `<span class="ahp-reward-pill">${esc(label)}</span>`).join("")}
                ${remainingRewards ? `<span class="ahp-reward-pill">+${remainingRewards} more</span>` : ""}
              </div>` : ""}
            </div>
          </div>
          ${status === "claimable" ? `<button type="button" class="ahp-claim-action" data-action="claim-signal-milestone" data-milestone-id="${esc(focus.id)}">Claim Milestone</button>` : ""}
        ` : `<div class="ahp-signal-empty">Signal progression is synced. No upcoming milestone is available yet.</div>`}
      </div>
    `;
  }

  function renderMoonlabBossWallCard(stats, extras){
    const goal = buildGoalState(stats, extras);
    const ctx = getMoonlabWallContext(stats, extras, goal);
    const preview = ctx.bossWallPreview;
    const wall = ctx.wall || { available: false };

    if (!wall.available) {
      return `
        <div class="ahs-card">
          <div class="ahs-pad">
            <div class="ahs-goal-wall">
              <div class="ahs-goal-wall-title">MoonLab Boss Wall</div>
              <div class="ahs-goal-empty">MoonLab wall syncing…</div>
              <div class="ahs-goal-empty" style="margin-top:6px">Progression data is not available yet.</div>
            </div>
          </div>
        </div>
      `;
    }

    const boss = preview?.currentBoss || {};
    const bossName = toText(boss.name || wall.bossName, "Unknown");
    const floor = Math.max(1, n(wall.currentFloor, 1));
    const maxFloor = Math.max(floor, n(wall.maxFloor, 30));
    const sector = Math.max(1, n(wall.sector, 0));
    const sectorFloor = Math.max(1, n(wall.sectorFloor, 0));
    const requiredPower = Math.max(0, n(ctx.requiredSignalPower, getMoonlabBossPressure(wall)));
    const playerSignal = Math.max(0, n(ctx.signalPower, 0));
    const missingPower = Math.max(0, n(ctx.missingPower, Math.max(0, requiredPower - playerSignal)));
    const statusChip = preview ? formatBossWallStatusChip(preview) : formatMoonlabStatus(wall, playerSignal).toUpperCase();
    const rewardPreview = toText(
      boss.rewardPreview,
      "Preview: floor clear rewards and milestone loot remain handled by MoonLab."
    );
    const recommended = toText(
      boss.recommendedAction,
      resolveStatsMoonlabRecommended(ctx)
    );
    const bossPrep = Math.max(0, n(boss.bossPrep ?? wall.bossPrep, 0));
    const bossPrepMax = Math.max(1, n(boss.bossPrepMax ?? wall.bossPrepMax, 3));
    const readiness = toText(boss.readinessState || wall.readinessState, "Untracked");
    const intel = Math.max(0, n(boss.intel ?? wall.intel, 0));
    const gateProgress = Math.max(0, n(boss.gateProgress ?? wall.gateProgress, 0));
    const readinessMicrocopy = toText(
      boss.readinessMicrocopy || wall.readinessMicrocopy,
      readiness === "Prepared"
        ? "Attempt recommended. Signal Power still matters."
        : readiness === "Scouted"
          ? "Weak signal mapped. More prep recommended."
          : "Run Elite Mission or check War Table."
    );
    const statusCopy = boss.status === "ready_preview"
      ? toText(boss.readyCopy, "Your signal can challenge this chamber.")
      : (boss.status === "cooldown"
        ? "Return when the chamber stabilizes."
        : toText(boss.notReadyCopy, "This boss still overpowers your signal. Build Signal Power before entering deeper."));
    const floorLine = sector > 0
      ? `Floor ${floor}${sector > 0 ? ` · Sector ${sector}` : ""} · ${bossName}`
      : `Floor ${floor} · ${bossName}`;

    return `
      <div class="ahs-card">
        <div class="ahs-pad">
          <div class="ahs-goal-wall">
            <div class="ahs-goal-wall-title">MoonLab Boss Wall</div>
            <div class="ahs-moonlab-head">${esc(floorLine)}</div>
            <div class="ahs-moonlab-meta">
              Requires: ${esc(requiredPower)} Signal Power<br>
              Your Signal: ${esc(playerSignal)}<br>
              ${missingPower > 0 ? `Missing: +${esc(missingPower)}<br>` : ""}
              Status: ${esc(statusChip)}<br>
              Boss Prep: ${esc(`${bossPrep}/${bossPrepMax}`)} | ${esc(readiness)}${intel ? ` | Intel ${esc(intel)}` : ""}${gateProgress ? ` | Gate ${esc(gateProgress)}` : ""}
            </div>
            <div class="ahs-moonlab-copy" style="margin-top:6px">${esc(readinessMicrocopy)}</div>
            <div class="ahs-moonlab-section">Preview</div>
            <div class="ahs-moonlab-copy">${esc(rewardPreview)}</div>
            <div class="ahs-moonlab-section">Best Move</div>
            <div class="ahs-moonlab-copy">${esc(recommended)}</div>
            <div class="ahs-moonlab-copy" style="margin-top:6px">${esc(statusCopy)}</div>
          </div>
        </div>
      </div>
    `;
  }

  function renderSignalMilestonesCard(stats, extras, options = {}){
    const compact = !!options.compact;
    const progression = normalizeProgressionV1(stats?.progression_v1);
    const milestonesState = progression?.signalMilestones || { currentSignalPower: 0, milestones: [], nextClaimable: null, claimableCount: 0 };
    const milestones = asArray(milestonesState.milestones);
    const currentSp = Math.max(0, n(milestonesState.currentSignalPower, progression?.signalPower, 0));
    const claimed = milestones.filter((m) => m.status === "claimed");
    const nextLocked = milestones.find((m) => m.status === "locked") || null;
    const nextClaimable = milestones.find((m) => m.status === "claimable") || milestonesState.nextClaimable || null;
    const focus = nextClaimable || nextLocked;

    const claimedHtml = claimed.length
      ? claimed.map((m) => `<div class="ahs-ms-claimed">${renderMilestoneIcon(m)}<span>✓ ${esc(m.shortLabel || m.name)}</span></div>`).join("")
      : `<div class="ahs-ms-muted">No milestones claimed yet.</div>`;

    let nextHtml = "";
    if (focus) {
      const status = toText(focus.status, "locked");
      const missing = Math.max(0, n(focus.missingPower, 0));
      const rewards = formatMilestoneRewardsPreview(focus.rewardsPreview);
      const note = toText(focus.eligibilityNote, "");
      const focusIcon = renderMilestoneIcon(focus);
      const focusFrame = renderMilestoneFramePreview(focus);
      nextHtml = `
        <div class="ahs-ms-next">
          <div class="ahs-ms-next-head">${focusIcon}<div class="ahs-ms-next-title">${esc(focus.shortLabel || focus.name)}${status === "locked" && missing > 0 ? ` — ${esc(missing)} missing` : ""}</div></div>
          ${focusFrame}
          <div class="ahs-ms-rewards"><b>Rewards:</b> ${esc(rewards)}</div>
          ${note ? `<div class="ahs-ms-note">${esc(note)}</div>` : ""}
          ${status === "claimable" ? `<button type="button" class="ahs-ms-claim-btn" data-action="claim-signal-milestone" data-milestone-id="${esc(focus.id)}">Claim Milestone</button>` : ""}
          ${status === "claimed" ? `<div class="ahs-ms-status is-claimed">Claimed</div>` : ""}
          ${status === "locked" ? `<div class="ahs-ms-status is-locked">${esc(missing)} Signal Power missing</div>` : ""}
        </div>`;
    }

    if (compact) {
      return `
        <div class="ahg-card ahs-ms-compact">
          <div class="ahg-pad">
            <div class="ahg-kicker">Signal Milestones</div>
            <div class="ahs-ms-row"><span>Current Signal Power</span><b>${esc(currentSp)}</b></div>
            ${claimed.length ? `<div class="ahs-ms-section">Claimed</div>${claimedHtml}` : ""}
            ${focus ? `<div class="ahs-ms-section">Next</div>${nextHtml}` : ""}
          </div>
        </div>`;
    }

    return `
      <div class="ahs-card" id="ahs-signal-milestones-card">
        <div class="ahs-pad">
          <div class="ahs-section-title">Signal Milestones</div>
          <div class="ahs-ms-row"><span>Current Signal Power</span><b>${esc(currentSp)}</b></div>
          <div class="ahs-ms-section">Claimed</div>
          ${claimedHtml}
          <div class="ahs-ms-section">Next</div>
          ${focus ? nextHtml : `<div class="ahs-ms-muted">All milestones claimed or syncing…</div>`}
        </div>
      </div>`;
  }

  function renderSignalBreakdownCard(stats, extras){
    const breakdown = getSignalBreakdown(stats, extras);
    return `
      <div class="ahs-card">
        <div class="ahs-pad">
          <div class="ahs-section-title">Signal Power Breakdown</div>
          <div class="ahs-breakdown">
            <div class="ahs-breakdown-row"><span>Level</span><b>+${esc(breakdown.levelPower)}</b></div>
            <div class="ahs-breakdown-row"><span>Badges</span><b>+${esc(breakdown.badgePower)}</b></div>
            <div class="ahs-breakdown-row"><span>Active Pet</span><b>+${esc(breakdown.petPower)}</b></div>
            <div class="ahs-breakdown-row"><span>Total</span><b>${esc(breakdown.signalPower)}</b></div>
          </div>
        </div>
      </div>
    `;
  }

  function extractMobileLinkCode(res){
    if (!res || typeof res !== "object") return "";
    const direct = res.code || res.linkCode || res.mobileLinkCode;
    if (direct) return String(direct).trim();
    const payload = getPayload(res);
    if (!payload || typeof payload !== "object") return "";
    return String(payload.code || payload.linkCode || payload.mobileLinkCode || "").trim();
  }

  function formatMobileSyncExpiry(res){
    if (!res || typeof res !== "object") return "";
    const payload = (res.code || res.linkCode || res.mobileLinkCode) ? res : (getPayload(res) || res);
    const expiresAt = payload.expiresAt || payload.expires_at;
    if (expiresAt) return `Expires at ${String(expiresAt)}.`;
    const expiresIn = payload.expiresIn ?? payload.expiresInSeconds ?? payload.expires_in;
    const nSec = Number(expiresIn);
    if (Number.isFinite(nSec) && nSec > 0) {
      const mins = Math.max(1, Math.round(nSec / 60));
      return `Valid for about ${mins} minute${mins === 1 ? "" : "s"}.`;
    }
    return "One-time code. Use it soon.";
  }

  function mobileSyncPanelHtml(){
    const panel = _mobileSyncPanel || { state: "idle", code: "", expiryNote: "", message: "" };
    const state = String(panel.state || "idle");
    if (state === "idle") return "";
    const cls = state === "loading" ? "-loading" : state === "success" ? "-success" : "-error";
    let body = `<div class="ahs-mobile-sync-panel ${cls}">`;
    if (state === "loading") {
      body += "Generating mobile sync code...";
    } else if (state === "success" && panel.code) {
      body += `<div>Your one-time sync code:</div>`;
      body += `<div class="ahs-mobile-sync-code" id="ahs-mobile-sync-code">${esc(panel.code)}</div>`;
      if (panel.expiryNote) body += `<div class="ahs-mobile-sync-note">${esc(panel.expiryNote)}</div>`;
      body += `<div class="ahs-mobile-sync-note">Open the Alpha Husky mobile app and enter this code to link your profile.</div>`;
    } else {
      body += esc(panel.message || "Could not generate a mobile sync code. Try again.");
    }
    body += `</div>`;
    return body;
  }

  function renderMobileAppSyncCard(){
    if (window.AlphaBrowserGuestV1?.active && window.AlphaBrowserGuestV1?.secureContext?.()) {
      return '<div class="ahs-card ahs-mobile-sync-card"><div class="ahs-pad"><div class="ahs-section-title">Account &amp; Security</div><p class="ahs-mobile-sync-copy">Manage how you return to your existing character.</p><button type="button" class="ahs-mobile-sync-btn" data-action="open-account-security">Open Account &amp; Security</button></div></div>';
    }
    const busy = _mobileSyncLoading ? " disabled" : "";
    return `
      <div class="ahs-card ahs-mobile-sync-card" id="ahs-mobile-sync-card">
        <div class="ahs-pad">
          <div class="ahs-section-title">Mobile App Sync</div>
          <div class="ahs-mobile-sync-copy">Generate a one-time code to link your Telegram profile with the Alpha Husky mobile app.</div>
          <button type="button" class="ahs-mobile-sync-btn" data-action="generate-mobile-sync-code"${busy}>Generate mobile sync code</button>
          ${mobileSyncPanelHtml()}
        </div>
      </div>
    `;
  }

  function syncMobileSyncPanelDom(){
    const card = qs("ahs-mobile-sync-card");
    if (!card) return;
    const btn = card.querySelector('[data-action="generate-mobile-sync-code"]');
    if (btn) btn.disabled = !!_mobileSyncLoading;
    const oldPanel = card.querySelector(".ahs-mobile-sync-panel");
    const wrap = document.createElement("div");
    wrap.innerHTML = mobileSyncPanelHtml();
    const nextPanel = wrap.firstElementChild;
    if (oldPanel) oldPanel.replaceWith(nextPanel || document.createTextNode(""));
    else if (nextPanel) card.querySelector(".ahs-pad")?.appendChild(nextPanel);
  }

  function mobileSyncErrorMessage(err){
    const status = Number(err?.status || 0);
    const data = (err && err.data && typeof err.data === "object") ? err.data : {};
    const reason = String(data.reason || data.error || err?.message || "").trim().toUpperCase();
    const message = String(data.message || "").trim();

    if (status === 401 || reason.includes("INIT") || reason.includes("AUTH") || reason.includes("TELEGRAM")) {
      return "Telegram auth missing. Reopen the Mini App and try again.";
    }
    if (status === 404 || reason.includes("ALPHA_ACCOUNT_DISABLED") || reason.includes("DISABLED")) {
      return "Mobile App Sync is not available right now.";
    }
    if (reason.includes("NOT_ALLOWLISTED") || reason.includes("ALREADY_LINKED") || reason.includes("UNAVAILABLE")) {
      return message || "Mobile App Sync is unavailable for this account.";
    }
    if (status === 429 || reason.includes("RATE")) {
      return "Too many code requests. Wait a moment and try again.";
    }
    if (message) return message;
    return "Could not generate a mobile sync code. Try again.";
  }

  async function requestMobileLinkCode(){
    if (_mobileSyncLoading) return;

    if (!_apiPost && typeof window.apiPost === "function") _apiPost = window.apiPost;
    if (!_apiPost && typeof window.S?.apiPost === "function") _apiPost = window.S.apiPost;
    if (!_tg) _tg = window.Telegram?.WebApp || null;

    if (typeof _apiPost !== "function") {
      _mobileSyncPanel = { state: "error", code: "", expiryNote: "", message: "Mini App API is not ready yet." };
      syncMobileSyncPanelDom();
      return;
    }

    _mobileSyncLoading = true;
    _mobileSyncPanel = { state: "loading", code: "", expiryNote: "", message: "" };
    syncMobileSyncPanelDom();

    try {
      const res = await _apiPost("/webapp/mobile/link-code", {});
      const code = extractMobileLinkCode(res);
      if (!code) {
        _mobileSyncPanel = {
          state: "error",
          code: "",
          expiryNote: "",
          message: String(res?.message || "Server did not return a sync code.")
        };
        return;
      }
      _mobileSyncPanel = {
        state: "success",
        code,
        expiryNote: formatMobileSyncExpiry(res),
        message: ""
      };
    } catch (err) {
      _mobileSyncPanel = {
        state: "error",
        code: "",
        expiryNote: "",
        message: mobileSyncErrorMessage(err)
      };
    } finally {
      _mobileSyncLoading = false;
      syncMobileSyncPanelDom();
    }
  }


  // Character Command V3 is opt-in and reversible without touching backend contracts.
  const STATS3_ENABLED = true;
  let _stats3MutationBusy = false;
  function stats3Context(stats, mystats, extras){
    return {
      mystats,
      goal: buildGoalState(stats, extras),
      power: getSignalBreakdown(stats, extras),
      progression: normalizeProgressionV1(stats?.progression_v1),
      original: {
        combat: () => renderCombatSnapshot(getCombatBreakdown(stats)),
        milestones: () => renderSignalMilestonesCard(stats, extras),
        moonlab: () => renderMoonlabBossWallCard(stats, extras),
        signal: () => renderSignalBreakdownCard(stats, extras),
        sync: () => renderMobileAppSyncCard(),
      }
    };
  }
  function stats3Render(stats, mystats, extras){
    _lastStats = stats || null;
    _lastMystats = mystats || null;
    try { window.FtueGrowthP3?.observeStats?.(_lastMystats); } catch (_) {}
    const root=qs("statsRoot");
    // Real modal must escape parent stacking contexts / fixed overlays.
    // DEV FRESH PROFILE is intentionally left untouched.
    const back=qs("statsBack");
    stats3HostChrome(back);
    if(back && back.parentElement!==document.body) document.body.appendChild(back);
    // Capture-based local delegation survives delayed Stats.init and innerHTML rerenders.
    // Binding once on the stable root also avoids duplicate upgrade requests.
    if(root && !root.__stats3InteractionBound){
      root.__stats3InteractionBound=true;
      root.addEventListener("click",function(event){
        const target=eventEl(event);
        if(!target?.closest) return;
        if(!target.closest("[data-s3-tab],[data-s3-sheet],[data-s3-close],[data-s3-dismiss],[data-s3-upgrade],[data-s3-training],[data-s3-claim],[data-action]")) return;
        event.stopPropagation();
        void handleStatsActionClick(event);
      },true);
    }
    window.AlphaStats3.render(stats,stats3Context(stats,mystats,extras));
  }
  function stats3Feedback(message){
    window.AlphaStats3?.feedback(message);
    if(_lastStats && window.AlphaStats3) stats3Render(_lastStats,_lastMystats,_progressionExtras);
  }
  function trainingErrorMessage(reason) {
    if (["training_rank_changed","training_rank_required"].includes(reason)) return "Training refreshed. Review the next rank before purchasing.";
    if (reason==="training_no_pending") return "No interrupted training to recover.";
    if (reason==="training_recovery_hold") return "Training recovery is temporarily unavailable. No new purchase was made.";
    return String(reason||"Training purchase failed.");
  }
  async function stats3Training(recoverOnly=false){
    if (_stats3MutationBusy || _loading) return;
    _stats3MutationBusy=true;
    const beforeRank=n(_lastStats?.statTraining?.rank, NaN);
    const beforePoints=n(_lastMystats?.unspentPoints, NaN);
    try{
      if (!_apiPost && typeof window.apiPost === "function") _apiPost=window.apiPost;
      if (!_apiPost && typeof window.S?.apiPost === "function") _apiPost=window.S.apiPost;
      if(typeof _apiPost!=="function") throw new Error("API not ready");
      const expectedRank=_lastStats?.statTraining?.nextRank;
      if (!recoverOnly && (!Number.isInteger(expectedRank) || expectedRank<1 || expectedRank>10)) { await load(); return; }
      const res=await _apiPost("/webapp/stats/training/purchase-v2",recoverOnly?{recoverOnly:true,t:Date.now()}:{expectedRank,t:Date.now()});
      if(!res?.ok){
        if (["training_rank_changed","training_rank_required"].includes(res?.reason)) await load();
        try{_tg?.showAlert?.(trainingErrorMessage(res?.reason));}catch(_){}
        return;
      }
      await load();
      const afterRank=n(_lastStats?.statTraining?.rank, NaN);
      const afterPoints=n(_lastMystats?.unspentPoints, NaN);
      if(Number.isFinite(beforeRank)&&Number.isFinite(afterRank)&&afterRank>beforeRank){
        stats3Feedback("Training rank "+beforeRank+" → "+afterRank+(Number.isFinite(beforePoints)&&Number.isFinite(afterPoints)?" · Points "+beforePoints+" → "+afterPoints:""));
      }else stats3Feedback("Training purchase confirmed. Stats refreshed.");
      try{_tg?.HapticFeedback?.impactOccurred?.("medium");}catch(_){}
    }catch(e){
      if(_dbg)console.error("[Stats3] training failed",e);
      try{_tg?.showAlert?.("Training purchase failed.");}catch(_){}
    }finally{_stats3MutationBusy=false;}
  }
  function stats3Wire(){
    window.AlphaStats3?.onAction((type,value)=>{
      if(type==="upgrade")upgradeStat(value);
      if(type==="claim")claimSignalMilestone(value);
      if(type==="training")stats3Training(value==="recover");
    });
  }

  function render(stats, mystats, extras = _progressionExtras){
    if(STATS3_ENABLED && window.AlphaStats3) return stats3Render(stats,mystats,extras);
    ensureStyles();

    _lastStats = stats || null;
    _lastMystats = mystats || null;
    try { window.FtueGrowthP3?.observeStats?.(_lastMystats); } catch (_) {}

    const root = qs("statsRoot");
    if (!root) return;

    const t = (stats && typeof stats.totals === "object") ? stats.totals : {};
    const base = (stats && typeof stats.base === "object") ? stats.base : {};
    const petS = (stats && typeof stats.petStats === "object") ? stats.petStats : {};
    const gear = (stats && typeof stats.gear === "object") ? stats.gear : {};
    const hp = (stats && typeof stats.hp === "object") ? stats.hp : {};
    const xp = (stats && typeof stats.xp === "object") ? stats.xp : {};
    const pet = (stats && typeof stats.pet === "object") ? stats.pet : {};
    const rawSets = Array.isArray(stats?.sets) ? stats.sets : [];
    const sets = rawSets.map(normalizeSet);
    const unspent = mystats && mystats.unspentPoints != null ? n(mystats.unspentPoints, 0) : 0;

    const hpCur = n(hp?.current, n(stats?.hpCur, 0));
    const hpMax = n(hp?.max, n(stats?.hpMax, 0));
    const xpCur = n(xp?.current_in_level, n(stats?.xpCur, 0));
    const xpNeed = n(xp?.needed_for_next_level, n(stats?.xpNeed, 0));
    const level = n(stats?.level, 1);

    const petName = String(pet?.name || "None");
    const petLevel = n(pet?.level, 0);
    const petXpCur = n(pet?.current, n(pet?.xpCur, 0));
    const petXpNeed = n(pet?.max, n(pet?.xpNeed, 0));
    const petLabel = String(pet?.label || `${petName}${petName !== "None" ? ` - lvl ${petLevel}` : ""}`).trim();

    const hpPct = clampPct(hp?.pct ?? stats?.hpPct);
    const xpPct = clampPct(xp?.pct ?? stats?.xpPct);
    const petXpPct = clampPct(pet?.pct ?? stats?.petPct);

    const statKeys = ["strength","agility","defense","vitality","intelligence","luck"];
    const combatBreakdown = getCombatBreakdown(stats);
    const combatStats = combatBreakdown?.stats || null;

    const canSpend = unspent > 0;

    const statCards = statKeys.map((k) => {
      const total = n(t[k], 0);
      const b = n(base[k], 0);
      const p = n(petS[k], 0);
      const g = n(gear[k], 0);
      const effect = combatStats && combatStats[k] && typeof combatStats[k] === "object" ? combatStats[k] : null;
      const effectHtml = effect && typeof effect.currentEffect === "string" && typeof effect.nextPointEffect === "string"
        ? `<div class="ahs-stat-effect"><div class="ahs-stat-effect-row">${esc(typeof effect.description === "string" ? effect.description : "")}</div><div class="ahs-stat-effect-row"><span class="ahs-stat-effect-label">CURRENT EFFECT</span>${esc(effect.currentEffect)}</div><div class="ahs-stat-effect-row"><span class="ahs-stat-effect-label">NEXT POINT</span>${esc(effect.nextPointEffect)}</div></div>`
        : "";

      return `
        <div class="ahs-stat" data-stat-key="${esc(k)}">
          <div class="ahs-stat-head">
            <div>
              <div class="ahs-stat-code">${esc(statLabel(k))}</div>
              <div class="ahs-stat-name">${esc(statFullName(k))}</div>
            </div>

            <div class="ahs-stat-right">
              <div class="ahs-stat-total">${esc(total)}</div>
              <button
                type="button"
                class="ahs-plus"
                data-stat="${esc(k)}"
                ${canSpend ? "" : "disabled"}
                title="${canSpend ? `Add 1 ${statFullName(k)}` : "No unspent points"}"
              >+</button>
            </div>
          </div>

          <div class="ahs-stat-break">
            <div class="ahs-chip">
              <span class="ahs-chip-label">Base</span>
              <span class="ahs-chip-value">${esc(b)}</span>
            </div>
            <div class="ahs-chip">
              <span class="ahs-chip-label">Pet</span>
              <span class="ahs-chip-value">${esc(p)}</span>
            </div>
            <div class="ahs-chip">
              <span class="ahs-chip-label">Gear</span>
              <span class="ahs-chip-value">${esc(g)}</span>
            </div>
          ${effectHtml}
          </div>
        </div>
      `;
    }).join("");

    const gearRows = statKeys
      .map((k) => ({ key:k, val:n(gear[k], 0) }))
      .filter((x) => x.val !== 0)
      .sort((a, b) => Math.abs(b.val) - Math.abs(a.val))
      .map((x) => `
        <div class="ahs-row">
          <div class="ahs-row-left">
            <div class="ahs-row-title">${esc(statLabel(x.key))}</div>
            <div class="ahs-row-sub">${esc(statFullName(x.key))}</div>
          </div>
          <div class="ahs-row-value">+${esc(x.val)}</div>
        </div>
      `)
      .join("");

    const gearHtml = gearRows
      ? `
        <div class="ahs-card">
          <div class="ahs-pad">
            <div class="ahs-section-title">Equipment Bonuses</div>
            <div class="ahs-list">${gearRows}</div>
          </div>
        </div>
      `
      : "";

    const setsHtml = sets.length
      ? `
        <div class="ahs-card">
          <div class="ahs-pad">
            <div class="ahs-section-title">Active Sets</div>
            <div class="ahs-sets">
              ${sets.map((s) => {
                const bonus = s.bonus || {};
                const bonusLines = Object.keys(bonus)
                  .filter((k) => n(bonus[k], 0) !== 0)
                  .map((k) => `<span class="ahs-pill">${esc(statLabel(k))} +${esc(n(bonus[k], 0))}</span>`)
                  .join("");

                const progress = s.totalParts > 0
                  ? `${n(s.count, 0)}/${n(s.totalParts, 0)}`
                  : `${n(s.count, 0)}`;

                return `
                  <div class="ahs-set">
                    <div class="ahs-set-head">
                      <div class="ahs-set-name">${esc(s.name)}</div>
                      <div class="ahs-set-count">${esc(progress)}</div>
                    </div>
                    <div class="ahs-set-bonuses">
                      ${bonusLines || `<div class="ahs-empty">No active bonus</div>`}
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        </div>
      `
      : "";

    root.innerHTML = `
      <div class="ahs-wrap">
        <div class="ahs-card">
          <div class="ahs-pad">
            <div class="ahs-hero-top">
              <div class="ahs-title">
                <div class="ahs-title-main">Character Stats</div>
                <div class="ahs-title-sub">Live character totals</div>
              </div>

              <div class="ahs-badges">
                <div class="ahs-badge -level">Lvl ${esc(level)}</div>
                <div class="ahs-badge -unspent">${esc(unspent)} points ready</div>
              </div>
            </div>

            <details style="margin:4px 0 2px 0"><summary style="cursor:pointer;font-size:11px;color:#9fb6d9;outline:none">How stats work (tap)</summary><div style="font-size:11px;color:rgba(220,230,255,.72);margin-top:3px;line-height:1.3">Full details in FAQ → Stats Scheme. STR hits harder • AGI helps dodge • DEF/ VIT for survival • INT pierces • LUCK for crits.</div></details>

            <div class="ahs-grid-3">
              ${renderBarBlock("HP", hpCur, hpMax, "-hp", hpPct, `${hpPct.toFixed(0)}%`)}
              ${renderBarBlock("XP", xpCur, xpNeed, "-xp", xpPct, `${xpPct.toFixed(0)}%`)}
              ${renderBarBlock("Pet", petXpCur, petXpNeed, "-pet", petXpPct, esc(petLabel))}
            </div>

            ${renderCombatSnapshot(combatBreakdown)}

            

            ${unspent > 0 ? `<div class="ahs-note">${esc(unspent)} stat point${unspent === 1 ? "" : "s"} ready to spend.</div>` : ``}
          </div>
        </div>

        ${renderSignalBreakdownCard(stats, extras)}

        ${renderSignalMilestonesCard(stats, extras)}

        ${renderMoonlabBossWallCard(stats, extras)}

        ${renderStatTraining(stats?.statTraining)}

        <div class="ahs-card">
          <div class="ahs-pad">
            <div class="ahs-section-title">Attributes</div>
            <div class="ahs-stats-grid">
              ${statCards}
            </div>
          </div>
        </div>

        ${gearHtml}
        ${setsHtml}

        ${renderMobileAppSyncCard()}
      </div>
    `;
  }

  let _milestoneClaimLoading = false;

  function normalizeMilestoneClaimResponse(res){
    if (!res || typeof res !== "object") return {};
    const data = res.data && typeof res.data === "object" ? res.data : null;
    if (!data) return res;
    return { ...res, ...data, ok: data.ok ?? res.ok };
  }

  function milestoneClaimButtons(milestoneId){
    const milestoneKey = toText(milestoneId, "");
    return Array.from(document.querySelectorAll('[data-action="claim-signal-milestone"]'))
      .filter((button) => button.dataset.milestoneId === milestoneKey);
  }

  function setMilestoneClaimButtonsLoading(milestoneId, loading){
    milestoneClaimButtons(milestoneId).forEach((button) => {
      if (loading) {
        button.dataset.claimLabel = button.textContent || "Claim Milestone";
        button.disabled = true;
        button.textContent = "Claiming...";
        return;
      }
      if (!button.isConnected) return;
      button.disabled = false;
      button.textContent = button.dataset.claimLabel || "Claim Milestone";
      delete button.dataset.claimLabel;
    });
  }

  async function claimSignalMilestone(milestoneId){
    if (_milestoneClaimLoading) return;
    const milestoneKey = toText(milestoneId, "");
    if (!milestoneKey) return;

    if (!_apiPost && typeof window.apiPost === "function") _apiPost = window.apiPost;
    if (!_apiPost && typeof window.S?.apiPost === "function") _apiPost = window.S.apiPost;
    if (typeof _apiPost !== "function") {
      try { _tg?.showAlert?.("Mini App API is not ready yet."); } catch (_) {}
      return;
    }

    _milestoneClaimLoading = true;
    setMilestoneClaimButtonsLoading(milestoneKey, true);

    try {
      const res = normalizeMilestoneClaimResponse(
        await _apiPost("/webapp/progression/milestone/claim", { milestoneId: milestoneKey })
      );
      if (res.alreadyClaimed) {
        try { _tg?.showAlert?.("Milestone already claimed."); } catch (_) {}
      } else if (res.claimed && res.milestone) {
        try { _tg?.showAlert?.(`Claimed ${toText(res.milestone.name, "milestone")}!`); } catch (_) {}
        try { _tg?.HapticFeedback?.notificationOccurred?.("success"); } catch (_) {}
      } else {
        const msg = toText(res.message, res.reason || "Could not claim milestone.");
        try { _tg?.showAlert?.(msg); } catch (_) {}
        return;
      }

      const nextStats = res.progression_v1
        ? { ...(_lastStats || {}), progression_v1: res.progression_v1 }
        : (getPayload(await _apiPost("/webapp/stats/state", { t: Date.now() })) || _lastStats);

      if (nextStats) {
        _lastStats = nextStats;
        render(nextStats, _lastMystats, _progressionExtras);
        renderHubGoalCard(nextStats, _progressionExtras);
        renderHubSignalPathCard(nextStats, _progressionExtras);
      }
    } catch (e) {
      if (_dbg) console.error("[Stats] milestone claim failed", e);
      try { _tg?.showAlert?.("Milestone claim failed."); } catch (_) {}
    } finally {
      _milestoneClaimLoading = false;
      setMilestoneClaimButtonsLoading(milestoneKey, false);
    }
  }

  function eventEl(e){
    const t = e && e.target;
    if (!t) return null;
    // Telegram/Android WebView can target the text node inside the button.
    return (t.nodeType === 1) ? t : (t.parentElement || null);
  }

  async function handleStatsActionClick(e){
    const el = eventEl(e);
    if (!el || typeof el.closest !== "function") return;

    if(el.closest('[data-action="open-account-security"]') && window.AlphaBrowserGuestV1?.secureContext?.()) {
      e.preventDefault(); e.stopPropagation();
      Stats.close();
      void window.FieldRecord?.openSelf?.();
      return;
    }
    if(STATS3_ENABLED && window.AlphaStats3 && el.closest("#statsRoot") && window.AlphaStats3.handle(e,_lastStats,stats3Context(_lastStats,_lastMystats,_progressionExtras)))return;

    const claimBtn = el.closest('[data-action="claim-signal-milestone"]');
    if (claimBtn) {
      e.preventDefault();
      e.stopPropagation();
      if (_milestoneClaimLoading) return;
      await claimSignalMilestone(claimBtn.dataset.milestoneId || "");
      return;
    }

    const trainingBtn = el.closest('[data-action="stat-training-purchase"]');
    if (trainingBtn) {
      e.preventDefault();
      if (trainingBtn.dataset.loading === "1") return;
      trainingBtn.dataset.loading = "1"; trainingBtn.disabled = true;
      try {
        const expectedRank = _lastStats?.statTraining?.nextRank;
        const recoverOnly=trainingBtn.dataset.recoverOnly==="1";
        if (!recoverOnly && (!Number.isInteger(expectedRank) || expectedRank<1 || expectedRank>10)) { await load(); return; }
        const res = await _apiPost("/webapp/stats/training/purchase-v2", recoverOnly?{recoverOnly:true,t:Date.now()}:{expectedRank,t:Date.now()});
        if (!res?.ok) {
          const refresh = ["training_rank_changed","training_rank_required"].includes(res?.reason);
          if(refresh) await load();
          _tg?.showAlert?.(trainingErrorMessage(res?.reason)); return;
        }
        await load();
      } catch (_) { _tg?.showAlert?.("Training purchase failed."); }
      finally { trainingBtn.dataset.loading = ""; trainingBtn.disabled = false; }
      return;
    }
    const syncBtn = el.closest('[data-action="generate-mobile-sync-code"]');
    if (syncBtn) {
      e.preventDefault();
      if (_mobileSyncLoading) return;
      requestMobileLinkCode();
      return;
    }

    const btn = el.closest(".ahs-plus");
    if (!btn) return;

    e.preventDefault();

    const stat = String(btn.dataset.stat || "").trim().toLowerCase();
    if (!stat) return;

    upgradeStat(stat);
  }

  async function upgradeStat(stat){
    if (_loading || _stats3MutationBusy) return;

    if (!_apiPost && typeof window.apiPost === "function") _apiPost = window.apiPost;
    if (!_apiPost && typeof window.S?.apiPost === "function") _apiPost = window.S.apiPost;
    if (!_tg) _tg = window.Telegram?.WebApp || null;

    if (typeof _apiPost !== "function") {
      renderError("Stats: api not ready.");
      return;
    }

    _loading = true;
    const stats3Before = n(_lastStats?.totals?.[stat],NaN);
    const stats3PointsBefore = n(_lastMystats?.unspentPoints,NaN);

    try {
      const res = await _apiPost("/webapp/stats/upgrade", {
        stat,
        run_id: `stat_${stat}_${Date.now()}`
      });

      if (_dbg) console.log("[Stats] upgradeRes =", res);

      const payload = getPayload(res);
      const nextStats = payload?.stats || null;
      const nextMystats = payload?.mystats || null;

      if (!res?.ok || !nextStats) {
        const reason = res?.reason || "Upgrade failed.";
        if (reason === "NO_POINTS") {
          try { _tg?.showAlert?.("No unspent points left."); } catch(_) {}
        } else if (reason === "BAD_STAT") {
          try { _tg?.showAlert?.("Unknown stat."); } catch(_) {}
        } else {
          try { _tg?.showAlert?.(String(reason)); } catch(_) {}
        }
        return;
      }

      if (STATS3_ENABLED && window.AlphaStats3) {
        const after=n(nextStats?.totals?.[stat],NaN),pts=n(nextMystats?.unspentPoints,NaN);
        const actual=Number.isFinite(stats3Before)&&Number.isFinite(after)&&after>stats3Before
          ? statLabel(stat)+" "+stats3Before+" → "+after+(Number.isFinite(stats3PointsBefore)&&Number.isFinite(pts)?" · Points "+stats3PointsBefore+" → "+pts:"")
          : "Stat upgrade confirmed. Updated values loaded.";
        window.AlphaStats3.feedback(actual);
      }
      render(nextStats, nextMystats, _progressionExtras);
      try { _tg?.HapticFeedback?.impactOccurred?.("medium"); } catch (_) {}
    } catch (e) {
      if (_dbg) console.error("[Stats] upgrade failed", e);
      try { _tg?.showAlert?.("Stat upgrade failed"); } catch (_) {}
    } finally {
      _loading = false;
    }
  }

  async function refreshHubGoal(){
    ensureStyles();
    const root = qs("hubGoalRoot");
    if (!root) return;
    delete root.dataset.confirmedObjective;

    if (!_apiPost && typeof window.apiPost === "function") _apiPost = window.apiPost;
    if (!_apiPost && typeof window.S?.apiPost === "function") _apiPost = window.S.apiPost;

    if (_lastStats) {
      renderHubGoalCard(_lastStats, _progressionExtras);
      renderHubSignalPathCard(_lastStats, _progressionExtras);
    } else {
      renderHubGoalLoading("Loading your next objective...");
      renderHubSignalLoading("Syncing Signal progression...");
    }

    if (typeof _apiPost !== "function") {
      renderHubGoalLoading("Next goal is not ready yet.");
      renderHubSignalLoading("Signal progression is not ready yet.");
      return;
    }

    const hubGoalSeq = ++_hubGoalSeq;
    const hubStatsSession = window.__ahAlphaAccountSession;
    const now = Date.now();

    try {
      const statsRes = await _apiPost("/webapp/stats/state", { t: now });
      const stats = getPayload(statsRes);
      if (!stats) {
        if (_lastStats) {
          renderHubGoalCard(_lastStats, _progressionExtras);
          renderHubSignalPathCard(_lastStats, _progressionExtras);
        } else {
          renderHubGoalLoading("Next goal is syncing right now.");
          renderHubSignalLoading("Signal progression is syncing right now.");
        }
        return;
      }

      if (hubGoalSeq !== _hubGoalSeq || hubStatsSession !== window.__ahAlphaAccountSession) return;

      _lastStats = stats;
      _hubStats = stats;
      _hubStatsSession = hubStatsSession;
      window.dispatchEvent(new Event("ah:hub-progress-changed"));
      if (statsRes.ok === true) root.dataset.confirmedObjective = "1";
      renderHubGoalCard(stats, _progressionExtras);
      renderHubSignalPathCard(stats, _progressionExtras);

      if (normalizeProgressionV1(stats?.progression_v1)) {
        return;
      }

      const badgesPromise = _apiPost("/webapp/badges/state", { t: now }).catch(() => null);
      const fortressPromise = _apiPost("/webapp/building/state", {
        buildingId: "moonlab_fortress",
        t: now,
      }).catch(() => null);

      Promise.all([badgesPromise, fortressPromise]).then(([badgesRes, fortressRes]) => {
        if (hubGoalSeq !== _hubGoalSeq) return;

        _progressionExtras = {
          badgeCount: normalizeBadgeCount(badgesRes),
          fortress: normalizeFortressState(fortressRes),
        };

        renderHubGoalCard(_lastStats, _progressionExtras);
        renderHubSignalPathCard(_lastStats, _progressionExtras);

        const statsBack = qs("statsBack");
        if (statsBack && statsBack.dataset.open === "1" && _lastStats) {
          render(_lastStats, _lastMystats, _progressionExtras);
        }
      }).catch(() => {});
    } catch (_) {
      if (_lastStats) {
        renderHubGoalCard(_lastStats, _progressionExtras);
        renderHubSignalPathCard(_lastStats, _progressionExtras);
      } else {
        renderHubGoalLoading("Next goal is syncing right now.");
        renderHubSignalLoading("Signal progression is syncing right now.");
      }
    }
  }
  
  async function load(){
    if (_loading) return;
    _loading = true;
    const loadSeq = ++_loadSeq;

    ensureStyles();

    const root = qs("statsRoot");
    if (root) {
      root.innerHTML = `
        <div class="ahs-wrap">
          <div class="ahs-card">
            <div class="ahs-pad">
              <div class="ahs-section-title">Stats</div>
              <div class="ahs-empty">Loading…</div>
            </div>
          </div>
        </div>
      `;
    }

    if (!_apiPost && typeof window.apiPost === "function") _apiPost = window.apiPost;
    if (!_apiPost && typeof window.S?.apiPost === "function") _apiPost = window.S.apiPost;
    if (!_tg) _tg = window.Telegram?.WebApp || null;

    if (typeof _apiPost !== "function") {
      renderError("Stats: api not ready.");
      _loading = false;
      return;
    }

    try {
      const now = Date.now();

      const [statsRes, myRes] = await Promise.all([
        _apiPost("/webapp/stats/state", { t: now }),
        _apiPost("/webapp/mystats/state", { t: now }).catch(() => null),
      ]);

      if (_dbg) {
        console.log("[Stats] statsRes =", statsRes);
        console.log("[Stats] myRes =", myRes);
      }

      const stats = getPayload(statsRes);
      const mystats = getPayload(myRes);
      _progressionExtras = {
        badgeCount: 0,
        fortress: null,
      };

      if (!stats) {
        const reason = statsRes?.reason || "No data.";
        if (reason === "HTTP_401") {
          renderError("Unauthorized. Reopen the app from Telegram.");
        } else {
          renderError(reason);
        }
        return;
      }

      render(stats, mystats, _progressionExtras);
      try { _tg?.HapticFeedback?.impactOccurred?.("light"); } catch (_) {}

      if (normalizeProgressionV1(stats?.progression_v1)) {
        return;
      }

      const badgesPromise = _apiPost("/webapp/badges/state", { t: now }).catch(() => null);
      badgesPromise.then((badgesRes) => {
        if (_dbg) {
          console.log("[Stats] badgesRes =", badgesRes);
        }

        if (loadSeq !== _loadSeq) return;

        _progressionExtras = {
          badgeCount: normalizeBadgeCount(badgesRes),
          fortress: _progressionExtras?.fortress || null,
        };

        const back = qs("statsBack");
        if (!back || back.dataset.open !== "1") return;
        if (!_lastStats) return;

        render(_lastStats, _lastMystats, _progressionExtras);
      }).catch(() => {});
    } catch (e) {
      if (_dbg) console.error("[Stats] load failed", e);
      renderError("Failed to load stats.");
      try { _tg?.showAlert?.("Stats load failed"); } catch (_) {}
    } finally {
      _loading = false;
    }
  }

  Stats.getHubProgress = function () {
    const stats = _hubStats;
    if (!stats) return null;
    const accountStillMatches = _hubStatsSession === window.__ahAlphaAccountSession;
    if (!accountStillMatches) return null;
    const xp = stats?.xp;
    return {
      level: stats.level,
      xp: xp?.current_in_level ?? stats.xpCur,
      needed: xp?.needed_for_next_level ?? stats.xpNeed,
    };
  };
  Stats.refresh = load;
  Stats.refreshHubGoal = refreshHubGoal;
  Stats.open = function(options = {}){ if(STATS3_ENABLED){ window.AlphaStats3?.reset(); if(options?.tab === "build") window.AlphaStats3?.openTab?.("build"); } show(); load(); };
  Stats.close = function(){ hide(); };

  Stats.init = function({ apiPost, tg, dbg } = {}){
    ensureStyles();

    _apiPost = apiPost || _apiPost || window.apiPost || window.S?.apiPost || null;
    _tg = tg || _tg || window.Telegram?.WebApp || null;
    _dbg = !!dbg;
    stats3Wire();

    if (_inited) {
      bindClickOnce(qs("statsRoot"), handleStatsActionClick);
      bindClickOnce(qs("hubGoalRoot"), handleStatsActionClick);
      bindClickOnce(qs("hubSignalRoot"), handleStatsActionClick);
      return;
    }
    _inited = true;

    bindClickOnce(qs("btnStatsRefresh"), load);
    bindClickOnce(qs("btnStatsSync"), () => {
      if (STATS3_ENABLED && window.AlphaStats3 && _lastStats) {
        window.AlphaStats3.openSync(_lastStats,stats3Context(_lastStats,_lastMystats,_progressionExtras));
      }
    });
    bindClickOnce(qs("refreshStats"), load);
    bindClickOnce(qs("closeStats"), Stats.close);

    bindClickOnce(qs("statsRoot"), handleStatsActionClick);
    bindClickOnce(qs("hubGoalRoot"), handleStatsActionClick);
    bindClickOnce(qs("hubSignalRoot"), handleStatsActionClick);

    window.openStats = Stats.open;
    window.closeStats = Stats.close;

    if (qs("hubGoalRoot")) renderHubGoalLoading("Open Hub to see your next objective.");
    if (qs("hubSignalRoot")) renderHubSignalLoading("Open Hub to sync Signal progression.");
  };

  function ensureMobileSyncClickBridge(){
    if (window.__ahMobileSyncClickBridgeBound) return;
    window.__ahMobileSyncClickBridgeBound = true;

    document.addEventListener("click", function(e){
      const target = e && e.target;
      const el = target && target.nodeType === 1
        ? target
        : target?.parentElement;

      if (!el || typeof el.closest !== "function") return;

      const btn = el.closest('[data-action="generate-mobile-sync-code"]');
      if (!btn) return;

      e.preventDefault();
      e.stopPropagation();

      if (_mobileSyncLoading) return;

      btn.textContent = "Generating…";
      requestMobileLinkCode();
    }, true);
  }

  ensureMobileSyncClickBridge();

  window.Stats = Stats;
})();
