/** Pin the Hub stability hotfix and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="0719bcd6cfd905817a45de09c3519b1549370902", TREE="d7aa5ef6f3c405f71861b931bbf65eb77e949e74";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_hub_navigation_provenance.mjs";
const ANCHOR="/* tools/verify_pet_presentation_provenance.mjs */";
const approved={
  "index.html": [
    "M",
    "815e6e3c66267215b4e69d5bb142c9c78b5ca0a4"
  ],
  "js/contextual_discovery.js": [
    "M",
    "84b8ed7641293019c82537c0ab5a55c027933eb5"
  ],
  "js/missions.js": [
    "M",
    "c0e49b5c2d4f7a19235ee0a1eb334769bd23be0e"
  ],
  "js/story_delivery.js": [
    "M",
    "6c9f9015755bf6d78462f791dc018df56e566282"
  ],
  "tools/verify_hub_navigation_stability.mjs": [
    "A",
    "c4b7e276b76d00b680d24041efd5d521c28d3d55"
  ],
  ".github/workflows/player-progression-journey-v1.yml": [
    "M",
    "930af0ae5dc819c1f9f5242fc1a9de3d22eec50c"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyHubNavigation}=await import('./${HELPER.slice(6)}');
 verifyHubNavigation(expected);process.exit(0);
}
`;}
export function verifyHubNavigation(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"hub-navigation-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS Hub navigation hotfix scope and unchanged release history");
}
