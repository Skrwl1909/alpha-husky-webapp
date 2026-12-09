const setupPanel = document.querySelector('#setup'), fight = document.querySelector('#fight'), report = document.querySelector('#report');
const notice = document.querySelector('#notice');
const SESSION = 'alpha-arena-isolated-v1';
const local = (()=>{try{return JSON.parse(sessionStorage.getItem(SESSION)||'{}')||{};}catch{return {};}})();
const invite = new URLSearchParams(location.hash.slice(1)).get('invite') || local.invite;
let catalog, match, chosen='move', locked=false, setupDraft;
const roleSkills = {feral:'Brace', trickster:'Hamstring', mystic:'Dampen'};
const abbreviations = {alpha:'A',companion:'P',ranged:'C',skirmisher:'C',support:'S'};
const LIMIT=4000;
function E(type, attrs={}, ...children) {
  const el=document.createElement(type);
  for(const [k,v] of Object.entries(attrs)) {
    if(k==='className')el.className=v; else if(k==='text')el.textContent=v; else if(k==='onClick')el.addEventListener('click',v); else if(v!==null && v!==false && v!==undefined)el.setAttribute(k,v===true?'':v);
  }
  el.append(...children);
  return el;
}
function button(text, fn, extra={}) {return E('button',{type:'button',text,onClick:fn,...extra})}
function announce(message='',isError=false){notice.textContent=message;notice.dataset.error=String(isError);}
function remember(){try{sessionStorage.setItem(SESSION,JSON.stringify({invite,id:match?.id,setup:setupDraft}));}catch{/* Nonessential when storage is blocked. */}}
async function api(path, data){
  if(!invite)throw Error('Open the complete invite address from your QA host.');
  const response = await fetch(path,{headers:{'x-arena-invite':invite,...(data&&{'Content-Type':'application/json'})},...(data&&{method:'POST',body:JSON.stringify(data)}),signal:AbortSignal.timeout(LIMIT)});
  const result=await response.json();
  if(!response.ok){const error=Error(result.error||'QA host returned an error');error.status=response.status;throw error;}
  return result;
}
function idFor(list,key){return list.find(v=>v.id===key);}
function titleFor(list,key){return idFor(list,key)?.name??key;}
function defaults(){
  return {playerBuild:'reach',enemyBuild:'control',playerRole:'feral',enemyRole:'mystic',objective:'elimination',side:'west',...local.setup,...setupDraft};
}
function field(title, field, options, draft, onChange) {
  const select=E('select',{'aria-label':title,name:field},...options.map(({id,name})=>E('option',{value:id,text:name})));
  select.value=draft[field]; select.addEventListener('change',()=>{draft[field]=select.value;onChange();remember();});
  return E('label',{text:title},select);
}
function card(title, b, r, visualRole) {
  const build=idFor(catalog.builds,b), role=idFor(catalog.roles,r);
  const art=artFor({role:'companion',team:visualRole==='enemy'?'enemy':'ally'}, r);
  return E('article',{},E('span',{className:'eyebrow',text:title}),E('h3',{text:build?.name??b}),
    E('p',{text:build?.summary??''}),
    E('div',{className:'setup-companion'},...(art?[E('img',{src:art,alt:''})]:[]),E('strong',{text:`${role?.name??r} · ${roleSkills[r]}`})),E('p',{text:role?.summary??''}));
}
function renderSetup(){
  setupPanel.hidden=false;fight.hidden=true;report.hidden=true;
  setupDraft=defaults();
  const cards=E('div',{className:'buildcards'});
  const objectiveHint=E('p');
  let previewRevision=0;
  const refreshCards=()=>{
    cards.replaceChildren(card('Your frozen build',setupDraft.playerBuild,setupDraft.playerRole,'ally'),card('Frozen AI opponent',setupDraft.enemyBuild,setupDraft.enemyRole,'enemy'));
    objectiveHint.textContent=idFor(catalog.objectives,setupDraft.objective)?.summary??'';
    const rev=++previewRevision;
    api('/api/preview', {...setupDraft}).then(lineups=>{
      if(rev!==previewRevision||setupPanel.hidden)return;
      for(const [i,side] of ['ally','enemy'].entries()){
        const list=E('ul',{className:'lineup'},...lineups[side].map(u=>E('li',{},E('b',{text:u.name}),E('span',{text:`${u.hp} HP · ${u.spd} SPD`}),E('small',{text:u.skills.map(x=>x.name).join(' / ')}))));
        cards.children[i].append(list);
      }
    }).catch(()=>{if(rev===previewRevision&&!setupPanel.hidden)announce('Lineup preview is temporarily unavailable. Retry by changing a selection.',true)});
  };
  const sideOptions=[{id:'west',name:'West'},{id:'east',name:'East'}];
  const ready=button('Deploy',async()=>{
    if(locked)return;
    locked=true;ready.disabled=true;announce('Preparing the isolated duel…');
    try{match=await api('/api/start',setupDraft);locked=false;chosen='move';remember();announce('Your move.');renderMatch();scrollTo({top:0,behavior:'instant'});}
    catch(e){announce(e.message,true);}
    finally{locked=false;ready.disabled=false;}
  },{className:'primary'});
  const draft=setupDraft;
  setupPanel.replaceChildren(E('div',{className:'section'},E('h2',{text:'Prepare a match'}),
    E('div',{className:'fieldrow'},field('Your build','playerBuild',catalog.builds,draft,refreshCards),field('AI build','enemyBuild',catalog.builds,draft,refreshCards)),
    E('div',{className:'fieldrow'},field('Your companion','playerRole',catalog.roles,draft,refreshCards),field('AI companion','enemyRole',catalog.roles,draft,refreshCards)),
    cards,
    E('div',{className:'fieldrow'},field('Win condition','objective',catalog.objectives,draft,refreshCards),field('Your starting side','side',sideOptions,draft,refreshCards)),objectiveHint,
    E('div',{className:'actions'},ready,...(match&&!match.result?[button('Resume this match',()=>{renderMatch();scrollTo({top:0,behavior:'instant'});},{className:'quiet'})]:[]))));
  refreshCards();
}
function artFor(u, runRole){
  if(u.role==='companion')return runRole==='feral'?'/art/feral.webp':runRole==='mystic'?'/art/mystic.webp':null;
  if(u.role==='alpha')return '/art/alpha.webp';
  if(u.role==='support')return '/art/shadow.png';
  return '/art/cnc.webp';
}
const keyOf = (c,r)=>`${c},${r}`;
const isPlayer=u=>u.team==='ally';
const cleanName=u=>String(u?.name??'Unknown unit').replace(/^(AI|Enemy) /i,'');
function labelUnit(u){return `${cleanName(u)} · ${isPlayer(u)?'You':'AI'}`;}
function statusLabel(status){return Array.isArray(status)?status.filter(Boolean).map(x=>x.type??x.id).filter(Boolean).join(', '):'';}
function describeEntry(row) {
  if(typeof row==='string')return row;
  if(row?.summary||row?.text||row?.label)return row.summary||row.text||row.label;
  const actor=match.battle.units.find(u=>u.id===row.actorId);
  const name=match.lineups?.[actor?.team]?.find(u=>u.role===actor?.role)?.skills?.find(x=>x.id===row.skillId)?.name;
  const effects=(row.events??[]).filter(e=>['status','damage','heal','defeat','ticker'].includes(e.type)).map(e=>{
    const u=match.battle.units.find(x=>x.id===e.unitId),target=u?labelUnit(u):null;
    return [e.text??(e.type==='damage'?`${e.amount} damage`:e.type==='heal'?String(e.amount)+' healing':e.type),target].filter(Boolean).join(' on ');
  });
  return [row.round&&`R${row.round}`,actor&&labelUnit(actor),name??row.skillId??row.command,...effects].filter(Boolean).join(' · ')||'Recorded turn';
}
function latestEvent(){
  const row=match.log.filter(row=>row.events?.some(e=>['damage','heal','status','defeat','ticker'].includes(e.type))).at(-1);
  if(!row)return 'No recorded hit yet.';
  const good=row.events.filter(e=>['damage','heal','status','defeat','ticker'].includes(e.type));
  return [...new Set(good.map(e=>e.text??(e.type==='damage'?`${e.amount} damage`:null)).filter(Boolean))].join(' · ')||'Outcome recorded.';
}
function scoreLine(score) {
  if(!score)return '';
  if(Array.isArray(score))return score.join(' : ');
  if(typeof score==='object')return `Relay  You ${score.player??score.ally??score.west??0} : ${score.enemy??score.east??0} AI`;
  return `Relay ${score}`;
}
function targetDescription(action,units){
  if(action.type==='move')return `Column ${action.c+1}, row ${action.r+1}`;
  if(action.targetId){const u=units.find(x=>x.id===action.targetId);return u?labelUnit(u):action.targetId;}
  if(action.c!==undefined)return `Column ${action.c+1}, row ${action.r+1}`;
  return 'Confirm';
}
function renderSquad(team,title){
  const row=u=>E('li',{className:u.defeated?'out':''},E('b',{text:cleanName(u)}),
    E('span',{text:u.defeated?'Out':`${u.hp}/${u.maxHp} HP`,'aria-label':statusLabel(u.statuses)||null}));
  return E('article',{},E('h3',{text:title}),E('ul',{},...match.battle.units.filter(u=>u.team===team).map(row)));
}
function renderBoard(legal, objectiveCells){
  const {battle,setup}=match;
  const alive=battle.units.filter(u=>!u.defeated&&u.hp>0);
  const occupied = new Map(alive.map(u=>[keyOf(u.c,u.r),u]));
  const points = new Set(objectiveCells.map(x=>keyOf(x.c,x.r)));
  const blocks = new Set((match.blocked??battle.blocked??[]).map(x=>keyOf(x.c,x.r)));
  const cols=match.grid?.cols??match.board?.cols??match.cols??10, rows=match.grid?.rows??match.board?.rows??match.rows??7;
  const actions=new Map();
  for(const x of legal){const cmd=x.action;
    const u=cmd.targetId&&alive.find(x=>x.id===cmd.targetId);
    if(u||Number.isSafeInteger(cmd.c)&&Number.isSafeInteger(cmd.r)){
      const key=keyOf(u?.c??cmd.c,u?.r??cmd.r);
      actions.set(key,x.index);
    }
  }
  const board=E('div',{className:'board','aria-label':'Tactical board'});
  board.style.setProperty('--cols',cols);
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const key=keyOf(c,r),u=occupied.get(key),index=actions.get(key), enabled=index!==undefined&&!locked;
    const desc=u?`${labelUnit(u)}, ${u.hp}/${u.maxHp} HP`:blocks.has(key)?'Blocked':points.has(key)?'Relay':'Open';
    const tile=button('',()=>{if(enabled)act(index);},{className:'tile',tabindex:enabled?'0':'-1','aria-disabled':String(!enabled),'aria-label':`${desc}, column ${c+1} row ${r+1}`,'data-side':u?(isPlayer(u)?'player':'enemy'):null,'data-live':String(u?.id===battle.activeId&&!!u),'data-legal':String(enabled),'data-blocked':String(blocks.has(key)),'data-objective':String(points.has(key))});
    if(u){const role=isPlayer(u)?setup.playerRole:setup.enemyRole, art=artFor(u,role);if(art)tile.append(E('img',{src:art,alt:''}));tile.append(E('strong',{text:abbreviations[u.role]??u.name.slice(0,1)}),E('meter',{value:u.hp,max:u.maxHp,'aria-hidden':'true'}));}
    else if(points.has(key))tile.textContent='◇';
    board.append(tile);
  }
  return board;
}
async function act(index){
  if(locked||match?.result)return;
  const focused=match.legal[index], id=match.id;
  locked=true;
  document.querySelector('.board')?.setAttribute('aria-busy','true');
  fight.querySelectorAll('button[data-command]').forEach(el=>el.disabled=true);
  try{
    match=await api('/api/match/'+id,{action:index,revision:match.revision});
    locked=false;
    chosen=match.legal.some(c=>c.type==='move')?'move':null;
    remember();announce(focused?.name ? `${focused.name} accepted.` : 'Action accepted.');renderMatch();
  }catch(e){
    announce(e.message,true);
    if(e.status===409 || !e.status){try{match=await api('/api/match/'+id);locked=false;renderMatch();}catch{/* Keep last view until a retry succeeds. */}}
  }finally{
    locked=false;
    fight.querySelectorAll('button[data-command]').forEach(el=>el.disabled=false);
    document.querySelector('.board')?.removeAttribute('aria-busy');
  }
}
function group(c){return c.type==='move'?'move':c.type==='skip'?'skip':c.skillId;}
function renderMatch(){
  setupPanel.hidden=true;fight.hidden=false;report.hidden=!match.result;
  const {battle,legal,result,setup}=match;
  const unit=battle.units.find(u=>u.id===battle.activeId);
  const groups=new Map();
  const displayed=legal.map((action,index)=>({action,index}));
  for(const x of displayed){const g=group(x.action);if(g&&!groups.has(g))groups.set(g,x.action.name??x.action.skillId??x.action.type);}
  if(!groups.has(chosen))chosen=groups.keys().next().value;
  const routes=displayed.filter(x=>group(x.action)===chosen);
  const actionable=routes.filter(x=>x.action.targetId||Number.isSafeInteger(x.action.c));
  const quick=result?[]:[...groups].map(([id,name])=>button(id==='move'?'Move':id==='skip'?'End turn':name,()=>{
     if(id==='skip'){act(displayed.find(x=>x.action.type==='skip')?.index);return;}
     chosen=id;renderMatch();
  },{'aria-pressed':chosen===id?'true':'false',className:chosen===id?'primary':'quiet','data-command':''}));
  const objectiveCells=match.zone??match.relayCells??match.objectiveCells??match.board?.objectiveCells??(match.relay?[match.relay]:[]);
  const targetSelect=E('select',{'aria-label':'Legal target'},...routes.map(({action,index})=>E('option',{value:index,text:targetDescription(action,battle.units)})));
  const approve=button(chosen==='move'?'Move to tile':'Confirm action',()=>act(Number(targetSelect.value)),{className:'primary','data-command':''});
  const available = !!routes.length && chosen!=='skip' && !result;
  const tools=E('div',{},...(result?[]:[
    E('div',{className:'actions'},...quick),
    E('p',{id:'action-title',text:actionable.length?'Tap a highlighted tile, or pick the exact target below.':'Choose a legal action, or end your turn.'}),
    E('div',{className:'fieldrow',hidden:!available},E('label',{text:'Target'},targetSelect),approve)
  ]));
  const top=E('div',{className:'matchbar'},E('h2',{text:result?'Duel finished':`Round ${battle.round}`}),E('span',{text:setup.objective==='relay'?scoreLine(match.score):'Eliminate the opposing squad'}));
  fight.replaceChildren(E('div',{className:'section'},top,
    E('p',{className:'feedback','aria-live':'polite',text:result?'Scroll for the decision report.':`${cleanName(unit)} to act${unit?.statuses?.length?' · '+statusLabel(unit.statuses):''}`}),
    renderBoard(routes,objectiveCells),tools,
    E('p',{className:'latest-event','aria-live':'polite',text:latestEvent()}),
    E('div',{className:'teams squads'},renderSquad('ally','Your squad'),renderSquad('enemy','AI squad')),
    E('div',{className:'actions'},button('Back to preparation',()=>renderSetup(),{className:'quiet'}))));
  if(result)renderReport();
}
function renderReport(){
  const {result,log=[],battle,setup}=match;
  const verdict={victory:'Victory',defeat:'Defeat',draw:'Draw'}[result.outcome]??result.outcome;
  const resultLabel=({elimination:result.outcome==='victory'?'Opposing squad eliminated':'Your squad was eliminated',relay:result.outcome==='victory'?'Relay control secured':'The opponent secured the relay',limit:'Round limit reached',timeout:'Round limit reached',time:'Round limit reached'}[result.reason])??String(result.reason??'').replaceAll('_',' ');
  const relevant=log.filter(r=>r.command==='score'||r.events?.some(e=>['damage','heal','status','defeat'].includes(e.type)));
  const recent = relevant.slice(-8).reverse();
  const damage = (row,team) => (row.events??[]).filter(e=>e.type==='damage'&&battle.units.some(u=>u.id===e.unitId&&u.team===team)).reduce((sum,e)=>sum+(e.amount??0),0);
  const landed=log.reduce((sum,l)=>sum+damage(l,'enemy'),0), taken=log.reduce((sum,l)=>sum+damage(l,'ally'),0);
  const round=result.round??battle.round;
  const pack = battle.units.filter(u=>isPlayer(u)&&!u.defeated&&u.hp>0).length;
  const decision = setup.objective==='relay'?'Try taking a relay position before spending an action on damage. Compare the mirrored start.':'Compare an opening move that protects your ranged ally with an immediate attack. Try a mirrored start.';
  report.replaceChildren(E('div',{className:'summary'},E('h2',{},E('span',{className:`badge ${result.outcome==='defeat'?'loss':''}`,text:verdict})),E('p',{text:resultLabel}),
    E('div',{className:'kpis'},E('span',{text:`Round ${round}`}),E('span',{text:`${pack} allies standing`}),E('span',{text:`${match.revision} player decisions`}),E('span',{text:`${landed} dealt · ${taken} taken`})),
    E('h3',{text:'Decision report'}),E('p',{text:decision}),
    E('details',{open:true},E('summary',{text:'Last recorded decisions'}),E('ol',{className:'timeline'},...recent.map(row=>E('li',{text:describeEntry(row)})))),
    E('div',{className:'actions'},button('Choose another build',()=>{renderSetup();scrollTo({top:0,behavior:'instant'});},{className:'primary'}),
    button('Mirror starting side',()=>{setupDraft={...setup,side:setup.side==='west'?'east':'west'};renderSetup();scrollTo({top:0,behavior:'instant'});},{className:'quiet'}))));
}
(async()=>{
  try{
    catalog=await api('/api/catalog');
    if(local.id){try{match=await api('/api/match/'+local.id);}catch(error){if(error.status!==404)throw error;}}
    remember();
    if(match){announce('QA match restored.');renderMatch();}else{announce('');renderSetup();}
  }catch(e){announce(e.message,true);}
})();
