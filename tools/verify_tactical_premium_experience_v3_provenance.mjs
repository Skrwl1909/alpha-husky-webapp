/** Strict Phase 2 successor: exact candidate files and unchanged historical proof. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="74e90ce761be6530abadb7a98ee201390a446911", TREE="eacbd585fad139f185af8abb2bcfeccd3ea771e6";
const OWNER="tools/verify_tactical_premium_integration.mjs";
const HELPER="tools/verify_tactical_premium_experience_v3_provenance.mjs";
const ANCHOR="/* tools/verify_campaign_replay_p2_provenance.mjs */";
const approved={
  ".github/workflows/tactical-premium-experience-v3.yml": [
    "A",
    "9ffa459db3b445e61ce3e2716cb0922ec11ae01f"
  ],
  "docs/tactical-premium-v3/README.md": [
    "A",
    "7be5c618adc21780c6868327d19a1236597f3561"
  ],
  "docs/tactical-premium-v3/RELEASE_ACCEPTANCE_PL.md": [
    "A",
    "93e73db6752e47f2daa64f8ed57eb90a8e0e4918"
  ],
  "js/boot_loaders.js": [
    "M",
    "3a3c6924b53f529b7c08fec08130659c19cbdbdd"
  ],
  "js/tactical_ops.js": [
    "M",
    "3cb510b40fc343faac36c047ef16a65aa19c9f95"
  ],
  "tactical-ops-src/host/campaignC1.ts": [
    "M",
    "43406cb07d98a03c592bcfc24a176e32b13be159"
  ],
  "tactical-ops-src/styles.ts": [
    "M",
    "368f8cef9ac36c80e1f4884dc11685ca10fb0832"
  ],
  "tactical-ops-src/ui/App.tsx": [
    "M",
    "679e41de8a81e9e4d909d132d200a5efaf6e4c34"
  ],
  "tactical-ops-src/ui/Battle.tsx": [
    "M",
    "048d6e7ff0c05e59147a73516dd5dcff86392d2b"
  ],
  "tactical-ops-src/ui/CampaignC1.tsx": [
    "M",
    "3ce629996ff2a156a43d98268503b95e3f190e04"
  ],
  "tactical-ops-src/ui/CampaignC11.tsx": [
    "M",
    "c37c697d45444b30ce7b63f6ef21415ec6cdce93"
  ],
  "tactical-ops-src/ui/CampaignLadder.tsx": [
    "M",
    "4bfe9c3342668aeb3d3e9567e5dbaa41fcd75e93"
  ],
  "tactical-ops-src/ui/CampaignReplay.tsx": [
    "M",
    "68fbeb9a4688f8dd5c4296486a7add4eefa93913"
  ],
  "tactical-ops-src/ui/CampaignTransmission.tsx": [
    "M",
    "68b14260a2125fc1689f9a4ea874a374a3f86850"
  ],
  "tactical-ops-src/ui/CinematicArchive.tsx": [
    "M",
    "0890fa836be1fa4546178d9be28fcc3efb6c61be"
  ],
  "tactical-ops-src/ui/FieldOpResults.tsx": [
    "M",
    "7d5658c04a33dd3e50d671878b26023723be8046"
  ],
  "tactical-ops-src/ui/OperationPresentation.tsx": [
    "A",
    "f8e87d57db4dc455dea2c474033d15ad7abbc526"
  ],
  "tactical-ops-src/ui/StoryResultView.tsx": [
    "M",
    "c8f522bdac672ff56d31c2d1bc33671117717191"
  ],
  "tactical-ops-src/ui/WarTableCommand.tsx": [
    "A",
    "dbd51ef61d0d724bea2fa254330c231b6afa7052"
  ],
  "tactical-ops-src/ui/WarTableVisual.tsx": [
    "M",
    "63a314bfe21e48dd5dff1ec3031ee43ed7627f90"
  ],
  "tactical-ops-src/ui/campaignLadder.css": [
    "M",
    "9e3fd4a456194ae9a4dc4135dcf9b454f7894cf1"
  ],
  "tactical-ops-src/ui/campaignTransmission.css": [
    "M",
    "3b56cf008c7d78788bb945e3b8f94f56fe4ab4bb"
  ],
  "tactical-ops-src/ui/combatHudV3.css": [
    "A",
    "92d9d17489a96241c82b41ab4e26729ba19efe6d"
  ],
  "tactical-ops-src/ui/operationV3.css": [
    "A",
    "65aecaa0adb857068ef943942a2f06f5f43c65dd"
  ],
  "tactical-ops-src/ui/warTableVisual.css": [
    "M",
    "ed91b718e4a907dc60f8e5c8df19a64e37c30bfe"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "1fccd856c702a9fb52ee4c1f5bda090c68060889"
  ],
  "tools/final_rc_css_profile.mjs": [
    "M",
    "338a4299acef9c5762e4d8e86d45bc75c5600880"
  ],
  "tools/fixtures/premium-v3/devfresh-open.json": [
    "A",
    "6300463f86e9fda3731410d18707a78816341676"
  ],
  "tools/fixtures/premium-v3/field-survival.json": [
    "A",
    "67eb23bd576661a2994e6b555be2d7b8db36e82f"
  ],
  "tools/fixtures/premium-v3/survival-dead-air-ready.json": [
    "A",
    "8b46f5829314aa4b52ed3e9b8122ae0b5cb2392e"
  ],
  "tools/fixtures/premium-v3/survival-settle.json": [
    "A",
    "b572bc6e05512571afa41c4ed3fbe6a3fe8ef60f"
  ],
  "tools/verify_campaign_c11_browser.mjs": [
    "M",
    "5b5fc22f3e62628414f11904b0a8235901315fe9"
  ],
  "tools/verify_campaign_c1_visual_browser.mjs": [
    "M",
    "3d80b12fa2d750d9b585445416bdd25d9f3c1961"
  ],
  "tools/verify_campaign_cinematic_v2_browser.mjs": [
    "M",
    "759feac98b2e6d780b7a8dd9772f4dbc47e0ca43"
  ],
  "tools/verify_campaign_ladder_browser.mjs": [
    "M",
    "0fe60b807a2505b926f922e83de835c2496e62c2"
  ],
  "tools/verify_campaign_replay_browser.mjs": [
    "M",
    "c8fbdc3e90bdd2f2ff055bb1ac94461fed33d78f"
  ],
  "tools/verify_campaign_transmission_browser.mjs": [
    "M",
    "be0c8dd0c332d5d336cf0d71e5485981b8ff5c5b"
  ],
  "tools/verify_field_op_results_premium.mjs": [
    "M",
    "e090c414a7a1b91714edb1c234a48817a969d406"
  ],
  "tools/verify_premium_v3_combat_hud.mjs": [
    "A",
    "c89100ac4e9b6b21f201598d6a892b5e8c24479b"
  ],
  "tools/verify_tactical_counterstrike_browser.mjs": [
    "M",
    "8446e7508c28f42763e965e1e4df0752534e1dac"
  ],
  "tools/verify_tactical_depth01_browser.mjs": [
    "M",
    "ce10e195a82b99f50cc3717872ac530cb2ea4a34"
  ],
  "tools/verify_tactical_field_contracts_browser.mjs": [
    "M",
    "e0a17fa7a9c1c89e8b7fc689670ba4f680a3872e"
  ],
  "tools/verify_tactical_g1_browser.mjs": [
    "M",
    "b374ccfae9d748db5cd43800c038590bc2b9b098"
  ],
  "tools/verify_tactical_g3_browser.mjs": [
    "M",
    "b63e786f63cc3ac13252382221f393730f755a7f"
  ],
  "tools/verify_tactical_last_howl_browser.mjs": [
    "M",
    "e171c0f85b61024e3e8eb7e7e9dba21abb022c0c"
  ],
  "tools/verify_tactical_purpose_return_browser.mjs": [
    "M",
    "7c860569a44be92f4477ba19b17108880f4f31b1"
  ],
  "tools/verify_war_table_v3_browser.mjs": [
    "A",
    "a861f1ef83cbb882a10bb54d1fd9b15082d3aa3a"
  ],
  "tools/verify_wartable_visual_v2.mjs": [
    "M",
    "9f6056f8ab8f99d3f68b8ea7b13220eb31a80f22"
  ]
};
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
  const temp=mkdtempSync(join(tmpdir(),"premium-v3-history-")),checkout=join(temp,"accepted");
  try{
    git("worktree","add","--detach",checkout,BASE);
    execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
  }finally{
    try{git("worktree","remove","--force",checkout);}finally{rmSync(temp,{recursive:true,force:true});}
  }
  console.log("PASS Tactical Premium Experience V3 exact scope and unchanged accepted Phase 2 provenance");
}
