/** Sealed Living Pet Arena successor; the complete Pack Signal and preceding chains still run. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="736e0991473691233f29d59e60262e171d4a9d5a", BASE_TREE="23bb79b0a3290d19f0d351d2b3ec94cf3a6b3ca3";
const RUNTIME="1d35f3052c03b386a94e61a803065e56b9f6b839", RUNTIME_TREE="def101a2c95711d9db2f93ee43890a2030eee466";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_living_pet_arena_art_provenance.mjs";
const OLD_GUARD="c6544abef44c39032128d79fe0453621f2591963";
const OLD_SHA256="466f4cab29ef0479eb754f56da892af699f9eece7bfb0ad8c58194ecaad09107";
const ANCHOR="/* tools/verify_living_pet_arena_provenance.mjs */";
const allowed=["A\timages/pet_arena/motion-v2/husky_alpha-2.webp","A\timages/pet_arena/motion-v2/icywolf_alpha-2.webp","A\ttools/companion-combat-v2/ART-PROVENANCE.md","A\ttools/companion-combat-v2/POSE-HANDOFF.md","A\ttools/companion-combat-v2/bake.py","A\ttools/companion-combat-v2/manifest.json","A\ttools/companion-combat-v2/pose-sources/husky_alpha-brace.png","A\ttools/companion-combat-v2/pose-sources/husky_alpha-settled.png","A\ttools/companion-combat-v2/pose-sources/icywolf_alpha-brace.png","A\ttools/companion-combat-v2/pose-sources/icywolf_alpha-settled.png","M\tcss/hub_premium.css","M\tcss/pet_arena.css","M\tdocs/living-pet-arena-slice.md","M\tindex.html","M\tjs/arena.js","M\tjs/boot_loaders.js","M\tjs/pet_sprite.js","M\ttools/verify_pack_signal_browser.mjs"];
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:64*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyLivingPetArenaArt}=await import('./${HELPER.slice(6)}');
 verifyLivingPetArenaArt(expected);process.exit(0);
}
`;}

export function verifyLivingPetArenaArt(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"living-pet-arena-fe-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS Living Pet Arena runtime and original Pack Signal frontend history");
}
