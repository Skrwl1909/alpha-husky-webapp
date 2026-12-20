// js/faction_chamber.js — Faction Identity & Initiation V1
(function(global){
 let apiPost=null,tg=null,root=null,active="",holdTimer=0,holdStart=0,holdRAF=0,busy=false;
 const seenKey="ah_faction_chamber_reveal_v1";
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const meta=k=>global.FactionIdentity?.get?.(k);
 const SCENES=Object.freeze({
  neutral:"/images/factions/faction_chamber_neutral.webp",
  ih:"/images/factions/faction_chamber_inner_howl.webp",
  rb:"/images/factions/faction_chamber_rogue_byte.webp",
  ew:"/images/factions/faction_chamber_echo_wardens.webp",
  pb:"/images/factions/faction_chamber_pack_burners.webp"
 });
 function haptic(kind="light"){try{ if(kind==="success")tg?.HapticFeedback?.notificationOccurred?.("success"); else tg?.HapticFeedback?.impactOccurred?.(kind);}catch(_){}}
 function ensure(){
  if(root&&document.body.contains(root))return root;
  root=document.createElement("div");root.id="factionChamber";root.setAttribute("aria-hidden","true");root.setAttribute("role","dialog");root.setAttribute("aria-modal","true");root.setAttribute("aria-label","Choose your faction");
  root.innerHTML='<div class="fc-scene"><div class="fc-architecture"></div><div class="fc-beam"></div><div class="fc-core"></div><div class="fc-fog"></div><div class="fc-signals" role="group" aria-label="Compare factions"></div></div><div class="fc-ui"><div class="fc-top"><div class="fc-kicker">FACTION SIGNAL</div><button class="fc-close" aria-label="Close">×</button></div><div class="fc-bottom"></div></div>';
  document.body.appendChild(root);root.querySelector(".fc-close").onclick=close;
  root.querySelector(".fc-signals").onclick=e=>{const b=e.target.closest("[data-key]");if(b)select(b.dataset.key)};
  return root;
 }
 function renderSignals(){const host=root.querySelector(".fc-signals");host.innerHTML=global.FactionIdentity.all.map(f=>'<button class="fc-signal '+(active===f.key?"is-active":"")+'" data-key="'+f.key+'" type="button" aria-pressed="'+String(active===f.key)+'"><img src="'+esc(f.icon80)+'" alt=""><span class="fc-signal-name">'+esc(f.name)+'</span></button>').join("");}
 function render(){
  ensure(); const f=meta(active); const sceneKey=f?.key||"neutral";
  root.style.setProperty("--fc-accent",f?.rgb||"145,225,255");
  root.style.setProperty("--fc-scene-image",'url("'+(SCENES[sceneKey]||SCENES.neutral)+'")');
  root.dataset.faction=sceneKey;
  root.classList.toggle("fc-neutral",!f);
  renderSignals();
  const bottom=root.querySelector(".fc-bottom");
  if(!f){bottom.innerHTML='<div class="fc-title">Choose your faction</div><div class="fc-copy">The Pack fractured after the Meme War. The four factions are different answers to that betrayal.</div><div class="fc-traits">PREVIEW ANY FACTION BEFORE YOU COMMIT</div>';return;}
  bottom.innerHTML='<div class="fc-title">'+esc(f.name)+'</div><div class="fc-creed">'+esc(f.creed)+'</div><div class="fc-copy">'+esc(f.doctrine)+'</div><div class="fc-traits">'+f.traits.map(esc).join(" · ")+'</div><div class="fc-choice">Joining sets your allegiance and opens this faction’s HQ. Switching has a cooldown. The creeds are beliefs, not combat classes.</div><div class="fc-actions"><button type="button" class="fc-btn" data-back>COMPARE FACTIONS</button><button type="button" class="fc-btn primary fc-hold" data-bind><i class="fc-hold-fill"></i><span>HOLD TO JOIN</span></button></div>';
  bottom.querySelector("[data-back]").onclick=()=>{
    root?.classList.add("fc-switching");
    setTimeout(()=>{active="";render();requestAnimationFrame(()=>root?.classList.remove("fc-switching"));},110);
  };
  const joinButton=bottom.querySelector("[data-bind]");
  joinButton.setAttribute("aria-label","Join "+f.name);
  ["pointerdown","touchstart"].forEach(ev=>joinButton.addEventListener(ev,startHold,{passive:false}));
  ["pointerup","pointercancel","pointerleave","touchend","touchcancel"].forEach(ev=>joinButton.addEventListener(ev,cancelHold,{passive:false}));
  // Pointer keeps its explicit hold; keyboard/assistive clicks provide an equivalent explicit action.
  joinButton.addEventListener("click", e=>{if(e.detail===0)void bind();});
 }
 function select(k){
  if(busy)return;
  const next=global.FactionIdentity.normalize(k);
  if(!next||next===active)return;
  haptic("light");
  root?.classList.add("fc-switching");
  const restoreFocus = document.activeElement?.dataset?.key === next;
  setTimeout(()=>{
    if (!root?.classList.contains("is-open") || busy) return;
    active=next;
    render();
    if (restoreFocus) root.querySelector(".fc-signal.is-active")?.focus({preventScroll:true});
    requestAnimationFrame(()=>root?.classList.remove("fc-switching"));
  },110);
 }
 function startHold(e){if(e.cancelable)e.preventDefault();if(busy||!active||holdTimer)return;holdStart=performance.now();const btn=e.currentTarget;const tick=now=>{const p=Math.min(1,(now-holdStart)/1050);btn.style.setProperty("--hold",Math.round(p*100)+"%");if(p>=1){holdTimer=0;holdRAF=0;void bind();return;}holdRAF=requestAnimationFrame(tick)};holdTimer=1;holdRAF=requestAnimationFrame(tick);}
 function cancelHold(e){if(e?.cancelable)e.preventDefault();if(holdRAF)cancelAnimationFrame(holdRAF);holdRAF=0;holdTimer=0;e?.currentTarget?.style?.setProperty("--hold","0%");}
 async function refreshBoundJourney(){
  // Join has succeeded on the backend. Refresh server truth before updating UI.
  try { await global.Onboarding?.refreshContinuity?.(); } catch(e) { console.warn("[FactionChamber] tutorial refresh failed",e); }
  try { await global.CTA?.refresh?.(); } catch(e) { console.warn("[FactionChamber] CTA refresh failed",e); }
  try { global.StoryDelivery?.refreshHub?.("faction_bound"); } catch(e) { console.warn("[FactionChamber] journey refresh failed",e); }
  try { global.GuidedNavigation?.refresh?.(); } catch(e) { console.warn("[FactionChamber] guide refresh failed",e); }
 }
 async function bind(){const f=meta(active);if(!f||busy)return;busy=true;const btn=root.querySelector("[data-bind]");if(btn){btn.disabled=true;btn.querySelector("span").textContent="BINDING SIGNAL...";}
  try{
    if(typeof apiPost!=="function")throw new Error("API_NOT_READY");
    // Browser Guest only: a fresh player must complete the narrative Oath before
    // binding a faction. Telegram/APK and existing veteran faction state are untouched.
    if(global.AlphaBrowserGuestV1?.active === true && global.AlphaBrowserGuestV1?.hasSession?.() === true) {
      const tutorialReply = await apiPost("/webapp/tutorial/state", {});
      if(!tutorialReply || tutorialReply.ok === false) throw new Error("TUTORIAL_STATE_UNAVAILABLE");
      const tutorial = tutorialReply.data || tutorialReply.tutorial || tutorialReply;
      const fresh = tutorial.first_signal || tutorial.firstSignal || {};
      if(fresh.eligible === true) {
        const oath = await apiPost("/webapp/oath/state", {});
        if(!oath || oath.ok !== true) throw new Error("OATH_STATE_UNAVAILABLE");
        if(oath.completed !== true && !oath.currentFaction) {
          const awakening = await apiPost("/webapp/awakening/state", {});
          if(!awakening || awakening.ok !== true) throw new Error("AWAKENING_STATE_UNAVAILABLE");
          if(awakening.completed !== true) {
            close();
            try { await global.Awakening?.checkState?.({force:true}); } catch(_) {}
            if(global.Awakening?.isOpen?.() === true) { busy=false; return; }
            throw new Error("Finish Awakening and the Oath before binding a faction.");
          }
          close();
          try { await global.Oath?.checkAndOpen?.({force:true}); } catch(_) {}
          if(!global.Oath?.isOpen?.()) throw new Error("Complete the Oath before binding a faction.");
          busy=false;
          return;
        }
      }
    }
    const run_id="faction:"+Date.now()+":"+Math.random().toString(16).slice(2);const res=await apiPost("/webapp/faction/join",{faction:f.slug,faction_key:f.key,factionSlug:f.slug,run_id});if(!(res&&(res.ok===true||res.success===true||res.data?.ok===true)))throw new Error(res?.reason||res?.data?.reason||"JOIN_FAILED");
   try{localStorage.setItem("ah_faction",f.key)}catch(_){}
   if(global.PLAYER_STATE?.profile)global.PLAYER_STATE.profile.faction=f.key;if(global.PROFILE)global.PROFILE.faction=f.key;
   haptic("success");bottomBound(f);void refreshBoundJourney();setTimeout(()=>{close();global.FactionHQ?.open?.();},900);
  }catch(err){busy=false;if(btn){btn.disabled=false;btn.querySelector("span").textContent="HOLD TO JOIN";btn.style.setProperty("--hold","0%");}alert("Signal bind failed: "+(err?.message||"unknown"));}
 }
 function bottomBound(f){const bottom=root.querySelector(".fc-bottom");bottom.innerHTML='<div class="fc-creed">SIGNAL BOUND</div><div class="fc-title">WELCOME TO '+esc(f.name)+'</div><div class="fc-copy">Your signal is recognized. Entering your HQ.</div>';}
 function open(){ensure();active="";busy=false;root.classList.add("is-open");root.setAttribute("aria-hidden","false");document.documentElement.classList.add("ah-modal-open");render();let seen=false;try{seen=localStorage.getItem(seenKey)==="1";localStorage.setItem(seenKey,"1")}catch(_){}if(!seen){const r=document.createElement("div");r.className="fc-reveal";r.innerHTML="<div><small>PACK SIGNAL DETECTED</small><strong>ONE WOUND.<br>FOUR ANSWERS.</strong></div>";root.appendChild(r);setTimeout(()=>r.remove(),3600);}return true;}
 function close(){cancelHold();root?.classList.remove("is-open");root?.setAttribute("aria-hidden","true");if(!document.querySelector(".is-open"))document.documentElement.classList.remove("ah-modal-open");}
 function init(opts={}){apiPost=opts.apiPost||apiPost;tg=opts.tg||tg||global.Telegram?.WebApp||null;}
 global.FactionChamber={init,open,close,select};
})(window);
