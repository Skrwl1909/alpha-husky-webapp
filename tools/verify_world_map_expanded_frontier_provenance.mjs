/** Keep the historical Equipment and Map release chain intact. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="1e054b0964826d4e3fd3e359f6fcfc49dc16a105",TREE="79b3b4652e2c62c3d1ea857531a0884c5fd99272";
const HELPER="tools/verify_world_map_expanded_frontier_provenance.mjs",OWNER="tools/verify_tactical_premium_integration.mjs",ANCHOR="/* tools/verify_equipment_instance_provenance.mjs */";
const pinned={
  ".github/workflows/first-session-closure-v1.yml": [
    "M",
    "093b15ac6db3da4f0ab942dc7aba81e916e24fab"
  ],
  "docs/world-map-v3-expanded-frontier.md": [
    "A",
    "6bba24883f0ac840c046f5a6c2428ecc4fdbd10e"
  ],
  "docs/world-map-v3-expanded-frontier.sha256": [
    "A",
    "a7e14b6b3bbf7507c10de63190a6439671740469"
  ],
  "index.html": [
    "M",
    "af6732426f6bfc11557baa36daf89f1ea2da22ce"
  ],
  "js/map_sections_v2.js": [
    "M",
    "9ed4ea8065c635ee4a0d5cc6f88972839726dafd"
  ],
  "tools/verify_world_map_v3_native_browser.mjs": [
    "M",
    "eb3615e2f0a0e14f4b0d7d2c3b729cac0f7a28c7"
  ],
  "world-map-v3/24v-rc1/assets/world/expanded-night-010.webp": [
    "A",
    "88561ed6134c0d51761f3a34b75640ebf8ace488"
  ],
  "world-map-v3/24v-rc1/assets/world/expanded-view-010.webp": [
    "A",
    "3708039133bfe9335e48ab7e78065d0ac6c9c8f6"
  ],
  "world-map-v3/24v-rc1/assets/world/expanded-views.json": [
    "A",
    "50a2c9d4230fdf3c540bbc78a9cdecba13768c03"
  ],
  "world-map-v3/24v-rc1/index.html": [
    "M",
    "99a0cbbde06bc86e31a8576f5f174f985c36b82a"
  ],
  "world-map-v3/24v-rc1/js/game-host.js": [
    "M",
    "3b486308f5bbefd8882f7b4547a9446e903dd2ca"
  ],
  "world-map-v3/24v-rc1/js/main.js": [
    "M",
    "5d762e55303c0898d51b8e811546652e3fb5ed4d"
  ],
  "world-map-v3/24v-rc1/style.css": [
    "M",
    "ab1687791cebd5f1a3f74ca563cd27833d13d268"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyExpandedFrontier}=await import('./${HELPER.slice(6)}');
 verifyExpandedFrontier(expected);process.exit(0);
}
`;}
export function verifyExpandedFrontier(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const expected={...pinned,[HELPER]:["A",expectedHelper]};
 const names=[...Object.entries(expected).map(([p,[status]])=>status+"\t"+p),"M\t"+OWNER].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),names);
 for(const [path,[,hash]] of Object.entries(expected)){
   assert.equal(git("rev-parse","HEAD:"+path),hash,path);
   assert.equal(git("hash-object","--path="+path,path),hash,path);
 }
 const earlier=git("show",BASE+":"+OWNER);
 assert.equal(earlier.split(ANCHOR).length,2);
 const dispatch=earlier.replace(ANCHOR,block(expectedHelper)+ANCHOR);
 assert.equal(git("show","HEAD:"+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,"utf8").trim(),dispatch);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json","world-map-v3",
   "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
 const folder=mkdtempSync(join(tmpdir(),"expanded-frontier-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS Expanded Frontier exact scope and unchanged historical Equipment/Map release chain");
}
