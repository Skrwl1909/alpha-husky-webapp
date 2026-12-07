/** Pin the frontend-only Hub delta and execute the unmodified released history. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = "812df80da0465c521dc2d1bb43f4ffe07e685ac6";
const TREE = "d51b8c002962ea177618cdc1f526b75bf04addb4";
const OWNER = "tools/verify_tactical_premium_integration.mjs";
const HELPER = "tools/verify_living_network_hub_v3_provenance.mjs";
const ANCHOR = "/* tools/verify_pet_arena_pack_v1_provenance.mjs */";
const APPROVED = {
  ".github/workflows/hub-concentric-core-v1.yml": [
    "M",
    "8639e3c56208ba911d931e44420650ea80028f5b"
  ],
  "assets/images/hub_v3/moonlab-banner.webp": [
    "A",
    "8f61294d66bc26a42b12aae320850fd72b82b332"
  ],
  "assets/images/hub_v3/pet-arena-banner.webp": [
    "A",
    "557ac4591e8411eb4b1f520917a844e858ccf266"
  ],
  "assets/images/hub_v3/tactical-ops-banner.webp": [
    "A",
    "f1f088b3baeadfc35776244dd835b0a5c4aa9280"
  ],
  "css/hub_premium.css": [
    "M",
    "2d32688d8f906b54b18cd126d2ac047c625333c4"
  ],
  "docs/LIVING_NETWORK_HUB_V3.md": [
    "A",
    "8158dc04973704803b095e6cb2c83a887a69a4f2"
  ],
  "docs/LIVING_NETWORK_HUB_V3_ART.sha256": [
    "A",
    "3a61bad754dafccbc2c5b8928a82d81ea7c26f6d"
  ],
  "index.html": [
    "M",
    "ffc5be6b24d60e0bf5147a46b3b66a94ca4e7dfa"
  ],
  "js/arena.js": [
    "M",
    "6be8ffb247eb34c33c63face4530412cf9db82de"
  ],
  "js/boot_loaders.js": [
    "M",
    "cf7067124a5f383b113b843764f91d7a34b2f987"
  ],
  "js/guided_navigation.js": [
    "M",
    "37ad1732ee43ea9f601c3ea7f8b86f1ee12bb4c3"
  ],
  "js/home_nav.js": [
    "M",
    "b0464bcba7eaf5ea96c187b5d7ef2cbc162e79c0"
  ],
  "js/hub_premium.js": [
    "M",
    "1c69cc34c28e9e67ff5d48260dc115544a956d89"
  ],
  "js/mypets.js": [
    "M",
    "2eaab48ef02bc42298251999fc9d0e9a1c353469"
  ],
  "tools/verify_first_session_atlas_map_browser.mjs": [
    "M",
    "73784c34efd915e1157682fc3655943dc4e10553"
  ],
  "tools/verify_living_network_hub_v3_browser.mjs": [
    "A",
    "9477a1d9035b914dbd0261dfe5469d653a992161"
  ],
  "tools/verify_pet_arena_browser.mjs": [
    "M",
    "bac25c5ee2c601a21f1dd35443574c516bca5950"
  ],
  "tools/verify_reward_guide_browser.mjs": [
    "M",
    "782ae23bd3b120ebfeb6b5c6866696e8d45d3bc5"
  ]
};
const git = (...args) => execFileSync("git", args, {encoding:"utf8",maxBuffer:32*1024*1024}).trim();

export function dispatchBlock(hash) {
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyHub}=await import('./${HELPER.slice(6)}');
 verifyHub(expected);process.exit(0);
}
`;
}

export function verifyHub(expectedHelper) {
  assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
  git("merge-base","--is-ancestor",BASE,"HEAD");
  const expected = {...APPROVED,[HELPER]:["A",expectedHelper]};
  const paths = Object.entries(expected).map(([path,[kind]])=>kind+"\t"+path);
  assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),[...paths,"M\t"+OWNER].sort());
  for (const [path,[,sha]] of Object.entries(expected)) {
    assert.equal(git("rev-parse","HEAD:"+path),sha,path);
    assert.equal(git("hash-object","--path="+path,path),sha,path);
  }
  const original = git("show",BASE+":"+OWNER);
  assert.equal(original.split(ANCHOR).length,2);
  const exact = original.replace(ANCHOR,dispatchBlock(expectedHelper)+ANCHOR);
  assert.equal(git("show","HEAD:"+OWNER),exact);
  assert.equal(readFileSync(OWNER,"utf8").trim(),exact);
  git("diff","--exit-code","HEAD","--");
  assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json",
    "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
  const home = mkdtempSync(join(tmpdir(),"living-network-history-"));
  const checkout = join(home,"accepted");
  try {
    git("worktree","add","--detach",checkout,BASE);
    execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
  } finally {
    try {git("worktree","remove","--force",checkout);} finally {rmSync(home,{recursive:true,force:true});}
  }
  console.log("PASS exact Living Network Hub V3 overlay; unmodified Pet Arena and Tactical Ops provenance rerun");
}
