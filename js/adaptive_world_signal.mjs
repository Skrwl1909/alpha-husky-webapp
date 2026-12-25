// Read-only Home presentation. All settlement and sector semantics remain server owned.
import {parseFront,factionAppearance,territoryPlaces} from '../world-map-v3/24v-rc1/js/shattered-front.js?v=hybrid-front-v1-runtime1';
import {projectWorldIntel,factionDirectiveContext} from '../world-map-v3/24v-rc1/js/world-intel.mjs?v=hybrid-front-v1';
const DAY=86400;
const recent=(t,now)=>Number.isSafeInteger(t)&&t>0&&t<=now&&now-t<2*DAY;
const date=t=>new Date(t*1000).toISOString().slice(0,10);
export function resolveAdaptiveSignal({objective,front,faction,now=Date.now()/1000}={}){
  // Do not let a secondary signal outrank unresolved onboarding/resume.
  if(!objective?.confirmed)return null;
  if(['onboarding','resume'].includes(objective.kind))return {kind:objective.kind,kicker:objective.kind==='resume'?'SAVED OPERATION':'YOUR JOURNEY',title:objective.title,detail:objective.detail,action:objective.label,route:'objective',destination:objective.destination};
  const appearance=factionAppearance(faction);
  const intel=appearance&&projectWorldIntel({shatteredFront:front},now);
  if(intel?.status==='confirmed'){
    const own=intel.legacy?.footprint;
    // Current-window quota belongs to the authenticated server contract.
    // A historical footprint can describe a recorded operation, not present eligibility.
    const used=intel.contribution?.used===true;
    const record=intel.legacy?.chronicle?.find(r=>recent(r.resolvedAt,now)&&r.outcome==='captured'&&r.owner===faction);
    if(own?.recordedFaction===faction&&own.recordedAt<=now&&now-own.recordedAt<1800&&own.recordedVote===true){
      return {kind:'personal',kicker:'MY FOOTPRINT',title:territoryPlaces[own.id]?.name+' · Contribution recorded',detail:'Your confirmed operation supported '+appearance.name+' · '+date(own.recordedAt),action:'View Front',route:'front',appearance};
    }
    // Archive is historical, dated, and shown only briefly after verified resolution.
    if(record)return {kind:'legacy',kicker:'FACTION CHRONICLE',title:territoryPlaces[record.sector].name+' secured',detail:appearance.name+' · Resolved '+date(record.resolvedAt),action:'View Chronicle',route:'chronicle',appearance};
    const s=intel.sectors.find(row=>row.id===intel.directive?.id);
    const ctx=factionDirectiveContext(intel,faction);
    if(s?.isInRotation&&ctx){
      const ownTally=ctx.tally;
      const hasPersonal=!s.personalComplete;
      const eligiblePersonal=hasPersonal&&objective.world?.sector===s.id&&objective.world.kind==='personal';
      // No empty neutral notification for a player who has nothing new to do.
      if(s.state!=='neutral'||hasPersonal||ownTally>0){
        let detail;
        if(ownTally>=ctx.cap)detail='Threshold reached · control resolves at window end.';
        else if(used)detail=eligiblePersonal?'Your window contribution recorded · personal objective open.':'Your window contribution recorded · view personal objectives.';
        else if(s.state==='contested')detail='Contested · review the faction situation and available operations.';
        else if(s.owner)detail=s.control+' · window influence is separate.';
        else if(ownTally===1)detail=intel.contribution?.used===false?'One more faction contribution reaches the threshold.':'Faction needs one more contribution · your eligibility is unconfirmed.';
        else detail=eligiblePersonal?'Personal objective available · review the operation.':hasPersonal?'Personal objective not yet completed · inspect the sector.':'Review the current faction situation.';
        return {kind:'frontier',kicker:'SHATTERED FRONT',title:s.name+' · '+appearance.name+' '+ownTally+'/'+ctx.cap,detail,action:'View Front',route:'front',appearance};
      }
    }
  }
  if(objective.kind==='lunar')return {kind:'lunar',kicker:'BLOOD MOON',title:objective.title,detail:objective.detail,action:objective.label,route:'objective'};
  return null;
}
export function createSignalReader(read,{ttl=30000,clock=Date.now}={}){
  let account=null,entry=null,flight=null,epoch=0;
  function clear(next){if(account!==next){account=next;entry=null;flight=null;epoch++;}}
  return {clear,async get(scope,{force=false}={}){
    clear(scope);if(!scope)return null;
    if(flight)return flight;
    if(!force&&entry&&clock()-entry.at<ttl)return entry.value;
    const current=epoch;
    flight=Promise.resolve().then(read).then(raw=>{
      let parsed=null;try{parsed=parseFront(raw);}catch(_){}
      if(current!==epoch)return null;
      const denied=[401,403].includes(raw?.status)||["unauthorized","forbidden"].includes(raw?.code);
      const absent=raw?.schema==="shattered-front.v1"&&raw.available===false;
      const old=entry?.value;
      if(denied||absent)entry={at:clock(),value:null};
      else if(parsed&&!parsed.syncPending&&(!old||!Number.isSafeInteger(old.resolution)||parsed.resolution>=old.resolution))entry={at:clock(),value:parsed};
      else if(old)entry={at:clock(),value:{...old,stale:true,syncPending:!!parsed?.syncPending}};
      else entry={at:clock(),value:parsed};
      return entry.value;
    },err=>{if(current!==epoch)return null;const denied=[401,403].includes(err?.status)||["unauthorized","forbidden"].includes(err?.code);entry={at:clock(),value:!denied&&entry?.value?{...entry.value,stale:true}:null};return entry.value;}).finally(()=>{if(current===epoch)flight=null;});
    return flight;
  }};
}

// One presentation component, one read per relevant Home visit (coalesced).
export function mountAdaptiveSignal(root,host=window){
  const node=root.querySelector('[data-adaptive-signal]');
  if(!node)return null;
  const getScope=()=>{
    const record=host.AHPlayerIdentity?.currentRecord?.();
    if(!record)return null;
    const session=host.__ahAlphaAccountSession, tg=host.Telegram?.WebApp;
    const token=session?.sessionToken||session?.session_token||tg?.initData;
    return token?String(token)+':'+String(tg?.initDataUnsafe?.user?.id??''):null;
  };
  const getFaction=()=>{
    const r=host.AHPlayerIdentity?.currentRecord?.();
    return host.FactionIdentity?.get(r?.faction??r?.faction_key??r?.factionKey)?.slug??null;
  };
  const getObjective=()=>host.StoryDelivery?.hubAdaptiveContext?.()??{confirmed:false};
  const heroShown=()=>root.dataset.open==='1'&&root.dataset.homeView==='hero'&&!root.inert&&host.document.visibilityState!=='hidden';
  const heroVisible=()=>host.navigator.onLine!==false&&heroShown();
  let version=0,current=null,signature='',displayScope=null,expiry=null,currentResolution=null;
  const reader=createSignalReader(()=>{
    const confirmed=host.CTA?.getWorldProjection?.();
    if(confirmed)return confirmed;
    const api=host.apiPost||host.S?.apiPost||host.AH?.apiPost;
    return typeof api==='function'?api('/webapp/tactical-foundation/shattered-front',{}):null;
  });
  function paint(view){
    const key=JSON.stringify(view);current=view;
    if(signature===key)return;signature=key;
    node.hidden=!view;
    node.dataset.kind=view?.kind??'calm';
    if(!view){node.querySelector('img').removeAttribute('src');return;}
    const mark=node.querySelector('img'),identity=host.FactionIdentity?.get(getFaction());
    mark.hidden=!view.appearance;
    if(view.appearance){mark.src=identity?.icon40??view.appearance.sigil;node.style.setProperty('--aws-accent',identity?.color??view.appearance.color);}
    else {mark.removeAttribute('src');node.style.removeProperty('--aws-accent');}
    for(const k of ['kicker','title','detail','action'])node.querySelector('[data-aws-'+k+']').textContent=view[k]??'';
  }
  async function refresh(force=false){
    host.clearTimeout(expiry);expiry=null;
    const seq=++version,scope=getScope(),faction=getFaction(),objective=getObjective();
    const nextScope=scope?scope+':'+(faction||'unbound'):null;
    reader.clear(nextScope);if(displayScope!==nextScope){displayScope=nextScope;currentResolution=null;paint(null);}
    if(!scope||!objective.confirmed){currentResolution=null;paint(null);return;}
    if(!heroShown())return;
    // Keep the last confirmed urgent signal on screen while a read is pending.
    // Offline / actual failure is identified, and an action still revalidates.
    if(host.navigator.onLine===false){
      if(current?.appearance&&currentResolution<=Date.now()/1000){paint(null);return;}
      if(current)paint({...current,detail:'Last confirmed · connection unavailable'});
      if(current?.appearance&&currentResolution>Date.now()/1000)expiry=host.setTimeout(()=>{if(seq===version){currentResolution=null;paint(null);}},Math.min(2147483647,Math.max(1,currentResolution*1000-Date.now())));
      return;
    }
    const urgent=resolveAdaptiveSignal({objective,faction});
    if(urgent&&urgent.kind!=='lunar'){currentResolution=null;paint(objective.freshness==='stale'?{...urgent,detail:'Last confirmed · review when connected'}:urgent);return;}
    if(!faction){currentResolution=null;paint(urgent);return;}
    // Refreshing alone does not change the confirmed display.
    const canonical=host.CTA?.getWorldProjection?.();
    const front=await reader.get(nextScope,{force:force||!!canonical});
    if(seq!==version||scope!==getScope()||faction!==getFaction()||!heroShown())return;
    const nextObjective=getObjective();
    if(front&&(front.stale||front.syncPending)&&current?.appearance&&currentResolution>Date.now()/1000&&nextObjective.confirmed&&!['resume','onboarding'].includes(nextObjective.kind)){
      paint({...current,detail:'Last confirmed situation · awaiting refresh'});
    }else {currentResolution=front?.resolution??null;paint(resolveAdaptiveSignal({objective:nextObjective,front,faction}));}
    // A one-shot expiry hides a resolved/expired window; it does not poll.
    if(currentResolution>Date.now()/1000&&current?.appearance)
      expiry=host.setTimeout(()=>{if(seq===version){currentResolution=null;paint(null);}},Math.min(2147483647,Math.max(1,currentResolution*1000-Date.now())));
  }
  let opening=false;
  node.querySelector('button').addEventListener('click',async()=>{
    if(opening||!heroVisible()||!current)return;
    const view=current,scope=getScope(),faction=getFaction();
    opening=true;
    try{
      if(view.route==='objective'){
        // Reuse the same canonical action, never imitate its side effects.
        const fresh=getObjective();
        if(!fresh.confirmed||fresh.kind!==view.kind){void refresh();return;}
        if(view.kind==='resume'){
          if(fresh.destination!==view.destination)return;
          await host.StoryDelivery?.openAdaptiveResume?.(view.destination,()=>scope===getScope()&&heroVisible());
        }else{
          await host.StoryDelivery?.openAdaptiveObjective?.(view.kind,()=>scope===getScope()&&heroVisible());
        }
      }else{
        if(scope!==getScope()||faction!==getFaction()||!host.FactionHQ?.open)return;
        // Existing authenticated HQ handles membership and native Back.
        await host.FactionHQ.open();
        if(scope!==getScope()||faction!==getFaction()||!host.document.body.classList.contains('hq-open'))return;
        host.FactionHQ._switchView('front');
        // Chronicle is in the existing FRONT. No second history UI.
        if(view.route==='chronicle'){
          const seek=()=>{const el=[...host.document.querySelectorAll('.lwr-footprint small')].find(x=>x.textContent.startsWith('FACTION CHRONICLE'));if(el&&!el.parentElement.hidden){el.scrollIntoView({block:'start'});return true;}return false;};
          if(!seek()){
            const ob=new MutationObserver(()=>{if(seek()||!host.document.body.classList.contains('hq-open'))ob.disconnect();});
            ob.observe(host.document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
            host.setTimeout(()=>ob.disconnect(),3000);
          }
        }
      }
    }catch(_){host.toast?.('Unable to open this activity. Please try again.');}finally{opening=false;}
  });
  const update=()=>{void refresh();};
  host.StoryDelivery?.subscribe?.(update);
  ['ah:profile-updated','ah:session-state-changed','ah:lunar-state-changed'].forEach(e=>host.addEventListener(e,update));
  ['ah:hero-return','online'].forEach(e=>host.addEventListener(e,()=>{void refresh(true);}));
  host.addEventListener('offline',()=>{void refresh();});
  host.document.addEventListener('visibilitychange',()=>{if(host.document.visibilityState==='visible')void refresh(true);});
  const observer=new MutationObserver(update);
  observer.observe(root,{attributes:true,attributeFilter:['data-home-view','data-open','inert']});
  return {refresh};
}
