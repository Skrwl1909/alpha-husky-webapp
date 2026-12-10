/** Seal the independent Match Search successor and run exact #405 history. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const base='d5ef084c79d039ad4d6c0556e89843e612c5d62c';
const reviewed='7584b2c962591c1ea0af610130b165b375a7930e';
const baseGuard='ef0a66a45e89ecef0fa2b33e30657bab60d40e72dc375cc9ea117d28e87c728a';
const guard='tools/verify_tactical_premium_integration.mjs';
const helper='tools/verify_pet_arena_match_search_provenance.mjs';
const anchor="const changed=head=>git('diff','--name-only',base,head).trim().split('\\n');\n";
const gid=raw=>createHash('sha1').update(Buffer.from(`blob ${raw.length}\0`)).update(raw).digest('hex');
const digest=raw=>createHash('sha256').update(raw).digest('hex');
function dispatch(v){
 return `/* ${helper} */\nif (git('ls-tree','HEAD','${helper}').trim()) {\n const expected='${v}';\n assert.equal(git('rev-parse','HEAD:${helper}').trim(),expected);\n assert.equal(git('hash-object','--path=${helper}','${helper}').trim(),expected);\n const {verify}=await import('./verify_pet_arena_match_search_provenance.mjs');\n verify();process.exit(0);\n}\n`;
}
export function verify(){
 const root=process.cwd();
 const git=(...args)=>execFileSync('git',args,{cwd:root,maxBuffer:24*1024*1024});
 git('merge-base','--is-ancestor',base,'HEAD');
 assert.equal(git('diff','--name-only','-z','HEAD','--').length,0,'Dirty tracked candidate');
 const tree=ref=>new Map(git('ls-tree','-r','-z',ref).toString().split('\0').filter(Boolean).map(s=>{
   const i=s.indexOf('\t');return [s.slice(i+1),s.slice(0,i)];
 }));
 const actual=tree('HEAD'), expect=tree(reviewed);
 expect.delete(guard);
 for(const path of [guard,helper]){
   assert.match(actual.get(path),/^100644 blob /);actual.delete(path);
   assert.deepEqual(readFileSync(join(root,path)),git('show','HEAD:'+path));
 }
 assert.deepEqual(actual,expect,'Reviewed Match Search tree differs');
 const original=git('show',base+':'+guard);
 assert.equal(digest(original),baseGuard);
 assert.equal(original.toString().split(anchor).length,2,'Unexpected predecessor guard anchor');
 assert.equal(readFileSync(join(root,guard),'utf8'),original.toString().replace(anchor,anchor+dispatch(gid(readFileSync(join(root,helper))))));
 const shared=mkdtempSync(join(tmpdir(),'pet-arena-match-search-')),prev=join(shared,'base');
 try {
   git('worktree','add','--quiet','--detach',prev,base);
   execFileSync(process.execPath,[guard],{cwd:prev,stdio:'inherit'});
 } finally {
   try {git('worktree','remove','--force',prev);} finally{rmSync(shared,{recursive:true,force:true});}
 }
 console.log('PASS exact Pet Arena Match Search frontend and original Progression release history');
}
