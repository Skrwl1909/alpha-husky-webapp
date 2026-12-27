/*!
 * Alpha Husky — Silhouette Aura & Environment Grounding Engine V1.1 (MIT License)
 * Zero-dependency Canvas2D engine:
 *  - Soft-diffusion silhouette glow (eliminates stepped neon rings / hard halos)
 *  - Day/Night adaptive contrast backing & blend calibration for all 8 canonical auras
 *  - Per-skin grounded contact shadow + architectural horizon bounce + subtle environmental rim
 *  - Every-frame 1:1 Living Hero silhouette sync (zero lag during breathing/ear/cloak motion)
 *  - Clean no-aura presentation, reduced-motion & low-perf fallbacks
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.AlphaSilhouetteAuraV11 = factory();
  }
}(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  function hexToRgba(hex, alpha) {
    if (!hex || hex[0] !== "#") return "rgba(120,210,255," + alpha + ")";
    var h = hex.length === 4
      ? hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3]
      : hex.slice(1, 7);
    var n = parseInt(h, 16);
    var r = (n >> 16) & 255;
    var g = (n >> 8) & 255;
    var b = n & 255;
    return "rgba(" + r + "," + g + "," + b + "," + alpha.toFixed(3) + ")";
  }

  function particleX() {
    // Favour organic shoulder-side drift, not a vertical wall or rectangle.
    // Most of the previous center-biased particles were hidden behind the hero.
    var edge=0.04+Math.random()*0.29;
    return Math.random()<0.5 ? edge : 1-edge;
  }

  function createParticles(count) {
    var list = [];
    for (var i = 0; i < count; i++) {
      list.push({
        x: particleX(),
        y: 0.08 + Math.random() * 0.84,
        vy: 0.065 + Math.random() * 0.115,
        vx: (Math.random() - 0.5) * 0.025,
        size: 0.9 + Math.random() * 1.65,
        phase: Math.random() * Math.PI * 2,
        life: Math.random()
      });
    }
    return list;
  }

  function getStandard() {
    return (typeof globalThis !== "undefined" && globalThis.AlphaSanctumStandard) ||
      (typeof window !== "undefined" && window.AlphaSanctumStandard) || null;
  }

  function mount(options) {
    var canvas = options.canvas;
    var ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) throw new Error("Canvas2D unavailable");
    var getSource = options.getSource;

    var state = {
      auraKey: options.auraKey || "alpha_signal_core",
      skinId: options.skinId || "iron_howler",
      timeMode: options.timeMode || "day", // "day" | "night" | "dawn" | "dusk"
      factionTint: options.factionTint || "#6fd4f7",
      reducedMotion: !!options.reducedMotion,
      lowPerf: !!options.lowPerf,
      running: false
    };

    // Compact offscreen buffers: bilinear upscale creates organic Gaussian-like falloff at 0 filter cost
    var silCanvas = document.createElement("canvas");
    var silCtx = silCanvas.getContext("2d", { alpha: true });
    var rimCanvas = document.createElement("canvas");
    var rimCtx = rimCanvas.getContext("2d", { alpha: true });
    var backCanvas = document.createElement("canvas");
    var backCtx = backCanvas.getContext("2d", { alpha: true });

    var particles = createParticles(22);
    var rafId = 0;
    var lastTs = 0;
    var simTime = 0;
    var frameCount = 0;
    var slowStreak = 0;
    var drawMsSum = 0;
    var drawSamples = 0;
    var lastDrawTs = 0;
    var pixelBudget = 300000;

    function resize() {
      var rect = canvas.getBoundingClientRect();
      var scale = Math.min(1, Math.sqrt(pixelBudget / Math.max(1, rect.width * rect.height)));
      var w = Math.max(1, Math.round(rect.width * scale));
      var h = Math.max(1, Math.round(rect.height * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      return rect;
    }

    function computeHeroBox(srcEl, canvasRect) {
      if (!srcEl) return null;
      var width = srcEl.naturalWidth || srcEl.width;
      var height = srcEl.naturalHeight || srcEl.height;
      if (!width || !height) return null;
      var sr = srcEl.getBoundingClientRect();
      if (!sr.width || !sr.height) return null;
      // Actual production <img> uses object-fit:contain / center bottom; the
      // current visible Living Hero canvas is already positioned by its adapter.
      var rw = sr.width, rh = sr.height, rx = sr.left - canvasRect.left,
          ry = sr.top - canvasRect.top;
      if (srcEl.tagName === "IMG") {
        var scale = Math.min(rw / width, rh / height);
        rw = width * scale; rh = height * scale;
        rx += (sr.width - rw) / 2; ry += sr.height - rh;
      }
      return { x: rx, y: ry, w: rw, h: rh };
    }

    function updateSilhouetteBuffers(srcEl, preset, isDay) {
      if (!srcEl) return false;
      var width = srcEl.naturalWidth || srcEl.width, height = srcEl.naturalHeight || srcEl.height;
      if (!width || !height) return false;
      var sw = state.lowPerf ? 56 : 72;
      var sh = Math.min(256, Math.max(56, Math.round(sw * (height / width))));
      if (silCanvas.width !== sw || silCanvas.height !== sh) {
        silCanvas.width = sw;
        silCanvas.height = sh;
        rimCanvas.width = sw;
        rimCanvas.height = sh;
        backCanvas.width = sw;
        backCanvas.height = sh;
      }

      // 1. Sample live hero canvas alpha every frame (1:1 sync with breathing, ear flicks, cloak sway)
      silCtx.clearRect(0, 0, sw, sh);
      silCtx.drawImage(srcEl, 0, 0, sw, sh);

      // 2. Build feathered vertical gradient tint (fades cleanly before portrait bottom edge!)
      var coreCol = preset ? preset.core : state.factionTint;
      var rimCol = preset ? preset.rim : state.factionTint;
      var midCol = preset ? preset.mid : state.factionTint;
      var deepCol = preset ? preset.deep : "#071824";

      rimCtx.clearRect(0, 0, sw, sh);
      rimCtx.globalCompositeOperation = "source-over";
      rimCtx.drawImage(silCanvas, 0, 0);
      rimCtx.globalCompositeOperation = "source-in";
      var g = rimCtx.createLinearGradient(0, 0, 0, sh);
      g.addColorStop(0.0, rimCol);
      g.addColorStop(0.42, coreCol);
      g.addColorStop(0.76, midCol);
      g.addColorStop(0.90, hexToRgba(midCol, 0.25));
      g.addColorStop(0.98, "rgba(0,0,0,0)");
      rimCtx.fillStyle = g;
      rimCtx.fillRect(0, 0, sw, sh);
      rimCtx.globalCompositeOperation = "source-over";

      // 3. Build subtle deep-hue contrast backing for bright Daytime readability
      if (preset && isDay) {
        backCtx.clearRect(0, 0, sw, sh);
        backCtx.globalCompositeOperation = "source-over";
        backCtx.drawImage(silCanvas, 0, 0);
        backCtx.globalCompositeOperation = "source-in";
        var bg = backCtx.createLinearGradient(0, 0, 0, sh);
        bg.addColorStop(0.0, deepCol);
        bg.addColorStop(0.78, deepCol);
        bg.addColorStop(0.96, "rgba(0,0,0,0)");
        backCtx.fillStyle = bg;
        backCtx.fillRect(0, 0, sw, sh);
        backCtx.globalCompositeOperation = "source-over";
      }
      return true;
    }

    function ellipseGlow(cx, cy, rx, ry, stops) {
      // Elliptic gradient in normalized coordinates. A circular gradient merely
      // clipped to an ellipse leaves a visible hard horizontal floor edge.
      ctx.save(); ctx.translate(cx, cy); ctx.scale(rx, ry);
      var gradient=ctx.createRadialGradient(0,0,0.02,0,0,1);
      for(var i=0;i<stops.length;i++)gradient.addColorStop(stops[i][0],stops[i][1]);
      ctx.fillStyle=gradient;
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }

    function drawGroundedBase(box, anchor, preset, isDay, srcEl) {
      // Actual canonical full-body alpha bounds, measured at alpha>20:
      // Hearthkeeper 640x800, foot band x221..414, bottom y688;
      // Token Supporter production poster 464x688, x104..351, y688.
      // The approved portrait rigs use their own supplied anchors.
      var data=srcEl && srcEl.dataset;
      var actual = data && "ahLivingFullBody" in data ? {
        center:Number(data.ahLivingFootCenter),width:Number(data.ahLivingFootWidth),groundY:Number(data.ahLivingGroundY)
      } : null;
      if (actual && !(actual.center>0 && actual.center<1 && actual.width>0 && actual.width<=1 && actual.groundY>0 && actual.groundY<=1)) actual=null;
      // Full-body integration supplies precise, static per-sole contact pools
      // beneath the current authoritative character. Do not paint a second
      // floating ellipse across the cloak; silhouette projection remains intact.
      if(actual && srcEl.closest("[data-ah-full-body-layout]")) return;
      var full = actual || ({
        hearthkeeper:{center:0.4961,width:0.3016,groundY:0.86},
        token_supporter:{center:0.4903,width:0.5323,groundY:1}
      })[state.skinId];
      var cx=box.x+box.w*(full ? full.center : 0.5);
      var gy=Math.min(canvas.clientHeight-6,box.y+box.h*(full ? full.groundY : (anchor.groundY||0.965)));
      var rx=box.w*(full ? full.width : (anchor.contactShadowWidth||0.58))*0.52;
      var ry=full ? Math.max(6,Math.min(12,box.h*0.025)) : Math.max(8,box.h*0.044);
      ellipseGlow(cx,gy,rx*1.48,ry*1.75,[[0,isDay?"rgba(6,14,22,.44)":"rgba(2,6,12,.64)"],[.55,isDay?"rgba(6,14,22,.20)":"rgba(2,6,12,.34)"],[1,"rgba(0,0,0,0)"]]);
      ellipseGlow(cx,gy-1,rx,ry*.85,[[0,isDay?"rgba(4,10,16,.56)":"rgba(1,4,9,.78)"],[.65,isDay?"rgba(4,10,16,.22)":"rgba(1,4,9,.36)"],[1,"rgba(0,0,0,0)"]]);
      if(preset) {
        var cal=isDay?preset.day:preset.night, strength=full ? 0.45 : 1;
        ellipseGlow(cx,gy-2,rx*1.18,ry*1.15,[[0,hexToRgba(preset.core,cal.floorAlpha*strength)],[.55,hexToRgba(preset.mid,cal.floorAlpha*.42*strength)],[1,"rgba(0,0,0,0)"]]);
      }
    }

    function drawEnvironmentalAmbient(box, preset, isDay, W, H) {
      var cx = box.x + box.w * 0.5;
      var cy = box.y + box.h * 0.46;
      var rad = ctx.createRadialGradient(cx, cy, box.w * 0.04, cx, cy, box.w * 0.74);
      var tint = preset ? preset.core : state.factionTint;
      var alpha = preset ? (isDay ? 0.13 : 0.18) : (isDay ? 0.06 : 0.11);
      rad.addColorStop(0, hexToRgba(tint, alpha));
      rad.addColorStop(0.62, hexToRgba(preset ? preset.deep : tint, alpha * 0.35));
      rad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, W, H);
    }

    function renderFrame(dt) {
      var t0 = performance.now();
      var canvasRect = resize();
      var W = canvasRect.width;
      var H = canvasRect.height;
      if (!W || !H) return false;
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      ctx.clearRect(0, 0, W, H);

      if (!state.reducedMotion) simTime += dt;

      var std = getStandard();
      var anchor = std ? std.getSkinAnchor(state.skinId) : { groundY: 0.965, contactShadowWidth: 0.58, rimBias: { x: 0, y: -0.85 } };
      var preset = std ? std.getAura(state.auraKey) : null;
      var isDay = (state.timeMode === "day" || state.timeMode === "dawn");

      var srcEl = typeof getSource === "function" ? getSource() : null;
      var box = computeHeroBox(srcEl, canvasRect);
      if (!box) return false; // no guessed or previous-account silhouette

      // 1. Grounded contact shadow & subtle environmental ambient (always active, even with no aura!)
      drawGroundedBase(box, anchor, preset, isDay, srcEl);
      drawEnvironmentalAmbient(box, preset, isDay, W, H);

      // Update silhouette buffer every frame (or every 2nd frame in lowPerf) for 0-lag animation sync
      var hasSil = updateSilhouetteBuffers(srcEl, preset, isDay);
      if (!hasSil) return false;

      if (!preset) {
        // Clean no-aura state: only a whisper-subtle environmental rim kiss (zero halo, zero particles)
        if (hasSil) {
          var rb = anchor.rimBias || { x: 0, y: -0.85 };
          ctx.save();
          ctx.globalCompositeOperation = isDay ? "source-over" : "screen";
          ctx.globalAlpha = isDay ? 0.09 : 0.13;
          ctx.drawImage(rimCanvas, box.x + rb.x * 2.2, box.y + rb.y * 2.2, box.w, box.h);
          ctx.restore();
        }
        frameCount++;
        drawMsSum += (performance.now() - t0);
        drawSamples++;
        return true;
      }

      var cal = isDay ? preset.day : preset.night;
      var pulse = state.reducedMotion ? 0.5 : (0.5 + 0.5 * Math.sin(simTime * 1.55 * preset.speed));

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      // 2. Day-mode subtle deep-hue backing (gives bright Daylight auras crisp figure-ground contrast without neon)
      if (hasSil && isDay && cal.backingAlpha > 0) {
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = cal.backingAlpha * (0.92 + pulse * 0.12);
        var bOff = cal.diffusionPx * 0.65;
        ctx.drawImage(backCanvas, box.x - bOff, box.y - bOff * 0.6, box.w + bOff * 2, box.h + bOff * 0.7);
      }

      // 3. Soft atmospheric diffusion (single expanded bilinear pass + gentle 4-way feather -> ZERO stepped rings!)
      if (hasSil) {
        ctx.globalCompositeOperation = isDay ? "source-over" : "screen";
        var diff = cal.diffusionPx * (0.94 + pulse * 0.16);
        ctx.globalAlpha = cal.diffusionAlpha * (isDay ? 0.52 : 0.62);
        ctx.drawImage(rimCanvas, box.x - diff, box.y - diff * 0.85, box.w + diff * 2, box.h + diff * 0.85);

        // 4. Refined directional rim kiss (tight 2.2-2.6px biased toward upper silhouette, never wrapping bottom cut)
        var rPx = cal.rimWidthPx * (0.92 + pulse * 0.18);
        var rimBias = anchor.rimBias || { x: 0, y: -0.85 };
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = cal.rimAlpha * (0.88 + pulse * 0.16) * 0.44;
        var rimDirs = state.lowPerf
          ? [[-1, -0.4], [1, -0.4], [0, -1]]
          : [[-1, -0.35], [1, -0.35], [-0.55, -0.85], [0.55, -0.85], [rimBias.x, rimBias.y]];
        for (var i = 0; i < rimDirs.length; i++) {
          ctx.drawImage(rimCanvas, box.x + rimDirs[i][0] * rPx, box.y + rimDirs[i][1] * rPx, box.w, box.h);
        }
      }

      // 5. Restrained, localized thematic particles (never noisy or distracting)
      var maxP = Math.round((preset.particleCount || 16) * (state.lowPerf ? 0.6 : 1));
      ctx.globalCompositeOperation = isDay ? "source-over" : "screen";
      for (var k = 0; k < maxP && k < particles.length; k++) {
        var pt = particles[k];
        if (!state.reducedMotion) {
          pt.y -= pt.vy * dt * preset.speed;
          pt.x += Math.sin(simTime * 1.4 + pt.phase) * 0.00045 + pt.vx * dt;
          if (pt.y < 0.04) {
            pt.y = 0.90 + Math.random() * 0.06;
            pt.x = particleX();
          }
        }
        var px = box.x + pt.x * box.w;
        var py = box.y + pt.y * box.h;
        var edgeFade = Math.sin(Math.max(0, Math.min(1, pt.y)) * Math.PI);
        var pAlpha = edgeFade * (isDay ? 0.62 : 0.72) * (0.65 + 0.35 * Math.sin(simTime * 2.4 + pt.phase));
        if (pAlpha <= 0.04) continue;

        ctx.globalAlpha = pAlpha;
        ctx.fillStyle = (k % 3 === 0) ? preset.rim : preset.core;
        var r = pt.size * (0.85 + 0.25 * edgeFade);

        if (preset.particleStyle === "shard") {
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(pt.phase * 0.5 + (state.reducedMotion ? 0 : simTime * 0.6));
          ctx.fillRect(-r * 0.6, -r * 1.7, r * 1.2, r * 3.4);
          ctx.restore();
        } else if (preset.particleStyle === "spark") {
          ctx.fillRect(px - r * 0.4, py - r * 1.5, r * 0.8, r * 3.0);
        } else if (preset.particleStyle === "wisp") {
          // Directional soft trace: visibly unlike an Echo mote without
          // adding a filter or an opaque geometry around the character.
          ctx.save();
          ctx.translate(px,py);
          ctx.rotate(pt.phase * 0.14 - 0.35);
          ctx.globalAlpha=pAlpha*0.34;
          ctx.beginPath();ctx.ellipse(0,0,r*0.75,r*2.4,0,0,Math.PI*2);ctx.fill();
          ctx.globalAlpha=pAlpha*0.8;
          ctx.beginPath();ctx.ellipse(0,0,r*0.42,r*1.15,0,0,Math.PI*2);ctx.fill();
          ctx.restore();
        } else if (preset.particleStyle === "ember") {
          ctx.beginPath();
          ctx.arc(px, py, Math.max(0.9, r * 1.05), 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha=pAlpha*0.27;
          ctx.beginPath();ctx.ellipse(px,py+r*1.5,r*0.5,r*1.4,0,0,Math.PI*2);ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(px, py, Math.max(0.8, r), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
      frameCount++;
      drawMsSum += (performance.now() - t0);
      drawSamples++;
      return true;
    }

    function loop(ts) {
      if (!state.running) return;
      var interval = state.lowPerf ? 1000 / 12 : 1000 / 24;
      if (!lastDrawTs || ts - lastDrawTs >= interval - 3) {
        var dt = lastDrawTs ? Math.min(0.1, (ts-lastDrawTs)/1000) : 0.016;
        lastDrawTs = ts;
        try {
          const previousCost=drawMsSum;
          if (!renderFrame(dt)) throw new Error("hero geometry unavailable");
          // Secondary aura must yield before the 3s hero guard has to stop
          // biological idle. Ignore isolated warm-up spikes; four consecutive
          // over-budget draws trigger the existing visual fallback.
          const budget=state.lowPerf ? 8 : 12;
          slowStreak=(drawMsSum-previousCost)>budget?slowStreak+1:0;
          if(slowStreak>=4)throw new Error("Sanctum sustained render budget");
          // Protect the accepted Living Hero budget. If the additional
          // projection remains expensive, abandon this optional layer for
          // the document and restore the canonical aura.
          if (drawSamples >= 24 && drawMsSum / drawSamples > (state.lowPerf ? 8 : 12))
            throw new Error("Sanctum render budget");
        } catch (error) { stop(); options.onFailure?.(error); return; }
      }
      rafId = requestAnimationFrame(loop);
    }

    function start() {
      if (state.running) return;
      state.running = true;
      lastDrawTs = 0;
      slowStreak = 0;
      rafId = requestAnimationFrame(loop);
    }

    function stop() {
      state.running = false;
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    }

    return {
      start: start,
      stop: stop,
      stepTo: function (sec) {
        simTime = sec;
        return renderFrame(0.016);
      },
      setConfig: function (next) {
        if (!next) return;
        if (next.auraKey !== undefined) state.auraKey = next.auraKey;
        if (next.skinId !== undefined) state.skinId = next.skinId;
        if (next.timeMode !== undefined) state.timeMode = next.timeMode;
        if (next.factionTint !== undefined) state.factionTint = next.factionTint;
        if (next.reducedMotion !== undefined) state.reducedMotion = !!next.reducedMotion;
        if (next.lowPerf !== undefined) state.lowPerf = !!next.lowPerf;
        return renderFrame(0);
      },
      getMetrics: function () {
        return {
          avgDrawMs: drawSamples ? Math.round((drawMsSum / drawSamples) * 100) / 100 : 0,
          frames: frameCount, running: state.running, pixels: canvas.width * canvas.height
        };
      },
      destroy: function () {
        stop();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        canvas.width = canvas.height = silCanvas.width = silCanvas.height = rimCanvas.width = rimCanvas.height = backCanvas.width = backCanvas.height = 0;
      }
    };
  }

  return {
    VERSION: "1.1.0",
    mount: mount
  };
}));
