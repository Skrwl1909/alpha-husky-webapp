/** Pin tactical_arena_ranking and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="852160e7ec0a1061f1566fd8555e4af150791116", TREE="3e0761150540019645d72bdc2e20621029e6054a";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_tactical_arena_ranking_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_arena_competition_phase_b_provenance.mjs */";
const approved={
  "css/tactical_arena_v1.css": [
    "M",
    "73ad8328ae8b235e380a314c265d58fe143b9b90"
  ],
  "docs/tactical-arena-ranking-v1.md": [
    "A",
    "150b708995af489b8a0914e05afc149509447df0"
  ],
  "js/boot_loaders.js": [
    "M",
    "67d50f725b3409cef7c815d6bf781b40511d1448"
  ],
  "js/tactical_ops.js": [
    "M",
    "b2e73b53dcc29c35c885d15fa3553877a64bd734"
  ],
  "tactical-ops-src/host/tacticalArena.ts": [
    "M",
    "60818369f7d62e16a5123b941b33fbc6f3cc351f"
  ],
  "tactical-ops-src/ui/TacticalArena.tsx": [
    "M",
    "62860b4d2ea1b56a79e6d3b99d8be42cedc3e0ba"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "d24a32601a53871ffd79d628ba4dc3a74aa4c510"
  ],
  "tools/verify_tactical_arena_browser.mjs": [
    "M",
    "1c8b1de3a6839368c0b8b5e8a1e1f4319d1e79d0"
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
