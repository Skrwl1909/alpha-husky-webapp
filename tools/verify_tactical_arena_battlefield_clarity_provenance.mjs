/** Immutable allowlist for the Arena clarity pass; replay #399 and earlier integration gates. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="0379a6620e716d87021780a281cd8ee4253d13e0", TREE="93bda19a8c0b50c703e8de87e532092d75995366", OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_tactical_arena_battlefield_clarity_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_arena_mobile_art_provenance.mjs */";
const approved={
  "css/tactical_arena_v1.css":"5fc3028fe44a369844876b92eee78b007095daa1",
  "js/boot_loaders.js":"b7136e0e58d62d815d91fe4d7a1c356a85cc9375",
  "js/tactical_ops.js":"6da288d1559cf01e5b8f2094883a7ac5b2db119c",
  "tactical-ops-src/ui/TacticalArena.tsx":"0e7565d53f00f02d201f8c9776695bffaa78068b",
  "tactical-ops-src/host/tacticalArena.ts":"79fb2c52b9a0cc7cf8671bcb55377842ea9ddf09",
  "tactical-ops-src/version.ts":"5e9e92b103b4f1a4a12a5201a3a2ef5e639a94e7",
  "tools/verify_tactical_arena_browser.mjs":"c66f46353fe00bcb3fa83c2792d7791dd0490411",
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyArenaBattlefieldClarity}=await import('./${HELPER.slice(6)}');
 verifyArenaBattlefieldClarity(expected);process.exit(0);
}
`;}
export function verifyArenaBattlefieldClarity(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"tactical-arena-clarity-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS Tactical Arena battlefield clarity scope and unchanged release history");
}
