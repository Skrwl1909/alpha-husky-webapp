// js/inventory.js — UNEQUIPPED ONLY (clean)
// Inventory modal shows ONLY items available in inventory (not equipped).
// Equipped management (UNEQ/UPGRADE) should live in Equipped panel.

window.Inventory = {
  items: [],
  activeEffects: [],
  equipped: {}, // unused here now (kept for compatibility)
  equippedBySlot: {},
  resources: { bones: 0, scrap: 0, rune_dust: 0 },
  currentTab: "all",
  _tgBackHandler: null,

  // ✅ nav-stack integration
  _navId: "inventory",
  _navRegistered: false,
  _backLock: false,

  // ---- small utils ----
  _mkRunId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  },

  _salvageYieldByRarity: {
    common: { scrap: 1, rune_dust: 0 },
    uncommon: { scrap: 2, rune_dust: 0 },
    rare: { scrap: 4, rune_dust: 1 },
    epic: { scrap: 8, rune_dust: 2 },
    legendary: { scrap: 16, rune_dust: 4 },
    mythic: { scrap: 24, rune_dust: 6 },
  },

  _salvageReasonText(reason, name = "item") {
    const r = String(reason || "").trim();
    const label = String(name || "item");
    const map = {
      instance_salvage_unavailable: "Salvage is temporarily unavailable for this equipment.",
      locked_item: `${label} is locked and cannot be salvaged.`,
      equipped_item: `${label} is equipped and cannot be salvaged.`,
      slot_pet_blocked: `Pet slot items cannot be salvaged.`,
      slot_rune_blocked: `Rune items cannot be salvaged.`,
      slot_badge_blocked: `Badge items cannot be salvaged.`,
      moonstone_orb_blocked: `Moonstone Orb cannot be salvaged.`,
      type_consumable_blocked: `Consumables cannot be salvaged.`,
      type_box_blocked: `Boxes cannot be salvaged.`,
      type_material_blocked: `Materials cannot be salvaged.`,
      type_materials_blocked: `Materials cannot be salvaged.`,
      type_shard_blocked: `Shards cannot be salvaged.`,
      type_shards_blocked: `Shards cannot be salvaged.`,
      type_cosmetic_blocked: `Cosmetics cannot be salvaged.`,
      type_status_blocked: `Status items cannot be salvaged.`,
      type_support_blocked: `Support items cannot be salvaged.`,
      type_holder_blocked: `Holder items cannot be salvaged.`,
      type_founder_blocked: `Founder items cannot be salvaged.`,
      type_exclusive_blocked: `Exclusive items cannot be salvaged.`,
      category_consumable_blocked: `Consumables cannot be salvaged.`,
      category_box_blocked: `Boxes cannot be salvaged.`,
      category_material_blocked: `Materials cannot be salvaged.`,
      category_materials_blocked: `Materials cannot be salvaged.`,
      category_shard_blocked: `Shards cannot be salvaged.`,
      category_shards_blocked: `Shards cannot be salvaged.`,
      category_cosmetic_blocked: `Cosmetics cannot be salvaged.`,
      category_status_blocked: `Status items cannot be salvaged.`,
      category_support_blocked: `Support items cannot be salvaged.`,
      category_holder_blocked: `Holder items cannot be salvaged.`,
      category_founder_blocked: `Founder items cannot be salvaged.`,
      category_exclusive_blocked: `Exclusive items cannot be salvaged.`,
      exclusive_flag_blocked: `Exclusive items cannot be salvaged.`,
      founder_flag_blocked: `Founder items cannot be salvaged.`,
      holder_flag_blocked: `Holder items cannot be salvaged.`,
      supporter_flag_blocked: `Support items cannot be salvaged.`,
      support_flag_blocked: `Support items cannot be salvaged.`,
      not_salvageable_slot: `${label} cannot be salvaged.`,
      not_salvageable_type: `${label} cannot be salvaged.`,
      not_salvageable_rarity: `${label} cannot be salvaged.`,
      unknown_item: `${label} cannot be salvaged.`,
      malformed_item: `${label} cannot be salvaged.`,
      not_owned: `${label} is no longer in inventory.`,
      ledger_error: `Salvage failed. Please try again.`,
    };
    return map[r] || `${label} cannot be salvaged.`;
  },

  _toast(msg) {
    try {
      if (window.toast) return window.toast(msg);
      if (window.T?.toast) return window.T.toast(msg);
    } catch (_) {}
    try {
      Telegram?.WebApp?.showAlert?.(String(msg));
    } catch (_) {
      console.log("[toast]", msg);
    }
  },

  _showProgressToast(config, fallbackText) {
    const input = (config && typeof config === "object") ? config : {};
    try {
      if (window.AlphaToast && typeof window.AlphaToast.showProgressSummary === "function") {
        if (window.AlphaToast.showProgressSummary({
          type: input.type || "success",
          title: input.title || "Inventory Updated",
          lines: Array.isArray(input.lines) ? input.lines.filter(Boolean) : [],
          message: input.message || "",
          meta: input.meta || "",
          ttl: input.ttl || 3800,
        })) {
          return true;
        }
      }
    } catch (_) {}
    if (fallbackText) this._toast(fallbackText);
    return false;
  },

  _pushProgressLine(lines, text) {
    const safe = String(text || "").replace(/\s+/g, " ").trim();
    if (!safe || lines.includes(safe)) return;
    lines.push(safe);
  },

  _buildSalvageToastLines(source, options = {}) {
    const payload = (source && typeof source === "object") ? source : {};
    const lines = [];
    const count = this._toInt(options.salvagedCount ?? payload.quantity ?? payload.qty ?? payload.count, 0);
    if (count > 0) this._pushProgressLine(lines, `Salvaged ${count} items`);
    const scrap = this._toInt(payload.scrap ?? payload.resources?.scrap ?? payload.reward?.scrap ?? payload.rewards?.scrap, 0);
    const runeDust = this._toInt(payload.rune_dust ?? payload.runeDust ?? payload.resources?.rune_dust ?? payload.reward?.rune_dust ?? payload.rewards?.rune_dust, 0);
    if (scrap > 0) this._pushProgressLine(lines, `Scrap +${scrap}`);
    if (runeDust > 0) this._pushProgressLine(lines, `Rune Dust +${runeDust}`);
    const signalDelta = this._toInt(payload.signalPowerDelta ?? payload.signal_power_delta ?? payload.progression?.signalPowerDelta ?? payload.progression_v1?.signalPowerDelta, 0);
    if (signalDelta > 0) this._pushProgressLine(lines, `Signal Power +${signalDelta}`);
    if (!lines.length) {
      const fallback = String(options.fallbackText || payload.message || "").trim();
      if (fallback) this._pushProgressLine(lines, fallback);
    }
    return lines;
  },

  _perfAction(name, startedAt) {
    try { window.__ahPerf?.action?.(name, startedAt); } catch (_) {}
  },

  _esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  },

  _safeText(value, fallback = "") {
    const text = String(value ?? "").trim();
    return text || String(fallback || "");
  },

  _toInt(value, fallback = 0) {
    const num = Number(value);
    return Number.isFinite(num) ? Math.trunc(num) : Math.trunc(Number(fallback) || 0);
  },

  _qty(item) {
    return Math.max(
      1,
      this._toInt(
        item?.quantity ?? item?.amount ?? item?.stackQty ?? item?.qty ?? 1,
        1
      )
    );
  },

  _rarityMeta(rarity) {
    if (window.AHItemPresentation) return window.AHItemPresentation.rarity(rarity);
    const key = String(rarity || "common").toLowerCase();
    const meta = {
      common: { color: "#9aa0aa", glow: "rgba(154,160,170,.28)", label: "Common" },
      uncommon: { color: "#5fe3a1", glow: "rgba(95,227,161,.30)", label: "Uncommon" },
      rare: { color: "#64b5ff", glow: "rgba(100,181,255,.30)", label: "Rare" },
      epic: { color: "#b286ff", glow: "rgba(178,134,255,.30)", label: "Epic" },
      legendary: { color: "#ffd76a", glow: "rgba(255,215,106,.34)", label: "Legendary" },
      mythic: { color: "#ff79c8", glow: "rgba(255,121,200,.32)", label: "Mythic" },
    }[key];
    return { key: meta ? key : "unknown", ...(meta || { color: "#9aa0aa", glow: "rgba(154,160,170,.28)", label: this._safeText(rarity, "Common") }) };
  },

  _statLabel(key) {
    const norm = String(key || "").trim().toLowerCase();
    const map = {
      strength: "STR",
      str: "STR",
      defense: "DEF",
      def: "DEF",
      vitality: "VIT",
      vit: "VIT",
      agility: "AGI",
      agi: "AGI",
      intelligence: "INT",
      int: "INT",
      luck: "LCK",
      hp: "HP",
      dmg: "DMG",
      atk: "ATK",
      crit_chance: "CRIT",
      crit_dmg: "CRIT DMG",
      dodge: "DODGE",
      speed: "SPD",
    };
    return map[norm] || String(key || "").slice(0, 12).toUpperCase();
  },

  _normalizeStats(stats) {
    const src = (stats && typeof stats === "object") ? stats : {};
    const out = {};
    for (const [k, v] of Object.entries(src)) {
      const num = Number(v);
      if (!Number.isFinite(num)) continue;
      out[String(k)] = Math.trunc(num);
    }
    return out;
  },

  _orderedStatKeys(statsA, statsB = {}) {
    const pref = ["hp", "strength", "str", "defense", "def", "vitality", "vit", "agility", "agi", "intelligence", "int", "luck", "dmg", "atk", "crit_chance", "crit_dmg", "dodge", "speed"];
    const prefIdx = new Map(pref.map((k, i) => [k, i]));
    return Array.from(new Set([...Object.keys(statsA || {}), ...Object.keys(statsB || {})])).sort((a, b) => {
      const ia = prefIdx.has(String(a).toLowerCase()) ? prefIdx.get(String(a).toLowerCase()) : 999;
      const ib = prefIdx.has(String(b).toLowerCase()) ? prefIdx.get(String(b).toLowerCase()) : 999;
      if (ia !== ib) return ia - ib;
      return String(a).localeCompare(String(b));
    });
  },

  _fmtDelta(value) {
    const num = this._toInt(value, 0);
    if (num > 0) return `+${num}`;
    if (num < 0) return `${num}`;
    return "0";
  },

  _deltaTone(value) {
    const num = this._toInt(value, 0);
    if (num > 0) return { bg: "rgba(80, 220, 160, .14)", fg: "#7ef2bf", border: "rgba(80,220,160,.28)" };
    if (num < 0) return { bg: "rgba(255, 99, 132, .14)", fg: "#ff98ac", border: "rgba(255,99,132,.26)" };
    return { bg: "rgba(255,255,255,.06)", fg: "#c8cfdb", border: "rgba(255,255,255,.08)" };
  },

  _itemDescription(item) {
    return this._safeText(
      item?.description || item?.desc || item?.flavor || item?.usedFor,
      ""
    );
  },

  _excerpt(text, maxLen = 78) {
    const raw = this._safeText(text, "");
    if (!raw || raw.length <= maxLen) return raw;
    return `${raw.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
  },

  _useMeta(item) {
    return (item && typeof item.useMeta === "object" && item.useMeta) ? item.useMeta : {};
  },

  _activeEffectsFromResponse(res) {
    return Array.isArray(res?.activeEffects) ? res.activeEffects : [];
  },

  _effectPill(effect) {
    const label = this._safeText(effect?.name, "Effect");
    const desc = this._safeText(effect?.description, label);
    const uses = this._toInt(effect?.remainingUses, 0);
    const remain = this._toInt(effect?.remainingSec, 0);
    let tail = "";
    if (uses > 0) tail = `${uses} use${uses === 1 ? "" : "s"} left`;
    else if (remain > 0) tail = `${remain}s left`;

    return `
      <div style="padding:10px 12px;border-radius:16px;background:linear-gradient(180deg,rgba(20,32,48,.96),rgba(10,17,28,.94));border:1px solid rgba(126,198,255,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.04);">
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;">
          <div style="min-width:0;">
            <div style="font-size:12px;font-weight:900;color:#f2f8ff;letter-spacing:.03em;">${this._esc(label)}</div>
            <div style="margin-top:4px;font-size:11px;line-height:1.45;color:#bcd4ea;">${this._esc(desc)}</div>
          </div>
          ${tail ? `<div style="flex:0 0 auto;padding:5px 8px;border-radius:999px;background:rgba(126,198,255,.12);border:1px solid rgba(126,198,255,.18);font-size:10px;font-weight:800;color:#dff4ff;">${this._esc(tail)}</div>` : ""}
        </div>
      </div>
    `;
  },

  _renderActiveEffectsPanel() {
    const host = document.getElementById("inventoryEffectsPanel");
    if (!host) return;

    const effects = Array.isArray(this.activeEffects) ? this.activeEffects : [];
    if (!effects.length) {
      host.style.display = "none";
      host.innerHTML = "";
      return;
    }

    host.style.display = "block";
    host.innerHTML = `
      <div style="margin:0 0 16px 0;padding:14px;border-radius:20px;background:linear-gradient(180deg,rgba(18,28,44,.94),rgba(8,13,23,.92));border:1px solid rgba(126,198,255,.14);box-shadow:inset 0 1px 0 rgba(255,255,255,.04),0 16px 30px rgba(0,0,0,.18);">
        <div style="font-size:11px;letter-spacing:.7px;color:#8fb9dd;text-transform:uppercase;margin-bottom:10px;">Active Effects</div>
        <div style="display:grid;gap:8px;">${effects.map((effect) => this._effectPill(effect)).join("")}</div>
      </div>
    `;
  },

  _handleRedirectTarget(target, message) {
    const key = this._safeText(target, "").toLowerCase();
    if (key === "pet_passive") {
      try { window.MyPets?.open?.(); } catch (_) {}
      if (message) this._toast(message);
      return true;
    }
    return false;
  },


  _isOpenableBox(itemOrKey) {
    const key = typeof itemOrKey === "string"
      ? itemOrKey
      : (itemOrKey?.key || itemOrKey?.item_key || itemOrKey?.item || "");
    return ["mystery_box", "premium_box"].includes(String(key || "").trim().toLowerCase());
  },

  _boxOwnedCount(key) {
    const item = this.findByKey(key);
    return item ? this._qty(item) : 0;
  },

  _boxMood(key) {
    return String(key || "").toLowerCase() === "premium_box"
      ? {
          bg: "radial-gradient(circle at 50% 0%,rgba(255,215,106,.18),transparent 34%),linear-gradient(180deg,rgba(21,19,31,.98),rgba(7,9,18,.98))",
          border: "rgba(255,215,106,.30)",
          glow: "0 26px 72px rgba(255,177,66,.20)",
          accent: "#ffd76a",
        }
      : {
          bg: "radial-gradient(circle at 50% 0%,rgba(85,214,255,.16),transparent 34%),linear-gradient(180deg,rgba(15,24,34,.98),rgba(7,10,18,.98))",
          border: "rgba(126,198,255,.24)",
          glow: "0 24px 62px rgba(62,184,255,.16)",
          accent: "#7fdcff",
        };
  },

  _rewardTone(reward) {
    const notable = !!reward?.notable;
    const chip = this._safeText(reward?.chip, "Reward");
    if (notable) return { bg: "rgba(255,215,106,.14)", border: "rgba(255,215,106,.34)", fg: "#ffe59a", chip };
    if (chip === "Shards") return { bg: "rgba(126,198,255,.12)", border: "rgba(126,198,255,.24)", fg: "#dff4ff", chip };
    if (chip === "Material" || chip === "Resource") return { bg: "rgba(95,227,161,.12)", border: "rgba(95,227,161,.23)", fg: "#c9ffe6", chip };
    return { bg: "rgba(255,255,255,.07)", border: "rgba(255,255,255,.12)", fg: "#edf4ff", chip };
  },

  _boxRevealButtons(reveal, pending = false) {
    const key = this._safeText(reveal?.boxKey, "");
    const remaining = this._toInt(reveal?.remaining, 0);
    const batchMax = Math.max(1, this._toInt(reveal?.batchMax, 20));
    const openAllLabel = this._safeText(reveal?.openAllLabel, remaining > batchMax ? `Open up to ${batchMax}` : "Open all");
    const disabled = pending ? "disabled" : "";
    const cursor = pending ? "default" : "pointer";
    return `
      <button type="button" onclick="Inventory.closeBoxReveal()" style="flex:1 1 110px;padding:13px 14px;border-radius:14px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.08);color:#edf4ff;font-weight:900;cursor:pointer;">Continue</button>
      ${remaining >= 1 ? `<button type="button" ${disabled} onclick="Inventory.openAnotherBox('${this._esc(key)}')" style="flex:1 1 140px;padding:13px 14px;border-radius:14px;border:none;background:linear-gradient(180deg,#7fdcff,#2d8dff);color:#06111c;font-weight:950;cursor:${cursor};opacity:${pending ? '.68' : '1'};">${pending ? 'Opening...' : 'Open another'}</button>` : ""}
      ${remaining > 1 ? `<button type="button" ${disabled} onclick="Inventory.openAllBoxes('${this._esc(key)}')" style="flex:1 1 130px;padding:13px 14px;border-radius:14px;border:1px solid rgba(255,215,106,.34);background:rgba(255,215,106,.13);color:#ffe59a;font-weight:950;cursor:${cursor};opacity:${pending ? '.68' : '1'};">${pending ? 'Opening...' : this._esc(openAllLabel)}</button>` : ""}
    `;
  },

  _renderBoxReveal(reveal, pending = false) {
    const data = (reveal && typeof reveal === "object") ? reveal : {};
    const key = this._safeText(data.boxKey, "mystery_box");
    const mood = this._boxMood(key);
    const rewards = Array.isArray(data.rewards) ? data.rewards : [];
    const lines = Array.isArray(data.lines) ? data.lines : [];
    const fallbackRewards = rewards.length ? rewards : lines.map((line) => ({ name: line, quantity: 1, chip: "Reward", line }));
    const rewardCards = fallbackRewards.map((reward) => {
      const tone = this._rewardTone(reward);
      const name = this._safeText(reward?.name || reward?.line, "Reward");
      const qty = this._toInt(reward?.quantity, 1);
      const qtyText = qty > 1 ? `x${qty}` : "x1";
      return `
        <div style="padding:14px;border-radius:16px;background:${tone.bg};border:1px solid ${tone.border};box-shadow:inset 0 1px 0 rgba(255,255,255,.05);">
          <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;">
            <div style="min-width:0;">
              <div style="font-size:18px;line-height:1.15;font-weight:950;color:${tone.fg};word-break:break-word;">${this._esc(name)}</div>
              <div style="margin-top:8px;display:inline-flex;padding:5px 9px;border-radius:999px;background:rgba(0,0,0,.18);border:1px solid rgba(255,255,255,.10);font-size:10px;font-weight:900;text-transform:uppercase;color:#d8e8f8;letter-spacing:.45px;">${this._esc(tone.chip)}</div>
            </div>
            <div style="flex:0 0 auto;font-size:18px;font-weight:950;color:#fff;">${this._esc(qtyText)}</div>
          </div>
        </div>
      `;
    }).join("");

    return `
      <div id="boxRevealOverlay" onclick="if(event.target===this) Inventory.closeBoxReveal()" style="position:fixed;inset:0;z-index:16000;display:flex;align-items:flex-end;justify-content:center;padding:16px;background:rgba(3,6,12,.78);backdrop-filter:blur(10px);">
        <div role="dialog" aria-modal="true" style="width:min(520px,100%);max-height:86vh;overflow:auto;border-radius:26px 26px 20px 20px;background:${mood.bg};border:1px solid ${mood.border};box-shadow:${mood.glow},0 24px 70px rgba(0,0,0,.52);animation:ahBoxRevealIn .18s ease-out;">
          <style>
            @keyframes ahBoxRevealIn { from { opacity:.4; transform:translateY(14px) scale(.985); } to { opacity:1; transform:translateY(0) scale(1); } }
            @keyframes ahRewardPop { from { transform:scale(.98); } to { transform:scale(1); } }
          </style>
          <div style="padding:20px 18px 16px;text-align:center;border-bottom:1px solid rgba(255,255,255,.08);">
            <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:${mood.accent};font-weight:950;">LOOT REVEAL</div>
            <div style="margin-top:8px;font-size:22px;line-height:1.08;font-weight:950;color:#f7fbff;">${this._esc(data.title || "BOX OPENED")}</div>
            <div style="margin-top:8px;font-size:13px;color:#afc2d5;">${this._esc(data.subtitle || "Pack secured")}</div>
            ${data.partialFailure ? `<div style="margin:12px auto 0;max-width:38ch;padding:9px 10px;border-radius:12px;background:rgba(255,120,120,.12);border:1px solid rgba(255,120,120,.22);font-size:12px;line-height:1.45;color:#ffd7dc;">${this._esc(data.partialFailure)}</div>` : ""}
          </div>
          <div style="padding:16px 16px 8px;display:grid;gap:10px;animation:ahRewardPop .2s ease-out;">
            ${rewardCards || `<div style="padding:14px;border-radius:16px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.10);color:#dbe7f5;font-weight:800;text-align:center;">No loot</div>`}
          </div>
          <div id="boxRevealActions" style="padding:14px 16px 18px;display:flex;gap:10px;flex-wrap:wrap;">${this._boxRevealButtons(data, pending)}</div>
        </div>
      </div>
    `;
  },

  _showBoxReveal(reveal, pending = false) {
    this._lastBoxReveal = reveal;
    const existing = document.getElementById("boxRevealOverlay");
    const html = this._renderBoxReveal(reveal, pending);
    if (existing) {
      existing.outerHTML = html;
      return;
    }
    document.body.insertAdjacentHTML("beforeend", html);
  },

  _setBoxRevealPending(pending) {
    if (!this._lastBoxReveal) return;
    this._showBoxReveal(this._lastBoxReveal, !!pending);
  },

  closeBoxReveal() {
    const overlay = document.getElementById("boxRevealOverlay");
    if (overlay) overlay.remove();
  },

  _bonePackStorageKey: "ah.bonePack.pending.v1",

  _loadBonePackRequest() {
    try {
      const parsed = JSON.parse(sessionStorage.getItem(this._bonePackStorageKey) || "null");
      return parsed && typeof parsed === "object" && parsed.key ? parsed : null;
    } catch (_) {
      return null;
    }
  },

  _saveBonePackRequest(record) {
    try { sessionStorage.setItem(this._bonePackStorageKey, JSON.stringify(record || {})); } catch (_) {}
  },

  _clearBonePackRequest() {
    try { sessionStorage.removeItem(this._bonePackStorageKey); } catch (_) {}
  },

  _renderBonePackChoice() {
    const state = this._bonePackState || {};
    const preview = state.preview || {};
    const result = state.result || null;
    const progress = (result || preview).progress || {};
    const total = this._toInt((result || preview).bonePacksOpenedTotal ?? progress.current, 0);
    const progressText = progress.maxed
      ? `${total} committed openings · MAXED`
      : `${total}/${this._toInt(progress.nextThreshold, 0)} · ${this._toInt(progress.remaining, 0)} remaining`;

    let body = "";
    if (result) {
      const rewards = Array.isArray(result?.reward?.assets) ? result.reward.assets : [];
      const unlocks = Array.isArray(result?.newlyUnlocked) ? result.newlyUnlocked : [];
      body = `
        <div style="padding:16px;border-radius:18px;background:rgba(95,227,161,.10);border:1px solid rgba(95,227,161,.24);">
          <div style="font-size:11px;font-weight:950;letter-spacing:.8px;color:#8dffc7;text-transform:uppercase;">Cache secured</div>
          <div style="margin-top:7px;font-size:22px;font-weight:950;color:#f5fff9;">${this._esc(result?.selectedChoice?.name || "Bone Pack opened")}</div>
          <div style="margin-top:12px;display:grid;gap:8px;">
            ${rewards.map((row) => `<div style="padding:11px 12px;border-radius:13px;background:rgba(0,0,0,.20);color:#eafff3;font-weight:850;">+${this._esc(String(row.amount || 0))} ${this._esc(row.name || row.asset || "Reward")}</div>`).join("")}
          </div>
        </div>
        ${unlocks.length ? `<div style="margin-top:12px;padding:14px;border-radius:16px;background:rgba(255,215,106,.11);border:1px solid rgba(255,215,106,.26);color:#ffe8a5;"><b>Milestone unlocked</b><br>${unlocks.map((item) => this._esc(item.name || item.id)).join(" · ")}</div>` : ""}
      `;
    } else {
      const choices = Array.isArray(preview.choices) ? preview.choices : [];
      const lockedChoice = state.submitted ? state.selectedChoice : "";
      body = `<div style="display:grid;gap:10px;">${choices.map((choice) => {
        const selected = state.selectedChoice === choice.id;
        const lockedOut = !!lockedChoice && lockedChoice !== choice.id;
        return `<button type="button" ${lockedOut ? "disabled" : ""} onclick="Inventory.selectBonePackChoice('${this._esc(choice.id)}')" style="padding:14px 15px;border-radius:17px;text-align:left;border:1px solid ${selected ? "rgba(127,220,255,.55)" : "rgba(255,255,255,.11)"};background:${selected ? "rgba(48,142,204,.22)" : "rgba(255,255,255,.055)"};color:#f4f9ff;cursor:${lockedOut ? "default" : "pointer"};opacity:${lockedOut ? ".46" : "1"};">
          <div style="font-size:17px;font-weight:950;">${this._esc(choice.name)}</div>
          <div style="margin-top:6px;font-size:12px;line-height:1.5;color:#b9c9dc;">${(choice.contents || []).map((line) => this._esc(line)).join(" · ")}</div>
        </button>`;
      }).join("")}</div>`;
    }

    return `
      <div id="bonePackChoiceOverlay" onclick="if(event.target===this) Inventory.closeBonePackChoice()" style="position:fixed;inset:0;z-index:16500;display:flex;align-items:flex-end;justify-content:center;padding:16px;background:rgba(3,6,12,.82);backdrop-filter:blur(11px);">
        <div role="dialog" aria-modal="true" aria-label="Choose Bone Pack cache" style="width:min(520px,100%);max-height:88vh;overflow:auto;border-radius:26px 26px 20px 20px;background:radial-gradient(circle at 50% 0%,rgba(98,190,255,.14),transparent 34%),linear-gradient(180deg,rgba(18,24,38,.99),rgba(7,10,18,.99));border:1px solid rgba(126,198,255,.25);box-shadow:0 25px 72px rgba(0,0,0,.55);">
          <div style="padding:20px 18px 15px;border-bottom:1px solid rgba(255,255,255,.08);">
            <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#7fdcff;font-weight:950;">Bone Legacy</div>
            <div style="margin-top:6px;font-size:23px;font-weight:950;color:#f7fbff;">${result ? "Bone Pack opened" : "Choose one cache"}</div>
            <div style="margin-top:7px;font-size:12px;color:#aebed2;">${this._esc(progressText)}</div>
          </div>
          <div style="padding:16px;">${body}</div>
          <div style="padding:0 16px 18px;display:flex;gap:10px;flex-wrap:wrap;">
            ${result ? `<button type="button" onclick="Inventory.closeBonePackChoice()" style="flex:1;padding:13px;border-radius:14px;border:none;background:#7fdcff;color:#06111c;font-weight:950;">Continue</button>` : `
              <button type="button" onclick="Inventory.closeBonePackChoice()" style="flex:1;padding:13px;border-radius:14px;border:1px solid rgba(255,255,255,.13);background:rgba(255,255,255,.07);color:#edf4ff;font-weight:900;">Cancel</button>
              <button type="button" ${(!state.selectedChoice || state.pending) ? "disabled" : ""} onclick="Inventory.confirmBonePackChoice()" style="flex:1.25;padding:13px;border-radius:14px;border:none;background:linear-gradient(180deg,#7fdcff,#2d8dff);color:#06111c;font-weight:950;opacity:${(!state.selectedChoice || state.pending) ? ".55" : "1"};">${state.pending ? "Confirming..." : (state.submitted ? "Retry confirm" : "Confirm")}</button>
            `}
          </div>
        </div>
      </div>`;
  },

  _showBonePackChoice(preview, requestRecord) {
    const record = requestRecord || {};
    this._bonePackState = {
      preview,
      requestKey: preview?.requestKey || record.key,
      selectedChoice: record.choice || "",
      submitted: !!record.submitted,
      pending: false,
      result: null,
    };
    document.getElementById("bonePackChoiceOverlay")?.remove();
    document.body.insertAdjacentHTML("beforeend", this._renderBonePackChoice());
  },

  selectBonePackChoice(choiceId) {
    if (!this._bonePackState || this._bonePackState.pending || this._bonePackState.submitted) return;
    this._bonePackState.selectedChoice = String(choiceId || "");
    document.getElementById("bonePackChoiceOverlay").outerHTML = this._renderBonePackChoice();
  },

  closeBonePackChoice() {
    const state = this._bonePackState || {};
    if (state.pending) return;
    if (!state.submitted || state.result) this._clearBonePackRequest();
    document.getElementById("bonePackChoiceOverlay")?.remove();
    this._bonePackState = null;
  },

  async _openBonePackPreview() {
    const apiPost = window.S?.apiPost || window.apiPost;
    if (typeof apiPost !== "function") throw new Error("Inventory is unavailable.");
    let record = this._loadBonePackRequest();
    if (!record) {
      record = { key: this._mkRunId("w_bone_pack"), choice: "", submitted: false };
      this._saveBonePackRequest(record);
    }
    if (record.submitted && record.choice) {
      const replay = await apiPost("/webapp/inventory/use", {
        key: "bone_pack",
        choice_id: record.choice,
        request_key: record.key,
      });
      if (!replay?.ok || !replay?.bonePackResult) {
        throw Object.assign(new Error(replay?.message || replay?.reason || "Bone Pack confirmation recovery failed."), { data: replay });
      }
      this._clearBonePackRequest();
      this.closeItem();
      this._showBonePackChoice(replay.bonePackResult, record);
      this._bonePackState.result = replay.bonePackResult;
      this._bonePackState.pending = false;
      await this._refreshInventoryFromResponse(replay);
      document.getElementById("bonePackChoiceOverlay").outerHTML = this._renderBonePackChoice();
      return;
    }
    const res = await apiPost("/webapp/inventory/use", {
      key: "bone_pack",
      preview: true,
      request_key: record.key,
    });
    if (!res?.ok || !res?.bonePackChoice) throw Object.assign(new Error(res?.message || res?.reason || "Bone Pack preview failed."), { data: res });
    this.closeItem();
    this._showBonePackChoice(res.bonePackChoice, record);
  },

  async confirmBonePackChoice() {
    const state = this._bonePackState;
    if (!state || !state.selectedChoice || state.pending) return;
    state.pending = true;
    state.submitted = true;
    this._saveBonePackRequest({ key: state.requestKey, choice: state.selectedChoice, submitted: true });
    document.getElementById("bonePackChoiceOverlay").outerHTML = this._renderBonePackChoice();
    const apiPost = window.S?.apiPost || window.apiPost;
    try {
      const res = await apiPost("/webapp/inventory/use", {
        key: "bone_pack",
        choice_id: state.selectedChoice,
        request_key: state.requestKey,
      });
      if (!res?.ok || !res?.bonePackResult) throw Object.assign(new Error(res?.message || res?.reason || "Bone Pack opening failed."), { data: res });
      this._clearBonePackRequest();
      state.pending = false;
      state.result = res.bonePackResult;
      state.preview = { ...state.preview, ...res.bonePackResult };
      await this._refreshInventoryFromResponse(res);
      document.getElementById("bonePackChoiceOverlay").outerHTML = this._renderBonePackChoice();
      Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("success");
    } catch (error) {
      state.pending = false;
      Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("error");
      this._toast(error?.data?.message || error?.message || "Bone Pack opening failed. Retry confirmation.");
      document.getElementById("bonePackChoiceOverlay").outerHTML = this._renderBonePackChoice();
    }
  },

  _mergeLegacyWorn(worn, equippedRows) {
    const rows = Array.isArray(equippedRows) ? equippedRows : [];
    const catalogKey = item => String(item?.itemKey || item?.item_key || item?.key || "");
    const merged = {...worn};
    for (const [slot, row] of Object.entries(worn)) {
      if (!this._gearSlots.has(slot) || !row || row.empty || row.instanceId) continue;
      const key = catalogKey(row);
      merged[slot] = {...row, stars: null, level: null, itemLevel: null, item_level: null, stats: {}, data: {...row.data, level: null, stat_bonus: {}}, upgradeProjectionUnavailable: true};
      const matches = rows.filter(item => item && !item.empty && !item.isEmpty && !item.instanceId && item.slot === slot && key && catalogKey(item) === key);
      if (matches.length !== 1) continue;
      const current = matches[0], level = Number(current.level), stats = current.stats;
      if (!Number.isInteger(level) || level < 1 || !stats || typeof stats !== "object" || Array.isArray(stats)) continue;
      merged[slot] = {...row, stars: level, level, stats, upgradeProjectionUnavailable: false, data: {...row.data, level, stat_bonus: stats}};
    }
    return merged;
  },

  _gearRef(item) {
    return window.EquipmentInstancesV1?.ref(item) || this._safeText(item?.key || item?.item_key || item?.item, "");
  },

  _findAvailable(ref) {
    return (this.items || []).find(item => this._gearRef(item) === String(ref)) || null;
  },
  // Receipts carry catalog item keys, while owned gear may use instance IDs.
  // Resolve only from the fresh authenticated read; never guess a particular copy.
  _focusConfirmedRewardItem(key) {
    const catalogKey = item => String(item?.item_key || item?.itemKey || item?.key || item?.item || "");
    const exact = this._findAvailable(key);
    const copies = (this.items || []).filter(item => catalogKey(item) === key);
    if (copies.length <= 1 && (exact || copies.length === 1)) {
      this.openItem(this._gearRef(exact || copies[0]));
      return;
    }
    if (copies.length > 1) {
      this._armorySlot = null;
      this.showTab("all");
      const refs = new Set(copies.map(item => this._gearRef(item)));
      const first = [...document.querySelectorAll("[data-inv-item-key]")].find(tile => refs.has(tile.dataset.invItemKey));
      first?.scrollIntoView({block:"nearest"});
      first?.focus({preventScroll:true});
      this._toast("Multiple copies in your Backpack. Choose one to inspect.");
      return;
    }
    const worn = Object.entries(this.equippedBySlot || {}).filter(([_,item]) => item && !item.empty && (catalogKey(item) === key || this._gearRef(item) === key));
    if (worn.length === 1) {
      this.openItem(this._gearRef(worn[0][1]),{source:"equipped",slot:worn[0][0],actions:false,inventoryWorn:true});
    }
  },

  _equipmentReady() {
    if (this._equipmentStateUnavailable === true) throw Error("Equipment could not be verified. Refresh Inventory and retry.");
    return this._equipmentIdentity;
  },

  _equipmentRequest(ref, worn = false, slot) {
    const active = this._equipmentReady();
    if (!active) return null;
    const item = worn ? this.equippedBySlot?.[slot] : this._findAvailable(ref);
    if (!item || (!worn && !this._isGear(item))) throw Error("This copy is no longer available.");
    return window.EquipmentInstancesV1.binding(active,item,worn,slot || this._normSlot(item));
  },

  _gearUnavailable() {
    this._toast("Refresh Inventory to verify this equipment action.");
  },

  async toggleInstanceLock(ref) {
    let binding;
    try {
      binding = this._equipmentRequest(ref);
      if (!binding?.instanceId) return this._gearUnavailable();
      const item = this._findAvailable(ref);
      const locked = !item.locked;
      const post = window.S?.apiPost || window.apiPost;
      const response = await window.EquipmentInstancesV1.mutate(post,"/webapp/inventory/instance-lock",{
        ...binding,key:item.key || item.item_key || item.itemKey || item.item,locked
      },this._mkRunId("w_inv_lock"));
      this.closeItem();
      await this.open();
      if (this._equipmentIdentity?.revision >= binding.gearRevision+1
          && this._equipmentIdentity?.instances[binding.instanceId]?.locked === locked) {
        this.openItem(ref);
        this._toast(locked ? "This copy is locked." : "This copy is unlocked.");
      }
      return response;
    } catch (error) {
      this._toast(error?.data?.message || error.message || "Cannot update this lock.");
      if (window.EquipmentInstancesV1?.conflict(error?.data || error)) await this.open();
    }
  },

  async _refreshInventoryFromResponse(res) {
    // Loot/consumable replies may carry legacy summaries, not a coherent item snapshot.
    if (this._equipmentIdentity || this._equipmentStateUnavailable) {
      await this.open();
      return;
    }
    if (Array.isArray(res?.slots)) this.items = res.slots;
    else if (Array.isArray(res?.items)) this.items = res.items;
    if (Array.isArray(res?.activeEffects)) this.activeEffects = res.activeEffects;
    if (res && typeof res === "object") {
      this.resources = {
        bones: this._toInt(res.bones ?? this.resources.bones, 0),
        scrap: this._toInt(res.scrap ?? this.resources.scrap, 0),
        rune_dust: this._toInt(res.rune_dust ?? this.resources.rune_dust, 0),
      };
    }
    this._renderActiveEffectsPanel();
    const grid = document.getElementById("inventory-grid");
    if (grid) this.showTab(this.currentTab);
  },

  async _openBoxRequest(key, options = {}) {
    const boxKey = String(key || "").trim();
    if (!this._isOpenableBox(boxKey)) return;
    this._boxOpenPending = this._boxOpenPending || new Set();
    if (this._boxOpenPending.has(boxKey)) return;
    this._boxOpenPending.add(boxKey);
    this._setBoxRevealPending(true);

    const apiPost = window.S?.apiPost || window.apiPost;
    if (typeof apiPost !== "function") {
      this._boxOpenPending.delete(boxKey);
      this._setBoxRevealPending(false);
      this._toast("Can't reach inventory right now.");
      return;
    }

    try {
      const payload = {
        key: boxKey,
        run_id: this._mkRunId(options.openAll ? "w_inv_box_open_all" : "w_inv_box_open"),
      };
      if (options.openAll) payload.open_all = true;
      if (options.count) payload.count = this._toInt(options.count, 1);
      const res = await apiPost("/webapp/inventory/use", payload);
      if (!res?.ok) {
        const err = new Error(String(res?.message || res?.reason || "Box opening failed."));
        err.data = res;
        throw err;
      }
      Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("success");
      await this._refreshInventoryFromResponse(res);
      if (res.boxReveal) this._showBoxReveal(res.boxReveal, false);
      else if (res.message) this._toast(res.message);
    } catch (e) {
      Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("error");
      const data = e?.data || {};
      const message = data?.message || e?.message || "Box opening failed.";
      if (this._lastBoxReveal) this._showBoxReveal({ ...this._lastBoxReveal, partialFailure: message, rewards: [], lines: [message], canOpenAnother: false, canOpenAll: false, remaining: this._boxOwnedCount(boxKey) }, false);
      else this._toast(String(message));
    } finally {
      this._boxOpenPending.delete(boxKey);
      this._setBoxRevealPending(false);
    }
  },

  async openAnotherBox(key) {
    return this._openBoxRequest(key, { count: 1 });
  },

  async openAllBoxes(key) {
    return this._openBoxRequest(key, { openAll: true });
  },

  // === Telegram BackButton fallback binder (ONLY if nav helpers not present) ===
  _bindTelegramBackButtonFallback() {
    try {
      const tg = Telegram?.WebApp;
      if (!tg) return;

      // cleanup previous
      if (this._tgBackHandler) {
        try { tg.BackButton?.offClick?.(this._tgBackHandler); } catch (_) {}
        try { tg.offEvent?.("backButtonClicked", this._tgBackHandler); } catch (_) {}
      }

      this._tgBackHandler = () => this.goBack("tg");

      // bind both ways (different Telegram builds behave differently)
      try { tg.BackButton?.onClick?.(this._tgBackHandler); } catch (_) {}
      try { tg.onEvent?.("backButtonClicked", this._tgBackHandler); } catch (_) {}

      try { tg.BackButton?.show?.(); } catch (_) {}
    } catch (e) {
      console.warn("BackButton bind failed (fallback):", e);
    }
  },

  _bindBackButtons() {
    // Prefer the shared AlphaNav stack when available.
    this._navRegistered = false;

    try {
      const stack = window.AH_NAV?.stack;
      const top = Array.isArray(stack) && stack.length ? stack[stack.length - 1] : null;
      const topId = (typeof top === "string") ? top : top?.id;
      const navMeta = {
        close: () => {
          try { window.Inventory?.goBack?.("nav"); } catch (_) {}
        },
        isOpen: () => !!document.getElementById("inventory-grid")
      };

      if (topId === this._navId) {
        this._navRegistered = true;
      } else if (window.AlphaNav?.push) {
        window.AlphaNav.push(this._navId, navMeta);
        this._navRegistered = true;
      } else if (typeof window.navRegister === "function" && typeof window.navOpen === "function") {
        window.navRegister(this._navId, navMeta);
        window.navOpen(this._navId);
        this._navRegistered = true;
      }
    } catch (e) {
      console.warn("Inventory navOpen failed:", e);
    }

    // Fallback ONLY if nav helpers not present / failed
    if (!this._navRegistered) {
      this._bindTelegramBackButtonFallback();
    }
  },

  _hideTelegramBackButton() {
    try {
      const tg = Telegram?.WebApp;
      if (!tg?.BackButton) return;

      if (this._tgBackHandler && tg.BackButton.offClick) {
        try { tg.BackButton.offClick(this._tgBackHandler); } catch (_) {}
      }
      try { tg.offEvent?.("backButtonClicked", this._tgBackHandler); } catch (_) {}

      if (tg.BackButton.hide) tg.BackButton.hide();
    } catch (_) {}
  },

  // BACK should go to dashboard/map (not close webapp)
  goBack(source = "ui") {
    // prevent double-fire loops (navCloseTop -> onClose -> goBack(nav))
    if (this._backLock) return;
    this._backLock = true;
    setTimeout(() => (this._backLock = false), 500);

    try { Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("light"); } catch (_) {}

    const detailBack = document.getElementById("invItemBack");
    if (detailBack?.dataset?.open === "1") {
      this.closeItem();
      return;
    }

    const fromNav = (source === "nav"); // called by nav stack onClose
    const stack = window.AH_NAV?.stack;
    const top = Array.isArray(stack) && stack.length ? stack[stack.length - 1] : null;
    const topId = (typeof top === "string") ? top : top?.id;

    // Keep stack consistent, but NEVER block the real navigation.
    if (!fromNav) {
      try {
        if (topId === this._navId && typeof window.navCloseTop === "function") {
          try { window.navCloseTop(); } catch (_) {}
        } else if (typeof window.navClose === "function") {
          try { window.navClose(this._navId); } catch (_) {}
        }
      } catch (_) {}
    }

    if (window.HomeNav?.closeActivityHost?.(this._navId)) { window.HomeNav.returnToContext?.(); return true; }

    // restore any hidden UI helpers (best-effort)
    try {
      document
        .querySelectorAll(".map-back, .q-modal, .sheet-back, .locked-back")
        .forEach((el) => (el.style.display = ""));
    } catch (_) {}

    // Hide Telegram BackButton when leaving this view (safe)
    this._hideTelegramBackButton();

    // ✅ Deterministic home (your new navigation system)
    try {
      if (typeof window.goHome === "function") return window.goHome();
    } catch (e) {
      console.warn("Inventory.goBack: goHome failed:", e);
    }

    // Older fallbacks (keep)
    try {
      if (window.Dashboard?.open) return window.Dashboard.open();
      if (window.Map?.open) return window.Map.open();
      if (typeof window.openDashboard === "function") return window.openDashboard();
      if (typeof window.loadMap === "function") return window.loadMap();
      if (typeof window.loadProfile === "function") return window.loadProfile();
    } catch (e) {
      console.warn("Inventory.goBack: dashboard opener failed:", e);
    }

    // final fallback: replace to a clean in-game root, never hard reload from Back
    try {
      const url = new URL(window.location.href);
      ["section", "view", "modal", "page", "tab", "panel"].forEach((p) => url.searchParams.delete(p));
      url.hash = "";
      location.replace(url.toString());
    } catch (_) {
      try { if (window.Map?.open) return window.Map.open(); } catch (_) {}
    }
  },

  async open(focusItemKey) {
    const perfT0 = window.__ahPerf?.now?.() || Date.now();
    this._equipmentStateUnavailable = true;
    this._salvageRecoveryOffered = false;
    this.closeItem();
    this.selectedItemKey = null;
    this._selectedItemModalOptions = null;
    this._setItemModalScrollLock(false);
    const routeHost=window.HomeNav?.activityHost?.(this._navId);
    if(!routeHost) try {
      document
        .querySelectorAll(".map-back, .q-modal, .sheet-back, .locked-back")
        .forEach((el) => (el.style.display = "none"));
    } catch (_) {}

    const container = routeHost || document.getElementById("app") || document.body;
    const previousScroll = this._scrollPane()?.scrollTop || 0;
    this._ensureArmoryStyle();

    container.innerHTML = `
      <main class="inv-root" aria-labelledby="invTitle">
        <div class="inv-scroll" tabindex="0" role="region" aria-labelledby="invTitle">
        <header class="inv-header">
          <button id="invBackBtn" type="button" onclick="Inventory.goBack('ui')"><span aria-hidden="true">←</span> Back</button>
          <div class="inv-header-copy"><h1 id="invTitle">Armory</h1><span>Inventory</span></div>
          <button class="inv-worn-open" type="button" hidden>Loadout →</button>
        </header>
        <div id="stats-bar" aria-label="Materials"><span class="inv-wait">Loading materials…</span></div>
        <section id="invWorn" class="inv-worn" aria-label="Equipped gear"></section>
        <div id="inventoryEffectsPanel" style="display:none;"></div>
        <div class="inv-backpack-heading"><h2>Backpack</h2><button id="invClearSlot" type="button" hidden>Clear slot filter</button><span id="invCount"></span></div>
        <nav class="inv-tabs" aria-label="Filter inventory">
          <button onclick="Inventory.showTab('all')" class="tab-btn active" data-type="all" aria-pressed="true" type="button">All</button>
          <button onclick="Inventory.showTab('gear')" class="tab-btn" data-type="gear" aria-pressed="false" type="button">Equipment</button>
          <button onclick="Inventory.showTab('consumable')" class="tab-btn" data-type="consumable" aria-pressed="false" type="button">Consumables</button>
          <button onclick="Inventory.showTab('utility')" class="tab-btn" data-type="utility" aria-pressed="false" type="button">Materials &amp; more</button>
        </nav>
        <div id="inventory-grid" class="inv-compact-grid">
          <p class="inv-state" role="status">Loading items…</p>
        </div>
        </div>
      </main>`;
    this._bindBackButtons();
    const scrollPane = this._scrollPane();
    this._bindInventoryGridEvents();
    this._ensureItemModalHost();
    document.getElementById("invClearSlot")?.addEventListener("click",()=>{ this._armorySlot=null; this.showTab(this.currentTab); });

    try {
      const apiPost = window.S?.apiPost || window.apiPost;
      const identity = window.EquipmentInstancesV1;
      const authScope = window.AHPlayerId?.authScope?.();
      const sameAuthScope = () => {
        const now = window.AHPlayerId?.authScope?.();
        return !!authScope && !!now && authScope[0] === now[0] && authScope[1] === now[1];
      };
      const res = await apiPost("/webapp/inventory/state", identity?.request || {});
      if (!scrollPane?.isConnected) return;
      if (!res?.ok) throw new Error(res?.reason || "No response");

      // slots = UNEQUIPPED ONLY
      const nextIdentity = identity?.load(this._equipmentIdentity,res);
      const worn = (res.equippedBySlot && typeof res.equippedBySlot === "object") ? res.equippedBySlot : {};
      const rows = res.slots || [];
      if (nextIdentity) {
        identity.validateRows(nextIdentity,rows,row => this._isGear(row),false,true);
        identity.validateRows(nextIdentity,Object.entries(worn).filter(([_,row])=>row && !row.empty)
          .map(([slot,row])=>({...row,slot})),row => this._isGear(row),true,true);
      }
      // Legacy inventory rows provide catalog metadata, not equipment_data upgrades.
      // Existing authenticated Loadout supplies the actual worn item at its slot.
      // Do not enrich versioned identity rows from a separate response.
      let confirmedWorn = worn;
      if (!nextIdentity && !this._equipmentIdentity && Object.entries(worn).some(([slot,row]) => this._gearSlots.has(slot) && row && !row.empty && !row.instanceId)) {
        confirmedWorn = this._mergeLegacyWorn(worn, []);
        try {
          if (!sameAuthScope()) throw Error("Legacy gear scope unavailable.");
          const equipped = await apiPost("/webapp/equipped/state", identity?.request || {});
          if (!scrollPane?.isConnected || !sameAuthScope()) return;
          if (equipped?.ok && !identity?.read(equipped)) {
            confirmedWorn = this._mergeLegacyWorn(worn, (equipped.data || equipped.state || equipped).slots);
          }
        } catch (_) { /* Keep the catalog identity, but no unconfirmed upgraded stats. */ }
      }
      this._equipmentIdentity = nextIdentity;
      this._equipmentStateUnavailable = false;
      this.items = rows;
      this.activeEffects = this._activeEffectsFromResponse(res);
      this.equipped = {}; // no equipped fallback in this view
      this.equippedBySlot = confirmedWorn;

      this.resources = {
        bones: parseInt(res.bones || 0, 10) || 0,
        scrap: parseInt(res.scrap || 0, 10) || 0,
        rune_dust: parseInt(res.rune_dust || 0, 10) || 0,
      };

      const bar = document.getElementById("stats-bar");
      if (bar) {
        bar.innerHTML = [
          ["bones", "Bones"], ["scrap", "Scrap"], ["rune_dust", "Rune Dust"]
        ].map(([resource,label]) => `<div class="inv-resource" data-resource="${resource}">
          ${this._resourceIcon(resource)}
          <span>${label}</span><b>${this.resources[resource].toLocaleString()}</b>
        </div>`).join("");
      }

      if (res.equippedBySlot && typeof res.equippedBySlot === "object") this._renderArmoryWorn();
      this._renderActiveEffectsPanel();
      try { window.renderBuffs?.(res); } catch (_) {}

      if (!["all", "gear", "consumable", "utility"].includes(this.currentTab)) {
        this.currentTab = "all";
      }

      this.showTab(this.currentTab);
      if (scrollPane?.isConnected) scrollPane.scrollTop = previousScroll;
      // A reward handoff may inspect only an item returned by this Inventory read.
      if (typeof focusItemKey === "string" && scrollPane?.isConnected) {
        this._focusConfirmedRewardItem(focusItemKey);
      }
      // Acknowledge ONLY after successful authenticated Inventory state read.
      try {
        if (Array.isArray(res.slots)) {
          window.dispatchEvent(new CustomEvent("ah:inventory-viewed", {detail:{slots:res.slots}}));
        }
      } catch (_) {}
    } catch (err) {
      if (!scrollPane?.isConnected) return;
      const grid = document.getElementById("inventory-grid");
      const pendingSalvage = err?.data?.reason === "equipment_salvage_pending";
      if (!pendingSalvage) console.error("Inventory open error:", err);
      if (grid) {
        if (pendingSalvage) {
          this._salvageRecoveryOffered = true;
          grid.innerHTML = `<div class="inv-state" style="grid-column:1/-1" role="status">
            <p>Your previous salvage is waiting to finish. Retrying it won't salvage another copy.</p>
            <button type="button" class="inv-destructive-action" data-gear-salvage-retry>Finish earlier salvage</button>
          </div>`;
          grid.querySelector("[data-gear-salvage-retry]").addEventListener("click",event=>this._resumePreparedSalvage(event.currentTarget));
        } else {
          grid.innerHTML = `<p style="grid-column:1/-1;color:#f66;text-align:center;">Connection error</p>`;
        }
      }
    } finally {
      this._perfAction("inventory_open", perfT0);
    }
  },

  _ensureArmoryStyle() {
    if (document.getElementById("inv-armory-rpg-style")) return;
    const style=document.createElement("style"); style.id="inv-armory-rpg-style";
    style.textContent=`
    .inv-root .inv-worn { position:relative; margin:4px 0 12px; min-height:0; padding:6px 6px 7px; background:radial-gradient(ellipse at 50% 45%,rgba(86,122,128,.22),transparent 63%),linear-gradient(180deg,rgba(6,14,19,.89),rgba(19,23,23,.95)); border-block:1px solid #786e51; box-shadow: inset 0 0 28px rgba(0,0,0,.42); }
    .inv-worn:empty { display:none }
    .inv-worn-grid { display:grid; grid-template-columns:48px minmax(0,1fr) 48px; gap:4px; align-items:center }
    .inv-worn-col { display:grid; gap:3px }
    .inv-worn-slot { min-width:0; min-height:44px; height:44px; width:100%; position:relative; display:block; padding:2px; border:1px solid var(--gear-rarity,var(--inv-slot-color,#46515a)); border-radius:4px; background:#141e25; color:#c8d8dc; overflow:hidden }
    .inv-worn-slot.is-empty { border-color:#46515a; border-style:dashed; background:rgba(10,15,18,.75); color:#a8afb1 }
    .inv-worn-slot img { width:100%;height:100%;object-fit:contain;display:block }
    .inv-worn-slot-badge { position:absolute; background:rgba(5,12,15,.85); bottom:1px; right:2px; font-size:10px; color:#f7dd91;font-weight:800; line-height:1.05 }
    .inv-worn-slot-empty { display:block;font-size:9px; font-weight:700; letter-spacing:.02em; line-height:1.2; overflow-wrap:anywhere }
    .inv-worn-hero { display:grid; grid-template-rows:minmax(0,1fr) auto; place-items:center; min-width:0; height:232px; margin:0;position:relative }
    .inv-worn-hero::before { content:""; position:absolute; inset:4px 10% 16px; border:1px solid rgba(165,166,145,.2); border-radius:48% 48% 10% 10%; pointer-events:none }
    .inv-worn-hero img { display:block; max-height:200px; height:100%; max-width:100%; object-fit:contain; position:relative }
    .inv-worn-hero figcaption { position:relative; font-size:11px; text-align:center; color:#e0c990; line-height:1.2; padding:3px 5px; background:#12191d }
    .inv-worn-hero .inv-identity-unavailable { color:#c1c5c8; font-size:12px; text-align:center }
    .inv-root .inv-header { gap:8px; margin-bottom:7px }
    .inv-root #stats-bar { margin-bottom:7px }
    .inv-root #stats-bar .inv-resource { padding:5px 5px; gap:1px }
    .inv-root .inv-worn-open { margin-left:auto;white-space:nowrap }
    .inv-root .inv-worn-open[hidden],#invClearSlot[hidden] { display:none }
    .inv-root .inv-worn-open,.inv-root #invClearSlot { min-height:44px; border:0; background:transparent; color:#dfc889; padding:4px 6px;text-decoration:underline; font-weight:700;font-size:12px; cursor:pointer }
    .inv-backpack-heading { margin:5px 2px 4px;display:flex;align-items:center;gap:5px }
    .inv-backpack-heading h2 { margin:0; font:700 17px/1.3 Georgia,serif;color:#f7e6c3; flex:1 }
    .inv-backpack-heading #invCount { color:#a8b8b9;font-size:11px }
    #invClearSlot[hidden] { display:none }
    .inv-root .inv-tabs { display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px; padding:0;margin-bottom:5px }
    .inv-root .inv-tabs .tab-btn { font-size:11px; padding:4px 3px; min-height:44px; height:auto;line-height:1.12; border-radius:3px;white-space:normal; backdrop-filter:none; }
    .inv-root #inventory-grid.inv-compact-grid { background:transparent!important; border:0!important; box-shadow:none!important; backdrop-filter:none; display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px; padding:0; align-items:start }
    .inv-root .inv-compact-tile { min-width:0; padding:3px; border-radius:4px; min-height:88px; gap:1px; background:linear-gradient(180deg,#1b2930,#10191d); }
    .inv-root .inv-compact-tile .inv-art-well { min-height:0; height:58px; aspect-ratio:auto; background:radial-gradient(ellipse at 50% 75%,rgba(177,161,118,.13),transparent 65%);border:none;box-shadow:none; }
    .inv-root .inv-compact-tile .inv-compact-art { height:56px; max-width:100%;width:auto; object-fit:contain; }
    .inv-root .inv-compact-name { font-size:10px; line-height:1.2; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; min-height:12px; }
    .inv-root .inv-item-meta { font-size:10px;line-height:1.1; }
    .inv-root .inv-item-status { font-size:9px;line-height:1.05; }
    .inv-root .inv-compact-tile .inv-prestige-crest { width:16px;height:16px; }
    #invItemBack .inv-inspect-hero { background:radial-gradient(ellipse at 17% 50%,rgba(136,115,74,.23),transparent 60%),linear-gradient(180deg,#1a252c,#10191e); border-radius:4px;border-inline:0; border-block:1px solid #665b42 }
    #invItemBack .inv-inspect-art { min-width:92px;min-height:92px }
    #invItemBack .inv-inspect-art img { object-fit:contain }
    #invItemBack .inv-inspect-section { background:transparent; border:none;border-top:1px solid rgba(170,150,112,.2); border-radius:0; padding-top:9px }
    #invItemBack .inv-inspect-actions .inv-equip-action:not(.inv-instance-lock),#invItemBack .inv-forge-link { min-height:44px; border-radius:4px; background:#af9559!important; border:1px solid #e7d396!important; color:#111b21!important; }
    #invItemBack .inv-forge-link { background:#293941!important; color:#ebddba!important; border-color:#79908e!important; font-weight:700;padding:8px 12px }
    #invItemBack .inv-inspect-source { font-size:12px;color:#d8dcc9;padding:8px 0 0; }
    #invItemBack .inv-inspect-source span { color:#dfc889;font-weight:700 }
    @media(min-width:390px){ .inv-worn-grid { grid-template-columns:52px minmax(0,1fr) 52px; } .inv-root #inventory-grid.inv-compact-grid { grid-template-columns:repeat(4,minmax(0,1fr)) } }
    @media(prefers-reduced-motion:reduce){.inv-root .inv-worn *,#invItemBack .inv-inspect-hero * { animation:none!important;transition:none!important } }
    `; document.head.appendChild(style);
  },

  _renderArmoryWorn() {
    const host=document.getElementById("invWorn");
    if (!host || this._equipmentStateUnavailable) return;
    // Same server-scoped identity as Home and Character; no guessed skin.
    const identity=window.AHPlayerIdentity?.ownVisual?.("fullBody");
    const slots=[["helmet","Helmet"],["fangs","Fangs"],["weapon","Main hand"],["collar","Collar"],["pet","Pet"],["cloak","Cloak"],["armor","Armor"],["gloves","Gloves"],["ring","Ring"],["offhand","Off hand"]];
    const markup=([slot,label])=>{
      const item=this.equippedBySlot?.[slot];
      const worn=!!item && !item.empty && !!this._gearRef(item);
      const isInstanceId=value=>/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(String(value||""));
      const companionName=slot==="pet" ? [item?.name,item?.petName,item?.pet_name].find(value=>typeof value==="string"&&value.trim()&&!isInstanceId(value.trim())) : "";
      // Inventory's pet slot may contain only an instance reference. Do not
      // display that identifier as a pet name or treat it as gear art/level.
      const petRefOnly=slot==="pet"&&!companionName;
      const rarity=this._rarityMeta(item?.rarity);
      const [icon,...other]=petRefOnly ? [] : this._inventoryArtSources(item);
      const level=petRefOnly ? 0 : this._itemLevel(item);
      return `<button type="button" class="inv-worn-slot${worn||slot==="pet"?"":" is-empty"}" style="--inv-slot-color:${this._esc(worn ? rarity.color || rarity.border || "#89939b" : "#46515a")}" data-gear-rarity="${this._esc(rarity.key)}" data-inv-worn-slot="${slot}" aria-label="${this._esc(slot==="pet" ? (companionName ? label+": "+companionName : "Manage companion") : label+": "+(worn?item.name||this._gearRef(item):"Empty"))}">
        ${worn&&icon?`<img src="${this._esc(icon)}" alt="" decoding="async" data-inv-art-remaining="${this._esc(JSON.stringify(other))}" onerror="Inventory._recoverInventoryArt(this)">`:`<span class="inv-worn-slot-empty">${this._esc(label)}</span>`}
        ${worn&&level?`<span class="inv-worn-slot-badge">★${level}</span>`:""}
      </button>`;
    };
    const ownedCount=slots.filter(([slot])=>{ const item=this.equippedBySlot?.[slot];return slot!=="pet"&&item&&!item.empty&&this._gearRef(item); }).length;
    host.innerHTML=`<div class="inv-worn-grid">
      <div class="inv-worn-col">${slots.slice(0,5).map(markup).join("")}</div>
      <figure class="inv-worn-hero">${identity?.src?`<img src="${this._esc(identity.src)}" data-ah-identity-image data-ah-identity-fallback="${this._esc(identity.fallbackSrc||"")}" alt="${this._esc(identity.name||"Your Alpha")}" decoding="async">`:'<div class="inv-identity-unavailable">Character preview unavailable</div>'}
        <figcaption>${this._esc(identity?.name||"Your Alpha")} · ${ownedCount}/9 gear</figcaption></figure>
      <div class="inv-worn-col">${slots.slice(5).map(markup).join("")}</div></div>`;
    host.querySelectorAll("[data-inv-worn-slot]").forEach(button=>button.addEventListener("click",()=>{
      const slot=button.dataset.invWornSlot, row=this.equippedBySlot?.[slot];
      if(slot==="pet") {
        if(typeof window.MyPets?.open==="function") return window.MyPets.open();
        return window.Equipped?.open?.();
      }
      if(row&&!row.empty&&this._gearRef(row)){
        return this.openItem(this._gearRef(row),{source:"equipped",slot,actions:false,inventoryWorn:true});
      }
      this._chooseArmorySlot(slot);
    }));
    const manage = document.querySelector(".inv-root .inv-worn-open");
    if(manage && typeof window.Equipped?.open==="function") { manage.hidden=false; manage.onclick=()=>window.Equipped.open(); }
  },

  _chooseArmorySlot(slot) {
    this.closeItem();
    if(!this._gearSlots.has(slot)) return;
    this._armorySlot=slot;
    this.showTab("gear");
    document.querySelector(".inv-backpack-heading")?.scrollIntoView({block:"start",behavior:"auto"});
  },

  _bindArmoryInspector(body,item) {
    const replace=body.querySelector("[data-inv-replace-slot]");
    if (replace) replace.addEventListener("click", () => this._chooseArmorySlot(replace.dataset.invReplaceSlot));
    body.querySelector("[data-inv-forge]")?.addEventListener("click", () => {
      const gearKey=item.key || item.item_key || item.itemKey;
      if (!gearKey || typeof window.Forge?.openUpgrade !== "function") return;
      this.closeItem();
      window.Forge.openUpgrade(gearKey);
    });
  },

  // ---- helpers (robust type/slot detection) ----
  _gearSlots: new Set(["weapon","armor","cloak","collar","helmet","ring","offhand","gloves","fangs"]),
  _normType(it) { return String(it?.type || "").toLowerCase(); },
  _normSlot(it) { return String(it?.slot || it?.equippedSlot || "").toLowerCase(); },
  _isConsumable(it) { return this._normType(it) === "consumable"; },
  _isGear(it) {
    const s = this._normSlot(it);
    if (this._gearSlots.has(s)) return true;
    const t = this._normType(it);
    if (this._gearSlots.has(t)) return true;
    if (t === "gear" && s) return true;
    return false;
  },

  _itemStatus(item, options = {}) {
    if (options.source === "equipped" || item?.equipped === true || item?.isEquipped === true || item?.is_equipped === true) return "Equipped";
    const slot = this._normSlot(item);
    const equipped = slot ? this.equippedBySlot?.[slot] : null;
    const key = String(item?.key || item?.item_key || item?.item || "");
    const eqKey = String(equipped?.key || equipped?.item_key || equipped?.itemKey || equipped?.item || "");
    // Inventory counts include only available, unequipped copies. A matching
    // canonical key in an equipped slot describes a different copy.
    if (key && key === eqKey) return item.instanceId ? "Separate copy · same gear" : "Spare · match equipped";
    return "";
  },

  _itemLevel(item) {
    const raw = item?.stars ?? item?.level ?? item?.itemLevel ?? item?.item_level ?? item?.data?.level;
    const value = Number(raw);
    return raw != null && Number.isFinite(value) && value > 0 ? Math.trunc(value) : null;
  },

  _bindInventoryGridEvents() {
    const grid = document.getElementById("inventory-grid");
    if (!grid || grid.dataset.itemDetailsBound === "1") return;
    grid.dataset.itemDetailsBound = "1";
    grid.addEventListener("click", (event) => {
      const tile = event.target.closest("[data-inv-item-key]");
      if (!tile || !grid.contains(tile)) return;
      const key = tile.dataset.invItemKey;
      if (key) this.openItem(key);
    });
  },

  _scrollPane() {
    return document.querySelector(":is(#app,.ah-activity-host) > .inv-root > .inv-scroll");
  },

  _setItemModalScrollLock(locked) {
    const pane = this._scrollPane();
    if (pane) pane.inert = locked;
    // Item details can also open from Armory. Keep its original modal behavior.
    if (pane && locked) return;
    const body = document.body;
    if (!body) return;
    if (locked) {
      if (body.dataset.invOverflow === undefined) body.dataset.invOverflow = body.style.overflow || "";
      body.style.overflow = "hidden";
      return;
    }
    if (body.dataset.invOverflow !== undefined) {
      body.style.overflow = body.dataset.invOverflow;
      delete body.dataset.invOverflow;
    }
  },

  _ensureItemModalHost() {
    let back = document.getElementById("invItemBack");
    if (back) return back;
    document.body.insertAdjacentHTML("beforeend", `
      <div id="invItemBack" role="presentation" hidden onclick="if(event.target===this) Inventory.closeItem()">
        <div class="inv-inspect-dialog" role="dialog" aria-modal="true" aria-labelledby="invDetailTitle">
          <header class="inv-inspect-header">
            <h2 id="invDetailTitle">Item Details</h2>
            <button onclick="Inventory.closeItem()" type="button" aria-label="Close item details">×</button>
          </header>
          <div id="invItemBody"></div>
        </div>
      </div>
    `);
    return document.getElementById("invItemBack");
  },

  _refreshSelectedItem() {
    if (!this.selectedItemKey) return;
    const item = this._inspectedItem(this.selectedItemKey, this._selectedItemModalOptions || {});
    if (!item) return this.closeItem();
    const body = document.getElementById("invItemBody");
    if (body) {
      body.innerHTML = this._renderDetailSheet(item, this._selectedItemModalOptions);
      this._bindArmoryInspector(body,item);
    }
  },

  _salvagePreview(item) {
    const rarity = String(item?.rarity || "common").toLowerCase();
    const slot = this._normSlot(item);
    const type = this._normType(item);
    const category = String(item?.category || "").toLowerCase();
    const key = String(item?.key || item?.item_key || item?.item || "").trim().toLowerCase();
    const name = String(item?.name || key || "item").trim();

    if (!key || !name) return { ok: false, reason: "unknown_item", scrap: 0, runeDust: 0 };
    if (key === "moonstone_orb" || name.toLowerCase() === "moonstone orb") return { ok: false, reason: "moonstone_orb_blocked", scrap: 0, runeDust: 0 };
    if (item?.locked) return { ok: false, reason: "locked_item", scrap: 0, runeDust: 0 };
    if (this._equipmentStateUnavailable || (this._equipmentIdentity && item?.salvageAvailable !== true)) return { ok: false, reason: "instance_salvage_unavailable", scrap: 0, runeDust: 0 };
    if (slot === "pet") return { ok: false, reason: "slot_pet_blocked", scrap: 0, runeDust: 0 };
    if (slot === "rune") return { ok: false, reason: "slot_rune_blocked", scrap: 0, runeDust: 0 };
    if (slot === "badge") return { ok: false, reason: "slot_badge_blocked", scrap: 0, runeDust: 0 };
    if (!this._gearSlots.has(slot)) return { ok: false, reason: "not_salvageable_slot", scrap: 0, runeDust: 0 };

    const blocked = new Set(["consumable", "box", "material", "materials", "shard", "shards", "cosmetic", "status", "support", "holder", "founder", "exclusive", "pet", "rune", "badge", "token"]);
    if (blocked.has(type)) return { ok: false, reason: `type_${type}_blocked`, scrap: 0, runeDust: 0 };
    if (blocked.has(category)) return { ok: false, reason: `category_${category}_blocked`, scrap: 0, runeDust: 0 };
    if (item?.exclusive || item?.founder || item?.holder || item?.support || item?.supporter) {
      if (item?.founder) return { ok: false, reason: "founder_flag_blocked", scrap: 0, runeDust: 0 };
      if (item?.holder) return { ok: false, reason: "holder_flag_blocked", scrap: 0, runeDust: 0 };
      if (item?.support || item?.supporter) return { ok: false, reason: "support_flag_blocked", scrap: 0, runeDust: 0 };
      return { ok: false, reason: "exclusive_flag_blocked", scrap: 0, runeDust: 0 };
    }

    const yieldRow = this._salvageYieldByRarity[rarity];
    if (!yieldRow) return { ok: false, reason: "not_salvageable_rarity", scrap: 0, runeDust: 0 };
    return {
      ok: true,
      reason: "ok",
      scrap: Number(yieldRow.scrap || 0),
      runeDust: Number(yieldRow.rune_dust || 0),
    };
  },

  _salvageableCopyCount(item) {
    return Math.max(0, this._qty(item));
  },

  _salvageRewardForQuantity(item, quantity) {
    const salvage = this._salvagePreview(item);
    const count = this._toInt(quantity, 0);
    if (!salvage.ok || count < 1) {
      return { ok: false, reason: salvage.reason, quantity: 0, scrap: 0, runeDust: 0 };
    }
    return {
      ok: true,
      reason: "ok",
      quantity: count,
      scrap: Number(salvage.scrap || 0) * count,
      runeDust: Number(salvage.runeDust || 0) * count,
    };
  },

  _slotLabel(item) {
    return this._safeText(item?.slotLabel || item?.slot, "");
  },

  _compareState(item) {
    const slot = this._normSlot(item);
    const equipped = slot ? (this.equippedBySlot?.[slot] || item?.compareTarget || null) : null;
    const selectedStats = this._normalizeStats(item?.stats || item?.data?.stat_bonus || {});
    const equippedStats = this._normalizeStats(equipped?.stats || equipped?.data?.stat_bonus || {});
    const keys = this._orderedStatKeys(selectedStats, equippedStats);
    const rows = keys.map((key) => ({
      key,
      label: this._statLabel(key),
      selected: this._toInt(selectedStats[key], 0),
      equipped: this._toInt(equippedStats[key], 0),
      delta: this._toInt(selectedStats[key], 0) - this._toInt(equippedStats[key], 0),
    }));
    return { slot, equipped, rows };
  },

  _consumableStatusTone(state) {
    const key = this._safeText(state, "").toLowerCase();
    if (key === "live") return { bg: "rgba(84,210,148,.14)", fg: "#cffff0", border: "rgba(84,210,148,.24)", label: "Live" };
    if (key === "redirect") return { bg: "rgba(120,188,255,.14)", fg: "#d9ecff", border: "rgba(120,188,255,.24)", label: "Redirect" };
    if (key === "passive") return { bg: "rgba(255,215,106,.12)", fg: "#ffe5a4", border: "rgba(255,215,106,.22)", label: "Passive" };
    if (key === "blocked") return { bg: "rgba(255,120,120,.13)", fg: "#ffd2d2", border: "rgba(255,120,120,.26)", label: "Blocked" };
    return { bg: "rgba(255,255,255,.07)", fg: "#d4deec", border: "rgba(255,255,255,.10)", label: "Unknown" };
  },

  _renderConsumableAudit(item) {
    if (!this._isConsumable(item)) return "";
    const meta = this._useMeta(item);
    const state = this._safeText(meta.state, "unknown");
    const tone = this._consumableStatusTone(state);
    const message = this._safeText(meta.message, item?.usedFor || item?.description || "");
    const activeLine = meta.active && meta.activeDescription
      ? `<div style="margin-top:8px;font-size:12px;line-height:1.55;color:#dff4ff;">${this._esc(meta.activeDescription)}</div>`
      : "";

    return `
      <section style="margin-top:18px;padding:16px;border-radius:22px;background:linear-gradient(180deg,rgba(8,12,24,.92),rgba(8,12,24,.84));border:1px solid rgba(255,255,255,.08);box-shadow:inset 0 1px 0 rgba(255,255,255,.04);">
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap;">
          <div style="font-size:11px;letter-spacing:.7px;color:#7d8aa3;text-transform:uppercase;">Consumable</div>
          <div style="padding:6px 10px;border-radius:999px;background:${tone.bg};border:1px solid ${tone.border};font-size:11px;font-weight:900;color:${tone.fg};letter-spacing:.4px;text-transform:uppercase;">${this._esc(tone.label)}</div>
        </div>
        <div style="margin-top:10px;font-size:13px;line-height:1.6;color:#d7e6f7;">${this._esc(message || "No consumable metadata available.")}</div>
        ${activeLine}
      </section>
    `;
  },

  _detailActions(item) {
    const key = this._safeText(item?.key || item?.item_key || item?.item, "");
    const ref = this._gearRef(item);
    const salvage = this._salvagePreview(item);
    const salvageQty = this._salvageableCopyCount(item);
    const actions = [];
    if (this._isOpenableBox(item)) {
      const qty = this._qty(item);
      const openAllLabel = qty > 20 ? "OPEN UP TO 20" : "OPEN ALL";
      actions.push(`
        <button onclick="event.stopPropagation(); Inventory.use('${this._esc(key)}')" type="button"
                style="flex:1 1 140px;padding:12px 14px;border-radius:14px;border:none;background:linear-gradient(180deg,#7fdcff,#2d8dff);color:#06111c;font-weight:950;letter-spacing:.4px;cursor:pointer;">
          OPEN BOX
        </button>
      `);
      if (qty > 1) {
        actions.push(`
          <button onclick="event.stopPropagation(); Inventory.openAllBoxes('${this._esc(key)}')" type="button"
                  style="flex:1 1 140px;padding:12px 14px;border-radius:14px;border:1px solid rgba(255,215,106,.34);background:rgba(255,215,106,.13);color:#ffe59a;font-weight:950;letter-spacing:.4px;cursor:pointer;">
            ${openAllLabel}
          </button>
        `);
      }
      return actions.join("");
    }
    if (this._isConsumable(item)) {
      const meta = this._useMeta(item);
      const state = this._safeText(meta.state, "unknown").toLowerCase();
      if (state === "live") {
        actions.push(`
          <button onclick="event.stopPropagation(); Inventory.use('${this._esc(key)}')" type="button"
                  style="flex:1 1 140px;padding:12px 14px;border-radius:14px;border:none;background:linear-gradient(180deg,#5fe3a1,#1b9e67);color:#08110d;font-weight:900;letter-spacing:.4px;cursor:pointer;">
            USE
          </button>
        `);
      } else if (state === "redirect") {
        actions.push(`
          <button onclick="event.stopPropagation(); Inventory.use('${this._esc(key)}')" type="button"
                  style="flex:1 1 180px;padding:12px 14px;border-radius:14px;border:none;background:linear-gradient(180deg,#7fc3ff,#407de0);color:#08111b;font-weight:900;letter-spacing:.4px;cursor:pointer;">
            ${this._esc(this._safeText(meta.redirectLabel, "OPEN SCREEN"))}
          </button>
        `);
      } else {
        const label = state === "passive" ? "PASSIVE" : "BLOCKED";
        actions.push(`
          <button type="button" disabled
                  style="flex:1 1 140px;padding:12px 14px;border-radius:14px;border:1px solid rgba(255,255,255,.10);background:rgba(255,255,255,.06);color:#a9b6c8;font-weight:900;letter-spacing:.4px;cursor:default;">
            ${label}
          </button>
        `);
      }
    }
    if (this._isGear(item)) {
      actions.push(`
        <button class="inv-equip-action" onclick="event.stopPropagation(); Inventory.equip('${this._esc(ref)}')" type="button"
                style="flex:1 1 140px;padding:12px 14px;border-radius:14px;border:none;background:linear-gradient(180deg,#6caeff,#2d65ff);color:#f5f9ff;font-weight:900;letter-spacing:.4px;cursor:pointer;">
          EQUIP
        </button>
      `);
    }
    if (this._equipmentIdentity && item?.instanceId && this._isGear(item)) {
      actions.push(`<button type="button" class="inv-equip-action inv-instance-lock"
          onclick="event.stopPropagation(); Inventory.toggleInstanceLock('${this._esc(ref)}')">${item.locked ? "UNLOCK COPY" : "LOCK COPY"}</button>`);
    }
    if (salvage.ok) {
      if (salvageQty > 1) {
        const x5Disabled = salvageQty < 5;
        actions.push(`
          <div class="inv-salvage-actions" style="display:flex;flex:1 1 100%;flex-wrap:wrap;gap:8px;">
            <button class="inv-destructive-action" onclick="event.stopPropagation(); Inventory.removeItem('${this._esc(ref)}','one')" type="button"
                    style="flex:1 1 140px;padding:12px 14px;border-radius:14px;border:1px solid rgba(255,120,120,.22);background:rgba(98,21,31,.85);color:#ffd7dc;font-weight:800;letter-spacing:.3px;cursor:pointer;">
              x1
            </button>
            <button onclick="event.stopPropagation(); Inventory.salvageMultiple('${this._esc(ref)}', 5)" type="button" ${x5Disabled ? 'disabled' : ''}
                    style="flex:1 1 90px;padding:12px 14px;border-radius:14px;border:1px solid rgba(255,120,120,.18);background:${x5Disabled ? 'rgba(255,255,255,.06)' : 'rgba(84,24,35,.78)'};color:${x5Disabled ? '#9ba7b9' : '#ffe0e4'};font-weight:800;letter-spacing:.3px;cursor:${x5Disabled ? 'default' : 'pointer'};opacity:${x5Disabled ? '0.6' : '1'};">
              x5
            </button>
            <button onclick="event.stopPropagation(); Inventory.salvageMultiple('${this._esc(ref)}', 'all')" type="button"
                    style="flex:1 1 90px;padding:12px 14px;border-radius:14px;border:1px solid rgba(255,120,120,.18);background:rgba(123,31,52,.82);color:#ffe0e4;font-weight:800;letter-spacing:.3px;cursor:pointer;">
              ALL
            </button>
          </div>
        `);
      } else {
        actions.push(`
          <button class="inv-destructive-action" onclick="event.stopPropagation(); Inventory.removeItem('${this._esc(ref)}','one')" type="button"
                  style="flex:1 1 140px;padding:12px 14px;border-radius:14px;border:1px solid rgba(255,120,120,.22);background:rgba(98,21,31,.85);color:#ffd7dc;font-weight:800;letter-spacing:.3px;cursor:pointer;">
            SALVAGE
          </button>
        `);
      }
    }
    return actions.join("");
  },

  _inspectedItem(key, options = {}) {
    if (options.source === "equipped") {
      const mounted = window.Equipped?.state?.slots || [];
      const server = Object.entries(this.equippedBySlot || {}).map(([slot,item])=>item && ({...item,slot:item.slot||slot}));
      return (options.inventoryWorn ? server : [...mounted, ...server]).find(item =>
        !item?.empty && this._gearRef(item) === String(key) && (!options.slot || this._normSlot(item) === options.slot)
      ) || null;
    }
    return this._findAvailable(key);
  },

  openItem(key, options = {}) {
    this._ensureArmoryStyle();
    const item = this._inspectedItem(key, options);
    if (!item) return;
    this.selectedItemKey = String(key);
    this._selectedItemModalOptions = options;
    try { Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("light"); } catch (_) {}
    const back = this._ensureItemModalHost();
    const body = document.getElementById("invItemBody");
    if (!back || !body) return;
    this._invItemOpener = document.activeElement;
    body.innerHTML = this._renderDetailSheet(item, options);
    this._bindArmoryInspector(body,item);
    back.hidden = false;
    back.style.display = "flex";
    back.dataset.open = "1";
    this._setItemModalScrollLock(true);
    try { window.navOpen?.("invItemBack"); } catch (_) {}
    back.querySelector("button")?.focus({preventScroll:true});
  },

  closeItem() {
    const back = document.getElementById("invItemBack");
    if (!back) return;
    back.style.display = "none";
    back.hidden = true;
    delete back.dataset.open;
    this._setItemModalScrollLock(false);
    if (this._invItemOpener?.isConnected) this._invItemOpener.focus({preventScroll:true});
    this._invItemOpener = null;
    this.selectedItemKey = null;
    this._selectedItemModalOptions = null;
    try { window.navClose?.("invItemBack"); } catch (_) {}
  },

  _renderCards(filtered) {
    return (filtered || []).map((item) => {
      const key = item.key || item.item_key || item.item;
      const amountNum = this._qty(item);
      const level = Math.max(1, this._toInt(item?.level ?? item?.data?.level, 1));
      const stats = this._normalizeStats(item?.stats || item?.data?.stat_bonus || {});
      const [icon,...otherArt] = this._inventoryArtSources(item);
      const name = this._safeText(item.name, key || "Unknown Item");
      const rarityMeta = this._rarityMeta(item?.rarity || "common");
      const typeLabel = this._safeText(item?.type || item?.category, "Misc");
      const slotLabel = this._slotLabel(item);
      const description = this._itemDescription(item);
      const isGear = this._isGear(item);
      const statChips = this._orderedStatKeys(stats)
        .slice(0, 3)
        .map((statKey) => `
          <span style="padding:4px 8px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);font-size:11px;color:#dce7f9;">
            ${this._esc(this._statLabel(statKey))} +${this._esc(String(this._toInt(stats[statKey], 0)))}
          </span>
        `)
        .join("");

      const keyEsc = String(key || "")
        .replace(/\\/g, "\\\\")
        .replace(/'/g, "\\'");

      return `
        <button type="button"
             onclick="Inventory.openItem('${keyEsc}')"
             style="background:linear-gradient(180deg,rgba(23,29,47,.94),rgba(9,12,22,.94));border:1px solid rgba(255,255,255,.08);border-radius:22px;padding:14px;text-align:left;position:relative;transition:0.22s;cursor:pointer;color:#fff;box-shadow:0 12px 26px rgba(0,0,0,.18);">
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;margin-bottom:12px;">
            <span style="padding:5px 9px;border-radius:999px;background:${rarityMeta.glow};color:${rarityMeta.color};font-size:10px;font-weight:900;letter-spacing:.55px;text-transform:uppercase;">
              ${this._esc(rarityMeta.label)}
            </span>
            <span style="padding:5px 9px;border-radius:999px;background:rgba(255,255,255,.07);color:#f7fbff;font-size:10px;font-weight:800;letter-spacing:.45px;">
              ×${this._esc(String(amountNum))}
            </span>
          </div>

          <div style="display:grid;grid-template-columns:86px 1fr;gap:12px;align-items:start;">
            <img src="${this._esc(icon)}" width="86" height="86"
               style="border:2px solid ${rarityMeta.color};box-shadow:0 0 0 4px ${rarityMeta.glow};border-radius:18px;background:rgba(255,255,255,.04);object-fit:cover;"
               data-inv-art-remaining="${this._esc(JSON.stringify(otherArt))}" onerror="Inventory._recoverInventoryArt(this)">

            <div>
              <div style="font-size:15px;font-weight:900;color:#f7fbff;line-height:1.25;min-height:38px;">
                ${this._esc(name)}
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
                <span style="padding:4px 8px;border-radius:999px;background:rgba(255,255,255,.06);font-size:10px;letter-spacing:.45px;color:#d2dbea;text-transform:uppercase;">
                  ${this._esc(typeLabel)}
                </span>
                ${slotLabel ? `<span style="padding:4px 8px;border-radius:999px;background:rgba(91,121,255,.16);font-size:10px;letter-spacing:.45px;color:#b8c8ff;text-transform:uppercase;">${this._esc(slotLabel)}</span>` : ""}
                ${isGear ? `<span style="padding:4px 8px;border-radius:999px;background:rgba(255,215,106,.13);font-size:10px;letter-spacing:.45px;color:#ffd76a;">★ ${this._esc(String(level))}</span>` : ""}
              </div>
              ${statChips ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;">${statChips}</div>` : ""}
              <div style="margin-top:10px;font-size:11px;line-height:1.45;color:${description ? "#99a8bf" : "#7f8a9c"};">
                ${this._esc(description || (isGear ? "Equipment item." : "Misc item."))}
              </div>
            </div>
          </div>

          <div style="margin-top:12px;font-size:11px;letter-spacing:.55px;color:#7d8aa3;text-transform:uppercase;">
            Tap for details${isGear ? " and compare" : ""}
          </div>
        </button>
      `;
    }).join("");
  },

  _renderCardsPremium(filtered) {
    return (filtered || []).map((item) => {
      const key = item.key || item.item_key || item.item;
      const amountNum = this._qty(item);
      const level = Math.max(1, this._toInt(item?.level ?? item?.data?.level, 1));
      const stats = this._normalizeStats(item?.stats || item?.data?.stat_bonus || {});
      const [icon,...otherArt] = this._inventoryArtSources(item);
      const name = this._safeText(item.name, key || "Unknown Item");
      const rarityMeta = this._rarityMeta(item?.rarity || "common");
      const typeLabel = this._safeText(item?.type || item?.category, "Misc");
      const slotLabel = this._slotLabel(item);
      const description = this._excerpt(this._itemDescription(item), 72);
      const isGear = this._isGear(item);
      const statChips = this._orderedStatKeys(stats)
        .slice(0, 4)
        .map((statKey) => `
          <span style="padding:5px 8px;border-radius:999px;background:rgba(154,179,255,.11);border:1px solid rgba(154,179,255,.16);font-size:11px;color:#edf3ff;font-weight:700;line-height:1;">
            ${this._esc(this._statLabel(statKey))} +${this._esc(String(this._toInt(stats[statKey], 0)))}
          </span>
        `)
        .join("");

      const keyEsc = String(key || "")
        .replace(/\\/g, "\\\\")
        .replace(/'/g, "\\'");

      return `
        <button type="button"
             onclick="Inventory.openItem('${keyEsc}')"
             style="background:
               radial-gradient(circle at top right, rgba(91,121,255,.10), transparent 34%),
               linear-gradient(180deg,rgba(23,29,47,.96),rgba(8,11,20,.97));
               border:1px solid rgba(255,255,255,.08);border-radius:22px;padding:14px 15px;text-align:left;position:relative;transition:0.22s;cursor:pointer;color:#fff;box-shadow:0 16px 28px rgba(0,0,0,.2), inset 0 1px 0 rgba(255,255,255,.05);">
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:12px;">
            <span style="padding:5px 9px;border-radius:999px;background:${rarityMeta.glow};color:${rarityMeta.color};font-size:10px;font-weight:900;letter-spacing:.55px;text-transform:uppercase;border:1px solid rgba(255,255,255,.06);">
              ${this._esc(rarityMeta.label)}
            </span>
            <span style="padding:5px 9px;border-radius:999px;background:rgba(255,255,255,.07);color:#f7fbff;font-size:10px;font-weight:800;letter-spacing:.45px;border:1px solid rgba(255,255,255,.05);">
              ×${this._esc(String(amountNum))}
            </span>
          </div>

          <div style="display:grid;grid-template-columns:92px minmax(0,1fr);gap:14px;align-items:start;">
            <img src="${this._esc(icon)}" width="92" height="92"
               style="border:2px solid ${rarityMeta.color};box-shadow:0 0 0 4px ${rarityMeta.glow};border-radius:20px;background:rgba(255,255,255,.04);object-fit:cover;flex-shrink:0;"
               data-inv-art-remaining="${this._esc(JSON.stringify(otherArt))}" onerror="Inventory._recoverInventoryArt(this)">

            <div style="min-width:0;">
              <div style="font-size:16px;font-weight:900;color:#f7fbff;line-height:1.22;min-height:40px;word-break:break-word;">
                ${this._esc(name)}
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
                <span style="padding:4px 8px;border-radius:999px;background:rgba(255,255,255,.06);font-size:10px;letter-spacing:.45px;color:#d2dbea;text-transform:uppercase;border:1px solid rgba(255,255,255,.05);">
                  ${this._esc(typeLabel)}
                </span>
                ${slotLabel ? `<span style="padding:4px 8px;border-radius:999px;background:rgba(91,121,255,.18);font-size:10px;letter-spacing:.45px;color:#c6d4ff;text-transform:uppercase;border:1px solid rgba(91,121,255,.22);">${this._esc(slotLabel)}</span>` : ""}
                ${isGear ? `<span style="padding:4px 8px;border-radius:999px;background:rgba(255,215,106,.13);font-size:10px;letter-spacing:.45px;color:#ffd76a;border:1px solid rgba(255,215,106,.18);">EQUIP · ★ ${this._esc(String(level))}</span>` : ""}
              </div>
              ${statChips ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;">${statChips}</div>` : ""}
              <div style="margin-top:10px;font-size:11px;line-height:1.45;color:${description ? "#99a8bf" : "#7f8a9c"};min-height:31px;">
                ${this._esc(description || (isGear ? "Equipment item." : "Misc item."))}
              </div>
            </div>
          </div>

          <div style="margin-top:12px;font-size:10px;letter-spacing:.6px;color:#7d8aa3;text-transform:uppercase;opacity:.92;">
            Tap to inspect${isGear ? " · compare equipped" : ""}
          </div>
        </button>
      `;
    }).join("");
  },

  // Same Lucide Bone, Hammer and Gem artwork as Tactical Ops loot receipts, with no new runtime dependency.
  /*
   * ISC License
   *
   * Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.
   *
   * Permission to use, copy, modify, and/or distribute this software for any
   * purpose with or without fee is hereby granted, provided that the above
   * copyright notice and this permission notice appear in all copies.
   *
   * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
   * WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
   * MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
   * ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
   * WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
   * ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
   * OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
   */
  _resourceIcon(resource) {
    const paths = {
      bones: '<path d="M17 10c.7-.7 1.69 0 2.5 0a2.5 2.5 0 1 0 0-5 .5.5 0 0 1-.5-.5 2.5 2.5 0 1 0-5 0c0 .81.7 1.8 0 2.5l-7 7c-.7.7-1.69 0-2.5 0a2.5 2.5 0 0 0 0 5c.28 0 .5.22.5.5a2.5 2.5 0 1 0 5 0c0-.81-.7-1.8 0-2.5Z"/>',
      scrap: '<path d="m15 12-8.373 8.373a1 1 0 1 1-3-3L12 9"/><path d="m18 15 4-4"/><path d="m21.5 11.5-1.914-1.914A2 2 0 0 1 19 8.172V7l-2.26-2.26a6 6 0 0 0-4.202-1.756L9 2.96l.92.82A6.18 6.18 0 0 1 12 8.4V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5"/>',
      rune_dust: '<path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>',
    };
    return `<svg class="inv-resource-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65"
                 stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths[resource]}</svg>`;
  },

  _inventoryArtSources(item) {
    // Presentation only: resolve the authoritative catalog key, never the instance ID.
    // Known filename mismatches use the exact same item's published art.
    const key = String(item?.item_key || item?.itemKey || item?.key || item?.item || "").trim().toLowerCase();
    const aliases = {
      husky_plushie: "/assets/items/Husky_Plushie.png",
      lucky_collar: "/assets/items/Lucky_Collar.png",
      icecrystal: "/assets/items/Icecrystal.png",
      encrypted_datapad: "/assets/items/decrypt_datapad.png",
      stormhowl_offhand: "/assets/equip/stormhowl_shield.png",
      lunar_howl_shield: "/assets/equip/lunar_howl_offhand.png"
    };
    const supplied = [item?.icon, item?.image, item?.image_path, item?.img, item?.imageUrl, item?.data?.image_path, item?.data?.image];
    const safeKey = /^[a-z0-9_]+$/.test(key);
    const gear = this._isGear(item) || ["gear", "exclusive"].includes(this._normType(item));
    const folders = gear ? ["equip", "items"] : ["items", "equip"];
    const knownAlias = Object.hasOwn(aliases,key) ? aliases[key] : "";
    const local = safeKey ? folders.map(folder => "/assets/" + folder + "/" + key + ".png") : [];
    const isPlaceholder = value => /(?:^|\/)(?:_?unknown|placeholder)\.(?:png|webp)(?:[?#]|$)/i.test(value);
    const sources = [knownAlias, ...supplied.filter(value => typeof value === "string" && !isPlaceholder(value)), ...local];
    if (safeKey) sources.push("https://res.cloudinary.com/dnjwvxinh/image/upload/f_auto,q_auto/" + folders[0] + "/" + key + ".png");
    sources.push("/assets/items/_unknown.png");
    return [...new Set(sources.filter(value => typeof value === "string" && value.trim()).map(value => value.trim()))];
  },

  _recoverInventoryArt(image) {
    const remaining = JSON.parse(image.dataset.invArtRemaining || "[]");
    if (remaining.length) {
      const next = remaining.shift();
      image.dataset.invArtRemaining = JSON.stringify(remaining);
      image.src = next;
      return;
    }
    image.hidden = true;
    image.parentElement?.classList.add("inv-art-unavailable");
  },

  _renderDetailSheet(item, options = {}) {
    const rarity = this._rarityMeta(item?.rarity);
    const [icon, ...otherArt] = this._inventoryArtSources(item);
    const qty = this._qty(item);
    const slotLabel = this._slotLabel(item);
    const setInfo = this._safeText(item?.set || item?.setName || item?.set_name || item?.data?.set, "");
    const status = this._itemStatus(item, options);
    const locked = item?.locked === true || item?.isLocked === true || item?.is_locked === true;
    const level = this._itemLevel(item);
    const description = this._itemDescription(item);
    const stats = this._normalizeStats(item?.stats || item?.data?.stat_bonus || {});
    const statKeys = this._orderedStatKeys(stats);
    const compare = this._compareState(item);
    const eq = compare.equipped;
    const statCards = statKeys.map(key => `<div><span>${this._esc(this._statLabel(key))}</span><b>${this._esc(this._fmtDelta(stats[key]))}</b></div>`).join("");
    const compareBlock = this._isGear(item) && options.source !== "equipped" && eq?.upgradeProjectionUnavailable ? '<section class="inv-inspect-section"><h3>Equipment Compare</h3><p>Equipped upgrade details unavailable. Try reopening Armory.</p></section>' : this._isGear(item) && options.source !== "equipped" ? `
      <section class="inv-inspect-section">
        <h3>Equipment Compare</h3>
        <p>${eq ? `Against ${this._esc(eq.name || eq.key || "equipped gear")}` : "No item equipped in this slot."}</p>
        ${compare.rows.length ? `<div class="inv-compare" role="table" aria-label="Item stat differences">
          <div class="inv-compare-row inv-compare-labels" role="row">
            <span role="columnheader">Stat</span><span role="columnheader">Equipped</span><span role="columnheader">Selected</span><span role="columnheader">Change</span>
          </div>
          ${compare.rows.map(row => `<div class="inv-compare-row" role="row">
            <span role="cell">${this._esc(row.label)}</span>
            <span role="cell">${this._esc(eq ? this._fmtDelta(row.equipped) : "—")}</span>
            <b role="cell">${this._esc(this._fmtDelta(row.selected))}</b>
            <b role="cell" data-change="${row.delta > 0 ? "gain" : row.delta < 0 ? "loss" : "even"}">${this._esc(this._fmtDelta(row.delta))}</b>
          </div>`).join("")}
        </div>` : '<p>No comparable item stats.</p>'}
      </section>` : "";
    const wornActions = options.inventoryWorn && this._isGear(item) && this._normSlot(item) ? `
      <button type="button" class="inv-equip-action" data-inv-replace-slot="${this._esc(this._normSlot(item))}">Choose replacement</button>
      ${typeof window.Forge?.openUpgrade === "function" && (item.key || item.item_key || item.itemKey) ? '<button type="button" class="inv-forge-link" data-inv-forge>Open Forge</button>' : ""}
    ` : "";
    const actions = wornActions || (options.actions === false ? "" : this._detailActions(item));
    const salvage = options.actions === false || !this._isGear(item) ? null : this._salvagePreview(item);
    const salvageCount = salvage?.ok ? this._salvageableCopyCount(item) : 0;
    const salvageAll = salvageCount > 1 ? this._salvageRewardForQuantity(item, salvageCount) : null;
    const salvageDetails = salvage ? `
      <section class="inv-inspect-section inv-salvage-preview">
        <h3>Salvage estimate</h3>
        ${salvage.ok ? `<p>One copy: <b>+${salvage.scrap} Scrap</b> · <b>+${salvage.runeDust} Rune Dust</b></p>
          ${salvageAll?.ok ? `<p>All ${salvageCount} available: <b>+${salvageAll.scrap} Scrap</b> · <b>+${salvageAll.runeDust} Rune Dust</b></p>` : ""}`
          : `<p>${this._esc(this._salvageReasonText(salvage.reason, item?.name || item?.key || "This item"))}</p>`}
      </section>` : "";

    return `
      <section class="inv-inspect-hero" data-gear-rarity="${this._esc(rarity.key)}">
        <div class="inv-inspect-art gear-rarity-mark${icon ? "" : " inv-art-unavailable"}">
          ${icon ? `<img src="${this._esc(icon)}" alt="" decoding="async"
               data-inv-art-remaining="${this._esc(JSON.stringify(otherArt))}" onerror="Inventory._recoverInventoryArt(this);">` : ""}
        </div>
        <div class="inv-inspect-identity">
          <span class="inv-rarity-caption">${this._esc(rarity.label)}</span>
          <h3>${this._esc(item?.name || item?.key || "Unknown Item")}</h3>
          <p>${this._esc([slotLabel || item?.type || item?.category, level ? (item.instanceId ? `★${level}` : `Lv. ${level}`) : "", options.source === "equipped" ? "" : `${qty} available`].filter(Boolean).join(" · "))}</p>
          ${status || locked ? `<p class="inv-inspect-status">${this._esc([status,locked ? "Locked" : ""].filter(Boolean).join(" · "))}</p>` : ""}
          ${setInfo ? `<p class="inv-inspect-set">Set: ${this._esc(setInfo)}</p>` : ""}
        </div>
      </section>
      ${typeof item?.sourceLabel === "string" && item.sourceLabel ? `<div class="inv-inspect-source"><span>Found through</span> ${this._esc(item.sourceLabel)}</div>` : ""}
      ${description || item?.usedFor ? `<div class="inv-inspect-desc">
        ${description ? `<p>${this._esc(description)}</p>` : ""}${item?.usedFor ? `<p>Use: ${this._esc(item.usedFor)}</p>` : ""}
      </div>` : ""}
      ${item?.upgradeProjectionUnavailable ? '<p>Upgrade details unavailable. Try reopening Armory.</p>' : ""}
      ${statCards ? `<section class="inv-inspect-section"><h3>Item Stats</h3><div class="inv-stat-grid">${statCards}</div></section>` : ""}
      ${this._renderConsumableAudit(item)}
      ${compareBlock}
      ${salvageDetails}
      ${actions ? `<section class="inv-inspect-actions" aria-label="Item actions">${actions}</section>` : ""}
    `;
  },

  _prestigeCrest(tier) {
    return ["rare", "epic", "legendary", "mythic"].includes(tier)
      ? `<svg class="inv-prestige-crest" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="/assets/item-rarity-crests.svg#${tier}"/></svg>`
      : "";
  },

  _renderCompactTiles(filtered) {
    return (filtered || []).map(item => {
      const key = this._gearRef(item);
      const qty = this._qty(item);
      const [icon, ...otherArt] = this._inventoryArtSources(item);
      const name = this._safeText(item.name,key || "Unknown Item");
      const rarity = this._rarityMeta(item?.rarity);
      const status = this._itemStatus(item);
      const level = this._itemLevel(item);
      const locked = item?.locked === true || item?.isLocked === true || item?.is_locked === true;
      return `
        <button type="button" class="inv-compact-tile ah-gear-prestige" data-inv-item-key="${this._esc(String(key || ""))}" data-gear-rarity="${this._esc(rarity.key)}"
                aria-label="${this._esc(`View ${name}${item.instanceId && level ? `, ${level} stars` : ""}${qty > 1 ? `, ${qty} available` : ""}${status ? `, ${status}` : ""}${locked ? ", locked" : ""}`)}">
          <span class="inv-art-well ah-gear-prestige-well${icon ? "" : " inv-art-unavailable"}">
            ${this._prestigeCrest(rarity.key)}
            ${icon ? `<img class="inv-compact-art" src="${this._esc(icon)}" alt="" loading="lazy" decoding="async"
                 data-inv-art-remaining="${this._esc(JSON.stringify(otherArt))}" onerror="Inventory._recoverInventoryArt(this);">` : ""}
            ${qty > 1 ? `<span class="inv-compact-qty">×${qty}</span>` : ""}
          </span>
          <span class="inv-compact-name">${this._esc(name)}</span>
          <span class="inv-item-meta"><span class="inv-rarity-caption">${this._esc(rarity.label)}</span>${level ? ` <span>${item.instanceId ? "★" : "Lv. "}${level}</span>` : ""}</span>
          ${status || locked ? `<span class="inv-item-status">${this._esc([status,locked ? "Locked" : ""].filter(Boolean).join(" · "))}</span>` : ""}
        </button>`;
    }).join("");
  },

  showTab(type) {
    const changed = this.currentTab !== type;
    if (type !== "gear") this._armorySlot = null;
    this.currentTab = type;
    if (changed) {
      const pane = this._scrollPane();
      if (pane) pane.scrollTop = 0;
    }

    document.querySelectorAll(".inv-tabs .tab-btn").forEach(button => {
      const selected = button.dataset.type === type;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });

    let filtered = this.items || [];

    if (type !== "all") {
      filtered = filtered.filter((item) => {
        if (type === "gear") return this._isGear(item);
        if (type === "consumable") return this._isConsumable(item);
        if (type === "utility") return !this._isGear(item) && !this._isConsumable(item);
        return true;
      });
    }

    if(type === "gear" && this._armorySlot) filtered = filtered.filter(item => this._normSlot(item) === this._armorySlot);
    const clear = document.getElementById("invClearSlot");
    if (clear) {
      clear.hidden = !this._armorySlot;
      clear.textContent = this._armorySlot ? this._armorySlot.replaceAll("_"," ")+" ×" : "";
    }
    const count = document.getElementById("invCount");
    if (count) count.textContent = filtered.length + (filtered.length === 1 ? " item" : " items");
    const grid = document.getElementById("inventory-grid");
    if (!grid) return;

    if (!filtered.length) {
      grid.classList.add("inv-compact-grid");
      grid.innerHTML = `<p style="grid-column:1/-1;opacity:0.6;margin:50px 0;text-align:center;">No items</p>`;
      this._refreshSelectedItem();
      return;
    }

    grid.classList.add("inv-compact-grid");
    grid.innerHTML = this._renderCompactTiles(filtered);
    this._refreshSelectedItem();
  },

  // === helper: find item by key ===
  findByKey(key) {
    if (!key) return null;
    const inventoryItem = this._findAvailable(key);
    if (inventoryItem) return inventoryItem;
    return (window.Equipped?.state?.slots || []).find((it) => {
      if (!it || it.empty) return false;
      const k = it.key || it.item_key || it.itemKey || it.item;
      return k === key;
    }) || null;
  },

  openEquippedItem(key,slot) {
    return this.openItem(key, { actions: false, source: "equipped",slot });
  },

  // === SALVAGE DUPES (killer) ===
  async salvageDupes() {
    if (this._equipmentIdentity || this._equipmentStateUnavailable) return this._gearUnavailable();
    const perfT0 = window.__ahPerf?.now?.() || Date.now();
    const apiPost = window.S?.apiPost || window.apiPost;

    const keep = 1;
    const rarityMax = "uncommon"; // MVP: safe clean, no rare+

    Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");

    const ok = confirm(
      `Salvage duplicate GEAR items?\n\n• Keep ${keep} of each\n• Salvage up to: ${rarityMax}\n\nYou’ll get Scrap + Shards back.`
    );
    if (!ok) return;

    const btn = document.getElementById("btnSalvageDupes");
    if (btn) btn.disabled = true;

    try {
      const res = await apiPost("/webapp/inventory/salvage_dupes", {
        keep,
        rarityMax,
        run_id: this._mkRunId("w_inv_salvage_dupes"),
      });

      if (!res?.ok) throw new Error(res?.reason || "Failed");

      if (res.reason === "NO_DUPES") {
        Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("success");
        this._toast("No dupes to salvage (with current filters).");
        return;
      }

      const y = res.yielded || {};
      const parts = Object.keys(y)
        .sort()
        .map((k) => `+${y[k]} ${k}`)
        .slice(0, 5);

      Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("success");
      this._toast(`Salvaged dupes ✅ ${parts.join(" · ")}`);

      await this.open(); // refresh
    } catch (e) {
      Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("error");
      this._toast("Salvage failed: " + (e?.message || "Error"));
    } finally {
      if (btn) btn.disabled = false;
      this._perfAction("inventory_salvage_dupes", perfT0);
    }
  },

  // === USE ITEM ===
async use(key) {
  const perfT0 = window.__ahPerf?.now?.() || Date.now();
  const item = this.findByKey(key);
  if (!item || this._normType(item) !== "consumable") return;
  if (String(key || "").toLowerCase() === "bone_pack") {
    try {
      await this._openBonePackPreview();
    } catch (error) {
      Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("error");
      this._toast(error?.data?.message || error?.message || "Bone Pack preview failed.");
    } finally {
      this._perfAction("inventory_bone_pack_preview", perfT0);
    }
    return;
  }
  if (this._isOpenableBox(item)) {
    this._perfAction("inventory_box_open", perfT0);
    return this._openBoxRequest(key, { count: 1 });
  }
  const meta = this._useMeta(item);
  const state = this._safeText(meta.state, "unknown").toLowerCase();

  if (state === "redirect") {
    Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("light");
    if (!this._handleRedirectTarget(meta.redirectTarget, meta.message)) {
      this._toast(meta.message || "Open the required screen to use this item.");
    }
    this._perfAction("inventory_use", perfT0);
    return;
  }

  if (state === "blocked" || state === "passive" || state === "unknown") {
    Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("warning");
    this._toast(meta.message || "This item can't be used right now.");
    this._perfAction("inventory_use", perfT0);
    return;
  }

  if (String(key) === "respec_token") {
    const ok = confirm(
      "This resets allocated stats and refunds points. Gear, pets, level and inventory stay safe.\n\nUse 1 Respec Token?"
    );
    if (!ok) {
      this._perfAction("inventory_use", perfT0);
      return;
    }
  }

  Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");
  const apiPost = window.S?.apiPost || window.apiPost;

  try {
    const res = await apiPost("/webapp/inventory/use", {
      key,
      run_id: this._mkRunId("w_inv_use"),
      confirm_respec: String(key) === "respec_token",
    });
    if (res.ok) {
      Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("success");
      this.activeEffects = this._activeEffectsFromResponse(res);
      this._renderActiveEffectsPanel();

      // ✅ UPDATE BUFFS LINE INSTANTLY
      try { window.renderBuffs?.(res.profile || res); } catch (_) {}

      if (res?.redirectTarget) {
        this._handleRedirectTarget(res.redirectTarget, res.message);
      }

      if (res.message) this._toast(res.message);

      this.closeItem();
      await this.open();
    } else {
      throw Object.assign(new Error(res?.message || res?.reason || "Failed"), { data: res });
    }
  } catch (e) {
    const data = e?.data || {};
    const msg = data?.message || e?.message || data?.reason || "Error";
    if (data?.redirectTarget && this._handleRedirectTarget(data.redirectTarget, data.message || msg)) {
      return;
    }
    const failureState = this._safeText(data?.useMeta?.state, "").toLowerCase();
    Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.(failureState === "blocked" ? "warning" : "error");
    this._toast(msg);
  } finally {
    this._perfAction("inventory_use", perfT0);
  }
},

  async salvageMultiple(key, quantity) {
    if (this._equipmentIdentity || this._equipmentStateUnavailable) return this._salvageExactCopy(key,quantity);
    const perfT0 = window.__ahPerf?.now?.() || Date.now();
    const item = this.findByKey(key);
    if (!item) return;

    const itemName = String(item.name || key || "item");
    const salvage = this._salvagePreview(item);
    if (!salvage.ok) {
      this._toast(this._salvageReasonText(salvage.reason, itemName));
      return;
    }

    const maxQty = this._salvageableCopyCount(item);
    const requested = String(quantity || "").toLowerCase() === "all"
      ? maxQty
      : this._toInt(quantity, 0);

    if (!Number.isInteger(requested) || requested < 1) {
      this._toast("Quantity must be 1 or more.");
      return;
    }

    if (requested > maxQty) {
      this._toast(`You only have ${maxQty} salvageable cop${maxQty === 1 ? 'y' : 'ies'} of ${itemName}.`);
      return;
    }

    const reward = this._salvageRewardForQuantity(item, requested);
    const ok = confirm(
      `Salvage ${requested}x ${itemName}?\n\nExpected reward: ${reward.scrap} scrap and ${reward.runeDust} rune dust.`
    );
    if (!ok) return;

    Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");

    const apiPost = window.S?.apiPost || window.apiPost;
    if (typeof apiPost !== "function") {
      this._toast("Can't reach inventory right now.");
      return;
    }

    const pendingKey = `${String(key)}:salvage:${requested}`;
    this._removePending = this._removePending || new Set();
    if (this._removePending.has(pendingKey)) return;
    this._removePending.add(pendingKey);

    try {
      const res = await apiPost("/webapp/inventory/salvage-multiple", {
        itemId: String(key),
        quantity: requested,
        run_id: this._mkRunId("w_inv_salvage_multi"),
      });

      if (!res?.ok) {
        const err = new Error(String(res?.message || "Salvage failed"));
        err.data = res;
        throw err;
      }

      Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("success");
      const fallbackText = res?.message || `Salvaged ${requested}x ${itemName}.`;
      const lines = this._buildSalvageToastLines(res, { salvagedCount: requested, fallbackText });
      this._showProgressToast({ title: "Salvage Complete", lines }, fallbackText);
      this.closeItem();
      await this.open();
    } catch (e) {
      Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("error");
      const reason = e?.data?.code || e?.data?.reason || e?.message || "";
      const message = e?.data?.message || this._salvageReasonText(reason, itemName) || "Salvage failed.";
      this._toast(String(message));
    } finally {
      this._removePending.delete(pendingKey);
      this._perfAction("inventory_salvage_multiple", perfT0);
    }
  },

  async _resumePreparedSalvage(button) {
    if (!this._salvageRecoveryOffered || this._salvageRecoveryPending) return;
    this._salvageRecoveryPending = true;
    button.disabled = true;
    try {
      const post = window.S?.apiPost || window.apiPost;
      const res = await post("/webapp/inventory/salvage-multiple",{equipmentInstancesV1:true,resumePrepared:true});
      if (res?.ok !== true) throw Object.assign(Error(res?.message || "Could not recover this salvage."),{data:res});
      const result = res.result ?? res.data ?? res;
      if (!Number.isSafeInteger(result.salvagedCount) || result.salvagedCount < 1 || !Number.isSafeInteger(result.gearRevision)) {
        throw Error("Could not verify the salvage receipt.");
      }
      const lines = this._buildSalvageToastLines(result,{salvagedCount:result.salvagedCount});
      await this.open();
      this._showProgressToast({title:"Salvage Complete",lines},"Your earlier salvage was confirmed.");
    } catch (error) {
      this._toast(error?.data?.message || error.message || "Could not recover this salvage.");
    } finally {
      this._salvageRecoveryPending = false;
      if (button.isConnected) button.disabled = false;
    }
  },

  async _salvageExactCopy(ref, quantity) {
    const item = this._findAvailable(ref);
    if (!item || this._equipmentStateUnavailable || !this._equipmentIdentity || item.salvageAvailable !== true) return this._gearUnavailable();
    const max = item.instanceId ? 1 : this._salvageableCopyCount(item);
    const count = quantity === "all" ? max : Number(quantity);
    if (!Number.isSafeInteger(count) || count < 1 || count > max) return this._gearUnavailable();
    const eligibility = this._salvagePreview(item);
    if (!eligibility.ok) return this._toast(this._salvageReasonText(eligibility.reason,item.name));
    const level = this._itemLevel(item);
    const shown = (item.instanceId && level ? "★" + level + " " : "") + this._safeText(item.name,"item");
    if (!confirm(`Salvage ${count} × ${shown}? This destroys the selected ${count === 1 ? "copy" : "copies"}.`)) return;
    try {
      const {gearRevision,instanceId} = this._equipmentRequest(ref);
      const post = window.S?.apiPost || window.apiPost;
      const response = await window.EquipmentInstancesV1.mutate(post,"/webapp/inventory/salvage-multiple",{
        itemId:item.key || item.item_key || item.itemKey || item.item,instanceId,gearRevision,quantity:count
      },this._mkRunId("w_inv_exact_salvage"));
      const result = response.result ?? response.data ?? response;
      const lines = this._buildSalvageToastLines(result, {salvagedCount:result.salvagedCount});
      this.closeItem();
      await this.open();
      this._showProgressToast({title:"Salvage Complete",lines},`Salvaged ${result.salvagedCount} × ${shown}.`);
      return response;
    } catch (error) {
      this._toast(error?.data?.message || error.message || "Salvage was not confirmed.");
      if (window.EquipmentInstancesV1?.conflict(error?.data || error)) await this.open();
    }
  },

  // === SALVAGE ITEM (single item only) ===
  async removeItem(key, mode = "one") {
    if (this._equipmentIdentity || this._equipmentStateUnavailable) return this._salvageExactCopy(key,1);
    const perfT0 = window.__ahPerf?.now?.() || Date.now();
    const item = this.findByKey(key);
    if (!item) return;

    const itemName = String(item.name || key || "item");
    const salvage = this._salvagePreview(item);
    if (!salvage.ok) {
      this._toast(this._salvageReasonText(salvage.reason, itemName));
      return;
    }

    const ok = confirm(
      `Salvage ${itemName} for ${salvage.scrap} scrap and ${salvage.runeDust} rune dust?`
    );
    if (!ok) return;

    Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");

    const apiPost = window.S?.apiPost || window.apiPost;
    if (typeof apiPost !== "function") {
      this._toast("Can't reach inventory right now.");
      return;
    }

    const pendingKey = `${String(key)}:salvage`;
    this._removePending = this._removePending || new Set();
    if (this._removePending.has(pendingKey)) return;
    this._removePending.add(pendingKey);

    try {
      const res = await apiPost("/webapp/inventory/remove", {
        key: String(key),
        run_id: this._mkRunId("w_inv_salvage_one"),
      });

      if (!res?.ok) {
        throw new Error(
          String(res?.message || this._salvageReasonText(res?.reason, itemName) || "Salvage failed")
        );
      }

      Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("success");
      this._toast(
        res?.message || `Salvaged ${itemName}: +${salvage.scrap} scrap, +${salvage.runeDust} rune dust.`
      );
      this.closeItem();
      await this.open();
    } catch (e) {
      Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("error");
      const reason = e?.data?.reason || e?.message || "";
      const message = e?.data?.message || this._salvageReasonText(reason, itemName) || "Salvage failed.";
      this._toast(String(message));
    } finally {
      this._removePending.delete(pendingKey);
      this._perfAction("inventory_salvage_one", perfT0);
    }
  },

  // === EQUIP ===
  async equip(key, options = {}) {
    const perfT0 = window.__ahPerf?.now?.() || Date.now();
    const item = this._equipmentIdentity ? this._findAvailable(key) : this.findByKey(key);
    const serverValidated = options?.serverValidated === true;
    if ((!item || !this._isGear(item)) && !serverValidated) return;

    if (this._equipPending) return {ok:false, reason:"equip_pending"};
    this._equipPending = true;
    const button = document.querySelector("#invItemBody .inv-equip-action:not(.inv-instance-lock)");
    if (button) { button.disabled = true; button.textContent = "Equipping…"; }
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("light");
    const apiPost = window.S?.apiPost || window.apiPost;

    try {
      const binding = this._equipmentRequest(key);
      const catalogKey = item?.key || item?.item_key || item?.itemKey || item?.item || key;
      const res = binding
        ? await window.EquipmentInstancesV1.mutate(apiPost,"/webapp/inventory/equip",{...binding,key:catalogKey},this._mkRunId("w_inv_equip"))
        : await apiPost("/webapp/inventory/equip", { key });
      if (res.ok) {
        window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("success");
        if (options?.silent !== true) this._showProgressToast({
          title:"Gear equipped", message:res.message || this._safeText(item?.name,"Item")
        },res.message || `${this._safeText(item?.name,"Item")} equipped.`);
        if (options?.skipRefresh !== true) {
          this.closeItem();
          await this.open();
          const tile = Array.from(document.querySelectorAll(".inv-compact-tile")).find(node => node.dataset.invItemKey === String(key));
          if (tile && this._itemStatus(this.findByKey(key))) {
            tile.classList.add("inv-equip-confirmed");
            setTimeout(() => tile.classList.remove("inv-equip-confirmed"), 340);
          }
        }
        try { await window.Onboarding?.afterManualEquip(res, catalogKey); } catch (_) {}
        return res;
      } else {
        throw new Error(res.reason || "Failed");
      }
    } catch (e) {
      window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("error");
      if (options?.silent !== true) this._toast("Cannot equip: " + (e.message || "Error"));
      if (window.EquipmentInstancesV1?.conflict(e?.data || e)) await this.open();
      return { ok: false, reason: e?.data?.reason || e.message || "equip_failed" };
    } finally {
      this._equipPending = false;
      if (button?.isConnected) { button.disabled = false; button.textContent = "EQUIP"; }
      this._perfAction("inventory_equip", perfT0);
    }
  },

  // kept for compatibility (not used by inventory view anymore)
  async unequip(slot) {
    if (this._equipmentIdentity || this._equipmentStateUnavailable) return this._gearUnavailable();
    const perfT0 = window.__ahPerf?.now?.() || Date.now();
    const s = String(slot || "").toLowerCase();
    if (!s) return;

    Telegram.WebApp.HapticFeedback?.impactOccurred?.("light");
    const apiPost = window.S?.apiPost || window.apiPost;

    try {
      const res = await apiPost("/webapp/inventory/unequip", { slot: s });
      if (res.ok) {
        Telegram.WebApp.HapticFeedback?.notificationOccurred?.("success");
        if (res.message) Telegram.WebApp.showAlert(res.message);
        this.closeItem();
        await this.open();
      } else {
        throw new Error(res.reason || "Failed");
      }
    } catch (e) {
      Telegram.WebApp.HapticFeedback?.notificationOccurred?.("error");
      Telegram.WebApp.showAlert("Failed: " + (e.message || "Error"));
    } finally {
      this._perfAction("inventory_unequip", perfT0);
    }
  },

  // kept for compatibility (upgrade should be in Equipped panel)
  async upgrade(slot) {
    if (this._equipmentIdentity || this._equipmentStateUnavailable) return this._gearUnavailable();
    const perfT0 = window.__ahPerf?.now?.() || Date.now();
    const s = String(slot || "").toLowerCase();
    if (!s) return;

    Telegram.WebApp.HapticFeedback?.impactOccurred?.("heavy");
    const apiPost = window.S?.apiPost || window.apiPost;

    try {
      const operation = { slot: s, run_id: this._mkRunId("w_inv_upgrade") };
      const res = await apiPost("/webapp/inventory/upgrade", operation);
      if (res.ok) {
        Telegram.WebApp.HapticFeedback?.notificationOccurred?.("success");
        if (res.message) Telegram.WebApp.showAlert(res.message);
        await this.open();
      } else {
        throw new Error(res.reason || "Not enough materials");
      }
    } catch (e) {
      Telegram.WebApp.HapticFeedback?.notificationOccurred?.("error");
      Telegram.WebApp.showAlert("Upgrade failed:\n" + (e.message || "Error"));
    } finally {
      this._perfAction("inventory_upgrade", perfT0);
    }
  },
};
