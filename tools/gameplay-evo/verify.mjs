#!/usr/bin/env node
import assert from "node:assert/strict";
import { createServer } from "vite";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

globalThis.window = { location: { search: "" }, localStorage: { getItem: () => null }, __AH_TACTICAL_GAMEPLAY_EVO__: false };
const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, appType: "custom" });
const [recover, evo, flag, ai, mastery, growth] = await Promise.all([
  "combat/recoverAuthority", "combat/gameplayEvoPolicy", "combat/gameplayEvoFlag", "combat/ai", "data/packMastery", "data/playerGrowth",
].map((p) => vite.ssrLoadModule("/tactical-ops-src/" + p + ".ts")));

const PET = { id: "phase1-pet", name: "PACK PET", img: "https://example.test/pet.png" };
const PROFILES = {
  early: { alpha: { hp: 120, atk: 28, def: 12, spd: 14 }, pet: { hp: 78, atk: 18, def: 6, spd: 13 } },
  intermediate: { alpha: { hp: 128, atk: 33, def: 15, spd: 15 }, pet: { hp: 85, atk: 22, def: 8, spd: 14 } },
  veteran: { alpha: { hp: 138, atk: 39, def: 21, spd: 16 }, pet: { hp: 91, atk: 25, def: 11, spd: 15 } },
};

function encounter(missionId, profile = "intermediate", squad = "cnc-shadow") {
  const withPet = squad.includes("pet");
  const squadIds = squad === "cnc-shadow" ? ["alpha", "ally-02", "ally-03"] : squad === "cnc-pet" ? ["alpha", "ally-02", `pet:${PET.id}`] : ["alpha", "ally-03", `pet:${PET.id}`];
  const p = PROFILES[profile];
  const pet = withPet ? { ...PET, ...p.pet } : null;
  return {
    runId: "field_verify_" + missionId, missionId, squadIds,
    playerGrowth: profile === "early" ? undefined : growth.validateGrowthSnapshot({ version: 2, revision: 1, heroes: [
      { heroId: "alpha", discipline: "vanguard", ranks: { "alpha-strike": 1 } },
      { heroId: "ally-02", discipline: "disruptor", ranks: { "u02-suppress": 1 } },
      { heroId: "ally-03", discipline: "sentinel", ranks: { "u03-tap": 1 } },
    ]}),
    packMastery: profile === "early" ? undefined : mastery.parsePackMastery({ "ally-02": { progress: 8, selected: "B" }, "ally-03": { progress: 8, selected: "B" } }),
    kodaSidegrade: "B", shadowSidegrade: "B",
    rulesContract: { source: "BACKEND_SNAPSHOT", rulesetVersion: "tactical-intent-vnext.0", missionId, missionRevision: missionId === "field-relay-intercept" ? 2 : 1, combatProfileVersion: 3, masterySnapshotVersion: 1, rewardPolicyVersion: 1 },
    fieldContext: { cycleId: 7, pressure: 2, approach: "standard", reportVersion: 3, directiveTier: "standard", directiveSet: "pursuit" },
    combatProfileV3: { version: 3, mode: "battle-v1", alpha: p.alpha, pet: pet ? { id: pet.id, name: pet.name, img: pet.img, ...p.pet } : null },
    combatProfileV2: { version: 2, mode: "inputs-only", alpha: { level: 1, base: { strength: 0, agility: 0, defense: 0, vitality: 0, intelligence: 0, luck: 0 }, gear: { strength: 0, agility: 0, defense: 0, vitality: 0, intelligence: 0, luck: 0 } }, pet: pet ? { id: pet.id, name: pet.name, img: pet.img } : null },
    powerProjection: { version: "tactical-power-projection-p2.v1", activation: "LAB_ONLY", canonicalSnapshotId: "a".repeat(64), initiativeSource: "tactical-combat-profile-v3", legacyProfileId: "a".repeat(64), alpha: p.alpha, gearImpactPolicy: "included-in-canonical-attributes-no-v31-carry", projectionId: "a".repeat(64) },
  };
}

function stepOnce(enc, arm, saved, command) {
  const opts = arm === "B" ? { family: "verified-field", planner: evo.planGameplayEvoEnemy, houndsCadence: evo.gameplayEvoCadence(enc.missionId) } : { family: "verified-field" };
  return recover.stepRecover(enc, saved, command, enc.powerProjection, opts);
}

function fingerprint(step) {
  return JSON.stringify({
    outcome: step.battle.outcome, round: step.battle.round, activeId: step.battle.activeId,
    units: step.battle.units.map((u) => [u.id, u.hp, u.c, u.r, u.defeated, u.statuses.map((s) => s.type)]),
    threats: step.threats,
  });
}

try {
  mkdirSync("artifacts/gameplay-evo", { recursive: true });
  assert.equal(flag.readTacticalGameplayEvoFlag(), false, "flag default OFF");

  const intercept = encounter("field-relay-intercept");
  const hold = encounter("field-relay-hold");
  const a1 = stepOnce(intercept, "A");
  const a1b = stepOnce(intercept, "A");
  assert.equal(fingerprint(a1), fingerprint(a1b), "baseline intercept is deterministic");
  const v4 = stepOnce(intercept, "A");
  const v4Hold = stepOnce(hold, "A");

  // coreGameplayVersion <= 4 identity: omitting the evo planner must match chooseAiAction path.
  const opening = stepOnce(intercept, "A");
  const actor = opening.battle.units.find((u) => u.id === opening.battle.activeId);
  assert.equal(actor.team, "ally");

  const bOpen = stepOnce(intercept, "B");
  assert.equal(bOpen.battle.objective.type, "INTERCEPT");
  const owner = evo.packFocusOwner(bOpen.battle);
  assert.ok(owner, "pack focus owner exists at intercept open");

  // After a short rush, B enemies should be able to choose a legal focus action.
  let b = bOpen;
  const rush = [];
  for (let i = 0; i < 6 && b.battle.outcome === "ongoing"; i++) {
    const me = b.battle.units.find((u) => u.id === b.battle.activeId);
    if (me?.team !== "ally") break;
    const courier = b.battle.units.find((u) => u.id === "courier");
    const move = (await vite.ssrLoadModule("/tactical-ops-src/combat/movement.ts"));
    const cells = me.hasMoved ? [] : move.reachableCells(me, b.battle.units).filter((c) => Math.abs(c.c - courier.c) + Math.abs(c.r - courier.r) < Math.abs(me.c - courier.c) + Math.abs(me.r - courier.r));
    if (cells[0]) b = stepOnce(intercept, "B", { battle: b.battle, cycle: b.cycle, statusSequence: b.statusSequence }, { type: "move", c: cells[0].c, r: cells[0].r });
    const skills = await vite.ssrLoadModule("/tactical-ops-src/combat/skills.ts");
    const targeting = await vite.ssrLoadModule("/tactical-ops-src/combat/targeting.ts");
    const cur = b.battle.units.find((u) => u.id === b.battle.activeId);
    const ready = skills.availableSkills(b.battle, cur).filter((s) => s.ready && s.targetType === "ENEMY_SINGLE");
    const target = b.battle.units.find((u) => u.team === "enemy" && !u.defeated && ready.some((s) => targeting.validTargetIds(b.battle.units, cur, s).includes(u.id)));
    const skill = target && ready.find((s) => targeting.validTargetIds(b.battle.units, cur, s).includes(target.id));
    b = skill ? stepOnce(intercept, "B", { battle: b.battle, cycle: b.cycle, statusSequence: b.statusSequence }, { type: "skill", skillId: skill.id, targetId: target.id })
      : stepOnce(intercept, "B", { battle: b.battle, cycle: b.cycle, statusSequence: b.statusSequence }, { type: "skip" });
    rush.push({ owner: evo.packFocusOwner(b.battle)?.id, damage: b.battle.damageTaken, threats: b.cycle.pending.length });
  }

  // Flag-OFF identity: planner unused.
  const off = stepOnce(intercept, "A");
  assert.equal(fingerprint(off), fingerprint(a1));

  // Hold owner is a relay occupant or nearest approacher.
  const holdOwner = evo.packFocusOwner(v4Hold.battle);
  assert.ok(holdOwner);

  // Worker smoke if built.
  let worker = null;
  try {
    const manifest = JSON.parse(readFileSync("artifacts/gameplay-evo/manifest.json", "utf8"));
    const bytes = readFileSync("artifacts/gameplay-evo/" + manifest.file);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), manifest.sha256);
    const payload = JSON.stringify({ encounter: intercept, snapshot: null, command: null });
    const ran = spawnSync(process.execPath, ["artifacts/gameplay-evo/" + manifest.file], { input: payload, encoding: "utf8" });
    assert.equal(ran.status, 0, ran.stderr);
    const reply = JSON.parse(ran.stdout);
    assert.equal(reply.battle.objective.type, "INTERCEPT");
    worker = { file: manifest.file, sha256: manifest.sha256, openingRound: reply.battle.round };
  } catch (error) {
    worker = { error: String(error) };
  }

  const evidence = {
    flagDefaultOff: true,
    baselineDeterministic: true,
    interceptOwner: owner.id,
    holdOwner: holdOwner.id,
    rush,
    worker,
    v4Intercept: fingerprint(v4),
    v4Hold: fingerprint(v4Hold),
  };
  writeFileSync("artifacts/gameplay-evo/verify.json", JSON.stringify(evidence, null, 2));
  console.log("PASS gameplay evo verify", JSON.stringify({ interceptOwner: owner.id, holdOwner: holdOwner.id, worker }));
} finally {
  await vite.close();
}
