/** Verify the sealed frontend delta, then rerun the unchanged production provenance on #443. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['33cf74d9f54e5347cb97effff3fdac8c3c73c49d'];
const TREE='802ee2cb1c30db982dd12b5f2fb9820e34d250a5';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_loot_acquisition_release_provenance.mjs';
const ANCHOR='/* tools/verify_astra_presentation_release_provenance.mjs */';
const PINS=Object.freeze({
  ".github/workflows/reward-guide-p3b.yml": [
    "M",
    "100644",
    "28204c953ec468e6b601725f31b59c252fc4c8cf"
  ],
  "index.html": [
    "M",
    "100644",
    "67b7fc1b9704d7705280075db5faacc610087b34"
  ],
  "js/forge.js": [
    "M",
    "100644",
    "b7d9cafec39aa60937f10e21a1a7ab1555699923"
  ],
  "js/reward_guide_shell.js": [
    "M",
    "100644",
    "9b455dc35fa4bfe2632d98465c4c48061f31c9da"
  ],
  "js/reward_guide_v1.js": [
    "M",
    "100644",
    "83fa6e303bfafd84fd0930642064c19a23024fd7"
  ],
  "tools/verify_loot_acquisition_browser.mjs": [
    "A",
    "100644",
    "21ebc9a9d2be69a10d231483aa77961ae6ca00c5"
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

export function lootAcquisitionReleaseBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyLootAcquisitionRelease}=await import('./verify_loot_acquisition_release_provenance.mjs');
 verifyLootAcquisitionRelease(expected);process.exit(0);
}
`;
}

export function verifyLootAcquisitionRelease(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #446 production commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #446 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed loot acquisition release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #443 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,lootAcquisitionReleaseBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact loot acquisition release source, assets, workflow and generated artifacts on published immutable #446');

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
  console.log('PASS unmodified #446, #445, #444, #443, #442, #441, #440, #439, #437, #436, #432, #431, #430 and #429 provenance');
}
