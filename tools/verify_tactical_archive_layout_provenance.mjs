/** Verify the exact candidate delta and run accepted historical checks unchanged. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="0f2dc0abf3347aece4cd27c9cb310ca65d3d2351", BASE_TREE="aca5a7a9bfa14724d702331ee2b36ccc0aa50acf";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_tactical_archive_layout_provenance.mjs", ANCHOR="/* tools/verify_tactical_contact_sync_provenance.mjs */";
const approved={
  "js/boot_loaders.js": [
    "M",
    "d91f5c6f4ee2d0bcb858b6585647b94aa6e7dd88"
  ],
  "js/tactical_ops.js": [
    "M",
    "09da0955c9fc04a2e941507cee45288f76fb2131"
  ],
  "tactical-ops-src/ui/op03Cinematic.css": [
    "M",
    "afbd46b37b2848bb8dfada41677107ddba4e438d"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "91275cc1f8279abb81e36ab298e61d6ad61b9b82"
  ],
  "tools/final_rc_css_profile.mjs": [
    "M",
    "89e204670d29bab393a57c4f895b18b0e6b69ab9"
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
  const temp=mkdtempSync(join(tmpdir(),"archive-layout-history-")),check=join(temp,"accepted");
  try{
    git("worktree","add","--detach",check,BASE);
    execFileSync(process.execPath,[OWNER],{cwd:check,stdio:"inherit"});
  }finally{try{git("worktree","remove","--force",check);}finally{rmSync(temp,{recursive:true,force:true});}}
  console.log("PASS candidate delta and unchanged historical provenance: "+HELPER);
}
