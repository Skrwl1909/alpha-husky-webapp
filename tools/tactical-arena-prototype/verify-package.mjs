/** Run from the extracted ZIP to verify compiled authority and deterministic saved-game restart. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {startArenaHost} from './tools/tactical-arena-prototype/mobile/serve.mjs';
const storage=resolve('.tactical-arena-qa');
let host=await startArenaHost({storage});
const request=async (path,opts={})=>fetch(host.base+path,{...opts,headers:{'x-arena-invite':host.invite,'content-type':'application/json',...opts.headers}});
try{
 assert.equal((await fetch(host.base)).status,200);
 for (const name of ['alpha.webp','cnc.webp','shadow.png','feral.webp','mystic.webp']) assert.equal((await request('/art/'+name)).status,200);
 const setup={playerBuild:'reach',enemyBuild:'control',playerRole:'feral',enemyRole:'mystic',objective:'relay',side:'west'};
 const start=await request('/api/start',{method:'POST',body:JSON.stringify(setup)});
 assert.equal(start.status,201);
 const first=await start.json();
 assert.ok(first.legal?.length);
 const action=await request('/api/match/'+first.id,{method:'POST',body:JSON.stringify({revision:first.revision,action:0})});
 assert.equal(action.status,200);
 const next=await action.json();
 assert.equal(next.revision,first.revision+1);
 await host.close();
 host=await startArenaHost({storage});
 assert.deepEqual(await request('/api/match/'+first.id).then(r=>r.json()),next);
 console.log('PASS portable Arena package, only bundled runtime, legal engine command, unchanged save after restart');
} finally {await host.close()}
