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
 let current=null,trigger=null,working=false,handoff=null;
 const make=(tag,copy="",cls)=>{const el=doc.createElement(tag);el.textContent=copy;if(cls)el.className=cls;return el;};
 const copy=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
 const top=make("header"),h=make("h2","Shattered Front"),back=make("button","Back to World Map");
 function close(){if(!dlg.open)return false;const from=trigger;trigger=null;dlg.close();if(from?.isConnected)from.focus({preventScroll:true});return true;}
 dlg.addEventListener("cancel",e=>{e.preventDefault();close()});
 back.type="button";back.onclick=close;top.append(h,back);
 const control=make("p"),resolution=make("p"),pressure=make("p","","front-pressure"),sync=make("p","","front-sync");
 const svg=doc.createElementNS("http://www.w3.org/2000/svg","svg");
 svg.setAttribute("viewBox","0 0 326 230");svg.setAttribute("aria-hidden","true");
 function graphic(tag,attrs,content=""){const n=doc.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);n.textContent=content;svg.append(n);return n;}
 const list=make("ol");
 const rows=sectors.map(([id,name,goal,shape],i)=>{
  const terrain=graphic("polygon",{points:shape,"fill-opacity":".24","stroke-width":"2"});
  graphic("text",{x:[88,213,127,261][i],y:[94,75,181,159][i],fill:"#fff","font-size":"15","text-anchor":"middle"},String(i+1));
  const row=make("li"),title=make("h3"),icon=make("img"),state=make("p"),influence=make("p"),personal=make("p");
  icon.alt="";icon.width=24;icon.height=24;icon.hidden=true;title.append(icon,doc.createTextNode(name));
  const actions=make("div","","front-action-slot"),action=make("button","Review War Table"),note=make("p"),error=make("p","","front-action-error");
  action.type="button";action.setAttribute("aria-label","Review War Table for "+name);
  error.setAttribute("role","status");error.hidden=true;
  action.onclick=async()=>{
   if(working||current?.stale||!current?.list[i].active)return;
   handoff=capture(row);working=true;error.hidden=true;paint();
   try{if(await review?.()!==true){copy(error,"War Table couldn't open. Try again.");error.hidden=false;}}
   catch{copy(error,"War Table couldn't open. Try again.");error.hidden=false;}
   finally{working=false;handoff=null;paint();}
  };
  actions.append(action,note,error);row.append(title,make("p",goal),state,influence,personal,actions);list.append(row);
  return {id,row,terrain,icon,state,influence,personal,action,note};
 });
 dlg.append(top,make("p","Locked Horizons · Tactical field operations"),control,resolution,pressure,sync,svg,list);
 function paint(){
  if(!current)return;
  copy(control,current.faction?"Regional control: "+factions[current.faction][0]:"No confirmed regional control");
  const date=new Date(current.resolution*1000);
  copy(resolution,current.resolution&&Number.isFinite(date.getTime())?
    "Next resolution: "+date.toISOString().slice(0,16).replace("T"," ")+" UTC":"Next resolution: unconfirmed");
  copy(pressure,"Your Field Ops PvE pressure: "+(Number.isInteger(current.personalPvePressure)?
    current.personalPvePressure+"/3 · independent of faction control":"not confirmed"));
  copy(sync,current.stale?"Last confirmed view · waiting for connection.":current.syncPending?"A confirmed operation is still syncing.":"");
  current.list.forEach((s,i)=>{
   const {terrain,icon,state,influence,personal,action,note}=rows[i];
   const tint=s.owner?factions[s.owner][1]:"#6ba8b2";
   terrain.setAttribute("fill",tint);terrain.setAttribute("fill-opacity",s.active?".5":".24");
   terrain.setAttribute("stroke",s.state==="contested"?"#edf6ff":tint);
   terrain.setAttribute("stroke-dasharray",s.state==="contested"?"5 3":"none");
   const src=s.owner?sigil(s.owner):null;
   if(src&&icon.getAttribute("src")!==src)icon.src=src;
   icon.hidden=!src;
   copy(state,s.state[0].toUpperCase()+s.state.slice(1)+(s.owner?" · "+factions[s.owner][0]:""));
   copy(influence,s.influence.length?"Faction influence: "+s.influence.map(([f,n])=>factions[f][0]+" "+n+"/2").join(" · "):"No faction influence in this window");
   copy(personal,s.personal?"Your PvE objective: completed":"Your PvE objective: not yet completed");
   action.hidden=!s.active;action.disabled=working||current.stale;
   note.hidden=s.active;copy(note,"Not in the current Field Ops rotation");
  });
 }
 function capture(entry){
  const item=rows.find(x=>x.row===entry);
  return {scroll:dlg.scrollTop,sector:item?.id,offset:item?entry.getBoundingClientRect().top-dlg.getBoundingClientRect().top:null};
 }
 return {close,snapshot(){return dlg.open?(handoff||capture(null)):null;},
 update(view){if(JSON.stringify(view)===JSON.stringify(current))return;current=view;if(!view){close();return}if(dlg.open)paint();},
 open(from,saved=null){if(!current||dlg.open)return false;trigger=from;paint();dlg.showModal();
  back.focus({preventScroll:true});
  const anchor=rows.find(x=>x.id===saved?.sector)?.row;
  dlg.scrollTop=anchor&&Number.isFinite(saved.offset)
   ?anchor.getBoundingClientRect().top-dlg.getBoundingClientRect().top+dlg.scrollTop-saved.offset
   :Number.isFinite(saved?.scroll)?Math.max(0,saved.scroll):0;
  return true;}};
}
