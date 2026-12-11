/** Seal the exact art-only Icy Wolf RC and run the untouched historical provenance chain. */
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="b0b2b5777de0b5240572521306c98ac9c207a58d", TREE="b9bf5616253a5a06ab63d79e10f5fa36dbe613cb";
const HELPER="tools/verify_icy_wolf_motion_rc_provenance.mjs", OWNER="tools/verify_tactical_premium_integration.mjs";
const ANCHOR="/* tools/verify_living_neural_chamber_provenance.mjs */";
const ASSET="images/pet_arena/motion-v2/icywolf_alpha-shoulder-pilot-1.webp", ASSET_SHA256="a1da0849f48a43f7c3b4b79b3a5ab6f4115443736c161869bda65c12628fb445";
const pins={
  "index.html": [
    "M",
    "b0ff8e625348016b49895bf74d5f46f006c5eea9"
  ],
  "js/boot_loaders.js": [
    "M",
    "945eb134ce1ff388867df3d3a23441e0180402d7"
  ],
  "js/arena.js": [
    "M",
    "a035b5b6a69b109aa1bbfbb90f7c5145e6bfb200"
  ],
  "images/pet_arena/motion-v2/icywolf_alpha-shoulder-pilot-1.webp": [
    "A",
    "903ad8318c48bf41569eec4478cb88646f7d378d"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:16*1024*1024}).trim();
export function block(hash) { return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyIcyWolfMotionRC}=await import('./${HELPER.slice(6)}');
 verifyIcyWolfMotionRC(expected);process.exit(0);
}
`;}
export function verifyIcyWolfMotionRC(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"icy-motion-history-")), checkout=join(folder,"base");
 try {
  git("worktree","add","--detach",checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
  try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS exact Icy motion-only scope, release asset, and unchanged historical chain");
}
