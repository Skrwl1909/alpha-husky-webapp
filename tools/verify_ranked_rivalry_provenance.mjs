/** Verify the exact Ranked Rivalry delta and every immutable predecessor. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const PRE='735cd3ddb6f9fc6460853ec04c3c3b1519a5bd99';
const TREE='4c39bacd4b95de487d20012bc2e4f804cad1b57c';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_ranked_rivalry_provenance.mjs';
const ANCHOR='/* tools/verify_field_defense_report_provenance.mjs */';
const PINS=Object.freeze({
  "index.html": [
    "M",
    "100644",
    "6e3dcc30842230b2798204afa0591f32aec32b55"
  ],
  "js/arena.js": [
    "M",
    "100644",
    "b6d208f6f1c4431eb929bed8c6f57cb0e2d04d36"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "64e8473b908bdaec4ca7643874c1410c31200905"
  ],
  "tools/check_pet_arena_finder_browser.mjs": [
    "M",
    "100644",
    "fb8d390f75c5afb7858840b564ed00297e203e5e"
  ],
  "tools/verify_ranked_rivalry_browser.mjs": [
    "A",
    "100644",
    "ca5fdd6e5c9bf4837c54600832ca814a3de27084"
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

export function rankedRivalryBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyRankedRivalry}=await import('./verify_ranked_rivalry_provenance.mjs');
 verifyRankedRivalry(expected);process.exit(0);
}
`;
}

export function verifyRankedRivalryScope(expectedHelper) {
  git('merge-base','--is-ancestor',PRE,'HEAD');
  const match=git('log','--format=%H %T',PRE+'..HEAD').split('\n').find(line=>line.endsWith(' '+TREE));
  assert(match,'immutable P0.1 tree not in current ancestry');
  const BASE=match.split(' ')[0];
  git('merge-base','--is-ancestor',PRE,BASE);
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Ranked Rivalry release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable P0.1 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,rankedRivalryBlock(expectedHelper)+ANCHOR);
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
  console.log('PASS exact Ranked Rivalry and working tree on immutable P0.1');
  return BASE;

}

export function verifyRankedRivalry(expectedHelper) {
  const BASE=verifyRankedRivalryScope(expectedHelper);
  const folder=mkdtempSync(join(tmpdir(),'field-defense-report-history-'));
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
  console.log('PASS unmodified P0.1 and all predecessor provenance');
}
