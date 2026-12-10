/** Sealed Living Pet Arena successor; the complete Pack Signal and preceding chains still run. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {existsSync,mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="4274cd7528e7a016461e47700db6b97ad3e8244c", BASE_TREE="661c11c1bbf7372c410307d81dd9106639a1d56c";
const RUNTIME="26a26a0d10a252c544d8c0bfe70393b09f66e6f3", RUNTIME_TREE="904d3725e5afe88563a7f367299d99513fb44680";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_living_pet_arena_defeat_provenance.mjs";
const OLD_GUARD="892c40e3869cc15594d2770617308dd420434b7a";
const OLD_SHA256="60e8491a0a31decb1cc2aca24e34a955ee04c05d841abf4ed0927de362d1e8d4";
const ANCHOR="/* tools/verify_living_pet_arena_snap_provenance.mjs */";
const allowed=["M\tdocs/living-pet-arena-slice.md","D\timages/pet_arena/motion-v2/husky_alpha-3.webp","D\timages/pet_arena/motion-v2/icywolf_alpha-3.webp","M\tindex.html","M\tjs/arena.js","M\tjs/boot_loaders.js","M\ttools/companion-combat-v2/ART-PROVENANCE.md","M\ttools/companion-combat-v2/bake.py","M\ttools/companion-combat-v2/manifest.json","M\ttools/verify_pack_signal_browser.mjs","A\timages/pet_arena/motion-v2/husky_alpha-4.webp","A\timages/pet_arena/motion-v2/icywolf_alpha-4.webp","A\ttools/companion-combat-v2/brace.py","A\ttools/companion-combat-v2/pose-sources/husky_alpha-lower.png","A\ttools/companion-combat-v2/pose-sources/icywolf_alpha-lower.png"];
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:64*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyLivingPetArenaDefeat}=await import('./${HELPER.slice(6)}');
 verifyLivingPetArenaDefeat(expected);process.exit(0);
}
`;}

export function verifyLivingPetArenaDefeat(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),BASE_TREE);
 assert.equal(git("rev-parse",RUNTIME+"^{tree}"),RUNTIME_TREE);
 git("merge-base","--is-ancestor",BASE,RUNTIME);
 git("merge-base","--is-ancestor",RUNTIME,"HEAD");
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,RUNTIME).split("\n").sort(),allowed.slice().sort());
 assert.deepEqual(git("diff","--name-status","--no-renames",RUNTIME,"HEAD").split("\n").sort(),
   ["M\t"+OWNER,"A\t"+HELPER].sort());
 for(const item of allowed){
   const path=item.slice(2);
   if (item.startsWith("D")) {
     assert.match(git("ls-tree",BASE,"--",path),/^100644 blob [a-f0-9]{40}\t/);
     assert.equal(git("ls-tree",RUNTIME,"--",path),"");
     assert.equal(git("ls-tree","HEAD","--",path),"");
     assert.equal(existsSync(path),false);
     continue;
   }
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
 const folder=mkdtempSync(join(tmpdir(),"living-pet-arena-fe-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS Living Pet Arena runtime and original Pack Signal frontend history");
}
