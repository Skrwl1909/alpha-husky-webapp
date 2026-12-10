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

  function setup() {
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

  w.PackSignal = {open};
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup, {once:true});
  else setup();
})(window);
