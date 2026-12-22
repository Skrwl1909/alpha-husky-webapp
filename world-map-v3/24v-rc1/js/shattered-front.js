// Server-projected theater; scope is the new region only.
import {parseLegacy} from "./faction-legacy.mjs?v=1";
const sectors = [
 ["signal_recovery","Signal Relay","Recover the relay signal under enemy pressure."],
 ["defense_line","Defense Line","Hold the relay position through enemy reinforcements."],
 ["recon_outpost","Recon Outpost","Intercept the enemy before it reaches its exit."],
 ["supply_approach","Supply Approach","Survive the rearguard assault and secure the approach."],
];
const missions = Object.freeze({
 signal_recovery:"field-relay-recovery", defense_line:"field-relay-hold",
 recon_outpost:"field-relay-intercept", supply_approach:"field-rearguard",
});
const factions = {inner_howl:["Inner Howl","#e9b962"],rogue_byte:["Rogue Byte","#ff8eb4"],
 echo_wardens:["Echo Wardens","#75d6ee"],pack_burners:["Pack Burners","#ff9e68"]};
const known = x => typeof x === "string" && Object.hasOwn(factions,x);
const sigil = key => new URL("../../../images/factions/"+key+"_40.webp", import.meta.url).href;
export const territoryPlaces=Object.freeze(Object.fromEntries(sectors.map(([id,name,description])=>[id,Object.freeze({name,description})])));
export const territoryPins=Object.freeze({signal_recovery:"RELAY",defense_line:"DEFENSE",recon_outpost:"RECON",supply_approach:"SUPPLY"});
export const factionAppearance=key=>known(key)?{name:factions[key][0],color:factions[key][1],sigil:sigil(key)}:null;
export const territoryStatus=s=>!s?"State unavailable":({neutral:"Neutral",active:"Influence building",controlled:"Controlled",contested:"Contested"}[s.state])+(s.owner?" · "+factions[s.owner][0]:"");
export const territoryInfluence=s=>s.influence.length?s.influence.map(([f,n])=>factions[f][0]+" "+n+"/2").join(" · "):"None";
export function parseFront(data) {
 if(data?.schema!=="shattered-front.v1" || data.available!==true || !Array.isArray(data.sectors) ||
   data.sectors.length!==4 || new Set(data.sectors.map(s=>s?.sector)).size!==4) return null;
 const list=sectors.map(([id,name,goal])=>{
  const s=data.sectors.find(x=>x?.sector===id);
  if(!s||!["neutral","active","controlled","contested"].includes(s.state) ||
     (s.owner!==null&&!known(s.owner))) return null;
  return {id,name,goal,owner:s.owner,state:s.state,active:s.fieldRotationAvailable===true && s.missionId===missions[id],
   missionId:s.missionId===missions[id]?missions[id]:null,
   personal:s.personalObjectiveComplete===true,influence:Object.entries(s.influence??{}).filter(([f,v])=>known(f)&&Number.isInteger(v)&&v>=1&&v<=2)};
 });
 if(list.some(x=>!x))return null;
 return {list,legacy:parseLegacy(data.legacy),faction:known(data.dominantFaction)?data.dominantFaction:null,
  syncPending:data.syncPending===true,resolution:Number.isSafeInteger(data.nextResolutionAt)?data.nextResolutionAt:null};
}

export function decorateFrontLabel(label, entry, view){
 for(const node of [label,entry]){
  if(!node)continue;
  node.classList.toggle("locked",!view);
  node.classList.toggle("shattered-open",!!view);
  node.style.setProperty("--shattered-tint",view?.faction?factions[view.faction][1]:"#80d2dc");
  node.querySelector(".shattered-sigil")?.remove();
  if(view?.faction){
   const img=node.ownerDocument.createElement("img");img.alt=factions[view.faction][0];img.className="shattered-sigil";
   img.src=sigil(view.faction);img.width=24;img.height=24;node.prepend(img);
  }
 }
 if(!label||!entry)return;
 label.querySelector(".world-label-code").textContent=view?"SHATTERED FRONT":"UNCHARTED";
 entry.querySelector(".entry-copy small").textContent=view?"Open faction theater":"Uncharted · no active locations";
 label.querySelector(".world-label-name").textContent=view?"Shattered Front":"Locked Horizons";
 entry.querySelector(".entry-copy b").textContent=view?"Shattered Front":"Locked Horizons";
 entry.setAttribute("aria-label",view?"Open Shattered Front from directory":"Open Locked Horizons from directory");
 if(view)label.setAttribute("aria-label",view.faction?"Shattered Front · "+factions[view.faction][0]:"Open Shattered Front");
}
