import {lunarThreeClockView} from '../world-map-v3/24v-rc1/js/lunar-intel.mjs?v=3';
import {factionAppearance,parseFront} from '../world-map-v3/24v-rc1/js/shattered-front.js?v=5';
import {projectWorldIntel,factionDirectiveContext,projectFieldFootprint,personalConsequence} from '../world-map-v3/24v-rc1/js/world-intel.mjs?v=5';
import {frontReadDenied,readyFrontSector,reviewFrontSector} from '../world-map-v3/24v-rc1/js/frontier-command.mjs?v=2';

const doctrine=Object.freeze({
 inner_howl:'Hold the line. Keep the pack together.',
 rogue_byte:'Break the signal chain. Deny the enemy a clean route.',
 echo_wardens:'Read the field. Protect what the frontier knows.',
 pack_burners:'Take the initiative. Keep the pressure on.',
});

export function warRoomView(front,now=Date.now()/1000,footprint=null){
 const intel=projectWorldIntel({shatteredFront:front,footprint},now);
 if(!intel)return null;
 // A known incomplete personal objective is a real reason to choose a sector.
 // Equal candidates retain server/catalog order and are offered as alternatives.
 const options=intel.sectors.filter(s=>s.isInRotation).sort((a,b)=>Number(a.personalComplete)-Number(b.personalComplete));
 return {...intel,options:options.slice(0,3)};
}

export function mountWarRoom(root,{read,readFoundation,open,scope,faction,onReturn=()=>{}},host=window){
 const document=root.ownerDocument;
 const node=(tag,cls,content)=>{
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(content!==undefined)el.textContent=content;
  return el;
 };
 const button=(copy,fn)=>{
  const el=node('button','hq-btn',copy);el.type='button';el.addEventListener('click',fn);return el;
 };
 const identity=factionAppearance(faction);
 if(!identity||!scope()){root.textContent='Faction signal unavailable.';return {dispose(){}};}
 const originalScope=scope();
 let footprint=null,receiptInflight=null,receiptEpoch=0;
 let front=null,state='loading',busy=false,inTactical=false,dead=false,inflight=null,rendered='',observer=null,timer=null,scopeTimer=null,selected=null,problem='';
 const alive=()=>!dead&&root.isConnected&&scope()===originalScope;
 const header=node('header','lwr-heading');
 const sigil=node('img');sigil.src=identity.sigil;sigil.alt='';sigil.width=36;sigil.height=36;
 const title=node('div');title.append(node('small','lwr-tag','SHATTERED FRONT · '+identity.name),node('h2',null,'Living War Room'));
 header.append(sigil,title);
 const motto=node('p','lwr-motto',doctrine[faction]);
 const message=node('p','lwr-status');message.setAttribute('role','status');
 const command=node('div','lwr-command'), grid=node('div','lwr-grid');
 grid.setAttribute('aria-label','Theater sectors');
 const receiptPanel=node('div','lwr-footprint');
 const receiptTitle=node('small','lwr-tag','MY FOOTPRINT · LAST CONFIRMED OPERATION');
 const receiptOwn=node('p'),receiptShared=node('p','lwr-faction-impact'),receiptNote=node('p','lwr-note');
 receiptPanel.append(receiptTitle,receiptOwn,receiptShared,receiptNote);receiptPanel.hidden=true;
 const chronicle=node('section','lwr-footprint');chronicle.hidden=true;
 const chronicleTitle=node('small','lwr-tag','FACTION CHRONICLE · CONFIRMED RESOLUTIONS');
 const chronicleBody=node('div');chronicle.append(chronicleTitle,chronicleBody);
 const sectorDetail=node('div','lwr-sector-detail');
 const note=node('p','lwr-note','Personal PvE completion persists separately. One account’s qualifying contribution per 48-hour window; your own remaining contribution and latest vote are not exposed by the server.');
 const actions=node('div','lwr-actions');
 const refreshBtn=button('Refresh situation',()=>{void refresh();void refreshReceipt();});
 actions.append(refreshBtn);
 const lunarPanel=node('section','lwr-lunar');lunarPanel.setAttribute('aria-label','Lunar intelligence');
 const lunarRows=['ASTRONOMICAL MOON','IN-GAME BLOOD MOON','FACTION CONFLICT WINDOW'].map(label=>{
  const row=node('div','lwr-lunar-row'),value=node('p',null,'Reading…');
  row.append(node('small','lwr-tag',label),value);return {row,value};
 });
 lunarPanel.append(node('h3',null,'Lunar Intel'),...lunarRows.map(x=>x.row),node('p','lwr-note','Independent clocks. Moon phase does not alter sector control or battle rules.'));
 root.replaceChildren(header,motto,message,command,receiptPanel,grid,sectorDetail,note,chronicle,lunarPanel,actions);
 const utc=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'UTC'});
 const at=t=>utc.format(new Date(t))+' UTC';
 let lunarCache='',lunarTimer=null;
 function paintLunar(){
  if(dead)return;
  if(!alive()){lunarPanel.hidden=true;return;}
  const now=Date.now();
  const clocks=lunarThreeClockView({bloodMoon:host.LunarWorld?.getLiveState?.(),front},now);
  const {astronomy:a,bloodMoon:b,conflict:c}=clocks;
  const lines=[a.name+' · '+a.illumination+'% illuminated · Next full moon ≈ '+at(a.nextFullAt),
   b?b.label+(b.at&&b.next?' · '+b.next+' '+at(b.at):' · Next transition not confirmed'):'Not confirmed',
   c.at===null?'Not confirmed':(c.state==='confirmed'?'Next resolution: ':'Last confirmed resolution: ')+at(c.at)];
  const next=JSON.stringify(lines);
  if(next!==lunarCache){lunarCache=next;lines.forEach((line,i)=>lunarRows[i].value.textContent=line);}
 }
 const lunarUnsubscribe=host.LunarWorld?.subscribe?.(paintLunar,{emitCurrent:false});
 lunarTimer=host.setInterval(paintLunar,60000);
 function draw(){
  if(dead)return;
  if(!alive()){
   front=null;footprint=null;state='changed';selected=null;problem='';
   sigil.hidden=true;title.querySelector('small').textContent='SHATTERED FRONT';motto.hidden=true;
  }
  paintLunar();
  const data=warRoomView(front,Date.now()/1000,footprint);
  const consequence=personalConsequence(data);
  receiptPanel.hidden=!consequence;
  for(const [el,copy] of [[receiptOwn,consequence?.own],[receiptShared,consequence?.current],[receiptNote,consequence?.note]])
   if(el.textContent!==(copy??''))el.textContent=copy??'';

  const labels={loading:'Reading the current front…',error:'Situation unavailable. Refresh to retry.',
   unavailable:'Shattered Front is unavailable for this session.',changed:'Session changed. Reopen HQ to see the current front.'};
  const status=data?(data.status==='confirmed'?'Confirmed situation':data.status==='syncing'?'Synchronizing operations · briefing unavailable':'Last confirmed situation · briefing unavailable')+
   ' · '+(data.control?'Regional control: '+data.control:'No regional control')+
   (data.resolution?' · Resolves '+new Date(data.resolution*1000).toISOString().slice(0,16).replace('T',' ')+' UTC':''):labels[state];
  const history=data?.legacy;
  chronicle.hidden=!history;
  const entries=history?.chronicle??[];
  const copy=entries.map(e=>{
   const sector=data.sectors.find(s=>s.id===e.sector)?.name??e.sector;
   const owner=factionAppearance(e.owner)?.name,prior=factionAppearance(e.previousOwner)?.name;
   const label=e.outcome==='captured'?owner+' secured the sector'+(prior?' from '+prior:''):e.outcome==='maintained'?owner+' held the sector':e.outcome==='draw'?'Conflict ended in a draw':(prior??'Prior')+' control expired · '+(e.outcome==='expired_no_activity'?'no activity':'threshold not reached');
   return sector+' · '+label+' · '+at(e.resolvedAt*1000);
  });
  if(history&&!copy.length)copy.push(history.sealedThrough<history.firstWindow?'No confirmed historical outcome yet. The chronicle starts with the next complete conflict window after activation.':'No recorded decisive outcome yet.');
  if(history&&(data.status!=='confirmed'||history.pending))copy.unshift('Last confirmed history · newer resolutions may not yet be available.');
  const chronicleKey=JSON.stringify(copy);
  if(chronicleBody.dataset.key!==chronicleKey){chronicleBody.dataset.key=chronicleKey;chronicleBody.replaceChildren(...copy.map(x=>node('p',null,x)));}
  note.textContent=history?.footprint?'Personal PvE completion and individual recorded contribution are separate from faction control.':'Personal PvE completion persists separately. One account’s qualifying contribution per 48-hour window; your own remaining contribution and latest vote are not exposed by the server.';
  const next=problem||status||labels.error;
  if(message.textContent!==next)message.textContent=next;
  refreshBtn.disabled=busy||inTactical||state==='changed';
  const key=JSON.stringify([data,busy,inTactical,selected]);
  if(key===rendered)return;
  rendered=key;
  const focused=document.activeElement?.dataset?.lwrSector;
  const available=data?.options||[];
  command.replaceChildren(node('small','lwr-tag',data?.personalRecommendation?'PERSONAL RECOMMENDATION':'AVAILABLE OPERATIONS'));
  if(data?.directive){
   const d=data.directive, block=node('div','lwr-directive');
   block.append(node('small','lwr-tag','SHARED FACTION DIRECTIVE · OPTIONAL'),node('strong',null,d.name),node('p',null,d.reason+' This front-wide focus is shared by all factions, not based on your personal progress.'));
   const context=factionDirectiveContext(data,faction);
   if(context)block.append(node('p','lwr-faction-impact',context.name+' · window influence '+context.tally+'/'+context.cap+(context.owner?' · currently holds sector':'')),node('p',null,context.note));
   command.prepend(block);
  }
  if(available.length){
   for(const [i,item] of available.entries()){
    if(i===1&&data.personalRecommendation)command.append(node('small','lwr-tag','OTHER AVAILABLE OPERATIONS'));
    const line=node('div',i===0?'lwr-primary':'lwr-alternative');
    line.append(node('strong',null,item.name),node('p',null,item.goal+(item.personalComplete?'':' Your personal objective is still open.')));
    const review=button('Review '+item.name,()=>void reviewSector(item.id));
    review.classList.add(i===0?'primary':'ghost');review.disabled=busy||inTactical;
    review.dataset.lwrSector=item.id;
    line.append(review);command.append(line);
   }
  }else command.append(node('p',null,data?.status==='confirmed'?'No sector operation is confirmed in this rotation. Review the situation without committing to an operation.':'No operation can be recommended until the current rotation is verified.'));
  grid.replaceChildren();
  for(const item of data?.sectors||[]){
   const card=node('button','lwr-sector');card.type='button';card.dataset.state=item.state;
   const owner=factionAppearance(item.owner);if(owner){card.dataset.owner=item.owner;card.style.setProperty('--sector-owner',owner.color);}
   card.setAttribute('aria-pressed',String(item.id===selected));
   card.addEventListener('click',()=>{selected=item.id;draw();grid.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});});
   if(item.id===selected)card.dataset.lwrSelected='true';
   card.append(node('strong',null,item.name),node('span',null,item.control),node('span',null,'Window influence: '+item.windowInfluence),
    node('span',null,item.personalComplete?'Your PvE: completed':'Your PvE: not yet completed'),
    node('span','lwr-availability',item.isInRotation?'In rotation':data.status==='confirmed'?'Not in rotation':'Availability unconfirmed'));
   grid.append(card);
  }
  const active=data?.sectors.find(s=>s.id===selected)||data?.sectors.find(s=>s.id===data?.directive?.id);
  sectorDetail.hidden=!active;sectorDetail.textContent=active?active.name+' · '+active.strategy+' '+(active.isInRotation?'Review its briefing above when ready.':'No confirmed operation here right now.'):'';
  if(focused)command.querySelector('[data-lwr-sector="'+focused+'"]:not(:disabled)')?.focus({preventScroll:true});
 }
 function refreshReceipt(){
  if(!alive()||inTactical||typeof readFoundation!=='function')return;
  if(receiptInflight)return receiptInflight;
  const ticket=++receiptEpoch;
  const current=()=>alive()&&!inTactical&&ticket===receiptEpoch;
  const clearIfDenied=r=>{if(frontReadDenied(r))footprint=null;};
  const pending=Promise.resolve().then(readFoundation).then(result=>{
   if(!current())return;
   if(result?.ok===true)footprint=projectFieldFootprint(result.data);
   else clearIfDenied(result);
  },err=>{if(current())clearIfDenied(err);}).finally(()=>{
   if(receiptInflight===pending){receiptInflight=null;draw();}
  });
  receiptInflight=pending;
  return pending;
 }
 function refresh(){
  if(!alive()||inTactical){draw();return;}
  if(inflight)return inflight;
  problem='';
  inflight=Promise.resolve().then(read).then(update,update).finally(()=>{inflight=null;draw();});
  return inflight;
 }
 function update(result){
  if(!alive())return;
  const next=parseFront(result);
  if(next){front=next;state='ready';}
  else if(frontReadDenied(result)||(result?.schema==='shattered-front.v1'&&result.available===false)){receiptEpoch++;receiptInflight=null;front=null;footprint=null;state='unavailable';}
  else if(front)front={...front,stale:true};
  else state='error';
 }
 function resume(){
  observer?.disconnect();observer=null;
  inTactical=false;
  onReturn();
  if(!alive())return draw();
  if(front)front={...front,stale:true};
  draw();
  void refreshReceipt();
  void refresh()?.then(()=>{
   if(alive()&&selected)command.querySelector('[data-lwr-sector="'+selected+'"]:not(:disabled)')?.focus({preventScroll:true});
  });
 }
 async function reviewSector(id){
  if(!alive()||busy||inTactical||host.navigator?.onLine===false)return;
  const sector=readyFrontSector(front,id);
  if(!sector)return draw();
  selected=id;busy=true;receiptEpoch++;receiptInflight=null;problem='Checking the current rotation and briefing…';draw();
  const accepted=await reviewFrontSector({read,id,expectedMission:sector.missionId,current:alive,open});
  busy=false;
  if(!alive())return draw();
  if(accepted){
   problem='';
   const tactical=document.getElementById('tacticalOpsRoot');
   if(tactical?.dataset.open==='1'){
    inTactical=true;
    observer=new host.MutationObserver(()=>{if(tactical.dataset.open!=='1')resume();});
    observer.observe(tactical,{attributes:true,attributeFilter:['data-open']});
   }else resume();
  }else{
   if(front)front={...front,stale:true};
   await refresh();void refreshReceipt();
   if(alive())problem='Briefing could not be verified. Check Tactical Ops for requirements or an accepted operation.';
  }
  draw();
 }
 function visibility(){if(!document.hidden)void refresh();}
 function offline(){if(front)front={...front,stale:true};draw();}
 const refreshAll=()=>{void refresh();void refreshReceipt();};
 const events=[['online',refreshAll],['offline',offline],['ah:profile-updated',refreshAll]];
 events.forEach(([event,fn])=>host.addEventListener(event,fn));
 document.addEventListener('visibilitychange',visibility);
 timer=host.setInterval(()=>{if(!document.hidden)void refresh();},45000);
 scopeTimer=host.setInterval(()=>{
  if(!alive())draw();
  else if(front&&!front.stale&&front.resolution<=Date.now()/1000){front={...front,stale:true};draw();void refresh();}
 },1000);
 draw();void refresh();void refreshReceipt();
 return {dispose(){
  dead=true;front=null;footprint=null;observer?.disconnect();
  host.clearInterval(timer);host.clearInterval(scopeTimer);host.clearInterval(lunarTimer);lunarUnsubscribe?.();events.forEach(([event,fn])=>host.removeEventListener(event,fn));
  document.removeEventListener('visibilitychange',visibility);
 }};
}
