import {CAMPAIGN_ORIGIN_SCENES,type CampaignOriginSceneId} from "../data/campaignOriginNarrative";
import {originMediaEligible} from "../data/campaignOriginAuthority";
import {useBattleStore} from "../store/battleStore";
import {OriginScene} from "./CampaignOrigin";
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
type Entry = {operation:string;scene:SceneId|CampaignOriginSceneId;title:string};
export function CinematicArchive({preview,deadAir}:{preview?:C1Preview|null;deadAir?:C11State|null}){
  const progression=useBattleStore(s=>s.progression);
  const [playing,setPlaying]=useState<Entry["scene"]|null>(null);
  const available:Entry[]=Object.values(CAMPAIGN_ORIGIN_SCENES)
    .filter(scene=>originMediaEligible(progression,scene.id,"archive"))
    .map(scene=>({operation:scene.id.startsWith("O1")?"Broken Signal":"The Dead Relay",scene:scene.id,title:scene.title}));
  if(preview?.eligible&&preview.opened){
    available.push(...catalog.filter(entry=>entry.earned(preview)));
    if(deadAir?.canonicalReport)available.push({operation:"The Silent Route",scene:"dead-air",title:"Dead Air"});
  }
  const opened=playing&&available.some(entry=>entry.scene===playing)?playing:null;
  return <section className="c1v-archive" aria-label="Cinematic Archive">
    <header><span>WAR TABLE / REPLAY</span><h3>Cinematic Archive</h3></header>
    {available.length?<ul>{available.map(entry=><li key={entry.scene}>
      <div><span>{entry.operation}</span><strong>{entry.title}</strong></div>
      <button className="c1v-button c1v-secondary" type="button" aria-label={"Replay "+entry.title}
        onClick={()=>setPlaying(entry.scene)}>Replay</button>
    </li>)}</ul>:<p>Scenes appear here as you unlock them.</p>}
    {opened ? (opened==="arrival" || opened==="record" || opened==="dead-air")
      ?<OP03Cinematic key={opened} scene={opened} onDismiss={()=>setPlaying(null)}/>
      :<OriginScene key={opened} scene={opened} mode="archive" onDone={()=>setPlaying(null)}/>:null}
  </section>;
}
