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
 const arrivals=waves.flatMap((w,i)=>w.map(([lane,kind,delay],j)=>({id:id+"-"+i+"-"+j,lane,kind,wave:i+1,atMs:i*5600+delay})));
 const m:RTMap={id,cols:14,rows:11,relay:cell(relay),integrity:id==="crossfire"||id==="last-gate"?4:3,paths:lanes,placementCells,arrivals,artKey:"field-relay-recovery"};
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
export const stages=Array.from({length:10},(_,i)=>{
 const [name,original]=courses[i%courses.length];
 if(i<5)return {name,map:original};
 // Veteran rematches: denser, earlier second groups, not inflated damage/HP.
 const m:RTMap=structuredClone(original);m.id+="-veteran";
 m.arrivals=m.arrivals.map(a=>({...a,atMs:Math.floor(a.atMs*.93/100)*100}));
 const last=Math.max(...m.arrivals.map(a=>a.wave)),at=Math.max(...m.arrivals.map(a=>a.atMs))+4400;
 m.arrivals.push(...Object.keys(m.paths).slice(0,i>=8?2:3).map((lane,j)=>({id:m.id+"-final-"+j,lane,kind:(j===1?"bulwark":"runner") as RTKind,wave:last+1,atMs:at+j*1000})));
 validateRTMap(m);return {name:name+" · Veteran",map:m};
});
export const SCORE_VERSION="squad-defense-challenge-v1";
export function stagePoints(view:RTDefenseView){
 const victory=view.status==="VICTORY";
 const health= Math.floor(view.battle.units.filter(u=>u.team==="ally").reduce((s,u)=>s+Math.max(0,u.hp)/u.maxHp,0)*100);
 return view.stopped*100+(victory?10000+view.integrity*100+health:0);
}

/** App-side practice cursor. No account records or payout. Training and
 * personal rosters never submit a leaderboard result from the app. */
export type DefenseChallengeCursor={stageIndex:number;bank:number;best:number};
export const defenseChallengeEnabled=()=>typeof window!=="undefined"&&(window as Window&{__AH_DEFENSE_CHALLENGE_V1__?:boolean}).__AH_DEFENSE_CHALLENGE_V1__!==false;
export function challengeProgress(cursor:DefenseChallengeCursor,view:RTDefenseView){
 const stage=stages[cursor.stageIndex];
 if(!stage||view.status==="ACTIVE")return null;
 const stageScore=stagePoints(view),score=cursor.bank+stageScore,cleared=cursor.stageIndex+(view.status==="VICTORY"?1:0);
 return {stage:cursor.stageIndex+1,total:stages.length,cleared,name:stage.name,score,best:Math.max(cursor.best,score),stageScore,terminal:view.status!=="VICTORY"||cursor.stageIndex===stages.length-1};
}
export function nextChallengeCursor(cursor:DefenseChallengeCursor,view:RTDefenseView):DefenseChallengeCursor|null{
 const progress=challengeProgress(cursor,view);
 if(!progress||progress.terminal)return null;
 return {stageIndex:cursor.stageIndex+1,bank:progress.score,best:progress.best};
}
