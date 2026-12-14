/** Re-run released provenance on its unchanged commit and seal the exact Allies v3 and Active Marker delta. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['b4c4242b8ad206e771bd8b86a83bc672ef7d0984'];
const TREE='0715185d36d7009de66031e2aa60d71b522b73b9';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_tactical_allies_v3_provenance.mjs';
const ANCHOR='/* tools/verify_hound_practice_provenance.mjs */';
const PINS=Object.freeze({
  ".github/workflows/tactical-premium-presentation-v1.yml": [
    "M",
    "100644",
    "9d497050d8b03c643daeac8f79772610375e21d9"
  ],
  "docs/TACTICAL_CNC_LEFT_HIT_V3_QA.md": [
    "A",
    "100644",
    "bf9f980a0756b8e025f21370f892ccc5d38be69f"
  ],
  "images/tactical_ops/cnc_v3_left_hit/left.webp": [
    "A",
    "100644",
    "da87d92c57dd592a72a1e3f36a10f9077dccbbe7"
  ],
  "images/tactical_ops/shadow_living_v3/left.webp": [
    "A",
    "100644",
    "330d20b408c03fcc21c7cbe2701c5b5cd3e6a371"
  ],
  "index.html": [
    "M",
    "100644",
    "43ab31c0376da4cc72f9bc3828d441e763fe9d43"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "1e355acd4ec9a7b00fa3ce9d8406eb9d5848a3a8"
  ],
  "js/tactical_ops.js": [
    "M",
    "100644",
    "168c3c3fbc450b025cf90b4131309110fc0f32f2"
  ],
  "tactical-ops-src/ui/Battle.tsx": [
    "M",
    "100644",
    "1fd9bd9d9cacb4956d7579f9c9dfbeb430404b7d"
  ],
  "tactical-ops-src/ui/combatPresentation/SkinnedActor.tsx": [
    "M",
    "100644",
    "481c4458c187abcc9e43c667173c2b8a2cf03a00"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "100644",
    "f25663cfe29769b05051e2a3c933d2d2761251a6"
  ],
  "tools/fixtures/battlefield-p5.tsx": [
    "M",
    "100644",
    "138e3f174d6ddc0b73a810707ca55b2bf3e8557d"
  ],
  "tools/verify_shadow_v3_mend_browser.mjs": [
    "A",
    "100644",
    "372b3e3939dc9047943b330906ea839359ff3339"
  ],
  "tools/verify_tactical_cnc_left_hit_browser.mjs": [
    "A",
    "100644",
    "ab7ac631dd50443bb1648878a907f8b1c7ebe1ee"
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

export function tacticalAlliesV3Block(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyTacticalAlliesV3}=await import('./verify_tactical_allies_v3_provenance.mjs');
 verifyTacticalAlliesV3(expected);process.exit(0);
}
`;
}

export function verifyTacticalAlliesV3(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #441 production commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #441 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Allies v3 and Active Marker path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #441 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,tacticalAlliesV3Block(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Allies v3 and Active Marker source, assets, workflow and generated artifacts on published immutable #441');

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
  console.log('PASS unmodified #441, #440, #439, #437, #436, #432, #431, #430 and #429 provenance');
}
