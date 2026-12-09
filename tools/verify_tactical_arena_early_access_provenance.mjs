/** Pin tactical_arena_early_access and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="9bdf5872f3a55876a21218ccf3619a6114ecf80c", TREE="f243f6eb185ddcbf7efc5e474b75aa1a075677cf";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_tactical_arena_early_access_provenance.mjs";
const ANCHOR="/* tools/verify_companion_duel_stage_provenance.mjs */";
const approved={
  ".github/workflows/tactical-arena-v1.yml": [
    "A",
    "57248ad20f3d79d4d46b4e58dbe69867be5a674d"
  ],
  ".vercelignore": [
    "A",
    "a2a23accb6cd5c4a65d3c16240e7f7b5eed80e25"
  ],
  "css/tactical_arena_v1.css": [
    "A",
    "5917218d860560e0ff963a28e75c3e1b3c528536"
  ],
  "js/boot_loaders.js": [
    "M",
    "9bc1233f3017f55a9025e2aceba3f0cd7c46196d"
  ],
  "js/tactical_ops.js": [
    "M",
    "6a872722375cd4ce11599e8511b982607d28c649"
  ],
  "tactical-ops-src/host/foundationProgression.ts": [
    "M",
    "7f35d36272b2fedfdf2bb885ee278355f30aff7d"
  ],
  "tactical-ops-src/host/tacticalArena.ts": [
    "A",
    "9d94f777b3ee916654eba36d978a227bf791bbb7"
  ],
  "tactical-ops-src/ui/App.tsx": [
    "M",
    "9df1f0d73e4f6261f81a498e338d272f8c72d4ef"
  ],
  "tactical-ops-src/ui/Battle.tsx": [
    "M",
    "580265a2ea3a764265cc72eab795bb6852c3549e"
  ],
  "tactical-ops-src/ui/TacticalArena.tsx": [
    "A",
    "f52de19b0b852f6db65008d3b9eb12de5041d97d"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "5e871485f68f3d03c087b27fe774d065fd6bc8a3"
  ],
  "tools/fixtures/tactical-arena-v1-browser.json.gz": [
    "A",
    "90070178af28475afe015bcb94a3bfdf081c51fb"
  ],
  "tools/tactical-arena-production/WORKER_QA.md": [
    "A",
    "a2bbeaa22c89f52cc462328d99a507e8e6147599"
  ],
  "tools/tactical-arena-production/build-worker.mjs": [
    "A",
    "b765a927eaccd6592815e4df4349019e2d9c110a"
  ],
  "tools/tactical-arena-production/runtime.ts": [
    "A",
    "e7a1190c795c9b3eddcaf1c19ea36d10eca56a4c"
  ],
  "tools/tactical-arena-production/verify-worker.mjs": [
    "A",
    "ad6b9e897f30a53461a549eabb21a619fda94408"
  ],
  "tools/tactical-arena-production/worker.ts": [
    "A",
    "be4a8fd5bfb0952284d139f8f32c2c431672bb3b"
  ],
  "tools/tactical-arena-prototype/engine.ts": [
    "A",
    "940e541c93706f678e351b25cbde70d3e5ca3fec"
  ],
  "tools/verify_tactical_arena_browser.mjs": [
    "A",
    "7097dd5a367e09f51f90d0e29e275073baec0dce"
  ],
  "tools/verify_tactical_combat_motion_v1.mjs": [
    "M",
    "6e48b64cd20cad297c1ecdb70f1de96e93ad213e"
  ],
  "tools/verify_tactical_command_deck.mjs": [
    "M",
    "dbba504bd7c3a484096adf63d758dbc020f8f90d"
  ],
  "tools/verify_tactical_defeated_tile_hitbox.mjs": [
    "M",
    "f37865997296ed222e9e5ce5587475fcec01a29f"
  ],
  "tools/verify_tactical_enemy_combat_motion_v1.mjs": [
    "M",
    "cec134e516202d8b3e854c27b00d0741dcebbf49"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyTacticalArenaEarlyAccess}=await import('./${HELPER.slice(6)}');
 verifyTacticalArenaEarlyAccess(expected);process.exit(0);
}
`;}
export function verifyTacticalArenaEarlyAccess(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const files={...approved,[HELPER]:["A",expectedHelper]};
 const expected=[...Object.entries(files).map(([p,[status]])=>status+"\t"+p),"M\t"+OWNER].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),expected);
 for(const [path,[,hash]] of Object.entries(files)){
   assert.equal(git("rev-parse","HEAD:"+path),hash,path);
   assert.equal(git("hash-object","--path="+path,path),hash,path);
 }
 const earlier=git("show",BASE+":"+OWNER);
 assert.equal(earlier.split(ANCHOR).length,2);
 const dispatch=earlier.replace(ANCHOR,block(expectedHelper)+ANCHOR);
 assert.equal(git("show","HEAD:"+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,"utf8").trim(),dispatch);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json",
   "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
 const folder=mkdtempSync(join(tmpdir(),"tactical_arena_early_access-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS tactical_arena_early_access scope and unchanged release history");
}
