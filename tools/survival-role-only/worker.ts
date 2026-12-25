/** Isolated future-run worker, selected only by the authenticated frozen binding. */
import {parseFrozenPower,checkPowerBattle} from "../../tactical-ops-src/combat/frozenPowerWorker";
import {validateGrowthSnapshot} from "../../tactical-ops-src/data/playerGrowth";
import {parseTacticalPetArchetype} from "../../tactical-ops-src/data/tacticalPetArchetypes";
import {stepRecover} from "../../tactical-ops-src/combat/recoverAuthority";
async function main(){
let raw="";process.stdin.setEncoding("utf8");
for await(const chunk of process.stdin){raw+=chunk;if(raw.length>512000)throw Error("power_input_too_large");}
const {encounter,snapshot,command}=JSON.parse(raw);
const ctx=encounter?.fieldContext;
const growth=encounter?.playerGrowth ? validateGrowthSnapshot(encounter.playerGrowth) : null;
const variants=(growth?.heroes ?? []).flatMap(h=>[h.packLink,h.bloodScent,h.lungeDoctrine]).filter(Boolean);
// Standard Survival role pilot only. Historical mutation snapshots retain
// their existing certified worker, rather than changing their authority.
const unreviewedVariant=variants.length>0;
if(unreviewedVariant||encounter?.missionId!=="field-squad-survival"||encounter.rulesContract?.missionRevision!==2||ctx?.reportVersion!==3||ctx.directiveTier!=="standard"||ctx.approach!=="standard"||ctx.masteryChallenge||ctx.veteranChallenge||ctx.replayChallenge||!encounter.powerProjection||(!snapshot&&command!=null))throw Error("invalid_survival_mastery_encounter");
const petRole=parseTacticalPetArchetype(encounter.corePetArchetype);
if(!petRole || !encounter.squadIds.includes(`pet:${encounter.combatProfileV2?.pet?.id}`))throw Error("invalid_survival_mastery_pet");
const p=parseFrozenPower(encounter.powerProjection,encounter.combatProfileV3);
if(snapshot){if(snapshot.projectionId!==p.projectionId)throw Error("power_snapshot_binding_mismatch");checkPowerBattle(snapshot.battle,p);}
const step=stepRecover(encounter,snapshot??undefined,command??undefined,p,{family:"verified-field",petRole});
if(step){checkPowerBattle(step.battle,p);Object.assign(step,{projectionId:p.projectionId});}
process.stdout.write(JSON.stringify(step));
}
void main().catch(e=>{console.error(e.message);process.exitCode=1;});
