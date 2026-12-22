/* Recovery Wheel RC3 — frontend presentation candidate. */
(function (global) {
  "use strict";
  const BUILDING_ID = "abandoned_wallets_vault";
  const MODAL_ID = "recoveryTerminalBack";
  const STYLE_ID = "recoveryWheelStyles";
  const SPIN_MS = 2540;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const GHOST_IMAGE = "images/slots/ghost_ledger_alpha_teaser.png";
  const S = { apiPost:null,tg:null,spinning:false,redeeming:false,lastState:null,segments:[],rotationDeg:0 };
  function el(id) { return document.getElementById(id); }
  function numberOr(value, fallback) { const n=Number(value); if(Number.isFinite(n))return n; const f=Number(fallback);return Number.isFinite(f)?f:0; }
  function clamp(value,min,max){return Math.max(min,Math.min(max,value));}
  function makeRunId(prefix, key) {
    if (typeof global.AH_makeRunId === "function") return global.AH_makeRunId(prefix, key);
    const uid = String(global.Telegram?.WebApp?.initDataUnsafe?.user?.id || "0");
    return `${prefix}:${uid}:${String(key || "").slice(0, 48)}:${Date.now()}:${Math.random().toString(16).slice(2, 10)}`;
  }
  function ensureStyles() {
    if(el(STYLE_ID))return;const style=document.createElement('style');style.id=STYLE_ID;
    style.textContent=`
#${MODAL_ID}{position:fixed;inset:0;z-index:999990;display:none;align-items:flex-end;justify-content:center;background:rgba(2,5,9,.78);backdrop-filter:blur(9px);font-family:Inter,system-ui,-apple-system,sans-serif;color:#edf6f8}
.rw-shell{position:relative;width:min(100%,520px);max-height:96dvh;overflow:auto;border:1px solid rgba(128,193,205,.22);border-bottom:0;border-radius:26px 26px 0 0;background:radial-gradient(circle at 50% 8%,rgba(47,106,119,.20),transparent 34%),linear-gradient(180deg,#10191f,#080d12 72%);box-shadow:0 -24px 80px rgba(0,0,0,.48);padding:18px 16px calc(18px + env(safe-area-inset-bottom))}
.rw-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:12px}.rw-eyebrow{font-size:10px;letter-spacing:.24em;color:#75b8c3;font-weight:900}.rw-title{font-size:24px;letter-spacing:.07em;font-weight:950;margin-top:3px}.rw-sub{font-size:12px;color:#91a2a8;margin-top:4px;line-height:1.35}.rw-close{width:38px;height:38px;border:1px solid rgba(255,255,255,.12);border-radius:13px;background:#121d23;color:#dfecef;font-size:22px;cursor:pointer}
.rw-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0}.rw-stat{min-width:0;border:1px solid rgba(126,186,197,.15);border-radius:13px;background:rgba(255,255,255,.035);padding:9px 10px}.rw-stat-label{font-size:9px;letter-spacing:.11em;color:#769099;font-weight:850}.rw-stat-value{margin-top:3px;font-size:15px;font-weight:900;white-space:nowrap}
.rw-wheel-stage{position:relative;width:min(86vw,360px);aspect-ratio:1;margin:2px auto 12px;filter:drop-shadow(0 18px 28px rgba(0,0,0,.42))}.rw-pointer{position:absolute;z-index:4;left:50%;top:-3px;transform:translateX(-50%);width:0;height:0;border-left:14px solid transparent;border-right:14px solid transparent;border-top:27px solid #d9f6f3;filter:drop-shadow(0 3px 5px rgba(0,0,0,.7))}.rw-wheel-ring{position:absolute;inset:8px;border-radius:50%;border:1px solid rgba(178,232,234,.34);background:#081015;box-shadow:inset 0 0 0 7px rgba(4,8,11,.9),inset 0 0 36px rgba(90,185,190,.14)}.rw-rotor{width:100%;height:100%;transform-origin:50% 50%;will-change:transform}.rw-segment{stroke:rgba(2,7,10,.72);stroke-width:1.2}.rw-segment.is-ineligible{opacity:.18}.rw-segment-label{fill:#eefafa;font-size:5.4px;font-weight:900;letter-spacing:.018em;text-anchor:middle;dominant-baseline:middle;pointer-events:none;paint-order:stroke;stroke:rgba(3,9,12,.72);stroke-width:.75px;stroke-linejoin:round}.rw-segment-label.is-compact{font-size:4.55px;letter-spacing:.01em}.rw-hub{position:absolute;z-index:3;inset:50% auto auto 50%;transform:translate(-50%,-50%);width:31%;aspect-ratio:1;border-radius:50%;display:flex;align-items:center;justify-content:center;text-align:center;border:1px solid rgba(168,225,227,.32);background:radial-gradient(circle at 45% 35%,#263b42,#0b1318 70%);box-shadow:0 0 0 7px rgba(4,10,13,.85),0 0 30px rgba(71,178,181,.18);font-size:10px;line-height:1.18;letter-spacing:.12em;font-weight:950;color:#d9f4f2}
.rw-result{min-height:66px;border:1px solid rgba(121,192,199,.18);border-radius:15px;background:rgba(2,8,11,.46);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:10px;text-align:center}.rw-result.is-rare{border-color:rgba(99,186,227,.42)}.rw-result.is-special{border-color:rgba(156,116,232,.44)}.rw-result.is-legendary{border-color:rgba(223,181,83,.52);box-shadow:inset 0 0 24px rgba(213,158,49,.08)}.rw-result-title{font-size:10px;letter-spacing:.18em;font-weight:950;color:#82b7be}.rw-result-value{margin-top:4px;font-size:19px;letter-spacing:.055em;font-weight:950}.rw-status{min-height:18px;text-align:center;font-size:11px;color:#82959c;margin:7px 0}
.rw-spin{width:100%;min-height:52px;border:1px solid rgba(155,225,218,.35);border-radius:15px;background:linear-gradient(180deg,#29525a,#18363d);color:#f3ffff;font-size:15px;letter-spacing:.13em;font-weight:950;cursor:pointer;box-shadow:0 11px 24px rgba(0,0,0,.24)}.rw-spin:disabled{opacity:.46;cursor:not-allowed}.rw-spin.is-busy{animation:rw-pulse 1s ease-in-out infinite}
.rw-ledger{display:grid;grid-template-columns:78px 1fr;gap:12px;align-items:center;margin-top:12px;padding:11px;border:1px solid rgba(117,167,177,.15);border-radius:16px;background:rgba(255,255,255,.028)}.rw-ghost{width:78px;height:78px;object-fit:cover;border-radius:12px;filter:saturate(.78) contrast(1.06)}.rw-ledger-name{font-size:13px;font-weight:900}.rw-ledger-meta{margin-top:3px;font-size:11px;color:#8fa0a7}.rw-progress{height:6px;margin-top:8px;overflow:hidden;border-radius:999px;background:#18252b}.rw-progress>i{display:block;height:100%;width:0;background:linear-gradient(90deg,#4b8e9b,#a9e5df);transition:width .25s ease}.rw-redeem{display:none;width:100%;margin-top:9px;padding:10px;border:1px solid rgba(182,230,222,.30);border-radius:11px;background:#172d33;color:#eafffb;font-size:10px;letter-spacing:.08em;font-weight:900;cursor:pointer}.rw-redeem:disabled{opacity:.45}
@keyframes rw-pulse{50%{filter:brightness(1.15)}}
@media(min-width:560px){#${MODAL_ID}{align-items:center}.rw-shell{border-bottom:1px solid rgba(128,193,205,.22);border-radius:26px;max-height:92vh}}
@media(max-width:370px){.rw-shell{padding-left:12px;padding-right:12px}.rw-title{font-size:21px}.rw-stat{padding:8px 7px}.rw-stat-value{font-size:13px}.rw-wheel-stage{width:min(82vw,320px)}}
@media(prefers-reduced-motion:reduce){.rw-rotor{transition-duration:.01ms!important}.rw-spin.is-busy{animation:none}}
`;
    style.textContent += "\n/* Recovery Wheel Visual Experience RC1 \u2014 only active after artwork decodes. */\n.rw-pool,.rw-reward-icon{display:none}\n#recoveryTerminalBack.rw-premium{background:rgba(2,6,10,.86);backdrop-filter:none}\n.rw-premium .rw-shell{box-sizing:border-box;width:min(100%,520px);max-height:96dvh;padding:14px 12px calc(16px + env(safe-area-inset-bottom));background:linear-gradient(180deg,rgba(4,11,18,.47),rgba(3,13,20,.36) 35%,rgba(4,10,16,.93) 80%),url('images/slots/recovery-v1/chamber.webp') center top/cover no-repeat,#07141c;border-color:#385969;scrollbar-width:thin}\n.rw-premium .rw-head{margin:0 3px 10px;gap:8px;text-shadow:0 2px 6px #02080c}\n.rw-premium .rw-eyebrow{color:#a7e8f1;font-size:10px;letter-spacing:.19em}\n.rw-premium .rw-title{font-size:clamp(21px,6vw,30px);font-weight:950;letter-spacing:.035em;color:#effcff;line-height:1.08}\n.rw-premium .rw-sub{color:#c0d4dd;font-size:11px}\n.rw-premium .rw-close{flex:0 0 44px;height:44px;background:#091923dc;border:1px solid #537a89}\n.rw-premium .rw-stats{gap:5px;margin:9px 0 4px}\n.rw-premium .rw-stat{box-sizing:border-box;min-height:55px;border:0;border-radius:0;background:url('images/slots/recovery-v1/stat_panel.webp') center/100% 100% no-repeat;padding:7px 7px 8px;text-align:center;display:flex;flex-direction:column;justify-content:center;gap:2px}\n.rw-premium .rw-stat-label{font-size:9px;color:#bfdae4;letter-spacing:.035em;line-height:1.3}\n.rw-premium .rw-stat-value{font-size:clamp(12px,3.7vw,17px);color:#f4feff;margin:0;line-height:1.3;overflow-wrap:anywhere;white-space:normal}\n.rw-premium .rw-wheel-stage{width:min(100%,400px);margin:0 auto 1px;filter:none;isolation:isolate}\n.rw-premium .rw-wheel-stage::after{content:'';position:absolute;inset:0;z-index:4;background:url('images/slots/recovery-v1/wheel_bezel.webp') center/100% 100% no-repeat;pointer-events:none}\n.rw-premium .rw-pointer{display:none}\n.rw-premium .rw-wheel-ring{inset:11.25%;border:0;border-radius:50%;background:none;box-shadow:none}\n.rw-premium .rw-rotor{border-radius:50%;background:url('images/slots/recovery-v1/segment_texture.webp') center/100% 100% no-repeat;overflow:visible;will-change:auto}\n.rw-premium .rw-segment{fill-opacity:.79;stroke:#7095a0;stroke-width:.65}\n.rw-premium .rw-segment.is-ineligible{opacity:.18}\n.rw-premium .rw-segment-label{font-size:6.6px;stroke:#061017;stroke-width:.9;letter-spacing:.01em}\n.rw-premium .rw-segment-label.is-compact{font-size:4.8px}\n.rw-premium .rw-reward-icon{display:block;pointer-events:none}\n.rw-premium .rw-hub{width:25%;background:url('images/slots/recovery-v1/wheel_hub.webp') center/100% 100% no-repeat;border:0;box-shadow:none;font-size:0;z-index:5;pointer-events:none}\n.rw-premium .rw-result{box-sizing:border-box;min-height:58px;background:linear-gradient(145deg,#101e29f2,#061117f7);border:1px solid #466876;border-radius:8px;box-shadow:inset 0 0 12px #18394466;padding:7px 10px}\n.rw-premium .rw-result-title{color:#9dd6df;font-size:10px;letter-spacing:.12em}\n.rw-premium .rw-result-value{font-size:clamp(15px,4.5vw,21px);letter-spacing:.025em;overflow-wrap:anywhere}\n.rw-premium .rw-result.is-rare{border-color:#6db5e4}.rw-premium .rw-result.is-special{border-color:#a98bed}.rw-premium .rw-result.is-legendary{border-color:#ddb568}\n.rw-premium .rw-status{color:#bbced6;font-size:11px;margin:5px 0;min-height:15px}\n.rw-premium .rw-spin{background:url('images/slots/recovery-v1/action_blank.webp') center/100% 100% no-repeat;border:0;border-radius:0;min-height:58px;height:clamp(58px,17vw,78px);font-size:18px;text-shadow:0 2px 5px #020e16;box-shadow:none;letter-spacing:.075em}\n.rw-premium .rw-spin:disabled{opacity:.58}.rw-premium .rw-spin.is-busy{animation:none}\n.rw-premium .rw-ledger{box-sizing:border-box;grid-template-columns:72px minmax(0,1fr);gap:10px;margin-top:8px;padding:9px;background:linear-gradient(135deg,#122b36f7,#071219f7);border:1px solid #466f7d;border-radius:8px;box-shadow:inset 0 0 0 2px #132f3b}\n.rw-premium .rw-ghost{width:72px;height:82px;object-fit:contain;filter:none;border-radius:4px;background:#07141a}\n.rw-premium .rw-ledger-name{font-size:14px;color:#f0fbff}.rw-premium .rw-ledger-meta{font-size:11px;color:#c1d3db}\n.rw-premium .rw-progress{background:#061016;border:1px solid #385767;height:8px;margin-top:6px}.rw-premium .rw-progress>i{background:linear-gradient(90deg,#2892a5,#a1f5f7);transition:width .2s ease}\n.rw-premium .rw-pool{display:block;margin:9px 0 0;background:#07131dec;border:1px solid #466876;border-radius:8px;padding:0 10px}\n.rw-premium .rw-pool summary{min-height:44px;display:flex;align-items:center;justify-content:space-between;cursor:pointer;font-size:12px;font-weight:800;letter-spacing:.08em;color:#c8eef4;list-style:none}\n.rw-premium .rw-pool summary::after{content:'+';font-size:20px}.rw-premium .rw-pool[open] summary::after{content:'\u2212'}\n.rw-premium .rw-pool-list{list-style:none;padding:0;margin:0 0 9px}.rw-premium .rw-pool-list li{display:flex;justify-content:space-between;gap:10px;border-top:1px solid #294653;padding:8px 0;font-size:12px;color:#e4f0f4}.rw-premium .rw-pool-list li span:last-child{flex-shrink:0;font-variant-numeric:tabular-nums;color:#afdfe5}.rw-premium .rw-pool-note{font-size:11px;color:#a5bac4;margin:0 0 8px}\n.rw-premium button:focus-visible,.rw-premium summary:focus-visible{outline:2px solid #a0f4ff;outline-offset:2px}\n@media(max-width:370px){.rw-premium .rw-shell{padding-left:9px;padding-right:9px}.rw-premium .rw-stat{padding-left:4px;padding-right:4px}.rw-premium .rw-stat-label{font-size:8px}.rw-premium .rw-ledger{grid-template-columns:62px minmax(0,1fr)}.rw-premium .rw-ghost{width:62px;height:74px}}\n@media(prefers-reduced-motion:reduce){.rw-premium .rw-progress>i{transition:none}.rw-premium .rw-spin.is-busy{animation:none}}\n";
    style.textContent += "\n/* RC2 \u2014 compact, optional game feel, no changes to reward rules */\n.rw-fx-controls{display:flex;justify-content:flex-end;gap:6px;margin:0 0 3px}\n.rw-fx-controls button{min-height:44px;padding:0 10px;border:1px solid #466876;border-radius:7px;background:#091923ed;color:#d6eff5;font-size:11px;cursor:pointer}\n.rw-fx-controls button[aria-pressed=true]{border-color:#86e0ef;color:#fff}.rw-fx-controls button:disabled{opacity:.8;cursor:default}\n.rw-wheel-note{font-size:10px;color:#b9d7df;text-align:center;margin:0 0 5px}.rw-wheel-note[hidden]{display:none}\n.rw-segment.rw-landed{stroke:#eefcff;stroke-width:1.6;fill-opacity:1}\n.rw-reveal-art{position:relative;width:116px;height:90px;isolation:isolate;margin:0 auto 3px;pointer-events:none}\n.rw-reveal-art[hidden],.rw-reveal-art img[hidden]{display:none}\n.rw-reveal-base,.rw-reveal-aura{position:absolute;inset:0;background-position:center;background-repeat:no-repeat;background-size:contain}\n.rw-reveal-base{background-image:url('images/slots/recovery-v1/reveal_pedestal.webp');inset:22% 0 -14%;z-index:1}\n.rw-reveal-aura{background-image:url('images/slots/recovery-v1/reveal_common.webp');inset:-14% -6% 0;opacity:.35}\n.rw-reveal-art[data-kind=rare] .rw-reveal-aura{background-image:url('images/slots/recovery-v1/reveal_rare.webp');opacity:.52}\n.rw-reveal-art[data-kind=jackpot] .rw-reveal-aura{background-image:url('images/slots/recovery-v1/reveal_jackpot.webp');opacity:.6}\n.rw-reveal-art img{position:absolute;width:57px;height:57px;object-fit:contain;top:5px;left:50%;transform:translateX(-50%);z-index:2}\n.rw-reveal-in{animation:rw-appear .32s ease-out both}\n@keyframes rw-appear{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}\n.rw-lite .rw-reveal-aura,.rw-lite .rw-reveal-base{display:none;background-image:none!important}.rw-lite .rw-reveal-art{height:61px;width:80px;animation:none}\n.rw-resolving .rw-result{border-color:#5d8793}\n@media(prefers-reduced-motion:reduce){.rw-reveal-in{animation:none}.rw-reveal-aura{display:none;background-image:none!important}.rw-reveal-base{display:none;background-image:none!important}.rw-reveal-art{height:61px;width:80px}.rw-spin.is-busy{animation:none}}\n/* Keep the primary action close to the result even on a small screen. */\n.rw-premium .rw-result:has(.rw-reveal-art:not([hidden])){display:grid;grid-template-columns:88px minmax(0,1fr);grid-template-rows:auto auto;gap:2px 8px;align-items:center;justify-items:center;text-align:center;min-height:82px}\n.rw-premium .rw-result:has(.rw-reveal-art:not([hidden])) .rw-reveal-art{grid-column:1;grid-row:1 / 3;width:88px;height:70px;margin:0}\n.rw-premium .rw-result:has(.rw-reveal-art:not([hidden])) .rw-result-title{grid-column:2;align-self:end}\n.rw-premium .rw-result:has(.rw-reveal-art:not([hidden])) .rw-result-value{grid-column:2;align-self:start;margin:0}\n\n.rw-tick-light{position:absolute;z-index:6;top:2%;left:50%;width:12%;height:12%;transform:translateX(-50%);border-radius:50%;background:radial-gradient(ellipse,#b4f5ff99,transparent 68%);opacity:0;pointer-events:none}\n.rw-lite .rw-tick-light{display:none}\n@media(prefers-reduced-motion:reduce){.rw-tick-light{display:none}}\n";
    style.textContent += "\n/* RC3 Rarity Identity \u2014 visual only, all sizes use actual weighted geometry. */\n.rw-rarity-legend,.rw-tier-arc,.rw-tier-wheel-icon{display:none}\n.rw-result-tier[hidden],.rw-rarity-legend[hidden],.rw-tier-img[hidden]{display:none!important}\n.rw-premium .rw-rarity-legend:not([hidden]){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;margin:0 0 7px}\n.rw-tier-chip{display:grid;grid-template-columns:23px minmax(0,1fr) auto;align-items:center;gap:3px;padding:3px 5px;min-height:30px;border:1px solid color-mix(in srgb,var(--tier) 35%,#12202b);background:#091722ed;border-radius:6px;color:var(--tier);font-size:10px;line-height:1.15}\n.rw-tier-img{width:23px;height:23px;object-fit:contain}.rw-tier-chip strong{font-size:10px;font-variant-numeric:tabular-nums;text-align:right;color:#f1f8ff}\n.rw-premium .rw-tier-arc,.rw-premium .rw-tier-wheel-icon{display:block;pointer-events:none}\n.rw-premium .rw-segment[data-tier=rare]{fill:#285b80;fill-opacity:.92}.rw-premium .rw-segment[data-tier=special]{fill:#65418b;fill-opacity:.94}.rw-premium .rw-segment[data-tier=ledger]{fill:#206756;fill-opacity:.94}.rw-premium .rw-segment[data-tier=legendary]{fill:#ad7729;fill-opacity:1}\n.rw-premium .rw-segment.rw-landed[data-tier=rare]{stroke:#a0eaff;stroke-width:1.9}.rw-premium .rw-segment.rw-landed[data-tier=special]{stroke:#d9b7ff;stroke-width:1.9}.rw-premium .rw-segment.rw-landed[data-tier=ledger]{stroke:#7bffda;stroke-width:1.9}.rw-premium .rw-segment.rw-landed[data-tier=legendary]{stroke:#ffe39a;stroke-width:2.1;fill:#ba842e}\n.rw-premium .rw-wheel-stage[data-win-tier=legendary]::after{filter:drop-shadow(0 0 8px #e9a83f9e)}\n.rw-premium .rw-wheel-stage[data-win-tier=special]::after{filter:drop-shadow(0 0 6px #ad71ff80)}\n.rw-premium .rw-wheel-stage[data-win-tier=rare]::after{filter:drop-shadow(0 0 5px #68d9ff77)}\n.rw-premium .rw-wheel-stage[data-win-tier=ledger]::after{filter:drop-shadow(0 0 5px #72f5cf77)}\n.rw-result-tier{display:block;font-size:10px;font-weight:900;letter-spacing:.14em;line-height:1.2;margin:1px 0 2px}\n.rw-premium .rw-result[data-win-tier]{--win:#8ee3ff;position:relative;isolation:isolate;border:1px solid var(--win);background:radial-gradient(ellipse at 22% 45%,color-mix(in srgb,var(--win) 17%,#07131d),#07131d 72%);box-shadow:inset 0 0 16px color-mix(in srgb,var(--win) 16%,transparent);min-height:104px}\n.rw-premium .rw-result[data-win-tier=special]{--win:#d1a0ff}.rw-premium .rw-result[data-win-tier=ledger]{--win:#72f5cf}.rw-premium .rw-result[data-win-tier=legendary]{--win:#ffda77;border:2px solid #e9b85d;box-shadow:0 0 14px #ffb83f42,inset 0 0 18px #f7b64a38}\n.rw-premium .rw-result[data-win-tier] .rw-result-value{color:var(--win);font-size:clamp(15px,4.7vw,21px);line-height:1.15;text-wrap:balance}\n.rw-premium .rw-result[data-win-tier]:has(.rw-reveal-art:not([hidden])){grid-template-columns:96px minmax(0,1fr);grid-template-rows:auto auto auto;gap:0 8px;padding:8px;align-content:center}\n.rw-premium .rw-result[data-win-tier]:has(.rw-reveal-art:not([hidden])) .rw-reveal-art{grid-row:1 / 4;grid-column:1;width:96px;height:86px}\n.rw-premium .rw-result[data-win-tier]:has(.rw-reveal-art:not([hidden])) .rw-result-tier{grid-column:2;grid-row:1}\n.rw-premium .rw-result[data-win-tier]:has(.rw-reveal-art:not([hidden])) .rw-result-title{grid-column:2;grid-row:2}\n.rw-premium .rw-result[data-win-tier]:has(.rw-reveal-art:not([hidden])) .rw-result-value{grid-column:2;grid-row:3;align-self:start}\n.rw-premium .rw-result[data-win-tier] .rw-reveal-art img{width:68px;height:68px;top:5px;filter:drop-shadow(0 0 7px color-mix(in srgb,var(--win) 55%,transparent))}\n.rw-premium .rw-reveal-art[data-identity=tier] .rw-reveal-base{display:none}\n.rw-premium .rw-reveal-art[data-kind=rare] .rw-reveal-aura{inset:-14% -10%;opacity:.76}\n.rw-premium .rw-reveal-art[data-kind=jackpot] .rw-reveal-aura{inset:-22% -20%;opacity:.87}\n.rw-premium .rw-reveal-art[data-kind=rare].rw-reveal-in .rw-reveal-aura{animation:rw-tier-reveal .65s ease-out both}\n.rw-premium .rw-reveal-art[data-kind=jackpot].rw-reveal-in .rw-reveal-aura{animation:rw-tier-reveal .95s ease-out both}\n@keyframes rw-tier-reveal{from{transform:scale(.65);opacity:0}to{transform:scale(1);opacity:.8}}\n.rw-premium .rw-fx-controls{margin:10px 0 0;justify-content:center}\n.rw-premium .rw-wheel-note{margin:0 0 4px}\n.rw-premium .rw-segment-label.is-compact{font-size:5.1px}\n.rw-lite .rw-wheel-stage[data-win-tier]::after{filter:none!important}.rw-lite .rw-result[data-win-tier] .rw-reveal-art img{filter:none}.rw-lite .rw-reveal-aura{animation:none!important}\n@media(prefers-reduced-motion:reduce){.rw-premium .rw-reveal-aura{animation:none!important}.rw-premium .rw-wheel-stage[data-win-tier]::after{filter:none!important}.rw-premium .rw-result[data-win-tier] .rw-reveal-art img{filter:none}}\n@media(max-width:350px){.rw-tier-chip{grid-template-columns:19px minmax(0,1fr) auto;padding:3px;gap:2px;font-size:9px}.rw-tier-img{width:19px;height:19px}.rw-tier-chip strong{font-size:9px}}\n";
    document.head.appendChild(style);
  }
  function ensureModal() {
    let back=el(MODAL_ID);if(back)return back;back=document.createElement('div');back.id=MODAL_ID;
    back.innerHTML=`<section class="rw-shell" role="dialog" aria-modal="true" aria-labelledby="rwTitle"><header class="rw-head"><div><div class="rw-eyebrow">ABANDONED WALLETS</div><div id="rwTitle" class="rw-title">RECOVERY WHEEL</div><div class="rw-sub">One signal. One real recovery. Server-authoritative.</div></div><button id="rwClose" class="rw-close" aria-label="Close">×</button></header>
<div class="rw-stats"><div class="rw-stat"><div class="rw-stat-label">BONES</div><div id="rwBones" class="rw-stat-value">—</div></div><div class="rw-stat"><div class="rw-stat-label">FREE SPINS</div><div id="rwFree" class="rw-stat-value">0</div></div><div class="rw-stat"><div class="rw-stat-label">SPIN COST</div><div id="rwCost" class="rw-stat-value">25</div></div></div>
<div class="rw-wheel-stage"><div class="rw-pointer" aria-hidden="true"></div><div class="rw-wheel-ring"><svg id="rwRotor" class="rw-rotor" viewBox="0 0 200 200" role="img" aria-label="Weighted Recovery Wheel"></svg></div><div class="rw-hub">ALPHA<br>RECOVERY</div></div>
<div id="rwResult" class="rw-result"><div id="rwResultTitle" class="rw-result-title">SYSTEM READY</div><div id="rwResultValue" class="rw-result-value">EVERY SPIN RECOVERS</div></div><div id="rwStatus" class="rw-status">Syncing wheel…</div><button id="rwSpin" class="rw-spin" disabled>SPIN</button>
<div class="rw-ledger"><img class="rw-ghost" src="${GHOST_IMAGE}" alt="Ghost Ledger Alpha"><div><div class="rw-ledger-name">Ghost Ledger Alpha</div><div id="rwLedgerCount" class="rw-ledger-meta">Ledger Shards: 0 / 180</div><div id="rwLedgerDaily" class="rw-ledger-meta">Daily Ledger Shards: 0 / 2</div><div class="rw-progress"><i id="rwLedgerFill"></i></div><div id="rwGhostStatus" class="rw-ledger-meta">Locked</div><button id="rwRedeem" class="rw-redeem">UNLOCK GHOST LEDGER ALPHA</button></div></div></section>`;
    const pool = document.createElement("details");
    pool.className = "rw-pool";
    pool.innerHTML = '<summary>REWARD POOL</summary><p class="rw-pool-note">Current eligible weights, normalized to 100%.</p><ul id="rwPoolList" class="rw-pool-list"></ul>';
    back.querySelector(".rw-shell").appendChild(pool);
    document.body.appendChild(back);
    preparePremium(back);
    fxPrepare(back);
    rarityPrepare(back);
    el("rwClose")?.addEventListener("click",close);el("rwSpin")?.addEventListener("click",spin);el("rwRedeem")?.addEventListener("click",redeemGhost);
    back.addEventListener("click", (event) => { if (event.target === back) close(); });
    return back;
  }
  const VISUAL_ROOT = "images/slots/recovery-v1/";
  const ART = Object.freeze(Object.fromEntries(["stat_panel", "tier_special", "wheel_hub", "rune_dust", "tier_legendary", "wheel_bezel", "bones", "scrap", "chamber", "ledger_shard", "action_blank", "tier_rare", "reveal_pedestal", "reveal_common", "segment_texture", "reveal_rare", "reveal_jackpot"].map(name => [name, VISUAL_ROOT + name + ".webp"])));
  const AUDIO = Object.freeze(Object.fromEntries(["reward_rare", "wheel_start", "reward_jackpot", "wheel_tick", "ledger_unlock", "reward_common", "wheel_stop"].map(name => [name, VISUAL_ROOT + name + ".mp3"])));
  const CORE_ART = ["chamber", "wheel_bezel", "wheel_hub", "segment_texture", "action_blank", "stat_panel"];
  function preparePremium(modal) {
    // The original renderer remains usable if any core art fails to decode.
    Promise.all(CORE_ART.map((name) => new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        if (typeof image.decode === "function") image.decode().then(resolve, reject);
        else resolve();
      };
      image.onerror = reject;
      image.src = (VISUAL_ROOT + name + ".webp");
    }))).then(() => {
      if (!S.spinning) modal.classList.add("rw-premium");
      else S.premiumReady = true;
    }).catch(() => {});
  }
  function renderPool(segments) {
    const list = el("rwPoolList");
    if (!list) return;
    list.textContent = "";
    const total = segments.reduce((sum, segment) => sum + (segment.eligible ? segment.effectiveWeight : 0), 0);
    segments.forEach((segment) => {
      const li = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = segment.rewardDescription || segment.label;
      const chance = document.createElement("span");
      const percent = total > 0 ? 100 * segment.effectiveWeight / total : 0;
      chance.textContent = !segment.eligible || !segment.effectiveWeight ? "Unavailable" : (percent < .01 ? "<0.01%" : Number(percent.toFixed(2)) + "%");
      li.append(name, chance); list.appendChild(li);
    });
  }
  function rewardIcon(segment) {
    // Only explicit resource labels get an icon. No guessed item or cache mapping.
    const label = String(segment.label || "").trim().toLowerCase();
    const map = [[/^\+?\d+\s+bones?$/, "bones"], [/^\+?\d+\s+scrap$/, "scrap"], [/^\+?\d+\s+rune dust$/, "rune_dust"], [/^\+?\d+\s+ledger shards?$/, "ledger_shard"]];
    return map.find(([pattern]) => pattern.test(label))?.[1] || "";
  }

  // RC2 presentation only. No reward selection, settlement or new network calls.
  const FX = { mode: "standard", sound: false, playing: new Set(), animation: null, landed: null, frozen: false, session: 0, spinSession: 0, tick: null };
  function fxVisible() { return el(MODAL_ID)?.style.display === "flex" && !document.hidden; }
  function fxReduced() { return global.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true; }
  function fxMode() { return fxReduced() ? "reduced" : FX.mode; }
  function fxStopAudio() { for (const a of FX.playing) { try { a.pause(); } catch (_) {} } FX.playing.clear(); }
  function fxPlay(name) {
    if (!FX.sound || !fxVisible() || fxMode() === "reduced") return;
    try {
      const a = new Audio(AUDIO[name]);
      a.volume = name === "wheel_tick" ? .11 : .28;
      FX.playing.add(a);
      const done = () => FX.playing.delete(a);
      a.addEventListener("ended", done, {once:true}); a.addEventListener("error", done, {once:true});
      a.play()?.catch(done);
    } catch (_) { /* Audio is optional. */ }
  }
  function fxPrepare(modal) {
    const controls = document.createElement("div"); controls.className = "rw-fx-controls";
    controls.innerHTML = '<button type="button" id="rwFxMode" aria-pressed="false">Effects: Standard</button><button type="button" id="rwFxSound" aria-pressed="false">Sound: Off</button>';
    modal.querySelector(".rw-head").after(controls);
    const sync = () => {
      modal.classList.toggle("rw-lite", FX.mode === "lite");
      el("rwFxMode").textContent = fxReduced() ? "Effects: Reduced" : FX.mode === "lite" ? "Effects: Lite" : "Effects: Standard";
      el("rwFxMode").disabled = fxReduced();
      el("rwFxMode").setAttribute("aria-pressed", String(FX.mode === "lite"));
      el("rwFxSound").textContent = FX.sound ? "Sound: On" : "Sound: Off";
      el("rwFxSound").setAttribute("aria-pressed", String(FX.sound));
    };
    el("rwFxMode").addEventListener("click", () => { FX.mode = FX.mode === "lite" ? "standard" : "lite"; sync(); });
    el("rwFxSound").addEventListener("click", () => { FX.sound = !FX.sound; if (!FX.sound) fxStopAudio(); sync(); });
    global.matchMedia?.("(prefers-reduced-motion: reduce)")?.addEventListener?.("change", () => { sync(); if (fxReduced()) { FX.animation?.(); fxStopAudio(); } });
    document.addEventListener("visibilitychange", () => { if (document.hidden) { FX.animation?.(); fxStopAudio(); } });
    const result = el("rwResult"); result.setAttribute("role", "status"); result.setAttribute("aria-live", "polite");
    const art = document.createElement("div"); art.id = "rwRevealArt"; art.className = "rw-reveal-art"; art.hidden = true; art.setAttribute("aria-hidden", "true");
    art.innerHTML = '<div class="rw-reveal-aura"></div><div class="rw-reveal-base"></div><img id="rwRevealIcon" alt="" hidden>';
    result.prepend(art);
    const tick = document.createElement("span"); tick.className = "rw-tick-light"; tick.setAttribute("aria-hidden", "true"); modal.querySelector(".rw-wheel-stage").appendChild(tick); FX.tick = tick;
    const note = document.createElement("div"); note.id = "rwWheelNote"; note.className = "rw-wheel-note"; note.hidden = true;
    modal.querySelector(".rw-wheel-stage").after(note); sync();
  }
  function fxClear() {
    FX.session++; FX.animation?.(); fxStopAudio(); FX.landed = null; FX.frozen = false;
    rarityClear();
    const rotor = el("rwRotor"); if (rotor) { delete rotor.dataset.landedSegmentId; delete rotor.dataset.landedCenterDeg; }
    const art = el("rwRevealArt"); if (art) art.hidden = true;
    const note = el("rwWheelNote"); if (note) note.hidden = true;
    el(MODAL_ID)?.classList.remove("rw-resolving");
  }
  function fxStart() { fxClear(); FX.spinSession = FX.session; el(MODAL_ID)?.classList.add("rw-resolving"); fxPlay("wheel_start"); }
  function fxClose() { FX.session++; FX.animation?.(); fxStopAudio(); el(MODAL_ID)?.classList.remove("rw-resolving"); }
  function fxFullCircle(radius) { return `M 100 ${100-radius} A ${radius} ${radius} 0 1 1 100 ${100+radius} A ${radius} ${radius} 0 1 1 100 ${100-radius} Z`; }
  function fxGeometryKey(segments) { return JSON.stringify(segments.map(s => [s.id,s.startDeg,s.endDeg,s.eligible,s.label,s.tier])); }
  function fxRenderGeometry(segments) {
    // Freeze only the displayed, already-landed wheel. S.segments and Reward Pool remain current.
    const rotor = el("rwRotor");
    if (!FX.landed || !rotor) return false;
    if (FX.landed.key !== fxGeometryKey(segments)) FX.frozen = true;
    if (FX.frozen) {
      const note = el("rwWheelNote"); if (note) { note.textContent = "Last recovery shown · Reward Pool updated"; note.hidden = false; }
      return true;
    }
    return false;
  }
  function fxHighlight() {
    if (!FX.landed) return;
    for (const path of el("rwRotor")?.querySelectorAll(".rw-segment") || []) path.classList.toggle("rw-landed", path.dataset.segmentId === FX.landed.id);
  }
  function fxReveal(segment, tier, unlock = false) {
    el(MODAL_ID)?.classList.remove("rw-resolving");
    if (!fxVisible() || (!unlock && FX.spinSession !== FX.session)) return;
    const art = el("rwRevealArt"), icon = el("rwRevealIcon"); if (!art || !icon) return;
    const style=tierStyle(tier);
    const itemIcon=unlock?"":rewardIcon(segment || {});
    const id=itemIcon || style?.icon || "";
    rarityResult(tier, !!FX.landed && !unlock);
    const kind = unlock || tier === "legendary" ? "jackpot" : ["rare","special","ledger"].includes(tier) ? "rare" : "common";
    // Unknown reward art uses an explicitly labeled tier sigil, not a fabricated prize.
    art.hidden = !id || !el(MODAL_ID)?.classList.contains("rw-premium");
    if (id) {
      art.dataset.identity=itemIcon?"item":"tier";
      icon.hidden = false; icon.onerror = () => { art.hidden = true; }; icon.src = ART[id];
      art.dataset.kind = kind; art.classList.remove("rw-reveal-in"); void art.offsetWidth; art.classList.add("rw-reveal-in");
    } else { icon.hidden = true; icon.removeAttribute("src"); }
    fxPlay(unlock ? "ledger_unlock" : kind === "jackpot" ? "reward_jackpot" : kind === "rare" ? "reward_rare" : "reward_common");
  }
  function fxAnimate(segmentId) {
    const rotor = el("rwRotor"), selected = selectedGeometry(segmentId);
    if (!rotor || !selected || selected.sweepDeg <= 0) {
      const note = el("rwWheelNote"); if (note) { note.textContent = "Outcome position unavailable · see recovery result"; note.hidden = false; }
      return Promise.resolve(false);
    }
    const start = S.rotationDeg, duration = fxMode() === "lite" ? 1050 : 2200;
    const turns = fxMode() === "lite" ? 2 : 4;
    const target = start + turns * 360 + ((-selected.centerDeg - start) % 360 + 360) % 360;
    const snapshot = fxGeometryKey(S.segments);
    const boundaries = S.segments.filter(s => s.sweepDeg > 0).map(s => s.startDeg);
    rotor.style.transition = "none";
    return new Promise(resolve => {
      let frame = 0, done = false, lastTick = -Infinity, prev = start, t0;
      const finish = () => {
        if (done) return; done = true; cancelAnimationFrame(frame); clearTimeout(timer); FX.animation = null;
        S.rotationDeg = ((target % 360) + 360) % 360; rotor.style.transform = `rotate(${S.rotationDeg}deg)`;
        rotor.dataset.landedSegmentId = selected.id; rotor.dataset.landedCenterDeg = String(selected.centerDeg);
        FX.landed = {id:selected.id,key:snapshot}; fxHighlight(); resolve(true);
      };
      const timer = setTimeout(finish, duration + 250); FX.animation = finish;
      if (fxMode() === "reduced" || !fxVisible() || FX.spinSession !== FX.session) { finish(); return; }
      const step = now => {
        if (done) return; if (!fxVisible() || fxReduced()) { finish(); return; }
        if (t0 === undefined) t0 = now;
        const p = Math.min(1,(now-t0)/duration), q = 1-Math.pow(1-p,3);
        const angle = start + (target-start)*q;
        rotor.style.transform = `rotate(${angle}deg)`;
        if (fxMode() === "standard" && now-lastTick >= 110 && boundaries.some(b => Math.floor((prev+b)/360) !== Math.floor((angle+b)/360))) {
          fxPlay("wheel_tick"); lastTick = now;
          if (FX.tick?.animate) { for (const a of FX.tick.getAnimations()) a.cancel(); FX.tick.animate([{opacity:.8},{opacity:0}], {duration:100}); }
        }
        prev = angle;
        if (p >= 1) { finish(); fxPlay("wheel_stop"); } else frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    });
  }

  // RC3: tier identity is independent of reward identity. Never change weights or result.
  const TIER_STYLE = Object.freeze({
    rare: {name:"Rare", symbol:"✦", icon:"tier_rare", color:"#8ee3ff"},
    special: {name:"Special", symbol:"☾", icon:"tier_special", color:"#d1a0ff"},
    ledger: {name:"Ledger", symbol:"◆", icon:"ledger_shard", color:"#72f5cf"},
    legendary: {name:"Legendary", symbol:"♛", icon:"tier_legendary", color:"#ffda77"}
  });
  function tierStyle(tier) { return Object.prototype.hasOwnProperty.call(TIER_STYLE,tier) ? TIER_STYLE[tier] : null; }
  function rarityImage(icon, className) {
    const img = document.createElement("img"); img.className=className; img.alt=""; img.setAttribute("aria-hidden","true");
    img.onerror=()=>{img.hidden=true;}; img.src=ART[icon]; return img;
  }
  function rarityPrepare(modal) {
    const legend=document.createElement("div"); legend.id="rwRarityLegend"; legend.className="rw-rarity-legend"; legend.setAttribute("aria-label","Current rare reward tiers and combined chances");
    modal.querySelector(".rw-wheel-stage").after(legend);
    const badge=document.createElement("span"); badge.id="rwResultTier"; badge.className="rw-result-tier"; badge.hidden=true;
    el("rwResultTitle").before(badge);
    // Settings do not compete with the main action at the top of the mobile screen.
    modal.querySelector(".rw-shell").appendChild(modal.querySelector(".rw-fx-controls"));
  }
  function rarityLegend(segments) {
    const legend=el("rwRarityLegend"); if(!legend)return; legend.replaceChildren();
    const total=segments.reduce((n,s)=>n+(s.eligible?s.effectiveWeight:0),0);
    for(const [tier, style] of Object.entries(TIER_STYLE)) {
      const rows=segments.filter(s=>s.tier===tier); if(!rows.length)continue;
      const weight=rows.reduce((n,s)=>n+(s.eligible?s.effectiveWeight:0),0);
      const entry=document.createElement("span"); entry.className="rw-tier-chip"; entry.dataset.tier=tier;
      entry.style.setProperty("--tier",style.color); entry.append(rarityImage(style.icon,"rw-tier-img"));
      const label=document.createElement("span"); label.textContent=style.symbol+" "+style.name;
      const odds=document.createElement("strong"); const pct=total?100*weight/total:0;
      odds.textContent=weight<=0?"Unavailable":pct<.01?"<0.01%":Number(pct.toFixed(2))+"%";
      entry.append(label,odds); legend.appendChild(entry);
    }
    legend.hidden=!legend.childElementCount;
  }
  function raritySegment(rotor,path,segment) {
    const style=tierStyle(segment.tier); path.dataset.tier=style?segment.tier:"standard";
    if(!style || !segment.eligible || segment.sweepDeg<=0)return;
    // Mark exactly the real angular span, even for tiny slices. No minimum visual odds.
    const a=polar(87,segment.startDeg), b=polar(87,segment.endDeg);
    const d=segment.sweepDeg>=359.999999?fxFullCircle(87):`M ${a.x} ${a.y} A 87 87 0 ${segment.sweepDeg>180?1:0} 1 ${b.x} ${b.y}`;
    rotor.appendChild(svgNode("path",{d,fill:"none",stroke:style.color,"stroke-width":3.4,"stroke-linecap":"butt",class:"rw-tier-arc","data-tier":segment.tier,"aria-hidden":"true"}));
    // Large enough wedges get a sigil; very narrow wedges stay accurately sized and use the legend.
    if(segment.sweepDeg<13)return;
    const radius=segment.sweepDeg>=28?76:55, size=Math.min(16,Math.max(9,2*radius*Math.sin(segment.sweepDeg*Math.PI/360)-3));
    const p=polar(radius,segment.centerDeg), icon=style.icon;
    const graphic=svgNode("image",{href:ART[icon],x:p.x-size/2,y:p.y-size/2,width:size,height:size,class:"rw-tier-wheel-icon","data-tier":segment.tier,"aria-hidden":"true"});
    rotor.appendChild(graphic);
  }
  function rarityClear() {
    const label=el("rwResultTier"); if(label){label.hidden=true;label.textContent="";}
    const stage=el(MODAL_ID)?.querySelector(".rw-wheel-stage"); if(stage)delete stage.dataset.winTier;
    const box=el("rwResult"); if(box)delete box.dataset.winTier;
  }
  function rarityResult(tier, landed) {
    rarityClear(); const style=tierStyle(tier); if(!style)return;
    const label=el("rwResultTier"),box=el("rwResult"),stage=el(MODAL_ID)?.querySelector(".rw-wheel-stage");
    if(label){label.textContent=style.symbol+" "+style.name.toUpperCase();label.hidden=false;label.style.color=style.color;}
    if(box)box.dataset.winTier=tier;
    if(landed && stage)stage.dataset.winTier=tier;
  }

  function polar(radius, angleDeg) {
    const radians=(angleDeg-90)*Math.PI/180;return {x:100+radius*Math.cos(radians),y:100+radius*Math.sin(radians)};
  }
  function arcPath(startDeg,endDeg,radius=92){const sweep=Math.max(0,endDeg-startDeg);if(sweep<=0)return '';if(sweep>=359.999999)return fxFullCircle(radius);const start=polar(radius,startDeg),end=polar(radius,endDeg);return `M 100 100 L ${start.x.toFixed(4)} ${start.y.toFixed(4)} A ${radius} ${radius} 0 ${sweep>180?1:0} 1 ${end.x.toFixed(4)} ${end.y.toFixed(4)} Z`;}
  function normalizeSegments(rawSegments){
    if(!Array.isArray(rawSegments))return [];
    const rows=rawSegments.map(raw=>({id:String(raw?.id||''),label:String(raw?.label||raw?.rewardDescription||'REWARD'),tier:String(raw?.tier||'standard'),weight:Math.max(0,numberOr(raw?.weight,0)),effectiveWeight:Math.max(0,numberOr(raw?.effectiveWeight,raw?.weight)),eligible:raw?.eligible!==false,rewardDescription:String(raw?.rewardDescription||raw?.label||'Reward')})).filter(row=>row.id);
    const total=rows.reduce((sum,row)=>sum+(row.eligible?row.effectiveWeight:0),0);if(total<=0)return [];let cursor=0;return rows.map(row=>{const sweep=row.eligible?row.effectiveWeight/total*360:0;const out={...row,startDeg:cursor,endDeg:cursor+sweep,centerDeg:cursor+sweep/2,sweepDeg:sweep};cursor+=sweep;return out;});
  }
  function svgNode(tag,attrs){const node=document.createElementNS(SVG_NS,tag);Object.entries(attrs||{}).forEach(([key,value])=>node.setAttribute(key,String(value)));return node;}
  function segmentColor(segment,index){const palettes={standard:['#1e3940','#28474e'],rare:['#235270','#2f6687'],special:['#4b386b','#5a447c'],ledger:['#315b5c','#477778'],legendary:['#806128','#9b7631']};const colors=palettes[segment.tier]||palettes.standard;return colors[index%colors.length];}
  function wheelLabelText(segment){const raw=String(segment?.label||segment?.rewardDescription||'REWARD').replace(/^\+(\d+)\s+/,'$1 ').replace(/\s+/g,' ').trim();const upper=raw.toUpperCase();if(segment?.sweepDeg>=28)return upper.length>13?upper.slice(0,12).trimEnd()+'…':upper;if(segment?.sweepDeg<16)return '';const compact=upper.replace(/RUNE DUST/g,'RUNE').replace(/LEDGER SHARDS?/g,'SHARD').replace(/UNIVERSAL KEY SHARDS?/g,'KEY').replace(/\bBONES\b/g,'BONES');const first=compact.split(/\s+/).slice(0,2).join(' ');return first.length>8?first.slice(0,7)+'…':first;}
  function uprightWheelLabelRotation(angleDeg){const angle=((Number(angleDeg)||0)%360+360)%360;return angle>90&&angle<270?angle+180:angle;}
  function renderWheel(rawSegments) {
    const rotor=el('rwRotor');const segments=normalizeSegments(rawSegments);
    S.segments = segments;
    renderPool(segments);
    rarityLegend(segments);
    if (!rotor || fxRenderGeometry(segments)) return segments;
    rotor.innerHTML='';segments.forEach((segment,index)=>{
      const path=svgNode('path',{d:arcPath(segment.startDeg,segment.endDeg),fill:segmentColor(segment,index),class:`rw-segment${segment.eligible?'':' is-ineligible'}`,'data-segment-id':segment.id,'data-weight':segment.weight,'data-effective-weight':segment.effectiveWeight,'aria-label':`${segment.label}, ${Number((segment.sweepDeg / 3.6).toFixed(4))}%`});const title=svgNode('title');title.textContent=`${segment.label} · ${Number((segment.sweepDeg / 3.6).toFixed(4))}%`;path.appendChild(title);rotor.appendChild(path);
      raritySegment(rotor,path,segment);
      const icon = segment.sweepDeg >= 36 && !tierStyle(segment.tier) ? rewardIcon(segment) : "";
      if (icon) {
        const pos = polar(47, segment.centerDeg);
        const graphic = svgNode("image", {
          href: ART[icon], x: pos.x - 8, y: pos.y - 8, width: 16, height: 16,
          class: "rw-reward-icon", "aria-hidden": "true",
          transform: `rotate(${uprightWheelLabelRotation(segment.centerDeg)} ${pos.x} ${pos.y})`,
        });
        rotor.appendChild(graphic);
      }
      const labelText = wheelLabelText(segment);
      if(labelText){const compact=segment.sweepDeg<28;const pos=polar(compact?71:62,segment.centerDeg);const rotation=uprightWheelLabelRotation(segment.centerDeg);const label=svgNode('text',{x:pos.x,y:pos.y,class:`rw-segment-label${compact?' is-compact':''}`,transform:`rotate(${rotation} ${pos.x} ${pos.y})`});label.textContent=labelText;rotor.appendChild(label);}
    });fxHighlight();return segments;
  }
  function stateFrom(payload){if(payload?.state&&typeof payload.state==='object')return payload.state;return payload&&typeof payload==='object'?payload:{};}
  function setResult(headline,rewardText,tier){const box=el('rwResult');if(box)box.className=`rw-result${tier&&tier!=='standard'?` is-${tier}`:''}`;el('rwResultTitle').textContent=String(headline||'RECOVERED');el('rwResultValue').textContent=String(rewardText||'REWARD SECURED');}
  function renderState(payload){const prior=S.lastState&&typeof S.lastState==='object'?S.lastState:{};const incoming=stateFrom(payload);const state={...prior,...incoming};state.fragments={...(prior.fragments||{}),...(incoming.fragments||{})};state.ghostLedger={...(prior.ghostLedger||{}),...(incoming.ghostLedger||{})};state.wheel={...(prior.wheel||{}),...(incoming.wheel||{})};
    S.lastState = state;
    if (S.premiumReady && !S.spinning) { el(MODAL_ID)?.classList.add("rw-premium"); S.premiumReady = false; }
    if(Array.isArray(state.wheel.segments))renderWheel(state.wheel.segments);el('rwBones').textContent=state.bonesBalance==null?'—':String(numberOr(state.bonesBalance,0));el('rwFree').textContent=String(numberOr(state.freeSpins,0));el('rwCost').textContent=`${numberOr(state.spinCostBones,25)} Bones`;
    const fragments=state.fragments||{},owned=numberOr(fragments.owned,0),goal=Math.max(1,numberOr(fragments.goal,180)),earned=numberOr(fragments.earnedToday,0),cap=Math.max(1,numberOr(fragments.dailyCap,2));el('rwLedgerCount').textContent=`Ledger Shards: ${owned} / ${goal}`;el('rwLedgerDaily').textContent=`Daily Ledger Shards: ${earned} / ${cap}`;el('rwLedgerFill').style.width=`${clamp(owned/goal*100,0,100)}%`;
    const ghost=state.ghostLedger||{},ghostOwned=ghost.owned===true,ghostEquipped=ghost.equipped===true;el('rwGhostStatus').textContent=ghostOwned?(ghostEquipped?'Unlocked · Equipped':'Unlocked · Ready in Skins'):`${Math.max(0,goal-owned)} shards remaining`;const redeem=el('rwRedeem');redeem.style.display=ghost.canRedeem===true&&!ghostOwned?'block':'none';redeem.disabled=S.redeeming||S.spinning;
    const spinButton=el('rwSpin');if(spinButton){spinButton.disabled=S.spinning||S.redeeming||state.canRecover!==true;spinButton.classList.toggle('is-busy',S.spinning);
      spinButton.textContent = S.spinning ? "RECOVERING…" : (state.canRecover === true && numberOr(state.freeSpins, 0) > 0 ? "FREE SPIN" : "SPIN");
    }return state;
  }
  function selectedGeometry(segmentId){return S.segments.find(segment=>segment.id===String(segmentId||''))||null;}
  function animateToSegment(segmentId) { return fxAnimate(segmentId); }

  async function post(path, payload) {
    if (typeof S.apiPost === "function") {
      const out = await S.apiPost(path, payload || {});
      if (out?.ok === false) { const error = new Error(String(out.reason || "REQUEST_FAILED")); error.data = out; throw error; }
      return out;
    }
    const initData = S.tg?.initData || global.Telegram?.WebApp?.initData || "";
    const response = await fetch((global.API_BASE || "") + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(initData ? { Authorization: `Bearer ${initData}` } : {}) },
      body: JSON.stringify({ init_data: initData, ...(payload || {}) }),
    });
    const out = await response.json().catch(() => ({ ok: false, reason: `HTTP_${response.status}` }));
    if (!response.ok || out?.ok === false) { const error = new Error(String(out?.reason || `HTTP_${response.status}`)); error.data = out; throw error; }
    return out;
  }
  function setStatus(text){if(el('rwStatus'))el('rwStatus').textContent=String(text||'');}
  async function loadState(){setStatus('Syncing wheel…');const out=await post('/webapp/slots/state',{buildingId:BUILDING_ID});renderState(out);setStatus('Recovery Wheel online.');return out;}
  async function spin(){if(S.spinning || S.redeeming || S.lastState?.canRecover !== true)return false;S.spinning=true;fxStart();renderState(S.lastState||{});setStatus('Server resolving recovery signal…');setResult('SCANNING','OUTCOME LOCKED BY SERVER','standard');let out=null;try{out=await post('/webapp/slots/spin',{buildingId:BUILDING_ID,run_id:makeRunId('slots_spin','recovery_wheel')});const segmentId=out?.result?.segmentId||out?.segment?.id;const landedTier=selectedGeometry(segmentId)?.tier;try{await animateToSegment(segmentId);}catch(_){}renderState(out);const tier=String(out?.segment?.tier||landedTier||'standard');setResult(out?.result?.headline,out?.result?.rewardText||out?.result?.summary,tier);fxReveal({label:out?.result?.rewardText||out?.result?.summary},tier);setStatus('Recovery committed.');try { S.tg?.HapticFeedback?.notificationOccurred?.('success'); } catch (_) {} return out;}catch(error){if(error?.data?.state)renderState(error.data);else S.lastState={...(S.lastState||{}),canRecover:false};const reason=String(error?.data?.reason||error?.message||'RECOVERY_FAILED');fxClear();setResult('RECOVERY ABORTED',reason==='NOT_ENOUGH_BONES'?'NOT ENOUGH BONES':reason,'standard');setStatus(error?.data?.state ? 'Recovery request rejected.' : 'Outcome unconfirmed. Reopen to sync.');try { S.tg?.showAlert?.(reason); } catch (_) {} return false;}finally{S.spinning=false;renderState(S.lastState||{});}}
  async function redeemGhost(){if(S.redeeming||S.spinning||S.lastState?.ghostLedger?.canRedeem!==true)return false;S.redeeming=true;renderState(S.lastState||{});setStatus('Confirming Ledger completion…');try{const out=await post('/webapp/slots/redeem',{run_id:makeRunId('slots_redeem','ghost_ledger_alpha')});renderState(out);fxClear();setResult('IDENTITY UNLOCKED','GHOST LEDGER ALPHA','legendary');fxReveal(null,'legendary',true);setStatus('Permanent skin ownership secured. Equip it from Skins.');return out;}catch(error){if(error?.data?.state)renderState(error.data);setStatus(String(error?.data?.reason||error?.message||'Unlock failed'));return false;}finally{S.redeeming=false;renderState(S.lastState||{});}}
  function close() {
    const modal = el(MODAL_ID);
    const wasOpen = modal?.style.display === "flex";
    if (modal) modal.style.display = "none";
    fxClose();
    try { global.navClose?.(MODAL_ID); } catch (_) {}
    if (wasOpen) global.dispatchEvent(new Event("ah:recovery-closed"));
  }
  async function open(meta) {
    ensureStyles();
    const modal = ensureModal();
    modal.style.display = "flex";
    try { global.navOpen?.(MODAL_ID,{isOpen:()=>modal.style.display==="flex",close,fallback:false}); } catch (_) {}
    const description = String(meta?.desc || "").trim();
    if (description) { const sub = modal.querySelector?.(".rw-sub"); if (sub) sub.textContent = description; }
    if (S.spinning || S.redeeming) return true;
    el("rwSpin").disabled = true;
    try { await loadState(); return true; }
    catch (_) { el("rwSpin").disabled = true; setStatus("Recovery Wheel offline."); setResult("OFFLINE", "TRY AGAIN LATER", "standard"); return false; }
  }
  function init(options) {
    const config = options || {};
    if (typeof config.apiPost === "function") S.apiPost = config.apiPost;
    if (config.tg) S.tg = config.tg;
    if (!S.tg) S.tg = global.Telegram?.WebApp || null;
  }
  global.RecoveryTerminal={init,open,close,refresh:loadState};global.Slots=global.RecoveryTerminal;global.AH_SLOTS_WHEEL_TEST={state:S,normalizeSegments,renderWheel,renderState,selectedGeometry,animateToSegment,setResult,ensureStyles,ensureModal,spin,redeemGhost};
})(window);
