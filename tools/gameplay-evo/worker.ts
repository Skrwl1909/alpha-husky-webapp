/** Isolated future-run worker for coreGameplayVersion 5. Prior worker pins stay immutable. */
import {parseFrozenPower,checkPowerBattle} from "../../tactical-ops-src/combat/frozenPowerWorker";
import {parseTacticalPetArchetype} from "../../tactical-ops-src/data/tacticalPetArchetypes";
import {stepRecover} from "../../tactical-ops-src/combat/recoverAuthority";
import {planGameplayEvoEnemy, gameplayEvoCadence, gameplayEvoApplies} from "../../tactical-ops-src/combat/gameplayEvoPolicy";
import {FIELD_OP_IDS} from "../../tactical-ops-src/data/operations";

async function main(){
  let raw="";process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin){raw+=chunk;if(raw.length>512000)throw Error("power_input_too_large");}
  const {encounter,snapshot,command}=JSON.parse(raw);
  const ctx=encounter?.fieldContext;
  if(!encounter||!FIELD_OP_IDS.includes(encounter.missionId)||!gameplayEvoApplies(encounter.missionId)||
     ![1,2].includes(encounter.rulesContract?.missionRevision)||ctx?.reportVersion!==3||
     !["standard","advanced"].includes(ctx.directiveTier)||ctx.masteryChallenge||ctx.veteranChallenge||ctx.replayChallenge||
     !encounter.powerProjection||(!snapshot&&command!=null)) throw Error("invalid_gameplay_evo_encounter");
  if(encounter.missionId==="field-relay-intercept" && encounter.rulesContract.missionRevision!==2) throw Error("invalid_gameplay_evo_encounter");
  const petRole=parseTacticalPetArchetype(encounter.corePetArchetype);
  if(encounter.corePetArchetype!==undefined && (!petRole || !encounter.squadIds.includes(`pet:${encounter.combatProfileV2?.pet?.id}`)))
    throw Error("invalid_gameplay_evo_pet");
  const p=parseFrozenPower(encounter.powerProjection,encounter.combatProfileV3);
  if(snapshot){if(snapshot.projectionId!==p.projectionId)throw Error("power_snapshot_binding_mismatch");checkPowerBattle(snapshot.battle,p);}
  const step=stepRecover(encounter,snapshot??undefined,command??undefined,p,{
    planner:planGameplayEvoEnemy,
    houndsCadence:gameplayEvoCadence(encounter.missionId),
    family:"verified-field",
    petRole,
  });
  if(step){checkPowerBattle(step.battle,p);Object.assign(step,{projectionId:p.projectionId});}
  process.stdout.write(JSON.stringify(step));
}
void main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1;});
