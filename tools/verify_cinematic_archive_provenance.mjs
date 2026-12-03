/** Verify the exact candidate delta and run accepted historical checks unchanged. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="dc0ccf124f77dc9da54fbf3ceeea2020bbf9097e", BASE_TREE="3fa861e8d42064b7f500ea8e972c20bc0a522c43";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_cinematic_archive_provenance.mjs", ANCHOR="/* CAMPAIGN_C1_NARRATIVE_START */";
const approved={
  "docs/CAMPAIGN_CINEMATIC_ARCHIVE_V1.md": [
    "A",
    "618c51cd34192b953b7134927ba6d5b6e9ed3746"
  ],
  "images/tactical_ops/presentation/campaign/op03/cinematics/01_Cold_Approach.mp4": [
    "D",
    null
  ],
  "images/tactical_ops/presentation/campaign/op03/cinematics/02_Unverified_Record.mp4": [
    "D",
    null
  ],
  "js/boot_loaders.js": [
    "M",
    "032037ccc76727f21084c6e35ae5a8e1b539847a"
  ],
  "js/level_up_monitor_v2.js": [
    "M",
    "bf0501082ced7ca1f4aa0477054c2384b5416146"
  ],
  "js/tactical_ops.js": [
    "M",
    "544f48d6c89823378e7361ac0aa9247751343d37"
  ],
  "tactical-ops-src/data/op03Narrative.ts": [
    "M",
    "ecbd75e03b39bef3618c8c522067499c023793c0"
  ],
  "tactical-ops-src/host/cinematicMedia.ts": [
    "A",
    "1b898ab6d947660394f0c2c3b37f9e40d2f74bc6"
  ],
  "tactical-ops-src/ui/CampaignC1.tsx": [
    "M",
    "e92f56956eb1a708ee53cb54b698b632c8523295"
  ],
  "tactical-ops-src/ui/CinematicArchive.tsx": [
    "A",
    "848b9bca1b4535ed18aa4ff8a295c37a89b5ba61"
  ],
  "tactical-ops-src/ui/OP03Cinematic.tsx": [
    "M",
    "8a40f4849f0d3af343e9098ca2b88db703c45453"
  ],
  "tactical-ops-src/ui/op03Cinematic.css": [
    "M",
    "98b741d15c44e69f31f5933591ee29a67a64f055"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "e22df3b18c76509d729ac5ce675dcbf3de5e84fa"
  ],
  "tools/final_rc_css_profile.mjs": [
    "M",
    "df427c751b329adc27cb927e984120568fae4783"
  ],
  "tools/verify_campaign_c1_visual_browser.mjs": [
    "M",
    "b396de9478d6868759eed8a2fb47e5f81f95c35e"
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
  const expected=[...Object.entries(approved).map(([path,[status]])=>status+"\t"+path),"A\t"+HELPER,"M\t"+OWNER].sort();
  assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),expected);
  for(const [path,[status,hash]] of Object.entries(approved)){
    if(status!=="D"){
      assert.equal(git("rev-parse","HEAD:"+path),hash,path);
      assert.equal(git("hash-object","--path="+path,path),hash,path);
    }
  }
  const original=git("show",BASE+":"+OWNER);
  assert.equal(original.split(ANCHOR).length,2);
  const dispatcher=original.replace(ANCHOR,dispatchBlock(expectedHelper)+ANCHOR);
  assert.equal(git("show","HEAD:"+OWNER),dispatcher);
  assert.equal(readFileSync(OWNER,"utf8").trim(),dispatcher);
  git("diff","--exit-code","HEAD","--");
  assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","tactical-ops-src","js","css","tools","images/tactical_ops","assets",".github/workflows","docs"),"");
  const temp=mkdtempSync(join(tmpdir(),"campaign-history-")),check=join(temp,"accepted");
  try{
    git("worktree","add","--detach",check,BASE);
    execFileSync(process.execPath,[OWNER],{cwd:check,stdio:"inherit"});
  }finally{try{git("worktree","remove","--force",check);}finally{rmSync(temp,{recursive:true,force:true});}}
  console.log("PASS candidate delta and unchanged historical provenance: "+HELPER);
}
