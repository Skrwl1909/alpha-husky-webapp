/** Isolated future-run worker, selected only by the authenticated frozen binding. */
import {parseFrozenPower,checkPowerBattle} from "../../tactical-ops-src/combat/frozenPowerWorker";
import {validateGrowthSnapshot} from "../../tactical-ops-src/data/playerGrowth";
import {parseTacticalPetArchetype} from "../../tactical-ops-src/data/tacticalPetArchetypes";
import {stepRecover} from "../../tactical-ops-src/combat/recoverAuthority";
import {planRoutePressureEnemy} from "../../tactical-ops-src/combat/routePressurePolicy";
import {FIELD_OP_IDS} from "../../tactical-ops-src/data/operations";
async function main(){
let raw="";process.stdin.setEncoding("utf8");
for await(const chunk of process.stdin){raw+=chunk;if(raw.length>512000)throw Error("power_input_too_large");}
const {encounter,snapshot,command}=JSON.parse(raw);
const ctx=encounter?.fieldContext;
 if(!["field-relay-recovery","field-relay-intercept"].includes(encounter?.missionId))throw Error("invalid_route_pressure_scope");
const growth=encounter?.playerGrowth ? validateGrowthSnapshot(encounter.playerGrowth) : null;
const variants=(growth?.heroes ?? []).flatMap(h=>[h.packLink,h.bloodScent,h.lungeDoctrine]).filter(Boolean);
// Single historical mutations are already certified and execute through the
// identical existing resolver. Combinations remain on the prior worker.
const unreviewedVariant=variants.length>1;
if(unreviewedVariant||!FIELD_OP_IDS.includes(encounter?.missionId)||![1,2].includes(encounter.rulesContract?.missionRevision)||ctx?.reportVersion!==3||!["standard","advanced"].includes(ctx.directiveTier)||ctx.approach!=="standard"||ctx.masteryChallenge||ctx.veteranChallenge||ctx.replayChallenge||ctx.firstUpgradeSupplyOutsideRotation||!encounter.powerProjection||(!snapshot&&command!=null))throw Error("invalid_relay_hold_depth_encounter");
const petRole=parseTacticalPetArchetype(encounter.corePetArchetype);
if(encounter.corePetArchetype!==undefined && (!petRole || !encounter.squadIds.includes(`pet:${encounter.combatProfileV2?.pet?.id}`)))throw Error("invalid_relay_hold_pet");
const p=parseFrozenPower(encounter.powerProjection,encounter.combatProfileV3);
if(snapshot){if(snapshot.projectionId!==p.projectionId)throw Error("power_snapshot_binding_mismatch");checkPowerBattle(snapshot.battle,p);}
const step=stepRecover(encounter,snapshot??undefined,command??undefined,p,{planner:planRoutePressureEnemy,houndsCadence:"route-pressure",family:"verified-field",petRole});
if(step){checkPowerBattle(step.battle,p);Object.assign(step,{projectionId:p.projectionId});}
process.stdout.write(JSON.stringify(step));
}
void main().catch(e=>{console.error(e.message);process.exitCode=1;});
