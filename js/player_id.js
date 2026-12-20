// Only populated by the authenticated, own /webapp/profile response.
(function (w) {
  "use strict";
  const selector = "[data-own-player-id]";
  let current = null;

  function authScope() {
    const session = w.__ahAlphaAccountSession || null;
    const telegram = w.Telegram?.WebApp;
    const signedTelegram = typeof telegram?.initData === "string" ? telegram.initData : "";
    if (!session && !signedTelegram) return null;
    return [session, signedTelegram];
  }

  function sameScope(a, b) { return a && b && a[0] === b[0] && a[1] === b[1]; }

  function activeId() {
    if (current && !sameScope(current.scope, authScope())) current = null;
    return current?.id || "";
  }

  function render(host) {
    const id = activeId();
    if (!id) { host.replaceChildren(); host.hidden = true; return; }
    if (host.querySelector("input")?.value === id && !host.hidden) return;
    host.innerHTML = '<strong>Player ID</strong><div class="ah-player-id-controls"><input type="text" readonly aria-label="Player ID" spellcheck="false"><button type="button">Copy ID</button></div><small>Share with game support. This is not your sign-in or recovery code.</small><small role="status" aria-live="polite"></small>';
    const input = host.querySelector("input"), button = host.querySelector("button"), status = host.querySelector("[role=status]");
    input.value = id;
    host.hidden = false;
    button.addEventListener("click", async () => {
      if (activeId() !== id) { refresh(); return; }
      try {
        if (typeof navigator.clipboard?.writeText !== "function") throw new Error("clipboard_unsupported");
        await navigator.clipboard.writeText(id);
        if (activeId() === id && status.isConnected) status.textContent = "Player ID copied.";
      } catch (_) {
        if (activeId() !== id || !input.isConnected) { refresh(); return; }
        input.focus();
        input.select();
        status.textContent = "Clipboard unavailable. Copy the selected Player ID.";
      }
    });
  }

  function refresh() { document.querySelectorAll(selector).forEach(render); }

  function accept(id, scope) {
    if (!sameScope(scope, authScope())) { refresh(); return; }
    current = typeof id === "string" && /^AH-[0-9A-F]{32}$/.test(id) && id.length === 35 ? {id, scope} : null;
    refresh();
  }

  w.addEventListener("pageshow", refresh);
  document.addEventListener("visibilitychange", refresh);
  w.AHPlayerId = Object.freeze({authScope, accept, refresh, currentId:activeId});
})(window);
