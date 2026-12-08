/** Pin Pet Presentation V1 and replay unchanged Journey and Pet Progression provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="5b148624b6b8f1a65b43454e784656a1a873bfac", TREE="ec5e86262650db717f0d52ac9a529c7a5fe7cb98";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_pet_presentation_provenance.mjs";
const ANCHOR="/* tools/verify_player_journey_provenance.mjs */";
const approved={
  "css/pet_arena.css": [
    "M",
    "e0cc53f14668aef8df32e25c38c5d5547e17234d"
  ],
  "index.html": [
    "M",
    "ccb45d922ed233422371d3c90eecbcbea5ee6d5f"
  ],
  "js/arena.js": [
    "M",
    "1090d9abe78749b734cb2454d2484a2b59ee9708"
  ],
  "js/boot_loaders.js": [
    "M",
    "5ab56763aee3827c1e23dbf54f404ee8eae0a0bd"
  ],
  "js/mypets.js": [
    "M",
    "a4d4c8ce2e9dd1f3f54284d952da4a390a322e45"
  ],
  "tools/verify_pet_arena_browser.mjs": [
    "M",
    "774576f1e13172e1d3703dba3626e484dd3d7f9b"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyPetPresentation}=await import('./${HELPER.slice(6)}');
 verifyPetPresentation(expected);process.exit(0);
}
`;}
export function verifyPetPresentation(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"pet-presentation-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS Pet Presentation V1 overlay and unchanged release history");
}
