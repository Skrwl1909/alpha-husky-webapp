/** Sealed Living Pet Arena successor; the complete Pack Signal and preceding chains still run. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {existsSync,mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="2c08279f7541ee1c0ba5752d42fece367e39d8f5", BASE_TREE="f109f22820b16decc98664f8837f098a0c7df111";
const RUNTIME="6466030f06b05f91005d4030df5207938df68a5f", RUNTIME_TREE="3bcd154ce8d0e1040518dd0319c1f955080e3a18";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_living_pet_arena_snap_provenance.mjs";
const OLD_GUARD="f02ba212b10bbdacccb178fe7496a4a3cb0161a9";
const OLD_SHA256="871f89def216e4fb9e23f79fe7e0de5131e7d7b011777ca3ac74f1d372a63da2";
const ANCHOR="/* tools/verify_living_pet_arena_art_provenance.mjs */";
const allowed=["A\timages/pet_arena/motion-v2/husky_alpha-3.webp","A\timages/pet_arena/motion-v2/icywolf_alpha-3.webp","A\ttools/companion-combat-v2/jaw.py","D\timages/pet_arena/motion-v2/husky_alpha-2.webp","D\timages/pet_arena/motion-v2/icywolf_alpha-2.webp","M\tdocs/living-pet-arena-slice.md","M\tindex.html","M\tjs/arena.js","M\tjs/boot_loaders.js","M\tjs/pet_sprite.js","M\ttools/companion-combat-v2/ART-PROVENANCE.md","M\ttools/companion-combat-v2/bake.py","M\ttools/companion-combat-v2/manifest.json","M\ttools/verify_pack_signal_browser.mjs"];
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:64*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyLivingPetArenaSnap}=await import('./${HELPER.slice(6)}');
 verifyLivingPetArenaSnap(expected);process.exit(0);
}
`;}

export function verifyLivingPetArenaSnap(expectedHelper) {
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
