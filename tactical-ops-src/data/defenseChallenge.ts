import {RT_MAP_LARGE, validateRTMap, type RTMap, type RTKind, type RTDefenseView} from "../combat/realtimeDefense";
import type {Cell} from "../combat/types";
import {course7Map} from "./course7Map";
type Waypoint=[number,number];
type Wave=[string,RTKind,number][];
const cell=([c,r]:Waypoint):Cell=>({c,r});
function route(waypoints:Waypoint[]):Cell[]{
 const out=[cell(waypoints[0])];
 for(const [c,r] of waypoints.slice(1)){
  let q=out[out.length-1];
  if(q.c!==c&&q.r!==r)throw Error("diagonal waypoint");
  while(q.c!==c||q.r!==r){q={c:q.c+Math.sign(c-q.c),r:q.r+Math.sign(r-q.r)};out.push(q);}
 }
 return out;
}
function map(id:string,relay:Waypoint,paths:Record<string,Waypoint[]>,waves:Wave[]):RTMap{
 const lanes=Object.fromEntries(Object.entries(paths).map(([k,v])=>[k,route(v)]));
 const blocked=new Set([...Object.values(lanes).flat(),cell(relay)].map(p=>p.c+","+p.r));
 const placementCells=Array.from({length:154},(_,i)=>({c:i%14,r:(i/14)|0})).filter(p=>!blocked.has(p.c+","+p.r));
 const arrivals=waves.flatMap((w,i)=>w.map(([lane,kind,delay],j)=>({id:id+"-"+i+"-"+j,lane,kind,wave:i+1,atMs:i*(id.startsWith("bastion-")?8500:id.startsWith("siege-")?8400:id.startsWith("stronghold-")?8300:id.startsWith("frontier-")?7600:5600)+delay})));
 const m:RTMap={id,cols:14,rows:11,relay:cell(relay),integrity:id==="crossfire"||id==="last-gate"||id.startsWith("frontier-")||id.startsWith("stronghold-")||id.startsWith("siege-")||id.startsWith("bastion-")?4:3,paths:lanes,placementCells,arrivals,artKey:"field-relay-recovery"};
 validateRTMap(m);return m;
}
const M2=map("switchback",[1,5],{
 north:[[13,0],[9,0],[9,4],[5,4],[5,2],[1,2],[1,4]],
 center:[[13,5],[11,5],[11,7],[7,7],[7,5],[2,5]],
 south:[[13,10],[9,10],[9,8],[3,8],[3,6],[1,6]]
},[
 [["north","runner",0],["center","runner",600]],
 [["south","skirmisher",0],["south","runner",700]],
 [["center","disruptor",0],["north","runner",500]],
 [["north","bulwark",0],["south","runner",500],["center","runner",1000]]
]);
const M3=map("split-front",[12,5],{
 north:[[0,0],[4,0],[4,3],[8,3],[8,1],[12,1],[12,4]],
 center:[[0,5],[3,5],[3,7],[7,7],[7,5],[11,5]],
 south:[[0,10],[5,10],[5,8],[10,8],[10,6],[12,6]]
},[
 [["center","runner",0],["center","runner",500]],
 [["north","bulwark",0],["south","runner",400]],
 [["south","disruptor",0],["north","skirmisher",400],["center","runner",800]],
 [["center","bulwark",0],["south","runner",500],["north","runner",1000]]
]);
const M4=map("crossfire",[7,5],{
 north:[[0,0],[4,0],[4,2],[6,2],[6,4],[7,4]],
 center:[[13,2],[10,2],[10,4],[12,4],[12,5],[8,5]],
 south:[[0,10],[3,10],[3,8],[5,8],[5,6],[7,6]]
},[
 [["north","runner",0],["south","runner",400]],
 [["center","skirmisher",0],["north","runner",1100]],
 [["south","bulwark",0],["center","disruptor",600]],
 [["north","disruptor",0],["south","runner",1700]],
 [["center","bulwark",0],["north","runner",1400],["south","skirmisher",2600]]
]);
const M5=map("last-gate",[1,5],{
 north:[[13,0],[11,0],[11,3],[8,3],[8,0],[3,0],[3,4],[1,4]],
 center:[[13,5],[10,5],[10,8],[6,8],[6,5],[2,5]],
 south:[[13,10],[8,10],[8,9],[4,9],[4,6],[1,6]]
},[
 [["south","runner",0],["north","runner",1200]],
 [["north","bulwark",0],["south","skirmisher",1500]],
 [["center","disruptor",0],["north","runner",900],["south","runner",1800]],
 [["south","bulwark",0],["center","skirmisher",500],["center","runner",1000]],
 [["north","disruptor",0],["south","runner",700],["center","bulwark",2200]]
]);
const courses=[["Relay Siege",RT_MAP_LARGE],["Switchback",M2],["Split Front",M3],["Crossfire",M4],["Last Gate",M5]] as const;
export const outpostStages=Array.from({length:10},(_,i)=>{
 const [name,original]=courses[i%courses.length];
 if(i<5)return {name,map:original};
 // Veteran rematches: denser, earlier second groups, not inflated damage/HP.
 const m:RTMap=structuredClone(original);m.id+="-veteran";
 m.arrivals=m.arrivals.map(a=>({...a,atMs:Math.floor(a.atMs*.93/100)*100}));
 const last=Math.max(...m.arrivals.map(a=>a.wave)),at=Math.max(...m.arrivals.map(a=>a.atMs))+4400;
 m.arrivals.push(...Object.keys(m.paths).slice(0,i>=8?2:3).map((lane,j)=>({id:m.id+"-final-"+j,lane,kind:(j===1?"bulwark":"runner") as RTKind,wave:last+1,atMs:at+j*1000})));
 validateRTMap(m);return {name:name+" · Veteran",map:m};
});
// Frontier deliberately changes lane topology and arrival patterns, not enemy stats.
// Every stage has bounded authored arrivals, preserving the existing simulation budget.
const F1=map("frontier-bridge",[7,5],{
 west:[[0,5],[3,5],[3,3],[6,3],[6,5]],
 east:[[13,5],[10,5],[10,7],[8,7],[8,5]],
 north:[[7,0],[7,1],[9,1],[9,4],[7,4]],
},[
 [["west","bulwark",0],["west","runner",800]], [["east","runner",0],["north","runner",800]],
 [["north","disruptor",0],["west","skirmisher",800]], [["east","bulwark",0],["east","runner",600],["north","runner",1800]]
]);
const F2=map("frontier-canal",[12,5],{
 north:[[0,1],[4,1],[4,4],[8,4],[8,2],[12,2],[12,4]],
 center:[[0,5],[5,5],[5,7],[9,7],[9,5],[11,5]],
 south:[[0,10],[7,10],[7,8],[12,8],[12,6]],
},[
 [["north","runner",0],["north","runner",500]], [["south","bulwark",0],["south","runner",600]],
 [["center","disruptor",0],["north","runner",900]], [["south","disruptor",0],["center","runner",600],["north","skirmisher",1800]]
]);
const F3=map("frontier-pincer",[7,5],{
 nw:[[0,0],[3,0],[3,4],[7,4]], ne:[[13,0],[10,0],[10,3],[8,3],[8,5]],
 sw:[[0,10],[4,10],[4,7],[6,7],[6,5]], se:[[13,10],[9,10],[9,8],[7,8],[7,6]],
},[
 [["nw","runner",0],["se","runner",500]], [["ne","bulwark",0],["sw","runner",1000]],
 [["sw","disruptor",0],["nw","runner",800]], [["se","bulwark",0],["ne","runner",700],["sw","skirmisher",1600]]
]);
const F4=map("frontier-trench",[1,5],{
 upper:[[13,1],[10,1],[10,3],[6,3],[6,1],[1,1],[1,4]],
 mid:[[13,5],[9,5],[9,7],[5,7],[5,5],[2,5]],
 lower:[[13,10],[5,10],[5,8],[1,8],[1,6]],
},[
 [["mid","runner",0],["mid","runner",700],["mid","runner",1400]], [["upper","bulwark",0],["lower","runner",1000]],
 [["upper","disruptor",0],["upper","skirmisher",700]], [["lower","bulwark",0],["mid","runner",1000],["upper","runner",1600]]
]);
const F5=map("frontier-watchtower",[7,5],{
 north:[[7,0],[7,2],[5,2],[5,4],[7,4]], south:[[7,10],[7,8],[9,8],[9,6],[7,6]],
 west:[[0,5],[2,5],[2,6],[5,6],[5,5],[6,5]],
},[
 [["north","disruptor",0],["west","runner",0]], [["south","bulwark",0],["south","runner",600]],
 [["west","skirmisher",0],["north","runner",700]], [["north","bulwark",0],["south","runner",900],["west","runner",1800]]
]);
const F6=map("frontier-dry-river",[12,5],{
 upper:[[0,0],[5,0],[5,3],[10,3],[10,4],[12,4]],
 lower:[[0,10],[5,10],[5,7],[10,7],[10,6],[12,6]],
 flank:[[13,0],[13,3],[13,5]],
},[
 [["flank","runner",0],["upper","runner",1200]], [["lower","bulwark",0],["upper","skirmisher",900]],
 [["lower","runner",0],["lower","runner",600],["flank","disruptor",1700]], [["upper","disruptor",0],["upper","runner",700],["lower","bulwark",1800]]
]);
const F7=map("frontier-fork",[7,9],{
 left:[[0,0],[2,0],[2,4],[4,4],[4,8],[7,8]], right:[[13,0],[11,0],[11,4],[9,4],[9,8],[8,8],[8,9]],
 spur:[[0,10],[3,10],[3,9],[6,9]],
},[
 [["left","runner",0],["right","runner",300]], [["spur","bulwark",0],["right","runner",700]],
 [["left","disruptor",0],["left","skirmisher",900]], [["right","bulwark",0],["right","runner",500],["spur","runner",1300]]
]);
const F8=map("frontier-horseshoe",[6,5],{
 outer:[[13,0],[9,0],[9,4],[4,4],[4,5],[5,5]], inner:[[13,10],[8,10],[8,6],[6,6]],
 rear:[[0,0],[3,0],[3,2],[6,2],[6,4]],
},[
 [["outer","bulwark",0],["outer","runner",500]], [["rear","runner",0],["inner","runner",600]],
 [["inner","disruptor",0],["outer","runner",700],["outer","runner",1400]], [["rear","bulwark",0],["inner","runner",1100],["rear","skirmisher",1800]]
]);
const F9=map("frontier-crossroads",[7,5],{
 north:[[7,0],[7,1],[4,1],[4,3],[6,3],[6,5]], east:[[13,4],[11,4],[11,7],[8,7],[8,5]], south:[[7,10],[7,8],[5,8],[5,6],[7,6]],
},[
 [["north","runner",0],["east","runner",400]], [["south","disruptor",0],["north","skirmisher",700]],
 [["east","bulwark",0],["east","runner",600]], [["north","disruptor",0],["south","bulwark",600],["east","runner",1200]], [["north","runner",0],["south","runner",500],["east","runner",1000]]
]);
const F10=map("frontier-citadel",[7,5],{
 west:[[0,5],[2,5],[2,2],[5,2],[5,5],[6,5]], east:[[13,5],[11,5],[11,8],[9,8],[9,5],[8,5]],
 north:[[7,0],[7,4]], south:[[7,10],[7,6]],
},[
 [["north","runner",0],["south","runner",1000]], [["west","bulwark",0],["west","runner",600]],
 [["east","disruptor",0],["north","skirmisher",900]], [["east","bulwark",0],["south","runner",700],["west","runner",1300]],
 [["west","disruptor",0],["east","runner",700],["north","runner",1500]]
]);
const frontierStages=[
 ["Bridgehead",F1],["Canal Ambush",F2],["Four-way Pincer",F3],["Trench Rush",F4],["Watchtower",F5],
 ["Dry River",F6],["Forked Valley",F7],["Horseshoe",F8],["Crossroads",F9],["Frontier Citadel",F10],
] as const;
export const frontierEnabled=()=>typeof window==="undefined"||(window as Window&{__AH_DEFENSE_FRONTIER_V1__?:boolean}).__AH_DEFENSE_FRONTIER_V1__!==false;
export const frontierCourse=[...outpostStages,...frontierStages.map(([name,map])=>({name,map}))];
// Stronghold: directed attacks across distinct gate networks. Bulwark screens,
// stacked lanes and simultaneous incursions create different spatial priorities.
const S1=map("stronghold-outer-wall",[7,5],{
 north:[[0,0],[3,0],[3,2],[7,2],[7,4]], south:[[0,10],[3,10],[3,8],[7,8],[7,6]],
 east:[[13,5],[10,5],[10,3],[8,3],[8,5]]
},[
 [["north","bulwark",0],["north","runner",600],["north","runner",1200]],
 [["south","disruptor",0],["east","runner",800]], [["east","bulwark",0],["east","skirmisher",900]], [["south","bulwark",0],["south","runner",700],["north","runner",1500]]
]);
const S2=map("stronghold-bastion",[1,5],{
 high:[[13,2],[10,2],[10,0],[6,0],[6,3],[1,3],[1,4]],
 low:[[13,8],[9,8],[9,10],[6,10],[6,6],[1,6]],
 breach:[[13,5],[8,5],[8,4],[3,4],[3,5],[2,5]]
},[
 [["breach","runner",0],["breach","runner",600]], [["high","bulwark",0],["high","skirmisher",1000]],
 [["low","disruptor",0],["low","runner",600]], [["breach","bulwark",0],["high","runner",900],["low","runner",1500]]
]);
const S3=map("stronghold-keep",[8,5],{
 west:[[0,5],[3,5],[3,4],[6,4],[6,5],[7,5]], east:[[13,5],[12,5],[12,7],[9,7],[9,5]],
 north:[[8,0],[8,1],[10,1],[10,4],[8,4]], south:[[8,10],[8,8],[6,8],[6,6],[8,6]]
},[
 [["west","runner",0],["north","runner",500]], [["east","disruptor",0],["south","skirmisher",700]],
 [["west","bulwark",0],["west","runner",800],["north","runner",1800]], [["south","bulwark",0],["east","runner",600],["north","runner",1500]]
]);
const S4=map("stronghold-bridge-lock",[12,5],{
 northern:[[0,0],[2,0],[2,4],[6,4],[6,2],[12,2],[12,4]],
 southern:[[0,10],[2,10],[2,6],[6,6],[6,8],[12,8],[12,6]],
 breach:[[0,5],[4,5],[4,3],[9,3],[9,5],[11,5]]
},[
 [["breach","disruptor",0],["breach","runner",700]], [["northern","bulwark",0],["southern","runner",900]],
 [["southern","skirmisher",0],["southern","runner",600],["northern","runner",1500]], [["breach","bulwark",0],["breach","runner",700],["southern","disruptor",1600]]
]);
const S5=map("stronghold-courtyard",[7,5],{
 gate1:[[0,1],[4,1],[4,3],[7,3],[7,4]], gate2:[[0,9],[4,9],[4,7],[7,7],[7,6]], sally:[[13,5],[11,5],[11,4],[8,4],[8,5]]
},[
 [["gate1","runner",0],["gate2","runner",700]], [["sally","bulwark",0],["sally","runner",600]],
 [["gate1","disruptor",0],["gate2","skirmisher",900]], [["gate2","bulwark",0],["gate1","runner",800],["sally","runner",1600]], [["gate1","skirmisher",0],["gate2","runner",1000]]
]);
const S6=map("stronghold-archway",[1,5],{
 upper:[[13,0],[8,0],[8,4],[4,4],[4,2],[1,2],[1,4]],
 center:[[13,5],[10,5],[10,7],[5,7],[5,5],[2,5]],
 outer:[[13,10],[11,10],[11,8],[2,8],[2,6],[1,6]]
},[
 [["upper","bulwark",0],["upper","runner",500],["upper","runner",1200]],
 [["outer","disruptor",0],["center","runner",700]], [["center","bulwark",0],["center","runner",1000]],
 [["outer","bulwark",0],["upper","skirmisher",800],["outer","runner",1700]]
]);
const S7=map("stronghold-flanking-works",[7,5],{
 north:[[13,0],[10,0],[10,2],[7,2],[7,4]], west:[[0,5],[2,5],[2,3],[5,3],[5,5],[6,5]],
 south:[[0,10],[4,10],[4,7],[7,7],[7,6]], east:[[13,10],[11,10],[11,6],[8,6],[8,5]]
},[
 [["north","runner",0],["west","runner",700]], [["south","disruptor",0],["east","runner",1000]],
 [["east","bulwark",0],["east","runner",700],["west","skirmisher",1700]], [["north","bulwark",0],["south","runner",600],["west","runner",1300]]
]);
const S8=map("stronghold-murder-pass",[12,5],{
 primary:[[0,5],[5,5],[5,4],[10,4],[10,5],[11,5]], high:[[0,0],[3,0],[3,2],[9,2],[9,3],[12,3],[12,4]],
 low:[[0,10],[6,10],[6,8],[12,8],[12,6]]
},[
 [["primary","bulwark",0],["primary","runner",600],["primary","runner",1200]], [["low","disruptor",0],["high","runner",1000]],
 [["high","bulwark",0],["high","runner",600]], [["primary","disruptor",0],["low","bulwark",900],["low","runner",1700]]
]);
const S9=map("stronghold-siegeworks",[7,5],{
 left:[[0,0],[2,0],[2,2],[6,2],[6,4],[7,4]], right:[[13,10],[10,10],[10,8],[8,8],[8,5]], center:[[0,10],[3,10],[3,6],[7,6]]
},[
 [["left","disruptor",0],["right","runner",700]], [["center","bulwark",0],["center","runner",600]],
 [["right","bulwark",0],["right","runner",700],["left","skirmisher",1600]], [["left","runner",0],["center","runner",600],["right","runner",1400]], [["center","disruptor",0],["left","bulwark",800]]
]);
const S10=map("stronghold-throne-gate",[7,5],{
 north:[[7,0],[7,2],[5,2],[5,4],[7,4]], south:[[7,10],[7,8],[10,8],[10,6],[7,6]],
 west:[[0,5],[3,5],[3,7],[6,7],[6,5]], east:[[13,5],[12,5],[12,3],[9,3],[9,5],[8,5]]
},[
 [["north","runner",0],["south","runner",600]], [["west","bulwark",0],["west","runner",700]], [["east","disruptor",0],["east","runner",800]],
 [["south","bulwark",0],["north","skirmisher",700],["west","runner",1600]], [["east","bulwark",0],["north","disruptor",1000],["south","runner",2000]]
]);
const strongholdStages=[
 ["Outer Wall",S1],["Bastion",S2],["The Keep",S3],["Bridge Lock",S4],["Courtyard",S5],
 ["Archway",S6],["Flanking Works",S7],["Murder Pass",S8],["Siegeworks",S9],["Throne Gate",S10],
] as const;

export const strongholdCourse=[...frontierCourse,...strongholdStages.map(([name,map])=>({name,map}))];
// Additional chapters use explicit location, lane topology and tactical arrival
// patterns. A blueprint rotates active threat lines; each authored stage is
// validated against the same finite grid/route constraints used by Outpost.
type Blueprint={name:string;id:string;relay:Waypoint;lanes:Record<string,Waypoint[]>;pattern:"screen"|"split"|"swarm"|"flank"|"cross"|"siege"};
const siegeBlueprints:Blueprint[]=[
 {name:"Ravine Screen",id:"siege-ravine",relay:[12,5],lanes:{a:[[0,1],[7,1],[7,4],[12,4]],b:[[0,9],[5,9],[5,6],[12,6]],c:[[0,5],[4,5],[4,7],[9,7],[9,5],[11,5]]},pattern:"screen"},
 {name:"The Cut",id:"siege-cut",relay:[7,5],lanes:{a:[[0,1],[4,1],[4,4],[7,4]],b:[[13,9],[10,9],[10,6],[7,6]],c:[[13,1],[9,1],[9,5],[8,5]]},pattern:"swarm"},
 {name:"Signal Trap",id:"siege-trap",relay:[1,5],lanes:{a:[[13,0],[8,0],[8,2],[5,2],[5,4],[1,4]],b:[[13,10],[9,10],[9,6],[1,6]],c:[[13,5],[7,5],[7,7],[3,7],[3,5],[2,5]]},pattern:"split"},
 {name:"Eastern Breach",id:"siege-east",relay:[7,5],lanes:{a:[[13,0],[11,0],[11,3],[7,3],[7,4]],b:[[13,10],[8,10],[8,6],[7,6]],c:[[0,5],[5,5],[6,5]]},pattern:"flank"},
 {name:"Broken Pillars",id:"siege-pillars",relay:[12,5],lanes:{a:[[0,0],[3,0],[3,3],[9,3],[9,4],[12,4]],b:[[0,10],[3,10],[3,8],[9,8],[9,6],[12,6]],c:[[13,0],[13,3],[13,5]]},pattern:"cross"},
 {name:"Countermarch",id:"siege-march",relay:[7,9],lanes:{a:[[0,0],[3,0],[3,5],[7,5],[7,8]],b:[[13,0],[9,0],[9,6],[8,6],[8,9]],c:[[0,10],[4,10],[4,9],[6,9]]},pattern:"siege"},
 {name:"Supply Road",id:"siege-road",relay:[1,5],lanes:{a:[[13,1],[11,1],[11,4],[1,4]],b:[[13,9],[9,9],[9,7],[4,7],[4,6],[1,6]],c:[[13,5],[12,5],[12,3],[5,3],[5,5],[2,5]]},pattern:"screen"},
 {name:"Redoubt",id:"siege-redoubt",relay:[7,5],lanes:{a:[[7,0],[7,1],[3,1],[3,3],[6,3],[6,5]],b:[[7,10],[7,7],[9,7],[9,5],[8,5]],c:[[13,2],[12,2],[12,4],[7,4]]},pattern:"flank"},
 {name:"Assault Corridor",id:"siege-corridor",relay:[12,5],lanes:{a:[[0,5],[6,5],[6,3],[9,3],[9,5],[11,5]],b:[[0,9],[4,9],[4,7],[12,7],[12,6]],c:[[0,0],[4,0],[4,2],[12,2],[12,4]]},pattern:"swarm"},
 {name:"Siege Protocol",id:"siege-finale",relay:[7,5],lanes:{a:[[0,2],[3,2],[3,4],[7,4]],b:[[13,8],[10,8],[10,6],[7,6]],c:[[0,8],[3,8],[3,6],[6,6],[6,5]],d:[[13,2],[10,2],[10,4],[8,4],[8,5]]},pattern:"siege"}
];
const bastionBlueprints:Blueprint[]=[
 {name:"Last Road",id:"bastion-road",relay:[1,5],lanes:{a:[[13,0],[7,0],[7,4],[1,4]],b:[[13,10],[10,10],[10,7],[1,7],[1,6]],c:[[13,5],[9,5],[9,2],[4,2],[4,5],[2,5]]},pattern:"split"},
 {name:"Second Curtain",id:"bastion-curtain",relay:[7,5],lanes:{a:[[0,0],[2,0],[2,4],[7,4]],b:[[0,10],[2,10],[2,6],[7,6]],c:[[13,5],[10,5],[10,3],[8,3],[8,5]]},pattern:"screen"},
 {name:"Shattered Bridge",id:"bastion-bridge",relay:[12,5],lanes:{a:[[0,0],[5,0],[5,3],[10,3],[10,4],[12,4]],b:[[0,10],[5,10],[5,7],[9,7],[9,6],[12,6]],c:[[13,10],[13,5]]},pattern:"flank"},
 {name:"The Hollow",id:"bastion-hollow",relay:[7,5],lanes:{a:[[7,0],[7,2],[3,2],[3,4],[7,4]],b:[[7,10],[7,8],[11,8],[11,6],[7,6]],c:[[0,5],[4,5],[6,5]]},pattern:"cross"},
 {name:"Frost Rampart",id:"bastion-rampart",relay:[12,5],lanes:{a:[[0,2],[3,2],[3,4],[8,4],[8,2],[12,2],[12,4]],b:[[0,8],[5,8],[5,7],[10,7],[10,6],[12,6]],c:[[0,5],[4,5],[4,6],[8,6],[8,5],[11,5]]},pattern:"swarm"},
 {name:"The Narrow",id:"bastion-narrow",relay:[1,5],lanes:{a:[[13,1],[9,1],[9,4],[1,4]],b:[[13,9],[9,9],[9,6],[1,6]],c:[[13,5],[8,5],[8,8],[5,8],[5,5],[2,5]]},pattern:"siege"},
 {name:"Converging Lines",id:"bastion-lines",relay:[7,5],lanes:{a:[[0,0],[4,0],[4,3],[6,3],[6,5]],b:[[13,10],[9,10],[9,7],[8,7],[8,5]],c:[[13,0],[11,0],[11,4],[7,4]],d:[[0,10],[2,10],[2,6],[7,6]]},pattern:"split"},
 {name:"Warden's Gate",id:"bastion-warden",relay:[7,9],lanes:{a:[[0,5],[3,5],[3,7],[7,7],[7,8]],b:[[13,5],[10,5],[10,8],[8,8],[8,9]],c:[[7,0],[7,2],[5,2],[5,9],[6,9]]},pattern:"screen"},
 {name:"The Final Cross",id:"bastion-cross",relay:[7,5],lanes:{a:[[7,0],[7,3],[7,4]],b:[[7,10],[7,7],[7,6]],c:[[0,5],[3,5],[3,4],[6,4],[6,5]],d:[[13,5],[10,5],[10,6],[8,6],[8,5]]},pattern:"cross"},
 {name:"Last Bastion",id:"bastion-finale",relay:[7,5],lanes:{a:[[0,1],[3,1],[3,3],[7,3],[7,4]],b:[[13,9],[10,9],[10,7],[7,7],[7,6]],c:[[0,9],[4,9],[4,5],[6,5]],d:[[13,1],[9,1],[9,5],[8,5]]},pattern:"siege"}
];
const schedules:Record<Blueprint["pattern"],Wave[]> = {
 screen: [[["a","bulwark",0],["a","runner",700],["a","runner",1500]],[["b","disruptor",0],["c","runner",1000]],[["c","bulwark",0],["c","runner",800]],[["b","bulwark",0],["a","runner",900],["b","runner",1700]]],
 split: [[["a","runner",0],["b","runner",700]],[["c","disruptor",0],["a","skirmisher",800]],[["b","bulwark",0],["c","runner",900]],[["a","bulwark",0],["b","runner",700],["c","runner",1500]]],
 swarm: [[["a","runner",0],["a","runner",500],["a","runner",1000]],[["b","bulwark",0],["c","runner",1000]],[["c","disruptor",0],["b","runner",800]],[["b","skirmisher",0],["b","runner",500],["a","bulwark",1300]]],
 flank: [[["c","runner",0],["a","runner",1300]],[["a","bulwark",0],["b","skirmisher",900]],[["c","disruptor",0],["b","runner",1200]],[["b","bulwark",0],["a","runner",800],["c","runner",1800]]],
 cross: [[["a","runner",0],["c","runner",800]],[["b","disruptor",0],["a","skirmisher",900]],[["c","bulwark",0],["c","runner",700]],[["a","bulwark",0],["b","runner",900],["c","runner",1600]]],
 siege: [[["a","runner",0],["b","runner",800]],[["c","bulwark",0],["c","runner",700]],[["a","disruptor",0],["b","skirmisher",1000]],[["b","bulwark",0],["c","runner",800],["a","runner",1700]],[["a","runner",0],["b","runner",900]]]
};
function authorBlueprint(b:Blueprint,i:number){
 const waves=structuredClone(schedules[b.pattern]);
 // A fourth gate is an authored flank, never an extra swarm of free enemies.
 if(b.lanes.d){waves[1][1][0]="d";waves[waves.length-1][0][0]="d";}
 return {name:b.name,map:map(b.id,b.relay,b.lanes,waves)};
}
const siegeCourse=[...strongholdCourse,...siegeBlueprints.map(authorBlueprint)];
const bastionCourse=[...siegeCourse,...bastionBlueprints.map(authorBlueprint)];

export const stages=bastionCourse;
export const stagesFor=(cursor:DefenseChallengeCursor)=>(cursor.version??0)>=5?bastionCourse:cursor.version===4?siegeCourse:cursor.version===3?strongholdCourse:cursor.version===2?frontierCourse:outpostStages;
export const strongholdEnabled=()=>typeof window==="undefined"||(window as Window&{__AH_DEFENSE_STRONGHOLD_V1__?:boolean}).__AH_DEFENSE_STRONGHOLD_V1__!==false;
export const siegeProtocolEnabled=()=>typeof window==="undefined"||(window as Window&{__AH_DEFENSE_SIEGE_PROTOCOL_V1__?:boolean}).__AH_DEFENSE_SIEGE_PROTOCOL_V1__===true;
export const lastBastionEnabled=()=>typeof window==="undefined"||(window as Window&{__AH_DEFENSE_LAST_BASTION_V1__?:boolean}).__AH_DEFENSE_LAST_BASTION_V1__===true;
export const endlessEnabled=()=>typeof window==="undefined"||(window as Window&{__AH_DEFENSE_ENDLESS_V1__?:boolean}).__AH_DEFENSE_ENDLESS_V1__===true;
export function challengeVersion():2|3|4|5|6|undefined{return !frontierEnabled()?undefined:!strongholdEnabled()?2:!siegeProtocolEnabled()?3:!lastBastionEnabled()?4:!endlessEnabled()?5:6;}
export const stageCount=()=>stagesFor({version:challengeVersion(),stageIndex:0,bank:0,best:0}).length;

// Endless levels are generated ONLY when admitted, one finite RT map at a time.
// Rotate proven encounters and cap schedule compression at 6%; no enemy-stat
// inflation, extra entities, stored history or accumulating renderer state.
function endlessBlueprint(index:number){
 const offset=index-50,round=Math.floor(offset/10),slot=offset%10;
 return {base:bastionBlueprints[(slot+round)%10],round,slot};
}
export function stageNameFor(cursor:DefenseChallengeCursor,index=cursor.stageIndex){
 if(!Number.isSafeInteger(index)||index<0)return undefined;
 const course=stagesFor(cursor);
 return index<course.length?course[index].name:(cursor.version===6||cursor.version===7)?"Endless · "+endlessBlueprint(index).base.name:undefined;
}
export function stageFor(cursor:DefenseChallengeCursor,index=cursor.stageIndex){
 if(!Number.isSafeInteger(index)||index<0)return undefined;
 const course=stagesFor(cursor);
 if(index<course.length){const stage=course[index];return cursor.version===7?{name:stage.name,map:course7Map(stage.map,index)}:stage;}
 if(cursor.version!==6&&cursor.version!==7)return undefined;
 const {base,round,slot}=endlessBlueprint(index),m=structuredClone(authorBlueprint(base,slot).map);
 const pressure=Math.min(6,round)*.01;
 m.id="endless-"+(index+1)+"-"+base.id;
 m.arrivals=m.arrivals.map((a,j)=>({...a,id:m.id+"-"+j,atMs:Math.floor(a.atMs*(1-pressure)/100)*100}));
 validateRTMap(m);
 return {name:"Endless · "+base.name,map:cursor.version===7?course7Map(m,40+bastionBlueprints.indexOf(base)):m};
}
export const SCORE_VERSION="squad-defense-challenge-v1";
export function stagePoints(view:RTDefenseView){
 const victory=view.status==="VICTORY";
 const health= Math.floor(view.battle.units.filter(u=>u.team==="ally").reduce((s,u)=>s+Math.max(0,u.hp)/u.maxHp,0)*100);
 return view.stopped*100+(victory?10000+view.integrity*100+health:0);
}

/** App-side practice cursor. No account records or payout. Training and
 * personal rosters never submit a leaderboard result from the app. */
export type DefenseChallengeCursor={stageIndex:number;bank:number;best:number;version?:2|3|4|5|6|7;origin?:0|10|20|30|40|50;highestCleared?:number;originBests?:Record<number,number>;strongholdUnlocked?:boolean;strongholdBest?:number;frontierUnlocked?:boolean;fullBest?:number;checkpointBest?:number};
export const defenseChallengeEnabled=()=>typeof window!=="undefined"&&(window as Window&{__AH_DEFENSE_CHALLENGE_V1__?:boolean}).__AH_DEFENSE_CHALLENGE_V1__!==false;
export function challengeProgress(cursor:DefenseChallengeCursor,view:RTDefenseView){
 const course=stagesFor(cursor),name=stageNameFor(cursor),endless=(cursor.version===6||cursor.version===7)&&cursor.stageIndex>=50;
 if(!name||view.status==="ACTIVE")return null;
 const stageScore=stagePoints(view),score=cursor.bank+stageScore,cleared=cursor.stageIndex+(view.status==="VICTORY"?1:0);
 return {stage:cursor.stageIndex+1,total:endless?Math.max(course.length,cleared):course.length,endless,cleared,name,score,best:Math.max(cursor.best,score),stageScore,chapter:cursor.stageIndex<10?"OUTPOST":cursor.stageIndex<20?"FRONTIER":cursor.stageIndex<30?"STRONGHOLD":cursor.stageIndex<40?"SIEGE PROTOCOL":cursor.stageIndex<50?"LAST BASTION":"ENDLESS FRONTIER",checkpoint:!!cursor.origin,checkpointOrigin:cursor.origin??0,terminal:view.status!=="VICTORY"||(cursor.version!==6&&cursor.version!==7&&cursor.stageIndex===course.length-1)};
}
export function nextChallengeCursor(cursor:DefenseChallengeCursor,view:RTDefenseView):DefenseChallengeCursor|null{
 const progress=challengeProgress(cursor,view);
 if(!progress||progress.terminal)return null;
 return {...cursor,stageIndex:cursor.stageIndex+1,bank:progress.score,best:progress.best,frontierUnlocked:cursor.frontierUnlocked||!!cursor.version&&progress.cleared>=10,strongholdUnlocked:cursor.strongholdUnlocked||(cursor.version??0)>=3&&progress.cleared>=20,highestCleared:Math.max(cursor.highestCleared??0,progress.cleared)};
}

export type CheckpointOrigin=0|10|20|30|40|50;
export function availableCheckpoints(cursor:DefenseChallengeCursor,view:RTDefenseView):CheckpointOrigin[]{
 const progress=challengeProgress(cursor,view);if(!progress)return [];
 const highest=Math.max(progress.cleared,cursor.highestCleared??0,cursor.frontierUnlocked?10:0,cursor.strongholdUnlocked?20:0);
 return ([10,20,30,40,50] as const).filter(o=>highest>=o&&!!stageNameFor(cursor,o));
}
export function restartChallengeCursor(cursor:DefenseChallengeCursor,view:RTDefenseView,checkpoint:boolean|20|30|40|50=false):DefenseChallengeCursor|null{
 const progress=challengeProgress(cursor,view);if(!progress)return null;
 const origin:CheckpointOrigin=checkpoint===true?10:checkpoint===false?0:checkpoint;
 if(origin!==0&&!availableCheckpoints(cursor,view).includes(origin))return null;
 const originBests={0:cursor.fullBest??0,10:cursor.checkpointBest??0,20:cursor.strongholdBest??0,...cursor.originBests,[cursor.origin??0]:progress.best};
 const highestCleared=Math.max(cursor.highestCleared??0,progress.cleared,cursor.frontierUnlocked?10:0,cursor.strongholdUnlocked?20:0);
 return {...cursor,stageIndex:origin,origin,bank:0,best:originBests[origin]??0,originBests,fullBest:originBests[0],checkpointBest:originBests[10],strongholdBest:originBests[20],frontierUnlocked:highestCleared>=10,strongholdUnlocked:highestCleared>=20,highestCleared};
}

// Session-only record aggregation. The caller isolates mode/account and never
// serializes these records or submits scores. Cursor is authoritative only for
// the local challenge attempt; no persistent reward or player progression.
export type DefenseSessionRecord={version:DefenseChallengeCursor["version"];highestCleared:number;originBests:Record<number,number>};
export function mergeDefenseSessionRecord(previous:DefenseSessionRecord|undefined,cursor:DefenseChallengeCursor,view?:RTDefenseView):DefenseSessionRecord{
 const prior=previous?.version===cursor.version?previous:undefined;
 const progress=view?challengeProgress(cursor,view):null;
 const origin=cursor.origin??0,originBests={...prior?.originBests};
 for(const [key,best] of Object.entries({0:cursor.fullBest??0,10:cursor.checkpointBest??0,20:cursor.strongholdBest??0,...cursor.originBests,[origin]:Math.max(cursor.best,progress?.best??0)}))originBests[Number(key)]=Math.max(originBests[Number(key)]??0,best);
 return {version:cursor.version,highestCleared:Math.max(prior?.highestCleared??0,cursor.highestCleared??0,cursor.stageIndex,progress?.cleared??0),originBests};
}
export function recordCheckpoints(record:DefenseSessionRecord):CheckpointOrigin[]{
 const cursor:DefenseChallengeCursor={version:record.version,stageIndex:0,bank:0,best:0};
 return ([10,20,30,40,50] as const).filter(o=>record.highestCleared>=o&&!!stageNameFor(cursor,o));
}
export function newSessionChallengeCursor(version:DefenseChallengeCursor["version"],record:DefenseSessionRecord|undefined,origin:CheckpointOrigin=0):DefenseChallengeCursor|null{
 const prior=record?.version===version?record:undefined;
 if(origin!==0&&(!prior||!recordCheckpoints(prior).includes(origin)))return null;
 return {version,stageIndex:origin,origin,bank:0,best:prior?.originBests[origin]??0,originBests:prior?.originBests?{...prior.originBests}:{},highestCleared:prior?.highestCleared??0,frontierUnlocked:(prior?.highestCleared??0)>=10,strongholdUnlocked:(prior?.highestCleared??0)>=20};
}
