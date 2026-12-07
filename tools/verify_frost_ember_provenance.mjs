/** Exact frontend presentation overlay; rerun the unmodified Hub/release history. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="487188754cdb2e367b2e429aea1197cc2be04c33", TREE="f4601a67e9caec38160367d88ab20e3118d662ce";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_frost_ember_provenance.mjs";
const ANCHOR="/* tools/verify_player_armory_provenance.mjs */";
const approved={
  ".github/workflows/equipment-progression-frost-ember.yml": [
    "A",
    "3d8ac3d0b91ddae2aa5072cc65367628dad4cea4"
  ],
  "css/equipped_v2.css": [
    "M",
    "b99e5b6824c86be88d8a96306f3cf6475b39876b"
  ],
  "css/inventory_frost_ember.css": [
    "A",
    "cfb416676679b4f7baa3079dc32da662c4781b4f"
  ],
  "css/item_presentation.css": [
    "A",
    "2356fbf166e2d6edae22175309f6f0efe77c4107"
  ],
  "docs/EQUIPMENT_PROGRESSION_FROST_EMBER_V1.md": [
    "A",
    "e879fb1134ea8c3e42ca70b6ad5be0b1fb421517"
  ],
  "index.html": [
    "M",
    "4b91976b3c1778b71c20d5710745b9ac54c84a5d"
  ],
  "js/equipped.js": [
    "M",
    "46188f55cce57e94d5f0f4ab1847717acff3e59b"
  ],
  "js/forge.js": [
    "M",
    "fa436f7de42fd8b26dce6600a39fbe2142c46ee5"
  ],
  "js/inventory.js": [
    "M",
    "56fe8cff9a1c4519af69bbe4e4d188b1d8bfa9a5"
  ],
  "js/item_presentation.js": [
    "A",
    "44795c0c5f7fd3b938c32482162c515172d1f04e"
  ],
  "tools/verify_frost_ember_browser.mjs": [
    "A",
    "d9849e1c77af97ace8c9278c3f8a5cf8d2dc4e3e"
  ],
  "tools/verify_frost_ember_rarity.mjs": [
    "A",
    "95cc7a2dd98681e9525e16a4dfa96c8be6144511"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyFrostEmber}=await import('./${HELPER.slice(6)}');
 verifyFrostEmber(expected);process.exit(0);
}
`;}
export function verifyFrostEmber(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"frost-ember-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS exact Frost & Ember overlay and unchanged Armory and Hub release proof");
}
