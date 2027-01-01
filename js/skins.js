// js/skins.js — Skins modal (owned/equipped + buy/equip + earn-only unlocks
// + support-stars skins + CODE CLAIM) for Alpha Husky WebApp
(function () {
  let _apiPost = null;
  let _tg = null;
  let _dbg = false;
  let _bound = false;

  // DOM
  let avatarBack, skinCanvas, skinCtx, skinPreviewImg, skinDesc, closeAvatar, equipBtn, shareBtn, skinButtonsWrap;
  let skinPreviewAura, skinPreviewFrame, skinPreviewMini, skinInfoName, skinInfoMeta, skinInfoTip, skinStateChip, skinFramePreviewToggle;

  // claim UI (dynamic)
  let claimWrap, claimInput, claimBtn;

  // state
  let _catalog = [];
  let hearthScope = null;
  const hearthKey = "hearthkeeper";
  function captureHearthScope() { return window.AHPlayerIdentity?.privateScope(); }
  function hasHearthSkin(row) {
    return !!window.AHPlayerIdentity?.samePrivateScope(hearthScope) && row?.owned === true &&
      row.cosmeticOnly === true && _owned.includes(hearthKey);
  }
  let _owned = [];
  let _equipped = { skin: "" };
  let _selectedKey = "";
  let _inited = false;
  let _showPreviewFrame = false;

  // animated webp detection cache + anti-race guard
  const _animCache = new Map();
  let _previewSeq = 0;

  function dbg(msg, obj) {
    if (_dbg) console.log("[Skins]", msg, obj ?? "");
  }

  function haptic(kind) {
    try { _tg?.HapticFeedback?.impactOccurred?.(kind || "light"); } catch (_) {}
  }

  function uuid() {
    try { return crypto.randomUUID(); } catch (_) {}
    return "rid_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
  }

  function normKey(key) {
    return (key || "").trim().toLowerCase();
  }

  function ensurePolishCss() {
    if (document.getElementById("ah-skins-style")) return;
    const style = document.createElement("style");
    style.id = "ah-skins-style";
    style.textContent = `
      #avatarBack .sheet-card{
        overflow-x:hidden;
        padding-bottom:calc(14px + var(--ah-safe-bottom, 0px));
      }
      #avatarBack .ah-skin-stage-wrap{
        width:min(368px, 88vw);
        margin:12px auto 8px;
        animation:ahSkinStageIn .22s ease-out both;
      }
      #avatarBack .ah-skin-stage{
        position:relative;
        width:100%;
        aspect-ratio:2 / 3;
        border-radius:18px;
        overflow:hidden;
        isolation:isolate;
        border:1px solid rgba(255,255,255,.14);
        background:
          radial-gradient(130% 92% at 50% 18%, rgba(255,255,255,.11) 0%, rgba(255,255,255,0) 56%),
          linear-gradient(180deg, rgba(11,14,22,.96), rgba(3,5,10,.96));
        box-shadow:0 18px 42px rgba(0,0,0,.42), inset 0 1px 0 rgba(255,255,255,.06);
      }
      #avatarBack .ah-skin-stage::before{
        content:"";
        position:absolute;
        inset:-12% -8% 26%;
        pointer-events:none;
        background:radial-gradient(closest-side, rgba(130,151,196,.26), rgba(130,151,196,0));
        z-index:0;
      }
      #avatarBack .ah-skin-stage::after{
        content:"";
        position:absolute;
        inset:0;
        pointer-events:none;
        background:
          radial-gradient(120% 112% at 50% 118%, rgba(0,0,0,0) 54%, rgba(0,0,0,.22) 100%),
          linear-gradient(180deg, rgba(255,255,255,.04), rgba(0,0,0,.10));
        z-index:0;
      }
      #avatarBack .ah-skin-stage-aura{
        position:absolute;
        inset:0;
        width:100%;
        height:100%;
        object-fit:contain;
        object-position:center;
        opacity:.72;
        pointer-events:none;
        user-select:none;
        z-index:1;
        display:none;
      }
      #avatarBack #skinPreviewImg.ah-skin-preview-media,
      #avatarBack #skinCanvas.ah-skin-preview-media{
        position:absolute !important;
        inset:0 !important;
        width:100% !important;
        height:100% !important;
        max-width:none !important;
        max-height:none !important;
        margin:0 !important;
        border:0 !important;
        border-radius:0 !important;
        box-shadow:none !important;
        background:transparent !important;
        z-index:2;
        filter:drop-shadow(0 10px 18px rgba(0,0,0,.20));
      }
      #avatarBack #skinPreviewImg.ah-skin-preview-media{
        object-fit:contain !important;
        object-position:center 36% !important;
      }
      #avatarBack .ah-skin-stage-frame{
        position:absolute;
        inset:0;
        width:100%;
        height:100%;
        object-fit:contain;
        object-position:center;
        transform:scale(.95);
        transform-origin:center center;
        filter:drop-shadow(0 8px 14px rgba(0,0,0,.30));
        pointer-events:none;
        z-index:3;
        display:none;
      }
      #avatarBack .ah-skin-preview-controls{
        width:min(368px, 88vw);
        margin:4px auto 0;
        display:flex;
        justify-content:flex-end;
      }
      #avatarBack .ah-skin-preview-toggle{
        border:1px solid rgba(255,255,255,.16);
        background:rgba(255,255,255,.06);
        color:rgba(244,248,255,.92);
        border-radius:999px;
        padding:5px 10px;
        font-size:11px;
        font-weight:700;
        letter-spacing:.02em;
        cursor:pointer;
      }
      #avatarBack .ah-skin-preview-toggle[aria-pressed="true"]{
        border-color:rgba(196,232,255,.68);
        background:rgba(196,232,255,.18);
        color:rgba(225,244,255,.98);
      }
      #avatarBack .ah-skin-preview-toggle:disabled{
        opacity:.5;
        cursor:default;
      }
      #avatarBack .ah-skin-info{
        width:min(368px, 88vw);
        margin:8px auto 6px;
        padding:10px 12px;
        border-radius:12px;
        border:1px solid rgba(255,255,255,.11);
        background:linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,.02));
      }
      #avatarBack .ah-skin-info-top{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:8px;
      }
      #avatarBack .ah-skin-info-name{
        min-width:0;
        font-size:14px;
        font-weight:700;
        letter-spacing:.01em;
        overflow:hidden;
        text-overflow:ellipsis;
        white-space:nowrap;
      }
      #avatarBack .ah-skin-info-meta{
        margin-top:4px;
        font-size:12px;
        color:rgba(230,238,255,.74);
      }
      #avatarBack .ah-skin-info-tip{
        margin-top:4px;
        font-size:11px;
        line-height:1.35;
        color:rgba(214,236,255,.88);
      }
      #avatarBack .ah-skin-chip{
        flex:0 0 auto;
        border-radius:999px;
        padding:2px 8px;
        font-size:11px;
        font-weight:700;
        border:1px solid rgba(255,255,255,.22);
        background:rgba(255,255,255,.07);
        color:rgba(255,255,255,.92);
      }
      #avatarBack #skinDesc{
        width:min(368px, 88vw);
        margin:4px auto 0;
        text-align:center;
        font-size:12px;
        line-height:1.45;
        color:rgba(229,236,248,.78);
      }
      #avatarBack .ah-skin-actions{
        margin:10px 0;
      }
      #avatarBack .ah-skin-actions #equipSkin,
      #avatarBack .ah-skin-actions #shareSkin{
        min-height:44px;
        border-radius:12px;
        font-size:14px;
        font-weight:700;
      }
      #avatarBack #skinButtons.skins-grid{
        width:min(368px, 88vw);
        margin:10px auto 2px;
        display:grid;
        grid-template-columns:repeat(2, minmax(0,1fr));
        gap:8px;
        padding-bottom:max(14px, env(safe-area-inset-bottom));
      }
      #avatarBack .skin-btn.ah-skin-tile{
        display:flex;
        flex-direction:column;
        align-items:stretch;
        gap:6px;
        min-height:118px;
        white-space:normal;
        text-align:left;
        border-radius:12px;
        border:1px solid rgba(255,255,255,.14);
        background:linear-gradient(180deg, rgba(255,255,255,.04), rgba(255,255,255,.02));
        transition:border-color .18s ease, box-shadow .18s ease, transform .18s ease, opacity .18s ease, filter .18s ease;
      }
      #avatarBack .skin-btn.ah-skin-tile.equipped{
        border-color:rgba(147,197,253,.44);
      }
      #avatarBack .skin-btn.ah-skin-tile.active{
        border-color:rgba(196,232,255,.8);
        box-shadow:0 0 0 1px rgba(196,232,255,.24), 0 8px 18px rgba(0,0,0,.24);
      }
      #avatarBack .skin-btn.ah-skin-tile.locked{
        opacity:.6;
        filter:grayscale(.46);
      }
      #avatarBack .ah-skin-thumb{
        position:relative;
        height:56px;
        border-radius:10px;
        overflow:hidden;
        border:1px solid rgba(255,255,255,.08);
        background:
          radial-gradient(100% 70% at 50% 22%, rgba(255,255,255,.10), rgba(255,255,255,0)),
          linear-gradient(180deg, rgba(13,17,26,.94), rgba(6,9,15,.94));
      }
      #avatarBack .ah-skin-thumb img{
        width:100%;
        height:100%;
        object-fit:cover;
        object-position:center 30%;
        opacity:.95;
        pointer-events:none;
      }
      #avatarBack .ah-skin-thumb-empty{
        height:100%;
        display:flex;
        align-items:center;
        justify-content:center;
        font-size:10px;
        font-weight:700;
        letter-spacing:.06em;
        text-transform:uppercase;
        color:rgba(255,255,255,.65);
      }
      #avatarBack .ah-skin-title{
        font-size:12px;
        font-weight:700;
        line-height:1.2;
        color:rgba(247,251,255,.95);
        display:-webkit-box;
        -webkit-line-clamp:2;
        -webkit-box-orient:vertical;
        overflow:hidden;
      }
      #avatarBack .ah-skin-state{
        align-self:flex-start;
        border-radius:999px;
        padding:2px 7px;
        font-size:10px;
        font-weight:700;
        letter-spacing:.03em;
        border:1px solid rgba(255,255,255,.2);
        background:rgba(255,255,255,.06);
        color:rgba(255,255,255,.9);
      }
      #avatarBack .ah-skin-state.is-equipped,
      #avatarBack .ah-skin-chip.is-equipped{
        border-color:rgba(196,232,255,.72);
        background:rgba(196,232,255,.2);
        color:rgba(225,244,255,.98);
      }
      #avatarBack .ah-skin-state.is-selected,
      #avatarBack .ah-skin-chip.is-selected{
        border-color:rgba(255,255,255,.42);
        background:rgba(255,255,255,.12);
      }
      #avatarBack .ah-skin-state.is-locked,
      #avatarBack .ah-skin-chip.is-locked{
        border-color:rgba(255,255,255,.18);
        background:rgba(255,255,255,.04);
        color:rgba(255,255,255,.7);
      }
      @keyframes ahSkinStageIn{
        from{ opacity:.75; transform:translateY(4px) scale(.995); }
        to{ opacity:1; transform:translateY(0) scale(1); }
      }
    `;
    document.head.appendChild(style);
    if (window.__AH_WARDROBE_RPG_V1__ !== false && !document.getElementById("ah-wardrobe-rpg-css")) {
      const link = document.createElement("link");
      link.id = "ah-wardrobe-rpg-css";
      link.rel = "stylesheet";
      link.href = "/js/wardrobe_rpg.css?v=2";
      document.head.appendChild(link);
    } else if (window.__AH_WARDROBE_RPG_V1__ !== false) {
      const sheet=document.getElementById("ah-wardrobe-rpg-css"); if(sheet) document.head.appendChild(sheet);
    }
  }

  function ensurePolishDom() {
    if (!avatarBack) return;
    ensurePolishCss();

    const card = avatarBack.querySelector(".sheet-card");
    if (!card || !skinPreviewImg || !skinCanvas) return;
    if (window.__AH_WARDROBE_RPG_V1__ !== false) {
      const head = closeAvatar?.parentElement;
      if (head) {
        head.classList.add("ah-wardrobe-head");
        const title = head.firstElementChild;
        if (title && title !== closeAvatar) { title.textContent = "Wardrobe"; title.classList.add("ah-wardrobe-title"); }
        closeAvatar.classList.add("ah-wardrobe-close"); closeAvatar.setAttribute("aria-label","Close wardrobe");
      }
    }

    if (window.__AH_WARDROBE_RPG_V1__ !== false && !card.querySelector(".ah-wardrobe-nav")) {
      const nav = document.createElement("nav");
      nav.className = "ah-wardrobe-nav";
      nav.setAttribute("aria-label", "Wardrobe collections");
      for (const [key, label] of [["skins","Skins"],["frames","Frames"],["badges","Badges"],["auras","Auras"],["titles","Titles"],["tags","Tags"]]) {
        const btn = document.createElement("button"); btn.type = "button"; btn.textContent = label;
        if (key === "skins") { btn.setAttribute("aria-current","page"); }
        else btn.addEventListener("click", () => {
          _closeSkinsModal();
          if (key === "skins") window.openSkinsModal?.();
          else if (key === "frames") window.openFramesModal?.();
          else window.openBadgeWallModal?.({ tab:key });
        });
        nav.appendChild(btn);
      }
      card.querySelector(".ah-wardrobe-head")?.after(nav);
    }


    let stageWrap = card.querySelector(".ah-skin-stage-wrap");
    let stage = card.querySelector(".ah-skin-stage");
    if (!stageWrap || !stage) {
      stageWrap = document.createElement("div");
      stageWrap.className = "ah-skin-stage-wrap";
      stage = document.createElement("div");
      stage.className = "ah-skin-stage";
      stageWrap.appendChild(stage);
      card.insertBefore(stageWrap, skinDesc || null);
    }

    skinPreviewAura = document.getElementById("skinPreviewAuraOverlay");
    if (!skinPreviewAura) {
      skinPreviewAura = document.createElement("img");
      skinPreviewAura.id = "skinPreviewAuraOverlay";
      skinPreviewAura.className = "ah-skin-stage-aura";
      skinPreviewAura.alt = "";
      skinPreviewAura.setAttribute("aria-hidden", "true");
      skinPreviewAura.addEventListener("error", () => {
        skinPreviewAura.removeAttribute("src");
        skinPreviewAura.style.display = "none";
      });
      stage.appendChild(skinPreviewAura);
    }

    if (skinPreviewImg.parentElement !== stage) stage.appendChild(skinPreviewImg);
    if (skinCanvas.parentElement !== stage) stage.appendChild(skinCanvas);

    skinPreviewImg.classList.add("ah-skin-preview-media");
    skinCanvas.classList.add("ah-skin-preview-media");

    if (window.__AH_WARDROBE_RPG_V1__ !== false) {
      skinPreviewMini = document.getElementById("skinPreviewMiniAvatar");
      if (!skinPreviewMini) {
        skinPreviewMini=document.createElement("img");
        skinPreviewMini.id="skinPreviewMiniAvatar";
        skinPreviewMini.className="ah-skin-stage-mini";
        skinPreviewMini.alt="Preview of selected skin in its frame";
        skinPreviewMini.style.display="none";
        skinPreviewMini.onerror=()=>{skinPreviewMini.style.display="none";skinPreviewFrame.style.display="none";};
        stage.appendChild(skinPreviewMini);
      }
    }
    skinPreviewFrame = document.getElementById("skinPreviewFrameOverlay");
    if (!skinPreviewFrame) {
      skinPreviewFrame = document.createElement("img");
      skinPreviewFrame.id = "skinPreviewFrameOverlay";
      skinPreviewFrame.className = "ah-skin-stage-frame";
      skinPreviewFrame.alt = "";
      skinPreviewFrame.setAttribute("aria-hidden", "true");
      skinPreviewFrame.addEventListener("error", () => {
        skinPreviewFrame.removeAttribute("src");
        skinPreviewFrame.style.display = "none";
      });
      stage.appendChild(skinPreviewFrame);
    }

    let info = document.getElementById("skinInfo");
    if (!info) {
      info = document.createElement("div");
      info.id = "skinInfo";
      info.className = "ah-skin-info";
      info.innerHTML = `
        <div class="ah-skin-info-top">
          <div id="skinInfoName" class="ah-skin-info-name">Default</div>
          <span id="skinStateChip" class="ah-skin-chip">Base</span>
        </div>
        <div id="skinInfoMeta" class="ah-skin-info-meta">Base | Cosmetic skin</div>
        <div id="skinInfoTip" class="ah-skin-info-tip">Owned: Available now.</div>
      `;
      card.insertBefore(info, skinDesc || null);
    }

    skinInfoName = document.getElementById("skinInfoName");
    skinInfoMeta = document.getElementById("skinInfoMeta");
    skinInfoTip = document.getElementById("skinInfoTip");
    skinStateChip = document.getElementById("skinStateChip");

    let previewControls = document.getElementById("skinPreviewControls");
    if (!previewControls) {
      previewControls = document.createElement("div");
      previewControls.id = "skinPreviewControls";
      previewControls.className = "ah-skin-preview-controls";
      previewControls.innerHTML = `<button id="skinFramePreviewToggle" class="ah-skin-preview-toggle" type="button" aria-pressed="false">Preview with current frame</button>`;
      card.insertBefore(previewControls, skinDesc || null);
    }
    if (window.__AH_WARDROBE_RPG_V1__ !== false && previewControls.parentElement !== stage) stage.appendChild(previewControls);
    skinFramePreviewToggle = document.getElementById("skinFramePreviewToggle");
    if (window.__AH_WARDROBE_RPG_V1__ !== false) {
      stageWrap?.setAttribute("aria-label","Character showcase");
      const profile = window.AHPlayerIdentity?.currentRecord?.();
      const rawFaction = profile?.faction?.key || profile?.faction?.id || profile?.faction?.name || profile?.faction || profile?.factionKey;
      const slug = window.FactionIdentity?.get?.(rawFaction)?.slug;
      if (slug && ["inner_howl","rogue_byte","echo_wardens","pack_burners"].includes(slug)) {
        stage.style.setProperty("--wardrobe-scene", 'url("/assets/Share/Identity/identity_bg_' + slug + '.webp")');
      } else stage.style.removeProperty("--wardrobe-scene");
    }

    equipBtn?.parentElement?.classList.add("ah-skin-actions");
  }

  function _setSkinsModalOpen(on) {
    const html = document.documentElement;
    html?.classList.toggle("ah-skins-open", !!on);
    avatarBack?.classList.toggle("is-open", !!on);
  }

  function _useImgPreview(on) {
    if (skinPreviewImg) skinPreviewImg.style.display = on ? "block" : "none";
    if (skinCanvas) skinCanvas.style.display = on ? "none" : "block";

    avatarBack?.classList.toggle("is-img-preview", !!on);
    avatarBack?.classList.toggle("is-canvas-preview", !on);
  }

  function _cleanupPreview() {
    _previewSeq++;

    if (skinPreviewImg) {
      skinPreviewImg.onerror = null;
      skinPreviewImg.src = "";
    }

    if (skinPreviewAura) {
      skinPreviewAura.removeAttribute("src");
      skinPreviewAura.style.display = "none";
    }

    if (skinPreviewMini) {skinPreviewMini.removeAttribute("src");skinPreviewMini.style.display="none";}
    if (skinPreviewFrame) {
      skinPreviewFrame.removeAttribute("src");
      skinPreviewFrame.style.display = "none";
    }

    if (skinCtx && skinCanvas) {
      skinCtx.clearRect(0, 0, skinCanvas.width, skinCanvas.height);
    }

    avatarBack?.classList.remove("is-img-preview", "is-canvas-preview", "is-animated-preview");
    _useImgPreview(false);
  }

  function _closeSkinsModal() {
    _cleanupPreview();
    hideClaimUI();
    avatarBack?.classList.remove("is-img-preview", "is-canvas-preview", "is-animated-preview");
    _setSkinsModalOpen(false);
    if (avatarBack) avatarBack.style.display = "none";
    window.navClose?.("avatarBack");
  }

  function init({ apiPost, tg, dbg } = {}) {
    _apiPost = apiPost || window.S?.apiPost || _apiPost || null;
    _tg = tg || (window.Telegram && window.Telegram.WebApp) || _tg || null;
    _dbg = !!dbg;

    if (_inited) return true;
    _inited = true;

    avatarBack = document.getElementById("avatarBack");
    skinCanvas = document.getElementById("skinCanvas");
    skinCtx = skinCanvas ? skinCanvas.getContext("2d") : null;
    skinPreviewImg = document.getElementById("skinPreviewImg");
    skinDesc = document.getElementById("skinDesc");
    closeAvatar = document.getElementById("closeAvatar");
    equipBtn = document.getElementById("equipSkin");
    shareBtn = document.getElementById("shareSkin");
    skinButtonsWrap = document.getElementById("skinButtons");

    ensurePolishDom();
    ensureClaimUI();

    if (_bound) return true;
    _bound = true;

    avatarBack?.addEventListener("click", (e) => {
      if (e.target === avatarBack) _closeSkinsModal();
    });

    closeAvatar?.addEventListener("click", _closeSkinsModal);

    equipBtn?.addEventListener("click", onPrimaryAction);
    shareBtn?.addEventListener("click", onShare);

    claimBtn?.addEventListener("click", () => {
      const code = String(claimInput?.value || "").trim();
      claimSkin(code);
    });

    claimInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const code = String(claimInput?.value || "").trim();
        claimSkin(code);
      }
    });

    skinFramePreviewToggle?.addEventListener("click", () => {
      if (!currentEquippedFrameUrl()) {
        updateFramePreviewToggleUi();
        return;
      }
      _showPreviewFrame = !_showPreviewFrame;
      updateFramePreviewToggleUi();
      syncCurrentFrameOverlay();
      haptic("light");
    });

    return true;
  }

  function isOwned(key) {
    const k = normKey(key);
    if (!k || k === "default") return true;
    return Array.isArray(_owned) && _owned.includes(k);
  }

  function getMeta(key) {
    const k = normKey(key);
    return (_catalog || []).find(s => normKey(s.key) === k) || null;
  }

  function getUnlock(metaOrKey) {
    const m = (typeof metaOrKey === "string") ? getMeta(metaOrKey) : metaOrKey;
    const u = m && m.unlock ? m.unlock : null;
    return (u && typeof u === "object") ? u : null;
  }

  function unlockKind(meta) {
    const u = getUnlock(meta);
    return String(u?.kind || "").trim().toLowerCase();
  }

  function acquisitionKind(meta) {
    return String(meta?.acquisition || "").trim().toLowerCase();
  }

  function isSpinsOnly(meta) {
    const k = unlockKind(meta);
    const acq = acquisitionKind(meta);
    if (acq === "spins_only") return true;
    return k === "spins_only" || k === "spins";
  }

  function isPreviewOnly(meta) {
    if (!meta || typeof meta !== "object") return false;
    return !!meta.preview_only || isSpinsOnly(meta);
  }

  function isCodeUnlock(meta) {
    return unlockKind(meta) === "code" || unlockKind(meta) === "claim" || unlockKind(meta) === "password";
  }

  function isSupportStars(meta) {
    const k = unlockKind(meta);
    return k === "support_stars" || k === "stars_support" || k === "support";
  }

  function isSupportToken(meta) {
    const k = unlockKind(meta);
    return k === "support_token" || k === "token_support" || k === "supporter_token";
  }

  function getStarsPrice(metaOrKey) {
    const m = (typeof metaOrKey === "string") ? getMeta(metaOrKey) : metaOrKey;
    const v = Number(m?.stars ?? m?.cost?.stars ?? 0);
    return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
  }

  // prefer backend-provided progress fields
  function unlockHave(meta) {
    const v = Number(meta?.unlockHave);
    return Number.isFinite(v) ? v : null;
  }

  function unlockNeed(meta) {
    const v = Number(meta?.unlockNeed);
    return Number.isFinite(v) ? v : null;
  }

  function unlockedNow(meta) {
    return !!meta?.unlockedNow;
  }

  function unlockEndsSec(meta) {
    const v = Number(meta?.unlockEndsSec);
    return Number.isFinite(v) ? v : null;
  }

  function isEarnOnly(meta) {
    const kind = unlockKind(meta);
    if (!kind) return false;

    // support_stars is premium paid, not earn-only
    if (isSupportStars(meta)) return false;

    // weekly / referrals / code / claim / password / etc.
    return true;
  }

  function isEffectivelyOwned(key) {
    const k = normKey(key);
    if (!k || k === "default") return true;

    const m = getMeta(k);
    if (k === hearthKey) return hasHearthSkin(m);
    if (m && isPreviewOnly(m)) return false;

    if (isOwned(k)) return true;
    if (m && isEarnOnly(m) && unlockedNow(m)) return true;

    return false;
  }

  // supports catalog: cost:{bones:..., tokens:...} (also accepts bone/token variants)
  function getCost(key) {
    const m = getMeta(key);
    const c = (m && m.cost) ? m.cost : {};
    const bonesRaw = (c.bones ?? c.bone ?? 0);
    const tokensRaw = (c.tokens ?? c.token ?? 0);

    const bones = Number(bonesRaw);
    const tokens = Number(tokensRaw);

    return {
      bones: Number.isFinite(bones) ? bones : 0,
      tokens: Number.isFinite(tokens) ? tokens : 0,
    };
  }

  function fmtCostLabel(cost) {
    const b = Number(cost?.bones || 0);
    const t = Number(cost?.tokens || 0);
    if (b > 0 && t > 0) return `${b} bones + ${t} tokens`;
    if (t > 0) return `${t} tokens`;
    if (b > 0) return `${b} bones`;
    return "";
  }

  function fmtEnds(endsSec) {
    if (endsSec == null) return "";
    const s = Math.max(0, Math.floor(endsSec));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (d > 0) return `${d}d ${h}h`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  }

  function lockSuffix(meta) {
    if (!meta) return " 🔒";
    if (isPreviewOnly(meta) || isSpinsOnly(meta)) return " 🎰";
    const u = getUnlock(meta);
    if (!u) return " 🔒";
    if (unlockedNow(meta)) return "";
    if (isSupportStars(meta)) return " ⭐";
    if (isCodeUnlock(meta)) return " 🔑";

    const have = unlockHave(meta);
    const need = unlockNeed(meta);
    if (have != null && need != null && need > 0) {
      return ` 🔒 ${Math.min(have, need)}/${need}`;
    }
    return " 🔒";
  }

  function lockDesc(meta) {
    const lockedLabel = String(meta?.locked_label || "").trim();
    if (lockedLabel) return lockedLabel;

    const u = getUnlock(meta);
    if (!u) {
      if (isSpinsOnly(meta)) return "Available in Spins only.";
      if (isPreviewOnly(meta)) return "Preview only · unavailable.";
      return "Locked.";
    }
    const kind = String(u.kind || "").trim().toLowerCase();
    const have = unlockHave(meta);
    const need = unlockNeed(meta);

    if (isPreviewOnly(meta) && !isSpinsOnly(meta)) return "Preview only · unavailable.";
    if (isSpinsOnly(meta) || kind === "spins_only" || kind === "spins") {
      return "Available in Spins only.";
    }

    if (isSupportStars(meta)) {
      const stars = getStarsPrice(meta);
      return stars > 0
        ? `Premium support skin. Buy for ${stars} Stars.`
        : "Premium support skin. Buy with Telegram Stars.";
    }

    if (isSupportToken(meta)) {
      if (have != null && need != null && need > 0) {
        return `Locked. Reach Believe holder tier ${need} (${have}/${need}).`;
      }
      return "Locked. Reach the required Believe holder tier to unlock.";
    }

    if (kind === "code" || kind === "claim" || kind === "password") {
      return "Locked. Enter the code to claim this skin.";
    }

    if (kind === "referrals") {
      if (have != null && need != null && need > 0) {
        const left = Math.max(0, need - have);
        return `Locked. Invite ${need} members via your reflink (${have}/${need}). Left: ${left}.`;
      }
      return "Locked. Invite members via your reflink to unlock.";
    }

    if (kind === "teamup_weekly") {
      const ends = fmtEnds(unlockEndsSec(meta));
      if (have != null && need != null && need > 0) {
        return `Locked. Complete TeamUp ${need} times this week (${have}/${need}). Resets in ${ends || "soon"}.`;
      }
      return `Locked. Earn it in TeamUp weekly challenge. Resets in ${ends || "soon"}.`;
    }

    return "Locked. Earn-only skin.";
  }

  function currentEquippedFrameUrl() {
    const profile=window.AHPlayerIdentity?.currentRecord?.();
    if (!profile) return "";
    const honor=window.AHPlayerIdentity?.equippedHonor?.(profile,true);
    if(honor?.frame) return honor.frame;
    const raw=profile?.frameUrl || profile?.frame_url || profile?.cosmetics?.frameUrl || profile?.cosmetics?.frame_url;
    return window.AHPlayerAppearance?.usable?.(raw) || "";
  }

  function currentHeroAuraUrl() {
    const aura = document.getElementById("heroAuraOverlay");
    if (!aura) return "";
    const src = String(aura.currentSrc || aura.getAttribute("src") || aura.src || "").trim();
    if (!src) return "";
    let hidden = aura.style?.display === "none";
    if (!hidden) {
      try { hidden = window.getComputedStyle(aura).display === "none"; } catch (_) {}
    }
    return hidden ? "" : src;
  }

  function syncCurrentAuraOverlay() {
    if (!skinPreviewAura) return;
    const profile = window.AHPlayerIdentity?.currentRecord?.();
    const aura = profile?.activeAura || profile?.weeklyAura || profile?.identity?.activeAura || profile?.cosmetics?.activeAura;
    const key = normKey(typeof aura === "object" ? (aura?.key || aura?.auraKey) : aura);
    const known = { alpha_signal_core:"/assets/images/hub_v2/auras/alpha_signal_core.webp", moon_static_aura:"/assets/images/hub_v2/auras/moon_static.webp" };
    const src = profile ? (known[key] || "") : "";
    skinPreviewAura.parentElement?.setAttribute("data-aura", key === "bloodmoon_aura_v1" ? key : "");
    if (!src) {
      skinPreviewAura.removeAttribute("src");
      skinPreviewAura.style.display = "none";
      return;
    }
    if (skinPreviewAura.getAttribute("src") !== src) skinPreviewAura.src = src;
    skinPreviewAura.style.display = "block";
  }

  function updateFramePreviewToggleUi() {
    if (!skinFramePreviewToggle) return;
    const hasFrame = !!currentEquippedFrameUrl();
    if (!hasFrame) _showPreviewFrame = false;
    skinFramePreviewToggle.disabled = !hasFrame;
    if(window.__AH_WARDROBE_RPG_V1__ !== false) skinFramePreviewToggle.parentElement.hidden=!hasFrame;
    skinFramePreviewToggle.setAttribute("aria-pressed", (_showPreviewFrame && hasFrame) ? "true" : "false");
    skinFramePreviewToggle.textContent = (_showPreviewFrame && hasFrame)
      ? "Frame: On"
      : "Frame: Off";
  }

  function syncCurrentFrameOverlay() {
    if (!skinPreviewFrame) return;
    const src = _showPreviewFrame ? currentEquippedFrameUrl() : "";
    if (src) {
      const key=normKey(_selectedKey)||"default";
      const meta=getMeta(key);
      const art=key===hearthKey ? (hasHearthSkin(meta) ? window.AHPlayerIdentity?.privateHearthArt("avatar") : null) :
        window.AHPlayerIdentity?.resolve?.({skin:{key,img:meta?.img}},{variant:"avatar"});
      if(skinPreviewMini) {
        if(!art?.verified || !art.src) {
          skinPreviewFrame.removeAttribute("src"); skinPreviewFrame.style.display="none";
          skinPreviewMini.removeAttribute("src"); skinPreviewMini.style.display="none"; return;
        }
        if(skinPreviewMini.getAttribute("src")!==art.src) skinPreviewMini.src=art.src;
        skinPreviewMini.style.display="block";
      }
      if (skinPreviewFrame.getAttribute("src") !== src) skinPreviewFrame.src = src;
      skinPreviewFrame.style.display = "block";
      return;
    }
    if(skinPreviewMini){skinPreviewMini.removeAttribute("src");skinPreviewMini.style.display="none";}
    skinPreviewFrame.removeAttribute("src");
    skinPreviewFrame.style.display = "none";
  }

  function skinLaneLabel(meta, key) {
    const k = normKey(key);
    if (k === "default") return "Base";
    if (!meta) return "Cosmetic";
    if (isSpinsOnly(meta)) return "Spins";
    if (isPreviewOnly(meta)) return "Preview";
    if (isSupportStars(meta) || isSupportToken(meta)) return "Support";
    if (isCodeUnlock(meta)) return "Claim";
    const kind = unlockKind(meta);
    if (kind === "teamup_weekly" || kind === "referrals") return "Event";
    if (kind) return "Progress";
    const cost = getCost(k);
    if (Number(cost?.bones || 0) > 0 || Number(cost?.tokens || 0) > 0) return "Shop";
    return "Cosmetic";
  }

  function skinStateMeta({ key, owned, selected, equipped }) {
    const k = normKey(key);
    const meta = getMeta(k);
    if (k === "default") {
      if (equipped) return { label: "Equipped", className: "is-equipped" };
      return { label: "Base", className: "is-owned" };
    }
    if (!owned && meta && (isSpinsOnly(meta) || isPreviewOnly(meta))) {
      return { label: isSpinsOnly(meta) ? "Spins only" : "Preview only", className: "is-locked" };
    }
    if (equipped && owned) return { label: "✓ Equipped", className: "is-equipped" };
    if (isOwned(k) && owned) return { label: "Owned", className: "is-owned" };
    if (owned || (meta && (isCodeUnlock(meta) || isSupportStars(meta) || fmtCostLabel(getCost(k))))) {
      return { label: owned ? "Available to earn" : "Available", className: "is-available" };
    }
    return { label: "Locked", className: "is-locked" };
  }

  function skinDetailCopy(meta, key, owned) {
    const k = normKey(key);
    if (k === "default") return "Default - clean Alpha.";
    const name = String(meta?.name || meta?.key || "Skin").trim() || "Skin";
    const desc = String(meta?.description || "").trim();
    const safety = String(meta?.safetyLine || meta?.safety_line || "").trim();
    if (owned && desc) return safety ? `${desc} ${safety}` : desc;
    if (owned) return `${name} - available.`;
    if (meta && (isSpinsOnly(meta) || isPreviewOnly(meta) || isCodeUnlock(meta) || isSupportStars(meta) || isEarnOnly(meta))) {
      return desc ? `${desc} ${lockDesc(meta)}` : `${name} - ${lockDesc(meta)}`;
    }
    const cost = getCost(k);
    const label = fmtCostLabel(cost);
    return label ? `${name} - locked. Buy to unlock (${label}).` : `${name} - locked.`;
  }

  function cleanSkinTipLabel(raw) {
    return String(raw || "")
      .replace(/\s+/g, " ")
      .replace(/^unlock:\s*/i, "")
      .replace(/^owned:\s*/i, "")
      .replace(/^locked\.\s*/i, "")
      .replace(/[.]+$/g, "")
      .trim();
  }

  function skinTipCopy(meta, key, owned) {
    const k = normKey(key);
    if (k === "default" || (owned && isOwned(k))) return "Owned · ready to equip.";
    if (!meta) return "Acquisition source not confirmed.";
    if (isSpinsOnly(meta)) return "Obtainable in Spins only.";
    if (isPreviewOnly(meta)) return "Preview only · unavailable.";
    if (owned) return "Available through your confirmed progress.";
    const cost = fmtCostLabel(getCost(k));
    if (cost && !isEarnOnly(meta) && !isSupportStars(meta)) return "Shop · " + cost;
    if (isCodeUnlock(meta) || isSupportStars(meta)) return lockDesc(meta);

    const source = cleanSkinTipLabel(meta?.source || meta?.sourceLabel || "");
    if (source) return `Unlock: ${source}.`;

    const lockedLabel = cleanSkinTipLabel(meta?.locked_label || "");
    if (lockedLabel && lockedLabel.length <= 42) return `Unlock: ${lockedLabel}.`;

    const have = unlockHave(meta);
    const need = unlockNeed(meta);
    if (have != null && need != null && need > 0) {
      return `Unlock: ${Math.min(have, need)}/${need} progress.`;
    }

    return "Acquisition source not confirmed.";
  }

  function refreshSkinButtonStates() {
    if (!skinButtonsWrap) return;
    const selectedKey = normKey(_selectedKey);
    const equippedKey = normKey((_equipped && _equipped.skin) || "") || "default";

    skinButtonsWrap.querySelectorAll(".skin-btn[data-skin]").forEach((button) => {
      const key = normKey(button.dataset.skin);
      const owned = button.dataset.owned === "1";
      const selected = key === selectedKey;
      const equipped = key === equippedKey;
      const state = skinStateMeta({ key, owned, selected, equipped });
      const chip = button.querySelector(".ah-skin-state");

      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", String(selected));
      button.classList.toggle("equipped", equipped);

      if (chip) {
        chip.textContent = state.label;
        chip.className = `ah-skin-state ${state.className}`;
      }
    });
  }

  function setSkinInfo(meta, key, owned) {
    const k = normKey(key);
    const lane = skinLaneLabel(meta, k);
    const state = skinStateMeta({
      key: k,
      owned,
      selected: k === normKey(_selectedKey),
      equipped: k === (normKey((_equipped && _equipped.skin) || "") || "default"),
    });

    if (skinInfoName) skinInfoName.textContent = k === "default" ? "Default" : (meta?.name || meta?.key || "Skin");

    if (skinInfoMeta) {
      const parts = [lane];
      const rarity = String(meta?.rarity || "").trim();
      const source = String(meta?.source || meta?.sourceLabel || "").trim();
      parts.push(rarity || "Cosmetic");
      parts.push(meta?.cosmeticOnly === false ? "Skin" : "Cosmetic only");
      if (!owned && meta) {
        if (isSpinsOnly(meta) || isPreviewOnly(meta)) {
          parts.push(lockDesc(meta));
        } else if (isSupportStars(meta)) {
          const stars = getStarsPrice(meta);
          if (stars > 0) parts.push(`${stars} Stars`);
        } else {
          const have = unlockHave(meta);
          const need = unlockNeed(meta);
          if (have != null && need != null && need > 0) parts.push(`${Math.min(have, need)}/${need}`);
        }
      }
      skinInfoMeta.textContent = parts.join(" | ");
    }

    if (skinInfoTip) {
      skinInfoTip.textContent = skinTipCopy(meta, k, owned);
    }

    if (skinStateChip) {
      skinStateChip.textContent = state.label;
      skinStateChip.className = `ah-skin-chip ${state.className}`;
    }
  }

  function setPrimaryButtonState() {
    if (!equipBtn) return;
    if (shareBtn) {
      const selectedHearth = normKey(_selectedKey) === hearthKey;
      if (selectedHearth || shareBtn.dataset.hearthShare === "1") {
        const equippedHearth = selectedHearth && normKey(_equipped?.skin) === hearthKey && hasHearthSkin(getMeta(hearthKey));
        shareBtn.hidden = selectedHearth && !equippedHearth;
        shareBtn.disabled = selectedHearth && !equippedHearth;
        shareBtn.dataset.hearthShare = selectedHearth ? "1" : "0";
        if (selectedHearth) {
          shareBtn.dataset.normalLabel ||= shareBtn.textContent;
          shareBtn.textContent = "The Hearth";
        } else if (shareBtn.dataset.normalLabel) {
          shareBtn.textContent = shareBtn.dataset.normalLabel;
          delete shareBtn.dataset.normalLabel;
        }
      }
    }
    equipBtn.removeAttribute("data-kind");

    const k = normKey(_selectedKey);
    if(shareBtn && k!==hearthKey) {shareBtn.disabled=!isOwned(k);shareBtn.title="Share this owned skin to the community";}

    if (!k) {
      equipBtn.textContent = "Pick a skin";
      equipBtn.disabled = true;
      return;
    }

    if (k === (normKey(_equipped?.skin) || "default") && isEffectivelyOwned(k)) {
      equipBtn.textContent = "Equipped";
      equipBtn.disabled = true;
      return;
    }
    if (k === "default") {
      equipBtn.textContent = "Equip Default";
      equipBtn.dataset.kind = "equip";
      equipBtn.disabled = false;
      return;
    }

    const m = getMeta(k);

    if (m && (isSpinsOnly(m) || isPreviewOnly(m))) {
      equipBtn.textContent = isSpinsOnly(m) ? "Spins only" : "Preview only";
      equipBtn.disabled = true;
      return;
    }

    if (isEffectivelyOwned(k)) {
      equipBtn.textContent = "Equip";
      equipBtn.dataset.kind = "equip";
      equipBtn.disabled = false;
      return;
    }

    if (m && isCodeUnlock(m)) {
      equipBtn.textContent = "Claim";
      equipBtn.dataset.kind = "claim";
      equipBtn.disabled = false;
      return;
    }

    if (m && isSupportStars(m)) {
      const stars = getStarsPrice(m);
      equipBtn.textContent = stars > 0 ? `Buy for ${stars} Stars` : "Buy for Stars";
      equipBtn.dataset.kind = "support-stars";
      equipBtn.disabled = false;
      return;
    }

    if (m && isEarnOnly(m)) {
      const have = unlockHave(m);
      const need = unlockNeed(m);
      if (have != null && need != null && need > 0) {
        equipBtn.textContent = `Locked (${Math.min(have, need)}/${need})`;
      } else {
        equipBtn.textContent = "Locked (Earn)";
      }
      equipBtn.disabled = true;
      return;
    }

    const cost = getCost(k);
    const label = fmtCostLabel(cost);
    if (label) {
      equipBtn.textContent = `Buy (${label})`;
      equipBtn.dataset.kind = "shop";
      equipBtn.disabled = false;
      return;
    }

    equipBtn.textContent = "Locked";
    equipBtn.disabled = true;
  }

  function drawPlaceholder(text) {
    _useImgPreview(false);
    if (skinPreviewImg) skinPreviewImg.src = "";
    syncCurrentAuraOverlay();
    syncCurrentFrameOverlay();
    if (!skinCtx || !skinCanvas) return;

    skinCtx.clearRect(0, 0, skinCanvas.width, skinCanvas.height);
    skinCtx.fillStyle = "rgba(0,0,0,.35)";
    skinCtx.fillRect(0, 0, skinCanvas.width, skinCanvas.height);
    skinCtx.fillStyle = "#fff";
    skinCtx.font = "18px Arial";
    skinCtx.textAlign = "center";
    skinCtx.fillText(text || "Preview", skinCanvas.width / 2, skinCanvas.height / 2);
  }

  async function _isAnimatedWebp(url) {
    if (!url || !/\.webp(\?|#|$)/i.test(url)) return false;
    if (_animCache.has(url)) return _animCache.get(url);

    try {
      const res = await fetch(url, { cache: "force-cache" });
      const buf = await res.arrayBuffer();
      const u8 = new Uint8Array(buf);

      for (let i = 0; i < u8.length - 3; i++) {
        const a = u8[i], b = u8[i + 1], c = u8[i + 2], d = u8[i + 3];
        if (a === 65 && b === 78 && c === 73 && d === 77) { _animCache.set(url, true); return true; }
        if (a === 65 && b === 78 && c === 77 && d === 70) { _animCache.set(url, true); return true; }
      }
    } catch (e) {
      dbg("_isAnimatedWebp fetch failed", e);
    }

    _animCache.set(url, false);
    return false;
  }

  function renderSkinPreview(imgUrl, name, fallbackUrl, forceImg) {
    if ((!skinCtx || !skinCanvas) && !skinPreviewImg) return;
    syncCurrentAuraOverlay();
    syncCurrentFrameOverlay();

    if (!imgUrl) {
      drawPlaceholder(name || "Default Skin");
      return;
    }

    const seq = ++_previewSeq;

    if (forceImg && skinPreviewImg) {
      avatarBack?.classList.add("is-animated-preview");
      _useImgPreview(true);
      skinPreviewImg.onerror = () => {
        if (fallbackUrl && fallbackUrl !== imgUrl) {
          skinPreviewImg.onerror = () => drawPlaceholder(name || "Skin preview unavailable");
          skinPreviewImg.src = fallbackUrl;
          return;
        }
        drawPlaceholder(name || "Skin preview unavailable");
      };
      skinPreviewImg.src = imgUrl;
      return;
    }

    const tryLoad = (withCors) => new Promise((resolve, reject) => {
      const img = new Image();
      if (withCors) img.crossOrigin = "anonymous";
      img.src = imgUrl;
      img.onload = () => resolve(img);
      img.onerror = reject;
    });

    (async () => {
      try {
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData;
        const animated = !reduced && await _isAnimatedWebp(imgUrl);
        if (seq !== _previewSeq) return;

        avatarBack?.classList.toggle("is-animated-preview", !!animated);

        if (animated && skinPreviewImg) {
          _useImgPreview(true);
          skinPreviewImg.onerror = () => {
            if (fallbackUrl && fallbackUrl !== imgUrl) {
              skinPreviewImg.onerror = () => drawPlaceholder(name || "Skin preview unavailable");
              skinPreviewImg.src = fallbackUrl;
              return;
            }
            drawPlaceholder(name || "Skin preview unavailable");
          };
          skinPreviewImg.src = imgUrl;
          return;
        }

        avatarBack?.classList.remove("is-animated-preview");

        if (skinPreviewImg) skinPreviewImg.src = "";
        _useImgPreview(false);

        let img;
        try {
          img = await tryLoad(true);
        } catch {
          img = await tryLoad(false);
        }

        if (seq !== _previewSeq) return;
        if (!skinCtx || !skinCanvas) return;

        skinCtx.clearRect(0, 0, skinCanvas.width, skinCanvas.height);
        const scale = Math.min(skinCanvas.width / img.width, skinCanvas.height / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const offsetX = (skinCanvas.width - drawW) / 2;
        const offsetY = (skinCanvas.height - drawH) / 2;
        skinCtx.drawImage(img, offsetX, offsetY, drawW, drawH);
      } catch (e) {
        dbg("renderSkinPreview failed", e);

        if (fallbackUrl && fallbackUrl !== imgUrl) {
          renderSkinPreview(fallbackUrl, name, null, false);
          return;
        }

        drawPlaceholder("Skin not found");
      }
    })();
  }

  function ensureClaimUI() {
    claimWrap = document.getElementById("skinClaimWrap") || null;
    claimInput = document.getElementById("skinClaimInput") || null;
    claimBtn = document.getElementById("skinClaimBtn") || null;

    if (claimWrap && claimInput && claimBtn) return;

    const host = skinDesc?.parentElement || avatarBack;
    if (!host) return;

    claimWrap = document.createElement("div");
    claimWrap.id = "skinClaimWrap";
    claimWrap.style.display = "none";
    claimWrap.style.marginTop = "10px";
    claimWrap.style.gap = "8px";
    claimWrap.style.alignItems = "center";
    claimWrap.style.justifyContent = "center";
    claimWrap.style.flexWrap = "wrap";
    claimWrap.style.width = "100%";
    claimWrap.style.textAlign = "center";
    claimWrap.style.padding = "6px 0";

    claimInput = document.createElement("input");
    claimInput.id = "skinClaimInput";
    claimInput.type = "text";
    claimInput.placeholder = "Enter code";
    claimInput.autocomplete = "off";
    claimInput.spellcheck = false;
    claimInput.style.width = "min(320px, 88vw)";
    claimInput.style.padding = "10px 12px";
    claimInput.style.borderRadius = "12px";
    claimInput.style.border = "1px solid rgba(255,255,255,.18)";
    claimInput.style.background = "rgba(0,0,0,.25)";
    claimInput.style.color = "#fff";
    claimInput.style.outline = "none";
    claimInput.style.marginRight = "8px";

    claimBtn = document.createElement("button");
    claimBtn.id = "skinClaimBtn";
    claimBtn.type = "button";
    claimBtn.className = "btn";
    claimBtn.textContent = "Claim";
    claimBtn.style.padding = "10px 14px";
    claimBtn.style.borderRadius = "12px";

    claimWrap.appendChild(claimInput);
    claimWrap.appendChild(claimBtn);

    host.appendChild(claimWrap);
  }

  function showClaimUI(on) {
    if (!claimWrap) return;
    claimWrap.style.display = on ? "flex" : "none";
    if (on && claimInput) claimInput.focus();
  }

  function hideClaimUI() {
    showClaimUI(false);
    if (claimInput) claimInput.value = "";
  }

  async function reloadSkinsState(preferKey) {
    if (!_apiPost) throw new Error("NO_API_POST");

    const scope = captureHearthScope();
    const out = await _apiPost("/webapp/skins", {});
    if (!out || !out.ok) throw new Error(out?.reason || "skins refresh failed");
    hearthScope = scope;

    _catalog = Array.isArray(out.skins) ? out.skins : [];
    _owned = Array.isArray(out.owned) ? out.owned : ["default"];
    _equipped = (out.equipped && typeof out.equipped === "object")
      ? out.equipped
      : { skin: (out.active || "") };

    buildSkinButtons();

    const wanted = normKey(preferKey);
    if (wanted && skinButtonsWrap) {
      const btn = [...skinButtonsWrap.querySelectorAll(".skin-btn")]
        .find(x => normKey(x.dataset.skin) === wanted);
      btn?.click?.();
    }

    setPrimaryButtonState();
  }

  async function buySupportSkin(key) {
    if (!_apiPost) throw new Error("NO_API_POST");

    const rid = uuid();
    const res = await _apiPost("/webapp/skins/support_invoice", {
      skin: key,
      run_id: rid,
    });

    if (res?.already) {
      await reloadSkinsState(key);
      try { await window.loadProfile?.(); } catch (_) {}
      try { _tg?.showAlert?.("You already own this skin."); } catch (_) {}
      return;
    }

    if (!res || !res.ok) {
      const reason = res?.reason || "INVOICE_FAILED";
      throw new Error(reason);
    }

    const link = String(res.invoiceLink || "").trim();
    if (!link) throw new Error("NO_INVOICE_LINK");

    if (typeof _tg?.openInvoice === "function") {
      _tg.openInvoice(link, (status) => {
        setTimeout(async () => {
          try {
            await reloadSkinsState(key);
          } catch (_) {}

          try {
            await window.loadProfile?.();
          } catch (_) {}

          if (status === "paid") {
            try { _tg?.showAlert?.("Unlocked! Now equip it."); } catch (_) {}
            haptic("medium");
          } else if (status === "cancelled") {
            try { _tg?.showAlert?.("Payment cancelled."); } catch (_) {}
          } else if (status === "failed") {
            try { _tg?.showAlert?.("Payment failed."); } catch (_) {}
          }
        }, 1200);
      });
      return;
    }

    window.location.href = link;
  }

  async function claimSkin(codeRaw) {
    const code = String(codeRaw || "").trim();
    if (!code) {
      try { _tg?.showAlert?.("Enter the code first."); } catch (_) {}
      return;
    }
    if (!_apiPost) {
      try { _tg?.showAlert?.("Skins not ready yet."); } catch (_) {}
      return;
    }

    try {
      const rid = uuid();
      const out = await _apiPost("/webapp/skins/claim", { code, run_id: rid });

      if (!out || !out.ok) {
        const r = out?.reason || "CLAIM_FAILED";
        const msg =
          (r === "BAD_CODE") ? "Wrong code." :
          (r === "INVALID_TARGET") ? "This code can't be used here." :
          (r === "EMPTY_CODE") ? "Enter the code first." :
          r;
        throw new Error(msg);
      }

      if (Array.isArray(out.skins)) _catalog = out.skins;
      if (Array.isArray(out.owned)) _owned = out.owned;
      if (out.equipped && typeof out.equipped === "object") _equipped = out.equipped;

      try { _tg?.showAlert?.("Claimed ✅"); } catch (_) {}
      haptic("medium");

      buildSkinButtons();
      setPrimaryButtonState();
      _closeSkinsModal();

      try { window.loadProfile?.(); } catch (_) {}
    } catch (e) {
      console.warn(e);
      const msg = (e && e.data && e.data.reason) ? e.data.reason : (e?.message || "Claim failed");
      try { _tg?.showAlert?.(msg); } catch (_) {}
    }
  }

  function buildSkinButtons() {
    if (!skinButtonsWrap) return;
    skinButtonsWrap.innerHTML = "";

    // The Default catalogue tile is base art, not a copy of whichever skin is currently equipped.
    const defaultArt = window.AHPlayerAppearance?.DEFAULT_URL || "/assets/skins/lunarhowl_skin.webp";
    const all = [{ key: "default", name: "Default", img: defaultArt }, ...(_catalog || []).filter(row=>normKey(row.key)!=="default")];

    all.forEach((s) => {
      const key = normKey(s.key);
      const owned = isEffectivelyOwned(key);
      const privateArt = key === hearthKey ? window.AHPlayerIdentity?.privateHearthArt("fullBody") : null;
      if (key === hearthKey && (!owned || !privateArt)) return;
      const previewUrl = privateArt?.src || String(s?.img || "").trim() || (key === "default" ? defaultArt : "");
      const portrait = key !== hearthKey ? window.AHPlayerIdentity?.resolve?.({skin:{key,img:previewUrl}},{variant:"portrait"}) : null;
      const thumbUrl = (key === hearthKey ? window.AHPlayerIdentity?.privateHearthArt("avatar")?.src : null) ||
        (portrait?.verified ? portrait.src : "") ||
        String(s?.thumb || s?.preview || s?.preview_url || previewUrl).trim();

      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn skin-btn ah-skin-tile" + (!owned ? " locked" : "");
      b.dataset.skin = key;
      b.dataset.owned = owned ? "1" : "0";
      if (s.rarity) b.dataset.rarity = normKey(s.rarity);

      const thumb = document.createElement("div");
      thumb.className = "ah-skin-thumb";
      if (thumbUrl) {
        const thumbImg = document.createElement("img");
        thumbImg.loading = "lazy"; thumbImg.decoding = "async";
        thumbImg.src = thumbUrl;
        thumbImg.alt = "";
        thumbImg.onerror = () => {
          thumbImg.remove();
          const empty = document.createElement("div");
          empty.className = "ah-skin-thumb-empty";
          empty.textContent = owned ? "Owned" : "Preview";
          thumb.replaceChildren(empty);
        };
        thumb.appendChild(thumbImg);
      } else {
        const empty = document.createElement("div");
        empty.className = "ah-skin-thumb-empty";
        empty.textContent = key === "default" ? "Default" : "Preview";
        thumb.appendChild(empty);
      }

      const title = document.createElement("div");
      title.className = "ah-skin-title";
      title.textContent = s.name || s.key || "Skin";

      const chip = document.createElement("span");
      chip.className = "ah-skin-state";

      b.appendChild(thumb);
      b.appendChild(title);
      b.appendChild(chip);

      b.addEventListener("click", (event) => {
        if (key === hearthKey && !hasHearthSkin(s)) { buildSkinButtons(); return; }
        _selectedKey = key;
        refreshSkinButtonStates();

        const identity = key === hearthKey ? privateArt : window.AHPlayerIdentity?.resolve?.({skin:{key,img:previewUrl}}, {variant:"portrait"});
        const slow = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData;
        const current = key === (normKey(_equipped?.skin) || "default") ? window.AHPlayerIdentity?.ownVisual?.("fullBody") : null;
        const canonKey = key === "default" ? "lunarhowl" : key;
        const own = current?.verified && current.skinKey === canonKey ? current : null;
        const staticArt = identity?.verified && identity.skinKey === canonKey ? identity.src : "";
        renderSkinPreview(
          slow ? (own?.src || previewUrl || staticArt) : (own?.src || previewUrl),
          s.name || s.key,
          privateArt ? "" : (staticArt || own?.fallbackSrc || s.fallback),
          !slow && !own && !privateArt && !!s.animated
        );

        const meta = (key === "default") ? null : s;
        setSkinInfo(meta, key, owned);
        const shouldShowClaim = !!meta && isCodeUnlock(meta) && !isEffectivelyOwned(key);
        showClaimUI(shouldShowClaim);

        if (skinDesc) {
          const description=String(meta?.description || "").trim();
          skinDesc.textContent=description + (meta?.safetyLine ? " "+String(meta.safetyLine) : "");
          skinDesc.hidden=!skinDesc.textContent;
        }
        if (event.isTrusted) avatarBack?.querySelector(".sheet-card")?.scrollTo({top:0,behavior:"instant"});
        syncCurrentFrameOverlay();
        setPrimaryButtonState();
        haptic("light");
      });

      skinButtonsWrap.appendChild(b);
    });

    const eq = normKey((_equipped && _equipped.skin) || "") || "default";
    _selectedKey = eq;

    const btn =
      skinButtonsWrap.querySelector(`[data-skin="${_selectedKey}"]`) ||
      skinButtonsWrap.querySelector(".skin-btn");

    btn?.click?.();
    updateFramePreviewToggleUi();
  }
  async function open() {
    ensurePolishDom();
    if (!_apiPost) {
      console.warn("[Skins] apiPost missing (init not called yet?)");
      try { _tg?.showAlert?.("Skins not ready yet."); } catch (_) {}
      return;
    }

    try {
      const scope = captureHearthScope();
      const out = await _apiPost("/webapp/skins", {});
      if (!out || !out.ok) throw new Error(out?.reason || "skins get failed");
      hearthScope = scope;

      _catalog = Array.isArray(out.skins) ? out.skins : [];
      _owned = Array.isArray(out.owned) ? out.owned : ["default"];
      _equipped = (out.equipped && typeof out.equipped === "object")
        ? out.equipped
        : { skin: (out.active || "") };

      _showPreviewFrame = !!currentEquippedFrameUrl();
      buildSkinButtons();

      if (avatarBack) avatarBack.style.display = "flex";
      _setSkinsModalOpen(true);
      window.navOpen?.("avatarBack", {close:_closeSkinsModal,isOpen:() => avatarBack?.style.display === "flex",fallback:false});
      updateFramePreviewToggleUi();
      syncCurrentAuraOverlay();
      syncCurrentFrameOverlay();
      setPrimaryButtonState();
    } catch (e) {
      console.warn(e);
      try { _tg?.showAlert?.("Failed to load skins."); } catch (_) {}
    }
  }

  async function onPrimaryAction() {
    const key = normKey(_selectedKey);
    if (!key) return;

    if (!_apiPost) {
      try { _tg?.showAlert?.("Skins not ready yet."); } catch (_) {}
      return;
    }

    const meta = getMeta(key);
    if (key === hearthKey && !hasHearthSkin(meta)) { buildSkinButtons(); return; }
    const selectedScope = hearthScope;

    try {
      if (isEffectivelyOwned(key) || key === "default") {
        const out = await _apiPost("/webapp/skins/equip", { skin: key === "default" ? "default" : key });
        if (key === hearthKey && !window.AHPlayerIdentity?.samePrivateScope(selectedScope)) { buildSkinButtons(); return; }
        if (!out || !out.ok) {
          const r = out?.reason || "equip failed";
          const msg = (r === "SPINS_ONLY") ? "Available in Spins only." : r;
          throw new Error(msg);
        }

        try { _tg?.showAlert?.("Skin equipped!"); } catch (_) {}
        _closeSkinsModal();
        try { await window.loadProfile?.({afterCurrent:true}); } catch (_) {}
        return;
      }

      if (meta && (isSpinsOnly(meta) || isPreviewOnly(meta))) {
        try { _tg?.showAlert?.(lockDesc(meta)); } catch (_) {}
        return;
      }

      if (meta && isCodeUnlock(meta)) {
        const code = String(claimInput?.value || "").trim() || String(prompt("Enter claim code") || "").trim();
        await claimSkin(code);
        return;
      }

      if (meta && isSupportStars(meta)) {
        await buySupportSkin(key);
        return;
      }

      if (meta && isEarnOnly(meta)) {
        try { _tg?.showAlert?.(lockDesc(meta)); } catch (_) {}
        return;
      }

      const cost = getCost(key);
      if ((cost.bones <= 0) && (cost.tokens <= 0)) {
        try { _tg?.showAlert?.("This skin is locked."); } catch (_) {}
        return;
      }

      const rid = uuid();
      const outBuy = await _apiPost("/webapp/skins/buy", { skin: key, run_id: rid });

      if (!outBuy || !outBuy.ok) {
        const r = outBuy?.reason || "buy failed";
        const msg =
          (r === "NOT_ENOUGH_TOKENS") ? "Not enough tokens." :
          (r === "NOT_ENOUGH_BONES") ? "Not enough bones." :
          (r === "ALREADY_OWNED") ? "Already owned." :
          (r === "EARN_ONLY") ? "This skin is earn-only." :
          (r === "SPINS_ONLY") ? "Available in Spins only." :
          (r === "EXTERNAL_UNLOCK") ? "This skin is unlocked externally." :
          r;
        throw new Error(msg);
      }

      const out = await _apiPost("/webapp/skins", {});
      if (out && out.ok) {
        _owned = Array.isArray(out.owned) ? out.owned : _owned;
        _equipped = (out.equipped && typeof out.equipped === "object") ? out.equipped : _equipped;
        _catalog = Array.isArray(out.skins) ? out.skins : _catalog;
      }

      try { _tg?.showAlert?.("Unlocked! Now equip it."); } catch (_) {}
      buildSkinButtons();
      setPrimaryButtonState();
      haptic("medium");
    } catch (e) {
      console.warn(e);
      const msg = (e && e.data && e.data.reason) ? e.data.reason : (e?.message || "Action failed");
      try { _tg?.showAlert?.(msg); } catch (_) {}
    }
  }

  async function onShare() {
    const key = normKey(_selectedKey);
    if (key === hearthKey) {
      if (hasHearthSkin(getMeta(key)) && normKey(_equipped?.skin) === hearthKey) {
        _closeSkinsModal();
        await window.ShareCard?.openHearth?.();
      }
      return;
    }

    try {
      let res;
      if (_apiPost) {
        res = await _apiPost("/webapp/skins/flex", { skinKey: key });
      } else {
        const API_BASE = window.API_BASE || "";
        const initData = (_tg && _tg.initData) || window.__INIT_DATA__ || "";
        const r = await fetch(API_BASE + "/webapp/skins/flex", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ skinKey: key, init_data: initData }),
        });
        res = await r.json();
      }

      if (!res?.ok) {
        const reason = res?.reason || "Failed";
        if (reason === "COOLDOWN" && res.cooldownLeftSec != null) {
          try { _tg?.showAlert?.(`Cooldown: ${res.cooldownLeftSec}s`); } catch (_) {}
        } else {
          try { _tg?.showAlert?.(reason); } catch (_) {}
        }
        return;
      }

      try { _tg?.showAlert?.("Posted to community ✅"); } catch (_) {}
      haptic("medium");
    } catch (e) {
      try { _tg?.showAlert?.("Flex failed"); } catch (_) {}
    }
  }

  window.Skins = { init, open };
})();

