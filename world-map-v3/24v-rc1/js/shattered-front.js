// Server-projected theater; scope is the new region only.
const sectors = [
 ["signal_recovery","Signal Relay","Recover the relay signal under enemy pressure.","10,10 154,10 190,56 141,108 37,112 10,75"],
 ["defense_line","Defense Line","Hold the relay position through enemy reinforcements.","154,10 315,10 315,108 245,134 141,108 190,56"],
 ["recon_outpost","Recon Outpost","Intercept the enemy before it reaches its exit.","10,75 37,112 141,108 245,134 182,179 155,220 10,220"],
 ["supply_approach","Supply Approach","Survive the rearguard assault and secure the approach.","245,134 315,108 315,220 155,220 182,179"],
];
const factions = {inner_howl:["Inner Howl","#e9b962"],rogue_byte:["Rogue Byte","#ff8eb4"],
 echo_wardens:["Echo Wardens","#75d6ee"],pack_burners:["Pack Burners","#ff9e68"]};
const known = x => typeof x === "string" && Object.hasOwn(factions,x);
const sigil = key => new URL("../../../images/factions/"+key+"_40.webp", import.meta.url).href;
export function parseFront(data) {
 if(data?.schema!=="shattered-front.v1" || data.available!==true || !Array.isArray(data.sectors) ||
   data.sectors.length!==4 || new Set(data.sectors.map(s=>s?.sector)).size!==4) return null;
 const list=sectors.map(([id,name,goal,shape])=>{
  const s=data.sectors.find(x=>x?.sector===id);
  if(!s||!["neutral","active","controlled","contested"].includes(s.state) ||
     (s.owner!==null&&!known(s.owner))) return null;
  return {id,name,goal,shape,owner:s.owner,state:s.state,active:s.fieldRotationAvailable===true,
   personal:s.personalObjectiveComplete===true,influence:Object.entries(s.influence??{}).filter(([f,v])=>known(f)&&Number.isInteger(v)&&v>=1&&v<=2)};
 });
 if(list.some(x=>!x))return null;
 return {list,faction:known(data.dominantFaction)?data.dominantFaction:null,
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
 if(view)label.setAttribute("aria-label",view.faction?"Shattered Front · "+factions[view.faction][0]:"Open Shattered Front");
}

const landmarks = [[149,50,"Relay"],[265,76,"Defense"],[74,160,"Recon"],[245,184,"Supply"]];
const terrain = new URL("../assets/locked-horizons-continuous-v1/view-010.webp",import.meta.url).href;
const stateLabel = {neutral:"Neutral",active:"Active",controlled:"Controlled",contested:"Contested"};
const sectorStatus = s => stateLabel[s.state]+(s.owner?" · "+factions[s.owner][0]:"");

export function createFrontDialog(doc, review){
 const dlg=doc.createElement("dialog");
 dlg.className="shattered-dialog";dlg.setAttribute("aria-label","Shattered Front");doc.body.append(dlg);
 let current=null,trigger=null,working=false,selected=null;
 const make=(tag,copy,cls)=>{const el=doc.createElement(tag);el.textContent=copy??"";if(cls)el.className=cls;return el;};
 function close(){if(!dlg.open)return false;dlg.close();if(trigger?.isConnected)trigger.focus();trigger=null;return true;}
 dlg.addEventListener("cancel",e=>{e.preventDefault();close()});
 function draw(){
  dlg.replaceChildren();
  const top=make("header","");const h=make("h2","Shattered Front");const back=make("button","Back to World Map");
  back.type="button";back.onclick=close;top.append(h,back);dlg.append(top);
  dlg.append(make("p","Locked Horizons · Tactical field operations"));
  if(current.faction)dlg.append(make("p","Regional control: "+factions[current.faction][0]));
  else dlg.append(make("p","No confirmed regional control"));
  if(current.resolution){
   const date=new Date(current.resolution*1000);
   if(Number.isFinite(date.getTime()))dlg.append(make("p","Next resolution: "+date.toISOString().slice(0,16).replace("T"," ")+" UTC"));
  }
  if(Number.isInteger(current.personalPvePressure)){
   dlg.append(make("p","Your Field Ops PvE pressure: "+current.personalPvePressure+"/3 · independent of faction control"));
  }
  if(current.syncPending)dlg.append(make("p","A confirmed operation may still be syncing. Reopen the map to refresh."));
  const board=make("div","","shattered-terrain");
  board.style.backgroundImage="url("+terrain+")";
  const svg=doc.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","0 0 326 230");svg.setAttribute("aria-hidden","true");
  board.append(svg);
  const details=make("section","","shattered-sector-details");
  details.setAttribute("aria-label","Selected sector");
  details.id="shattered-selected-sector";
  const picker=current.list.map((s,i)=>{
   const tint=s.owner?factions[s.owner][1]:"#a0bac8";
   const edge=doc.createElementNS(svg.namespaceURI,"polygon");
   edge.setAttribute("points",s.shape);
   edge.style.setProperty("--sector-ink",tint);
   edge.dataset.state=s.state;
   svg.append(edge);
   const [x,y,short]=landmarks[i];
   const pin=make("button",short,"shattered-location");
   pin.type="button";pin.style.left=(x/326*100)+"%";pin.style.top=(y/230*100)+"%";
   pin.style.setProperty("--sector-ink",tint);
   pin.setAttribute("aria-label",s.name+" · "+sectorStatus(s));
   pin.setAttribute("aria-controls",details.id);
   if(s.owner){const im=make("img","");im.src=sigil(s.owner);im.alt="";im.width=20;im.height=20;pin.prepend(im);}
   else pin.prepend(make("span",s.state==="contested"?"◇":"·","shattered-location-mark"));
   pin.onclick=()=>select(s.id);
   board.append(pin);
   return {s,edge,pin};
  });
  function select(id){
   const s=current.list.find(item=>item.id===id);
   if(!s)return;
   selected=id;
   picker.forEach(({s,edge,pin})=>{
    edge.classList.toggle("selected",s.id===id);
    pin.setAttribute("aria-pressed",String(s.id===id));
   });
   const title=make("h3",s.name);
   const status=make("p",sectorStatus(s),"shattered-sector-status");
   details.replaceChildren(title,status,make("p",s.goal));
   details.append(make("p",s.influence.length?"Faction influence: "+s.influence.map(([f,n])=>factions[f][0]+" "+n+"/2").join(" · "):"No faction influence in this window"));
   details.append(make("p",s.personal?"Your PvE objective: completed":"Your PvE objective: not yet completed"));
   if(s.active){
    const action=make("button","Review War Table");action.type="button";action.setAttribute("aria-label","Review War Table for "+s.name);
    action.onclick=async()=>{if(working)return;working=true;action.disabled=true;
     try{if(await review?.()!==true&&action.isConnected){action.after(make("p","War Table couldn't open. Try again."));}}
     finally{working=false;action.disabled=false;}};
    details.append(action);
   }else details.append(make("p","Not in the current Field Ops rotation"));
  }
  dlg.append(board,make("p","Solid: control · Dashed: contested · Dim: neutral","shattered-map-legend"),details);
  select(current.list.some(x=>x.id===selected)?selected:(current.list.find(x=>x.active)||current.list[0]).id);
 }
 return {close,update(view){if(JSON.stringify(view)===JSON.stringify(current))return;current=view;if(!view){close();return}if(dlg.open){draw();dlg.querySelector("button").focus()}},
 open(from){if(!current)return false;trigger=from;selected=null;draw();dlg.showModal();dlg.querySelector("button").focus();return true;}};
}
