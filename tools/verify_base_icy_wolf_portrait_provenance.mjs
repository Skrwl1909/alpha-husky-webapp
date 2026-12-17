/** Verify the exact Pet Arena V2 experience delta and every immutable predecessor. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='f96cda51d0b97bf43223529c782c01c2a77d212d';
const TREE='ea21ce89ec518544737e08d32ac3808b2089d850';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_base_icy_wolf_portrait_provenance.mjs';
const ANCHOR='/* tools/verify_pet_arena_frostbound_sanctuary_provenance.mjs */';
const PINS=Object.freeze({
  "js/adopt.js": [
    "M",
    "100644",
    "878cae00f31bfcf9ee7792d8dcf10018b11d5d97"
  ],
  "js/arena.js": [
    "M",
    "100644",
    "20a00d638d4b0242afe259e133365cab3622b43b"
  ],
  "js/mypets.js": [
    "M",
    "100644",
    "140b3467eb0da07c64ccd9d634f878599a48d3a5"
  ],
  "js/pet_sprite.js": [
    "M",
    "100644",
    "da54bddcf1d08485938a036b7711ea4f3821ffa5"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "67749ecab54e39056201bc85b3766c5b28a39f0c"
  ],
  "index.html": [
    "M",
    "100644",
    "6b6422b09571137482fa9326433943a42fe44176"
  ],
  "images/pet_motion/v2/icywolf-master-1.webp": [
    "A",
    "100644",
    "b037e9beba8ba1b7522abe63e584cf8babdbabfd"
  ],
  "tools/verify_base_icy_wolf_portrait_browser.mjs": [
    "A",
    "100644",
    "f552f1032970d2f5c3ca72db196498cc95733433"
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

export function baseIcyWolfPortraitBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyBaseIcyWolfPortrait}=await import('./verify_base_icy_wolf_portrait_provenance.mjs');
 verifyBaseIcyWolfPortrait(expected);process.exit(0);
}
`;
}

export function verifyBaseIcyWolfPortraitScope(expectedHelper) {
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #462 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Base Icy Wolf static art release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #462 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,baseIcyWolfPortraitBlock(expectedHelper)+ANCHOR);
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
  console.log('PASS exact Base Icy Wolf exact static portrait and working tree on immutable production #462');

}

export function verifyBaseIcyWolfPortrait(expectedHelper) {
  verifyBaseIcyWolfPortraitScope(expectedHelper);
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
  console.log('PASS unmodified #462 and all predecessor provenance');
}
