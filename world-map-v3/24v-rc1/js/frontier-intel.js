import {projectFrontier,ACCESS_LABELS,attachFrontierProgression} from './progression.js?v=hybrid-front-v1';
import {projectWorldIntel,personalConsequence,contributionText,chronicleLines} from './world-intel.mjs?v=hybrid-front-v1';
const embedded=new URLSearchParams(location.search).get('embedded')==='1';
const QA_PROFILES={}; // QA profiles intentionally excluded from game runtime
const el=(tag,cls,txt)=>{let x=document.createElement(tag);if(cls)x.className=cls;if(txt!=null)x.textContent=txt;return x};
const by=id=>document.getElementById(id);
const stageName={1:'Base',2:'Trained',3:'Signature',4:'Veteran'};
export function makeIntel(onChange,{reviewWarTable,inspectSector}={}){
 let profile=embedded?'game':'neutral',view=projectFrontier(),gameBinding=null;
 const select=by('intel-profile'),summary=by('intel-summary'),consoleBody=by('intel-body'),mode=by('intel-mode');
 const situation=el('section','intel-card world-intel');
 const head=el('h3','intel-caption','SHATTERED FRONT · WORLD INTEL');
 const condition=el('p','intel-empty'), clock=el('p','intel-empty');
 const player=el('p','intel-empty'), availability=el('p','world-intel-availability'), warning=el('p','intel-empty');
 warning.setAttribute('role','status');
 const directive=el('p','world-intel-availability');
 const contribution=el('p','intel-empty');
 const chronicle=el('section','world-intel-chronicle'),chronicleBody=el('div');chronicle.append(el('b','','FACTION CHRONICLE'),chronicleBody);
 const personalRecommendation=el('p','world-intel-availability');
 const footprint=el('div','world-intel-consequence');
 const footprintTitle=el('b','','MY FOOTPRINT · LAST CONFIRMED OPERATION'),footprintOwn=el('p','intel-empty'),footprintShared=el('p','intel-empty'),footprintNote=el('p','intel-empty');
 footprint.append(footprintTitle,footprintOwn,footprintShared,footprintNote);
 const rows=el('div','world-intel-rows'), fast=el('div','world-intel-fast'), cells=new Map();
 const legend=el('details','world-state-legend');legend.append(el('summary','','How to read the battlefield'),el('p','','Neutral: no confirmed influence. One lit section: influence forming. Two lit sections: threshold reached, awaiting resolution. Split faction colours: contested. Painted faction insignia: resolved control. Current influence and held territory can coexist. Select a sector for exact values.'));
 situation.append(head,condition,clock,legend,directive,personalRecommendation,availability,fast,contribution,player,rows,footprint,chronicle,warning);
 const progress=el('div','intel-grid');
 consoleBody.append(situation,progress);
 let progressKey='';
 const write=(node,text)=>{if(node.textContent!==text)node.textContent=text};
 function displayWorld(){
  const model=profile==='game'?projectWorldIntel(view):null;
  situation.hidden=!model;
  if(!model){rows.replaceChildren();fast.replaceChildren();cells.clear();warning.textContent='';return}
  const receipt=personalConsequence(model);
  footprint.hidden=!receipt;
  write(footprintOwn,receipt?.own??'');
  write(footprintShared,receipt?.current??'');
  write(footprintNote,receipt?.note??'');
  const stale=model.status==='last-confirmed';
  write(condition,(stale?'Last confirmed view. ':model.status==='syncing'?'Operations syncing. ':'')+
    'Regional control: '+(model.control??'none'));
  write(clock,model.resolution===null?'Resolution time unconfirmed.':
    (stale?'Last reported resolution: ':'Next resolution: ')+new Date(model.resolution*1000).toISOString().slice(0,16).replace('T',' ')+' UTC');
  write(contribution,contributionText(model));
  chronicle.hidden=!model.legacy;
  const history=chronicleLines(model,t=>new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC');
  const historyKey=JSON.stringify(history);if(chronicleBody.dataset.key!==historyKey){chronicleBody.dataset.key=historyKey;chronicleBody.replaceChildren(...history.map(line=>el('p','intel-empty',line)));}
  write(player,model.pressure===null?'Your Field Ops pressure: unconfirmed':'Your Field Ops pressure: '+model.pressure+'/3');
  directive.hidden=!model.directive;
  write(directive,model.directive?'Shared faction directive (front-wide) · '+model.directive.name+' · '+model.directive.reason:'');
  personalRecommendation.hidden=!model.personalRecommendation;
  write(personalRecommendation,model.personalRecommendation?'Personal recommendation · '+model.personalRecommendation.name+' · Your PvE objective is still open.':'');
  const available=model.sectors.filter(s=>s.isInRotation);
  write(availability,model.status!=='confirmed'?'Current operation availability unconfirmed.':
    available.length?'Available objectives':'No confirmed objectives in this rotation.');
  for(const sector of model.sectors){
   if(!cells.has(sector.id)){
    const article=el('article','world-intel-sector'),label=el('b','',sector.name);
    const objective=el('span','world-intel-objective'),personal=el('span','world-intel-personal'),shared=el('span','');
    const strategy=el('span','world-intel-strategy',sector.strategy);
    const open=el('button','button intel-review','Inspect '+sector.name);
    const shortcut=el('button','button world-intel-quick',sector.name);
    shortcut.setAttribute('aria-label','Inspect available '+sector.name);
    shortcut.type=open.type='button';
    shortcut.onclick=open.onclick=async()=>{
     shortcut.disabled=open.disabled=true;write(warning,'');
     try{if(!await inspectSector?.(sector.id))write(warning,'Could not open this sector. Reopen the map and try again.')}
     catch{write(warning,'Could not open this sector. Try again.')}
     finally{shortcut.disabled=open.disabled=false}
    };
    const visual=el('div','world-intel-votes');article.append(label,visual,objective,strategy,personal,shared,open);rows.append(article);fast.append(shortcut);
    cells.set(sector.id,{article,objective,personal,shared,shortcut,visual});
   }
   const parts=cells.get(sector.id);
   parts.shortcut.hidden=!sector.isInRotation;
   parts.article.dataset.available=String(sector.isInRotation);
   parts.personal.dataset.complete=String(sector.personalComplete);
   const model=sector.presentation,key=JSON.stringify(model);
   if(parts.visual.dataset.key!==key){
    parts.visual.dataset.key=key;parts.visual.replaceChildren(el('b','',model.label));
    const group=el('div','world-intel-tokens');
    for(const v of [...(model.owner?[{...model.owner,owner:true}]:[]),...model.votes]){const token=el('span',v.owner?'world-intel-owner':'world-intel-vote');const icon=el('img');icon.src=v.sigil;icon.alt=v.name;token.style.setProperty('--token-color',v.mapTone||v.color);token.append(icon,el('b','',v.owner?'Owner':v.count+'/2'));group.append(token);}
    parts.visual.append(group);
   }
   write(parts.objective,sector.isInRotation?'Available now · '+sector.goal:stale||model.status==='syncing'?'Current rotation not confirmed.':'Not in the current Field Ops rotation.');
   write(parts.personal,'Your PvE objective: '+(sector.personalComplete?'completed':'not yet completed'));
   write(parts.shared,(stale?'Last confirmed window influence: ':'Window influence: ')+sector.windowInfluence+' · '+sector.control);
  }
  for(const [id,s] of cells)if(!model.sectors.some(sector=>sector.id===id)){s.article.remove();s.shortcut.remove();cells.delete(id)}
 }
 by('frontier-intel').addEventListener('toggle',displayWorld);
 for(const [id,p] of Object.entries(QA_PROFILES)){let o=el('option','',p.label);o.value=id;select.append(o)}
 select.value=profile;
 const display=()=>{
  const game=profile==='game',sample=profile!=='neutral'&&!game;
  mode.textContent=game?'':sample?'QA SNAPSHOT · NOT LIVE':'NO PLAYER DATA';
  mode.classList.toggle('sample',sample);
  summary.textContent=game?(view.shatteredFront?'Current operations and confirmed impact':'Your companion, Pack Mastery, and missions'):sample?QA_PROFILES[profile].label:'Player progression unavailable';
  by('intel-profile').parentElement.hidden=game;by('intel-profile').parentElement.nextElementSibling.hidden=game;
  displayWorld();
  const key=JSON.stringify([profile,view.companion,view.companionKnown,view.mastery,view.operations,view.relayField,view.footprint,!!view.shatteredFront]);
  if(progressKey===key){onChange(view,profile);return;}
  progressKey=key;
  progress.replaceChildren();
  const grid=progress;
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
   if(relay.lastRecovery&&!personalConsequence(projectWorldIntel(view))){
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
  grid.append(ops);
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
