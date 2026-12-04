import {CAMPAIGN_ORIGIN_SCENES,type CampaignOriginSceneId} from "../data/campaignOriginNarrative";
import {originMediaEligible} from "../data/campaignOriginAuthority";
import {useBattleStore} from "../store/battleStore";
import {OriginScene} from "./CampaignOrigin";
import {useEffect,useState} from "react";
import {loadC11State,type C11State} from "../host/campaignC11";
import {loadC1Preview,type C1Preview} from "../host/campaignC1";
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
  const offer=progression?.campaignC1Preview;
  const [readback,setReadback]=useState<{
    offer:typeof offer;preview:C1Preview|null;deadAir:C11State|null;
  }|null>(null);
  const [playing,setPlaying]=useState<Entry["scene"]|null>(null);
  // Legacy is a distinct War Table tab. Do not require a visit to Campaign to
  // hydrate its archive. Reads use the same server projections as the operation.
  useEffect(()=>{
    if(preview!==undefined||!offer)return;
    let active=true;
    void (async()=>{
      const current=await loadC1Preview().catch(()=>null);
      if(!active)return;
      setReadback({offer,preview:current,deadAir:null});
      if(current?.eligible&&current.opened&&current.completed===2){
        const report=await loadC11State().catch(()=>null);
        if(active)setReadback({offer,preview:current,deadAir:report});
      }
    })();
    return()=>{active=false;};
  },[offer,preview]);
  const current=offer&&readback?.offer===offer?readback:null;
  const op03=preview!==undefined?preview:current?.preview;
  const report=deadAir!==undefined?deadAir:current?.deadAir;
  const available:Entry[]=Object.values(CAMPAIGN_ORIGIN_SCENES)
    .filter(scene=>originMediaEligible(progression,scene.id,"archive"))
    .map(scene=>({operation:scene.id.startsWith("O1")?"Broken Signal":"The Dead Relay",scene:scene.id,title:scene.title}));
  if(op03?.eligible&&op03.opened){
    available.push(...catalog.filter(entry=>entry.earned(op03)));
    if(report?.canonicalReport)available.push({operation:"The Silent Route",scene:"dead-air",title:"Dead Air"});
  }
  const opened=playing&&available.some(entry=>entry.scene===playing)?playing:null;
  return <section className="c1v-archive" aria-label="Cinematic Archive">
    <header><h3>Cinematic Archive</h3></header>
    {available.length?<ul>{available.map(entry=><li key={entry.scene}>
      <div><span>{entry.operation}</span><strong>{entry.title}</strong></div>
      <button className="c1v-button c1v-secondary" type="button" aria-label={"Replay "+entry.title}
        onClick={()=>setPlaying(entry.scene)}>Replay</button>
    </li>)}</ul>:<p>{offer&&preview===undefined&&!current?"Checking for unlocked scenes…":
      offer&&preview===undefined&&!current?.preview?"Could not check for unlocked scenes. Open the archive again to retry.":"Scenes appear here as you unlock them."}</p>}
    {opened ? (opened==="arrival" || opened==="record" || opened==="dead-air")
      ?<OP03Cinematic key={opened} scene={opened} onDismiss={()=>setPlaying(null)}/>
      :<OriginScene key={opened} scene={opened} mode="archive" onDone={()=>setPlaying(null)}/>:null}
  </section>;
}
