/*!
 * Alpha Husky — Tactical Unit Animator V3
 * Version 3.1.0 · MIT License · zero dependencies
 *
 * Lightweight, tactical-budget procedural motion for EXISTING static tactical sprites.
 * Not the Home Living Hero rig. Motion is rigid-sprite transform only:
 * translation, rotation around the feet, small squash/stretch (<= 7%),
 * mirroring by facing. No limb duplication, no rubber stretching.
 * Feet stay planted: vertical offsets are <= 0 except explicit pounce hops,
 * and the contact shadow follows the feet on the ground tile.
 *
 * 3.1.0 artistic pass: readable anticipation coil, committed directional lunge
 * (comparable to the V2 lunge distance), strike-pose flag for Alpha's existing
 * attack sprite, Shadow dash afterimages, PET crouch-pounce, heavier recoil,
 * guard brace and a short settle on recovery.
 */
(function (root) {
  "use strict";

  var VERSION = "3.1.0";

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function easeIn(t) { return t * t * t; }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /** Identity tuning: quadruped PET/hounds bob differently from bipeds. */
  var IDENTITY = {
    alpha:  { breath: 0.012, bob: 0.6, lean: 1.0, quadruped: false },
    shadow: { breath: 0.011, bob: 0.7, lean: 1.15, quadruped: false },
    cnc:    { breath: 0.010, bob: 0.5, lean: 0.9, quadruped: false },
    pet:    { breath: 0.018, bob: 1.0, lean: 1.2, quadruped: true },
    enemy:  { breath: 0.014, bob: 0.8, lean: 1.0, quadruped: true },
    leader: { breath: 0.010, bob: 0.5, lean: 0.85, quadruped: false }
  };

  function identityOf(unit) {
    if (!unit) return IDENTITY.enemy;
    if (unit.role === "companion" || String(unit.defId || "").indexOf("pet:") === 0) return IDENTITY.pet;
    if (unit.team === "enemy") return unit.role === "leader" ? IDENTITY.leader : IDENTITY.enemy;
    if (unit.defId === "ally-03") return IDENTITY.shadow;
    if (unit.defId === "ally-02") return IDENTITY.cnc;
    return IDENTITY.alpha;
  }

  /**
   * Idle breathing. Returns { dx, dy, rot, sx, sy }. dy is always <= 0 (never sinks below ground).
   */
  function idle(unit, timeMs, opts) {
    opts = opts || {};
    if (opts.reduced || opts.staticMode) return { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 };
    var id = identityOf(unit);
    var phase = ((unit && unit.id ? hash(unit.id) : 0) % 628) / 100;
    var t = timeMs / 1000;
    var b = Math.sin(t * (id.quadruped ? 2.1 : 1.7) + phase);
    var amp = opts.lowPerf ? 0.6 : 1;
    return {
      dx: 0,
      dy: -Math.max(0, b) * id.bob * amp,
      rot: 0,
      sx: 1 - b * id.breath * 0.35 * amp,
      sy: 1 + b * id.breath * amp
    };
  }

  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }

  var MELEE = { strike: 1, heavy: 1, reach: 1, thrust: 1, lunge: 1, sweep: 1, bite: 1, pounce: 1 };

  /**
   * Action pose for an attacker.
   * phase: "anticipation" | "execution" | "contact" | "recovery"
   * p: 0..1 within phase. dir: {x, y} unit screen direction toward target. reach: px distance to travel.
   * opts.actor: registry actor key ("alpha" | "shadow" | "cnc" | "pet" | "enemy").
   * Returns offsets in screen px relative to the unit's ground anchor.
   */
  function actionPose(unit, motion, phase, p, dir, reach, opts) {
    opts = opts || {};
    var id = identityOf(unit);
    var out = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, ghost: 0, attackPose: false, dash: 0 };
    if (opts.staticMode) return out;
    var red = opts.reduced ? 0.4 : 1;
    var fx = dir.x, fy = dir.y;
    p = clamp(p, 0, 1);
    var actor = opts.actor || "";
    var melee = !!MELEE[motion];
    var heavy = motion === "heavy";
    var pounce = motion === "pounce" || motion === "bite";
    var sweep = motion === "sweep";

    // Committed lunge: stop short of the target body so silhouettes stay readable.
    var gap = heavy ? 54 : 46;
    var travel = melee ? Math.max(8, Math.min(reach * (heavy ? 0.78 : 0.72), Math.max(0, reach - gap))) : reach * 0.06;
    if (!melee) travel = Math.min(travel, 6);
    travel *= opts.reduced ? 0.55 : 1;
    var coil = (heavy ? 22 : pounce ? 16 : sweep ? 15 : melee ? 16 : motion === "brace" ? 4 : 5) * id.lean * red;
    var leanBack = (heavy ? 0.22 : 0.16) * red;
    var leanFwd = (heavy ? 0.2 : pounce ? 0.16 : 0.13) * red;
    var face = Math.abs(fx) < 0.15 ? 1 : (fx > 0 ? 1 : -1);

    if (phase === "anticipation") {
      var a = easeOut(p);
      out.dx = -fx * coil * a;
      out.dy = -fy * coil * a * 0.55;
      out.rot = -face * leanBack * a;
      if (heavy) { out.sy = 1 - 0.07 * a; out.sx = 1 + 0.05 * a; out.dy += 0; }
      else if (pounce) { out.sy = 1 - 0.09 * a; out.sx = 1 + 0.06 * a; }
      else if (sweep) { out.sy = 1 - 0.05 * a; out.sx = 1 + 0.03 * a; }
      else if (melee) { out.sy = 1 - 0.035 * a; out.sx = 1 + 0.025 * a; }
      if (motion === "cast") { out.dy -= 5 * a; out.sy = 1 + 0.035 * a; out.rot = 0; }
      if (motion === "brace") { out.sy = 1 - 0.06 * a; out.sx = 1 + 0.05 * a; out.rot = 0; }
      if (motion === "projectile" || motion === "pulse") { out.dx = -fx * coil * 0.6 * a; out.rot = -face * 0.05 * a; }
    } else if (phase === "execution") {
      var e = sweep ? easeOut(p) : easeIn(p);
      out.dx = lerp(-fx * coil, fx * travel, e);
      out.dy = lerp(-fy * coil * 0.55, fy * travel * 0.7, e);
      out.rot = lerp(-face * leanBack, face * leanFwd, e);
      if (pounce) { out.dy -= Math.sin(p * Math.PI) * 20 * red; out.sy = 1 + 0.04 * Math.sin(p * Math.PI); }
      if (sweep) { out.dash = 1 - p * 0.3; out.sy = 1 - 0.03; }
      if (heavy) { out.sy = 1 - 0.03 * (1 - e); out.sx = 1 + 0.02 * (1 - e); }
      if (motion === "cast") { out.dy = -5 - Math.sin(p * Math.PI) * 2; out.rot = 0; }
      if (motion === "brace") { out.sy = 0.94; out.sx = 1.05; out.rot = 0; }
      out.attackPose = melee && !pounce && actor === "alpha";
    } else if (phase === "contact") {
      out.dx = fx * travel;
      out.dy = fy * travel * 0.7;
      out.rot = face * leanFwd;
      // impact compression at the moment of contact, released quickly
      var c = p < 0.35 ? 1 - p / 0.35 : 0;
      if (heavy) { out.sy = 1 - 0.06 * c; out.sx = 1 + 0.045 * c; out.dx += fx * 3 * c; }
      else if (melee) { out.sy = 1 - 0.035 * c; out.sx = 1 + 0.025 * c; }
      if (pounce) { out.sy = 1 - 0.07 * c; out.sx = 1 + 0.05 * c; }
      if (sweep) out.dash = 0.6 * (1 - p);
      if (motion === "cast") { out.dy = -4; out.rot = 0; }
      if (motion === "brace") { out.sy = 0.93; out.sx = 1.06; out.rot = 0; }
      out.attackPose = melee && !pounce && actor === "alpha" && p < 0.8;
    } else if (phase === "recovery") {
      // return with a small settle: slight overshoot backward then rest
      var r = easeInOut(Math.min(1, p * 1.15));
      var settle = Math.sin(clamp((p - 0.7) / 0.3, 0, 1) * Math.PI) * (heavy ? 3 : 2) * red;
      out.dx = lerp(fx * travel, 0, r) - fx * settle;
      out.dy = lerp(fy * travel * 0.7, 0, r);
      out.rot = lerp(face * leanFwd, 0, r);
      if (motion === "cast") { out.dy = -4 * (1 - r); out.rot = 0; }
      out.attackPose = melee && !pounce && actor === "alpha" && p < 0.25;
    }
    return out;
  }

  /**
   * Recipient reaction. kind: "hit" | "heavy" | "guard" | "heal" | "defeat"
   * dir points FROM attacker TO target (knockback direction).
   */
  function reactionPose(unit, kind, p, dir, opts) {
    opts = opts || {};
    var out = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, flash: 0, alpha: 1 };
    if (opts.staticMode) return out;
    var red = opts.reduced ? 0.35 : 1;
    p = clamp(p, 0, 1);
    // snap away quickly (first 22%), hold briefly, return smoothly
    var k;
    if (p < 0.22) k = easeOut(p / 0.22);
    else if (p < 0.42) k = 1;
    else k = 1 - easeInOut((p - 0.42) / 0.58);
    var face = Math.abs(dir.x) < 0.15 ? 1 : (dir.x > 0 ? 1 : -1);
    if (kind === "hit" || kind === "heavy") {
      var amp = (kind === "heavy" ? 19 : 12) * red;
      out.dx = dir.x * amp * k;
      out.dy = dir.y * amp * 0.55 * k - (kind === "heavy" ? 3 * k * red : 0);
      out.rot = face * (kind === "heavy" ? 0.22 : 0.13) * k * red;
      out.flash = p < 0.3 ? 0.55 * (1 - p / 0.3) : 0;
      out.sx = 1 + (kind === "heavy" ? 0.06 : 0.035) * k; out.sy = 1 - (kind === "heavy" ? 0.08 : 0.045) * k;
    } else if (kind === "guard") {
      // brace INTO the incoming blow: lean toward attacker, sink, no knockback
      out.sy = 1 - 0.08 * k; out.sx = 1 + 0.06 * k;
      out.dx = -dir.x * 5 * k * red;
      out.rot = -face * 0.08 * k * red;
      out.flash = p < 0.25 ? 0.35 : 0;
    } else if (kind === "heal") {
      out.dy = -3 * Math.sin(p * Math.PI);
    } else if (kind === "defeat") {
      out.alpha = 1 - easeIn(p);
      out.sy = 1 - 0.16 * p;
      out.rot = face * 0.32 * easeOut(p) * red;
      out.dx = face * 6 * p;
      out.dy = 3 * p;
    }
    return out;
  }

  /** Movement hop: subtle step bob while traversing, grounded at ends. */
  function movePose(unit, p, opts) {
    opts = opts || {};
    if (opts.reduced || opts.staticMode) return { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 };
    var id = identityOf(unit);
    var steps = id.quadruped ? 3 : 2;
    var b = Math.abs(Math.sin(p * Math.PI * steps));
    return { dx: 0, dy: -b * (id.quadruped ? 2.2 : 1.8), rot: 0, sx: 1, sy: 1 };
  }

  /** Grounded contact shadow ellipse under feet. */
  function drawShadow(ctx, x, y, w, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 0.38 : alpha;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.42, w * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  var api = { VERSION: VERSION, idle: idle, actionPose: actionPose, reactionPose: reactionPose, movePose: movePose, drawShadow: drawShadow, identityOf: identityOf, easeOut: easeOut, easeIn: easeIn, easeInOut: easeInOut };
  root.AHTacticalUnitAnimatorV3 = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
