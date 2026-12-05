import {useEffect,useId,useRef,useState} from "react";
import {ArrowRight,Check,Play,RotateCcw,Volume2,VolumeX} from "lucide-react";
import type {StoryLine} from "../data/op03Narrative";

/** Presentation only: no store, mission API, identity or progression access. */
export type CampaignTransmissionProps={
  id:string;
  title:string;
  lines:readonly StoryLine[];
  variant?:"full"|"field";
  autoStart?:boolean;
  replay?:boolean;
  onComplete?:(reason:"complete"|"skip")=>void;
};

const SOUND_KEY="alpha.campaign.transmission.sound";
const SOUND_EVENT="alpha-campaign-transmission-sound";
const readSound=()=>{
  try{return window.localStorage.getItem(SOUND_KEY)==="on";}
  catch{return false;}
};

let channelAudio:AudioContext|null=null;
/** Deliberately quiet, short, generic UI tick, never part of the story audio. */
function playChannelTick(){
  try{
    const Context=window.AudioContext??(window as typeof window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if(!Context)return;
    channelAudio??=new Context();
    const context=channelAudio;
    const sound=()=>{
      if(context.state!=="running")return;
      const osc=context.createOscillator(),level=context.createGain(),t=context.currentTime;
      osc.type="sine";
      osc.frequency.setValueAtTime(465,t);
      osc.frequency.exponentialRampToValueAtTime(350,t+.075);
      level.gain.setValueAtTime(.0001,t);
      level.gain.exponentialRampToValueAtTime(.043,t+.018);
      level.gain.exponentialRampToValueAtTime(.0001,t+.106);
      osc.connect(level);level.connect(context.destination);
      osc.onended=()=>{osc.disconnect();level.disconnect();};
      osc.start(t);osc.stop(t+.11);
    };
    if(context.state==="running")sound();
    else void context.resume().then(sound).catch(()=>{});
  }catch{/* WebViews may not provide audio; reading remains fully available. */}
}

function SpeakerMark({speaker}:{speaker:StoryLine["speaker"]}){
  const [failed,setFailed]=useState(false);
  const asset="/images/tactical_ops/presentation/comms/"+(speaker==="COMMS"?"CO-COM-01.svg":"CO-COM-02.svg");
  if(!failed)return <img className="ctv2-mark" src={asset}
    alt="" aria-hidden="true" onError={()=>setFailed(true)}/>;
  return <svg className="ctv2-mark" aria-hidden="true" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    {speaker==="COMMS"?<>
      <path d="M9 11a10 10 0 0 0 0 14m18-14a10 10 0 0 1 0 14M12 14a6 6 0 0 0 0 8m12-8a6 6 0 0 1 0 8"/>
      <path d="m18 14 4 4-4 4-4-4z"/>
    </>:<>
      <path d="m8 21 10-9 10 9m-16 4 6-5 6 5M8 15v-4h4m16 4v-4h-4"/>
    </>}
  </svg>;
}

const formatLine=(line:number)=>String(line).padStart(2,"0");
function ChannelTitle({title,titleId}:{title:string;titleId:string}){
  return <div className="ctv2-heading">
    <span className="ctv2-tag"><i aria-hidden="true"/>Transmission</span>
    <h3 id={titleId}>{title}</h3>
  </div>;
}
function SignalProgress({at,total}:{at:number;total:number}){
  return <div className="ctv2-progress" role="img" aria-label={`Line ${at+1} of ${total}`}>
    <span className="ctv2-step" aria-hidden="true"><b>{formatLine(at+1)}</b> / {formatLine(total)}</span>
    <span className="ctv2-track" aria-hidden="true">
      {Array.from({length:total},(_,slot)=><i key={slot} data-state={slot===at?"current":slot<at?"read":"ahead"}/>)}
    </span>
  </div>;
}

function TransmissionBody({id,title,lines,variant="full",autoStart=true,replay=true,onComplete}:CampaignTransmissionProps){
  const titleId=useId();
  const [at,setAt]=useState(autoStart?0:-1);
  const [sound,setSound]=useState(readSound);
  const [hasPlayed,setHasPlayed]=useState(autoStart);
  const controls=useRef<HTMLButtonElement>(null);
  const endingFocus=useRef(false);
  // These preferences never affect the current beat, run or Archive.
  useEffect(()=>{
    const sync=(event:Event)=>{
      if(event instanceof CustomEvent&&typeof event.detail==="boolean")setSound(event.detail);
      else setSound(readSound());
    };
    window.addEventListener(SOUND_EVENT,sync);window.addEventListener("storage",sync);
    return()=>{window.removeEventListener(SOUND_EVENT,sync);window.removeEventListener("storage",sync);};
  },[]);
  useEffect(()=>{
    if(endingFocus.current){endingFocus.current=false;controls.current?.focus();}
  },[at]);
  if(!lines.length)return null;
  const line=at>=0?lines[at]:undefined;
  const complete=(reason:"complete"|"skip",focus:boolean)=>{
    setAt(-1);
    endingFocus.current=focus&&replay;
    if(sound)playChannelTick();
    onComplete?.(reason);
  };
  const listen=(focus:boolean)=>{
    endingFocus.current=focus;
    setHasPlayed(true);setAt(0);
    if(sound)playChannelTick();
  };
  const toggleSound=()=>{
    const next=!sound;
    setSound(next);
    try {window.localStorage.setItem(SOUND_KEY,next?"on":"off");}catch{}
    window.dispatchEvent(new CustomEvent(SOUND_EVENT,{detail:next}));
    if(next)playChannelTick();
  };
  if(!line){
    if(!replay&&hasPlayed)return null;
    return <section className={`ctv2 ctv2-${variant} ctv2-rest`} aria-labelledby={titleId} data-campaign-transmission={id}>
      <ChannelTitle title={title} titleId={titleId}/>
      <button type="button" ref={controls} className="ctv2-button ctv2-replay" onClick={e=>listen(e.detail===0)}>
        {hasPlayed?<RotateCcw aria-hidden="true"/>:<Play aria-hidden="true"/>}{hasPlayed?"Replay":"Listen"}
      </button>
    </section>;
  }
  return <section className={`ctv2 ctv2-${variant}`} aria-labelledby={titleId}
    data-campaign-transmission={id} data-speaker={line.speaker}>
    <header className="ctv2-header">
      <ChannelTitle title={title} titleId={titleId}/>
      <SignalProgress at={at} total={lines.length}/>
    </header>
    <div aria-live="polite" aria-atomic="true" className="ctv2-message" lang="en">
      <SpeakerMark key={line.speaker} speaker={line.speaker}/>
      <div className="ctv2-copy">
        <strong>{line.speaker==="COMMS"?"Pack Comms":"Howler"}</strong>
        <p key={at}>{line.en}</p>
      </div>
      <div key={at} className="ctv2-wave" aria-hidden="true"><i/><i/><i/><i/></div>
    </div>
    <footer className="ctv2-actions">
      <button type="button" className="ctv2-button ctv2-sound" aria-pressed={sound} aria-label="Transmission sound" onClick={toggleSound}>
        {sound?<Volume2 aria-hidden="true"/>:<VolumeX aria-hidden="true"/>}Sound {sound?"on":"off"}
      </button>
      <button type="button" className="ctv2-button ctv2-skip" aria-label="Skip transmission" onClick={e=>complete("skip",e.detail===0)}>Skip</button>
      <button type="button" ref={controls} className="ctv2-button ctv2-next" onClick={e=>{
        if(at+1===lines.length){complete("complete",e.detail===0);return;}
        if(sound)playChannelTick();
        setAt(at+1);
      }}>{at+1===lines.length?"Finish":"Next"}{at+1===lines.length?<Check aria-hidden="true"/>:<ArrowRight aria-hidden="true"/>}</button>
    </footer>
  </section>;
}

export function CampaignTransmission(props:CampaignTransmissionProps){
  return <TransmissionBody key={props.id} {...props}/>;
}
