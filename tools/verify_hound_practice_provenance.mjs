/** Re-run released provenance on its unchanged commit and seal the exact Hound Contact and Carrier Jam Practice delta. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['50bcff19cc00e5447924425da48df8774508566f'];
const TREE='6c2098cf1a5c8f0f2e86c0b3c3d4fa05ce04dfd5';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_hound_practice_provenance.mjs';
const ANCHOR='/* tools/verify_tactical_director_provenance.mjs */';
const PINS=Object.freeze({
  ".github/workflows/tactical-premium-presentation-v1.yml": [
    "M",
    "100644",
    "3252c3f55730067cbe141600ded03b42745d1e31"
  ],
  "docs/TACTICAL_HOUND_FACTORY_QA.md": [
    "A",
    "100644",
    "4b5499873ac0dd13e93c27e71765fc0ad15df3d4"
  ],
  "images/tactical_ops/unit_motion/v1/bulwark-strike.webp": [
    "A",
    "100644",
    "0cb37468cf7100a5554472cfbe2c8cb2d45fc919"
  ],
  "images/tactical_ops/unit_motion/v1/courier-strike.webp": [
    "A",
    "100644",
    "22ceff73752fcee568549c675f4280fcaf91b4a2"
  ],
  "images/tactical_ops/unit_motion/v1/skirmisher-maul.webp": [
    "A",
    "100644",
    "87ba8b59f739b57d426e1d38e074a6a99d0949bb"
  ],
  "index.html": [
    "M",
    "100644",
    "dd3b7a31ca97bbaa5e27d732531422b3fba4692c"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "8e802befc7a6dc8fef8e45bf69ace2b38cbaac41"
  ],
  "js/tactical_ops.js": [
    "M",
    "100644",
    "ca62e1b077ae2d09d83c943ab2321f9b41e75f56"
  ],
  "tactical-ops-src/host/operationAuthority.ts": [
    "M",
    "100644",
    "c2bd1a386181e91422a4a882902b0beb642aedc6"
  ],
  "tactical-ops-src/store/battleStore.ts": [
    "M",
    "100644",
    "011d4ae079de3046018c890f6a5e65cb888f00e7"
  ],
  "tactical-ops-src/ui/App.tsx": [
    "M",
    "100644",
    "adf64f332fe456369f17c0e7b534dd05dd1f0ac5"
  ],
  "tactical-ops-src/ui/Battle.tsx": [
    "M",
    "100644",
    "46a03d68ee70bb6b53b411c48e17ad418ffcbf33"
  ],
  "tactical-ops-src/ui/MotionActor.tsx": [
    "M",
    "100644",
    "e0918c1ec08b4999f4d7aa536c8fa591ef2bd126"
  ],
  "tactical-ops-src/ui/enemyAttackPresentation.ts": [
    "M",
    "100644",
    "9c6bb3ba1620b708b0c9fef0361041869ec39894"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "100644",
    "6ecbe188b2a2f5cafd4be6a358f5cfaff5e5a170"
  ],
  "tools/combat_presentation_qa/verify_survival_motion.mjs": [
    "M",
    "100644",
    "6060c961e347b4098f51b98a3ea281a003ab610e"
  ],
  "tools/verify_hound_factory_browser.mjs": [
    "A",
    "100644",
    "0e7d13166c025fae516233af7c10ce33c3f5e3af"
  ],
  "tools/verify_tactical_purpose_return_browser.mjs": [
    "M",
    "100644",
    "c12e51b43cde8d841818355dfc4babbdc770515c"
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

export function houndPracticeBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyHoundPractice}=await import('./verify_hound_practice_provenance.mjs');
 verifyHoundPractice(expected);process.exit(0);
}
`;
}

export function verifyHoundPractice(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #440 production commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #440 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Hound Contact and Carrier Jam Practice path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #440 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,houndPracticeBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Hound Contact and Carrier Jam Practice source, assets, workflow and generated artifacts on published immutable #440');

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
  console.log('PASS unmodified #440, #439, #437, #436, #432, #431, #430 and #429 provenance');
}
