import type {BattleEvent, BattleState} from "../../combat/types";

/** Read-only ingress. The host calls this only for an exact new accepted
 * server revision. Never resolve, request, await, mutate or replay a command. */
export interface CombatV3Receipt {
  runId:string; revision:number; frameIndex:number; before:BattleState;
  after:BattleState; events:readonly BattleEvent[]; skillId:string|null;
  kind:"skill"|"move"|"skip"|"turn_start"|"recover"|"ai";
}
type Sink=(frame:CombatV3Receipt)=>void;
let sink:{runId:string;receive:Sink}|null=null;
export function subscribeCombatV3(runId:string,receive:Sink) {
  const current={runId,receive};sink=current;
  return ()=>{if(sink===current)sink=null;};
}
export function emitAcceptedCombatV3(frame:CombatV3Receipt) {
  if(sink?.runId!==frame.runId)return;
  // Presentation failure never interrupts the existing command pipeline.
  try {sink.receive(frame);} catch { /* presentation-only */ }
}
export function acceptFreshCombatV3Receipt(frame:CombatV3Receipt,last:Pick<CombatV3Receipt,"revision"|"frameIndex">|null,runId:string) {
  return frame.runId===runId && Number.isSafeInteger(frame.revision) && frame.revision>=0 &&
    Number.isSafeInteger(frame.frameIndex) && frame.frameIndex>=0 &&
    (!last||frame.revision>last.revision||frame.revision===last.revision&&frame.frameIndex>last.frameIndex);
}
/** Defeat retention is strictly a confirmed before-alive/after-down delta.
 * Never materialize a unit or synthesize unsupported extension cues. */
export function confirmedEnemyDefeats(frame:CombatV3Receipt) {
  return frame.events.filter(e=>e.type==="defeat"&&e.unitId).flatMap(e=>{
    const before=frame.before.units.find(u=>u.id===e.unitId);
    const after=frame.after.units.find(u=>u.id===e.unitId);
    return before?.team==="enemy"&&!before.defeated&&before.hp>0&&
      after?.team==="enemy"&&after.defeated&&after.hp===0?[after.id]:[];
  });
}
