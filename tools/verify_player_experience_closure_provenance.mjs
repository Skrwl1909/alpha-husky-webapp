/** Seal this exact frontend delta; run all preserved guards on the shipped predecessor. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="ea3e864ed4045af738ef45ae71e16ef722762822", TREE="59b21ba058a78b43a63e49625a5918e0ece8b6fe";
const HELPER="tools/verify_player_experience_closure_provenance.mjs";
const OWNER="tools/verify_tactical_premium_integration.mjs";
const ANCHOR="/* tools/verify_living_sky_provenance.mjs */";
const PINS={
  "css/hub_premium.css": "9253ded3332970cb426fa502b5aaa000f3d41125",
  "css/tactical_arena_v1.css": "0f4a75cc839b01f50f938c20a44e875d5fd6dd73",
  "index.html": "8483a6d3414f6914542e2281eba2d02a3ac24b74",
  "js/boot_loaders.js": "3f765aba66637820491cbeab90d6e685c1889d72",
  "js/missions.js": "ca9a2092df214d85101bd6439ea9575efc95a08b",
  "js/tactical_ops.js": "fdf935b3798c41f09f66a7a462ffa31e0f3fb5a8",
  "tactical-ops-src/ui/TacticalArena.tsx": "80f745a7f5d1e8fb0cdd840a9cffd57deebf73d0",
  "tactical-ops-src/version.ts": "6bb8b2ba4168dd5a7113cfcfe346c68a00c68062",
  "tools/verify_living_mission.mjs": "4a3340ee6902e1d3f29cc2b0633517104d2fc311",
  "tools/verify_pack_signal_browser.mjs": "5c7214cd952525c3d6ca83ffd5f5ed56b7603908",
  "tools/verify_tactical_arena_browser.mjs": "78cee7ab8b7424d53bb92f65e3eca8d906537420"
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:24*1024*1024}).trim();
export function block(hash) {
 return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyPlayerExperienceClosure}=await import('./${HELPER.slice(6)}');
 verifyPlayerExperienceClosure(expected);process.exit(0);
}
`;
}
export function verifyPlayerExperienceClosure(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const expected=[...Object.keys(PINS).map(p=>"M\t"+p),"A\t"+HELPER,"M\t"+OWNER].sort();
 assert.deepEqual(git("diff","--no-renames","--name-status",BASE,"HEAD").split("\n").sort(),expected);
 for (const [path,hash] of Object.entries({...PINS,[HELPER]:expectedHelper})) {
  assert.equal(git("rev-parse","HEAD:"+path),hash,path);
  assert.equal(git("hash-object","--path="+path,path),hash,path);
 }
 const old=git("show",BASE+":"+OWNER);
 assert.equal(old.split(ANCHOR).length,2);
 assert.equal(readFileSync(OWNER,"utf8").trim(),old.replace(ANCHOR,block(expectedHelper)+ANCHOR));
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json","world-map-v3","tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
 const sri=createHash("sha256").update(readFileSync("css/tactical_arena_v1.css")).digest("base64");
 assert.ok(readFileSync("tactical-ops-src/ui/TacticalArena.tsx","utf8").includes("sha256-"+sri),"Arena stylesheet must match source SRI");
 assert.ok(readFileSync("js/tactical_ops.js","utf8").includes("sha256-"+sri),"Arena stylesheet must match compiled SRI");
 console.log("PASS exact Player Experience frontend scope and Arena SRI; running historical guards");
 const folder=mkdtempSync(join(tmpdir(),"player-closure-history-")), checkout=join(folder,"base");
 try {
  git("worktree","add","--detach",checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
  try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS unchanged Living Sky, Unified Production V1 and preserved provenance");
}
