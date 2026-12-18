/** Verify the exact Defense Report to Rematch delta and every immutable predecessor. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='735cd3ddb6f9fc6460853ec04c3c3b1519a5bd99';
const TREE='a4175803ce586b554cb98c7265c001895434ee40';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_field_defense_report_provenance.mjs';
const ANCHOR='/* tools/verify_field_mailbox_provenance.mjs */';
const PINS=Object.freeze({
  "index.html": [
    "M",
    "100644",
    "e76d29d340f84b3ce59e026386f19fd23e64ca92"
  ],
  "js/arena.js": [
    "M",
    "100644",
    "fa937d2c8fb9b644d7070356dab0f20f9046b7c2"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "1198381234c6190e8ca8afeb9ccefb178e085fdf"
  ],
  "js/mailbox.js": [
    "M",
    "100644",
    "9c2f5967cb4c5c96649b687c4921d311639674b2"
  ],
  "js/start_router.js": [
    "M",
    "100644",
    "b340a62095356f69aa7ffc4aea3553bdced8e116"
  ],
  "tools/verify_field_defense_report_browser.mjs": [
    "A",
    "100644",
    "c043ecb3e9ab02f261fbf1ae61b1167f4366423f"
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

export function fieldDefenseReportBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyFieldDefenseReport}=await import('./verify_field_defense_report_provenance.mjs');
 verifyFieldDefenseReport(expected);process.exit(0);
}
`;
}

export function verifyFieldDefenseReportScope(expectedHelper) {
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #464 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Defense Report to Rematch release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #464 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,fieldDefenseReportBlock(expectedHelper)+ANCHOR);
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
  console.log('PASS exact Defense Report to Rematch and working tree on immutable production #464');

}

export function verifyFieldDefenseReport(expectedHelper) {
  verifyFieldDefenseReportScope(expectedHelper);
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
  console.log('PASS unmodified #464 and all predecessor provenance');
}
