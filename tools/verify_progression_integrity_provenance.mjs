/** Attest only the progression feedback changes and re-run the exact Arena release chain. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="0dd1d180cbad18a244fa1902e28dfca0a78a6622", TREE="96a963c1fe6bcfc979cc4198b8c454fbb8696a4e";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_progression_integrity_provenance.mjs";
const ANCHOR="/* tools/verify_pet_arena_ranking_provenance.mjs */";
const approved={
  ".github/workflows/tactical-arena-v1.yml": [
    "M",
    "30c2548ecb7e9696f48193237a0dc83742389625"
  ],
  "index.html": [
    "M",
    "29cdc6c0e1351d124bc964305ebc0ddfbc720f5f"
  ],
  "js/arena.js": [
    "M",
    "8467c8854cfdbb771d16766c7a6bc95a91e4d226"
  ],
  "js/boot_loaders.js": [
    "M",
    "3bcd4171bdc6dffd882ead4aad7c29ff29274bd3"
  ],
  "js/tactical_ops.js": [
    "M",
    "86d73060e56dbb29e535c9b34dd8a7dd6ea93437"
  ],
  "tactical-ops-src/data/veteran.ts": [
    "M",
    "ef4e9608ec005403ea82c34600aab4a1c2b3db5c"
  ],
  "tactical-ops-src/host/tacticalArena.ts": [
    "M",
    "9bb1b9d937b50eb8d51183fbd84944eea503e006"
  ],
  "tactical-ops-src/ui/PackMastery.tsx": [
    "M",
    "73cfd06cc4b4927d8295d16d01b2db3db4ca6a50"
  ],
  "tactical-ops-src/ui/TacticalArena.tsx": [
    "M",
    "0c35a11e988b625461b8840d015a94e859390c87"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "a03f0cca2e4cb0013002b07568f86eb97b40d589"
  ],
  "tools/verify_pet_arena_browser.mjs": [
    "M",
    "6f761899dbbdd79669ada8b0f7c575338fc6acf4"
  ],
  "tools/verify_tactical_arena_browser.mjs": [
    "M",
    "3172622c1657a1e1cd466a92cfc4a9a3e77c6b26"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyProgressionIntegrity}=await import('./${HELPER.slice(6)}');
 verifyProgressionIntegrity(expected);process.exit(0);
}
`;}
export function verifyProgressionIntegrity(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const files={...approved,[HELPER]:["A",expectedHelper]};
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),
   [...Object.entries(files).map(([p,[status]])=>status+"\t"+p),"M\t"+OWNER].sort());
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
 const folder=mkdtempSync(join(tmpdir(),"progression-integrity-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS Progression Integrity exact delta and unchanged release history");
}
