// Server-projected theater; scope is the new region only.
const sectors = [
 ["signal_recovery","Signal Relay","Recover the relay signal under enemy pressure.","12,68 114,22 173,42 150,119 79,158 23,134"],
 ["defense_line","Defense Line","Hold the relay position through enemy reinforcements.","114,22 250,20 287,76 225,136 150,119 173,42"],
 ["recon_outpost","Recon Outpost","Intercept the enemy before it reaches its exit.","23,134 79,158 150,119 225,136 194,207 51,218"],
 ["supply_approach","Supply Approach","Survive the rearguard assault and secure the approach.","225,136 287,76 314,112 302,198 194,207"],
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

export function createFrontDialog(doc, review){
 const dlg=doc.createElement("dialog");
 dlg.className="shattered-dialog";dlg.setAttribute("aria-label","Shattered Front");doc.body.append(dlg);
 let current=null,trigger=null,working=false;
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
  const svg=doc.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","0 0 326 230");svg.setAttribute("aria-hidden","true");
  function graphic(tag,attrs,content=""){const x=doc.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);x.textContent=content;svg.append(x);}
  const list=make("ol");
  current.list.forEach((s,i)=>{
   const tint=s.owner?factions[s.owner][1]:"#6ba8b2";
   graphic("polygon",{points:s.shape,fill:tint,"fill-opacity":s.active?".5":".24",stroke:s.state==="contested"?"#edf6ff":tint,"stroke-width":"2","stroke-dasharray":s.state==="contested"?"5 3":"none"});
   graphic("text",{x:[88,213,127,261][i],y:[94,75,181,159][i],fill:"#fff","font-size":"15","text-anchor":"middle"},String(i+1));
   const row=make("li"),title=make("h3",s.name);
   if(s.owner){const im=make("img","");im.src=sigil(s.owner);im.alt="";im.width=24;im.height=24;title.prepend(im);}
   row.append(title,make("p",s.goal),make("p",s.state[0].toUpperCase()+s.state.slice(1)+(s.owner?" · "+factions[s.owner][0]:"")));
   row.append(make("p",s.influence.length?"Faction influence: "+s.influence.map(([f,n])=>factions[f][0]+" "+n+"/2").join(" · "):"No faction influence in this window"));
   row.append(make("p",s.personal?"Your PvE objective: completed":"Your PvE objective: not yet completed"));
   if(s.active){
    const action=make("button","Review War Table");action.type="button";action.setAttribute("aria-label","Review War Table for "+s.name);
    action.onclick=async()=>{if(working)return;working=true;action.disabled=true;
     try{if(await review?.()!==true){action.after(make("p","War Table couldn't open. Try again."));}}
     finally{working=false;action.disabled=false;}};
    row.append(action);
   }else row.append(make("p","Not in the current Field Ops rotation"));
   list.append(row);
  });
  dlg.append(svg,list);
 }
 return {close,update(view){if(JSON.stringify(view)===JSON.stringify(current))return;current=view;if(!view){close();return}if(dlg.open){draw();dlg.querySelector("button").focus()}},
 open(from){if(!current)return false;trigger=from;draw();dlg.showModal();dlg.querySelector("button").focus();return true;}};
}
