/** Re-run released provenance on its unchanged commit and seal the exact Character Factory delta. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['855be67fc9eed19b200abad08c3e3ee07f532f49'];
const TREE='61abd7a94e765f0d769cb7f7335c3191a388ff92';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_character_factory_provenance.mjs';
const ANCHOR='/* tools/verify_tactical_physicality_provenance.mjs */';
const PINS=Object.freeze({
  ".github/workflows/tactical-counterstrike.yml": ["M", "100644", "88f2c3b0cec763b5fe0a743e6fd9a73576c9a65c"],
  ".github/workflows/tactical-premium-presentation-v1.yml": ["M", "100644", "038e3fd10f290b06b0d5588e71fba5857caf2a9e"],
  "docs/TACTICAL_CHARACTER_FACTORY_V1.md": ["A", "100644", "5bf60f40d3074869906150e25cc2b9d8231fd2f8"],
  "images/tactical_ops/default_combat_v1_living_v1/back.webp": ["A", "100644", "d3542e76e17539c247134a78ce91824a0e711e99"],
  "images/tactical_ops/default_combat_v1_living_v1/front.webp": ["A", "100644", "c9d9641aef14a52405da117773dd1b12d51eb960"],
  "images/tactical_ops/default_combat_v1_living_v1/idle/back_idle.webp": ["A", "100644", "fe37a98e8cf21986fa753454bec522ebc413ddbd"],
  "images/tactical_ops/default_combat_v1_living_v1/idle/front_idle.webp": ["A", "100644", "52268ad07331d1a023ad33f652ac5844d15393f8"],
  "images/tactical_ops/default_combat_v1_living_v1/idle/left_idle.webp": ["A", "100644", "b304f2941a56717a680153e0d4715b6828d5ce70"],
  "images/tactical_ops/default_combat_v1_living_v1/idle/right_idle.webp": ["A", "100644", "1fb317ffa2ea4537d99a7b40579194fbcb7536bc"],
  "images/tactical_ops/default_combat_v1_living_v1/left.webp": ["A", "100644", "13c758dc520c37341d87bca06d00016a57b8973c"],
  "images/tactical_ops/default_combat_v1_living_v1/right.webp": ["A", "100644", "c9cb9c4263a41200789b92a0bade442e15388aef"],
  "images/tactical_ops/frostborn_v1_living_v1/back.webp": ["A", "100644", "4fe53b1be847b3064a09aa989e246dea2c5a0a26"],
  "images/tactical_ops/frostborn_v1_living_v1/front.webp": ["A", "100644", "e797f079df348bd157813814b1b1b424e98ef32e"],
  "images/tactical_ops/frostborn_v1_living_v1/idle/back_idle.webp": ["A", "100644", "e4cc955b845b2e912d3f3e479e4701af56ac0c4e"],
  "images/tactical_ops/frostborn_v1_living_v1/idle/front_idle.webp": ["A", "100644", "92742841f7bf4176d8825984a24fa9937f072783"],
  "images/tactical_ops/frostborn_v1_living_v1/idle/left_idle.webp": ["A", "100644", "ce08ada6c1648f61b781d568250862f3fdb6ada0"],
  "images/tactical_ops/frostborn_v1_living_v1/idle/right_idle.webp": ["A", "100644", "6da3cbc76af5f1c413e77237981e8114a85c8e79"],
  "images/tactical_ops/frostborn_v1_living_v1/left.webp": ["A", "100644", "b95bbfc7c0620c113994da8d9b47702ed6834c80"],
  "images/tactical_ops/frostborn_v1_living_v1/right.webp": ["A", "100644", "ffb431f1bf59e8fab765a1828d19e372aba4f058"],
  "index.html": ["M", "100644", "5430592ee4bb1cb38128fc1b60ca54561d74c6b1"],
  "js/boot_loaders.js": ["M", "100644", "fd51182fe15e75d21a999b02a78aabbe056a12b8"],
  "js/tactical_ops.js": ["M", "100644", "2b7225b8b0ebcffe666850c3741988abf9d9e8cb"],
  "tactical-ops-src/ui/Battle.tsx": ["M", "100644", "2c562fa259bc61f38524474b27d9a4b008104be8"],
  "tactical-ops-src/ui/TacticalArena.tsx": ["M", "100644", "e50abe2e17c86456709ddc03cfef5f4637dd1c9b"],
  "tactical-ops-src/ui/combatPresentation/SkinnedActor.tsx": ["M", "100644", "d6478e131b142516b8b7f6c80465559e39f39381"],
  "tactical-ops-src/ui/combatPresentation/arenaPresentation.test.mjs": ["M", "100644", "f29c6dd7dd7e1bfd22c0c7d95faba63369521c9d"],
  "tactical-ops-src/ui/combatPresentation/arenaPresentation.ts": ["M", "100644", "b9ab7eaace6d4c8d75d00e92e7e8d7237665b814"],
  "tactical-ops-src/ui/combatPresentation/tacticalCharacterManifest.ts": ["M", "100644", "a8cbe6480bdec1ed5c8aab67edc3c91f213c131f"],
  "tactical-ops-src/version.ts": ["M", "100644", "230b46182d4c038f29912faba8932db7ba690461"],
  "tools/combat_presentation_qa/courier_hybrid.mjs": ["M", "100644", "2f62add8d0457e1a6bf0416269de8d8df45b2948"],
  "tools/combat_presentation_qa/verify_survival_motion.mjs": ["M", "100644", "5d46e57b6684f4ce604d8100085cf6946e67aa0d"],
  "tools/verify_tactical_arena_browser.mjs": ["M", "100644", "dbb570aef0abb3e93dcf564f8d0e30371cf02d01"],
  "tools/verify_tactical_counterstrike_browser.mjs": ["M", "100644", "9589d9e9b84900b3128d7dc44e4dfc38a24b8d12"],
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

export function characterFactoryBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyCharacterFactory}=await import('./verify_character_factory_provenance.mjs');
 verifyCharacterFactory(expected);process.exit(0);
}
`;
}

export function verifyCharacterFactory(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #437 production commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #437 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Tactical Character Factory V1 path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #437 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,characterFactoryBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Tactical Character Factory V1 source, assets, workflow and generated artifacts on published immutable #437');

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
  console.log('PASS unmodified #437, #436, #432, #431, #430 and #429 provenance');
}
