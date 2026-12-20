// Relay Frontier V1: shared RF02 simulation, authenticated expedition settlement.
(function (w) {
  "use strict";
  const C = w.AlphaSectorCombatConfig, A = w.AlphaRelayFringeActors;
  const ID = "relay_frontier_v1";
  const SKILLS = ["alpha-strike", "alpha-rend", "alpha-howl"];
  const FX_PREF = "ah.rf.presentation.v1";
  const preferFull=()=>{try{return w.localStorage.getItem(FX_PREF)==="full";}catch(_){return false;}};
  const LABELS = ["Strike", "Rend", "Howl"];
  const ICONS = ["hud_attack_slash_icon.png", "hud_attack_slash_icon.png", "hud_howl_signal_icon.png"];
  const WORLD = {width:680,height:900,spawn:{x:340,y:710}};
  const STAGES = [
    {name:"Carrier Outpost", goal:"Clear the outpost", tip:"Move in, then Strike. Rend bleeds; Howl pushes.",
      art:"rf02_carrier", floor:"rf02_floor_01", props:[[104,360,"rf02_crate",104,80],[538,540,"rf02_terminal",114,116]], tint:0x8bdfff, enemies:[[278,536,"chaser"],[405,472,"chaser"],[340,390,"chaser"]]},
    {name:"Surge Conduit", goal:"Break the crossfire", tip:"Leave the amber lanes before they surge.",
      art:"rf02_surge_emitter", floor:"rf02_floor_03", props:[[230,625,"rf02_conduit",90,266],[444,625,"rf02_conduit",90,266],[340,365,"rf02_machinery",117,92]], tint:0xb3d9ff, enemies:[[276,499,"chaser"],[416,523,"chaser"],[173,383,"shooter"],[524,450,"shooter"]],
      lanes:[[190,210,92,570],[397,210,92,570]]},
    {name:"Vault Lockdown", goal:"Defeat the Vault Sentinel", tip:"Dodge the charge. Strike when the shield drops.",
      art:"rf02_vault", floor:"rf02_vault_floor", props:[[167,392,"rf02_vault_wall",162,300],[513,392,"rf02_vault_wall",162,300],[340,354,"rf02_pedestal",168,116]], tint:0xc0b8ff, enemies:[[340,395,"sentinel"],[225,510,"chaser"],[490,510,"shooter"]]},
  ];
  const VETERAN_VERSION="veteran-1", VETERAN_MIN_MS=[4100,5100,6100];
  // Authored threat, not a multiplier of this player's build or account level.
  const VETERAN=[
    {tip:"Separate the flanks. Save a skill for the rear reinforcement.",
      waves:[[[227,519,"chaser",24,5],[463,507,"chaser",24,5]],
             [[332,835,"shooter",28,6],[436,402,"chaser",22,5]]], reinforceAt:2600},
    {tip:"Shooter fire crosses the surge lanes. The central corridor stays open.",
      waves:[[[296,493,"chaser",26,5],[485,458,"shooter",30,6,1000],[180,432,"shooter",30,6,1790]],
             [[425,760,"chaser",27,6]]], reinforceAt:4200},
    {tip:"Dodge the Sentinel. Its first recovery calls in a flanking unit.",
      waves:[[[318,397,"sentinel",64,10],[486,484,"shooter",32,6,1740]],
             [[194,631,"chaser",29,7]]], reinforceAt:0},
  ];
  const isVeteran=run=>run?.difficulty==="veteran"&&run.encounterVersion===VETERAN_VERSION;
  const withDifficulty=(body,veteran)=>veteran?{...body,difficulty:"veteran"}:body;
  const PERKS = [
    [{id:"edge",title:"Honed Edge",copy:"Strike and Rend +18% damage"},{id:"repair",title:"Field Repair",copy:"Restore 30% of max HP"}],
    [{id:"echo",title:"Surge Echo",copy:"Howl +30% damage"},{id:"guard",title:"Impact Guard",copy:"Repair 24% max HP and take 20% less damage"}],
  ];
  const livePlayers = s => A.enemyChildren(s).filter(e=>e.active && !e.ah.dead);
  const clamp = (x,min,max) => Math.max(min,Math.min(max,x));
  const near = (a,b,r) => Math.hypot(a.x-b.x,a.y-b.y)<=r;
  const has = (s,key) => s.rf.perks.includes(key);

  // This read-only projection consumes the same authenticated Foundation state as the
  // Signal Atlas. Unknown versions/malformed Alpha ranks grant nothing.
  function projectGrowth(reply) {
    const dto=reply?.ok===true ? reply.data : null, g=dto?.playerGrowth;
    const fallback=Object.freeze({version:1,revision:null,ranks:Object.freeze([0,0,0])});
    if (![1,2,3].includes(g?.version) || !Number.isSafeInteger(dto.revision) || dto.revision<0 || !Array.isArray(g.heroes)) return fallback;
    const matches=g.heroes.filter(h=>h?.heroId==="alpha"), a=matches[0];
    if (matches.length!==1 || !a?.ranks || Array.isArray(a.ranks) || typeof a.ranks!=="object") return fallback;
    const rows=Object.entries(a.ranks);
    if ((rows.length && !["vanguard","howlkeeper"].includes(a.discipline)) ||
        rows.some(([key,rank])=>!SKILLS.includes(key) || ![1,2].includes(rank))) return fallback;
    return Object.freeze({version:1,revision:dto.revision,ranks:Object.freeze(SKILLS.map(id=>a.ranks[id]||0))});
  }
  const skillValues = ranks => Object.freeze({strikeRange:86+ranks[0]*12,rendTicks:3+ranks[1],howlMs:6000-ranks[2]*650});
  const freezeBuild=(profile,growth)=>Object.freeze({combat:C.makeRunCombatSnapshot(profile), growth, skills:skillValues(growth.ranks)});

  function preload(s) {
    A.preloadCombat(s);
    s.load.image("rf_outpost_deck","assets/world_exploration/relay_fringe_01/relay_floor.webp");
    for(const key of ["rf02_carrier","rf02_surge_emitter","rf02_vault","rf02_vault_floor","rf02_light","rf02_generator","rf02_warning","rf02_floor_01","rf02_floor_03","rf02_crate","rf02_terminal","rf02_conduit","rf02_machinery","rf02_vault_wall","rf02_pedestal"]) {
      s.load.image(key,A.art[key]);
    }
  }

  const CSS=`
  .rf-exp {position:absolute;inset:0;pointer-events:none;font:600 13px/1.24 system-ui;color:#e2f3fc}
  .rf-exp *{box-sizing:border-box}
  .rf-exp button{pointer-events:auto;touch-action:none;color:#e9f9ff;background:#112d3fef;border:1px solid #54819b;border-radius:8px;font:inherit;min-height:44px;padding:6px 8px}
  .rf-exp button:focus-visible{outline:2px solid #a3edff;outline-offset:2px}
  .rf-exp button:disabled{opacity:.55}
  .rf-exp .rf-meta{position:absolute;inset:8px 10px auto;padding:8px 10px;border:1px solid #386278;background:#081925e8;border-radius:8px;display:grid;gap:4px}
  .rf-exp .rf-meta strong{font-size:15px;color:#ddfaff}
  .rf-exp .rf-line{display:flex;justify-content:space-between;gap:8px}
  .rf-exp .rf-meta .rf-options{display:flex;gap:4px;margin:-6px -4px -4px 0;flex:none}
  .rf-exp .rf-meta .rf-options button{min-height:44px;min-width:44px;padding:2px 6px;font-size:10px}
  .rf-exp .rf-meta [data-rf-stage]{align-self:center;min-width:0}
  .rf-exp .rf-meta small,.rf-exp .rf-card small{color:#a9c7d9;font-size:11px}
  .rf-exp .rf-meta progress{width:100%;height:7px;accent-color:#65dbef;display:block}
  .rf-exp .rf-controls{position:absolute;inset:auto 10px max(14px,env(safe-area-inset-bottom)) 10px;display:flex;align-items:end;justify-content:space-between;gap:4px}
  .rf-exp .rf-stick{display:grid;place-items:center;position:relative;width:72px;height:72px;padding:0;border-radius:50%;background:#123347ca;flex:none}
  .rf-exp .rf-thumb{width:30px;height:30px;border-radius:50%;background:#84d8ee98;pointer-events:none}
  .rf-exp .rf-skills{display:flex;align-items:end;gap:4px}
  .rf-exp .rf-skills button{display:grid;align-content:center;min-width:60px;font-size:10px;min-height:58px;justify-items:center;position:relative;overflow:hidden}
  .rf-exp .rf-skills button[data-skill="0"]{border-color:#80cfe7;background:linear-gradient(150deg,#244657,#0d2433)}
  .rf-exp .rf-skills button[data-skill="1"]{border-color:#d78883;background:linear-gradient(150deg,#543239,#201623)}
  .rf-exp .rf-skills button[data-skill="1"] img{filter:sepia(1) saturate(2.5) hue-rotate(315deg)}
  .rf-exp .rf-skills button[data-skill="2"]{border-color:#a6b2ff;background:linear-gradient(150deg,#343961,#1b2340)}
  .rf-exp .rf-skills button:not(:disabled):active{background:#436b7d}
  .rf-exp .rf-skills button span {color:#f4fbff}
  .rf-exp .rf-skills img{width:24px;height:22px;object-fit:contain;pointer-events:none}
  .rf-exp .rf-skills small{font:600 10px/1.42 system-ui;color:#c2d7ed}
  .rf-exp .rf-choice{position:absolute;inset:0;pointer-events:auto;display:grid;place-items:center;background:#051019a8;padding:14px;overflow:auto}
  .rf-exp [hidden]{display:none!important}
  .rf-exp .rf-card{width:min(360px,100%);padding:14px;border-radius:11px;border:1px solid #54819b;background:#0b1c2af5;display:grid;gap:10px}
  .rf-exp .rf-card strong{font-size:19px}
  .rf-exp .rf-card button{text-align:left;display:grid;gap:2px}
  .rf-exp .rf-card [data-perk]{border-color:#65b9c7}
  `;

  function createUI(s,ctx) {
    const style=document.createElement("style");style.textContent=CSS;
    const ui=document.createElement("div");ui.className="rf-exp";
    ui.innerHTML=`<section class="rf-meta"><div class="rf-line"><strong data-rf-stage></strong><div class="rf-options"><button type="button" data-fx aria-pressed="false" aria-label="Full combat effects" title="Switch combat effects; gameplay unchanged">FX: Lite</button><button type="button" data-sound aria-pressed="true" aria-label="Combat sound">Sound on</button></div></div>
      <div class="rf-line"><span data-rf-goal></span><span data-rf-hp></span></div><progress aria-label="Health"></progress>
      <small data-rf-tip></small><small data-rf-build hidden></small></section><div class="rf-controls"><button class="rf-stick" type="button" aria-label="Move"><span class="rf-thumb"></span></button>
      <div class="rf-skills">${LABELS.map((name,i)=>`<button type="button" data-skill="${i}"><img alt="" src="/assets/world_exploration/relay_fringe_01/ui/${ICONS[i]}"><span>${name}</span><small></small></button>`).join("")}</div></div>
      <div class="rf-choice" hidden><section class="rf-card" aria-live="polite"></section></div>`;
    ctx.mount.querySelector("[data-action-sector-seal]").textContent="EXPEDITION";
    const stage=ctx.mount.querySelector(".ah-exploration-room__stage");
    stage.append(style,ui);
    const control=new AbortController(), opts={signal:control.signal};
    const stick=ui.querySelector(".rf-stick"), thumb=stick.firstElementChild;
    const q=sel=>ui.querySelector(sel);
    const motion=w.matchMedia?.("(prefers-reduced-motion: reduce)");
    const fxButton=q("[data-fx]");
    function syncFX(){
      const lite=s.rfFx?.isLite()??s.rfLite;
      const label=lite?"FX: Lite":"FX: Full";
      if(fxButton.textContent!==label)fxButton.textContent=label;
      fxButton.setAttribute("aria-pressed",String(!s.rfLite));
      fxButton.title=lite&&!s.rfLite?"Full selected; system Reduce Motion keeps effects in Lite.":"Switch combat effects; gameplay unchanged.";
    }
    syncFX();
    motion?.addEventListener?.("change",()=>{s.rfFx?.changeQuality();syncFX();},opts);
    let pointer=null, sx=0, sy=0;
    const keys=new Set();
    const reset=()=>{
      pointer=null;sx=sy=0;keys.clear();thumb.style.transform="";
      s.ahPlayer.body.setVelocity(0,0);
    };
    function move(e){
      if(e.pointerId!==pointer)return;
      const rect=stick.getBoundingClientRect();
      let x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;
      const d=Math.hypot(x,y);
      if(d>25){x*=25/d;y*=25/d;}
      sx=x/25;sy=y/25;thumb.style.transform=`translate(${x}px,${y}px)`;
    }
    stick.addEventListener("pointerdown",e=>{
      if(pointer!==null || s.rf.status!=="active")return;
      e.preventDefault();pointer=e.pointerId;stick.setPointerCapture(e.pointerId);move(e);
    },opts);
    stick.addEventListener("pointermove",move,opts);
    for(const name of ["pointerup","pointercancel","lostpointercapture"])stick.addEventListener(name,e=>{
      if(pointer===e.pointerId){pointer=null;sx=sy=0;thumb.style.transform="";}
    },opts);
    const bindings={f:0,g:1,h:2,"1":0,"2":1,"3":2};
    const nav=["w","a","s","d","arrowup","arrowleft","arrowdown","arrowright"];
    w.addEventListener("keydown",e=>{
      const key=e.key.toLowerCase();
      if(key==="escape"){e.preventDefault();void ctx.close();return;}
      if(nav.includes(key)){e.preventDefault();keys.add(key);}
      if(Object.hasOwn(bindings,key) && !e.repeat){e.preventDefault();cast(s,bindings[key]);}
    },opts);
    w.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()),opts);
    w.addEventListener("blur",reset,opts);
    document.addEventListener("visibilitychange",()=>{
      reset();
      if(document.hidden)s.physics.world.pause();
      else s.physics.world.resume();
    },opts);
    ui.addEventListener("click",e=>{
      const btn=e.target.closest("button");if(!btn)return;
      if(btn.hasAttribute("data-fx")){
        s.rfLite=!s.rfLite;
        try{w.localStorage.setItem(FX_PREF,s.rfLite?"lite":"full");}catch(_){}
        s.rfFx?.changeQuality();syncFX();return;
      }
      if(btn.hasAttribute("data-sound")){
        const enable=btn.getAttribute("aria-pressed")!=="true";
        btn.setAttribute("aria-pressed",String(enable));btn.textContent=enable?"Sound on":"Sound off";
        s.rfFx?.setVolume(enable?.22:0);return;
      }
      if(btn.hasAttribute("data-skill"))cast(s,Number(btn.dataset.skill));
      if(btn.dataset.perk)advance(s,btn.dataset.perk);
      if(btn.hasAttribute("data-record")&&s.rf.status==="pending")void recordStage(s);
      if(btn.hasAttribute("data-retry")&&["failed","complete"].includes(s.rf.status))void retry(s);
      if(btn.hasAttribute("data-veteran")&&s.rf.status==="complete"&&s.rf.veteranUnlocked)void retry(s,true);
      if(btn.hasAttribute("data-standard")&&["failed","complete"].includes(s.rf.status)&&s.rf.veteran)void retry(s,false);
      if(btn.hasAttribute("data-exit"))void ctx.close();
    },opts);
    s.rfControls={reset,dispose:()=>control.abort(),axes:()=>[
      sx+Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft")),
      sy+Number(keys.has("s")||keys.has("arrowdown"))-Number(keys.has("w")||keys.has("arrowup")),
    ],ui, q, stage:q("[data-rf-stage]"), goal:q("[data-rf-goal]"), hp:q("[data-rf-hp]"), tip:q("[data-rf-tip]"),
      build:q("[data-rf-build]"), meter:q("progress"), choice:q(".rf-choice"), card:q(".rf-card"), skill:[...ui.querySelectorAll("[data-skill]")]};
  }

  function copy(el,value){if(el.textContent!==value)el.textContent=value;}
  function drawUI(s,force=false) {
    if(!s.rfControls || (!force && s.rf.clock<(s.rfUiAt||0)))return;
    const r=s.rf,d=s.rfControls, cfg=STAGES[r.index];
    s.rfUiAt=r.clock+90;
    copy(d.stage,`${r.index+1}/${STAGES.length} · ${cfg.name}${r.veteran?" · Veteran":""}`);
    copy(d.goal,r.status==="active"?`${r.remaining} hostile${r.remaining===1?"":"s"}`:cfg.goal);
    copy(d.hp,`HP ${r.hp}/${r.build.combat.maxHp}`);
    d.meter.max=r.build.combat.maxHp;d.meter.value=r.hp;
    const ranks=r.build.growth.ranks;
    copy(d.tip,r.note&&r.clock<r.noteUntil?r.note:r.veteran?VETERAN[r.index].tip:cfg.tip);
    d.build.hidden=!ranks.some(Boolean);
    if(!d.build.hidden)copy(d.build,[
      ranks[0]? `Strike +${ranks[0]*12} reach` : "",
      ranks[1]? `Bleed +${ranks[1]}s` : "",
      ranks[2]? `Howl −${(ranks[2]*.65).toFixed(2)}s` : ""
    ].filter(Boolean).join(" · "));
    d.skill.forEach((button,i)=>{
      const ms=Math.max(0,r.ready[i]-r.clock);
      button.disabled=!!ms||r.status!=="active";
      copy(button.lastElementChild,ms>0?(ms/1000).toFixed(1)+"s":ranks[i]?"Rank "+ranks[i]:"Ready");
      button.title=[`Reach ${r.build.skills.strikeRange}`,`Bleed ${r.build.skills.rendTicks}s`,`Cooldown ${r.build.skills.howlMs/1000}s`][i];
    });
  }

  function showMenu(s){
    const r=s.rf,d=s.rfControls;d.reset();d.choice.hidden=false;
    if(r.status==="recording"||r.status==="pending"||r.status==="restarting"){
      const waiting=r.status!=="pending";
      d.card.innerHTML=`<strong>${r.status==="restarting"?"Opening expedition":waiting?"Saving stage":"Stage not confirmed"}</strong>
      <small>${waiting?"Waiting for the server…":"Check your connection and retry. A reward already saved will not be paid twice."}</small>
      ${waiting?"":'<button data-record type="button">Check result / retry</button>'}<button data-exit type="button">Return to map</button>`;
    }else if(r.status==="choice"){
      const next=STAGES[r.index+1];
      d.card.innerHTML=`<strong>Stage secured</strong><small>Next · ${next.name} · ${next.goal}</small>
      ${PERKS[r.index].map(p=>`<button type="button" data-perk="${p.id}">${p.title}<small>${p.copy} · this expedition only</small></button>`).join("")}
      <button data-exit type="button">End expedition</button>`;
    }else{
      d.card.innerHTML=`<strong>${r.status==="complete"?"Relay secured":"Expedition ended"}</strong>
      <small>${r.status==="complete"?"All three stages cleared.":"Alpha was downed. Confirmed stage progress is saved; no clear reward."}</small>
      ${r.veteranStartError?'<small>Veteran unavailable. Try again or continue in Standard.</small>':""}
      ${r.receipt?'<small data-rf-reward></small><small data-rf-record></small>':''}
      ${r.status==="complete"&&!r.veteran&&r.veteranUnlocked?'<button data-veteran type="button">Try Veteran <small>Fixed challenge · 6 XP when eligible</small></button>':""}
      <button data-retry type="button">Run again</button>${r.veteran?'<button data-standard type="button">Run Standard</button>':""}<button data-exit type="button">Return</button>`;
    }
    const reward=d.card.querySelector("[data-rf-reward]");
    if(reward){
      const p=r.receipt;
      const record=d.card.querySelector("[data-rf-record]");
      if(Number.isSafeInteger(r.progress?.clears)){
        const n=r.progress.clears, best=r.progress.bestSeconds;
        const clock=Number.isSafeInteger(best)&&best>0?` · Best ${Math.floor(best/60)}:${String(best%60).padStart(2,"0")}`:"";
        record.textContent=`${n} ${r.veteran?"Veteran":"expedition"} clear${n===1?"":"s"}${r.veteran?clock:""}`;
      }
      reward.textContent=p.xp>0?`Received: ${p.xp} XP`:
        r.veteran?"Clear recorded · Frontier XP limit reached":"Clear recorded · reward limit reached";
    }
    d.card.querySelector("button")?.focus();
    drawUI(s,true);
  }

  function disposeStage(s){
    s.rfFx?.clear();
    C.clearHowlBurstState(s,false);
    A.clearCombatFx(s);
    s.ahProjectiles.clear(true,true);
    A.enemyChildren(s).forEach(e=>{s.tweens.killTweensOf(e);A.destroyActorShadow(e);});
    s.ahEnemies.clear(true,true);
    for(const item of s.rfArt||[])item.destroy();
    s.rfArt=[];
    s.rfGraphics.clear();s.rfWarnings.clear();
  }
  function dressStage(s,index,add){
    const light=s.add.graphics().setDepth(1.5);
    add(light);
    const fixtures=[
      {color:0x7accdf, nodes:[[92,282],[146,403],[530,300],[588,483],[89,634],[550,730],[152,802],[516,801]]},
      {color:0xffa950, nodes:[[200,580],[252,437],[221,317],[425,590],[442,452],[461,317],[205,718],[453,718]]},
      {color:0xbca1ff, nodes:[[174,328],[512,328],[202,469],[479,469],[243,555],[437,555],[276,640],[404,640]]},
    ][index];
    for(const [x,y] of fixtures.nodes){
      // Pools of bounced light under the props; never above telegraphs or HP bars.
      light.fillStyle(fixtures.color,.07).fillEllipse(x,y,111,index===1?112:41);
      light.fillStyle(fixtures.color,.065).fillEllipse(x,y,70,index===1?86:26);
    }
    if(index===0){
      for(const x of [83,597]){
        light.lineStyle(3,0x9be7f4,.28).lineBetween(x,268,x,667);
        for(let y=286;y<=667;y+=62)
          light.fillStyle(0xc0f1f8,.45).fillRect(x-9,y,18,4);
      }
    }else if(index===1){
      for(const x of [188,491]){
        light.lineStyle(4,0x5a3520,.72).lineBetween(x,220,x,769);
        for(let y=242;y<=759;y+=34)
          light.lineStyle(2,0xf4b36d,.31).lineBetween(x-7,y,x+7,y-10);
      }
    }else{
      for(const x of [178,502]){
        light.lineStyle(4,0xb1a4f7,.27).lineBetween(x,416,x,537);
        light.lineStyle(4,0xb1a4f7,.27).lineBetween(x,537,(x+340)/2,637);
        light.fillStyle(0xd3c3ff,.4).fillRect((x+340)/2-7,637,14,4);
      }
      light.lineStyle(2,0xb9abef,.32).strokeEllipse(340,398,302,170);
    }
    s.rfFx?.ambience(index,fixtures.color,fixtures.nodes);
  }
  function stage(s) {
    const r=s.rf,cfg=STAGES[r.index];
    disposeStage(s);
    const add=o=>s.rfArt.push(o), texture=(x,y,key,w0,h0,depth)=>add(s.add.image(x,y,key).setDisplaySize(w0,h0).setDepth(depth));
    add(s.add.rectangle(340,450,680,900,0x0b1924).setStrokeStyle(5,cfg.tint,.35).setDepth(-1));
    // Use the authored plate as one continuous deck; its alpha border sits outside walkable space.
    if(r.index<2){
      add(s.add.image(340,450,"rf_outpost_deck").setDisplaySize(820,1000).setDepth(0)
        .setTint(r.index===0?0x95acb3:0x7c9cac));
      add(s.add.image(340,450,cfg.floor).setDisplaySize(690,890).setDepth(1).setAlpha(.67));
    }else texture(340,450,cfg.floor,868,1152,1);
    dressStage(s,r.index,add);
    cfg.props.forEach(([x,y,key,width,height])=>texture(x,y,key,width,height,2));
    texture(340,190,cfg.art,280,220,3);
    texture(82,227,"rf02_generator",126,130,4);texture(600,222,"rf02_generator",126,130,4);
    texture(105,745,"rf02_light",76,76,3);texture(575,745,"rf02_light",76,76,3);
    if(r.index===2){
      texture(125,580,"rf02_warning",144,58,3);texture(555,580,"rf02_warning",144,58,3);
    }
    if(cfg.lanes)cfg.lanes.forEach(([x,y,w0,h0])=>add(s.add.rectangle(x+w0/2,y+h0/2,w0,h0,0xc9864c,.13).setDepth(5).setStrokeStyle(2,0xe39b52,.33)));
    s.ahPlayer.body.reset(WORLD.spawn.x,WORLD.spawn.y);A.syncActorShadow(s.ahPlayer);
    s.cameras.main.centerOn(s.ahPlayer.x,s.ahPlayer.y);
    if(!(s.rfFx?.isLite()??s.rfLite))s.cameras.main.fadeIn(175,4,10,16);
    const veteran=r.veteran?VETERAN[r.index]:null;
    r.reinforce=!!veteran;
    spawnWave(s,veteran?veteran.waves[0]:cfg.enemies);
    r.remaining=veteran?veteran.waves.reduce((n,wave)=>n+wave.length,0):cfg.enemies.length;
    r.status="active";r.note="";r.started=r.clock;
    r.lane=0;r.surgeAt=r.clock+1250;r.surgePhase=0;
    s.rfControls.reset();s.rfControls.choice.hidden=true;
    s.rfControls.ui.querySelector('[data-skill="0"]')?.focus({preventScroll:true});
    drawUI(s,true);
  }
  function spawnWave(s,wave){
    const r=s.rf;
    for(const [x,y,type,hp,damage,delay] of wave){
      const e=A.spawn(s,[x,y,type,1],{id:"frontier"});
      const [life,dmg]=r.veteran?[hp,damage]:
        ({chaser:[[9,3],[12,3],[15,3]],shooter:[[12,3],[13,3],[16,3]],sentinel:[[39,6],[39,6],[39,6]]})[type][r.index];
      e.ah.hp=e.ah.maxHp=life;e.ah.damage=dmg;
      if(type==="sentinel")e.ah.recoveryMs+=r.veteran?90:390;
      if(e.setScale)e.setScale(e.scaleX*1.19);
      e.ah.next=r.clock+(delay||800);
      e.ah.until=r.clock+700;
    }
  }
  function reinforce(s){
    const r=s.rf;if(!r.reinforce||r.status!=="active")return;
    const wave=VETERAN[r.index], remaining=livePlayers(s);
    if(r.index===2?
       remaining.some(e=>e.ah.type==="sentinel"&&e.ah.state!=="recovery"):
       r.clock-r.started<wave.reinforceAt)return;
    r.reinforce=false;spawnWave(s,wave.waves[1]);
    note(s,r.index===2?"Flank contact":"Reinforcements entering");
  }
  function start(s,run){
    const growth=projectGrowth({ok:true,data:{revision:run.build.revision,playerGrowth:run.build.playerGrowth}});
    const build=freezeBuild(run.build.combatProfile,growth);
    s.rf={index:0,hp:build.combat.maxHp,perks:[],build,ready:[0,0,0],clock:0,status:"active",id:run.id,veteran:isVeteran(run),veteranUnlocked:false};
    s.ahRun={combatSnapshot:build.combat,threatSnapshot:C.makeRunThreatSnapshot("standard"),runId:ID};
    s.ahNextHowlAt=0;s.rfHurtUntil=0;s.rfAttackUntil=0;s.ahPlayer.clearTint?.();
    stage(s);
  }
  function validRun(run,stage=0,veteran=false){
    return run?.version===1 && typeof run.id==="string" && run.id.length>0 && run.stage===stage &&
      run.status==="active" && (veteran?isVeteran(run):!run.difficulty&&!run.encounterVersion) && C.normalizeCombatProfile(run.build?.combatProfile)!==null;
  }
  async function request(s,action,body){
    const reply=await s.rfRequest(action,body);
    if(reply?.ok!==true)throw new Error("frontier_request_failed");
    return reply.data || reply;
  }
  async function recordStage(s){
    const r=s.rf;if(!["clearing","pending"].includes(r.status))return;
    r.status="recording";showMenu(s);
    try{
      const out=await request(s,"advance",withDifficulty({runId:r.id,stage:r.index},r.veteran));
      if(s.rfClosed||r!==s.rf)return;
      const final=r.index===STAGES.length-1,run=out.run;
      if(run?.id!==r.id||isVeteran(run)!==r.veteran||run.stage!==r.index+1||run.status!==(final?"completed":"active"))throw new Error("unexpected_stage");
      if(final){
        r.progress=out.progress;r.veteranUnlocked=out.veteranUnlocked===true;
        const reward=out.reward||run.reward;
        if(!reward||!["xp","bones","scrap"].every(k=>Number.isSafeInteger(reward[k])&&reward[k]>=0))throw new Error("receipt_missing");
        r.receipt=reward;
      }
      r.status=final?"complete":"choice";
    }catch(_){if(!s.rfClosed&&s.rf===r)r.status="pending";}
    if(!s.rfClosed&&s.rf===r)showMenu(s);
  }
  async function verifyVeteranAccess(send){
    const raw=await send("state",{difficulty:"veteran"}), access=raw?.data||raw;
    return raw?.ok===true&&access?.veteranUnlocked===true&&access?.veteranEncounterVersion===VETERAN_VERSION;
  }
  async function retry(s,veteran=s.rf.veteran){
    const r=s.rf,previous=r.status;r.veteranStartError=false;r.status="restarting";showMenu(s);
    try{
      if(veteran&&(!await verifyVeteranAccess(s.rfRequest)||s.rfClosed))throw new Error("veteran_unavailable");
      const result=await request(s,"start",withDifficulty({restart:true},veteran));
      if(!validRun(result.run,0,veteran))throw new Error("unexpected_run");
      if(s.rfClosed){void request(s,"abandon",withDifficulty({runId:result.run.id},veteran)).catch(()=>{});return;}
      if(veteran!==r.veteran&&previous==="failed")void request(s,"abandon",withDifficulty({runId:r.id},r.veteran)).catch(()=>{});
      start(s,result.run);
    }catch(_){if(!s.rfClosed&&s.rf===r){r.status=previous;r.veteranStartError=veteran;showMenu(s);}}
  }
  function advance(s,id) {
    const r=s.rf;
    if(r.status!=="choice" || !PERKS[r.index]?.some(p=>p.id===id))return;
    if(id==="repair")r.hp=Math.min(r.build.combat.maxHp,r.hp+Math.ceil(r.build.combat.maxHp*.30));
    else {
      if(id==="guard")r.hp=Math.min(r.build.combat.maxHp,r.hp+Math.ceil(r.build.combat.maxHp*.24));
      r.perks.push(id);
    }
    r.index++;stage(s);
  }
  function note(s,msg){s.rf.note=msg;s.rf.noteUntil=s.rf.clock+1250;drawUI(s,true);}
  function hitPlayer(s,base,projectile=false,incoming=Math.PI/2){
    const r=s.rf;if(r.status!=="active")return;
    const damage=C.incomingPlayerDamage(base,r.build.combat);
    r.hp=Math.max(0,r.hp-Math.max(1,Math.round(damage*(has(s,"guard")?.8:1))));
    s.ahPlayer.setTint?.(0xff8298);s.rfHurtUntil=r.clock+100;
    s.rfFx?.hurt(s.ahPlayer,incoming);
    if(projectile)A.showProjectileImpact(s,s.ahPlayer.x,s.ahPlayer.y);
    if(!r.hp){r.status="failed";showMenu(s);}
    drawUI(s,true);
  }
  function hit(s,e,damage,source){
    const r=s.rf;
    if(!e?.active || e.ah.dead || r.status!=="active")return false;
    if(e.ah.type==="sentinel" && e.ah.state!=="recovery" && source!=="bleed"){
      A.showSentinelBlock(s,e);note(s,"Shield up · dodge the charge");return false;
    }
    const actual=Math.min(e.ah.hp,damage);
    e.ah.hp-=actual;
    s.rfFx?.hit(source,e,s.ahPlayer,!e.ah.hp);
    if(source!=="bleed"){
      A.flashEnemy(s,e);
      if(s.rfFx&&source==="strike"&&!(s.rfFx?.isLite()??s.rfLite))A.showMeleeHit(s,e,e.x-s.ahPlayer.x,e.y-s.ahPlayer.y);
    }
    A.showCombatNumber(s,e.x,e.y,(source==="bleed"?"Bleed ":"")+actual,
      source==="bleed"?"#ff839d":source==="rend"?"#ffe2bd":source==="howl"?"#d7cdff":"#eafaff",
      source==="rend"?"16px":source==="bleed"?"11px":"14px");
    if(!s.rfFx&&(source==="strike"||source==="rend")){
      A.showMeleeHit(s,e,e.x-s.ahPlayer.x,e.y-s.ahPlayer.y);
      if(!(s.rfFx?.isLite()??s.rfLite))s.cameras.main.shake(55,.0018);
    }
    if(!e.ah.hp){
      e.ah.dead=true;e.body.setVelocity(0,0);e.body.enable=false;
      A.showDeathBurst(s,e);
      s.tweens.add({targets:e,alpha:0,duration:e.ah.type==="sentinel"&&!(s.rfFx?.isLite()??s.rfLite)?295:180,onComplete:()=>{A.destroyActorShadow(e);e.destroy();}});
      if(--r.remaining===0){
        r.status="clearing";r.clearAt=r.veteran?Math.max(r.clock+350,r.started+VETERAN_MIN_MS[r.index]):r.clock+350;s.rfControls.reset();
        s.ahProjectiles.clear(true,true);
      }
      drawUI(s,true);
    }
    return true;
  }
  function cast(s,index){
    const r=s.rf,c=r.build.combat,k=r.build.skills, time=r.clock,p=s.ahPlayer;
    if(r.status!=="active"||!SKILLS[index]||time<r.ready[index]||document.hidden)return;
    if(index===2){
      s.rfAttackUntil=time+160;
      const out=C.triggerHowlBurst(s,time,(sc,e,d)=>hit(sc,e,d,"howl"),{cooldownMs:k.howlMs,showVfx:!s.rfFx,damage:Math.round((4+c.howlDamage*.44)*(has(s,"echo")?1.30:1))});
      if(out.activated){s.rfFx?.cast("howl",p,0,C.HOWL_BURST.radius);r.ready[index]=time+k.howlMs;drawUI(s,true);}
      return;
    }
    const range=index===0?k.strikeRange:104;
    s.rfAttackUntil=time+(index===0?130:235);r.ready[index]=time+(index===0?370:2600);
    const targets=livePlayers(s).filter(e=>near(p,e,range)).sort((a,b)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(p.x-b.x,p.y-b.y));
    const target=targets[0], facing={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]}[p.ahDirection]||[0,-1];
    const aim=target||{x:p.x+facing[0]*range,y:p.y+facing[1]*range};
    A.animateActor(p,"rf02-player",aim.x-p.x,aim.y-p.y,false);if(!s.rfFx)A.showSlash(s,aim);
    s.rfFx?.cast(index===0?"strike":"rend",p,Math.atan2(aim.y-p.y,aim.x-p.x),range);
    if(index===1 && !s.rfFx){
      const ring=s.add.circle(p.x+(aim.x-p.x)*.35,p.y+(aim.y-p.y)*.35,29,0xa13152,.16).setStrokeStyle(2,0xff91ae,.95).setDepth(50);
      s.tweens.add({targets:ring,scaleX:1.9,scaleY:1.9,alpha:0,duration:240,onComplete:()=>ring.destroy()});
    }
    if(target){
      const power=(4+c.meleeDamage*.43)*(has(s,"edge")?1.18:1);
      if(hit(s,target,Math.round(power*(index===0?1:1.35)),index===0?"strike":"rend")&&index===1&&!target.ah.dead)
        target.ah.bleed={next:time+1000,left:k.rendTicks,damage:Math.max(2,Math.round(power*.23))};
    }
    drawUI(s,true);
  }

  function updateSurge(s){
    const r=s.rf,cfg=STAGES[r.index],fx=s.rfGraphics;
    if(!cfg.lanes || r.clock<r.surgeAt)return;
    const [x,y,width,height]=cfg.lanes[r.lane],p=s.ahPlayer;
    if(r.surgePhase===0){
      r.surgePhase=1;r.surgeAt=r.clock+(r.veteran?950:1050);
      fx.clear().fillStyle(0xd69048,.22).fillRect(x,y,width,height).lineStyle(4,0xffb867,.9).strokeRect(x,y,width,height);
    }else if(r.surgePhase===1){
      r.surgePhase=2;r.surgeAt=r.clock+260;
      fx.clear().fillStyle(0x86e9ff,.36).fillRect(x,y,width,height).lineStyle(4,0xaef8ff,1).strokeRect(x,y,width,height);
      if(p.x>x&&p.x<x+width&&p.y>y&&p.y<y+height)hitPlayer(s,5);
    }else{
      fx.clear();r.surgePhase=0;r.surgeAt=r.clock+(r.veteran?1250:1700);r.lane=(r.lane+1)%cfg.lanes.length;
    }
  }

  const runtime=w.AlphaActionSectorRuntime.create({
    sectorId:ID, displayName:"Relay Frontier", kicker:"ACTION EXPEDITION", hud:false,startupTimeout:18000,
    preloadScene:preload,
    createScene(s,ctx){
      s.rfClosed=false;
      s.rfLite=!preferFull();
      s.rfRequest=ctx.launch.request;
      s.ahBlockers=s.physics.add.staticGroup();
      A.makePlayer(s,WORLD);
      if(s.ahPlayer.setScale)s.ahPlayer.setScale(s.ahPlayer.scaleX*1.23);
      s.rfFx=w.AlphaRelayFrontierFX?.create(s);
      s.ahEnemies=s.physics.add.group({collideWorldBounds:true});s.ahProjectiles=s.physics.add.group();
      s.physics.add.collider(s.ahPlayer,s.ahEnemies);
      s.physics.add.overlap(s.ahPlayer,s.ahProjectiles,(_,b)=>{
        if(b.active){
          const damage=b.ahDamage,velocity=b.body.velocity,incoming=Math.atan2(velocity.y,velocity.x);
          b.destroy();hitPlayer(s,damage,true,incoming);
        }
      });
      s.rfGraphics=s.add.graphics().setDepth(12);
      s.rfWarnings=s.add.graphics().setDepth(27);
      const cam=s.cameras.main;
      const frame=()=>{cam.setZoom(clamp((s.scale.width-18)/490,.63,1.18));};
      s.rfResize=frame;s.scale.on("resize",frame);frame();
      cam.setBounds(0,0,WORLD.width,WORLD.height).startFollow(s.ahPlayer,true,.17,.17);
      createUI(s,ctx);start(s,ctx.launch.run);
      if(Number.isSafeInteger(ctx.launch.progress?.lastClear?.reward?.xp))
        note(s,`Last clear: +${ctx.launch.progress.lastClear.reward.xp} XP · ${ctx.launch.progress.clears} completed`);
    },
    updateScene(s,_,dt){
      const r=s.rf;
      if(!r||document.hidden||s.rfClosed)return;
      if(!["active","clearing"].includes(r.status))return;
      r.clock+=Math.min(45,Math.max(0,dt||0));
      if(r.status==="clearing"){
        if(r.clock>=r.clearAt)void recordStage(s);return;
      }
      const p=s.ahPlayer,[x,y]=s.rfControls.axes(),len=Math.hypot(x,y);
      const speed=220/Math.max(1,len);
      p.body.setVelocity(x*speed,y*speed);
      if(r.clock>=(s.rfAttackUntil||0))A.animateActor(p,"rf02-player",x*speed,y*speed,len>.08);
      if(s.rfHurtUntil&&r.clock>=s.rfHurtUntil){s.rfHurtUntil=0;p.clearTint?.();}
      A.syncActorShadow(p);
      const fx=s.rfWarnings;fx.clear();
      for(const e of livePlayers(s)){
        const a=e.ah,b=a.bleed;
        if(b&&r.clock>=b.next){
          hit(s,e,b.damage,"bleed");b.next+=1000;
          if(--b.left===0)delete a.bleed;
          if(e.ah.dead||r.status!=="active")continue;
        }
        if(!C.updateHowlKnockback(e,r.clock))A.enemyUpdate(s,e,r.clock,(sc,damage)=>{
          hitPlayer(sc,damage,false,Math.atan2(p.y-e.y,p.x-e.x));
        });
        if(r.status!=="active")break;
        if(a.type==="sentinel"&&a.state==="telegraph"){
          const dx=p.x-e.x,dy=p.y-e.y,length=Math.hypot(dx,dy)||1;
          // This is the RF02 AI's tracking warning; it locks when the charge starts.
          fx.lineStyle(24,0xf7a753,.28).lineBetween(e.x,e.y,e.x+210*dx/length,e.y+210*dy/length);
          fx.lineStyle(2,0xffc481,.95).strokeCircle(e.x,e.y,41);
        }
        if(a.type==="sentinel"&&a.state==="recovery")fx.lineStyle(3,0xa4f2ff,.8).strokeCircle(e.x,e.y,43);
        if(a.bleed)fx.fillStyle(0xff819e,.9).fillCircle(e.x-18,e.y-46,4);
        fx.fillStyle(0x101622,.84).fillRect(e.x-17,e.y-39,34,4);
        fx.fillStyle(a.type==="sentinel"?0xffbd6d:0xe96c7e,.95).fillRect(e.x-17,e.y-39,34*a.hp/a.maxHp,4);
      }
      for(const b of s.ahProjectiles.getChildren().slice())if(b.active&&(s.time.now>b.ahEnd||b.x<0||b.x>WORLD.width||b.y<0||b.y>WORLD.height))b.destroy();
      reinforce(s);updateSurge(s);drawUI(s);
    },
    cleanupSector(s){
      if(!s||s.rfClosed)return;
      s.rfClosed=true;
      if(s.rf?.id&&!["complete","recording","pending","restarting"].includes(s.rf.status))
        void request(s,"abandon",withDifficulty({runId:s.rf.id},s.rf.veteran)).catch(()=>{});
      s.rfControls?.dispose();s.scale?.off("resize",s.rfResize);
      if(s.ahEnemies&&s.rfGraphics)disposeStage(s);
      s.rfFx?.dispose();
    },
  });

  async function open(run,request,onClose,progress){
    if(!validRun(run,0,isVeteran(run))||typeof request!=="function")return false;
    return runtime.open({sectorId:ID,combatProfile:run.build.combatProfile,threatTier:"standard",launch:{run,request,progress},onClose});
  }
  w.AlphaRelayFrontier=Object.freeze({open,close:runtime.close,isOpen:runtime.isOpen,projectGrowth,skillValues,verifyVeteranAccess});
})(window);
