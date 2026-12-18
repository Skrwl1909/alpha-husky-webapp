import type { BattleEvent, Cell } from "../../combat/types";

export type BeatKind = "frost" | "steel" | "precision" | "claw" | "machine" | "kinetic" | "mend" | "guard" | "slow" | "pressure" | "bleed";
export type ConfirmedBeat = {kind: BeatKind; grade: "normal" | "decisive"; from?: Cell};
const direct: Readonly<Record<string, BeatKind>> = {
  alpha_strike:"frost", alpha_rend:"steel", cnc_thrust:"precision", cnc_lunge:"precision",
  cnc_pressure:"precision", cnc_interrupt:"precision", pet_bite:"claw", pet_hamstring:"claw"
};
const positive = (amount: unknown) => typeof amount === "number" && Number.isFinite(amount) && amount > 0;

/** Pure adapter on an already-accepted presentation event. No predictions, no
 * gameplay mutation, no guessed criticals or misses, no inferred recipients. */
export function confirmedBeat(event: BattleEvent, context: {
  hasHowl?:boolean; contact?:string; hostile?:boolean; bleed?:boolean; from?:Cell; defeat?:boolean;
}): ConfirmedBeat | undefined {
  if(context.hasHowl || !event.unitId) return;
  if(event.type==="damage" && positive(event.amount)) {
    const kind=context.bleed ? "bleed" : context.hostile ? "machine" : context.contact && Object.hasOwn(direct,context.contact) ? direct[context.contact] : "kinetic";
    return {kind,grade:context.defeat?"decisive":"normal",...(context.from?{from:context.from}:{})};
  }
  if(event.type==="heal" && positive(event.amount)) return {kind:"mend",grade:"normal"};
  if(event.type!=="status") return;
  switch(event.text?.trim().toUpperCase()) {
    case "GUARD":case "DEF UP":case "PACK LINK · GUARD":return {kind:"guard",grade:"normal"};
    case "BLEED":return {kind:"bleed",grade:"normal"};
    case "SPD DOWN":return {kind:"slow",grade:"normal"};
    case "ATK DOWN":case "DEF DOWN":return {kind:"pressure",grade:"normal"};
  }
}
