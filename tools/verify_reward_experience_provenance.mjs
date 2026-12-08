/** Exact Reward Experience V1 overlay; rerun the unchanged Inventory Mobile and full release history. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="793bb214751d77e3627fd5ec7eea4b6cdd948789", TREE="56a7eb20bb4be1de5a4fd1793b600e922a7247ee";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_reward_experience_provenance.mjs";
const ANCHOR="/* tools/verify_inventory_mobile_provenance.mjs */";
const approved={
  "assets/item-rarity-crests.svg": [
    "A",
    "f4dd59fee1aaa39e17d373f178d80a4dc6d6372e"
  ],
  "css/inventory_frost_ember.css": [
    "M",
    "c6ef549ec06266f7f0adc664dc8efa448970828b"
  ],
  "css/item_prestige.css": [
    "A",
    "4d7afc647f3071bf90be7247193fa3a405baec93"
  ],
  "docs/REWARD_EXPERIENCE_V1.md": [
    "A",
    "e8e251c5c22062b66faf3d5b584c2574ea8caa04"
  ],
  "index.html": [
    "M",
    "e7b7fa7cbf2f569d55f15f10fe74690a2605812f"
  ],
  "js/boot_loaders.js": [
    "M",
    "9d031888d4dc3a1bcc6ddd233810cdf48c2acd15"
  ],
  "js/forge.js": [
    "M",
    "dc83c204d32a9236331689499fa04a98130d05b2"
  ],
  "js/inventory.js": [
    "M",
    "2970e5545e85003353c770637cf924ef350b5f70"
  ],
  "js/tactical_ops.js": [
    "M",
    "94861916e822b11466039289f507f3a033ae7bad"
  ],
  "tactical-ops-src/data/lootHonors.ts": [
    "M",
    "9f832c5772573e89c1dede0655de4cd49b0f62a2"
  ],
  "tactical-ops-src/host/bootstrap.ts": [
    "M",
    "41c3fd0fce43cb97a9a5d69da23ba8e5c87c4f2b"
  ],
  "tactical-ops-src/host/bridge.ts": [
    "M",
    "8191ad1684dbf9a6b160b9998412da5b03ab1593"
  ],
  "tactical-ops-src/host/foundationProgression.ts": [
    "M",
    "8e5d12889f68ac74a1cff792a202be716e8f20c9"
  ],
  "tactical-ops-src/store/battleStore.ts": [
    "M",
    "50cfbd546741a6b9b4276e045409f8f2f509ad1b"
  ],
  "tactical-ops-src/ui/App.tsx": [
    "M",
    "bd618232a8fe7a542b855efdcda7318541373010"
  ],
  "tactical-ops-src/ui/CampaignLadder.tsx": [
    "M",
    "61706653c02ed8f06b9410d13e86afa9b3b5be29"
  ],
  "tactical-ops-src/ui/CampaignReplay.tsx": [
    "M",
    "14ab3bfdff22f39ba3a309b3e7f2a4ac22fdca56"
  ],
  "tactical-ops-src/ui/FieldOpResults.tsx": [
    "M",
    "347b31a24fbccea439ce1a441b0a68b42c47bb90"
  ],
  "tactical-ops-src/ui/TacticalLootHonors.tsx": [
    "M",
    "d7094eef30c9e0fef30656e166429f9cbc1af073"
  ],
  "tactical-ops-src/ui/fieldOpResults.css": [
    "M",
    "75a215d5460cb1f465a231bd0d3577e67117123c"
  ],
  "tactical-ops-src/ui/rewardPresentation.ts": [
    "A",
    "e791447726f0c4a23267834241c6a4174c63d2a0"
  ],
  "tactical-ops-src/ui/tacticalLootHonors.css": [
    "M",
    "0da3001122b9285d638ee6095b5f6e73ef367d50"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "ff1365e2ed5709a8c8c5d94c3102763881b1e105"
  ],
  "tools/final_rc_css_profile.mjs": [
    "M",
    "fd81ba33003d19db8751ef05c9482ae87230ad55"
  ],
  "tools/verify_campaign_c11_browser.mjs": [
    "M",
    "9ed7b34263c6e18050638726df047abf8e3a5a2c"
  ],
  "tools/verify_tactical_loot_honors.mjs": [
    "M",
    "751bbf0f2c86824ad8c5c2d08c341472ccbefe6c"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyRewardExperience}=await import('./${HELPER.slice(6)}');
 verifyRewardExperience(expected);process.exit(0);
}
`;}
export function verifyRewardExperience(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"reward-experience-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS exact Reward Experience V1 overlay and unchanged Inventory Mobile release proof");
}
