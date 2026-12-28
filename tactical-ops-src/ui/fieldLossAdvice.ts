import type { BattleState, CombatUnit, SkillDef } from "../combat/types";
import type { FieldResult } from "../data/fieldOps";
import { getSkill } from "../data/skills";
import { canonicalGrowthSkillId, resolveGrowthSkill } from "../data/playerGrowth";

export interface FieldLossAdvice {
  evidence: string;
  action: string;
  kit: readonly string[];
}

/** Read-only, terminal snapshot from the currently accepted server run, not a
 * reconstructed local battle or a persisted reward/history claim. */
export interface ConfirmedLossSnapshot {
  runId: string;
  missionId: string;
  battle: BattleState;
}

function skillsFromAcceptedUnit(unit: CombatUnit): SkillDef[] {
  return unit.skillIds.flatMap(id => {
    try { return [resolveGrowthSkill(getSkill(id), unit.growth)]; }
    catch { return []; } // A legacy/unknown variant is not an ability recommendation.
  });
}
const oneEnemy = (s: SkillDef) => s.targetType === "ENEMY_SINGLE" &&
  Number.isSafeInteger(s.minRange) && Number.isSafeInteger(s.maxRange) && s.minRange >= 0 && s.maxRange >= s.minRange;
const ordinaryEffect = (e: SkillDef["effects"][number]) =>
  !e.condition && !e.requiresStatus && e.maxHpRatio == null && (e.on === "hits" || e.on === "primary" || e.on == null);
function abilityRange(s: SkillDef) {
  return s.minRange === s.maxRange ? String(s.maxRange) : `${s.minRange}–${s.maxRange}`;
}
function abilityLabel(unit: CombatUnit, s: SkillDef): string {
  const actor = unit.defId === "alpha" ? "ALPHA" : unit.name;
  const rank = unit.growth?.ranks?.[canonicalGrowthSkillId(s.id)];
  return `${actor} · ${s.name}${rank === 1 || rank === 2 ? ` R${rank}` : ""}`;
}

export function interceptLossAdvice(receipt: FieldResult | null, signed: ConfirmedLossSnapshot | null): FieldLossAdvice | null {
  if (!receipt || !signed || receipt.runId !== signed.runId || receipt.missionId !== signed.missionId ||
      receipt.missionId !== "field-relay-intercept" || receipt.victory || receipt.legacyReport ||
      receipt.failureReason !== "TARGET_ESCAPED") return null;
  const b = signed.battle, objective = b.objective, result = b.results;
  if (b.outcome !== "defeat" || b.failureReason !== receipt.failureReason || objective?.type !== "INTERCEPT" ||
      !result || result.victory || result.objectiveComplete === true) return null;
  const courier = b.units.find(u => u.id === objective.targetId && u.team === "enemy");
  const allies = b.units.filter(u => u.team === "ally");
  if (!courier || courier.defeated || courier.c !== objective.exit.c || courier.r !== objective.exit.r ||
      !Number.isSafeInteger(courier.hp) || !Number.isSafeInteger(courier.maxHp) ||
      courier.hp <= 0 || courier.hp > courier.maxHp || !allies.length ||
      allies.length !== result.squadDeployed || allies.filter(u => !u.defeated && u.hp > 0).length !== result.squadStanding)
    return null;
  const kit: string[] = [];
  // These were in the accepted deployed kit. They are examples for a fresh
  // attempt, not assertions about ignored actions, ready cooldowns, blame, or current inventory.
  const profiles = allies.map(unit => ({ unit, skills: skillsFromAcceptedUnit(unit).filter(oneEnemy) }));
  const slows = profiles.flatMap(({unit, skills}) => skills.filter(s => s.effects.some(e =>
    ordinaryEffect(e) && e.kind === "status" && e.status === "SPD_DOWN" && (e.value ?? 0) > 0 && (e.duration ?? 0) > 0
  )).map(s=>({unit,s})));
  // A companion slow, if actually deployed, is meaningful alongside a real
  // attack. Don't advertise a Pet or CNC variant this run did not have.
  const slow = slows.find(({unit}) => unit.defId.startsWith("pet:")) || slows[0];
  if (slow) kit.push(`${abilityLabel(slow.unit, slow.s)} slows initiative · range ${abilityRange(slow.s)}`);
  const hero = profiles.find(({unit}) => unit.defId === "alpha");
  const attack = hero?.skills.find(s => s.slot === "A1" && s.effects.some(e =>
    ordinaryEffect(e) && e.kind === "damage" && ((e.multiplier ?? 0) > 0 || (e.base ?? 0) > 0)));
  if (hero && attack) kit.push(`${abilityLabel(hero.unit, attack)} · attack range ${abilityRange(attack)}`);
  return {
    evidence: `At escape: courier ${courier.hp}/${courier.maxHp} HP · ${result.squadStanding}/${result.squadDeployed} squad standing.`,
    action: "On another Intercept, move into attack or control range sooner, or block its exit. Patrol kills are optional." +
      (result.squadStanding === result.squadDeployed ? " This loss does not establish an equipment deficit." : ""),
    kit,
  };
}
