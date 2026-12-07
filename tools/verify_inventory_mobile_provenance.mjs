/** Exact Inventory Mobile V1.1 presentation overlay; rerun the unmodified Frost & Ember release history. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="2756ed27c33581c3bb4b13c02f23f18a3f3640c4", TREE="2827652d4d03e689aa07cc6b1447328abdec6fb2";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_inventory_mobile_provenance.mjs";
const ANCHOR="/* tools/verify_frost_ember_provenance.mjs */";
const approved={
  ".github/workflows/equipment-progression-frost-ember.yml": [
    "M",
    "19e6db62d9cbfbea8cf6fc55511153e2b94470cc"
  ],
  "css/inventory_frost_ember.css": [
    "M",
    "f38ec967ee76cce31a80ab8884d631d300a51810"
  ],
  "docs/INVENTORY_MOBILE_V1_1.md": [
    "A",
    "d63f86fef929166122f576e18b2f09ca1db8d3d4"
  ],
  "index.html": [
    "M",
    "58390c25baf5ab9cae580d9da734a4f66cad5f51"
  ],
  "js/inventory.js": [
    "M",
    "ef0fc0cb1449d6759f4ca4beaf5d2b4efed3e90e"
  ],
  "tools/verify_inventory_prestige_browser.mjs": [
    "A",
    "eaaf440a08967c0f35f9c182ca5dc12513afdc11"
  ],
  "tools/verify_inventory_touch_browser.mjs": [
    "A",
    "6252fbcb2db7dee70cc0ce24e1c17a74b75951ed"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyInventoryMobile}=await import('./${HELPER.slice(6)}');
 verifyInventoryMobile(expected);process.exit(0);
}
`;}
export function verifyInventoryMobile(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"inventory-mobile-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS exact Inventory Mobile V1.1 overlay and unchanged Frost & Ember release proof");
}
