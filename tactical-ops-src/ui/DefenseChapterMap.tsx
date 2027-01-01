import {useMemo,type CSSProperties} from "react";
import {Check, Crosshair, Flag, LockKeyhole, RadioTower, Shield, Swords, Infinity as InfinityIcon, Waypoints} from "lucide-react";
import {challengeVersion,recordCheckpoints,stageCount,stageFor,type CheckpointOrigin,type DefenseSessionRecord} from "../data/defenseChallenge";

const CHAPTERS=[
  {origin:0,name:"Outpost",range:"1–10",mark:Flag,description:"Secure the outpost",tone:"#91dbe1"},
  {origin:10,name:"Frontier",range:"11–20",mark:Waypoints,description:"Hold the border crossings",tone:"#8ab3da"},
  {origin:20,name:"Stronghold",range:"21–30",mark:Shield,description:"Guard the gates",tone:"#c8ab87"},
  {origin:30,name:"Siege Protocol",range:"31–40",mark:Crosshair,description:"Resist the siege",tone:"#d77770"},
  {origin:40,name:"Last Bastion",range:"41–50",mark:Swords,description:"Defend the final bastion",tone:"#f0c676"},
  {origin:50,name:"Endless Frontier",range:"51+",mark:InfinityIcon,description:"Hold for as long as you can",tone:"#b6b5df"},
] as const;

export function chapterOrigins(record?:DefenseSessionRecord):CheckpointOrigin[]{
  const version=challengeVersion();
  return [0,...(record?.version===version&&record?recordCheckpoints(record):[])] as CheckpointOrigin[];
}
export function chapterName(origin:CheckpointOrigin){return CHAPTERS.find(c=>c.origin===origin)!.name;}
export function DefenseChapterMap({record,selected,onSelect,blocked}:{record?:DefenseSessionRecord;selected:CheckpointOrigin;onSelect:(origin:CheckpointOrigin)=>void;blocked:boolean}){
  const version=challengeVersion(), count=stageCount();
  // Same enabled chapter/version and canonical stage geometry used by challenge
  // admission. Generate at most a single finite preview per chapter.
  const maps=useMemo(()=>CHAPTERS.map(c=>stageFor({version,stageIndex:c.origin,bank:0,best:0},c.origin)?.map),[version]);
  const available=chapterOrigins(record);
  const highest=record?.highestCleared??0;
  return <section className="t-rns-course" aria-label="Squad Defense chapters">
    <header className="t-rns-course-heading"><div><span className="t-rns-kicker">Defense campaign</span><h3>Relay campaign</h3></div><span className="t-rns-course-stat">{highest?highest+" cleared":count+(version===6?"+":"")+" stages"}</span></header>
    <div className="t-rns-route-map">
      {CHAPTERS.map((chapter,i)=>{
        const enabled=Boolean(maps[i]),unlocked=enabled&&available.includes(chapter.origin),cleared=chapter.origin<50&&highest>=chapter.origin+10;
        const Icon=chapter.mark,map=maps[i],best=record?.originBests[chapter.origin];
        return <button type="button" className={"t-rns-chapter"+(selected===chapter.origin?" is-selected":"")+(unlocked?" is-open":" is-locked")}
          style={{"--chapter-tone":chapter.tone} as CSSProperties} key={chapter.origin} disabled={!unlocked||blocked}
          aria-pressed={selected===chapter.origin} data-chapter-origin={chapter.origin} onClick={()=>onSelect(chapter.origin)}>
          <span className="t-rns-chapter-crest"><Icon aria-hidden="true"/><small>{String(i+1).padStart(2,"0")}</small></span>
          <span className="t-rns-chapter-main"><strong>{chapter.name}</strong><small>Stages {chapter.range}</small>
            <span className="t-rns-chapter-state">{!enabled?<><LockKeyhole/> Unavailable</>:!unlocked?<><LockKeyhole/> Clear stage {chapter.origin}</>:cleared?<><Check/> Cleared</>:chapter.origin===0?"Start here":"Checkpoint ready"}</span>
          </span>
          {map?<svg className="t-rns-chapter-routes" viewBox={`-0.5 -0.5 ${map.cols} ${map.rows}`} aria-hidden="true">
            {Object.entries(map.paths).map(([lane,points])=><polyline key={lane} points={points.map(p=>p.c+","+p.r).join(" ")} fill="none" stroke="currentColor" strokeWidth=".28" strokeLinecap="round" strokeLinejoin="round"/>)}
            <circle cx={map.relay.c} cy={map.relay.r} r=".8" fill="#09131b" stroke="currentColor" strokeWidth=".28"/>
            <rect x={map.relay.c-.3} y={map.relay.r-.3} width=".6" height=".6" fill="currentColor" transform={`rotate(45 ${map.relay.c} ${map.relay.r})`}/>
          </svg>:null}
          {typeof best==="number"&&best>0?<span className="t-rns-chapter-best">{chapter.origin===0?"Full run":"Checkpoint"} best · {best.toLocaleString("en-US")}</span>:null}
        </button>;
      })}
    </div>
    <footer className="t-rns-course-foot"><RadioTower aria-hidden="true"/><span>Session checkpoints and scores. No rewards or account progress.</span></footer>
  </section>;
}
