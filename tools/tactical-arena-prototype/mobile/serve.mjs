/** Isolated QA host. Never mount this server in the production WebApp. */
import { createServer as listen } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, mkdir, rename, realpath, stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const home = fileURLToPath(new URL('./', import.meta.url));
const root = fileURLToPath(new URL('../../../', import.meta.url));
const SAFE_DIR = '.tactical-arena-qa';
const files = new Map([
  ['/', ['index.html','text/html; charset=utf-8']],
  ['/arena.css',['arena.css','text/css; charset=utf-8']],
  ['/arena.mjs',['arena.mjs','text/javascript; charset=utf-8']],
]);
export const assets = {
  '/art/alpha.webp':'images/tactical_ops/default_combat_v1/front.webp',
  '/art/cnc.webp':'images/tactical_ops/cnc_map_unit.webp',
  '/art/shadow.png':'images/tactical_ops/ally03.png',
  '/art/feral.webp':'images/pet_progression/v1/husky_alpha.webp',
  '/art/mystic.webp':'images/pet_progression/v1/icywolf_alpha.webp',
};
const heroMime = name => name.endsWith('.png') ? 'image/png' : 'image/webp';
const setupKeys = ['playerBuild', 'enemyBuild', 'playerRole', 'enemyRole', 'objective', 'side'];
const digest = value => Buffer.from(value ?? '', 'utf8');
const isId = id => /^[a-f0-9]{32}$/.test(id ?? '');
const encodeJson = (res,status,data) => res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(data));
async function readJson(req) {
  if (req.headers['content-type'] !== 'application/json') throw Error('Expected JSON');
  const chunks = []; let size = 0;
  for await (const part of req) {
    size += part.length; if(size > 2048) throw Error('Request too large'); chunks.push(part);
  }
  const data = JSON.parse(Buffer.concat(chunks));
  if (typeof data !== 'object' || !data || Array.isArray(data)) throw Error('Expected object');
  return data;
}

export async function startArenaHost({host='127.0.0.1',port=0,storage=null}={}) {
  // No API, storage or account dependency other than an opt-in dedicated QA folder.
  let saves = null;
  if (storage !== null) {
    const expected = resolve(root, SAFE_DIR);
    if (resolve(storage) !== expected) throw Error(`QA save folder must be ${SAFE_DIR} in the checkout`);
    await mkdir(expected, {recursive:true, mode:0o700});
    saves = await realpath(expected);
    if(saves !== expected) throw Error('QA save folder cannot be a symlink');
  }
  let vite;
  const bundledFile = new URL('./arena-engine.mjs',import.meta.url);
  let engine;
  if(await stat(bundledFile).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;})) engine=await import(bundledFile);
  else {
    const {createServer:viteServer}=await import('vite');
    vite = await viteServer({root,configFile:false,server:{middlewareMode:true,ws:false,hmr:false},appType:'custom'});
    engine=await vite.ssrLoadModule('/tools/tactical-arena-prototype/engine.ts');
  }
  const {catalog,createArena,viewArena,stepArena,resumeArena,previewArena}=engine;
  const view = match => ({...viewArena(match),lineups:previewArena(match.setup)});
  const invite = randomBytes(16).toString('hex');
  const active = new Map();
  const paths = new Map(Object.entries(assets));
  const validKey = value => {
    if (typeof value !== 'string') return false;
    const candidate = digest(value), key = digest(invite);
    return candidate.length === key.length && timingSafeEqual(candidate,key);
  };
  const fileFor = id => resolve(saves,id+'.json');
  async function persist(id,match) {
    if (!saves) return;
    const p=fileFor(id), temp=p+'.tmp-'+randomBytes(8).toString('hex');
    await writeFile(temp,JSON.stringify({setup:match.setup, commands:match.commands}),{mode:0o600,flag:'wx'});
    await rename(temp,p);
  }
  async function locate(id) {
    if (active.has(id)) return active.get(id);
    if (!saves || active.size >= 200) return null;
    const p=fileFor(id);
    let current;
    try {
      const info=await stat(p);
      if (info.size > 160000 || await realpath(p)!==p) return null;
      current=await readFile(p,'utf8');
    } catch (e) { if(e.code==='ENOENT')return null;throw e; }
    const saved=JSON.parse(current);
    const match = resumeArena(saved);
    if (!match) return null;
    active.set(id,match);
    return match;
  }
  const busy = new Set();
  const handler = async(req,res) => {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    try {
      const url=new URL(req.url,'http://isolated.invalid'), path=url.pathname;
      if(req.method==='GET' && files.has(path)){
        const [file,type]=files.get(path);res.writeHead(200,{'Content-Type':type}).end(await readFile(resolve(home,file)));return;
      }
      if(req.method==='GET' && paths.has(path)){
        const file=paths.get(path);res.writeHead(200,{'Content-Type':heroMime(file)}).end(await readFile(resolve(root,file)));return;
      }
      if(!path.startsWith('/api/'))return encodeJson(res,404,{error:'Not found'});
      if(!validKey(req.headers['x-arena-invite']))return encodeJson(res,403,{error:'Open the complete invite address printed by your QA host.'});
      if (req.headers.origin && req.headers.origin !== 'http://'+req.headers.host)
        return encodeJson(res,403,{error:'Wrong origin'});
      if (req.method === 'GET' && path==='/api/catalog') return encodeJson(res,200,catalog);
      if (req.method === 'POST' && (path==='/api/start'||path==='/api/preview')) {
        const setup=await readJson(req);
        if(Object.keys(setup).length!==setupKeys.length || !setupKeys.every(k=>typeof setup[k]==='string' && setup[k].length<=24))
          return encodeJson(res,400,{error:'Invalid arena selections'});
        if(path==='/api/preview'){
          try {return encodeJson(res,200,previewArena(setup));} catch{return encodeJson(res,400,{error:'Those options are not in the frozen catalog'});}
        }
        if(active.size>=200)return encodeJson(res,429,{error:'This QA host has reached its match limit.'});
        let match;
        try { match=createArena(setup); } catch {return encodeJson(res,400,{error:'Those options are not in the frozen catalog'});}
        const id=randomBytes(16).toString('hex');
        await persist(id,match); active.set(id,match);
        return encodeJson(res,201,{id,revision:match.commands.length,...view(match)});
      }
      const route=/^\/api\/match\/([a-f0-9]{32})$/.exec(path);
      const id=route?.[1];
      if(!isId(id))return encodeJson(res,404,{error:'Unknown match'});
      if(req.method==='GET'){
        const match=await locate(id);
        if(!match)return encodeJson(res,404,{error:'This QA match is not present on the current host'});
        return encodeJson(res,200,{id,revision:match.commands.length,...view(match)});
      }
      if (req.method!=='POST')return encodeJson(res,405,{error:'Method not allowed'});
      if (busy.has(id))return encodeJson(res,409,{error:'A command is already being accepted'});
      busy.add(id);
      try {
        const input=await readJson(req), current=await locate(id);
        if(!current)return encodeJson(res,404,{error:'Unknown match'});
        if(input.revision!==current.commands.length)
          return encodeJson(res,409,{error:'That turn has already changed'});
        const legal=viewArena(current).legal;
        const c=Number.isSafeInteger(input.action) && legal[input.action];
        if(Object.keys(input).length!==2 || !c || input.action < 0)return encodeJson(res,400,{error:'Illegal command'});
        const {name: _label, ...command}=c;
        const next=stepArena(current,command);
        if(!next)return encodeJson(res,422,{error:'The engine rejected that command'});
        await persist(id,next);active.set(id,next);
        return encodeJson(res,200,{id,revision:next.commands.length,...view(next)});
      } finally {busy.delete(id);}
    } catch (e) {
      if (res.headersSent) { res.destroy();return; }
      return encodeJson(res,400,{error:e instanceof SyntaxError ? 'Malformed JSON' : 'The QA host could not read this request.'});
    }
  };
  const server=listen({requestTimeout:6000,headersTimeout:3000},handler);
  await new Promise((ok,bad)=>{ server.once('error',bad); server.listen(port,host,ok); });
  return {server,invite,base:`http://${host}:${server.address().port}`,close:async()=>{await new Promise(ok=>server.close(ok));await vite?.close();}};
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2);
  if(args.some(a=>!['--lan','--save'].includes(a)&&!/^--port=\d{1,5}$/.test(a)))throw Error('Options: --lan --save --port=8786');
  const lan=args.includes('--lan'), port=Number(args.find(a=>a.startsWith('--port='))?.slice(7)??8786);
  if (port<1024 || port>65535)throw Error('Port must be in 1024–65535');
  const h=await startArenaHost({host:lan?'0.0.0.0':'127.0.0.1',port,storage:args.includes('--save')?resolve(root,SAFE_DIR):null});
  const ips=lan?Object.values(networkInterfaces()).flat().filter(a=>a?.family==='IPv4'&&!a.internal).map(a=>a.address):[];
  for(const ip of ['127.0.0.1',...ips])console.log(`http://${ip}:${port}/#invite=${h.invite}`);
  console.log('Local QA only; do not expose this port outside a trusted network.');
  process.on('SIGINT',async()=>{await h.close();process.exit(0);});
  process.on('SIGTERM',async()=>{await h.close();process.exit(0);});
}
