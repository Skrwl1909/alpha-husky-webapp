/** Seal Arena Discovery P0 and run the exact shipped Howl and historical checks on the pinned base. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="4d7c2be872db8e95a58ba386d6d2891cb542ad35", TREE="b1d210b20abc6be40e2a1e7f8b2d5b7da8bc7506";
const HELPER="tools/verify_arena_discovery_release_provenance.mjs", OWNER="tools/verify_tactical_premium_integration.mjs";
const ANCHOR="/* tools/verify_howl_pressure_release_provenance.mjs */";
const pins={
 "css/hub_premium.css":["M", "cd6a7113c48b6da0933136940c7d9d52e07606eb"],
 "index.html":["M", "93113c95d754f3a1cb848574c997d37a82f8c10f"],
 "js/arena.js":["M", "34d87089b3e24052a037f37e1d09a64d5559507d"],
 "js/boot_loaders.js":["M", "2923d6ba23083ec7b325ac9033fe9a835ccad10d"],
 "js/home_nav.js":["M", "7b6af8ae9b97b2979c9497e1b263d375f3345f0f"],
 "js/pack_signal.js":["M", "e920768987a6e6225b3d5a286457995089054596"],
 "js/tactical_ops.js":["M", "41113f2abecfd4190585657e961d22a0242157cf"],
 "tactical-ops-src/host/bootstrap.ts":["M", "3c99745f40c08d27c0f799d1ddbc6969d056b88c"],
 "tactical-ops-src/ui/App.tsx":["M", "4f9bcf06703c4af8106a8922c0a631f48a57fab5"],
 "tactical-ops-src/ui/TacticalArena.tsx":["M", "e9a6fae66cba7536ef165ff07f08528aa55b22cc"],
 "tactical-ops-src/version.ts":["M", "798fbbaa821dd3b3e6c55464a8563acd2fb7aaf9"],
 "tools/verify_living_network_hub_v3_browser.mjs":["M", "ea698a7353c9807ae402084dc6f5b62e41b299ff"],
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:16*1024*1024}).trim();
export function block(hash) { return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyArenaDiscoveryRelease}=await import('./${HELPER.slice(6)}');
 verifyArenaDiscoveryRelease(expected);process.exit(0);
}
`;}
export function verifyArenaDiscoveryRelease(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const expected={...pins,[HELPER]:["A",expectedHelper]};
 const names=[...Object.entries(expected).map(([p,[status]])=>status+"	"+p),"M	"+OWNER].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),names);
 for(const [path,[,hash]] of Object.entries(expected)) {
  assert.equal(git("rev-parse","HEAD:"+path),hash,path);
  assert.equal(git("hash-object","--path="+path,path),hash,path);
 }
 // The previously shipped still/animated visual fallback is unchanged.
 const fallback="tactical-ops-src/ui/confirmedSkillFx.css";
 assert.equal(git("rev-parse","HEAD:"+fallback),git("rev-parse",BASE+":"+fallback));
 const style=readFileSync(fallback,"utf8");
 assert.match(style,/t-confirmed-fx-wave/);
 assert.match(style,/prefers-reduced-motion:reduce/);
 const prior=git("show",BASE+":"+OWNER);
 assert.equal(prior.split(ANCHOR).length,2);
 const dispatch=prior.replace(ANCHOR,block(expectedHelper)+ANCHOR);
 assert.equal(git("show","HEAD:"+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,"utf8").trim(),dispatch);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json","world-map-v3",
  "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
 const folder=mkdtempSync(join(tmpdir(),"arena-discovery-history-")), checkout=join(folder,"base");
 try {
  git("worktree","add","--detach",checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
  try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS exact Arena Discovery P0 scope, unchanged fallback and shipped Howl provenance");
}
