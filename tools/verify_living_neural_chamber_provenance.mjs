/** Pin the complete Chamber release while keeping the Continuous Citadel audit immutable. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="06a80389f9dc915119604ba3219e96109f351bab", TREE="a15d850021f184cd75478879bcfca0da8535ee5f";
const HELPER="tools/verify_living_neural_chamber_provenance.mjs";
const OWNER="tools/verify_tactical_premium_integration.mjs";
const ANCHOR="/* tools/verify_continuous_citadel_provenance.mjs */";
const pinned={
  "images/tactical_ops/signal_atlas/v3/runtime/backgrounds/atlas_relay_chamber_v3_471.webp": [
    "A",
    "10886bb57d5d554d14656cd558c51fc74c74a8a5"
  ],
  "js/boot_loaders.js": [
    "M",
    "aab10b8fd4fb10271e51baf631ba395ec123674a"
  ],
  "js/tactical_ops.js": [
    "M",
    "f5da900e0c52b97b41b2caefe693e49dedb725c4"
  ],
  "tactical-ops-src/ui/signalAtlas/LivingNeuralChamber.tsx": [
    "A",
    "000d1b117b1653241ae76d31d510ab75b29b3eef"
  ],
  "tactical-ops-src/ui/signalAtlas/SpecializationAtlas.tsx": [
    "M",
    "d05333709d1512ee8c0317bf3ff4dbd99f49956a"
  ],
  "tactical-ops-src/ui/signalAtlas/specializationAtlas.css": [
    "M",
    "9d07b379ace5da8e136a5c9ee1c0a430016ab4eb"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "afc045720b8b540a1539ba0a036edbaafdfc2751"
  ],
  "tools/verify_signal_atlas_chamber_browser.mjs": [
    "A",
    "aa131f9e5fd2949626a6360d1d8dc7895f6ec1d6"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();

function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyLivingNeuralChamber}=await import('./${HELPER.slice(6)}');
 verifyLivingNeuralChamber(expected);process.exit(0);
}
`;}

export function verifyLivingNeuralChamberScope(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const files={...pinned,[HELPER]:["A",expectedHelper]};
 const names=[...Object.entries(files).map(([p,[status]])=>status+"\t"+p),"M\t"+OWNER].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),names);
 for (const [path,[,blob]] of Object.entries(files)) {
   assert.equal(git("rev-parse","HEAD:"+path),blob,path);
   assert.equal(git("hash-object","--path="+path,path),blob,path);
 }
 const previous=git("show",BASE+":"+OWNER);
 assert.equal(previous.split(ANCHOR).length,2);
 const dispatch=previous.replace(ANCHOR,block(expectedHelper)+ANCHOR);
 assert.equal(git("show","HEAD:"+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,"utf8").trim(),dispatch);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json","world-map-v3",
   "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
 console.log("PASS Living Neural Chamber: sealed scope and replacement assets; all mechanics and other releases unchanged");
}
export function verifyLivingNeuralChamber(expectedHelper) {
 verifyLivingNeuralChamberScope(expectedHelper);
 const folder=mkdtempSync(join(tmpdir(),"living-neural-chamber-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--quiet","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS immutable Continuous Citadel release provenance");
}
