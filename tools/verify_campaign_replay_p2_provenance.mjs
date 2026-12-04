/** Pin the Phase 2 delta, then run the accepted Phase 1, Origin and older checks untouched. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="4a100dbb352b4bb6161f5943aee3d2fc5c04bd68";
const BASE_TREE="13bb5d78581b6fa2531366f618f954af729c4644";
const OWNER="tools/verify_tactical_premium_integration.mjs";
const HELPER="tools/verify_campaign_replay_p2_provenance.mjs";
const ANCHOR="/* tools/verify_campaign_ladder_p1_provenance.mjs */";
const approved={
  ".github/workflows/campaign-replay-p2.yml": [
    "A",
    "7e3f86e48db9816012fb46b994a7f29df7070d14"
  ],
  "js/boot_loaders.js": [
    "M",
    "3f62de9b7f57bace1f889d4dc0b56159c4761422"
  ],
  "js/campaign_replay_model.js": [
    "A",
    "d3e4fa04479ea509cc7d13ed143390c1e4e7552f"
  ],
  "js/reward_guide_shell.js": [
    "M",
    "e6506263928d8962e9fad24416ccaaaeca1cce78"
  ],
  "js/reward_guide_v1.js": [
    "M",
    "f02b54f6ab3a968a28864a7fc87a1a2cf1e25288"
  ],
  "js/tactical_ops.js": [
    "M",
    "b9fd4efe9dfa53bc8bec7ff50b0c8efc629c50ec"
  ],
  "tactical-ops-src/host/campaignC11.ts": [
    "M",
    "6910d8c7b014831832a4dc767d308a63c1c1d15c"
  ],
  "tactical-ops-src/host/campaignReplay.ts": [
    "A",
    "ac0b5c5300634c0f6dc463f8679e07722ef35aec"
  ],
  "tactical-ops-src/host/foundationProgression.ts": [
    "M",
    "7e239b9c75811553f794b6d9cb8811df5c9487b0"
  ],
  "tactical-ops-src/store/battleStore.ts": [
    "M",
    "f4bb78b3b5105f1daf7cbe538288172231836a06"
  ],
  "tactical-ops-src/styles.ts": [
    "M",
    "69deea295779dbe813bc3fd147c81f45e7b0aecd"
  ],
  "tactical-ops-src/ui/App.tsx": [
    "M",
    "8ffdd36f0ae22b87acbfd60dd7716764330a5b2d"
  ],
  "tactical-ops-src/ui/Battle.tsx": [
    "M",
    "eca880bd4a94b1e45130d01aedcbe014e5989ec2"
  ],
  "tactical-ops-src/ui/CampaignOrigin.tsx": [
    "M",
    "e73c23175d992bae8fc8fafed768412c46a9221d"
  ],
  "tactical-ops-src/ui/CampaignReplay.tsx": [
    "A",
    "b8ec3a85049534c82c2fe2d2c721663df71c81b0"
  ],
  "tactical-ops-src/ui/StoryResultView.tsx": [
    "M",
    "6688ac9224d04440b3ce2d819a61b7e196a5fd6d"
  ],
  "tactical-ops-src/ui/campaignReplay.css": [
    "A",
    "89602e0d884fbeb46e67ef6da530d73e4fafc226"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "a0e874fa5f4d4ecf94ce3f067e8217057003fead"
  ],
  "tools/final_rc_css_profile.mjs": [
    "M",
    "4d1a56b14900b85a79d5746c05bf19a1dd6a616e"
  ],
  "tools/verify_campaign_replay_browser.mjs": [
    "A",
    "d59ea8a02f4fa8163de9f1f6ff6b7f6f471df9cc"
  ],
  "tools/verify_campaign_replay_transport.mjs": [
    "A",
    "0625f10c02bb99eb5df475db9eaf5a19a44d7ee9"
  ],
  "tools/verify_reward_guide_browser.mjs": [
    "M",
    "7ce487bf6f1a9c9042a825b197af669daf28bc6b"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function dispatchBlock(hash){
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
  assert.equal(git("rev-parse",BASE+"^{tree}"),BASE_TREE);
  git("merge-base","--is-ancestor",BASE,"HEAD");
  const expected=[...Object.entries(approved).map(([path,[kind]])=>kind+"\t"+path),"A\t"+HELPER,"M\t"+OWNER].sort();
  assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),expected);
  for(const [path,[,sha]] of Object.entries(approved)){
    assert.equal(git("rev-parse","HEAD:"+path),sha,path);
    assert.equal(git("hash-object","--path="+path,path),sha,path);
  }
  const original=git("show",BASE+":"+OWNER);
  assert.equal(original.split(ANCHOR).length,2);
  const dispatcher=original.replace(ANCHOR,dispatchBlock(expectedHelper)+ANCHOR);
  assert.equal(git("show","HEAD:"+OWNER),dispatcher);
  assert.equal(readFileSync(OWNER,"utf8").trim(),dispatcher);
  git("diff","--exit-code","HEAD","--");
  assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","tactical-ops-src","js","css","tools","images/tactical_ops","assets",".github/workflows","docs"),"");
  const temp=mkdtempSync(join(tmpdir(),"campaign-replay-history-")),checkout=join(temp,"accepted");
  try{
    git("worktree","add","--detach",checkout,BASE);
    execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
  }finally{
    try{git("worktree","remove","--force",checkout);}finally{rmSync(temp,{recursive:true,force:true});}
  }
  console.log("PASS Phase 2 exact scope and unchanged accepted Phase 1 provenance");
}
