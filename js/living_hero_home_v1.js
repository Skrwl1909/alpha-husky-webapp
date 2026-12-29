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
  // Frozen, verified V2 runtime geometry; source fallback alpha bounds and
  // anchored leg layers, with the handoff's per-skin calibrated scales.
  // This is presentation metadata only; equipped appearance stays authoritative.
  const fullBody = Object.freeze({believe_holder:{"bbox":[165,37,474,754],"footCenter":0.465625,"footWidth":0.409375,"groundY":753,"scale":1.18,"wave":"wave_b"},biohazard:{"bbox":[188,37,451,754],"footCenter":0.492969,"footWidth":0.354687,"groundY":753,"scale":1.2,"wave":"wave_b"},bloodmoon_whisper:{"bbox":[172,37,467,754],"footCenter":0.464844,"footWidth":0.364063,"groundY":753,"scale":1.19,"wave":"wave_a"},blue_moon_hunter:{"bbox":[90,37,550,754],"footCenter":0.471094,"footWidth":0.479687,"groundY":753,"scale":1.13,"wave":"wave_b"},dominion_alpha:{"bbox":[70,37,569,754],"footCenter":0.457813,"footWidth":0.48125,"groundY":753,"scale":1.12,"wave":"wave_b"},frostborn:{"bbox":[182,37,458,754],"footCenter":0.460938,"footWidth":0.346875,"groundY":753,"scale":1.2,"wave":"wave_b"},ghost_ledger_alpha:{"bbox":[146,37,494,754],"footCenter":0.4625,"footWidth":0.365625,"groundY":753,"scale":1.16,"wave":"wave_b"},hearthkeeper:{"bbox":[170,34,470,754],"footCenter":0.482812,"footWidth":0.325,"groundY":753,"scale":1.2,"wave":"reference"},iron_howler:{"bbox":[174,37,466,754],"footCenter":0.48125,"footWidth":0.396875,"groundY":753,"scale":1.2,"wave":"wave_a"},lunarhowl:{"bbox":[143,37,496,754],"footCenter":0.428125,"footWidth":0.359375,"groundY":753,"scale":1.17,"wave":"wave_b"},pack_recruiter:{"bbox":[142,37,497,754],"footCenter":0.466406,"footWidth":0.423438,"groundY":753,"scale":1.16,"wave":"wave_b"},pack_veteran:{"bbox":[155,37,485,754],"footCenter":0.465625,"footWidth":0.434375,"groundY":753,"scale":1.18,"wave":"wave_a"},raider_warlord:{"bbox":[138,37,502,754],"footCenter":0.403125,"footWidth":0.371875,"groundY":753,"scale":1.16,"wave":"wave_b"},shardborn_wardener:{"bbox":[111,37,528,754],"footCenter":0.428906,"footWidth":0.451562,"groundY":753,"scale":1.14,"wave":"wave_b"},shardglass:{"bbox":[186,37,453,754],"footCenter":0.465625,"footWidth":0.35,"groundY":753,"scale":1.2,"wave":"wave_b"},token_supporter:{"bbox":[132,37,508,754],"footCenter":0.452344,"footWidth":0.407813,"groundY":753,"scale":1.16,"wave":"wave_b"},unbroken_alpha:{"bbox":[164,37,475,754],"footCenter":0.484375,"footWidth":0.40625,"groundY":753,"scale":1.18,"wave":"wave_b"},vault_warden_alpha:{"bbox":[164,37,476,754],"footCenter":0.46875,"footWidth":0.415625,"groundY":753,"scale":1.18,"wave":"wave_b"}});
  // Measured from the exact per-skin locked legs layer (alpha >35 near each sole).
  const soles = Object.freeze({"believe_holder":[[215.0,735,97],[394.5,753,68]],"biohazard":[[229.5,753,56],[401.5,753,54]],"bloodmoon_whisper":[[210.5,732,60],[387.0,753,53]],"blue_moon_hunter":[[177.5,734,60],[370.0,753,49]],"dominion_alpha":[[177.5,733,78],[411.0,753,71]],"frostborn":[[217.0,728,67],[373.5,753,60]],"ghost_ledger_alpha":[[212.0,736,65],[384.0,753,55]],"hearthkeeper":[[233.5,753,58],[383.5,742,58]],"iron_howler":[[211.5,752,62],[403.5,753,60]],"lunarhowl":[[187.5,746,58],[361.0,753,55]],"pack_recruiter":[[200.5,737,76],[398.5,753,68]],"pack_veteran":[[196.0,730,75],[402.0,753,69]],"raider_warlord":[[174.5,730,72],[344.5,753,62]],"shardborn_wardener":[[172.5,737,84],[379.5,753,76]],"shardglass":[[215.0,737,57],[384.5,753,50]],"token_supporter":[[221.0,747,123],[381.0,753,77]],"unbroken_alpha":[[216.5,731,74],[406.5,753,66]],"vault_warden_alpha":[[204.5,725,82],[391.5,753,74]]});
  const first = root.querySelector(".lh-first-view");
  const hasFullBody = key => Object.hasOwn(fullBody,key);
  function fullBodyEnabled(key) {
    if (!hasFullBody(key)) return false;
    const q = new URLSearchParams(location.search);
    if (q.get("livingHeroV2") === "0") return false;
    if (key === "hearthkeeper") {
      if (q.get("hearthLiving") === "0") return false;
      if (q.get("hearthLiving") === "1") return true;
      try { const setting = localStorage.getItem("alpha_hearth_living"); return setting === null || setting === "1"; } catch (_) { return false; }
    }
    if (q.get("livingHeroV2") === "1") return true;
    // Preserve explicit skin/wave inspection selectors; ordinary Home is ON.
    if (q.has("livingHeroSkin") || q.get("livingHeroWaveA") === "1" || q.get("livingHeroWaveB") === "1") {
      return q.get("livingHeroSkin") === key ||
        (q.get("livingHeroWaveA") === "1" && fullBody[key].wave === "wave_a") ||
        (q.get("livingHeroWaveB") === "1" && fullBody[key].wave === "wave_b");
    }
    return true;
  }
  function lightMode() {
    if (first?.dataset.bloodAtmosphere === "true") return "blood_moon";
    return ["day","dawn"].includes(first?.dataset.atmosphere) ? "day" : "night";
  }
  const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const qualityKey="ah_home_quality_v1";
  const qualitySelect=document.getElementById("ahHomeQuality");
  function qualityMode() {
    try { return localStorage.getItem(qualityKey)==="lite" ? "lite" : "full"; }
    catch (_) { return "full"; }
  }
  function syncQualityControl() { if (qualitySelect) qualitySelect.value=qualityMode(); }

  const runtimeLoads = new Map(), faulted = new Set(), failedTargets = new Set();
  let active = null, pending = null, fallback = null;
  let suspended = false, queued = false;
  const style = document.createElement("style");
  style.textContent = "#hubBack .lh-hero-tap[data-ah-living-rendered] > img[data-lh-hero], #hubBack .lh-hero-tap[data-ah-living-fallback-ready] > img[data-lh-hero] {opacity:0 !important;}"+
    "#hubBack [data-ah-full-body-layout] img[data-ah-living-fallback] {position:absolute!important;max-width:none!important;max-height:none!important;transform:none!important;margin:0!important;object-fit:fill!important;mask-image:none!important; -webkit-mask-image:none!important;}"+
    "#hubBack [data-ah-full-body-layout] .lh-hero-tap {mask-image:none!important; -webkit-mask-image:none!important;}"+
    "#hubBack [data-ah-full-body-layout] .lh-hero-tap::before {content:none!important;}"+
    "#hubBack.ah-living-hero-v1 [data-ah-living-full-body] .lh-hero-tap, #hubBack.ah-living-hero-v1 [data-ah-living-full-body] canvas[data-ah-living-canvas] {mask-image:none!important;-webkit-mask-image:none!important;}"+
    "#hubBack.ah-living-hero-v1 [data-ah-living-full-body] .lh-hero-tap::before {content:none;}";
  style.textContent += "#hubBack.ah-living-hero-v1[data-home-view=hero] .lh-first-view:has([data-ah-full-body-layout]) {height:max(390px,100cqh);min-height:100%;box-sizing:border-box;}"+
    "#hubBack.ah-living-hero-v1[data-home-view=hero] .lh-first-view:has([data-ah-full-body-layout]) .lh-hero-stage {flex:1 1 auto;min-height:190px;max-height:none;}"+
    "#hubBack.ah-living-hero-v1[data-home-view=hero] .lh-first-view:has([data-ah-full-body-layout]) .aws-signal:not([hidden]) {flex:0 0 auto;}"+
    "#hubBack.ah-living-hero-v1[data-home-view=hero] [data-ah-full-body-layout] .lh-character-hint {z-index:4;}"+
    "#hubBack [data-ah-full-body-layout] .lh-hero-tap[data-ah-living-fallback-ready] .lh-hero-neutral {display:none!important;}"+
    "#hubBack.ah-living-hero-v1[data-home-view=hero] .lh-first-view:has([data-ah-full-body-layout])::before {background-image:linear-gradient(180deg,#13253299 0%,#07121818 10%,transparent 18%,transparent 67%,#07121850 86%,#071218a8 100%),var(--lh-light,none),var(--lh-world);}";
  document.head.append(style);

  function enabled() {
    const query = new URLSearchParams(location.search).get("livingHero");
    if (query === "0") return false;
    if (query === "1") return true;
    try { const setting = localStorage.getItem("ah_living_hero"); return setting === null || setting === "1"; } catch (_) { return false; }
  }
  function same(a,b) {
    return !!a && !!b && a.key === b.key && a.variant === b.variant && a.src === b.src && a.uid === b.uid && a.quality === b.quality &&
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
  // Layout and fallback are identity-bound even while the ordinary poster is
  // loading. Reduced motion / budget fallback retain the same verified V2 geometry;
  // explicit V2 OFF remains the old approved static/V1 path.
  function resolveTarget() {
    if (!enabled() || suspended || document.hidden ||
        document.body.matches(".ah-callsign-open,.ah-awakening-open,.ah-oath-open,.ah-fs2-open") ||
        !document.body.classList.contains("ah-home-active") ||
        root.dataset.open !== "1" || root.dataset.homeView !== "hero" ||
        root.inert || stage.closest("[inert]") || !tap.getClientRects().length) return null;
    const identity = window.AHPlayerIdentity, record = identity?.currentRecord(), scope = identity?.privateScope();
    if (!record || !scope) return null;
    const art = identity.resolve(record,{variant:"fullBody",privateSelf:true});
    const src = identity.homePoster(art);
    if (!art?.verified || !src || hero.getAttribute("src") !== src) return null;
    const variant = fullBodyEnabled(art.skinKey) ? "v2" : supported.has(art.skinKey) ? "v1" : "";
    if (!variant) return null;
    if (art.skinKey === "hearthkeeper" && !identity.ownHearthArt(record,"fullBody")) return null;
    return { key: art.skinKey, variant, src, scope, quality: variant==="v2"?qualityMode():"full", uid: String(record.user_id ?? record.uid ?? record.id ?? window.Telegram?.WebApp?.initDataUnsafe?.user?.id ?? "") };
  }
  function desired() {
    if(media?.matches || constrained())return null;
    const t=resolveTarget();
    if (!t) return null;
    // The old onboarding prompt covers the viewport with a dimmed/blurred
    // backdrop. Keep the canonical full-body static layout visible behind
    // it; only the animated V2 canvas is unnecessary while the prompt is up.
    const ob=document.getElementById("obBack");
    if (t.variant==="v2" && document.body.classList.contains("ob-lock") &&
        ob && !ob.hidden && ob.style.display!=="none") return null;
    if (t.variant==="v2") return t;
    if(stage.dataset.art !== "ready" || hero.hidden || !hero.complete || !hero.naturalWidth || !hero.naturalHeight || !hero.getClientRects().length || getComputedStyle(hero).visibility !== "visible") return null;
    return t;
  }
  function showPoster() {
    tap.removeAttribute("data-ah-living-rendered");stage.removeAttribute("data-ah-living-full-body");
    if(fallback?.ready)fallback.img.style.visibility="visible";
  }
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
  function loadRuntime(variant) {
    if (runtimeLoads.has(variant)) return runtimeLoads.get(variant);
    const promise = new Promise((resolve,reject) => {
      const script = document.createElement("script");
      const v2 = variant === "v2";
      script.src = base + (v2 ? "runtime/living-hero-runtime-v2.js?v=home-quality-settings-v1" : "runtime/living-hero-runtime.js?v=a5141730");
      script.async = true;
      const expected = v2 ? "2.0.0" : "1.0.0";
      script.onload = () => window.AlphaLivingHero?.version === expected ? resolve(window.AlphaLivingHero) : reject(new Error("runtime version"));
      script.onerror = () => reject(new Error("runtime unavailable"));
      document.head.append(script);
    });
    runtimeLoads.set(variant,promise);
    return promise;
  }
  function fullBodyGeometry(key) {
    const g=fullBody[key], [x0,y0,x1,y1]=g.bbox, parent=tap.getBoundingClientRect();
    if (!(parent.width>0 && parent.height>0))return null;
    // The stage now occupies the actual scene (excluding an existing objective
    // strip), rather than a fixed 600px art box with a detached dark floor.
    // Anchor the authored sole line immediately above the existing CTA/pills.
    const ground = parent.height-Math.max(22,Math.min(36,parent.height*.044));
    const topClear=Math.max(46,parent.height*.05);
    const maxWidth=parent.width*.956;
    const px=Math.min((ground-topClear)/(g.groundY-y0),maxWidth/(x1-x0),parent.height*.86*g.scale/800);
    if(!(px>0))return null;
    return {px,left:parent.width/2-(x0+x1)/2*px,top:ground-g.groundY*px,width:640*px,height:800*px,ground};
  }
  function applyGeometry(node,geo) {
    Object.assign(node.style,{left:geo.left+"px",top:geo.top+"px",width:geo.width+"px",height:geo.height+"px"});
  }
  function renderContact(entry,geo) {
    // Tiny contact pools follow EACH locked sole, not the overall cloak/atlas.
    // Same geometry for static and animated rendering; no extra animation loop.
    for (let i=0;i<entry.shadows.length;i++) {
      const [cx,cy,w]=soles[entry.target.key][i], node=entry.shadows[i];
      const width=Math.max(18,w*geo.px*1.45),height=Math.max(7,Math.min(16,w*geo.px*.28));
      Object.assign(node.style,{left:(geo.left+cx*geo.px-width/2)+"px",top:(geo.top+cy*geo.px-height*.42)+"px",width:width+"px",height:height+"px"});
    }
  }
  function releaseFallback() {
    if(fallback) {
      fallback.img.remove();fallback.contact.remove();fallback=null;
    }
    tap.removeAttribute("data-ah-living-fallback-ready");stage.removeAttribute("data-ah-full-body-layout");
  }
  function syncFallback(target) {
    if(target?.variant!=="v2"){releaseFallback();return;}
    if(!fallback || !same(fallback.target,target)) {
      releaseFallback();
      stage.setAttribute("data-ah-full-body-layout","");
      const img=document.createElement("img");
      img.setAttribute("aria-hidden","true");img.alt="";img.decoding="async";
      img.dataset.ahLivingFallback=target.key;
      img.dataset.ahLivingFullBody="";
      const g=fullBody[target.key];img.dataset.ahLivingGroundY=String(g.groundY/800);
      img.dataset.ahLivingFootCenter=String(g.footCenter);img.dataset.ahLivingFootWidth=String(g.footWidth);
      Object.assign(img.style,{position:"absolute",visibility:"hidden",pointerEvents:"none"});
      const contact=document.createElement("span");contact.setAttribute("aria-hidden","true");contact.dataset.ahHeroContact="";
      Object.assign(contact.style,{position:"absolute",inset:"0",pointerEvents:"none"});
      const shadows=soles[target.key].map(()=>{const el=document.createElement("span");Object.assign(el.style,{position:"absolute",background:"radial-gradient(ellipse,rgba(1,4,7,.86) 0%,rgba(2,6,10,.60) 36%,rgba(2,6,10,.23) 64%,transparent 78%)",borderRadius:"50%"});contact.append(el);return el;});
      fallback={target,img,contact,shadows,ready:false};
      const entry=fallback;
      tap.insertBefore(contact,hero);tap.insertBefore(img,root.querySelector("[data-lh-neutral]"));
      img.addEventListener("load",()=>{if(fallback===entry && same(entry.target,resolveTarget())){entry.ready=true;schedule();}});
      img.addEventListener("error",()=>{if(fallback===entry){entry.error=true;schedule();}});
      img.src=base+"skins_v2/"+target.key+"/"+target.key+"_static_fallback.webp";
    }
    const geo=fullBodyGeometry(target.key);
    if(!geo)return;
    applyGeometry(fallback.img,geo);renderContact(fallback,geo);
    const canonicalReady=stage.dataset.art==="ready";
    const ready=fallback.ready&&fallback.img.naturalWidth===640&&fallback.img.naturalHeight===800;
    fallback.contact.style.visibility=ready||active?"visible":"hidden";
    if(ready) {
      fallback.img.style.visibility=active&&same(active.target,target)?"hidden":"visible";
      tap.setAttribute("data-ah-living-fallback-ready","");
      // The dedicated static layout is already the correct verified appearance
      // even if remote canonical poster has not arrived; keep neutral suppressed.
      stage.querySelector("[data-lh-neutral]").hidden=true;
    } else if(!canonicalReady) tap.removeAttribute("data-ah-living-fallback-ready");
  }
  function position(entry) {
    if (entry.target.variant === "v2") {
      const geo=fullBodyGeometry(entry.target.key);
      if(!geo)return false;
      applyGeometry(entry.canvas,geo);
      if(fallback&&same(fallback.target,entry.target))renderContact(fallback,geo);
      return true;
    }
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
      const runtime = await loadRuntime(target.variant);
      if (entry.cancelled || !same(target,desired())) return;
      const canvas = document.createElement("canvas");
      entry.canvas = canvas;
      canvas.setAttribute("aria-hidden","true");
      canvas.dataset.ahLivingCanvas = target.key;
      const v2 = target.variant === "v2";
      if (v2) {
        const g = fullBody[target.key];
        canvas.dataset.ahLivingFullBody = "";
        canvas.dataset.ahLivingGroundY = String(g.groundY/800);
        canvas.dataset.ahLivingFootCenter = String(g.footCenter);
        canvas.dataset.ahLivingFootWidth = String(g.footWidth);
      }
      Object.assign(canvas.style,{position:"absolute",pointerEvents:"none",visibility:"hidden",display:"block"});
      tap.insertBefore(canvas,root.querySelector("[data-lh-neutral]"));
      entry.light = lightMode();
      entry.instance = runtime.mount({ canvas, skinDir:base+(v2 ? "skins_v2/" : "skins/")+target.key,
        emissive:true, autoStart:false, ...(v2 ? {paused:true,lightMode:entry.light,renderFps:target.quality==="lite"?30:undefined,lowPerf:((Number(navigator.deviceMemory)||99)<=4 || (Number(navigator.hardwareConcurrency)||99)<=4)} : {}),
        respectMediaQuery:true, dpr:Math.min(window.devicePixelRatio || 1,mobileLayout() ? 1 : 2) });
      await entry.instance.ready;
      const metrics = entry.instance.getMetrics(), rig = v2 ? null : entry.instance.getRig();
      // A rejected Promise.all in the immutable runtime may leave sibling
      // decodes settling. Fail closed for this document, never stack retries.
      if (metrics.error) throw new Error("load failed");
      if (entry.cancelled || !same(target,desired())) return;
      if (metrics.error || !metrics.ready || (v2 ?
          metrics.skinId !== target.key || metrics.rigMode !== "full_body" ||
          canvas.width !== Math.round(640*Math.min(window.devicePixelRatio || 1,mobileLayout() ? 1 : 2)) ||
          canvas.height !== Math.round(800*Math.min(window.devicePixelRatio || 1,mobileLayout() ? 1 : 2)) :
          rig?.skinId !== target.key || !rig?.canvas?.width || !rig?.canvas?.height)) throw new Error("rig invalid");
      // Dominion needs a decoded cinematic cape. Static poster is safer than
      // an unsupported animated <img> drawn into Canvas2D on older WebViews.
      if (rig?.assets?.sequence && metrics.sequenceFramesDecoded !== rig.assets.sequence.frameCount) throw new Error("sequence unavailable");
      entry.ratio = v2 ? 640/800 : rig.canvas.width / rig.canvas.height;
      if (!position(entry)) throw new Error("hero geometry unavailable");
      active = entry;
      canvas.style.visibility = "visible";
      if (v2) entry.instance.setOptions({paused:false}); else entry.instance.start();
      if (v2) {
        stage.setAttribute("data-ah-living-full-body","");
        if(fallback&&same(fallback.target,target))fallback.img.style.visibility="hidden";
      }
      tap.setAttribute("data-ah-living-rendered","");
      // One bounded post-mount measurement; a slow device keeps its poster.
      // No continuous sampling, no extra animation loop or retry storm.
      if (mobileLayout()) entry.budgetProbe = setTimeout(() => {
        if (active !== entry || !same(target, desired())) return;
        const sample = entry.instance.getMetrics();
        if (sample.totalFrames < 15 || sample.avgDrawMs > 12 || (sample.fps > 0 && sample.fps < 15)) {
          faulted.add(target.variant);
          invalidate();
        }
      }, 3000);
    } catch (_) {
      if (active === entry) active = null;
      failedTargets.add(target.variant+":"+target.key);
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
    const layout=resolveTarget();
    if(active && !same(active.target,layout))invalidate();
    syncFallback(layout);
    const target = desired();
    if (!target) {
      invalidate();
      return;
    }
    if (active && same(active.target,target)) {
      if (target.variant === "v2") {
        const mode = lightMode();
        if (active.light !== mode) {
          active.light = mode;
          try { active.instance.setOptions({lightMode:mode}); } catch (_) { faulted.add(target.variant); invalidate(); return; }
        }
      }
      if (!position(active)) invalidate();
      return;
    }
    if (active || (pending && !same(pending.target,target))) invalidate();
    if (faulted.has(target.variant) || failedTargets.has(target.variant+":"+target.key) || pending) return;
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
  if (first) observer.observe(first,{attributes:true,attributeFilter:["data-atmosphere","data-blood-atmosphere"]});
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
  window.addEventListener("storage",()=>{syncQualityControl();schedule();});
  syncQualityControl();
  qualitySelect?.addEventListener("change",()=>{
    const requested=qualitySelect.value==="lite"?"lite":"full";
    try { localStorage.setItem(qualityKey,requested); } catch (_) {}
    syncQualityControl();
    schedule();
  });
  window.addEventListener("popstate",schedule);
  window.addEventListener("ah:profile-updated",schedule);
  window.addEventListener("ah:hero-return",schedule);
  window.addEventListener("ah:session-state-changed",sync);
  document.addEventListener("visibilitychange",sync);
  window.addEventListener("pagehide",() => { suspended = true; invalidate(); releaseFallback(); });
  window.addEventListener("pageshow",() => { suspended = false; schedule(); });
  schedule();
}());
