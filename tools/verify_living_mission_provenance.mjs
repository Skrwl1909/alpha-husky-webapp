/** Pin Old Guard runtime assets and run the preceding release checks at their own revision. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const BASE="b43efc0d5b7a69e89e9defb4d626cd58fba97e26",TREE="80248b92fc56a0b83b0c4c6c426fa201e0ae9309";
const HELPER="tools/verify_living_mission_provenance.mjs",OWNER="tools/verify_tactical_premium_integration.mjs",ANCHOR="/* tools/verify_unified_continuous_world_provenance.mjs */";
const pins={
  "assets/missions/old_guard/alpha.webp": [
    "A",
    "2dd32c68e10f75b8a2a6b8ea866cec4a63493682"
  ],
  "assets/missions/old_guard/goliath.webp": [
    "A",
    "0bfd44911c5498c6ccb4fc501510391dd8c649c6"
  ],
  "index.html": [
    "M",
    "0aba25a801b572147feeed5edf79bac8644c1d1f"
  ],
  "js/missions.js": [
    "M",
    "885c65a7d03860f2571b440f65f305495fbad27f"
  ],
  "js/old_guard_encounter.js": [
    "A",
    "ed0362079bee11f09c722311767ee674ea4c0ff8"
  ],
  "tools/verify_living_mission.mjs": [
    "A",
    "48bed39fd394306d359d0503b3ad4e28bdb50499"
  ]
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyLivingMission}=await import('./${HELPER.slice(6)}');
 verifyLivingMission(expected);process.exit(0);
}
`;}
export function verifyLivingMissionScope(helper){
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
export function verifyLivingMission(helper){
 verifyLivingMissionScope(helper);
 const folder=mkdtempSync(join(tmpdir(),'living-mission-history-')),checkout=join(folder,'base');
 try {
  git('worktree','add','--detach',checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:'inherit'});
 } finally {
  try{git('worktree','remove','--force',checkout);}finally{rmSync(folder,{recursive:true,force:true});}
 }
 console.log('PASS exact Old Guard encounter scope and unchanged historical chain');
}
