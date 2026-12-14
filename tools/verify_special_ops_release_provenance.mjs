/** Verify the sealed frontend delta, then rerun the unchanged production provenance on #443. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['8d9a26bf7609cb78626d13d4c88944ad484bcffb'];
const TREE='f3e95ffc8d0c36646528b046d3a69e2c8a31b08c';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_special_ops_release_provenance.mjs';
const ANCHOR='/* tools/verify_silent_route_release_provenance.mjs */';
const PINS=Object.freeze({
  ".github/workflows/tactical-premium-presentation-v1.yml": [
    "M",
    "100644",
    "b1270d498ae77ffa61554a8eafe31c8fa9a3f8ec"
  ],
  "docs/SPECIAL_OPS_LOOP_V1.md": [
    "A",
    "100644",
    "ecc4291516fb851c45d91ebb4004cebc08ae5a59"
  ],
  "docs/SPECIAL_OPS_REWARD_RECOVERY_PL.md": [
    "A",
    "100644",
    "9c92a0acc508e2da10d6ab009986ca7f55488c73"
  ],
  "index.html": [
    "M",
    "100644",
    "9439bc5ea4d384b4953d007d2842b72e86d7467b"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "fbc774a177e249ee979fa4bfc02cdb9c46a6ac9f"
  ],
  "js/tactical_ops.js": [
    "M",
    "100644",
    "37bfc3b3f27885befedc99adbc9fd475b5801628"
  ],
  "tactical-ops-src/host/bootstrap.ts": [
    "M",
    "100644",
    "64cd65ccfa62028a8006b60e999306cf135b806a"
  ],
  "tactical-ops-src/host/bridge.ts": [
    "M",
    "100644",
    "3642677a25a1306e92d45f2bdb04fed7ddfcd133"
  ],
  "tactical-ops-src/host/useRewardCatalog.ts": [
    "A",
    "100644",
    "ad3a42ffc9646d622347012f7c7c8a1f3d12dc51"
  ],
  "tactical-ops-src/ui/App.tsx": [
    "M",
    "100644",
    "952ffd460dfc178c28fa6e7eac50c7b2e45d6df4"
  ],
  "tactical-ops-src/ui/Counterstrike.tsx": [
    "M",
    "100644",
    "e30bcb07bb3555494f63bd0af00de40e151163d1"
  ],
  "tactical-ops-src/ui/LastHowl.tsx": [
    "M",
    "100644",
    "9eb4b03016f94bbcc9dc5f2bf0066e00a0b087ae"
  ],
  "tactical-ops-src/ui/TacticalCollection.tsx": [
    "A",
    "100644",
    "1df64f658ede49191559e4be6f63c1e808e126e9"
  ],
  "tactical-ops-src/ui/lastHowlRewards.tsx": [
    "M",
    "100644",
    "82f57dcb0192f9695b93b34f91301c6fcdd82068"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "100644",
    "2b9df7d7977e634d03d617915ea3c5946990eeed"
  ],
  "tools/verify_last_howl_receipt_week.mjs": [
    "A",
    "100644",
    "69f9e63909eaf83c68375665fc7e25a535c10f8b"
  ],
  "tools/verify_special_ops_loop_browser.mjs": [
    "A",
    "100644",
    "5589515a893af4599489ac0b4d3811a8a1c55dc3"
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

export function specialOpsReleaseBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifySpecialOpsRelease}=await import('./verify_special_ops_release_provenance.mjs');
 verifySpecialOpsRelease(expected);process.exit(0);
}
`;
}

export function verifySpecialOpsRelease(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #443 production commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #443 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Special Ops release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #443 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,specialOpsReleaseBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Special Ops release source, assets, workflow and generated artifacts on published immutable #443');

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
  console.log('PASS unmodified #443, #442, #441, #440, #439, #437, #436, #432, #431, #430 and #429 provenance');
}
