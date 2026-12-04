/** Pin the Phase 1 delta, then run the accepted Origin and older checks untouched. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="3c4248b6a643da05f3efee8fd247f45d36a9f030";
const BASE_TREE="1f898516e8f4d043181021431a602f0887fb03f9";
const OWNER="tools/verify_tactical_premium_integration.mjs";
const HELPER="tools/verify_campaign_ladder_p1_provenance.mjs";
const ANCHOR="/* tools/verify_campaign_origin_provenance.mjs */";
const approved={
  ".github/workflows/campaign-ladder-p1.yml": [
    "A",
    "d6bc5d8be589b0bc4305a02fae7709ed229c2ada"
  ],
  "js/boot_loaders.js": [
    "M",
    "8a91795cd2dd6a2bd5e7209b9c3b4fb35694fdf1"
  ],
  "js/campaign_ladder_model.js": [
    "A",
    "fb63b72ef71200b9f731b29c82480598854c67c0"
  ],
  "js/reward_guide_shell.js": [
    "M",
    "b1a8ef0d7ba69745d79cc8796f51088342660cf5"
  ],
  "js/reward_guide_v1.js": [
    "M",
    "9ce169f9a8e4703da6b069cbfd24d67d8da8bf93"
  ],
  "js/tactical_ops.js": [
    "M",
    "6704648c90268278d7bef4882429684287056733"
  ],
  "tactical-ops-src/styles.ts": [
    "M",
    "aeb20eefeee3bca48ab5ccc9ac169e0c4de5852f"
  ],
  "tactical-ops-src/ui/App.tsx": [
    "M",
    "501cdfe7376092cccd9dbff863061e6e49ef6f38"
  ],
  "tactical-ops-src/ui/CampaignC1.tsx": [
    "M",
    "aba704d713bab16bfd13dff9148b9f3fdae95a3e"
  ],
  "tactical-ops-src/ui/CampaignC11.tsx": [
    "M",
    "47752d60b9cd3332fe201615d5a3af274a85a9af"
  ],
  "tactical-ops-src/ui/CampaignLadder.tsx": [
    "A",
    "06710e27e9c01efcdedc8af263c4e3a482688f84"
  ],
  "tactical-ops-src/ui/StoryResultView.tsx": [
    "M",
    "171c0eb4560bde838ae045807b78c0e1845baed2"
  ],
  "tactical-ops-src/ui/campaignLadder.css": [
    "A",
    "c7aa32d934497f0492620e4bdf65a538c8caca96"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "e52837ef551796285afa184712c56b071cd6a034"
  ],
  "tools/final_rc_css_profile.mjs": [
    "M",
    "c4a66cbcdde71cafe3777b1a5b99c067105bcf83"
  ],
  "tools/verify_campaign_ladder_browser.mjs": [
    "A",
    "2c0526d3c8bd059ab401e4fcede39e48dc85c7a9"
  ],
  "tools/verify_reward_guide_browser.mjs": [
    "M",
    "371887d47fc520c5b21335b08c1b62ab75fec1ee"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function dispatchBlock(hash){
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyCandidate}=await import('./${HELPER.slice(6)}');
 verifyCandidate(expected);process.exit(0);
}
`;
}
export function verifyCandidate(expectedHelper){
  assert.equal(git("rev-parse",BASE+"^{tree}"),BASE_TREE);
  git("merge-base","--is-ancestor",BASE,"HEAD");
  const expected=[...Object.entries(approved).map(([path,[kind]])=>kind+"\t"+path),"A\t"+HELPER,"M\t"+OWNER].sort();
  assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),expected);
  for(const [path,[,sha]] of Object.entries(approved)){
    assert.equal(git("rev-parse","HEAD:"+path),sha,path);
    assert.equal(git("hash-object","--path="+path,path),sha,path);
  }
  const original=git("show",BASE+":"+OWNER);
  assert.equal(original.split(ANCHOR).length,2);
  const dispatcher=original.replace(ANCHOR,dispatchBlock(expectedHelper)+ANCHOR);
  assert.equal(git("show","HEAD:"+OWNER),dispatcher);
  assert.equal(readFileSync(OWNER,"utf8").trim(),dispatcher);
  git("diff","--exit-code","HEAD","--");
  assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","tactical-ops-src","js","css","tools","images/tactical_ops","assets",".github/workflows","docs"),"");
  const temp=mkdtempSync(join(tmpdir(),"campaign-ladder-history-")),checkout=join(temp,"accepted");
  try{
    git("worktree","add","--detach",checkout,BASE);
    execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
  }finally{
    try{git("worktree","remove","--force",checkout);}finally{rmSync(temp,{recursive:true,force:true});}
  }
  console.log("PASS Phase 1 exact scope and unchanged accepted Origin provenance");
}
