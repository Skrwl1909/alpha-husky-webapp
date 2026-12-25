#!/usr/bin/env node
/** Reproducible A vs B policy matrix. Real engine only. */
import { createServer } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";

globalThis.window = { location: { search: "" }, localStorage: { getItem: () => null } };
const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, appType: "custom" });
const [recover, evo, move, skills, targeting, mastery, growth] = await Promise.all([
  "combat/recoverAuthority", "combat/gameplayEvoPolicy", "combat/movement", "combat/skills", "combat/targeting", "data/packMastery", "data/playerGrowth",
].map((p) => vite.ssrLoadModule("/tactical-ops-src/" + p + ".ts")));

const d = (a, b) => Math.abs(a.c - b.c) + Math.abs(a.r - b.r);
const PET = { id: "phase1-pet", name: "PACK PET", img: "https://example.test/pet.png" };
const PROFILES = {
  early: { alpha: { hp: 120, atk: 28, def: 12, spd: 14 }, pet: { hp: 78, atk: 18, def: 6, spd: 13 } },
  intermediate: { alpha: { hp: 128, atk: 33, def: 15, spd: 15 }, pet: { hp: 85, atk: 22, def: 8, spd: 14 } },
  veteran: { alpha: { hp: 138, atk: 39, def: 21, spd: 16 }, pet: { hp: 91, atk: 25, def: 11, spd: 15 } },
};

function encounter(missionId, profile, squad, build) {
  const withPet = squad.includes("pet");
  const squadIds = squad === "cnc-shadow" ? ["alpha", "ally-02", "ally-03"] : squad === "cnc-pet" ? ["alpha", "ally-02", `pet:${PET.id}`] : ["alpha", "ally-03", `pet:${PET.id}`];
  const p = PROFILES[profile];
  const pet = withPet ? { ...PET, ...p.pet } : null;
  const growthSnap = profile === "early" ? undefined : growth.validateGrowthSnapshot({
    version: 2, revision: 1, heroes: build === "control" ? [
      { heroId: "alpha", discipline: "howlkeeper", ranks: { "alpha-howl": 1 } },
      { heroId: "ally-02", discipline: "disruptor", ranks: { "u02-suppress": 1 } },
      { heroId: "ally-03", discipline: "sentinel", ranks: { "u03-tap": 1 } },
    ] : [
      { heroId: "alpha", discipline: "vanguard", ranks: { "alpha-strike": 1 } },
      { heroId: "ally-02", discipline: "pursuer", ranks: { "u02-shot": 1 } },
      { heroId: "ally-03", discipline: "medic", ranks: { "u03-mend": 1 } },
    ],
  });
  return {
    runId: "field_balance_" + missionId, missionId, squadIds, playerGrowth: growthSnap,
    packMastery: profile === "early" ? undefined : mastery.parsePackMastery({ "ally-02": { progress: 8, selected: build === "control" ? "B" : "A" }, "ally-03": { progress: 8, selected: build === "control" ? "B" : "A" } }),
    kodaSidegrade: "B", shadowSidegrade: "B",
    rulesContract: { source: "BACKEND_SNAPSHOT", rulesetVersion: "tactical-intent-vnext.0", missionId, missionRevision: missionId === "field-relay-intercept" ? 2 : 1, combatProfileVersion: 3, masterySnapshotVersion: 1, rewardPolicyVersion: 1 },
    fieldContext: { cycleId: 7, pressure: 2, approach: "standard", reportVersion: 3, directiveTier: "standard", directiveSet: "pursuit" },
    combatProfileV3: { version: 3, mode: "battle-v1", alpha: p.alpha, pet: pet ? { id: pet.id, name: pet.name, img: pet.img, ...p.pet } : null },
    combatProfileV2: { version: 2, mode: "inputs-only", alpha: { level: 1, base: { strength: 0, agility: 0, defense: 0, vitality: 0, intelligence: 0, luck: 0 }, gear: { strength: 0, agility: 0, defense: 0, vitality: 0, intelligence: 0, luck: 0 } }, pet: pet ? { id: pet.id, name: pet.name, img: pet.img } : null },
    powerProjection: { version: "tactical-power-projection-p2.v1", activation: "LAB_ONLY", canonicalSnapshotId: "a".repeat(64), initiativeSource: "tactical-combat-profile-v3", legacyProfileId: "a".repeat(64), alpha: p.alpha, gearImpactPolicy: "included-in-canonical-attributes-no-v31-carry", projectionId: "a".repeat(64) },
  };
}

function play(enc, policy, arm) {
  const ai = arm === "B" ? { family: "verified-field", planner: evo.planGameplayEvoEnemy, houndsCadence: evo.gameplayEvoCadence(enc.missionId) } : { family: "verified-field" };
  let step = recover.stepRecover(enc, undefined, undefined, enc.powerProjection, ai);
  const cmd = (c) => recover.stepRecover(enc, { battle: step.battle, cycle: step.cycle, statusSequence: step.statusSequence }, c, enc.powerProjection, ai);
  const owners = new Set();
  let focusHits = 0, supportCasts = 0, controlCasts = 0, targetIds = new Set();
  for (let n = 0; n < 80 && step.battle.outcome === "ongoing"; n++) {
    const state = step.battle;
    const actor = state.units.find((u) => u.id === state.activeId);
    if (!actor || actor.team !== "ally") break;
    const owner = evo.packFocusOwner(state);
    if (owner) owners.add(owner.id);
    const enemies = state.units.filter((u) => u.team === "enemy" && !u.defeated);
    const courier = enemies.find((u) => u.id === "courier");
    const marksman = enemies.find((e) => e.archetype === "MARKSMAN");
    const obj = state.objective;
    let dest = enemies[0];
    if (obj?.type === "INTERCEPT") dest = policy === "break-support" ? (marksman || courier) : policy === "blockade" && actor.id === "alpha" ? obj.exit : courier;
    if (obj?.type === "HOLD") dest = policy === "break-support" ? (marksman || enemies[0]) : policy === "peel" && owner?.id === actor.id ? { c: Math.max(0, actor.c - 1), r: actor.r } : obj.terminal;
    if (!actor.hasMoved && dest) {
      const cells = move.reachableCells(actor, state.units).filter((c) => d(c, dest) < d(actor, dest)).sort((a, b) => d(a, dest) - d(b, dest) || a.r - b.r || a.c - b.c);
      if (cells[0]) { const next = cmd({ type: "move", c: cells[0].c, r: cells[0].r }); if (next) step = next; }
    }
    const cur = step.battle;
    const me = cur.units.find((u) => u.id === cur.activeId);
    if (cur.outcome !== "ongoing" || !me || me.team !== "ally") continue;
    const ready = skills.availableSkills(cur, me).filter((s) => s.ready);
    if ((policy === "peel" || policy === "control") && me.defId === "ally-03") {
      const support = ready.find((s) => s.effects.some((e) => e.kind === "heal" || e.status === "GUARD"));
      if (support) {
        const tid = support.targetType === "ALLY_SINGLE" ? owner?.id : undefined;
        const next = cmd({ type: "skill", skillId: support.id, ...(tid ? { targetId: tid } : {}) });
        if (next) { supportCasts++; step = next; continue; }
      }
    }
    const prefer = policy === "break-support" || policy === "control" ? marksman?.id : obj?.type === "INTERCEPT" ? "courier" : enemies.sort((a, b) => a.hp - b.hp)[0]?.id;
    const attacks = ready.filter((s) => s.targetType === "ENEMY_SINGLE");
    let used = false;
    for (const id of [prefer, ...enemies.map((e) => e.id)]) {
      for (const s of attacks) {
        if (!id || !targeting.validTargetIds(cur.units, me, s).includes(id)) continue;
        const next = cmd({ type: "skill", skillId: s.id, targetId: id });
        if (next) {
          if (s.effects.some((e) => e.status === "SPD_DOWN" || e.status === "ATK_DOWN")) controlCasts++;
          targetIds.add(id); step = next; used = true; break;
        }
      }
      if (used) break;
    }
    if (!used) { const next = cmd({ type: "skip" }); if (next) step = next; }
    const afterOwner = evo.packFocusOwner(step.battle);
    if (afterOwner && (step.frames || []).some((f) => (f.events || []).some((e) => e.type === "damage" && (e.targetId === afterOwner.id || e.unitId === afterOwner.id)))) focusHits++;
  }
  return {
    mission: enc.missionId, policy, arm, outcome: step.battle.outcome, rounds: step.battle.round,
    damage: step.battle.damageTaken || 0, failure: step.battle.failureReason || null,
    owners: [...owners], focusHits, supportCasts, controlCasts, targets: [...targetIds],
  };
}

try {
  const rows = [];
  for (const mission of ["field-relay-intercept", "field-relay-hold"]) {
    for (const arm of ["A", "B"]) {
      for (const profile of ["early", "intermediate", "veteran"]) {
        for (const squad of ["cnc-shadow", "cnc-pet"]) {
          for (const build of profile === "early" ? ["offense"] : ["offense", "control"]) {
            for (const policy of mission === "field-relay-intercept" ? ["objective", "break-support", "blockade"] : ["objective", "break-support", "peel"]) {
              rows.push({ profile, squad, build, ...play(encounter(mission, profile, squad, build), policy, arm) });
            }
          }
        }
      }
    }
  }
  const summarize = (arm, mission) => {
    const set = rows.filter((r) => r.arm === arm && r.mission === mission);
    const wins = set.filter((r) => r.outcome === "victory");
    return {
      n: set.length, wins: wins.length,
      winRate: Number((wins.length / set.length).toFixed(3)),
      avgRounds: Number((set.reduce((s, r) => s + r.rounds, 0) / set.length).toFixed(2)),
      avgDamage: Number((set.reduce((s, r) => s + r.damage, 0) / set.length).toFixed(2)),
      policiesWinning: [...new Set(wins.map((r) => r.policy))],
    };
  };
  const report = {
    intercept: { A: summarize("A", "field-relay-intercept"), B: summarize("B", "field-relay-intercept") },
    hold: { A: summarize("A", "field-relay-hold"), B: summarize("B", "field-relay-hold") },
    interceptRushDamage: {
      A: rows.filter((r) => r.arm === "A" && r.mission === "field-relay-intercept" && r.policy === "objective").map((r) => r.damage),
      B: rows.filter((r) => r.arm === "B" && r.mission === "field-relay-intercept" && r.policy === "objective").map((r) => r.damage),
    },
    interceptBreakSupportDamage: {
      A: rows.filter((r) => r.arm === "A" && r.mission === "field-relay-intercept" && r.policy === "break-support").map((r) => r.damage),
      B: rows.filter((r) => r.arm === "B" && r.mission === "field-relay-intercept" && r.policy === "break-support").map((r) => r.damage),
    },
    rows,
  };
  mkdirSync("artifacts/gameplay-evo", { recursive: true });
  mkdirSync("/opt/cursor/artifacts", { recursive: true });
  writeFileSync("artifacts/gameplay-evo/balance.json", JSON.stringify(report, null, 2));
  writeFileSync("/opt/cursor/artifacts/gameplay-evo-balance.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ intercept: report.intercept, hold: report.hold }, null, 2));
} finally {
  await vite.close();
}
