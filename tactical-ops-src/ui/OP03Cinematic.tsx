import {CampaignFilmAccessDenied,loadCampaignFilm} from "../host/cinematicMedia";
import {useCallback,useEffect,useId,useLayoutEffect,useRef,useState} from "react";
import {ArrowRight,BookOpen,Captions,Pause,Play,SkipForward,Volume2,VolumeX,type LucideIcon} from "lucide-react";
import {CAMPAIGN_LANGUAGE,OP03_SCENES,type SceneId,type StoryCue,type StoryLine} from "../data/op03Narrative";

const ROOT="/images/tactical_ops/presentation/campaign/op03/";
const UI={
  arrival:{number:"01",title:"Cold Approach",poster:"op03-c01-cold-approach.webp"},
  "dead-air":{number:"03",title:"Dead Air",poster:null},
  record:{number:"02",title:"Unverified Record",poster:"op03-c02-unverified-record.webp"},
} as const;
// Protected JSON transfers need the full MP4 before the browser may decode it.
const TRANSFER_TIMEOUT_MS=30_000;
const POSTER_TIMEOUT_MS=12_000;
const DECODE_TIMEOUT_MS=6_000;
const CHROME_IDLE_MS=3_000;
const motionQuery="(prefers-reduced-motion: reduce)";
const preferStatic=()=>window.matchMedia?.(motionQuery).matches??false;

const speaker=(line:StoryLine)=>line.speaker==="COMMS"?"Pack Comms":"Howler";

export function OP03Dialogue({lines}:{lines:readonly StoryLine[]}){
  const language=CAMPAIGN_LANGUAGE;
  return <details className="c1v-radio">
    <summary>Read field dialogue</summary>
    <div lang={language}>{lines.map((line,i)=><p key={i}><strong>{speaker(line)}</strong>{line[language]}</p>)}</div>
  </details>;
}

export function OP03Cinematic({scene,runId,onDismiss}:{scene:SceneId;runId?:string;onDismiss:()=>void}){
  const titleId=useId();
  const dialog=useRef<HTMLDialogElement>(null);
  const video=useRef<HTMLVideoElement>(null);
  const dismissRef=useRef(onDismiss);
  const activation=useRef(0);
  const dismissed=useRef(false);
  const posterUrl=useRef<string|null>(null);
  const [reading,setReading]=useState(preferStatic);
  const [stage,setStage]=useState<"loading"|"playing"|"paused"|"reading">(reading?"reading":"loading");
  const [fallback,setFallback]=useState("");
  const [chrome,setChrome]=useState(true);
  const chromeTimer=useRef<number|undefined>(undefined);
  const canHide=stage==="playing"&&!reading;
  const revealChrome=useCallback(()=>{
    setChrome(true);
    window.clearTimeout(chromeTimer.current);
    if(canHide)chromeTimer.current=window.setTimeout(()=>setChrome(false),CHROME_IDLE_MS);
  },[canHide]);
  useEffect(()=>{
    revealChrome();
    return()=>window.clearTimeout(chromeTimer.current);
  },[revealChrome]);
  const language=CAMPAIGN_LANGUAGE;
  const [source,setSource]=useState<string|null>(null);
  const [captions,setCaptions]=useState(true);
  const [muted,setMuted]=useState(true);
  const [caption,setCaption]=useState<StoryCue|null>(null);
  const [ready,setReady]=useState(false);
  const {poster,title,number}=UI[scene];
  const [mediaCues,setMediaCues]=useState<StoryCue[]>([]);
  const [mediaPoster,setMediaPoster]=useState<string|null>(null);
  const cues=scene==="dead-air"?mediaCues:OP03_SCENES[scene].cues;
  dismissRef.current=onDismiss;

  const dismiss=()=>{
    if(dismissed.current)return;
    dismissed.current=true;
    activation.current++;
    video.current?.pause();
    dialog.current?.close?.();
    dismissRef.current();
  };
  useLayoutEffect(()=>{
    const node=dialog.current;
    const previous=document.activeElement;
    try{
      if(!node?.showModal)throw new Error("modal unavailable");
      if(!node.open)node.showModal();
      node.querySelector<HTMLElement>(".c1v-film-head h2")?.focus({preventScroll:true});
    }catch{dismissRef.current();}
    return()=>{
      if(node?.open)node.close();
      if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true});
    };
  },[]);

  const readInstead=(reason:string)=>{
    activation.current++;
    video.current?.pause();
    setCaption(null);setFallback(reason);setReading(true);setStage("reading");
  };
  useEffect(()=>{
    const mq=window.matchMedia?.(motionQuery);
    const changed=()=>{if(mq?.matches)readInstead("");};
    mq?.addEventListener?.("change",changed);
    return()=>mq?.removeEventListener?.("change",changed);
  },[]);

  useEffect(()=>()=>{if(posterUrl.current)URL.revokeObjectURL(posterUrl.current);},[]);
  useEffect(()=>{
    if(reading&&(scene!=="dead-air"||posterUrl.current))return;
    let disposed=false;
    let filmUrl:string|null=null;
    const timer=window.setTimeout(()=>{
      disposed=true;
      if(reading)setFallback("Scene details could not load. Return to the War Table and try again.");
      else readInstead("Video download timed out. Try the static scene instead.");
    },reading?POSTER_TIMEOUT_MS:TRANSFER_TIMEOUT_MS);
    void loadCampaignFilm(scene,runId,reading).then(media=>{
      if(disposed||dismissed.current)return;
      if(media.poster){
        posterUrl.current=URL.createObjectURL(media.poster);
        setMediaPoster(posterUrl.current);
      }
      if(media.cues)setMediaCues(media.cues);
      if(media.film){
        filmUrl=URL.createObjectURL(media.film);
        setSource(filmUrl);
      }
    }).catch(error=>{
      if(disposed||dismissed.current)return;
      if(error instanceof CampaignFilmAccessDenied){dismiss();return;}
      if(reading){setFallback("Scene unavailable. Return to the War Table and try again.");return;}
      readInstead("Video unavailable. Try the static scene instead.");
    }).finally(()=>window.clearTimeout(timer));
    return()=>{disposed=true;window.clearTimeout(timer);if(filmUrl)URL.revokeObjectURL(filmUrl);};
  },[reading,scene,runId]);

  const updateCaption=(time:number)=>{
    const ms=time*1000;
    setCaption(cues.find(c=>ms>=c.startMs&&ms<c.endMs)??null);
  };
  function play(v:HTMLVideoElement){
    const token=++activation.current;
    setStage("loading");
    v.play().catch(()=>{
      if(activation.current===token&&!dismissed.current)readInstead("Video could not play. The scene is available below.");
    });
  }
  useEffect(()=>{
    const v=video.current;
    if(!v||reading)return;
    v.muted=true;
    play(v);
    let frame:number|undefined;
    let done=false;
    if(v.requestVideoFrameCallback){
      const onFrame:VideoFrameRequestCallback=(_now,metadata)=>{
        if(done)return;
        updateCaption(metadata.mediaTime);
        frame=v.requestVideoFrameCallback(onFrame);
      };
      frame=v.requestVideoFrameCallback(onFrame);
    }
    const onHide=()=>{if(document.hidden){activation.current++;v.pause();setStage("paused");}};
    document.addEventListener("visibilitychange",onHide);
    return()=>{
      done=true;activation.current++;v.pause();
      if(frame!==undefined)v.cancelVideoFrameCallback?.(frame);
      document.removeEventListener("visibilitychange",onHide);
    };
  },[reading,source,cues]);
  useEffect(()=>{
    if(stage!=="loading"||reading||!source)return;
    const timer=window.setTimeout(()=>readInstead("Video could not start. Try the static scene instead."),DECODE_TIMEOUT_MS);
    return()=>window.clearTimeout(timer);
  },[stage,reading,source]);

  const icon=(Icon:LucideIcon)=><Icon size={19} strokeWidth={1.7} aria-hidden="true" focusable="false"/>;
  const advance=reading?"Continue":"Skip scene";
  return <dialog ref={dialog} className="c1v-film" data-op03-cinematic={scene} aria-labelledby={titleId}
    data-reading={reading} data-chrome={!canHide||chrome}
    onPointerDown={revealChrome} onPointerMove={e=>{if(e.pointerType==="mouse")revealChrome();}}
    onFocusCapture={revealChrome} onKeyDownCapture={revealChrome}
    onCancel={e=>{e.preventDefault();dismiss();}}>
    <div className="c1v-film-frame">
      <header className="c1v-film-head"><div><p>OPERATION 03 / {number} · THE SILENT ROUTE</p>
        <h2 id={titleId} tabIndex={-1}>{title}</h2></div>
        <button type="button" className="c1v-film-btn" data-op03-skip aria-label={advance} title={advance} onClick={dismiss}>
          {reading?<>{icon(ArrowRight)}<span>Continue</span></>:icon(SkipForward)}
        </button>
      </header>
      <div className="c1v-film-stage" data-reading={reading} data-ready={ready}>
        {mediaPoster||poster?<img src={mediaPoster??ROOT+poster} alt="" aria-hidden="true"/>:null}
        {!reading&&source?<video ref={video} src={source} playsInline muted={muted}
          preload="auto" aria-label={title+" cinematic"}
          onPlaying={()=>{setReady(true);setStage("playing");}}
          onWaiting={()=>setStage("loading")}
          onPause={()=>{if(!video.current?.ended)setStage("paused");}}
          onTimeUpdate={e=>updateCaption(e.currentTarget.currentTime)}
          onSeeked={e=>updateCaption(e.currentTarget.currentTime)}
          onEnded={dismiss}
          onError={()=>readInstead("Video unavailable. The scene is available below.")}/>:null}
        {!reading&&captions&&caption?<p className="c1v-film-caption" lang={language} data-op03-caption>
          <strong>{speaker(caption)}</strong><span>{caption[language]}</span></p>:null}
      </div>
      <footer className="c1v-film-foot">
        {!reading&&stage==="loading"?<p className="c1v-film-status" role="status">{source?"Starting video…":"Downloading scene…"}</p>:null}
        {reading?<div className="c1v-film-read" lang={language}>
          {fallback?<p className="c1v-film-status" role="status" lang="en">{fallback}</p>:null}
          {!fallback&&scene==="dead-air"&&!mediaPoster?<p className="c1v-film-status" role="status">Loading scene details…</p>:null}
          {cues.map(c=><p key={c.startMs}><strong>{speaker(c)}</strong>{c[language]}</p>)}
        </div>:null}
        <div className="c1v-film-controls">
          {!reading&&source?<><button type="button" className="c1v-film-btn" aria-label={stage==="paused"?"Play":"Pause"} title={stage==="paused"?"Play":"Pause"} onClick={()=>{
            const v=video.current;if(!v)return;
            if(stage==="loading"||!v.paused){activation.current++;v.pause();setStage("paused");}
            else play(v);
          }}>{icon(stage==="paused"?Play:Pause)}</button>
          <button type="button" className="c1v-film-btn" aria-label="Sound" title={muted?"Turn sound on":"Mute sound"} aria-pressed={!muted}
            onClick={()=>{const v=video.current;if(v)v.muted=!muted;setMuted(!muted);}}>{icon(muted?VolumeX:Volume2)}</button></>:null}
          {!reading?<button type="button" className="c1v-film-btn" aria-label="Captions" title="Captions" aria-pressed={captions}
            onClick={()=>setCaptions(v=>!v)}>{icon(Captions)}</button>:null}
          {!reading?<button type="button" className="c1v-film-btn" aria-label="Read instead" title="Read instead" onClick={()=>readInstead("")}>{icon(BookOpen)}</button>:null}
        </div>
      </footer>
    </div>
  </dialog>;
}
