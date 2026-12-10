/** Seal the independent Match Search successor and run exact #405 history. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const base='59834adc3c29daf5a7099367efafa6a492d01a95';
const reviewed='ee17d5adb719e58feefd06a082d8687dcb25cf8b';
const baseGuard='1d50423cd95a138222daf19f1a97c19f93d45f0ec13e060f9e9f9e269593ed45';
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
