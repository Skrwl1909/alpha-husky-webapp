/* Animated Living Hero V1 — presentation-only adapter. The approved runtime and
 * rig assets are immutable. Only the CURRENT authenticated Home hero is eligible. */
(function () {
  "use strict";
  if (window.__ahLivingHeroHomeV1) return;
  window.__ahLivingHeroHomeV1 = true;
  const root = document.getElementById("hubBack");
  const hero = root?.querySelector("[data-lh-hero]");
  const stage = root?.querySelector("[data-lh-stage]");
  const tap = hero?.parentElement;
  if (!root || !hero || !stage || !tap) return;
  const base = "/assets/living_hero/";
  const supported = new Set(["iron_howler", "ghost_ledger_alpha", "dominion_alpha"]);
  const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  let runtimeLoad = null, active = null, pending = null;
  let suspended = false, queued = false, faulted = false;
  const style = document.createElement("style");
  style.textContent = "#hubBack .lh-hero-tap[data-ah-living-rendered] > img[data-lh-hero] {opacity:0 !important;}";
  document.head.append(style);

  function enabled() {
    const query = new URLSearchParams(location.search).get("livingHero");
    if (query === "0") return false;
    if (query === "1") return true;
    try { const setting = localStorage.getItem("ah_living_hero"); return setting === null || setting === "1"; } catch (_) { return false; }
  }
  function same(a,b) {
    return !!a && !!b && a.key === b.key && a.src === b.src && a.uid === b.uid &&
      a.scope.length === b.scope.length && a.scope.every((v,i) => v === b.scope[i]);
  }
  // The global lite class is a layout policy: index.html applies it to
  // every touch device / <=768px viewport, not just slow hardware. Keep
  // that policy intact; use a small, Home-only rendering budget instead.
  function mobileLayout() {
    return !!(window.matchMedia?.("(pointer: coarse)")?.matches ||
      window.matchMedia?.("(max-width: 768px)")?.matches);
  }
  function constrained() {
    const lite = document.documentElement.classList.contains("ah-perf-lite") ||
      document.body.classList.contains("ah-perf-lite");
    const memory = Number(navigator.deviceMemory || 0);
    const cores = Number(navigator.hardwareConcurrency || 0);
    return !!(navigator.connection?.saveData || (memory > 0 && memory <= 2) ||
      (cores > 0 && cores <= 2) || (lite && !mobileLayout()));
  }
  function desired() {
    if (!enabled() || suspended || document.hidden || media?.matches || constrained() ||
        !document.body.classList.contains("ah-home-active") ||
        root.dataset.open !== "1" || root.dataset.homeView !== "hero" ||
        root.inert || stage.closest("[inert]") || stage.dataset.art !== "ready" ||
        hero.hidden || !hero.complete || !hero.naturalWidth || !hero.naturalHeight ||
        !hero.getClientRects().length || getComputedStyle(hero).visibility !== "visible") return null;
    const identity = window.AHPlayerIdentity;
    const record = identity?.currentRecord();
    const scope = identity?.privateScope();
    if (!record || !scope) return null;
    const art = identity.resolve(record,{variant:"fullBody",privateSelf:true});
    const src = identity.homePoster(art);
    if (!art?.verified || !supported.has(art.skinKey) || !src || hero.getAttribute("src") !== src) return null;
    return { key: art.skinKey, src, scope, uid: String(record.user_id ?? record.uid ?? record.id ?? window.Telegram?.WebApp?.initDataUnsafe?.user?.id ?? "") };
  }
  function showPoster() { tap.removeAttribute("data-ah-living-rendered"); }
  function release(entry) {
    if (!entry) return;
    if (entry.budgetProbe) clearTimeout(entry.budgetProbe);
    try { entry.instance?.destroy(); } catch (_) {}
    entry.canvas?.remove();
    if (entry.canvas) entry.canvas.width = entry.canvas.height = 0;
    entry.instance = null;
  }
  function invalidate() {
    showPoster();
    if (active) { release(active); active = null; }
    // The frozen runtime cannot cancel rig/decode promises. Do not start a
    // second load until the first settles. A detached pending canvas never
    // starts RAF; destroy again after ready to close its late ImageBitmaps.
    if (pending) { pending.cancelled = true; pending.canvas?.remove(); }
  }
  function loadRuntime() {
    if (runtimeLoad) return runtimeLoad;
    runtimeLoad = new Promise((resolve,reject) => {
      const script = document.createElement("script");
      script.src = base + "runtime/living-hero-runtime.js?v=a5141730";
      script.async = true;
      script.onload = () => window.AlphaLivingHero?.version === "1.0.0" ? resolve(window.AlphaLivingHero) : reject(new Error("runtime version"));
      script.onerror = () => reject(new Error("runtime unavailable"));
      document.head.append(script);
    });
    return runtimeLoad;
  }
  function position(entry) {
    const rect = hero.getBoundingClientRect(), parent = tap.getBoundingClientRect();
    if (!rect.width || !rect.height || !parent.width || !parent.height) return false;
    // Reuse the rendered poster's center/bottom and height, keeping the rig's
    // natural aspect ratio. Respect the current portrait crop and 90% max width.
    const posterScale = Math.min(rect.width / hero.naturalWidth, rect.height / hero.naturalHeight);
    const height = Math.min(hero.naturalHeight * posterScale, parent.width * 0.9 / entry.ratio);
    const width = height * entry.ratio;
    if (!height || !width) return false;
    Object.assign(entry.canvas.style,{
      left: (rect.left + rect.width/2 - parent.left - width/2) + "px",
      top: (rect.bottom - parent.top - height) + "px",
      width: width + "px", height: height + "px"
    });
    return true;
  }
  async function mount(target) {
    const entry = { target, cancelled:false, instance:null, canvas:null };
    pending = entry;
    try {
      const runtime = await loadRuntime();
      if (entry.cancelled || !same(target,desired())) return;
      const canvas = document.createElement("canvas");
      entry.canvas = canvas;
      canvas.setAttribute("aria-hidden","true");
      canvas.dataset.ahLivingCanvas = target.key;
      Object.assign(canvas.style,{position:"absolute",pointerEvents:"none",visibility:"hidden",display:"block"});
      tap.insertBefore(canvas,root.querySelector("[data-lh-neutral]"));
      entry.instance = runtime.mount({ canvas, skinDir:base+"skins/"+target.key,
        emissive:true, autoStart:false, respectMediaQuery:true, dpr:Math.min(window.devicePixelRatio || 1,mobileLayout() ? 1 : 2) });
      await entry.instance.ready;
      const metrics = entry.instance.getMetrics(), rig = entry.instance.getRig();
      // A rejected Promise.all in the immutable runtime may leave sibling
      // decodes settling. Fail closed for this document, never stack retries.
      if (metrics.error) { faulted = true; throw new Error("load failed"); }
      if (entry.cancelled || !same(target,desired())) return;
      if (metrics.error || !metrics.ready || rig?.skinId !== target.key || !rig?.canvas?.width || !rig?.canvas?.height) throw new Error("rig invalid");
      // Dominion needs a decoded cinematic cape. Static poster is safer than
      // an unsupported animated <img> drawn into Canvas2D on older WebViews.
      if (rig.assets?.sequence && metrics.sequenceFramesDecoded !== rig.assets.sequence.frameCount) throw new Error("sequence unavailable");
      entry.ratio = rig.canvas.width / rig.canvas.height;
      if (!position(entry)) throw new Error("hero geometry unavailable");
      active = entry;
      canvas.style.visibility = "visible";
      entry.instance.start();
      tap.setAttribute("data-ah-living-rendered","");
      // One bounded post-mount measurement; a slow device keeps its poster.
      // No continuous sampling, no extra animation loop or retry storm.
      if (mobileLayout()) entry.budgetProbe = setTimeout(() => {
        if (active !== entry || !same(target, desired())) return;
        const sample = entry.instance.getMetrics();
        if (sample.totalFrames < 15 || sample.avgDrawMs > 12 || (sample.fps > 0 && sample.fps < 15)) {
          faulted = true;
          invalidate();
        }
      }, 3000);
    } catch (_) {
      if (active === entry) active = null;
      faulted = true;
      if (!entry.cancelled && same(target,desired())) {
        showPoster();
      }
    } finally {
      if (active !== entry) release(entry);
      if (pending === entry) pending = null;
      // If a different authoritative appearance arrived during the load,
      // allow its one new attempt; never retry a failing snapshot on polling.
      schedule();
    }
  }
  function sync() {
    const target = desired();
    if (!target) {
      invalidate();
      return;
    }
    if (active && same(active.target,target)) {
      if (!position(active)) invalidate();
      return;
    }
    if (active || (pending && !same(pending.target,target))) invalidate();
    if (faulted || pending) return;
    void mount(target);
  }
  function schedule() {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; sync(); });
  }
  const observer = new MutationObserver(schedule);
  observer.observe(root,{attributes:true,attributeFilter:["data-open","data-home-view","inert","style","class"]});
  observer.observe(stage,{attributes:true,attributeFilter:["data-art","data-body"]});
  observer.observe(hero,{attributes:true,attributeFilter:["src","hidden"]});
  observer.observe(document.body,{attributes:true,attributeFilter:["class"]});
  observer.observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
  const map = document.getElementById("mapBack");
  if (map) observer.observe(map,{attributes:true,attributeFilter:["style","class","inert","hidden"]});
  const home = root.querySelector("#ahnHubScroll");
  if (home) observer.observe(home,{attributes:true,attributeFilter:["inert","hidden","style"]});
  if (window.ResizeObserver) {
    const resize = new ResizeObserver(schedule);
    resize.observe(tap); resize.observe(hero);
  } else window.addEventListener("resize",schedule);
  hero.addEventListener("load",schedule);
  hero.addEventListener("error",schedule);
  media?.addEventListener?.("change",schedule);
  navigator.connection?.addEventListener?.("change",schedule);
  window.addEventListener("storage",schedule);
  window.addEventListener("popstate",schedule);
  window.addEventListener("ah:profile-updated",schedule);
  window.addEventListener("ah:hero-return",schedule);
  window.addEventListener("ah:session-state-changed",sync);
  document.addEventListener("visibilitychange",sync);
  window.addEventListener("pagehide",() => { suspended = true; invalidate(); });
  window.addEventListener("pageshow",() => { suspended = false; schedule(); });
  schedule();
}());
