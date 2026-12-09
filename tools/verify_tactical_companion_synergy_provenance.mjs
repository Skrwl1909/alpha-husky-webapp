/** Pin tactical_companion_synergy and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="a9c5b26f1a2c8ad7c1b5a30a5361ba394f343bad", TREE="f55026f9327a97d72408952a51eaccb0a3a5d3ed";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_tactical_companion_synergy_provenance.mjs";
const ANCHOR="/* tools/verify_companion_evolution_receipt_provenance.mjs */";
const approved={
  ".github/workflows/tactical-build-diversity-v1.yml": [
    "M",
    "cdc5a619a80d0bc7a8f1ae90934b712d6c8758c2"
  ],
  "tools/tactical-build-diversity/play.mjs": [
    "M",
    "a2c11a87d7c63adbce758bd0824e921adb13e77d"
  ],
  "tools/tactical-companion-synergy/README.md": [
    "A",
    "dc612f19834dfb3db62b93c88012f2a3885de0de"
  ],
  "tools/tactical-companion-synergy/compare.mjs": [
    "A",
    "bfed65af703c8f1a4671e42816fc6ba1e3b9308a"
  ],
  "tools/tactical-companion-synergy/play.mjs": [
    "A",
    "45c49aaf46a0d6508df3aca4e54a2adc1c5a3ec3"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyTacticalCompanionSynergy}=await import('./${HELPER.slice(6)}');
 verifyTacticalCompanionSynergy(expected);process.exit(0);
}
`;}
export function verifyTacticalCompanionSynergy(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const files={...approved,[HELPER]:["A",expectedHelper]};
 const expected=[...Object.entries(files).map(([p,[status]])=>status+"\t"+p),"M\t"+OWNER].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),expected);
 for(const [path,[,hash]] of Object.entries(files)){
   assert.equal(git("rev-parse","HEAD:"+path),hash,path);
   assert.equal(git("hash-object","--path="+path,path),hash,path);
 }
 const earlier=git("show",BASE+":"+OWNER);
 assert.equal(earlier.split(ANCHOR).length,2);
 const dispatch=earlier.replace(ANCHOR,block(expectedHelper)+ANCHOR);
 assert.equal(git("show","HEAD:"+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,"utf8").trim(),dispatch);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json",
   "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
 const folder=mkdtempSync(join(tmpdir(),"tactical_companion_synergy-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS tactical_companion_synergy scope and unchanged release history");
}
