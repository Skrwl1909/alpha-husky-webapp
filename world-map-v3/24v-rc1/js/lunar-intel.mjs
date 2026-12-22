import {moon,nextFull} from './lunar.mjs?v=1';
// Presentation only. Never derive event eligibility from astronomical moon phase.
const phases=Object.freeze({dormant:'Dormant',rising:'Rising',convergence:'Convergence',
 full_blood_moon:'Full Blood Moon',fading:'Fading'});
export function lunarEventView(state,now=Date.now()){
 if(!state||state.visualOnly===true||!Object.hasOwn(phases,state.phase))return null;
 const at=boundedTime(state.nextTransitionAt);
 if(at!==null&&at<=now)return null;
 const label=phases[state.phase],next=Object.hasOwn(phases,state.nextPhase)?phases[state.nextPhase]:null;
 return {label,next,at};
}

function boundedTime(seconds){
 return Number.isSafeInteger(seconds)&&seconds>0&&seconds<=8.64e12?seconds*1000:null;
}
export function lunarFactionWindowView(front,now=Date.now()){
 const at=boundedTime(front?.resolution);
 if(at===null)return {state:'unconfirmed',at:null};
 return {state:front.stale||front.syncPending||at<=now?'last-confirmed':'confirmed',at};
}
export function lunarAirView(fraction,light){
 const darkness=Math.round(Math.min(1,Math.max(0,light))*40)/40;
 const moonlight=Math.min(1,Math.max(0,fraction));
 return {darkness,shine:moonlight*darkness,shade:(1-moonlight)*darkness,twilight:4*darkness*(1-darkness)};
}

// One shared astronomical calculation and two independent server projections.
export function lunarThreeClockView({bloodMoon,front}={},now=Date.now()){
 const astro=moon(now);
 return {astronomy:{name:astro.name,illumination:Math.round(astro.fraction*1000)/10,nextFullAt:nextFull(now)},
  bloodMoon:lunarEventView(bloodMoon,now),conflict:lunarFactionWindowView(front,now)};
}
