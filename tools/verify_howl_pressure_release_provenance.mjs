/** Seal the exact Howl Pressure V1 runtime and run the untouched historical provenance chain. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="c0ae0c61a23e11e70e3851d5cee3fd99f523fb27", TREE="f43c7c500ee28ce462db0f64bdb88010fdfdaeeb";
const HELPER="tools/verify_howl_pressure_release_provenance.mjs", OWNER="tools/verify_tactical_premium_integration.mjs";
const ANCHOR="/* tools/verify_husky_alpha_motion_rc_provenance.mjs */";
const pins={
 "js/boot_loaders.js":["M","ace284435abe18b622db0bb0d7021de8c308fd0d"],
 "js/tactical_ops.js":["M","e20c70f82e060d5e200484c40c6e113099893851"],
 "tactical-ops-src/audio.ts":["M","2fa7fadb4cdea1084f02b6bebcb92eb44fd9abdd"],
 "tactical-ops-src/store/battleStore.ts":["M","d38014fd101f775b3a65d929574dad788d180c0f"],
 "tactical-ops-src/styles.ts":["M","5f797c675e56fd3cf36161b2957cf3c6dc52fae1"],
 "tactical-ops-src/ui/Battle.tsx":["M","9b7067afe292722a4e303355ce27029d14076b94"],
 "tactical-ops-src/ui/ConfirmedSkillFx.tsx":["M","fd84336f5c57307e69bfe6dded1c1f649873051b"],
 "tactical-ops-src/ui/HowlPressureFx.tsx":["A","ff425b33caafa32906390d2c01d39b3d5c2a157c"],
 "tactical-ops-src/ui/howlPressure.css":["A","2789f821b38c85f565123c154eb5ca9c1cf69994"],
 "tactical-ops-src/ui/howlPressure.ts":["A","f9c0ee0d07148d67cf07b23261b8acc165a45181"],
 "tactical-ops-src/version.ts":["M","7a34a2d27700bd5157e3ec73668bcf2ae77b3a66"],
 "tools/final_rc_css_profile.mjs":["M","9cc67354c2483e3e8d80a5fd4e613af50facf7b9"],
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:16*1024*1024}).trim();
export function block(hash) { return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyHowlPressureRelease}=await import('./${HELPER.slice(6)}');
 verifyHowlPressureRelease(expected);process.exit(0);
}
`;}
export function verifyHowlPressureRelease(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"howl-pressure-history-")), checkout=join(folder,"base");
 try {
  git("worktree","add","--detach",checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
  try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS exact Howl Pressure V1 scope, legacy fallback, and unchanged historical chain");
}
