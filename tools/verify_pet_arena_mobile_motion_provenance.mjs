/** Verify the exact Pet Arena V2 experience delta and every immutable predecessor. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='b338d0522ac5d31b0b51f1b6ce2d91705de2734e';
const TREE='981bca57c2fd729ab08acec22d1063eb904649f5';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_pet_arena_mobile_motion_provenance.mjs';
const ANCHOR='/* tools/verify_pet_arena_experience_provenance.mjs */';
const PINS=Object.freeze({
  "css/pet_arena.css": [
    "M",
    "100644",
    "bc183980bc95a02d0756bd0ed9713893de2b9dc4"
  ],
  "index.html": [
    "M",
    "100644",
    "7bc65c1a02ae0087f879093d33a13fd19ec339b7"
  ],
  "js/arena.js": [
    "M",
    "100644",
    "32603d86bda3fb5ab33c04bd3634563f2cabf0f5"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "15e0b4a13023345e125ed4409509639309a3558a"
  ],
  "tools/check_pet_arena_finder_browser.mjs": [
    "M",
    "100644",
    "1df17af12751eb6e2379938f0785a8d8a26bacd9"
  ],
  "tools/verify_pet_arena_mobile_motion_browser.mjs": [
    "A",
    "100644",
    "22e20c8607decc0b0800ad76bd3dd0b46ecbf0cf"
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

export function petArenaMobileMotionBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyPetArenaMobileMotion}=await import('./verify_pet_arena_mobile_motion_provenance.mjs');
 verifyPetArenaMobileMotion(expected);process.exit(0);
}
`;
}

export function verifyPetArenaMobileMotionScope(expectedHelper) {
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #460 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Pet Arena mobile motion release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #459 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,petArenaMobileMotionBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  // Affected hosted workflows install pinned dependencies before the gate; the
  // reviewed repository has no root .gitignore. Exclude only that real directory,
  // not arbitrary generated files, source, assets or workflows.
  if (existsSync('node_modules')) assert(lstatSync('node_modules').isDirectory(),
    'node_modules may only be a generated dependency directory');
  assert.equal(gitRaw('ls-files','-z','--others','--exclude-standard','--','.',':(exclude)node_modules/**'),
    '','untracked working-tree path');
  console.log('PASS exact Pet Arena mobile motion source and working tree on immutable production #460');

}

export function verifyPetArenaMobileMotion(expectedHelper) {
  verifyPetArenaMobileMotionScope(expectedHelper);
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
  console.log('PASS unmodified #460 and all predecessor provenance');
}
