(function () {
  const HowlTreasury = {};

  const CSS_ID = "howlTreasuryCss";
  const ROOT_ID = "howlTreasuryBack";
  const WALLET = "CNowyAyXYPYeMLHQxLfcWMVowF52f9HmABueSQnmGX6R";
  const HOWL_TREASURY_EMBLEM_URL =
    "https://res.cloudinary.com/dnjwvxinh/image/upload/v1778939844/howl_treasury/howl_treasury_emblem.webp";
  const HOWL_TREASURY_CARD_URL =
    "https://res.cloudinary.com/dnjwvxinh/image/upload/v1778922822/howl_treasury/howl_treasury_card.webp";
  const HOWL_TREASURY_BANNER_URL =
    "https://res.cloudinary.com/dnjwvxinh/image/upload/v1778922822/howl_treasury/howl_treasury_banner.webp";
  const CUSTOM_PRESET_KEY = "custom";
  const CUSTOM_AMOUNT_MIN = 50000;
  const CUSTOM_AMOUNT_MAX = 10000000;
  const SUPPORT_PRESETS = [
    { presetKey: "250k", label: "250K HOWL", amountDisplay: "250,000 $HOWL" },
    { presetKey: "500k", label: "500K HOWL", amountDisplay: "500,000 $HOWL" },
    { presetKey: "1m", label: "1M HOWL", amountDisplay: "1,000,000 $HOWL" },
    { presetKey: CUSTOM_PRESET_KEY, label: "Custom", amountDisplay: "Choose your own amount" },
  ];

  let _apiPost = null;
  let _tg = null;
  let _dbg = false;
  let _inited = false;
  let _mounted = false;
  let _isOpen = false;
  let _state = null;
  let _selectedPresetKey = SUPPORT_PRESETS[0].presetKey;
  let _publicSupport = true;
  let _selectionTouched = false;
  let _startingSupport = false;
  let _checkingSupport = false;
  let _pendingCountdownTimer = 0;
  let _supportNotice = "";
  let _successSignal = null;
  let _customAmountHowl = "";
  let _supportExpanded = false;

  const els = {
    back: null,
    modal: null,
    root: null,
    closeBtn: null,
  };

  function dbg() {
    if (!_dbg) return;
    try {
      console.log("[HowlTreasury]", ...arguments);
    } catch (_) {}
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function init(opts) {
    const cfg = opts && typeof opts === "object" ? opts : {};
    _apiPost = cfg.apiPost || _apiPost || window.apiPost || window.S?.apiPost || null;
    _tg = cfg.tg || _tg || window.Telegram?.WebApp || null;
    _dbg = !!cfg.dbg;

    injectCss();
    ensureDom();
    bindEvents();

    _inited = true;
    dbg("init ok");
  }

  function open() {
    if (!_inited) init({});
    ensureDom();

    document.documentElement.classList.add("ah-modal-open", "ah-howl-treasury-open");
    document.body.classList.add("ah-modal-open", "ah-howl-treasury-open");

    els.back.style.display = "block";
    requestAnimationFrame(() => {
      els.back.classList.add("show");
      els.modal.classList.add("show");
    });

    lockScroll(true);
    _isOpen = true;

    try {
      window.navRegister?.("howlTreasuryBack", {
        close,
        isOpen: () => !!_isOpen && !!els.back && els.back.style.display !== "none",
      });
      window.navOpen?.("howlTreasuryBack");
    } catch (_) {}

    return refresh({ silent: true });
  }

  function close() {
    if (!els.back) return;
    stopPendingCountdown();
    _checkingSupport = false;
    _supportNotice = "";
    _successSignal = null;

    _isOpen = false;
    els.back.classList.remove("show");
    els.modal.classList.remove("show");

    setTimeout(() => {
      if (_isOpen || !els.back) return;
      els.back.style.display = "none";
    }, 180);

    lockScroll(false);
    document.documentElement.classList.remove("ah-modal-open", "ah-howl-treasury-open");
    document.body.classList.remove("ah-modal-open", "ah-howl-treasury-open");

    try { window.navClose?.("howlTreasuryBack"); } catch (_) {}
  }

  async function refresh(opts) {
    const cfg = opts && typeof opts === "object" ? opts : {};
    _state = await loadState();
    render(_state);
    if (!cfg.silent) toast("HOWL Treasury synced.");
    return _state;
  }

  function buildStaticState() {
    return {
      stateConfirmed: false,
      enabled: true,
      wallet: WALLET,
      headline: "The Pack keeps Alpha online.",
      subtitle: "Official public treasury & support vault.",
      totalSupportedRaw: 0,
      totalSupportedDisplay: "0 $HOWL",
      verifiedSignalsCount: 0,
      uniqueSupportersCount: 0,
      currentUserRank: 0,
      walletExplorerUrl: "",
      recentSignals: [],
      topSupporters: [],
      unlockedMilestones: [],
      userSignal: {
        totalSupportedRaw: 0,
        totalSupportedDisplay: "0 $HOWL",
        supportCount: 0,
        tier: "none",
        tierLabel: "No signal yet",
        nextTier: "signal_supporter",
        nextTierLabel: "Signal Supporter",
        progressToNext: 0,
        currentTierMinRaw: 0,
        currentTierMinDisplay: "0 $HOWL",
        nextTierTargetRaw: 0,
        nextTierTargetDisplay: "",
        remainingToNextRaw: 0,
        remainingToNextDisplay: "",
        currentRank: 0,
        publicSupport: true,
      },
      milestones: [],
      visualCardsEnabled: false,
      paymentsEnabled: false,
      eventProducts: [],
      pendingPayment: null,
      bannerUrl: HOWL_TREASURY_BANNER_URL,
      emblemUrl: HOWL_TREASURY_EMBLEM_URL,
      cardUrl: HOWL_TREASURY_CARD_URL,
    };
  }

  function getApiPost() {
    const fn = _apiPost || window.apiPost || window.S?.apiPost || null;
    return typeof fn === "function" ? fn : null;
  }

  async function loadState() {
    const fallback = buildStaticState();
    const apiPost = getApiPost();
    if (!apiPost) return fallback;

    try {
      const out = await apiPost("/webapp/treasury/state", {});
      if (!out || out.ok === false) {
        throw new Error(String(out && (out.reason || out.error || out.message) || "TREASURY_STATE_FAILED"));
      }
      return normalizeState(out, fallback);
    } catch (err) {
      dbg("loadState fallback", err && err.message ? err.message : err);
      return fallback;
    }
  }

  function normalizeState(raw, fallback) {
    const base = fallback && typeof fallback === "object" ? fallback : buildStaticState();
    const src = raw && typeof raw === "object" ? raw : {};
    return {
      stateConfirmed: src.stateConfirmed !== false && typeof src.enabled === "boolean" && Array.isArray(src.eventProducts),
      enabled: !!src.enabled,
      wallet: String(src.wallet || base.wallet || WALLET).trim() || WALLET,
      headline: String(src.headline || base.headline || "The Pack keeps Alpha online.").trim() || "The Pack keeps Alpha online.",
      subtitle: String(src.subtitle || base.subtitle || "Official public treasury & support vault.").trim() || "Official public treasury & support vault.",
      paymentsEnabled: !!src.paymentsEnabled,
      visualCardsEnabled: !!src.visualCardsEnabled,
      totalSupportedRaw: safeInt(src.totalSupportedRaw, base.totalSupportedRaw || 0),
      totalSupportedDisplay: String(src.totalSupportedDisplay || base.totalSupportedDisplay || "0 $HOWL").trim() || "0 $HOWL",
      verifiedSignalsCount: safeInt(src.verifiedSignalsCount, base.verifiedSignalsCount || 0),
      uniqueSupportersCount: safeInt(src.uniqueSupportersCount, base.uniqueSupportersCount || 0),
      currentUserRank: safeInt(src.currentUserRank, base.currentUserRank || 0),
      walletExplorerUrl: String(src.walletExplorerUrl || base.walletExplorerUrl || "").trim(),
      recentSignals: normalizeRecentSignals(src.recentSignals),
      topSupporters: normalizeTopSupporters(src.topSupporters),
      unlockedMilestones: normalizeUnlockedMilestones(src.unlockedMilestones, src.milestones, base.unlockedMilestones),
      userSignal: normalizeUserSignal(src.userSignal, base.userSignal),
      milestones: normalizeMilestones(src.milestones, base.milestones),
      eventProducts: normalizeEventProducts(src.eventProducts),
      pendingPayment: normalizePendingPayment(src.pendingPayment),
      bannerUrl: String(src.bannerUrl || base.bannerUrl || HOWL_TREASURY_BANNER_URL).trim() || HOWL_TREASURY_BANNER_URL,
      emblemUrl: String(src.emblemUrl || base.emblemUrl || HOWL_TREASURY_EMBLEM_URL).trim() || HOWL_TREASURY_EMBLEM_URL,
      cardUrl: String(src.cardUrl || base.cardUrl || HOWL_TREASURY_CARD_URL).trim() || HOWL_TREASURY_CARD_URL,
    };
  }

  function normalizePendingPayment(item) {
    const src = item && typeof item === "object" ? item : null;
    if (!src) return null;
    const wallet = String(src.wallet || WALLET).trim() || WALLET;
    const amountDisplay = String(src.amountDisplay || "0 $HOWL").trim() || "0 $HOWL";
    const status = String(src.status || "pending").trim().toLowerCase() || "pending";
    if (status !== "pending") return null;
    return {
      paymentId: String(src.paymentId || src.payment_id || "").trim(),
      amountRaw: safeInt(src.amountRaw || src.amount_raw, 0),
      amountDisplay,
      wallet,
      mint: String(src.mint || "").trim(),
      expiresAt: safeInt(src.expiresAt || src.expires_at, 0),
      expiresInSec: safeInt(src.expiresInSec || src.expires_in_sec, 0),
      isPublic: src.isPublic == null ? true : !!src.isPublic,
      status,
      presetKey: String(src.presetKey || src.preset_key || "").trim().toLowerCase(),
      productId: String(src.productId || src.product_id || "").trim().toLowerCase(),
      walletExplorerUrl: String(src.walletExplorerUrl || src.wallet_explorer_url || "").trim(),
    };
  }

  function normalizeEventProducts(items) {
    const list = Array.isArray(items) ? items : [];
    return list.map((item) => {
      const row = item && typeof item === "object" ? item : {};
      return {
        id: String(row.id || "").trim().toLowerCase(),
        name: String(row.name || "Vault Box").trim() || "Vault Box",
        title: String(row.title || row.name || "Vault Box").trim() || "Vault Box",
        subtitle: String(row.subtitle || "").trim(),
        priceHowl: safeInt(row.priceHowl || row.price_howl, 0),
        priceRaw: safeInt(row.priceRaw || row.price_raw, 0),
        priceDisplay: String(row.priceDisplay || row.price_display || "0 $HOWL").trim() || "0 $HOWL",
        presetKey: String(row.presetKey || row.preset_key || "").trim().toLowerCase(),
        limitTotal: safeInt(row.limitTotal || row.limit_total, 0),
        limitPerUser: safeInt(row.limitPerUser || row.limit_per_user, 0),
        limitDisplay: String(row.limitDisplay || row.limit_display || "").trim(),
        claimedCount: safeInt(row.claimedCount || row.claimed_count, 0),
        remainingCount: safeInt(row.remainingCount || row.remaining_count, 0),
        userClaimedCount: safeInt(row.userClaimedCount || row.user_claimed_count, 0),
        kind: String(row.kind || "treasury_event_product").trim() || "treasury_event_product",
        source: String(row.source || "howl_treasury").trim() || "howl_treasury",
        cosmeticOnly: row.cosmeticOnly == null ? true : !!row.cosmeticOnly,
        assetUrl: String(
          row.assetUrl
          || row.asset_url
          || row.image
          || row.img
          || row.mediaUrl
          || row.media_url
          || row.skinAssetUrl
          || row.skin_asset_url
          || ""
        ).trim(),
        contents: Array.isArray(row.contents) ? row.contents.map((entry) => String(entry || "").trim()).filter(Boolean) : [],
        safetyLine: String(row.safetyLine || row.safety_line || "").trim(),
        supportLine: String(row.supportLine || row.support_line || "").trim(),
        ctaLabel: String(row.ctaLabel || row.cta_label || "Support the Pack").trim() || "Support the Pack",
        soldOutCopy: String(row.soldOutCopy || row.sold_out_copy || "").trim(),
        archiveCopy: String(row.archiveCopy || row.archive_copy || "").trim(),
        enabled: !!row.enabled,
        disabled: row.disabled == null ? !row.enabled : !!row.disabled,
        soldOut: !!row.soldOut,
        archived: !!row.archived,
        eventEnded: !!row.eventEnded || !!row.event_ended,
        hasPending: !!row.hasPending,
        userLimitReached: !!row.userLimitReached,
        blockedByPending: !!row.blockedByPending,
        claimed: !!row.claimed,
        fulfilled: !!row.fulfilled,
        fulfilledAt: safeInt(row.fulfilledAt || row.fulfilled_at, 0),
        claimedCopy: String(row.claimedCopy || row.claimed_copy || "").trim(),
        fulfilledCopy: String(row.fulfilledCopy || row.fulfilled_copy || "").trim(),
        openSkins: !!row.openSkins,
        skinRecordedOnly: !!row.skinRecordedOnly,
        status: String(row.status || "").trim().toLowerCase(),
      };
    }).filter((row) => row.id);
  }

  function normalizeRecentSignals(items) {
    const list = Array.isArray(items) ? items : [];
    return list.map((item) => {
      const row = item && typeof item === "object" ? item : {};
      return {
        title: String(row.title || row.label || "Signal").trim() || "Signal",
        copy: String(row.copy || row.desc || row.text || "").trim(),
        badge: String(row.badge || "").trim(),
      };
    }).filter((row) => row.title || row.copy);
  }

  function normalizeTopSupporters(items) {
    const list = Array.isArray(items) ? items : [];
    return list.map((item) => {
      const row = item && typeof item === "object" ? item : {};
      return {
        rank: safeInt(row.rank, 0),
        name: String(row.name || row.title || "Supporter").trim() || "Supporter",
        amountDisplay: String(row.amountDisplay || row.amount || "0 $HOWL").trim() || "0 $HOWL",
        tierLabel: String(row.tierLabel || row.tier || "").trim(),
        isCurrentUser: !!row.isCurrentUser,
      };
    }).filter((row) => row.name || row.amountDisplay);
  }

  function normalizeUserSignal(item, fallback) {
    const base = fallback && typeof fallback === "object" ? fallback : buildStaticState().userSignal;
    const src = item && typeof item === "object" ? item : {};
    return {
      totalSupportedRaw: safeInt(src.totalSupportedRaw, base.totalSupportedRaw || 0),
      totalSupportedDisplay: String(src.totalSupportedDisplay || base.totalSupportedDisplay || "0 $HOWL").trim() || "0 $HOWL",
      supportCount: safeInt(src.supportCount, base.supportCount || 0),
      tier: String(src.tier || base.tier || "none").trim().toLowerCase() || "none",
      tierLabel: String(src.tierLabel || base.tierLabel || "No signal yet").trim() || "No signal yet",
      nextTier: String(src.nextTier || base.nextTier || "").trim().toLowerCase(),
      nextTierLabel: String(src.nextTierLabel || base.nextTierLabel || "").trim(),
      progressToNext: Math.max(0, Math.min(1, Number(src.progressToNext != null ? src.progressToNext : base.progressToNext || 0) || 0)),
      currentTierMinRaw: safeInt(src.currentTierMinRaw, base.currentTierMinRaw || 0),
      currentTierMinDisplay: String(src.currentTierMinDisplay || base.currentTierMinDisplay || "0 $HOWL").trim() || "0 $HOWL",
      nextTierTargetRaw: safeInt(src.nextTierTargetRaw, base.nextTierTargetRaw || 0),
      nextTierTargetDisplay: String(src.nextTierTargetDisplay || base.nextTierTargetDisplay || "").trim(),
      remainingToNextRaw: safeInt(src.remainingToNextRaw, base.remainingToNextRaw || 0),
      remainingToNextDisplay: String(src.remainingToNextDisplay || base.remainingToNextDisplay || "").trim(),
      currentRank: safeInt(src.currentRank, base.currentRank || 0),
      publicSupport: src.publicSupport == null ? !!base.publicSupport : !!src.publicSupport,
    };
  }

  function normalizeUnlockedMilestones(items, milestoneSource, fallback) {
    const list = Array.isArray(items) && items.length
      ? items
      : Array.isArray(milestoneSource)
        ? milestoneSource.filter((item) => item && typeof item === "object" && item.completed)
        : (Array.isArray(fallback) ? fallback : []);
    return list.map((item, idx) => {
      const row = item && typeof item === "object" ? item : {};
      return {
        id: String(row.id || `milestone_${idx}`).trim() || `milestone_${idx}`,
        label: String(row.label || row.title || "Milestone").trim() || "Milestone",
      };
    }).filter((row) => row.label);
  }

  function normalizeMilestones(items, fallback) {
    const list = Array.isArray(items) && items.length ? items : (Array.isArray(fallback) ? fallback : []);
    return list.map((item, idx) => {
      const row = item && typeof item === "object" ? item : {};
      const progress = Math.max(0, Math.min(1, Number(row.progress || 0) || 0));
      const status = String(row.status || "").trim().toLowerCase();
      return {
        id: String(row.id || ("milestone_" + idx)).trim() || ("milestone_" + idx),
        label: String(row.label || row.title || "Milestone").trim() || "Milestone",
        description: String(row.description || row.copy || row.desc || "").trim(),
        metric: String(row.metric || "").trim(),
        status: status || (progress >= 1 ? "completed" : progress > 0 ? "active" : "locked"),
        completed: !!row.completed || progress >= 1,
        currentRaw: row.currentRaw == null ? null : safeInt(row.currentRaw, 0),
        targetRaw: row.targetRaw == null ? null : safeInt(row.targetRaw, 0),
        current: row.current == null ? null : safeInt(row.current, 0),
        target: row.target == null ? null : safeInt(row.target, 0),
        currentDisplay: String(row.currentDisplay || "").trim(),
        targetDisplay: String(row.targetDisplay || "").trim(),
        progress,
      };
    });
  }

  function safeInt(value, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return Number(fallback || 0) || 0;
    return Math.max(0, Math.round(n));
  }

  function isCustomPresetSelected() {
    return _selectedPresetKey === CUSTOM_PRESET_KEY;
  }

  function normalizeWholeHowlInput(value) {
    const raw = String(value == null ? "" : value).trim();
    if (!raw) return { ok: false, code: "INVALID_CUSTOM_AMOUNT" };
    if (!/^\d+$/.test(raw)) return { ok: false, code: "INVALID_CUSTOM_AMOUNT" };
    const amount = Number(raw);
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      return { ok: false, code: "INVALID_CUSTOM_AMOUNT" };
    }
    if (amount < CUSTOM_AMOUNT_MIN) {
      return { ok: false, code: "TOO_SMALL_CUSTOM_AMOUNT" };
    }
    if (amount > CUSTOM_AMOUNT_MAX) {
      return { ok: false, code: "TOO_LARGE_CUSTOM_AMOUNT" };
    }
    return { ok: true, amount, raw };
  }

  function supportErrorMessage(code, fallback) {
    const normalized = String(code || "").trim().toUpperCase();
    if (normalized === "TOO_SMALL_CUSTOM_AMOUNT") {
      return `Custom support starts at ${CUSTOM_AMOUNT_MIN.toLocaleString()} HOWL.`;
    }
    if (normalized === "TOO_LARGE_CUSTOM_AMOUNT") {
      return `Custom support is capped at ${CUSTOM_AMOUNT_MAX.toLocaleString()} HOWL for now.`;
    }
    if (normalized === "INVALID_CUSTOM_AMOUNT") {
      return "Enter a whole HOWL amount.";
    }
    if (normalized === "PAYMENTS_DISABLED" || normalized === "TREASURY_PAYMENTS_DISABLED") {
      return "Treasury support is currently offline.";
    }
    if (normalized === "PRODUCT_SOLD_OUT") {
      return "The Blue-Moon Hunter signal is closed. All limited Vault Boxes have been claimed.";
    }
    if (normalized === "PRODUCT_ARCHIVED") {
      return "Event ended. Archived reward. No longer available.";
    }
    if (normalized === "PRODUCT_LIMIT_REACHED") {
      return "Your Blue-Moon Hunter Vault Box claim is already recorded.";
    }
    if (normalized === "PENDING_SIGNAL_EXISTS") {
      return "Finish or let your current Treasury signal expire before starting another one.";
    }
    return String(fallback || "").trim() || "Treasury support is coming online.";
  }

  function findEventProductById(productId) {
    const wanted = String(productId || "").trim().toLowerCase();
    const list = Array.isArray(_state && _state.eventProducts) ? _state.eventProducts : [];
    if (!wanted || !list.length) return null;
    return list.find((row) => row && String(row.id || "").trim().toLowerCase() === wanted) || null;
  }

  function isArchivedEventProduct(row) {
    return !!(row && (row.archived || row.eventEnded || String(row.status || "").trim().toLowerCase() === "archived"));
  }

  function render(state) {
    const s = state && typeof state === "object" ? state : buildStaticState();
    syncUiState(s);
    ensureDom();

    els.root.innerHTML = `
      <section class="ht-shell">
        <section class="ht-hero">
          <img class="ht-hero-banner" src="${esc(s.bannerUrl)}" alt="HOWL Treasury banner" loading="lazy" decoding="async" />
          <div class="ht-hero-shade"></div>
          <div class="ht-hero-grid">
            <button type="button" class="ht-close" id="howlTreasuryClose" aria-label="Close Treasury">x</button>
            <div class="ht-hero-emblem-wrap">
              <div class="ht-emblem-wrap">
                <img class="ht-emblem" src="${esc(s.emblemUrl)}" alt="HOWL Treasury emblem" loading="lazy" decoding="async" />
              </div>
            </div>
            <div class="ht-heading">
              <div class="ht-kicker">COLLECTIONS &amp; RECOGNITION</div>
              <h2>HOWL TREASURY</h2>
              <p>Make your mark on the Pack.</p>
              <div class="ht-chip-row">
                <span class="ht-chip">Optional</span>
                <span class="ht-chip is-amber">Cosmetic identity</span>
              </div>
            </div>
          </div>
        </section>
        <p class="ht-intro">Browse the collection without a wallet. Normal gameplay, combat progression and earned rewards remain free to access.</p>
        ${!s.stateConfirmed ? `<section class="ht-panel">
          <h3>Collection previews</h3>
          <div class="ht-empty" role="status">Treasury catalog temporarily unavailable. Availability, prices and ownership cannot be confirmed. Close and reopen to retry.</div>
          <div class="ht-event-list">
            <article class="ht-event-card">${renderEventMedia({name:"Alpha Prime Vault Pack",assetUrl:"https://res.cloudinary.com/dnjwvxinh/image/upload/v1780400488/howl_treasury/cards/prime_vault_pack.png"})}<h3>Alpha Prime Vault Pack</h3><p class="ht-copy">Reference artwork only.</p></article>
            <article class="ht-event-card">${renderEventMedia({name:"Blue-Moon Hunter",assetUrl:"https://res.cloudinary.com/dnjwvxinh/image/upload/v1779886756/skins/blue_moon_hunter.webp"})}<h3>Blue-Moon Hunter</h3><p class="ht-copy">Historical collection reference.</p></article>
          </div>
        </section>` : ""}
        ${(s.pendingPayment || _successSignal) ? `<section class="ht-panel"><h3>${s.pendingPayment ? "Pending support" : "Verified support"}</h3>${renderSupportPanel(s)}</section>` : ""}
        ${s.stateConfirmed ? renderEventProducts(s) : ""}
        ${s.stateConfirmed && !s.pendingPayment && !_successSignal ? `
        <details class="ht-panel ht-secondary" data-ht-support-details ${_supportExpanded || _startingSupport || _supportNotice ? "open" : ""}>
          <summary>Support the Pack directly <span class="ht-summary-note">Optional</span></summary>
          ${renderSupportPanel(s)}
        </details>
        ` : ""}
        ${s.stateConfirmed ? `<details class="ht-panel ht-secondary">
          <summary>Treasury address &amp; transparency</summary>
          <div class="ht-wallet-block">
            <div class="ht-wallet-label">Official public Alpha Treasury address</div>
            <div class="ht-wallet-value">${esc(s.wallet)}</div>
          </div>
          <p class="ht-copy ht-copy-tight">Support is a transfer to this Treasury address, not a token burn.</p>
          ${s.walletExplorerUrl ? `<a class="ht-explorer-link" href="${esc(s.walletExplorerUrl)}" target="_blank" rel="noopener noreferrer">View on explorer</a>` : ""}
          <div class="ht-actions"><button type="button" class="ht-btn" data-ht-copy-wallet>Copy Address</button></div>
        </details>` : ""}
        ${s.stateConfirmed ? `<details class="ht-panel ht-secondary"><summary>Recognition &amp; Treasury history</summary>
        <section class="ht-grid">
          <div class="ht-panel">
            <div class="ht-panel-head">
              <div>
                <div class="ht-panel-kicker">Recent Treasury Activity</div>
                <h3>Signal chamber</h3>
              </div>
            </div>
            ${renderRecentSignals(s.recentSignals)}
          </div>

          <div class="ht-panel">
            <div class="ht-panel-head">
              <div>
                <div class="ht-panel-kicker">Your Signal</div>
                <h3>Your mark</h3>
              </div>
            </div>
            ${renderUserSignal(s.userSignal)}
          </div>
        </section>

        <section class="ht-panel">
          <div class="ht-panel-head">
            <div>
              <div class="ht-panel-kicker">Community Milestones</div>
              <h3>Community Milestones</h3>
              <div class="ht-copy ht-copy-tight">The Pack’s verified Treasury signals unlock visible marks in Alpha.</div>
            </div>
          </div>
          ${renderMilestones(s.milestones)}
        </section>

        ${renderLeaderboard(s)}

        <section class="ht-panel">
          <div class="ht-panel-head">
            <div>
              <div class="ht-panel-kicker">Visual Recognition</div>
              <h3>Treasury Signal Received</h3>
            </div>
            <span class="ht-mini-chip is-muted">ARCHIVE PREVIEW</span>
          </div>
          <p class="ht-copy">The Pack remembers.</p>
          ${renderVisualCard(s.cardUrl)}
        </section>

        </details>` : ""}

        <section class="ht-note">
          <div class="ht-note-title">Transparency note</div>
          <p>All support goes to the official Alpha Treasury wallet. This is support and recognition, not pay-to-win.</p>
        </section>
      </section>
    `;

    els.closeBtn = els.root.querySelector("#howlTreasuryClose");
    syncPendingCountdownDom();
  }

  function renderRecentSignals(items) {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) {
      return `<div class="ht-empty">No important Treasury activity recorded yet.</div>`;
    }

    return list.map((item) => `
      <article class="ht-feed-row">
        <div class="ht-feed-title">${esc(item.title || "Signal")}${item.badge ? ` <span class="ht-inline-badge">${esc(item.badge)}</span>` : ""}</div>
        <div class="ht-feed-copy">${esc(item.copy || "")}</div>
      </article>
    `).join("");
  }

  function renderUserSignal(item) {
    const signal = item && typeof item === "object" ? item : null;
    if (!signal) {
      return `<div class="ht-empty">Your mark will appear here after verified support.</div>`;
    }
    const hasNextTier = !!String(signal.nextTierLabel || "").trim();
    const progressPct = Math.max(0, Math.min(100, Math.round(Number(signal.progressToNext || 0) * 100)));
    const rankLabel = signal.currentRank > 0 ? `#${signal.currentRank}` : "Unranked";

    return `
      <article class="ht-signal-card">
        <div class="ht-signal-head">
          <div>
            <div class="ht-signal-title">Treasury Rank</div>
            <div class="ht-signal-tier">${esc(signal.tierLabel || "No signal yet")}</div>
          </div>
          <div class="ht-signal-total">${esc(signal.totalSupportedDisplay || "0 $HOWL")}</div>
        </div>
        <div class="ht-signal-metrics">
          <div class="ht-signal-metric">
            <span>Your position</span>
            <strong>${esc(rankLabel)}</strong>
          </div>
          <div class="ht-signal-metric">
            <span>Verified supports</span>
            <strong>${esc(String(signal.supportCount || 0))}</strong>
          </div>
        </div>
        ${hasNextTier ? `
          <div class="ht-signal-progress-head">
            <span>Next rank: ${esc(signal.nextTierLabel)}</span>
            <strong>${esc(String(progressPct))}%</strong>
          </div>
          <div class="ht-signal-progress" aria-hidden="true"><span style="width:${progressPct}%"></span></div>
          <div class="ht-signal-copy">
            ${signal.remainingToNextDisplay
              ? `Need ${esc(signal.remainingToNextDisplay)} more to reach ${esc(signal.nextTierLabel)}.`
              : `Progress toward ${esc(signal.nextTierLabel)} is active.`}
          </div>
        ` : `<div class="ht-signal-copy">Top Treasury rank reached.</div>`}
        <div class="ht-signal-copy">${signal.publicSupport ? "Public recognition is enabled for this lane." : "Anonymous recognition is active for this lane."}</div>
      </article>
    `;
  }

  function renderMilestones(items) {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) {
      return `<div class="ht-empty">Milestones are coming online.</div>`;
    }

    return `
      <div class="ht-milestones">
        ${list.map((item) => {
          const progress = Math.max(0, Math.min(100, Math.round(Number(item.progress || 0) * 100)));
          const status = String(item.status || "").trim().toLowerCase() || (progress >= 100 ? "completed" : progress > 0 ? "active" : "locked");
          const statusLabel = status === "completed" ? "COMPLETED" : (status === "active" ? "ACTIVE" : "LOCKED");
          const metricLine = item.currentDisplay && item.targetDisplay
            ? `${item.currentDisplay} / ${item.targetDisplay}`
            : "";
          return `
            <article class="ht-milestone is-${status}">
              <div class="ht-milestone-head">
                <div>
                  <div class="ht-milestone-kicker">Treasury Marker</div>
                  <div class="ht-milestone-title">${esc(item.label || "Milestone")}</div>
                </div>
                <div class="ht-milestone-value">${statusLabel}</div>
              </div>
              <p class="ht-milestone-copy">${esc(item.description || "")}</p>
              ${metricLine ? `<div class="ht-milestone-metric">${esc(metricLine)}</div>` : ""}
              <div class="ht-milestone-progress" aria-hidden="true"><span style="width:${progress}%"></span></div>
            </article>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderVisualCard(cardUrl) {
    const src = String(cardUrl || "").trim();
    const preview = src
      ? `<img class="ht-card-preview" src="${esc(src)}" alt="HOWL Treasury recognition card preview" loading="lazy" decoding="async" />`
      : `<div class="ht-card-preview is-empty">Recognition card preview unavailable.</div>`;

    return `
      <div class="ht-card-shell">
        ${preview}
        <div class="ht-card-copy">
          Alpha Treasury Transmission
          <span>${src ? "Official recognition card linked to a verified Treasury signal." : "Recognition card preview unavailable."}</span>
        </div>
      </div>
    `;
  }

  function renderEventProducts(state) {
    const s = state && typeof state === "object" ? state : buildStaticState();
    const list = Array.isArray(s.eventProducts) ? s.eventProducts : [];
    if (!list.length) return '<section class="ht-panel"><h3>Treasury collection</h3><p class="ht-copy">No products are currently listed.</p></section>';
    const archivedOnly = list.every((row) => row && (row.archived || row.eventEnded));

    return `
      <section class="ht-panel">
        <div class="ht-panel-head">
          <div>
            <div class="ht-panel-kicker">${archivedOnly ? "Collection archive" : "Character identity"}</div>
            <h3>${archivedOnly ? "Treasury archive" : "Treasury collections"}</h3>
          </div>
          <span class="ht-mini-chip ${archivedOnly ? "is-muted" : "is-amber"}">${archivedOnly ? "ARCHIVED" : "COSMETICS"}</span>
        </div>
        <div class="ht-event-list">
          ${list.map((item) => renderEventProduct(item)).join("")}
        </div>
      </section>
    `;
  }

  function renderEventMediaPlaceholder() {
    return `<div class="ht-event-media-fallback"><span>Cosmetic vault signal</span></div>`;
  }

  function previewAsset(url) {
    const src = String(url || "");
    const base = "https://res.cloudinary.com/dnjwvxinh/image/upload/";
    if (src === base + "v1780400488/howl_treasury/cards/prime_vault_pack.png") return base + "w_640,c_limit,q_auto,f_webp/v1780400488/howl_treasury/cards/prime_vault_pack.png";
    if (src === base + "v1779886756/skins/blue_moon_hunter.webp") return base + "pg_1,w_640,c_limit,q_auto,f_webp/v1779886756/skins/blue_moon_hunter.webp";
    return src;
  }

  function renderEventMedia(row) {
    if (!row || !row.assetUrl) {
      return `<div class="ht-event-media-shell is-fallback">${renderEventMediaPlaceholder()}</div>`;
    }
    return `
      <div class="ht-event-media-shell">
        <img
          class="ht-event-media"
          src="${esc(previewAsset(row.assetUrl))}"
          alt="${esc(row.name || row.title || "Vault Box")}"
          loading="lazy"
          decoding="async"
          data-ht-event-media-img="1"
        />
        ${renderEventMediaPlaceholder()}
      </div>
    `;
  }

  function renderEventProduct(item) {
    const row = item && typeof item === "object" ? item : null;
    if (!row) return "";
    const media = renderEventMedia(row);
    const statusLabel = row.userLimitReached
      ? (row.fulfilled ? "UNLOCKED" : "RECORDED")
      : row.archived || row.eventEnded
        ? "ARCHIVED"
      : row.soldOut
        ? "SOLD OUT"
        : row.hasPending
          ? "PENDING"
        : row.blockedByPending
          ? "SIGNAL OPEN"
          : row.enabled
            ? "LIVE"
            : "OFFLINE";
    const canOpenSkins = !!row.userLimitReached && !!row.fulfilled && (!!row.openSkins || row.id === "alpha_prime_vault_pack");
    const disabled = canOpenSkins ? false : (!row.enabled || row.disabled || row.archived || row.eventEnded || row.soldOut || row.hasPending || row.blockedByPending || row.userLimitReached || !row.priceHowl || !row.priceDisplay || row.priceDisplay === "0 $HOWL" || !(_state && _state.stateConfirmed && _state.paymentsEnabled) || !!(_state && _state.pendingPayment) || _startingSupport);
    const buttonLabel = canOpenSkins
      ? "Open Wardrobe"
      : row.userLimitReached
        ? "Claimed"
      : row.archived || row.eventEnded
        ? "Event ended"
      : row.soldOut
        ? "Sold Out"
        : row.hasPending
          ? "Pending"
        : row.blockedByPending
          ? "Current Signal Open"
          : (row.ctaLabel || "Support the Pack");
    const claimedStateBlock = row.userLimitReached
      ? `
        <div class="ht-support-note">
          <strong>${esc(row.claimedCopy || "Blue Signal received.")}</strong>
          ${row.fulfilledCopy ? `<br>${esc(row.fulfilledCopy)}` : ""}
        </div>
      `
      : "";
    const footerCopy = row.userLimitReached
      ? ""
      : row.hasPending
        ? (row.archived || row.eventEnded ? (row.archiveCopy || "Event ended. Archived reward. No longer available.") : (row.supportLine || ""))
      : row.soldOut
        ? (row.soldOutCopy || "")
      : row.blockedByPending
          ? "Finish or let your current Treasury signal expire before opening this Vault Box."
        : row.archived || row.eventEnded
          ? (row.archiveCopy || "Event ended. Archived reward. No longer available.")
        : (row.supportLine || "");

    return `
      <article class="ht-event-card">
        ${media}
        <div class="ht-event-body">
          <div class="ht-event-head">
            <div>
              <div class="ht-event-title">${esc(row.title || row.name || "Vault Box")}</div>
              ${row.subtitle ? `<p class="ht-copy ht-copy-tight">${esc(row.subtitle)}</p>` : ""}
            </div>
            <span class="ht-mini-chip ${row.userLimitReached ? "is-amber" : row.soldOut || row.archived || row.eventEnded ? "is-muted" : "is-amber"}">${esc(statusLabel)}</span>
          </div>
          <div class="ht-event-meta">
            <strong class="ht-price">${row.priceHowl > 0 && row.priceDisplay && row.priceDisplay !== "0 $HOWL" ? esc(row.priceDisplay) : "Price unavailable"}</strong>
            <span>${row.limitTotal > 0 ? esc(row.limitDisplay || "") : row.limitPerUser > 0 ? esc(row.limitPerUser + " per player") : ""}</span>
          </div>
          ${row.contents.length ? `
            <ul class="ht-event-contents" aria-label="Included cosmetics">
              ${row.contents.map((entry) => `<li>${esc(entry)}</li>`).join("")}
            </ul>
          ` : ""}
          ${row.safetyLine ? `<p class="ht-copy ht-copy-tight">${esc(row.safetyLine)}</p>` : ""}
          ${claimedStateBlock}
          ${footerCopy ? `<p class="ht-copy">${esc(footerCopy)}</p>` : ""}
          <div class="ht-actions">
            <button
              type="button"
              class="ht-btn ${disabled ? "is-disabled" : ""}"
              ${canOpenSkins ? 'data-ht-open-skins="1"' : `data-ht-start-product="${esc(row.id)}"`}
              ${disabled ? 'disabled aria-disabled="true"' : ""}
            >
              ${esc(buttonLabel)}
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function renderSupportPanel(state) {
    const s = state && typeof state === "object" ? state : buildStaticState();
    if (_successSignal) return renderSuccess(_successSignal);
    if (s.pendingPayment) return renderPending(s.pendingPayment);
    if (!s.paymentsEnabled) {
      return `
        ${renderSupportNotice()}
        <p class="ht-copy">
          Verified support signals will soon leave a mark in the Treasury feed, mailbox, and Pack broadcasts.
        </p>
        <button type="button" class="ht-btn is-disabled" disabled aria-disabled="true">Signal support coming online</button>
      `;
    }

    return `
      ${renderSupportNotice()}
      <p class="ht-copy">
        Verified support signals will soon leave a mark in the Treasury feed, mailbox, and Pack broadcasts.
      </p>
      <div class="ht-preset-grid" role="group" aria-label="Treasury support presets">
        ${SUPPORT_PRESETS.map((preset) => `
          <button
            type="button"
            class="ht-preset-btn ${preset.presetKey === _selectedPresetKey ? "is-active" : ""}"
            data-ht-preset="${esc(preset.presetKey)}"
          >
            <span>${esc(preset.label)}</span>
            <small>${esc(preset.amountDisplay)}</small>
          </button>
        `).join("")}
      </div>
      ${isCustomPresetSelected() ? `
        <div class="ht-custom-shell">
          <label class="ht-wallet-label" for="htCustomAmountInput">Enter a custom support signal. Whole HOWL only.</label>
          <input
            id="htCustomAmountInput"
            class="ht-custom-input"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
            placeholder="100000"
            value="${esc(_customAmountHowl)}"
            data-ht-custom-amount
          />
          <p class="ht-copy ht-copy-tight">Minimum ${CUSTOM_AMOUNT_MIN.toLocaleString()} HOWL. Maximum ${CUSTOM_AMOUNT_MAX.toLocaleString()} HOWL.</p>
        </div>
      ` : ""}
      <div class="ht-toggle-shell">
        <div class="ht-toggle-row" role="group" aria-label="Treasury support visibility">
          <button
            type="button"
            class="ht-toggle-btn ${_publicSupport ? "is-active" : ""}"
            data-ht-public="1"
          >
            Public
          </button>
          <button
            type="button"
            class="ht-toggle-btn ${!_publicSupport ? "is-active" : ""}"
            data-ht-public="0"
          >
            Anonymous
          </button>
        </div>
        <p class="ht-copy ht-copy-tight">
          Public means your name can appear in a future Treasury feed and Pack broadcasts. Anonymous support will surface later as Anonymous Pack member.
        </p>
      </div>
      <div class="ht-actions">
        <button
          type="button"
          class="ht-btn"
          data-ht-start-support
          ${_startingSupport ? 'disabled aria-disabled="true"' : ""}
        >
          ${_startingSupport ? "Opening signal lane..." : "Reinforce the Treasury"}
        </button>
      </div>
    `;
  }

  function renderPending(pending) {
    const row = pending && typeof pending === "object" ? pending : null;
    if (!row) return "";

    return `
      <div class="ht-pending-shell">
        ${renderSupportNotice()}
        <div class="ht-pending-head">
          <div class="ht-pending-title">Treasury Signal Pending</div>
          <div class="ht-pending-chip">VAULT LINK OPEN</div>
        </div>
        <p class="ht-copy">
          The Pack will remember verified signals.
        </p>
        <div class="ht-field-grid">
          <div class="ht-field-block">
            <div class="ht-wallet-label">Send exactly</div>
            <div class="ht-field-value">${esc(row.amountDisplay || "0 $HOWL")}</div>
          </div>
          <div class="ht-field-block">
            <div class="ht-wallet-label">To wallet</div>
            <div class="ht-field-value">${esc(row.wallet || WALLET)}</div>
          </div>
        </div>
        <div class="ht-countdown-row">
          <span>Signal window</span>
          <strong data-ht-countdown>${esc(formatCountdown(row.expiresAt))}</strong>
        </div>
        ${row.walletExplorerUrl ? `<a class="ht-explorer-link" href="${esc(row.walletExplorerUrl)}" target="_blank" rel="noopener noreferrer">View treasury wallet on explorer</a>` : ""}
        <div class="ht-actions">
          <button type="button" class="ht-btn" data-ht-copy-amount>Copy Amount</button>
          <button type="button" class="ht-btn" data-ht-copy-wallet>Copy Wallet</button>
        </div>
        <div class="ht-actions">
          <button
            type="button"
            class="ht-btn ${(!_state || !_state.paymentsEnabled) ? "is-disabled" : ""}"
            data-ht-check-payment
            ${(!_state || !_state.paymentsEnabled || _checkingSupport) ? 'disabled aria-disabled="true"' : ""}
          >
            ${_checkingSupport ? "Checking Treasury signal..." : "I sent it - Check Payment"}
          </button>
        </div>
        <p class="ht-copy ht-copy-tight">${_checkingSupport ? "Verification is in progress." : "Check your transfer after sending. If it is missing, do not send again."}</p>
      </div>
    `;
  }

  function renderSuccess(signal) {
    const row = signal && typeof signal === "object" ? signal : null;
    if (!row) return "";
    const sideEffects = row.sideEffects && typeof row.sideEffects === "object" ? row.sideEffects : {};
    const cardPreview = row.cardUrl ? renderVisualCard(row.cardUrl) : "";
    const tierCardPreview = row.tierCardUrl ? renderVisualCard(row.tierCardUrl) : "";
    const productFulfilled = !!sideEffects.productFulfilled;
    const productBlock = row.productId === "blue_moon_hunter_vault_box" ? `
      <div class="ht-support-note">
        <strong>${productFulfilled ? "Blue Signal received." : "Vault Box Recorded"}</strong><br>
        ${productFulfilled ? "Your Blue-Moon Hunter Vault Box has been unlocked." : "Blue-Moon Hunter Vault Box"}
      </div>
    ` : row.productId === "alpha_prime_vault_pack" ? `
      <div class="ht-support-note">
        <strong>${productFulfilled ? "Prime signal unlocked." : "Prime Pack Recorded"}</strong><br>
        ${productFulfilled ? "Your Alpha Prime Vault Pack has been unlocked." : "Alpha Prime Vault Pack"}
      </div>
    ` : "";
    const tierUnlockedBlock = row.tierUnlocked ? `
      <div class="ht-support-note">
        <strong>Treasury Rank Unlocked</strong><br>
        ${esc(row.tierLabel || "Treasury rank unlocked")}<br>
        The vault recognized your signal.
      </div>
    ` : "";
    const milestoneUnlockedBlock = row.milestoneUnlocked && row.milestoneLabels && row.milestoneLabels.length ? `
      <div class="ht-support-note">
        <strong>Milestone Unlocked</strong><br>
        ${esc(row.milestoneLabels.join(", "))}
      </div>
    ` : "";
    return `
      <div class="ht-success-shell">
        <div class="ht-pending-head">
        <div class="ht-pending-title">Treasury Signal Received</div>
        <div class="ht-pending-chip">VERIFIED</div>
      </div>
      <p class="ht-copy">Your support was verified.<br>The Pack remembers.</p>
      ${productBlock}
      ${tierUnlockedBlock}
      ${milestoneUnlockedBlock}
        ${cardPreview}
        ${tierCardPreview}
        <div class="ht-field-grid">
          <div class="ht-field-block">
            <div class="ht-wallet-label">Verified amount</div>
            <div class="ht-field-value">${esc(row.amountDisplay || "0 $HOWL")}</div>
          </div>
          <div class="ht-field-block">
            <div class="ht-wallet-label">Treasury Rank</div>
            <div class="ht-field-value">${esc(row.tierLabel || "No signal yet")}</div>
          </div>
          ${row.txSignature ? `
            <div class="ht-field-block">
              <div class="ht-wallet-label">Transaction</div>
              <div class="ht-field-value">${esc(shortSignature(row.txSignature))}</div>
            </div>
          ` : ""}
        </div>
        <div class="ht-actions">
          <button type="button" class="ht-btn" data-ht-success-back>Back to Treasury</button>
          <button type="button" class="ht-btn" data-ht-copy-wallet>Copy Wallet</button>
        </div>
        ${row.txExplorerUrl ? `<a class="ht-explorer-link" href="${esc(row.txExplorerUrl)}" target="_blank" rel="noopener noreferrer">View transaction</a>` : ""}
        ${(sideEffects.mailboxSent || sideEffects.telegramCtaSent) ? `
          <p class="ht-copy ht-copy-tight">
            ${[
              sideEffects.mailboxSent ? "Mailbox signal sent." : "",
              sideEffects.telegramCtaSent ? "Pack broadcast sent." : "",
            ].filter(Boolean).join(" ")}
          </p>
        ` : sideEffects.telegramCtaDigestReady ? `<p class="ht-copy ht-copy-tight">Treasury digest queue updated.</p>` : ""}
      </div>
    `;
  }

  function renderSupportNotice() {
    const text = String(_supportNotice || "").trim();
    if (!text) return "";
    return `<div class="ht-support-note">${esc(text)}</div>`;
  }

  function renderLeaderboard(state) {
    const s = state && typeof state === "object" ? state : buildStaticState();
    const list = Array.isArray(s.topSupporters) ? s.topSupporters : [];
    const milestones = Array.isArray(s.unlockedMilestones) ? s.unlockedMilestones : [];
    const userSignal = s.userSignal && typeof s.userSignal === "object" ? s.userSignal : buildStaticState().userSignal;
    const rankLabel = s.currentUserRank > 0 ? `#${s.currentUserRank}` : (userSignal.currentRank > 0 ? `#${userSignal.currentRank}` : "Unranked");
    const nextTierLabel = String(userSignal.nextTierLabel || "").trim();
    const progressPct = Math.max(0, Math.min(100, Math.round(Number(userSignal.progressToNext || 0) * 100)));

    return `
      <section class="ht-panel">
        <div class="ht-panel-head">
          <div>
            <div class="ht-panel-kicker">Treasury Board</div>
            <h3>Read-only recognition board</h3>
            <div class="ht-copy ht-copy-tight">Community total, your standing, and the strongest verified signals.</div>
          </div>
        </div>
        <div class="ht-board-stats">
          <article class="ht-board-stat">
            <span>Total HOWL supported</span>
            <strong>${esc(s.totalSupportedDisplay || "0 $HOWL")}</strong>
          </article>
          <article class="ht-board-stat">
            <span>Your support</span>
            <strong>${esc(userSignal.totalSupportedDisplay || "0 $HOWL")}</strong>
          </article>
          <article class="ht-board-stat">
            <span>Your Treasury rank</span>
            <strong>${esc(userSignal.tierLabel || "No signal yet")}</strong>
          </article>
          <article class="ht-board-stat">
            <span>Your board position</span>
            <strong>${esc(rankLabel)}</strong>
          </article>
        </div>
        ${nextTierLabel ? `
          <div class="ht-board-progress">
            <div class="ht-board-progress-head">
              <span>Progress to ${esc(nextTierLabel)}</span>
              <strong>${esc(String(progressPct))}%</strong>
            </div>
            <div class="ht-signal-progress" aria-hidden="true"><span style="width:${progressPct}%"></span></div>
          </div>
        ` : ""}
        ${milestones.length ? `
          <div class="ht-board-milestones">
            <div class="ht-wallet-label">Unlocked milestones</div>
            <div class="ht-board-pill-row">
              ${milestones.map((item) => `<span class="ht-board-pill">${esc(item.label || "Milestone")}</span>`).join("")}
            </div>
          </div>
        ` : ""}
        ${list.length ? `
          <div class="ht-leaderboard">
          ${list.map((item) => `
            <article class="ht-leader-row ${item.isCurrentUser ? "is-current" : ""}">
              <div class="ht-leader-rank">${esc(item.rank > 0 ? `#${item.rank}` : "--")}</div>
              <div class="ht-leader-copy">
                <div class="ht-leader-name">${esc(item.name || "Supporter")}</div>
                <div class="ht-leader-tier">${esc(item.tierLabel || "Supporter")}</div>
              </div>
              <div class="ht-leader-amount">${esc(item.amountDisplay || "0 $HOWL")}</div>
            </article>
          `).join("")}
          </div>
        ` : `<div class="ht-empty">Leaderboard fills as verified Treasury support comes in.</div>`}
      </section>
    `;
  }

  function bindEvents() {
    if (!els.back || els.back.dataset.bound === "1") return;
    els.back.dataset.bound = "1";

    els.back.addEventListener("click", (event) => {
      if (event.target === els.back) close();
    });

    els.back.addEventListener("click", async (event) => {
      const closeBtn = event.target.closest("#howlTreasuryClose");
      if (closeBtn) {
        close();
        return;
      }

      const presetBtn = event.target.closest("[data-ht-preset]");
      if (presetBtn) {
        event.preventDefault();
        _selectedPresetKey = String(presetBtn.getAttribute("data-ht-preset") || SUPPORT_PRESETS[0].presetKey).trim().toLowerCase();
        _selectionTouched = true;
        render(_state || buildStaticState());
        return;
      }

      const publicBtn = event.target.closest("[data-ht-public]");
      if (publicBtn) {
        event.preventDefault();
        _publicSupport = publicBtn.getAttribute("data-ht-public") !== "0";
        _selectionTouched = true;
        render(_state || buildStaticState());
        return;
      }

      const startBtn = event.target.closest("[data-ht-start-support]");
      if (startBtn) {
        event.preventDefault();
        void startSupport();
        return;
      }

      const productBtn = event.target.closest("[data-ht-start-product]");
      if (productBtn) {
        event.preventDefault();
        const productId = productBtn.getAttribute("data-ht-start-product") || "";
        const row = findEventProductById(productId);
        if (isArchivedEventProduct(row) || (row && row.enabled === false)) {
          const message = (row && row.archiveCopy) || "Event ended. Archived reward. No longer available.";
          _supportNotice = message;
          toast(message);
          render(_state || buildStaticState());
          return;
        }
        void startSupport({ productId });
        return;
      }

      const openSkinsBtn = event.target.closest("[data-ht-open-skins]");
      if (openSkinsBtn) {
        event.preventDefault();
        close();
        if (typeof window.Skins?.open === "function") {
          void window.Skins.open();
        } else {
          toast("Wardrobe is not ready yet.");
        }
        return;
      }

      const copyAmountBtn = event.target.closest("[data-ht-copy-amount]");
      if (copyAmountBtn) {
        event.preventDefault();
        const ok = await copyText(_state && _state.pendingPayment ? _state.pendingPayment.amountDisplay : "");
        toast(ok ? "HOWL amount copied." : "Could not copy amount.");
        return;
      }

      const copyBtn = event.target.closest("[data-ht-copy-wallet]");
      if (copyBtn) {
        event.preventDefault();
        const ok = await copyText((_state && _state.pendingPayment && _state.pendingPayment.wallet) || (_state && _state.wallet) || WALLET);
        toast(ok ? "Treasury wallet copied." : "Wallet copy failed.");
        return;
      }

      const checkBtn = event.target.closest("[data-ht-check-placeholder]");
      if (checkBtn) {
        event.preventDefault();
        toast("Check your transfer after sending. If it is missing, do not send again.");
        return;
      }

      const verifyBtn = event.target.closest("[data-ht-check-payment]");
      if (verifyBtn) {
        event.preventDefault();
        void checkSupport();
        return;
      }

      const successBackBtn = event.target.closest("[data-ht-success-back]");
      if (successBackBtn) {
        event.preventDefault();
        _successSignal = null;
        _supportNotice = "";
        render(_state || buildStaticState());
      }
    });

    els.back.addEventListener("toggle", (event) => {
      if (event.target.matches?.("[data-ht-support-details]")) _supportExpanded = event.target.open;
    }, true);

    els.back.addEventListener("error", (event) => {
      const img = event.target instanceof HTMLImageElement ? event.target : null;
      if (!img) return;
      if (img.matches(".ht-hero-banner,.ht-emblem")) { img.style.display = "none"; return; }
      if (img.getAttribute("data-ht-event-media-img") !== "1") return;
      const shell = img.closest(".ht-event-media-shell");
      if (!shell) return;
      shell.classList.add("is-fallback");
      img.removeAttribute("src");
    }, true);

    els.back.addEventListener("input", (event) => {
      const customInput = event.target.closest("[data-ht-custom-amount]");
      if (!customInput) return;
      _customAmountHowl = String(customInput.value || "");
      _selectionTouched = true;
    });
  }

  function syncUiState(state) {
    const s = state && typeof state === "object" ? state : null;
    const pending = s && s.pendingPayment ? s.pendingPayment : null;
    if (pending) {
      _publicSupport = pending.isPublic !== false;
      if (pending.presetKey) _selectedPresetKey = pending.presetKey;
      if (pending.presetKey === CUSTOM_PRESET_KEY && pending.amountDisplay) {
        _customAmountHowl = String(pending.amountDisplay).replace(/[^\d]/g, "");
      }
      _selectionTouched = true;
      startPendingCountdown();
      return;
    }
    stopPendingCountdown();
    if (!_selectionTouched) {
      _publicSupport = !!(s && s.userSignal ? s.userSignal.publicSupport : true);
    }
  }

  function makeRunId(prefix, key) {
    if (typeof window.AH_makeRunId === "function") return window.AH_makeRunId(prefix, key);
    try {
      if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
      }
    } catch (_) {}
    return `rid_${String(prefix || "treasury")}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}_${String(key || "").slice(0, 24)}`;
  }

  async function startSupport(opts) {
    if (_startingSupport) return;
    if (!_state || !_state.paymentsEnabled) {
      toast("Treasury support is coming online.");
      return;
    }

    const apiPost = getApiPost();
    if (!apiPost) {
      toast("Treasury support is coming online.");
      return;
    }

    _startingSupport = true;
    _supportNotice = "";
    _successSignal = null;
    render(_state || buildStaticState());

    const cfg = opts && typeof opts === "object" ? opts : {};
    const productId = String(cfg.productId || "").trim().toLowerCase();
    const currentProduct = productId ? findEventProductById(productId) : null;
    if (productId && (isArchivedEventProduct(currentProduct) || (currentProduct && currentProduct.enabled === false))) {
      const message = (currentProduct && currentProduct.archiveCopy) || "Event ended. Archived reward. No longer available.";
      _supportNotice = message;
      toast(message);
      render(_state || buildStaticState());
      return;
    }
    const presetKey = _selectedPresetKey || SUPPORT_PRESETS[0].presetKey;
    const payload = {
      isPublic: !!_publicSupport,
      run_id: makeRunId(
        productId ? "treasury_product" : "treasury_support",
        productId || (presetKey === CUSTOM_PRESET_KEY ? `${presetKey}_${_customAmountHowl}` : presetKey)
      ),
    };
    if (productId) {
      payload.productId = productId;
    } else if (presetKey === CUSTOM_PRESET_KEY) {
      const customAmount = normalizeWholeHowlInput(_customAmountHowl);
      if (!customAmount.ok) {
        const message = supportErrorMessage(customAmount.code, "");
        _supportNotice = message;
        toast(message);
        _startingSupport = false;
        render(_state || buildStaticState());
        return;
      }
      payload.customAmountHowl = customAmount.raw;
    } else {
      payload.presetKey = presetKey;
    }
    try {
      const out = await apiPost("/webapp/treasury/support/start", payload);
      if (!out || out.ok === false || !out.pending) {
        throw new Error(String(out && (out.message || out.reason || out.code) || "TREASURY_START_FAILED"));
      }

      _state = normalizeState(
        {
          ...(_state || buildStaticState()),
          paymentsEnabled: out.paymentsEnabled !== false,
          pendingPayment: out.pending,
        },
        buildStaticState()
      );
      _supportNotice = "";
      toast("Treasury signal pending.");
    } catch (err) {
      const data = err && err.response && err.response.data ? err.response.data : null;
      const message = supportErrorMessage(
        data && data.code,
        (data && (data.message || data.reason || data.code))
          || (err && err.message)
          || "Treasury support is coming online."
      );
      _supportNotice = message;
      toast(message || "Treasury support is coming online.");
      if (data && (data.code === "TREASURY_PAYMENTS_DISABLED" || data.code === "PAYMENTS_DISABLED")) {
        _state = normalizeState(
          {
            ...(_state || buildStaticState()),
            paymentsEnabled: false,
            pendingPayment: null,
          },
          buildStaticState()
        );
      }
    } finally {
      _startingSupport = false;
      render(_state || buildStaticState());
    }
  }

  async function checkSupport() {
    if (_checkingSupport) return;
    const pending = _state && _state.pendingPayment ? _state.pendingPayment : null;
    if (!pending || !_state || !_state.paymentsEnabled) return;

    const apiPost = getApiPost();
    if (!apiPost) {
      _supportNotice = "Verification is temporarily unavailable. Try again shortly.";
      render(_state || buildStaticState());
      return;
    }

    _checkingSupport = true;
    _supportNotice = "";
    render(_state || buildStaticState());

    try {
      const out = await apiPost("/webapp/treasury/support/check", {
        paymentId: pending.paymentId,
      });
      if (!out || out.ok === false || !out.completed || !out.signal) {
        throw new Error(String(out && (out.message || out.reason || out.code) || "TREASURY_CHECK_FAILED"));
      }
      _successSignal = normalizeSuccessSignal({
        ...out.signal,
        sideEffects: out.sideEffects || {},
      });
      _supportNotice = "";
      await refresh({ silent: true });
    } catch (err) {
      const data = err && err.response && err.response.data ? err.response.data : null;
      const code = String((data && data.code) || "").trim();
      _successSignal = null;
      if (code === "PAYMENT_NOT_FOUND") {
        _supportNotice = "No matching Treasury transfer found yet. If you just sent it, wait a moment and try again.";
      } else if (code === "WALLET_REQUIRED") {
        _supportNotice = "Link your wallet to verify Treasury support automatically.";
      } else if (code === "PAYMENT_EXPIRED") {
        _supportNotice = "This Treasury request expired. If you transferred HOWL, do not send it again. Keep your transaction receipt and contact support.";
        await refresh({ silent: true });
      } else if (code === "AMOUNT_MISMATCH") {
        _supportNotice = "The Treasury transfer amount does not match this pending support. Double-check the exact HOWL amount and try again.";
      } else if (code === "WRONG_TREASURY") {
        _supportNotice = "The transfer destination does not match the official Treasury wallet for this pending support.";
      } else if (code === "WRONG_MINT") {
        _supportNotice = "The transfer mint does not match the Treasury HOWL token for this pending support.";
      } else if (code === "RPC_UNAVAILABLE") {
        _supportNotice = "Verification is temporarily unavailable. Try again shortly.";
      } else {
        _supportNotice = String(
          (data && (data.message || data.reason || data.code))
            || (err && err.message)
            || "Verification is temporarily unavailable. Try again shortly."
        ).trim();
      }
    } finally {
      _checkingSupport = false;
      render(_state || buildStaticState());
    }
  }

  function normalizeSuccessSignal(item) {
    const src = item && typeof item === "object" ? item : {};
    return {
      signalId: String(src.signalId || src.signal_id || "").trim(),
      displayName: String(src.displayName || src.display_name || "Pack member").trim() || "Pack member",
      amountRaw: safeInt(src.amountRaw || src.amount_raw, 0),
      amountDisplay: String(src.amountDisplay || src.amount_display || "0 $HOWL").trim() || "0 $HOWL",
      txSignature: String(src.txSignature || src.tx_signature || "").trim(),
      txExplorerUrl: String(src.txExplorerUrl || src.tx_explorer_url || "").trim(),
      isPublic: src.isPublic == null ? true : !!src.isPublic,
      createdAt: safeInt(src.createdAt || src.created_at, 0),
      completedAt: safeInt(src.completedAt || src.completed_at, 0),
      uid: String(src.uid || "").trim(),
      productId: String(src.productId || src.product_id || "").trim().toLowerCase(),
      cardUrl: String(src.cardUrl || src.card_url || "").trim(),
      tier: String(src.tier || "none").trim().toLowerCase() || "none",
      tierLabel: String(src.tierLabel || src.tier_label || "No signal yet").trim() || "No signal yet",
      tierUnlocked: !!src.tierUnlocked,
      tierCardUrl: String(src.tierCardUrl || src.tier_card_url || "").trim(),
      milestoneUnlocked: !!src.milestoneUnlocked,
      milestoneLabels: Array.isArray(src.milestoneLabels) ? src.milestoneLabels.map((item) => String(item || "").trim()).filter(Boolean) : [],
      sideEffects: normalizeSideEffects(src.sideEffects || src.side_effects),
    };
  }

  function normalizeSideEffects(item) {
    const src = item && typeof item === "object" ? item : {};
    return {
      mailboxSent: !!src.mailboxSent,
      telegramCtaSent: !!src.telegramCtaSent,
      telegramCtaDigestReady: !!src.telegramCtaDigestReady,
    };
  }

  function shortSignature(value) {
    const text = String(value || "").trim();
    if (text.length <= 14) return text;
    return `${text.slice(0, 7)}...${text.slice(-7)}`;
  }

  function startPendingCountdown() {
    if (_pendingCountdownTimer) return;
    _pendingCountdownTimer = window.setInterval(syncPendingCountdownDom, 1000);
  }

  function stopPendingCountdown() {
    if (!_pendingCountdownTimer) return;
    window.clearInterval(_pendingCountdownTimer);
    _pendingCountdownTimer = 0;
  }

  function syncPendingCountdownDom() {
    if (!els.root) return;
    const row = _state && _state.pendingPayment ? _state.pendingPayment : null;
    const value = formatCountdown(row && row.expiresAt);
    els.root.querySelectorAll("[data-ht-countdown]").forEach((node) => {
      node.textContent = value;
    });
  }

  function formatCountdown(expiresAt) {
    const ts = safeInt(expiresAt, 0);
    if (!ts) return "Awaiting timer";
    const remain = Math.max(0, ts - Math.floor(Date.now() / 1000));
    if (remain <= 0) return "Expired";
    const minutes = Math.floor(remain / 60);
    const seconds = remain % 60;
    return `${minutes}:${String(seconds).padStart(2, "0")} remaining`;
  }

  async function copyText(text) {
    const value = String(text || "");
    if (!value) return false;

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch (_) {}

    try {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.setAttribute("readonly", "readonly");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      ta.style.pointerEvents = "none";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return !!ok;
    } catch (_) {
      return false;
    }
  }

  function toast(message) {
    const text = String(message || "").trim();
    if (!text) return;

    if (typeof window.toast === "function") {
      window.toast(text);
      return;
    }

    if (typeof window.showToast === "function") {
      window.showToast(text);
      return;
    }

    const t = document.createElement("div");
    t.className = "ht-toast";
    t.textContent = text;
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add("show"));
    setTimeout(() => {
      t.classList.remove("show");
      setTimeout(() => t.remove(), 180);
    }, 2200);
  }

  function lockScroll(lock) {
    document.body.style.overflow = lock ? "hidden" : "";
    document.body.style.touchAction = lock ? "none" : "";
  }

  function ensureDom() {
    if (_mounted && els.back && document.body.contains(els.back)) return;

    const back = document.createElement("div");
    back.id = ROOT_ID;
    back.className = "ht-back";
    back.style.display = "none";
    back.innerHTML = `
      <div class="ht-modal" id="howlTreasuryModal" role="dialog" aria-modal="true" aria-label="HOWL Treasury">
        <div class="ht-root" id="howlTreasuryRoot"></div>
      </div>
    `;

    document.body.appendChild(back);

    els.back = back;
    els.modal = back.querySelector("#howlTreasuryModal");
    els.root = back.querySelector("#howlTreasuryRoot");
    els.closeBtn = null;
    _mounted = true;
  }

  function injectCss() {
    if (document.getElementById(CSS_ID)) return;

    const style = document.createElement("style");
    style.id = CSS_ID;
    style.textContent = `
      .ht-back{
        position:fixed;
        inset:0;
        z-index:1200;
        background:rgba(3,8,12,.54);
        backdrop-filter:blur(10px);
        opacity:0;
        transition:opacity .18s ease;
      }
      .ht-back.show{ opacity:1; }
      .ht-modal{
        position:absolute;
        left:0;
        right:0;
        bottom:0;
        margin:0 auto;
        width:min(100%, 560px);
        max-height:min(calc(var(--vh, 1vh) * 100), 100dvh);
        padding:
          calc(18px + max(var(--ah-inset-top, 0px), env(safe-area-inset-top, 0px)))
          calc(12px + max(var(--ah-inset-right, 0px), env(safe-area-inset-right, 0px)))
          calc(12px + max(var(--ah-inset-bottom, 0px), env(safe-area-inset-bottom, 0px)))
          calc(12px + max(var(--ah-inset-left, 0px), env(safe-area-inset-left, 0px)));
        transform:translateY(18px);
        opacity:0;
        transition:transform .18s ease, opacity .18s ease;
      }
      .ht-modal.show{
        transform:translateY(0);
        opacity:1;
      }
      .ht-root{
        display:flex;
        flex-direction:column;
        border-radius:26px 26px 22px 22px;
        overflow:hidden;
        border:1px solid rgba(120,226,255,.18);
        background:
          radial-gradient(circle at top right, rgba(61,214,255,.12), transparent 36%),
          radial-gradient(circle at top left, rgba(255,176,74,.10), transparent 28%),
          linear-gradient(180deg, rgba(7,13,19,.98), rgba(7,11,16,.96));
        box-shadow:
          0 24px 64px rgba(0,0,0,.48),
          inset 0 1px 0 rgba(255,255,255,.05);
      }
      .ht-shell{
        display:flex;
        flex-direction:column;
        gap:14px;
        max-height:calc(
          min(calc(var(--vh, 1vh) * 100), 100dvh)
          - 30px
          - max(var(--ah-inset-top, 0px), env(safe-area-inset-top, 0px))
          - max(var(--ah-inset-bottom, 0px), env(safe-area-inset-bottom, 0px))
        );
        overflow:auto;
        padding:16px 12px calc(20px + max(var(--ah-inset-bottom, 0px), env(safe-area-inset-bottom, 0px)));
        color:#edf7ff;
        overscroll-behavior:contain;
        -webkit-overflow-scrolling:touch;
        scroll-padding-top:24px;
        scroll-padding-bottom:calc(32px + max(var(--ah-inset-bottom, 0px), env(safe-area-inset-bottom, 0px)));
      }
      .ht-hero{
        position:relative;
        overflow:hidden;
        min-height:236px;
        border-radius:24px;
        border:1px solid rgba(96,227,255,.18);
        background:#071117;
        box-shadow:
          0 24px 48px rgba(0,0,0,.28),
          inset 0 1px 0 rgba(255,255,255,.04);
      }
      .ht-hero-banner{
        position:absolute;
        inset:0;
        width:100%;
        height:100%;
        object-fit:cover;
        object-position:center;
      }
      .ht-hero-shade{
        position:absolute;
        inset:0;
        background:
          linear-gradient(180deg, rgba(3,9,13,.18) 0%, rgba(3,9,13,.42) 28%, rgba(4,8,12,.82) 100%),
          radial-gradient(circle at 22% 20%, rgba(80,230,255,.20), transparent 34%),
          radial-gradient(circle at 82% 18%, rgba(255,176,74,.14), transparent 26%);
      }
      .ht-hero-grid{
        position:relative;
        display:grid;
        grid-template-columns:1fr auto;
        gap:12px;
        min-height:236px;
        padding:14px;
        align-items:start;
      }
      .ht-hero-emblem-wrap{
        grid-column:1 / -1;
        display:flex;
        justify-content:center;
        margin-top:28px;
        pointer-events:none;
      }
      .ht-emblem-wrap{
        flex:0 0 auto;
        width:74px;
        height:74px;
        border-radius:22px;
        display:grid;
        place-items:center;
        background:
          linear-gradient(180deg, rgba(255,255,255,.10), rgba(255,255,255,.03)),
          rgba(7,18,24,.78);
        border:1px solid rgba(122,230,255,.26);
        box-shadow:
          0 0 0 1px rgba(122,230,255,.08),
          0 0 26px rgba(66,220,255,.18),
          0 16px 34px rgba(0,0,0,.28);
      }
      .ht-emblem{
        width:50px;
        height:50px;
        object-fit:contain;
      }
      .ht-heading{
        grid-column:1 / -1;
        min-width:0;
        align-self:end;
        padding-top:10px;
      }
      .ht-kicker,
      .ht-panel-kicker,
      .ht-note-title,
      .ht-milestone-kicker{
        font-size:10px;
        line-height:1.15;
        font-weight:800;
        letter-spacing:.14em;
        text-transform:uppercase;
        color:rgba(179,228,240,.72);
      }
      .ht-heading h2{
        margin:6px 0 0;
        font-size:29px;
        line-height:1.05;
        letter-spacing:.06em;
        text-shadow:0 10px 28px rgba(0,0,0,.44);
      }
      .ht-heading p{
        margin:6px 0 0;
        color:#e2f1f7;
        font-size:13px;
        line-height:1.45;
        max-width:260px;
      }
      .ht-heading .ht-chip-row{
        margin-top:12px;
      }
      .ht-close{
        flex:0 0 auto;
        width:40px;
        height:40px;
        border-radius:14px;
        justify-self:end;
        border:1px solid rgba(255,255,255,.14);
        background:rgba(7,14,19,.56);
        color:#f2f8ff;
        font-size:18px;
        font-weight:700;
        box-shadow:0 10px 22px rgba(0,0,0,.24);
        backdrop-filter:blur(10px);
      }
      .ht-chip-row{
        display:flex;
        flex-wrap:wrap;
        gap:8px;
      }
      .ht-chip,
      .ht-mini-chip{
        display:inline-flex;
        align-items:center;
        justify-content:center;
        min-height:24px;
        padding:4px 10px;
        border-radius:999px;
        border:1px solid rgba(255,255,255,.12);
        background:rgba(7,16,21,.58);
        color:#dff5ff;
        font-size:10px;
        font-weight:800;
        letter-spacing:.08em;
        text-transform:uppercase;
        white-space:nowrap;
        backdrop-filter:blur(10px);
      }
      .ht-chip.is-amber,
      .ht-mini-chip.is-amber{
        color:#ffe4b5;
        border-color:rgba(255,176,74,.28);
        background:rgba(255,176,74,.10);
      }
      .ht-mini-chip.is-muted{
        color:rgba(220,231,242,.72);
      }
      .ht-panel,
      .ht-note{
        border-radius:20px;
        border:1px solid rgba(255,255,255,.09);
        background:
          linear-gradient(180deg, rgba(255,255,255,.055), rgba(255,255,255,.028)),
          rgba(7,13,18,.84);
        box-shadow:inset 0 1px 0 rgba(255,255,255,.04);
      }
      .ht-panel{
        padding:14px;
      }
      .ht-panel-head{
        display:flex;
        align-items:flex-start;
        justify-content:space-between;
        gap:12px;
        flex-wrap:wrap;
      }
      .ht-panel-head > *{
        min-width:0;
      }
      .ht-panel h3{
        margin:4px 0 0;
        font-size:16px;
        line-height:1.2;
      }
      .ht-copy{
        margin:10px 0 0;
        color:#d4e3ea;
        font-size:13px;
        line-height:1.5;
      }
      .ht-copy-tight{
        margin-top:10px;
        color:#abc4d1;
      }
      .ht-wallet-block{
        margin-top:12px;
        padding:12px;
        border-radius:18px;
        background:
          linear-gradient(180deg, rgba(76,226,255,.10), rgba(255,255,255,.02)),
          linear-gradient(90deg, rgba(255,176,74,.06), transparent 42%),
          rgba(6,10,15,.70);
        border:1px solid rgba(76,226,255,.16);
        box-shadow:
          inset 0 1px 0 rgba(255,255,255,.04),
          0 0 18px rgba(76,226,255,.08);
      }
      .ht-wallet-label{
        font-size:11px;
        font-weight:700;
        color:rgba(194,224,236,.72);
        text-transform:uppercase;
        letter-spacing:.08em;
      }
      .ht-wallet-value{
        margin-top:8px;
        font-family:ui-monospace, SFMono-Regular, Consolas, monospace;
        font-size:12px;
        line-height:1.55;
        color:#f6fbff;
        word-break:break-word;
        overflow-wrap:anywhere;
      }
      .ht-actions{
        display:flex;
        flex-wrap:wrap;
        gap:10px;
        margin-top:12px;
      }
      .ht-explorer-link{
        display:inline-flex;
        align-items:center;
        gap:6px;
        margin-top:10px;
        color:#8fe8ff;
        font-size:12px;
        font-weight:700;
        line-height:1.4;
        text-decoration:none;
        overflow-wrap:anywhere;
      }
      .ht-explorer-link:hover,
      .ht-explorer-link:focus-visible{
        text-decoration:underline;
      }
      .ht-btn{
        flex:1 1 180px;
        min-width:0;
        min-height:42px;
        padding:0 14px;
        border-radius:14px;
        border:1px solid rgba(76,226,255,.24);
        background:linear-gradient(180deg, rgba(26,203,190,.22), rgba(10,112,126,.18));
        color:#effcff;
        font-size:12px;
        font-weight:800;
        letter-spacing:.08em;
        text-transform:uppercase;
        box-shadow:0 12px 24px rgba(0,0,0,.20), inset 0 1px 0 rgba(255,255,255,.05);
      }
      .ht-btn.is-disabled{
        border-color:rgba(255,255,255,.10);
        background:linear-gradient(180deg, rgba(255,255,255,.05), rgba(255,255,255,.03));
        color:rgba(217,228,236,.60);
        box-shadow:none;
      }
      .ht-grid{
        display:grid;
        gap:12px;
      }
      .ht-preset-grid{
        display:grid;
        grid-template-columns:repeat(3, minmax(0, 1fr));
        gap:10px;
        margin-top:12px;
      }
      .ht-preset-btn,
      .ht-toggle-btn{
        min-width:0;
        border-radius:16px;
        border:1px solid rgba(255,255,255,.10);
        background:rgba(8,15,20,.46);
        color:#e8f4fb;
      }
      .ht-preset-btn{
        display:grid;
        gap:4px;
        padding:12px 10px;
        text-align:left;
      }
      .ht-preset-btn span{
        font-size:12px;
        font-weight:800;
        letter-spacing:.06em;
        text-transform:uppercase;
      }
      .ht-preset-btn small{
        color:#b8d0dc;
        font-size:11px;
        line-height:1.35;
      }
      .ht-preset-btn.is-active,
      .ht-toggle-btn.is-active{
        border-color:rgba(76,226,255,.34);
        background:
          linear-gradient(180deg, rgba(33,206,197,.18), rgba(8,15,20,.58)),
          rgba(8,15,20,.56);
        box-shadow:0 0 0 1px rgba(76,226,255,.08), 0 0 22px rgba(76,226,255,.10);
      }
      .ht-custom-shell{
        display:flex;
        flex-direction:column;
        gap:8px;
        margin-top:10px;
        padding:12px;
        border-radius:18px;
        border:1px solid rgba(96,227,255,.14);
        background:rgba(5,12,18,.72);
      }
      .ht-custom-input{
        width:100%;
        min-height:46px;
        border-radius:14px;
        border:1px solid rgba(112,230,255,.18);
        background:rgba(4,10,15,.9);
        color:#edf7ff;
        padding:0 14px;
        font:600 15px/1.2 inherit;
        outline:none;
      }
      .ht-custom-input:focus{
        border-color:rgba(96,227,255,.48);
        box-shadow:0 0 0 1px rgba(96,227,255,.24);
      }
      .ht-custom-input::placeholder{
        color:rgba(214,234,245,.42);
      }
      .ht-toggle-shell{
        margin-top:12px;
      }
      .ht-support-note{
        margin-top:12px;
        padding:12px;
        border-radius:16px;
        border:1px solid rgba(255,176,74,.20);
        background:rgba(255,176,74,.08);
        color:#ffe2b2;
        font-size:12px;
        line-height:1.5;
      }
      .ht-toggle-row{
        display:grid;
        grid-template-columns:repeat(2, minmax(0, 1fr));
        gap:10px;
      }
      .ht-toggle-btn{
        min-height:40px;
        padding:0 12px;
        font-size:12px;
        font-weight:800;
        letter-spacing:.05em;
        text-transform:uppercase;
      }
      .ht-pending-shell{
        margin-top:10px;
      }
      .ht-success-shell{
        margin-top:10px;
      }
      .ht-pending-head{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:10px;
      }
      .ht-pending-title{
        font-size:15px;
        font-weight:800;
        color:#eef7ff;
      }
      .ht-pending-chip{
        flex:0 0 auto;
        padding:5px 9px;
        border-radius:999px;
        border:1px solid rgba(255,176,74,.24);
        background:rgba(255,176,74,.10);
        color:#ffe1af;
        font-size:10px;
        font-weight:800;
        letter-spacing:.08em;
        text-transform:uppercase;
      }
      .ht-field-grid{
        display:grid;
        gap:10px;
        margin-top:12px;
      }
      .ht-field-block{
        padding:12px;
        border-radius:18px;
        border:1px solid rgba(76,226,255,.14);
        background:
          linear-gradient(180deg, rgba(76,226,255,.08), rgba(255,255,255,.02)),
          rgba(6,10,15,.60);
      }
      .ht-field-value{
        margin-top:8px;
        color:#f5fbff;
        font-family:ui-monospace, SFMono-Regular, Consolas, monospace;
        font-size:12px;
        line-height:1.55;
        word-break:break-word;
        overflow-wrap:anywhere;
      }
      .ht-countdown-row{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:12px;
        flex-wrap:wrap;
        margin-top:12px;
        color:#d4e2ea;
        font-size:12px;
      }
      .ht-countdown-row strong{
        color:#ffe1aa;
        font-size:12px;
        font-weight:800;
        white-space:nowrap;
      }
      .ht-empty{
        margin-top:10px;
        padding:14px;
        border-radius:16px;
        border:1px dashed rgba(122,230,255,.20);
        background:rgba(8,15,20,.42);
        color:#cfe0e8;
        font-size:13px;
        line-height:1.5;
      }
      .ht-feed-row,
      .ht-signal-card,
      .ht-leader-row{
        margin-top:10px;
        padding:12px;
        border-radius:16px;
        border:1px solid rgba(255,255,255,.08);
        background:rgba(7,12,18,.44);
      }
      .ht-feed-title,
      .ht-signal-title,
      .ht-leader-name{
        font-size:14px;
        font-weight:800;
        color:#eef7ff;
      }
      .ht-feed-copy,
      .ht-signal-copy,
      .ht-leader-tier{
        margin-top:6px;
        color:#cedde7;
        font-size:12px;
        line-height:1.45;
      }
      .ht-signal-head{
        display:flex;
        align-items:flex-start;
        justify-content:space-between;
        gap:12px;
      }
      .ht-signal-tier{
        margin-top:6px;
        color:#eef7ff;
        font-size:16px;
        font-weight:800;
        line-height:1.2;
      }
      .ht-signal-total{
        color:#ffe1aa;
        font-size:14px;
        font-weight:800;
        text-align:right;
      }
      .ht-signal-metrics,
      .ht-board-stats{
        display:grid;
        gap:10px;
        margin-top:12px;
      }
      .ht-signal-metric,
      .ht-board-stat{
        min-width:0;
        padding:12px;
        border-radius:16px;
        border:1px solid rgba(255,255,255,.08);
        background:rgba(7,12,18,.40);
      }
      .ht-signal-metric span,
      .ht-board-stat span{
        display:block;
        color:rgba(194,224,236,.72);
        font-size:11px;
        font-weight:700;
        letter-spacing:.06em;
        text-transform:uppercase;
      }
      .ht-signal-metric strong,
      .ht-board-stat strong{
        display:block;
        margin-top:8px;
        color:#eef7ff;
        font-size:14px;
        line-height:1.3;
        overflow-wrap:anywhere;
      }
      .ht-signal-progress-head,
      .ht-board-progress-head{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:12px;
        margin-top:12px;
        color:#d4e2ea;
        font-size:12px;
      }
      .ht-signal-progress{
        margin-top:10px;
        height:8px;
        border-radius:999px;
        background:rgba(255,255,255,.08);
        overflow:hidden;
        box-shadow:inset 0 1px 2px rgba(0,0,0,.35);
      }
      .ht-signal-progress span{
        display:block;
        height:100%;
        border-radius:inherit;
        background:linear-gradient(90deg, rgba(76,226,255,.9), rgba(255,176,74,.88));
        box-shadow:0 0 12px rgba(76,226,255,.18);
      }
      .ht-inline-badge{
        display:inline-flex;
        align-items:center;
        min-height:18px;
        margin-left:6px;
        padding:2px 7px;
        border-radius:999px;
        border:1px solid rgba(255,176,74,.24);
        background:rgba(255,176,74,.10);
        color:#ffe1b0;
        font-size:9px;
        letter-spacing:.08em;
        text-transform:uppercase;
        vertical-align:middle;
      }
      .ht-milestones{
        display:grid;
        gap:10px;
        margin-top:12px;
      }
      .ht-milestone{
        padding:13px;
        border-radius:18px;
        border:1px solid rgba(255,255,255,.08);
        background:
          linear-gradient(180deg, rgba(255,255,255,.04), rgba(255,255,255,.02)),
          rgba(7,12,18,.44);
      }
      .ht-milestone.is-locked{
        border-color:rgba(255,255,255,.08);
      }
      .ht-milestone.is-active{
        border-color:rgba(76,226,255,.18);
        box-shadow:0 0 0 1px rgba(76,226,255,.04);
      }
      .ht-milestone.is-completed{
        border-color:rgba(255,176,74,.20);
        box-shadow:0 0 0 1px rgba(255,176,74,.05), 0 0 18px rgba(255,176,74,.08);
      }
      .ht-milestone-head{
        display:flex;
        align-items:flex-start;
        justify-content:space-between;
        gap:10px;
      }
      .ht-milestone-title{
        font-size:14px;
        font-weight:800;
        color:#eef7ff;
      }
      .ht-milestone-value{
        font-size:12px;
        font-weight:800;
        color:#ffd89e;
        letter-spacing:.08em;
      }
      .ht-milestone-copy{
        margin:8px 0 0;
        color:#cedde7;
        font-size:12px;
        line-height:1.45;
      }
      .ht-milestone-metric{
        margin-top:10px;
        color:rgba(185,206,218,.72);
        font-size:11px;
        letter-spacing:.08em;
        text-transform:uppercase;
      }
      .ht-milestone-progress{
        margin-top:10px;
        height:8px;
        border-radius:999px;
        background:rgba(255,255,255,.08);
        overflow:hidden;
        box-shadow:inset 0 1px 2px rgba(0,0,0,.35);
      }
      .ht-milestone-progress span{
        display:block;
        height:100%;
        border-radius:inherit;
        background:linear-gradient(90deg, rgba(76,226,255,.9), rgba(255,176,74,.88));
        box-shadow:0 0 12px rgba(76,226,255,.18);
      }
      .ht-board-milestones{
        margin-top:12px;
      }
      .ht-board-pill-row{
        display:flex;
        flex-wrap:wrap;
        gap:8px;
        margin-top:10px;
      }
      .ht-board-pill{
        display:inline-flex;
        align-items:center;
        min-height:22px;
        padding:4px 10px;
        border-radius:999px;
        border:1px solid rgba(255,176,74,.24);
        background:rgba(255,176,74,.10);
        color:#ffe1b0;
        font-size:10px;
        font-weight:800;
        letter-spacing:.06em;
        text-transform:uppercase;
      }
      .ht-card-shell{
        display:grid;
        gap:12px;
        margin-top:12px;
      }
      .ht-event-list{
        display:grid;
        gap:12px;
        margin-top:12px;
      }
      .ht-event-card{
        display:grid;
        gap:12px;
        padding:12px;
        border-radius:18px;
        border:1px solid rgba(111,201,238,.16);
        background:
          linear-gradient(180deg, rgba(70,134,164,.12), rgba(7,13,18,.12)),
          rgba(5,10,14,.72);
      }
      .ht-event-media-shell{
        position:relative;
        width:100%;
      }
      .ht-event-media{
        width:100%;
        height:clamp(185px, 60vw, 285px);
        min-height:132px;
        border-radius:16px;
        border:1px solid rgba(255,255,255,.08);
        background:rgba(5,10,14,.66);
        object-fit:contain;
        display:block;
      }
      .ht-event-media-fallback{
        display:grid;
        place-items:center;
        min-height:132px;
        padding:18px;
        border-radius:16px;
        border:1px solid rgba(255,255,255,.08);
        background:
          radial-gradient(circle at top, rgba(121,219,255,.18), transparent 58%),
          linear-gradient(180deg, rgba(255,255,255,.05), rgba(255,255,255,.02)),
          rgba(8,14,20,.9);
        color:#d7edf5;
        text-transform:uppercase;
        letter-spacing:.16em;
        font-size:11px;
        font-weight:800;
      }
      .ht-event-media-shell .ht-event-media-fallback{
        display:none;
      }
      .ht-event-media-shell.is-fallback .ht-event-media{
        display:none;
      }
      .ht-event-media-shell.is-fallback .ht-event-media-fallback{
        display:grid;
      }
      .ht-event-body{
        display:grid;
        gap:10px;
      }
      .ht-event-head{
        display:flex;
        align-items:flex-start;
        justify-content:space-between;
        gap:12px;
        flex-wrap:wrap;
      }
      .ht-event-title{
        font-size:16px;
        line-height:1.2;
        font-weight:800;
        letter-spacing:.05em;
        color:#f2f9ff;
      }
      .ht-event-meta{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:10px;
        flex-wrap:wrap;
        color:#b8d0dc;
        font-size:12px;
        line-height:1.4;
      }
      .ht-event-contents{
        display:flex;
        flex-wrap:wrap;
        gap:8px;
      }
      .ht-card-preview{
        width:100%;
        max-width:100%;
        height:auto;
        display:block;
        border-radius:16px;
        border:1px solid rgba(255,255,255,.08);
        object-fit:cover;
        background:rgba(5,10,14,.66);
      }
      .ht-card-copy{
        display:grid;
        gap:6px;
        color:#eef7ff;
        font-size:14px;
        font-weight:800;
      }
      .ht-card-copy span{
        color:#cedee8;
        font-size:12px;
        font-weight:500;
        line-height:1.5;
      }
      .ht-leaderboard{
        display:grid;
        gap:10px;
        margin-top:12px;
      }
      .ht-leader-row{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:12px;
      }
      .ht-leader-row.is-current{
        border-color:rgba(76,226,255,.20);
        box-shadow:0 0 0 1px rgba(76,226,255,.05);
      }
      .ht-leader-rank{
        flex:0 0 auto;
        min-width:38px;
        color:rgba(194,224,236,.72);
        font-size:11px;
        font-weight:800;
        letter-spacing:.06em;
      }
      .ht-leader-copy{
        min-width:0;
        flex:1 1 auto;
      }
      .ht-leader-amount{
        flex:0 1 auto;
        color:#ffe1aa;
        font-size:13px;
        font-weight:800;
        text-align:right;
        overflow-wrap:anywhere;
      }
      .ht-note{
        padding:14px;
      }
      .ht-note p{
        margin:8px 0 0;
        color:#d6e3ea;
        font-size:13px;
        line-height:1.55;
      }
      .ht-toast{
        position:fixed;
        left:50%;
        bottom:calc(18px + max(var(--ah-inset-bottom, 0px), env(safe-area-inset-bottom, 0px)));
        transform:translate(-50%, 8px);
        padding:10px 14px;
        border-radius:999px;
        background:rgba(8,14,20,.92);
        border:1px solid rgba(76,226,255,.18);
        color:#f2fbff;
        font-size:12px;
        line-height:1.2;
        box-shadow:0 12px 28px rgba(0,0,0,.28);
        opacity:0;
        transition:opacity .18s ease, transform .18s ease;
        z-index:1210;
        pointer-events:none;
      }
      .ht-toast.show{
        opacity:1;
        transform:translate(-50%, 0);
      }
      @media (min-width: 640px){
        .ht-modal{
          top:0;
          bottom:0;
          display:flex;
          align-items:center;
        }
        .ht-shell{
          max-height:calc(min(calc(var(--vh, 1vh) * 100), 100dvh) - 48px);
        }
        .ht-grid{
          grid-template-columns:repeat(2, minmax(0, 1fr));
        }
        .ht-board-stats,
        .ht-signal-metrics{
          grid-template-columns:repeat(2, minmax(0, 1fr));
        }
      }
      @media (max-width: 420px){
        .ht-modal{
          padding-top:calc(24px + max(var(--ah-inset-top, 0px), env(safe-area-inset-top, 0px)));
        }
        .ht-shell{ padding:18px 14px calc(20px + max(var(--ah-inset-bottom, 0px), env(safe-area-inset-bottom, 0px))); }
        .ht-hero{ min-height:224px; }
        .ht-hero-grid{ min-height:224px; padding:12px; }
        .ht-hero-emblem-wrap{ margin-top:24px; }
        .ht-emblem-wrap{ width:66px; height:66px; }
        .ht-emblem{ width:44px; height:44px; }
        .ht-heading h2{ font-size:24px; }
        .ht-panel{ padding:13px; }
        .ht-wallet-value{ font-size:12px; }
        .ht-preset-grid{
          grid-template-columns:1fr;
        }
        .ht-btn{ width:100%; }
        .ht-pending-head,
        .ht-signal-head,
        .ht-board-progress-head{
          flex-direction:column;
          align-items:flex-start;
        }
        .ht-leader-row{
          align-items:flex-start;
        }
        .ht-leader-amount{
          width:100%;
          text-align:left;
        }
      }
    `;

    style.textContent += `
      .ht-shell>*{flex-shrink:0}
      .ht-hero{min-height:0}
      .ht-hero-grid{min-height:0;gap:8px;padding:14px}
      .ht-hero-emblem-wrap{margin-top:8px}
      .ht-heading{padding-top:3px}
      .ht-heading .ht-chip-row{margin-top:6px}
      .ht-intro{color:#d4dfe5;line-height:1.45;font-size:13px;margin:0 3px}
      .ht-event-card{padding:10px;gap:10px;background:linear-gradient(160deg,#222a30,#0e151b);border:1px solid #626052}
      .ht-event-title{letter-spacing:.025em;font-size:17px}
      .ht-price{color:#f0cf8b;font-size:17px}
      .ht-event-contents{display:grid;gap:5px;list-style:none;padding:0;margin:0;color:#e2e8eb;font-size:13px;line-height:1.4}
      .ht-event-contents li::before{content:"◆";color:#c9a86d;font-size:10px;margin-right:8px}
      .ht-secondary>summary{cursor:pointer;min-height:44px;display:flex;align-items:center;justify-content:space-between;gap:10px;color:#e5edf1;font-weight:700}
      .ht-secondary>summary::before{content:"+";color:#e7cc91;font-size:18px}
      .ht-secondary[open]>summary::before{content:"−"}
      .ht-summary-note{font-size:11px;color:#b8ccd3;letter-spacing:.04em;margin-left:auto}
      .ht-btn{min-height:44px}
      .ht-close{min-height:44px;min-width:44px}
      .ht-secondary .ht-grid{grid-template-columns:1fr}
      @media(prefers-reduced-motion:reduce){.ht-back,.ht-modal,.ht-toast{transition:none}}
    `;
    document.head.appendChild(style);
  }

  HowlTreasury.init = init;
  HowlTreasury.open = open;
  HowlTreasury.close = close;
  HowlTreasury.refresh = refresh;
  HowlTreasury.renderPending = renderPending;
  HowlTreasury.renderSuccess = renderSuccess;
  HowlTreasury.renderRecentSignals = renderRecentSignals;
  HowlTreasury.renderLeaderboard = renderLeaderboard;
  HowlTreasury.renderMilestones = renderMilestones;
  HowlTreasury.renderVisualCard = renderVisualCard;

  window.HowlTreasury = HowlTreasury;
})();
