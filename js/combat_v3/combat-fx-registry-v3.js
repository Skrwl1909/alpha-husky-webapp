/*!
 * Alpha Husky — Combat FX Registry V3
 * Version 3.0.0 · MIT License · zero dependencies
 *
 * Data-driven mapping: authoritative skill / status / cue  ->  visual treatment.
 * Skill ids are the real registry ids from tactical-ops-src/data/skills.ts.
 * Status ids are the real StatusType union from tactical-ops-src/combat/types.ts.
 * Adding a future skill only needs a new row here; the effect engine is unchanged.
 */
(function (root) {
  "use strict";

  var PALETTE = {
    frostSteel: "#bfe6f2",
    iceBlue: "#7fd3ff",
    amberGold: "#f2c27a",
    leadershipGold: "#ffd98a",
    shadowCyan: "#5fe3e0",
    shadowSlate: "#7d8fa6",
    petFrost: "#cfefff",
    petWarm: "#f4d7a1",
    enemyRed: "#ff6a55",
    enemyEmber: "#ff9a5c",
    hostileTech: "#ff4f6d",
    bleed: "#d9485a",
    heal: "#8fe3b0",
    guard: "#9fd0ff",
    buff: "#f2c27a",
    debuff: "#b58cff",
    control: "#8fb7ff",
    objective: "#7fe0ff",
    ink: "#0a1218"
  };

  /**
   * motion: strike | heavy | reach | thrust | lunge | sweep | bite | pounce | projectile | pulse | cast | brace | none
   * trail: claw | heavyClaw | blade | spear | fang | bolt | none
   * impact: slash | heavySlash | pierce | bite | bolt | shock | none
   */
  var SKILLS = {
    "alpha-strike":        { actor: "alpha", category: "basic_attack", weight: "basic", motion: "strike", trail: "claw", impact: "slash", color: "frostSteel", accent: "amberGold", hitStopMs: 55, impulse: 2.0, label: "STRIKE" },
    "alpha-rend":          { actor: "alpha", category: "heavy_attack", weight: "heavy", motion: "heavy", trail: "heavyClaw", impact: "heavySlash", color: "amberGold", accent: "bleed", hitStopMs: 95, impulse: 4.0, label: "REND" },
    "alpha-reach-rend":    { actor: "alpha", category: "heavy_attack", weight: "heavy", motion: "reach", trail: "heavyClaw", impact: "heavySlash", color: "amberGold", accent: "bleed", hitStopMs: 85, impulse: 3.4, label: "REACH REND" },
    "alpha-howl":          { actor: "alpha", category: "buff", weight: "skill", motion: "cast", trail: "none", impact: "none", color: "leadershipGold", accent: "frostSteel", aoe: "ring", hitStopMs: 0, impulse: 1.2, label: "HOWL" },

    "u02-shot":            { actor: "cnc", category: "basic_attack", weight: "basic", motion: "thrust", trail: "spear", impact: "pierce", color: "frostSteel", accent: "iceBlue", hitStopMs: 50, impulse: 1.8, label: "THRUST" },
    "u02-burst":           { actor: "cnc", category: "heavy_attack", weight: "heavy", motion: "lunge", trail: "spear", impact: "pierce", color: "iceBlue", accent: "frostSteel", hitStopMs: 90, impulse: 3.6, label: "LUNGE" },
    "u02-lunge-vanguard":  { actor: "cnc", category: "heavy_attack", weight: "heavy", motion: "lunge", trail: "spear", impact: "pierce", color: "iceBlue", accent: "buff", hitStopMs: 90, impulse: 3.6, label: "LUNGE" },
    "u02-suppress":        { actor: "cnc", category: "debuff", weight: "skill", motion: "thrust", trail: "spear", impact: "pierce", color: "debuff", accent: "shadowSlate", hitStopMs: 45, impulse: 1.4, label: "PRESSURE" },
    "u02-pressure-disruptor": { actor: "cnc", category: "debuff", weight: "skill", motion: "thrust", trail: "spear", impact: "none", color: "debuff", accent: "control", hitStopMs: 30, impulse: 1.0, label: "PRESSURE" },

    "u03-tap":             { actor: "shadow", category: "basic_attack", weight: "basic", motion: "sweep", trail: "blade", impact: "slash", color: "shadowCyan", accent: "shadowSlate", hitStopMs: 45, impulse: 1.6, label: "SWEEP" },
    "u03-mend":            { actor: "shadow", category: "heal", weight: "skill", motion: "cast", trail: "none", impact: "none", color: "heal", accent: "shadowCyan", hitStopMs: 0, impulse: 0, label: "MEND" },
    "u03-mend-restorer":   { actor: "shadow", category: "heal", weight: "skill", motion: "cast", trail: "none", impact: "none", color: "heal", accent: "shadowCyan", aoe: "ring", hitStopMs: 0, impulse: 0, label: "MEND" },
    "u03-pack":            { actor: "shadow", category: "support", weight: "skill", motion: "cast", trail: "none", impact: "none", color: "guard", accent: "heal", aoe: "link", hitStopMs: 0, impulse: 0, label: "PACK SUPPORT" },
    "u03-pack-warden":     { actor: "shadow", category: "ally_protection", weight: "skill", motion: "cast", trail: "none", impact: "none", color: "guard", accent: "shadowCyan", aoe: "link", hitStopMs: 0, impulse: 0, label: "PACK SUPPORT" },

    "pet-bite":            { actor: "pet", category: "basic_attack", weight: "basic", motion: "pounce", trail: "fang", impact: "bite", color: "petFrost", accent: "petWarm", hitStopMs: 50, impulse: 1.8, label: "BITE" },
    "pet-hamstring":       { actor: "pet", category: "crowd_control", weight: "skill", motion: "pounce", trail: "fang", impact: "bite", color: "petFrost", accent: "control", hitStopMs: 60, impulse: 2.0, label: "HAMSTRING" },
    "pet-brace":           { actor: "pet", category: "guard", weight: "skill", motion: "pounce", trail: "fang", impact: "bite", color: "petFrost", accent: "guard", hitStopMs: 55, impulse: 1.8, label: "BRACE" },
    "pet-dampen":          { actor: "pet", category: "debuff", weight: "skill", motion: "pounce", trail: "fang", impact: "bite", color: "petFrost", accent: "debuff", hitStopMs: 55, impulse: 1.8, label: "DAMPEN" },

    "hostile-strike":      { actor: "enemy", category: "basic_attack", weight: "basic", motion: "bite", trail: "fang", impact: "bite", color: "enemyRed", accent: "enemyEmber", hitStopMs: 50, impulse: 2.0, label: "STRIKE" },
    "hostile-maul":        { actor: "enemy", category: "heavy_attack", weight: "heavy", motion: "heavy", trail: "fang", impact: "heavySlash", color: "enemyRed", accent: "debuff", hitStopMs: 85, impulse: 3.4, label: "MAUL" },
    "hound-fortify":       { actor: "enemy", category: "guard", weight: "skill", motion: "brace", trail: "none", impact: "none", color: "guard", accent: "enemyEmber", hitStopMs: 0, impulse: 0, label: "BULWARK GUARD" },
    "hound-pulse":         { actor: "enemy", category: "basic_attack", weight: "basic", motion: "projectile", trail: "bolt", impact: "bolt", color: "hostileTech", accent: "enemyEmber", hitStopMs: 45, impulse: 1.6, label: "PULSE SHOT" },
    "hound-aim":           { actor: "enemy", category: "heavy_attack", weight: "heavy", motion: "projectile", trail: "bolt", impact: "bolt", color: "hostileTech", accent: "debuff", hitStopMs: 80, impulse: 3.0, label: "TARGET LOCK" },
    "hound-interference":  { actor: "enemy", category: "debuff", weight: "skill", motion: "pulse", trail: "none", impact: "shock", color: "debuff", accent: "hostileTech", hitStopMs: 35, impulse: 1.2, label: "SIGNAL JAM" },
    "leader-strike":       { actor: "enemy", category: "basic_attack", weight: "basic", motion: "strike", trail: "claw", impact: "slash", color: "enemyRed", accent: "enemyEmber", hitStopMs: 60, impulse: 2.6, label: "STRIKE" },
    "leader-crush":        { actor: "enemy", category: "heavy_attack", weight: "heavy", motion: "heavy", trail: "heavyClaw", impact: "shock", color: "enemyEmber", accent: "enemyRed", hitStopMs: 110, impulse: 5.0, label: "CRUSH" },
    "leader-intimidate":   { actor: "enemy", category: "debuff", weight: "skill", motion: "cast", trail: "none", impact: "shock", color: "debuff", accent: "enemyRed", hitStopMs: 40, impulse: 1.6, label: "INTIMIDATE" }
  };

  /** Status visuals: shape + motion + colour so differences are not colour-only. */
  var STATUSES = {
    GUARD:    { category: "guard", shape: "shieldRim", motion: "bracePulse", color: "guard", glyph: "shield", tone: "defend" },
    ATK_UP:   { category: "buff", shape: "chevronUp", motion: "rise", color: "buff", glyph: "up", tone: "buff" },
    DEF_UP:   { category: "buff", shape: "hexPlate", motion: "rise", color: "guard", glyph: "plate", tone: "buff" },
    SPD_UP:   { category: "buff", shape: "doubleChevron", motion: "rise", color: "shadowCyan", glyph: "swift", tone: "buff" },
    ATK_DOWN: { category: "debuff", shape: "chevronDown", motion: "sink", color: "debuff", glyph: "down", tone: "debuff" },
    DEF_DOWN: { category: "debuff", shape: "crackedPlate", motion: "sink", color: "debuff", glyph: "crack", tone: "debuff" },
    SPD_DOWN: { category: "crowd_control", shape: "frostBind", motion: "lock", color: "control", glyph: "bind", tone: "control" },
    BLEED:    { category: "dot", shape: "tickChevron", motion: "drip", color: "bleed", glyph: "drop", tone: "dot" }
  };

  /** Enemy role telegraphs: anticipation language per canonical enemy role. */
  var ENEMY_TELEGRAPH = {
    SKIRMISHER: { shape: "clawArc", motion: "coilLow", color: "enemyRed", lead: "melee bruiser/skirmisher: low coil then leap" },
    BULWARK:    { shape: "hexPlate", motion: "braceSink", color: "guard", lead: "armoured bruiser: plates lock, slow heavy step" },
    MARKSMAN:   { shape: "lockReticle", motion: "chargeLine", color: "hostileTech", lead: "ranged/tech striker: targeting line charges" },
    DISRUPTOR:  { shape: "jamWave", motion: "pulseCharge", color: "debuff", lead: "tech disruptor: interference rings" },
    COURIER:    { shape: "routeDash", motion: "leanForward", color: "enemyEmber", lead: "runner: forward lean" },
    COMMANDER:  { shape: "heavySigil", motion: "rearUp", color: "enemyEmber", lead: "boss heavy: rear-up and ground slam cue" }
  };

  /** Battlefield cues (selection / targeting), drawn UNDER units and never covering HP bars. */
  var BATTLEFIELD = {
    moveRange:     { shape: "diamondOutline", color: "iceBlue" },
    pathTrail:     { shape: "dottedPath", color: "frostSteel" },
    targetReticle: { shape: "cornerBrackets", color: "amberGold" },
    aoePerimeter:  { shape: "dashedPerimeter", color: "leadershipGold" },
    threatVector:  { shape: "chevronArrow", color: "enemyRed" },
    objective:     { shape: "beaconRing", color: "objective" }
  };

  /** Categories required by the brief and how each is covered. */
  var CATEGORY_COVERAGE = {
    basic_attack: "SKILLS rows with category basic_attack",
    heavy_attack: "SKILLS rows with weight heavy (REND, LUNGE, MAUL, CRUSH, TARGET LOCK)",
    critical_hit: "extension point only: cue 'crit' renders crit treatment if Rook adds it; engine has no crit",
    skill_activation: "action_start cast glint + identity colour per actor",
    multi_target_attack: "AoE footprint + per-recipient impact; current skills are single-target damage, ALLY_AOE support",
    block_guard: "GUARD apply (shieldRim) and guard_absorb (brace flash + prevented amount)",
    dodge_miss: "extension point only: cues 'dodge'/'miss' render sidestep ghost; engine has no dodge/miss",
    healing: "heal cue: rising motes + plus glyph",
    shields: "extension point only: no shield pool; GUARD is presented as protective rim",
    buffs_debuffs: "STATUSES ATK/DEF/SPD UP/DOWN",
    crowd_control: "SPD_DOWN frostBind; PRESSURE interrupt cue",
    damage_over_time: "BLEED status_tick chevrons",
    movement_displacement: "move cue: path trail + footfall dust",
    ally_protection: "ally_protect cue: link thread + guard rim on recipient",
    defeat: "unit_defeat: collapse fade + ground ring",
    victory_objective: "victory / objective_update beats"
  };

  function skill(id) {
    if (id && SKILLS[id]) return SKILLS[id];
    return { actor: "enemy", category: "basic_attack", weight: "basic", motion: "strike", trail: "claw", impact: "slash", color: "frostSteel", accent: "amberGold", hitStopMs: 50, impulse: 1.8, label: id || "ACTION", fallback: true };
  }
  function status(type) { return STATUSES[type] || { category: "status", shape: "diamondOutline", motion: "rise", color: "frostSteel", glyph: "dot", tone: "buff" }; }
  function color(name) { return PALETTE[name] || name || PALETTE.frostSteel; }

  var api = { VERSION: "3.0.0", PALETTE: PALETTE, SKILLS: SKILLS, STATUSES: STATUSES, ENEMY_TELEGRAPH: ENEMY_TELEGRAPH, BATTLEFIELD: BATTLEFIELD, CATEGORY_COVERAGE: CATEGORY_COVERAGE, skill: skill, status: status, color: color };
  root.AHCombatFxRegistryV3 = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
