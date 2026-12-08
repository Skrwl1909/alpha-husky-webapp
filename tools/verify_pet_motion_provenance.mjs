/** Exact Pet Motion presentation overlay; rerun the unmodified Frost & Ember release history. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="2756ed27c33581c3bb4b13c02f23f18a3f3640c4", TREE="2827652d4d03e689aa07cc6b1447328abdec6fb2";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_pet_motion_provenance.mjs";
const ANCHOR="/* tools/verify_frost_ember_provenance.mjs */";
const approved={
  ".github/workflows/pet-motion-v1.yml": [
    "A",
    "ba2539b72e1fa3a859dae766f2cabebe7fa8b777"
  ],
  "css/equipped_v2.css": [
    "M",
    "04fd84499df93bf5ce1cb74e280bfba7ce621fd8"
  ],
  "css/pet_arena.css": [
    "M",
    "9d75f4457bc371d01c97fdc10ccdb9153bdb6162"
  ],
  "docs/PET_MOTION_V1.md": [
    "A",
    "3ad7da1146a70e1737a25123cc2975db5e81d183"
  ],
  "docs/PET_MOTION_V1.sha256": [
    "A",
    "1129ff254148b5c4b2712163e8041f42d3980160"
  ],
  "images/pet_motion/v1/rustypup-1.webp": [
    "A",
    "6f89e5599b900e8f2d8d230d6d6dbff27f13f758"
  ],
  "index.html": [
    "M",
    "d8799c76830bdba912f2c8fd4fc11492d45c0465"
  ],
  "js/adopt.js": [
    "M",
    "d514ae378455fbdfc16b73bba06486c82af97150"
  ],
  "js/arena.js": [
    "M",
    "418395b5c00c9aa947c30b3588404393670b9e12"
  ],
  "js/boot_loaders.js": [
    "M",
    "dd68698b9c94a3532d1677604df296b1d16c50ab"
  ],
  "js/equipped.js": [
    "M",
    "0301fc23b13734672e71553a482b430bb174b12c"
  ],
  "js/pet_motion_v1.js": [
    "A",
    "a440c4b2ab565a4613866c85071ab9b33c44cc7f"
  ],
  "js/pet_sprite.js": [
    "M",
    "1d5babf9f7c81d5bcd6e86960ee0279e45286019"
  ],
  "js/world_exploration_path.js": [
    "M",
    "7d186ec852781af5fb0be148e68ecc58adff304b"
  ],
  "tools/pet-motion/rustypup.json": [
    "A",
    "14d20a916d78895c5123db30338d6892de3786a8"
  ],
  "tools/preview_pet_motion.py": [
    "A",
    "f3e80bf358206baacab70b718797aacab0e3e3b9"
  ],
  "tools/produce_pet_motion.py": [
    "A",
    "78f4497c5f7c6505f1f12ae171e46c4150f3ccb1"
  ],
  "tools/verify_pet_motion_atlas.py": [
    "A",
    "6d8cfa950649ee7581003b641d72bc678ada2c5f"
  ],
  "tools/verify_pet_motion_integration.mjs": [
    "A",
    "0bd22d5b11d63cc2730cb99372a3244f0b2e197c"
  ],
  "tools/verify_pet_sprite_renderer_browser.mjs": [
    "A",
    "01811ceb4b38c06533d5fecca9ec6ce38842f597"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyPetMotion}=await import('./${HELPER.slice(6)}');
 verifyPetMotion(expected);process.exit(0);
}
`;}
export function verifyPetMotion(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"pet-motion-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS exact Pet Motion overlay and unchanged Frost & Ember release proof");
}
