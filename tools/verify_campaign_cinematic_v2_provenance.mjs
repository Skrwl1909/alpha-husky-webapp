/** Verify the exact candidate delta and run accepted historical checks unchanged. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="4f884b0a6d68e95c818bc7ff7bc918fc7fe078bc", BASE_TREE="9ce8d21664a21250d73e6ba2861212f1f97ddbd0";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_campaign_cinematic_v2_provenance.mjs", ANCHOR="/* tools/verify_tactical_archive_layout_provenance.mjs */";
const approved={
  "js/boot_loaders.js": [
    "M",
    "019d460a4dbdb0255e9030d0646802bfbfa9df4b"
  ],
  "js/tactical_ops.js": [
    "M",
    "30e87856e869f95e7e70315e9005865bdb764019"
  ],
  "tactical-ops-src/ui/OP03Cinematic.tsx": [
    "M",
    "1abb1e6b29fffb304a9e8c3126daa197d05ddd2e"
  ],
  "tactical-ops-src/ui/op03Cinematic.css": [
    "M",
    "53c7c9a243b138f44fe091f08d356278f4a68495"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "778f6c3405d62329c0b9b2685912b2162416fe0c"
  ],
  "tools/final_rc_css_profile.mjs": [
    "M",
    "6c0c88874d22f0fd41c047e217721730d693234e"
  ],
  "tools/verify_campaign_cinematic_v2_browser.mjs": [
    "A",
    "b5d79139e92b25e4b09c255c04cbadb83c25c434"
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
  const temp=mkdtempSync(join(tmpdir(),"cinematic-v2-history-")),check=join(temp,"accepted");
  try{
    git("worktree","add","--detach",check,BASE);
    execFileSync(process.execPath,[OWNER],{cwd:check,stdio:"inherit"});
  }finally{try{git("worktree","remove","--force",check);}finally{rmSync(temp,{recursive:true,force:true});}}
  console.log("PASS candidate delta and unchanged historical provenance: "+HELPER);
}
