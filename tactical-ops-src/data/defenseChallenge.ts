import {RT_MAP_LARGE, validateRTMap, type RTMap, type RTKind, type RTDefenseView} from "../combat/realtimeDefense";
import type {Cell} from "../combat/types";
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
 const arrivals=waves.flatMap((w,i)=>w.map(([lane,kind,delay],j)=>({id:id+"-"+i+"-"+j,lane,kind,wave:i+1,atMs:i*(id.startsWith("frontier-")?7600:5600)+delay})));
 const m:RTMap={id,cols:14,rows:11,relay:cell(relay),integrity:id==="crossfire"||id==="last-gate"||id.startsWith("frontier-")?4:3,paths:lanes,placementCells,arrivals,artKey:"field-relay-recovery"};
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
export const stages=[...outpostStages,...frontierStages.map(([name,map])=>({name,map}))];
export const stagesFor=(cursor:DefenseChallengeCursor)=>cursor.version===2?stages:outpostStages;
export const stageCount=()=>frontierEnabled()?stages.length:outpostStages.length;

export const SCORE_VERSION="squad-defense-challenge-v1";
export function stagePoints(view:RTDefenseView){
 const victory=view.status==="VICTORY";
 const health= Math.floor(view.battle.units.filter(u=>u.team==="ally").reduce((s,u)=>s+Math.max(0,u.hp)/u.maxHp,0)*100);
 return view.stopped*100+(victory?10000+view.integrity*100+health:0);
}

/** App-side practice cursor. No account records or payout. Training and
 * personal rosters never submit a leaderboard result from the app. */
export type DefenseChallengeCursor={stageIndex:number;bank:number;best:number;version?:2;origin?:0|10;frontierUnlocked?:boolean;fullBest?:number;checkpointBest?:number};
export const defenseChallengeEnabled=()=>typeof window!=="undefined"&&(window as Window&{__AH_DEFENSE_CHALLENGE_V1__?:boolean}).__AH_DEFENSE_CHALLENGE_V1__!==false;
export function challengeProgress(cursor:DefenseChallengeCursor,view:RTDefenseView){
 const course=stagesFor(cursor),stage=course[cursor.stageIndex];
 if(!stage||view.status==="ACTIVE")return null;
 const stageScore=stagePoints(view),score=cursor.bank+stageScore,cleared=cursor.stageIndex+(view.status==="VICTORY"?1:0);
 return {stage:cursor.stageIndex+1,total:course.length,cleared,name:stage.name,score,best:Math.max(cursor.best,score),stageScore,chapter:cursor.stageIndex<10?"OUTPOST":"FRONTIER",checkpoint:cursor.origin===10,terminal:view.status!=="VICTORY"||cursor.stageIndex===course.length-1};
}
export function nextChallengeCursor(cursor:DefenseChallengeCursor,view:RTDefenseView):DefenseChallengeCursor|null{
 const progress=challengeProgress(cursor,view);
 if(!progress||progress.terminal)return null;
 return {...cursor,stageIndex:cursor.stageIndex+1,bank:progress.score,best:progress.best,frontierUnlocked:cursor.frontierUnlocked||cursor.version===2&&progress.cleared>=10};
}

export function restartChallengeCursor(cursor:DefenseChallengeCursor,view:RTDefenseView,checkpoint=false):DefenseChallengeCursor|null{
 const progress=challengeProgress(cursor,view);if(!progress)return null;
 const unlocked=cursor.version===2&&(cursor.frontierUnlocked||progress.cleared>=10);
 if(checkpoint&&!unlocked)return null;
 const fullBest=cursor.origin===10?(cursor.fullBest??0):progress.best,checkpointBest=cursor.origin===10?progress.best:(cursor.checkpointBest??0);
 return {...cursor,stageIndex:checkpoint?10:0,origin:checkpoint?10:0,bank:0,best:checkpoint?checkpointBest:fullBest,fullBest,checkpointBest,frontierUnlocked:unlocked};
}
