/** Exact Pack Signal first composition; re-run both unchanged historical frontend guards. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const stage="27a8ba8b564b9fcc32dfeed85406d8d403a14adb", base="0efecbc87ecd374f7dfd1024bd6f1d58a38e66a8", prior=[["0efecbc87ecd374f7dfd1024bd6f1d58a38e66a8", ["0e40ffd9ae75d8167f60be2045046ffa0075cd18", "690b5f493073b2903e695206a9b6d58e63010f52e5b617012a9745bedf2fb926"]], ["431864e0deae32574f8ea02332e05e9df17249c7", ["fdf8568ddeeeb5c484b1bddbb6eceb594d8b994e", "2f0622a782e6d3b31aee3e4492871cacd2ca9d41e4c3bc04ceb86adcff57c4b1"]]];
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
 assert.equal(git('ls-files','--others','--exclude-standard','-z','--','index.html','map.json',
   'tactical-ops-src','js','css','tools','images','assets','.github/workflows','docs').length,0,'Untracked release input');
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
