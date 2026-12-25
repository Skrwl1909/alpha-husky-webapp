/*!
 * Alpha Husky — Unified Living Hero Runtime V1.0.0 (MIT License)
 * Zero-dependency Canvas2D anatomical rig + localized animated WebP sequence + toggleable emissive.
 * Powers Tier 1 (12-14 parts) & Tier 2 (6 parts) skins from standardized rig.json manifests.
 * Safe for Telegram WebView & mobile browsers (zero WebGL context loss risk).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.AlphaLivingHero = factory();
  }
}(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  var VERSION = "1.0.0";

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(e0, e1, x) {
    var t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function prng(seed) {
    var s = (seed || 20261225) >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.decoding = "async";
      img.crossOrigin = "anonymous";
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error("Image load failed: " + src)); };
      img.src = src;
    });
  }

  // Decode multi-frame animated WebP into ImageBitmaps via WebCodecs ImageDecoder when available
  function decodeWebpSequence(url, expectedFrames) {
    if (typeof ImageDecoder !== "function") {
      return Promise.resolve({ frames: null, fallbackUrl: url });
    }
    return fetch(url)
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status + " for " + url);
        return r.arrayBuffer();
      })
      .then(function (buf) {
        var decoder = new ImageDecoder({ data: buf, type: "image/webp" });
        return decoder.tracks.ready.then(function () {
          var track = decoder.tracks.selectedTrack;
          var count = (track && track.frameCount) ? track.frameCount : (expectedFrames || 1);
          var frames = new Array(count);
          var durations = new Array(count);
          var chain = Promise.resolve();
          for (var i = 0; i < count; i++) {
            (function (idx) {
              chain = chain.then(function () {
                return decoder.decode({ frameIndex: idx }).then(function (res) {
                  var vf = res.image;
                  durations[idx] = (vf.duration ? vf.duration / 1000 : 100);
                  return createImageBitmap(vf).then(function (bmp) {
                    vf.close();
                    frames[idx] = bmp;
                  });
                });
              });
            })(i);
          }
          return chain.then(function () {
            try { decoder.close(); } catch (_) {}
            return { frames: frames, durations: durations, fallbackUrl: url };
          });
        });
      })
      .catch(function () {
        return { frames: null, fallbackUrl: url };
      });
  }

  // Asymmetric biological breathing curve (inhale -> brief apical hold -> relaxed exhale -> quiet rest)
  function breathEnvelope(phase01) {
    var p = phase01 - Math.floor(phase01);
    if (p < 0.36) return smoothstep(0, 1, Math.pow(p / 0.36, 0.88));
    if (p < 0.44) return 1.0 - 0.03 * Math.sin(((p - 0.36) / 0.08) * Math.PI);
    if (p < 0.84) return 1.0 - smoothstep(0, 1, Math.pow((p - 0.44) / 0.40, 0.92));
    return 0.0;
  }

  function stepSpring(pos, vel, target, stiffness, damping, dt) {
    var f = (target - pos) * stiffness - vel * damping;
    var nv = vel + f * dt;
    return [pos + nv * dt, nv];
  }

  function mount(options) {
    var container = options.container || null;
    var canvas = options.canvas || null;
    if (!canvas && container) {
      canvas = document.createElement("canvas");
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.style.display = "block";
      container.innerHTML = "";
      container.appendChild(canvas);
    }
    if (!canvas) throw new Error("AlphaLivingHero.mount requires canvas or container");

    var ctx = canvas.getContext("2d", { alpha: true });
    var skinDir = (options.skinDir || "").replace(/\/$/, "");
    var rigUrl = options.rigUrl || (skinDir + "/rig.json");
    var opts = {
      emissive: options.emissive !== false,
      reducedMotion: !!options.reducedMotion || (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches && options.respectMediaQuery !== false),
      staticFallback: !!options.staticFallback,
      paused: !!options.paused,
      dpr: options.dpr || (typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1),
      seed: options.seed || 20261225
    };

    var rand = prng(opts.seed);
    var rig = null;
    var partImgs = {};
    var staticImg = null;
    var emissiveImg = null;
    var rimImg = null;
    var seqFrames = null;
    var seqTotalMs = 3400;
    var seqFallbackImg = null;

    var offCanvas = document.createElement("canvas");
    var offCtx = offCanvas.getContext("2d");

    var destroyed = false;
    var ready = false;
    var running = false;
    var rafId = 0;
    var lastNow = 0;
    var simTime = 0;
    var loadError = null;
    var initStart = performance.now();
    var initMs = 0;

    // Telemetry
    var frameTimes = [];
    var drawTimes = [];
    var totalFrames = 0;
    var droppedFrames = 0;

    // Biological state machine
    var st = {
      breathPhase: 0.08,
      blinkTimer: 1.25,
      blinkActive: false,
      blinkElapsed: 0,
      blinkDuration: 0.175,
      blinkQueueDouble: false,
      blinkDoubleGap: 0,
      blinkAmount: 0,
      gazeTimer: 1.0,
      gazeX: 0, gazeY: 0,
      gazeTargetX: 0, gazeTargetY: 0,
      headTimer: 1.5,
      headDeg: 0, headDegVel: 0, headTargetDeg: 0,
      headNodY: 0, headNodVel: 0, headTargetNodY: 0,
      headShiftX: 0, headShiftVel: 0, headTargetShiftX: 0,
      earTimer: 1.8,
      earLDeg: 0, earLVel: 0, earLTarget: 0,
      earRDeg: 0, earRVel: 0, earRTarget: 0,
      earHoldTimer: 0,
      secLAng: 0, secLVel: 0,
      secRAng: 0, secRVel: 0,
      lastBreath: 0
    };

    function resetState(seedOverride) {
      rand = prng(seedOverride || opts.seed);
      simTime = 0;
      st.breathPhase = 0.08;
      st.blinkTimer = 1.25;
      st.blinkActive = false;
      st.blinkElapsed = 0;
      st.blinkQueueDouble = false;
      st.blinkDoubleGap = 0;
      st.blinkAmount = 0;
      st.gazeTimer = 1.0;
      st.gazeX = st.gazeY = st.gazeTargetX = st.gazeTargetY = 0;
      st.headTimer = 1.5;
      st.headDeg = st.headDegVel = st.headTargetDeg = 0;
      st.headNodY = st.headNodVel = st.headTargetNodY = 0;
      st.headShiftX = st.headShiftVel = st.headTargetShiftX = 0;
      st.earTimer = 1.8;
      st.earLDeg = st.earLVel = st.earLTarget = 0;
      st.earRDeg = st.earRVel = st.earRTarget = 0;
      st.earHoldTimer = 0;
      st.secLAng = st.secLVel = st.secRAng = st.secRVel = 0;
    }

    function stepSimulation(dt) {
      if (!rig) return;
      var m = rig.motion;
      simTime += dt;
      st.breathPhase = (st.breathPhase + dt / (m.breathPeriod || 4.8)) % 1.0;
      var breath = breathEnvelope(st.breathPhase);
      var breathVel = (breath - st.lastBreath) / Math.max(dt, 0.004);
      st.lastBreath = breath;

      // 1. Irregular natural blinking + occasional double-blink
      if (st.blinkActive) {
        st.blinkElapsed += dt;
        var u = st.blinkElapsed / st.blinkDuration;
        if (u >= 1.0) {
          st.blinkActive = false;
          st.blinkAmount = 0;
          if (st.blinkQueueDouble) {
            st.blinkQueueDouble = false;
            st.blinkDoubleGap = 0.12 + rand() * 0.06;
          } else {
            st.blinkTimer = 2.4 + rand() * 3.1;
          }
        } else {
          st.blinkAmount = u < 0.35
            ? smoothstep(0, 0.35, u)
            : (u < 0.50 ? 1.0 : 1.0 - smoothstep(0.50, 1.0, u));
        }
      } else if (st.blinkDoubleGap > 0) {
        st.blinkDoubleGap -= dt;
        if (st.blinkDoubleGap <= 0) {
          st.blinkActive = true;
          st.blinkElapsed = 0;
          st.blinkDuration = 0.145 + rand() * 0.03;
        }
      } else {
        st.blinkTimer -= dt;
        if (st.blinkTimer <= 0) {
          st.blinkActive = true;
          st.blinkElapsed = 0;
          st.blinkDuration = 0.16 + rand() * 0.04;
          st.blinkQueueDouble = rand() < 0.28;
        }
      }

      // 2. Micro-saccade gaze
      var gMax = m.gazeMaxPx || 1.6;
      st.gazeTimer -= dt;
      if (st.gazeTimer <= 0) {
        st.gazeTimer = 1.2 + rand() * 2.2;
        if (rand() < 0.35) {
          st.gazeTargetX = 0; st.gazeTargetY = 0;
        } else {
          st.gazeTargetX = (rand() * 2 - 1) * gMax;
          st.gazeTargetY = (rand() * 2 - 1) * (gMax * 0.45);
        }
      }
      var gRate = clamp(dt * 18.0, 0, 1);
      st.gazeX = lerp(st.gazeX, st.gazeTargetX, gRate);
      st.gazeY = lerp(st.gazeY, st.gazeTargetY, gRate);

      // 3. Head micro-tilt & nod
      var hTilt = m.headTiltMaxDeg || 2.0;
      var hNod = m.headNodMaxPx || 1.2;
      st.headTimer -= dt;
      if (st.headTimer <= 0) {
        st.headTimer = 2.1 + rand() * 2.6;
        if (rand() < 0.30) {
          st.headTargetDeg = 0; st.headTargetNodY = 0; st.headTargetShiftX = 0;
        } else {
          st.headTargetDeg = (rand() * 2 - 1) * hTilt;
          st.headTargetNodY = (rand() * 2 - 1) * hNod;
          st.headTargetShiftX = (rand() * 2 - 1) * 1.1;
        }
      }
      var s1 = stepSpring(st.headDeg, st.headDegVel, st.headTargetDeg, 20.0, 7.6, dt);
      st.headDeg = s1[0]; st.headDegVel = s1[1];
      var s2 = stepSpring(st.headNodY, st.headNodVel, st.headTargetNodY, 22.0, 8.0, dt);
      st.headNodY = s2[0]; st.headNodVel = s2[1];
      var s3 = stepSpring(st.headShiftX, st.headShiftVel, st.headTargetShiftX, 18.0, 7.5, dt);
      st.headShiftX = s3[0]; st.headShiftVel = s3[1];

      // 4. Independent asynchronous husky ear twitches
      var eMax = m.earTwitchMaxDeg || 6.5;
      if (st.earHoldTimer > 0) {
        st.earHoldTimer -= dt;
        if (st.earHoldTimer <= 0) {
          st.earLTarget = 0; st.earRTarget = 0;
        }
      } else {
        st.earTimer -= dt;
        if (st.earTimer <= 0) {
          st.earTimer = 1.9 + rand() * 3.0;
          var pick = rand();
          if (pick < 0.42) {
            st.earLTarget = -(eMax * 0.55 + rand() * eMax * 0.45);
            st.earRTarget = (rand() - 0.5) * 1.4;
          } else if (pick < 0.84) {
            st.earRTarget = (eMax * 0.55 + rand() * eMax * 0.45);
            st.earLTarget = (rand() - 0.5) * 1.4;
          } else {
            st.earLTarget = -(eMax * 0.5 + rand() * eMax * 0.3);
            st.earRTarget = (eMax * 0.5 + rand() * eMax * 0.3);
          }
          st.earHoldTimer = 0.24 + rand() * 0.24;
        }
      }
      var e1 = stepSpring(st.earLDeg, st.earLVel, st.earLTarget, 150.0, 16.5, dt);
      st.earLDeg = e1[0]; st.earLVel = e1[1];
      var e2 = stepSpring(st.earRDeg, st.earRVel, st.earRTarget, 150.0, 16.5, dt);
      st.earRDeg = e2[0]; st.earRVel = e2[1];

      // 5. Secondary cloth / strap / cloak sway
      var swayMax = m.secondarySwayDeg || 0;
      if (swayMax > 0) {
        var driveL = Math.sin(simTime * 1.25 + 0.4) * (swayMax * 0.65) + breathVel * 0.5;
        var driveR = Math.sin(simTime * 1.12 + 1.9) * (swayMax * 0.65) - breathVel * 0.45;
        var c1 = stepSpring(st.secLAng, st.secLVel, driveL, 16.0, 4.4, dt);
        st.secLAng = c1[0]; st.secLVel = c1[1];
        var c2 = stepSpring(st.secRAng, st.secRVel, driveR, 16.0, 4.4, dt);
        st.secRAng = c2[0]; st.secRVel = c2[1];
      }
    }

    function drawPart(name) {
      var p = rig.parts[name];
      var im = partImgs[name];
      if (!p || !im) return;
      ctx.drawImage(im, p.x, p.y, p.w, p.h);
    }

    function drawSequenceLayer() {
      var sq = rig.assets.sequence;
      if (!sq) return;
      if (seqFrames && seqFrames.length > 0) {
        var tMs = (simTime * 1000) % seqTotalMs;
        var idx = Math.floor((tMs / seqTotalMs) * seqFrames.length) % seqFrames.length;
        var bmp = seqFrames[idx];
        if (bmp) ctx.drawImage(bmp, sq.x, sq.y, sq.w, sq.h);
      } else if (seqFallbackImg) {
        ctx.drawImage(seqFallbackImg, sq.x, sq.y, sq.w, sq.h);
      }
    }

    function drawEmissiveLayer(breath) {
      if (!opts.emissive || !emissiveImg) return;
      var ec = (rig.motion && rig.motion.emissive) || {};
      var W = rig.canvas.width, H = rig.canvas.height;
      var period = ec.periodSec || 3.6;
      var phase = (simTime % period) / period;
      var baseA = ec.baseAlpha != null ? ec.baseAlpha : 0.30;
      var peakA = ec.peakAlpha != null ? ec.peakAlpha : 0.85;
      var pulse = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
      var alpha = lerp(baseA, peakA, Math.pow(pulse, 1.35));

      ctx.save();
      ctx.globalCompositeOperation = ec.blendMode || "screen";
      if (ec.mode === "cyber_spine" && ec.fissureRect) {
        var fr = ec.fissureRect;
        var fx = fr[0] * W, fy = fr[1] * H, fw = fr[2] * W, fh = fr[3] * H;
        ctx.globalAlpha = baseA + 0.16 * breath;
        ctx.drawImage(emissiveImg, 0, 0, W, H);

        // Moving plasma surge clipped inside emissive silhouette
        offCtx.clearRect(0, 0, W, H);
        offCtx.globalCompositeOperation = "source-over";
        offCtx.drawImage(emissiveImg, 0, 0, W, H);
        offCtx.globalCompositeOperation = "source-atop";
        var bandY = fy + fh * (1.0 - phase);
        var grad = offCtx.createLinearGradient(0, bandY - fh * 0.32, 0, bandY + fh * 0.32);
        grad.addColorStop(0, "rgba(0,220,255,0)");
        grad.addColorStop(0.5, "rgba(120,245,255,0.92)");
        grad.addColorStop(1, "rgba(0,220,255,0)");
        offCtx.fillStyle = grad;
        offCtx.fillRect(fx - 12, fy - 12, fw + 24, fh + 24);
        ctx.globalAlpha = peakA * 0.65;
        ctx.drawImage(offCanvas, 0, 0, W, H);
      } else {
        ctx.globalAlpha = alpha;
        ctx.drawImage(emissiveImg, 0, 0, W, H);
      }

      if (rimImg) {
        var rp = ec.rimPeriodSec || 5.0;
        var rPhase = ((simTime + 1.1) % rp) / rp;
        var rPulse = Math.pow(0.5 - 0.5 * Math.cos(rPhase * Math.PI * 2), 2.0);
        ctx.globalAlpha = lerp(ec.rimBaseAlpha || 0.12, ec.rimPeakAlpha || 0.55, rPulse);
        ctx.drawImage(rimImg, 0, 0, W, H);
      }
      ctx.restore();
    }

    function render() {
      if (!rig || destroyed) return;
      var t0 = performance.now();
      var W = rig.canvas.width, H = rig.canvas.height;
      ctx.setTransform(opts.dpr, 0, 0, opts.dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      if (opts.staticFallback || opts.reducedMotion || loadError) {
        if (staticImg) ctx.drawImage(staticImg, 0, 0, W, H);
        drawTimes.push(performance.now() - t0);
        if (drawTimes.length > 90) drawTimes.shift();
        return;
      }

      var m = rig.motion;
      var piv = rig.pivots;
      var breath = breathEnvelope(st.breathPhase);
      var chestDy = -breath * (m.breathLiftPx || 2.8);
      var chestSx = 1.0 + breath * (m.chestScaleX || 0.014);
      var chestSy = 1.0 + breath * (m.chestScaleY || 0.018);
      var shDx = breath * (m.shoulderShiftPx || 1.4);
      var shRot = (breath * (m.shoulderRotDeg || 1.0) * Math.PI) / 180;

      // 0. Sequence behind_body (if any)
      if (rig.assets.sequence && rig.assets.sequence.zOrder === "behind_body") {
        drawSequenceLayer();
      }

      // 1. Anchored base body
      drawPart("base_body");

      // 1b. Sequence over_base_body (e.g. Dominion Alpha 34-frame crimson cape)
      if (rig.assets.sequence && rig.assets.sequence.zOrder === "over_base_body") {
        drawSequenceLayer();
      }

      // 2. Left & right arms / pauldrons coupled to ribcage expansion
      if (rig.parts.arm_left && piv.arm_left) {
        ctx.save();
        ctx.translate(piv.arm_left[0] - shDx, piv.arm_left[1] + chestDy * 0.72);
        ctx.rotate(-shRot);
        ctx.translate(-piv.arm_left[0], -piv.arm_left[1]);
        drawPart("arm_left");
        ctx.restore();
      }
      if (rig.parts.arm_right && piv.arm_right) {
        ctx.save();
        ctx.translate(piv.arm_right[0] + shDx, piv.arm_right[1] + chestDy * 0.72);
        ctx.rotate(shRot);
        ctx.translate(-piv.arm_right[0], -piv.arm_right[1]);
        drawPart("arm_right");
        ctx.restore();
      }

      // 3. Localized chest expansion
      if (rig.parts.chest && piv.chest) {
        ctx.save();
        ctx.translate(piv.chest[0], piv.chest[1] + chestDy);
        ctx.scale(chestSx, chestSy);
        ctx.translate(-piv.chest[0], -piv.chest[1]);
        drawPart("chest");
        ctx.restore();
      }

      // 4. Collar / cowl following upper ribcage
      if (rig.parts.collar && piv.collar) {
        ctx.save();
        ctx.translate(piv.collar[0], piv.collar[1] + chestDy * 0.85);
        ctx.scale(1.0 + breath * (m.chestScaleX || 0.014) * 0.55, 1.0 + breath * (m.chestScaleY || 0.018) * 0.4);
        ctx.translate(-piv.collar[0], -piv.collar[1]);
        drawPart("collar");
        ctx.restore();
      }

      // 5. Secondary cloth / straps / cloak tails
      var secPairs = [["strap_left", "strap_right"], ["cloak_left", "cloak_right"]];
      for (var sp = 0; sp < secPairs.length; sp++) {
        var ln = secPairs[sp][0], rn = secPairs[sp][1];
        if (rig.parts[ln] && piv[ln]) {
          ctx.save();
          ctx.translate(piv[ln][0], piv[ln][1] + chestDy * 0.25);
          ctx.rotate((st.secLAng * Math.PI) / 180);
          ctx.translate(-piv[ln][0], -piv[ln][1]);
          drawPart(ln);
          ctx.restore();
        }
        if (rig.parts[rn] && piv[rn]) {
          ctx.save();
          ctx.translate(piv[rn][0], piv[rn][1] + chestDy * 0.25);
          ctx.rotate((st.secRAng * Math.PI) / 180);
          ctx.translate(-piv[rn][0], -piv[rn][1]);
          drawPart(rn);
          ctx.restore();
        }
      }

      // 6. Head hierarchy (child of collar/chest breath + independent micro-tilt/nod)
      if (rig.parts.head && piv.head) {
        var headRot = ((st.headDeg + Math.sin(simTime * 0.65) * 0.28) * Math.PI) / 180;
        var headDy = chestDy * 0.62 + st.headNodY;
        var headDx = st.headShiftX;

        ctx.save();
        ctx.translate(piv.head[0] + headDx, piv.head[1] + headDy);
        ctx.rotate(headRot);
        ctx.translate(-piv.head[0], -piv.head[1]);

        // Ears (independent husky twitches, parented to head)
        if (rig.parts.ear_left && piv.ear_left) {
          ctx.save();
          ctx.translate(piv.ear_left[0], piv.ear_left[1]);
          ctx.rotate((st.earLDeg * Math.PI) / 180);
          ctx.translate(-piv.ear_left[0], -piv.ear_left[1]);
          drawPart("ear_left");
          ctx.restore();
        }
        if (rig.parts.ear_right && piv.ear_right) {
          ctx.save();
          ctx.translate(piv.ear_right[0], piv.ear_right[1]);
          ctx.rotate((st.earRDeg * Math.PI) / 180);
          ctx.translate(-piv.ear_right[0], -piv.ear_right[1]);
          drawPart("ear_right");
          ctx.restore();
        }

        // Head base
        drawPart("head");

        // Independent iris micro-saccades (visible while eyes are open)
        if (st.blinkAmount < 0.75) {
          if (rig.parts.iris_left) {
            ctx.save();
            ctx.translate(st.gazeX, st.gazeY);
            drawPart("iris_left");
            ctx.restore();
          }
          if (rig.parts.iris_right) {
            ctx.save();
            ctx.translate(st.gazeX, st.gazeY);
            drawPart("iris_right");
            ctx.restore();
          }
        }

        // Natural blink patches (half & closed)
        if (st.blinkAmount > 0.02) {
          if (rig.parts.blink_half && st.blinkAmount < 0.65) {
            ctx.save();
            ctx.globalAlpha = clamp(st.blinkAmount / 0.55, 0, 1);
            drawPart("blink_half");
            ctx.restore();
          }
          if (rig.parts.blink_closed && st.blinkAmount >= 0.45) {
            ctx.save();
            ctx.globalAlpha = clamp((st.blinkAmount - 0.45) / 0.40, 0, 1);
            drawPart("blink_closed");
            ctx.restore();
          }
        }

        ctx.restore();
      }

      // 7. Sequence front (if any)
      if (rig.assets.sequence && rig.assets.sequence.zOrder === "front") {
        drawSequenceLayer();
      }

      // 8. Separate toggleable emissive & rim layer
      drawEmissiveLayer(breath);

      drawTimes.push(performance.now() - t0);
      if (drawTimes.length > 90) drawTimes.shift();
    }

    function loop(now) {
      if (!running || destroyed) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        lastNow = now;
        rafId = requestAnimationFrame(loop);
        return;
      }
      var dt = lastNow ? Math.min((now - lastNow) / 1000, 0.05) : 0.0166;
      if (lastNow) {
        var deltaMs = now - lastNow;
        frameTimes.push(deltaMs);
        if (frameTimes.length > 90) frameTimes.shift();
        if (deltaMs > 28) droppedFrames++;
      }
      lastNow = now;
      totalFrames++;

      if (!opts.paused && !opts.staticFallback && !opts.reducedMotion && !loadError) {
        stepSimulation(dt);
      }
      render();
      rafId = requestAnimationFrame(loop);
    }

    function start() {
      if (running || destroyed || !ready) return;
      running = true;
      lastNow = 0;
      rafId = requestAnimationFrame(loop);
    }

    function stop() {
      running = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    var readyPromise = fetch(rigUrl)
      .then(function (r) {
        if (!r.ok) throw new Error("Failed to load rig.json: HTTP " + r.status);
        return r.json();
      })
      .then(function (json) {
        rig = json;
        var W = rig.canvas.width, H = rig.canvas.height;
        canvas.width = Math.round(W * opts.dpr);
        canvas.height = Math.round(H * opts.dpr);
        offCanvas.width = W;
        offCanvas.height = H;

        var base = skinDir || rigUrl.replace(/\/[^/]+$/, "");
        var promises = [];

        // Static fallback
        promises.push(loadImage(base + "/" + rig.assets.staticFallback).then(function (im) { staticImg = im; }));

        // Anatomical parts
        Object.keys(rig.parts).forEach(function (k) {
          promises.push(loadImage(base + "/" + rig.parts[k].file).then(function (im) { partImgs[k] = im; }));
        });

        // Optional emissive & rim
        if (rig.assets.emissive) {
          promises.push(loadImage(base + "/" + rig.assets.emissive).then(function (im) { emissiveImg = im; }));
        }
        if (rig.assets.rim) {
          promises.push(loadImage(base + "/" + rig.assets.rim).then(function (im) { rimImg = im; }));
        }

        // Optional animated WebP sequence
        if (rig.assets.sequence) {
          var sq = rig.assets.sequence;
          seqTotalMs = sq.durationMs || 3400;
          var seqUrl = base + "/" + sq.file;
          promises.push(decodeWebpSequence(seqUrl, sq.frameCount).then(function (res) {
            if (res.frames && res.frames.length) {
              seqFrames = res.frames;
            } else {
              return loadImage(seqUrl).then(function (im) { seqFallbackImg = im; });
            }
          }));
        }

        return Promise.all(promises);
      })
      .then(function () {
        if (destroyed) return;
        ready = true;
        initMs = performance.now() - initStart;
        render();
        if (options.autoStart !== false) start();
      })
      .catch(function (err) {
        loadError = err && err.message ? err.message : String(err);
        ready = true;
        initMs = performance.now() - initStart;
        // Attempt static fallback render if staticImg already loaded
        if (staticImg && rig) render();
      });

    return {
      ready: readyPromise,
      start: start,
      stop: stop,
      setOptions: function (next) {
        if (!next) return;
        if (next.emissive !== undefined) opts.emissive = !!next.emissive;
        if (next.reducedMotion !== undefined) opts.reducedMotion = !!next.reducedMotion;
        if (next.staticFallback !== undefined) opts.staticFallback = !!next.staticFallback;
        if (next.paused !== undefined) opts.paused = !!next.paused;
        if (ready) render();
      },
      // Deterministic stepping for visual proof / video capture
      stepTo: function (targetSec, dtStep) {
        if (!ready || !rig) return;
        var step = dtStep || (1 / 60);
        if (targetSec < simTime) resetState();
        while (simTime + step * 0.5 < targetSec) {
          stepSimulation(step);
        }
        render();
      },
      getRig: function () { return rig; },
      getState: function () { return st; },
      getMetrics: function () {
        var avgFrame = frameTimes.length ? frameTimes.reduce(function (a, b) { return a + b; }, 0) / frameTimes.length : 0;
        var avgDraw = drawTimes.length ? drawTimes.reduce(function (a, b) { return a + b; }, 0) / drawTimes.length : 0;
        var mode = loadError ? "fallback-error"
          : opts.staticFallback ? "static"
          : opts.reducedMotion ? "reduced-motion"
          : opts.paused ? "paused"
          : "animated";
        return {
          version: VERSION,
          skinId: rig ? rig.skinId : null,
          ready: ready,
          mode: mode,
          initMs: Math.round(initMs * 10) / 10,
          fps: avgFrame > 0 ? Math.round((1000 / avgFrame) * 10) / 10 : 0,
          avgDrawMs: Math.round(avgDraw * 100) / 100,
          totalFrames: totalFrames,
          droppedFrames: droppedFrames,
          transferBytes: rig && rig.provenance ? rig.provenance.transferBytes : 0,
          sequenceFramesDecoded: seqFrames ? seqFrames.length : 0,
          error: loadError
        };
      },
      destroy: function () {
        destroyed = true;
        stop();
        if (seqFrames) {
          seqFrames.forEach(function (bmp) { try { bmp.close(); } catch (_) {} });
          seqFrames = null;
        }
        partImgs = {};
        staticImg = emissiveImg = rimImg = seqFallbackImg = null;
      }
    };
  }

  return {
    version: VERSION,
    mount: mount
  };
}));
