/** Immutable allowlist for the mobile Arena closure; replay the full earlier integration gate. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="9b24c404fe16e5c4b23147175495b8c971dc8e79", TREE="a350e8229007a6f1b937374bbb0a96438936d2dd", OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_tactical_arena_mobile_closure_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_arena_premium_combat_provenance.mjs */";
const approved={
  "css/tactical_arena_v1.css": "42cbbb8298039b7bcccde198a09aec6675f9dc97",
  "js/boot_loaders.js": "f30bfe49b4de439030c09774b72c7bcf31790a0a",
  "js/tactical_ops.js": "992e87dcff172d22172dec79f2bdfdc6265c72c3",
  "tactical-ops-src/ui/TacticalArena.tsx": "02d327ce34886825ab0e3626a670e41adca7b8b9",
  "tactical-ops-src/version.ts": "a2b12aabf1ac70700ab40a93dc977743d73051c9",
  "tools/verify_tactical_arena_browser.mjs": "22ac539ffacbb31d03b17e6072ac5a8c222dde49"
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyArenaMobileClosure}=await import('./${HELPER.slice(6)}');
 verifyArenaMobileClosure(expected);process.exit(0);
}
`;}
export function verifyArenaMobileClosure(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const expected=[...Object.keys(approved).map(p=>"M\t"+p),"A\t"+HELPER,"M\t"+OWNER].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),expected);
 for(const [path,hash] of Object.entries({...approved,[HELPER]:expectedHelper})){
   assert.equal(git("rev-parse","HEAD:"+path),hash,path);
   assert.equal(git("hash-object","--path="+path,path),hash,path);
 }
 const prior=git("show",BASE+":"+OWNER);
 assert.equal(prior.split(ANCHOR).length,2);
 const dispatch=prior.replace(ANCHOR,block(expectedHelper)+ANCHOR);
 assert.equal(git("show","HEAD:"+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,"utf8").trim(),dispatch);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json",
   "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
 const folder=mkdtempSync(join(tmpdir(),"tactical-arena-mobile-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS Tactical Arena mobile scope and unchanged release history");
}
