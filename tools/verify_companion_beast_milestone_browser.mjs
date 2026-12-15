import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try {
 for(const state of ['owned','unowned','missing']){
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const requests=[];
  await page.exposeFunction('api', async (url,body)=>{
   requests.push({url,body});
   if(url==='/webapp/pets/state')return {ok:true,pets:{activePetId:'p',pets:{p:{id:'p',name:'Husky',level:10}}}};
   if(url==='/webapp/player/title/state')return state==='missing'?{ok:true}:{ok:true,ownedTags:[{key:'beast',owned:state==='owned'}]};
   throw Error(url);
  });
  await page.setContent('<main></main>');
  await page.addScriptTag({path:'js/mypets.js'});
  await page.evaluate(()=>{MyPets.init({apiPost:window.api});return MyPets.open();});
  const line=page.locator('[data-den-beast-milestone]');
  await line.waitFor();
  assert.match(await line.textContent(),state==='owned'?/BEAST tag earned/:/raise a companion to Lv 10/);
  assert.deepEqual(requests.filter(x=>x.url==='/webapp/player/title/state').map(x=>x.body),[{}]);
  await page.close();
  console.log('COMPANION_BEAST_MILESTONE_PASS',state);
 }
}finally{await browser.close();}
