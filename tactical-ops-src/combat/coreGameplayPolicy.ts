import type { HoundsCadence } from "./houndsCadence";

/** Scope of the first review candidate. These are policy inputs to the shared engine,
 * not new per-mission rules. Existing unvalidated routes keep the current worker. */
export function coreGameplayProfile(missionId: string, missionRevision: number, field?: {
  reportVersion?: number; directiveTier?: string; directiveSet?: string;
}): { family: "campaign" | "field"; cadence: HoundsCadence } | null {
  if (missionId === "dead-relay-hold" && missionRevision === 2 && !field)
    return { family: "campaign", cadence: "screen" };
  if (!field || field.reportVersion !== 3 || field.directiveTier !== "advanced") return null;
  if (missionId === "field-squad-survival" && missionRevision === 2 && field.directiveSet === "attrition")
    return { family: "field", cadence: "pursuit" };
  if (missionId === "field-relay-intercept" && missionRevision === 2)
    return { family: "field", cadence: "screen" };
  return null;
}
