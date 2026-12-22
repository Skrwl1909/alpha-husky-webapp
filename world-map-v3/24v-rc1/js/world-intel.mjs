// Read-only presentation shared by the map and any future authenticated HQ.
import {factionAppearance,territoryInfluence,territoryPlaces,territoryStatus} from './shattered-front.js?v=4';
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
   control:territoryStatus(s),windowInfluence:territoryInfluence(s),state:s.state,owner:s.owner
 }));
 // One shared editorial focus, independent of private completion or faction population.
 const priority={contested:0,active:1,neutral:2,controlled:3};
 const focus=sectors.filter(s=>s.isInRotation).sort((a,b)=>priority[a.state]-priority[b.state])[0];
 return {
  directive:focus?{id:focus.id,name:focus.name,reason:focus.strategy}:null,
  status:stale?'last-confirmed':pending?'syncing':'confirmed',
  resolution,control,
  pressure:Number.isInteger(front.personalPvePressure)?front.personalPvePressure:null,
  sectors
 };
}
