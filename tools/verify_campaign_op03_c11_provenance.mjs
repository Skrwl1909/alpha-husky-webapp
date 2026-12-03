/** Verify the exact candidate delta and run accepted historical checks unchanged. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="80ab6b18bc174bb203c4278745d9f1a67725746f", BASE_TREE="1324fde363b9cff120ab7ec47ef71008078f88fa";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_campaign_op03_c11_provenance.mjs", ANCHOR="/* tools/verify_cinematic_archive_provenance.mjs */";
const approved={
  "docs/CAMPAIGN_OP03_C11_RC1.md": [
    "A",
    "5062e8fb8f04a9bbd64fa58af9d0d83fcae18e10"
  ],
  "js/boot_loaders.js": [
    "M",
    "5fbc0c2d2b1eb9e925d1f6b4db6eb5d7bf0702f2"
  ],
  "js/tactical_ops.js": [
    "M",
    "29da7b8def6a6c1ff83e6a9a2efeb2312ffb1e3e"
  ],
  "tactical-ops-src/combat/deadAirAuthority.ts": [
    "A",
    "d63bb3cb232c652b810a9f7ceecfa554c8b64919"
  ],
  "tactical-ops-src/data/deadAirEncounter.ts": [
    "A",
    "445a6027f0704bb8de481d7cad5cd5a177fff93b"
  ],
  "tactical-ops-src/data/op03C11Narrative.ts": [
    "A",
    "3b1e21e6fc30622cf47f9559c9252a63098c1ce6"
  ],
  "tactical-ops-src/data/op03Narrative.ts": [
    "M",
    "d921ba27867fb49461d30031636492a5a944aa60"
  ],
  "tactical-ops-src/host/campaignC11.ts": [
    "A",
    "83f714cc1bac1cc3b7f292e3bbfbd86929bd764d"
  ],
  "tactical-ops-src/host/cinematicMedia.ts": [
    "M",
    "f4bcfee850bdf2400575ed9489ee788418176bb7"
  ],
  "tactical-ops-src/store/battleStore.ts": [
    "M",
    "d4125debc6d680f98b63ca82e208aecd95210bc9"
  ],
  "tactical-ops-src/ui/App.tsx": [
    "M",
    "77df0f8f0fcb16b76bcd82a1890208d26dc60548"
  ],
  "tactical-ops-src/ui/Battle.tsx": [
    "M",
    "476ac810648bcd71e91937141cbd4853e9962e50"
  ],
  "tactical-ops-src/ui/CampaignC1.tsx": [
    "M",
    "ec54602308e8ec18061898d47bf79c539d1cba82"
  ],
  "tactical-ops-src/ui/CampaignC11.tsx": [
    "A",
    "8985c6424de93cf305a4eb1d07820cb03a54b3e7"
  ],
  "tactical-ops-src/ui/CinematicArchive.tsx": [
    "M",
    "edc83507b07a041de9cc6ad64f5f35ccbb881bda"
  ],
  "tactical-ops-src/ui/OP03Cinematic.tsx": [
    "M",
    "3502df8fca17d75263cabac54ff0d1cf8fb511d0"
  ],
  "tactical-ops-src/ui/op03Cinematic.css": [
    "M",
    "c8a683511f49e145df68a909c034274d911a602e"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "d9b2667277e810e1eb2112160aeb8fdb496072d9"
  ],
  "tools/build_campaign_c11_dead_air.mjs": [
    "A",
    "83986c638f6c5b331abeba36e1205492f8973f9e"
  ],
  "tools/campaign_c11_dead_air_worker.ts": [
    "A",
    "ea71e57f13080f39c6c123e03d6d1a8cecc732f6"
  ],
  "tools/final_rc_css_profile.mjs": [
    "M",
    "34858b3f24746800cdfb5df6117c3a0d93713674"
  ],
  "tools/fixtures/c11_dead_air_fresh_encounter.json": [
    "A",
    "3976f6ef97b53f11ebf127d28bccc42a15c670ee"
  ],
  "tools/verify_campaign_c11_browser.mjs": [
    "A",
    "2b93a73626befb628b89e5c3fd1ee517d1f0d6d1"
  ],
  "tools/verify_campaign_c11_dead_air.mjs": [
    "A",
    "e9e785d11dfcf6759e3b643896097bbdba195f5b"
  ],
  "tools/verify_tactical_ops_failure_recording.mjs": [
    "M",
    "e9aaaf5b5663d3cd07b1e0f1fe51e5e2ab1ce710"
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
