import {readFileSync} from "node:fs";
import {stepCampaign} from "../../tactical-ops-src/combat/campaignAuthority";
import {stepRecover} from "../../tactical-ops-src/combat/recoverAuthority";
import {parseFrozenPower,checkPowerBattle} from "../../tactical-ops-src/combat/frozenPowerWorker";
import {planCoordinatedEnemy} from "../../tactical-ops-src/combat/squadCoordination";
import {coreGameplayProfile} from "../../tactical-ops-src/combat/coreGameplayPolicy";
import {parseTacticalPetArchetype} from "../../tactical-ops-src/data/tacticalPetArchetypes";

const raw=readFileSync(0);
if(raw.byteLength>512000)throw Error("core_input_too_large");
const {encounter,snapshot,command}=JSON.parse(raw.toString());
if(!encounter||(!snapshot&&command!=null))throw Error("invalid_core_encounter");
const profile=coreGameplayProfile(encounter.missionId,encounter.rulesContract?.missionRevision,encounter.fieldContext);
if(!profile)throw Error("invalid_core_encounter");
const petRole=parseTacticalPetArchetype(encounter.corePetArchetype);
if(encounter.corePetArchetype!==undefined && (!petRole || !encounter.squadIds.includes(`pet:${encounter.combatProfileV2?.pet?.id}`)))
  throw Error("invalid_core_pet");
let reply: unknown;
if(profile.family==="campaign"){
  if(encounter.powerProjection)throw Error("invalid_core_encounter");
  reply=stepCampaign(encounter,snapshot??undefined,command??undefined,planCoordinatedEnemy,profile.cadence,petRole);
}else{
  const power=encounter.powerProjection?parseFrozenPower(encounter.powerProjection,encounter.combatProfileV3):undefined;
  if (snapshot && power) {
    if(snapshot.projectionId!==power.projectionId)throw Error("power_snapshot_binding_mismatch");
    checkPowerBattle(snapshot.battle,power);
  }
  if (!power && encounter.powerBinding) throw Error("missing_core_power_projection");
  const step=stepRecover(encounter,snapshot??undefined,command??undefined,power,{planner:planCoordinatedEnemy,
    family:"verified-field",houndsCadence:profile.cadence,petRole});
  if(step && power)checkPowerBattle(step.battle,power);
  reply=step&&power?{...step,projectionId:power.projectionId}:step;
}
process.stdout.write(JSON.stringify(reply));
