/** Strict Phase 2 successor: exact candidate files and unchanged historical proof. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="755adae2eee97a9e43036a5fda2a9e981282918b", TREE="b70bf6640954b3822180c36542ff0025810aa0af";
const OWNER="tools/verify_tactical_premium_integration.mjs";
const HELPER="tools/verify_first_session_closure_v1_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_premium_experience_v3_provenance.mjs */";
const approved={
  "tools/verify_tactical_signal_atlas_default_browser.mjs": ["M","899ab60da980cb7aba548c30156f14a500dde54c"],
  ".github/workflows/first-session-closure-v1.yml": [
    "A",
    "0db17faa4b3986f0e2fe7a941bc989a0e36bc737"
  ],
  "docs/FIRST_SESSION_CLOSURE_V1.md": [
    "A",
    "762331c4d03e956c9ef0e9837d896d1ebe5e5641"
  ],
  "index.html": [
    "M",
    "d99bcd80c4d0cb66100ac19840aee5acc98b1b30"
  ],
  "js/boot_loaders.js": [
    "M",
    "32e18ecd93e29f748cb201cc7c03f0e55e5b96ba"
  ],
  "js/callsign.js": [
    "M",
    "44c2079b97781d0c3e9a6fdbc1617c637e26b319"
  ],
  "js/dojo.js": [
    "M",
    "5e4c5fe55a99f706dd43451b88c350f37a936fd4"
  ],
  "js/hub_premium.js": [
    "M",
    "14391be10e1d227706e60c95bf9ec3255c82c657"
  ],
  "js/mypets.js": [
    "M",
    "6e93efa52639c2a3b23b89b05f33b5e72b07f17b"
  ],
  "js/onboarding.js": [
    "M",
    "8623218805f79667a2bb70705aa2c84faad74002"
  ],
  "js/scout_guidance_p2.js": [
    "M",
    "7db463e029064e79bff19fe097a061cb4b1e47ac"
  ],
  "js/story_delivery.js": [
    "M",
    "74327d06d9c6d1938e1c8b9799577455f63a2e16"
  ],
  "js/tactical_ops.js": [
    "M",
    "29ffabad86e024c8d4d64e1718eee6841cc84208"
  ],
  "map.json": [
    "M",
    "fbdea3a873e0d456e2a25809624bec17eb68b2d4"
  ],
  "tactical-ops-src/data/onboarding.ts": [
    "M",
    "d1ada683d56fe2d89887321b32fefd1473516603"
  ],
  "tactical-ops-src/host/bootstrap.ts": [
    "M",
    "969a67a4fa5c06efa11dabbcd68acf62e5c4486a"
  ],
  "tactical-ops-src/host/foundationProgression.ts": [
    "M",
    "1a593e880d552bed64a130ff35035d37aaef0e69"
  ],
  "tactical-ops-src/store/battleStore.ts": [
    "M",
    "f7613d17c056db16f7dcf1555c2261af0bda7b10"
  ],
  "tactical-ops-src/ui/App.tsx": [
    "M",
    "3376cf9d2fed10716ab179152571ae8aabe697e1"
  ],
  "tactical-ops-src/ui/Battle.tsx": [
    "M",
    "fb4a35a15273e97b8cec36800d16df4fcd229b28"
  ],
  "tactical-ops-src/ui/firstRewardOpportunity.ts": [
    "A",
    "1219dc26bbbd05efbaaa70f9e4aae17c4d6800f7"
  ],
  "tactical-ops-src/ui/returnPurpose.ts": [
    "M",
    "c45bcb951fa850ab6f272cf4cffe65b474de72ef"
  ],
  "tactical-ops-src/ui/signalAtlas/SignalAtlas.tsx": [
    "M",
    "869b8f7a272ab2b80f19187f2e87d06a5458ef66"
  ],
  "tactical-ops-src/ui/signalAtlas/SpecializationAtlas.tsx": [
    "M",
    "c2bf71db2cd20bc15767b799bbe1293673e5d876"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "e0bb65dd0bcd868df8e3e5d01227a58b90f3c7fa"
  ],
  "tools/final_rc_css_profile.mjs": [
    "M",
    "c502a3b5a0eef96d24bbeb0094e50ed5691555fd"
  ],
  "tools/verify_first_session_atlas_map_browser.mjs": [
    "A",
    "aa1fb28cb9aa0b417192092dcd581efc5e42cca1"
  ],
  "tools/verify_first_session_hub_pets_v1.mjs": [
    "A",
    "959829a6c7ed5cc0774872833a2d33e2d7949b97"
  ],
  "tools/verify_first_session_reward_handoff_browser.mjs": [
    "A",
    "ccad698e0d0b2811c2f366f3fccec47eea01b0b8"
  ],
  "tools/verify_scout_guidance_p2.js": [
    "M",
    "ae7272f79a9586952f18778621cd6f0220ae26a0"
  ],
  "tools/verify_tactical_battlefield_p5_browser.mjs": [
    "M",
    "63ed690994df0c7614f76110ee0bb2762febe848"
  ],
  "tools/verify_tactical_targeting_miss_browser.mjs": [
    "A",
    "48a6aea6d061eab131fd5d902f5c019a7a9c3974"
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
  const temp=mkdtempSync(join(tmpdir(),"campaign-resume-history-")),checkout=join(temp,"accepted");
  try{
    git("worktree","add","--detach",checkout,BASE);
    execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
  }finally{
    try{git("worktree","remove","--force",checkout);}finally{rmSync(temp,{recursive:true,force:true});}
  }
  console.log("PASS First Session Closure RC2 exact scope and unchanged accepted Premium V3 provenance");
}
