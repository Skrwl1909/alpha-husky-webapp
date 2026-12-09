/** Pin companion_duel_stage and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="a9c5b26f1a2c8ad7c1b5a30a5361ba394f343bad", TREE="f55026f9327a97d72408952a51eaccb0a3a5d3ed";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_companion_duel_stage_provenance.mjs";
const ANCHOR="/* tools/verify_companion_evolution_receipt_provenance.mjs */";
const approved={
  "css/pet_arena.css": [
    "M",
    "ac6241c9f42528e0aee21c8ea61a65740b3df7c8"
  ],
  "index.html": [
    "M",
    "f0d8cbc6a546e1913c497349552dc6cea14d39f7"
  ],
  "js/arena.js": [
    "M",
    "970472744999285db18b08fd40415b26e9a4958e"
  ],
  "js/boot_loaders.js": [
    "M",
    "62f18f6cf5c0e629becd03f76938d0e1620f27cb"
  ],
  "tools/verify_pet_arena_browser.mjs": [
    "M",
    "74ec04a97db4153d86bc73653aa6f2269a239296"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyCompanionDuelStage}=await import('./${HELPER.slice(6)}');
 verifyCompanionDuelStage(expected);process.exit(0);
}
`;}
export function verifyCompanionDuelStage(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"companion_duel_stage-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS companion_duel_stage scope and unchanged release history");
}
