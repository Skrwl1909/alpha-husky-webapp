/** Seal the exact shared tactical presentation successor to published #436. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['be34e6c0aa4c6d2108fb9724ccedefe4d78f3f0e','b4ca096598d1de6f72ea62a73f3a0fde8e59163b'];
const TREE='78cbda9dbe6065804db9ee3161ccb85693750043';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_tactical_physicality_provenance.mjs';
const ANCHOR='/* tools/verify_unified_tactical_presentation_provenance.mjs */';
const PINS=Object.freeze({
  // Explicitly reviewed path/status/mode/blob, including generated artifacts.
  // SEAL START
  "docs/TACTICAL_PHYSICALITY_V1.md": ["A", "100644", "01a70a041c9ef2c61726e21e8d87bd98471e85ef"],
  "index.html": ["M", "100644", "4f51050c3ab735210dbfb63ed6fef5a19219b4f1"],
  "js/boot_loaders.js": ["M", "100644", "87073d1743cb5edac6e3b68edb7f6217ab6a2a16"],
  "js/tactical_ops.js": ["M", "100644", "7399d617d0d0176ca2d7b376daf9f2d9bc6025a7"],
  "tactical-ops-src/ui/Battle.tsx": ["M", "100644", "de6cffe98f6218c2d17d9e5b54b0044096bbaf44"],
  "tactical-ops-src/ui/combatPresentation/SkinnedActor.tsx": ["M", "100644", "61841ea3cb76d9d2c7aa3e501a2cf0c0f52b8d25"],
  "tactical-ops-src/ui/combatPresentation/observer.test.mjs": ["M", "100644", "807b4f8a6dc0c2923012265aecded5d65047f52d"],
  "tactical-ops-src/ui/combatPresentation/tacticalCharacterManifest.ts": ["A", "100644", "a9220f930f604693a7432268731ade9e377d9838"],
  "tactical-ops-src/ui/combatPresentation/tacticalPose.ts": ["M", "100644", "d71287d09215af550851c7dbef49e4a2b3d53c72"],
  "tactical-ops-src/ui/tacticalHybrid.css": ["M", "100644", "db53bdd17474413852fb807c3b708cbd06e3176d"],
  "tactical-ops-src/version.ts": ["M", "100644", "a55241bb453bb9b09636e7df444160577e02eb92"],
  "tools/combat_presentation_qa/courier_hybrid.mjs": ["M", "100644", "62c9e6b38013df36eb36ea157ebfba07e25cf7c4"],
  "tools/final_rc_css_profile.mjs": ["M", "100644", "11da84ef439b0ff9fcf2c96423764e65d0c10554"],
  // SEAL END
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

export function tacticalPhysicalityBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyTacticalPhysicality}=await import('./verify_tactical_physicality_provenance.mjs');
 verifyTacticalPhysicality(expected);process.exit(0);
}
`;
}

export function verifyTacticalPhysicality(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #436 commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #436 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Tactical Physicality V1 path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #436 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,tacticalPhysicalityBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Tactical Physicality V1 source, assets, workflow and generated artifacts on published immutable #436');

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
  console.log('PASS unmodified #436, #432, #431, #430 and #429 provenance');
}
