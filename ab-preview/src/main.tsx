import React from "react";
import { createRoot } from "react-dom/client";
import { TacticalApp } from "../../tactical-ops-src/ui/App.tsx";
import { useBattleStore as store } from "../../tactical-ops-src/store/battleStore.ts";
import { TACTICAL_CSS } from "../../tactical-ops-src/styles.ts";
import { stepRecover } from "../../tactical-ops-src/combat/recoverAuthority.ts";
import { planGameplayEvoEnemy, gameplayEvoCadence } from "../../tactical-ops-src/combat/gameplayEvoPolicy.ts";
import { setTacticalGameplayEvoFlag } from "../../tactical-ops-src/combat/gameplayEvoFlag.ts";
import { setTacticalFxV2Flag } from "../../tactical-ops-src/ui/combatFxV2/flag.ts";
import { validateGrowthSnapshot } from "../../tactical-ops-src/data/playerGrowth.ts";
import { parsePackMastery } from "../../tactical-ops-src/data/packMastery.ts";

const PET = { id: "ab-preview-pet", name: "PACK PET", img: "https://example.test/pet.png" };
const STATS = { strength: 0, agility: 0, defense: 0, vitality: 0, intelligence: 0, luck: 0 };
const PROFILES = {
  early: { alpha: { hp: 120, atk: 28, def: 12, spd: 14 }, pet: { hp: 78, atk: 18, def: 6, spd: 13 }, level: 1 },
  intermediate: { alpha: { hp: 128, atk: 33, def: 15, spd: 15 }, pet: { hp: 85, atk: 22, def: 8, spd: 14 }, level: 20 },
  veteran: { alpha: { hp: 138, atk: 39, def: 21, spd: 16 }, pet: { hp: 91, atk: 25, def: 11, spd: 15 }, level: 40 },
};

type Arm = "A" | "B";
type MissionId = "field-relay-intercept" | "field-relay-hold";

const style = document.createElement("style");
style.textContent = TACTICAL_CSS + "\n#tacticalOpsRoot .t-shell{min-height:calc(100dvh - 64px)}";
document.head.append(style);

setTacticalFxV2Flag(true);
setTacticalGameplayEvoFlag(false);

let arm: Arm = "A";
let missionId: MissionId = "field-relay-intercept";
let preset = "intermediate-offense";
let revision = 20;
let run: any = null;
let snap: any = null;
let tokenSeq = 0;

function presetParts() {
  const [rank, build] = preset.split("-") as ["early" | "intermediate" | "veteran", string];
  const squad = preset === "veteran-pet" ? ["alpha", "ally-02", `pet:${PET.id}`] : ["alpha", "ally-02", "ally-03"];
  return { rank, build, squad, withPet: squad.some((id) => id.startsWith("pet:")) };
}

function growthFor(rank: string, build: string) {
  if (rank === "early") return undefined;
  if (build === "control") {
    return validateGrowthSnapshot({
      version: 2, revision: 1, heroes: [
        { heroId: "alpha", discipline: "howlkeeper", ranks: { "alpha-howl": 1 } },
        { heroId: "ally-02", discipline: "disruptor", ranks: { "u02-suppress": 1 } },
        { heroId: "ally-03", discipline: "sentinel", ranks: { "u03-tap": 1 } },
      ],
    });
  }
  return validateGrowthSnapshot({
    version: 2, revision: 1, heroes: [
      { heroId: "alpha", discipline: "vanguard", ranks: { "alpha-strike": 1 } },
      { heroId: "ally-02", discipline: "pursuer", ranks: { "u02-shot": 1 } },
      { heroId: "ally-03", discipline: "medic", ranks: { "u03-mend": 1 } },
    ],
  });
}

function canonical() {
  const { rank, squad, withPet } = presetParts();
  const ids = ["field-relay-intercept", "field-relay-hold", "field-squad-survival"];
  return {
    version: 1, revision, completed: true, foundationStage: "completed",
    vnextStartAvailable: true,
    operationAuthority: { version: 1, missionIds: ids },
    operations: { "broken-signal": { status: "cleared", missions: {} }, "dead-relay": { status: "cleared", missions: {} } },
    equippedPet: withPet ? { ...PET } : null,
    kodaSidegrade: "B", shadowSidegrade: "B",
    packMastery: rank === "early" ? {} : parsePackMastery({
      "ally-02": { progress: 8, selected: "B" },
      "ally-03": { progress: 8, selected: "B" },
      ...(withPet ? { [`pet:${PET.id}`]: { progress: 8, selected: "A" } } : {}),
    }),
    fieldOps: {
      board: { cycleId: 7, nextRotationAt: Math.floor(Date.now() / 1000) + 86400, activeMissionIds: ids, reportVersion: 3, directiveSet: "pursuit", surviveRevisionAvailable: 2 },
      commander: { rank: 2, progress: 6, nextRankAt: 12, unlockedApproaches: ["standard", "south"], unlockedDirectiveTiers: ["standard"] },
      records: Object.fromEntries(ids.map((id) => [id, { missionId: id, completed: true, clearCount: 1, lastClearedAt: 1 }])),
      activeMissionRun: run, lastCompletedMissionRunId: null,
      region: { pressure: 2, cycleId: 7 }, lastResult: null,
      interceptRevisionAvailable: 2,
      rosterFrameworkAvailable: true,
    },
  };
}

function makeRun(body: any) {
  const { rank, build, squad, withPet } = presetParts();
  const profile = PROFILES[rank];
  const pet = withPet ? { ...PET, ...profile.pet } : null;
  const mission = body.missionId as MissionId;
  const runId = mission === "field-relay-intercept"
    ? "field_verified_v1_" + "a".repeat(32)
    : "abpreview_hold_" + "b".repeat(24);
  return {
    started: true,
    runId, missionId: mission, squadIds: body.squadIds || squad,
    playerGrowth: growthFor(rank, build),
    packMastery: rank === "early" ? undefined : canonical().packMastery,
    kodaSidegrade: "B", shadowSidegrade: "B",
    rulesContract: {
      source: "BACKEND_SNAPSHOT", rulesetVersion: "tactical-intent-vnext.0", missionId: mission,
      missionRevision: mission === "field-relay-intercept" ? 2 : 1,
      combatProfileVersion: 3, masterySnapshotVersion: 1, rewardPolicyVersion: 1,
    },
    fieldContext: { cycleId: 7, pressure: 2, approach: body.fieldOptions?.approach || "standard", reportVersion: 3, directiveTier: "standard", directiveSet: "pursuit" },
    combatProfileV3: { version: 3, mode: "battle-v1", alpha: profile.alpha, pet: pet ? { id: pet.id, name: pet.name, img: pet.img, hp: pet.hp, atk: pet.atk, def: pet.def, spd: pet.spd } : null },
    combatProfileV2: { version: 2, mode: "inputs-only", alpha: { level: profile.level, base: STATS, gear: STATS }, pet: pet ? { id: pet.id, name: pet.name, img: pet.img, level: 1, effective: STATS } : null },
    authority: { version: 1, runId, missionId: mission, transport: "recover", objectiveType: mission === "field-relay-intercept" ? "INTERCEPT" : "HOLD", rewardMode: "practice" },
    powerProjection: {
      version: "tactical-power-projection-p2.v1", activation: "LAB_ONLY",
      canonicalSnapshotId: "a".repeat(64), initiativeSource: "tactical-combat-profile-v3",
      legacyProfileId: "a".repeat(64), alpha: profile.alpha,
      gearImpactPolicy: "included-in-canonical-attributes-no-v31-carry", projectionId: "a".repeat(64),
    },
  };
}

function aiFor(current: any) {
  if (arm !== "B") return { family: "verified-field" as const };
  return { family: "verified-field" as const, planner: planGameplayEvoEnemy, houndsCadence: gameplayEvoCadence(current.missionId) };
}

function viewFrom(step: any, current: any) {
  tokenSeq += 1;
  return {
    runId: current.runId,
    revision: snap ? snap.revision + 1 : 0,
    token: "ab-preview-token-" + String(tokenSeq).padStart(8, "0"),
    battle: step.battle,
    threats: step.cycle.pending.map((t: any) => t.plan),
    frames: step.frames,
  };
}

(window as any).apiPost = async (path: string, body: any = {}) => {
  if (path.endsWith("/recover/state")) {
    if (!run) throw new Error("no_run");
    const step = stepRecover(run, undefined, undefined, run.powerProjection, aiFor(run));
    snap = { battle: step.battle, cycle: step.cycle, statusSequence: step.statusSequence, revision: 0 };
    const view = viewFrom(step, run);
    snap.revision = view.revision;
    return { ok: true, data: canonical(), recover: view };
  }
  if (path.endsWith("/recover/command")) {
    if (!run || !snap) throw new Error("no_snapshot");
    const step = stepRecover(run, { battle: snap.battle, cycle: snap.cycle, statusSequence: snap.statusSequence }, body.command, run.powerProjection, aiFor(run));
    if (!step) throw new Error("illegal_command");
    snap = { battle: step.battle, cycle: step.cycle, statusSequence: step.statusSequence, revision: snap.revision };
    const view = viewFrom(step, run);
    snap.revision = view.revision;
    return { ok: true, data: canonical(), recover: view };
  }
  if (path.endsWith("/tactical-foundation/state") || path.endsWith("/foundation/state")) {
    return { ok: true, data: canonical() };
  }
  if (path.endsWith("/mission/start")) {
    const resume = Boolean(run && run.missionId === body.missionId);
    if (!resume) {
      run = makeRun(body);
      snap = null;
      revision += 1;
    }
    return { ok: true, data: canonical(), run: { ...run, started: !resume } };
  }
  if (path.endsWith("/mission/continue")) {
    run = null; snap = null; revision += 1;
    return { ok: true, data: canonical(), firstClear: false, fieldResult: null };
  }
  return { ok: true, data: canonical() };
};

store.setState({
  progression: canonical() as any,
  screen: "brief",
  foundationCompleted: true,
  onboardingEnabled: true,
  progressionStatus: "ready",
  selectedMissionId: missionId,
  selectedSquadIds: presetParts().squad,
  selectedDirectiveTier: "standard",
  selectedApproach: "standard",
});

createRoot(document.getElementById("mount")!).render(React.createElement(TacticalApp));

async function clickDeploy() {
  for (let i = 0; i < 10; i++) {
    if (store.getState().screen === "battle") return;
    store.getState().deploy();
    await new Promise((r) => setTimeout(r, 280));
  }
}

async function redeploy() {
  run = null; snap = null;
  setTacticalFxV2Flag(true);
  setTacticalGameplayEvoFlag(arm === "B");
  store.setState({
    progression: canonical() as any,
    screen: "brief",
    foundationCompleted: true,
    onboardingEnabled: true,
    progressionStatus: "ready",
    selectedMissionId: missionId,
    selectedSquadIds: presetParts().squad,
    selectedDirectiveTier: "standard",
    selectedApproach: "standard",
    busy: false,
    progressionError: null,
    currentRunKey: null,
  });
  store.getState().openOperationBrief(missionId);
  await new Promise((r) => setTimeout(r, 200));
  await clickDeploy();
  (document.getElementById("abNote") as HTMLElement).textContent =
    `${arm === "A" ? "A · Exact Baseline coreGameplayVersion 4" : "B · Pack Focus coreGameplayVersion 5"} · ${missionId} · ${preset} · Combat Experience V2 on`;
}

function bind() {
  const armA = document.getElementById("armA")!;
  const armB = document.getElementById("armB")!;
  const mission = document.getElementById("mission") as HTMLSelectElement;
  const presetEl = document.getElementById("preset") as HTMLSelectElement;
  const setArm = (next: Arm) => {
    arm = next;
    armA.setAttribute("aria-pressed", String(arm === "A"));
    armB.setAttribute("aria-pressed", String(arm === "B"));
    void redeploy();
  };
  armA.addEventListener("click", () => setArm("A"));
  armB.addEventListener("click", () => setArm("B"));
  mission.addEventListener("change", () => { missionId = mission.value as MissionId; void redeploy(); });
  presetEl.addEventListener("change", () => { preset = presetEl.value; void redeploy(); });
  document.getElementById("redeploy")!.addEventListener("click", () => void redeploy());
  void redeploy();
}

bind();
(window as any).AB_PREVIEW = { redeploy, get arm() { return arm; }, store };
