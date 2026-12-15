import assert from "node:assert/strict";
import {createServer} from "vite";
import {chromium} from "playwright";
const app=`
import React from 'react';
import {createRoot} from 'react-dom/client';
import {PermanentHonorReveal} from '/tactical-ops-src/ui/TacticalLootHonors.tsx';
import {setHost} from '/tactical-ops-src/host/bridge.ts';
window.calls=0;window.opened=null;
setHost({readHonorBadges:()=>{calls++;return new Promise(resolve=>window.reply=resolve)},openBadges:key=>window.opened=key});
const key=new URLSearchParams(location.search).get('key');
createRoot(document.querySelector('#app')).render(React.createElement(PermanentHonorReveal,{honorKey:key}));
`;
const server=await createServer({configFile:false,server:{host:"127.0.0.1",port:0},plugins:[{
 name:"permanent-honor-qa",configureServer(s){s.middlewares.use("/honor-qa",async(_,res)=>{
   res.setHeader("Content-Type","text/html");
   res.end(await s.transformIndexHtml("/honor-qa",'<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">'+app+'</script>'));
 });}
}]});
await server.listen();
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:"reduce"});
 const origin="http://127.0.0.1:"+server.httpServer.address().port;
 await page.route("**/*",r=>r.request().url().startsWith(origin+"/")?r.continue():r.abort());
 for(const key of ["relay_sentinel","field-tested"]){
   await page.goto(origin+"/honor-qa?key="+key);
   const sync=page.getByRole("button",{name:"SYNC BADGE WALL",exact:true});
   await sync.waitFor();
   assert.equal(await page.evaluate(()=>calls),0);
   for(const value of [{ok:false,badges:[{key,owned:true}]},{ok:true,badges:[{key,owned:false}]},{ok:true,badges:[{key,owned:true},{key,owned:false}]}]){
     await sync.click();
     assert.equal(await sync.isDisabled(),true);
     await page.evaluate(payload=>reply(payload),value);
     await page.getByText("Badge ownership not confirmed.",{exact:false}).waitFor();
   }
   await sync.click();
   await page.evaluate(key=>reply({ok:true,badges:[{key:key.toUpperCase(),owned:true}]}),key);
   await page.getByText("Owned · confirmed by the server.",{exact:false}).waitFor();
   await page.getByRole("button",{name:"VIEW BADGE",exact:true}).click();
   assert.equal(await page.evaluate(()=>opened),key);
 }
 await page.goto(origin+"/honor-qa?key=relay_sentinel");
 await page.getByRole("button",{name:"SYNC BADGE WALL"}).click();
 await page.evaluate(()=>{window.dispatchEvent(new Event("ah:session-state-changed"));reply({ok:true,badges:[{key:"relay_sentinel",owned:true}]})});
 await page.getByText("Session changed.",{exact:false}).waitFor();
 assert.equal(await page.getByRole("button",{name:"VIEW BADGE"}).count(),0);
 console.log("PASS permanent honor: explicit acquisition sync, strict ownership, retry, account switch and collection handoff");
}finally{await browser.close();await server.close();}
