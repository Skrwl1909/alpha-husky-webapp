import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try{
 for(const mode of ['ready','cooldown','closed','legacy','defeat','stale','final']){
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const requests=[];
  await page.exposeFunction('qaMoonlab',async (path,body)=>{
   assert.equal(body.buildingId,'moonlab_fortress');
   requests.push(path);
   const starts=requests.filter(p=>p.endsWith('/start')).length;
   if(path.endsWith('/state'))return {ok:true,data:{currentFloor:mode==='final'?30:starts?(mode==='stale'?4:3):2,
      highestClearedFloor:starts?2:1,
      ...(mode==='legacy'?{status:'cooling',ready:false}:{canFight:starts?!['closed','cooldown'].includes(mode):true}),cooldownLeftSec:starts&&mode==='cooldown'?123:0,
      boss:{name:starts?'Containment Sentinel':'First Sentinel',hpMax:60}}};
   assert(path.endsWith('/start'));
   return {ok:true,data:{result:mode==='defeat'?'DEFEAT':'VICTORY',currentFloor:mode==='final'?30:2,player:{hpMax:80},
      boss:{name:'First Sentinel',hpMax:60},rewards:{bones:15},next:{floor:mode==='final'?30:3,nextFloorUnlocked:['legacy','final'].includes(mode)?null:3}}};
  });
  await page.setContent('<main></main>');
  await page.addScriptTag({path:'js/fortress.js'});
  await page.evaluate(()=>{Fortress.init({apiPost:window.qaMoonlab});Fortress.open();});
  await page.getByRole('button',{name:'Enter Chamber',exact:true}).click();
  const result=page.locator('#fb-result.is-on');
  await result.waitFor();
  if(mode==='ready'||mode==='cooldown'){
   await result.getByText('Next objective: defeat Containment Sentinel on Floor 3.',{exact:false}).waitFor();
   if(mode==='cooldown')await result.getByText('Chamber cooling down.',{exact:false}).waitFor();
   assert.equal(requests.filter(p=>p.endsWith('/start')).length,1);
   await result.getByRole('button',{name:'Review Floor 3'}).click();
   await page.locator('#ml-floor-num').getByText('Floor 03').waitFor();
   assert.equal(requests.filter(p=>p.endsWith('/start')).length,1);
   if(mode==='cooldown'){
    assert(await page.getByRole('button',{name:'Cooling Down',exact:true}).isDisabled());
    assert.equal(requests.filter(p=>p.endsWith('/start')).length,1);
   } else {
    await page.getByRole('button',{name:'Enter Chamber',exact:true}).click();
    await page.locator('#fb-result.is-on').waitFor();
    assert.equal(requests.filter(p=>p.endsWith('/start')).length,2);
   }
  }else{
   if(['closed','stale'].includes(mode))await result.getByText('The next chamber is not confirmed ready.',{exact:false}).waitFor();
   else {
    assert.equal(await result.locator('#fb-next-objective').count(),0);
    if(mode==='final')assert.doesNotMatch(await result.innerText(),/Floor 31/i);
   }
   await result.getByRole('button',{name:'Return to Ladder'}).click();
   if(mode==='closed')assert(await page.getByRole('button',{name:'Return Stronger'}).isDisabled());
   await page.getByRole('button',{name:'Back',exact:true}).click();
   assert.equal(await page.locator('#fortress-modal').count(),0);
   assert.equal(requests.filter(p=>p.endsWith('/start')).length,1);
  }
  await page.close();console.log('MOONLAB_NEXT_PASS',mode);
 }
}finally{await browser.close();}
