// Authenticated self presentation only. No public display or stat-bearing avatar hooks.
(function (w) {
  "use strict";
  const idPattern = /^[a-f0-9]{32}$/;
  const slots = Object.freeze({title:"Honorary title", frame:"Avatar frame", badge:"Profile badge"});
  const dir = "/assets/heart_of_the_pack/";
  const title = "Heart of the Pack";
  const description = "Awarded for exceptional voluntary service to the Pack.";
  let state = null, session = null, epoch = 0, sequence=0, acceptedSequence=0, busy = false, banner = "";
  let dialog = null, opener = null, openerSurface = "";
  const rendered = new WeakMap();
  const scope = () => w.AHPlayerId?.authScope() || null;
  const same = (a,b) => !!a && !!b && a[0] === b[0] && a[1] === b[1];
  const node = (tag,cls,value) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (value) el.textContent = value;
    return el;
  };
  function guard() {
    const now = scope();
    if (!same(now,session)) {
      if (session || state) { ++epoch; state = null; busy = false; banner = ""; close(false); }
      session = now;
    }
    return now;
  }
  function token() { return {scope:guard(),epoch,sequence:++sequence}; }
  function parse(raw) {
    if (!raw || raw.key !== "heart_of_the_pack" || typeof raw.id !== "string" || !idPattern.test(raw.id)
        || typeof raw.unread !== "boolean" || typeof raw.grantedAt !== "string"
        || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|\+00:00)$/.test(raw.grantedAt)
        || !Number.isFinite(Date.parse(raw.grantedAt)) || Object.keys(slots).some(k=>typeof raw.selected?.[k]!=="boolean")) return null;
    return {id:raw.id, grantedAt:raw.grantedAt, unread:raw.unread,
      hasHearthkeeper:raw.skin === "hearthkeeper",
      selected:Object.fromEntries(Object.keys(slots).map(k=>[k, raw.selected[k]]))};
  }
  function accept(raw,t) {
    if (!same(t?.scope,guard()) || t.epoch !== epoch || t.sequence < acceptedSequence || busy) { refresh(); return false; }
    acceptedSequence=t.sequence;
    const next = parse(raw);
    if (state?.id !== next?.id) close(false);
    if (JSON.stringify(next) !== JSON.stringify(state)) {
      state=next; refresh();
      w.dispatchEvent(new Event("ah:recognition-updated"));
    }
    return true;
  }
  function img(cls,stem,size,size2) {
    const image=node("img",cls);
    image.alt=""; image.decoding="async"; image.loading="lazy";
    image.src=dir+stem+"-"+size+".webp";
    if (size2) image.srcset=image.src+" 1x, "+dir+stem+"-"+size2+".webp 2x";
    image.addEventListener("error",()=>{image.hidden=true;});
    return image;
  }
  function button(label,fn,cls) {
    const b=node("button",cls||"pl-button",label); b.type="button";
    b.addEventListener("click",fn); return b;
  }
  function close(restore=true) {
    const target=opener; opener=null;
    const openedFrom=openerSurface; openerSurface="";
    if (dialog?.open) dialog.close();
    if (dialog) w.navClose?.("packLegacyCeremony");
    dialog?.remove(); dialog=null;
    if (restore) (target?.isConnected ? target : [...document.querySelectorAll("[data-pack-legacy="+openedFrom+"] button")].find(b=>b.offsetWidth>0))?.focus();
  }
  function profileMedia() {
    if (!state?.selected.frame && !state?.selected.badge) return null;
    const art=node("div","pl-profile-media");
    if (state.selected.frame) {
      const frame=node("div","pl-frame-slot");
      const record=w.AHPlayerIdentity?.currentRecord();
      const avatar=w.AHPlayerIdentity?.resolve(record, {variant:"avatar",privateSelf:true});
      if (avatar?.src) {
        const picture=node("img","pl-avatar");
        picture.alt=""; picture.loading="lazy"; picture.decoding="async";
        w.AHPlayerIdentity.mount(picture,record,{variant:"avatar",privateSelf:true});
        // Centered 66 px square in a 206 px display, within the kit's measured 181/512 aperture.
        frame.append(picture,img("pl-frame","frame",256));
        art.append(frame);
      }
    }
    if (state.selected.badge) {
      const badge=img("pl-profile-badge","badge",64,128);
      badge.alt=title+" profile badge";
      art.append(badge);
    }
    return art.childElementCount ? art : null;
  }
  function render(host) {
    const type=host.dataset.packLegacy;
    const visible=!!state && (type!=="compact" || state.selected.badge);
    // Keep attached buttons as focus return targets when the DOM has not changed.
    const rec=w.AHPlayerIdentity?.currentRecord();
    const skin=type==="profile" ? w.AHPlayerIdentity?.resolve(rec,{variant:"avatar",privateSelf:true})?.src : "";
    const signature=visible ? JSON.stringify([state,type,skin]) : "";
    if (signature === rendered.get(host)) return;
    rendered.set(host,signature);
    host.replaceChildren(); host.hidden=!visible;
    if (!visible) return;
    if (type==="compact") {
      const badge=img("pl-compact","badge-compact",48,96);
      badge.alt=title; host.append(badge); return;
    }
    if (type==="mailbox") {
      const b=button(state.unread ? "Open recognition" : "View recognition",e=>open(e.currentTarget));
      const line=node("div","pl-mail-copy");
      line.append(node("strong","",title),node("span","",state.unread?"New recognition":"Read · Permanent honor"));
      host.append(img("pl-seal","seal",96,192),line,b); return;
    }
    const media=profileMedia();
    host.append(node("p","pl-kicker","Pack Legacy · Your private profile"),
      node("h2","",state.selected.title?title:"Honorary recognition"),node("p","pl-detail",description));
    if (media) host.append(media);
    host.append(button("Manage recognition",e=>open(e.currentTarget)));
  }
  function refresh() {
    guard();
    document.querySelectorAll("[data-pack-legacy]").forEach(render);
  }
  function open(target) {
    if (!guard() || !state || !target?.isConnected || target.closest("[hidden]")) return;
    close(false); opener=target; openerSurface=target.closest("[data-pack-legacy]")?.dataset.packLegacy || ""; banner="";
    dialog=node("dialog","pl-dialog");
    dialog.id="packLegacyCeremony";
    dialog.setAttribute("aria-labelledby","pl-ceremony-title");
    dialog.addEventListener("cancel",e=>{e.preventDefault(); close();});
    document.body.append(dialog);
    drawDialog();
    if (typeof dialog.showModal !== "function") { close(); return; }
    dialog.showModal();
    w.navOpen?.(dialog.id,{isOpen:()=>!!dialog?.open,close:()=>close()});
    dialog.querySelector("h2").focus();
  }
  function drawDialog(refocus) {
    if (!dialog || !state) return;
    let header=dialog.querySelector(".pl-ceremony-art");
    if (!header) {
      header=node("img","pl-ceremony-art");
      header.src=dir+"recognition-hero.webp"; header.alt=""; header.decoding="async";
      header.addEventListener("error",()=>{header.hidden=true;});
      dialog.append(header,node("div","pl-ceremony-copy"));
    }
    const body=dialog.querySelector(".pl-ceremony-copy"); body.replaceChildren();
    const heading=node("h2","",title); heading.id="pl-ceremony-title"; heading.tabIndex=-1;
    const recipient=w.AHPlayerIdentity?.currentRecord();
    const name=recipient?.nickname || recipient?.name;
    const date=node("time","pl-date",new Intl.DateTimeFormat(undefined,{dateStyle:"long",timeZone:"UTC"}).format(new Date(state.grantedAt)));
    date.dateTime=state.grantedAt;
    body.append(node("p","pl-kicker",state.unread?"A permanent honor has been awarded":"Your permanent honor"),heading);
    if (typeof name === "string" && name.trim()) body.append(node("p","pl-recipient",name.trim().slice(0,100)));
    body.append(node("p","pl-detail",description),date,
      node("p","pl-detail","This honor is cosmetic only. Your equipped skin and combat stats do not change."));
    const group=node("fieldset","pl-picks");
    group.append(node("legend","","Display on your private profile"));
    for (const [key,label] of Object.entries(slots)) {
      const b=button(label,()=>void action("select",{slot:key,enabled:!state.selected[key]},key));
      b.setAttribute("aria-pressed",String(state.selected[key])); b.dataset.plFocus=key;
      b.append(node("span","pl-pick-state",state.selected[key]?"On":"Off"));
      b.disabled=busy; group.append(b);
    }
    const actions=node("div","pl-actions");
    if (state.hasHearthkeeper && openerSurface === "mailbox" && typeof w.openSkinsModal === "function") {
      body.append(node("p","pl-detail","Hearthkeeper is in your Skins. You can equip it there whenever you like."));
      const skins=button("Open Skins",()=>{
        if (!guard() || !state?.hasHearthkeeper) return;
        close(false);
        w.Mailbox?.close?.();
        void w.openSkinsModal();
      });
      skins.disabled=busy;
      actions.append(skins);
    }
    if (state.unread) {
      const read=button("Acknowledge",()=>void action("read",{},"ack"),"pl-button pl-primary");
      read.disabled=busy; read.dataset.plFocus="ack"; actions.append(read);
    }
    if (typeof w.ShareCard?.openHearth === "function") {
      const share=button("Open in Share Studio",()=>{
        close(false);
        void w.ShareCard.openHearth();
      });
      share.disabled=busy;
      actions.append(share);
    }
    const exit=button("Close",()=>close()); exit.dataset.plFocus="close"; actions.append(exit);
    const status=node("p","pl-status",banner); status.setAttribute("role","status");
    body.append(group,actions,status);
    if (refocus) (body.querySelector("[data-pl-focus="+refocus+"]:enabled") ||
      body.querySelector("[data-pl-focus=close]"))?.focus();
  }
  async function action(kind, body, focus) {
    const active=guard();
    if (!state || busy || !active || typeof w.apiPost !== "function") return;
    const currentId=state.id;
    const review=++epoch;
    busy=true; banner="Saving…"; drawDialog(focus);
    let next, expired=false;
    try {
      const result=await w.apiPost("/webapp/field-mailbox/recognition-"+kind,{recognition:currentId,...body});
      if (result?.ok === true) next=parse(result.recognition);
      else if (result?.status === 404) expired=true;
    } catch (e) { expired=Number(e?.status) === 404; }
    if (!same(active,guard()) || epoch!==review) { refresh(); return; }
    busy=false; ++epoch;
    if (expired) {
      // A newer grant can replace the selected one. Never silently apply the old action to it.
      close(false); state=null; refresh();
      w.dispatchEvent(new Event("ah:recognition-updated"));
      void w.Mailbox?.refresh?.();
      return;
    }
    if (next?.id === currentId) {
      state=next; banner=kind==="read"?"Acknowledged. This honor stays in your Mailbox.":"Saved.";
      refresh(); w.dispatchEvent(new Event("ah:recognition-updated"));
    } else banner="Could not save. Your previous settings are unchanged.";
    drawDialog(focus);
  }
  function unread() { guard(); return state?.unread === true ? 1 : 0; }
  w.addEventListener("ah:profile-updated",refresh);
  w.addEventListener("ah:session-state-changed",refresh);
  w.addEventListener("pageshow",refresh);
  document.addEventListener("visibilitychange",refresh);
  w.AHPackLegacy=Object.freeze({token,accept,refresh,unread});
})(window);
