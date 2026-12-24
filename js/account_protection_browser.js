/* Browser-only Account Protection. No account creation, automatic prompt or credential persistence. */
(function (w) {
  "use strict";
  const origin = "https://app.alphahusky.win";
  const api = "https://api.alphahusky.win/mobile/account/protection";
  const gisUrl = "https://accounts.google.com/gsi/client";
  let capabilityRequest, gisLoad, flow;
  const protectedSessions = new WeakSet();
  const buttonStyle = "box-sizing:border-box;width:100%;min-height:44px;margin-top:8px;border:1px solid #718299;border-radius:10px;background:#203046;color:#fff;padding:9px 12px;cursor:pointer;white-space:normal";
  function browserContext() {
    const c = w.Capacitor;
    return w.location.origin === origin && w.isSecureContext === true && w.top === w &&
      !w.Telegram?.WebApp?.initData && !c?.isNativePlatform?.() &&
      !["android", "ios"].includes(c?.getPlatform?.() || c?.platform) &&
      !w.AlphaHuskyCapp?.isPackagedRuntime?.() && w.AlphaBrowserGuestV1?.active === true;
  }
  function clientId() {
    if (!browserContext()) return "";
    const id = w.document.querySelector('meta[name="ah-account-protection-google-client-id"]')?.content?.trim() || "";
    return /^[A-Za-z0-9_-]{12,180}\.apps\.googleusercontent\.com$/.test(id) ? id : "";
  }
  function bearer(session) {
    return typeof session?.sessionToken === "string" ? session.sessionToken : "";
  }
  function canUse(action, session, token) {
    if (!clientId()) return false;
    const guest = w.AlphaBrowserGuestV1;
    if (action === "restore") return guest.canRestoreGoogle?.() === true;
    if (action === "issue-backup") return guest.hasSession() && !!token && w.__ahAlphaAccountSession === session && bearer(session) === token;
    const first = w.Onboarding?.getFirstSignal?.();
    return guest.hasSession() && guest.authMode() === "guest" && !!token &&
      w.__ahAlphaAccountSession === session && bearer(session) === token &&
      first?.state === "COMPLETED" && first?.completion?.completed === true &&
      !w.Onboarding?.isOpen?.() && w.FirstSessionSpine?.view?.()?.active === false;
  }
  async function request(url, options) {
    const ctrl = new AbortController();
    const timer = w.setTimeout(() => ctrl.abort(), 12000);
    try {
      const response = await w.fetch(url, {
        cache: "no-store", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
        ...options, signal: ctrl.signal
      });
      if (!response.ok) throw new Error("unavailable");
      const body = await response.json();
      if (body?.ok !== true) throw new Error("unavailable");
      return body;
    } finally {
      w.clearTimeout(timer);
    }
  }
  function capability() {
    // Coalesce only simultaneous mounts. Recheck on a later mount instead of persisting state.
    if (!capabilityRequest) {
      capabilityRequest = request(api + "/capabilities", { method: "GET" })
        .catch(() => null).finally(() => { capabilityRequest = null; });
    }
    return capabilityRequest;
  }
  function post(body, token) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    return request(api, { method: "POST", headers, body: JSON.stringify(body) });
  }
  function provider() {
    const ready = w.google?.accounts?.id;
    if (ready?.initialize && ready?.renderButton) return Promise.resolve(ready);
    if (gisLoad) return gisLoad;
    gisLoad = new Promise((resolve, reject) => {
      const script = w.document.createElement("script");
      script.src = gisUrl;
      script.async = true;
      const timer = w.setTimeout(() => finish(false), 12000);
      function finish(ok) {
        w.clearTimeout(timer);
        script.onload = script.onerror = null;
        const loaded = w.google?.accounts?.id;
        if (ok && loaded?.initialize && loaded?.renderButton) resolve(loaded);
        else { script.remove(); reject(new Error("unavailable")); }
      }
      script.onload = () => finish(true);
      script.onerror = () => finish(false);
      w.document.head.appendChild(script);
    }).catch(err => { gisLoad = null; throw err; });
    return gisLoad;
  }
  function element(tag, text, attrs = {}) {
    const node = w.document.createElement(tag);
    node.textContent = text;
    Object.entries(attrs).forEach(([k,v]) => node.setAttribute(k,v));
    return node;
  }
  async function mount(host, action) {
    if (!host || !["enroll","restore","issue-backup"].includes(action) || !clientId()) return;
    const session = w.__ahAlphaAccountSession;
    const savedBearer = action !== "restore" ? bearer(session) : "";
    function current() {
      return host.isConnected && host.closest("#playerProfileBack")?.style.display !== "none" &&
        canUse(action, session, savedBearer);
    }
    if (!current() || !(await capability())?.[action==="issue-backup"?"issueBackup":action] || !current()) return;
    const enrollment = action === "enroll", backup=action==="issue-backup";
    const readyLabel = backup ? "Get recovery code" : enrollment ? "Protect account" : "Recover with Google";
    const responseError = backup ? "A new recovery code could not be issued. Your existing codes remain valid." : enrollment
      ? "Account protection was not confirmed. Keep this tab open. If you have your saved recovery code, use it in a separate browser session, then retry there. If you don’t have the code, do not sign out here."
      : "Google recovery could not restore an account. Try again or use your existing recovery code.";
    const button = element("button", readyLabel, {type:"button"});
    button.style.cssText = buttonStyle;
    const status = element("p", "", {role:"status", "aria-live":"polite"});
    status.style.cssText = "font-size:13px;margin:8px 0;overflow-wrap:anywhere";
    const target = element("div", "");
    const cancel = element("button","Cancel",{type:"button"});
    cancel.style.cssText = buttonStyle;
    cancel.hidden = true;
    const notice = element("p", "Google is optional and used for account protection and recovery. ");
    notice.style.cssText = "font-size:12px;line-height:1.4;margin:8px 0;overflow-wrap:anywhere";
    const privacy = element("a", "Privacy Policy", {href:"https://alphahusky.win/privacy",target:"_blank",rel:"noopener noreferrer"});
    const terms = element("a", "Terms", {href:"https://alphahusky.win/terms",target:"_blank",rel:"noopener noreferrer"});
    for (const link of [privacy,terms]) link.style.cssText = "color:inherit;text-decoration:underline";
    notice.append(privacy, w.document.createTextNode(" · "), terms);
    host.replaceChildren(button,notice,status,target,cancel);
    host.hidden = false;
    if (enrollment && protectedSessions.has(session)) {
      button.hidden = true; status.textContent = "Your account is protected with Google.";
      return;
    }
    cancel.addEventListener("click", () => {
      if (flow?.host === host) flow.cancel();
    });
    button.addEventListener("click", async () => {
      if (!current() || (flow && flow.processing)) return;
      flow?.cancel();
      let nonce = "";
      const own = { host, processing:false, cancel:() => done("") };
      flow = own;
      let timer;
      function done(message) {
        nonce = "";
        w.clearTimeout(timer);
        if (flow !== own) return;
        flow = null;
        target.replaceChildren(); cancel.hidden = true; cancel.disabled = false;
        button.disabled = false;
        status.textContent = message;
      }
      function allowed() { return flow === own && current(); }
      button.disabled = true; cancel.hidden = false;
      status.textContent = "Preparing Google sign-in…";
      try {
        // Do not request a challenge until the official button can load and the user chose this flow.
        const ids = await provider();
        if (!allowed()) { done(""); return; }
        const reply = await post({ action }, savedBearer);
        if (!allowed()) { done(""); return; }
        if (typeof reply.nonce !== "string" || !/^[A-Za-z0-9_-]{16,256}$/.test(reply.nonce)) throw new Error("unavailable");
        nonce = reply.nonce;
        timer = w.setTimeout(() => done("Sign-in expired. Choose the action again to retry."), 120000);
        ids.initialize({
          client_id: clientId(), nonce, auto_select: false, button_auto_select: false,
          ux_mode: "popup", use_fedcm_for_button: true,
          callback: async value => {
            // Multiple callbacks cannot submit the same challenge or replace a changed account.
            if (!allowed() || !nonce || own.processing) return;
            const credential = value?.credential;
            if (typeof credential !== "string" || !credential || credential.length > 16000) {
              done(responseError); return;
            }
            own.processing = true;
            cancel.disabled = true;
            w.clearTimeout(timer);
            try {
              status.textContent = backup ? "Verifying your account for a recovery code…" : enrollment ? "Protecting your existing account…" : "Recovering your existing account…";
              const result = await post({ action, nonce, id_token: credential }, savedBearer);
              if (!allowed()) { done(""); return; }
              if (backup) {
                const code=result.guest_recovery_token;
                if(typeof code!=="string"||code.length<40||code.length>256)throw new Error("unavailable");
                done("Save this code privately now. It will not be shown again. Existing codes remain valid.");
                const value=element("code",code); value.style.cssText="display:block;overflow-wrap:anywhere;user-select:all;padding:10px";
                const dismiss=element("button","I saved my recovery code",{type:"button"}); dismiss.style.cssText=buttonStyle;
                target.replaceChildren(value,dismiss);
                dismiss.addEventListener("click",()=>{target.replaceChildren();status.textContent="Recovery code hidden.";});
                const watch=new MutationObserver(()=>{if(!current()){target.replaceChildren();watch.disconnect();}});
                watch.observe(w.document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["style","hidden"]});
                dismiss.addEventListener("click",()=>watch.disconnect(),{once:true});
              } else if (enrollment) {
                if (result.linkedGoogle !== true) throw new Error("unavailable");
                protectedSessions.add(session);
                done("Your account is protected with Google.");
                button.hidden = true;
                const next=element("section","",{hidden:""});host.append(next);void mount(next,"issue-backup");
              } else {
                if (!w.AlphaBrowserGuestV1.acceptGoogleRestore?.(result)) throw new Error("unavailable");
                done("");
              }
            } catch (_) { done(responseError); }
          }
        });
        status.textContent = backup ? "Confirm the Google account already linked to this character. Your existing recovery codes remain valid." : enrollment
          ? "Use Google to protect this account. Your character and current session will stay the same."
          : "Use the Google account you linked before. This will not create a new character.";
        ids.renderButton(target, { type:"standard", theme:"outline", size:"large", text:"continue_with",
          width: Math.min(275, Math.max(200, Math.floor(host.getBoundingClientRect().width))) });
      } catch (_) { done(responseError); }
    });
  }
  w.AHAccountProtectionBrowser = Object.freeze({mount});
})(window);
