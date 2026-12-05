/** Integrated successor: exact release scope and unchanged recursive historical proof. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="755adae2eee97a9e43036a5fda2a9e981282918b";
const TREE="b70bf6640954b3822180c36542ff0025810aa0af";
const OWNER="tools/verify_tactical_premium_integration.mjs";
const HELPER="tools/verify_integrated_production_rc1_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_premium_experience_v3_provenance.mjs */";
const approved={".github/workflows/first-session-closure-v1.yml": ["A", "0db17faa4b3986f0e2fe7a941bc989a0e36bc737"], ".github/workflows/tactical-combat-motion-v2.yml": ["A", "8d777966facb19f8e11e854ef789a8d90ccdb8a4"], ".github/workflows/tactical-premium-experience-v3.yml": ["M", "7834a9c67e3a3b22faa01b4230facd870740749b"], "docs/FIRST_SESSION_CLOSURE_V1.md": ["A", "762331c4d03e956c9ef0e9837d896d1ebe5e5641"], "docs/INTEGRATED_RELEASE_RC1.md": ["A", "5899885887110abc0fe544ca199a785e6309cda8"], "docs/combat-presentation-foundation/MOTION_V2_RELEASE_PL.md": ["A", "468d3f115efc64d62ca023fb9ac5f7aa07798b33"], "docs/combat-presentation-foundation/README.md": ["A", "ba2ecac9d028f30670364d997f0c847ae0ed3e8d"], "images/tactical_ops/combat_presentation_rc4/README.md": ["A", "956faceb4884204a654a64b163b08fd1059ebef0"], "index.html": ["M", "d99bcd80c4d0cb66100ac19840aee5acc98b1b30"], "js/boot_loaders.js": ["M", "9074ec737796071b8effe7f2d528ccba19bdca4c"], "js/callsign.js": ["M", "44c2079b97781d0c3e9a6fdbc1617c637e26b319"], "js/dojo.js": ["M", "5e4c5fe55a99f706dd43451b88c350f37a936fd4"], "js/hub_premium.js": ["M", "14391be10e1d227706e60c95bf9ec3255c82c657"], "js/mypets.js": ["M", "6e93efa52639c2a3b23b89b05f33b5e72b07f17b"], "js/onboarding.js": ["M", "8623218805f79667a2bb70705aa2c84faad74002"], "js/scout_guidance_p2.js": ["M", "7db463e029064e79bff19fe097a061cb4b1e47ac"], "js/story_delivery.js": ["M", "74327d06d9c6d1938e1c8b9799577455f63a2e16"], "js/tactical_ops.js": ["M", "ef458eec96b4bb0bf3e23060f9e152fc7aa2b4f4"], "map.json": ["M", "fbdea3a873e0d456e2a25809624bec17eb68b2d4"], "tactical-ops-src/combat/lastHowlAuthority.ts": ["M", "134787324a1f17c46974a001e831afbc2a1db680"], "tactical-ops-src/data/onboarding.ts": ["M", "d1ada683d56fe2d89887321b32fefd1473516603"], "tactical-ops-src/host/bootstrap.ts": ["M", "969a67a4fa5c06efa11dabbcd68acf62e5c4486a"], "tactical-ops-src/host/campaignC11.ts": ["M", "64ed1f44a934bcffb3147ae14e7a9ee133ff73a0"], "tactical-ops-src/host/foundationProgression.ts": ["M", "888f9ea66a733ba80788369ce45c86675fe1e981"], "tactical-ops-src/host/production-entry.ts": ["M", "6655b7b6287b3147578f4a961726594eb058b5c8"], "tactical-ops-src/store/battleStore.ts": ["M", "46204a994bb040baebb4da8fb5fa89306a5efdf5"], "tactical-ops-src/ui/App.tsx": ["M", "579a35ad396a9d59ef81b908cc13a4e41d3eab80"], "tactical-ops-src/ui/Battle.tsx": ["M", "911d794551ef3b64b20e088f3532f0dfeca07fe3"], "tactical-ops-src/ui/CampaignC1.tsx": ["M", "7d00b73aa72945d2b366bb9741d10d4947d95020"], "tactical-ops-src/ui/LastHowl.tsx": ["M", "39dc72428d18c50508db5d8b501a00fbe2a30183"], "tactical-ops-src/ui/LegacyChapterRecovery.tsx": ["A", "2672d7ea6d29092b59f72a3a8898f030350e892a"], "tactical-ops-src/ui/combatPresentation/RC4Atlas.tsx": ["A", "882e339ee029f482701263b4e2334ca61aa15147"], "tactical-ops-src/ui/combatPresentation/atlas.ts": ["A", "06bffd2f15abef7c8000deab837e6cbdc86a1bb1"], "tactical-ops-src/ui/combatPresentation/motion.ts": ["A", "c1d1a47395085a61fd6f2aae770046071229421a"], "tactical-ops-src/ui/combatPresentation/observer.test.mjs": ["A", "94651133fe8013d16ac442a22c5cf0ef55dabf7e"], "tactical-ops-src/ui/combatPresentation/observer.ts": ["A", "3f728c3b35adbbc0232a6e17064d1351809444a9"], "tactical-ops-src/ui/combatPresentation/rc4AtlasManifest.json": ["A", "4532d3c7fb21f20c4244d171f6d959c4ca340c83"], "tactical-ops-src/ui/firstRewardOpportunity.ts": ["A", "1219dc26bbbd05efbaaa70f9e4aae17c4d6800f7"], "tactical-ops-src/ui/returnPurpose.ts": ["M", "87c69621c5f2b400b5eb2c4fe45fcd250cb87b62"], "tactical-ops-src/ui/signalAtlas/SignalAtlas.tsx": ["M", "869b8f7a272ab2b80f19187f2e87d06a5458ef66"], "tactical-ops-src/ui/signalAtlas/SpecializationAtlas.tsx": ["M", "c2bf71db2cd20bc15767b799bbe1293673e5d876"], "tactical-ops-src/version.ts": ["M", "b44ec2b5d0500d7b965085f4e30969da18bbe9fd"], "tools/combat_presentation_qa/README.md": ["A", "4eb6558c994083d1adb5a1865e9b6377c7b8e5b7"], "tools/combat_presentation_qa/verify_ab.mjs": ["A", "85ab112ceebefebc317af99d670f4667ad45b9b1"], "tools/combat_presentation_qa/verify_survival_motion.mjs": ["A", "e79cf032b61363b6fb9059904850d82b2874957c"], "tools/final_rc_css_profile.mjs": ["M", "7460e426aa3f15b8537ae62b7fc23e2c838a7006"], "tools/fixtures/campaign-resume-rc2/README.md": ["A", "3b211accba148b0ceea5ed79a5aa941378b85a09"], "tools/fixtures/campaign-resume-rc2/devfresh-abandon.json": ["A", "a5dad6a2235af6b75266d6901cc929961d7d4ed5"], "tools/fixtures/campaign-resume-rc2/devfresh-before.json": ["A", "426190dc7825bc494d8fa05af01a689ad2958aa6"], "tools/fixtures/campaign-resume-rc2/devfresh-open.json": ["A", "6300463f86e9fda3731410d18707a78816341676"], "tools/fixtures/campaign-resume-rc2/survival-before.json": ["A", "67eb23bd576661a2994e6b555be2d7b8db36e82f"], "tools/fixtures/campaign-resume-rc2/survival-dead-air-ready.json": ["A", "8b46f5829314aa4b52ed3e9b8122ae0b5cb2392e"], "tools/fixtures/campaign-resume-rc2/survival-settle.json": ["A", "b572bc6e05512571afa41c4ed3fbe6a3fe8ef60f"], "tools/fixtures/campaign-resume-rc2/survival-terminal.json": ["A", "0c86235150f5c816ca3579ed4fcbe91eb6f6806c"], "tools/fixtures/combat-presentation/README.md": ["A", "dfc62bcfb099c0770f2105e5fafbb7116e144a45"], "tools/fixtures/combat-presentation/dead-air-direct.json": ["A", "99d9c1186e705c8b70ae2dae9a11d2d786139583"], "tools/fixtures/combat-presentation/dead-air-staged.json": ["A", "30beacf54f97c6d3cbf069b0c2bd9567269b611b"], "tools/fixtures/combat-presentation/export_dead_air.py": ["A", "c374614485d4f8b18c162c3ea58972095d8c4182"], "tools/fixtures/combat-presentation/export_survival.py": ["A", "65a5b54fa0cec53521432fa1e74f699a09c0d752"], "tools/fixtures/combat-presentation/field-survival.json": ["A", "468adc85c6de1578a5f40421487b7c2e85dfe019"], "tools/verify_campaign_progression_resume_p0_provenance.mjs": ["A", "9f590c8a56bbc98d53b6b099eb6797a17cfcd966"], "tools/verify_first_session_atlas_map_browser.mjs": ["A", "aa1fb28cb9aa0b417192092dcd581efc5e42cca1"], "tools/verify_first_session_closure_v1_provenance.mjs": ["A", "d072e7141b236ca841bc65373b91ffa600423c77"], "tools/verify_first_session_hub_pets_v1.mjs": ["A", "959829a6c7ed5cc0774872833a2d33e2d7949b97"], "tools/verify_first_session_reward_handoff_browser.mjs": ["A", "ccad698e0d0b2811c2f366f3fccec47eea01b0b8"], "tools/verify_op03_rc2_exact_dto_browser.mjs": ["A", "65539901383eed8d96b41bf92a1305ba4931a0cd"], "tools/verify_scout_guidance_p2.js": ["M", "ae7272f79a9586952f18778621cd6f0220ae26a0"], "tools/verify_tactical_battlefield_p5_browser.mjs": ["M", "63ed690994df0c7614f76110ee0bb2762febe848"], "tools/verify_tactical_combat_motion_v2_provenance.mjs": ["A", "150cdb68e1f2c2d6f7d2b7280cdcd6a0d8b272b4"], "tools/verify_tactical_signal_atlas_default_browser.mjs": ["M", "899ab60da980cb7aba548c30156f14a500dde54c"], "tools/verify_tactical_targeting_miss_browser.mjs": ["A", "48a6aea6d061eab131fd5d902f5c019a7a9c3974"]};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
function dispatchBlock(hash){
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyCandidate}=await import('./${HELPER.slice(6)}');
 verifyCandidate(expected);process.exit(0);
}
`;
}
export function verifyCandidate(expectedHelper){
  assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
  git("merge-base","--is-ancestor",BASE,"HEAD");
  const expected=[...Object.entries(approved).map(([path,[kind]])=>kind+"\t"+path),"A\t"+HELPER,"M\t"+OWNER].sort();
  assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),expected);
  for(const [path,[,sha]] of Object.entries(approved)){
    assert.equal(git("rev-parse","HEAD:"+path),sha,path);
    assert.equal(git("hash-object","--path="+path,path),sha,path);
  }
  const original=git("show",BASE+":"+OWNER);
  assert.equal(original.split(ANCHOR).length,2);
  const exact=original.replace(ANCHOR,dispatchBlock(expectedHelper)+ANCHOR);
  assert.equal(git("show","HEAD:"+OWNER),exact);
  assert.equal(readFileSync(OWNER,"utf8").trim(),exact);
  git("diff","--exit-code","HEAD","--");
  assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json","tactical-ops-src","js","css","tools","images/tactical_ops","assets",".github/workflows","docs"),"");
  const temp=mkdtempSync(join(tmpdir(),"campaign-resume-history-")),checkout=join(temp,"accepted");
  try{
    git("worktree","add","--detach",checkout,BASE);
    execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
  }finally{
    try{git("worktree","remove","--force",checkout);}finally{rmSync(temp,{recursive:true,force:true});}
  }
  console.log("PASS Integrated Production RC1 exact scope and unchanged accepted Premium V3 provenance");
}
