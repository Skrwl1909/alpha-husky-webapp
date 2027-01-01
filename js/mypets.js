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
  let _roster = null;
  let _beastTagOwned = null;
  let _selectedId = null;
  let _review = false;
  let _receipt = null;
  let _revealNext = false;
  let _pendingEvolution = null;
  let _busy = false;
  let _status = "";
  let _sprite = null;
  let _careTick = null;
  let _returnFocus = null;
  const _celebrated = new Set();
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
      #mypetsModal {
        --den-ice:#a0d8e9; --den-ink:#eef4f7; --den-muted:#afc2cc; --den-gold:#f6c887;
        --den-line:#455761; --den-bg:#0d141a;
        --den-safe-top:max(var(--ah-chrome-top,0px),var(--ah-inset-top,0px),var(--tg-content-safe-area-inset-top,0px),var(--tg-safe-area-inset-top,0px),env(safe-area-inset-top,0px));
        --den-safe-bottom:max(var(--ah-inset-bottom,0px),var(--tg-content-safe-area-inset-bottom,0px),var(--tg-safe-area-inset-bottom,0px),env(safe-area-inset-bottom,0px));
        position:fixed;inset:0;display:none;z-index:9999;background:#04080cda;color:var(--den-ink);font:inherit
      }
      #mypetsModal *,#mypetsModal *::before,#mypetsModal *::after {box-sizing:border-box}
      #mypetsModal [hidden]{display:none!important}
      #mypetsModal .panel {
        position:absolute;inset:0;inset-block-start:var(--den-safe-top);inset-inline:max(0px,var(--ah-inset-left,0px),var(--ah-inset-right,0px),var(--tg-content-safe-area-inset-left,0px),var(--tg-content-safe-area-inset-right,0px),env(safe-area-inset-left,0px),env(safe-area-inset-right,0px));
        margin-inline:auto;width:auto;max-width:580px;padding-bottom:calc(18px + var(--den-safe-bottom));
        min-height:0;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;background:#0d141a;
        box-shadow:0 0 80px #0008;scroll-padding-top:68px
      }
      #mypetsModal .head {display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 16px;position:sticky;top:0;z-index:3;
        border-bottom:1px solid #384752;background:#101820;min-height:64px}
      #mypetsModal h1,#mypetsModal h2,#mypetsModal h3 {margin:0;color:var(--den-ink);line-height:1.07}
      #mypetsModal h1 {font-size:20px;letter-spacing:.025em}
      #mypetsModal h2 {font-size:clamp(22px,6vw,33px);letter-spacing:-.012em;overflow-wrap:anywhere}
      #mypetsModal h3 {font-size:16px}
      #mypetsModal .den-kicker {color:var(--den-ice);font-size:10px;font-weight:850;letter-spacing:.16em;text-transform:uppercase;margin-bottom:5px}
      #mypetsModal .list {display:grid;gap:12px;padding:12px 14px 4px}
      #mypetsModal .list > section {min-width:0}
      #mypetsModal .petBtn,#mypetsModal .petStatAdd {
        min-height:44px;min-width:44px;border:1px solid #455a69;border-radius:7px;padding:8px 12px;color:#dbe9ef;
        background:linear-gradient(#243541,#18232c);font-size:13px;font-weight:750;line-height:1.2;font-family:inherit;cursor:pointer;
      }
      #mypetsModal .petBtn:disabled,#mypetsModal .petStatAdd:disabled {opacity:.68;cursor:default}
      #mypetsModal .petBtn:focus-visible,#mypetsModal .petStatAdd:focus-visible,#mypetsModal .petRow:focus-visible,#mypetsModal summary:focus-visible {outline:2px solid var(--den-ice);outline-offset:2px}
      #mypetsModal .head button {padding:0;font-size:24px;line-height:1}
      #mypetsModal .den-primary {background:linear-gradient(141deg,#9f7446,#6f482d);border-color:#d2a477;color:#fff8e7;font-weight:850}
      #mypetsModal .den-hero {position:relative;border:1px solid #516571;border-radius:11px;overflow:hidden;background:#111b23}
      #mypetsModal .den-stage {
        position:relative;isolation:isolate;height:clamp(200px,62vw,290px);overflow:hidden;
        background:
          linear-gradient(0deg,#101920 3%,transparent 36%,#0b141929 72%,#0c1b27a0),
          radial-gradient(ellipse at 51% 40%,#48778960 3%,transparent 63%),
          url("/images/alpha_den/den_background_empty.webp") center 66%/cover #132333;
        border-bottom:1px solid #80969e61;box-shadow:inset 0 -22px 28px -20px #030609;
      }
      #mypetsModal .den-stage::before {position:absolute;inset:0;content:"";background:linear-gradient(110deg,#050b1040,transparent 34%,transparent 64%,#04080e70);z-index:-1}
      #mypetsModal .den-hero .den-art {position:absolute;inset:6px 6px 0;height:auto;overflow:hidden}
      #mypetsModal .den-art {position:relative;display:grid;place-items:center;height:100%;min-width:0;isolation:isolate}
      #mypetsModal .den-art img,#mypetsModal canvas {display:block;width:100%;height:100%;object-fit:contain}
      #mypetsModal .den-hero .petImg {position:absolute;inset:0;width:100%;height:100%;object-position:center bottom}
      #mypetsModal .den-art > .den-animated {position:absolute!important;inset:0;width:100%;height:100%}
      #mypetsModal .den-animated > canvas {position:absolute;inset:0;object-position:center bottom}
      #mypetsModal .den-animated > .petSpriteFallback {display:none}
      #mypetsModal .den-art:has(.den-animated canvas[style*="display: block"])>.petImg,
      #mypetsModal .den-art:has(.den-animated canvas[style*="display: block"])>.den-art-fallback {visibility:hidden}
      #mypetsModal .den-art-fallback {display:grid;justify-items:center;color:#9fb6c1;font-size:10px;text-align:center}
      #mypetsModal .den-art-fallback svg {width:32px;height:32px;color:#a0bac7}
      #mypetsModal .den-status {position:absolute;top:10px;left:10px;color:#e4f5f7;background:#14232bdc;border:1px solid #7192a575;padding:5px 7px;border-radius:4px;
        font-size:9px;font-weight:800;letter-spacing:.075em;pointer-events:none}
      #mypetsModal .den-identity {padding:11px 13px 13px;background:linear-gradient(165deg,#233440,#131c25 63%)}
      #mypetsModal .den-title {display:flex;align-items:center;gap:7px}
      #mypetsModal .den-title h2 {flex:1;min-width:0}
      #mypetsModal .den-title > span,#mypetsModal .den-points {background:#17242e;border:1px solid #4d6572;color:#daf0fa;padding:5px 8px;border-radius:5px;font-size:12px;font-weight:800;white-space:nowrap}
      #mypetsModal .den-emblem {width:26px;height:26px;object-fit:contain;flex:none}
      #mypetsModal .den-progress,#mypetsModal .den-sheet,#mypetsModal .den-training,#mypetsModal .den-empty {background:linear-gradient(153deg,#19252d,#111a21);border:1px solid #34464f;padding:12px;border-radius:8px}
      #mypetsModal .den-progress-label,#mypetsModal .den-section-title {display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:var(--den-muted)}
      #mypetsModal progress {display:block;width:100%;height:7px;appearance:none;border:0;border-radius:6px;background:#293844;overflow:hidden;margin:7px 0}
      #mypetsModal progress::-webkit-progress-bar {background:#293844}
      #mypetsModal progress::-webkit-progress-value {background:linear-gradient(90deg,#487f95,#a9e0ed)}
      #mypetsModal progress::-moz-progress-bar {background:#8bc4d9}
      #mypetsModal .den-progress .den-primary,#mypetsModal .den-adopt {width:100%;margin-top:5px}
      #mypetsModal .den-note,#mypetsModal .den-copy,#mypetsModal .den-guidance,#mypetsModal .den-warning,#mypetsModal .den-empty p {font-size:12px;line-height:1.4;color:var(--den-muted);margin:7px 0}
      #mypetsModal .den-inline-status {margin:0;overflow-wrap:anywhere}
      #mypetsModal .den-milestone {display:grid;gap:3px;margin:10px 0 6px;padding:8px 9px;border:1px solid #8a6a486b;border-left:2px solid #d29e69;border-radius:5px;background:linear-gradient(120deg,#7253353d,#17232c)}
      #mypetsModal .den-milestone .den-kicker {color:var(--den-gold);margin-bottom:0}
      #mypetsModal .den-milestone .den-copy {margin:0;overflow-wrap:anywhere}
      #mypetsModal .den-copy strong,#mypetsModal .den-progress-label b {color:var(--den-ink)}
      #mypetsModal .den-sheet {border-color:#6e6655}
      #mypetsModal .den-sheet h2 {font-size:21px}
      #mypetsModal .den-compare {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:11px 0}
      #mypetsModal .den-compare figure {margin:0;display:flex;flex-direction:column;min-width:0;border:1px solid #485f6a;border-radius:6px;background:radial-gradient(ellipse at 50% 30%,#2d4653,#141e27 68%);overflow:hidden}
      #mypetsModal .den-compare figure:last-child {border-color:#aa8257;background:radial-gradient(ellipse at 52% 34%,#4a392c,#1f2328 67%)}
      #mypetsModal .den-compare .den-art {height:clamp(98px,30vw,160px);flex:none;overflow:hidden}
      #mypetsModal .den-confirmed-forms .den-art {height:clamp(76px,24vw,112px)}
      #mypetsModal .den-compare .den-art img {position:absolute;inset:0;width:100%;height:100%;padding:4px;object-fit:contain}
      #mypetsModal figcaption {display:grid;gap:2px;padding:6px 7px 8px;font-size:12px;overflow-wrap:anywhere;color:#edf3f5}
      #mypetsModal figcaption span {font-size:10px;color:var(--den-muted)}
      #mypetsModal .den-ledger {list-style:none;margin:8px 0;padding:0}
      #mypetsModal .den-ledger li {display:flex;justify-content:space-between;gap:4px;padding:6px 0;border-bottom:1px solid #45616e59;font-size:12px}
      #mypetsModal .den-ledger small {font-weight:400;color:var(--den-muted)}
      #mypetsModal .den-gain {color:#bbe5a2} #mypetsModal .den-loss {color:#ffc3b5}
      #mypetsModal .den-warning {border-left:2px solid var(--den-gold);background:#4737224d;color:#ffe4b9;padding:7px 9px}
      #mypetsModal .den-actions {display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
      #mypetsModal .den-actions button {flex:1;min-height:44px}
      #mypetsModal .petStats {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin-top:9px}
      #mypetsModal .petStat {min-width:0;display:flex;align-items:center;justify-content:space-between;gap:2px;min-height:44px;padding:4px 5px;border:1px solid #465865;background:#26354057;border-radius:5px}
      #mypetsModal .petStatText {display:grid;gap:2px}
      #mypetsModal .petStatLabel {color:var(--den-muted);font-size:10px;letter-spacing:.06em;font-weight:750}
      #mypetsModal .petStatValue {color:var(--den-ink);font-size:15px;font-weight:850}
      #mypetsModal .petStatAdd {padding:0;font-size:18px}
      #mypetsModal .den-guidance summary {display:flex;align-items:center;min-height:44px;cursor:pointer}
      #mypetsModal .den-guidance summary::before {content:"›";font-size:19px;color:var(--den-ice);margin-right:6px}
      #mypetsModal .den-guidance[open] summary::before {transform:rotate(90deg)}
      #mypetsModal .den-guidance p {margin:0 0 6px}
      #mypetsModal .den-passives {display:flex;flex-wrap:wrap;gap:5px;margin:8px 0 0;padding:0;list-style:none}
      #mypetsModal .den-passives li {font-size:11px;padding:5px 7px;border-radius:4px;border:1px solid #466175;color:#c7e0ea;background:#21323b}
      #mypetsModal .den-passives b {color:var(--den-ink)}
      #mypetsModal .den-collection {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:7px 0}
      #mypetsModal .den-collection .petRow {min-width:0;display:flex;align-items:center;text-align:left;gap:5px;min-height:64px;padding:5px;border-radius:6px;background:#17232c;
        border:1px solid #40535f;color:#eef4f7;cursor:pointer}
      #mypetsModal .petRow[aria-pressed="true"] {border-color:#8ac0d3;background:#203340}
      #mypetsModal .petRow .den-art img {object-fit:contain}
      #mypetsModal .petRow .den-art-fallback span {display:none}
      #mypetsModal .den-collection-text {min-width:0;display:grid;gap:4px;font-size:11px;overflow-wrap:anywhere}
      #mypetsModal .den-collection-text span {color:var(--den-muted)}
      #mypetsModal .den-collection .petArt {width:40px;height:40px;flex:0 0 40px}
      #mypetsModal .den-collection .petArt img {width:100%;height:100%}
      #mypetsModal .den-empty {padding:28px 16px}
      #mypetsModal .petDebug {font-size:10px;overflow-wrap:anywhere;color:var(--den-muted)}
      #mypetsModal .den-confirmed {border-color:#b28358}
      #mypetsModal .den-reveal .den-stage::after {position:absolute;inset:0;content:"";pointer-events:none;z-index:2;
        background:radial-gradient(ellipse at 51% 52%,#ffe8bdcd,#e2ac6d46 34%,transparent 69%);animation:den-evolution-light .86s ease-out both}
      #mypetsModal .den-reveal .den-hero-art,#mypetsModal .den-reveal .den-art {animation:den-evolution-form .86s ease-out both}
      @keyframes den-evolution-light {0%{opacity:0;transform:scale(.82)}32%{opacity:.9;transform:scale(1)}100%{opacity:0;transform:scale(1.13)}}
      @keyframes den-evolution-form {0%,15%{opacity:.38;transform:scale(.975)}61%,100%{opacity:1;transform:scale(1)}}
      .ah-perf-lite #mypetsModal .den-reveal .den-stage::after,.ah-perf-lite #mypetsModal .den-reveal .den-art {animation:none}
      .ah-perf-lite #mypetsModal .den-reveal .den-stage::after {display:none}
      @media(prefers-reduced-motion:reduce) {
        #mypetsModal .den-reveal .den-stage::after,#mypetsModal .den-reveal .den-art {animation:none}
        #mypetsModal .den-reveal .den-stage::after {display:none}
      }
      @media(max-width:350px) {
        #mypetsModal .list {padding-inline:9px}
        #mypetsModal .petStats {grid-template-columns:repeat(2,minmax(0,1fr))}
        #mypetsModal .head {padding-inline:11px}
      }
      /* Collection Renaissance: a single den scene with a portrait shelf,
         not a stack of account-stat cards. All existing controls remain. */
      #mypetsModal{--den-ink:#f3ece0;--den-muted:#b7c4c8;--den-gold:#e7bc83;--den-ice:#9cdce1}
      #mypetsModal .panel{background:linear-gradient(165deg,#172126,#0a1115 72%);scroll-padding-top:72px}
      #mypetsModal .head{background:#151b1d;border-bottom:1px solid #94745275;padding-inline:14px}
      #mypetsModal .head h1{font:700 25px/1.06 Georgia,serif;letter-spacing:.02em;color:#f4e8d4}
      #mypetsModal .head .den-kicker{color:#d4b38a;letter-spacing:.19em}
      #mypetsModal .list{padding:0 12px 12px;gap:12px}
      #mypetsModal .den-hero{border:0;border-radius:0;margin-inline:-12px;background:transparent;overflow:visible}
      #mypetsModal .den-stage{height:clamp(214px,62vw,300px);background:linear-gradient(0deg,#12191c00 20%,#0b111325 74%),url("/images/alpha_den/den_background_empty.webp") center 61%/cover #15242a;border:0;box-shadow:inset 0 -14px 25px -16px #080f11}
      #mypetsModal .den-hero .den-art{inset:5px 10px 0}
      #mypetsModal .den-status{top:13px;left:14px;border:1px solid #af9670aa;border-radius:2px;background:#161b1ce0;color:#f1dfbc;font-size:11px;letter-spacing:.025em;padding:5px 9px}
      #mypetsModal .den-identity{padding:8px 14px 3px;background:linear-gradient(180deg,#142022,#121a1b);border-bottom:1px solid #876e5055}
      #mypetsModal .den-identity .den-kicker{color:#dcc2a0;letter-spacing:.1em}
      #mypetsModal .den-title h2{font:700 clamp(23px,6.7vw,32px)/1.12 Georgia,serif;letter-spacing:0}
      #mypetsModal .den-title>span{border:0;background:transparent;color:#ebd1a8;padding:4px 0}
      #mypetsModal .den-emblem{width:29px;height:29px}
      #mypetsModal .den-progress,#mypetsModal .den-sheet,#mypetsModal .den-training,#mypetsModal .den-empty{border:0;border-radius:0;background:transparent;padding:0}
      #mypetsModal .den-progress{border-bottom:1px solid #514b3e;padding-bottom:12px}
      #mypetsModal .den-progress .den-primary{margin-top:7px}
      #mypetsModal .den-milestone{background:#59432e2a;border:0;border-left:2px solid #c99762;border-radius:0;margin:7px 0;padding:5px 9px}
      #mypetsModal .den-roster{min-width:0}
      #mypetsModal .den-section-title h3{font:700 18px/1.15 Georgia,serif;color:#eee2d0;letter-spacing:.015em}
      #mypetsModal .den-collection{display:grid;grid-auto-flow:column;grid-auto-columns:clamp(88px,28%,120px);grid-template-columns:none;gap:6px;overflow-x:auto;scrollbar-width:thin;scroll-padding:4px;overscroll-behavior-inline:contain;touch-action:pan-x pan-y;margin:9px 0;padding:2px 3px 6px;min-width:0}
      #mypetsModal .den-collection .petRow{display:grid;grid-template-columns:1fr;gap:2px;align-content:start;text-align:center;border:1px solid #6274757f;background:linear-gradient(150deg,#27363880,#172023);border-radius:3px;padding:5px;min-height:116px}
      #mypetsModal .den-collection .petRow[aria-pressed="true"]{border-color:#e3bc80;box-shadow:inset 0 -2px #e3bc80;background:linear-gradient(155deg,#4e4934,#20282a)}
      #mypetsModal .den-collection .petArt{position:relative;width:100%;height:58px;min-width:0;overflow:hidden;display:block}
      #mypetsModal .den-collection .petArt .den-roster-emblem{position:absolute;right:0;bottom:0;width:19px;height:19px;object-fit:contain}
      #mypetsModal .den-collection-text{font-size:11px;line-height:1.15;gap:3px}
      #mypetsModal .den-collection-text strong{min-height:2.3em}
      #mypetsModal .den-collection-text span{color:#d0c9b9}
      #mypetsModal .den-adopt{width:100%;margin-top:0;border-color:#84694c;background:transparent;color:#e0cbab}
      #mypetsModal .den-training{border-top:1px solid #514b3e;padding-top:13px}
      #mypetsModal .den-role-line{display:flex;align-items:center;gap:8px;color:#c6d1d2}
      #mypetsModal .den-role-line b{color:#f0e0ce}
      #mypetsModal .den-tactical{display:grid;gap:5px;margin-block:9px;padding:10px 0;border-block:1px solid #4d625e80}
      #mypetsModal .den-tactical strong,#mypetsModal .den-tactical small{display:block}
      #mypetsModal .den-tactical strong{color:#a9e0dc;font-size:14px}
      #mypetsModal .den-tactical small{color:var(--den-muted);font-size:12px;line-height:1.35;margin-top:3px}
      #mypetsModal .den-kit{padding:7px 0 3px;color:#c4d3ce;font-size:12px}
      #mypetsModal .den-kit>strong{font-size:12px;color:#bfe5d8}
      #mypetsModal .den-kit ul{display:grid;gap:5px;margin:6px 0;padding:0;list-style:none;grid-template-columns:repeat(2,minmax(0,1fr))}
      #mypetsModal .den-kit li{min-width:0;display:flex;align-items:center;gap:6px;background:#253437;padding:5px}
      #mypetsModal .den-kit li img{width:32px;height:32px;object-fit:contain;flex:none}
      #mypetsModal .den-kit li small,#mypetsModal .den-kit li b{display:block;overflow-wrap:anywhere}
      #mypetsModal .den-kit li b{font-size:11px}
      #mypetsModal .den-passive-label{margin:12px 0 5px;letter-spacing:.09em;color:#c7b68e}
      #mypetsModal .den-passives li{border:0;border-left:2px solid #8fa9a6;border-radius:0;background:#213134}
      #mypetsModal .den-stats-details summary{cursor:pointer;min-height:44px;display:list-item;padding:14px 0 8px;color:#e5d8c6;line-height:1.2}
      #mypetsModal .den-stats-details summary:focus-visible{outline:2px solid var(--den-ice)}
      #mypetsModal .petStat{background:#172226;border:1px solid #3b4a4c;border-radius:2px}
      #mypetsModal .den-guidance{border-bottom:1px solid #514b3e}
      #mypetsModal .den-sheet{padding:11px 0;border-block:1px solid #9c8159}
      #mypetsModal .den-compare figure{border-radius:3px;background:radial-gradient(ellipse at 50% 30%,#345458,#152121 67%)}
      #mypetsModal .den-compare figure:last-child{background:radial-gradient(ellipse at 50% 30%,#66513b,#212523 67%)}
      #mypetsModal .petBtn,#mypetsModal .petStatAdd{border-radius:3px;border-color:#666a62;background:linear-gradient(#293638,#182326)}
      #mypetsModal .den-primary{background:linear-gradient(140deg,#9b7143,#604328);border-color:#c49a61;color:#fff0d8}
      #mypetsModal .den-empty{padding:40px 10px}
      @media(max-width:350px){#mypetsModal .list{padding-inline:9px}#mypetsModal .den-hero{margin-inline:-9px}#mypetsModal .den-collection{grid-auto-columns:clamp(86px,29%,112px)}}
    `;
    document.head.appendChild(s);
  }

  function ensureModal() {
    let el = document.getElementById("mypetsModal");
    if (el) return el;

    el = document.createElement("div");
    el.id = "mypetsModal";
    el.innerHTML = `
      <div class="panel" role="dialog" aria-modal="true" aria-labelledby="den-title">
        <div class="head">
          <div><div class="den-kicker">COMPANION DEN</div><h1 id="den-title">The Pack</h1></div>
          <button type="button" class="petBtn" data-close aria-label="Close">×</button>
        </div>
        <div class="list" id="mypetsList"></div>
      </div>
    `;

    el.addEventListener("click", (e) => {
      if (e.target === el || e.target?.closest?.("[data-close]")) { close(); return; }
      const btn = e.target?.closest?.("button");
      if (btn) navigateList(btn);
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
        canClose: () => {
          if (!_review) return true;
          if (!_busy) closeOrBack();
          return false;
        },
        close,
        fallback: false
      });
      return;
    }
    if (_backHandler) return;
    try {
      const BB = _tg?.BackButton;
      if (!BB) return;
      _backHandler = () => closeOrBack();
      BB.show();
      BB.onClick(_backHandler);
    } catch (_) {}
  }

  function closeOrBack() {
    if (_review && _busy) return;
    if (_review && _roster) {
      _review = false;
      _status = "";
      render(_roster);
      q("[data-evolution-review]")?.focus();
      return;
    }
    close();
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
    try { return crypto.randomUUID(); } catch (_) {}
    return `${prefix}:${Date.now()}:${Math.random().toString(16).slice(2)}`;
  }

  function beastTagMilestoneText() {
    if (_beastTagOwned === true) return "BEAST tag earned. Equip it in Badge Wall > Tags.";
    return "Trusted Companion milestone: raise a companion to Lv 10. Check BEAST in Badge Wall > Tags.";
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

  function disableListButtons(list, disabled) {
    if (!list) return;
    qa("button", list).forEach((btn) => { btn.disabled = !!disabled; });
  }

  function refreshExternalViews() {
    try { if (typeof window.loadProfile === "function") window.loadProfile(); } catch (_) {}
    try { if (typeof window.loadPlayerState === "function") window.loadPlayerState(); } catch (_) {}
    try { if (typeof window.renderMap === "function") window.renderMap(); } catch (_) {}
    try { if (typeof window.PetQuickActions?.refresh === "function") window.PetQuickActions.refresh(); } catch (_) {}
  }

  function petArt(pet, className = "", lazy = false) {
    const raw = pet?.icon || pet?.img || "";
    let url = "";
    try {
      const resolved = new URL(raw, location.href);
      if (raw && ["https:", "http:"].includes(resolved.protocol)) url = resolved.href;
    } catch (_) {}
    // These are the verified catalog keys, never names or the free "husky".
    // Prefer a new explicitly assigned portrait over the bundled fallback.
    const locals = new Set(["defaultpup", "default_alpha", "icywolf_alpha", "rustfang", "husky_alpha"]);
    const basePortrait = window.PetSprite?.baseIcyWolfPortrait?.(pet) || "";
    const baseFallback = basePortrait ? url : "";
    const key = pet?.type;
    const local = locals.has(key) ? `/images/pet_progression/v1/${key}.webp` : "";
    const knownMissing = `https://res.cloudinary.com/dnjwvxinh/image/upload/pets/${key}.png`;
    if (local && (!url || url === knownMissing || url === `https://alphahusky.win${local}` || url === `https://app.alphahusky.win${local}`)) url = local;
    if (basePortrait) url = basePortrait;
    const backup = baseFallback || (local && url !== local ? local : "");
    return `<div class="den-art ${className}">
      <span class="den-art-fallback"${url ? ' hidden' : ''}><svg viewBox="0 0 40 40" aria-hidden="true" fill="currentColor"><path d="M20 17c4 0 6 5 9 7 2 2 2 6-1 7-3 2-5-1-8-1s-5 3-8 1c-3-1-3-5-1-7 3-2 5-7 9-7z"/><ellipse cx="10" cy="15" rx="3" ry="4" transform="rotate(-25 10 15)"/><ellipse cx="17" cy="10" rx="3" ry="4"/><ellipse cx="24" cy="10" rx="3" ry="4"/><ellipse cx="31" cy="15" rx="3" ry="4" transform="rotate(25 31 15)"/></svg><span>Portrait unavailable</span></span>
      ${url ? `<img class="petImg" src="${escapeHtml(url)}" ${backup && backup !== url ? `data-local-portrait="${escapeHtml(backup)}"` : ""} ${lazy ? 'loading="lazy"' : ''} decoding="async" alt="${escapeHtml(pet.name || "Companion")}" />` : ""}
    </div>`;
  }

  function wirePetArt(list, pet) {
    qa(".den-art img", list).forEach(img => {
      function failed() {
        const backup = img.dataset.localPortrait;
        if (backup) {
          delete img.dataset.localPortrait;
          img.src = backup;
          return;
        }
        img.removeEventListener("error", failed);
        img.hidden = true;
        img.parentElement?.querySelector(".den-art-fallback")?.removeAttribute("hidden");
      }
      img.addEventListener("error", failed);
      if (img.complete && !img.naturalWidth) failed();
    });
    if (!pet?.is_active || window.PetSprite?.baseIcyWolfPortrait?.(pet) || document.querySelector(".ah-perf-lite") ||
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || !window.PetSprite?.hasSprite?.(pet)) return;
    const target = q(".den-hero .den-art", list);
    if (!target) return;
    try {
      _sprite = window.PetSprite.mount(target, pet, {
        state: "idle", className: "den-animated", clear: false, fallbackUrl: "", alt: pet.name || "Companion"
      });
    } catch (_) {}
  }

  function destroySprite() {
    try { _sprite?.destroy?.(); } catch (_) {}
    _sprite = null;
  }

  const statAliases = {
    strength:"str", agility:"agi", defense:"def", vitality:"vit", intelligence:"int", luck:"luk"
  };
  const statLabel = key => PET_STAT_ORDER.find(([name]) => name === (statAliases[key] || key))?.[1] || key;
  function deltaRows(stats) {
    if (!Array.isArray(stats)) return "";
    const rows = stats.filter(row => row && Number.isFinite(row.before) && Number.isFinite(row.after) && row.before !== row.after);
    return rows.map(row => {
      const delta = row.after - row.before;
      return `<li><span>${escapeHtml(statLabel(row.key))}</span><span>${row.before} → ${row.after} <b class="${delta > 0 ? "den-gain" : "den-loss"}">(${delta > 0 ? "+" : ""}${delta})</b></span></li>`;
    }).join("");
  }
  function passiveChange(passive) {
    if (!passive?.name || !Number.isFinite(passive.after) || passive.after <= passive.before) return "";
    return `<p class="den-copy">Arena passive: <strong>${escapeHtml(passive.name)} Lv ${passive.before} → ${passive.after}</strong></p>`;
  }
  function formLabel(pet) {
    if (pet.form === "evolved") return "Evolved form";
    if (pet.form === "base" || pet.evolution?.target?.name) return "Base form";
    return "Companion";
  }
  function cooldown(state, action) {
    const info = state?.actionCooldowns?.[action];
    if (!info || typeof info !== "object") return null;
    const next = Number(info.nextAvailableAt);
    if (next > 0) return Math.max(0, Math.ceil(next - Date.now()/1000));
    return Math.max(0, Number(info.remainingSec) || 0);
  }
  function primaryAction(pet, state, id) {
    const isActive = !!pet.is_active || pet.id === state.activePetId;
    const hasPath = !!pet.evolution?.target?.name;
    if (!isActive) return `<button class="petBtn den-primary" type="button" data-set="${id}">Set active companion</button>`;
    if (hasPath) return `<button class="petBtn den-primary" type="button" data-evolution-review>${pet.evolution.ready ? "Review evolution" : "View evolution path"}</button>`;
    if (getPendingPoints(pet) > 0) return '<button class="petBtn den-primary" type="button" data-den-stat-focus>Spend stat points</button>';
    if (cooldown(state, "feed") === 0) return '<button class="petBtn den-primary" type="button" data-pet-care="feed">Feed companion</button>';
    return '<button class="petBtn den-primary" type="button" data-pets-arena>Enter Pet Arena</button>';
  }
  function evolutionStatus(evo) {
    const reason = String(evo?.blockedReason || "").toUpperCase();
    if (reason.includes("SAVE") || reason.includes("UNAVAILABLE") || reason.includes("DISABLED")) return "Evolution is unavailable right now.";
    if (reason.includes("ARENA") || reason.includes("DUEL")) return "Finish your Arena activity before evolving.";
    if (reason.includes("ACTIVE") || reason.includes("TACTICAL") || reason.includes("SCOUT")) return "Finish the linked operation before evolving.";
    if (reason.includes("LEVEL")) return "Your companion has not reached the required level.";
    if (reason.includes("MATERIAL") || reason.includes("RESOURCES")) return "You still need some materials.";
    return "Evolution is not ready.";
  }

  function renderFormPair(before, after, confirmed = false) {
    return `<div class="den-compare${confirmed ? " den-confirmed-forms" : ""}" role="group" aria-label="${confirmed ? "Confirmed companion forms" : "Evolution preview"}">
      <figure>${petArt(before)}<figcaption><span>${confirmed ? "Before evolution" : "Current"}</span><strong>${escapeHtml(before.name)}</strong></figcaption></figure>
      <figure>${petArt(after)}<figcaption><span>${confirmed ? "Confirmed form" : "After evolution"}</span><strong>${escapeHtml(after.name)}</strong></figcaption></figure>
    </div>`;
  }

  function renderEvolution(pet) {
    const evo = pet?.evolution;
    if (!evo?.target?.name) return "";
    const costs = (Array.isArray(evo.costs) ? evo.costs : []).filter(x => Number.isFinite(x.amount) && x.amount > 0);
    const delta = deltaRows(evo.stats);
    const confirmable = evo.ready === true && typeof evo.quote === "string" && !!evo.quote;
    const pending = _pendingEvolution?.petId === pet.id;
    return `<section class="den-sheet" aria-labelledby="den-evolution-title">
      <div class="den-kicker">FORM EVOLUTION</div><h2 id="den-evolution-title" tabindex="-1">Compare forms</h2>
      ${renderFormPair(pet, evo.target)}
      ${Number.isFinite(evo.requiredLevel) ? `<p class="den-copy">Required level: <strong>${evo.requiredLevel}</strong> <span>(current: ${Number(pet.level || 1)})</span></p>` : ""}
      ${costs.length ? `<ul class="den-ledger" aria-label="Evolution costs">${costs.map(v =>
        `<li><span>${escapeHtml(v.label || v.key)}${v.available < v.amount ? ' <span class="den-loss">needed</span>' : ''}</span><b>${v.amount} <small>/ ${escapeHtml(v.available)} owned</small></b></li>`).join("")}</ul>` : ""}
      ${delta ? `<ul class="den-ledger" aria-label="Stat changes">${delta}</ul>` : ""}
      ${passiveChange(evo.passive)}
      ${evo.xpReset === true ? `<p class="den-warning">Current XP (${Number(pet.xp || 0)}) resets to 0. Your level is retained.</p>` : ""}
      <p class="den-copy">This changes your companion’s form, not its Pack Mastery Signature Evolution.</p>
      ${!confirmable && !pending ? `<p class="den-note">${escapeHtml(evolutionStatus(evo))}</p>` : ""}
      <div class="den-actions">
        <button class="petBtn" type="button" data-evolution-back>Back</button>
        ${confirmable || pending ? `<button class="petBtn den-primary" type="button" data-evolution-confirm>${pending ? "Check evolution status" : "Confirm evolution"}</button>` : ""}
      </div>
    </section>`;
  }

  function renderReceipt(pet, receipt) {
    const delta = deltaRows(receipt.stats);
    return `<section class="den-sheet den-confirmed" role="status">
      <div class="den-kicker">EVOLUTION CONFIRMED</div>
      <h2 tabindex="-1">${escapeHtml(receipt.fromName || "Previous form")} → ${escapeHtml(receipt.toName || pet.name)}</h2>
      ${receipt.previousPortrait ? renderFormPair(receipt.previousPortrait, pet, true) : ""}
      ${delta ? `<ul class="den-ledger" aria-label="Confirmed stat changes">${delta}</ul>` : ""}
      ${passiveChange(receipt.passive)}
      <button class="petBtn" type="button" data-evolution-complete>Continue</button>
    </section>`;
  }

  function render(state) {
    const list = document.getElementById("mypetsList");
    if (!list) return;
    _roster = state;
    ++_renderVersion;
    destroySprite();

    const activeId = state?.activePetId || null;
    const items = toArray(state);
    items.sort((a, b) => Number(b.id === activeId || b.is_active === true) - Number(a.id === activeId || a.is_active === true) ||
      Number(b.level || 1) - Number(a.level || 1));

    if (!items.length) {
      list.innerHTML = `<section class="den-empty"><div class="den-kicker">THE PACK</div><h2>Your den is quiet</h2>
        <p>Adopt a companion to bring into your pack.</p>
        <button class="petBtn den-primary" type="button" data-den-adopt>Open Adoption Center</button></section>`;
      return;
    }

    const pet = items.find(item => item.id === _selectedId) || items.find(item => item.id === activeId) || items[0];
    _selectedId = pet.id;
    const id = escapeHtml(pet.id);
    const isActive = !!pet.is_active || pet.id === activeId;
    const pending = getPendingPoints(pet);
    const stats = getEffectiveStats(pet);
    const xp = Math.max(0, Number(pet.xp) || 0);
    const needed = Number(pet.xp_needed);
    const statHtml = PET_STAT_ORDER.map(([key, label]) => `
      <div class="petStat"><div class="petStatText"><span class="petStatLabel">${label}</span><span class="petStatValue">${stats[key]}</span></div>
      ${pending > 0 ? `<button class="petStatAdd" type="button" data-stat-add="${id}" data-stat-key="${key}" aria-label="Add ${label}">+</button>` : ""}</div>`).join("");
    const echoActive = window.PhantomEcho?.equippedFor?.(String(pet.id)) || null;
    const echoReady = window.PhantomEcho?.isAvailable?.() === true;
    const evo = pet.evolution;
    const archetype = String(pet.arena_label || pet.arena_type || "").trim();
    const archKey = String(pet.arena_type || "").toLowerCase();
    const archEmblem = ["feral","trickster","mystic"].includes(archKey)
      ? `<img class="den-emblem" src="/images/pet_arena/v1/archetypes/${archKey}.webp" alt="">` : "";
    const receipt = _receipt?.petId === pet.id ? _receipt : null;
    const reveal = receipt && _revealNext;
    _revealNext = false;
    const debug = _dbg ? `<div class="petDebug">${escapeHtml(`petKey=${pet.pet_key || pet.type || ""} | petName=${pet.name || ""} | resolvedPetKey=${pet.resolvedPetKey || pet.pet_key || pet.type || ""} | hasSpriteMeta=${!!(pet.spriteSheetUrl && pet.sprite)} | spriteUrl=${pet.spriteSheetUrl ? "yes" : "no"} | PetSprite=${window.PetSprite ? "yes" : "no"}`)}</div>` : "";
    const careAvailable = ["feed","pet"].some(action => cooldown(state, action) !== null);
    const primary = !_review && !receipt ? primaryAction(pet,state,id) : "";
    const arenaIsPrimary = primary.includes("data-pets-arena");
    const passives = (Array.isArray(pet.arenaPassives) ? pet.arenaPassives : []).filter(v => v?.name && Number.isFinite(v.level) && v.level > 0);
    list.innerHTML = `
      <section class="den-hero petRow${isActive ? " active" : ""}${reveal ? " den-reveal" : ""}" aria-labelledby="den-current-pet">
        <div class="den-stage">${petArt(pet)}<span class="den-status">${isActive ? "✓ Equipped" : "Owned · Preview"}</span></div>
        <div class="den-identity"><div class="den-kicker">${escapeHtml(formLabel(pet))}${archetype ? " · " + escapeHtml(archetype) : ""}</div>
          <div class="den-title">${archEmblem}<h2 class="petName" id="den-current-pet" tabindex="-1">${escapeHtml(pet.name || "Companion")}</h2><span>Lv ${Number(pet.level || 1)}</span></div>
        </div>
      </section>
      ${receipt ? renderReceipt(pet,receipt) : `<div class="den-progress">
        ${Number.isFinite(needed) && needed > 0 ? `<div class="den-progress-label"><span>Care &amp; training XP</span><b>${xp} / ${needed}</b></div><progress aria-label="Care and training XP" max="${needed}" value="${Math.min(needed,xp)}"></progress>` : ""}
        ${evo?.target?.name ? `<div class="den-milestone"><span class="den-kicker">Next form</span><p class="den-copy"><strong>${escapeHtml(evo.target.name)}</strong>${Number.isFinite(evo.requiredLevel) ? " · Lv " + evo.requiredLevel : ""}${evo.ready ? " · Ready" : ""}</p></div>` : ""}
        ${primary}
      </div>`}
      <p class="den-note den-inline-status" role="status" ${_status ? "" : "hidden"}>${escapeHtml(_status)}</p>
      ${_review ? renderEvolution(pet) : ""}
      <section class="den-roster" aria-labelledby="den-collection-title">
        <div class="den-section-title"><h3 id="den-collection-title">Your companions</h3><span>${items.length} owned</span></div>
        <div class="den-collection">${items.map(item => {
          const active = item.id === activeId || item.is_active === true;
          const echo = window.PhantomEcho?.equippedFor?.(String(item.id));
          const roleKey = String(item.arena_type || "").toLowerCase();
          const title = item.id === pet.id ? " · Selected" : "";
          return `<button class="petRow ${active ? "active" : ""}" type="button" data-row="${escapeHtml(item.id)}" aria-pressed="${item.id === pet.id}" aria-label="${escapeHtml(item.name || "Companion")}${active ? " · Equipped" : ""}${title}">
            <span class="petArt ${echo ? "pe-equipped" : ""}">${petArt(item,"",true)}${["feral","trickster","mystic"].includes(roleKey) ? `<img class="den-roster-emblem" src="/images/pet_arena/v1/archetypes/${roleKey}.webp" alt="${escapeHtml(item.arena_label || roleKey)}" loading="lazy" decoding="async">` : ""}</span><span class="den-collection-text"><strong>${escapeHtml(item.name || "Companion")}</strong><span>Lv ${Number(item.level || 1)}${active ? " · Equipped" : ""}</span></span>
          </button>`;
        }).join("")}</div>
        <button class="petBtn den-adopt" type="button" data-den-adopt>Discover companions · Adoption Center</button>
      </section>
      <section class="den-training" aria-labelledby="den-training-title">
        <div class="den-section-title"><h3 id="den-training-title">Training &amp; combat</h3>${pending > 0 ? `<span class="den-points">${formatPendingLabel(pending)}</span>` : ""}</div>
        ${archetype ? `<p class="den-note den-role-line">${archEmblem}<span><b>${escapeHtml(archetype)}</b> · Arena archetype${pet.arena_desc ? "<br>" + escapeHtml(pet.arena_desc) : ""}</span></p>` : ""}
        ${isActive && typeof window.HomeNav?.openTacticalOps === "function" ? '<div class="den-tactical"><div><strong>Tactical loadout</strong><small>Squad Defense preview · manage your build in Squad.</small></div><div class="den-actions den-tactical-actions"><button class="petBtn" type="button" data-den-inspect>Inspect skills</button><button class="petBtn" type="button" data-den-tactical>Open War Table</button></div><div class="den-kit" role="status" hidden></div></div>' : ""}
        ${passives.length ? `<p class="den-kicker den-passive-label">Learned Arena abilities</p><ul class="den-passives" aria-label="Earned Arena passives">${passives.map(v =>
          `<li>${escapeHtml(v.name)} <b>Lv ${v.level}</b></li>`).join("")}</ul>` : ""}
        <details class="den-stats-details"${pending > 0 ? " open" : ""}>
          <summary>Companion stats${pending ? " · " + formatPendingLabel(pending) : ""}</summary>
          <div class="petStats">${statHtml}</div>
        </details>
        ${isActive && careAvailable ? '<div class="den-actions">' +
          [["feed", "Feed"], ["pet", "Pet companion"]].filter(([action]) => cooldown(state,action) !== null && !(action === "feed" && primary.includes('data-pet-care="feed"'))).map(([action, label]) =>
            `<button class="petBtn" type="button" data-pet-care="${action}" data-care-label="${label}">${label}</button>`).join("") + '</div>' : ""}
        <div class="den-actions">
          <button type="button" class="petBtn" data-arena-passives="${id}">Arena passives</button>
          ${arenaIsPrimary ? "" : '<button class="petBtn" type="button" data-pets-arena>Pet Arena</button>'}
          ${echoReady ? `<button type="button" class="petBtn petEchoBtn" data-echo="${id}">${echoActive ? "Ghost Relay equipped" : "View Echo"}</button>` : ""}
        </div>
        <details class="den-guidance"><summary>Growth milestones</summary>
          ${pet.type === "husky" && evo?.target?.type === "husky_alpha" && evo.blockedReason === "LEVEL_REQUIRED" ? '<p>Earn companion XP in the Arena. Use Feed or Pet to apply XP earned in Shadow Spar toward care levels.</p>' : ""}
          <p data-den-beast-milestone>${escapeHtml(beastTagMilestoneText())}</p>
          <p>Ranked Arena uses its own XP threshold. Arena passives do not transfer to Tactical Ops.</p>
          <p>Signature Evolution is a separate Pack Mastery upgrade.</p>
        </details>
        ${debug}
      </section>`;
    wirePetArt(list, _review ? null : { ...pet, is_active: isActive });
    refreshCareButtons();
    if (_busy) disableListButtons(list, true);
  }

  function refreshCareButtons() {
    qa("#mypetsList [data-pet-care]").forEach(btn => {
      const seconds = cooldown(_roster,btn.dataset.petCare);
      btn.disabled = _busy || seconds === null || seconds > 0;
      if (btn.dataset.careLabel) btn.textContent = btn.dataset.careLabel + (seconds > 0 ? ` · ${seconds}s` : "");
      else btn.textContent = seconds > 0 ? `Feed in ${seconds}s` : "Feed companion";
    });
  }

  function navigateList(btn) {
    if (_busy) return;
    const list = q("#mypetsList");
    const reviewPet = _roster?.pets?.[_selectedId];
    if (btn.hasAttribute("data-den-adopt")) { void openAdoption(); return; }
    if (btn.hasAttribute("data-pets-arena")) { void openArena(); return; }
    if (btn.hasAttribute("data-den-tactical")) { void openTactical(); return; }
    if (btn.hasAttribute("data-den-inspect")) { void inspectTacticalKit(btn); return; }
    if (btn.hasAttribute("data-pets-retry")) { void open(); return; }
    if (!reviewPet || !list?.contains(btn)) return;
    const attr = name => btn.getAttribute(name);
    if (attr("data-row") && attr("data-row") !== _selectedId) {
      _selectedId = attr("data-row");
      _review = false;
      _status = "";
      render(_roster);
      q("#mypetsModal .panel").scrollTop = 0;
      q("#den-current-pet")?.focus({ preventScroll: true });
    } else if (attr("data-set")) void setActive(attr("data-set"));
    else if (attr("data-stat-add")) void spendStatPoint(attr("data-stat-add"), attr("data-stat-key"));
    else if (attr("data-arena-passives")) void openArena(attr("data-arena-passives"));
    else if (attr("data-echo")) window.PhantomEcho?.openPet?.(attr("data-echo"), () => {
      if (q("#mypetsModal")?.style.display === "block" && _roster) render(_roster);
    });
    else if (attr("data-pet-care")) void care(attr("data-pet-care"),reviewPet.id);
    else if (btn.hasAttribute("data-den-stat-focus")) {
      const details = q(".den-stats-details",list); if (details) details.open = true;
      q("[data-stat-add]", list)?.focus();
    }
    else if (btn.hasAttribute("data-evolution-review")) {
      _review = true;
      _status = "";
      render(_roster);
      q("#den-evolution-title", list)?.focus();
    } else if (btn.hasAttribute("data-evolution-back") || btn.hasAttribute("data-evolution-complete")) {
      _review = false;
      _receipt = null;
      _status = "";
      render(_roster);
      q("#mypetsModal .panel").scrollTop = 0;
      q("#den-current-pet")?.focus({ preventScroll: true });
    } else if (btn.hasAttribute("data-evolution-confirm")) void evolve(reviewPet);
  }

  async function inspectTacticalKit(button) {
    const selected = _roster?.pets?.[_selectedId];
    if (!selected || !(selected.is_active || selected.id === _roster.activePetId)) return;
    const view = _view, version = _renderVersion, id = selected.id;
    const slot = q(".den-kit", q("#mypetsList") || document);
    if (!slot || button.disabled) return;
    button.disabled = true;
    slot.hidden = false;
    slot.textContent = "Checking confirmed loadout…";
    const current = () => _view === view && _renderVersion === version && _selectedId === id && slot.isConnected;
    try {
      if (typeof window.TacticalOps?.inspectEquippedCompanion !== "function")
        await window.ensureTacticalOpsLoaded?.(getApiPost(), _tg, _dbg);
      if (!current()) return;
      if (typeof window.TacticalOps?.inspectEquippedCompanion !== "function") throw Error("unavailable");
      const kit = await window.TacticalOps.inspectEquippedCompanion(id);
      if (!current()) return;
      if (kit?.petId !== id || !["feral","mystic","trickster"].includes(kit.role) || !Array.isArray(kit.skills) || !kit.skills.length)
        throw Error("unconfirmed");
      const icon = value => typeof value === "string" && /^\/images\/tactical_ops\/actions\/[a-zA-Z0-9_.-]+\.(?:png|svg|webp)$/.test(value)
        ? `<img src="${escapeHtml(value)}" alt="" decoding="async">` : "";
      const role = kit.role[0].toUpperCase() + kit.role.slice(1);
      slot.innerHTML = `<strong>${escapeHtml(role)} · Squad Defense</strong><ul>${kit.skills.map(skill =>
        `<li>${icon(skill.icon)}<span><small>${escapeHtml(skill.slot)}</small><b>${escapeHtml(skill.name)}</b></span></li>`).join("")}</ul>`;
    } catch (_) {
      if (current()) slot.textContent = "Loadout unavailable here. Review it in War Table when your current operation is finished.";
    } finally { if (current()) button.disabled = false; }
  }

  async function openTactical() {
    const view = _view;
    const go = window.HomeNav?.openTacticalOps;
    if (typeof go !== "function") return;
    let closedForTransit = false;
    try {
      const opened = await go({ beforeOpen: () => {
        if (view !== _view || _busy) return false;
        closedForTransit = true;
        close();
        return true;
      }});
      if (!opened && closedForTransit && q("#mypetsModal")?.style.display !== "block") await open();
      if (!opened && q("#mypetsModal")?.style.display === "block") showStatus("War Table could not be opened.");
    } catch (_) {
      if (closedForTransit && q("#mypetsModal")?.style.display !== "block") await open();
      if (view === _view || closedForTransit) showStatus("War Table could not be opened.");
    }
  }

  async function openAdoption() {
    const view = _view;
    try {
      await window.ensureAdoptLoaded?.(getApiPost(), _tg, _dbg);
      if (view !== _view) return;
      if (typeof window.Adopt?.open !== "function") throw new Error("Adoption unavailable");
      close();
      await window.Adopt.open({ onReturn: petId => open({petId}) });
    } catch (_) {
      if (q("#mypetsModal")?.style.display !== "block") await open();
      showStatus("Adoption Center could not be opened.");
    }
  }
  function showStatus(message) {
    _status = message;
    const node = q(".den-inline-status", q("#mypetsList") || document);
    if (node) { node.hidden = !message; node.textContent = message; }
  }
  function setBusy(busy) {
    _busy = busy;
    const list = q("#mypetsList");
    if (busy) list?.setAttribute("aria-busy", "true");
    else list?.removeAttribute("aria-busy");
    disableListButtons(list,busy);
    refreshCareButtons();
  }
  async function care(action, petId) {
    const post = getApiPost();
    if (_busy || !["feed","pet"].includes(action) || cooldown(_roster,action) !== 0 ||
        _roster?.activePetId !== petId || typeof post !== "function") return;
    const view = _view;
    setBusy(true);
    showStatus("");
    try {
      const res = await post(`/webapp/pet/${action}`, { petId, run_id: runId("mypets_care") });
      if (view !== _view) return;
      if (res?.pets) render(res.pets);
      if (res?.ok === true) refreshExternalViews();
      showStatus(res?.message || (res?.ok === true ? "Companion updated." : "This action isn’t available yet."));
    } catch (err) {
      if (view !== _view) return;
      const stale = String(err?.data?.reason || "").toUpperCase() === "STALE_ACTIVE_PET";
      const updated = err?.data?.pets || (stale ? await loadState() : null);
      if (view !== _view) return;
      if (updated) render(updated);
      showStatus(stale ? "Your equipped companion changed. Review your pack and try again." :
        err?.data?.message || "Could not confirm the action. Close and reopen the den to refresh.");
    } finally {
      setBusy(false);
    }
  }

  function evolutionError(reason) {
    const key = String(reason || "").toUpperCase();
    if (key.includes("QUOTE") || key.includes("STALE") || key.includes("CHANGED")) return "Your companion’s details changed. Review the updated requirements and confirm again.";
    if (key.includes("CONFLICT")) return "This request no longer matches your selected companion. Review the current form.";
    if (key.includes("DEV_FRESH")) return "Evolution spending is not available in Dev Fresh.";
    if (key.includes("SAVE") || key.includes("PERSIST")) return "Evolution could not be saved. No transformation was confirmed.";
    if (key.includes("OWN") || key.includes("NOT_FOUND") || key.includes("NO_PET")) return "That form is no longer in your companions.";
    return evolutionStatus({ blockedReason: key });
  }

  async function evolve(pet) {
    const post = getApiPost();
    if (_busy || !_review || typeof post !== "function") return;
    const evo = pet.evolution;
    const pending = _pendingEvolution?.petId === pet.id ? _pendingEvolution : null;
    if (!pending && (evo?.ready !== true || typeof evo.quote !== "string" || !evo.quote)) return;
    const request = pending || { petId: pet.id, quote: evo.quote, run_id: runId("mypets_evolve") };
    _pendingEvolution = request;
    const view = _view;
    setBusy(true);
    showStatus("Confirming evolution…");
    try {
      let res, deadline;
      try {
        res = await Promise.race([
          Promise.resolve().then(() => post("/webapp/pets/evolve", request)),
          new Promise(resolve => { deadline = setTimeout(() => resolve(null), 12000); })
        ]);
      } catch (err) {
        res = err?.data?.ok === false ? err.data : null;
      } finally {
        clearTimeout(deadline);
      }
      if (!res || String(res.reason || "").toUpperCase() === "RECOVERY_REQUIRED" || (res.ok !== true && res.ok !== false)) {
        if (view === _view && _roster) {
          _status = "The result is not confirmed yet. Check evolution status to safely retry.";
          render(_roster);
        }
        return; // Retain the same request ID and quote for transport failures.
      }
      _pendingEvolution = null;
      if (res.ok === true) refreshExternalViews();
      if (view !== _view) return;
      if (res.ok === true && res.pets?.pets) {
        const receipt = res.evolutionReceipt;
        _selectedId = receipt?.petId || res.pets.activePetId || pet.id;
        _review = false;
        // Only a new server receipt for a pet currently in the roster can celebrate.
        if (res.replayed === false && receipt?.petId && res.pets.pets[receipt.petId] && !_celebrated.has(request.run_id)) {
          _celebrated.add(request.run_id);
          _receipt = { ...receipt, previousPortrait: {
            type: pet.type, icon: pet.icon, img: pet.img, name: receipt.fromName || pet.name
          }};
          _revealNext = true;
          window.dispatchEvent(new CustomEvent("ah:companion-evolution-confirmed", { detail: { petId: receipt.petId } }));
        }
        _status = res.replayed === true ? "Evolution was already confirmed. Your den is up to date." : "";
        render(res.pets);
        if (_receipt) {
          q("#mypetsModal .panel").scrollTop = 0;
          q(".den-confirmed h2")?.focus({ preventScroll: true });
        }
        if (_receipt) {
          try { _tg?.HapticFeedback?.notificationOccurred?.("success"); } catch (_) {}
        }
      } else {
        const status = res.ok === false ? evolutionError(res.reason) : "Your companion’s updated form could not be shown. The den is refreshing.";
        const refreshed = res.pets?.pets ? res.pets : await loadState();
        if (view !== _view) return;
        _status = status;
        if (refreshed) {
          if (!refreshed.pets?.[pet.id]?.evolution?.target?.name) _review = false;
          render(refreshed);
        } else if (q(".den-inline-status")) showStatus(status);
      }
    } finally {
      setBusy(false);
    }
  }

  async function setActive(petId) {
    const post = getApiPost();
    if (_busy || typeof post !== "function") return;

    const view = _view;
    setBusy(true);

    const res = await Promise.resolve().then(
      () => post("/webapp/pets/set", { petId, run_id: runId("mypets_set") })
    ).catch(() => null);
    setBusy(false);
    if (view !== _view) return;
    if (!res || !res.ok) {
      toast("Failed to set active pet.");
      return;
    }

    refreshExternalViews();
    toast("Active pet updated.");

    const state = res.pets || await loadState();
    if (state && view === _view) { window.FtueGrowthP3?.observePets?.(state); render(state); }
  }

  async function spendStatPoint(petId, statKey) {
    const post = getApiPost();
    if (_busy || typeof post !== "function") return;

    const view = _view;
    setBusy(true);

    const res = await Promise.resolve().then(() => post("/webapp/pet/stat", {
      petId,
      statKey,
      run_id: runId("mypets_stat")
    })).catch(error => error?.data || null);
    setBusy(false);
    if (view !== _view) return;

    if (!res || !res.ok) {
      const reason = String(res?.reason || "").toUpperCase();
      if (reason === "NO_PENDING_POINTS") toast("No pending pet stat points.");
      else if (reason === "BAD_STAT") toast("Invalid pet stat.");
      else if (reason === "NO_PET") toast("Pet not found.");
      else toast("Failed to spend pet stat point.");
      return;
    }

    refreshExternalViews();
    if (res.replayed !== true) toast(`${String(statKey || "").toUpperCase()} +1`);

    const state = res.pets || await loadState();
    if (state && view === _view) { window.FtueGrowthP3?.observePets?.(state); render(state); }
  }

  function open(options = {}) {
    ensureStyles();
    const modal = ensureModal();
    if (modal.style.display !== "block") {
      _returnFocus = document.activeElement;
      modal.style.display = "block";
      _selectedId = typeof options?.petId === "string" ? options.petId : null;
      showBack();
      _careTick = setInterval(refreshCareButtons, 1000);
      q("[data-close]", modal)?.focus({ preventScroll:true });
    }
    if (_opening) return _opening;
    const view = ++_view;
    const post = getApiPost();
    if (typeof post === "function") window.PhantomEcho?.init?.({ apiPost: post });
    // Cosmetic Echo data must never hold the confirmed companion roster open.
    _beastTagOwned = null;
    if (typeof post === "function") void Promise.resolve().then(
      () => post("/webapp/player/title/state", {})
    ).then(state => {
      if (_view !== view || state?.ok !== true) return;
      _beastTagOwned = Array.isArray(state.ownedTags)
        ? (state.ownedTags.find(tag => tag?.key === "beast")?.owned ?? null)
        : null;
      const line = q("[data-den-beast-milestone]");
      if (line) line.textContent = beastTagMilestoneText();
    }).catch(() => {});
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
    _review = false;
    _receipt = null;
    _revealNext = false;
    _status = "";
    _roster = null;
    clearInterval(_careTick);
    _careTick = null;
    destroySprite();
    const el = document.getElementById("mypetsModal");
    if (el) { el.style.display = "none"; q(".panel", el).scrollTop = 0; }
    window.PhantomEcho?.close?.();
    hideBack();
    if (_returnFocus?.isConnected) _returnFocus.focus?.({ preventScroll:true });
    _returnFocus = null;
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
