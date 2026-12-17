/** Verify the exact Pet Arena V2 experience delta and every immutable predecessor. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='de814501eab0674257937f788c60e9bf03528457';
const TREE='9909c894a9960240bb1027ad62877428a1ac5509';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_pet_arena_frostbound_sanctuary_provenance.mjs';
const ANCHOR='/* tools/verify_pet_arena_unified_hall_provenance.mjs */';
const PINS=Object.freeze({
  "css/pet_arena.css": [
    "M",
    "100644",
    "690f41f67ab1929e3af355e22e08dd6d67fb18e0"
  ],
  "index.html": [
    "M",
    "100644",
    "05f544afc95015eee8c11506780d5dfb69bc46c1"
  ],
  "js/arena.js": [
    "M",
    "100644",
    "bb6a816df8bdfcbdff23e18b08fd9bf76f5a9366"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "c84b2dc45fd24821ca63cc773b99a5c33ef550bf"
  ],
  "tools/check_pet_arena_finder_browser.mjs": [
    "M",
    "100644",
    "4010f3ff7a5130749930abf0f6d65ffc25368eb8"
  ],
  "images/pet_arena/v1/arena/frostbound-hall-of-champions-v1.webp": [
    "A",
    "100644",
    "7a7d5a3c45c42d726b506b1553716356dfa5152b"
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

export function petArenaFrostboundSanctuaryBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyPetArenaFrostboundSanctuary}=await import('./verify_pet_arena_frostbound_sanctuary_provenance.mjs');
 verifyPetArenaFrostboundSanctuary(expected);process.exit(0);
}
`;
}

export function verifyPetArenaFrostboundSanctuaryScope(expectedHelper) {
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #462 initial head tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Frostbound Sanctuary release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #462 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,petArenaFrostboundSanctuaryBlock(expectedHelper)+ANCHOR);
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
  console.log('PASS exact Frostbound Sanctuary and working tree on immutable production #462 initial head');

}

export function verifyPetArenaFrostboundSanctuary(expectedHelper) {
  verifyPetArenaFrostboundSanctuaryScope(expectedHelper);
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
  console.log('PASS unmodified #462 initial head and all predecessor provenance');
}
