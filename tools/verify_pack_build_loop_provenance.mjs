/** Pin pack_build_loop and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="41e4d2ff72b5981afc3d2c82e87e7a0960559d78", TREE="fac7e0eba15067a06fa498d1303b8eb1e66c7d17";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_pack_build_loop_provenance.mjs";
const ANCHOR="/* tools/verify_hub_navigation_provenance.mjs */";
const approved={
  "js/boot_loaders.js": [
    "M",
    "4d123e08b5a64ad370bcff0986825a97c69a7cab"
  ],
  "js/tactical_ops.js": [
    "M",
    "d2c70e0266d07282941314fb353c58b7905e0163"
  ],
  "tactical-ops-src/ui/App.tsx": [
    "M",
    "632f17e2bfe52560f0fb45e620561ca9ea47f7f3"
  ],
  "tactical-ops-src/ui/returnPurpose.ts": [
    "M",
    "2b0b86179dc11622756e490876293cf658e2be5b"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "bc145ec994589f6cc7d81675d7c01723728bee45"
  ],
  "tools/verify_tactical_field_contracts_browser.mjs": [
    "M",
    "3daa2b5f6454870d78af17483cdc597feb56ec72"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyPackBuildLoop}=await import('./${HELPER.slice(6)}');
 verifyPackBuildLoop(expected);process.exit(0);
}
`;}
export function verifyPackBuildLoop(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"pack_build_loop-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS pack_build_loop scope and unchanged release history");
}
