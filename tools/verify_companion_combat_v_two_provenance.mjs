/** Pin companion_combat_v_two and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="9bdf5872f3a55876a21218ccf3619a6114ecf80c", TREE="f243f6eb185ddcbf7efc5e474b75aa1a075677cf";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_companion_combat_v_two_provenance.mjs";
const ANCHOR="/* tools/verify_companion_duel_stage_provenance.mjs */";
const approved={
  ".github/workflows/pet-arena-pack-progression.yml": [
    "M",
    "9fc2f5191f30ebd973857ce84ce32d430921f2ef"
  ],
  "css/pet_arena.css": [
    "M",
    "c32cf3488c4669b58fd612767dbea742c38409fa"
  ],
  "images/pet_arena/motion-v2/husky_alpha-1.webp": [
    "A",
    "4c78d99c25b35631659c7c12c8ca375636c64c2f"
  ],
  "images/pet_arena/motion-v2/icywolf_alpha-1.webp": [
    "A",
    "753a1c4745192e6792b619bd3ce455b8019f6d43"
  ],
  "index.html": [
    "M",
    "afb0ccc8568fc7f937a024dd8ea4423a1ba0bf04"
  ],
  "js/arena.js": [
    "M",
    "2d55704f0cd880eaa69b22da07c58a2d109fba4e"
  ],
  "js/boot_loaders.js": [
    "M",
    "9f4de98cd8b7f1b7ca1061a55eee134c40281b5b"
  ],
  "js/pet_sprite.js": [
    "M",
    "addad44ba85c88fd0e3d56d2bfd5bc77022a55b8"
  ],
  "tools/companion-combat-v2/POSE-HANDOFF.md": [
    "A",
    "e1e539c2cff2cbd8b9f4b010be9825bcbd936b54"
  ],
  "tools/companion-combat-v2/README.md": [
    "A",
    "5d59c0082415806ca5b161b5cff35b8a50a0c763"
  ],
  "tools/companion-combat-v2/bake.py": [
    "A",
    "1060d247108fa54c20433f24c742c82cc24b4dfc"
  ],
  "tools/companion-combat-v2/manifest.json": [
    "A",
    "38b84f8c8ed2793179635415b842469c2fd7bdce"
  ],
  "tools/companion-combat-v2/replay-fixture.json": [
    "A",
    "b5323a3f6c7dce913d284d7307e2e4d8b679301c"
  ],
  "tools/companion-combat-v2/verify.mjs": [
    "A",
    "b375137e1fb499058ce17d1c3bafddfa002bf37c"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyCompanionCombatVTwo}=await import('./${HELPER.slice(6)}');
 verifyCompanionCombatVTwo(expected);process.exit(0);
}
`;}
export function verifyCompanionCombatVTwo(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"companion_combat_v_two-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS companion_combat_v_two scope and unchanged release history");
}
