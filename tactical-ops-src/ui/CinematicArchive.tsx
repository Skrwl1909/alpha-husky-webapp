import {useState} from "react";
import type {C11State} from "../host/campaignC11";
import type {C1Preview} from "../host/campaignC1";
import type {SceneId} from "../data/op03Narrative";
import {OP03Cinematic} from "./OP03Cinematic";

const catalog=[
  {operation:"The Silent Route",scene:"arrival",title:"Cold Approach",earned:(p:C1Preview)=>p.completed>=1},
  {operation:"The Silent Route",scene:"record",title:"Unverified Record",earned:(p:C1Preview)=>p.completed>=2||(p.completed===1&&p.recordAvailable)},
] as const;

/** Archive controls deliberately have no write-capable callbacks. */
export function CinematicArchive({preview,deadAir}:{preview:C1Preview;deadAir?:C11State|null}){
  const [playing,setPlaying]=useState<SceneId|null>(null);
  const available:{operation:string;scene:SceneId;title:string}[]=preview.eligible&&preview.opened
    ?catalog.filter(entry=>entry.earned(preview)):[];
  if(preview.eligible&&preview.opened&&deadAir?.canonicalReport)available.push({operation:"The Silent Route",scene:"dead-air",title:"Dead Air"});
  return <section className="c1v-archive" aria-label="Cinematic Archive">
    <header><span>WAR TABLE / REPLAY</span><h3>Cinematic Archive</h3></header>
    {available.length?<ul>{available.map(entry=><li key={entry.scene}>
      <div><span>{entry.operation}</span><strong>{entry.title}</strong></div>
      <button className="c1v-button c1v-secondary" type="button" aria-label={"Replay "+entry.title}
        onClick={()=>setPlaying(entry.scene)}>Replay</button>
    </li>)}</ul>:<p>Scenes appear here as you unlock them.</p>}
    {playing&&available.some(entry=>entry.scene===playing)
      ?<OP03Cinematic key={playing} scene={playing} onDismiss={()=>setPlaying(null)}/>:null}
  </section>;
}
