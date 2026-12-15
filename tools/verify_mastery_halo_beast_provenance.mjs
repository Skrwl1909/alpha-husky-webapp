/** Verify the sealed frontend delta, then rerun the unchanged production provenance on #448. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['e79fe7ad72399a8ee7cdaf039301d0293866cdf8'];
const TREE='d40012f3f21ab699c32dc0fa945e15057ab89ce7';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_mastery_halo_beast_provenance.mjs';
const ANCHOR='/* tools/verify_targeted_replay_release_provenance.mjs */';
const PINS=Object.freeze({
  "index.html": [
    "M",
    "100644",
    "c6f1d1d655ba0f2e3456a4ae69bb9c39597a88fe"
  ],
  "js/bloodmoon.js": [
    "M",
    "100644",
    "111955f4c817a8dd787763333c23b2234b40869d"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "430df18679e3c8fb26310bc09f3d5e8a5adc0482"
  ],
  "js/mypets.js": [
    "M",
    "100644",
    "e9435cc62608dc660f72af2e0a33a43f37ae3b21"
  ],
  "tools/verify_bloodmoon_halo_visibility.mjs": [
    "A",
    "100644",
    "90597fa9fd87c6db97fb876b906e74c31247e2c5"
  ],
  "tools/verify_companion_beast_milestone_browser.mjs": [
    "A",
    "100644",
    "78a3d1876e937e49a750fdb7ea34cbbcd9a04ed4"
  ]
});
const gitRaw=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:24*1024*1024});
const git=(...args)=>gitRaw(...args).trim();

function entry(ref,path,mode,blob) {
  assert.equal(git('ls-tree',ref,'--',path),
    `${mode} blob ${blob}\t${path}`,
    'unreviewed blob or file mode: '+path);
}
function workingBlob(path,hash) {
  assert(lstatSync(path).isFile(),'expected regular working file: '+path);
  assert.equal(git('hash-object','--no-filters',path),hash,'unreviewed working blob: '+path);
}

export function masteryHaloBeastBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyMasteryHaloBeast}=await import('./verify_mastery_halo_beast_provenance.mjs');
 verifyMasteryHaloBeast(expected);process.exit(0);
}
`;
}

export function verifyMasteryHaloBeast(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #448 production commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #448 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Mastery Halo + BEAST release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #448 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,masteryHaloBeastBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Mastery Halo + BEAST release source, assets, workflow and generated artifacts on published immutable #448');

  const folder=mkdtempSync(join(tmpdir(),'tactical-visual-evolution-history-'));
  const checkout=join(folder,'base');
  let added=false;
  try {
    git('worktree','add','--quiet','--detach',checkout,BASE);
    added=true;
    execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:'inherit'});
  } finally {
    // Git may register a worktree before it runs out of disk or otherwise fails.
    // Remove only this invocation's checkout, never a tracked predecessor.
    try {
      if (!added && git('worktree','list','--porcelain').split('\n').includes('worktree '+checkout.replaceAll('\\','/'))) {
        added=true;
      }
      if (added) git('worktree','remove','--force',checkout);
    } finally { rmSync(folder,{recursive:true,force:true}); }
  }
  console.log('PASS unmodified #448, #445, #444, #443, #442, #441, #440, #439, #437, #436, #432, #431, #430 and #429 provenance');
}
