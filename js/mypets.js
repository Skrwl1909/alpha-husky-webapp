// js/mypets.js
(function () {
  let _apiPost = null;
  let _tg = null;
  let _dbg = false;
  let _inited = false;
  let _backHandler = null;
  let _view = 0;
  let _renderVersion = 0;
  let _opening = null;
  const _boundButtons = new WeakSet();

  function getApiPost() {
    // Character → Pets and Equipped → Manage pet can open the eagerly loaded
    // module before its launcher has initialized it. Use the same canonical
    // client, which already selects the correct guest/Telegram session.
    return _apiPost || window.apiPost || window.S?.apiPost || null;
  }

  const PET_STAT_ORDER = [
    ["str", "STR"],
    ["agi", "AGI"],
    ["def", "DEF"],
    ["vit", "VIT"],
    ["int", "INT"],
    ["luk", "LUCK"]
  ];

  function log(...args) {
    if (_dbg) console.log("[MyPets]", ...args);
  }

  function q(sel, root = document) {
    return root.querySelector(sel);
  }

  function qa(sel, root = document) {
    return Array.from(root.querySelectorAll(sel));
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function getPendingPoints(pet) {
    return Number(pet?.pendingStatPoints ?? pet?.pending_stat_points ?? 0) || 0;
  }

  function getEffectiveStats(pet) {
    const stats = pet?.effectiveStats || {};
    return {
      str: Number(stats.str || 0),
      agi: Number(stats.agi || 0),
      def: Number(stats.def || 0),
      vit: Number(stats.vit || 0),
      int: Number(stats.int || 0),
      luk: Number(stats.luk || 0)
    };
  }

  function formatPendingLabel(points) {
    const count = Math.max(0, Number(points || 0));
    if (count === 1) return "1 point ready";
    return `${count} points ready`;
  }

  function ensureStyles() {
    if (document.getElementById("mypets-style")) return;
    const s = document.createElement("style");
    s.id = "mypets-style";
    s.textContent = `
      #mypetsModal{position:fixed;inset:0;display:none;z-index:9999;background:rgba(0,0,0,.58)}
      #mypetsModal .panel{
        position:absolute;left:50%;bottom:14px;transform:translateX(-50%);
        width:min(520px,calc(100% - 24px));max-height:82vh;overflow:auto;
        border-radius:18px;background:linear-gradient(180deg,#121924 0%,#0b1118 100%);
        border:1px solid rgba(172,212,242,.14);
        box-shadow:0 22px 52px rgba(0,0,0,.42), inset 0 1px 0 rgba(255,255,255,.03)
      }
      #mypetsModal .head{
        display:flex;align-items:center;justify-content:space-between;
        padding:13px 14px;border-bottom:1px solid rgba(255,255,255,.08)
      }
      #mypetsModal .head .t{font-weight:800;letter-spacing:.2px;color:#f2f8ff}
      #mypetsModal .head button{
        background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);color:#edf5fc;
        font-size:15px;cursor:pointer;border-radius:10px;min-width:32px;min-height:32px
      }
      #mypetsModal [data-pets-arena],#mypetsModal [data-arena-passives]{min-height:44px;margin-top:5px}
      #mypetsModal .sub{padding:0 14px 11px;color:rgba(214,228,241,.8);font-size:12px;line-height:1.45}
      #mypetsModal .list{padding:12px 14px;display:flex;flex-direction:column;gap:10px}
      .petRow{
        display:flex;gap:12px;align-items:center;
        padding:12px;border-radius:16px;
        border:1px solid rgba(201,221,241,.11);
        background:linear-gradient(180deg,rgba(30,39,53,.96) 0%,rgba(16,22,31,.98) 100%);
        box-shadow:inset 0 1px 0 rgba(255,255,255,.035), 0 10px 24px rgba(0,0,0,.16)
      }
      .petRow.active{
        border-color:rgba(134,191,231,.32);
        background:
          linear-gradient(180deg,rgba(80,121,163,.18) 0%,rgba(18,25,35,.98) 100%);
        box-shadow:
          inset 0 0 0 1px rgba(206,234,255,.06),
          0 14px 30px rgba(0,0,0,.22)
      }
      .petImg{
        width:56px;height:56px;border-radius:12px;object-fit:cover;
        background:linear-gradient(180deg,rgba(42,53,67,.95) 0%,rgba(22,29,39,.96) 100%);
        border:1px solid rgba(205,223,242,.12);
        box-shadow:inset 0 1px 0 rgba(255,255,255,.05)
      }
      .petImg.petSprite{object-fit:contain}
      .petImg.petSprite canvas,
      .petImg.petSprite img{width:100%;height:100%;object-fit:contain;image-rendering:pixelated;display:block}
      .petMeta{flex:1;min-width:0}
      .petName{
        font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
        color:#f5f9ff;font-size:15px;letter-spacing:.01em
      }
      .petSub{color:rgba(214,228,241,.9);font-size:12px;line-height:1.45;margin-top:4px}
      .petBadges{display:flex;flex-wrap:wrap;gap:7px;margin-top:10px}
      .petBadge{
        display:inline-flex;align-items:center;gap:4px;
        padding:6px 10px;border-radius:999px;font-size:11px;font-weight:800;
        background:rgba(73,102,132,.24);border:1px solid rgba(162,201,232,.24);color:#edf7ff;
        box-shadow:inset 0 1px 0 rgba(255,255,255,.05)
      }
      .petBadgeUpgrade{
        background:linear-gradient(180deg,rgba(76,116,150,.34) 0%,rgba(42,65,88,.28) 100%);
        border-color:rgba(167,208,240,.34);
        color:#f6fbff;
        box-shadow:inset 0 1px 0 rgba(255,255,255,.06), 0 8px 18px rgba(11,19,29,.18)
      }
      .petStats{
        display:grid;grid-template-columns:repeat(3,minmax(0,1fr));
        gap:8px;margin-top:10px
      }
      .petStat{
        display:flex;align-items:center;justify-content:space-between;gap:8px;
        min-width:0;padding:8px 10px;border-radius:12px;
        background:linear-gradient(180deg,rgba(36,47,60,.96) 0%,rgba(23,31,41,.98) 100%);
        border:1px solid rgba(188,211,233,.13);
        box-shadow:inset 0 1px 0 rgba(255,255,255,.04)
      }
      .petStatText{display:flex;align-items:baseline;gap:7px;min-width:0;flex-wrap:wrap}
      .petStatLabel{font-size:11px;color:rgba(208,223,238,.88);font-weight:800;letter-spacing:.05em}
      .petStatValue{font-size:14px;font-weight:800;color:#f7fbff}
      .petStatAdd{
        width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;
        border-radius:10px;border:1px solid rgba(176,212,240,.34);
        background:linear-gradient(180deg,rgba(70,101,131,.94) 0%,rgba(45,66,87,.96) 100%);
        color:#f4fbff;cursor:pointer;font-weight:900;font-size:17px;line-height:1;flex:0 0 auto;
        box-shadow:inset 0 1px 0 rgba(255,255,255,.06), 0 6px 14px rgba(0,0,0,.18)
      }
      .petStatAdd[disabled]{opacity:.45;cursor:default;box-shadow:none}
      .petDebug{opacity:.72;font-size:10px;line-height:1.35;margin-top:5px;word-break:break-word}
      .petBtn{
        padding:10px 12px;border-radius:12px;min-width:68px;
        border:1px solid rgba(201,220,240,.16);
        background:linear-gradient(180deg,rgba(40,52,67,.95) 0%,rgba(25,33,43,.98) 100%);
        color:#f4f9fd;cursor:pointer;font-weight:700;
        box-shadow:inset 0 1px 0 rgba(255,255,255,.05)
      }
      .petBtn[disabled]{opacity:.82;cursor:default;background:linear-gradient(180deg,rgba(57,86,112,.94) 0%,rgba(39,60,78,.96) 100%)}
      .petErr{padding:14px;color:rgba(235,244,255,.86)}
      @media (max-width: 420px){
        #mypetsModal .panel{width:min(520px,calc(100% - 18px));bottom:10px}
        #mypetsModal .list{padding:10px 12px}
        .petRow{gap:10px;padding:11px}
        .petName{font-size:14px}
        .petStats{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
        .petStat{padding:8px 9px}
        .petStatAdd{width:28px;height:28px}
        .petBtn{min-width:60px;padding:9px 11px}
      }
    `;
    document.head.appendChild(s);
  }

  function ensureModal() {
    let el = document.getElementById("mypetsModal");
    if (el) return el;

    el = document.createElement("div");
    el.id = "mypetsModal";
    el.innerHTML = `
      <div class="panel" role="dialog" aria-modal="true">
        <div class="head">
          <div class="t">My Pets</div>
          <button type="button" data-close aria-label="Close">X</button>
        </div>
        <div class="sub">Tap a pet to set it active. Unspent points ready. Tap + to spend. <button type="button" class="petBtn" data-pets-arena>Pet Arena</button></div>
        <details style="margin:0 14px 4px"><summary style="cursor:pointer;font-size:11px;color:rgba(214,228,241,.8);outline:none">Pet Stats Scheme</summary><div style="font-size:11px;color:rgba(214,228,241,.72);margin-top:2px;line-height:1.3">Natural = starting numbers. Spent = points you added. Ready = points waiting. Current = total power now. Full guide in FAQ.</div></details>
        <div class="list" id="mypetsList"></div>
      </div>
    `;

    el.addEventListener("click", (e) => {
      if (e.target === el) close();
      if (e.target?.closest?.("[data-close]")) close();
      if (e.target?.closest?.("[data-pets-retry]")) void open();
      if (e.target?.closest?.("[data-pets-arena]")) void openArena();
    });

    document.body.appendChild(el);
    return el;
  }

  let _navBack = false;
  function showBack() {
    if (typeof window.navOpen === "function" && typeof window.navClose === "function") {
      _navBack = true;
      window.navOpen("mypetsModal", {
        isOpen: () => document.getElementById("mypetsModal")?.style.display === "block",
        close,
        fallback: false
      });
      return;
    }
    if (_backHandler) return;
    try {
      const BB = _tg?.BackButton;
      if (!BB) return;
      _backHandler = () => close();
      BB.show();
      BB.onClick(_backHandler);
    } catch (_) {}
  }

  function hideBack() {
    if (_navBack) {
      _navBack = false;
      window.navClose?.("mypetsModal");
      return;
    }
    try {
      const BB = _tg?.BackButton;
      if (!BB) return;
      if (_backHandler) {
        try { BB.offClick(_backHandler); } catch (_) {}
      }
      _backHandler = null;
      BB.hide();
    } catch (_) {}
  }

  function toast(msg) {
    try { _tg?.HapticFeedback?.notificationOccurred?.("success"); } catch (_) {}
    try { _tg?.showPopup?.({ message: msg }); return; } catch (_) {}
    console.log(msg);
  }

  function runId(prefix = "mypets") {
    return `${prefix}:${Date.now()}:${Math.random().toString(16).slice(2)}`;
  }

  async function loadState() {
    const list = document.getElementById("mypetsList");
    if (!list) return null;
    const view = _view;
    list.innerHTML = '<div role="status">Loading pets…</div>';
    try {
      const post = getApiPost();
      if (typeof post !== "function") throw new Error("Pet connection unavailable");
      const res = await post("/webapp/pets/state", { run_id: runId("mypets_state") });
      log("raw res", res);
      const state = res?.pets;
      if (res?.ok !== true || !state || typeof state.pets !== "object" || state.pets === null
          || Array.isArray(state.pets)) throw new Error("Pet state unavailable");
      return view === _view ? state : null;
    } catch (error) {
      log("pets state unavailable", error);
      if (view === _view) list.innerHTML = '<div class="petErr" role="status">Could not load your pets.</div>' +
        '<button type="button" class="petBtn" data-pets-retry>Retry</button>';
      return null;
    }
  }

  async function openArena(petId) {
    const view = _view;
    try {
      await window.ensureArenaLoaded?.(getApiPost(), _tg, _dbg);
      if (view !== _view) return;
      if (typeof window.Arena?.open !== "function") throw new Error("Arena is unavailable");
      close();
      const opened = await window.Arena.open({
        ...(petId ? { petId, tab: "passives" } : {}),
        returnLabel: "My Pets", onReturn: () => open()
      });
      if (opened === false) await open();
    } catch (_) {
      if (!document.getElementById("mypetsModal")?.getClientRects().length) await open();
      toast("Pet Arena could not be opened.");
    }
  }

  function toArray(state) {
    const dict = state?.pets || {};
    return Object.values(dict || {});
  }

  function hydrateAnimatedActivePet(list, items, activeId) {
    if (!list || !window.PetSprite?.hasSprite || !window.PetSprite?.replace) return;

    items.forEach((pet) => {
      const isActive = !!pet.is_active || pet.id === activeId;
      if (!isActive || !window.PetSprite.hasSprite(pet)) return;

      const row = qa(".petRow", list).find((el) => el.getAttribute("data-row") === String(pet.id || ""));
      const target = row?.querySelector?.(".petImg");
      if (!target) return;

      try {
        window.PetSprite.replace(target, pet, {
          state: "idle",
          className: "petImg petSprite",
          fallbackUrl: pet.icon || pet.img || "",
          alt: pet.name || "pet"
        });
      } catch (_) {}
    });
  }

  function disableListButtons(list, disabled) {
    if (!list) return;
    qa("[data-set], [data-stat-add], [data-echo], [data-arena-passives]", list).forEach((btn) => {
      btn.disabled = !!disabled || (btn.hasAttribute("data-set") && btn.closest(".petRow")?.classList.contains("active"));
    });
  }

  function refreshExternalViews() {
    try { if (typeof window.loadProfile === "function") window.loadProfile(); } catch (_) {}
    try { if (typeof window.loadPlayerState === "function") window.loadPlayerState(); } catch (_) {}
    try { if (typeof window.renderMap === "function") window.renderMap(); } catch (_) {}
    try { if (typeof window.PetQuickActions?.refresh === "function") window.PetQuickActions.refresh(); } catch (_) {}
  }

  function render(state) {
    const list = document.getElementById("mypetsList");
    if (!list) return;
    ++_renderVersion;

    const activeId = state?.activePetId || null;
    const items = toArray(state);

    items.sort((a, b) => {
      const aa = a.is_active === true ? 1 : 0;
      const bb = b.is_active === true ? 1 : 0;
      if (aa !== bb) return bb - aa;
      return Number(b.level || 1) - Number(a.level || 1);
    });

    if (!items.length) {
      list.innerHTML = `<div class="petErr">No pets found.</div>`;
      return;
    }

    list.innerHTML = items.map((pet) => {
      const isActive = !!pet.is_active || pet.id === activeId;
      const img = pet.icon || pet.img || "";
      const pending = getPendingPoints(pet);
      const stats = getEffectiveStats(pet);
      const sub = `${pet.arena_label || pet.arena_type || "Pet"} | Lv ${pet.level || 1} | XP ${pet.xp || 0}/${pet.xp_needed || ((pet.level || 1) * 20)}`;
      const desc = pet.arena_desc ? ` - ${pet.arena_desc}` : "";
      const statsHtml = PET_STAT_ORDER.map(([key, label]) => `
        <div class="petStat">
          <div class="petStatText">
            <span class="petStatLabel">${label}</span>
            <span class="petStatValue">${Number(stats[key] || 0)}</span>
          </div>
          ${pending > 0 ? `<button class="petStatAdd" type="button" data-stat-add="${escapeHtml(pet.id)}" data-stat-key="${key}" aria-label="Add ${label}">+</button>` : ""}
        </div>
      `).join("");
      const badges = pending > 0
        ? `<div class="petBadges"><div class="petBadge petBadgeUpgrade">${escapeHtml(formatPendingLabel(pending))}</div></div>`
        : "";
      const echoActive = window.PhantomEcho?.equippedFor?.(String(pet.id)) || null;
      const echoReady = window.PhantomEcho?.isAvailable?.() === true;
      const hasSpriteMeta = !!(pet.spriteSheetUrl && pet.sprite);
      const debug = _dbg
        ? `<div class="petDebug">${escapeHtml(`petKey=${pet.pet_key || pet.type || ""} | petName=${pet.name || ""} | resolvedPetKey=${pet.resolvedPetKey || pet.pet_key || pet.type || ""} | hasSpriteMeta=${hasSpriteMeta} | spriteUrl=${pet.spriteSheetUrl ? "yes" : "no"} | PetSprite=${window.PetSprite ? "yes" : "no"}`)}</div>`
        : "";

      const artwork = img ? `<img class="petImg" src="${escapeHtml(img)}" alt="${escapeHtml(pet.name || "Pet")}" />` : `<div class="petImg"></div>`;
      return `
        <div class="petRow ${isActive ? "active" : ""}" data-row="${escapeHtml(pet.id)}">
          ${echoReady ? `<div class="petArt ${echoActive ? "pe-equipped" : ""}">${artwork}</div>` : artwork}
          <div class="petMeta">
            <div class="petName">${escapeHtml(pet.name || "Pet")}</div>
            <div class="petSub">${escapeHtml(sub + desc)}</div>
            ${badges}
            ${echoReady ? `<button type="button" class="petEchoBtn" data-echo="${escapeHtml(pet.id)}">${echoActive ? "GHOST RELAY EQUIPPED" : "VIEW ECHO"}</button>` : ""}
            <div class="petStats">${statsHtml}</div>
            <button type="button" class="petBtn" data-arena-passives="${escapeHtml(pet.id)}">Arena passives</button>
            ${debug}
          </div>
          <button class="petBtn" type="button" data-set="${escapeHtml(pet.id)}" ${isActive ? "disabled" : ""}>
            ${isActive ? "Active" : "Set"}
          </button>
        </div>
      `;
    }).join("");

    qa(".petRow", list).forEach((row) => {
      row.addEventListener("click", (e) => {
        const control = e.target?.closest?.("[data-set], [data-stat-add], [data-echo], [data-arena-passives]");
        if (control) return;
        const petId = row.getAttribute("data-row");
        if (!petId || row.classList.contains("active")) return;
        setActive(petId);
      });
    });

    qa("[data-arena-passives]", list).forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        void openArena(btn.getAttribute("data-arena-passives"));
      });
    });

    qa("[data-set]", list).forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const petId = btn.getAttribute("data-set");
        if (petId) await setActive(petId);
      });
    });

    qa("[data-echo]", list).forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const petId = btn.getAttribute("data-echo");
        if (petId) window.PhantomEcho?.openPet?.(petId, () => render(state));
      });
    });

    qa("[data-stat-add]", list).forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const petId = btn.getAttribute("data-stat-add");
        const statKey = btn.getAttribute("data-stat-key");
        if (petId && statKey) await spendStatPoint(petId, statKey);
      });
    });

    hydrateAnimatedActivePet(list, items, activeId);

    qa("img.petImg", list).forEach((img) => {
      img.addEventListener("error", () => { img.style.display = "none"; });
    });
  }

  async function setActive(petId) {
    const post = getApiPost();
    if (typeof post !== "function") return;

    const list = document.getElementById("mypetsList");
    const view = _view;
    disableListButtons(list, true);

    const res = await Promise.resolve().then(
      () => post("/webapp/pets/set", { petId, run_id: runId("mypets_set") })
    ).catch(() => null);
    if (view !== _view) return;
    if (!res || !res.ok) {
      toast("Failed to set active pet.");
      disableListButtons(list, false);
      return;
    }

    refreshExternalViews();
    toast("Active pet updated.");

    const state = res.pets || await loadState();
    if (state) { window.FtueGrowthP3?.observePets?.(state); render(state); }
  }

  async function spendStatPoint(petId, statKey) {
    const post = getApiPost();
    if (typeof post !== "function") return;

    const list = document.getElementById("mypetsList");
    const view = _view;
    disableListButtons(list, true);

    const res = await Promise.resolve().then(() => post("/webapp/pet/stat", {
      petId,
      statKey,
      run_id: runId("mypets_stat")
    })).catch(error => error?.data || null);
    if (view !== _view) return;

    if (!res || !res.ok) {
      const reason = String(res?.reason || "").toUpperCase();
      if (reason === "NO_PENDING_POINTS") toast("No pending pet stat points.");
      else if (reason === "BAD_STAT") toast("Invalid pet stat.");
      else if (reason === "NO_PET") toast("Pet not found.");
      else toast("Failed to spend pet stat point.");
      disableListButtons(list, false);
      return;
    }

    refreshExternalViews();
    toast(`${String(statKey || "").toUpperCase()} +1`);

    const state = res.pets || await loadState();
    if (state) { window.FtueGrowthP3?.observePets?.(state); render(state); }
  }

  function open() {
    ensureStyles();
    const modal = ensureModal();
    if (modal.style.display !== "block") {
      modal.style.display = "block";
      showBack();
    }
    if (_opening) return _opening;
    const view = ++_view;
    const post = getApiPost();
    if (typeof post === "function") window.PhantomEcho?.init?.({ apiPost: post });
    // Cosmetic Echo data must never hold the confirmed companion roster open.
    const echo = Promise.resolve().then(() => window.PhantomEcho?.load?.()).catch(() => null);
    const task = loadState().then(state => {
      if (!state || view !== _view) return false;
      window.FtueGrowthP3?.observePets?.(state);
      render(state);
      const version = _renderVersion;
      void echo.then(data => {
        if (data && view === _view && version === _renderVersion) render(state);
      });
      return true;
    }).finally(() => { if (_opening === task) _opening = null; });
    _opening = task;
    return task;
  }

  function close() {
    ++_view;
    _opening = null;
    const el = document.getElementById("mypetsModal");
    if (el) el.style.display = "none";
    window.PhantomEcho?.close?.();
    hideBack();
  }

  function bindButton() {
    let btn = q(".btn.mypets") || q('[data-action="mypets"]');
    if (!btn) {
      btn = qa("button.btn").find((b) => (b.textContent || "").trim().toLowerCase() === "mypets");
    }
    if (!btn || _boundButtons.has(btn)) return;
    _boundButtons.add(btn);

    try {
      btn.disabled = false;
      btn.classList.remove("disabled");
    } catch (_) {}
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      open();
    });
    log("MyPets button bound");
  }

  window.MyPets = {
    init({ apiPost, tg, dbg } = {}) {
      _apiPost = apiPost || _apiPost;
      window.PhantomEcho?.init?.({apiPost: _apiPost});
      _tg = tg || _tg;
      _dbg = !!dbg;
      if (_inited) {
        bindButton();
        return;
      }
      _inited = true;
      bindButton();
      log("inited");
    },
    open,
    close
  };
})();
