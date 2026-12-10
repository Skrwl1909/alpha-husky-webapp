/** Sealed Living Pet Arena successor; the complete Pack Signal and preceding chains still run. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {existsSync,mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="a7b9c1d863c0486471dda614643dc2011849108c", BASE_TREE="47553398e8720dc1a87cb68fc5eaaa5c14b5dc11";
const RUNTIME="09be52b877c4a8e4a6759c4bb45c9fdd196cee9c", RUNTIME_TREE="dcbcb42bf1d6c1bc3f6de3774666d7c39ab354dd";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_living_pet_arena_replant_provenance.mjs";
const OLD_GUARD="72fc1cbfc03a9520529f984dbc9491ed89e589e5";
const OLD_SHA256="0a487b49d126925c3505b745773d625a1064d92ddb8621761b16d64214bcb797";
const ANCHOR="/* tools/verify_living_pet_arena_recoil_provenance.mjs */";
const allowed=["D\timages/pet_arena/motion-v2/husky_alpha-6.webp", "A\timages/pet_arena/motion-v2/husky_alpha-7.webp", "D\timages/pet_arena/motion-v2/icywolf_alpha-6.webp", "A\timages/pet_arena/motion-v2/icywolf_alpha-7.webp", "M\tindex.html", "M\tjs/arena.js", "M\tjs/boot_loaders.js", "M\ttools/companion-combat-v2/ART-PROVENANCE.md", "M\ttools/companion-combat-v2/bake.py", "M\ttools/companion-combat-v2/locomotion.py", "M\ttools/companion-combat-v2/manifest.json", "A\ttools/companion-combat-v2/verify_replant.py"];
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:64*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyLivingPetArenaReplant}=await import('./${HELPER.slice(6)}');
 verifyLivingPetArenaReplant(expected);process.exit(0);
}
`;}

export function verifyLivingPetArenaReplant(expectedHelper) {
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
