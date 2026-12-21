import {projectFrontier,ACCESS_LABELS,attachFrontierProgression} from './progression.js?v=world-reclamation-v1-faction-intel-v1-relay-field-v1';
const embedded=new URLSearchParams(location.search).get('embedded')==='1';
const QA_PROFILES={}; // QA profiles intentionally excluded from game runtime
const el=(tag,cls,txt)=>{let x=document.createElement(tag);if(cls)x.className=cls;if(txt!=null)x.textContent=txt;return x};
const by=id=>document.getElementById(id);
const stageName={1:'Base',2:'Trained',3:'Signature',4:'Veteran'};
export function makeIntel(onChange,{reviewWarTable}={}){
 let profile=embedded?'game':'neutral',view=projectFrontier(),gameBinding=null;
 const select=by('intel-profile'),summary=by('intel-summary'),consoleBody=by('intel-body'),mode=by('intel-mode');
 for(const [id,p] of Object.entries(QA_PROFILES)){let o=el('option','',p.label);o.value=id;select.append(o)}
 select.value=profile;
 const display=()=>{
  const game=profile==='game',sample=profile!=='neutral'&&!game;
  mode.textContent=game?'':sample?'QA SNAPSHOT · NOT LIVE':'NO PLAYER DATA';
  mode.classList.toggle('sample',sample);
  summary.textContent=game?'Your companion, Pack Mastery, and missions':sample?QA_PROFILES[profile].label:'Player progression unavailable';
  by('intel-profile').parentElement.hidden=game;by('intel-profile').parentElement.nextElementSibling.hidden=game;
  consoleBody.replaceChildren();
  const grid=el('div','intel-grid');
  const pet=el('section','intel-card companion-card');pet.append(el('span','intel-caption','EQUIPPED COMPANION'));
  const comp=view.companion;
  if(comp){
   const row=el('div','companion-row');
   if(comp.portrait){let img=el('img','companion-art');img.src='images/companions/'+comp.portrait+'.webp';img.alt='';row.append(img)}
   const label=el('div','');label.append(el('strong','',comp.name),el('small','',comp.level!=null?'Level '+comp.level:'Level unavailable'));row.append(label);pet.append(row)
  }else pet.append(el('p','intel-empty',view.companionKnown?'No equipped companion':'Companion state unavailable'));
  grid.append(pet);
  const pack=el('section','intel-card');pack.append(el('span','intel-caption','PACK MASTERY'));
  if(Object.keys(view.mastery).length)for(const [role,m] of Object.entries(view.mastery)){
   const row=el('div','mastery-row');row.append(el('b','',role),el('span','',stageName[m.stage]+(m.signature?' · '+m.signature:'')+' · '+m.progress+'/8'));
   const steps=el('div','mastery-steps');steps.setAttribute('aria-hidden','true');for(let i=0;i<8;i++)steps.append(el('i',i<m.progress?'filled':''));row.append(steps);pack.append(row)
  }else pack.append(el('p','intel-empty','Saved mastery unavailable'));
  grid.append(pack);
  const ops=el('section','intel-card ops-card');ops.append(el('span','intel-caption','TACTICAL OPS · SAVED MISSIONS'));
  if(view.operations?.length)for(const op of view.operations){
   const row=el('div','op-row');row.append(el('b','',op.name),el('span','op-count',op.missions.filter(m=>m.state==='cleared').length+'/'+op.missions.length+' cleared'));
   const missions=el('div','mission-list');
   for(const m of op.missions){let badge=el('span','mission '+m.state,m.name+' · '+m.state);missions.append(badge)}
   row.append(missions);ops.append(row)
  }else ops.append(el('p','intel-empty',view.operations===null?'Mission history unavailable':'No missions recorded yet'));
  const relay=game?view.relayField:null;
  if(relay){
   const field=el('div','op-row');
   field.append(el('b','','Relay Recovery · Field Ops'));
   if(relay.objective)field.append(el('p','','Available in the current Field Ops rotation. Recover the relay during a signal window.'));
   if(relay.lastRecovery){
    const {before,after}=relay.lastRecovery;
    field.append(el('p','','Last confirmed recovery. Your Field Ops pressure: '+before+' → '+after+'. This result does not change territory control.'));
   }
   ops.append(field);
  }
  if(game&&typeof reviewWarTable==='function'&&(relay?.objective||view.operations?.some(op=>op.missions.some(m=>m.state==='available')))){
   const review=el('button','button intel-review','Review War Table');
   const notice=el('p','intel-empty');notice.setAttribute('role','status');
   review.type='button';
   review.onclick=async()=>{review.disabled=true;notice.textContent='';
    try{if(!await reviewWarTable())notice.textContent='War Table unavailable. Try again.'}
    finally{review.disabled=false}
   };
   ops.append(review,notice);
  }
  grid.append(ops);consoleBody.append(grid);
  onChange(view,profile)
 };
 const choose=id=>{if(gameBinding||!Object.hasOwn(QA_PROFILES,id))return;profile=id;select.value=id;view=projectFrontier(QA_PROFILES[id].snapshot);display()};
 select.onchange=()=>choose(select.value);
 display();
 return {choose,acceptGameView(next){if(!embedded)return;profile='game';view=next;display()},get view(){return view},get profile(){return profile},
  // Production host opt-in, in the authenticated game document only.
  // The static QA page never calls this and never requests game secrets.
  connectGame(host,options){
   gameBinding?.dispose();profile='game';
   gameBinding=attachFrontierProgression(host,{...options,publish:next=>{view=next;display()}});
   return {refresh:()=>gameBinding?.refresh(),dispose:()=>{gameBinding?.dispose();gameBinding=null;view=projectFrontier();display()}};
  }}
}
export function statusText(s){
 if(!s)return 'Unverified';
 const access=(embedded&&s.access==='ready'?'Explore':ACCESS_LABELS[s.access])||'Unverified';
 const parts=[access];if(s.score>=0)parts.push(s.label);if(s.archive)parts.push(s.archive);return parts.join(' · ')
}
export function styleLocation(node,status){
 const tone=status?.score>=60?status.tone:status?.access==='objective'?'objective':status?.tone||'unknown';
 node.dataset.intelTone=tone;node.dataset.access=status?.access||'unknown';
}
