// Read-only presentation shared by the map and any future authenticated HQ.
import {factionAppearance,territoryInfluence,territoryPlaces,territoryStatus} from './shattered-front.js?v=4';
const sectorOrder=Object.freeze(Object.keys(territoryPlaces));
const sectorRoles=Object.freeze({
 signal_recovery:'Communications · restore a usable relay signal.',
 defense_line:'Fortification · keep the relay position from being overrun.',
 recon_outpost:'Reconnaissance · intercept the enemy courier before it escapes.',
 supply_approach:'Logistics · survive the assault on the supply approach.'
});
export function projectWorldIntel(view, now=Date.now()/1000){
 const front=view?.shatteredFront;
 if(!front)return null;
 const resolution=Number.isSafeInteger(front.resolution)&&front.resolution>0&&front.resolution<=8.64e12?front.resolution:null;
 const stale=front.stale===true||!resolution||resolution<=now;
 const pending=front.syncPending===true;
 const control=factionAppearance(front.faction)?.name??null;
 const sectors=front.list.filter(s=>Object.hasOwn(territoryPlaces,s.id)).map(s=>({
   id:s.id,name:territoryPlaces[s.id].name,goal:territoryPlaces[s.id].description,strategy:sectorRoles[s.id],
   canInspect:true,isInRotation:!stale&&!pending&&s.active,personalComplete:s.personal===true,
   control:territoryStatus(s),windowInfluence:territoryInfluence(s),state:s.state,owner:s.owner,
   factionInfluence:Object.fromEntries(s.influence)
 }));
 // One shared editorial focus, independent of private completion or faction population.
 const priority={contested:0,active:1,neutral:2,controlled:3};
 // The BE61 board is a UTC-global Field Ops rotation. No private PvE or
 // population enters the selection. Tie-break by canonical sector ID order.
 const available=sectors.filter(s=>s.isInRotation);
 const focus=[...available].sort((a,b)=>priority[a.state]-priority[b.state]||sectorOrder.indexOf(a.id)-sectorOrder.indexOf(b.id))[0];
 const personal=available.find(s=>!s.personalComplete)??null;
 const reason=focus?({contested:'The sector is disputed.',active:'Influence is currently building.',neutral:'No faction holds this sector.',controlled:'A faction controls this sector.'}[focus.state]+' '+focus.strategy):null;
 return {
  directive:focus?{id:focus.id,name:focus.name,reason}:null,
  personalRecommendation:personal?{id:personal.id,name:personal.name}:null,
  status:stale?'last-confirmed':pending?'syncing':'confirmed',
  resolution,control,
  pressure:Number.isInteger(front.personalPvePressure)?front.personalPvePressure:null,
  sectors
 };
}

// Only use the canonical membership from authenticated HQ. Regional dominance
// is never a substitute for membership; a tally is not your personal vote.
export function factionDirectiveContext(intel,faction){
 const appearance=factionAppearance(faction);
 const sector=intel?.sectors.find(s=>s.id===intel.directive?.id);
 if(!appearance||!sector||intel.status!=='confirmed')return null;
 const tally=sector.factionInfluence[faction]??0;
 return {name:appearance.name,tally,cap:2,owner:sector.owner===faction,
 note:tally>=2?'Your faction has reached this sector’s displayed influence threshold. Control is resolved at the end of the window.':
 'A qualifying Standard Field Ops victory may add influence if your account’s window contribution is still unused. Resolution is not immediate.'};
}
