/** Pin tactical_arena_premium_combat and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="1a20cf6c737e17e9a56b3d01b5a9850824d4dda9", TREE="630202ac79eae51671b5eac52a0c8d14cc1e8a36";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_tactical_arena_premium_combat_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_arena_preview_recovery_provenance.mjs */";
const approved={
  "css/tactical_arena_v1.css": [
    "M",
    "742beb28b5ac0c67997d6cb17e76c026c98338b0"
  ],
  "docs/tactical-arena-premium-combat-v1-qa.md": [
    "A",
    "ae36193cc12038c4d171d319d73b6c351ae70bae"
  ],
  "js/boot_loaders.js": [
    "M",
    "1414d9a8bedb3618d7fbcbf02bdc9087801e60c1"
  ],
  "js/tactical_ops.js": [
    "M",
    "8fe4327d50cfbe7d3179930ae1a6c666c77c639c"
  ],
  "tactical-ops-src/host/tacticalArena.ts": [
    "M",
    "f49971623c2bc9217a128de06554f017a2a4f166"
  ],
  "tactical-ops-src/ui/Battle.tsx": [
    "M",
    "40b1fedcc922c4f0c52b271774a6dc1dbf62496d"
  ],
  "tactical-ops-src/ui/TacticalArena.tsx": [
    "M",
    "fe746232ef9d0350e681a0c4afb83231c15121ee"
  ],
  "tactical-ops-src/ui/combatPresentation/SkinnedActor.tsx": [
    "M",
    "dd230cc04f191f5e737cd901da500e27400e737a"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "91b404ae2c6c1f22b7ab7f15c5d4d4fac83ad078"
  ],
  "tools/verify_tactical_arena_browser.mjs": [
    "M",
    "44b554e38e17a7f967e1b1badcafc5b4adac40f9"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyTacticalArenaPremiumCombat}=await import('./${HELPER.slice(6)}');
 verifyTacticalArenaPremiumCombat(expected);process.exit(0);
}
`;}
export function verifyTacticalArenaPremiumCombat(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"tactical_arena_premium_combat-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS tactical_arena_premium_combat scope and unchanged release history");
}
