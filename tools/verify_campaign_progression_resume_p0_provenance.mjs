/** Strict Phase 2 successor: exact candidate files and unchanged historical proof. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="755adae2eee97a9e43036a5fda2a9e981282918b", TREE="b70bf6640954b3822180c36542ff0025810aa0af";
const OWNER="tools/verify_tactical_premium_integration.mjs";
const HELPER="tools/verify_campaign_progression_resume_p0_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_premium_experience_v3_provenance.mjs */";
const approved={
  ".github/workflows/tactical-premium-experience-v3.yml": [
    "M",
    "7834a9c67e3a3b22faa01b4230facd870740749b"
  ],
  "js/boot_loaders.js": [
    "M",
    "e3d02be9ed8fb2658c9be2d43fcb8b7543297bdc"
  ],
  "js/tactical_ops.js": [
    "M",
    "9176165eb2628ceb6ef0135af587b41b5406f17f"
  ],
  "tactical-ops-src/combat/lastHowlAuthority.ts": [
    "M",
    "134787324a1f17c46974a001e831afbc2a1db680"
  ],
  "tactical-ops-src/host/campaignC11.ts": [
    "M",
    "64ed1f44a934bcffb3147ae14e7a9ee133ff73a0"
  ],
  "tactical-ops-src/host/foundationProgression.ts": [
    "M",
    "44e58bcc3103a295799ec3858e8e148e9e18994c"
  ],
  "tactical-ops-src/store/battleStore.ts": [
    "M",
    "9b9b6a444699f0df4d24fee6f12daa58a7bd5486"
  ],
  "tactical-ops-src/ui/App.tsx": [
    "M",
    "53ecfe125c21840e03a49eddce238b3fabb1ac2a"
  ],
  "tactical-ops-src/ui/CampaignC1.tsx": [
    "M",
    "7d00b73aa72945d2b366bb9741d10d4947d95020"
  ],
  "tactical-ops-src/ui/LastHowl.tsx": [
    "M",
    "39dc72428d18c50508db5d8b501a00fbe2a30183"
  ],
  "tactical-ops-src/ui/LegacyChapterRecovery.tsx": [
    "A",
    "2672d7ea6d29092b59f72a3a8898f030350e892a"
  ],
  "tactical-ops-src/ui/returnPurpose.ts": [
    "M",
    "04c152a6db5f9a0377f741c977a5b71333bc488c"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "c4975465e3c99a406b655c82721f6b509000243a"
  ],
  "tools/final_rc_css_profile.mjs": [
    "M",
    "47598f63c298e5256371053062ad9db4a3099d9d"
  ],
  "tools/fixtures/campaign-resume-rc2/README.md": [
    "A",
    "3b211accba148b0ceea5ed79a5aa941378b85a09"
  ],
  "tools/fixtures/campaign-resume-rc2/devfresh-abandon.json": [
    "A",
    "a5dad6a2235af6b75266d6901cc929961d7d4ed5"
  ],
  "tools/fixtures/campaign-resume-rc2/devfresh-before.json": [
    "A",
    "426190dc7825bc494d8fa05af01a689ad2958aa6"
  ],
  "tools/fixtures/campaign-resume-rc2/devfresh-open.json": [
    "A",
    "6300463f86e9fda3731410d18707a78816341676"
  ],
  "tools/fixtures/campaign-resume-rc2/survival-before.json": [
    "A",
    "67eb23bd576661a2994e6b555be2d7b8db36e82f"
  ],
  "tools/fixtures/campaign-resume-rc2/survival-dead-air-ready.json": [
    "A",
    "8b46f5829314aa4b52ed3e9b8122ae0b5cb2392e"
  ],
  "tools/fixtures/campaign-resume-rc2/survival-settle.json": [
    "A",
    "b572bc6e05512571afa41c4ed3fbe6a3fe8ef60f"
  ],
  "tools/fixtures/campaign-resume-rc2/survival-terminal.json": [
    "A",
    "0c86235150f5c816ca3579ed4fcbe91eb6f6806c"
  ],
  "tools/verify_op03_rc2_exact_dto_browser.mjs": [
    "A",
    "65539901383eed8d96b41bf92a1305ba4931a0cd"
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
  console.log("PASS Campaign Progression & Resume P0 exact scope and unchanged accepted Premium V3 provenance");
}
