/** Strict Phase 2 successor: exact candidate files and unchanged historical proof. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="755adae2eee97a9e43036a5fda2a9e981282918b", TREE="b70bf6640954b3822180c36542ff0025810aa0af";
const OWNER="tools/verify_tactical_premium_integration.mjs";
const HELPER="tools/verify_tactical_combat_motion_v2_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_premium_experience_v3_provenance.mjs */";
const approved={
  ".github/workflows/tactical-combat-motion-v2.yml": [
    "A",
    "f96f3adb5ebcce01bb6ac4a9b4095056e79e6e1d"
  ],
  "docs/combat-presentation-foundation/MOTION_V2_RELEASE_PL.md": [
    "A",
    "468d3f115efc64d62ca023fb9ac5f7aa07798b33"
  ],
  "docs/combat-presentation-foundation/README.md": [
    "A",
    "ba2ecac9d028f30670364d997f0c847ae0ed3e8d"
  ],
  "images/tactical_ops/combat_presentation_rc4/alpha-hit.webp": [
    "A",
    "36561328ee36333acfa87b47eaee0a405845249f"
  ],
  "images/tactical_ops/combat_presentation_rc4/alpha-rend.webp": [
    "A",
    "60d48fc9bde197f7cc09f14ffede494bf5eec87b"
  ],
  "images/tactical_ops/combat_presentation_rc4/alpha-strike.webp": [
    "A",
    "914938aafa3c573fd5afef677f2ba12e69c77df2"
  ],
  "images/tactical_ops/combat_presentation_rc4/hound-bulwark-attack.webp": [
    "A",
    "8fda37c3cf3cdf0fe7617b351a9fee45030f4842"
  ],
  "images/tactical_ops/combat_presentation_rc4/hound-bulwark-down.webp": [
    "A",
    "982e220de958751f1b27323a007530000fa4d5e9"
  ],
  "images/tactical_ops/combat_presentation_rc4/hound-bulwark-hit.webp": [
    "A",
    "c104a14c2ef2a650df881807aacced3b4ba86656"
  ],
  "images/tactical_ops/combat_presentation_rc4/manifest.json": [
    "A",
    "4532d3c7fb21f20c4244d171f6d959c4ca340c83"
  ],
  "js/boot_loaders.js": [
    "M",
    "1ff3600feea97c5c6c28fdaa5ba6be38cf8dc36c"
  ],
  "js/tactical_ops.js": [
    "M",
    "696e9396cc959c140b8547ed2d91b903c3125cb4"
  ],
  "tactical-ops-src/host/production-entry.ts": [
    "M",
    "744946b7924482d224b8f50fc3ac972fbc63d187"
  ],
  "tactical-ops-src/store/battleStore.ts": [
    "M",
    "59c9c87bc5f057841c0ef969baffe9411d646758"
  ],
  "tactical-ops-src/ui/Battle.tsx": [
    "M",
    "9f5719731a621997add6cd9a9ed80236fc634600"
  ],
  "tactical-ops-src/ui/combatPresentation/RC4Atlas.tsx": [
    "A",
    "882e339ee029f482701263b4e2334ca61aa15147"
  ],
  "tactical-ops-src/ui/combatPresentation/atlas.ts": [
    "A",
    "2685253a911a6611ba7c5a1af0c3b72c0c29de5f"
  ],
  "tactical-ops-src/ui/combatPresentation/motion.ts": [
    "A",
    "c1d1a47395085a61fd6f2aae770046071229421a"
  ],
  "tactical-ops-src/ui/combatPresentation/observer.test.mjs": [
    "A",
    "94651133fe8013d16ac442a22c5cf0ef55dabf7e"
  ],
  "tactical-ops-src/ui/combatPresentation/observer.ts": [
    "A",
    "3f728c3b35adbbc0232a6e17064d1351809444a9"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "e708a4cb5394f7fe9e7b39224186187c44e48d17"
  ],
  "tools/combat_presentation_qa/README.md": [
    "A",
    "4eb6558c994083d1adb5a1865e9b6377c7b8e5b7"
  ],
  "tools/combat_presentation_qa/verify_ab.mjs": [
    "A",
    "4109e54bd7b354be7d7ea41a43ed9764f09f1300"
  ],
  "tools/combat_presentation_qa/verify_survival_motion.mjs": [
    "A",
    "e79cf032b61363b6fb9059904850d82b2874957c"
  ],
  "tools/final_rc_css_profile.mjs": [
    "M",
    "8e8430de168e96b5bc533a45f7349ab43f56743b"
  ],
  "tools/fixtures/combat-presentation/README.md": [
    "A",
    "dfc62bcfb099c0770f2105e5fafbb7116e144a45"
  ],
  "tools/fixtures/combat-presentation/dead-air-direct.json": [
    "A",
    "99d9c1186e705c8b70ae2dae9a11d2d786139583"
  ],
  "tools/fixtures/combat-presentation/dead-air-staged.json": [
    "A",
    "30beacf54f97c6d3cbf069b0c2bd9567269b611b"
  ],
  "tools/fixtures/combat-presentation/export_dead_air.py": [
    "A",
    "c374614485d4f8b18c162c3ea58972095d8c4182"
  ],
  "tools/fixtures/combat-presentation/export_survival.py": [
    "A",
    "65a5b54fa0cec53521432fa1e74f699a09c0d752"
  ],
  "tools/fixtures/combat-presentation/field-survival.json": [
    "A",
    "468adc85c6de1578a5f40421487b7c2e85dfe019"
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
  console.log("PASS Tactical Combat Motion V2 exact scope and unchanged accepted V3 provenance");
}
