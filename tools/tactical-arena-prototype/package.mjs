/** Build a dependency-free, source-pinned kit for a trusted LAN. QA only. */
import {build} from 'vite';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFile, writeFile, copyFile, mkdir, mkdtemp, readdir, rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
const root=process.cwd();
const tool='tools/tactical-arena-prototype', mobile=tool+'/mobile';
const output=path.resolve(process.argv[2]||'ALPHA_HUSKY_TACTICAL_ARENA_PROTO_V1.zip');
const stage=await mkdtemp(path.join(tmpdir(),'alpha-arena-portable-'));
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
if(git('status','--porcelain','--untracked-files=no')) throw Error('Commit tracked sources before packaging');
const sha=git('rev-parse','HEAD');
const srcTree=git('rev-parse','HEAD^{tree}');
const hash=buf=>createHash('sha256').update(buf).digest('hex');
const copy=async f=>{await mkdir(path.dirname(path.join(stage,f)),{recursive:true});await copyFile(path.join(root,f),path.join(stage,f))};
const cli=await readFile(path.join(root,mobile,'serve.mjs'),'utf8');
try {
 await mkdir(path.join(stage,mobile),{recursive:true});
 await build({configFile:false,build:{ssr:tool+'/engine.ts',outDir:path.join(stage,mobile),emptyOutDir:true,minify:false,rollupOptions:{output:{entryFileNames:'arena-engine.mjs'}}}});
 for(const name of ['index.html','arena.css','arena.mjs'])await copy(mobile+'/'+name);
 for(const name of [...cli.matchAll(/['"](images\/[^'"]+\.(?:webp|png|jpg))['"]/g)].map(x=>x[1]))await copy(name);
 let host=cli;
 // A source host may optionally support its own precompiled-engine path.
 if(!/import\([^\n]*arena-engine\.mjs/.test(host)){
   host=host.replace(/^import \{ createServer as viteServer \} from 'vite';\n/m,'');
   host=host.replace(/  const vite = await viteServer\([^\n]+\n[^\n]+await vite\.ssrLoadModule\([^\n]+\n/, "  const {catalog,createArena,viewArena,stepArena,resumeArena}=await import('./arena-engine.mjs');\n");
   host=host.replace(/await vite\.close\(\);?/g,'');
 }
 if(/^import[^;]*from ['"]vite['"]/m.test(host)||host.includes('vite.ssrLoadModule')&&!host.includes('arena-engine.mjs'))throw Error('Packaged server still requires Vite');
 await writeFile(path.join(stage,mobile,'serve.mjs'),host);
 await writeFile(path.join(stage,'START.txt'),[
  'ALPHA HUSKY / TACTICAL ARENA V1 / IZOLOWANE QA','',
  'Rozpakuj ZIP i otwórz terminal w rozpakowanym folderze (Windows, macOS lub Linux).',
  'Wymagany jest Node.js 22 lub nowszy. Bez npm install i usług zewnętrznych.',
  'Komputer: node '+mobile+'/serve.mjs --save',
  'Telefon: node '+mobile+'/serve.mjs --lan --save',
  'Telefon i komputer muszą korzystać z tego samego zaufanego Wi-Fi.',
  'W przeglądarce telefonu otwórz pełny adres zaproszenia wypisany w terminalu (nie 127.0.0.1).',
  'Jeśli zapora Windows zapyta, zezwól wyłącznie w sieci prywatnej. Nie wystawiaj portu do internetu.',
  'Wybierz obie drużyny, companions, cel i stronę. Rozegraj pojedynek, obejrzyj wynik i ponów próbę.',
  'Terminal musi pozostać otwarty. Ctrl+C zatrzymuje hosta. Zapisy są wyłącznie w .tactical-arena-qa.',
  'Po restarcie hosta otwórz jego nowe zaproszenie na tym samym urządzeniu, by wrócić do meczu.',
  '',
  'To nie jest gra live ani Telegram. Brak logowania, wypłat, rankingu i dostępu do kont.',
  'Źródła: commit '+sha+' / tree '+srcTree,
 ].join('\n')+'\n');
 const paths=[];
 async function walk(part=''){for(const ent of await readdir(path.join(stage,part),{withFileTypes:true})){const f=path.join(part,ent.name);if(ent.isDirectory())await walk(f);else paths.push(f)}}
 await walk();paths.sort();
 const rows=[];for(const f of paths)rows.push(hash(await readFile(path.join(stage,f)))+'  '+f);
 await writeFile(path.join(stage,'SHA256SUMS'),rows.join('\n')+'\n');
 execFileSync('python3',['-c',
 `from pathlib import Path
import sys,zipfile
root,out=map(Path,sys.argv[1:])
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
 for f in sorted(p for p in root.rglob('*') if p.is_file()):
  name=f.relative_to(root).as_posix()
  z.writestr(zipfile.ZipInfo(name,(2020,1,1,0,0,0)),f.read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
`,stage,output]);
 console.log(hash(await readFile(output))+'  '+output);
} finally {await rm(stage,{recursive:true,force:true});}
