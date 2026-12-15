/** Verify the sealed frontend delta, then rerun the unchanged production provenance on #449. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['f551081ab18ba9a3def2b25adce706d17e6db73a'];
const TREE='62c53cdef64e6316cf2146647cc18907e468ee92';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_archive_honors_provenance.mjs';
const ANCHOR='/* tools/verify_replay_loot_authority_provenance.mjs */';
const PINS=Object.freeze({
  ".github/workflows/lore-canon-copy-alignment.yml": [
    "M",
    "100644",
    "bececd7675325e0ce3948bcdd8fe2e6ce48343ae"
  ],
  "index.html": [
    "M",
    "100644",
    "b00488af91ba734a5cf789dac7afdc49f47b6726"
  ],
  "js/campaign.js": [
    "M",
    "100644",
    "d8700fc06c84d4c7cbe0cb52fd57ebc802c4684e"
  ],
  "tools/verify_archive_honors.mjs": [
    "A",
    "100644",
    "5a396da5ae4689e3b6767af6734807c12d511fe7"
  ],
  "tools/verify_archive_honors_browser.mjs": [
    "A",
    "100644",
    "5265eeb75eb67ac1e6ae85f86fbb44614666ee95"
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

export function archiveHonorsBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyArchiveHonors}=await import('./verify_archive_honors_provenance.mjs');
 verifyArchiveHonors(expected);process.exit(0);
}
`;
}

export function verifyArchiveHonors(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #449 production commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #449 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Archive Honors release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #449 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,archiveHonorsBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Archive Honors release source, assets, workflow and generated artifacts on published immutable #449');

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
  console.log('PASS unmodified #449, #449, #445, #444, #443, #442, #441, #440, #439, #437, #436, #432, #431, #430 and #429 provenance');
}
