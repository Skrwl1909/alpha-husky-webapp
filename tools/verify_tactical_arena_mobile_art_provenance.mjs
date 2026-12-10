/** Immutable allowlist for the Arena mobile art pass; replay the previous #399 and earlier integration gates. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="2560257f3f0661e9ca9347ba21a3f10f1b9969e3", TREE="a9281d49344eccec1b989c9829ee0657ded23d82", OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_tactical_arena_mobile_art_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_arena_mobile_closure_provenance.mjs */";
const approved={
  "css/tactical_arena_v1.css":"540e96e75e0e6291f45b3abe522fe248a1e0e7bb",
  "js/boot_loaders.js":"b0b6aafb6588c8fda2042250096fd95976b32023",
  "js/tactical_ops.js":"81ad2cb32fc79056ad67fe5713976abf75a0282c",
  "tactical-ops-src/ui/TacticalArena.tsx":"3fcd51de582a881b715cf5d9f6e1cd04d6908023",
  "tactical-ops-src/ui/App.tsx":"d8f9d5cddd477ad4a328e5d38f3ac11926802aea",
  "tactical-ops-src/version.ts":"b6ae2c0518806b2333bf01083432f323f3ea012c",
  "tools/verify_tactical_arena_browser.mjs":"a5e0ab6ef2e63d6c151f07da995667a2c7599704",
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyArenaMobileArt}=await import('./${HELPER.slice(6)}');
 verifyArenaMobileArt(expected);process.exit(0);
}
`;}
export function verifyArenaMobileArt(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"tactical-arena-art-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS Tactical Arena mobile art scope and unchanged release history");
}
