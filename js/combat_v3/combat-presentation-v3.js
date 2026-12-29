/*!
 * Alpha Husky — Combat Presentation Runtime V3
 * Version 3.1.0 · MIT License · zero dependencies (compatible with the existing GSAP 3.15.1 host; does not require it)
 *
 * Event-driven, Canvas2D-native presentation layer for Tactical Ops.
 * Consumes normalized cues from AHCombatEventContractV3 (built from authoritative
 * BattleState snapshots + BattleEvent[]) and renders the 7-beat choreography:
 *   Intention -> Anticipation -> Execution -> Contact -> Consequence -> Recovery -> Next Opportunity
 *
 * Guarantees:
 *  - Never mutates combat state; simulation resolves instantly and authoritatively.
 *  - Presentation-only hit-stop freezes FX/pose clocks, never input or simulation.
 *  - Feature gate: ?combatV3=1 enables (default OFF); ?combatV3=0 forces rollback.
 *  - Quality modes: standard | low | reduced | static.
 *  - Pauses on document.hidden; destroy() releases rAF, listeners, pools.
 */
(function (root) {
  "use strict";

  var VERSION = "3.1.0";
  var Contract = root.AHCombatEventContractV3;
  var Registry = root.AHCombatFxRegistryV3;
  var Anim = root.AHTacticalUnitAnimatorV3;

  var QUALITY = {
    standard: { particles: 140, trails: true, glow: true, impulse: 1, idle: true, ghosts: true, hitStop: 1 },
    low:      { particles: 48,  trails: true, glow: false, impulse: 0.5, idle: true, ghosts: false, hitStop: 0.6 },
    reduced:  { particles: 12,  trails: false, glow: false, impulse: 0, idle: false, ghosts: false, hitStop: 0 },
    static:   { particles: 0,   trails: false, glow: false, impulse: 0, idle: false, ghosts: false, hitStop: 0 }
  };

  function readFlag(search) {
    try {
      var q = new URLSearchParams(search != null ? search : root.location.search);
      if (q.get("combatV3") === "0") return false;
      if (q.get("combatV3") === "1") return true;
    } catch (e) {}
    return false;
  }

  function detectQuality() {
    try {
      if (root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches) return "reduced";
      var d = root.document;
      if (d && (d.documentElement.classList.contains("ah-perf-lite") || (d.body && d.body.classList.contains("ah-perf-lite")))) return "low";
      var c = root.navigator && root.navigator.connection;
      if (c && c.saveData) return "low";
    } catch (e) {}
    return "standard";
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hexA(hex, a) {
    var h = hex.replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + clamp(a, 0, 1) + ")";
  }

  /**
   * create(options)
   *  options.stage: host adapter {
   *     anchor(unitId) -> { x, y, h, w } ground point (feet) in overlay CSS px, sprite height/width
   *     unit(unitId) -> unit snapshot (team, role, defId, statuses...)
   *     tile(c, r) -> { x, y }
   *  }
   *  options.quality, options.enabled
   */
  function create(options) {
    options = options || {};
    var stage = options.stage;
    var qualityName = options.quality || detectQuality();
    var Q = QUALITY[qualityName] || QUALITY.standard;
    var enabled = options.enabled !== false;
    var groundedMove = options.groundedMove !== false;
    var groundTrace = options.groundTrace === true;
    var groundSamples = {};
    var destroyed = false;
    var paused = false;

    var clock = 0;            // presentation ms (frozen during hit-stop)
    var wall = 0;
    var hitStopLeft = 0;
    var sequences = [];       // active action sequences
    var fx = [];              // timed effects
    var floats = [];          // damage/heal numbers (V3 styled)
    var pool = [];
    var activeParticles = 0;
    var camera = { x: 0, y: 0, t: 0, dur: 0, amp: 0, dx: 0, dy: 0 };
    var poses = {};           // unitId -> pose
    var stats = { frames: 0, peakParticles: 0, fxSpawned: 0, sequences: 0, drawCalls: 0, lastFrameMs: 0, beats: [] };
    var listeners = [];

    function on(target, ev, fn, opt) { target.addEventListener(ev, fn, opt); listeners.push([target, ev, fn, opt]); }

    if (root.document) {
      on(root.document, "visibilitychange", function () { paused = !!root.document.hidden; });
      paused = !!root.document.hidden;
    }

    // ---------- particles ----------
    function spawnParticle(p) {
      if (activeParticles >= Q.particles) return;
      var o = pool.pop() || {};
      o.x = p.x; o.y = p.y; o.vx = p.vx; o.vy = p.vy; o.life = 0; o.max = p.max; o.size = p.size;
      o.color = p.color; o.gravity = p.gravity || 0; o.drag = p.drag == null ? 0.92 : p.drag;
      o.shape = p.shape || "dot"; o.rot = p.rot || 0; o.vr = p.vr || 0; o.alive = true;
      o.kind = "particle";
      fx.push(o);
      activeParticles++;
      if (activeParticles > stats.peakParticles) stats.peakParticles = activeParticles;
    }

    function burst(x, y, dir, count, color, opts) {
      opts = opts || {};
      if (qualityName === "low") count = Math.ceil(count * 0.45);
      if (qualityName === "reduced") count = Math.min(count, 3);
      if (qualityName === "static") count = 0;
      var base = Math.atan2(dir.y, dir.x);
      for (var i = 0; i < count; i++) {
        var spread = opts.spread == null ? 1.1 : opts.spread;
        var a = base + (Math.random() - 0.5) * spread * 2;
        var sp = (opts.speed || 90) * (0.5 + Math.random() * 0.8);
        spawnParticle({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.up || 0), max: (opts.life || 380) * (0.7 + Math.random() * 0.6), size: (opts.size || 2.2) * (0.7 + Math.random() * 0.7), color: color, gravity: opts.gravity == null ? 160 : opts.gravity, shape: opts.shape || "spark", rot: a });
      }
    }

    function addFx(o) { o.life = 0; fx.push(o); stats.fxSpawned++; return o; }

    // ---------- helpers ----------
    function anchor(id) { return stage.anchor(id); }
    function bodyPoint(id) { var a = anchor(id); return a ? { x: a.x, y: a.y - a.h * 0.52, g: a.y, h: a.h, w: a.w } : null; }
    function dirBetween(aId, bId) {
      var a = anchor(aId), b = anchor(bId);
      if (!a || !b) return { x: 1, y: 0 };
      var dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
      return { x: dx / l, y: dy / l };
    }
    function setPose(id, pose) { poses[id] = pose; }
    function color(n) { return Registry.color(n); }

    function impulse(dir, amp) {
      if (!Q.impulse || !amp) return;
      camera.amp = Math.min(amp, 3.2) * 0.6 * Q.impulse; camera.dx = dir.x; camera.dy = dir.y; camera.t = 0; camera.dur = 150;
    }

    // ---------- sequence scheduling ----------
    /**
     * Play a confirmed frame.
     * input: { frame, normalized, before, after }
     * Returns duration ms of presentation (informational; host never blocks simulation on it).
     */
    function playFrame(input) {
      if (destroyed || !enabled) return 0;
      var norm = input.normalized || Contract.normalizeFrame(input.frame);
      var cues = norm.cues;
      var before = input.frame.before, after = input.frame.after;
      var actorId = norm.actorId;
      var skillId = norm.skillId;
      var seq = { t: 0, cues: cues, actorId: actorId, skillId: skillId, before: before, after: after, steps: [], done: false, kind: input.frame.kind };
      stats.sequences++;

      var dmg = cues.filter(function (c) { return c.cue === "damage"; });
      var heals = cues.filter(function (c) { return c.cue === "heal"; });
      var statuses = cues.filter(function (c) { return c.cue === "status_apply"; });
      var moves = cues.filter(function (c) { return c.cue === "move"; });
      var ticks = cues.filter(function (c) { return c.cue === "status_tick"; });
      var expires = cues.filter(function (c) { return c.cue === "status_expire"; });
      var defeats = cues.filter(function (c) { return c.cue === "unit_defeat"; });
      var endCue = cues.filter(function (c) { return c.cue === "victory" || c.cue === "defeat"; })[0];

      var speed = qualityName === "static" ? 0 : 1;

      // Movement
      moves.forEach(function (m) {
        if (!m.from || !m.to) return;
        seq.steps.push({ at: 0, fn: function () { startMove(m, seq); } });
      });

      // Turn-start bleed ticks / expiries
      ticks.forEach(function (tk, i) {
        seq.steps.push({ at: 60 + i * 80, fn: function () { statusTick(tk); } });
      });
      expires.forEach(function (ex, i) {
        seq.steps.push({ at: 40 + i * 60, fn: function () { statusExpire(ex); } });
      });

      if (skillId && actorId) {
        var def = Registry.skill(skillId);
        var targets = [];
        dmg.forEach(function (d) { if (targets.indexOf(d.targetId) < 0) targets.push(d.targetId); });
        heals.forEach(function (d) { if (targets.indexOf(d.targetId) < 0) targets.push(d.targetId); });
        statuses.forEach(function (d) { if (targets.indexOf(d.targetId) < 0) targets.push(d.targetId); });
        var primary = targets[0] || actorId;
        var offensive = dmg.length > 0;
        var moveDelay = moves.length ? 240 : 0;
        var T = { intention: moveDelay, anticipation: moveDelay + 70, execution: moveDelay + 230, contact: moveDelay + 360, consequence: moveDelay + 380, recovery: moveDelay + 520, end: moveDelay + 760 };
        if (def.weight === "heavy") { T.execution += 90; T.contact += 120; T.consequence += 120; T.recovery += 150; T.end += 170; }
        if (def.motion === "sweep") { T.execution += 10; }
        if (!offensive) { T.contact = T.execution + 120; T.consequence = T.contact; T.recovery = T.contact + 120; T.end = T.contact + 520; }
        if (qualityName === "reduced") { var k = 0.6; for (var kk in T) T[kk] = moveDelay + (T[kk] - moveDelay) * k; }
        if (qualityName === "static") { for (var ks in T) T[ks] = 0; }
        seq.timing = T; seq.def = def; seq.primary = primary; seq.targets = targets;

        // Beat 1 Intention: actor glint + target confirmation
        seq.steps.push({ at: T.intention, beat: "intention", fn: function () {
          var a = bodyPoint(actorId);
          if (a && qualityName !== "static") addFx({ kind: "glint", x: a.x, y: a.y, max: 220, color: color(def.accent), r: a.h * 0.42 });
          targets.forEach(function (tid) { if (tid !== actorId) { var b = anchor(tid); if (b) addFx({ kind: "confirm", x: b.x, y: b.y, max: T.contact - T.intention, color: offensive ? color(def.accent) : color(def.color), w: b.w }); } });
          if (def.aoe || targets.length > 1) {
            var origin = anchor(def.aoe === "ring" || !offensive ? actorId : primary);
            if (origin) addFx({ kind: "aoe", x: origin.x, y: origin.y, max: T.contact - T.intention + 200, color: color(def.color), radius: origin.w * (targets.length > 1 ? 2.6 : 2.2) });
          }
          // enemy anticipation telegraph: role-specific threat shape at the acting enemy's feet
          var actorUnit = stage.unit(actorId);
          if (actorUnit && actorUnit.team === "enemy" && qualityName !== "static" && a) {
            var role = actorUnit.role === "leader" ? "COMMANDER" : String(actorUnit.archetype || actorUnit.arch || "").toUpperCase();
            var tg = Registry.ENEMY_TELEGRAPH[role] || Registry.ENEMY_TELEGRAPH.SKIRMISHER;
            var tb = anchor(actorId);
            if (tb) addFx({ kind: "telegraph", x: tb.x, y: tb.y, max: Math.max(160, T.contact - T.intention), color: color(tg.color), shape: tg.shape, w: tb.w, h: tb.h, dir: dirBetween(actorId, primary) });
          }
        } });
        // Beat 2 Anticipation
        seq.steps.push({ at: T.anticipation, beat: "anticipation", fn: function () { seq.phase = "anticipation"; seq.phaseStart = seq.t; } });
        // Beat 3 Execution
        seq.steps.push({ at: T.execution, beat: "execution", fn: function () {
          seq.phase = "execution"; seq.phaseStart = seq.t;
          if (def.motion === "projectile" && offensive) {
            var a = bodyPoint(actorId), b = bodyPoint(primary);
            if (a && b) addFx({ kind: "bolt", x0: a.x, y0: a.y, x1: b.x, y1: b.y, max: Math.max(60, T.contact - T.execution), color: color(def.color), accent: color(def.accent) });
          }
          if (def.motion === "pulse") {
            var a2 = bodyPoint(actorId), b2 = bodyPoint(primary);
            if (a2 && b2) addFx({ kind: "jam", x0: a2.x, y0: a2.y, x1: b2.x, y1: b2.y, max: Math.max(80, T.contact - T.execution + 120), color: color(def.color) });
          }
        } });
        // Beat 4 Contact
        seq.steps.push({ at: T.contact, beat: "contact", fn: function () {
          seq.phase = "contact"; seq.phaseStart = seq.t;
          contact(seq, def, dmg, heals, statuses, primary, offensive);
        } });
        // Beat 5 Consequence (numbers, statuses) right after contact
        seq.steps.push({ at: T.consequence, beat: "consequence", fn: function () {
          consequence(seq, def, dmg, heals, statuses, cues);
        } });
        // Beat 6 Recovery
        seq.steps.push({ at: T.recovery, beat: "recovery", fn: function () { seq.phase = "recovery"; seq.phaseStart = seq.t; } });
        seq.steps.push({ at: T.end, beat: "next", fn: function () { seq.phase = "done"; } });
        seq.duration = T.end + 200;
      } else {
        seq.duration = (moves.length ? 300 : 0) + (ticks.length ? 500 : 0) + 120;
      }

      defeats.forEach(function (d) {
        var at = seq.timing ? seq.timing.consequence + 80 : 80;
        seq.steps.push({ at: at, fn: function () { defeatFx(d); } });
      });
      cues.filter(function (c) { return c.cue === "objective_update"; }).forEach(function (o) {
        seq.steps.push({ at: seq.timing ? seq.timing.consequence + 120 : 100, fn: function () { objectiveFx(o); } });
      });
      if (endCue) {
        seq.steps.push({ at: (seq.duration || 400) + 100, fn: function () { endBeat(endCue.cue); } });
        seq.duration = (seq.duration || 400) + 1200;
      }
      cues.filter(function (c) { return c.cue === "turn_change"; }).forEach(function (tc) {
        seq.steps.push({ at: 0, fn: function () { var a = anchor(tc.actorId); if (a && qualityName !== "static") addFx({ kind: "turn", x: a.x, y: a.y, max: 420, w: a.w, unitId: tc.actorId }); } });
      });

      seq.steps.sort(function (a, b) { return a.at - b.at; });
      seq.next = 0;
      sequences.push(seq);
      return seq.duration;
    }

    function startMove(m, seq) {
      var a = stage.tile(m.from.c, m.from.r), b = stage.tile(m.to.c, m.to.r);
      if (!a || !b) return;
      var dur = qualityName === "static" ? 0 : qualityName === "reduced" ? 180 : 260;
      addFx({ kind: "path", x0: a.x, y0: a.y, x1: b.x, y1: b.y, max: dur + 260, color: "#bfe6f2" });
      seq.moves = seq.moves || {};
      seq.moves[m.actorId] = { from: a, to: b, t0: seq.t, dur: dur };
      if (dur > 0 && Q.particles) {
        for (var i = 1; i <= 3; i++) {
          (function (i) {
            setTimeoutLike(seq, dur * i / 4, function () {
              var x = a.x + (b.x - a.x) * i / 4, y = a.y + (b.y - a.y) * i / 4;
              burst(x, y, { x: 0, y: -1 }, 2, "rgba(200,220,230,0.7)", { speed: 22, life: 320, gravity: 30, size: 1.6, spread: 1.4, shape: "dot" });
            });
          })(i);
        }
      }
    }
    function setTimeoutLike(seq, delay, fn) { seq.steps.push({ at: seq.t + delay, fn: fn }); seq.steps.sort(function (a, b) { return a.at - b.at; }); seq.next = seq.steps.findIndex ? Math.max(0, seq.steps.findIndex(function (s) { return !s.fired; })) : 0; }

    function contact(seq, def, dmg, heals, statuses, primary, offensive) {
      var actorId = seq.actorId;
      if (offensive) {
        dmg.forEach(function (d, idx) {
          var b = bodyPoint(d.targetId);
          if (!b) return;
          var dir = dirBetween(actorId, d.targetId);
          var heavy = def.weight === "heavy";
          var guarded = d.guardPrevented > 0;
          if (qualityName !== "static") {
            if (def.trail !== "none" && Q.trails) {
              addFx({ kind: "slash", x: b.x, y: b.y, g: b.g, h: b.h, w: b.w, max: heavy ? 340 : 250, color: color(def.color), accent: color(def.accent), dir: dir, heavy: heavy, trail: def.trail, actor: def.actor, flip: idx % 2 === 1 });
            }
            // restrained contact glint (shape-led impact, not a bloom)
            addFx({ kind: "flash", x: b.x - dir.x * b.w * 0.15, y: b.y, max: heavy ? 150 : 110, color: guarded ? "#9fd0ff" : heavy ? "#fff1cf" : "#ffffff", r: b.h * (heavy ? 0.22 : 0.15) });
            if (def.impact === "shock" || heavy) addFx({ kind: "shock", x: b.x, y: b.g, max: heavy ? 420 : 320, color: color(def.accent), r: b.w * (heavy ? 1.25 : 0.8), heavy: heavy });
            if (def.impact === "bite") addFx({ kind: "bite", x: b.x, y: b.y + b.h * 0.05, max: 300, color: color(def.color), accent: color(def.accent), dir: dir, w: b.w, h: b.h });
            if (def.impact === "pierce") addFx({ kind: "pierce", x: b.x, y: b.y, max: 240, color: color(def.color), dir: dir, w: b.w });
            if (def.actor === "pet" && Q.trails) {
              var pa = anchor(actorId);
              if (pa) addFx({ kind: "pawTrail", x0: pa.x, y0: pa.y, x1: b.x, y1: b.g, max: 620, color: color(def.color), w: pa.w });
            }
          }
          if (guarded) {
            addFx({ kind: "guardFlash", x: b.x, y: b.y, max: 520, color: "#9fd0ff", h: b.h, w: b.w, g: b.g, dir: dirBetween(actorId, d.targetId) });
            setReaction(d.targetId, "guard", dir, 360);
            burst(b.x, b.y, { x: -dir.x, y: -dir.y }, 4, "#cfe8ff", { speed: 60, life: 320, shape: "shard", gravity: 60 });
          } else {
            setReaction(d.targetId, heavy ? "heavy" : "hit", dir, heavy ? 380 : 300);
            var shardColor = def.actor === "enemy" ? "#ffb199" : def.trail === "fang" ? "#e8fbff" : "#dff6ff";
            burst(b.x, b.y, dir, heavy ? 8 : 4, shardColor, { speed: heavy ? 130 : 95, life: heavy ? 380 : 280, shape: "spark", gravity: 200 });
            if (heavy) burst(b.x, b.g, { x: 0, y: -1 }, 4, "rgba(190,205,215,0.75)", { speed: 46, life: 420, shape: "dot", gravity: 40, spread: 1.6 });
          }
          if (idx === 0) {
            var hs = (def.hitStopMs || 0) * Q.hitStop * (guarded ? 0.6 : 1);
            if (hs > 0) hitStopLeft = Math.max(hitStopLeft, hs);
            impulse(dir, guarded ? 1.2 : def.impulse);
          }
        });
      } else {
        // support / buff / guard / heal casts
        var a = bodyPoint(actorId);
        if (def.motion === "brace" || def.category === "guard") {
          statuses.concat([]).forEach(function () {});
        }
        if (a && qualityName !== "static") addFx({ kind: "castRing", x: a.x, y: a.g, max: 520, color: color(def.color), w: a.w });
        if (def.category === "buff" && a && qualityName !== "static") addFx({ kind: "howl", x: a.x, y: a.y - a.h * 0.25, g: a.g, w: a.w, max: 820, color: color(def.color), accent: color(def.accent) });
        if (a && qualityName !== "static" && (def.motion === "brace" || def.category === "guard")) {
          var face = { x: -1, y: 0 };
          var foeU = stage.unitsForStatus ? stage.unitsForStatus().filter(function (u) { return !u.defeated && u.team !== ((stage.unit(actorId) || {}).team); })[0] : null;
          if (foeU) face = dirBetween(foeU.id, actorId);
          addFx({ kind: "guardFlash", x: a.x, y: a.y, max: 760, color: "#9fd0ff", h: a.h, w: a.w, g: a.g, dir: { x: -face.x, y: -face.y }, brace: true });
        }
        if (a && qualityName !== "static" && def.category === "heal") addFx({ kind: "sigil", sigil: "mend", x: a.x, y: a.g, max: 700, color: "#8fe3b0", w: a.w });
      }
    }

    function consequence(seq, def, dmg, heals, statuses, cues) {
      dmg.forEach(function (d, i) {
        var b = bodyPoint(d.targetId); if (!b) return;
        floats.push({ x: b.x + (i % 2 ? 10 : -6), y: b.g - b.h - 18, text: "-" + d.amount, color: d.guardPrevented ? "#bcdcff" : def.weight === "heavy" ? "#ffd98a" : "#ffffff", size: def.weight === "heavy" ? 20 : 16, life: 0, max: 900, heavy: def.weight === "heavy" });
        if (d.guardPrevented) floats.push({ x: b.x, y: b.y - b.h * 0.62, text: "GUARD -" + d.guardPrevented, color: "#9fd0ff", size: 11, life: 0, max: 1000 });
      });
      heals.forEach(function (h) {
        var b = bodyPoint(h.targetId); if (!b) return;
        floats.push({ x: b.x, y: b.g - b.h - 18, text: "+" + h.amount, color: "#8fe3b0", size: 16, life: 0, max: 900 });
        if (qualityName !== "static") {
          addFx({ kind: "healGlow", x: b.x, y: b.g, max: 700, color: "#8fe3b0", w: b.w, h: b.h });
          for (var i = 0; i < (qualityName === "standard" ? 7 : 3); i++) spawnParticle({ x: b.x + (Math.random() - 0.5) * b.w * 0.7, y: b.g - Math.random() * 6, vx: (Math.random() - 0.5) * 10, vy: -30 - Math.random() * 30, max: 700, size: 2, color: "#a9f0c6", gravity: -10, shape: "plus" });
        }
        setReaction(h.targetId, "heal", { x: 0, y: 0 }, 400);
      });
      statuses.forEach(function (s, i) {
        var b = bodyPoint(s.targetId); if (!b) return;
        var sd = Registry.status(s.status);
        addFx({ kind: "status", x: b.x, y: b.y, g: b.g, max: qualityName === "static" ? 500 : 760, color: color(sd.color), shape: sd.shape, motion: sd.motion, h: b.h, w: b.w, status: s.status });
        var src = s.actorId && s.actorId !== s.targetId ? bodyPoint(s.actorId) : null;
        if (src && qualityName !== "static" && (sd.tone === "buff" || sd.tone === "defend" || s.status === "DEF_UP")) {
          addFx({ kind: "thread", x0: src.x, y0: src.y, x1: b.x, y1: b.y, max: 520, color: color(sd.color) });
        }
      });
      cues.filter(function (c) { return c.cue === "ally_protect"; }).forEach(function (p) {
        var b = bodyPoint(p.targetId); if (!b) return;
        addFx({ kind: "protect", x: b.x, y: b.y, g: b.g, max: 820, color: "#9fd0ff", h: b.h, w: b.w });
      });
      cues.filter(function (c) { return c.cue === "interrupt"; }).forEach(function (p) {
        var b = bodyPoint(p.targetId); if (!b) return;
        addFx({ kind: "interrupt", x: b.x, y: b.y - b.h * 0.6, max: 620, color: "#b58cff" });
      });
    }

    function statusTick(tk) {
      var b = bodyPoint(tk.targetId); if (!b) return;
      floats.push({ x: b.x + 8, y: b.g - b.h - 18, text: "-" + tk.amount, color: "#ff8a98", size: 14, life: 0, max: 850 });
      addFx({ kind: "bleedTick", x: b.x, y: b.y, max: 520, color: "#d9485a", h: b.h });
    }
    function statusExpire(ex) {
      var b = bodyPoint(ex.targetId); if (!b) return;
      addFx({ kind: "expire", x: b.x, y: b.g, max: 420, color: "#9fb3c0", w: b.w });
    }
    var dissolves = {};   // unitId -> { mode, t, dur, emberT }
    var dissolveEngine = null;
    function dissolveAllowed() { return qualityName === "standard" || qualityName === "low"; }
    function startDissolve(id, mode) {
      if (!dissolveAllowed()) return false;
      if (!dissolveEngine || dissolveEngine.quality !== qualityName) dissolveEngine = createDissolve(qualityName);
      if (!dissolveEngine) return false;
      dissolveEngine.reset();
      dissolves[id] = { mode: mode, t: 0, dur: mode === "materialize" ? 240 : 520, emberT: 0 };
      return true;
    }

    function defeatFx(d) {
      var b = bodyPoint(d.targetId); if (!b) return;
      var u = stage.unit(d.targetId);
      var enemy = !u || u.team === "enemy";
      var dir = { x: enemy ? 1 : -1, y: 0 };
      var dissolved = enemy && startDissolve(d.targetId, "defeat");
      reactions[d.targetId] = { kind: "defeat", t: 0, dur: dissolved ? 560 : 620, dir: dir, dissolve: dissolved };
      addFx({ kind: "down", x: b.x, y: b.g, max: 700, color: enemy ? "#ff9a5c" : "#9fd0ff", w: b.w });
      if (!dissolved) burst(b.x, b.y, { x: 0, y: -1 }, 10, "rgba(210,225,235,0.8)", { speed: 40, life: 600, shape: "dot", gravity: -20, spread: 2 });
    }
    function objectiveFx(o) {
      if (stage.objectiveAnchor) {
        var a = stage.objectiveAnchor();
        if (a) addFx({ kind: "objective", x: a.x, y: a.y, max: 900, color: "#7fe0ff", done: !!o.completed });
      }
    }
    function endBeat(kind) {
      addFx({ kind: "end", end: kind, max: 1400, color: kind === "victory" ? "#ffd98a" : "#ff6a55" });
    }

    var reactions = {};
    function setReaction(id, kind, dir, dur) { reactions[id] = { kind: kind, t: 0, dur: dur, dir: dir }; }

    // ---------- update ----------
    function update(dtMs) {
      if (destroyed) return;
      var dt = Math.min(dtMs, 50);
      wall += dt;
      stats.frames++;
      if (paused) return;
      var pdt = dt;
      if (hitStopLeft > 0) { hitStopLeft -= dt; pdt = dt * 0.08; }
      clock += pdt;

      // sequences
      for (var s = sequences.length - 1; s >= 0; s--) {
        var seq = sequences[s];
        seq.t += pdt;
        while (seq.next < seq.steps.length && seq.steps[seq.next].at <= seq.t) {
          var st = seq.steps[seq.next];
          seq.next++;
          if (!st.fired) { st.fired = true; try { st.fn(); } catch (e) { stats.lastError = String(e && e.message || e); } }
        }
        if (seq.t > (seq.duration || 0) + 50 && seq.next >= seq.steps.length) { seq.done = true; sequences.splice(s, 1); }
      }

      // reactions
      for (var id in reactions) {
        reactions[id].t += pdt;
        if (reactions[id].t > reactions[id].dur && (reactions[id].kind !== "defeat" || reactions[id].preview)) delete reactions[id];
      }
      for (var did in dissolves) {
        var ds = dissolves[did];
        ds.t += dt;
        if (ds.mode === "defeat" && qualityName !== "static" && dissolveEngine) {
          ds.emberT += dt;
          var interval = qualityName === "low" ? 150 : 68; // ~8 embers standard, ~3-4 low over 520 ms
          if (ds.emberT >= interval && ds.t < ds.dur) {
            ds.emberT = 0;
            var b = bodyPoint(did);
            if (b) {
              var pts = dissolveEngine.edgePoints("defeat", Math.min(1, ds.t / ds.dur), 1);
              pts.forEach(function (pt) {
                var ex = b.x - b.w * 0.5 + pt[0] * b.w;
                var ey = b.g - b.h + pt[1] * b.h;
                spawnParticle({ x: ex, y: ey, vx: (Math.random() - 0.5) * 14, vy: -26 - Math.random() * 22, max: 520, size: 1.7, color: Math.random() < 0.5 ? "#ff7b4a" : "#ffd98a", gravity: -12, shape: "dot", drag: 0.98 });
              });
            }
          }
        }
        if (ds.t > ds.dur + 40) delete dissolves[did];
      }

      // fx
      for (var i = fx.length - 1; i >= 0; i--) {
        var f = fx[i];
        f.life += pdt;
        if (f.kind === "particle" && f.alive) {
          var k = pdt / 1000;
          f.x += f.vx * k; f.y += f.vy * k; f.vy += f.gravity * k; f.vx *= f.drag; f.vy *= f.drag; f.rot += f.vr * k;
        }
        if (f.life >= f.max) {
          if (f.kind === "particle") { f.alive = false; activeParticles--; if (pool.length < 200) pool.push(f); }
          fx.splice(i, 1);
        }
      }
      for (var j = floats.length - 1; j >= 0; j--) { floats[j].life += dt; if (floats[j].life >= floats[j].max) floats.splice(j, 1); }

      if (camera.dur) { camera.t += dt; if (camera.t >= camera.dur) { camera.dur = 0; camera.x = 0; camera.y = 0; } else { var p = camera.t / camera.dur; var d = Math.sin(p * Math.PI * 2) * (1 - p) * camera.amp; camera.x = camera.dx * d; camera.y = camera.dy * d * 0.5; } }
      computePoses();
    }

    function computePoses() {
      poses = {};
      var opts = { reduced: qualityName === "reduced", staticMode: qualityName === "static", lowPerf: qualityName === "low" };
      // active sequences drive actor poses
      sequences.forEach(function (seq) {
        if (seq.moves) {
          for (var id in seq.moves) {
            var m = seq.moves[id];
            var p = m.dur ? clamp((seq.t - m.t0) / m.dur, 0, 1) : 1;
            var e = Anim.easeInOut(p);
            // MOVE-only legacy hop: preserve original duration/ease/projected
            // root. Never alter attack/reaction/knockback poses.
            var movingUnit = stage.unit(id);
            var mp = (!groundedMove || groundTrace) ? Anim.movePose(movingUnit, p, opts) : null;
            var moveBob = groundedMove ? 0 : mp.dy;
            if (groundTrace && movingUnit) {
              var row = groundSamples[id] || (groundSamples[id] = {role:movingUnit.role,archetype:movingUnit.archetype||null,samples:0,maxOriginalBob:0,maxRootResidual:0,endResidual:0});
              row.samples++; row.maxOriginalBob=Math.max(row.maxOriginalBob,Math.abs(mp.dy));
              row.maxRootResidual=Math.max(row.maxRootResidual,Math.abs(moveBob));
              if (p === 1) row.endResidual=Math.abs(moveBob);
            }
            poses[id] = { dx: (m.from.x + (m.to.x - m.from.x) * e) - m.to.x, dy: (m.from.y + (m.to.y - m.from.y) * e) - m.to.y + moveBob, rot: 0, sx: 1, sy: 1, alpha: 1, flash: 0, moving: p < 1 };
          }
        }
        if (!seq.skillId || !seq.actorId || !seq.timing) return;
        var T = seq.timing;
        var phase = null, pp = 0;
        if (seq.t >= T.anticipation && seq.t < T.execution) { phase = "anticipation"; pp = (seq.t - T.anticipation) / (T.execution - T.anticipation); }
        else if (seq.t >= T.execution && seq.t < T.contact) { phase = "execution"; pp = (seq.t - T.execution) / (T.contact - T.execution); }
        else if (seq.t >= T.contact && seq.t < T.recovery) { phase = "contact"; pp = (seq.t - T.contact) / (T.recovery - T.contact); }
        else if (seq.t >= T.recovery && seq.t < T.end) { phase = "recovery"; pp = (seq.t - T.recovery) / (T.end - T.recovery); }
        if (!phase) return;
        var target = seq.primary;
        var dir = target && target !== seq.actorId ? dirBetween(seq.actorId, target) : { x: 0, y: -1 };
        var a = anchor(seq.actorId), b = target ? anchor(target) : null;
        var reach = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 30;
        var poseOpts = { reduced: opts.reduced, staticMode: opts.staticMode, lowPerf: opts.lowPerf, actor: seq.def.actor };
        var pose = Anim.actionPose(stage.unit(seq.actorId), seq.def.motion, phase, pp, dir, reach, poseOpts);
        pose.facing = dir.x;
        // Shadow phantom afterimages: host draws sprite copies when it supports pose.ghosts
        if (seq.def.actor === "shadow" && Q.ghosts && (phase === "execution" || phase === "contact")) {
          var gd = phase === "execution" ? 1 : 1 - pp * 0.6;
          pose.ghosts = [
            { dx: pose.dx - dir.x * 16, dy: pose.dy - dir.y * 10, alpha: 0.34 * gd },
            { dx: pose.dx - dir.x * 30, dy: pose.dy - dir.y * 18, alpha: 0.18 * gd }
          ];
        }
        poses[seq.actorId] = pose;
        // trail follow
        if (phase === "execution" && seq.def.trail !== "none" && Q.trails && target !== seq.actorId) {
          seq.trailPts = seq.trailPts || [];
          var bp = bodyPoint(seq.actorId);
          if (bp) { seq.trailPts.push({ x: bp.x + pose.dx + dir.x * bp.w * 0.35, y: bp.y + pose.dy }); if (seq.trailPts.length > 7) seq.trailPts.shift(); }
        }
      });
      for (var rid in reactions) {
        var r = reactions[rid];
        var rp = Anim.reactionPose(stage.unit(rid), r.kind, clamp(r.t / r.dur, 0, 1), r.dir, opts);
        var base = poses[rid] || { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 };
        poses[rid] = { dx: base.dx + rp.dx, dy: base.dy + rp.dy, rot: base.rot + rp.rot, sx: base.sx * rp.sx, sy: base.sy * rp.sy, flash: rp.flash, alpha: rp.alpha, facing: base.facing, front: r.kind === "hit" || r.kind === "heavy" || r.kind === "guard" || r.kind === "defeat" };
      }
    }

    function attachDissolve(id, pose) {
      var ds = dissolves[id];
      if (!ds) return pose;
      var prog = clamp(ds.t / ds.dur, 0, 1);
      var out = pose === poses[id] ? pose : { dx: pose.dx, dy: pose.dy, rot: pose.rot, sx: pose.sx, sy: pose.sy, flash: pose.flash || 0, alpha: pose.alpha == null ? 1 : pose.alpha };
      if (prog >= 1 && ds.mode === "defeat") { out.dissolve = { mode: "defeat", progress: 1, done: true }; out.alpha = 0; return out; }
      out.dissolve = { mode: ds.mode, progress: prog, done: false };
      if (ds.mode === "defeat") { out.alpha = 1; out.rot = 0; out.sy = 1; out.sx = 1; out.front = true; }
      if (ds.mode === "materialize" && prog >= 1) out.dissolve = null;
      return out;
    }

    function getPose(id, unit, timeMs) {
      var p = poses[id];
      if (p) return attachDissolve(id, p);
      var opts = { reduced: qualityName === "reduced" || !Q.idle, staticMode: qualityName === "static", lowPerf: qualityName === "low" };
      var ip = Anim.idle(unit, timeMs == null ? wall : timeMs, opts);
      var base = { dx: ip.dx, dy: ip.dy, rot: ip.rot, sx: ip.sx, sy: ip.sy, flash: 0, alpha: 1 };
      if (reactions[id] && reactions[id].kind === "defeat") {
        var r = reactions[id];
        var rp = Anim.reactionPose(unit, "defeat", clamp(r.t / r.dur, 0, 1), r.dir, opts);
        base = { dx: rp.dx, dy: rp.dy, rot: rp.rot, sx: rp.sx, sy: rp.sy, flash: 0, alpha: rp.alpha };
      }
      return attachDissolve(id, base);
    }

    // ---------- draw ----------
    function draw(ctx, view) {
      if (destroyed || !enabled) return;
      stats.drawCalls = 0;
      ctx.save();
      // persistent status markers (shape + colour), small and above head, never over HP bars which host draws after
      if (stage.unitsForStatus) {
        stage.unitsForStatus().forEach(function (u) {
          if (u.defeated || !u.statuses || !u.statuses.length) return;
          var a = anchor(u.id); if (!a) return;
          var pose = poses[u.id];
          var ox = pose ? pose.dx : 0;
          u.statuses.slice(0, 4).forEach(function (s, i) {
            var sd = Registry.status(s.type);
            drawStatusGlyph(ctx, a.x + ox - (Math.min(4, u.statuses.length) - 1) * 6 + i * 12, a.y - a.h - 9, sd, color(sd.color), wall, u.id);
            stats.drawCalls++;
          });
          var guard = u.statuses.some(function (s) { return s.type === "GUARD"; });
          if (guard) { drawGuardRim(ctx, a.x + ox, a.y, a.w, 0.75); stats.drawCalls++; }
          var bind = u.statuses.some(function (s) { return s.type === "SPD_DOWN"; });
          if (bind) { drawFrostBind(ctx, a.x + ox, a.y, a.w, wall); stats.drawCalls++; }
        });
      }

      sequences.forEach(function (seq) {
        if (seq.trailPts && seq.trailPts.length > 1 && seq.def && Q.trails) {
          drawMotionTrail(ctx, seq.trailPts, color(seq.def.color), seq.def.weight === "heavy");
          stats.drawCalls++;
        }
      });

      fx.forEach(function (f) {
        var p = clamp(f.life / f.max, 0, 1);
        stats.drawCalls++;
        switch (f.kind) {
          case "particle": drawParticle(ctx, f, p); break;
          case "slash": drawSlash(ctx, f, p); break;
          case "flash": drawFlash(ctx, f, p); break;
          case "shock": drawShock(ctx, f, p); break;
          case "bite": drawBite(ctx, f, p); break;
          case "pierce": drawPierce(ctx, f, p); break;
          case "bolt": drawBolt(ctx, f, p); break;
          case "jam": drawJam(ctx, f, p); break;
          case "glint": drawGlint(ctx, f, p); break;
          case "confirm": drawConfirm(ctx, f, p); break;
          case "aoe": drawAoe(ctx, f, p); break;
          case "castRing": drawCastRing(ctx, f, p); break;
          case "howl": drawHowl(ctx, f, p); break;
          case "healGlow": drawHealGlow(ctx, f, p); break;
          case "status": drawStatusApply(ctx, f, p); break;
          case "thread": drawThread(ctx, f, p); break;
          case "protect": drawProtect(ctx, f, p); break;
          case "guardFlash": drawGuardFlash(ctx, f, p); break;
          case "interrupt": drawInterrupt(ctx, f, p); break;
          case "bleedTick": drawBleedTick(ctx, f, p); break;
          case "expire": drawExpire(ctx, f, p); break;
          case "down": drawDown(ctx, f, p); break;
          case "path": drawPath(ctx, f, p); break;
          case "objective": drawObjective(ctx, f, p); break;
          case "turn": drawTurn(ctx, f, p); break;
          case "telegraph": drawTelegraph(ctx, f, p); break;
          case "pawTrail": drawPawTrail(ctx, f, p); break;
          case "sigil": drawSigil(ctx, f, p); break;
          case "crit": drawCrit(ctx, f, p); break;
          case "end": drawEnd(ctx, f, p, view); break;
        }
      });

      floats.forEach(function (fl) {
        var p = fl.life / fl.max;
        var rise = qualityName === "reduced" || qualityName === "static" ? 10 : 30;
        var pop = p < 0.12 ? 0.7 + (p / 0.12) * 0.45 : 1.15 - Math.min(0.15, (p - 0.12) * 0.5);
        ctx.save();
        ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
        ctx.font = "900 " + Math.round(fl.size * pop) + "px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 3; ctx.strokeStyle = "rgba(5,10,14,0.85)";
        ctx.strokeText(fl.text, fl.x, fl.y - rise * Anim.easeOut(p));
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y - rise * Anim.easeOut(p));
        ctx.restore();
        stats.drawCalls++;
      });
      ctx.restore();
    }

    // ---------- painters ----------
    function drawParticle(ctx, f, p) {
      var a = 1 - p;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.fillStyle = f.color; ctx.strokeStyle = f.color;
      if (f.shape === "spark") {
        ctx.lineWidth = Math.max(1, f.size * 0.7);
        ctx.beginPath(); ctx.moveTo(-f.size * 2.2, 0); ctx.lineTo(f.size * 1.4, 0); ctx.stroke();
      } else if (f.shape === "shard") {
        ctx.beginPath(); ctx.moveTo(0, -f.size * 1.8); ctx.lineTo(f.size, 0); ctx.lineTo(0, f.size * 1.8); ctx.lineTo(-f.size * 0.6, 0); ctx.closePath(); ctx.fill();
      } else if (f.shape === "plus") {
        ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-f.size, 0); ctx.lineTo(f.size, 0); ctx.moveTo(0, -f.size); ctx.lineTo(0, f.size); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(0, 0, f.size, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    function drawMotionTrail(ctx, pts, col, heavy) {
      ctx.save();
      ctx.lineCap = "round";
      for (var i = 1; i < pts.length; i++) {
        var a = i / pts.length;
        ctx.strokeStyle = hexA(col, 0.08 + a * 0.28);
        ctx.lineWidth = (heavy ? 7 : 4) * a;
        ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
      }
      ctx.restore();
    }

    /** Tapered claw cut: curved stroke, thick in the middle, sharp at both tips. */
    function clawCut(ctx, cx, cy, R, a0, a1, width, col, alpha) {
      var N = 14;
      var outer = [], inner = [];
      for (var i = 0; i <= N; i++) {
        var t = i / N;
        var a = a0 + (a1 - a0) * t;
        var w = width * Math.pow(Math.sin(Math.PI * t), 0.7);
        outer.push([cx + Math.cos(a) * (R + w * 0.5), cy + Math.sin(a) * (R + w * 0.5)]);
        inner.push([cx + Math.cos(a) * (R - w * 0.5), cy + Math.sin(a) * (R - w * 0.5)]);
      }
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.fillStyle = col;
      ctx.beginPath();
      outer.forEach(function (q, i) { if (i === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); });
      inner.reverse().forEach(function (q) { ctx.lineTo(q[0], q[1]); });
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function drawSlash(ctx, f, p) {
      var dir = f.dir;
      var sweep = Anim.easeOut(Math.min(1, p * 2.2));
      var alpha = p < 0.55 ? 1 : 1 - (p - 0.55) / 0.45;
      var H = f.h || 70, W = f.w || 50;
      var base = Math.atan2(dir.y, dir.x);
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.globalAlpha = alpha;
      ctx.lineCap = "round";
      if (f.trail === "blade") {
        // Shadow: precision twin-blade cross-cut (X), second stroke delayed
        var L = Math.max(22, H * 0.42) * (f.heavy ? 1.2 : 1);
        var s1 = sweep, s2 = clamp((p - 0.12) * 2.4, 0, 1);
        [[base + 0.78, s1], [base - 0.78, s2]].forEach(function (st, i) {
          if (st[1] <= 0) return;
          var an = st[0];
          var x0 = -Math.cos(an) * L, y0 = -Math.sin(an) * L;
          var x1 = x0 + Math.cos(an) * 2 * L * st[1], y1 = y0 + Math.sin(an) * 2 * L * st[1];
          ctx.strokeStyle = hexA(f.color, 0.28); ctx.lineWidth = 8;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          ctx.strokeStyle = i === 0 ? "#eafffe" : hexA(f.color, 0.95); ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        });
      } else if (f.trail === "spear") {
        // CNC: straight thrust line punching through the target + small frost tip chevron
        var Lt = Math.max(26, W * 0.9) * sweep;
        ctx.strokeStyle = hexA(f.color, 0.35); ctx.lineWidth = f.heavy ? 9 : 6;
        ctx.beginPath(); ctx.moveTo(-dir.x * Lt, -dir.y * Lt); ctx.lineTo(dir.x * Lt * 0.7, dir.y * Lt * 0.7); ctx.stroke();
        ctx.strokeStyle = "#f2fbff"; ctx.lineWidth = f.heavy ? 3 : 2.2;
        ctx.beginPath(); ctx.moveTo(-dir.x * Lt, -dir.y * Lt); ctx.lineTo(dir.x * Lt * 0.7, dir.y * Lt * 0.7); ctx.stroke();
        var tipx = dir.x * Lt * 0.7, tipy = dir.y * Lt * 0.7;
        ctx.strokeStyle = hexA(f.accent, 0.95); ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tipx - Math.cos(base - 0.5) * 9, tipy - Math.sin(base - 0.5) * 9); ctx.lineTo(tipx, tipy); ctx.lineTo(tipx - Math.cos(base + 0.5) * 9, tipy - Math.sin(base + 0.5) * 9);
        ctx.stroke();
      } else if (f.trail === "fang") {
        // hostile bite: jagged jaw chevrons closing on the target
        var close = 1 - Anim.easeOut(Math.min(1, p * 2));
        var js = Math.max(10, H * 0.2);
        ctx.strokeStyle = hexA(f.color, 0.95); ctx.lineWidth = f.heavy ? 3.4 : 2.6;
        for (var k = -1; k <= 1; k += 2) {
          var yy = k * (js * 0.45 + close * js * 1.1);
          ctx.beginPath();
          ctx.moveTo(-js * 1.2, yy + k * 4); ctx.lineTo(-js * 0.4, yy - k * 3); ctx.lineTo(js * 0.4, yy + k * 3); ctx.lineTo(js * 1.2, yy - k * 4);
          ctx.stroke();
        }
      } else {
        // Alpha (and leader heavy claw): ice-steel claw rakes cut diagonally ACROSS the target body
        var len = H * (f.heavy ? 0.78 : 0.62);
        var ang = -Math.PI / 4 + (dir.x < 0 ? Math.PI / 2 : 0); // diagonal, mirrored by attack side
        var ux = Math.cos(ang), uy = Math.sin(ang);
        var nx = -uy, ny = ux;
        var cuts = 3;
        var spacing = H * (f.heavy ? 0.15 : 0.12);
        for (var c = 0; c < cuts; c++) {
          var sw = Anim.easeOut(clamp((p - c * 0.07) * 2.6, 0, 1));
          if (sw <= 0) continue;
          var off = (c - 1) * spacing;
          var cx = nx * off, cy = ny * off;
          var x0 = cx - ux * len * 0.5, y0 = cy - uy * len * 0.5;
          var x1 = x0 + ux * len * sw, y1 = y0 + uy * len * sw;
          ctx.lineCap = "round";
          ctx.strokeStyle = hexA(f.color, 0.35); ctx.lineWidth = (f.heavy ? 9 : 6.5);
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          ctx.strokeStyle = c === 1 ? "#f6fdff" : hexA(f.color, 0.98); ctx.lineWidth = (f.heavy ? 3.6 : 2.6);
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        }
        if (f.heavy) {
          // counter rake crossing the first set: reads as the heavier REND
          var sw2 = Anim.easeOut(clamp((p - 0.12) * 2.4, 0, 1));
          if (sw2 > 0) {
            var a2 = ang + Math.PI / 2;
            var vx = Math.cos(a2), vy = Math.sin(a2);
            var l2 = len * 0.9;
            var sx0 = -vx * l2 * 0.5, sy0 = -vy * l2 * 0.5;
            ctx.strokeStyle = hexA(f.accent, 0.45); ctx.lineWidth = 8;
            ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx0 + vx * l2 * sw2, sy0 + vy * l2 * sw2); ctx.stroke();
            ctx.strokeStyle = hexA(f.accent, 0.98); ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx0 + vx * l2 * sw2, sy0 + vy * l2 * sw2); ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    function drawFlash(ctx, f, p) {
      var a = 1 - p;
      var r = f.r * (0.4 + p * 0.9);
      ctx.save();
      ctx.globalAlpha = a * 0.55;
      var g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      g.addColorStop(0, f.color); g.addColorStop(0.35, hexA(f.color[0] === "#" ? f.color : "#ffffff", 0.55)); g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function drawShock(ctx, f, p) {
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.8;
      ctx.strokeStyle = f.color; ctx.lineWidth = 2.2 * (1 - p) + 0.6;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (0.3 + p * 1.2), f.r * (0.3 + p * 1.2) * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
      if (f.heavy) {
        ctx.strokeStyle = "rgba(214,232,240,0.75)"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (0.2 + p * 0.7), f.r * (0.2 + p * 0.7) * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    function drawBite(ctx, f, p) {
      var a = p < 0.5 ? 1 : 1 - (p - 0.5) * 2;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.globalAlpha = a;
      ctx.strokeStyle = f.color; ctx.lineWidth = 2.4; ctx.lineCap = "round";
      var S = Math.max(9, (f.h || 60) * 0.17) + p * 5;
      ctx.lineWidth = 3;
      for (var k = -1; k <= 1; k += 2) {
        ctx.beginPath(); ctx.moveTo(-S * 1.3, k * S); ctx.quadraticCurveTo(0, k * S * 0.35, S * 1.3, k * S * 0.85); ctx.stroke();
      }
      ctx.fillStyle = hexA(f.accent || f.color, 0.9);
      ctx.beginPath(); ctx.arc(0, 0, 2.2 * (1 - p) + 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function drawPierce(ctx, f, p) {
      var a = 1 - p;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.globalAlpha = a;
      ctx.strokeStyle = f.color; ctx.lineWidth = 2;
      for (var i = 0; i < 4; i++) {
        var an = Math.atan2(f.dir.y, f.dir.x) + (i - 1.5) * 0.5;
        var L = 8 + p * 16;
        ctx.beginPath(); ctx.moveTo(Math.cos(an) * 3, Math.sin(an) * 3); ctx.lineTo(Math.cos(an) * L, Math.sin(an) * L); ctx.stroke();
      }
      ctx.restore();
    }

    function drawBolt(ctx, f, p) {
      var x = f.x0 + (f.x1 - f.x0) * p, y = f.y0 + (f.y1 - f.y0) * p;
      var tx = f.x0 + (f.x1 - f.x0) * Math.max(0, p - 0.25), ty = f.y0 + (f.y1 - f.y0) * Math.max(0, p - 0.25);
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = hexA(f.color, 0.55); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = f.accent; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function drawJam(ctx, f, p) {
      ctx.save();
      ctx.strokeStyle = hexA(f.color, (1 - p) * 0.8); ctx.lineWidth = 1.6;
      for (var i = 0; i < 3; i++) {
        var q = clamp(p * 1.4 - i * 0.15, 0, 1);
        var x = f.x0 + (f.x1 - f.x0) * q, y = f.y0 + (f.y1 - f.y0) * q;
        ctx.beginPath(); ctx.arc(x, y, 5 + i * 3, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    function drawGlint(ctx, f, p) {
      ctx.save();
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.8;
      ctx.strokeStyle = f.color; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(f.x, f.y + f.r * 0.9, f.r * (0.8 + p * 0.3), f.r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    function drawConfirm(ctx, f, p) {
      var w = f.w * 0.62, h = w * 0.42;
      var inset = (1 - Anim.easeOut(Math.min(1, p * 2))) * 8;
      ctx.save();
      ctx.strokeStyle = hexA(f.color, 0.95); ctx.lineWidth = 2;
      var x = f.x, y = f.y;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
        var cx = x + c[0] * (w + inset), cy = y + c[1] * (h + inset * 0.5);
        ctx.beginPath(); ctx.moveTo(cx - c[0] * 7, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy - c[1] * 4); ctx.stroke();
      });
      ctx.restore();
    }

    function drawAoe(ctx, f, p) {
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -p * 20;
      ctx.globalAlpha = p < 0.8 ? 0.85 : (1 - p) * 4;
      ctx.strokeStyle = f.color; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, f.radius, f.radius * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    function drawCastRing(ctx, f, p) {
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.strokeStyle = f.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, f.w * (0.4 + p * 0.9), f.w * (0.4 + p * 0.9) * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    function drawHowl(ctx, f, p) {
      // Alpha HOWL: wolf-pack authority rune on the ground (angular ring + 6 rune ticks + rising chevrons)
      var g = f.g != null ? f.g : f.y + 30;
      var W = f.w || 50;
      ctx.save();
      var grow = Anim.easeOut(Math.min(1, p * 1.8));
      var fade = p < 0.7 ? 1 : (1 - p) / 0.3;
      var R = W * (0.7 + grow * 1.9);
      ctx.globalAlpha = fade * 0.95;
      ctx.strokeStyle = f.color; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(f.x, g, R, R * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = hexA(f.accent, 0.8); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(f.x, g, R * 0.72, R * 0.72 * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
      // angular rune ticks around the outer ring
      ctx.strokeStyle = f.color; ctx.lineWidth = 2;
      for (var i = 0; i < 8; i++) {
        var a = i * Math.PI / 4 + p * 0.6;
        var x1 = f.x + Math.cos(a) * R, y1 = g + Math.sin(a) * R * 0.42;
        var x2 = f.x + Math.cos(a) * (R + 7), y2 = g + Math.sin(a) * (R + 7) * 0.42;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      // rising pack chevrons above the howling Alpha
      for (var c = 0; c < 3; c++) {
        var q = clamp(p * 1.5 - c * 0.16, 0, 1);
        if (q <= 0) continue;
        ctx.globalAlpha = (1 - q) * 0.9;
        ctx.strokeStyle = c === 1 ? f.accent : f.color; ctx.lineWidth = 2.6 - c * 0.4;
        var yy = f.y - 6 - q * 34 - c * 7;
        var ww = 12 + c * 4;
        ctx.beginPath(); ctx.moveTo(f.x - ww, yy + 6); ctx.lineTo(f.x, yy); ctx.lineTo(f.x + ww, yy + 6); ctx.stroke();
      }
      ctx.restore();
    }

    function drawHealGlow(ctx, f, p) {
      ctx.save();
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.55;
      var g = ctx.createLinearGradient(0, f.y, 0, f.y - f.h);
      g.addColorStop(0, hexA(f.color, 0.7)); g.addColorStop(1, hexA(f.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(f.x, f.y - f.h * 0.45, f.w * 0.45, f.h * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function drawGuardRim(ctx, x, y, w, alpha) {
      // persistent GUARD: low angular frost-iron ward plates around the feet
      ctx.save();
      ctx.globalAlpha = alpha;
      var rx = w * 0.58, ry = w * 0.22;
      ctx.strokeStyle = "#bfe2ff"; ctx.lineWidth = 2;
      ctx.beginPath();
      for (var i = 0; i < 6; i++) {
        var a = Math.PI / 6 + i * Math.PI / 3;
        var px = x + Math.cos(a) * rx, py = y + Math.sin(a) * ry;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
      ctx.fillStyle = "rgba(159,208,255,0.9)";
      for (var j = 0; j < 6; j++) {
        var b = Math.PI / 6 + j * Math.PI / 3;
        ctx.fillRect(x + Math.cos(b) * rx - 1.5, y + Math.sin(b) * ry - 1.5, 3, 3);
      }
      ctx.restore();
    }

    function drawFrostBind(ctx, x, y, w, t) {
      ctx.save();
      ctx.strokeStyle = "rgba(143,183,255,0.9)"; ctx.lineWidth = 1.4;
      for (var i = -1; i <= 1; i++) {
        var cx = x + i * w * 0.28;
        ctx.beginPath(); ctx.moveTo(cx, y - 2); ctx.lineTo(cx - 3, y - 8); ctx.lineTo(cx + 1, y - 12); ctx.stroke();
      }
      ctx.restore();
    }

    function drawStatusGlyph(ctx, x, y, sd, col, t, id) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "rgba(6,12,18,0.78)";
      ctx.strokeStyle = col; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.4; ctx.lineCap = "round";
      switch (sd.shape) {
        case "shieldRim": ctx.beginPath(); ctx.moveTo(-2.6, -2.4); ctx.lineTo(2.6, -2.4); ctx.lineTo(2.2, 1); ctx.lineTo(0, 3); ctx.lineTo(-2.2, 1); ctx.closePath(); ctx.stroke(); break;
        case "chevronUp": ctx.beginPath(); ctx.moveTo(-2.6, 1.4); ctx.lineTo(0, -1.8); ctx.lineTo(2.6, 1.4); ctx.stroke(); break;
        case "doubleChevron": ctx.beginPath(); ctx.moveTo(-2.6, 0.4); ctx.lineTo(0, -2.4); ctx.lineTo(2.6, 0.4); ctx.moveTo(-2.6, 3); ctx.lineTo(0, 0.2); ctx.lineTo(2.6, 3); ctx.stroke(); break;
        case "chevronDown": ctx.beginPath(); ctx.moveTo(-2.6, -1.4); ctx.lineTo(0, 1.8); ctx.lineTo(2.6, -1.4); ctx.stroke(); break;
        case "hexPlate": ctx.beginPath(); for (var i = 0; i < 6; i++) { var a = Math.PI / 6 + i * Math.PI / 3; ctx.lineTo(Math.cos(a) * 3, Math.sin(a) * 3); } ctx.closePath(); ctx.stroke(); break;
        case "crackedPlate": ctx.beginPath(); for (var j = 0; j < 6; j++) { var b = Math.PI / 6 + j * Math.PI / 3; ctx.lineTo(Math.cos(b) * 3, Math.sin(b) * 3); } ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-1, -2.5); ctx.lineTo(0.6, -0.3); ctx.lineTo(-0.6, 0.8); ctx.lineTo(1, 2.6); ctx.stroke(); break;
        case "frostBind": ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(0, 3); ctx.moveTo(-2.6, -1.5); ctx.lineTo(2.6, 1.5); ctx.moveTo(-2.6, 1.5); ctx.lineTo(2.6, -1.5); ctx.stroke(); break;
        case "tickChevron": ctx.beginPath(); ctx.moveTo(0, -3); ctx.quadraticCurveTo(2.6, 0.6, 0, 3); ctx.quadraticCurveTo(-2.6, 0.6, 0, -3); ctx.fill(); break;
        default: ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    function drawStatusApply(ctx, f, p) {
      var sd = { shape: f.shape };
      var rise = f.motion === "sink" ? 6 * p : -10 * p;
      ctx.save();
      ctx.globalAlpha = p < 0.75 ? 1 : (1 - p) * 4;
      if (f.shape === "shieldRim") {
        var s = 0.6 + Anim.easeOut(Math.min(1, p * 2)) * 0.4;
        ctx.strokeStyle = f.color; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(f.x - f.w * 0.42 * s, f.y - f.h * 0.25);
        ctx.lineTo(f.x - f.w * 0.42 * s, f.y + f.h * 0.05);
        ctx.quadraticCurveTo(f.x, f.g + 4, f.x + f.w * 0.42 * s, f.y + f.h * 0.05);
        ctx.lineTo(f.x + f.w * 0.42 * s, f.y - f.h * 0.25);
        ctx.stroke();
        drawGuardRim(ctx, f.x, f.g, f.w * (0.8 + p * 0.3), 1 - p);
      } else if (f.shape === "frostBind") {
        ctx.strokeStyle = f.color; ctx.lineWidth = 1.6;
        var rr = f.w * 0.5 * (1.3 - p * 0.3);
        ctx.beginPath(); ctx.ellipse(f.x, f.g, rr, rr * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
        drawFrostBind(ctx, f.x, f.g, f.w);
      } else {
        drawStatusGlyph(ctx, f.x, f.y - f.h * 0.55 + rise - 8, sd, f.color, 0);
        ctx.globalAlpha *= 0.6;
        ctx.strokeStyle = f.color; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(f.x, f.y - f.h * 0.55 + rise - 8, 6 + p * 8, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    function drawThread(ctx, f, p) {
      var q = Anim.easeOut(Math.min(1, p * 1.6));
      ctx.save();
      ctx.globalAlpha = p < 0.7 ? 0.85 : (1 - p) * 2.8;
      ctx.strokeStyle = f.color; ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.quadraticCurveTo((f.x0 + f.x1) / 2, Math.min(f.y0, f.y1) - 18, f.x0 + (f.x1 - f.x0) * q, f.y0 + (f.y1 - f.y0) * q); ctx.stroke();
      ctx.restore();
    }

    function drawProtect(ctx, f, p) {
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.strokeStyle = f.color; ctx.lineWidth = 2;
      var s = 1 + p * 0.15;
      ctx.beginPath();
      for (var i = 0; i < 6; i++) { var a = Math.PI / 6 + i * Math.PI / 3; var x = f.x + Math.cos(a) * f.w * 0.62 * s; var y = f.y + Math.sin(a) * f.h * 0.58 * s; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.closePath(); ctx.stroke();
      ctx.restore();
    }

    function drawGuardFlash(ctx, f, p) {
      // directional frost-iron ward: three angular plates lock in front of the defender, facing the blow
      var dir = f.dir || { x: -1, y: 0 };
      // incoming direction is attacker->defender; the ward faces the attacker = -dir
      var fx = -dir.x, fy = -dir.y;
      var lock = Anim.easeOut(Math.min(1, p * 3));
      var fade = p < 0.65 ? 1 : (1 - p) / 0.35;
      var W = f.w || 50, H = f.h || 70;
      var g = f.g != null ? f.g : f.y + H * 0.5;
      ctx.save();
      ctx.globalAlpha = fade;
      var dist = W * (0.62 - 0.14 * lock);
      var cx = f.x + fx * dist, cy = f.y + fy * dist * 0.5;
      var nx = -fy, ny = fx; // perpendicular
      for (var i = -1; i <= 1; i++) {
        var px = cx + nx * i * W * 0.26, py = cy + ny * i * W * 0.12 + Math.abs(i) * 2;
        var hw = W * 0.15, hh = H * (i === 0 ? 0.34 : 0.27);
        ctx.beginPath();
        ctx.moveTo(px, py - hh);
        ctx.lineTo(px + hw, py - hh * 0.55);
        ctx.lineTo(px + hw * 0.8, py + hh * 0.55);
        ctx.lineTo(px, py + hh);
        ctx.lineTo(px - hw * 0.8, py + hh * 0.55);
        ctx.lineTo(px - hw, py - hh * 0.55);
        ctx.closePath();
        ctx.fillStyle = i === 0 ? "rgba(159,208,255,0.30)" : "rgba(159,208,255,0.20)";
        ctx.fill();
        ctx.strokeStyle = i === 0 ? "#e6f4ff" : "#9fd0ff"; ctx.lineWidth = i === 0 ? 2.4 : 1.8;
        ctx.stroke();
      }
      // ground brace chevrons under the defender
      ctx.strokeStyle = hexA("#9fd0ff", 0.8); ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(f.x - W * 0.45, g + 2); ctx.lineTo(f.x, g + 6); ctx.lineTo(f.x + W * 0.45, g + 2);
      ctx.stroke();
      ctx.restore();
    }

    function drawInterrupt(ctx, f, p) {
      ctx.save();
      ctx.globalAlpha = p < 0.7 ? 1 : (1 - p) * 3.3;
      ctx.strokeStyle = f.color; ctx.lineWidth = 2.4; ctx.lineCap = "round";
      var s = 6;
      ctx.beginPath(); ctx.moveTo(f.x - s, f.y - s); ctx.lineTo(f.x + s, f.y + s); ctx.moveTo(f.x + s, f.y - s); ctx.lineTo(f.x - s, f.y + s); ctx.stroke();
      ctx.restore();
    }

    function drawBleedTick(ctx, f, p) {
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.fillStyle = f.color;
      for (var i = -1; i <= 1; i++) {
        var x = f.x + i * 6, y = f.y + p * 14 + Math.abs(i) * 3;
        ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.quadraticCurveTo(x + 3, y + 1, x, y + 3); ctx.quadraticCurveTo(x - 3, y + 1, x, y - 4); ctx.fill();
      }
      ctx.restore();
    }

    function drawExpire(ctx, f, p) {
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.6;
      ctx.strokeStyle = f.color; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, f.w * (0.6 - p * 0.3), f.w * (0.6 - p * 0.3) * 0.35, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    function drawDown(ctx, f, p) {
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.strokeStyle = f.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, f.w * (0.3 + p * 0.8), f.w * (0.3 + p * 0.8) * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    function drawPath(ctx, f, p) {
      ctx.save();
      ctx.globalAlpha = p < 0.7 ? 0.7 : (1 - p) * 2.3;
      ctx.strokeStyle = f.color; ctx.lineWidth = 2; ctx.setLineDash([2, 6]); ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.lineTo(f.x1, f.y1); ctx.stroke();
      ctx.restore();
    }

    function drawObjective(ctx, f, p) {
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.strokeStyle = f.color; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, 14 + p * 30, (14 + p * 30) * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    function drawTurn(ctx, f, p) {
      ctx.save();
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.8;
      ctx.strokeStyle = "#f0c88e"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, f.w * 0.6, f.w * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    function drawTelegraph(ctx, f, p) {
      var fade = p < 0.8 ? 1 : (1 - p) / 0.2;
      var W = f.w || 50;
      ctx.save();
      ctx.globalAlpha = fade * 0.95;
      ctx.strokeStyle = f.color; ctx.fillStyle = f.color; ctx.lineWidth = 2;
      var pulse = 0.5 + 0.5 * Math.sin(p * Math.PI * 3);
      if (f.shape === "hexPlate") {
        var rx = W * (0.62 + 0.05 * pulse), ry = rx * 0.4;
        ctx.beginPath();
        for (var i = 0; i < 6; i++) { var a = Math.PI / 6 + i * Math.PI / 3; var x = f.x + Math.cos(a) * rx, y = f.y + Math.sin(a) * ry; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        ctx.closePath(); ctx.stroke();
      } else if (f.shape === "lockReticle") {
        var r = W * (0.55 - 0.15 * p);
        ctx.beginPath(); ctx.ellipse(f.x, f.y, r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
        for (var k = 0; k < 4; k++) { var an = k * Math.PI / 2; ctx.beginPath(); ctx.moveTo(f.x + Math.cos(an) * r * 0.6, f.y + Math.sin(an) * r * 0.26); ctx.lineTo(f.x + Math.cos(an) * (r + 6), f.y + Math.sin(an) * (r + 6) * 0.42); ctx.stroke(); }
        var d = f.dir || { x: -1, y: 0 };
        ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(f.x, f.y - 4); ctx.lineTo(f.x + d.x * W * 1.6, f.y - 4 + d.y * W * 0.8); ctx.stroke();
      } else if (f.shape === "jamWave") {
        for (var j = 0; j < 3; j++) {
          var q = (p * 2 + j / 3) % 1;
          ctx.globalAlpha = fade * (1 - q) * 0.9;
          ctx.beginPath(); ctx.ellipse(f.x, f.y, W * (0.3 + q * 0.6), W * (0.3 + q * 0.6) * 0.4, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
        }
      } else if (f.shape === "heavySigil") {
        var R = W * (0.5 + 0.25 * pulse);
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, R, R * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
        for (var m = 0; m < 4; m++) { var am = Math.PI / 4 + m * Math.PI / 2; ctx.beginPath(); ctx.moveTo(f.x + Math.cos(am) * R, f.y + Math.sin(am) * R * 0.4); ctx.lineTo(f.x + Math.cos(am) * (R + 8), f.y + Math.sin(am) * (R + 8) * 0.4); ctx.stroke(); }
      } else {
        // skirmisher / courier: low forward claw chevrons pointing at the target
        var dd = f.dir || { x: -1, y: 0 };
        var ang = Math.atan2(dd.y, dd.x);
        ctx.translate(f.x, f.y);
        ctx.rotate(ang);
        for (var c = 0; c < 2; c++) {
          var ox = W * (0.35 + c * 0.22 + p * 0.15);
          ctx.globalAlpha = fade * (c === 0 ? 0.95 : 0.6);
          ctx.beginPath(); ctx.moveTo(ox - 7, -6); ctx.lineTo(ox + 2, 0); ctx.lineTo(ox - 7, 6); ctx.stroke();
        }
      }
      ctx.restore();
    }

    function drawPawTrail(ctx, f, p) {
      var fade = p < 0.6 ? 0.9 : (1 - p) / 0.4 * 0.9;
      ctx.save();
      ctx.fillStyle = hexA(f.color, fade);
      var n = 4;
      for (var i = 1; i <= n; i++) {
        var t = i / (n + 1);
        if (t > p * 2.2 + 0.2) break;
        var x = f.x0 + (f.x1 - f.x0) * t, y = f.y0 + (f.y1 - f.y0) * t;
        var side = i % 2 ? 1 : -1;
        var px = x + side * 4, py = y + 1;
        ctx.beginPath(); ctx.ellipse(px, py, 3.2, 2.2, 0, 0, Math.PI * 2); ctx.fill();
        for (var k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(px + k * 2.4, py - 3.2, 1.1, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.restore();
    }

    function drawSigil(ctx, f, p) {
      var fade = p < 0.7 ? 1 : (1 - p) / 0.3;
      var W = f.w || 50;
      ctx.save();
      ctx.globalAlpha = fade * 0.9;
      ctx.strokeStyle = f.color; ctx.lineWidth = 2;
      var R = W * (0.45 + Anim.easeOut(Math.min(1, p * 2)) * 0.25);
      ctx.beginPath(); ctx.ellipse(f.x, f.y, R, R * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
      // mend: small plus marks rising at the rune edge
      for (var i = 0; i < 4; i++) {
        var a = Math.PI / 4 + i * Math.PI / 2;
        var x = f.x + Math.cos(a) * R, y = f.y + Math.sin(a) * R * 0.4 - p * 10;
        ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y); ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 3); ctx.stroke();
      }
      ctx.restore();
    }

    function drawCrit(ctx, f, p) {
      // extension-only critical treatment: angular 8-point frost-star burst + shard ring (no bloom)
      var grow = Anim.easeOut(Math.min(1, p * 2.5));
      var fade = p < 0.6 ? 1 : (1 - p) / 0.4;
      var R = (f.r || 30) * (0.6 + grow * 0.9);
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.globalAlpha = fade;
      ctx.beginPath();
      for (var i = 0; i < 16; i++) {
        var a = i * Math.PI / 8 - Math.PI / 2;
        var rr = i % 2 === 0 ? R : R * 0.38;
        var x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(255,241,207,0.22)"; ctx.fill();
      ctx.strokeStyle = "#fff1cf"; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.strokeStyle = "#f2c27a"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, R * 1.25, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    function drawEnd(ctx, f, p, view) {
      if (!view) return;
      ctx.save();
      var a = p < 0.2 ? p / 0.2 : p > 0.75 ? (1 - p) / 0.25 : 1;
      ctx.globalAlpha = a * 0.9;
      var y = view.h * 0.36;
      var g = ctx.createLinearGradient(0, y - 40, 0, y + 40);
      g.addColorStop(0, "rgba(5,10,14,0)"); g.addColorStop(0.5, "rgba(5,10,14,0.82)"); g.addColorStop(1, "rgba(5,10,14,0)");
      ctx.fillStyle = g; ctx.fillRect(0, y - 40, view.w, 80);
      ctx.strokeStyle = f.color; ctx.lineWidth = 1.5;
      var wline = view.w * Anim.easeOut(Math.min(1, p * 2.5));
      ctx.beginPath(); ctx.moveTo(view.w / 2 - wline / 2, y - 24); ctx.lineTo(view.w / 2 + wline / 2, y - 24); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(view.w / 2 - wline / 2, y + 24); ctx.lineTo(view.w / 2 + wline / 2, y + 24); ctx.stroke();
      ctx.fillStyle = f.color; ctx.font = "900 26px system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(f.end === "victory" ? "VICTORY" : "DEFEAT", view.w / 2, y + 9);
      ctx.restore();
    }

    function setQuality(name) { if (QUALITY[name]) { qualityName = name; Q = QUALITY[name]; } }
    function getQuality() { return qualityName; }
    function cameraOffset() { return { x: camera.x, y: camera.y }; }
    function isBusy() { return sequences.length > 0; }
    function getStats() {
      return { groundSamples:groundTrace?groundSamples:undefined, version: VERSION, quality: qualityName, activeParticles: activeParticles, peakParticles: stats.peakParticles, activeFx: fx.length, activeSequences: sequences.length, hitStopLeft: Math.max(0, hitStopLeft), paused: paused, drawCalls: stats.drawCalls, sequencesPlayed: stats.sequences, lastError: stats.lastError || null, poolSize: pool.length };
    }
    function clear() { sequences.length = 0; fx.length = 0; floats.length = 0; reactions = {}; poses = {}; dissolves = {}; activeParticles = 0; hitStopLeft = 0; }
    function destroy() {
      destroyed = true;
      clear();
      pool.length = 0;
      listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); });
      listeners.length = 0;
    }

    /** Optional extension cues (crit / dodge / miss / shield) — rendered only if a host supplies them. */
    function playExtensionCue(cue) {
      if (!cue || !Contract.isExtensionCue(cue.cue)) return false;
      var b = cue.targetId ? bodyPoint(cue.targetId) : null;
      if (!b) return false;
      if (cue.cue === "crit") {
        if (qualityName !== "static") addFx({ kind: "crit", x: b.x, y: b.y, max: 460, r: b.h * 0.55 });
        floats.push({ x: b.x, y: b.g - b.h - 22, text: "CRIT", color: "#ffd98a", size: 18, life: 0, max: 950, heavy: true });
        setReaction(cue.targetId, "heavy", { x: 1, y: 0 }, 460);
        if (Q.hitStop) hitStopLeft = Math.max(hitStopLeft, 120 * Q.hitStop);
      }
      if (cue.cue === "dodge" || cue.cue === "miss") {
        floats.push({ x: b.x, y: b.g - b.h - 18, text: cue.cue.toUpperCase(), color: "#bfe6f2", size: 13, life: 0, max: 800 });
        reactions[cue.targetId] = { kind: "hit", t: 0, dur: 320, dir: { x: cue.cue === "dodge" ? -1 : 1, y: 0 } };
      }
      if (cue.cue === "shield" || cue.cue === "block") { addFx({ kind: "guardFlash", x: b.x, y: b.y, max: 420, color: "#9fd0ff", h: b.h, w: b.w, g: b.g }); }
      return true;
    }

    return {
      VERSION: VERSION,
      playFrame: playFrame,
      playExtensionCue: playExtensionCue,
      playMaterialize: function (id) { return startDissolve(id, "materialize"); },
      playDefeatPreview: function (id) { var ok = startDissolve(id, "defeat"); if (ok) reactions[id] = { kind: "defeat", t: 0, dur: 560, dir: { x: 1, y: 0 }, dissolve: true, preview: true }; return ok; },
      dissolveSprite: function (id, img, flip) {
        var ds = dissolves[id];
        if (!ds || !img || !dissolveEngine) return null;
        var prog = clamp(ds.t / ds.dur, 0, 1);
        if (ds.mode === "defeat" && prog >= 1) return null;
        return dissolveEngine.render(img, flip, ds.mode, prog, dissolveEngine.config.hz);
      },
      dissolveCost: function () { return dissolveEngine ? { config: dissolveEngine.config, stepMs: dissolveEngine.stepTimes() } : null; },
      update: update,
      draw: draw,
      getPose: getPose,
      cameraOffset: cameraOffset,
      setQuality: setQuality,
      getQuality: getQuality,
      getStats: getStats,
      isBusy: isBusy,
      isPaused: function () { return paused; },
      clear: clear,
      destroy: destroy
    };
  }


  // ---------- selective noise-threshold sprite dissolve (Canvas2D, no WebGL) ----------
  // One shared tileable 64x64 grayscale noise LUT, generated once.
  var NOISE_N = 64;
  var NOISE = null;
  function noiseLUT() {
    if (NOISE) return NOISE;
    var g = new Uint8Array(16 * 16);
    var seed = 1337;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    for (var i = 0; i < g.length; i++) g[i] = Math.floor(rnd() * 256);
    function lattice(ix, iy) { return g[((iy & 15) * 16) + (ix & 15)]; }
    function smooth(t) { return t * t * (3 - 2 * t); }
    NOISE = new Uint8Array(NOISE_N * NOISE_N);
    // two octaves of tileable value noise (periods 8 and 16 lattice cells across 64 px)
    for (var y = 0; y < NOISE_N; y++) {
      for (var x = 0; x < NOISE_N; x++) {
        var v = 0, amp = 0.65;
        for (var o = 0; o < 2; o++) {
          var cells = o === 0 ? 8 : 16;
          var fx = x / NOISE_N * cells, fy = y / NOISE_N * cells;
          var ix = Math.floor(fx), iy = Math.floor(fy);
          var tx = smooth(fx - ix), ty = smooth(fy - iy);
          var a = lattice(ix, iy), b = lattice(ix + 1, iy), c = lattice(ix, iy + 1), d = lattice(ix + 1, iy + 1);
          v += amp * ((a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty);
          amp *= 0.45;
        }
        NOISE[y * NOISE_N + x] = Math.max(0, Math.min(255, Math.round(v / 1.1)));
      }
    }
    return NOISE;
  }

  var DISSOLVE_QUALITY = {
    standard: { w: 64, h: 80, hz: 22, embers: 8 },
    low:      { w: 48, h: 64, hz: 15, embers: 4 },
    reduced:  null,
    static:   null
  };

  function DissolveInstance(w, h) {
    this.w = w; this.h = h;
    this.canvas = root.document.createElement("canvas");
    this.canvas.width = w; this.canvas.height = h;
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
    this.src = null;
    this.out = this.ctx.createImageData(w, h);
    this.out32 = new Uint32Array(this.out.data.buffer);
    this.edge = new Uint8Array(w * h);
    this.lastStep = -1;
    this.stepMs = [];
  }

  function createDissolve(qualityName) {
    var cfg = DISSOLVE_QUALITY[qualityName || "standard"];
    if (!cfg || !root.document) return null;
    var inst = new DissolveInstance(cfg.w, cfg.h);
    var noise = noiseLUT();
    var little = new Uint8Array(new Uint32Array([0x0a0b0c0d]).buffer)[0] === 0x0d;
    function pack(r, g, b, a) {
      return little ? ((a << 24) | (b << 16) | (g << 8) | r) >>> 0 : ((r << 24) | (g << 16) | (b << 8) | a) >>> 0;
    }
    var RIM_OUT = [255, 123, 74], RIM_IN = [255, 217, 138];
    var MAT_RIM = [124, 228, 255];

    /** Snapshot sprite once into the scratch buffer. */
    function snapshot(img, flip) {
      var c = inst.ctx;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, inst.w, inst.h);
      c.save();
      if (flip) { c.translate(inst.w, 0); c.scale(-1, 1); }
      c.drawImage(img, 0, 0, inst.w, inst.h);
      c.restore();
      inst.src = new Uint32Array(c.getImageData(0, 0, inst.w, inst.h).data.buffer);
      inst.lastStep = -1;
    }

    /**
     * mode: "defeat" (forward 0->1) | "materialize" (reverse 1->0)
     * progress: 0..1
     * Returns scratch canvas.
     */
    function render(img, flip, mode, progress, hz) {
      // Snapshot is keyed by sprite + facing so two simultaneous dissolves never reuse the wrong sprite.
      var srcKey = (img.src || "") + (flip ? "|f" : "|n");
      if (!inst.src || inst.srcKey !== srcKey) { snapshot(img, flip); inst.srcKey = srcKey; }
      var stepIndex = Math.floor(progress * (mode === "materialize" ? 6 : 12));
      var stepKey = srcKey + "|" + mode + "|" + stepIndex;
      if (stepKey === inst.lastKey) return inst.canvas;
      inst.lastKey = stepKey;
      inst.lastStep = stepIndex;
      var t0 = root.performance ? root.performance.now() : 0;
      var src = inst.src, out = inst.out32;
      var w = inst.w, h = inst.h;
      var band = 22; // noise units ~ 1-3 display px rim
      var reverse = mode === "materialize";
      // threshold sweeps slightly beyond range so fully intact / fully gone states are clean
      var th = reverse ? Math.round((1 - progress) * (255 + band)) : Math.round(progress * (255 + band));
      for (var y = 0; y < h; y++) {
        var ny = y & 63;
        for (var x = 0; x < w; x++) {
          var i = y * w + x;
          var px = src[i];
          var a = little ? (px >>> 24) : (px & 255);
          if (a === 0) { out[i] = 0; continue; }
          var n = noise[ny * 64 + (x & 63)];
          if (n < th) { out[i] = 0; continue; }
          if (n < th + band && th > 0) {
            var k = (n - th) / band; // 0 at burn front
            if (reverse) {
              out[i] = pack(MAT_RIM[0], MAT_RIM[1], MAT_RIM[2], 255);
            } else {
              var rr = Math.round(RIM_OUT[0] + (RIM_IN[0] - RIM_OUT[0]) * k);
              var gg = Math.round(RIM_OUT[1] + (RIM_IN[1] - RIM_OUT[1]) * k);
              var bb = Math.round(RIM_OUT[2] + (RIM_IN[2] - RIM_OUT[2]) * k);
              out[i] = pack(rr, gg, bb, 255);
            }
          } else {
            out[i] = px;
          }
        }
      }
      inst.ctx.putImageData(inst.out, 0, 0);
      if (root.performance) { inst.stepMs.push(root.performance.now() - t0); if (inst.stepMs.length > 60) inst.stepMs.shift(); }
      return inst.canvas;
    }

    /** Edge sample points (normalized 0..1) along current burn front, for sparse embers. */
    function edgePoints(mode, progress, count) {
      var pts = [];
      if (!inst.src) return pts;
      var band = 22;
      var th = Math.round(progress * (255 + band));
      var w = inst.w, h = inst.h;
      var stride = 3;
      var candidates = [];
      for (var y = 0; y < h; y += stride) {
        for (var x = 0; x < w; x += stride) {
          var px = inst.src[y * w + x];
          var a = little ? (px >>> 24) : (px & 255);
          if (a < 40) continue;
          var n = noise[(y & 63) * 64 + (x & 63)];
          if (n >= th && n < th + band) candidates.push([x / w, y / h]);
        }
      }
      if (!candidates.length) return pts;
      for (var c = 0; c < count; c++) {
        var idx = Math.floor((c + 0.5) * candidates.length / count) % candidates.length;
        pts.push(candidates[idx]);
      }
      return pts;
    }

    return {
      render: render,
      edgePoints: edgePoints,
      reset: function () { inst.src = null; inst.srcKey = null; inst.lastKey = null; },
      quality: qualityName || "standard",
      config: cfg,
      stepTimes: function () { return inst.stepMs.slice(); }
    };
  }

  var api = { VERSION: VERSION, QUALITY: QUALITY, create: create, readFlag: readFlag, detectQuality: detectQuality, createDissolve: createDissolve, noiseLUT: noiseLUT };
  root.AHCombatPresentationV3 = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
