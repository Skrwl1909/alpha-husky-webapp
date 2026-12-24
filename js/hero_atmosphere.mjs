// Presentation only. The World Map owns the UTC light curve and astronomical model.
import {moon,utcLight} from '../world-map-v3/24v-rc1/js/lunar.mjs?v=1';
import {lunarEventView} from '../world-map-v3/24v-rc1/js/lunar-intel.mjs?v=2';

function lightingPeriod(now){
  const darkness=utcLight(now),hour=new Date(now).getUTCHours();
  return darkness===0?'day':darkness===1?'night':hour<12?'dawn':'dusk';
}
export function atmosphereState(now,blood){
  if(!Number.isFinite(now)) return null;
  const darkness=utcLight(now),period=lightingPeriod(now);
  const event=lunarEventView(blood,now);
  // Only the existing authoritative, unexpired Full Blood Moon event can tint the room.
  const bloodActive=blood?.phase==='full_blood_moon'&&!!event?.at&&event.at>now&&blood.visualOnly!==true;
  const astro=moon(now);
  return {period,darkness,astro,bloodActive,bloodUntil:bloodActive?event.at:null};
}

// Scene-coordinate light masks: same camera and plate in every state. The moon is
// a stylized placement through the arch, NOT a calculated observer altitude/azimuth.
export function lightSvg(state){
  const {period,astro,bloodActive}=state;
  const palette={
    dawn:['#df9b83',.22,'#f0c4a1',.21,'#232e44',.12,.12],
    day:['#c6e2ed',.12,'#d9eff7',.13,'#a0bacb',.05,.03],
    dusk:['#7f688d',.27,'#d98d71',.22,'#161d39',.17,.21],
    night:['#111e40',.54,'#20375c',.25,'#071426',.33,.39],
  }[period];
  const [sky,skyOpacity,horizon,horizonOpacity,room,roomOpacity,lantern]=palette;
  const r=21, cx=469, cy=230, top=cy-r,bottom=cy+r;
  const waxing=astro.angle<180, rx=Math.abs(1-2*astro.fraction)*r;
  const outer=waxing?1:0,inner=astro.fraction>.5?outer:1-outer;
  const lit=astro.fraction<.012?'':`<path d="M${cx} ${top} A${r} ${r} 0 0 ${outer} ${cx} ${bottom} A${rx.toFixed(3)} ${r} 0 0 ${inner} ${cx} ${top} Z" fill="url(#moonSurface)" opacity="${period==='night'?.83:.57}"/>`;
  const showMoon=(period==='night'||period==='dusk'||period==='dawn')&&astro.fraction>.012;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1279">
  <defs>
    <filter id="soft"><feGaussianBlur stdDeviation="17"/></filter>
    <mask id="exterior"><path fill="white" filter="url(#soft)" d="M127 856 L128 565 Q121 378 146 279 Q170 195 228 153 L280 124 Q357 99 446 111 Q532 129 608 214 L651 428 L637 770 L597 857 Z"/></mask>
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky}" stop-opacity="${skyOpacity}"/><stop offset=".4" stop-color="${horizon}" stop-opacity="${horizonOpacity}"/><stop offset="1" stop-color="${sky}" stop-opacity="${skyOpacity*.55}"/></linearGradient>
    <radialGradient id="lamp"><stop stop-color="#ffc278" stop-opacity="${lantern}"/><stop offset="1" stop-color="#ff9d46" stop-opacity="0"/></radialGradient>
    <radialGradient id="moonSurface" cx=".33" cy=".3" r=".73"><stop stop-color="#e3edf1"/><stop offset=".6" stop-color="#aabdc9"/><stop offset="1" stop-color="#849aaa"/></radialGradient>
    <radialGradient id="moonHaze"><stop stop-color="#cce9fc" stop-opacity=".17"/><stop offset="1" stop-color="#bcdcf8" stop-opacity="0"/></radialGradient>
    <radialGradient id="blood"><stop stop-color="#a43e42" stop-opacity=".30"/><stop offset="1" stop-color="#a43e42" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="720" height="1279" fill="${room}" opacity="${roomOpacity}"/>
  <g mask="url(#exterior)">
    <rect x="100" y="90" width="570" height="780" fill="url(#sky)"/>
    ${showMoon?`<circle cx="${cx}" cy="${cy}" r="63" fill="url(#moonHaze)"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#243b55" opacity=".35"/>${lit}`:''}
    ${bloodActive?'<ellipse cx="540" cy="250" rx="310" ry="310" fill="url(#blood)"/>':''}
  </g>
  <ellipse cx="674" cy="526" rx="145" ry="210" fill="url(#lamp)"/>
  <ellipse cx="555" cy="1035" rx="195" ry="112" fill="url(#lamp)" opacity=".40"/>
  ${bloodActive?'<ellipse cx="612" cy="740" rx="230" ry="380" fill="url(#blood)" opacity=".6"/>':''}
</svg>`;
}

function mount(){
  const root=document.querySelector('#hubBack'),stage=root?.querySelector('.lh-first-view');
  if(!root||!stage)return;
  let timer=0,last='';
  const clear=()=>{clearTimeout(timer);timer=0;};
  const update=()=>{
    clear();
    if(document.hidden||root.dataset.homeView!=='hero'||root.inert||root.style.display==='none'||!document.body.classList.contains('ah-home-active'))return;
    const now=Date.now(),state=atmosphereState(now,window.LunarWorld?.getLiveState?.());
    if(!state)return;
    const signature=[state.period,Math.floor(now/900000),state.bloodActive].join('/');
    if(signature!==last){
      last=signature;stage.dataset.atmosphere=state.period;stage.dataset.bloodAtmosphere=String(state.bloodActive);
      stage.style.setProperty('--lh-light',`url("data:image/svg+xml,${encodeURIComponent(lightSvg(state))}")`);
    }
    // Schedule the next visible lunar frame, lighting boundary or verified event expiry.
    let next=Math.floor(now/60000)*60000+60000;
    while(next<now+86400000 && lightingPeriod(next)===state.period)next+=60000;
    // Match the map's existing 15-minute astronomical disc refresh. During
    // daylight the disc is hidden; the existing lighting boundary will wake us.
    if(state.period!=='day')next=Math.min(next,(Math.floor(now/900000)+1)*900000);
    if(state.bloodUntil)next=Math.min(next,state.bloodUntil);
    timer=setTimeout(update,Math.max(20,next-now+20));
  };
  const observer=new MutationObserver(update);
  observer.observe(root,{attributes:true,attributeFilter:['data-home-view','inert','style']});
  observer.observe(document.body,{attributes:true,attributeFilter:['class']});
  for(const e of ['pageshow','online','ah:hero-return','ah:lunar-state-changed'])window.addEventListener(e,update);
  document.addEventListener('visibilitychange',update);
  window.addEventListener('pagehide',clear);
  update();
}
if(typeof document!=='undefined')mount();
