/** Pin world_map_v_three_immersive and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="1a20cf6c737e17e9a56b3d01b5a9850824d4dda9", TREE="630202ac79eae51671b5eac52a0c8d14cc1e8a36";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_world_map_v_three_immersive_provenance.mjs";
const ANCHOR="/* tools/verify_tactical_arena_preview_recovery_provenance.mjs */";
const approved={
  "css/map_sections_v2.css": [
    "M",
    "97edd6b40bd4db36f7c3becc2989d1445339c1ff"
  ],
  "docs/world-map-v3-immersive-v1.md": [
    "A",
    "ceb7c30ab33b03b0d1e433350e516f3c3822fe89"
  ],
  "docs/world-map-v3-runtime.sha256": [
    "M",
    "07255097ea8744914bfe99b4ff9322cd34158f8e"
  ],
  "index.html": [
    "M",
    "3a8c46625c2937e91d4409353f53acf03c62d4fa"
  ],
  "js/map_sections_v2.js": [
    "M",
    "f04890792258bad62e4a377ab9e30292a6a5bb10"
  ],
  "tools/verify_world_map_v3_native_browser.mjs": [
    "M",
    "61887be8f89ce962ef95f631b84df4a54dfd85ae"
  ],
  "world-map-v3/24v-rc1/index.html": [
    "M",
    "f3b4b6abdf28fa9be0de42c1cce69c7434b32eab"
  ],
  "world-map-v3/24v-rc1/js/frontier-intel.js": [
    "M",
    "3a1fdf5c7888dc91e78e4ba9cbabe547b3700516"
  ],
  "world-map-v3/24v-rc1/js/game-host.js": [
    "M",
    "a59c74849a547fbfbe0026ac9e96028299b33dac"
  ],
  "world-map-v3/24v-rc1/js/main.js": [
    "M",
    "2aa3a467ab617444e018ca9cba93c03f45c9fe5b"
  ],
  "world-map-v3/24v-rc1/style.css": [
    "M",
    "729cf460939656d38e292eb0dbfd78d84796ce51"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyWorldMapVThreeImmersive}=await import('./${HELPER.slice(6)}');
 verifyWorldMapVThreeImmersive(expected);process.exit(0);
}
`;}
export function verifyWorldMapVThreeImmersive(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"world_map_v_three_immersive-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS world_map_v_three_immersive scope and unchanged release history");
}
