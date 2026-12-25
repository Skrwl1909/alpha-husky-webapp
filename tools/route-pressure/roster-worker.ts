/** New accepted Field Ops only. Prior worker pins remain immutable. */
import {parseFrozenPower,checkPowerBattle} from "../../tactical-ops-src/combat/frozenPowerWorker";
import {validateGrowthSnapshot} from "../../tactical-ops-src/data/playerGrowth";
import {parseTacticalPetArchetype} from "../../tactical-ops-src/data/tacticalPetArchetypes";
import {parseFramework,PET_FRAMEWORK_OPTIONS} from "../../tactical-ops-src/data/fieldMastery";
import {parsePackMastery} from "../../tactical-ops-src/data/packMastery";
import {stepRecover} from "../../tactical-ops-src/combat/recoverAuthority";
import {planRoutePressureEnemy} from "../../tactical-ops-src/combat/routePressurePolicy";
import {OBJECTIVE_FAMILIES} from "../../tactical-ops-src/data/veteran";
async function main(){
 let raw="";process.stdin.setEncoding("utf8");
 for await(const chunk of process.stdin){raw+=chunk;if(raw.length>512000)throw Error("power_input_too_large");}
 const {encounter,snapshot,command}=JSON.parse(raw);
 const ctx=encounter?.fieldContext;
 if(!["field-relay-recovery","field-relay-intercept"].includes(encounter?.missionId))throw Error("invalid_route_pressure_scope");
 const mastery=parsePackMastery(encounter?.packMastery);
 const growth=encounter?.playerGrowth?validateGrowthSnapshot(encounter.playerGrowth):null;
 const variants=(growth?.heroes??[]).flatMap(h=>[h.packLink,h.bloodScent,h.lungeDoctrine]).filter(Boolean);
 const policy=encounter?.evergreenPolicy;
 const commander=parseFramework(encounter?.commanderFramework);
 if(encounter?.commanderFramework!==undefined&&(!commander||![null,"directed-signal-v1"].includes(commander.selected)))throw Error("invalid_commander_framework");
 if(!encounter||!Object.hasOwn(OBJECTIVE_FAMILIES,encounter.missionId)||ctx?.reportVersion!==3||ctx.progressionVersion!==2||ctx.commanderCertified!==true||!["standard","advanced"].includes(ctx.directiveTier)||ctx.masteryChallenge||ctx.veteranChallenge||ctx.replayChallenge||ctx.firstUpgradeSupplyOutsideRotation||ctx.approach!=="standard"||!encounter.powerProjection||(!snapshot&&command!=null)||variants.length>1||!["base","hold","survival"].includes(policy)||(!commander&&!Object.entries(mastery).some(([id,x])=>encounter.squadIds.includes(id)&&x.stage===4&&x.fieldMastery)))throw Error("invalid_evergreen_encounter");
 if(policy==="hold"&&(encounter.missionId!=="field-relay-hold"||ctx.directiveTier!=="standard"||ctx.approach!=="standard"))throw Error("invalid_evergreen_hold");
 if(policy==="survival"&&(encounter.missionId!=="field-squad-survival"||ctx.directiveTier!=="standard"||ctx.approach!=="standard"||encounter.rulesContract?.missionRevision!==2||variants.length))throw Error("invalid_evergreen_survival");
 const petRole=parseTacticalPetArchetype(encounter.corePetArchetype);
 if(encounter.corePetArchetype!==undefined&&(!petRole||policy==="base"||!encounter.squadIds.includes(`pet:${encounter.combatProfileV2?.pet?.id}`)))throw Error("invalid_evergreen_pet");
 if(policy==="survival"&&!petRole)throw Error("invalid_evergreen_pet");
 if(encounter?.petFrameworkRole!==undefined){
  const role=parseTacticalPetArchetype(encounter.petFrameworkRole),id=`pet:${encounter.combatProfileV2?.pet?.id}`,fm=mastery[id]?.fieldMastery,r=role?fm?.petFramework?.[role]:undefined;
  if(!role||!encounter.squadIds.includes(id)||fm?.missionIds.length!==6||!r||Object.keys(fm.petFramework||{}).length!==1||r.selected!==null&&(r.selected!==PET_FRAMEWORK_OPTIONS[role]||petRole!==role||policy==="base"))throw Error("invalid_pet_framework");
 }
 const p=parseFrozenPower(encounter.powerProjection,encounter.combatProfileV3);
 if(snapshot){if(snapshot.projectionId!==p.projectionId)throw Error("power_snapshot_binding_mismatch");checkPowerBattle(snapshot.battle,p);}
 const step=stepRecover(encounter,snapshot??undefined,command??undefined,p,{planner:planRoutePressureEnemy,houndsCadence:"route-pressure",family:"verified-field",petRole});
 if(step){checkPowerBattle(step.battle,p);Object.assign(step,{projectionId:p.projectionId});}
 process.stdout.write(JSON.stringify(step));
}
void main().catch(e=>{console.error(e.message);process.exitCode=1;});
