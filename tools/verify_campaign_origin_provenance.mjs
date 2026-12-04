/** Verify the exact candidate delta and run accepted historical checks unchanged. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="ca1a0e485fe5fc7bb9537cae4e4cb12b304086a4", BASE_TREE="e77894d7d570c3ad9d8e67d9e2828050e954c55d";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_campaign_origin_provenance.mjs", ANCHOR="/* tools/verify_campaign_cinematic_v2_provenance.mjs */";
const approved={
  ".github/workflows/campaign-origin-v2.yml": [
    "A",
    "fc54a3d989ece9248194feb87361113ba4317a30"
  ],
  "docs/CAMPAIGN_ORIGIN_V2_ASSET_MANIFEST.md": [
    "A",
    "bcd5b9b4d109dea2d797db2c12891bc14530d0f7"
  ],
  "images/tactical_ops/presentation/comms/CO-COM-01.svg": [
    "A",
    "d790e0bc7889dd2f9bf6acc30ad8a80362341c09"
  ],
  "images/tactical_ops/presentation/comms/CO-COM-02.svg": [
    "A",
    "fdd3367f30dab4f79a4ed0d13131f0d46d6ae02d"
  ],
  "js/boot_loaders.js": [
    "M",
    "5a17e843ab7bec9fe66a0715cfe256c98fb4c458"
  ],
  "js/tactical_ops.js": [
    "M",
    "bca3f9abd079df2dac064d4985c60729ed50459a"
  ],
  "tactical-ops-src/data/campaignOriginAuthority.ts": [
    "A",
    "96b22ffbdaa2f7515178feeca84d8100f1fd09a6"
  ],
  "tactical-ops-src/data/campaignOriginNarrative.ts": [
    "A",
    "dce29391ffb94c5027bea2c0386706f86ddd188f"
  ],
  "tactical-ops-src/host/bootstrap.ts": [
    "M",
    "4807e2fefa4cce144f9f28027ae53353d5395560"
  ],
  "tactical-ops-src/host/originMedia.ts": [
    "A",
    "e75a5bea31704734379d89cde4157b1a7ecc56f9"
  ],
  "tactical-ops-src/store/battleStore.ts": [
    "M",
    "04fba506c9aea164196ca81d36324cf247ee3653"
  ],
  "tactical-ops-src/styles.ts": [
    "M",
    "b74ec8c4a1f09e284f844144d91466ed3dc67475"
  ],
  "tactical-ops-src/ui/App.tsx": [
    "M",
    "38ec047613239b36a7af707033b8a7d11cd913ce"
  ],
  "tactical-ops-src/ui/Battle.tsx": [
    "M",
    "2af4166cdbc7d3f6b82db73799e98bb3ac884b4d"
  ],
  "tactical-ops-src/ui/CampaignC1.tsx": [
    "M",
    "ab0969b36b6e04dd63d3c4a960ad408153031ac2"
  ],
  "tactical-ops-src/ui/CampaignC11.tsx": [
    "M",
    "9e21044c803b14a0ccccc161307353af906a7a3e"
  ],
  "tactical-ops-src/ui/CampaignOrigin.tsx": [
    "A",
    "c303d2fe6e6d6ff990554a01ea2f7c41e5bdc567"
  ],
  "tactical-ops-src/ui/CampaignTransmission.tsx": [
    "A",
    "1b5e4465f43a6017d104bd467b15154463149df8"
  ],
  "tactical-ops-src/ui/CinematicArchive.tsx": [
    "M",
    "339dc5bb1ae210a9275b67e75ebc5fe843831143"
  ],
  "tactical-ops-src/ui/OriginCinematic.tsx": [
    "A",
    "f188cb25ae9395b2dc0935617635c43be532a888"
  ],
  "tactical-ops-src/ui/StoryResultView.tsx": [
    "M",
    "11256785340840d9b23d82e33c26e8627ee18029"
  ],
  "tactical-ops-src/ui/campaignTransmission.css": [
    "A",
    "3c7506848e5a2ab6bc808ae8644991369b3c50f9"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "7e9d7b34c3b9339793f2a5bf614a8dc525afb06d"
  ],
  "tools/final_rc_css_profile.mjs": [
    "M",
    "dd59628dc7e8aac704d4e60e7bd2c7f0d7baec77"
  ],
  "tools/verify_campaign_c11_browser.mjs": [
    "M",
    "fe8fa4b75ef1c43a43faf5fd3529b88a1c3532aa"
  ],
  "tools/verify_campaign_c1_visual_browser.mjs": [
    "M",
    "97bdc21050704dbd2d7bcef1c77b5388c9d5ba5f"
  ],
  "tools/verify_campaign_origin_authority.mjs": [
    "A",
    "ce09306b4d463d3947d1506b7d82e99fa8d2387c"
  ],
  "tools/verify_campaign_origin_integration_browser.mjs": [
    "A",
    "d65643aa1bd6239c3bd95b4b610edb812f45175b"
  ],
  "tools/verify_campaign_origin_media_browser.mjs": [
    "A",
    "4c194ba19df9f6288a3920a495715177b181f1a3"
  ],
  "tools/verify_campaign_origin_narrative.mjs": [
    "A",
    "c82f72c5dbf66d31bcd390e0a47b07529b29047e"
  ],
  "tools/verify_campaign_transmission_browser.mjs": [
    "A",
    "d46532f0749e49da2a87df4a9f4d421c84650a0b"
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
  const expected=[...Object.entries(approved).map(([path,[status]])=>status+"\t"+path),"A\t"+HELPER,"M\t"+OWNER].sort();
  assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),expected);
  for(const [path,[status,hash]] of Object.entries(approved)){
    if(status!=="D"){
      assert.equal(git("rev-parse","HEAD:"+path),hash,path);
      assert.equal(git("hash-object","--path="+path,path),hash,path);
    }
  }
  const original=git("show",BASE+":"+OWNER);
  assert.equal(original.split(ANCHOR).length,2);
  const dispatcher=original.replace(ANCHOR,dispatchBlock(expectedHelper)+ANCHOR);
  assert.equal(git("show","HEAD:"+OWNER),dispatcher);
  assert.equal(readFileSync(OWNER,"utf8").trim(),dispatcher);
  git("diff","--exit-code","HEAD","--");
  assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","tactical-ops-src","js","css","tools","images/tactical_ops","assets",".github/workflows","docs"),"");
  const temp=mkdtempSync(join(tmpdir(),"campaign-history-")),check=join(temp,"accepted");
  try{
    git("worktree","add","--detach",check,BASE);
    execFileSync(process.execPath,[OWNER],{cwd:check,stdio:"inherit"});
  }finally{try{git("worktree","remove","--force",check);}finally{rmSync(temp,{recursive:true,force:true});}}
  console.log("PASS candidate delta and unchanged historical provenance: "+HELPER);
}
