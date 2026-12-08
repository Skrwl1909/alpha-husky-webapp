/** Pin companion_duel_clarity and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="6b1709dbcfab688c3f82591aa2f372f33e7c7603", TREE="32d9e0580a43faae83e5ffe125699aa58b8c2e29";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_companion_duel_clarity_provenance.mjs";
const ANCHOR="/* tools/verify_pack_build_loop_provenance.mjs */";
const approved={
  "css/pet_arena.css": [
    "M",
    "3bfbedc5f829e0c0666c078993b72403da734819"
  ],
  "index.html": [
    "M",
    "c2d0880d104d38cfff5201eccbb1dae6a6161c8b"
  ],
  "js/arena.js": [
    "M",
    "7a2d2375a90981fd9579487ff03f7b423ce713f4"
  ],
  "js/boot_loaders.js": [
    "M",
    "a605a0d803e8d2cea93680da862852c95e8b2419"
  ],
  "tools/verify_pet_arena_browser.mjs": [
    "M",
    "839485ae815511b82d0928b81ea4149b9f517d6c"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyCompanionDuelClarity}=await import('./${HELPER.slice(6)}');
 verifyCompanionDuelClarity(expected);process.exit(0);
}
`;}
export function verifyCompanionDuelClarity(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"companion_duel_clarity-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS companion_duel_clarity scope and unchanged release history");
}
