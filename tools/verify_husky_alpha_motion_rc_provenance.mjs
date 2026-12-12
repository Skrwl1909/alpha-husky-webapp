/** Seal the exact art-only Husky Alpha RC and run the untouched historical provenance chain. */
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="6ec3e39df5e2e1a90c94ff498083cc7953283ecf", TREE="7b668d941522b3c3b5a67f92cd4a1b496964b628";
const HELPER="tools/verify_husky_alpha_motion_rc_provenance.mjs", OWNER="tools/verify_tactical_premium_integration.mjs";
const ANCHOR="/* tools/verify_arena_presence_provenance.mjs */";
const ASSET="images/pet_arena/motion-v2/husky_alpha-organic-q82-1.webp", ASSET_SHA256="bc28fdf3d0ad0fb68ae03a04c49716fe05eb9ddb574313bd7c6b5db31c70b8fc";
const pins={
  "index.html": [
    "M",
    "7017f2065ef917e202b0d70fba6c9ed6e50cb71d"
  ],
  "js/boot_loaders.js": [
    "M",
    "52ec360dd6e74d509a779b02c47f0fa7c91b366f"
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
