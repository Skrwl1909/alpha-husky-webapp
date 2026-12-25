/** Isolated future-run worker, selected only by the authenticated frozen binding. */
import {parseFrozenPower,checkPowerBattle} from "../../tactical-ops-src/combat/frozenPowerWorker";
import {validateGrowthSnapshot} from "../../tactical-ops-src/data/playerGrowth";
import {parseTacticalPetArchetype} from "../../tactical-ops-src/data/tacticalPetArchetypes";
import {stepRecover} from "../../tactical-ops-src/combat/recoverAuthority";
import {planRelayHoldEnemy} from "../../tactical-ops-src/combat/relayHoldDepthPolicy";
async function main(){
let raw="";process.stdin.setEncoding("utf8");
for await(const chunk of process.stdin){raw+=chunk;if(raw.length>512000)throw Error("power_input_too_large");}
const {encounter,snapshot,command}=JSON.parse(raw);
const ctx=encounter?.fieldContext;
const growth=encounter?.playerGrowth ? validateGrowthSnapshot(encounter.playerGrowth) : null;
const variants=(growth?.heroes ?? []).flatMap(h=>[h.packLink,h.bloodScent,h.lungeDoctrine]).filter(Boolean);
// Single historical mutations are already certified and execute through the
// identical existing resolver. Combinations remain on the prior worker.
const unreviewedVariant=variants.length>1;
if(unreviewedVariant||encounter?.missionId!=="field-relay-hold"||encounter.rulesContract?.missionRevision!==1||ctx?.reportVersion!==3||ctx.directiveTier!=="standard"||ctx.approach!=="standard"||ctx.masteryChallenge||ctx.veteranChallenge||ctx.replayChallenge||!encounter.powerProjection||(!snapshot&&command!=null))throw Error("invalid_relay_hold_depth_encounter");
const petRole=parseTacticalPetArchetype(encounter.corePetArchetype);
if(encounter.corePetArchetype!==undefined && (!petRole || !encounter.squadIds.includes(`pet:${encounter.combatProfileV2?.pet?.id}`)))throw Error("invalid_relay_hold_pet");
const p=parseFrozenPower(encounter.powerProjection,encounter.combatProfileV3);
if(snapshot){if(snapshot.projectionId!==p.projectionId)throw Error("power_snapshot_binding_mismatch");checkPowerBattle(snapshot.battle,p);}
const step=stepRecover(encounter,snapshot??undefined,command??undefined,p,{planner:planRelayHoldEnemy,houndsCadence:"objective",family:"verified-field",petRole});
if(step){checkPowerBattle(step.battle,p);Object.assign(step,{projectionId:p.projectionId});}
process.stdout.write(JSON.stringify(step));
}
void main().catch(e=>{console.error(e.message);process.exitCode=1;});
