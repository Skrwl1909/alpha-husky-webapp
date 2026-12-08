// Shared pet atlas renderer. Server-provided legacy sheets and local art both use this path.
(function (global) {
  const STATES = ["idle", "walk", "attack", "hurt", "victory", "sleep", "defeat"];
  const live = new Map();
  const running = new Set();
  const reduced = global.matchMedia?.("(prefers-reduced-motion: reduce)");
  let timer = 0, timerDue = Infinity;

  const visibility = global.IntersectionObserver && new global.IntersectionObserver(entries => {
    for (const entry of entries) live.get(entry.target)?.visible(entry.isIntersecting);
  });
  // IntersectionObserver doesn't necessarily announce a removed element that was
  // already offscreen. Unregister it even on screens which use replaceChildren().
  const removals = global.MutationObserver && new global.MutationObserver(records => {
    if (records.some(record => record.removedNodes.length)) {
      for (const [el, entry] of live) if (!el.isConnected) entry.dispose();
    }
    if (records.some(record => record.type === "attributes" &&
      (record.target === document.documentElement || record.target === document.body))) refresh();
  });

  function wake() {
    if (!running.size) return;
    let until = Infinity;
    for (const instance of running) until = Math.min(until, instance.due);
    if (timer && timerDue <= until) return;
    if (timer) global.clearTimeout(timer);
    timerDue = until;
    timer = global.setTimeout(() => {
      timer = 0;
      timerDue = Infinity;
      const now = global.performance.now();
      for (const instance of running) if (now >= instance.due) instance.step(now);
      wake();
    }, Math.max(1, Math.ceil(until - global.performance.now())));
  }

  function pause(instance) {
    running.delete(instance);
    if (!running.size && timer) {
      global.clearTimeout(timer);
      timer = 0;
      timerDue = Infinity;
    }
  }

  function refresh() {
    for (const entry of live.values()) entry.refresh();
  }
  reduced?.addEventListener?.("change", refresh);
  document.addEventListener("visibilitychange", refresh);

  function int(value, min, max, otherwise = null) {
    const n = Number(value);
    return value != null && value !== "" && Number.isInteger(n) && n >= min && n <= max ? n : otherwise;
  }

  function speed(value, otherwise = 8) {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? Math.min(60, Math.max(1, n)) : otherwise;
  }

  function bundled(pet) {
    const keys = [pet?.resolvedPetKey, pet?.resolved_pet_key, pet?.pet_key, pet?.petKey, pet?.petType, pet?.type]
      .filter(value => typeof value === "string" && value.length > 0);
    const key = keys[0];
    if (!key) return null;
    const registry = global.AHPetMotionV2;
    if (registry && Object.hasOwn(registry, key)) {
      const entry = registry[key];
      // A stale base key must not mask an explicit different/evolved type.
      return keys.every(value => Object.hasOwn(registry, value) && registry[value] === entry) ? entry : null;
    }
    const legacy = global.AHPetMotionV1;
    return legacy && Object.hasOwn(legacy, key) ? legacy[key] : null;
  }

  function art(pet) { return bundled(pet) || pet; }

  function resolve(pet, opts) {
    const picture = art(pet);
    const meta = picture?.sprite || picture?.spriteMeta || picture?.sprite_meta || picture?.animatedSprite;
    const url = String(picture?.spriteSheetUrl || picture?.sprite_sheet_url || picture?.spritesheetUrl || picture?.spriteSheet || "").trim();
    const frameW = int(meta?.frameW, 1, 2048);
    const frameH = int(meta?.frameH, 1, 2048);
    const cols = int(meta?.cols, 1, 128);
    if (!url || !frameW || !frameH || !cols || !meta.rows || typeof meta.rows !== "object") return null;
    const fps = speed(opts?.fps ?? meta.fps);
    const clips = Object.create(null);
    for (const name of STATES) {
      const item = meta.rows[name];
      if (item == null) continue;
      const custom = typeof item === "object";
      const row = int(custom ? item.row : item, 0, 127);
      const frames = custom && item.frames != null ? int(item.frames, 1, cols) : cols;
      if (row == null || frames == null) return null;
      const next = custom && STATES.includes(item.next) ? item.next : null;
      const hold = custom && item.hold === true;
      clips[name] = {
        row, frames, fps: speed(opts?.fps ?? (custom ? item.fps : undefined), fps),
        next, hold, loop: custom && typeof item.loop === "boolean" ? item.loop : !next && !hold
      };
    }
    return clips.idle ? { url, frameW, frameH, clips, smooth: meta.style === "smooth" } : null;
  }

  function hasSprite(pet) {
    return !!resolve(pet);
  }

  function hasClip(pet, clip) {
    return !!resolve(pet)?.clips[clip];
  }

  function makeFallback(pet, opts) {
    const bundledArt = bundled(pet);
    const preferred = bundledArt?.previewIdleOnly ? bundledArt.fallbackUrl : "";
    const canonical = opts.fallbackUrl || pet?.img || pet?.icon || pet?.image;
    const url = String(preferred || opts.fallbackUrl || pet?.img || pet?.icon || pet?.pet_img || pet?.pet_icon || pet?.image || art(pet)?.fallbackUrl || "").trim();
    const fallback = document.createElement(url ? "img" : "div");
    fallback.className = "petSpriteFallback";
    if (url) {
      fallback.alt = opts.alt || pet?.name || "pet";
      fallback.decoding = "async";
      fallback.loading = opts.loading || "lazy";
      fallback.referrerPolicy = "no-referrer";
      fallback.src = url;
      fallback.onerror = () => {
        if (preferred && canonical && fallback.getAttribute("src") === preferred && preferred !== canonical) {
          fallback.src = canonical;
          return;
        }
        fallback.removeAttribute("src");
        fallback.style.display = "none";
      };
    }
    return fallback;
  }

  function create(pet, opts = {}) {
    const sheet = resolve(pet, opts);
    const frameW = sheet?.frameW || 1;
    const frameH = sheet?.frameH || 1;
    const wrap = document.createElement("div");
    wrap.className = opts.className || "petSprite";
    wrap.dataset.petSprite = "1";
    if (sheet?.smooth) wrap.dataset.petSpriteSmooth = "1";
    Object.assign(wrap.style, {
      position:"relative", display:"inline-flex", alignItems:"center",
      justifyContent:"center", overflow:"hidden"
    });
    if (opts.mirror) wrap.style.transform = "scaleX(-1)";

    const canvas = document.createElement("canvas");
    canvas.className = "petSpriteCanvas";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", opts.alt || pet?.name || "pet");
    canvas.width = frameW;
    canvas.height = frameH;
    const fallback = makeFallback(pet, opts);
    const liteAware = bundled(pet)?.previewIdleOnly === true;
    for (const el of [canvas, fallback]) {
      Object.assign(el.style, {
        width:"100%", height:"100%", objectFit:"contain",
        imageRendering: sheet?.smooth ? "auto" : "pixelated"
      });
    }
    canvas.style.display = "none";
    wrap.append(canvas, fallback);

    const ctx = sheet && visibility && removals && canvas.getContext("2d");
    let image, ready = false, failed = !ctx, disposed = false, visible = false, held = false;
    let state = STATES.includes(opts.state) ? opts.state : "idle";
    let frame = 0;

    function current() { return sheet.clips[state] || sheet.clips.idle; }
    function canAnimate() {
      const lite = liteAware && (document.documentElement.classList.contains("ah-perf-lite") ||
        document.body?.classList.contains("ah-perf-lite"));
      return !disposed && !failed && visible && wrap.isConnected && !document.hidden && !reduced?.matches && !lite;
    }
    function paint() {
      try {
        const clip = current();
        ctx.imageSmoothingEnabled = sheet.smooth;
        ctx.clearRect(0, 0, frameW, frameH);
        ctx.drawImage(image, frame * frameW, clip.row * frameH, frameW, frameH, 0, 0, frameW, frameH);
        return true;
      } catch (_) {
        failed = true;
        ready = false;
        entry.refresh();
        return false;
      }
    }

    function load() {
      image = new global.Image();
      image.crossOrigin = opts.crossOrigin || "anonymous";
      image.decoding = "async";
      image.referrerPolicy = "no-referrer";
      image.onload = () => {
        failed = !Object.values(sheet.clips).every(clip =>
          image.naturalWidth >= clip.frames * frameW && image.naturalHeight >= (clip.row + 1) * frameH);
        ready = !failed;
        entry.refresh();
      };
      image.onerror = () => {
        failed = true;
        entry.refresh();
      };
      image.src = sheet.url;
    }

    const entry = {
      due: 0,
      visible(value) { visible = value; this.refresh(); },
      step(now) {
        if (!canAnimate()) { this.refresh(); return; }
        const clip = current();
        if (frame + 1 < clip.frames) frame++;
        else if (clip.loop) frame = 0;
        else if (!clip.hold && clip.next && sheet.clips[clip.next]) { state = clip.next; frame = 0; }
        else { held = true; pause(this); return; }
        if (paint()) this.due = now + 1000 / current().fps;
      },
      refresh() {
        if (!canAnimate()) {
          pause(this);
          canvas.style.display = "none";
          if (fallback.hasAttribute("src")) fallback.style.display = "";
          // Interrupted one-shots never resume halfway through a stale event.
          if (sheet && ready && !held && !current().loop && !current().hold) { state = "idle"; frame = 0; held = false; }
          return;
        }
        if (!image) load();
        if (!ready || !paint()) return;
        fallback.style.display = "none";
        canvas.style.display = "block";
        if (!held && !running.has(this) && (current().frames > 1 || current().next)) {
          this.due = global.performance.now() + 1000 / current().fps;
          running.add(this);
          wake();
        }
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        pause(this);
        if (image) { image.onload = null; image.onerror = null; }
        visibility?.unobserve(wrap);
        live.delete(wrap);
        if (!live.size) removals?.disconnect();
      }
    };
    const api = {
      el: wrap, canvas, fallback,
      play(nextState, options = {}) {
        if (disposed) return api;
        state = STATES.includes(nextState) ? nextState : "idle";
        held = options.still === true;
        frame = held && sheet ? current().frames - 1 : 0;
        pause(entry);
        entry.refresh();
        return api;
      },
      supports(stateName) { return !!sheet?.clips[stateName]; },
      hasState(stateName) { return !!sheet?.clips[stateName]; },
      destroy() { entry.dispose(); wrap.remove(); },
      get state() { return state; },
      get ready() { return ready; },
      get failed() { return failed; }
    };
    wrap.__petSprite = api;
    if (sheet && ctx) {
      live.set(wrap, entry);
      visibility.observe(wrap);
      if (live.size === 1) {
        removals.observe(document, {childList:true, subtree:true});
        removals.observe(document.documentElement, {attributes:true, attributeFilter:["class"]});
        if (document.body) removals.observe(document.body, {attributes:true, attributeFilter:["class"]});
      }
    }
    return api;
  }

  function mount(container, pet, opts = {}) {
    if (!container) return null;
    const api = create(pet, opts);
    try {
      if (opts.clear !== false) container.textContent = "";
      container.appendChild(api.el);
    } catch (_) {
      api.destroy();
      return null;
    }
    return api;
  }

  function replace(target, pet, opts = {}) {
    if (!target || !hasSprite(pet)) return null;
    const api = create(pet, opts);
    try { target.replaceWith(api.el); }
    catch (_) { api.destroy(); return null; }
    return api;
  }

  global.PetSprite = {
    STATES: STATES.slice(), hasSprite, hasClip, hasBundled: pet => !!bundled(pet),
    staticPreview: pet => {
      const entry = bundled(pet);
      return entry?.previewIdleOnly ? entry.fallbackUrl : "";
    },
    facing: pet => {
      const direction = bundled(pet)?.sprite?.facing;
      return direction === "left" || direction === "right" ? direction : null;
    },
    create, mount, replace
  };
})(window);
