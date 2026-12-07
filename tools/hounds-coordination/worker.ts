/** Internal candidate, built on the existing Campaign and operation workers.
 * The request cannot select an AI policy. This file is not a browser entry. */
import { readFileSync } from "node:fs";
import { stepCampaign } from "../../tactical-ops-src/combat/campaignAuthority";
import { stepRecover } from "../../tactical-ops-src/combat/recoverAuthority";
import { parseFrozenPower, checkPowerBattle } from "../../tactical-ops-src/combat/frozenPowerWorker";
import { planCoordinatedEnemy } from "../../tactical-ops-src/combat/squadCoordination";
declare const HOUNDS_CANDIDATE: boolean;
const raw = readFileSync(0);
if (raw.byteLength > 512_000) throw Error("worker_input_too_large");
const {encounter, snapshot, command} = JSON.parse(raw.toString());
if (!encounter || (!snapshot&&command!=null)) throw Error("invalid_encounter_step");
const policy = HOUNDS_CANDIDATE ? planCoordinatedEnemy : undefined;
if (encounter.missionId === "field-squad-survival" || encounter.missionId === "field-relay-intercept") {
  const p = encounter.powerProjection ? parseFrozenPower(encounter.powerProjection, encounter.combatProfileV3) : undefined;
  if (p && snapshot) {
    if (snapshot.projectionId !== p.projectionId) throw Error("power_snapshot_binding_mismatch");
    checkPowerBattle(snapshot.battle,p);
  }
  const reply = stepRecover(encounter,snapshot??undefined,command??undefined,p,{planner:policy,family:"verified-field"});
  if (reply && p) {
    checkPowerBattle(reply.battle,p);
    process.stdout.write(JSON.stringify({...reply,projectionId:p.projectionId}));
  } else process.stdout.write(JSON.stringify(reply));
} else {
  process.stdout.write(JSON.stringify(stepCampaign(encounter,snapshot??undefined,command??undefined,policy)));
}
