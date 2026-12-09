/** Pin companion_evolution_receipt and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="1f6f1b6d7af24a1d9d4504cdd09383e4f6b45324", TREE="a1a728b37d0ddcf10cb1316171bc6b11294bc907";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_companion_evolution_receipt_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_build_diversity_provenance.mjs */";
const approved={
  "index.html": [
    "M",
    "73b86ec87d7c934c14d90b7e44eba42b61b04a97"
  ],
  "js/boot_loaders.js": [
    "M",
    "1e835ffa584408c4216f6e21d5c1f0e7d04ef5b8"
  ],
  "js/mypets.js": [
    "M",
    "6e1ab89ac41d6b92b138f3332d022e3186668eb7"
  ],
  "tools/verify_pet_progression_browser.mjs": [
    "M",
    "aaacf4a12f431048a479fa3f384a2b8b5c77fb77"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyCompanionEvolutionReceipt}=await import('./${HELPER.slice(6)}');
 verifyCompanionEvolutionReceipt(expected);process.exit(0);
}
`;}
export function verifyCompanionEvolutionReceipt(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"companion_evolution_receipt-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS companion_evolution_receipt scope and unchanged release history");
}
