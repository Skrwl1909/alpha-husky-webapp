/** Exact Pack Signal first composition; re-run both unchanged historical frontend guards. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const stage="3efecd6c1b0174a962976c048f945cb238adf97f", base="a03f18a717f350227b7ff23e841124fce1e18ffc", prior=[["a03f18a717f350227b7ff23e841124fce1e18ffc", ["9a3774abd0afbe3b5f734f76b9e6c9183a29321f", "a13b6838fb1309feb8a8a65a708c7b7c3d78e37c4e990cde002a991d1da19457"]], ["431864e0deae32574f8ea02332e05e9df17249c7", ["fdf8568ddeeeb5c484b1bddbb6eceb594d8b994e", "2f0622a782e6d3b31aee3e4492871cacd2ca9d41e4c3bc04ceb86adcff57c4b1"]]];
const guard="tools/verify_tactical_premium_integration.mjs",helper="tools/verify_early_progression_provenance.mjs";
const anchor="const changed=head=>git('diff','--name-only',base,head).trim().split('\\n');\n";
const gid=(raw)=>createHash("sha1").update(Buffer.from(`blob ${raw.length}\0`)).update(raw).digest("hex");
const pair=raw=>[gid(raw),createHash("sha256").update(raw).digest("hex")];
function dispatch(v){
 return `/* ${helper} */\nif (git('ls-tree','HEAD','${helper}').trim()) {\n const expected='${v}';\n assert.equal(git('rev-parse','HEAD:${helper}').trim(),expected);\n assert.equal(git('hash-object','--path=${helper}','${helper}').trim(),expected);\n const {verify}=await import('./verify_early_progression_provenance.mjs');\n verify();process.exit(0);\n}\n`;
}
export function verify(){
 const root=process.cwd();
 const git=(...args)=>execFileSync('git',args,{cwd:root,maxBuffer:24*1024*1024});
 git('merge-base','--is-ancestor',base,'HEAD');git('merge-base','--is-ancestor',stage,'HEAD');
 assert.equal(git('diff','--name-only','-z','HEAD','--').length,0,'Dirty tracked candidate');
 const tree=ref=>new Map(git('ls-tree','-r','-z',ref).toString().split('\0').filter(Boolean).map(s=>{
   const i=s.indexOf("\t");return [s.slice(i+1),s.slice(0,i)];
 }));
 const actual=tree('HEAD'),expect=tree(stage);
 expect.delete(guard);
 for(const path of [guard,helper]){
  assert.match(actual.get(path),/^100644 blob /);actual.delete(path);
  assert.deepEqual(readFileSync(join(root,path)),git('show','HEAD:'+path));
 }
 assert.deepEqual(actual,expect,'A composed reviewed runtime/test blob drifted');
 const original=git('show',stage+':'+guard).toString();
 assert.equal(original.split(anchor).length,2,'Unexpected predecessor guard anchor');
 assert.equal(readFileSync(join(root,guard),'utf8'),original.replace(anchor,anchor+dispatch(gid(readFileSync(join(root,helper))))));
 for(const [ref,pinned] of prior){
   assert.deepEqual(pair(git('show',ref+':'+guard)),pinned,'Historical guard drift');
   const shared=mkdtempSync(join(tmpdir(),'early-progression-fe-')),prev=join(shared,'base');
   try {
     git('worktree','add','--quiet','--detach',prev,ref);
     execFileSync(process.execPath,[guard],{cwd:prev,stdio:'inherit'});
   } finally {
     try {git('worktree','remove','--force',prev);} finally{rmSync(shared,{recursive:true,force:true});}
   }
 }
 console.log('PASS exact Pack Signal-first Progression frontend and both unchanged release histories');
}
