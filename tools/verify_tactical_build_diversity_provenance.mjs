/** Pin tactical_build_diversity and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="042cc6b04fd40fa51cef6a3be2eb96e141e3195b", TREE="21b02eb7613833d3eacceb0e84271bf358af6e8c";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_tactical_build_diversity_provenance.mjs";
const ANCHOR="/* tools/verify_companion_duel_clarity_provenance.mjs */";
const approved={
  ".github/workflows/tactical-build-diversity-v1.yml": [
    "A",
    "b68cd70d8f75e07a209b2ecfb1ddf241fbeacd5a"
  ],
  "tools/tactical-build-diversity/README.md": [
    "A",
    "e0a5e4f025de390b31e81530855862d1158f915b"
  ],
  "tools/tactical-build-diversity/fixtures.ts": [
    "A",
    "01e24856b89649c5aee057d554cb3bb68fb93d8a"
  ],
  "tools/tactical-build-diversity/matrix.mjs": [
    "A",
    "302ca518002a6a7403609279406fca8b79f426a5"
  ],
  "tools/tactical-build-diversity/play.mjs": [
    "A",
    "2e03126357a8a2ad1867dfa3f0bdf94c7826fb5c"
  ],
  "tools/tactical-build-diversity/replay.mjs": [
    "A",
    "e7b15c7eb2c7e35283adf86623254ab29b0d2f18"
  ],
  "tools/tactical-build-diversity/verify.mjs": [
    "A",
    "47c307b9042b79bfa7aaf9ead68474be9dc89901"
  ],
  "tools/tactical-build-diversity/worker.mjs": [
    "A",
    "cd041f1c86a3e0292d89963f2f4696237c72748f"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyTacticalBuildDiversity}=await import('./${HELPER.slice(6)}');
 verifyTacticalBuildDiversity(expected);process.exit(0);
}
`;}
export function verifyTacticalBuildDiversity(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"tactical_build_diversity-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS tactical_build_diversity scope and unchanged release history");
}
