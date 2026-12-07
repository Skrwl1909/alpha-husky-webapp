/** Exact frontend presentation overlay; rerun the unmodified Hub/release history. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="f9a13539d01cc35437d60d42d4ca0d8d2299a411", TREE="d7a3b431ce832642a92451c591fe90802f24b1b1";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_player_armory_provenance.mjs";
const ANCHOR="/* tools/verify_living_network_hub_v3_provenance.mjs */";
const approved={
  ".github/workflows/player-armory-premium-v1.yml": [
    "A",
    "0bb536af752821d51c78907f97e5391b8219eb92"
  ],
  "css/equipped_v2.css": [
    "M",
    "23dc69ee19081ec2779751a0c6f252c58eef387b"
  ],
  "docs/PLAYER_IDENTITY_ARMORY_V1.md": [
    "A",
    "af27bff592e97ccc5a76ea53cbc05a7da94eb6b9"
  ],
  "index.html": [
    "M",
    "a033442d1ba151686616c79c2df79a3e014e0e8b"
  ],
  "js/boot_loaders.js": [
    "M",
    "1cc8f04776901819d6e565148edd541b7e2fd172"
  ],
  "js/equipped.js": [
    "M",
    "9c734d6028e8a106f27ec1681008d17715bfbc15"
  ],
  "js/forge.js": [
    "M",
    "996441604083c63c69edb7c4a04125004f47cb19"
  ],
  "js/player_appearance.js": [
    "A",
    "3077f42f94445c41a5015cb93a2c9f5a96766bb2"
  ],
  "js/player_profile.js": [
    "M",
    "2aa93c2147f5832b5ad36b43aab4a71fd17d74fc"
  ],
  "js/skins.js": [
    "M",
    "669612127c8bac5934d289759dcdc016a241f5f3"
  ],
  "js/tactical_ops.js": [
    "M",
    "18c2e66672078ae80c9b4b2781bc8b6163be3af9"
  ],
  "tactical-ops-src/host/identity.ts": [
    "M",
    "8c996cda11b99e40b4087f550ff35ee0fa409d51"
  ],
  "tactical-ops-src/ui/PlayerIdentity.tsx": [
    "M",
    "24d59a06ff483d0a032e91ae1f455d3d52319924"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "2d5ed51de509b358b82bd87bc223eda31d36214b"
  ],
  "tools/verify_browser_guest_entry_v1.mjs": [
    "M",
    "ecd5c7a16ce9597fbb1a25be0d2d3b83625f260a"
  ],
  "tools/verify_player_armory_browser.mjs": [
    "A",
    "6dcf73dd0a872022184345a34f547f66bbcaa711"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyArmory}=await import('./${HELPER.slice(6)}');
 verifyArmory(expected);process.exit(0);
}
`;}
export function verifyArmory(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"armory-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS exact Armory overlay and unchanged Hub V3 release proof");
}
