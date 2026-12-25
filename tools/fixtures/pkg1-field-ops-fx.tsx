/** Isolated Package 1 QA fixture. Real BattleScreen + engine. No server writes. */
import React from "react";
import { createRoot } from "react-dom/client";
import { BattleScreen } from "../../tactical-ops-src/ui/Battle";
import { TACTICAL_CSS } from "../../tactical-ops-src/styles";
import { useBattleStore as store } from "../../tactical-ops-src/store/battleStore";
import * as engine from "../../tactical-ops-src/combat/battle";
import * as scheduler from "../../tactical-ops-src/combat/intentScheduler";
import { selectAcceptedBattleRules, GRID_COLS, GRID_ROWS } from "../../tactical-ops-src/combat/types";
import { selectAcceptedIntentRules, TACTICAL_VNEXT_RULESET } from "../../tactical-ops-src/combat/intentContract";
import { previewQueue } from "../../tactical-ops-src/combat/initiative";
import { availableSkills } from "../../tactical-ops-src/combat/skills";
import { spriteEvents } from "../../tactical-ops-src/ui/combatFxAtlas";
import { confirmedSkillMoment } from "../../tactical-ops-src/ui/combatIdentity";
import { FIELD_OP_IDS, getMissionDef, missionBattleRules, missionSpawnsForSquad } from "../../tactical-ops-src/data/operations";
import { resolveTacticalLayout } from "../../tactical-ops-src/layout";
import { setMuted } from "../../tactical-ops-src/audio";
import { installTacticalFxV2Api } from "../../tactical-ops-src/ui/combatFxV2/flag";

const style = document.createElement("style");
style.textContent = TACTICAL_CSS;
document.head.append(style);
setMuted(true);
installTacticalFxV2Api();

let cycle = scheduler.emptyThreatCycle();
let seq = 400;

function seed(missionId = "field-relay-hold") {
  const mission = getMissionDef(missionId);
  if (!mission || mission.activity !== "FIELD_OP") throw new Error("Unknown Field Op " + missionId);
  const contract = { rulesetVersion: TACTICAL_VNEXT_RULESET };
  selectAcceptedBattleRules(contract);
  selectAcceptedIntentRules(contract);
  const squad = ["alpha", "ally-02", "ally-03"];
  const spawns = missionSpawnsForSquad(mission, squad);
  if (!spawns) throw new Error("Could not spawn " + missionId);
  const rules = missionBattleRules(mission);
  const started = engine.startBattle(null, spawns, rules.objective, rules.reinforcement, null, rules.directive);
  const ally = started.state.units.find((u) => u.team === "ally" && !u.defeated);
  const battle = ally && started.state.units.find((u) => u.id === started.state.activeId)?.team !== "ally"
    ? { ...started.state, activeId: ally.id, mode: "selected" as const }
    : started.state;
  cycle = scheduler.emptyThreatCycle();
  store.setState({
    screen: "battle",
    battle,
    activeRulesetVersion: TACTICAL_VNEXT_RULESET,
    busy: false,
    threats: [],
    combatFx: [],
    combatMoment: null,
    consequences: [],
    floats: [],
    displayHp: {},
    impactId: null,
    enemyScene: null,
    banner: null,
    ticker: null,
    queue: previewQueue(battle, 7),
    selectedMissionId: missionId,
    attackingId: null,
    impactKey: 0,
  });
  return battle;
}

function announce() {
  let battle = store.getState().battle;
  const ally = battle.units.find((u) => u.team === "ally" && !u.defeated);
  const enemies = battle.units.filter((u) => u.team === "enemy" && !u.defeated);
  if (!ally || !enemies.length) throw new Error("Need living ally and enemy to announce");
  const occupied = new Set(battle.units.filter((u) => !u.defeated).map((u) => u.c + "," + u.r));
  const dest = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]]
    .map(([dc, dr]) => ({ c: ally.c + dc, r: ally.r + dr }))
    .find((cell) => cell.c >= 0 && cell.r >= 0 && cell.c < GRID_COLS && cell.r < GRID_ROWS && !occupied.has(cell.c + "," + cell.r));
  battle = {
    ...battle,
    units: battle.units.map((u) => {
      if (u.id === enemies[0].id && dest) return { ...u, c: dest.c, r: dest.r, hasMoved: true, cooldowns: { ...u.cooldowns, "hound-fortify": 2, "leader-fortify": 2 } };
      if (u.team === "enemy") return { ...u, hasMoved: true, cooldowns: { ...u.cooldowns, "hound-fortify": 2, "leader-fortify": 2 } };
      return u;
    }),
    unitTurn: Math.max(1, battle.unitTurn),
  };
  store.setState({ battle, queue: previewQueue(battle, 7) });
  for (const enemy of battle.units.filter((u) => u.team === "enemy" && !u.defeated)) {
    cycle = scheduler.queueEnemyThreat(cycle, { ...battle, activeId: enemy.id, unitTurn: Math.max(0, battle.unitTurn - 1) });
    if (cycle.pending.length) break;
  }
  if (!cycle.pending.length) throw new Error("Scheduler announced no threat for " + store.getState().selectedMissionId);
  cycle = scheduler.markAlliedReaction(cycle, battle);
  store.setState({ battle, threats: cycle.pending.map((t) => t.plan), queue: previewQueue(battle, 7) });
  return cycle;
}

function confirmedCast(actorId?: string, skillId?: string, targetId?: string) {
  const before = store.getState().battle;
  const actor = before.units.find((u) => u.id === (actorId || before.activeId) && u.team === "ally")
    || before.units.find((u) => u.team === "ally" && !u.defeated)!;
  const skills = availableSkills({ ...before, activeId: actor.id }, actor);
  const skill = skills.find((s) => s.id === skillId) || skills.find((s) => s.ready && s.targets.length) || skills.find((s) => s.ready);
  if (!skill) throw new Error("No ready skill for " + actor.id);
  const target = targetId || skill.targets[0];
  const aimed = { ...before, activeId: actor.id, mode: "selected" as const, units: before.units.map((u) => u.id === actor.id ? { ...u, hasActed: false } : u) };
  const result = engine.trySkill(aimed, skill.id, target);
  if (!result.ok) throw new Error("Illegal fixture cast " + skill.id + " " + (result.reason || ""));
  store.setState({
    battle: result.state,
    busy: true,
    attackingId: actor.id,
    lastActionSkillId: skill.id,
    combatFx: spriteEvents(actor, skill.id, result.events, seq++, false),
    combatMoment: confirmedSkillMoment(actor, skill.id, result.events, seq++, false),
    floats: result.events.filter((e) => ["heal", "damage", "status"].includes(e.type) && e.unitId).map((e) => ({
      id: seq++, unitId: e.unitId!, text: e.text || "", kind: e.kind || (e.type === "damage" ? "dmg" : e.type),
    })),
    impactId: result.events.find((e) => e.type === "damage" && e.unitId)?.unitId ?? target ?? null,
    impactKey: seq,
    queue: previewQueue(result.state, 7),
  });
  return { skill: skill.id, target, events: result.events };
}

(window as any).fixture = {
  store, seed, announce, confirmedCast, engine, scheduler, FIELD_OP_IDS,
  skills: () => {
    const b = store.getState().battle;
    return availableSkills(b, b.units.find((u) => u.id === b.activeId)!);
  },
  grid: () => ({ cols: GRID_COLS, rows: GRID_ROWS }),
};

const params = new URLSearchParams(location.search);
if (params.get("fx") === "1") (window as any).__AH_TACTICAL_FX_V2_API__.enable();
seed(params.get("mission") || "field-relay-hold");
if (params.has("threat")) announce();
createRoot(document.getElementById("mount")!).render(<BattleScreen />);

function geometry() {
  const root = document.getElementById("tacticalOpsRoot")!;
  const wrap = root.querySelector<HTMLElement>(".t-field-wrap");
  if (!wrap) return;
  const layout = resolveTacticalLayout(innerWidth, innerHeight);
  root.dataset.layout = layout;
  const height = (sel: string) => Math.round(root.querySelector(sel)!.getBoundingClientRect().height);
  const available = layout === "wide" ? Math.max(160, innerHeight) : Math.max(160, innerHeight - height(".t-top") - height(".t-dock"));
  root.style.setProperty("--tops-field-h", available + "px");
  Object.assign(wrap.style, {
    display: "block", width: "100%", minWidth: "0", overflow: "hidden",
    position: layout === "wide" ? "absolute" : "relative",
    inset: layout === "wide" ? "0" : "auto",
    height: layout === "wide" ? "100%" : available + "px",
    minHeight: layout === "wide" ? "100%" : available + "px",
    maxHeight: layout === "wide" ? "none" : available + "px",
  });
}
new MutationObserver(() => requestAnimationFrame(geometry)).observe(document.getElementById("mount")!, { childList: true, subtree: true });
new ResizeObserver(geometry).observe(document.getElementById("tacticalOpsRoot")!);
(window as any).fixture.geometry = geometry;
