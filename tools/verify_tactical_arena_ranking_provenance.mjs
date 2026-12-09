/** Pin tactical_arena_ranking and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="c175ecdd8325ac72dfd9ebbfe4193ca0a8f03474", TREE="505adf550628f5e00e1af4cadb1329096706c918";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_tactical_arena_ranking_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_arena_competition_phase_b_provenance.mjs */";
const approved={
  "css/tactical_arena_v1.css": [
    "M",
    "c596e69b77d7a565dc8a9835f869ea991a58cbcb"
  ],
  "docs/tactical-arena-ranking-v1.md": [
    "A",
    "150b708995af489b8a0914e05afc149509447df0"
  ],
  "js/boot_loaders.js": [
    "M",
    "160187dedbfebb21d4ec9ec66b1482e652569ea5"
  ],
  "js/tactical_ops.js": [
    "M",
    "265e016f77c6e52edfac5194b4502d4d4285b263"
  ],
  "tactical-ops-src/host/tacticalArena.ts": [
    "M",
    "6dc85d72c665cb1edc564891aaf0a4a0bbec7946"
  ],
  "tactical-ops-src/ui/TacticalArena.tsx": [
    "M",
    "5145f4ef9ce114abfe16c401ecb5fc16610856c8"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "8d5d5fa8b47a2c795aad6a3dbda9e9e818ac464a"
  ],
  "tools/verify_tactical_arena_browser.mjs": [
    "M",
    "21c7c15bb8e397373a180e49a3e81d67b7e722b4"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyTacticalArenaRanking}=await import('./${HELPER.slice(6)}');
 verifyTacticalArenaRanking(expected);process.exit(0);
}
`;}
export function verifyTacticalArenaRanking(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"tactical_arena_ranking-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS tactical_arena_ranking scope and unchanged release history");
}
