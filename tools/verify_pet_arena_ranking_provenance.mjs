/** Pin pet_arena_ranking and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="420553362745235d6b08b9c145d55229cb41058d", TREE="359cb895205d610419514355581866e9ec81afef";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_pet_arena_ranking_provenance.mjs";
const ANCHOR="/* tools/verify_pet_arena_competitive_flow_provenance.mjs */";
const approved={
  "css/pet_arena.css": [
    "M",
    "f02ab9c629652238710931bd7d1eddf847eb3a66"
  ],
  "docs/pet-arena-ranking-v1.md": [
    "A",
    "c535c7a420cd268cfccb124bdc9f66cfe7b4a9c7"
  ],
  "js/arena.js": [
    "M",
    "fcafd8aa60631b60dd6ede9dc11a3daeff45245c"
  ],
  "js/boot_loaders.js": [
    "M",
    "fa885e3aeaf2778fea55c3a7136a7e6cb7f9c504"
  ],
  "tools/verify_pet_arena_browser.mjs": [
    "M",
    "a174ad29992ccda905500b67d616c9163adaa11b"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyPetArenaRanking}=await import('./${HELPER.slice(6)}');
 verifyPetArenaRanking(expected);process.exit(0);
}
`;}
export function verifyPetArenaRanking(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"pet_arena_ranking-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS pet_arena_ranking scope and unchanged release history");
}
