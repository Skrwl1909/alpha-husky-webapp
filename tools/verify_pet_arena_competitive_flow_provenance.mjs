/** Pin pet_arena_competitive_flow and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="a8091ba8a9c97d1315a900b8a74a761f0b2df47d", TREE="5c39e486f5cdf9e705c1a027bc5df6b1dc37e18a";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_pet_arena_competitive_flow_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_arena_battlefield_clarity_provenance.mjs */";
const approved={
  "docs/pet-arena-competitive-flow-v1.md": [
    "A",
    "e61a1456d649ef0ae5d50bbb926cb43c71110181"
  ],
  "js/arena.js": [
    "M",
    "842c1d05c32931bd35860247f99b3fa474cf3097"
  ],
  "js/boot_loaders.js": [
    "M",
    "f006abfa3f285b67e1bb1a4fd59ed22bbc9863d2"
  ],
  "tools/verify_pet_arena_browser.mjs": [
    "M",
    "5b1a72522905ade4a53540ba4a9d85ec57e6b226"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyPetArenaCompetitiveFlow}=await import('./${HELPER.slice(6)}');
 verifyPetArenaCompetitiveFlow(expected);process.exit(0);
}
`;}
export function verifyPetArenaCompetitiveFlow(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"pet_arena_competitive_flow-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS pet_arena_competitive_flow scope and unchanged release history");
}
