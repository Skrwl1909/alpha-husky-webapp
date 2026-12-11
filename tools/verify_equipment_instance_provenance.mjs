/** Validate the exact equipment successor and replay unchanged #410 provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="3b4b092c6d5391d955c57cad9c606b08b133b99f", TREE="61e8ee46b96a854e67a10fede0a4823992c22040";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_equipment_instance_provenance.mjs";
const ANCHOR="/* tools/verify_pet_arena_mobile_search_provenance.mjs */";
const approved={
  ".github/workflows/player-armory-premium-v1.yml": [
    "M",
    "d5f593e446156e58021806926270e7a71f5648fe"
  ],
  "index.html": [
    "M",
    "24d2214a7d4eb08acdfb7d2c27c16aca3d4977cf"
  ],
  "js/equipment_instances_v1.js": [
    "A",
    "907a623a6f2b5af75a7556683a274429a1c68055"
  ],
  "js/equipped.js": [
    "M",
    "a6edae1747129f5e1c9925d867eb75f952793f37"
  ],
  "js/forge.js": [
    "M",
    "02aa3c5c7957733f4796810b68251037804ab905"
  ],
  "js/inventory.js": [
    "M",
    "178f8f5d7f0e8f8c9bf8075261cfbd4facf3634e"
  ],
  "js/shop.js": [
    "M",
    "2e1e60c46d53eaf3c3a3565a1caff71b6b726101"
  ],
  "tools/verify_equipment_instance_forge_browser.mjs": [
    "A",
    "f2febb4285faced3b51e06a98509b87b19800031"
  ],
  "tools/verify_equipment_instance_forge_client.mjs": [
    "A",
    "af7e825e0bf35b914edd182512adf203b8453844"
  ],
  "tools/verify_equipment_instance_lifecycle_browser.mjs": [
    "A",
    "ac72a572a9f5c8929715eb1d23be6a27acbd9245"
  ],
  "tools/verify_equipment_instance_signed_browser.mjs": [
    "A",
    "9e3144d6d999f799b65fd1424340751a898a9281"
  ],
  "tools/verify_equipment_paid_retry.mjs": [
    "A",
    "5a1ba11bf9589d5b388257d4e3603ea762a93d88"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verify}=await import('./${HELPER.slice(6)}');
 verify(expected);process.exit(0);
}
`;}
export function verifyScope(hash){
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const files={...approved,[HELPER]:["A",hash]};
 const expected=[...Object.entries(files).map(([p,[status]])=>status+"\t"+p),"M\t"+OWNER].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),expected);
 for(const [path,[,blob]] of Object.entries(files)){
  assert.equal(git("rev-parse","HEAD:"+path),blob,path);
  assert.equal(git("hash-object","--path="+path,path),blob,path);
 }
 const prior=git("show",BASE+":"+OWNER);
 assert.equal(prior.split(ANCHOR).length,2);
 const dispatch=prior.replace(ANCHOR,block(hash)+ANCHOR);
 assert.equal(git("show","HEAD:"+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,"utf8").trim(),dispatch);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","-z","--","index.html","map.json",
   "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs").length,0,"Untracked release input");
 console.log("PASS exact equipment instance scope");
}
export function verify(hash){
 verifyScope(hash);
 const folder=mkdtempSync(join(tmpdir(),"equipment-history-")), checkout=join(folder,"base");
 try {
  git("worktree","add","--quiet","--detach",checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 }finally{
  try {git("worktree","remove","--force",checkout);}finally{rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS unchanged sealed #410 release history");
}
