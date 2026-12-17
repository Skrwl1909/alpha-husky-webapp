/** Verify the exact Pet Arena V2 experience delta and every immutable predecessor. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='2be393e9bde4cfa07462b3b127bf440c42d8bf1e';
const TREE='b0188bcebcbdc6c221a887cbca11f1531bd78a12';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_pet_arena_experience_provenance.mjs';
const ANCHOR='/* tools/verify_pet_arena_v2_provenance.mjs */';
const PINS=Object.freeze({
  "css/pet_arena.css": [
    "M",
    "100644",
    "178245061cad470c2436e9e158af5ddb035bb57c"
  ],
  "index.html": [
    "M",
    "100644",
    "ffdd72ea1e03f72a568a0b113c26b53e5928b769"
  ],
  "js/arena.js": [
    "M",
    "100644",
    "db5b11f8710d8496cabeed3b1294a4f9dfe25a94"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "c14147bd3c04836fb69af8d86872d58c603cb2ef"
  ],
  "js/pet_sprite.js": [
    "M",
    "100644",
    "03c745ed7dc81461103766a2d58ba9f10644e8c6"
  ],
  "tools/check_pet_arena_finder_browser.mjs": [
    "A",
    "100644",
    "063efd2b146054ff7eced4bbaaedf74fc671eb28"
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

export function petArenaExperienceBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyPetArenaExperience}=await import('./verify_pet_arena_experience_provenance.mjs');
 verifyPetArenaExperience(expected);process.exit(0);
}
`;
}

export function verifyPetArenaExperienceScope(expectedHelper) {
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #459 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Pet Arena experience release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #459 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,petArenaExperienceBlock(expectedHelper)+ANCHOR);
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
  console.log('PASS exact Pet Arena experience source and working tree on immutable production #459');

}

export function verifyPetArenaExperience(expectedHelper) {
  verifyPetArenaExperienceScope(expectedHelper);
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
