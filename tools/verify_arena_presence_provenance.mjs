/** Pin Arena presentation and run the preceding release checks at their own revision. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const BASE="5def9395641d3716a8d4f85b18ea38c9b1757a86",TREE="1e96e36599faaac0fa0cc7d04648168d016d6a02";
const HELPER="tools/verify_arena_presence_provenance.mjs",OWNER="tools/verify_tactical_premium_integration.mjs",ANCHOR="/* tools/verify_living_mission_provenance.mjs */";
const pins={
  "css/tactical_arena_v1.css": [
    "M",
    "db1490d2015df2f30a0a98d3e04c1e36234f19b3"
  ],
  "js/boot_loaders.js": [
    "M",
    "51e31fbbd0997dfd3bdadfa4a357942d5d392ebe"
  ],
  "js/tactical_ops.js": [
    "M",
    "452f8822d883bdefa2c75bd9baa2bc5abf14df46"
  ],
  "tactical-ops-src/host/tacticalArena.ts": [
    "M",
    "c37c7d7acd1e62776cab9b5f6e9a01448ccdfe8f"
  ],
  "tactical-ops-src/ui/Battle.tsx": [
    "M",
    "18a2656938f4eee94626561b0704bbd88e589e3a"
  ],
  "tactical-ops-src/ui/TacticalArena.tsx": [
    "M",
    "a013d8e6736d26c3c263dc51ed44377fc1403b92"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "be082b9f9cefb09e43c6965489b711e70782a46a"
  ],
  "tools/verify_tactical_arena_browser.mjs": [
    "M",
    "022f277cdcc6b56b9a15dbcb0e4feac7b877a875"
  ]
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyArenaPresence}=await import('./${HELPER.slice(6)}');
 verifyArenaPresence(expected);process.exit(0);
}
`;}
export function verifyArenaPresenceScope(helper){
 assert.equal(git('rev-parse',BASE+'^{tree}'),TREE);
 git('merge-base','--is-ancestor',BASE,'HEAD');
 const expected={...pins,[HELPER]:['A',helper]};
 const names=[...Object.entries(expected).map(([path,[status]])=>status+'\t'+path),'M\t'+OWNER].sort();
 assert.deepEqual(git('diff','--name-status','--no-renames',BASE,'HEAD').split('\n').sort(),names);
 for(const [path,[,sha]] of Object.entries(expected)){
  assert.equal(git('rev-parse','HEAD:'+path),sha,path);
  assert.equal(git('hash-object','--path='+path,path),sha,path);
 }
 const prior=git('show',BASE+':'+OWNER);
 assert.equal(prior.split(ANCHOR).length,2);
 const dispatch=prior.replace(ANCHOR,block(helper)+ANCHOR);
 assert.equal(git('show','HEAD:'+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,'utf8').trim(),dispatch);
 git('diff','--exit-code','HEAD','--');
 assert.equal(git('ls-files','--others','--exclude-standard','--','index.html','map.json','world-map-v3','tactical-ops-src','js','css','tools','images','assets','.github/workflows','docs'),'');
}
export function verifyArenaPresence(helper){
 verifyArenaPresenceScope(helper);
 const folder=mkdtempSync(join(tmpdir(),'arena-presence-history-')),checkout=join(folder,'base');
 try {
  git('worktree','add','--detach',checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:'inherit'});
 } finally {
  try{git('worktree','remove','--force',checkout);}finally{rmSync(folder,{recursive:true,force:true});}
 }
 console.log('PASS exact Arena presence scope and unchanged historical chain');
}
