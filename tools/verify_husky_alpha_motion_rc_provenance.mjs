/** Seal the exact art-only Husky Alpha RC and run the untouched historical provenance chain. */
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="b43efc0d5b7a69e89e9defb4d626cd58fba97e26", TREE="80248b92fc56a0b83b0c4c6c426fa201e0ae9309";
const HELPER="tools/verify_husky_alpha_motion_rc_provenance.mjs", OWNER="tools/verify_tactical_premium_integration.mjs";
const ANCHOR="/* tools/verify_unified_continuous_world_provenance.mjs */";
const ASSET="images/pet_arena/motion-v2/husky_alpha-organic-q82-1.webp", ASSET_SHA256="bc28fdf3d0ad0fb68ae03a04c49716fe05eb9ddb574313bd7c6b5db31c70b8fc";
const pins={
  "index.html": [
    "M",
    "8e958b399fafd2181f37aac4a64c9f32534735d5"
  ],
  "js/boot_loaders.js": [
    "M",
    "4d47d9116474f1fd6e1257cbe008ae001a91b345"
  ],
  "js/arena.js": [
    "M",
    "4eda7509bb0f29bd9cefa570c9b3ab1b6c962742"
  ],
  "images/pet_arena/motion-v2/husky_alpha-organic-q82-1.webp": [
    "A",
    "ca381390ae1c714fc30a924c569726613f862f6d"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:16*1024*1024}).trim();
export function block(hash) { return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyHuskyAlphaMotionRC}=await import('./${HELPER.slice(6)}');
 verifyHuskyAlphaMotionRC(expected);process.exit(0);
}
`;}
export function verifyHuskyAlphaMotionRC(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const expected={...pins,[HELPER]:["A",expectedHelper]};
 const names=[...Object.entries(expected).map(([p,[status]])=>status+"	"+p),"M	"+OWNER].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),names);
 for(const [path,[,hash]] of Object.entries(expected)) {
  assert.equal(git("rev-parse","HEAD:"+path),hash,path);
  assert.equal(git("hash-object","--path="+path,path),hash,path);
 }
 const asset=readFileSync(ASSET);
 assert.equal(createHash("sha256").update(asset).digest("hex"),ASSET_SHA256);
 assert.equal(asset.readUInt32LE(0),0x46464952);
 assert.equal(asset.readUIntLE(24,3)+1,1920);
 assert.equal(asset.readUIntLE(27,3)+1,1152);
 const prior=git("show",BASE+":"+OWNER);
 assert.equal(prior.split(ANCHOR).length,2);
 const dispatch=prior.replace(ANCHOR,block(expectedHelper)+ANCHOR);
 assert.equal(git("show","HEAD:"+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,"utf8").trim(),dispatch);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json","world-map-v3",
  "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
 const folder=mkdtempSync(join(tmpdir(),"husky-motion-history-")), checkout=join(folder,"base");
 try {
  git("worktree","add","--detach",checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
  try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS exact Husky motion-only scope, release asset, and unchanged historical chain");
}
