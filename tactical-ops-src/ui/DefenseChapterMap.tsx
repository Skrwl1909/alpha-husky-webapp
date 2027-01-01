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

export function chapterOrigins(record?:DefenseSessionRecord,version=challengeVersion() as DefenseSessionRecord["version"]):CheckpointOrigin[]{
  return [0,...(record?.version===version&&record?recordCheckpoints(record):[])] as CheckpointOrigin[];
}
export function chapterName(origin:CheckpointOrigin){return CHAPTERS.find(c=>c.origin===origin)!.name;}

/** An illustrated campaign journey: the large landscape is atmospheric world
 * artwork, never a literal gameplay route. The opening battlefield preview
 * uses authoritative stage data, and checkpoint availability remains exactly
 * the original session record admission rule.
 */
export function DefenseChapterMap({record,selected,onSelect,blocked,persistent=false}:{persistent?:boolean;record?:DefenseSessionRecord;selected:CheckpointOrigin;onSelect:(origin:CheckpointOrigin)=>void;blocked:boolean}){
  const version=persistent&&record?record.version:challengeVersion(), count=stageCount();
  const stages=useMemo(()=>CHAPTERS.map(c=>stageFor({version,stageIndex:c.origin,bank:0,best:0},c.origin)),[version]);
  const available=chapterOrigins(record,version);
  const highest=record?.highestCleared??0;
  const selectedIndex=CHAPTERS.findIndex(c=>c.origin===selected);
  const opening=stages[selectedIndex],selectedChapter=CHAPTERS[selectedIndex];
  const selectedBest=record?.originBests[selected];
  // Connector follows the badge positions; it expresses campaign sequence
  // only. It cannot accept a chapter, and does not depict terrain movement.
  const links=CHAPTERS.slice(0,-1).map((c,i)=>({c,next:CHAPTERS[i+1],from: i%2===0?16:84,to:i%2===0?84:16,y:i*100+50}));
  return <section className="t-rns-course t-rns-journey" aria-label="Squad Defense chapters">
    <header className="t-rns-course-heading"><div><span className="t-rns-kicker">Defense campaign</span><h3>Relay campaign</h3></div><span className="t-rns-course-stat">{highest?highest+" cleared":count+((version===6||version===7)?"+":"")+" stages"}</span></header>
    <div className="t-rns-journey-landscape">
      <svg className="t-rns-journey-link" viewBox="0 0 100 600" preserveAspectRatio="none" aria-hidden="true">
        {links.map(l=><path key={l.c.origin} d={`M ${l.from} ${l.y} C ${l.from} ${l.y+65},${l.to} ${l.y+35},${l.to} ${l.y+100}`}
          className={available.includes(l.next.origin)?"is-open":""} fill="none" vectorEffect="non-scaling-stroke"/>)}
      </svg>
      <ol className="t-rns-journey-route">
      {CHAPTERS.map((chapter,i)=>{
        const enabled=Boolean(stages[i]),unlocked=enabled&&available.includes(chapter.origin),cleared=chapter.origin<50&&highest>=chapter.origin+10;
        const Icon=chapter.mark,best=record?.originBests[chapter.origin];
        return <li className={"t-rns-journey-stop"+(i%2===1?" is-even":"")} key={chapter.origin}>
          <button type="button" className={"t-rns-journey-node"+(selected===chapter.origin?" is-selected":"")+(unlocked?" is-open":" is-locked")+(cleared?" is-cleared":"")}
            style={{"--chapter-tone":chapter.tone} as CSSProperties} disabled={!unlocked||blocked}
            aria-pressed={selected===chapter.origin} data-chapter-origin={chapter.origin} onClick={()=>onSelect(chapter.origin)}>
            <span className="t-rns-journey-emblem"><Icon aria-hidden="true"/>
              <small aria-hidden="true">{String(i+1).padStart(2,"0")}</small>
              <span className="t-rns-journey-sigil">{cleared?<Check aria-hidden="true"/>:!unlocked?<LockKeyhole aria-hidden="true"/>:null}</span>
            </span>
            <span className="t-rns-journey-caption"><span className="t-rns-journey-range">Stages {chapter.range}</span>
              <strong>{chapter.name}</strong>
              <span className="t-rns-journey-state">{!enabled?"Unavailable":!unlocked?"Clear stage "+chapter.origin:cleared?"Cleared":chapter.origin===0?"Start here":"Checkpoint ready"}</span>
              {typeof best==="number"&&best>0?<small className="t-rns-journey-best">{chapter.origin===0?"Full run":"Checkpoint"} best · {best.toLocaleString("en-US")}</small>:null}
            </span>
          </button>
        </li>;
      })}
      </ol>
    </div>
    {opening&&selectedChapter?<div className="t-rns-journey-snapshot" aria-label="Selected opening battlefield">
      <div><span className="t-rns-kicker">Selected · Stage {selected+1}</span><h4>{selectedChapter.name}</h4><p>{opening.name} · {Object.keys(opening.map.paths).length} approach routes</p>
        {typeof selectedBest==="number"&&selectedBest>0?<small>{selected===0?"Full run":"Checkpoint"} best · {selectedBest.toLocaleString("en-US")}</small>:null}</div>
      <svg className="t-rns-journey-map" viewBox={`-0.5 -0.5 ${opening.map.cols} ${opening.map.rows}`} role="img" aria-label="Actual opening battlefield approach routes">
        {Object.entries(opening.map.paths).map(([lane,points])=><polyline key={lane} points={points.map(p=>p.c+","+p.r).join(" ")} fill="none" stroke="currentColor" strokeWidth=".28" strokeLinecap="round" strokeLinejoin="round"/>)}
        <circle cx={opening.map.relay.c} cy={opening.map.relay.r} r=".8" fill="#09131b" stroke="currentColor" strokeWidth=".28"/>
        <rect x={opening.map.relay.c-.3} y={opening.map.relay.r-.3} width=".6" height=".6" fill="currentColor" transform={`rotate(45 ${opening.map.relay.c} ${opening.map.relay.r})`}/>
      </svg>
    </div>:null}
    <footer className="t-rns-course-foot"><RadioTower aria-hidden="true"/><span>{persistent?"Server-confirmed checkpoints and scores. Rewards only on confirmed receipts.":"Session checkpoints and scores. No rewards or account progress."}</span></footer>
  </section>;
}
