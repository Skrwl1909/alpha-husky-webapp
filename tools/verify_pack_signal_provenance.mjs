/** Sealed Pack Signal successor; the complete original frontend chain still runs. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="3b5ee9768a7144ce7da27aa9a0e653d491368b98", BASE_TREE="359cb895205d610419514355581866e9ec81afef";
const RUNTIME="0b44546dd5f7d4e3fae088c28495cecf3a9ad603", RUNTIME_TREE="23feb35ae05e1be5318820be2f2126535fa75ac6";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_pack_signal_provenance.mjs";
const OLD_GUARD="c394fcf2b9174cc6861ba4e7ee0c0feddf0a4357";
const OLD_SHA256="594e4c49e8e532152be0dee6a927022f83ad30c89f52cbf0ff05ef1e4e9a9552";
const ANCHOR="/* tools/verify_pet_arena_competitive_flow_provenance.mjs */";
const allowed=[
 "M\tcss/hub_premium.css","M\tindex.html","M\tjs/boot_loaders.js","A\tjs/pack_signal.js","M\tjs/start_router.js","M\tjs/tactical_ops.js","M\tjs/toast_manager.js",
 "M\ttactical-ops-src/host/bootstrap.ts","M\ttactical-ops-src/ui/App.tsx","M\ttactical-ops-src/ui/TacticalArena.tsx",
 "M\ttactical-ops-src/version.ts","M\ttools/verify_op03_rc2_exact_dto_browser.mjs","A\ttools/verify_pack_signal_browser.mjs"
];
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:64*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyPackSignal}=await import('./${HELPER.slice(6)}');
 verifyPackSignal(expected);process.exit(0);
}
`;}

export function verifyPackSignal(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),BASE_TREE);
 assert.equal(git("rev-parse",RUNTIME+"^{tree}"),RUNTIME_TREE);
 git("merge-base","--is-ancestor",BASE,RUNTIME);
 git("merge-base","--is-ancestor",RUNTIME,"HEAD");
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,RUNTIME).split("\n").sort(),allowed.slice().sort());
 assert.deepEqual(git("diff","--name-status","--no-renames",RUNTIME,"HEAD").split("\n").sort(),
   ["M\t"+OWNER,"A\t"+HELPER].sort());
 for(const item of allowed){
   const path=item.slice(2);
   const treeLine=git("ls-tree",RUNTIME,"--",path);
   assert.match(treeLine,/^100644 blob [a-f0-9]{40}\t/);
   assert.equal(git("ls-tree","HEAD","--",path),treeLine);
   assert.equal(git("hash-object","--path="+path,path),git("rev-parse",RUNTIME+":"+path));
 }
 assert.equal(git("rev-parse",BASE+":"+OWNER),OLD_GUARD);
 const historical=execFileSync("git",["show",BASE+":"+OWNER]);
 assert.equal(createHash("sha256").update(historical).digest("hex"),OLD_SHA256);
 const old=historical.toString("utf8");
 assert.equal(old.split(ANCHOR).length,2);
 const dispatch=old.replace(ANCHOR,block(expectedHelper)+ANCHOR);
 assert.equal(execFileSync("git",["show","HEAD:"+OWNER],{encoding:"utf8"}),dispatch);
 assert.equal(readFileSync(OWNER,"utf8"),dispatch);
 assert.equal(git("ls-tree","HEAD","--",HELPER),"100644 blob "+expectedHelper+"\t"+HELPER);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json",
   "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
 const folder=mkdtempSync(join(tmpdir(),"pack-signal-fe-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS Pack Signal runtime and original Competitive frontend history");
}
