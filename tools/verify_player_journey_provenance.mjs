/** Preserve exact production provenance before validating the independent Journey overlay. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync, readFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="100f4d4286425870dbf3148e3b956c186aeb40ce";
const TREE="91efe827f738e4e2391fcf3d67c6de0421e6de69";
const OWNER="tools/verify_tactical_premium_integration.mjs";
const SELF="tools/verify_player_journey_provenance.mjs";
const ANCHOR="/* tools/verify_pet_progression_provenance.mjs */";
const approved={
  "index.html":["M","32aa5fdf6639f82bb628a3405283751b4b289a7d"],
  "js/story_delivery.js":["M","678bbc1996219ab8bbabaca30bd6f70ec008acbe"],
  "tools/verify_player_journey_browser.mjs":["A","66765faa25c9e6e031cc053032e86739bc0c9b1f"],
  ".github/workflows/player-progression-journey-v1.yml":["A","c5e4363e7e05d42dd1f613614e877ee75fa8f19f"],
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${SELF} */
if (git('ls-tree','HEAD','${SELF}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${SELF}').trim(),expected);
 assert.equal(git('hash-object','--path=${SELF}','${SELF}').trim(),expected);
 const {verifyPlayerJourney}=await import('./${SELF.slice(6)}');
 verifyPlayerJourney(expected);process.exit(0);
}
`;}
export function verifyPlayerJourney(helperHash) {
  assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
  git("merge-base","--is-ancestor",BASE,"HEAD");
  const files={...approved,[SELF]:["A",helperHash]};
  assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),
    [...Object.entries(files).map(([p,[status]])=>status+"\t"+p),"M\t"+OWNER].sort());
  for (const [path,[,hash]] of Object.entries(files)){
    assert.equal(git("rev-parse","HEAD:"+path),hash,path);
    assert.equal(git("hash-object","--path="+path,path),hash,path);
  }
  const earlier=git("show",BASE+":"+OWNER);
  assert.equal(earlier.split(ANCHOR).length,2);
  const expected=earlier.replace(ANCHOR,block(helperHash)+ANCHOR);
  assert.equal(git("show","HEAD:"+OWNER),expected);
  assert.equal(readFileSync(OWNER,"utf8").trim(),expected);
  git("diff","--exit-code","HEAD","--");
  assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json",
    "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
  const folder=mkdtempSync(join(tmpdir(),"journey-provenance-")), checkout=join(folder,"base");
  try {
    git("worktree","add","--detach",checkout,BASE);
    execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
  } finally {
    try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
  }
  console.log("PASS Player Progression Journey V1 exact overlay and unchanged #377 provenance");
}
