/** Sealed Living Pet Arena successor; the complete Pack Signal and preceding chains still run. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {existsSync,mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="7ecd455a41f2ec788064d13a8865401657c73c6c", BASE_TREE="3fa46983e6e1a66e49e9250660675a0d342e971c";
const RUNTIME="4909c32de13fb73839dfde9b601c31b0511b1fc9", RUNTIME_TREE="772a2f99f845d630509158c313e077d7a20d5aa7";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_living_pet_arena_recoil_provenance.mjs";
const OLD_GUARD="7dbe435e62f9d5a20a5485fc4fc2d3107dd7176b";
const OLD_SHA256="8b8ac9bc80f59651eca0b61cea4685d8c94b718fae7e1f785a5c81572e44aab0";
const ANCHOR="/* tools/verify_living_pet_arena_travel_provenance.mjs */";
const allowed=["M\tcss/pet_arena.css","A\timages/pet_arena/motion-v2/husky_alpha-6.webp","A\timages/pet_arena/motion-v2/icywolf_alpha-6.webp","M\tindex.html","M\tjs/arena.js","M\tjs/boot_loaders.js","M\ttools/companion-combat-v2/ART-PROVENANCE.md","M\ttools/companion-combat-v2/bake.py","M\ttools/companion-combat-v2/manifest.json","A\ttools/companion-combat-v2/recoil.py","M\ttools/verify_pack_signal_browser.mjs","D\timages/pet_arena/motion-v2/husky_alpha-5.webp","D\timages/pet_arena/motion-v2/icywolf_alpha-5.webp"];
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:64*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyLivingPetArenaRecoil}=await import('./${HELPER.slice(6)}');
 verifyLivingPetArenaRecoil(expected);process.exit(0);
}
`;}

export function verifyLivingPetArenaRecoil(expectedHelper) {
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
