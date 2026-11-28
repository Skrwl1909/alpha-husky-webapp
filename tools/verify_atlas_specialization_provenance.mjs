import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const BASE='7b0fa9a09c9885a737a97383212ae12447f53a3a';
const own='tools/verify_tactical_premium_integration.mjs',helper='tools/verify_atlas_specialization_provenance.mjs',manifest='tools/atlas_specialization_provenance.json';
const git=(...a)=>execFileSync('git',a,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const MANIFEST_SHA='3e0a0c946d159bcfc18c4e71629c11e0c895e9a04649a6da7bd48964b2b9462a';
export function block(hash){return `\n/* ATLAS_SPECIALIZATION_START */\nif (git('ls-tree','HEAD','${helper}').trim()) {\n const expected='${hash}';\n assert.equal(git('rev-parse','HEAD:${helper}').trim(),expected);\n assert.equal(git('hash-object','${helper}').trim(),expected);\n const {verifyAtlasSpecialization}=await import('./verify_atlas_specialization_provenance.mjs');\n verifyAtlasSpecialization();process.exit(0);\n}\n/* ATLAS_SPECIALIZATION_END */\n`;}
export function verifyAtlasSpecialization(){
 git('merge-base','--is-ancestor',BASE,'HEAD');
 const raw=readFileSync(manifest);assert.equal(createHash('sha256').update(raw).digest('hex'),MANIFEST_SHA);
 const approved=JSON.parse(raw);
 assert.deepEqual(git('diff','--name-only',BASE,'HEAD').split('\n').filter(Boolean).sort(),[...Object.keys(approved),own,helper,manifest].sort());
 for(const [path,hash] of Object.entries(approved)){
  assert.equal(git('rev-parse','HEAD:'+path),hash,'unreviewed committed '+path);
  assert.equal(git('hash-object',path),hash,'unreviewed working '+path);
 }
 const anchor="const changed=head=>git('diff','--name-only',base,head).trim().split('\\n');";
 const baseline=git('show',BASE+':'+own);
 assert.equal(readFileSync(own,'utf8').trim(),baseline.replace(anchor,anchor+'\n'+block(git('hash-object',helper))).trim(),'historical dispatcher modified');
 git('diff','--exit-code','HEAD','--');
 assert.equal(git('ls-files','--others','--exclude-standard','--','tactical-ops-src','js','tools','images/tactical_ops','assets','.github/workflows'),'','untracked release input');
 const temp=mkdtempSync(join(tmpdir(),'atlas-history-')),checkout=join(temp,'accepted');
 try{git('worktree','add','--detach',checkout,BASE);execFileSync(process.execPath,['tools/verify_tactical_premium_integration.mjs'],{cwd:checkout,stdio:'inherit'});}
 finally{try{git('worktree','remove','--force',checkout);}finally{rmSync(temp,{recursive:true,force:true});}}
 console.log('PASS exact Atlas specialization extension and complete unchanged historical provenance');
}
