/** Pin Living Sky presentation and run preceding release checks at own revision. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const BASE="eba70733dd2ff733eb8d8f95c8fe98f52dff2f8e",TREE="05eb297b12dc58afcba89dcd57457487177d8e24";
const HELPER="tools/verify_living_sky_provenance.mjs",OWNER="tools/verify_tactical_premium_integration.mjs",ANCHOR="/* tools/verify_integrated_competitive_release_provenance.mjs */";
const pins={
  "docs/world-map-v3-unified-regions.sha256": ["M","2a7f0f8ccdb29d86cf4053930322a5581b45fd87"],
  "js/map_sections_v2.js": [
    "M",
    "f0da9d608cded62be455c41e6a9d9a97b61da392"
  ],
  "tools/verify_living_sky.mjs": [
    "A",
    "b2384e0a63c52e10dcea622edc30a50dec7ebe90"
  ],
  "world-map-v3/24v-rc1/index.html": [
    "M",
    "4449ff7e643c5db9ed0c9bafc7ec129d58035810"
  ],
  "world-map-v3/24v-rc1/js/game-host.js": [
    "M",
    "8b6db988f985c46b3b29222d974a1a6da5504fba"
  ],
  "world-map-v3/24v-rc1/js/lunar.mjs": [
    "A",
    "ff350299881ae8c54828d75ba30a2e8b8070c39c"
  ],
  "world-map-v3/24v-rc1/js/main.js": [
    "M",
    "746f78b7834d21f61f4ff69081db82cbd01f94dc"
  ],
  "world-map-v3/24v-rc1/js/sky.js": [
    "A",
    "0b109c8f2da2608b6f9bfb3cdaed940b39330928"
  ],
  "world-map-v3/24v-rc1/sky.css": [
    "A",
    "a5c26b54a02a4c664de241b8672939c7735a9a98"
  ]
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyLivingSky}=await import('./${HELPER.slice(6)}');
 verifyLivingSky(expected);process.exit(0);
}
`;}
export function verifyLivingSkyScope(helper){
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
export function verifyLivingSky(helper){
 verifyLivingSkyScope(helper);
 const folder=mkdtempSync(join(tmpdir(),'living-sky-history-')),checkout=join(folder,'base');
 try {
  git('worktree','add','--detach',checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:'inherit'});
 } finally {
  try{git('worktree','remove','--force',checkout);}finally{rmSync(folder,{recursive:true,force:true});}
 }
 console.log('PASS exact Living Sky scope and unchanged historical chain');
}
