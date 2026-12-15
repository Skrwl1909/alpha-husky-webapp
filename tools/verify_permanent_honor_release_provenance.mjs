/** Verify the sealed frontend delta, then rerun the unchanged production provenance on #443. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['efc2f51b2be3080d34cdacb0255e9b57e5e72061'];
const TREE='ad1243f446de57b15b2755e487250ebb6b71ed05';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_permanent_honor_release_provenance.mjs';
const ANCHOR='/* tools/verify_special_ops_release_provenance.mjs */';
const PINS=Object.freeze({
  ".github/workflows/tactical-premium-presentation-v1.yml": [
    "M",
    "100644",
    "424326a7465569fa7454cd2ead0db52b48596f9b"
  ],
  "index.html": [
    "M",
    "100644",
    "324eba2da7d0cbdc24a60afd8e0cbe52358c5185"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "e16d6748cebd4b7cf3153fcb8bd8d0bff58887b1"
  ],
  "js/tactical_ops.js": [
    "M",
    "100644",
    "bf166158c4efbfde92a66ddc9b6d3e1109aa6576"
  ],
  "tactical-ops-src/ui/FieldOpResults.tsx": [
    "M",
    "100644",
    "4cfb5f4faa23c9ad828c4dd196045450cc1f5e25"
  ],
  "tactical-ops-src/ui/TacticalLootHonors.tsx": [
    "M",
    "100644",
    "61ed77eeb9a6d7a5d504e2724fc5c81c7dccbec8"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "100644",
    "0b4caf1f5df748961809effc60149e9931c93151"
  ],
  "tools/verify_permanent_honor_browser.mjs": [
    "A",
    "100644",
    "09f9cc10a28a48b909a6a7838290512d4d89b6a0"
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

export function permanentHonorReleaseBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyPermanentHonorRelease}=await import('./verify_permanent_honor_release_provenance.mjs');
 verifyPermanentHonorRelease(expected);process.exit(0);
}
`;
}

export function verifyPermanentHonorRelease(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #444 production commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #444 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Permanent Honor release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #443 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,permanentHonorReleaseBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Permanent Honor release source, assets, workflow and generated artifacts on published immutable #444');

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
  console.log('PASS unmodified #444, #443, #442, #441, #440, #439, #437, #436, #432, #431, #430 and #429 provenance');
}
