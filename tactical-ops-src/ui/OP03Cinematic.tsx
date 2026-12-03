import {CampaignFilmAccessDenied,loadCampaignFilm} from "../host/cinematicMedia";
import {useEffect,useId,useLayoutEffect,useRef,useState} from "react";
import {CAMPAIGN_LANGUAGE,OP03_SCENES,type SceneId,type StoryCue,type StoryLine} from "../data/op03Narrative";

const ROOT="/images/tactical_ops/presentation/campaign/op03/";
const UI={
  arrival:{number:"01",title:"Cold Approach",poster:"op03-c01-cold-approach.webp"},
  record:{number:"02",title:"Unverified Record",poster:"op03-c02-unverified-record.webp"},
} as const;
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
  const [reading,setReading]=useState(preferStatic);
  const [stage,setStage]=useState<"loading"|"playing"|"paused"|"reading">(reading?"reading":"loading");
  const [fallback,setFallback]=useState("");
  const language=CAMPAIGN_LANGUAGE;
  const [source,setSource]=useState<string|null>(null);
  const [captions,setCaptions]=useState(true);
  const [muted,setMuted]=useState(true);
  const [caption,setCaption]=useState<StoryCue|null>(null);
  const [ready,setReady]=useState(false);
  const {poster,title,number}=UI[scene];
  const data=OP03_SCENES[scene];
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
      node.querySelector<HTMLElement>("[data-op03-skip]")?.focus();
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

  useEffect(()=>{
    if(reading)return;
    let disposed=false;
    let objectUrl:string|undefined;
    void loadCampaignFilm(scene,runId).then(blob=>{
      if(disposed||dismissed.current)return;
      objectUrl=URL.createObjectURL(blob);
      setSource(objectUrl);
    }).catch(error=>{
      if(disposed||dismissed.current)return;
      if(error instanceof CampaignFilmAccessDenied){dismiss();return;}
      readInstead("Video unavailable. The scene is available below.");
    });
    return()=>{disposed=true;if(objectUrl)URL.revokeObjectURL(objectUrl);};
  },[reading,scene,runId]);

  const updateCaption=(time:number)=>{
    const ms=time*1000;
    setCaption(data.cues.find(c=>ms>=c.startMs&&ms<c.endMs)??null);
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
  },[reading,source]);
  useEffect(()=>{
    if(stage!=="loading"||reading)return;
    const timer=window.setTimeout(()=>readInstead("Video did not load. The scene is available below."),6000);
    return()=>window.clearTimeout(timer);
  },[stage,reading]);

  return <dialog ref={dialog} className="c1v-film" data-op03-cinematic={scene} aria-labelledby={titleId}
    onCancel={e=>{e.preventDefault();dismiss();}}>
    <div className="c1v-film-frame">
      <header className="c1v-film-head"><div><p>OPERATION 03 / {number} · THE SILENT ROUTE</p>
        <h2 id={titleId}>{title}</h2></div>
        <button type="button" className="c1v-film-btn" data-op03-skip onClick={dismiss}>{reading?"Continue":"Skip scene"}</button>
      </header>
      <div className="c1v-film-stage" data-reading={reading} data-ready={ready}>
        <img src={ROOT+poster} alt="" aria-hidden="true"/>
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
          <strong>{speaker(caption)}</strong>{caption[language]}</p>:null}
      </div>
      <footer className="c1v-film-foot">
        {!reading&&stage==="loading"?<p className="c1v-film-status" role="status">Loading scene…</p>:null}
        {reading?<div className="c1v-film-read" lang={language}>
          {fallback?<p className="c1v-film-status" role="status" lang="en">{fallback}</p>:null}
          {data.cues.map(c=><p key={c.startMs}><strong>{speaker(c)}</strong>{c[language]}</p>)}
        </div>:null}
        <div className="c1v-film-controls">
          {!reading?<><button type="button" className="c1v-film-btn" onClick={()=>{
            const v=video.current;if(!v)return;
            if(stage==="loading"||!v.paused){activation.current++;v.pause();setStage("paused");}
            else play(v);
          }}>{stage==="paused"?"Play":"Pause"}</button>
          <button type="button" className="c1v-film-btn" aria-pressed={!muted}
            onClick={()=>{const v=video.current;if(v)v.muted=!muted;setMuted(!muted);}}>Sound</button></>:null}
          {!reading?<button type="button" className="c1v-film-btn" aria-pressed={captions}
            onClick={()=>setCaptions(v=>!v)}>Captions</button>:null}
          {!reading?<button type="button" className="c1v-film-btn" onClick={()=>readInstead("")}>Read instead</button>:null}
        </div>
      </footer>
    </div>
  </dialog>;
}
