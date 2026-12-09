/** Pin tactical_arena_competition_phase_b and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="2b3bb578248f53849c0501d60ca48d45739bf79a", TREE="d96c854f6379c6a0defd61d999703fedc8847144";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_tactical_arena_competition_phase_b_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_arena_premium_combat_provenance.mjs */";
const approved={
  "css/tactical_arena_v1.css": [
    "M",
    "6a41b14c03c143b1a5e394428138dca81a57dae2"
  ],
  "docs/tactical-arena-competition-phase-b.md": [
    "A",
    "269b49aea44a0d9976d29f7a75c17a8b1efccc32"
  ],
  "js/boot_loaders.js": [
    "M",
    "995d8fb528881a4615c9261131792eb2c16c814b"
  ],
  "js/tactical_ops.js": [
    "M",
    "c32f029f36d8780fdc20ce887ea7f2c32925beab"
  ],
  "tactical-ops-src/host/tacticalArena.ts": [
    "M",
    "71d22c59a4a99bb02589ec3357c6b710b8760c9f"
  ],
  "tactical-ops-src/ui/TacticalArena.tsx": [
    "M",
    "fbea1a8c49e5fe2e2cd89b1fb46e9f4353f65ae5"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "ada49917afd68fa2caf10eab5cce7cc474fb7460"
  ],
  "tools/verify_tactical_arena_browser.mjs": [
    "M",
    "9e161e98348de31367e7e2d1ffc5d44c71897ad4"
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
