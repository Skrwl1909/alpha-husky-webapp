// Presentation only. Never derive event eligibility from astronomical moon phase.
const phases=Object.freeze({dormant:'Dormant',rising:'Rising',convergence:'Convergence',
 full_blood_moon:'Full Blood Moon',fading:'Fading'});
export function lunarEventView(state,now=Date.now()){
 if(!state||state.visualOnly===true||!Object.hasOwn(phases,state.phase))return null;
 const at=Number.isSafeInteger(state.nextTransitionAt)?state.nextTransitionAt*1000:null;
 if(at!==null&&at<=now)return null;
 const label=phases[state.phase],next=Object.hasOwn(phases,state.nextPhase)?phases[state.nextPhase]:null;
 return {label,next,at};
}
