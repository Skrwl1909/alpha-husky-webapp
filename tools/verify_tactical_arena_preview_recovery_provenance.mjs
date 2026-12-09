/** Pin tactical_arena_preview_recovery and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="e31b5cdc47e0dbda6aa2a10c8eebfcf0ff5e4ed1", TREE="4f29a606d9b4120c5f0d937abc196dbebe42ffa0";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_tactical_arena_preview_recovery_provenance.mjs";
const ANCHOR="/* tools/verify_world_map_v_three_native_provenance.mjs */";
const approved={
  "js/boot_loaders.js": [
    "M",
    "76a70f056be1f808a26bb1d0de93b6ef8cb8b077"
  ],
  "js/tactical_ops.js": [
    "M",
    "1406747d7ee7d83ebb0ff45ac6961f1b25c6cfb4"
  ],
  "tactical-ops-src/ui/TacticalArena.tsx": [
    "M",
    "62516fa1e403a026772443e1d349590a28ca2441"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "6c317b66481d65f64e4b16bb15c0af90606460ae"
  ],
  "tools/verify_tactical_arena_browser.mjs": [
    "M",
    "437331ec2558a5d548b4332185a5b4ba260f63d1"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyTacticalArenaPreviewRecovery}=await import('./${HELPER.slice(6)}');
 verifyTacticalArenaPreviewRecovery(expected);process.exit(0);
}
`;}
export function verifyTacticalArenaPreviewRecovery(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"tactical_arena_preview_recovery-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS tactical_arena_preview_recovery scope and unchanged release history");
}
