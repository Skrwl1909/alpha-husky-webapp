/** Verify the sealed frontend delta, then rerun the unchanged production provenance on #450. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['a838a7c2e6324fca1608da7522112b5d1d6bbf2e'];
const TREE='3c07454f7780aac465f86bdf9c36ce76e011b1bb';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_replay_loot_authority_provenance.mjs';
const ANCHOR='/* tools/verify_mastery_halo_beast_provenance.mjs */';
const PINS=Object.freeze({
  "index.html": [
    "M",
    "100644",
    "8bc5647bb4eec697243a3f8d0eab923c81bb11a9"
  ],
  "js/reward_guide_shell.js": [
    "M",
    "100644",
    "bbf8e741a4c7b6ce8f2dd254572f2685d41489e1"
  ],
  "js/reward_guide_v1.js": [
    "M",
    "100644",
    "a5233b461be582471228cdeaeea81f4f018bc4f8"
  ],
  "tools/verify_reward_guide_browser.mjs": [
    "M",
    "100644",
    "1fed3cec97a34176bc242a406cfac9638f0caa94"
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

export function replayLootAuthorityBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyReplayLootAuthority}=await import('./verify_replay_loot_authority_provenance.mjs');
 verifyReplayLootAuthority(expected);process.exit(0);
}
`;
}

export function verifyReplayLootAuthority(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #450 production commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #450 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed replay loot authority release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #450 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,replayLootAuthorityBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact replay loot authority release source, assets, workflow and generated artifacts on published immutable #450');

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
  console.log('PASS unmodified #450, #448, #445, #444, #443, #442, #441, #440, #439, #437, #436, #432, #431, #430 and #429 provenance');
}
