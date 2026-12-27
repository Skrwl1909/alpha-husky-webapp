/*!
 * Alpha Husky — Combat Event Contract V3 (presentation ingress)
 * Version 3.0.0 · MIT License · zero dependencies
 *
 * Presentation-only adapter. It READS authoritative Tactical Ops results
 * (BattleState before/after + BattleEvent[] from tactical-ops-src/combat/*)
 * and emits normalized presentation cues. It never mutates combat state,
 * never decides damage, targeting, turns, rewards or outcomes.
 *
 * Authoritative BattleEvent.type in repo (combat/types.ts):
 *   "damage" | "heal" | "status" | "expire" | "defeat" | "ticker" | "banner" | "move" | "cooldown" | "info"
 */
(function (root) {
  "use strict";

  var VERSION = "3.0.0";

  /** Repo BattleEvent types, verbatim from tactical-ops-src/combat/types.ts. */
  var REPO_EVENT_TYPES = ["damage", "heal", "status", "expire", "defeat", "ticker", "banner", "move", "cooldown", "info"];

  /**
   * Normalized presentation cue names. "source" tells Rook where the cue comes from:
   *  - "repo-event": directly carried by an authoritative BattleEvent
   *  - "repo-derived": derived from authoritative before/after snapshots or event text emitted by the engine
   *  - "host-derived": derived by the presentation host from authoritative state transitions (turn/outcome)
   *  - "extension": optional, non-breaking extension point; NOT produced by the current engine
   */
  var CUES = {
    action_start:      { source: "repo-derived", note: "Confirmed skill receipt: skillId + acting unit of the accepted frame." },
    move:              { source: "repo-event",   note: "BattleEvent type 'move'." },
    attack:            { source: "repo-derived", note: "Skill receipt whose confirmed result contains damage and slot A1 or basic hostile strike." },
    skill:             { source: "repo-derived", note: "Skill receipt for non-basic skills (A2/A3)." },
    damage:            { source: "repo-event",   note: "BattleEvent type 'damage' with amount." },
    heal:              { source: "repo-event",   note: "BattleEvent type 'heal' with amount." },
    guard:             { source: "repo-event",   note: "BattleEvent type 'status' with kind 'guard' (GUARD applied)." },
    guard_absorb:      { source: "repo-derived", note: "Damage event whose buildEvidence contains 'GUARD prevented N damage'." },
    status_apply:      { source: "repo-event",   note: "BattleEvent type 'status' (ATK/DEF/SPD up/down, BLEED, GUARD)." },
    status_tick:       { source: "repo-derived", note: "damage event followed by ticker '<NAME> · BLEED' at unit turn start." },
    status_expire:     { source: "repo-event",   note: "BattleEvent type 'expire'." },
    displacement:      { source: "repo-event",   note: "Same as move; engine confirms endpoints only." },
    ally_protect:      { source: "repo-derived", note: "PACK LINK · GUARD status text, or GUARD granted by an ally (Shadow PACK SUPPORT warden)." },
    companion_action:  { source: "repo-derived", note: "Acting unit role === 'companion'." },
    interrupt:         { source: "repo-derived", note: "info event buildEvidence '<ACTOR> PRESSURE canceled <id>'s locked enemy intent.'" },
    unit_defeat:       { source: "repo-event",   note: "BattleEvent type 'defeat'." },
    objective_update:  { source: "repo-derived", note: "Objective progress/completed delta between before/after snapshots, or RECOVER receipt." },
    turn_change:       { source: "host-derived", note: "activeId change after advanceToNext." },
    victory:           { source: "host-derived", note: "BattleState.outcome === 'victory'." },
    defeat:            { source: "host-derived", note: "BattleState.outcome === 'defeat'." },
    crit:              { source: "extension",    note: "No critical-hit mechanic exists in the audited Tactical Ops engine." },
    dodge:             { source: "extension",    note: "No dodge mechanic exists in the audited engine." },
    miss:              { source: "extension",    note: "No miss mechanic exists in the audited engine." },
    shield:            { source: "extension",    note: "No separate shield pool exists; GUARD is the defensive status." },
    crowd_control_freeze: { source: "extension", note: "No freeze/stun exists; SPD_DOWN (Hamstring/Pressure/Signal Jam) is the control family." },
    block:             { source: "extension",    note: "Alias reserved; current defensive outcome is GUARD absorption." }
  };

  var STATUS_WORDS = {
    "ATK UP": "ATK_UP", "DEF UP": "DEF_UP", "SPD UP": "SPD_UP", "GUARD": "GUARD",
    "BLEED": "BLEED", "ATK DOWN": "ATK_DOWN", "DEF DOWN": "DEF_DOWN", "SPD DOWN": "SPD_DOWN"
  };

  var BASIC = { "alpha-strike": 1, "u02-shot": 1, "u03-tap": 1, "pet-bite": 1, "hostile-strike": 1, "leader-strike": 1, "hound-pulse": 1 };
  var HEAVY = { "alpha-rend": 1, "alpha-reach-rend": 1, "u02-burst": 1, "u02-lunge-vanguard": 1, "hostile-maul": 1, "leader-crush": 1, "hound-aim": 1 };

  function unitById(state, id) {
    if (!state || !state.units) return null;
    for (var i = 0; i < state.units.length; i++) if (state.units[i].id === id) return state.units[i];
    return null;
  }

  function statusFromText(text) {
    var t = String(text || "").toUpperCase();
    for (var k in STATUS_WORDS) if (t.indexOf(k) >= 0) return STATUS_WORDS[k];
    return null;
  }

  function skillWeight(skillId) {
    if (!skillId) return "basic";
    if (HEAVY[skillId]) return "heavy";
    if (BASIC[skillId]) return "basic";
    return "skill";
  }

  /**
   * Normalize one confirmed combat frame.
   * frame = { skillId, actorId, before, after, events, kind: "skill"|"move"|"skip"|"turn_start"|"recover"|"ai" }
   * Returns { cues: [...], actorId, skillId } — pure, no side effects.
   */
  function normalizeFrame(frame) {
    var events = frame.events || [];
    var before = frame.before, after = frame.after;
    var actorId = frame.actorId || (before && before.activeId) || null;
    var actor = unitById(before, actorId) || unitById(after, actorId);
    var cues = [];
    var skillId = frame.skillId || null;

    if (skillId && actor) {
      cues.push({ cue: "action_start", actorId: actorId, skillId: skillId, weight: skillWeight(skillId) });
      cues.push({ cue: BASIC[skillId] ? "attack" : "skill", actorId: actorId, skillId: skillId, weight: skillWeight(skillId) });
      if (actor.role === "companion") cues.push({ cue: "companion_action", actorId: actorId, skillId: skillId });
    }

    var lastDamageUnit = null;
    for (var i = 0; i < events.length; i++) {
      var e = events[i] || {};
      var txt = String(e.text || "");
      var ev = String(e.buildEvidence || "");
      if (e.type === "move" && e.unitId) {
        var u0 = unitById(before, e.unitId), u1 = unitById(after, e.unitId);
        cues.push({ cue: "move", actorId: e.unitId, from: u0 ? { c: u0.c, r: u0.r } : null, to: u1 ? { c: u1.c, r: u1.r } : null });
        cues.push({ cue: "displacement", actorId: e.unitId });
      } else if (e.type === "damage" && e.unitId) {
        var tick = false;
        var nx = events[i + 1];
        if (nx && nx.type === "ticker" && /BLEED/.test(String(nx.text || "")) && !skillId) tick = true;
        var guarded = /GUARD prevented (\d+)/.exec(ev);
        cues.push({
          cue: tick ? "status_tick" : "damage",
          targetId: e.unitId, actorId: skillId ? actorId : null, amount: e.amount || 0,
          skillId: skillId, weight: skillWeight(skillId), status: tick ? "BLEED" : null,
          guardPrevented: guarded ? Number(guarded[1]) : 0
        });
        if (guarded) cues.push({ cue: "guard_absorb", targetId: e.unitId, prevented: Number(guarded[1]) });
        lastDamageUnit = e.unitId;
      } else if (e.type === "heal" && e.unitId) {
        cues.push({ cue: "heal", targetId: e.unitId, actorId: actorId, amount: e.amount || 0, skillId: skillId });
      } else if (e.type === "status" && e.unitId) {
        var st = statusFromText(txt) || statusFromText(ev);
        var recipient = unitById(before, e.unitId);
        var packLink = /PACK LINK/.test(txt) || /PACK LINK/.test(ev);
        if (e.kind === "guard" || st === "GUARD") {
          cues.push({ cue: "guard", targetId: e.unitId, actorId: actorId, status: "GUARD", packLink: packLink });
          if (packLink || (actor && actorId !== e.unitId && recipient && recipient.team === actor.team)) {
            cues.push({ cue: "ally_protect", targetId: e.unitId, actorId: actorId, packLink: packLink });
          }
        }
        cues.push({ cue: "status_apply", targetId: e.unitId, actorId: actorId, status: st, kind: e.kind || "status", text: txt });
      } else if (e.type === "expire" && e.unitId) {
        cues.push({ cue: "status_expire", targetId: e.unitId, status: statusFromText(txt), text: txt });
      } else if (e.type === "defeat" && e.unitId) {
        cues.push({ cue: "unit_defeat", targetId: e.unitId, actorId: actorId });
      } else if (e.type === "info") {
        var m = /PRESSURE canceled ([^\s']+)'s locked enemy intent/.exec(ev || txt);
        if (m) cues.push({ cue: "interrupt", targetId: m[1], actorId: actorId });
        if (/recovered the relay/.test(ev || txt)) cues.push({ cue: "objective_update", actorId: actorId, objective: "RECOVER", text: ev || txt });
      }
    }

    if (before && after && before.objective && after.objective) {
      var b = before.objective, a = after.objective;
      if ((!b.completed && a.completed) || b.checkedRound !== a.checkedRound || b.progress !== a.progress) {
        cues.push({ cue: "objective_update", objective: a.type, completed: !!a.completed });
      }
    }
    if (after && before && after.outcome !== before.outcome && after.outcome !== "ongoing") {
      cues.push({ cue: after.outcome === "victory" ? "victory" : "defeat" });
    }
    if (after && before && after.activeId !== before.activeId && frame.kind === "turn_start") {
      cues.push({ cue: "turn_change", actorId: after.activeId });
    }
    return { cues: cues, actorId: actorId, skillId: skillId, lastDamageUnit: lastDamageUnit };
  }

  /** Host helper for extension events Rook may add later. Unknown names are ignored safely. */
  function isExtensionCue(name) { return !!CUES[name] && CUES[name].source === "extension"; }

  var api = {
    VERSION: VERSION,
    REPO_EVENT_TYPES: REPO_EVENT_TYPES,
    CUES: CUES,
    BASIC_SKILLS: BASIC,
    HEAVY_SKILLS: HEAVY,
    normalizeFrame: normalizeFrame,
    skillWeight: skillWeight,
    statusFromText: statusFromText,
    isExtensionCue: isExtensionCue
  };
  root.AHCombatEventContractV3 = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
