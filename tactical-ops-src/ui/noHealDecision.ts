import type {BattleState, SkillDef} from "../combat/types";
import type {FieldContext} from "../data/fieldOps";
import type {FieldOpsProgression} from "../host/foundationProgression";
import type {MissionDef} from "../data/operations";

/** Read only the accepted run and current field board, never predict or grant rewards.
 * Matching resolved SkillDef effects matters: Warden support has no heal, and
 * an Atlas mutation can add healing even to a support/attack-looking skill.
 */
export function noHealDecision(
  battle: BattleState, mission: MissionDef | null, field: FieldOpsProgression | undefined,
  context: FieldContext | null, runId: string | null, practice: boolean, nowMs = Date.now()
) {
  if (practice || battle.outcome !== "ongoing" || mission?.activity !== "FIELD_OP" ||
    mission.challenge?.type !== "NO_HEALING" ||
    !["field-relay-hold","field-relay-intercept"].includes(mission.missionId) ||
    !runId || field?.activeMissionRun?.runId !== runId || field.activeMissionRun.missionId !== mission.missionId ||
    !context || ![2,3].includes(context.reportVersion) || context.replayChallenge || context.masteryChallenge || context.veteranChallenge ||
    field.activeMissionRun.fieldContext?.cycleId !== context.cycleId ||
    field.activeMissionRun.fieldContext?.reportVersion !== context.reportVersion) return null;
  const board = field.board, record = field.records?.[mission.missionId];
  if (!board || !record || context.cycleId !== board.cycleId ||
    !board.activeMissionIds.includes(mission.missionId) ||
    !Number.isFinite(board.nextRotationAt) || board.nextRotationAt * 1000 <= nowMs ||
    record.lastChallengeCycle === board.cycleId ||
    typeof battle.healingActions !== "number" || !Number.isInteger(battle.healingActions) || battle.healingActions < 0) return null;
  const intact = battle.healingActions === 0;
  return {
    intact,
    kicker:intact ? "OPTIONAL · NO HEAL" : "OPTIONAL · HEAL USED",
    detail:intact ? "No-heal challenge open. Healing skills end it (even at full HP); your main mission can still succeed."
      : "A healing skill was used. Optional no-heal challenge lost; you can still win the mission.",
  };
}

export function breaksNoHealGoal(goal:ReturnType<typeof noHealDecision>, skill:SkillDef | undefined):boolean {
  return !!goal?.intact && !!skill?.effects.some(effect => effect.kind === "heal");
}
export const NO_HEAL_CONSEQUENCE = "Using this healing skill ends the optional no-heal challenge, even if no HP is restored. It does not fail the main mission.";
