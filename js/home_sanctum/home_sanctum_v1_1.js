/* Alpha Husky — Cinematic Sanctum V1.1, scoped adaptation of approved
 * drop-in controller. Existing identity/atmosphere/hero own state. */
(() => {
  "use strict";
  if (window.__ahHomeSanctumV11) return;
  const root = document.getElementById("hubBack");
  const stage = root?.querySelector("[data-lh-stage]");
  const hero = stage?.querySelector("[data-lh-hero]");
  const tap = hero?.parentElement;
  const first = root?.querySelector(".lh-first-view");
  const std = window.AlphaSanctumStandard;
  if (!root || !stage || !hero || !tap || !first || !std || !window.AlphaSilhouetteAuraV11) return;
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  let active = null, suspended = false, disabled = false, queued = false, faulty = false;
  function enabled(allowFault=false) {
    if (disabled || (faulty && !allowFault)) return false;
    const q = new URLSearchParams(location.search).get("homeEvo");
    if (["0","off","baseline"].includes(q)) return false;
    if (q === "sanctum") return true;
    try { const setting = localStorage.getItem("ah_home_evo_v1_1"); return setting === null || setting === "sanctum"; } catch (_) { return false; }
  }
  function context(allowFault=false) {
    const lite = document.body.classList.contains("ah-perf-lite") || document.documentElement.classList.contains("ah-perf-lite");
    const memory = Number(navigator.deviceMemory || 0), cores = Number(navigator.hardwareConcurrency || 0);
    const mobile = matchMedia("(max-width:768px),(pointer:coarse)").matches;
    // The canonical perf-lite class is also set by desktop reduced-motion.
    // This is a preference for no motion, not proof that a single static
    // projection is too expensive. Preserve the actual Save-Data/hardware
    // constraints and desktop lite fallback for reasons other than this preference.
    const constrained = !!(navigator.connection?.saveData || (memory>0 && memory<=2) || (cores>0 && cores<=2) || (lite && !mobile && !media.matches));
    if (!enabled(allowFault) || suspended || document.hidden || constrained ||
        document.body.matches(".ah-callsign-open,.ah-awakening-open,.ah-oath-open,.ah-fs2-open") ||
        !document.body.classList.contains("ah-home-active") || root.dataset.open!=="1" ||
        root.dataset.homeView!=="hero" || root.inert || tap.closest("[inert]") ||
        !tap.getClientRects().length) return null;
    const identity = window.AHPlayerIdentity, record = identity?.currentRecord(), scope = identity?.privateScope();
    const art = record && identity.resolve(record,{variant:"fullBody",privateSelf:true});
    const src = art && identity.homePoster(art);
    if (!record || !scope || !art?.verified || hero.getAttribute("src")!==src) return null;
    const aura = record.activeAura ?? record.weeklyAura ?? null;
    const canonicalAura = String(aura?.key || aura?.auraKey || aura?.faction || "").trim().toLowerCase() || "none";
    const renderedAura = stage.dataset.auraKey || "none";
    if (renderedAura !== canonicalAura) return null; // reject pending/old-account aura
    const auraKey = canonicalAura === "prime_signal_core" ? "prime_signal_aura" : canonicalAura;
    // An unrecognized or transitional active aura retains the existing ring.
    if (auraKey !== "none" && !std.getAura(auraKey)) return null;
    const period = first.dataset.atmosphere;
    if (!["day","dawn","dusk","night"].includes(period)) return null; // no competing clock
    const animated = tap.hasAttribute("data-ah-living-rendered") && tap.querySelector("canvas[data-ah-living-canvas]");
    const fallback = tap.hasAttribute("data-ah-living-fallback-ready") && tap.querySelector("img[data-ah-living-fallback]");
    const source = animated?.dataset?.ahLivingCanvas === art.skinKey && getComputedStyle(animated).visibility === "visible" ? animated :
      fallback?.dataset?.ahLivingFallback===art.skinKey && getComputedStyle(fallback).visibility==="visible" ? fallback : hero;
    if(source===hero && (stage.dataset.art!=="ready"||hero.hidden||!hero.complete||!hero.naturalWidth||!hero.getClientRects().length))return null;
    const mobileBudget = mobile || lite || (memory>0 && memory<=4) || (cores>0 && cores<=4);
    const faction = window.FactionIdentity?.get(record.faction ?? record.faction_key ?? record.factionKey);
    const factionEnv = std.getEnvironment(faction?.key || record.faction || "frontier");
    const tint = period==="day" || period==="dawn" ? factionEnv.tintDay : factionEnv.tintNight;
    return {key:art.skinKey, src, scope, uid:String(record.user_id ?? record.uid ?? record.id ?? window.Telegram?.WebApp?.initDataUnsafe?.user?.id ?? ""),
      auraKey, period, tint, source, moving:source instanceof HTMLCanvasElement && !media.matches && !(source.hasAttribute("data-ah-living-full-body") && auraKey==="none"), lowPerf:mobileBudget,
      reducedMotion:media.matches || !(source instanceof HTMLCanvasElement)};
  }
  function same(a,b) {
    return a && b && a.key===b.key && a.src===b.src && a.source===b.source && a.uid===b.uid &&
      a.scope.length===b.scope.length && a.scope.every((v,i)=>v===b.scope[i]);
  }
  function remove() {
    stage.removeAttribute("data-sanctum-ready");
    root.removeAttribute("data-home-evo");
    stage.style.removeProperty("--sanctum-fade-start");
    stage.style.removeProperty("--sanctum-fade-end");
    if (!active) return;
    try {active.instance.destroy();} catch (_) {}
    active.canvas.remove();
    active.canvas.width=active.canvas.height=0;
    active=null;
  }
  // A costly aura is optional. Keep only the already-approved environmental
  // seam/ground styling for a verified full-body canvas; the original ring
  // is revealed by remove(). Never retry the expensive layer on this document.
  function fault() { faulty=true; remove(); schedule(); }
  function sync() {
    const target=context(faulty);
    if (faulty) {
      if (target?.source?.hasAttribute("data-ah-living-full-body")) root.dataset.homeEvo="sanctum";
      else remove();
      return;
    }
    if (!target) { remove(); return; }
    if (!active || !same(active.target,target)) {
      remove();
      const canvas=document.createElement("canvas");
      canvas.className="lh-aura-silhouette-canvas";canvas.setAttribute("aria-hidden","true");
      // Correct first static draw even before the scoped CSS is enabled.
      // Never measure an in-flow HTMLCanvas default 300x150 placeholder.
      Object.assign(canvas.style,{position:"absolute",inset:"0",width:"100%",height:"100%",pointerEvents:"none",zIndex:"0",visibility:"hidden"});
      stage.prepend(canvas);
      try {
        const instance=window.AlphaSilhouetteAuraV11.mount({canvas, getSource:()=>active?.target.source || target.source, onFailure:fault});
        active={canvas,instance,target,signature:""};
      } catch (_) { canvas.remove(); fault(); return; }
    }
    active.target=target;
    const sr=target.source.getBoundingClientRect(), st=stage.getBoundingClientRect();
    const a=std.getSkinAnchor(target.key), scale=sr.height ? Math.min(sr.height,st.height)/512 : 1;
    const fadeEnd=Math.min(sr.height,st.bottom-sr.top);
    const fadeStart=Math.max(0,fadeEnd-Math.max(24,(a.bottomFadePx||26)*scale));
    if (fadeEnd>0) {
      stage.style.setProperty("--sanctum-fade-start",fadeStart+"px");
      stage.style.setProperty("--sanctum-fade-end",fadeEnd+"px");
    }
    const signature=[target.auraKey,target.period,target.tint,target.moving,target.lowPerf,target.reducedMotion,sr.x,sr.y,sr.width,sr.height,st.width,st.height].join("/");
    if (active.signature!==signature) {
      active.signature=signature;
      try {
        const ok=active.instance.setConfig({auraKey:target.auraKey,skinId:target.key,timeMode:target.period,
          factionTint:target.tint,reducedMotion:target.reducedMotion,lowPerf:target.lowPerf});
        if (!ok) { remove(); return; }
      } catch (_) { fault(); return; }
    }
    root.dataset.homeEvo="sanctum";stage.dataset.sanctumReady="";active.canvas.style.visibility="visible";
    // No second continuous loop for static posters or reduced motion.
    if (target.moving) active.instance.start(); else active.instance.stop();
  }
  function schedule() { if (!queued) { queued=true; queueMicrotask(()=>{queued=false;sync();}); } }
  const observer=new MutationObserver(schedule);
  observer.observe(root,{attributes:true,attributeFilter:["data-open","data-home-view","inert","style","class"]});
  observer.observe(stage,{attributes:true,attributeFilter:["data-art","data-body","data-aura-key"]});
  observer.observe(first,{attributes:true,attributeFilter:["data-atmosphere","data-blood-atmosphere"]});
  observer.observe(hero,{attributes:true,attributeFilter:["src","hidden"]});
  observer.observe(tap,{attributes:true,attributeFilter:["data-ah-living-rendered","data-ah-living-fallback-ready"],childList:true});
  observer.observe(document.body,{attributes:true,attributeFilter:["class"]});
  observer.observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
  if (window.ResizeObserver) { const resize=new ResizeObserver(schedule); resize.observe(tap);resize.observe(hero); }
  else window.addEventListener("resize",schedule);
  hero.addEventListener("load",schedule); hero.addEventListener("error",schedule);
  media.addEventListener?.("change",schedule);navigator.connection?.addEventListener?.("change",schedule);
  for (const event of ["storage","popstate","ah:profile-updated","ah:hero-return"]) window.addEventListener(event,schedule);
  window.addEventListener("ah:session-state-changed",()=>{remove();schedule();});
  document.addEventListener("visibilitychange",sync);
  window.addEventListener("pagehide",()=>{suspended=true;remove();});
  window.addEventListener("pageshow",()=>{suspended=false;schedule();});
  window.__ahHomeSanctumV11={version:"1.1.0",rollback(){disabled=true;remove();},metrics(){return active?.instance.getMetrics() || null;}};
  schedule();
})();
