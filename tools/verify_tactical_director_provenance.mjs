/** Re-run released provenance on its unchanged commit and seal the exact Tactical Director delta. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['61389576f84916654e67b59c3a9efac00d95e57d'];
const TREE='6f1d87bc23b2d366aca480152934a7ff0dbeb62e';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_tactical_director_provenance.mjs';
const ANCHOR='/* tools/verify_character_factory_provenance.mjs */';
const PINS=Object.freeze({
  "tools/combat_presentation_qa/courier_hybrid.mjs": ["M","100644","6d8ce9e3a79aba1108efd52aae899998c8db4e5c"],
  ".github/workflows/tactical-premium-presentation-v1.yml": ["M", "100644", "2786be7dd8b971194fe7402539b8d403307f19eb"],
  "docs/TACTICAL_ALLY_FACTORY_QA.md": ["A", "100644", "3d4b8819592749fe5a3a1be44937b3db970a04f2"],
  "docs/TACTICAL_BATTLEFIELD_PRESENCE_QA.md": ["A", "100644", "dad1340351fee96d0d80648b7a6e8e2cb3cd279a"],
  "docs/TACTICAL_COUNTERPLAY_TARGET_CHOICE.md": ["A", "100644", "7246cd429bbd3470b062c10be3976995e9b18282"],
  "docs/TACTICAL_REMATCH_DRAFT_QA.md": ["A", "100644", "e2c94222cb817ba6c0f569d2720596ed2b867b09"],
  "images/tactical_ops/cnc_living_v1/front.webp": ["A", "100644", "cf0f2780b401f5d5498445d481f918cb4f70e556"],
  "images/tactical_ops/shadow_living_v1/front.webp": ["A", "100644", "0f752cf10611c5eecf4bb90d9df7a900761427ac"],
  "index.html": ["M", "100644", "1b359f854d295b348b73ee2e5a53f85fa09ecad5"],
  "js/boot_loaders.js": ["M", "100644", "4185fa910fc182087cbe6fd9457ead8bc718c596"],
  "js/tactical_ops.js": ["M", "100644", "94eff4117c0ac7b268470cb9b9c55a8d9dd5c218"],
  "tactical-ops-src/styles.ts": ["M", "100644", "4bbe888962e86b7caf09ff7229537c9e8b759ea7"],
  "tactical-ops-src/ui/App.tsx": ["M", "100644", "279bd82f3b1e9d623aec2023aff899833e2943d0"],
  "tactical-ops-src/ui/Battle.tsx": ["M", "100644", "f40243e3edcf3025c898d9aa081f3a6810ca2ba4"],
  "tactical-ops-src/ui/TacticalArena.tsx": ["M", "100644", "7c0c21cb19deef44d081ba937b5769d48b1ca56d"],
  "tactical-ops-src/ui/battlePresentation.ts": ["M", "100644", "631b972d5453ec9679b6a1b13bec5fc163472f7f"],
  "tactical-ops-src/ui/battlefieldPresence.css": ["A", "100644", "bca20e117fe017a0b6e95dcd5b50ff212b2a18f4"],
  "tactical-ops-src/ui/combatPresentation/SkinnedActor.tsx": ["M", "100644", "2031248c3004f633eedc6cf45f8ec9fb1a2a2110"],
  "tactical-ops-src/ui/intentCounterChoice.css": ["A", "100644", "6c1e7c025ce7becda10c35573a26a7aaaecb5bbf"],
  "tactical-ops-src/ui/missionPurpose.ts": ["M", "100644", "5d2452ca3a32ee007def871877ff9943fcc5c7a5"],
  "tactical-ops-src/ui/unitVisual.ts": ["M", "100644", "629167d1e8d2df0d658f0509476d4102fa7c3b76"],
  "tactical-ops-src/version.ts": ["M", "100644", "e15707381433edf5ce688932c0c73b3f0fe59f01"],
  "tools/combat_presentation_qa/verify_survival_motion.mjs": ["M", "100644", "ee86fa5433f94b2b09057bcbebb3ba89d3cf37bc"],
  "tools/final_rc_css_profile.mjs": ["M", "100644", "61ab1e1aef1eea565e6a59c56320398592362217"],
  "tools/fixtures/battlefield-p5.tsx": ["M", "100644", "10ec2531922e4b591d09c43156be08a99a184556"],
  "tools/verify_tactical_arena_browser.mjs": ["M", "100644", "d927618d917b9613335a8881c4f9e98594ba8d6f"],
  "tools/verify_tactical_battlefield_p5.mjs": ["M", "100644", "dfd38224f9217a7a68f13cc36943171099176238"],
  "tools/verify_tactical_battlefield_p5_browser.mjs": ["M", "100644", "bf42a7b306d1408097e32702ea9b9010996016a3"],
  "tools/verify_tactical_intercept_browser.mjs": ["M", "100644", "9a9ac28a62b3ecafce80b4533868a87624730a8a"],
  "tools/verify_tactical_purpose_return_browser.mjs": ["M", "100644", "951120021165eecb0be737443aebc7a83ea469f2"],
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

export function tacticalDirectorBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyTacticalDirector}=await import('./verify_tactical_director_provenance.mjs');
 verifyTacticalDirector(expected);process.exit(0);
}
`;
}

export function verifyTacticalDirector(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #439 production commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #439 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Tactical Gameplay Director V1 path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #439 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,tacticalDirectorBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Tactical Gameplay Director V1 source, assets, workflow and generated artifacts on published immutable #439');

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
  console.log('PASS unmodified #439, #437, #436, #432, #431, #430 and #429 provenance');
}
