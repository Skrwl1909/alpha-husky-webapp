Warning: truncated output (original token count: 45803)
Total output lines: 2323

/** Pin source provenance and protect every production source/contract during integration. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync as readLocalFile,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const base='040831f33c34c1a1b02b282215097b0f8f4c0e1d';
const heads=['02908d0c2e9d65c16efc406cff3fae3f6316cade','de5a506d1142b2c61eb8fd8e6b112d0eedfa9a0c'];
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:8*1024*1024});
const changed=head=>git('diff','--name-only',base,head).trim().split('\n');

/* tools/verify_living_pet_arena_replant_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_living_pet_arena_replant_provenance.mjs').trim()) {
 const expected='fac2b443fafbcc5205db2bab75686a71aa739790';
 assert.equal(git('rev-parse','HEAD:tools/verify_living_pet_arena_replant_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_living_pet_arena_replant_provenance.mjs','tools/verify_living_pet_arena_replant_provenance.mjs').trim(),expected);
 const {verifyLivingPetArenaReplant}=await import('./verify_living_pet_arena_replant_provenance.mjs');
 verifyLivingPetArenaReplant(expected);process.exit(0);
}
/* tools/verify_living_pet_arena_recoil_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_living_pet_arena_recoil_provenance.mjs').trim()) {
 const expected='d54ca3eaf9e051dffad19b762014d28ffd84c111';
 assert.equal(git('rev-parse','HEAD:tools/verify_living_pet_arena_recoil_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_living_pet_arena_recoil_provenance.mjs','tools/verify_living_pet_arena_recoil_provenance.mjs').trim(),expected);
 const {verifyLivingPetArenaRecoil}=await import('./verify_living_pet_arena_recoil_provenance.mjs');
 verifyLivingPetArenaRecoil(expected);process.exit(0);
}
/* tools/verify_living_pet_arena_travel_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_living_pet_arena_travel_provenance.mjs').trim()) {
 const expected='ab06264c0a2f75a12f2d2a5c962e7d59332ea185';
 assert.equal(git('rev-parse','HEAD:tools/verify_living_pet_arena_travel_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_living_pet_arena_travel_provenance.mjs','tools/verify_living_pet_arena_travel_provenance.mjs').trim(),expected);
 const {verifyLivingPetArenaTravel}=await import('./verify_living_pet_arena_travel_provenance.mjs');
 verifyLivingPetArenaTravel(expected);process.exit(0);
}
/* tools/verify_living_pet_arena_defeat_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_living_pet_arena_defeat_provenance.mjs').trim()) {
 const expected='821a2d7306c3cbbd025eac9ea54ce67e8e032b83';
 assert.equal(git('rev-parse','HEAD:tools/verify_living_pet_arena_defeat_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_living_pet_arena_defeat_provenance.mjs','tools/verify_living_pet_arena_defeat_provenance.mjs').trim(),expected);
 const {verifyLivingPetArenaDefeat}=await import('./verify_living_pet_arena_defeat_provenance.mjs');
 verifyLivingPetArenaDefeat(expected);process.exit(0);
}
/* tools/verify_living_pet_arena_snap_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_living_pet_arena_snap_provenance.mjs').trim()) {
 const expected='835389b773e6fcbbfea8a98690dc4f5fbe35eb5b';
 assert.equal(git('rev-parse','HEAD:tools/verify_living_pet_arena_snap_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_living_pet_arena_snap_provenance.mjs','tools/verify_living_pet_arena_snap_provenance.mjs').trim(),expected);
 const {verifyLivingPetArenaSnap}=await import('./verify_living_pet_arena_snap_provenance.mjs');
 verifyLivingPetArenaSnap(expected);process.exit(0);
}
/* tools/verify_living_pet_arena_art_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_living_pet_arena_art_provenance.mjs').trim()) {
 const expected='5fd703081bbcb93a1adbde22026c895da9c3122c';
 assert.equal(git('rev-parse','HEAD:tools/verify_living_pet_arena_art_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_living_pet_arena_art_provenance.mjs','tools/verify_living_pet_arena_art_provenance.mjs').trim(),expected);
 const {verifyLivingPetArenaArt}=await import('./verify_living_pet_arena_art_provenance.mjs');
 verifyLivingPetArenaArt(expected);process.exit(0);
}
/* tools/verify_living_pet_arena_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_living_pet_arena_provenance.mjs').trim()) {
 const expected='433a6a06c46d0beffa984a46e917422dc1505953';
 assert.equal(git('rev-parse','HEAD:tools/verify_living_pet_arena_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_living_pet_arena_provenance.mjs','tools/verify_living_pet_arena_provenance.mjs').trim(),expected);
 const {verifyLivingPetArena}=await import('./verify_living_pet_arena_provenance.mjs');
 verifyLivingPetArena(expected);process.exit(0);
}
/* tools/verify_pack_signal_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_pack_signal_provenance.mjs').trim()) {
 const expected='35945aed0ba98c29e04d3f1deaeed2fc3629d9dc';
 assert.equal(git('rev-parse','HEAD:tools/verify_pack_signal_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_pack_signal_provenance.mjs','tools/verify_pack_signal_provenance.mjs').trim(),expected);
 const {verifyPackSignal}=await import('./verify_pack_signal_provenance.mjs');
 verifyPackSignal(expected);process.exit(0);
}
/* tools/verify_pet_arena_competitive_flow_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_pet_arena_competitive_flow_provenance.mjs').trim()) {
 const expected='52dd2035675bf03bfb0248c28f9edc0cc3a0edb4';
 assert.equal(git('rev-parse','HEAD:tools/verify_pet_arena_competitive_flow_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_pet_arena_competitive_flow_provenance.mjs','tools/verify_pet_arena_competitive_flow_provenance.mjs').trim(),expected);
 const {verifyPetArenaCompetitiveFlow}=await import('./verify_pet_arena_competitive_flow_provenance.mjs');
 verifyPetArenaCompetitiveFlow(expected);process.exit(0);
}
/* tools/verify_tactical_arena_ranking_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_tactical_arena_ranking_provenance.mjs').trim()) {
 const expected='5ff688e46dc040221f57d4e01bec7ed04f3cbd50';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_arena_ranking_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_tactical_arena_ranking_provenance.mjs','tools/verify_tactical_arena_ranking_provenance.mjs').trim(),expected);
 const {verifyTacticalArenaRanking}=await import('./verify_tactical_arena_ranking_provenance.mjs');
 verifyTacticalArenaRanking(expected);process.exit(0);
}
/* tools/verify_tactical_arena_competition_phase_b_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_tactical_arena_competition_phase_b_provenance.mjs').trim()) {
 const expected='c48196ad3b6952e691f0830642fc88b08c23eb97';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_arena_competition_phase_b_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_tactical_arena_competition_phase_b_provenance.mjs','tools/verify_tactical_arena_competition_phase_b_provenance.mjs').trim(),expected);
 const {verifyTacticalArenaCompetitionPhaseB}=await import('./verify_tactical_arena_competition_phase_b_provenance.mjs');
 verifyTacticalArenaCompetitionPhaseB(expected);process.exit(0);
}
/* tools/verify_tactical_arena_battlefield_clarity_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_tactical_arena_battlefield_clarity_provenance.mjs').trim()) {
 const expected='0a55dc2afa571e3ed97224f868d5712de7a1d653';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_arena_battlefield_clarity_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_tactical_arena_battlefield_clarity_provenance.mjs','tools/verify_tactical_arena_battlefield_clarity_provenance.mjs').trim(),expected);
 const {verifyArenaBattlefieldClarity}=await import('./verify_tactical_arena_battlefield_clarity_provenance.mjs');
 verifyArenaBattlefieldClarity(expected);process.exit(0);
}
/* tools/verify_tactical_arena_mobile_art_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_tactical_arena_mobile_art_provenance.mjs').trim()) {
 const expected='dbe6fd62e034ee4d98f180571acf8f74dec478ec';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_arena_mobile_art_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_tactical_arena_mobile_art_provenance.mjs','tools/verify_tactical_arena_mobile_art_provenance.mjs').trim(),expected);
 const {verifyArenaMobileArt}=await import('./verify_tactical_arena_mobile_art_provenance.mjs');
 verifyArenaMobileArt(expected);process.exit(0);
}
/* tools/verify_tactical_arena_mobile_closure_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_tactical_arena_mobile_closure_provenance.mjs').trim()) {
 const expected='b917d6341139a3a89d877dbfe650597d08ee34fa';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_arena_mobile_closure_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_tactical_arena_mobile_closure_provenance.mjs','tools/verify_tactical_arena_mobile_closure_provenance.mjs').trim(),expected);
 const {verifyArenaMobileClosure}=await import('./verify_tactical_arena_mobile_closure_provenance.mjs');
 verifyArenaMobileClosure(expected);process.exit(0);
}
/* tools/verify_tactical_arena_premium_combat_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_tactical_arena_premium_combat_provenance.mjs').trim()) {
 const expected='0f6164596f64fea22c8dbacec44ce373e087444e';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_arena_premium_combat_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_tactical_arena_premium_combat_provenance.mjs','tools/verify_tactical_arena_premium_combat_provenance.mjs').trim(),expected);
 const {verifyTacticalArenaPremiumCombat}=await import('./verify_tactical_arena_premium_combat_provenance.mjs');
 verifyTacticalArenaPremiumCombat(expected);process.exit(0);
}
/* tools/verify_world_map_v_three_immersive_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_world_map_v_three_immersive_provenance.mjs').trim()) {
 const expected='0bbc53bc7570943515e5f6f35418d3872f290409';
 assert.equal(git('rev-parse','HEAD:tools/verify_world_map_v_three_immersive_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_world_map_v_three_immersive_provenance.mjs','tools/verify_world_map_v_three_immersive_provenance.mjs').trim(),expected);
 const {verifyWorldMapVThreeImmersive}=await import('./verify_world_map_v_three_immersive_provenance.mjs');
 verifyWorldMapVThreeImmersive(expected);process.exit(0);
}
/* tools/verify_tactical_arena_preview_recovery_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_tactical_arena_preview_recovery_provenance.mjs').trim()) {
 const expected='7a9a2b2614732c2b8ee608d257ae66b98d8d9d2a';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_arena_preview_recovery_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_tactical_arena_preview_recovery_provenance.mjs','tools/verify_tactical_arena_preview_recovery_provenance.mjs').trim(),expected);
 const {verifyTacticalArenaPreviewRecovery}=await import('./verify_tactical_arena_preview_recovery_provenance.mjs');
 verifyTacticalArenaPreviewRecovery(expected);process.exit(0);
}
/* tools/verify_world_map_v_three_native_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_world_map_v_three_native_provenance.mjs').trim()) {
 const expected='314b5ce7a31561977e36ab68d3cb95d4ff7b3c1a';
 assert.equal(git('rev-parse','HEAD:tools/verify_world_map_v_three_native_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_world_map_v_three_native_provenance.mjs','tools/verify_world_map_v_three_native_provenance.mjs').trim(),expected);
 const {verifyWorldMapVThreeNative}=await import('./verify_world_map_v_three_native_provenance.mjs');
 verifyWorldMapVThreeNative(expected);process.exit(0);
}
/* tools/verify_tactical_arena_early_access_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_tactical_arena_early_access_provenance.mjs').trim()) {
 const expected='2de646c3c1556384b12852dc2ba8cf8989f5943a';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_arena_early_access_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_tactical_arena_early_access_provenance.mjs','tools/verify_tactical_arena_early_access_provenance.mjs').trim(),expected);
 const {verifyTacticalArenaEarlyAccess}=await import('./verify_tactical_arena_early_access_provenance.mjs');
 verifyTacticalArenaEarlyAccess(expected);process.exit(0);
}
/* tools/verify_companion_duel_stage_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_companion_duel_stage_provenance.mjs').trim()) {
 const expected='ed596ef418b17b9755f391375c13bad9e0cb860f';
 assert.equal(git('rev-parse','HEAD:tools/verify_companion_duel_stage_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_companion_duel_stage_provenance.mjs','tools/verify_companion_duel_stage_provenance.mjs').trim(),expected);
 const {verifyCompanionDuelStage}=await import('./verify_companion_duel_stage_provenance.mjs');
 verifyCompanionDuelStage(expected);process.exit(0);
}
/* tools/verify_tactical_companion_synergy_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_tactical_companion_synergy_provenance.mjs').trim()) {
 const expected='8caafd588765768ecbe7d9163a93da0d32b89324';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_companion_synergy_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_tactical_companion_synergy_provenance.mjs','tools/verify_tactical_companion_synergy_provenance.mjs').trim(),expected);
 const {verifyTacticalCompanionSynergy}=await import('./verify_tactical_companion_synergy_provenance.mjs');
 verifyTacticalCompanionSynergy(expected);process.exit(0);
}
/* tools/verify_companion_evolution_receipt_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_companion_evolution_receipt_provenance.mjs').trim()) {
 const expected='f08bf26691e6f662b97c4382175eb68909e1ca87';
 assert.equal(git('rev-parse','HEAD:tools/verify_companion_evolution_receipt_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_companion_evolution_receipt_provenance.mjs','tools/verify_companion_evolution_receipt_provenance.mjs').trim(),expected);
 const {verifyCompanionEvolutionReceipt}=await import('./verify_companion_evolution_receipt_provenance.mjs');
 verifyCompanionEvolutionReceipt(expected);process.exit(0);
}
/* tools/verify_tactical_build_diversity_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_tactical_build_diversity_provenance.mjs').trim()) {
 const expected='61beadb9dda35d35ddbe4a8d1ee1627385b40538';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_build_diversity_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_tactical_build_diversity_provenance.mjs','tools/verify_tactical_build_diversity_provenance.mjs').trim(),expected);
 const {verifyTacticalBuildDiversity}=await import('./verify_tactical_build_diversity_provenance.mjs');
 verifyTacticalBuildDiversity(expected);process.exit(0);
}
/* tools/verify_companion_duel_clarity_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_companion_duel_clarity_provenance.mjs').trim()) {
 const expected='474ee392629ed252592bac2a80fc0fe1e0bdede2';
 assert.equal(git('rev-parse','HEAD:tools/verify_companion_duel_clarity_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_companion_duel_clarity_provenance.mjs','tools/verify_companion_duel_clarity_provenance.mjs').trim(),expected);
 const {verifyCompanionDuelClarity}=await import('./verify_companion_duel_clarity_provenance.mjs');
 verifyCompanionDuelClarity(expected);process.exit(0);
}
/* tools/verify_pack_build_loop_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_pack_build_loop_provenance.mjs').trim()) {
 const expected='448054aca89ab4318620a4455473704284e09195';
 assert.equal(git('rev-parse','HEAD:tools/verify_pack_build_loop_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_pack_build_loop_provenance.mjs','tools/verify_pack_build_loop_provenance.mjs').trim(),expected);
 const {verifyPackBuildLoop}=await import('./verify_pack_build_loop_provenance.mjs');
 verifyPackBuildLoop(expected);process.exit(0);
}
/* tools/verify_hub_navigation_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_hub_navigation_provenance.mjs').trim()) {
 const expected='3d00ad7d367041b969ac922a1145dee1d1a6f024';
 assert.equal(git('rev-parse','HEAD:tools/verify_hub_navigation_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_hub_navigation_provenance.mjs','tools/verify_hub_navigation_provenance.mjs').trim(),expected);
 const {verifyHubNavigation}=await import('./verify_hub_navigation_provenance.mjs');
 verifyHubNavigation(expected);process.exit(0);
}
/* tools/verify_pet_presentation_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_pet_presentation_provenance.mjs').trim()) {
 const expected='7f2b0fb063774a134c748f8665ab0f4a92054404';
 assert.equal(git('rev-parse','HEAD:tools/verify_pet_presentation_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_pet_presentation_provenance.mjs','tools/verify_pet_presentation_provenance.mjs').trim(),expected);
 const {verifyPetPresentation}=await import('./verify_pet_presentation_provenance.mjs');
 verifyPetPresentation(expected);process.exit(0);
}
/* tools/verify_player_journey_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_player_journey_provenance.mjs').trim()) {
 const expected='a8e52e49947545fe38d2a2e372446bbaae073bed';
 assert.equal(git('rev-parse','HEAD:tools/verify_player_journey_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_player_journey_provenance.mjs','tools/verify_player_journey_provenance.mjs').trim(),expected);
 const {verifyPlayerJourney}=await import('./verify_player_journey_provenance.mjs');
 verifyPlayerJourney(expected);process.exit(0);
}
/* tools/verify_pet_progression_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_pet_progression_provenance.mjs').trim()) {
 const expected='6de399bb5d783ea6533ccbf31251303675949eb5';
 assert.equal(git('rev-parse','HEAD:tools/verify_pet_progression_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_pet_progression_provenance.mjs','tools/verify_pet_progression_provenance.mjs').trim(),expected);
 const {verifyPetProgression}=await import('./verify_pet_progression_provenance.mjs');
 verifyPetProgression(expected);process.exit(0);
}
/* tools/verify_reward_experience_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_reward_experience_provenance.mjs').trim()) {
 const expected='64dff51bd7045c116d5e70661ad8c9e7c15cebe3';
 assert.equal(git('rev-parse','HEAD:tools/verify_reward_experience_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_reward_experience_provenance.mjs','tools/verify_reward_experience_provenance.mjs').trim(),expected);
 const {verifyRewardExperience}=await import('./verify_reward_experience_provenance.mjs');
 verifyRewardExperience(expected);process.exit(0);
}
/* tools/verify_inventory_mobile_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_inventory_mobile_provenance.mjs').trim()) {
 const expected='0a4ca6796d99147c7a0493cbfa24280f58095727';
 assert.equal(git('rev-parse','HEAD:tools/verify_inventory_mobile_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_inventory_mobile_provenance.mjs','tools/verify_inventory_mobile_provenance.mjs').trim(),expected);
 const {verifyInventoryMobile}=await import('./verify_inventory_mobile_provenance.mjs');
 verifyInventoryMobile(expected);process.exit(0);
}
/* tools/verify_frost_ember_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_frost_ember_provenance.mjs').trim()) {
 const expected='9d0f0570795a20e83cc39e65482cc00b0408bbe8';
 assert.equal(git('rev-parse','HEAD:tools/verify_frost_ember_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_frost_ember_provenance.mjs','tools/verify_frost_ember_provenance.mjs').trim(),expected);
 const {verifyFrostEmber}=await import('./verify_frost_ember_provenance.mjs');
 verifyFrostEmber(expected);process.exit(0);
}
/* tools/verify_player_armory_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_player_armory_provenance.mjs').trim()) {
 const expected='4d7fb407886b2407c947ebaade93c35ee82aea13';
 assert.equal(git('rev-parse','HEAD:tools/verify_player_armory_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_player_armory_provenance.mjs','tools/verify_player_armory_provenance.mjs').trim(),expected);
 const {verifyArmory}=await import('./verify_player_armory_provenance.mjs');
 verifyArmory(expected);process.exit(0);
}
/* tools/verify_living_network_hub_v3_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_living_network_hub_v3_provenance.mjs').trim()) {
 const expected='6d80d14dcc2afbd804fcbb23a48463886f8db8e2';
 assert.equal(git('rev-parse','HEAD:tools/verify_living_network_hub_v3_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_living_network_hub_v3_provenance.mjs','tools/verify_living_network_hub_v3_provenance.mjs').trim(),expected);
 const {verifyHub}=await import('./verify_living_network_hub_v3_provenance.mjs');
 verifyHub(expected);process.exit(0);
}
/* tools/verify_pet_arena_pack_v1_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_pet_arena_pack_v1_provenance.mjs').trim()) {
 const expected='224222225c41fe9c0bc00e41bfe7878a65447569';
 assert.equal(git('rev-parse','HEAD:tools/verify_pet_arena_pack_v1_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_pet_arena_pack_v1_provenance.mjs','tools/verify_pet_arena_pack_v1_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_pet_arena_pack_v1_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_core_gameplay_v1_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_core_gameplay_v1_provenance.mjs').trim()) {
 const expected='cf08db6f1861c24b54fe7f9e8ca14653e0783026';
 assert.equal(git('rev-parse','HEAD:tools/verify_core_gameplay_v1_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_core_gameplay_v1_provenance.mjs','tools/verify_core_gameplay_v1_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_core_gameplay_v1_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_hounds_activation_v1_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_hounds_activation_v1_provenance.mjs').trim()) {
 const expected='a723d23d42e7d42577b0865af5d0e02ee2552d1d';
 assert.equal(git('rev-parse','HEAD:tools/verify_hounds_activation_v1_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_hounds_activation_v1_provenance.mjs','tools/verify_hounds_activation_v1_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_hounds_activation_v1_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_dead_air_combat_presentation_v1_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_dead_air_combat_presentation_v1_provenance.mjs').trim()) {
 const expected='4af0c84212de7cd364dfab8c2047e419f43d032e';
 assert.equal(git('rev-parse','HEAD:tools/verify_dead_air_combat_presentation_v1_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_dead_air_combat_presentation_v1_provenance.mjs','tools/verify_dead_air_combat_presentation_v1_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_dead_air_combat_presentation_v1_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_tactical_default_scale_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_tactical_default_scale_provenance.mjs').trim()) {
 const expected='631117d755e0a4bd7c31654e4ecf336455b5134e';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_default_scale_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_tactical_default_scale_provenance.mjs','tools/verify_tactical_default_scale_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_tactical_default_scale_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_unified_combat_units_rc2_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_unified_combat_units_rc2_provenance.mjs').trim()) {
 const expected='555e7fd096b7617abf1b53273b504f954c800295';
 assert.equal(git('rev-parse','HEAD:tools/verify_unified_combat_units_rc2_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_unified_combat_units_rc2_provenance.mjs','tools/verify_unified_combat_units_rc2_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_unified_combat_units_rc2_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_integrated_production_rc1_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_integrated_production_rc1_provenance.mjs').trim()) {
 const expected='1ef4b6778cbd42de490fa54b104b95e141a9c527';
 assert.equal(git('rev-parse','HEAD:tools/verify_integrated_production_rc1_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_integrated_production_rc1_provenance.mjs','tools/verify_integrated_production_rc1_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_integrated_production_rc1_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_tactical_premium_experience_v3_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_tactical_premium_experience_v3_provenance.mjs').trim()) {
 const expected='ea141fff18a95a114c359376926619b3f229100b';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_premium_experience_v3_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_tactical_premium_experience_v3_provenance.mjs','tools/verify_tactical_premium_experience_v3_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_tactical_premium_experience_v3_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_campaign_replay_p2_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_campaign_replay_p2_provenance.mjs').trim()) {
 const expected='155bb241a38ffeba39fba5a8fccaab7f7c181f88';
 assert.equal(git('rev-parse','HEAD:tools/verify_campaign_replay_p2_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_campaign_replay_p2_provenance.mjs','tools/verify_campaign_replay_p2_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_campaign_replay_p2_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_campaign_ladder_p1_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_campaign_ladder_p1_provenance.mjs').trim()) {
 const expected='22f946532e161cf690a883ded59d653801cfe639';
 assert.equal(git('rev-parse','HEAD:tools/verify_campaign_ladder_p1_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_campaign_ladder_p1_provenance.mjs','tools/verify_campaign_ladder_p1_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_campaign_ladder_p1_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_campaign_origin_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_campaign_origin_provenance.mjs').trim()) {
 const expected='ebaec1e5ac3aafb47fa0dff5d5e1b00d96b8886d';
 assert.equal(git('rev-parse','HEAD:tools/verify_campaign_origin_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_campaign_origin_provenance.mjs','tools/verify_campaign_origin_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_campaign_origin_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_campaign_cinematic_v2_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_campaign_cinematic_v2_provenance.mjs').trim()) {
 const expected='7785dfb237d7a48428fc60c958e4a5cfdaed9afd';
 assert.equal(git('rev-parse','HEAD:tools/verify_campaign_cinematic_v2_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_campaign_cinematic_v2_provenance.mjs','tools/verify_campaign_cinematic_v2_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_campaign_cinematic_v2_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_tactical_archive_layout_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_tactical_archive_layout_provenance.mjs').trim()) {
 const expected='88b07014f464e1508a63b13fb9468e9fe2dcea5f';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_archive_layout_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_tactical_archive_layout_provenance.mjs','tools/verify_tactical_archive_layout_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_tactical_archive_layout_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_tactical_contact_sync_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_tactical_contact_sync_provenance.mjs').trim()) {
 const expected='dc07778421f544a1856af7cbd2b9a2974d4de9f3';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_contact_sync_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_tactical_contact_sync_provenance.mjs','tools/verify_tactical_contact_sync_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_tactical_contact_sync_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_campaign_op03_c11_close_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_campaign_op03_c11_close_provenance.mjs').trim()) {
 const expected='ca8145d21fa960a023d0741a40ad36446650c5d9';
 assert.equal(git('rev-parse','HEAD:tools/verify_campaign_op03_c11_close_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_campaign_op03_c11_close_provenance.mjs','tools/verify_campaign_op03_c11_close_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_campaign_op03_c11_close_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_campaign_op03_c11_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_campaign_op03_c11_provenance.mjs').trim()) {
 const expected='7d708e30617999b1e343cb8e47b1a5226c701b6f';
 assert.equal(git('rev-parse','HEAD:tools/verify_campaign_op03_c11_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_campaign_op03_c11_provenance.mjs','tools/verify_campaign_op03_c11_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_campaign_op03_c11_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* tools/verify_cinematic_archive_provenance.mjs */
if (git('ls-tree','HEAD','tools/verify_cinematic_archive_provenance.mjs').trim()) {
 const expected='5f4d49757383f85b18f27fd23aa960be402c21b7';
 assert.equal(git('rev-parse','HEAD:tools/verify_cinematic_archive_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_cinematic_archive_provenance.mjs','tools/verify_cinematic_archive_provenance.mjs').trim(),expected);
 const {verifyCandidate}=await import('./verify_cinematic_archive_provenance.mjs');
 verifyCandidate(expected);process.exit(0);
}
/* CAMPAIGN_C1_NARRATIVE_START */
if (git('ls-tree','HEAD','tools/verify_campaign_c1_narrative_provenance.mjs').trim()) {
 const expected='f698c3780556fc4c5e57d0160faa13e33697eb84';
 assert.equal(git('rev-parse','HEAD:tools/verify_campaign_c1_narrative_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_campaign_c1_narrative_provenance.mjs','tools/verify_campaign_c1_narrative_provenance.mjs').trim(),expected);
 const {verifyCampaignC1Narrative}=await import('./verify_campaign_c1_narrative_provenance.mjs');
 verifyCampaignC1Narrative(expected);process.exit(0);
}
/* CAMPAIGN_C1_NARRATIVE_END */

/* CAMPAIGN_C1_VISUAL_START */
if (git('ls-tree','HEAD','tools/verify_campaign_c1_visual_provenance.mjs').trim()) {
 const expected='7cb31f9f4c13d15651b0fdda5807241be7f88992';
 assert.equal(git('rev-parse','HEAD:tools/verify_campaign_c1_visual_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_campaign_c1_visual_provenance.mjs','tools/verify_campaign_c1_visual_provenance.mjs').trim(),expected);
 const {verifyCampaignC1Visual}=await import('./verify_campaign_c1_visual_provenance.mjs');
 verifyCampaignC1Visual(expected);process.exit(0);
}
/* CAMPAIGN_C1_VISUAL_END */

/* CAMPAIGN_C1_QA_START */
if (git('ls-tree','HEAD','tools/verify_campaign_c1_qa_provenance.mjs').trim()) {
 const expected='924a7003604af699386962fe75415790e90bb1d7';
 assert.equal(git('rev-parse','HEAD:tools/verify_campaign_c1_qa_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_campaign_c1_qa_provenance.mjs','tools/verify_campaign_c1_qa_provenance.mjs').trim(),expected);
 const {verifyCampaignC1}=await import('./verify_campaign_c1_qa_provenance.mjs');
 verifyCampaignC1(expected);process.exit(0);
}
/* CAMPAIGN_C1_QA_END */


/* REWARD_EXPANSION_P3C2_START */
if (git('ls-tree','HEAD','tools/verify_reward_expansion_p3c2_provenance.mjs').trim()) {
 const expected='3fa63c6c896ea326e21a25a6e25249672786754d';
 assert.equal(git('rev-parse','HEAD:tools/verify_reward_expansion_p3c2_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_reward_expansion_p3c2_provenance.mjs','tools/verify_reward_expansion_p3c2_provenance.mjs').trim(),expected);
 const {verifyRewardExpansion}=await import('./verify_reward_expansion_p3c2_provenance.mjs');
 verifyRewardExpansion(expected);process.exit(0);
}
/* REWARD_EXPANSION_P3C2_END */


/* ORACLE_PRESTIGE_P3C1_START */
if (git('ls-tree','HEAD','tools/verify_oracle_prestige_p3c1_provenance.mjs').trim()) {
 const expected='ce48bb47a59ca60d754b4cb802b942336f440f8d';
 assert.equal(git('rev-parse','HEAD:tools/verify_oracle_prestige_p3c1_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_oracle_prestige_p3c1_provenance.mjs','tools/verify_oracle_prestige_p3c1_provenance.mjs').trim(),expected);
 const {verifyOraclePrestige}=await import('./verify_oracle_prestige_p3c1_provenance.mjs');
 verifyOraclePrestige(expected);process.exit(0);
}
/* ORACLE_PRESTIGE_P3C1_END */


/* REWARD_GUIDE_HUB_P3B1_START */
if (git('ls-tree','HEAD','tools/verify_reward_guide_hub_p3b1_provenance.mjs').trim()) {
 const expected='6d864a48fde4c6bda01d7c41ebdb2a2807b422d7';
 assert.equal(git('rev-parse','HEAD:tools/verify_reward_guide_hub_p3b1_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_reward_guide_hub_p3b1_provenance.mjs','tools/verify_reward_guide_hub_p3b1_provenance.mjs').trim(),expected);
 const {verifyRewardGuideHub}=await import('./verify_reward_guide_hub_p3b1_provenance.mjs');
 verifyRewardGuideHub(expected);process.exit(0);
}
/* REWARD_GUIDE_HUB_P3B1_END */


/* CAMPAIGN_AUTHORITY_P2C_START */
if (git('ls-tree','HEAD','tools/verify_campaign_authority_provenance.mjs').trim()) {
 const expected='3e80b8b4cd818bb7ed0107c7a2555cf304f36667';
 assert.equal(git('rev-parse','HEAD:tools/verify_campaign_authority_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','--path=tools/verify_campaign_authority_provenance.mjs','tools/verify_campaign_authority_provenance.mjs').trim(),expected);
 const {verifyCampaignAuthority}=await import('./verify_campaign_authority_provenance.mjs');
 verifyCampaignAuthority(expected);process.exit(0);
}
/* CAMPAIGN_AUTHORITY_P2C_END */


/* REWARD_GUIDE_P3B_START */
if (git('ls-tree','HEAD','tools/verify_reward_guide_p3b_provenance.mjs').trim()) {
 const expected='3f515b24f454405b322e8f7beac7eeb40758ffbf';
 assert.equal(git('rev-parse','HEAD:tools/verify_reward_guide_p3b_provenance.mjs').trim(),expected,'P3-B helper commit mismatch');
 assert.equal(git('hash-object','--path=tools/verify_reward_guide_p3b_provenance.mjs','tools/verify_reward_guide_p3b_provenance.mjs').trim(),expected,'P3-B helper working mismatch');
 const {verifyRewardGuideP3B}=await import('./verify_reward_guide_p3b_provenance.mjs');
 verifyRewardGuideP3B(expected);process.exit(0);
}
/* REWARD_GUIDE_P3B_END */


/* REWARD_CATALOG_P3A_START */
if (git('ls-tree','HEAD','tools/verify_reward_catalog_p3a_provenance.mjs').trim()) {
 const expected='a884384cf3260888e6dd640cc5e2b00376bd63e6';
 assert.equal(git('rev-parse','HEAD:tools/verify_reward_catalog_p3a_provenance.mjs').trim(),expected,'P3-A helper commit mismatch');
 assert.equal(git('hash-object','--path=tools/verify_reward_catalog_p3a_provenance.mjs','tools/verify_reward_catalog_p3a_provenance.mjs').trim(),expected,'P3-A helper working mismatch');
 const {verifyRewardCatalogP3A}=await import('./verify_reward_catalog_p3a_provenance.mjs');
 verifyRewardCatalogP3A(expected);process.exit(0);
}
/* REWARD_CATALOG_P3A_END */


/* ATLAS_VISUAL_POLISH_START */
if (git('ls-tree','HEAD','tools/verify_tactical_signal_atlas_visual_polish.mjs').trim()) {
 const expected='8d3780eea62817dbdcdc5bb788f1b881f6eec77d';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_signal_atlas_visual_polish.mjs').trim(),expected,'visual polish helper commit mismatch');
 assert.equal(git('hash-object','--path=tools/verify_tactical_signal_atlas_visual_polish.mjs','tools/verify_tactical_signal_atlas_visual_polish.mjs').trim(),expected,'visual polish helper working mismatch');
 const {verifyAtlasVisualPolish}=await import('./verify_tactical_signal_atlas_visual_polish.mjs');
 verifyAtlasVisualPolish(expected);process.exit(0);
}
/* ATLAS_VISUAL_POLISH_END */


/* ATLAS_SPECIALIZATION_START */
if (git('ls-tree','HEAD','tools/verify_atlas_specialization_provenance.mjs').trim()) {
 const expected='7cdc3c79db3ccd860e467f3fbb3fc3fc882cccea';
 assert.equal(git('rev-parse','HEAD:tools/verify_atlas_specialization_provenance.mjs').trim(),expected);
 assert.equal(git('hash-object','tools/verify_atlas_specialization_provenance.mjs').trim(),expected);
 const {verifyAtlasSpecialization}=await import('./verify_atlas_specialization_provenance.mjs');
 verifyAtlasSpecialization();process.exit(0);
}
/* ATLAS_SPECIALIZATION_END */


/** Tactical Honors frames: exact UI delta; Atlas V3 and prior provenance execute unchanged. */
if (git('ls-tree','HEAD','tools/verify_tactical_honor_frames_release.mjs').trim()) {
 const expected='6734aab6999c31fe780d54e618c838da5e08456e';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_honor_frames_release.mjs').trim(),expected,'Honor Frames helper commit mismatch');
 assert.equal(git('hash-object','--path=tools/verify_tactical_honor_frames_release.mjs','tools/verify_tactical_honor_frames_release.mjs').trim(),expected,'Honor Frames helper working mismatch');
 const {verifyHonorFramesRelease}=await import('./verify_tactical_honor_frames_release.mjs');
 verifyHonorFramesRelease(expected);
 process.exit(0);
}


/** Signal Atlas V3: exact presentation delta; Unit Motion V1 and historical provenance execute unchanged. */
if (git('ls-tree','HEAD','tools/verify_tactical_signal_atlas_v3_release.mjs').trim()) {
 const expected='c1412eddc27c1a1a202535f9ea82d215d7432ece';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_signal_atlas_v3_release.mjs').trim(),expected,'Atlas V3 helper commit mismatch');
 assert.equal(git('hash-object','--path=tools/verify_tactical_signal_atlas_v3_release.mjs','tools/verify_tactical_signal_atlas_v3_release.mjs').trim(),expected,'Atlas V3 helper working mismatch');
 const {verifyAtlasV3Release}=await import('./verify_tactical_signal_atlas_v3_release.mjs');
 verifyAtlasV3Release(expected);
 process.exit(0);
}


/** Unit Motion V1: exact reconciled presentation delta; PR335 provenance executes unchanged. */
if (git('ls-tree','HEAD','tools/verify_tactical_unit_motion_release.mjs').trim()) {
 const expected='9e3c4532db0a6afe9900de2cc0524800d7b7ac9d';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_unit_motion_release.mjs').trim(),expected,'unit motion helper commit mismatch');
 assert.equal(git('hash-object','--path=tools/verify_tactical_unit_motion_release.mjs','tools/verify_tactical_unit_motion_release.mjs').trim(),expected,'unit motion helper working mismatch');
 const {verifyUnitMotionRelease}=await import('./verify_tactical_unit_motion_release.mjs');
 verifyUnitMotionRelease(expected);
 process.exit(0);
}


/** PR335 exact mobile presentation/test closure; original provenance executes unchanged. */
if (git('ls-tree','HEAD','tools/verify_tactical_ci_closure_335.mjs').trim()) {
 const expected='939e5e2d1e736fee40ef659008a888f92aac4901';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_ci_closure_335.mjs').trim(),expected,'closure helper commit mismatch');
 assert.equal(git('hash-object','--path=tools/verify_tactical_ci_closure_335.mjs','tools/verify_tactical_ci_closure_335.mjs').trim(),expected,'closure helper working mismatch');
 const {verifyCiClosure335}=await import('./verify_tactical_ci_closure_335.mjs');
 verifyCiClosure335(expected);
 process.exit(0);
}


/** Production RC P0: exact main + protected FINAL, with unchanged historical verification. */
if (git('ls-tree','HEAD','tools/verify_tactical_production_reconciliation.mjs').trim()) {
 const expected='82d8f40824d5a1b98a64738aed77a8a466bbfb6d';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_production_reconciliation.mjs').trim(),expected,'reconciliation helper commit mismatch');
 assert.equal(git('hash-object','--path=tools/verify_tactical_production_reconciliation.mjs','tools/verify_tactical_production_reconciliation.mjs').trim(),expected,'reconciliation helper working mismatch');
 const {verifyProductionReconciliation}=await import('./verify_tactical_production_reconciliation.mjs');
 verifyProductionReconciliation(expected);
 process.exit(0);
}


/** Final owner-hold RC: exact reviewed tree extension; historical gates stay pinned. */
if (readLocalFile("tactical-ops-src/version.ts","utf8").includes('v3.6.107-final-release-closure')) {
 const expected='813d3bdfd89c6db2353dcbde3dd29e0a808f9544';
 assert.equal(git('rev-parse','HEAD:tools/verify_tactical_final_provenance.mjs').trim(),expected,'final helper commit mismatch');
 assert.equal(git('hash-object','--path=tools/verify_tactical_final_provenance.mjs','tools/verify_tactical_final_provenance.mjs').trim(),expected,'final helper working mismatch');
 const {verifyFinalProvenance}=await import('./verify_tactical_final_provenance.mjs');
 verifyFinalProvenance(expected);
 process.exit(0);
}


/** P3.2: exact descendant of the accepted release chain, with pinned generated artifacts. */
if (readLocalFile("tactical-ops-src/version.ts","utf8").includes("v3.6.104-consequence-frame-fit-p32")) {
 const verifier="tools/verify_tactical_p32_provenance.mjs";
 const expected="02e0bc1bbd5139eef0ed414984c9f6fad67a346a";
 assert.equal(git("rev-parse","HEAD:"+verifier).trim(),expected,"P3.2 provenance module commit mismatch");
 assert.equal(git("hash-object","--path="+verifier,verifier).trim(),expected,"P3.2 provenance module working copy mismatch");
 const {verifyP32Provenance}=await import("./verify_tactical_p32_provenance.mjs");
 verifyP32Provenance(expected);
 process.exit(0);
}

/** P3.1 scope gate: compare against merged P3; generated artifacts checked by canonical build parity. */
if (readLocalFile("tactical-ops-src/version.ts","utf8").includes("v3.6.103-premium-result-consistency-p31")) {
 const baseline="baae5912740d74cc8746744f44379bbe7e8bbc3f";
 const sources=["tactical-ops-src/ui/TacticalLootHonors.tsx","tactical-ops-src/ui/tacticalLootHonors.css","tactical-ops-src/ui/fieldOpResults.css","tactical-ops-src/version.ts","tools/verify_field_op_results_premium.mjs","tools/verify_tactical_loot_honors.mjs","tools/verify_tactical_premium_integration.mjs"];
 const generated=["js/tactical_ops.js","js/boot_loaders.js"];
 try { git("cat-file","-e",baseline+"^{commit}"); }
 catch { execFileSync("git",["fetch","--no-tags","--depth=1","origin",baseline],{stdio:"pipe"}); }
 const changed=git("diff","--name-only","--no-renames",baseline,"HEAD").trim().split("\n").filter(Boolean);
 for(const p of changed)assert([...sources,...generated].includes(p),"Unexpected P3.1 path: "+p);
 for(const p of sources)assert(changed.includes(p),"Missing P3.1 source: "+p);
 const art={
  "images/tactical_ops/presentation/operation-consequence-frame.webp":"512ff0a2a31a0cb6dc7276c37727bf8f47e79caf",
  "images/tactical_ops/presentation/reward_exp_plate.png":"5755164c00b8eb2903e76aa276842b33045f837a",
  "images/tactical_ops/presentation/reward_bones_plate.png":"8535b18b75d4a54aeb98450f2ddee8c3b48dd522"
 };
 for(const [p,sha] of Object.entries(art))assert.equal(git("rev-parse","HEAD:"+p).trim(),sha,"Unexpected asset change: "+p);
 console.log("PASS P3.1 presentation-only scope and approved art provenance; bundle parity checked separately");
 process.exit(0);
}

/**
 * P3: exact presentation-only release based on merged Battlefield Clarity P2.
 * Historical P1/P2 and earlier integrity checks remain unchanged.
 */
if (readLocalFile("tactical-ops-src/version.ts","utf8").includes("v3.6.102-operation-consequence-p3")) {
 const baseline="026eee33d51a296a2d2f876551ced092d7c01320";
 const approved=Object.freeze({
  "images/tactical_ops/presentation/operation-consequence-frame.webp": "512ff0a2a31a0cb6dc7276c37727bf8f47e79caf",
  "js/boot_loaders.js": "80b87563feda9dd12d4a6cdd3fb1dc394c189450",
  "js/tactical_ops.js": "cd0702789c93ffdbf3dd104233676910c99a58b2",
  "tactical-ops-src/ui/FieldOpResults.tsx": "586de5ebd9302b1973d3ea5ff987c993f6141aa1",
  "tactical-ops-src/ui/fieldOpResults.css": "acd0fb747918e56a2596c8ec362b75160eaa2323",
  "tactical-ops-src/version.ts": "8d4b537d8ef57f9bd804c599b180174c3d641dad",
  "tools/verify_field_op_results_premium.mjs": "6707ffc31b19ebc9685af693d2c230e8d6aaec88",
  "tools/verify_tactical_after_action_impact.mjs": "cb085f3cc186c9e9953ce5397750dab79182e471",
 });
 const own="tools/verify_tactical_premium_integration.mjs";
 try { git("cat-file","-e",baseline+"^{commit}"); }
 catch { execFileSync("git",["fetch","--no-tags","--depth=1","origin",baseline],{stdio:"pipe"}); }
 const paths=git("diff","--name-only","--no-renames",baseline,"HEAD").trim().split("\n").filter(Boolean);
 assert.equal(paths.length,Object.keys(approved).length+1,"Unexpected P3 changed file count");
 assert(paths.includes(own),"Missing P3 integrity check");
 for(const p of paths)assert(p===own||Object.hasOwn(approved,p),"Unreviewed P3 path: "+p);
 for(const [p,sha] of Object.entries(approved)){
  assert(paths.includes(p),"Missing P3 release file: "+p);
  assert.equal(git("rev-parse","HEAD:"+p).trim(),sha,"P3 release fingerprint mismatch: "+p);
 }
 console.log("PASS P3 exact artwork, source, test and bundle provenance from merged P2");
 process.exit(0);
}

/**
 * Tactical Threat & Battlefield Clarity P2: exact presentation-only release,
 * anchored to the merged Premium Game Feel P1. Historical approvals unchanged.
 */
if (readLocalFile("tactical-ops-src/version.ts","utf8").includes("v3.6.101-threat-clarity-p2")) {
 const baseline="ef551b991fb2a9f31f6592fc066168dbe2d3445f";
 const approved=Object.freeze({
  "js/tactical_ops.js": "17e739c51adf7895b7a5f5317c2c399f2345f086",
  "js/boot_loaders.js": "5d5fc0fef82bb9c3f854d86028cacadb2ae21697",
  "tactical-ops-src/ui/Battle.tsx": "5ba7f48c9c04578387c930e4ef1662c54bf675ca",
  "tactical-ops-src/ui/battlePresentation.ts": "c4db66cffeccfe454212cf59a3439be9eb39012a",
  "tactical-ops-src/ui/battlefieldClarityP2.css": "a70bb61a6ce5a4dd0983d42093e7b2a86f09fb5d",
  "tactical-ops-src/styles.ts": "ea140214002bbe4fb6776d9f582d5f12cffc267d",
  "tactical-ops-src/version.ts": "c015442313fc36aceefb776ecfc78ebc77b3be6a",
  "tools/verify_tactical_battlefield_p5_browser.mjs": "68a09404aff28aac62d1f8287ce7c1893acccbc5",
 });
 const own="tools/verify_tactical_premium_integration.mjs";
 try { git("cat-file","-e",baseline+"^{commit}"); }
 catch { execFileSync("git",["fetch","--no-tags","--depth=1","origin",baseline],{stdio:"pipe"}); }
 const paths=git("diff","--name-only","--no-renames",baseline,"HEAD").trim().split("\n").filter(Boolean);
 assert.equal(paths.length,Object.keys(approved).length+1,"Unexpected P2 changed file count");
 for(const p of paths) {
  assert(p===own || Object.hasOwn(approved,p),"Unreviewed P2 path: "+p);
  if(p!==own)assert.equal(git("rev-parse","HEAD:"+p).trim(),approved[p],"Unreviewed P2 blob: "+p);
 }
 for(const [p,sha] of Object.entries(approved)) {
  assert(paths.includes(p),"Missing P2 file: "+p);
  assert.equal(git("rev-parse","HEAD:"+p).trim(),sha,"P2 release fingerprint mismatch: "+p);
 }
 assert(paths.includes(own),"Missing P2 integrity check");
 console.log("PASS Tactical Battlefield Clarity P2 exact provenance from merged P1");
 process.exit(0);
}

/**
 * P1: exact approved presentation-only changes relative to merged Survival P0.
 * …20803 tokens truncated…s':'8d343ee9d05263587d0782258c1c7ea7e594a02c',
 'tactical-ops-src/ui/missionPurpose.ts':'1ba4253c1b410a1aa9800499284767432e950d5d',
 'tactical-ops-src/ui/returnPurpose.ts':'9bd52fb0610b869df6ec5741ec4fee5802e99006',
 'tactical-ops-src/ui/tacticalCampaignOrders.ts':'b6b048aca64e04f4d1f2cca802ee62d30a795437',
 'tactical-ops-src/version.ts':'4ebfa89fa01d23d46d60c770d94a640cdb783513',
 'tools/build_tactical_recover_engine_v1.mjs':'84de109532c99882b161c56de4e4cbfb1bec054f',
 'tools/tactical_recover_engine_v1.ts':'95741ee60d802f81c37a47b14a16e6c648023327',
 'tools/verify_tactical_recover_authority_client.mjs':'34855860e01aa12e171e881aef9b0beb02611f75',
});
// Gear V3.1: narrowly reviewed source blobs for this focused PR. No wildcard approval.
const approvedGearV31Blobs=Object.freeze({
  ".github/workflows/tactical-gear-v31.yml": "15571fc76bac72fb2771b14a93969ba11f5df3e5",
  ".github/workflows/tactical-purpose-return.yml": "4de15ba9ba3767475bca365c88e769a7d2f8d7f1",
  "tactical-ops-src/combat/battle.ts": "4a907b65beb6f4495a8cf93cb24e662269fd4cbf",
  "tactical-ops-src/combat/combatProfileV3.ts": "5cd344871e359c47ff36d8ef705a1da4e28e23f0",
  "tactical-ops-src/combat/gearImpactV31.ts": "70240860d651771971498e42d0d9188f79355cbe",
  "tactical-ops-src/combat/skills.ts": "f0d6792e7d585317aa1c15eae2029e9271f5a823",
  "tactical-ops-src/combat/types.ts": "bed007a67c533497127d8b87b8181a399ebff642",
  "tactical-ops-src/version.ts": "242266640d31bfac70afe8fcd036f7f7123082c0",
  "tools/verify_tactical_gear_v31.mjs": "c326575679f69a6a063ecc827de94cbd72bde16a"
});
for(const [p,sha] of Object.entries(approvedGearV31Blobs)){
 assert.equal(sourceBlob(readFileSync(p)), approvedCurrentBlobs[p] ?? approvedWarTableV2Blobs[p] ?? approvedIdentityV2Blobs[p] ??sha,'unreviewed Gear V3.1 source: '+p);
 assert.notEqual(sourceBlob(readFileSync(p,'utf8')+'\n/* unreviewed gear mutation */'),sha,'Gear V3.1 negative integrity guard: '+p);
}
// V2 authoring is pinned separately from all historical merge approvals.
const victoryV2Base='83139a060bf1db35719020d4ce5fc533e3e856a7';
const approvedVictoryV2Blobs=Object.freeze({
 'tactical-ops-src/ui/FieldOpResults.tsx':'bedcf3dc1adb30907e562d1c26cde66c5e5082cf',
 'tactical-ops-src/ui/fieldOpResults.css':'ca853364819c0b163762654d401f64ea1c3135d7',
 'tactical-ops-src/version.ts':'5b20d07e3d8dc5d7ed1727dcb2fbe1c9ad3675b9',
 'tools/verify_field_op_results_premium.mjs':'bf58113fb167cb82cb2f7e219bfed308dcee77e3',
});
const approvedVictoryArtKitV1Blobs=Object.freeze({
  "index.html": "f6a6680f08dfb3716c595cf4438b9ee9ef884bce",
  "css/tactical_victory_art_v1.css": "24a2d8b88cb7d3ccdf69566ffd0c8a9e3c31a116",
  "images/tactical_ops/presentation/victory_triumph_overlay.png": "854d671a4ef93a459b3cf79fd087c82db6792487",
  "images/tactical_ops/presentation/reward_exp_plate.png": "5755164c00b8eb2903e76aa276842b33045f837a",
  "images/tactical_ops/presentation/reward_bones_plate.png": "8535b18b75d4a54aeb98450f2ddee8c3b48dd522",
  "images/tactical_ops/presentation/forge_item_frame.png": "27f4a86b367ce12c276ccc57b5c22a6072ff97aa"
});
const victoryV2BaseBlobs=Object.freeze({
 'tactical-ops-src/ui/FieldOpResults.tsx':'9c8a76f1a4ab2476bea36fe71dd2ed12c1c895ac',
 'tactical-ops-src/ui/fieldOpResults.css':'bff06b494b0820b5ae325487ccd0cd222ec6d7f0',
 'tactical-ops-src/version.ts':'4ebfa89fa01d23d46d60c770d94a640cdb783513',
 'tools/verify_field_op_results_premium.mjs':'40457102f6a0fbf8172337f8dd83e4f05ce0ed54',
});
git('merge-base','--is-ancestor',victoryV2Base,'HEAD');
for(const [path,expected] of Object.entries(victoryV2BaseBlobs))
 assert.equal(git('rev-parse',`${victoryV2Base}:${path}`).trim(),expected,'unreviewed V2 base: '+path);
for(const [path,expected] of Object.entries(approvedVictoryV2Blobs)){
 assert.equal(sourceBlob(readFileSync(path)), approvedCurrentBlobs[path] ?? approvedWarTableV2Blobs[path] ?? approvedIdentityV2Blobs[path] ??approvedGearV31Blobs[path] ?? expected,'unreviewed Victory V2 source: '+path);
 assert.notEqual(sourceBlob(readFileSync(path,'utf8')+'\n/* unreviewed V2 mutation */'),expected,
  'Victory V2 negative guard: '+path);
}
for(const changedPath of git('diff','--name-only','--no-renames',victoryV2Base,lastHowlBase,'--',
 '.github/workflows','index.html','package.json','js','tactical-ops-src','images/tactical_ops','tools').trim().split('\n').filter(Boolean)){
 assert(Object.hasOwn(approvedScopedIntegrationBlobs,changedPath)||Object.hasOwn(approvedVictoryV2Blobs,changedPath)||Object.hasOwn(approvedVictoryArtKitV1Blobs,changedPath)||(Object.hasOwn(approvedGearV31Blobs,changedPath)||Object.hasOwn(approvedCurrentBlobs,changedPath))||((Object.hasOwn(approvedWarTableV2Blobs,changedPath)||Object.hasOwn(approvedWarTableAssetBlobs,changedPath))||Object.hasOwn(approvedIdentityV2Blobs,changedPath))||generated.has(changedPath)||
  changedPath==='tools/verify_tactical_premium_integration.mjs','unreviewed Victory V2 path: '+changedPath);
}
git('merge-base','--is-ancestor',recoverAuthorityBase,'HEAD');
for(const changedPath of git('diff','--name-only','--no-renames',recoverAuthorityBase,lastHowlBase,'--',
 '.github/workflows','index.html','package.json','js','tactical-ops-src','images/tactical_ops','tools').trim().split('\n').filter(Boolean)){
 assert(Object.hasOwn(approvedScopedIntegrationBlobs,changedPath)||Object.hasOwn(approvedRecoverAuthorityBlobs,changedPath)||Object.hasOwn(approvedVictoryV2Blobs,changedPath)||Object.hasOwn(approvedVictoryArtKitV1Blobs,changedPath)||(Object.hasOwn(approvedGearV31Blobs,changedPath)||Object.hasOwn(approvedCurrentBlobs,changedPath))||((Object.hasOwn(approvedWarTableV2Blobs,changedPath)||Object.hasOwn(approvedWarTableAssetBlobs,changedPath))||Object.hasOwn(approvedIdentityV2Blobs,changedPath))||generated.has(changedPath)||
  changedPath==='tools/verify_tactical_premium_integration.mjs',
  'unreviewed RECOVER Authority path: '+changedPath);
}
for(const [path,expected] of Object.entries(approvedRecoverAuthorityBlobs))
 assert.equal(sourceBlob(readFileSync(path)), approvedCurrentBlobs[path] ?? approvedWarTableV2Blobs[path] ?? approvedIdentityV2Blobs[path] ??approvedGearV31Blobs[path] ?? approvedVictoryV2Blobs[path] ?? expected,'unreviewed RECOVER Authority source: '+path);
git('merge-base','--is-ancestor',firstPlayableBridgeMerge,'HEAD');
for(const [path,expected] of Object.entries(approvedFirstPlayableBridgeBlobs)){
 assert.equal(git('rev-parse',`${firstPlayableBridgeMerge}:${path}`).trim(),expected,'unreviewed merged First Playable Bridge blob: '+path);
 assert.equal(sourceBlob(readFileSync(path)), approvedCurrentBlobs[path] ?? approvedWarTableV2Blobs[path] ?? approvedIdentityV2Blobs[path] ??expected,'unreviewed First Playable Bridge source: '+path);
}
for(const changedPath of git('diff','--name-only','--no-renames',rewardExperienceBase,lastHowlBase,'--',
 '.github/workflows','index.html','js','tactical-ops-src','tools').trim().split('\n').filter(Boolean)){
 assert(Object.hasOwn(approvedScopedIntegrationBlobs,changedPath)||Object.hasOwn(approvedRewardExperienceBlobs,changedPath)||Object.hasOwn(approvedRecoverAuthorityBlobs,changedPath)||Object.hasOwn(approvedVictoryV2Blobs,changedPath)||Object.hasOwn(approvedVictoryArtKitV1Blobs,changedPath)||(Object.hasOwn(approvedGearV31Blobs,changedPath)||Object.hasOwn(approvedCurrentBlobs,changedPath))||((Object.hasOwn(approvedWarTableV2Blobs,changedPath)||Object.hasOwn(approvedWarTableAssetBlobs,changedPath))||Object.hasOwn(approvedIdentityV2Blobs,changedPath))||generated.has(changedPath)||
  changedPath==='tools/verify_tactical_premium_integration.mjs',
  'unreviewed Reward Experience path: '+changedPath);
}
for(const [path,expected] of Object.entries(approvedRewardExperienceBlobs)){
 assert.equal(git('rev-parse',`${recoverAuthorityBase}:${path}`).trim(),expected,'unreviewed merged Reward Experience blob: '+path);
 const liveExpected=approvedCurrentBlobs[path] ?? approvedGearV31Blobs[path] ?? approvedVictoryArtKitV1Blobs[path] ?? approvedVictoryV2Blobs[path] ?? approvedRecoverAuthorityBlobs[path] ?? expected;
 assert.equal(sourceBlob(readFileSync(path)), approvedCurrentBlobs[path] ?? approvedWarTableV2Blobs[path] ?? approvedIdentityV2Blobs[path] ??liveExpected,'unreviewed Reward Experience source: '+path);
 // An unapproved edit must never match the exact reviewed Git blob.
 assert.notEqual(sourceBlob(readFileSync(path,'utf8')+'\n/* unreviewed provenance mutation */'),liveExpected,
  'Reward Experience negative integrity guard: '+path);
}
const nextDecisionHistoricSource=path=>git('show',`${nextDecisionBase}:${path}`);
git('merge-base','--is-ancestor',nextDecisionBase,'HEAD');
for(const changedPath of git('diff','--name-only','--no-renames',nextDecisionBase,lastHowlBase,'--',
  '.github/workflows','index.html','js','tactical-ops-src','tools').trim().split('\n').filter(Boolean)){
 assert(Object.hasOwn(approvedScopedIntegrationBlobs,changedPath)||Object.hasOwn(nextDecisionApproved,changedPath)||Object.hasOwn(approvedSignalTrialsBlobs,changedPath)||Object.hasOwn(approvedBrowserEntryMainBlobs,changedPath)||Object.hasOwn(approvedFirstPlayableBridgeBlobs,changedPath)||Object.hasOwn(approvedRewardExperienceBlobs,changedPath)||Object.hasOwn(approvedRecoverAuthorityBlobs,changedPath)||Object.hasOwn(approvedVictoryV2Blobs,changedPath)||Object.hasOwn(approvedVictoryArtKitV1Blobs,changedPath)||(Object.hasOwn(approvedGearV31Blobs,changedPath)||Object.hasOwn(approvedCurrentBlobs,changedPath))||((Object.hasOwn(approvedWarTableV2Blobs,changedPath)||Object.hasOwn(approvedWarTableAssetBlobs,changedPath))||Object.hasOwn(approvedIdentityV2Blobs,changedPath))||generated.has(changedPath)||
  changedPath==='tools/verify_tactical_premium_integration.mjs',
  'unreviewed Next Decision path: '+changedPath);
}
for(const [path,sha] of Object.entries(approvedBrowserEntryMainBlobs)){
 // #273 changes only index.html's loader revision; its old main blob is
 // still frozen at the exact First Playable Bridge merge baseline.
 if(path==='index.html'){
  assert.equal(git('rev-parse',`${rewardExperienceBase}:${path}`).trim(),sha,
   'unreviewed Browser Public Entry historical index blob');
  assert.equal(sourceBlob(readFileSync(path)), approvedCurrentBlobs[path] ?? approvedWarTableV2Blobs[path] ?? approvedIdentityV2Blobs[path] ??approvedVictoryArtKitV1Blobs[path],
   'unreviewed Victory Art Kit index blob');
 }else{
  assert.equal(sourceBlob(readFileSync(path)), approvedCurrentBlobs[path] ?? approvedWarTableV2Blobs[path] ?? approvedIdentityV2Blobs[path] ??sha,'unreviewed Browser Public Entry main blob: '+path);
 }
}
for(const [path,sha] of Object.entries(approvedSignalTrialsBlobs)){
 assert.equal(git('rev-parse',`${signalTrialsMerge}:${path}`).trim(),sha,'unreviewed merged Signal Trials blob: '+path);
 assert.equal(sourceBlob(readFileSync(path)), approvedCurrentBlobs[path] ?? approvedWarTableV2Blobs[path] ?? approvedIdentityV2Blobs[path] ??approvedGearV31Blobs[path] ?? approvedRecoverAuthorityBlobs[path] ?? sha,'unreviewed Signal Trials source: '+path);
}
for(const [path,sha] of Object.entries(nextDecisionApproved))
 assert.equal(sourceBlob(git('show',`182778165eab8ddde44cb3bfe4fe5d25d44145ee:${path}`)),sha,'unreviewed merged Next Decision blob: '+path);
const approvedHoundBlobs=Object.freeze({
 'tactical-ops-src/styles.ts':'b1b7e0729b289ee646695257ffcb0e76b84722c2',
 'tactical-ops-src/ui/Battle.tsx':'18edd840fb2ff963ca99e96d7499f61a72cdef96',
 'tactical-ops-src/ui/houndDirectional.css':'b4d1c644c5f8594e3b3ac34355af091d4d4a5e4e',
 'tactical-ops-src/ui/houndDirectional.ts':'eb3bde279ebed29cfe5fbfd9094e888db96a0364',
});
function assertHoundBlob(path, source) {
 // HOUND's reviewed historical merge stays pinned above; only the action-pose
 // mapper is extended in Enemy Combat Motion V1.
 const expected = path === 'tactical-ops-src/ui/houndDirectional.ts'
  ? approvedEnemyMotionV1Blobs[path] : approvedHoundBlobs[path];
 assert.equal(sourceBlob(source),expected,`unreviewed HOUND source: ${path}`);
}
for(const path of Object.keys(approvedHoundBlobs)){
 assert.equal(git('rev-parse',`${houndMerge}:${path}`).trim(),approvedHoundBlobs[path]);
 const source=Object.hasOwn(actorFacingBlobs,path) ? git('show',`${alignmentMerge}:${path}`)
  : readFileSync(path,'utf8').replaceAll('\r\n','\n');
 assertHoundBlob(path,source);
 assert.throws(()=>assertHoundBlob(path,source+'\n/* unreviewed edit */\n'),/unreviewed HOUND source/);
}
function normalizeHoundStyles(source) {
 const imported='import HOUND_DIRECTIONAL_CSS from "./ui/houndDirectional.css?raw";\n';
 const composition=' + OVERHEAD_PROJECTION_CSS + "\\n" + HOUND_DIRECTIONAL_CSS;';
 assert.equal(source.split(imported).length,2,'missing or repeated HOUND CSS import');
 assert.equal(source.split(composition).length,2,'missing or repeated HOUND CSS composition');
 const normalized=source.replace(imported,'').replace(composition,' + OVERHEAD_PROJECTION_CSS;');
 assert.equal(normalized,git('show',`${overheadMerge}:tactical-ops-src/styles.ts`),'unexpected styles after HOUND normalization');
 return normalized;
}
const approvedG2Sources=new Set([
 'tactical-ops-src/data/operations.ts',
 'tactical-ops-src/host/foundationProgression.ts',
 'tactical-ops-src/store/battleStore.ts',
 'tactical-ops-src/ui/App.tsx',
]);
const approvedG3Sources=new Set([
 'tactical-ops-src/data/progressionOpportunity.ts',
 'tactical-ops-src/host/foundationProgression.ts',
 'tactical-ops-src/ui/App.tsx',
 'tactical-ops-src/ui/FieldOpResults.tsx',
 'tactical-ops-src/ui/missionPurpose.ts',
 'tactical-ops-src/ui/returnPurpose.ts',
 'tools/verify_tactical_s1_purpose_truth.mjs',
 'tools/verify_tactical_purpose_return.mjs',
 'tactical-ops-src/version.ts',
 'js/tactical_ops.js',
 'js/boot_loaders.js',
]);

// Phase 04 deliberately restyles these two ordinary Results leaves. The caller,
// receipt ownership, every other source and all legacy paths stay pinned.
const presentationLeaves=new Set(['tactical-ops-src/ui/FieldOpResults.tsx','tactical-ops-src/ui/fieldOpResults.css']);
const updatedBrowserTests=new Set(['tools/verify_field_op_results_premium.mjs','tools/verify_progression_v2_browser.mjs','tools/verify_tactical_depth01_browser.mjs','tools/verify_tactical_depth02_browser.mjs']);
const app='tactical-ops-src/ui/App.tsx';
let preserved=0;
for(const head of heads)for(const path of changed(head)){
 if(generated.has(path)||path===app||path===extended||presentationLeaves.has(path)||updatedBrowserTests.has(path))continue;
 let source=approvedG3Sources.has(path) ? git('show',`${reviewedMain}:${path}`) : approvedG2Sources.has(path) ? git('show',`${g2Baseline}:${path}`) : readFileSync(path,'utf8');
 if(path==='tools/verify_tactical_g1_browser.mjs'){
  // M1 updates only this fixture's truthful cost/proof assertions. Keep both
  // historical phases pinned and require the exact reviewed new test blob.
  const historicSha = head===heads[0]
   ? '06659241dbcac1dea536f546d54fe51eac019c14'
   : 'd46a9c8b59958af921303269b2776cc44ffc9e5d';
  assert.equal(git('rev-parse',`${head}:${path}`).trim(),historicSha,'unreviewed historical G1 browser');
  assert.equal(git('rev-parse', `${alphaSkillTreeBase}:${path}`).trim(),approvedMasteryEffectBlobs[path],'unreviewed M1 G1 browser at #305');
  assert.equal(sourceBlob(source),currentAlphaSkillTreeBlobs[path],'unreviewed Alpha Skill Tree G1 browser');
  preserved++;continue;
 }
 if(path==='tactical-ops-src/styles.ts'){
  source=normalizeHoundStyles(source);
  // The only allowed new style wiring is our isolated, presentational Command Deck leaf.
  const imported='import COMMAND_DECK_CSS from "./ui/commandDeck.css?raw";\n';
  assert(source.includes(imported),'missing Command Deck CSS import');
  // Strip only the exact approved overhead CSS wiring, then retain the
  // original historical Command Deck provenance comparison unchanged.
  const overheadImport='import OVERHEAD_PROJECTION_CSS from "./ui/overheadProjection.css?raw";\n';
  const overheadComposition=' + FIELD_OP_RESULTS_CSS + "\\n" + COMMAND_DECK_CSS + "\\n" + OVERHEAD_PROJECTION_CSS;';
  const commandComposition=' + FIELD_OP_RESULTS_CSS + "\\n" + COMMAND_DECK_CSS;';
  assert(source.includes(overheadImport),'missing reviewed overhead CSS import');
  assert(source.includes(overheadComposition),'missing reviewed overhead CSS composition');
  assert.equal(source.split(overheadImport).length,2,'overhead CSS import repeated');
  assert.equal(source.split(overheadComposition).length,2,'overhead CSS composition repeated');
  source=source.replace(overheadImport,'').replace(overheadComposition,commandComposition);
  assert(source.includes(commandComposition),'missing canonical style composition');
  source=source.replace(imported,'').replace(commandComposition,' + FIELD_OP_RESULTS_CSS;');
 }
 if(path==='tools/verify_field_op_results_premium.mjs'){
  // Only additive, opt-in visual acceptance is permitted. Prove that removing
  // this block restores every original receipt/interaction assertion verbatim.
  source=source.replace("const cinematic=process.env.RESULTS_CINEMATIC==='1';\n",'')
   .replace("const out=`artifacts/${cinematic?'cinematic-results':'field-results'}/${phase}${production?'-production':''}`;","const out=`artifacts/field-results/${phase}${production?'-production':''}`;")
   .replace(/   if\(cinematic\)\{[\s\S]*?\n   }\n(?=   for\(const b)/,'');
  const defeatCheck="assert.equal(await page.locator('h2').innerText(),'DEFEAT');";
  assert.equal(source.split(defeatCheck).length,2,'the visible defeat heading remains tested exactly once');
  source=source.replace(defeatCheck,"assert.match(await page.locator('h2').innerText(),/MISSION LOST/);");
 }
 if(path==='.github/workflows/tactical-brief-closure.yml'){
  const additions=[
   "      - 'tools/verify_tactical_loadout_browser.mjs'\n",
   "          node tools/verify_tactical_loadout_browser.mjs\n",
   "      - 'tools/verify_tactical_field_contracts_browser.mjs'\n",
   "          node tools/verify_tactical_field_contracts_browser.mjs\n",
  ];
  for(const addition of additions){
   assert.equal(source.split(addition).length,2,'missing or repeated mobile browser coverage');
   source=source.replace(addition,'');
  }
 }
 assert.equal(source,git('show',`${head}:${path}`),`source implementation lost: ${path}`);preserved++;
}
// Updated special-mode assertions must still exercise the original receipt/CTA matrix.
const specialTest=readFileSync('tools/verify_field_op_results_premium.mjs','utf8');
for(const check of ['data-special-result','data-recording','evidence must not auto-open','special primary CTA blocked'])
 assert(specialTest.includes(check),'missing special result QA: '+check);
for(const [file,markers] of [
 ['tools/verify_progression_v2_browser.mjs',['PACK EXTRACTION RUN RECORDED','Recorded Veteran challenge']],
 ['tools/verify_tactical_depth01_browser.mjs',['data-special-result','data-lockdown-completion']],
 ['tools/verify_tactical_depth02_browser.mjs',['data-special-result','data-recorded-plan']]
]){const code=readFileSync(file,'utf8');for(const marker of markers)assert(code.includes(marker),'missing retained browser contract '+file+' '+marker);}
const temp=mkdtempSync(join(tmpdir(),'alpha-integration-'));
try{
 for(const [name,ref] of [['ours',heads[0]],['base',base],['theirs',heads[1]]])writeFileSync(join(temp,name),git('show',`${ref}:${app}`));
 const union=git('merge-file','-p',join(temp,'ours'),join(temp,'base'),join(temp,'theirs'));
 // Special Field Op presentation is an additive results-only branch. Reversing it
 // must restore the exact original integrated App union, including all handlers.
 const current=git('show',`${reviewedMain}:${app}`);
 const voiceBase='411c1a118f5afbb600f3480edada2ec9406e589f';
 const actual=git('show',voiceBase+':'+app);
 let expectedVoice=actual;
 const voiceHunks=[["              <div className=\"t-kicker t-cd-operation-label\">COMMAND PRIORITY / {primaryPurpose?.title || \"NEXT OP\"}</div>","              <div className=\"t-kicker t-cd-operation-label\">NEXT UP / {primaryPurpose?.title || \"NEXT OP\"}</div>"],["              <p className=\"t-player-next-reason\">{primaryPurpose?.resume ? \"Accepted squad and conditions preserved · battle restarts at round 1.\" : primaryPurpose?.reason}</p>","              <p className=\"t-player-next-reason\">{primaryPurpose?.resume ? \"Your squad is saved. Restart from round 1.\" : primaryPurpose?.reason}</p>"],["  const recoverBrief = mission?.objectiveType === \"RECOVER\";","  const recoverBrief = mission?.objectiveType === \"RECOVER\";\n  const quickRecover = recoverBrief && !(mission?.objective?.type === \"RECOVER\" && mission.objective.squadExtractionRadius != null);"],["            <strong>{fieldContext.lockdownPlan ? mission?.briefCopy : fieldContext.masteryChallenge ? \"Hold the exact relay tile · 3 consecutive round changes · finish by round 6.\" : purpose?.objectiveText || (primaryObjective ? primaryObjective.replace(\"PRIMARY OBJECTIVE: \", \"\") : objective)}</strong>","            <strong>{fieldContext.lockdownPlan ? mission?.briefCopy : fieldContext.masteryChallenge ? \"Hold the exact relay tile · 3 consecutive round changes · finish by round 6.\" : quickRecover ? \"GET TO THE RELAY. USE RECOVER.\" : purpose?.objectiveText || (primaryObjective ? primaryObjective.replace(\"PRIMARY OBJECTIVE: \", \"\") : objective)}</strong>\n            {quickRecover ? <p className=\"t-brief-purpose-meta\">Get within RECOVER range (normally 1 tile). {mission?.directive?.recoverEveryRounds ? `Signal opens on rounds ${mission.directive.recoverEveryRounds}, ${mission.directive.recoverEveryRounds * 2}, …` : \"Use RECOVER when the signal opens.\"} Use RECOVER before acting.</p> : null}\n            {quickRecover && purpose ? <details className=\"t-mission-extra\" aria-label=\"Recover rules\"><summary>FULL RECOVER RULES <span>DETAILS +</span></summary><p>{purpose.objectiveText}</p></details> : null}"],["            {fieldOp ? <p className=\"t-brief-purpose-meta\" data-opportunity-status={veteranBrief.status} role=\"status\"><b>VETERAN · {veteranBrief.status.toUpperCase()}:</b> {veteranBrief.copy}</p> : null}","            {fieldOp ? <p className=\"t-brief-purpose-meta\" data-opportunity-status={veteranBrief.status} role=\"status\"><b>{veteranBrief.status === \"claimed\" ? \"VETERAN CREDIT SAVED\" : veteranBrief.status === \"eligible\" ? \"VETERAN CHANCE!\" : veteranBrief.status === \"locked\" ? \"VETERAN NOT READY\" : \"VETERAN STATUS UNKNOWN\"}:</b> {veteranBrief.copy}</p> : null}"],["                <span className=\"t-kicker\">{fieldContext.masteryChallenge ? 'Completion' : 'Clear reward'}</span>","                <span className=\"t-kicker\">{fieldContext.masteryChallenge ? 'Completion' : 'First win'}</span>"]];
 for(const [before,after] of voiceHunks){assert(expectedVoice.includes(before),'missing reviewed player-voice insertion');expectedVoice=expectedVoice.replace(before,after);}
 assert.equal(git('show',`${combatExperienceBase}:${app}`),expectedVoice,'unreviewed App change outside five scoped player-voice edits');
 let expectedBattle=git('show',voiceBase+':tactical-ops-src/ui/Battle.tsx');
 const battleHunks=[["import { missionLiveProgress, objectiveDirective, recoverGuidance } from \"./missionPurpose\";","import { missionLiveProgress, objectiveDirective, recoverGuidance } from \"./missionPurpose\";\nimport { fieldWindow } from \"../data/livingBattlefield\";"],["  const mission = getMissionDef(useBattleStore((s) => s.selectedMissionId));\n  const onboardingEnabled = useBattleStore((s) => s.onboardingEnabled);","  const mission = getMissionDef(useBattleStore((s) => s.selectedMissionId));\n  const acceptedContext = useBattleStore((s) => s.currentFieldContext);\n  const onboardingEnabled = useBattleStore((s) => s.onboardingEnabled);"],["  const objective = battle.objective;\n  if (!rulesText && !mission?.challenge && !objective && !training) return null;","  const objective = battle.objective;\n  const activeHound = battle.reinforcement;\n  const acceptedWindow = mission ? fieldWindow(mission, acceptedContext) : null;\n  const packBoughtTime = Boolean(acceptedWindow?.delayed && activeHound &&\n    !activeHound.spawned && acceptedWindow.actualRound === activeHound.triggerRound);\n  if (!rulesText && !mission?.challenge && !objective && !training) return null;"],["      <small className=\"t-objective-action\">{directive.action}</small>","      <small className=\"t-objective-action\">{directive.action}</small>\n      {packBoughtTime ? <small data-player-voice-hound=\"true\">HOUND HELD BACK! · ARRIVES ROUND {activeHound!.triggerRound}</small> : null}"],["<span>INBOUND</span><small>HOUND</small>","<span>HOUND INCOMING!</span><small>ROUND {reinforcement.triggerRound}</small>"]];
 for(const [before,after] of battleHunks){assert(expectedBattle.includes(before),'missing reviewed combat message insertion');expectedBattle=expectedBattle.replace(before,after);}
 // Normalize only the approved passive camera marker; the original
 // byte-for-byte Battle provenance comparison remains authoritative.
 const overheadBattle=git('show',`${overheadMerge}:tactical-ops-src/ui/Battle.tsx`);
 const overheadMarker='      data-projection="relay-overhead-v1"\n';
 assert.equal(overheadBattle.split(overheadMarker).length,2,'missing or repeated overhead camera marker');
 assert.equal(overheadBattle.replace(overheadMarker,''),expectedBattle,
  'unreviewed Battle change outside scoped combat UI');
 // Remove only the eight exact reviewed G4 UI additions; every other App byte is pinned.
 let normalizedG4=actual;
 for(const snippet of [
 "\nimport { currentFieldWindow, fieldWindow } from \"../data/livingBattlefield\";",
 "\n  const highlightedFieldWindow = activeMissionIds.map(id => ({ id, window: currentFieldWindow(id, field?.board, field?.region) })).find(item => item.window) || null;",
 "\n              {primaryPurpose && !primaryPurpose.resume && recommendedMission?.activity === \"FIELD_OP\" && currentFieldWindow(recommendedMission.missionId, field?.board, field?.region, Date.now(), primaryPurpose.tier) ? <p className=\"t-brief-purpose-meta\" data-g4-command-window=\"true\">{currentFieldWindow(recommendedMission.missionId, field?.board, field?.region, Date.now(), primaryPurpose.tier)?.text}</p> : null}",
 "\n            {highlightedFieldWindow ? <small data-g4-world-window=\"true\">{getMissionDef(highlightedFieldWindow.id)?.name} · {highlightedFieldWindow.window?.text}</small> : null}",
 "\n              const tacticalWindow = currentFieldWindow(mission.missionId, field?.board, field?.region);",
 "\n                    {tacticalWindow ? <p className=\"t-brief-purpose-meta\" data-g4-mission-window=\"true\">{tacticalWindow.text}</p> : null}",
 "\n  const deploymentWindow = fieldOp && mission ? resuming ? fieldWindow(mission, savedRun?.fieldContext) : currentFieldWindow(mission.missionId, field?.board, field?.region, Date.now(), selectedDirectiveTier) : null;",
 "\n                {deploymentWindow ? <small data-g4-brief-window=\"true\">{resuming ? \"ACCEPTED TIMING · \" : \"NEXT DEPLOYMENT · \"}{deploymentWindow.text}</small> : null}"
]) {
  assert(normalizedG4.includes(snippet),'missing audited G4 App insertion: '+snippet.slice(0,65));
  normalizedG4=normalizedG4.replace(snippet,'');
 }
 const baselineActual=git('show',`${g2Baseline}:${app}`);
 // G2 may change only the frozen run's Brief mission selector.
 const oldHoldSelector='missionForContext(baseMission, fieldContext, resuming ? savedRun?.rulesContract?.missionRevision : undefined)';
 const newHoldSelector='missionForContext(baseMission, fieldContext, resuming ? savedRun?.rulesContract?.missionRevision : undefined, resuming ? campaignContext : null)';
 assert.equal(normalizedG4.replace(newHoldSelector,oldHoldSelector),baselineActual,
  'G2 changed App outside the frozen Hold mission selector');
 const beforeG3=baselineActual.slice(0,baselineActual.indexOf('function WarTable()'))
  .replace('import { veteranOpportunityView } from "../data/progressionOpportunity";\n','')
  .replace('import { currentFieldWindow, fieldWindow } from "../data/livingBattlefield";\n','');
 assert.equal(beforeG3, current.slice(0,current.indexOf('function WarTable()')),
  'G3 changed unrelated App declarations or imports');
 const fromSector=x=>x.slice(x.indexOf('function Sector()'));
 assert.equal(fromSector(baselineActual),fromSector(current),
  'G3 changed unrelated battle, results or app entry points');
 for(const marker of ['veteranOpportunityView(field)',
     'data-opportunity-status={veteranView.status}',
     'data-opportunity-status={veteranBrief.status}'])
  assert(actual.includes(marker),'missing G3 integration: '+marker);
 const commandBaseline=git('show','281335d26b5fbdc83977de869edab74c222fe1ab:'+app);
 const cutBefore=x=>x.slice(0,x.indexOf('function WarTable()'));
 const cutAfter=x=>x.slice(x.indexOf('function Brief()'));
 assert.equal(cutBefore(current),cutBefore(commandBaseline),'code before War Table changed');
 assert.equal(cutAfter(current),cutAfter(commandBaseline),'Brief, Battle, Results or actions changed outside War Table');
 for(const marker of ['t-command-deck-v3','t-cd-records','t-cd-status','t-cd-selected-operation']) assert(current.includes(marker),'missing Command Deck '+marker);
 const normalized=commandBaseline.replace('import { FieldOpResults, SpecialFieldOpResults } from "./FieldOpResults";',
   'import { FieldOpResults } from "./FieldOpResults";')
   .replace(/  const specialKind = !chapterMode[\s\S]*?(?=  return \(\n    <div className="t-fill">\n      <Background dim=\{0\.6\} \/>\n      <div className="t-overlay t-results-overlay">)/,'');
 assert.equal(normalized,union,'App must retain original three-way union outside special Results branch');
}finally{rmSync(temp,{recursive:true,force:true});}
// Keep the historical UI comparisons above. Protect the working tree against
// the exact merged production baseline, including Browser Guest from PR #237.
const mergedBaseline='7ffa44997b71cb4c7c3fa230abaf88c9f72444dc';
git('merge-base','--is-ancestor',mergedBaseline,'HEAD');
// Approved immutable Git blob hashes were independently reviewed before
// this change (not generated from the working tree at test time).
// Any edit, including to camera, touch geometry or scene mapping, must fail.
const approvedOverheadBlobs=Object.freeze({
 'tactical-ops-src/combat/movement.ts': 'da860cee9b335eadffd6c0cff8d11232d23df6f6',
 'tactical-ops-src/ui/battlePresentation.ts': 'ca8715fa5940f337f6f51d8e248d04ef16aa26d5',
 'tactical-ops-src/data/operations.ts': '3bd74f6bfe3b97b6d4767291ef74b72d20ff17ae',
 'tactical-ops-src/ui/overheadProjection.css': '27f2ff02637931c38e599f2f1815ccabb5493e3c',
 'tactical-ops-src/ui/Battle.tsx': '857360586ff25668c6e2a2b1b39de2bcf7d0ad83',
 'tactical-ops-src/styles.ts': 'c25ef822860a41017c6e4d3c2faa4ceeec878b5b',
});
for(const [path,approvedBlob] of Object.entries(approvedOverheadBlobs)){
 const actualBlob=git('rev-parse',`${overheadMerge}:${path}`).trim();
 assert.equal(actualBlob,approvedBlob,'unauthorized overhead source change: '+path);
}
const cameraCss=readFileSync('tactical-ops-src/ui/overheadProjection.css','utf8');
const cameraBaseline=git('show','df00ab5d473186ccc4ff7a583ea49a1a48e8a075:tactical-ops-src/ui/overheadProjection.css');
assert(cameraCss.startsWith(cameraBaseline),'approved overhead CSS baseline was modified');
const visualAppendix=cameraCss.slice(cameraBaseline.length);
assert(visualAppendix.startsWith('\n\n/* Battlefield Visual Alignment V1'),'missing scoped visual alignment appendix');
assert(!/pointer-events\s*:|left\s*:|top\s*:|z-index\s*:/i.test(visualAppendix),'visual alignment must not reposition input or gameplay anchors');
const approvedAlignmentRuntime=new Set(['tactical-ops-src/ui/overheadProjection.css','tactical-ops-src/version.ts','js/tactical_ops.js','js/boot_loaders.js']);
for(const changedFile of git('diff','--name-only','--no-renames','df00ab5d473186ccc4ff7a583ea49a1a48e8a075',alignmentMerge,'--','index.html','js','tactical-ops-src','images/tactical_ops').trim().split('\n').filter(Boolean)){
 assert(approvedAlignmentRuntime.has(changedFile),'unreviewed runtime mutation in visual alignment PR: '+changedFile);
}
// Preserve the previous approval boundaries above and pin the three exact
// render leaves for Actor Readability. Combat and asset diffs still fail.
git('merge-base','--is-ancestor',alignmentMerge,'HEAD');
for(const [path,expected] of Object.entries(actorFacingBlobs)){
 assert.equal(git('rev-parse',`${actorFacingMerge}:${path}`).trim(),expected,'unreviewed actor presentation: '+path);
}
for(const path of git('diff','--name-only','--no-renames',alignmentMerge,actorFacingHead,'--','index.html','js','tactical-ops-src','images/tactical_ops').trim().split('\n').filter(Boolean)){
 assert(((Object.hasOwn(approvedWarTableV2Blobs,path)||Object.hasOwn(approvedWarTableAssetBlobs,path))||Object.hasOwn(approvedIdentityV2Blobs,path))||generated.has(path)||Object.hasOwn(actorFacingBlobs,path),'unreviewed runtime mutation after visual alignment: '+path);
}
// The old approved phases above stay exact. Pin this pass separately against
// its actual main base, including the small cosmetic cleanup in the store.
const combatExperienceBlobs=Object.freeze({
 'tactical-ops-src/store/battleStore.ts':'c64efc444512237e27645becf29a3c7fb5fc3bab',
 'tactical-ops-src/tactical.css':'6186f590aab733410b69fab74a6ccd7cca7a8329',
 'tactical-ops-src/ui/App.tsx':'fec9b2910fd82c89236549dc062fb881e8e2afda',
 'tactical-ops-src/ui/Battle.tsx':'4a64164c9e15af90e5f750964f17d5a7cd3a7f7e',
 'tactical-ops-src/ui/FieldOpResults.tsx':'406ac21b3a04a8708304b4d076737058b633ac52',
 'tactical-ops-src/ui/battlePresentation.ts':'3d266016b5b62aa9baf092142477dc87f4e5bdfa',
 'tactical-ops-src/ui/combatCohesion.css':'961f8373db8301feabddfb4dd89179ac5f571ebb',
 'tactical-ops-src/ui/fieldOpResults.css':'76679d2ad04387f0b3bb35508e3d8d01a7e4fe82',
 'tactical-ops-src/ui/houndDirectional.css':'c6dc11e0caacd676a74d0f8f072415cdd118975f',
 'tactical-ops-src/ui/overheadProjection.css':'34411434328b1460795bca9f85923864115dd406',
});
git('merge-base','--is-ancestor',actorFacingMerge,combatExperienceBase);
const combatExperienceMerge='5569beb7bc76f7c6b24f677b75fc7d8e13df5ebf';
const courierTraceBase='dbc930295c37393b7cd6ef21a02e476eff3a03c5';
git('merge-base','--is-ancestor',combatExperienceBase,combatExperienceMerge);
git('merge-base','--is-ancestor',courierTraceBase,'HEAD');
for(const [path,expected] of Object.entries(combatExperienceBlobs)){
 assert.equal(git('rev-parse',`${combatExperienceMerge}:${path}`).trim(),expected,'unreviewed combat presentation: '+path);
}
for(const path of git('diff','--name-only','--no-renames',combatExperienceBase,combatExperienceMerge,'--','index.html','js','tactical-ops-src','images/tactical_ops').trim().split('\n').filter(Boolean)){
 assert(((Object.hasOwn(approvedWarTableV2Blobs,path)||Object.hasOwn(approvedWarTableAssetBlobs,path))||Object.hasOwn(approvedIdentityV2Blobs,path))||generated.has(path)||Object.hasOwn(combatExperienceBlobs,path),'unreviewed runtime mutation after combat experience base: '+path);
}
const courierTraceLeaves=new Set([app,'tactical-ops-src/ui/s3AfterAction.ts']);
const courierTraceHead='53dcf529ba3a7a3c0299bbf97a4fa903e36a8768';
const finalPlayerBase='a19311fdcb91c69c66779f6f9e50536e17ad4fb5';
git('merge-base','--is-ancestor',courierTraceHead,finalPlayerBase);
git('merge-base','--is-ancestor',finalPlayerBase,'HEAD');
for(const path of git('diff','--name-only','--no-renames',courierTraceBase,courierTraceHead,'--','index.html','js','tactical-ops-src','images/tactical_ops').trim().split('\n').filter(Boolean)){
 assert(((Object.hasOwn(approvedWarTableV2Blobs,path)||Object.hasOwn(approvedWarTableAssetBlobs,path))||Object.hasOwn(approvedIdentityV2Blobs,path))||generated.has(path)||courierTraceLeaves.has(path),'unreviewed runtime mutation in Courier Trace: '+path);
}
// #255 was merged independently of Courier Trace. Verify it separately so it
// does not expand either pass's allowed paths.
assert.equal(git('rev-parse',`${finalPlayerBase}:js/frames.js`).trim(),'7defe7bf1eeee7bbd8c0b3ddb83cfe8d316dc713');
const finalPlayerBlobs=Object.freeze({
 'tactical-ops-src/tactical.css':'12623fae96bea7645206730d8bb2a2b37413b7ce',
 'tactical-ops-src/ui/App.tsx':'b2bf9acec6bd2bfb206c9dd2e7762d6205fff9c0',
 'tactical-ops-src/ui/Battle.tsx':'046caa38669a638f653940ed4cdc87735b103b94',
 'tactical-ops-src/ui/FieldOpResults.tsx':'53ef57f4e13269066e7f6e06e7463e12ca94bc27',
 'tactical-ops-src/ui/battlePresentation.ts':'1a34368be8631a393b708816b7f8641ba7455c27',
 'tactical-ops-src/ui/fieldOpResults.css':'3db037fa829f15fabe19ed834c233614e1892df6',
});
const loadoutBase='7df407abb9f3224f11488e98f7815c84f62c7fe2';
git('merge-base','--is-ancestor',loadoutBase,'HEAD');
const loadoutBlobs=Object.freeze({
 [app]:'5471fbdcd94f8d85fde692a1c7060d7797ecab5d',
 'tactical-ops-src/tactical.css':'9a6688d0e234519ac9a83ea7ad3d8aae16e8fe23',
});
const loadoutHead='faff4e740061b213a0960d5ed737eecd46a48d90';
git('merge-base','--is-ancestor',loadoutHead,'HEAD');
const cooldownRules='tactical-ops-src/combat/missionRules.ts';
for(const [path,expected] of Object.entries(loadoutBlobs)){
 assert.equal(git('rev-parse',`${loadoutHead}:${path}`).trim(),expected,'unreviewed Loadout presentation: '+path);
}
for(const [path,expected] of Object.entries(finalPlayerBlobs)){
 assert.equal(git('rev-parse',`${loadoutBase}:${path}`).trim(),expected,'unreviewed V1 player presentation: '+path);
 if(!Object.hasOwn(loadoutBlobs,path)) assert.equal(git('rev-parse',`${loadoutHead}:${path}`).trim(),expected,'unreviewed post-V1 change: '+path);
}
for(const path of git('diff','--name-only','--no-renames',loadoutBase,loadoutHead,'--','index.html','js','tactical-ops-src','images/tactical_ops').trim().split('\n').filter(Boolean)){
 assert(((Object.hasOwn(approvedWarTableV2Blobs,path)||Object.hasOwn(approvedWarTableAssetBlobs,path))||Object.hasOwn(approvedIdentityV2Blobs,path))||generated.has(path)||Object.hasOwn(loadoutBlobs,path)||path===cooldownRules,'unreviewed runtime mutation in Loadout V1: '+path);
}
assert.equal(git('show',`${loadoutHead}:${cooldownRules}`).replace('unit: Pick<CombatUnit, "team">','unit: CombatUnit'),
 git('show',`${loadoutBase}:${cooldownRules}`),'Loadout may only narrow the cooldown helper input type');
for(const path of git('diff','--name-only','--no-renames',finalPlayerBase,loadoutBase,'--','index.html','js','tactical-ops-src','images/tactical_ops').trim().split('\n').filter(Boolean)){
 assert(((Object.hasOwn(approvedWarTableV2Blobs,path)||Object.hasOwn(approvedWarTableAssetBlobs,path))||Object.hasOwn(approvedIdentityV2Blobs,path))||generated.has(path)||Object.hasOwn(finalPlayerBlobs,path),'unreviewed runtime mutation in V1 player presentation: '+path);
}
const fieldContractBlobs=Object.freeze({
 'tactical-ops-src/data/fieldContracts.ts':'542ac9214f879dcda09d9261e3c1ae352452c2f7',
 'tactical-ops-src/data/fieldOps.ts':'372a87e197721142d8798144c868febb736683be',
 'tactical-ops-src/data/playerGrowth.ts':'a5813cccf5def1f2702b195a4e8266ca1547442f',
 'tactical-ops-src/data/skills.ts':'44c4066fd052cd8e60939c20817d210d43f55f6c',
 'tactical-ops-src/host/foundationProgression.ts':'e0d40d7ba1e7abda509334f88d09d36c1d84d2c5',
 'tactical-ops-src/store/battleStore.ts':'fcac9e21866b210e7a880672d78dfdfb722e805f',
 'tactical-ops-src/tactical.css':'d6d687f4382cfc247c9c6c9836b14311ed837019',
 'tactical-ops-src/ui/App.tsx':'d3109ccecb3780a67858a9d0dec0d48a37665483',
 'tactical-ops-src/ui/FieldOpResults.tsx':'2f38645a391b9cbde582f351d8ebbda5c9823534',
 'tactical-ops-src/ui/PlayerIdentity.tsx':'5b896ceba522a2ea23886ceafe3b923ca75e57b3',
 'tactical-ops-src/ui/returnPurpose.ts':'d457a609abbdb23cfee8a9294cb48c45a9c69793',
 'tactical-ops-src/ui/tacticalActionIcons.ts':'707d2c922443ae148039fdae3bcd8429c34c2766',
});
// Pin the scoped Reach Rend UI and save feedback while retaining the original Field Contracts baseline.
const reachRendUxBlobs=Object.freeze({
 'tactical-ops-src/store/battleStore.ts':'3a1fcc3bf0fc4a3cf501bca4f3ed4a5f0bd9f157',
 'tactical-ops-src/tactical.css':'78a7d30b49701f3ca22b17fdf9c2c0016b9357b9',
 'tactical-ops-src/ui/App.tsx':'efaeebaf040f97337a622d810043a72909e20381',
 'tactical-ops-src/ui/FieldOpResults.tsx':'ac30691e28cd337724040a11407d021ced7e75bf',
 'tactical-ops-src/ui/returnPurpose.ts':'794ca9210a81fc31585ae12a5e43be22b123fee7',
 'tactical-ops-src/version.ts':'2d63b34176e49b8b7962d30e64227abc6fbd9983',
});
// Pin the presentation-only changes on top of the Reach Rend handoff.
const rewardCommandBlobs=Object.freeze({
 'tactical-ops-src/tactical.css':'8450c47a6d52bcc5cc1c4ebba8b7b46cbb2e9718',
 'tactical-ops-src/ui/App.tsx':'467b8c0590c336addbf06686a7fc1d7ffc46452f',
 'tactical-ops-src/ui/FieldOpResults.tsx':'0fc39edc4065338ba8afbd412da53f9c2eb70ea4',
 'tactical-ops-src/version.ts':'940f6446d625faff824ad839102f01e989c6e446',
});
// Only the revision-scoped SURVIVE runtime may advance these existing leaves.
const surviveTensionBlobs=Object.freeze({
 'tactical-ops-src/combat/battle.ts':'b147fc30fd7551e57365f61f7ccdb53e897c2f84',
 'tactical-ops-src/combat/intentContract.ts':'022cf719c857902bb899f077b2bd40a376d70a7e',
 'tactical-ops-src/combat/intentScheduler.ts':'006e749d8b2300a6d57381c37e609d5443edd7ff',
 'tactical-ops-src/combat/types.ts':'fe07ae38aa5844f60152314e005fecb93125fc7b',
 'tactical-ops-src/data/directives.ts':'88a8d2df15b7551c33d80cb6998e3b73d055386b',
 'tactical-ops-src/data/livingBattlefield.ts':'a063d227baa3ba222e1a62cadc126c6999efcdff',
 'tactical-ops-src/data/operations.ts':'3d47fd63763e21d66a5744b1aea56a08488a37c4',
 'tactical-ops-src/host/foundationProgression.ts':'9c692d864a714ed29162592c184a99dd4fdd10e7',
 'tactical-ops-src/store/battleStore.ts':'6a698a526bb8939c321d011fb27460b3e3e55075',
 'tactical-ops-src/ui/App.tsx':'90a1bc114a60a3dd353d4058968930c776b7eece',
 'tactical-ops-src/version.ts':'e99121a31dcbc9b2922cb7b8c5d63797e486a1f4',
});
// Commander Service Record may advance only these presentation and read-model leaves.
const surviveTensionMerge='b9e837361d8b1f67edd57375eccc36d4c9c21141';
const serviceRecordBlobs=Object.freeze({
 'index.html':'3487ac8c4d454599b9e6d859cc995fa1065e3884',
 'js/badges.js':'f50f3d0c2fcf1d1c71ddd0ef858d548c1384d146',
 'js/field_record.js':'d74da15d195dec78f74e98b1643369b3642740c2',
 'js/player_profile.js':'0059b92622bde72b365f4a245da11c2358e66d23',
 'tactical-ops-src/host/bootstrap.ts':'a028d30bffd3b74e6537f3343a4b33e4924e062d',
 'tactical-ops-src/host/bridge.ts':'e0898b35229f09e77ec7a563278681d298081a6b',
 'tactical-ops-src/host/foundationProgression.ts':'a82c57698c3863b09ac75c62e2935645dad14ef3',
 'tactical-ops-src/ui/App.tsx':'5bfba5b748a9da6ddf65b8b4de6fe5379f772ffd',
 'tactical-ops-src/ui/serviceRecord.ts':'296f0372793d65ec7a4cf4498425ad08ab543c5d',
 'tactical-ops-src/version.ts':'fa57cf997d77121b2fc500d3d27a5ab1885a6cc2',
 'assets/badges/field-tested.svg':'3e41fcbd5e71b7f5d4ec6d42c6ce6dd21b462a6b',
});
git('merge-base','--is-ancestor',surviveTensionMerge,'HEAD');
for(const [path,expected] of Object.entries(serviceRecordBlobs)){
 assert.equal(sourceBlob(nextDecisionHistoricSource(path)),expected,'unreviewed Commander Service Record source: '+path);
}
for(const [path,expected] of Object.entries(surviveTensionBlobs)){
 assert.equal(git('rev-parse',`${surviveTensionMerge}:${path}`).trim(),expected,'unreviewed merged SURVIVE source: '+path);
 assert.equal(sourceBlob(nextDecisionHistoricSource(path)),serviceRecordBlobs[path] ?? expected,'unreviewed SURVIVE source: '+path);
}
const fieldContractsMerge='1a9e41436c364e2bf0c557f74b1e11e57a47084f';
const legacyFieldBriefFix='8634d6e5150b31476c2a1c05e8b8e6573baaf8be';
git('merge-base','--is-ancestor',fieldContractsMerge,'HEAD');
for(const [path,expected] of Object.entries(fieldContractBlobs)){
 assert.equal(git('rev-parse',`${fieldContractsMerge}:${path}`).trim(),expected,'unreviewed merged Field Contracts source: '+path);
 const fieldContractsBaseline=path===app ? legacyFieldBriefFix : expected;
 assert.equal(sourceBlob(nextDecisionHistoricSource(path)),serviceRecordBlobs[path] ?? surviveTensionBlobs[path] ?? rewardCommandBlobs[path] ?? reachRendUxBlobs[path] ?? fieldContractsBaseline,'unreviewed Field Contracts source: '+path);
}
// Browser Guest Exit V1: approve only these exact, separately reviewed host/version blobs.
// Keep the merged exit source pinned and allow the Reach Rend release to advance the version.
const browserExitApproved=Object.freeze({
 'tactical-ops-src/host/bootstrap.ts':'ca52e1165f7e9c9f523eb36f9de9506558280960',
 'tactical-ops-src/version.ts':'5796d8fc6abef65e7ecc86eeb30120c5ef8237d8',
});
// Browser Sync and Browser FTUE fixes were merged on main after this verifier's original baseline.
// Pin their exact approved source blobs to the 8 Nov 2026 main integration commit.
const reviewedBrowserMain=Object.freeze({
 'js/browser_guest_entry_v1.js':'61da4d7d8b749641ca55e7a293472f8e6cf25611',
 'js/faction_chamber.js':'dd44874d8738de7f88b23e2319d634a1451ba32d',
 'js/ftue_continuity.js':'8c6d67be8bdc8a950b1a8905a3e0a1607b8843a2',
});
git('merge-base','--is-ancestor','0cb25488080cd16494d57ceb231fa9a4495e15f7','HEAD');
git('merge-base','--is-ancestor','e1a11d12a4cbc3bc4d1ade3fd277a92f7ca368d3','HEAD');
for(const [path,expected] of Object.entries(reviewedBrowserMain)){
 assert.equal(git('rev-parse',`d4da1a3f7ecc894e6295bd2b7ccd0f3d31107979:${path}`).trim(),expected,'unreviewed merged browser baseline: '+path);
 assert.equal(sourceBlob(readFileSync(path)), approvedCurrentBlobs[path] ?? approvedWarTableV2Blobs[path] ?? approvedIdentityV2Blobs[path] ??approvedBrowserEntryMainBlobs[path] ?? expected,'unreviewed browser sync or FTUE source: '+path);
}
for(const path of git('diff','--name-only','--no-renames',loadoutHead,lastHowlBase,'--','index.html','js','tactical-ops-src','images/tactical_ops').trim().split('\n').filter(Boolean)){
 assert(((Object.hasOwn(approvedWarTableV2Blobs,path)||Object.hasOwn(approvedWarTableAssetBlobs,path))||Object.hasOwn(approvedIdentityV2Blobs,path))||generated.has(path)||Object.hasOwn(nextDecisionApproved,path)||Object.hasOwn(approvedSignalTrialsBlobs,path)||Object.hasOwn(approvedBrowserEntryMainBlobs,path)||Object.hasOwn(approvedFirstPlayableBridgeBlobs,path)||Object.hasOwn(approvedRewardExperienceBlobs,path)||Object.hasOwn(approvedRecoverAuthorityBlobs,path)||Object.hasOwn(fieldContractBlobs,path)||Object.hasOwn(browserExitApproved,path)||Object.hasOwn(surviveTensionBlobs,path)||Object.hasOwn(serviceRecordBlobs,path)||Object.hasOwn(reviewedBrowserMain,path)||Object.hasOwn(approvedVictoryV2Blobs,path)||Object.hasOwn(approvedVictoryArtKitV1Blobs,path)||(Object.hasOwn(approvedGearV31Blobs,path)||Object.hasOwn(approvedCurrentBlobs,path)),'unreviewed runtime mutation in Field Contracts V1: '+path);
 if(Object.hasOwn(browserExitApproved,path)){
  assert.equal(git('rev-parse',`f36f97231be5671a4045aaf60f8fd1e7d8b1329e:${path}`).trim(),browserExitApproved[path],'unreviewed merged Browser Guest exit source: '+path);
  assert.equal(sourceBlob(nextDecisionHistoricSource(path)),serviceRecordBlobs[path] ?? surviveTensionBlobs[path] ?? rewardCommandBlobs[path] ?? reachRendUxBlobs[path] ?? browserExitApproved[path],'unreviewed Browser Guest exit or release source: '+path);
 }
}
assert(cameraCss.includes('relay-overhead-v1'),'missing reviewed camera selector');
assert(!/pointer-events:\s*auto/.test(cameraCss),'overhead layer may not intercept touch');
const rcContractPaths=new Set([
 ...generated,
 'tactical-ops-src/combat/intentContract.ts',
 'tactical-ops-src/host/foundationProgression.ts',
 ...Object.keys(approvedOverheadBlobs),
 ...Object.keys(reviewedStoryResultsBlobs),
]);
for(const path of git('diff','--name-only','--no-renames',mergedBaseline,overheadMerge,'--','index.html','js','tactical-ops-src').trim().split('\n').filter(Boolean)){
 assert(rcContractPaths.has(path),`unreviewed production change since merged baseline: ${path}`);
}

// Victory Art Kit V1: exact local assets, no wildcard permissions.
for (const [assetPath,approvedSha] of Object.entries(approvedVictoryArtKitV1Blobs)) {
  assert.equal(sourceBlob(readFileSync(assetPath)),approvedCurrentBlobs[assetPath] ?? approvedWarTableV2Blobs[assetPath] ?? approvedIdentityV2Blobs[assetPath] ?? approvedSha,
    'unreviewed Victory Art Kit V1 asset: '+assetPath);
}
assert(readFileSync('index.html','utf8').includes(
  '<link rel="stylesheet" href="/css/tactical_victory_art_v1.css?v=v1-20261111">'),
  'Victory Art Kit stylesheet must be loaded');

const version=readLocalFile('tactical-ops-src/version.ts','utf8');
const bundle=readLocalFile('js/tactical_ops.js','utf8'),loader=readLocalFile('js/boot_loaders.js','utf8');
assert(bundle.includes(version.match(/VERSION = "([^"]+)"/)[1]));
assert(loader.includes(version.match(/CACHE_KEY = "([^"]+)"/)[1]));
assert(readLocalFile('index.html','utf8').includes("WEBAPP_VER + '-alpha-skill-tree-art-v1'"), 'stale boot loader URL');
for(const feature of ['WIN CONDITION · RECOVER THE SIGNAL','TACTICAL THREATS','NO ADDITIONAL RANK CONFIRMED BY THIS RECEIPT.','t-field-results','RECORDING FAILED','RECORDED THIS RUN','New option unlocked'])assert(bundle.toLowerCase().includes(feature.toLowerCase()),`missing compiled feature: ${feature}`);
assert(readFileSync('js/pet_quick_actions.js','utf8').includes('body:has(#tacticalOpsRoot[data-open="1"]) #petQuickActions'));
execFileSync(process.execPath,['--test','tools/verify_tactical_defeated_tile_hitbox.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/verify_tactical_mastery_effect_truth.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/verify_tactical_skill_mastery_motion_v1.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/verify_tactical_m2_wide_lunge.mjs'],{stdio:'inherit'});
console.log(`PASS integration provenance: ${preserved} unchanged source/test files, exact App union, no unrelated runtime changes, both feature sets and coherent version/cache in production`);
