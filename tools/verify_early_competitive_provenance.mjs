/** Exact Pack Signal first composition; re-run both unchanged historical frontend guards. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const stage="f2233dda237be2eb0a5193828bb577e5207b7a8a", base="5b3ee68ef489fdbfbe272d15230b3974bf9d67a3", prior=[["5b3ee68ef489fdbfbe272d15230b3974bf9d67a3", ["1884b2013b628c01b72c0f850b1b81649f453118", "50cf638f5476b6fe95d996444d8c82c3779656d5c3d34711e112f44fa418f381"]], ["0dd1d180cbad18a244fa1902e28dfca0a78a6622", ["60ac4e2aad16c91f64941e5f714bdd88ef5470fc", "3f6f02d61cd0c50064cd89d5bb0ec72598b017869e965a3e71d8e3274afe8dd4"]]];
const guard="tools/verify_tactical_premium_integration.mjs",helper="tools/verify_early_competitive_provenance.mjs";
const anchor="const changed=head=>git('diff','--name-only',base,head).trim().split('\\n');\n";
const gid=(raw)=>createHash("sha1").update(Buffer.from(`blob ${raw.length}\0`)).update(raw).digest("hex");
const pair=raw=>[gid(raw),createHash("sha256").update(raw).digest("hex")];
function dispatch(v){
 return `/* ${helper} */\nif (git('ls-tree','HEAD','${helper}').trim()) {\n const expected='${v}';\n assert.equal(git('rev-parse','HEAD:${helper}').trim(),expected);\n assert.equal(git('hash-object','--path=${helper}','${helper}').trim(),expected);\n const {verify}=await import('./verify_early_competitive_provenance.mjs');\n verify();process.exit(0);\n}\n`;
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
   const shared=mkdtempSync(join(tmpdir(),'early-competitive-fe-')),prev=join(shared,'base');
   try {
     git('worktree','add','--quiet','--detach',prev,ref);
     execFileSync(process.execPath,[guard],{cwd:prev,stdio:'inherit'});
   } finally {
     try {git('worktree','remove','--force',prev);} finally{rmSync(shared,{recursive:true,force:true});}
   }
 }
 console.log('PASS exact Pack Signal-first Competitive frontend and both unchanged release histories');
}
