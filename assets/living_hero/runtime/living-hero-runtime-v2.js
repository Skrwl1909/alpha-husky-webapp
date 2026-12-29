/*!
 * Alpha Husky — Unified Living Hero Runtime V2.0.0 (MIT License) — Full-Body Living Hero Collection V2
 * Zero-dependency Canvas2D anatomical rig + Unified Full-Body Living Hero Standard + Signature Secondary Idle
 * + Embedded Armor-Bounce Illumination (Day / Night / Blood Moon calibrated).
 * 100% backwards-compatible with Tier 1 & Tier 2 torso skins (Iron Howler, Bloodmoon Whisper, Pack Veteran,
 * Dominion Alpha, Ghost Ledger Alpha) AND V1.1.0 full-body rigs.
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

  var VERSION = "2.0.0";
  var _activeInstances = new Set();
  var _activeRafs = new Set();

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
    var p = ((phase01 % 1.0) + 1.0) % 1.0;
    if (p < 0.36) return smoothstep(0, 1, Math.pow(p / 0.36, 0.86));
    if (p < 0.44) return 1.0 - 0.03 * Math.sin(((p - 0.36) / 0.08) * Math.PI);
    if (p < 0.84) return 1.0 - smoothstep(0, 1, Math.pow((p - 0.44) / 0.40, 0.92));
    return 0.0;
  }

  // Organic Hearthkeeper cardiac double-pulse ("lub-dub") envelope
  function heartbeatEnvelope(phase01) {
    var p = ((phase01 % 1.0) + 1.0) % 1.0;
    if (p < 0.08) return smoothstep(0.0, 0.08, p);
    if (p < 0.16) return 1.0 - 0.72 * smoothstep(0.08, 0.16, p);
    if (p < 0.23) return 0.28 + 0.58 * smoothstep(0.16, 0.23, p);
    if (p < 0.44) return 0.86 * (1.0 - smoothstep(0.23, 0.44, p));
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
      lightMode: options.lightMode || "night",
      reducedMotion: !!options.reducedMotion || (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches && options.respectMediaQuery !== false),
      staticFallback: !!options.staticFallback,
      lowPerf: !!options.lowPerf,
      paused: !!options.paused,
      // Presentation-only idle cap; direct/default mounts retain full cadence.
      renderIntervalMs: options.renderFps === 30 ? 1000 / 30 : 0,
      dpr: options.dpr || (typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1),
      seed: options.seed || 20261225
    };

    var rand = prng(opts.seed);
    var rig = null;
    var partImgs = {};
    var staticImg = null;
    var emissiveImg = null;
    var emissiveBounceImg = null;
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
    var nextRender = 0;
    var simTime = 0;
    var loadError = null;
    var initStart = performance.now();
    var initMs = 0;

    var frameTimes = [];
    var drawTimes = [];
    var totalFrames = 0;
    var droppedFrames = 0;

    var st = {
      breathPhase: 0.08,
      blinkTimer: 1.45,
      blinkActive: false,
      blinkElapsed: 0,
      blinkDuration: 0.19,
      blinkQueueDouble: false,
      blinkAmount: 0,
      gazeTimer: 1.15,
      gazeX: 0, gazeY: 0,
      gazeTargetX: 0, gazeTargetY: 0,
      headTimer: 1.6,
      headDeg: 0, headDegVel: 0, headTargetDeg: 0,
      headNodY: 0, headNodVel: 0, headTargetNodY: 0,
      earLTimer: 0.9, earLDeg: 0, earLVel: 0, earLTarget: 0,
      earRTimer: 1.7, earRDeg: 0, earRVel: 0, earRTarget: 0,
      collarTiltDeg: 0, collarTiltVel: 0,
      collarSwayX: 0, collarSwayVel: 0,
      secLAng: 0, secRAng: 0,
      heartbeatAlpha: 0,
      bounceAlpha: 0,
      weightShiftX: 0,
      weightTiltDeg: 0,
      // Signature Hearthkeeper secondary idle ("pack_guardian_acknowledgment")
      sigTimer: 11.8,
      sigActive: false,
      sigElapsed: 0,
      sigDuration: 3.85,
      sigBlinkDone: false,
      sigNodY: 0,
      sigTiltDeg: 0,
      sigBreathBoost: 0,
      sigEarPerk: 0,
      sigGazeLock: 0,
      sigWarmth: 0,
      sigCloakImpulse: 0
    };

    function drawPart(name) {
      var img = partImgs[name];
      var p = rig && rig.parts && rig.parts[name];
      if (!img || !p) return;
      ctx.drawImage(img, p.x, p.y, p.w, p.h);
    }

    // Multi-strip cloth wave renderer for full-body ceremonial cloak hems (pinned at waist, organic non-harmonic breeze)
    function drawFlowingCloakPart(name, swayPx, waveSpeed, phaseOffset, stripsCount, gustPeriod) {
      var img = partImgs[name];
      var p = rig && rig.parts && rig.parts[name];
      if (!img || !p) return;
      var N = opts.lowPerf ? Math.max(5, Math.floor((stripsCount || 12) / 2)) : (stripsCount || 12);
      var sh = p.h / N;
      var ih = img.naturalHeight || p.h;
      var iw = img.naturalWidth || p.w;
      var srcStripH = ih / N;
      var gp = gustPeriod || 7.6;
      // Non-harmonic breeze gust envelope + subtle posture settle impulse
      var gust = 0.72 + 0.28 * Math.sin((simTime * Math.PI * 2) / gp + phaseOffset * 0.4)
               + 0.14 * Math.sin(simTime * 0.43 + 1.9);
      var effSway = swayPx * gust + st.sigCloakImpulse * 2.2;

      for (var i = 0; i < N; i++) {
        var tMid = (i + 0.5) / N;
        var amp = Math.pow(tMid, 1.52) * effSway;
        var wave = Math.sin(simTime * waveSpeed - tMid * 2.45 + phaseOffset)
                 + 0.44 * Math.sin(simTime * (waveSpeed * 1.61) - tMid * 3.85 + phaseOffset * 1.73)
                 + 0.18 * Math.sin(simTime * (waveSpeed * 0.67) - tMid * 1.35 + phaseOffset * 2.4);
        var dx = wave * amp * 0.68 + st.weightShiftX * tMid * 0.35;
        var dy = Math.abs(wave) * amp * 0.08;
        var sy = Math.max(0, i * srcStripH - 0.5);
        var sH = Math.min(ih - sy, srcStripH + 1.0);
        var dyPos = p.y + i * sh - (i > 0 ? 0.35 : 0);
        var dH = sh + (i > 0 ? 0.7 : 0.35);
        ctx.drawImage(img, 0, sy, iw, sH, p.x + dx, dyPos + dy, p.w, dH);
      }
    }

    function startSignatureIdle() {
      if (!rig || !rig.motion || !rig.motion.signatureIdle) return;
      var sc = rig.motion.signatureIdle;
      st.sigActive = true;
      st.sigElapsed = 0;
      st.sigDuration = sc.durationSec || 3.85;
      st.sigBlinkDone = false;
    }

    function stepSignatureIdle(dt, m) {
      var sc = m.signatureIdle;
      if (!sc || sc.mode !== "pack_guardian_acknowledgment") {
        st.sigNodY = 0; st.sigTiltDeg = 0; st.sigBreathBoost = 0;
        st.sigEarPerk = 0; st.sigGazeLock = 0; st.sigWarmth = 0; st.sigCloakImpulse = 0;
        return;
      }
      if (st.sigActive) {
        st.sigElapsed += dt;
        var u = st.sigElapsed / st.sigDuration;
        if (u >= 1.0) {
          st.sigActive = false;
          st.sigElapsed = 0;
          st.sigNodY = 0; st.sigTiltDeg = 0; st.sigBreathBoost = 0;
          st.sigEarPerk = 0; st.sigGazeLock = 0; st.sigWarmth = 0; st.sigCloakImpulse = 0;
          var minI = sc.minIntervalSec || 11.2;
          var maxI = sc.maxIntervalSec || 15.8;
          st.sigTimer = minI + rand() * (maxI - minI);
          return;
        }
        // Stage 1 (0.00 -> 0.28): Calm deliberate inhale, ears perk, gaze locks onto player
        // Stage 2 (0.28 -> 0.60): Dignified veteran acknowledgment nod + warm Heart of the Pack swell
        // Stage 3 (0.60 -> 1.00): Grounded unhurried settle back to watchful rest
        var inhale = u < 0.28 ? smoothstep(0.0, 0.28, u)
                   : u < 0.62 ? 1.0 - 0.35 * smoothstep(0.28, 0.62, u)
                   : 0.65 * (1.0 - smoothstep(0.62, 1.0, u));
        var nodEnv = u < 0.22 ? 0.0
                   : u < 0.48 ? smoothstep(0.22, 0.48, u)
                   : u < 0.88 ? 1.0 - smoothstep(0.48, 0.88, u)
                   : 0.0;
        var gazeEnv = u < 0.16 ? smoothstep(0.0, 0.16, u)
                    : u < 0.78 ? 1.0
                    : 1.0 - smoothstep(0.78, 1.0, u);
        var warmthEnv = u < 0.24 ? smoothstep(0.0, 0.24, u) * 0.45
                      : u < 0.54 ? 0.45 + 0.55 * smoothstep(0.24, 0.54, u)
                      : 1.0 - smoothstep(0.54, 1.0, u);

        st.sigBreathBoost = inhale * (sc.breathBoost || 0.36);
        st.sigNodY = nodEnv * (sc.nodPx || 4.2);
        st.sigTiltDeg = nodEnv * (sc.tiltDeg || -1.35);
        st.sigEarPerk = inhale * (sc.earPerkDeg || 3.8);
        st.sigGazeLock = gazeEnv;
        st.sigWarmth = warmthEnv * (sc.heartbeatWarmthBoost || 0.34);
        st.sigCloakImpulse = Math.sin(u * Math.PI) * 0.85;

        // Calm reassuring blink right as the acknowledgment nod settles
        if (!st.sigBlinkDone && u >= 0.33 && !st.blinkActive) {
          st.sigBlinkDone = true;
          st.blinkActive = true;
          st.blinkElapsed = 0;
          st.blinkDuration = 0.22;
          st.blinkQueueDouble = false;
        }
      } else {
        st.sigTimer -= dt;
        if (st.sigTimer <= 0) {
          startSignatureIdle();
        }
      }
    }

    function stepBio(dt) {
      if (!rig) return;
      var m = rig.motion || {};
      simTime += dt;

      // 1. Breathing phase
      var bp = m.breathPeriod || 4.6;
      st.breathPhase = (st.breathPhase + dt / bp) % 1.0;

      // 2. Signature secondary idle (if configured on full-body skin)
      stepSignatureIdle(dt, m);

      // 3. Subtle irregular upper-body weight redistribution (full_body mode)
      if (rig.rigMode === "full_body") {
        var wp = m.weightShiftPeriod || 9.8;
        var wWave = 0.62 * Math.sin((simTime * Math.PI * 2) / wp)
                  + 0.28 * Math.sin((simTime * Math.PI * 2) / (wp * 1.61) + 1.15)
                  + 0.10 * Math.sin((simTime * Math.PI * 2) / (wp * 0.53) + 2.4);
        // Calmly center weight slightly during signature acknowledgment
        var wDamp = 1.0 - 0.55 * st.sigGazeLock;
        st.weightShiftX = wWave * (m.weightShiftMaxPx || 2.2) * wDamp;
        st.weightTiltDeg = wWave * (m.weightTiltMaxDeg || 0.55) * wDamp;
      }

      // 4. Irregular natural blinking with occasional double-blink
      if (st.blinkActive) {
        st.blinkElapsed += dt;
        var half = st.blinkDuration * 0.45;
        if (st.blinkElapsed < half) {
          st.blinkAmount = smoothstep(0, half, st.blinkElapsed);
        } else if (st.blinkElapsed < st.blinkDuration) {
          st.blinkAmount = 1.0 - smoothstep(half, st.blinkDuration, st.blinkElapsed);
        } else {
          st.blinkActive = false;
          st.blinkAmount = 0;
          if (st.blinkQueueDouble) {
            st.blinkQueueDouble = false;
            st.blinkTimer = 0.14 + rand() * 0.08;
          } else {
            st.blinkTimer = 2.2 + rand() * 3.5;
          }
        }
      } else {
        st.blinkTimer -= dt;
        if (st.blinkTimer <= 0) {
          st.blinkActive = true;
          st.blinkElapsed = 0;
          st.blinkDuration = 0.165 + rand() * 0.048;
          st.blinkQueueDouble = rand() < 0.24;
        }
      }

      // 5. Organic eye-focus micro-adjustments (smoothly locks to player during signature acknowledgment)
      st.gazeTimer -= dt;
      if (st.gazeTimer <= 0) {
        var gm = m.gazeMaxPx || 1.7;
        if (rand() < 0.40) {
          st.gazeTargetX = 0;
          st.gazeTargetY = 0;
        } else {
          st.gazeTargetX = (rand() * 2 - 1) * gm;
          st.gazeTargetY = (rand() * 2 - 1) * (gm * 0.55);
        }
        st.gazeTimer = 1.4 + rand() * 2.7;
      }
      var effGazeX = st.gazeTargetX * (1.0 - st.sigGazeLock);
      var effGazeY = st.gazeTargetY * (1.0 - st.sigGazeLock);
      var gLerp = 1.0 - Math.exp(-8.0 * dt);
      st.gazeX = lerp(st.gazeX, effGazeX, gLerp);
      st.gazeY = lerp(st.gazeY, effGazeY, gLerp);

      // 6. Restrained spring-damped head micro-tilt & nod
      st.headTimer -= dt;
      if (st.headTimer <= 0) {
        var ht = m.headTiltMaxDeg || 2.3;
        var hn = m.headNodMaxPx || 1.4;
        if (rand() < 0.34) {
          st.headTargetDeg = 0;
          st.headTargetNodY = 0;
        } else {
          st.headTargetDeg = (rand() * 2 - 1) * ht;
          st.headTargetNodY = (rand() * 2 - 1) * hn;
        }
        st.headTimer = 2.0 + rand() * 3.1;
      }
      var effHeadDeg = st.headTargetDeg * (1.0 - 0.72 * st.sigGazeLock) + st.sigTiltDeg;
      var effHeadNod = st.headTargetNodY * (1.0 - 0.72 * st.sigGazeLock) + st.sigNodY;
      var hd = stepSpring(st.headDeg, st.headDegVel, effHeadDeg, 12.0, 6.0, dt);
      st.headDeg = hd[0]; st.headDegVel = hd[1];
      var hny = stepSpring(st.headNodY, st.headNodVel, effHeadNod, 13.0, 6.4, dt);
      st.headNodY = hny[0]; st.headNodVel = hny[1];

      // 7. Independent asymmetric ear micro-movements
      var emax = m.earTwitchMaxDeg || 7.5;
      st.earLTimer -= dt;
      if (st.earLTimer <= 0) {
        st.earLTarget = rand() < 0.48 ? 0 : (rand() * 2 - 1) * emax;
        st.earLTimer = 0.7 + rand() * 2.1;
      }
      st.earRTimer -= dt;
      if (st.earRTimer <= 0) {
        st.earRTarget = rand() < 0.48 ? 0 : (rand() * 2 - 1) * emax;
        st.earRTimer = 0.8 + rand() * 2.3;
      }
      var el = stepSpring(st.earLDeg, st.earLVel, st.earLTarget - st.sigEarPerk, 50.0, 10.2, dt);
      st.earLDeg = el[0]; st.earLVel = el[1];
      var er = stepSpring(st.earRDeg, st.earRVel, st.earRTarget + st.sigEarPerk, 50.0, 10.2, dt);
      st.earRDeg = er[0]; st.earRVel = er[1];

      // 8. Secondary scarf/collar spring-lagged settle (full-body V1.2)
      var cTiltMax = m.collarTiltMaxDeg || 0;
      var cSwayMax = m.collarSwayPx || 0;
      if (cTiltMax > 0 || cSwayMax > 0) {
        var cTiltTarget = clamp(st.headDeg * 0.24 - st.weightTiltDeg * 0.45, -cTiltMax, cTiltMax);
        var cSwayTarget = clamp(st.weightShiftX * 0.28 + Math.sin(simTime * 1.12 + 0.6) * (cSwayMax * 0.35), -cSwayMax, cSwayMax);
        var ct = stepSpring(st.collarTiltDeg, st.collarTiltVel, cTiltTarget, 18.0, 7.2, dt);
        st.collarTiltDeg = ct[0]; st.collarTiltVel = ct[1];
        var cs = stepSpring(st.collarSwayX, st.collarSwayVel, cSwayTarget, 16.0, 6.8, dt);
        st.collarSwayX = cs[0]; st.collarSwayVel = cs[1];
      }

      // 9. Secondary strap/cloak sway (V1.0.0 torso skins)
      var sway = m.secondarySwayDeg || 1.6;
      st.secLAng = Math.sin(simTime * 1.35) * sway + 0.4 * Math.sin(simTime * 2.4 + 0.7) * sway;
      st.secRAng = Math.sin(simTime * 1.35 + 1.1) * sway + 0.4 * Math.sin(simTime * 2.3 + 1.9) * sway;
    }

    function drawSequenceLayer() {
      var W = rig.canvas.width, H = rig.canvas.height;
      if (seqFrames && seqFrames.length) {
        var idx = Math.floor(((simTime * 1000) % seqTotalMs) / (seqTotalMs / seqFrames.length)) % seqFrames.length;
        ctx.drawImage(seqFrames[idx], 0, 0, W, H);
      } else if (seqFallbackImg) {
        ctx.drawImage(seqFallbackImg, 0, 0, W, H);
      }
    }

    function getLightCal(ec) {
      var cal = ec && ec.lightCalibration && ec.lightCalibration[opts.lightMode];
      if (cal) return cal;
      return { coreMult: 1.0, bounceMult: 1.0, crimsonMix: 0.0 };
    }

    function computeHeartbeatAlphas(ec) {
      var period = ec.periodSec || 3.15;
      var hrv = 1.0 + 0.055 * Math.sin(simTime * 0.47);
      var phase = ((simTime / (period * hrv)) % 1.0 + 1.0) % 1.0;
      var env = heartbeatEnvelope(phase);
      var cal = getLightCal(ec);
      var warmBoost = 1.0 + st.sigWarmth;
      var baseA = (ec.baseAlpha != null ? ec.baseAlpha : 0.16);
      var peakA = (ec.peakAlpha != null ? ec.peakAlpha : 0.64);
      var bBaseA = (ec.bounceBaseAlpha != null ? ec.bounceBaseAlpha : 0.08);
      var bPeakA = (ec.bouncePeakAlpha != null ? ec.bouncePeakAlpha : 0.52);

      st.heartbeatAlpha = clamp(lerp(baseA, peakA, env) * cal.coreMult * warmBoost, 0, 1);
      st.bounceAlpha = clamp(lerp(bBaseA, bPeakA, env) * cal.bounceMult * warmBoost, 0, 1);
      return { core: st.heartbeatAlpha, bounce: st.bounceAlpha, crimsonMix: cal.crimsonMix || 0 };
    }

    function drawTintedImage(img, W, H, crimsonMix) {
      if (crimsonMix > 0.01 && !opts.lowPerf) {
        offCtx.clearRect(0, 0, W, H);
        offCtx.globalCompositeOperation = "source-over";
        offCtx.drawImage(img, 0, 0, W, H);
        offCtx.globalCompositeOperation = "source-atop";
        offCtx.fillStyle = "rgba(210, 48, 36, " + (crimsonMix * 0.65).toFixed(3) + ")";
        offCtx.fillRect(0, 0, W, H);
        offCtx.globalCompositeOperation = "source-over";
        ctx.drawImage(offCanvas, 0, 0, W, H);
      } else {
        ctx.drawImage(img, 0, 0, W, H);
      }
    }

    function drawEmissiveLayer(breath) {
      if (!opts.emissive || !emissiveImg || !rig.motion || !rig.motion.emissive) return;
      var ec = rig.motion.emissive;
      var W = rig.canvas.width, H = rig.canvas.height;

      if (ec.mode === "hearth_heartbeat") {
        var hb = computeHeartbeatAlphas(ec);
        ctx.save();
        // 1. Soft reflected golden illumination cast onto surrounding bronze armor bevels & lower scarf folds
        if (emissiveBounceImg && hb.bounce > 0.005) {
          ctx.globalCompositeOperation = ec.bounceBlendMode || "screen";
          ctx.globalAlpha = hb.bounce;
          drawTintedImage(emissiveBounceImg, W, H, hb.crimsonMix);
        }
        // 2. Embedded golden paw & inner shield socket core
        ctx.globalCompositeOperation = ec.blendMode || "screen";
        ctx.globalAlpha = hb.core;
        drawTintedImage(emissiveImg, W, H, hb.crimsonMix * 0.45);
        ctx.restore();
        return;
      }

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
        var cal = getLightCal(ec);
        var env = Math.pow(pulse, 1.35);
        var coreA = clamp(lerp(baseA, peakA, env) * (cal.coreMult || 1.0) + st.sigHeartbeatBoost * 0.45, 0, 0.92);
        var bBase = ec.bounceBaseAlpha != null ? ec.bounceBaseAlpha : 0.04;
        var bPeak = ec.bouncePeakAlpha != null ? ec.bouncePeakAlpha : 0.28;
        var bounceA = clamp(lerp(bBase, bPeak, env) * (cal.bounceMult || 1.0) + st.sigHeartbeatBoost * 0.35, 0, 0.85);
        if (emissiveBounceImg && bounceA > 0.005) {
          ctx.globalCompositeOperation = ec.bounceBlendMode || "screen";
          ctx.globalAlpha = bounceA;
          drawTintedImage(emissiveBounceImg, W, H, cal.crimsonMix || 0);
        }
        ctx.globalCompositeOperation = ec.blendMode || "screen";
        ctx.globalAlpha = coreA;
        drawTintedImage(emissiveImg, W, H, (cal.crimsonMix || 0) * 0.45);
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

    function drawHeadCluster(breath, chestDy, m, piv) {
      if (!rig.parts.head || !piv.head) return;
      ctx.save();
      ctx.translate(piv.head[0], piv.head[1] + chestDy * 0.90 + st.headNodY);
      ctx.rotate((st.headDeg * Math.PI) / 180);
      ctx.translate(-piv.head[0], -piv.head[1]);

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

      drawPart("head");

      // Eye-focus micro-adjustments (strictly preserves canonical heterochromia: L=ice_blue, R=warm_amber_gold)
      if (st.blinkAmount < 0.72) {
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

      // Fur-matched eyelid closure
      if (st.blinkAmount > 0.12) {
        if (st.blinkAmount < 0.58 && rig.parts.blink_half) {
          ctx.save();
          ctx.globalAlpha = clamp((st.blinkAmount - 0.12) / 0.36, 0, 1);
          drawPart("blink_half");
          ctx.restore();
        } else if (rig.parts.blink_closed) {
          ctx.save();
          ctx.globalAlpha = clamp((st.blinkAmount - 0.42) / 0.35, 0, 1);
          drawPart("blink_closed");
          ctx.restore();
        }
      }

      ctx.restore();
    }

    function renderFullBody(breath, m, piv) {
      // Subtle organic breath-to-breath depth variation + signature idle inhale lift
      var depthMod = 1.0 + (m.breathDepthVar || 0) * Math.sin(simTime * 0.37 + 0.4);
      var effBreath = breath * depthMod + st.sigBreathBoost;
      var chestDy = -effBreath * (m.breathLiftPx || 3.4);
      var chestSx = 1.0 + effBreath * (m.chestScaleX || 0.017);
      var chestSy = 1.0 + effBreath * (m.chestScaleY || 0.021);
      var shDx = effBreath * (m.shoulderShiftPx || 1.8);
      var shRot = (effBreath * (m.shoulderRotDeg || 1.35) * Math.PI) / 180;
      var waist = piv.waist || [rig.canvas.width * 0.5, rig.canvas.height * 0.42];

      // 1. Flowing Ceremonial Cloak Hems BEHIND legs (multi-strip non-harmonic breeze, pinned at waist)
      var swayPx = m.cloakSwayPx || 4.6;
      var waveSpd = m.cloakWaveSpeed || 1.45;
      var strips = m.cloakStrips || 10;
      var gustP = m.cloakGustPeriod || 7.6;
      drawFlowingCloakPart("cloak_left_hem", swayPx, waveSpd, 0.0, strips, gustP);
      drawFlowingCloakPart("cloak_right_hem", swayPx, waveSpd, 1.35, strips, gustP);

      // 2. ANCHORED LOWER BODY (boots & greaves 100% LOCKED to groundY — ZERO floating or foot sliding!)
      drawPart("legs_boots_anchored");

      // 3. UPPER BODY HIERARCHY (organic weight shift pivoting cleanly above anchored waist)
      ctx.save();
      ctx.translate(waist[0] + st.weightShiftX, waist[1]);
      ctx.rotate((st.weightTiltDeg * Math.PI) / 180);
      ctx.translate(-waist[0], -waist[1]);

      // 3a. Torso underlayer bridging waist -> chest
      drawPart("base_body");

      // 3b. Left & right arms/pauldrons coupled to ribcage expansion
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

      // 3c. Localized chest expansion + embedded Heart of the Pack illumination (core + armor bounce)
      if (rig.parts.chest && piv.chest) {
        ctx.save();
        ctx.translate(piv.chest[0], piv.chest[1] + chestDy);
        ctx.scale(chestSx, chestSy);
        ctx.translate(-piv.chest[0], -piv.chest[1]);
        drawPart("chest");
        if (rig.motion && rig.motion.emissive && rig.motion.emissive.anchoredToChest) {
          drawEmissiveLayer(effBreath);
        }
        ctx.restore();
      }

      // 3d. Deep navy ceremonial collar scarf with subtle phase-delayed secondary settle
      if (rig.parts.collar && piv.collar) {
        var bp = m.breathPeriod || 4.9;
        var lagPhase = (m.collarLagSec || 0) / bp;
        var cBreath = lagPhase > 0 ? (breathEnvelope(st.breathPhase - lagPhase) * depthMod + st.sigBreathBoost * 0.9) : effBreath;
        var collarDy = -cBreath * (m.breathLiftPx || 3.4) * 0.86;
        ctx.save();
        ctx.translate(piv.collar[0] + st.collarSwayX, piv.collar[1] + collarDy);
        ctx.rotate((st.collarTiltDeg * Math.PI) / 180);
        ctx.scale(1.0 + cBreath * (m.chestScaleX || 0.017) * 0.52, 1.0 + cBreath * (m.chestScaleY || 0.021) * 0.42);
        ctx.translate(-piv.collar[0], -piv.collar[1]);
        drawPart("collar");
        ctx.restore();
      }

      // 3e. Head, independent ears, heterochromia irises & fur-matched blinking
      drawHeadCluster(effBreath, chestDy, m, piv);

      ctx.restore();

      if (!(rig.motion && rig.motion.emissive && rig.motion.emissive.anchoredToChest)) {
        drawEmissiveLayer(effBreath);
      }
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

      var m = rig.motion || {};
      var piv = rig.pivots || {};
      var breath = breathEnvelope(st.breathPhase);

      if (rig.rigMode === "full_body") {
        renderFullBody(breath, m, piv);
      } else {
        // 100% V1.0.0 backwards-compatible torso rig path
        var chestDy = -breath * (m.breathLiftPx || 2.8);
        var chestSx = 1.0 + breath * (m.chestScaleX || 0.014);
        var chestSy = 1.0 + breath * (m.chestScaleY || 0.018);
        var shDx = breath * (m.shoulderShiftPx || 1.4);
        var shRot = (breath * (m.shoulderRotDeg || 1.0) * Math.PI) / 180;

        if (rig.assets.sequence && rig.assets.sequence.zOrder === "behind_body") drawSequenceLayer();
        drawPart("base_body");
        if (rig.assets.sequence && rig.assets.sequence.zOrder === "over_base_body") drawSequenceLayer();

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
        if (rig.parts.chest && piv.chest) {
          ctx.save();
          ctx.translate(piv.chest[0], piv.chest[1] + chestDy);
          ctx.scale(chestSx, chestSy);
          ctx.translate(-piv.chest[0], -piv.chest[1]);
          drawPart("chest");
          ctx.restore();
        }
        if (rig.parts.collar && piv.collar) {
          ctx.save();
          ctx.translate(piv.collar[0], piv.collar[1] + chestDy * 0.85);
          ctx.scale(1.0 + breath * (m.chestScaleX || 0.014) * 0.55, 1.0 + breath * (m.chestScaleY || 0.018) * 0.4);
          ctx.translate(-piv.collar[0], -piv.collar[1]);
          drawPart("collar");
          ctx.restore();
        }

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

        drawHeadCluster(breath, chestDy, m, piv);
        drawEmissiveLayer(breath);
      }

      drawTimes.push(performance.now() - t0);
      if (drawTimes.length > 90) drawTimes.shift();
    }

    function tick(now) {
      if (destroyed || !running) return;
      if (!lastNow) lastNow = now;
      var dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      totalFrames++;
      frameTimes.push(dt * 1000);
      if (frameTimes.length > 90) frameTimes.shift();
      if (dt > 0.025) droppedFrames++;

      if (!opts.paused && !opts.reducedMotion && !opts.staticFallback) {
        stepBio(dt);
      }
      // Keep biological simulation on the existing rAF clock; only rasterize
      // the expensive body canvas when due. Never accumulate replay debt.
      if (!opts.renderIntervalMs || !nextRender || now >= nextRender - 0.5) {
        render();
        if (opts.renderIntervalMs) {
          nextRender = now + opts.renderIntervalMs;
        }
      }
      if (rafId) _activeRafs.delete(rafId);
      if (running && !destroyed && !(typeof document !== "undefined" && document.hidden)) {
        rafId = requestAnimationFrame(tick);
        _activeRafs.add(rafId);
      } else {
        rafId = 0;
      }
    }

    function start() {
      if (running || destroyed) return;
      running = true;
      lastNow = 0;
      nextRender = 0;
      if (!(typeof document !== "undefined" && document.hidden)) {
        rafId = requestAnimationFrame(tick);
        _activeRafs.add(rafId);
      }
    }

    function stop() {
      running = false;
      if (rafId) { cancelAnimationFrame(rafId); _activeRafs.delete(rafId); rafId = 0; }
    }

    var instanceToken = { skinDir: skinDir };
    _activeInstances.add(instanceToken);
    function onVisChange() {
      if (destroyed) return;
      if (typeof document !== "undefined" && document.hidden) {
        if (rafId) { cancelAnimationFrame(rafId); _activeRafs.delete(rafId); rafId = 0; }
      } else if (running && !rafId) {
        lastNow = 0;
        nextRender = 0;
        rafId = requestAnimationFrame(tick);
        _activeRafs.add(rafId);
      }
    }
    if (typeof document !== "undefined" && document.addEventListener) {
      document.addEventListener("visibilitychange", onVisChange);
    }

    var readyPromise = fetch(rigUrl)
      .then(function (r) {
        if (!r.ok) throw new Error("Failed to load rig.json: " + r.status);
        return r.json();
      })
      .then(function (data) {
        rig = data;
        var W = rig.canvas.width, H = rig.canvas.height;
        canvas.width = Math.round(W * opts.dpr);
        canvas.height = Math.round(H * opts.dpr);
        offCanvas.width = W;
        offCanvas.height = H;

        var tasks = [];
        if (rig.assets && rig.assets.staticFallback) {
          tasks.push(loadImage(skinDir + "/" + rig.assets.staticFallback).then(function (im) { staticImg = im; }));
        }
        if (rig.assets && rig.assets.emissive) {
          tasks.push(loadImage(skinDir + "/" + rig.assets.emissive).then(function (im) { emissiveImg = im; }));
        }
        if (rig.assets && rig.assets.emissiveBounce) {
          tasks.push(loadImage(skinDir + "/" + rig.assets.emissiveBounce).then(function (im) { emissiveBounceImg = im; }));
        }
        if (rig.assets && rig.assets.rim) {
          tasks.push(loadImage(skinDir + "/" + rig.assets.rim).then(function (im) { rimImg = im; }));
        }
        if (rig.assets && rig.assets.sequence && rig.assets.sequence.file) {
          seqTotalMs = rig.assets.sequence.durationMs || 3400;
          tasks.push(
            decodeWebpSequence(skinDir + "/" + rig.assets.sequence.file, rig.assets.sequence.frames).then(function (res) {
              seqFrames = res.frames;
              if (!seqFrames) return loadImage(res.fallbackUrl).then(function (im) { seqFallbackImg = im; });
            })
          );
        }
        var partNames = Object.keys(rig.parts || {});
        for (var i = 0; i < partNames.length; i++) {
          (function (pn) {
            tasks.push(loadImage(skinDir + "/" + rig.parts[pn].file).then(function (im) { partImgs[pn] = im; }));
          })(partNames[i]);
        }
        return Promise.all(tasks);
      })
      .then(function () {
        if (destroyed) return;
        ready = true;
        initMs = performance.now() - initStart;
        render();
        if (!opts.paused) start();
      })
      .catch(function (err) {
        loadError = err;
        ready = true;
        render();
      });

    return {
      version: VERSION,
      canvas: canvas,
      ready: readyPromise,
      start: start,
      stop: stop,
      render: render,
      triggerSignatureIdle: function () {
        if (!rig || opts.reducedMotion || opts.staticFallback) return;
        startSignatureIdle();
      },
      setTime: function (sec) {
        simTime = 0;
        rand = prng(opts.seed);
        st.breathPhase = 0.08;
        st.blinkTimer = 1.45; st.blinkActive = false; st.blinkAmount = 0; st.blinkQueueDouble = false;
        st.gazeTimer = 1.15; st.gazeX = 0; st.gazeY = 0; st.gazeTargetX = 0; st.gazeTargetY = 0;
        st.headTimer = 1.6; st.headDeg = 0; st.headDegVel = 0; st.headTargetDeg = 0;
        st.headNodY = 0; st.headNodVel = 0; st.headTargetNodY = 0;
        st.earLTimer = 0.9; st.earLDeg = 0; st.earLVel = 0; st.earLTarget = 0;
        st.earRTimer = 1.7; st.earRDeg = 0; st.earRVel = 0; st.earRTarget = 0;
        st.collarTiltDeg = 0; st.collarTiltVel = 0; st.collarSwayX = 0; st.collarSwayVel = 0;
        st.sigTimer = 11.8; st.sigActive = false; st.sigElapsed = 0; st.sigBlinkDone = false;
        st.sigNodY = 0; st.sigTiltDeg = 0; st.sigBreathBoost = 0; st.sigEarPerk = 0; st.sigGazeLock = 0; st.sigWarmth = 0; st.sigCloakImpulse = 0;
        var steps = Math.max(0, Math.round(sec * 60));
        for (var i = 0; i < steps; i++) stepBio(1 / 60);
        render();
      },
      forceBlink: function (amount) {
        st.blinkAmount = clamp(amount, 0, 1);
        st.blinkActive = false;
        st.blinkQueueDouble = false;
        render();
      },
      setOptions: function (next) {
        if (!next) return;
        if (next.emissive !== undefined) opts.emissive = !!next.emissive;
        if (next.lightMode !== undefined) opts.lightMode = String(next.lightMode);
        if (next.reducedMotion !== undefined) opts.reducedMotion = !!next.reducedMotion;
        if (next.staticFallback !== undefined) opts.staticFallback = !!next.staticFallback;
        if (next.lowPerf !== undefined) opts.lowPerf = !!next.lowPerf;
        if (next.paused !== undefined) {
          opts.paused = !!next.paused;
          if (opts.paused) stop(); else start();
        }
        render();
      },
      getMetrics: function () {
        var avgDt = frameTimes.length ? frameTimes.reduce(function (a, b) { return a + b; }, 0) / frameTimes.length : 16.67;
        var avgDraw = drawTimes.length ? drawTimes.reduce(function (a, b) { return a + b; }, 0) / drawTimes.length : 0;
        var sortedDraw = drawTimes.slice().sort(function (a, b) { return a - b; });
        var p95Draw = sortedDraw.length ? sortedDraw[Math.floor(sortedDraw.length * 0.95)] : 0;
        return {
          version: VERSION,
          ready: ready,
          rigMode: rig ? (rig.rigMode || "torso") : null,
          skinId: rig ? rig.skinId : null,
          lightMode: opts.lightMode,
          fps: avgDt > 0 ? Math.round(1000 / avgDt) : 0,
          avgDrawMs: Number(avgDraw.toFixed(3)),
          p95DrawMs: Number(p95Draw.toFixed(3)),
          initMs: Number(initMs.toFixed(1)),
          totalFrames: totalFrames,
          droppedFrames: droppedFrames,
          breath: Number(breathEnvelope(st.breathPhase).toFixed(3)),
          blinkAmount: Number(st.blinkAmount.toFixed(3)),
          heartbeatAlpha: Number(st.heartbeatAlpha.toFixed(3)),
          bounceAlpha: Number(st.bounceAlpha.toFixed(3)),
          weightShiftX: Number(st.weightShiftX.toFixed(3)),
          signatureIdleActive: st.sigActive,
          signatureIdlePhase: st.sigActive ? Number((st.sigElapsed / st.sigDuration).toFixed(3)) : 0,
          error: loadError ? String(loadError) : null
        };
      },
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        stop();
        _activeInstances.delete(instanceToken);
        if (typeof document !== "undefined" && document.removeEventListener) {
          document.removeEventListener("visibilitychange", onVisChange);
        }
        Object.keys(partImgs).forEach(function (k) {
          try { partImgs[k].onload = null; partImgs[k].onerror = null; /* release ref */ } catch (_) {}
          delete partImgs[k];
        });
        [staticImg, emissiveImg, emissiveBounceImg, rimImg, seqFallbackImg].forEach(function (im) {
          if (im) { try { im.onload = null; im.onerror = null; /* release ref */ } catch (_) {} }
        });
        staticImg = emissiveImg = emissiveBounceImg = rimImg = seqFallbackImg = null;
        if (seqFrames) {
          seqFrames.forEach(function (bmp) { if (bmp && bmp.close) { try { bmp.close(); } catch (_) {} } });
          seqFrames = null;
        }
        try { offCanvas.width = 0; offCanvas.height = 0; } catch (_) {}
        rig = null;
      }
    };
  }

  var WAVE_A_SET = { iron_howler: 1, bloodmoon_whisper: 1, pack_veteran: 1 };
  var WAVE_B_SET = {
    dominion_alpha: 1, ghost_ledger_alpha: 1, lunarhowl: 1, frostborn: 1, shardglass: 1,
    biohazard: 1, raider_warlord: 1, blue_moon_hunter: 1, vault_warden_alpha: 1,
    unbroken_alpha: 1, token_supporter: 1, believe_holder: 1, pack_recruiter: 1, shardborn_wardener: 1
  };
  function isSkinEnabled(skinId, searchStr) {
    var qs = new URLSearchParams(typeof searchStr === "string" ? searchStr : (typeof location !== "undefined" ? location.search : ""));
    if (qs.get("livingHeroV2") === "0") return false;
    if (qs.get("livingHeroSkin") === skinId) return true;
    if (qs.get("livingHeroV2") === "1") return !!(WAVE_A_SET[skinId] || WAVE_B_SET[skinId] || skinId === "hearthkeeper");
    if (qs.get("livingHeroWaveA") === "1" && WAVE_A_SET[skinId]) return true;
    if (qs.get("livingHeroWaveB") === "1" && WAVE_B_SET[skinId]) return true;
    return false; // Default OFF for safe production gating
  }
  function getDiagnostics() {
    return {
      version: VERSION,
      activeInstances: _activeInstances.size,
      activeRafs: _activeRafs.size
    };
  }

  return {
    version: VERSION,
    mount: mount,
    isSkinEnabled: isSkinEnabled,
    getDiagnostics: getDiagnostics
  };
}));
