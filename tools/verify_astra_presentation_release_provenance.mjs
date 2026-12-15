/** Verify the sealed frontend delta, then rerun the unchanged production provenance on #443. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['940f947b9ca34e48e5009cc4ba8a61b97b36e1b1'];
const TREE='c3e3340ca6eedd7e52dbb9d005733ea2b01b0bb1';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_astra_presentation_release_provenance.mjs';
const ANCHOR='/* tools/verify_permanent_honor_release_provenance.mjs */';
const PINS=Object.freeze({
  "index.html": [
    "M",
    "100644",
    "989035a93ccb57bb9fe633ea7d751265d8830b0c"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "124c1f7259c03adfdf58daee3d8773479177b19c"
  ],
  "js/tactical_ops.js": [
    "M",
    "100644",
    "6286a5581aa2f129dde5d94168faf68ca122ffc6"
  ],
  "tactical-ops-src/ui/confirmedSkillFx.css": [
    "M",
    "100644",
    "4c05104fa103f138ccd988e5f3e7e4f7b9f336ea"
  ],
  "tactical-ops-src/ui/tacticalVisualEvolution.css": [
    "M",
    "100644",
    "b5452ba71b134b7eb4b0e5f7617784d9c5186412"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "100644",
    "5624e4c0978672f7fa5b3d90c5afeb1a2103192b"
  ],
  "tools/final_rc_css_profile.mjs": [
    "M",
    "100644",
    "b74985f128f8e1dbae60ab74ba1eb613ba0d3f02"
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

export function astraPresentationReleaseBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyAstraPresentationRelease}=await import('./verify_astra_presentation_release_provenance.mjs');
 verifyAstraPresentationRelease(expected);process.exit(0);
}
`;
}

export function verifyAstraPresentationRelease(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #445 production commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #445 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Astra V1 presentation release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #443 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,astraPresentationReleaseBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Astra V1 presentation release source, assets, workflow and generated artifacts on published immutable #445');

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
  console.log('PASS unmodified #445, #444, #443, #442, #441, #440, #439, #437, #436, #432, #431, #430 and #429 provenance');
}
