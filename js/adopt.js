// Alpha Husky WebApp — Adoption Center V2.
// Production contracts: POST /webapp/adopt/state and /webapp/adopt/buy { petType, run_id }.
(function () {
  const S = {
    apiPost: null, tg: null, dbg: false, busy: false, state: null,
    back: null, body: null, backBtn: null, title: null, escHandler: null,
    view: "gallery", selected: null, sprites: [], previewTimer: null, navOpen: false,
    reloadNeeded: false, lastFocus: null, detailOpener: null, onReturn: null, retryPurchase: null
  };
  const log = (...a) => S.dbg && console.log("[Adopt]", ...a);
  function el(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function toast(msg) {
    if (typeof window.toast === "function") return window.toast(msg);
    const t = el("div", "adopt-toast", String(msg || ""));
    document.body.appendChild(t);
    setTimeout(() => t.classList.add("show"), 10);
    setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 250); }, 2200);
  }
  function makeRunId(prefix, key) {
    if (typeof window.AH_makeRunId === "function") return window.AH_makeRunId(prefix, key);
    try { return crypto.randomUUID(); } catch (_) {}
    return `rid_${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}_${String(key || "").slice(0, 24)}`;
  }
  function petKey(p) { return (p && (p.petType || p.pet_type || p.type || p.key || p.id)) || ""; }
  // Presentation aliases only. Checkout, ownership and evolution keep the
  // exact canonical IDs from their current response.
  const DISPLAY_NAMES = Object.freeze({
    husky:"Husky Pup", defaultpup:"Default Pup", rustypup:"Rusty Pup", robopup:"Robo Pup",
    crowpup:"Crow Pup", darkhuskypup:"Dark Husky Pup", icywolf:"Icy Wolf", fennecfox:"Fennec Fox",
    fracture_sentinel_pup:"Fracture Sentinel Pup", howliday_gecko:"Howliday Gecko",
    nebulapup:"Nebula Pup", arclynxkit:"Arc Lynx Kit", frostfawn:"Frost Fawn", howlbyte:"Howlbyte",
    husky_alpha:"Husky Alpha", default_alpha:"Default Alpha", rustfang:"Rustfang", rustypup_alpha:"Rustfang",
    icywolf_alpha:"Icy Wolf Alpha", robo_alpha:"Robo Alpha", crow_alpha:"Crow Alpha",
    darkhusky_alpha:"Dark Husky Alpha", fennecfox_alpha:"Fennec Fox Alpha",
    fracture_sentinel:"Fracture Sentinel", arclynx_stalker:"Arc Lynx Stalker",
    nebula_warden:"Nebula Warden", glacier_stag:"Glacier Stag"
  });
  const LOCAL_PORTRAITS = Object.freeze({
    defaultpup:"/images/pet_progression/v1/defaultpup.webp",
    default_alpha:"/images/pet_progression/v1/default_alpha.webp",
    husky_alpha:"/images/pet_progression/v1/husky_alpha.webp",
    icywolf_alpha:"/images/pet_progression/v1/icywolf_alpha.webp",
    rustfang:"/images/pet_progression/v1/rustfang.webp",
    rustypup_alpha:"/images/pet_progression/v1/rustfang.webp"
  });
  function visualKey(p) {
    const key=petKey(p);
    return typeof key==="string" ? key.trim().toLowerCase().replace(/_pet$/,"") : "";
  }
  function petName(p) {
    const key=visualKey(p);
    const raw=typeof p?.name==="string"?p.name.trim():"";
    const nameKey=raw.toLowerCase();
    const isKey=nameKey===key || nameKey===String(petKey(p)).trim().toLowerCase() || /^\w+_\w+$/.test(raw);
    if(key==="husky" && nameKey==="husky")return DISPLAY_NAMES.husky;
    if(raw && !isKey)return raw;
    return Object.hasOwn(DISPLAY_NAMES,key)?DISPLAY_NAMES[key]:"Companion";
  }
  function isExclusive(p) { return !!(p.exclusive || p.isExclusive || String(p.rarity || "").toLowerCase() === "exclusive" || Number(p.price_tokens ?? p.tokens ?? p.tokenCost ?? p.cost?.tokens ?? p.cost?.token ?? 0) > 0); }
  function isOwned(p) { return !!(p.owned || p.isOwned); }
  function isPreviewOnly(p) { return !!(p.previewOnly || p.preview_only || p.isPreviewOnly); }
  function isActive(p, state) {
    if (!isOwned(p)) return false;
    if (p.active === true || p.isActive === true || p.is_active === true || p.equipped === true) return true;
    const activeId = state?.activePetId ?? state?.active_pet_id;
    const offerId = p.id ?? p.petId ?? p.pet_id;
    return activeId != null && offerId != null && String(activeId) === String(offerId);
  }
  const roles = Object.freeze({feral:"Feral", mystic:"Mystic", trickster:"Trickster"});
  const matchup = Object.freeze({feral:"trickster", trickster:"mystic", mystic:"feral"});
  const stats = [["strength","Strength"],["agility","Agility"],["defense","Defense"],
    ["vitality","Vitality"],["luck","Luck"],["intelligence","Intelligence"]];
  const fmt = n => new Intl.NumberFormat("en-US").format(n);
  function amount(n) {
    if (typeof n !== "number" && (typeof n !== "string" || !/^\d+$/.test(n))) return null;
    const value = Number(n);
    return Number.isSafeInteger(value) && value >= 0 ? value : null;
  }
  const currency = key => key === "bones" ? "Bones" : "Legacy credits";
  const quote = p => {
    const raw = {bones:p?.price ?? p?.price_bones ?? p?.bones ?? p?.boneCost ?? p?.cost?.bones,
      tokens:p?.price_tokens ?? p?.tokens ?? p?.tokenCost ?? p?.cost?.tokens ?? p?.cost?.token};
    const parsed = Object.entries(raw).filter(([,n]) => n != null).map(([key,n]) => [key,amount(n)]);
    return parsed.length && parsed.every(([,n]) => n !== null) ? parsed.filter(([,n]) => n > 0) : null;
  };
  function priceText(p) {
    return quote(p)?.map(([key,n]) => fmt(n)+" "+currency(key)).join(" + ") || "Price unavailable";
  }
  function balances(state) {
    const r = state?.resources || state?.balances || state || {};
    return {bones:amount(r.bones), tokens:amount(r.tokens ?? r.token)};
  }
  function offerState(p) {
    if (isActive(p,S.state)) return "Equipped";
    if (isOwned(p)) return "Owned";
    if (p.acquisition === "starter") return "Free starter";
    if (isPreviewOnly(p)) return "Preview only";
    if (p.canBuy === false) return "Locked";
    const cost = quote(p);
    if (p.canBuy !== true || !cost?.length || !petKey(p)) return "Unverified";
    // The current checkout only debits one currency; don't advertise a mixed
    // quote as actionable until a server contract supports both in one receipt.
    if (cost.length !== 1) return "Check requirements";
    const [[key,n]] = cost;
    const balance = balances(S.state)[key];
    return balance === null ? "Balance unavailable" : balance < n ? (key === "bones" ? "Needs Bones" : "Needs legacy credits") : "Ready to adopt";
  }
  function offers(state) {
    const o = state?.offers || state?.catalog || state?.adopt || {};
    const valid = rows => Array.isArray(rows) ? rows.filter(row => row && typeof row === "object") : [];
    return {
      starter:valid(o.starter), locked:valid(o.locked),
      preview:valid(o.preview || o.previews || o.animatedPreview || o.animated),
      token:valid(o.token || o.tokens || o.tokenPets || o.exclusive || o.exclusiveTokens),
      bones:valid(o.bones || o.bonePets || o.standard || o.free)
    };
  }
  function humanReason(reason, p) {
    const R = String(reason || "").toUpperCase();
    if (R.includes("SENTINEL_SET_REQUIRED")) return "Equip the full Fracture Sentinel set to adopt this companion.";
    if (R.includes("NOT_ENOUGH_TOKENS")) return "Not enough legacy credits.";
    if (R.includes("NOT_ENOUGH_BONES")) return "Not enough Bones.";
    if (R.includes("NOT_ENOUGH_FUNDS")) {
      const cost = quote(p);
      return cost?.length === 1 ? (cost[0][0] === "bones" ? "Not enough Bones." : "Not enough legacy credits.") : "Not enough funds.";
    }
    if (R.includes("ALREADY_OWNED")) return "You already own this companion. Refreshing your pack status.";
    if (R.includes("CONFLICT")) return "Adoption could not be confirmed. Refresh before trying again.";
    if (R.includes("NOT_FOR_SALE") || R.includes("UNKNOWN_PET") || R.includes("BAD_PET")) return "This companion is not available for adoption.";
    if (R.includes("UNAUTHORIZED") || R.includes("HTTP_401")) return "Sign in again to open Adoption Center.";
    return "Could not confirm the adoption. Check your pack before trying again.";
  }
  function roleOf(p) {
    const raw = p?.adoptionProfile?.archetype ?? p?.archetype;
    return typeof raw === "string" && Object.hasOwn(roles,raw) ? raw : "";
  }
  function roleBadge(role) {
    const badge = el("span","adopt-role");
    if (!Object.hasOwn(roles,role)) return badge;
    const icon = el("img");
    icon.src = "/images/pet_arena/v1/decision-emblems/"+role+".webp";
    icon.width = 24; icon.height = 24; icon.alt = ""; icon.decoding = "async"; icon.loading = "lazy";
    badge.append(icon,el("span","",roles[role]));
    return badge;
  }
  function section(title, cls = "") {
    const box = el("section","adopt-panel "+cls);
    box.appendChild(el("h3","",title));
    return box;
  }
  function action(copy, fn, cls = "adopt-preview") {
    const b = el("button",cls,copy);
    b.type = "button";
    b.addEventListener("click",fn);
    return b;
  }
  function goToQuests() {
    if (S.busy || typeof window.HomeNav?.openQuests !== "function") return;
    S.onReturn = null; // avoid reopening Den over the chosen destination.
    close();
    window.HomeNav.openQuests();
  }
  function clearSprites() {
    if (S.previewTimer) clearTimeout(S.previewTimer);
    S.previewTimer = null;
    S.sprites.forEach(sprite => { try { sprite?.destroy?.(); } catch (_) {} });
    S.sprites = [];
  }
  function art(p, cls, animated) {
    const wrap=el("div", `adopt-art ${cls}`);
    const previous=p?.img || p?.icon || p?.pet_img || p?.pet_icon || p?.image || "";
    const key=visualKey(p);
    const base=window.PetSprite?.baseIcyWolfPortrait?.(p) || "";
    const local=Object.hasOwn(LOCAL_PORTRAITS,key)?LOCAL_PORTRAITS[key]:"";
    const urls=[...new Set([base,local,previous].filter(Boolean))];
    const hasSheet=window.PetSprite?.hasSprite?.(p)===true;
    if(!base && animated && hasSheet && !document.querySelector(".ah-perf-lite") && !window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      try {
        const sprite=window.PetSprite.mount(wrap,p,{state:"idle",className:"adopt-pet-sprite",fallbackUrl:urls[0],alt:petName(p)});
        if(sprite){S.sprites.push(sprite);return {wrap,sprite};}
      } catch(e){log("sprite fallback",e);}
    }
    function unavailable(){
      const fallback=el("span","adopt-art-fallback","Portrait unavailable");
      wrap.replaceChildren(fallback);
    }
    function stillFromSheet(){
      if(!hasSheet)return unavailable();
      const meta=p.sprite || p.spriteMeta || p.sprite_meta || p.animatedSprite;
      const source=p.spriteSheetUrl || p.sprite_sheet_url || p.spritesheetUrl || p.spriteSheet;
      const w=Number(meta?.frameW),h=Number(meta?.frameH),idle=meta?.rows?.idle;
      const row=typeof idle==="object"?idle.row:idle;
      if(!source || !Number.isSafeInteger(w)||w<1||w>1024||!Number.isSafeInteger(h)||h<1||h>1024||
        !Number.isSafeInteger(row)||row<0||row>16)return unavailable();
      const spriteImage=new Image();
      spriteImage.decoding="async";
      spriteImage.onload=()=>{
        if(!wrap.isConnected)return;
        if(spriteImage.naturalWidth<w || spriteImage.naturalHeight<h*(row+1))return unavailable();
        const canvas=el("canvas","adopt-static-sprite");
        canvas.width=w;canvas.height=h;canvas.setAttribute("role","img");canvas.setAttribute("aria-label",petName(p));
        const ctx=canvas.getContext("2d");
        if(!ctx)return unavailable();
        ctx.drawImage(spriteImage,0,row*h,w,h,0,0,w,h);
        wrap.replaceChildren(canvas);
      };
      spriteImage.onerror=()=>{if(wrap.isConnected)unavailable();};
      spriteImage.src=source;
    }
    if(urls.length){
      const img=new Image();img.alt=petName(p);img.loading=animated?"eager":"lazy";img.decoding="async";
      img.onerror=()=>{
        if(urls.length)img.src=urls.shift();
        else {img.remove();stillFromSheet();}
      };
      img.src=urls.shift();
      wrap.appendChild(img);
    }else stillFromSheet();
    return {wrap,sprite:null};
  }
  function stateTag(p) {
    const state = offerState(p);
    return el("span","adopt-state"+(state==="Equipped"?" is-active":state==="Owned"?" is-owned":""),state);
  }
  function galleryCard(p) {
    const card = el("button", `adopt-card ${isExclusive(p) ? "is-exclusive" : "is-standard"}`);
    card.type = "button";
    card.setAttribute("aria-label", `View ${petName(p)} · ${offerState(p)}`);
    card.appendChild(art(p,"adopt-card-art",false).wrap);
    const info = el("div","adopt-card-info");
    info.appendChild(el("div","adopt-card-name",petName(p)));
    const role = roleOf(p);
    if (role) info.appendChild(roleBadge(role));
    const tags = el("div","adopt-card-tags");
    const rarity = rarityOf(p);
    if (rarity) card.dataset.rarity = rarity.toLowerCase();
    if (rarity) tags.appendChild(el("span","adopt-rarity",rarity));
    tags.appendChild(stateTag(p));
    info.appendChild(tags);
    info.appendChild(el("div","adopt-card-price",isOwned(p) ? "In your pack" :
      p.acquisition === "starter" ? "No cost · Starter companion" : isPreviewOnly(p) ? "Not for adoption" : priceText(p)));
    card.appendChild(info);
    card.addEventListener("click", () => showDetail(p,card));
    return card;
  }
  function rarityOf(p) {
    const rarity = p?.adoptionProfile?.rarity ?? p?.rarity;
    return typeof rarity === "string" && /^[a-z ]{2,20}$/i.test(rarity) ? rarity : "";
  }
  function gallerySection(title, items, empty, about) {
    const box = el("section","adopt-section");
    box.appendChild(el("h2","adopt-section-heading",title));
    if (about) box.appendChild(el("p","adopt-subtle",about));
    if (!items.length) box.appendChild(el("p","adopt-empty",empty));
    else {
      const grid = el("div","adopt-grid");
      items.forEach(p=>grid.appendChild(galleryCard(p)));
      box.appendChild(grid);
    }
    return box;
  }
  function renderGallery() {
    const {starter, preview, token, bones, locked} = offers(S.state);
    const b = balances(S.state);
    const intro = el("div","adopt-intro");
    intro.appendChild(el("div","adopt-eyebrow","COMPANION DEN"));
    intro.appendChild(el("h2","adopt-intro-title","Find your companion"));
    intro.appendChild(el("p","adopt-intro-line","Every bond begins with a choice."));
    const bal = el("div","adopt-bal");
    for (const key of ["bones","tokens"]) if (b[key] !== null || key === "bones" || token.length)
      bal.appendChild(el("span","adopt-balance",currency(key)+" · "+(b[key] === null ? "Balance unavailable" : fmt(b[key]))));
    intro.appendChild(bal);
    S.body.appendChild(intro);
    if (starter.length) S.body.appendChild(gallerySection("Starter companion",starter,""));
    // On older responses the nominal starter offer isn't a purchase path.
    // The backend's ensure_pets() already creates Husky Pup for empty packs.
    const standard = bones.filter(p => petKey(p) !== "husky" || (isOwned(p) && !starter.length));
    if (!starter.length && bones.some(p=>petKey(p)==="husky" && !isOwned(p)))
      intro.appendChild(el("p","adopt-subtle","Husky Pup is the free starter for an empty pack. It is not a paid offer here."));
    const ordered = [...standard.filter(p=>offerState(p)==="Ready to adopt"), ...standard.filter(p=>offerState(p)!=="Ready to adopt")];
    S.body.appendChild(gallerySection("Adopt with Bones",ordered,"No Bones offers are listed right now.","In-game currency. No wallet needed."));
    if (locked.length) S.body.appendChild(gallerySection("Unlock requirements",locked,""));
    if (token.length) S.body.appendChild(gallerySection("Legacy credits",token,"","These are existing in-game credits, not $HOWL. A current earning route for new players is not confirmed."));
    if (preview.length) S.body.appendChild(gallerySection("Preview only",preview,""));
  }
  function renderAdoptionBlock(info,p) {
    const state = offerState(p);
    const cost = quote(p);
    const box = section(isOwned(p) ? "Pack status" : p.acquisition==="starter" || isPreviewOnly(p) ? "Availability" : "Adoption cost","adopt-quote");
    const heading = el("strong","adopt-price-total",isOwned(p) ? state : p.acquisition==="starter" ? "Free starter · No purchase" : isPreviewOnly(p) ? "Preview only" : priceText(p));
    box.appendChild(heading);
    if (isOwned(p) && (typeof window.MyPets?.open === "function" || typeof window.ensureMyPetsLoaded === "function")) {
      box.appendChild(action("Review your companion", () => openDen(p.id ?? p.petId ?? p.pet_id),"adopt-buy"));
    }
    if (!isOwned(p) && !isPreviewOnly(p) && p.acquisition !== "starter") {
      const known = balances(S.state);
      if (cost?.length) for (const [key,n] of cost) {
        const have = known[key];
        box.appendChild(el("p","adopt-subtle",have === null ? currency(key)+": balance unavailable." :
          fmt(have)+" / "+fmt(n)+" "+currency(key)+(have < n ? " · "+fmt(n-have)+" to go" : "")));
      }
      if (cost?.length === 1) {
        const [key,n] = cost[0];
        const have = known[key];
        if (have !== null && p.canBuy === true && key === "bones") {
          const progress = el("progress","adopt-progress");
          progress.max = n; progress.value = Math.min(have,n); progress.setAttribute("aria-label","Bones toward adoption");
          box.appendChild(progress);
          if (have < n) {
            const source = el("div","adopt-earn");
            source.appendChild(el("p","adopt-subtle","No eligible Bones reward is confirmed here."));
            // Quest Board can record tutorial progress. Never open or fetch
            // it in the background; exploration is an explicit player action.
            if (typeof window.HomeNav?.openQuests === "function")
              source.appendChild(action("Browse Quest Board",goToQuests));
            box.appendChild(source);
          }
        }
        if (key === "tokens") box.appendChild(el("p","adopt-subtle","Uses existing in-game credits, not $HOWL. No current earning route for new players is confirmed."));
      }
      const pieces = amount(p.adoptionProfile?.requiresEquippedPieces);
      if(p.disabledReason==="SENTINEL_SET_REQUIRED" || (p.canBuy===true && pieces>0)){
        const count=pieces>0 ? " ("+pieces+" pieces)" : "";
        box.appendChild(el("p","adopt-subtle","Requires the full Fracture Sentinel set equipped"+count+"."));
      }
      if (state !== "Ready to adopt") {
        const message = p.disabledReason === "SENTINEL_SET_REQUIRED" ? "" :
          p.disabledReason === "ALREADY_OWNED" ? "You already own this companion line. Review it in Companion Den." :
          state === "Locked" ? "This offer is not currently available." : state === "Check requirements" ?
          "The current checkout does not confirm this combined price." : "";
        if (message) box.appendChild(el("p","adopt-subtle",message));
      }
      if (state === "Ready to adopt") {
        const button = action("Adopt companion", () => {
          if (S.busy || offerState(p)!=="Ready to adopt") return;
          const confirm = el("div","adopt-confirm");
          const start=action("Confirm adoption",()=>buyPet(p),"adopt-buy");
          confirm.append(el("p","adopt-subtle","Adopt "+petName(p)+" for "+priceText(p)+"?"),start,
            action("Cancel",()=>{confirm.replaceWith(button);button.focus();}));
          button.replaceWith(confirm);
          start.focus();
        },"adopt-buy");
        box.appendChild(button);
      }
    }
    info.appendChild(box);
  }
  function renderDecision(info,p) {
    const profile = p.adoptionProfile;
    const role = roleOf(p);
    if (role) {
      const panel = section("Arena matchup");
      for (const [other,good] of [[matchup[role],true],[Object.keys(matchup).find(key=>matchup[key]===role),false]]) {
        const row = el("div","adopt-matchup "+(good?"is-good":"is-bad"));
        row.append(roleBadge(other),el("strong","",(good?"Advantage · +10%":"Disadvantage · −10%")+" attack power"));
        panel.appendChild(row);
      }
      panel.appendChild(el("p","adopt-subtle","Pet Arena only. Not a guaranteed outcome."));
      info.appendChild(panel);
    } else if (!isPreviewOnly(p)) {
      const panel=section("Arena archetype");
      panel.appendChild(el("p","adopt-subtle","Archetype unavailable in this catalog response."));
      info.appendChild(panel);
    }
    if (isPreviewOnly(p)) return;
    const statPanel = section("Base stats · before training");
    if (profile?.baseStats && stats.every(([key])=>amount(profile.baseStats[key])!==null)) {
      const grid=el("dl","adopt-stats");
      for (const [key,copy] of stats) {
        const cell=el("div");cell.append(el("dt","",copy),el("dd","",fmt(amount(profile.baseStats[key]))));grid.appendChild(cell);
      }
      statPanel.appendChild(grid);
    } else statPanel.appendChild(el("p","adopt-subtle","Base stats unavailable."));
    info.appendChild(statPanel);
    const passivePanel=section("Arena passives");
    const pool=Array.isArray(profile?.passives)?profile.passives.filter(row=>row&&typeof row.name==="string").slice(0,6):[];
    if (pool.length) {
      passivePanel.appendChild(el("p","adopt-subtle",isOwned(p)?"Companion Den shows actual learned levels.":"Learnable, not active at adoption."));
      for (const row of pool) {
        const item=el("div","adopt-passive");
        item.appendChild(el("strong","",row.name));
        if (typeof row.description === "string") item.appendChild(el("p","adopt-subtle",row.description));
        passivePanel.appendChild(item);
      }
      const c=profile.firstPassiveCost;
      if(amount(c?.runeDust)!==null&&amount(c?.moonstoneOrb)!==null) {
        const parts = [[c.runeDust,"Rune Dust"],[c.moonstoneOrb,"Moonstone Orb"]].filter(([n])=>n>0).map(([n,key])=>fmt(n)+" "+key);
        if(parts.length) passivePanel.appendChild(el("p","adopt-subtle","First level per passive: "+parts.join(" + ")+"."));
      }
    } else passivePanel.appendChild(el("p","adopt-subtle","Learnable passives unavailable in this catalog response."));
    info.appendChild(passivePanel);
  }
  function renderDetail(p) {
    const surface = el("div",`adopt-detail ${isExclusive(p) ? "is-exclusive" : "is-standard"}`);
    const top = el("div","adopt-detail-stage");
    const identity = el("div","adopt-detail-identity");
    const rarity=rarityOf(p);
    if (rarity) surface.dataset.rarity = rarity.toLowerCase();
    identity.appendChild(el("span","adopt-eyebrow",rarity || (isOwned(p) ? "YOUR PACK" : isPreviewOnly(p) ? "PREVIEW" : p.acquisition === "starter" ? "STARTER" : quote(p)?.some(([key])=>key==="tokens") ? "LEGACY OFFER" : "ADOPTION OFFER")));
    identity.appendChild(el("h2","adopt-detail-name",petName(p)));
    if (roleOf(p)) identity.appendChild(roleBadge(roleOf(p)));
    if(p.desc)identity.appendChild(el("p","adopt-subtle",p.desc));
    identity.appendChild(stateTag(p));
    const artwork=art(p,"adopt-detail-art",true);
    top.append(artwork.wrap,identity);surface.appendChild(top);
    const info=el("div","adopt-detail-info");
    renderAdoptionBlock(info,p);
    const path=p.evolution;
    if (!isPreviewOnly(p) && path?.target?.name && Number.isSafeInteger(path.requiredLevel) && path.requiredLevel>0) {
      const evolution=section("Evolution","adopt-evolve");
      const target=el("div","adopt-evolve-row");
      const form=path.target;
      const desc=el("div");
      desc.append(el("strong","",petName(form)),el("p","adopt-subtle","Level "+path.requiredLevel+" required. Other requirements in Companion Den."));
      if (form.img || form.icon || form.image || Object.hasOwn(LOCAL_PORTRAITS,visualKey(form))) target.appendChild(art(form,"adopt-evolve-art",false).wrap);
      target.appendChild(desc);evolution.appendChild(target);info.appendChild(evolution);
    }
    if (!isPreviewOnly(p)) {
      const details=el("details","adopt-inspector");
      details.appendChild(el("summary","","Arena role, stats and abilities"));
      renderDecision(details,p);
      info.appendChild(details);
    }
    if(artwork.sprite&&Object.hasOwn(p.sprite?.rows||{},"walk")) {
      info.appendChild(action("Preview motion",()=>{
        artwork.sprite.play("walk");
        if(S.previewTimer)clearTimeout(S.previewTimer);
        S.previewTimer=setTimeout(()=>artwork.sprite.play("idle"),2400);
      }));
    }
    surface.appendChild(info);S.body.appendChild(surface);
  }
  function renderSuccess(p) {
    const surface = el("div", `adopt-success ${isExclusive(p) ? "is-exclusive" : "is-standard"}`);
    surface.appendChild(el("div", "adopt-eyebrow", "A NEW BOND"));
    surface.appendChild(art(p, "adopt-success-art", true).wrap);
    surface.appendChild(el("h2", "", `${petName(p)} joined your pack.`));
    surface.appendChild(el("p", "", "Your journey continues together."));
    if (typeof window.MyPets?.open === "function" || typeof window.ensureMyPetsLoaded === "function") {
      surface.appendChild(action("Meet your companion", () => openDen(p.confirmedPetId),"adopt-buy"));
    }
    surface.appendChild(action("Keep exploring", returnToGallery));
    S.body.appendChild(surface);
  }
  function render() {
    if (!S.body) return;
    clearSprites();
    S.body.replaceChildren();
    S.body.scrollTop = 0;
    S.title.textContent = S.view === "success" ? "NEW COMPANION" : "Adoption Center";
    S.backBtn.textContent = S.view === "gallery" ? "← Back" : "← Companions";
    if (S.view === "gallery") renderGallery();
    else if (S.view === "detail" && S.selected) renderDetail(S.selected);
    else if (S.view === "success" && S.selected) renderSuccess(S.selected);
  }
  function showDetail(p,opener) { S.detailOpener = opener?.getAttribute("aria-label"); S.selected = p; S.view = "detail"; render(); S.backBtn?.focus(); }
  async function returnToGallery() {
    if (S.busy) return;
    S.view = "gallery";
    S.selected = null;
    if (S.reloadNeeded) {
      try { S.state = await loadState(); S.reloadNeeded = false; }
      catch (e) { log("reload error", e); toast("Could not refresh companions. Try reopening the center."); }
    }
    render();
    const next=Array.from(S.body?.querySelectorAll(".adopt-card") || []).find(node=>node.getAttribute("aria-label")?.split(" · ")[0]===S.detailOpener?.split(" · ")[0]);
    (next || S.backBtn)?.focus();
    S.detailOpener=null;
  }
  async function loadState() {
    if (!S.apiPost) throw new Error("Adopt not initialized (apiPost missing)");
    const out = await S.apiPost("/webapp/adopt/state", {});
    const state=out?.data ?? out;
    if(out?.ok===false || !(state?.offers || state?.catalog || state?.adopt)) throw new Error(out?.reason || "STATE_FAIL");
    return state;
  }
  async function buyPet(p) {
    if (S.busy || S.selected !== p || offerState(p) !== "Ready to adopt") return;
    const actor=window.__ahAlphaAccountSession || S.tg?.initDataUnsafe?.user?.id || null;
    const key=JSON.stringify([petKey(p),quote(p)]);
    const previous=S.retryPurchase;
    const run=actor!==null && previous?.actor===actor && previous.key===key ? previous.run : makeRunId("adopt",petKey(p));
    S.retryPurchase={actor,key,run};
    S.busy=true;
    const buy=S.body?.querySelector(".adopt-buy");
    if(buy){buy.disabled=true;buy.textContent="Adopting…";}
    try {
      const out=await S.apiPost("/webapp/adopt/buy",{petType:petKey(p),run_id:run});
      if(out?.ok===false)throw Object.assign(new Error("rejected"),{data:out});
      const adopted=(out?.data ?? out)?.adopted;
      if(out?.ok!==true || !adopted?.petId || adopted.type!==petKey(p)) throw new Error("No confirmed receipt");
      S.retryPurchase=null;
      S.selected={...p,name:adopted.name || petName(p),owned:true,confirmedPetId:adopted.petId};
      S.reloadNeeded=true;
      try { S.state=await loadState();S.reloadNeeded=false; }
      catch(e){log("post-adoption refresh error",e);}
      S.view="success";render();
    } catch(e) {
      const reason=e?.data?.reason;
      toast(humanReason(reason,p));
      if (["NOT_ENOUGH_FUNDS","NOT_ENOUGH_BONES","NOT_ENOUGH_TOKENS","ALREADY_OWNED",
        "SENTINEL_SET_REQUIRED","NOT_FOR_SALE","UNKNOWN_PET","UNAUTHORIZED"].includes(reason)) S.retryPurchase=null;
      // Refresh after refusal or lost confirmation; never infer a successful grant.
      try {
        S.state=await loadState();
        const lists=Object.values(offers(S.state)).flat();
        const current=lists.find(row=>petKey(row)===petKey(p));
        S.selected=current || {...p,owned:reason === "ALREADY_OWNED",canBuy:false};
        if (current?.owned === true) S.retryPurchase=null;
      } catch (_) {
        S.selected={...p,canBuy:false};
        S.reloadNeeded=true;
      }
    } finally {
      S.busy=false;
      if(S.view==="detail") {
        render();
        (S.body?.querySelector(".adopt-buy") || S.backBtn)?.focus();
      }
    }
  }
  async function openDen(petId) {
    if (S.busy) return;
    const source = S.back;
    try {
      if (typeof window.MyPets?.open !== "function")
        await window.ensureMyPetsLoaded?.(S.apiPost,S.tg,S.dbg);
      if (S.back !== source || S.busy) return;
      if (typeof window.MyPets?.open !== "function") throw Error("Den unavailable");
      const returning = !!S.onReturn;
      close(typeof petId === "string" ? petId : null);
      if (!returning) await window.MyPets.open({petId});
    } catch (_) { toast("Your Companion Den could not be opened."); }
  }
  function close(petId) {
    if (S.busy) return;
    clearSprites();
    S.back?.remove();
    if (S.navOpen) window.navClose?.("adoptionCenterModal");
    S.navOpen = false;
    document.body.classList.remove("adopt-lock");
    if (S.escHandler) document.removeEventListener("keydown", S.escHandler);
    S.escHandler = null;
    S.back = S.body = S.backBtn = S.title = null;
    S.view = "gallery";
    S.selected = null;
    S.detailOpener = null;
    S.lastFocus?.focus?.();
    S.lastFocus = null;
    const onReturn = S.onReturn;
    S.onReturn = null;
    try { onReturn?.(typeof petId === "string" ? petId : null); } catch (e) { log("return to companion den failed", e); }
  }
  function goBack() { if (S.busy) return; if (S.view === "gallery") close(); else returnToGallery(); }
  function buildModal() {
    ensureStyles();
    if (S.back) close();
    S.lastFocus = document.activeElement;
    const back = el("div", "adopt-backdrop");
    const modal = el("div", "adopt-modal");
    modal.id = "adoptionCenterModal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "adopt-title");
    const head = el("div", "adopt-head");
    const backBtn = el("button", "adopt-backbtn", "← Back");
    backBtn.type = "button";
    backBtn.addEventListener("click", goBack);
    const title = el("div", "adopt-title", "Adoption Center");
    title.id = "adopt-title";
    const closeBtn = el("button", "adopt-close", "×");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close Adoption Center");
    closeBtn.addEventListener("click", close);
    head.append(backBtn, title, closeBtn);
    const body = el("div", "adopt-body");
    modal.append(head, body);
    back.appendChild(modal);
    back.addEventListener("click", e => { if (e.target === back) close(); });
    S.escHandler = e => { if (e.key === "Escape") goBack(); };
    document.addEventListener("keydown", S.escHandler);
    S.back = back; S.body = body; S.backBtn = backBtn; S.title = title;
  }
  async function open({ onReturn } = {}) {
    if (S.back) return;
    buildModal();
    S.onReturn = typeof onReturn === "function" ? onReturn : null;
    document.body.appendChild(S.back);
    if (typeof window.navOpen === "function" && typeof window.navClose === "function") {
      S.navOpen = true;
      window.navOpen("adoptionCenterModal", {
        isOpen: () => !!S.back?.isConnected,
        canClose: () => {
          if (S.busy) return false;
          if (S.view !== "gallery") { void returnToGallery(); return false; }
          return true;
        },
        close,
        fallback: false
      });
    }
    document.body.classList.add("adopt-lock");
    S.backBtn.focus();
    const body = S.body;
    await refreshGallery(body);
  }
  async function refreshGallery(body) {
    body.replaceChildren(el("p","adopt-empty","Loading companions…"));
    try { const state = await loadState(); if (S.body === body) { S.state = state; render(); } }
    catch(e) {
      log("open error",e);
      if (S.body === body) body.replaceChildren(el("p","adopt-empty","Could not load Adoption Center."),
        action("Retry",()=>refreshGallery(body)));
    }
  }
  function init({ apiPost, tg, dbg } = {}) {
    if (apiPost) S.apiPost = apiPost;
    if (tg) S.tg = tg;
    if (typeof dbg === "boolean") S.dbg = dbg;
    return true;
  }
  function ensureStyles() {
    if (document.getElementById("adopt-styles")) return;
    const style = document.createElement("style");
    style.id = "adopt-styles";
    style.textContent = `
      .adopt-backdrop{position:fixed;inset:0;z-index:9999;background:rgba(2,5,10,.82);display:flex;align-items:flex-end;justify-content:center;color:#eaf3f6;font-family:inherit}
      .adopt-modal{box-sizing:border-box;width:100%;max-width:720px;height:100%;height:100dvh;display:flex;flex-direction:column;min-width:0;overflow:hidden;background:#0b1018;border:1px solid rgba(145,193,213,.17);box-shadow:0 -18px 60px #000b}
      .adopt-head{flex:none;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;min-height:52px;padding:var(--ah-inset-top, env(safe-area-inset-top, 0px)) 12px 0;background:#111a24;border-bottom:1px solid rgba(153,206,226,.13)}
      .adopt-title{text-align:center;font-size:13px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;white-space:nowrap}
      .adopt-backbtn,.adopt-close{border:0;background:none;color:#d7ebf2;cursor:pointer;min-height:44px;min-width:44px;font:700 12px inherit}
      .adopt-backbtn{text-align:left;padding:0 4px}.adopt-close{justify-self:end;font-size:24px;line-height:1}
      .adopt-body{box-sizing:border-box;flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:16px 16px calc(24px + var(--ah-inset-bottom, env(safe-area-inset-bottom, 0px)));scrollbar-width:thin}
      .adopt-body *{box-sizing:border-box}.adopt-body button{font-family:inherit;color:inherit}
      .adopt-eyebrow,.adopt-stage-label{font-size:10px;font-weight:850;letter-spacing:.18em;color:#8dcadd;text-transform:uppercase}
      .adopt-evolution{padding:10px 11px;margin-top:10px;background:linear-gradient(145deg,#273842,#18232c);border:1px solid #506672;border-left:2px solid #ba9369;border-radius:6px;display:grid;gap:4px}
      .adopt-evolution>strong{font-size:14px;color:#f2e9db}.adopt-evolution>span{font-size:11px;color:#bdcbd2}
      .adopt-intro-line{margin:6px 0 12px;font-size:14px;color:#c4d2da}
      .adopt-bal{display:flex;gap:8px;flex-wrap:wrap}.adopt-balance{font-size:11px;letter-spacing:.04em;border:1px solid #52637175;background:#141f2a;padding:6px 10px;border-radius:6px;color:#d7e4e9}
      .adopt-featured,.adopt-detail-stage,.adopt-success{position:relative;isolation:isolate;overflow:hidden;background:radial-gradient(circle at 50% 40%,#223947 0%,#131e2a 50%,#0c141e 100%);border:1px solid #405868;border-radius:12px}
      .adopt-featured.is-exclusive,.adopt-detail.is-exclusive .adopt-detail-stage,.adopt-success.is-exclusive{background:radial-gradient(circle at 53% 42%,#253a50 0%,#171d31 53%,#0d1423 100%);border-color:#6a80a188;box-shadow:inset 0 0 28px #809acd15,0 0 16px #6c9ac015}
      .adopt-featured{margin-top:16px;min-height:250px;display:flex;flex-direction:column;justify-content:flex-end}
      .adopt-featured:after,.adopt-detail-stage:after{content:"";position:absolute;inset:35% 0 0;z-index:-1;background:linear-gradient(transparent,#090f19e8)}
      .adopt-art{display:flex;align-items:center;justify-content:center;overflow:hidden}.adopt-art img,.adopt-static-sprite,.adopt-pet-sprite,.adopt-pet-sprite canvas,.adopt-pet-sprite img{display:block;width:100%;height:100%;object-fit:contain}.adopt-static-sprite,.adopt-pet-sprite canvas,.adopt-pet-sprite img{image-rendering:pixelated}
      .adopt-hero-art{position:absolute;inset:4px 8px 53px;z-index:-1}.adopt-hero-art img{object-position:center 35%}.adopt-art-fallback{font-size:11px;padding:8px;text-align:center;color:#aec1cd}
      .adopt-featured-content{position:relative;padding:70px 16px 16px;background:linear-gradient(transparent,#090f19e5 46%,#090f19f5)}
      .adopt-featured-name{font-size:25px;line-height:1.1;margin:5px 0;letter-spacing:.02em;text-shadow:0 2px 12px #000}
      .adopt-featured-line{font-size:12px;line-height:1.35;color:#d5e3e9;margin:0 0 11px;max-width:32ch;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
      .adopt-view{min-height:40px;padding:0 13px;background:#b5dae5;border:1px solid #d7f3fa;border-radius:6px;color:#0b1721!important;font-size:11px;font-weight:900;letter-spacing:.09em;cursor:pointer}
      .adopt-section{margin-top:24px}.adopt-section-heading{margin:0 0 10px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#d6e7ee}
      .adopt-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
      .adopt-card{display:block;width:100%;min-width:0;padding:0;text-align:left;cursor:pointer;background:#111a24;border:1px solid #354452;border-radius:9px;overflow:hidden;transition:border-color .15s ease,transform .15s ease}
      .adopt-card.is-exclusive{background:#151c2b;border-color:#526584;box-shadow:inset 0 0 18px #748db011}
      .adopt-card:active{transform:scale(.985)}.adopt-card:hover,.adopt-card:focus-visible{border-color:#a4cedb;outline:none}
      .adopt-card-art{height:clamp(110px,38vw,190px);background:radial-gradient(circle at 50% 55%,#2b3b48,#0b121b 74%)}
      .adopt-card.is-exclusive .adopt-card-art{background:radial-gradient(circle at 50% 55%,#36445f,#111827 74%)}
      .adopt-card-art img{padding:5px}.adopt-card-info{padding:10px;min-height:85px}.adopt-card-name{font-size:14px;line-height:1.15;font-weight:800;overflow-wrap:anywhere}
      .adopt-card-tags{display:flex;gap:4px;flex-wrap:wrap;margin:7px 0}.adopt-rarity,.adopt-state{display:inline-block;width:max-content;font-size:9px;font-weight:850;letter-spacing:.08em;line-height:1.3;color:#a7bac3}
      .adopt-card.is-exclusive .adopt-rarity{color:#bdc3ee}.adopt-state{color:#a5c5d1}.adopt-state.is-active{color:#8fe2da}.adopt-state.is-owned{color:#d0c7ae}
      .adopt-card-price{font-size:11px;line-height:1.25;color:#c4d1d8;overflow-wrap:anywhere}
      .adopt-detail-stage{height:clamp(250px,47dvh,430px);display:flex;align-items:center;justify-content:center}
      .adopt-stage-label{position:absolute;top:14px;left:14px;z-index:2}.adopt-detail-art{width:100%;height:100%;padding:24px 16px 12px}.adopt-detail-stage>.adopt-state{position:absolute;right:14px;bottom:14px;z-index:2;padding:5px 8px;border:1px solid currentColor;border-radius:4px;background:#0b1720e8}
      .adopt-detail-info{padding:18px 2px 22px}.adopt-detail-name{font-size:26px;line-height:1.1;margin:7px 0 10px}.adopt-detail-desc{font-size:13px;line-height:1.5;color:#c6d3da;margin:0 0 18px}
      .adopt-detail-price{display:flex;align-items:center;justify-content:space-between;gap:12px;border-top:1px solid #3b4a58;padding-top:15px;font-size:10px;letter-spacing:.09em;color:#aebec7}.adopt-detail-price strong{text-align:right;font-size:13px;color:#e4f1f5;letter-spacing:0}
      .adopt-detail-actions{position:sticky;bottom:calc(-24px - var(--ah-inset-bottom, env(safe-area-inset-bottom, 0px)));z-index:3;display:flex;gap:8px;flex-wrap:wrap;padding:12px 0 calc(12px + var(--ah-inset-bottom, env(safe-area-inset-bottom, 0px)));background:#0b1018;border-top:1px solid #2d3f4c}
      .adopt-buy,.adopt-preview{min-height:48px;border-radius:6px;padding:10px 12px;font-size:12px;font-weight:900;letter-spacing:.08em;cursor:pointer}.adopt-buy{flex:1;background:#b8e0ea;color:#0b1721!important;border:1px solid #d9f4f9}.adopt-buy:disabled{background:#273944;color:#a8bbc4!important;border-color:#49606c;cursor:default}.adopt-preview{background:#172631;border:1px solid #5e8493;color:#d8eaf0}
      .adopt-success{min-height:calc(100% - 2px);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:28px 18px;gap:12px}.adopt-success-art{width:min(100%,320px);height:clamp(180px,38dvh,300px)}.adopt-success h2{font-size:23px;line-height:1.2;margin:0}.adopt-success p{font-size:13px;color:#c1d2da;margin:0 0 12px}.adopt-success .adopt-buy{flex:none;width:100%}
      .adopt-empty{color:#b6c8d1;font-size:13px}.adopt-toast{position:fixed;left:50%;bottom:calc(18px + var(--ah-inset-bottom, env(safe-area-inset-bottom, 0px)));z-index:10000;transform:translateX(-50%);max-width:90vw;padding:10px 12px;border:1px solid #67808e;background:#0c1721;border-radius:8px;opacity:0;transition:opacity .18s}.adopt-toast.show{opacity:1}

      .adopt-section{margin-top:15px}.adopt-section-heading{text-transform:none;letter-spacing:.02em;font-size:15px}
      .adopt-subtle{font-size:12px;line-height:1.42;margin:4px 0;color:#bccdd7;overflow-wrap:anywhere}
      .adopt-role{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:#dbe9f3;margin-top:3px}
      .adopt-role img{width:24px;height:24px;object-fit:contain;flex:none}.adopt-card .adopt-role img{width:22px;height:22px}
      .adopt-detail-stage{height:auto;min-height:150px;padding:12px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,42%);gap:6px;background:radial-gradient(ellipse at 78% 42%,#23394a,#111b27 70%)}
      .adopt-detail-stage:after{display:none}.adopt-detail-name{font-size:clamp(19px,5.6vw,28px);overflow-wrap:anywhere}
      .adopt-detail-art{height:clamp(110px,39vw,225px);padding:0}.adopt-detail-identity{min-width:0}
      .adopt-detail-identity>.adopt-state{display:block;margin-top:8px;font-size:10px}.adopt-detail-info{display:grid;gap:9px;padding:9px 0 4px}
      .adopt-panel{padding:10px 12px;border:1px solid #4b6272;border-radius:8px;background:#15222d;min-width:0}
      .adopt-panel h3{margin:0 0 6px;font-size:14px}.adopt-price-total{display:block;color:#f0ddb5;font-size:18px;margin-bottom:5px}
      .adopt-progress{display:block;width:100%;height:9px;accent-color:#b9e4eb;margin:7px 0}
      .adopt-quote button{width:100%;margin-top:6px}.adopt-earn{margin-top:7px}.adopt-preview:focus-visible,.adopt-buy:focus-visible{outline:2px solid #e7f3ff;outline-offset:2px}
      .adopt-matchup{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px 8px;padding:5px 6px;border-bottom:1px solid #49606c;font-size:12px}.adopt-matchup.is-good strong{color:#abe8d8}.adopt-matchup.is-bad strong{color:#ffc6c4}
      .adopt-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:0}.adopt-stats div{padding:5px 7px;background:#1d303d;border-radius:4px;display:flex;flex-wrap:wrap;gap:3px;justify-content:space-between;font-size:12px}.adopt-stats dd{margin:0;font-weight:800}
      .adopt-passive+.adopt-passive{border-top:1px solid #3d5261;padding-top:7px}.adopt-passive strong,.adopt-evolve strong{font-size:13px}
      .adopt-evolve-row{display:flex;align-items:center;gap:9px}.adopt-evolve-art{width:62px;height:62px;flex:none}
      body.adopt-lock{overflow:hidden}
      @media(min-width:720px){.adopt-backdrop{align-items:center}.adopt-modal{height:min(90dvh,850px);border-radius:14px}.adopt-card-art{height:190px}}
      @media(max-width:350px){.adopt-body{padding-left:10px;padding-right:10px}.adopt-grid{gap:7px}.adopt-card-info{padding:7px}.adopt-card-name{font-size:12px}.adopt-card-tags{font-size:8px}}
      @media(prefers-reduced-motion:reduce){.adopt-card,.adopt-toast{transition:none}}
      /* Collection Renaissance · the Adoption Center is part of the Den. */
      #adoptionCenterModal{--pack-ice:#a1d8d9;--pack-gold:#e5bd85;color:#efe8dc;background:linear-gradient(155deg,#1a2426,#0d1518 78%);border:0}
      #adoptionCenterModal .adopt-head{background:#151c1e;border-bottom:1px solid #95754d77;padding-top:max(var(--ah-chrome-top,0px),var(--ah-inset-top,0px),var(--tg-content-safe-area-inset-top,0px),var(--tg-safe-area-inset-top,0px),env(safe-area-inset-top,0px))}
      #adoptionCenterModal .adopt-title{font:700 clamp(15px,4.5vw,21px)/1.12 Georgia,serif;letter-spacing:.025em;text-transform:none;color:#f1e2cb;white-space:normal}
      #adoptionCenterModal .adopt-body{padding:0 12px calc(18px + max(var(--ah-inset-bottom,0px),var(--tg-content-safe-area-inset-bottom,0px),var(--tg-safe-area-inset-bottom,0px),env(safe-area-inset-bottom,0px)));scroll-padding-top:8px}
      #adoptionCenterModal .adopt-intro{margin:0 -12px;padding:19px 14px 15px;background:linear-gradient(0deg,#142023f5,#101b1b54),url("/images/alpha_den/den_background_empty.webp") center 48%/cover #263439;border-bottom:1px solid #93734d8c}
      #adoptionCenterModal .adopt-intro-title{font:700 clamp(26px,7.2vw,35px)/1.04 Georgia,serif;letter-spacing:0;margin:10px 0 3px;text-shadow:0 2px 8px #000;color:#faead2}
      #adoptionCenterModal .adopt-eyebrow{color:#d7b78b;letter-spacing:.12em;font-size:10px}
      #adoptionCenterModal .adopt-intro-line{color:#e0ded4;font-size:13px;margin:5px 0 11px}
      #adoptionCenterModal .adopt-balance{border:1px solid #bb9c6480;border-radius:2px;background:#172022c9;color:#e8d6b9;padding:6px 9px;font-weight:700}
      #adoptionCenterModal .adopt-section{margin-top:19px}
      #adoptionCenterModal .adopt-section-heading{font:700 18px/1.14 Georgia,serif;color:#f2e3ce;letter-spacing:.015em;margin-bottom:6px;border-bottom:1px solid #71604466;padding-bottom:5px}
      #adoptionCenterModal .adopt-grid{gap:8px}
      #adoptionCenterModal .adopt-card{background:linear-gradient(165deg,#283738,#151f21);border:1px solid #596a68;border-radius:3px;box-shadow:none}
      #adoptionCenterModal .adopt-card.is-exclusive{background:linear-gradient(165deg,#34334a,#21252b);border-color:#8c8ca0}
      #adoptionCenterModal .adopt-card[data-rarity="rare"]{border-color:#76aece}
      #adoptionCenterModal .adopt-card[data-rarity="epic"]{border-color:#a990ce}
      #adoptionCenterModal .adopt-card[data-rarity="legendary"]{border-color:#dcb369}
      #adoptionCenterModal .adopt-card[data-rarity="uncommon"]{border-color:#92b789}
      #adoptionCenterModal .adopt-card-art{height:clamp(115px,37vw,192px);background:radial-gradient(ellipse at 50% 62%,#5b747055,#101c20 82%)}
      #adoptionCenterModal .adopt-card.is-exclusive .adopt-card-art{background:radial-gradient(ellipse at 50% 62%,#67638388,#18222a 82%)}
      #adoptionCenterModal .adopt-card-art img{padding:3px}
      #adoptionCenterModal .adopt-card-info{padding:8px 7px 9px;min-height:0;border-top:1px solid #7f796958}
      #adoptionCenterModal .adopt-card-name{font:700 15px/1.15 Georgia,serif;color:#f6ebd6;min-height:2.3em}
      #adoptionCenterModal .adopt-card .adopt-role{font-size:11px;color:#b9d9d6;margin-top:1px}
      #adoptionCenterModal .adopt-card-tags{gap:5px;margin:5px 0}
      #adoptionCenterModal .adopt-rarity{color:#c7bda8;font-size:9px;text-transform:uppercase}
      #adoptionCenterModal .adopt-card[data-rarity="rare"] .adopt-rarity{color:#8fcaee}
      #adoptionCenterModal .adopt-card[data-rarity="epic"] .adopt-rarity{color:#c3abec}
      #adoptionCenterModal .adopt-card[data-rarity="legendary"] .adopt-rarity{color:#f4d295}
      #adoptionCenterModal .adopt-card[data-rarity="uncommon"] .adopt-rarity{color:#b3d9a8}
      #adoptionCenterModal .adopt-card-price{font-size:12px;color:#e9d4a9;font-weight:650}
      #adoptionCenterModal .adopt-subtle{color:#c0cdcb}
      #adoptionCenterModal .adopt-state.is-owned,#adoptionCenterModal .adopt-state.is-active{font-weight:900}
      #adoptionCenterModal .adopt-detail-stage{display:flex;flex-direction:column;gap:0;border:0;border-radius:0;margin-inline:-12px;padding:0;background:transparent;overflow:visible}
      #adoptionCenterModal .adopt-detail-art{height:clamp(200px,60vw,295px);padding:5px 8px 0;width:100%;background:linear-gradient(0deg,#18212110,#0f191a45),url("/images/alpha_den/den_background_empty.webp") center 61%/cover #18272b;border-bottom:1px solid #997a507c}
      #adoptionCenterModal .adopt-detail-identity{width:100%;padding:12px 14px 9px;background:linear-gradient(180deg,#1c2829,#152021);color:#efe2d0}
      #adoptionCenterModal .adopt-detail-name{font:700 clamp(24px,7vw,31px)/1.12 Georgia,serif;margin:4px 0}
      #adoptionCenterModal .adopt-detail-identity>.adopt-state{font-size:11px;color:#d9c7aa}
      #adoptionCenterModal .adopt-detail-info{gap:15px;padding-top:10px}
      #adoptionCenterModal .adopt-panel{border:0;border-bottom:1px solid #625c4a8c;border-radius:0;background:transparent;padding:0 0 13px}
      #adoptionCenterModal .adopt-panel h3{font:700 17px/1.14 Georgia,serif;color:#e8dccb;margin-bottom:8px}
      #adoptionCenterModal .adopt-quote .adopt-price-total{font-size:23px;color:#e7c38b}
      #adoptionCenterModal .adopt-buy{background:linear-gradient(150deg,#a67d4c,#695036);border:1px solid #cfa571;color:#fff5df!important;border-radius:3px}
      #adoptionCenterModal .adopt-buy:disabled{background:#29383a;border-color:#556867;color:#bac8c7!important}
      #adoptionCenterModal .adopt-preview{border-color:#777969;background:#1c2a2c;border-radius:3px;color:#f1e3cc}
      #adoptionCenterModal .adopt-inspector summary{cursor:pointer;padding:14px 0;min-height:44px;border-bottom:1px solid #716044a3;font-weight:700;color:#d3e3dc}
      #adoptionCenterModal .adopt-inspector[open] .adopt-panel{margin-top:14px}
      #adoptionCenterModal .adopt-stats div{background:#243234}
      #adoptionCenterModal .adopt-success{border-color:#997647;border-radius:4px;background:linear-gradient(0deg,#101b1d 13%,transparent),url("/images/alpha_den/den_background_empty.webp") center/cover #233337}
      @media(max-width:350px){#adoptionCenterModal .adopt-grid{gap:6px}#adoptionCenterModal .adopt-card-name{font-size:14px}#adoptionCenterModal .adopt-card-info{padding:7px 6px}}
    `;
    document.head.appendChild(style);
  }
  window.Adopt = { init, open, close, _state: () => S.state };
})();
