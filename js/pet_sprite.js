// js/pet_sprite.js
// Lightweight animated pet spritesheet renderer with static image fallback.
(function (global) {
  const STATES = ["idle", "walk", "attack", "hurt", "victory", "sleep"];
  // Opt-in format from the Pet Motion pilot. Legacy sheets still use numeric rows.
  function timedClips(rows, cols) {
    const result = {};
    for (const name of ["idle", "attack", "hurt", "dodge", "defeat", "victory"]) {
      const spec = rows[name];
      if (!spec && (name === "defeat" || name === "victory")) continue;
      if (!spec || ![spec.row, spec.frames, spec.fps].every(Number.isInteger)
          || spec.row < 0 || spec.row > 16 || spec.frames < 1 || spec.frames > cols
          || spec.fps < 1 || spec.fps > 30) return null;
      const hold = spec.leadFrames ?? 0;
      if (!Number.isInteger(hold) || hold < 0 || hold > 4 || (name==="idle" && hold !== 0)) return null;
      result[name] = {row:spec.row,frames:spec.frames,fps:spec.fps,hold,loop:name==="idle",holdLast:name==="defeat" || name==="victory"};
    }
    return result;
  }

  function toNum(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  }

  function spriteMeta(pet) {
    if (!pet || typeof pet !== "object") return null;
    const meta = pet.sprite || pet.spriteMeta || pet.sprite_meta || pet.animatedSprite || null;
    return meta && typeof meta === "object" ? meta : null;
  }

  function spriteUrl(pet) {
    return String(
      pet?.spriteSheetUrl ||
      pet?.sprite_sheet_url ||
      pet?.spritesheetUrl ||
      pet?.spriteSheet ||
      ""
    ).trim();
  }

  // Static art identity only; no display name, ID, or image URL inference.
  const BASE_ICY_WOLF_PORTRAIT = "/images/pet_motion/v2/icywolf-master-1.webp";
  function baseIcyWolfPortrait(pet) {
    const identity = [pet?.species, pet?.pet_key, pet?.type, pet?.petType].filter(key => typeof key === "string" && key);
    return identity.length && identity.every(key => key === "icywolf" || key === "icywolf_pet")
      ? BASE_ICY_WOLF_PORTRAIT : "";
  }

  function staticUrl(pet, opts) {
    return String(
      opts?.fallbackUrl ||
      pet?.img ||
      pet?.icon ||
      pet?.pet_img ||
      pet?.pet_icon ||
      pet?.image ||
      ""
    ).trim();
  }

  function hasSprite(pet) {
    const url = spriteUrl(pet);
    const meta = spriteMeta(pet);
    const rows = meta?.rows || {};
    return !!(
      url &&
      meta &&
      toNum(meta.frameW, 0) &&
      toNum(meta.frameH, 0) &&
      toNum(meta.cols, 0) &&
      typeof rows === "object" &&
      Object.prototype.hasOwnProperty.call(rows, "idle")
    );
  }

  function setCrisp(el) {
    if (!el || !el.style) return;
    el.style.imageRendering = "pixelated";
  }

  function makeFallback(pet, opts) {
    const url = staticUrl(pet, opts);
    const fallback = document.createElement(url ? "img" : "div");
    fallback.className = "petSpriteFallback";
    if (url) {
      fallback.alt = opts?.alt || pet?.name || "pet";
      fallback.decoding = "async";
      fallback.loading = opts?.loading || "lazy";
      fallback.referrerPolicy = "no-referrer";
      fallback.src = url;
      fallback.onerror = () => {
        fallback.removeAttribute("src");
        fallback.style.display = "none";
      };
    }
    return fallback;
  }

  function create(pet, opts = {}) {
    const meta = spriteMeta(pet) || {};
    const rows = meta.rows || {};
    const frameW = toNum(meta.frameW, 0);
    const frameH = toNum(meta.frameH, 0);
    const cols = Math.max(1, Math.floor(toNum(meta.cols, 1)));
    const fps = Math.max(1, toNum(opts.fps ?? meta.fps, 8));
    const url = spriteUrl(pet);
    const clips = opts.timedClips === true && timedClips(rows, cols);
    const initialState = STATES.includes(opts.state) ? opts.state : "idle";
    const reduce = clips && global.matchMedia?.("(prefers-reduced-motion: reduce)");
    const eligible = () => !clips || (!document.hidden && !reduce?.matches
      && !document.documentElement.classList.contains("ah-perf-lite"));
    let visible = true;
    let disposed = false, parked = false;

    const wrap = document.createElement("div");
    wrap.className = opts.className || "petSprite";
    wrap.dataset.petSprite = "1";
    wrap.style.position = wrap.style.position || "relative";
    wrap.style.display = wrap.style.display || "inline-flex";
    wrap.style.alignItems = wrap.style.alignItems || "center";
    wrap.style.justifyContent = wrap.style.justifyContent || "center";
    wrap.style.overflow = wrap.style.overflow || "hidden";
    if (opts.mirror) wrap.style.transform = "scaleX(-1)";
    if (clips) wrap.dataset.petTimedClips = "1";

    const canvas = document.createElement("canvas");
    canvas.className = "petSpriteCanvas";
    canvas.width = frameW || 1;
    canvas.height = frameH || 1;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.objectFit = "contain";
    canvas.style.display = "none";
    if (!clips) setCrisp(canvas);

    const fallback = makeFallback(pet, opts);
    fallback.style.width = "100%";
    fallback.style.height = "100%";
    fallback.style.objectFit = "contain";
    if (!clips) setCrisp(fallback);

    wrap.appendChild(canvas);
    wrap.appendChild(fallback);

    const ctx = canvas.getContext("2d");
    if (ctx) ctx.imageSmoothingEnabled = false;

    const image = new Image();
    image.crossOrigin = opts.crossOrigin || "anonymous";
    image.decoding = "async";
    image.referrerPolicy = "no-referrer";

    let raf = 0;
    let frame = 0;
    let state = initialState;
    let ready = false;
    let failed = false;
    let last = 0;

    function rowFor(nextState) {
      const key = STATES.includes(nextState) ? nextState : "idle";
      const row = rows[key];
      return Number.isFinite(Number(row)) ? Number(row) : Number(rows.idle || 0);
    }

    function showFallback() {
      canvas.style.display = "none";
      fallback.style.display = "";
      opts.onClipFrame?.("idle",0);
    }

    function showCanvas() {
      fallback.style.display = "none";
      canvas.style.display = "block";
    }

    function draw() {
      if (!ready || failed || !ctx || !frameW || !frameH) return;
      const row = clips ? clips[state].row : rowFor(state);
      const cell = clips ? Math.max(0, frame - clips[state].hold) : frame;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, frameW, frameH);
      ctx.drawImage(
        image,
        cell * frameW,
        row * frameH,
        frameW,
        frameH,
        0,
        0,
        frameW,
        frameH
      );
      opts.onClipFrame?.(state,cell);
    }

    function tick(ts) {
      if (!ready || failed || disposed || !visible || !eligible() || parked) {
        raf = 0;
        if (clips && !disposed) showFallback();
        return;
      }
      if (!clips) {
        if (!last || (ts - last) >= 1000 / fps) {
          frame = (frame + 1) % cols;
          draw();
          last = ts;
        }
        raf = global.requestAnimationFrame(tick);
        return;
      }
      const clip = clips[state];
      const delay = 1000 / clip.fps;
      if (!last) last = ts;
      const steps = Math.floor((ts - last) / delay);
      if (steps > 0) {
        if (!clip.loop && frame + steps >= clip.frames + clip.hold) {
          if(clip.holdLast){ park(state,clip.frames-1); return; }
          state = "idle";
          frame = 0;
        } else frame = (frame + steps) % (clip.frames + clip.hold);
        draw();
        last += steps * delay;
      }
      raf = global.requestAnimationFrame(tick);
    }

    function start() {
      if (raf || failed || !ready || disposed || !visible || !eligible() || parked) return;
      draw();
      raf = global.requestAnimationFrame(tick);
    }

    function stop() {
      if (!raf) return;
      global.cancelAnimationFrame(raf);
      raf = 0;
    }

    function play(nextState) {
      parked = false;
      state = (clips ? Object.hasOwn(clips,nextState) : STATES.includes(nextState)) ? nextState : "idle";
      frame = 0;
      last = opts.onClipFrame ? global.performance.now() : 0;
      draw();
      start();
      return api;
    }

    // Match the contact artwork to the existing authoritative replay timeout
    // without changing event scheduling or pushing a new combat action.
    function syncClipFrame(name, cell) {
      if (!clips || !opts.onClipFrame || disposed || !eligible() || !visible || !ready || state!==name) return;
      const limit=clips[name].frames-1;
      if (!Number.isInteger(cell) || cell<0 || cell>limit || frame>cell+clips[name].hold) return;
      frame=cell+clips[name].hold;
      last=global.performance.now();
      draw();
    }

    function park(nextState, cell) {
      if (!clips || disposed) return;
      if (Object.hasOwn(clips,nextState) && Number.isInteger(cell)){
        state = nextState;
        frame = Math.min(Math.max(cell,0),clips[state].frames-1) + clips[state].hold;
        last = 0;
      }
      parked = true;
      stop();
      if (eligible() && visible && ready && !failed) draw();
    }

    function refresh() {
      if (!ready || failed || disposed || !clips) return;
      if (eligible() && visible) { showCanvas(); last = 0; if (parked) draw(); else start(); }
      else { stop(); showFallback(); }
    }
    const visibility = clips && global.IntersectionObserver && new global.IntersectionObserver(entries => {
      // A hidden mount and its visible layout can arrive in the same batch.
      visible = Boolean(entries[entries.length - 1]?.isIntersecting);
      refresh();
    });
    const lite = clips && global.MutationObserver && new global.MutationObserver(refresh);
    if (clips) {
      visibility && visibility.observe(wrap);
      lite && lite.observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
      reduce?.addEventListener?.("change",refresh);
      document.addEventListener("visibilitychange",refresh);
    }
    function destroy() {
      disposed = true;
      visibility && visibility.disconnect();
      lite && lite.disconnect();
      reduce?.removeEventListener?.("change",refresh);
      if (clips) document.removeEventListener("visibilitychange",refresh);
      stop();
      image.onload = null;
      image.onerror = null;
      try { wrap.remove(); } catch (_) {}
    }

    const api = {
      el: wrap,
      canvas,
      fallback,
      play,
      syncClipFrame,
      park,
      destroy,
      get state() { return state; },
      get ready() { return ready; },
      get failed() { return failed; }
    };

    wrap.__petSprite = api;

    if (!ctx) {
      failed = true;
      showFallback();
      return api;
    }

    if (!url || !hasSprite(pet)) {
      failed = true;
      showFallback();
      return api;
    }

    image.onload = () => {
      ready = true;
      failed = false;
      if (clips) refresh();
      else { showCanvas(); play(state); }
    };
    image.onerror = () => {
      failed = true;
      ready = false;
      stop();
      showFallback();
    };
    image.src = url;

    return api;
  }

  function mount(container, pet, opts = {}) {
    if (!container) return null;
    const api = create(pet, opts);
    try {
      if (opts.clear !== false) container.textContent = "";
      container.appendChild(api.el);
    } catch (_) {
      return null;
    }
    return api;
  }

  function replace(target, pet, opts = {}) {
    if (!target || !hasSprite(pet)) return null;
    const api = create(pet, opts);
    try {
      target.replaceWith(api.el);
    } catch (_) {
      return null;
    }
    return api;
  }

  global.PetSprite = {
    STATES: STATES.slice(),
    supportsTimedClips: true,
    baseIcyWolfPortrait,
    hasSprite,
    create,
    mount,
    replace
  };
})(window);
