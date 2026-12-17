/** Verify the exact Pet Arena V2 delta; rerun immutable #459 and every predecessor. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='0c80fc7aec5e44712c4c9539206a2815bfa933f6';
const TREE='901102f7d13c308323574111e58f62c3b137d45c';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_pet_arena_v2_provenance.mjs';
const ANCHOR='/* tools/verify_pet_arena_presentation_provenance.mjs */';
const PINS=Object.freeze({
  "css/pet_arena.css": [
    "M",
    "100644",
    "6bffb0da9497dbaabba595f6dc029c474a49ea3f"
  ],
  "index.html": [
    "M",
    "100644",
    "5d04236afed7386c38d1256a30fd82b70e694489"
  ],
  "js/arena.js": [
    "M",
    "100644",
    "25ea495030878d9b22390e294120638441d600cd"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "7ce2a367cf55eb3b5ae34b112724607ef82224ac"
  ],
  "tools/verify_pet_arena_offline_browser.mjs": [
    "M",
    "100644",
    "5468dacd941aa7e108feaa365d916becfb92696f"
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

export function petArenaV2Block(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyPetArenaV2}=await import('./verify_pet_arena_v2_provenance.mjs');
 verifyPetArenaV2(expected);process.exit(0);
}
`;
}

export function verifyPetArenaV2Scope(expectedHelper) {
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #459 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Pet Arena V2 release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #459 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,petArenaV2Block(expectedHelper)+ANCHOR);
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
  console.log('PASS exact Pet Arena V2 source and working tree on published immutable #459');

}

export function verifyPetArenaV2(expectedHelper) {
  verifyPetArenaV2Scope(expectedHelper);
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
  console.log('PASS unmodified #459 and all predecessor provenance');
}
