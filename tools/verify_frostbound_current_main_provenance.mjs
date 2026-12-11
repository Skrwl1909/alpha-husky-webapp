/** Keep the historical Equipment and Frostbound release chain intact. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="1e054b0964826d4e3fd3e359f6fcfc49dc16a105",TREE="79b3b4652e2c62c3d1ea857531a0884c5fd99272";
const HELPER="tools/verify_frostbound_current_main_provenance.mjs",OWNER="tools/verify_tactical_premium_integration.mjs",ANCHOR="/* tools/verify_equipment_instance_provenance.mjs */";
const pinned={
  "css/hub_premium.css": [
    "M",
    "efc058bd66861e1316cf457bc632cbf2bef2045c"
  ],
  "css/pet_arena.css": [
    "M",
    "e13b8814dfcf9a524bcccfc0921dd9e2f5446cd7"
  ],
  "images/pet_arena/motion-v2/husky_alpha-7.webp": [
    "A",
    "7c473bf6fd2942772148bbfef02aa2cb4869acdb"
  ],
  "images/pet_arena/motion-v2/icywolf_alpha-7.webp": [
    "A",
    "47e0888e0155955767f11115dbc7fcbcc0aac826"
  ],
  "index.html": [
    "M",
    "75a178ef3767a9f32787489b0086805ab96baa67"
  ],
  "js/arena.js": [
    "M",
    "b6c35a7daca5c5b7714bfe6ab510fa99c486b79d"
  ],
  "js/boot_loaders.js": [
    "M",
    "09b26bcae625f73e6fe119c9903db2f96b92e2f8"
  ],
  "js/pet_sprite.js": [
    "M",
    "14fd203b331d1dab6db4a54008ec79ea1217a90c"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyFrostboundCurrentMain}=await import('./${HELPER.slice(6)}');
 verifyFrostboundCurrentMain(expected);process.exit(0);
}
`;}
export function verifyFrostboundCurrentMain(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const expected={...pinned,[HELPER]:["A",expectedHelper]};
 const names=[...Object.entries(expected).map(([p,[status]])=>status+"\t"+p),"M\t"+OWNER].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),names);
 for(const [path,[,hash]] of Object.entries(expected)){
   assert.equal(git("rev-parse","HEAD:"+path),hash,path);
   assert.equal(git("hash-object","--path="+path,path),hash,path);
 }
 const earlier=git("show",BASE+":"+OWNER);
 assert.equal(earlier.split(ANCHOR).length,2);
 const dispatch=earlier.replace(ANCHOR,block(expectedHelper)+ANCHOR);
 assert.equal(git("show","HEAD:"+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,"utf8").trim(),dispatch);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json","world-map-v3",
   "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
 const folder=mkdtempSync(join(tmpdir(),"frostbound-current-main-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS Frostbound exact current-main scope and unchanged historical release chain");
}
