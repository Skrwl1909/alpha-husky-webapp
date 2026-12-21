import {lunarAirView,lunarEventView,lunarFactionWindowView} from './lunar-intel.mjs?v=2';
import {moon,nextFull} from './lunar.mjs?v=1';

// North up. Project the light vector onto a sphere, with weak earthshine.
// Seeded maria and crater rims stay fixed when the terminator moves.
function disc(state){
 const canvas=document.createElement('canvas'),n=160;
 canvas.width=canvas.height=n;
 const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(n,n);
 const lz=2*state.fraction-1,lx=Math.sqrt(1-lz*lz)*(state.angle<180?1:-1);
 const seas=[[-.46,-.21,.38],[-.16,-.43,.29],[.29,-.32,.18],[.49,-.09,.19],
  [.74,-.31,.095],[.62,.13,.12],[-.35,.13,.18],[.13,.08,.12]];
 let seed=9573;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=(i+.5)/80-1,y=(j+.5)/80-1,z=Math.sqrt(1-x*x-y*y);
  if(!z)continue;
  const noise=rand()-.5,rough=.06*Math.sin(27*x+5*Math.cos(17*y))+.11*noise;
  const mare=seas.some(([u,v,r])=>(x-u)**2+(y-v)**2<r*r*(1+rough*4));
  const sun=Math.max(0,lx*x+lz*z),a=4*(j*n+i);
  const light=Math.pow(sun,.26)*(mare?181:242)*(1+rough*.6+noise*.14);
  pixels.data.set([16+light,30+light,46+light*.96,Math.min(255,z*2000)],a);
 }
 ctx.putImageData(pixels,0,0);
 ctx.globalCompositeOperation='source-atop';
 for(let k=0;k<380;k++){
  const x=rand()*n,y=rand()*n,r=.35+rand()**6*4;
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
  ctx.fillStyle='#14284120';ctx.fill();
  ctx.strokeStyle='#ecfbff24';ctx.stroke();
 }
 return canvas;
}

export function installSky({setMode,embedded}){
 const $=id=>document.getElementById(id);
 const layers=['world-labels','pins'].map(id=>{
  const layer=document.createElement('div');
  layer.className='moon-air';layer.ariaHidden='true';
  layer.innerHTML='<div class="moon-vault"><div class="moon-stars"></div><div class="moon-orb"></div><div class="moon-wisp"></div></div>';
  if(id==='pins')$(id).before(layer);else $('world-plate').after(layer);
  return layer;
 });
 const button=document.createElement('button');
 button.id='moon-read';button.setAttribute('aria-haspopup','dialog');
 $('overview').append(button);
 const panel=document.createElement('dialog');
 panel.id='lunar-intel';panel.setAttribute('aria-labelledby','moon-name');
 panel.innerHTML=`<form method="dialog"><button aria-label="Close sky">×</button></form>
 <small>FRONTIER  /  LUNAR INTEL</small>
 <div class="moon-info"><span></span><div><h2 id="moon-name"></h2><div id="moon-percent"></div></div></div>
 <small>NEXT ASTRONOMICAL FULL MOON</small><strong id="moon-count"></strong><div id="moon-utc"></div>
 <section class="moon-game-cycle" aria-label="In-game Blood Moon">
  <small>IN-GAME BLOOD MOON</small><strong id="moon-game-state"></strong>
  <p id="moon-game-next"></p>
 </section>
 <section class="moon-faction-cycle" aria-label="Shattered Front resolution">
  <small>SHATTERED FRONT WINDOW</small><strong id="moon-faction-state"></strong>
  <p id="moon-faction-time"></p>
 </section>
 <p class="moon-clock-note">These clocks are independent. Changing the lighting only changes the view.</p>
 <fieldset><legend>World lighting</legend><div></div></fieldset>
 <p id="moon-help"></p>`;
 document.body.append(panel);
 const modes={utc:['UTC','UTC lighting from device clock · Dawn 05–07 UTC · Dusk 17–19 UTC'],
  day:['Day','Fixed daylight · The Moon stays on Earth time.'],night:['Night','Fixed night · The Moon stays on Earth time.'],
  auto:['Auto','Cinematic cycle · 140 seconds. The Moon stays on Earth time.']};
 for(const [mode,[name]] of Object.entries(modes)){
  const b=document.createElement('button');b.textContent=name;b.dataset.mode=mode;
  b.onclick=()=>{setMode(mode);panel.close()};
  panel.querySelector('fieldset div').append(b);
 }
 let mode,stamp,full,state,prior;
 const utc=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'UTC'});
 function refresh(now,current){
  const minute=Math.floor(now/60000);
  if(stamp===minute&&mode===current&&now<full&&prior<=now)return;
  stamp=minute;mode=current;
  if(!full||now>=full||full-now>31*86400000||now<prior)full=nextFull(now);
  prior=now;
  if(!state||Math.floor(now/900000)!==state.bucket){
   state={...moon(now),bucket:Math.floor(now/900000)};
   const orb=disc(state);
   for(const slot of document.querySelectorAll('.moon-orb,.moon-info span,#moon-read')){
    const copy=orb.cloneNode();copy.getContext('2d').drawImage(orb,0,0);slot.replaceChildren(copy);
   }
  }
  const percent=(moon(now).fraction*100).toFixed(1)+'%';
  const caption=document.createElement('span');
  const details=document.createElement('small');
  details.textContent=percent+' · '+modes[mode][0];
  caption.append(state.name,details);
  button.replaceChildren(button.firstChild,caption);
  button.setAttribute('aria-label',state.name+', '+percent+' illuminated. World lighting '+modes[mode][0]);
  $('moon-name').textContent=state.name;
  $('moon-percent').textContent=percent+' illuminated';
  const minutes=Math.ceil((full-now)/60000);
  $('moon-count').textContent=Math.floor(minutes/1440)+'d '+Math.floor(minutes/60)%24+'h '+minutes%60+'m';
  $('moon-utc').textContent='≈ '+utc.format(new Date(Math.round(full/60000)*60000))+' UTC';
  $('moon-help').textContent=modes[mode][1];
  if(panel.open){paintGameCycle();paintFactionWindow(now);}
  for(const b of panel.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
 }
 // Reuse the game's last server snapshot; do not issue requests or use QA previews.
 const lunar=embedded?parent.LunarWorld:null;
 let off=null,frontier=null;
 function paintGameCycle(){
  const event=lunarEventView(lunar?.getLiveState?.());
  $('moon-game-state').textContent=event?.label||'Not confirmed';
  $('moon-game-next').textContent=event?.at&&event?.next
   ?event.next+' · '+utc.format(new Date(event.at))+' UTC'
   :'No upcoming Blood Moon transition confirmed.';
 }
 function paintFactionWindow(now){
  const {state,at}=lunarFactionWindowView(frontier,now);
  $('moon-faction-state').textContent=state==='confirmed'?'Next resolution':state==='last-confirmed'?'Last confirmed resolution':'Not confirmed';
  $('moon-faction-time').textContent=at===null?'No Shattered Front resolution received.':utc.format(new Date(at))+' UTC';
 }
 button.onclick=()=>{const now=Date.now();refresh(now,mode);paintGameCycle();paintFactionWindow(now);panel.showModal();
  off=lunar?.subscribe?.(paintGameCycle,{emitCurrent:false})||null;
 };
 panel.addEventListener('close',()=>{off?.();off=null;});
 window.addEventListener('pagehide',()=>off?.(),{once:true});
 panel.onkeydown=e=>e.stopPropagation();
 const lite=embedded&&[parent.document.documentElement,parent.document.body].some(e=>e?.classList.contains('ah-perf-lite'));
 let key;
 function update(mode,light,now){
  refresh(now,mode);
  const air=lunarAirView(state.fraction,light);
  const next=air.darkness+'/'+state.bucket;
  if(key===next)return;
  key=next;
  for(const layer of layers){
   layer.classList.toggle('still',!!lite);
   layer.style.setProperty('--dark',air.darkness);
   layer.style.setProperty('--shine',air.shine);
   layer.style.setProperty('--shade',air.shade);
   layer.style.setProperty('--twilight',air.twilight);
  }
 }
 return {update,updateFrontier(view){frontier=view;if(panel.open)paintFactionWindow(Date.now());},close(){if(!panel.open)return false;panel.close();return true}};
}
