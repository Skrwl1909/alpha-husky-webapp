/* Opt-in Arena messages in the existing Pack drawer. No queue/start writes here. */
(function (w) {
  "use strict";
  const base = "/webapp/pack-signal/";
  const id = /^[0-9a-f]{32}$/;
  const labels = {
    petWaiting: "A player is waiting in Pet Arena",
    petMatch: "My Pet Arena match is ready",
    tacticalDefense: "My Tactical squad is challenged or finishes defending"
  };
  const api = () => w.apiPost || w.S?.apiPost || w.AH?.apiPost;
  const tg = () => w.Telegram?.WebApp || w.tg;
  const signed = () => !!tg()?.initData;
  let preferencesKnown = false;
  function tell(text) {
    try { if (typeof tg()?.showAlert === "function") { tg().showAlert(text); return; } } catch (_) {}
    if (typeof w.toast === "function") w.toast(text);
  }

  async function open(token) {
    const post = api();
    if (!post || !signed()) return false; // existing start-router retries until boot completes
    if (!id.test(token)) return true;
    let result;
    try {
      result = await post(base + "open", {token});
    } catch (err) {
      const status = Number(err?.status || err?.response?.status);
      if (status && status !== 401) {
        tell(status === 404 ? "That Arena signal is no longer available." : "The Arena signal could not be checked. Try reopening the link.");
        return true;
      }
      if (status === 401) return false;
      tell("That Arena signal is unavailable. Check your connection and reopen the link.");
      return true;
    }
    if (!result?.ok) { tell("That Arena signal is no longer available."); return true; }
    try {
      if (result.route === "pet_arena") {
        await w.ensureArenaLoaded?.();
        if (typeof w.Arena?.open !== "function") return false;
        const battleId = typeof result.battleId === "string" && /^[a-f0-9]{24}$/.test(result.battleId)
          ? result.battleId : undefined;
        return await w.Arena.open({battleId}) !== false;
      }
      if (result.route === "tactical_defense" && typeof result.defenseId === "string" && id.test(result.defenseId)) {
        await w.ensureTacticalOpsLoaded?.(post, tg(), false);
        if (typeof w.TacticalOps?.openDefenseHistory !== "function") return false;
        await w.TacticalOps.openDefenseHistory(result.defenseId, result.pendingDefense === true);
        return true;
      }
    } catch (_) { tell("The Arena could not open. Try opening it from the Hub."); return true; }
    tell("That Arena signal is no longer available.");
    return true;
  }

  // One visible-session reader drives both the tile and toast. No Telegram send
  // preference is needed for an in-game signal or changed by this reader.
  function presence() {
    const status = document.querySelector("[data-pack-signal-status]");
    if (!status || !signed()) return;
    const tile = status.closest("button");
    const localKey = "ah.packSignalPresenceSeen.v1";
    let seen = [];
    try {
      const saved = JSON.parse(w.sessionStorage.getItem(localKey)||"[]");
      if (Array.isArray(saved)) seen = saved.filter(k=>typeof k==="string"&&id.test(k)).slice(-40);
    } catch (_) {}
    let latest = "", validUntil = 0, timer = 0, expiryTimer = 0;
    let serial = 0, request = null, paused = true, disabled = false;
    const toastKey = key => "pet-arena-waiting:"+key;
    const arenaOpen = () => {
      const pet=document.getElementById("petArenaModal"), tactical=document.getElementById("tacticalOpsRoot");
      return (pet && !pet.hidden) ||
        (tactical?.dataset.open === "1" && Boolean(tactical.querySelector(".t-arena-root")));
    };
    const visible = () => document.visibilityState !== "hidden" && !arenaOpen();
    const safeNow = key => visible() && latest === key && performance.now() < validUntil;
    const paint = key => {
      if (latest && latest !== key) w.AlphaToast?.dismiss?.(toastKey(latest));
      latest=key;
      status.hidden=!key;
      if (tile) {
        if (key) tile.dataset.packSignalPresence="waiting";
        else delete tile.dataset.packSignalPresence;
        tile.setAttribute("aria-label", key ? "Open Pet Arena, opponent waiting" : "Open Pet Arena");
      }
    };
    const stopPaint = () => {
      clearTimeout(expiryTimer);
      validUntil=0;
      paint("");
    };
    async function openWaitingArena(key) {
      if (!safeNow(key)) return;
      if (request) await request.catch(()=>{}); else await read();
      if (!safeNow(key)) return;
      if (tile && document.getElementById("hubBack")?.dataset.open === "1") {
        tile.click(); // Existing Hub route also preserves return/focus.
        return;
      }
      try {
        await w.ensureArenaLoaded?.();
        if (safeNow(key) && typeof w.Arena?.open==="function") await w.Arena.open();
      } catch (_) { tell("Pet Arena could not be opened. Try again from the Hub."); }
    }
    function receive(waiting, started) {
      if (!waiting || typeof waiting.key!=="string" || !id.test(waiting.key) ||
          !Number.isFinite(waiting.ttlMs) || waiting.ttlMs<=0) {stopPaint();return;}
      // Count request round trip against TTL to never extend server validity.
      validUntil = started+Math.min(9500,waiting.ttlMs);
      if (performance.now()>=validUntil) {stopPaint();return;}
      paint(waiting.key);
      clearTimeout(expiryTimer);
      expiryTimer=setTimeout(stopPaint,validUntil-performance.now());
      if (seen.includes(waiting.key) || !w.AlphaToast?.show) return;
      seen = [...seen.slice(-39),waiting.key];
      try {w.sessionStorage.setItem(localKey,JSON.stringify(seen));} catch (_) {}
      w.AlphaToast.show({
        key:toastKey(waiting.key),type:"pet",title:"Pet Arena",message:"An opponent is waiting.",
        valid:()=>safeNow(waiting.key),
        action:{label:"Open Arena",run:()=>openWaitingArena(waiting.key)}
      });
    }
    function schedule(delay) {
      clearTimeout(timer);
      if (!paused && !disabled && !request) timer=setTimeout(read,delay);
    }
    async function read() {
      if (paused || disabled || !visible() || request) return;
      const post=api();
      if (typeof post!=="function") {schedule(1500);return;}
      const generation=serial, started=performance.now();
      let next=5000;
      request=Promise.resolve().then(()=>post(base+"presence",{}));
      try {
        const result=await request;
        if (generation!==serial || !visible()) return;
        if (result?.ok === true) preferencesKnown = true;
        receive(result?.ok ? result.waiting : null,started);
      } catch (err) {
        if (generation===serial) stopPaint();
        disabled=err?.status===404 && generation===serial; // older backend / flag OFF
        if (disabled) preferencesKnown = false;
        next=15000;
      } finally {
        request=null;
        schedule(generation===serial ? next : 0);
      }
    }
    function lifecycle() {
      const next=!visible();
      if (next===paused) return;
      paused=next;
      serial++;
      stopPaint();
      schedule(0);
    }
    const overlayObserver=new MutationObserver(lifecycle);
    function bindOverlay(root) {
      if (!root) return;
      if (root.id==="petArenaModal") overlayObserver.observe(root,{attributes:true,attributeFilter:["hidden"]});
      if (root.id==="tacticalOpsRoot") overlayObserver.observe(root,{
        attributes:true,attributeFilter:["data-open"],childList:true,subtree:true
      });
    }
    for (const name of ["petArenaModal","tacticalOpsRoot"]) bindOverlay(document.getElementById(name));
    new MutationObserver(records=>{
      let relevant=false;
      for (const record of records) for (const added of [...record.addedNodes,...record.removedNodes]) {
        if (added.id==="petArenaModal"||added.id==="tacticalOpsRoot") { bindOverlay(added); relevant=true; }
      }
      if (relevant) lifecycle();
    }).observe(document.body,{childList:true});
    document.addEventListener("visibilitychange",lifecycle);
    w.addEventListener("pagehide",()=>{
      paused=true; serial++; stopPaint(); clearTimeout(timer);
    });
    w.addEventListener("pageshow",lifecycle);
    lifecycle();
  }

  function setup() {
    presence();
    const root = document.querySelector("[data-pack-signal]");
    const drawer = document.getElementById("hubSystemsDrawer");
    if (!root || !drawer || !signed()) return;
    const status = root.querySelector("[role=status]");
    const field = root.querySelector("fieldset");
    let revision = 0;
    let busy = false;
    let known = {};
    for (const [key, labelText] of Object.entries(labels)) {
      const label = document.createElement("label");
      label.style.cssText = "display:flex;align-items:center;gap:.6rem;min-height:44px;line-height:1.3";
      const control = document.createElement("input");
      control.type = "checkbox";
      control.name = key;
      label.append(control, document.createTextNode(labelText));
      field.append(label);
    }
    function paint(prefs) {
      known = prefs;
      for (const control of field.querySelectorAll("input")) control.checked = prefs[control.name] === true;
    }
    async function load() {
      if (busy || drawer.dataset.open !== "1" || typeof api() !== "function") return;
      const serial = ++revision;
      try {
        const result = await api()(base + "state", {});
        if (serial !== revision || !result?.ok || !result.preferences) return;
        preferencesKnown = true;
        paint(result.preferences);
        status.textContent = result.deliveryBlocked ? "The bot cannot message you. Unblock it, then enable a preference again." : "";
        root.hidden = false;
      } catch (_) { /* older backend or feature flag off */ }
    }
    field.addEventListener("change", async (event) => {
      const checkbox = event.target;
      if (busy || !Object.prototype.hasOwnProperty.call(labels, checkbox?.name)) return;
      const before = {...known};
      const change = {[checkbox.name]: checkbox.checked};
      ++revision;
      busy = true;
      field.disabled = true;
      status.textContent = "Saving…";
      try {
        const result = await api()(base + "preferences", {preferences: change});
        if (!result?.ok || !result.preferences) throw new Error("not_saved");
        paint(result.preferences);
        status.textContent = "Saved.";
      } catch (_) {
        paint(before);
        status.textContent = "Could not confirm the change. Reopen Pack to check your saved preferences.";
      } finally {
        busy = false;
        field.disabled = false;
      }
    });
    new MutationObserver(load).observe(drawer, {attributes:true, attributeFilter:["data-open"]});
    void load();
  }

  w.PackSignal = {open, preferencesAvailable:()=>preferencesKnown && signed()};
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup, {once:true});
  else setup();
})(window);
