/** Pin Mission field presentation and run the preceding release checks at their own revision. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const BASE="b638927e67d5d565b30673d638f83d35cca03ffc",TREE="bb794a8159d349b6dc69b267448fd2f04e5c5283";
const HELPER="tools/verify_mission_field_provenance.mjs",OWNER="tools/verify_tactical_premium_integration.mjs",ANCHOR="/* tools/verify_arena_discovery_release_provenance.mjs */";
const pins={
  "index.html": [
    "M",
    "811509c66aafd6afbcb9e4b1dc61d92296c79340"
  ],
  "js/mission_field_scenes.js": [
    "A",
    "87f3dca8f8378b47321da0b1068df0a40b429da0"
  ],
  "js/missions.js": [
    "M",
    "ebd017609df2e74747a2b0dca7a8e964219b1fa8"
  ],
  "js/old_guard_encounter.js": [
    "M",
    "d6160dd764f5348b8112a869c46688386e0e09b0"
  ],
  "tools/verify_living_mission.mjs": [
    "M",
    "5b819a1eaf6a990d86b8c7a713fc847aa0eacc7e"
  ]
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyMissionField}=await import('./${HELPER.slice(6)}');
 verifyMissionField(expected);process.exit(0);
}
`;}
export function verifyMissionFieldScope(helper){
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
export function verifyMissionField(helper){
 verifyMissionFieldScope(helper);
 const folder=mkdtempSync(join(tmpdir(),'mission-field-history-')),checkout=join(folder,'base');
 try {
  git('worktree','add','--detach',checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:'inherit'});
 } finally {
  try{git('worktree','remove','--force',checkout);}finally{rmSync(folder,{recursive:true,force:true});}
 }
 console.log('PASS exact Mission field scenes scope and unchanged historical chain');
}
