/** Pin tactical_arena_competition_phase_b and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="a8091ba8a9c97d1315a900b8a74a761f0b2df47d", TREE="5c39e486f5cdf9e705c1a027bc5df6b1dc37e18a";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_tactical_arena_competition_phase_b_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_arena_battlefield_clarity_provenance.mjs */";
const approved={
  "css/tactical_arena_v1.css": [
    "M",
    "2d894d36f9ca84a4594736c8a328456987af26d8"
  ],
  "docs/tactical-arena-competition-phase-b.md": [
    "A",
    "269b49aea44a0d9976d29f7a75c17a8b1efccc32"
  ],
  "js/boot_loaders.js": [
    "M",
    "944922f4c50e54ed5f258cf5f2084b15f6c5fd63"
  ],
  "js/tactical_ops.js": [
    "M",
    "caf1b187442966d49061c760f7c1113ab7e5a4dd"
  ],
  "tactical-ops-src/host/tacticalArena.ts": [
    "M",
    "0ce10428e5cd9d7dd04041b23032c3bd540bc5a1"
  ],
  "tactical-ops-src/ui/TacticalArena.tsx": [
    "M",
    "957ca52b1443d3f5dca72b5fa3d46dd54ce823a9"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "5aa704a56887b9aa48652ca1681b91281c3aa4ea"
  ],
  "tools/verify_tactical_arena_browser.mjs": [
    "M",
    "8a08079ae8e7f4af03ea0b3057f4b91c339e4981"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyTacticalArenaCompetitionPhaseB}=await import('./${HELPER.slice(6)}');
 verifyTacticalArenaCompetitionPhaseB(expected);process.exit(0);
}
`;}
export function verifyTacticalArenaCompetitionPhaseB(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"tactical_arena_competition_phase_b-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS tactical_arena_competition_phase_b scope and unchanged release history");
}
