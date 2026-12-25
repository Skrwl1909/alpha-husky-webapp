/* Alpha Husky — public browser entry on app.alphahusky.win; opt-in elsewhere.
 * Android/Telegram are intentionally untouched. Never auto-create accounts.
 * Access tokens remain tab-scoped; durable return credential is server HttpOnly only.
 */
(function browserGuestEntryV1(global) {
  "use strict";
  if (global.AlphaBrowserGuestV1) return;

  var STORAGE_KEY = "ah.browser.guest.v1";
  var ROOT_ID = "ah-browser-guest-v1";
  var HINT_KEY = "ah.browser.return.hint.v1";
  var originHost = String(global.location && global.location.hostname || "").toLowerCase();
  var params = new URLSearchParams(global.location && global.location.search || "");
  var requested = params.get("browser_guest") === "1";
  // Public PC entry is the default only on the canonical game host.
  // Keep preview/local browser entry explicitly opt-in.
  var publicEntry = originHost === "app.alphahusky.win";
  var approvedHost = originHost === "app.alphahusky.win" || originHost.endsWith(".vercel.app") || global.location.origin === "http://localhost:3000";
  var nativeRuntime = Boolean(
    global.Capacitor && (
      (typeof global.Capacitor.isNativePlatform === "function" && global.Capacitor.isNativePlatform()) ||
      global.Capacitor.platform === "android" || global.Capacitor.platform === "ios"
    )
  ) || Boolean(global.AlphaHuskyCapp && global.AlphaHuskyCapp.isPackagedRuntime && global.AlphaHuskyCapp.isPackagedRuntime());
  var tgInitData = String(global.Telegram && global.Telegram.WebApp && global.Telegram.WebApp.initData || "");
  // Preserve an opted-in browser guest across navigation to the clean home URL.
  // A stored token must still pass hydrate() expiry checks; this never creates an account.
  function hasStoredGuest() {
    try { return Boolean(global.sessionStorage.getItem(STORAGE_KEY)); } catch (_) { return false; }
  }
  var active = (publicEntry || requested || hasStoredGuest()) && approvedHost && !nativeRuntime && !tgInitData;
  var token = "";
  var expiresAt = 0;
  var persisted = false;
  var busy = false;
  var pendingRecovery = "";
  var recovering = false;
  var syncing = false;
  var authMode = "guest";
  var canonicalId = "";
  var intendedId = "";
  var ready = false;
  var returning = active && global.location.origin === "https://app.alphahusky.win" &&
    global.isSecureContext === true && global.top === global;
  var capable = returning ? null : false;
  var phase = returning ? "checking" : "off";
  var notice = "";
  var returnFlight = null;
  var boundToken = "";
  var rememberRequested = false; // unchecked, per explicit sign-in action
  var returnRegistered = false; // nonsecret tab-only receipt of successful registration/resume
  var generation = 0;
  var expiresTimer;
  var logoutPending = false;
  var differentConfirm = false;
  var allowDifferent = false;
  var securityHosts = new Set();
  const base = "https://api.alphahusky.win/mobile/browser/return";
  const validId = value => typeof value === "string" && /^[1-9][0-9]{0,30}$/.test(value);
  const validMode = value => ["guest","google","telegram-sync-code"].includes(value);
  function hint() {
    try {
      const value = JSON.parse(global.localStorage.getItem(HINT_KEY) || "null");
      return value && validId(value.gameUserId) ? {gameUserId:value.gameUserId,signedOut:value.signedOut===true} : null;
    } catch (_) { return null; }
  }
  function saveHint(id, signedOut = false) {
    if (!returning || !validId(id)) return;
    intendedId=id;
    try { global.localStorage.setItem(HINT_KEY, JSON.stringify({gameUserId:id,signedOut:signedOut===true})); } catch (_) {}
  }
  function sameOwner(id) {
    const expected = intendedId || hint()?.gameUserId;
    return !returning || !expected || allowDifferent || id === expected;
  }
  function presentSession() {
    if (!persisted || !token || pendingRecovery || Date.now() >= expiresAt) return false;
    const changed=!ready || global.__ahAlphaAccountSession?.sessionToken !== token;
    if (changed) global.__ahAlphaAccountSession = { sessionToken: token };
    ready = true;
    scheduleExpiry();
    render();
    if(changed) signalReady();
    return true;
  }
  function scheduleExpiry() {
    if (!returning) return;
    global.clearTimeout(expiresTimer);
    if (ready && expiresAt > Date.now())
      expiresTimer = global.setTimeout(() => { if (!global.document.hidden) void expired(); }, Math.min(2147483647, Math.max(1, expiresAt-Date.now()+10)));
  }
  function clearPresentation() {
    ready = false;
    if (typeof global.__ahBrowserClearPresentation === "function") global.__ahBrowserClearPresentation();
  }
  async function returnRequest(path, body, bearer) {
    const ctrl = new AbortController();
    const timer = global.setTimeout(() => ctrl.abort(), 12000);
    try {
      const headers = {};
      if (body !== undefined) headers["Content-Type"] = "application/json";
      if (bearer) headers.Authorization = "Bearer " + bearer;
      const response = await global.fetch(base + path, {
        method:body===undefined?"GET":"POST", headers, ...(body===undefined?{}:{body:JSON.stringify(body)}),
        signal:ctrl.signal, cache:"no-store", credentials:body===undefined?"omit":"include", redirect:"error", referrerPolicy:"no-referrer"
      });
      const value = await response.json().catch(()=>null);
      return {status:response.status, ok:response.ok && value?.ok===true, value};
    } catch (_) { return {status:0, ok:false, value:null}; }
    finally { global.clearTimeout(timer); }
  }
  function validAccess(reply, mode, strict = true) {
    return reply?.ok===true && (!strict || reply.authenticated===true && reply.sessionValid===true) &&
      (!strict || validId(reply.game_user_id)) && (!mode || reply.authMode===mode) &&
      typeof reply.session_token==="string" && reply.session_token.length>0 && reply.session_token.length<=4096 &&
      Number.isSafeInteger(reply.expires_in) && reply.expires_in>30 && reply.expires_in<=86400;
  }
  function saveAccess(reply, mode) {
    const id = reply.game_user_id, nextExpiry=Date.now()+reply.expires_in*1000;
    if (returning && (capable===true || intendedId || hint()) && (!validId(id) || !sameOwner(id))) return false;
    const record = {token:reply.session_token,expiresAt:nextExpiry,authMode:mode,...(validId(id)?{gameUserId:id}:{})};
    try { global.sessionStorage.setItem(STORAGE_KEY,JSON.stringify(record)); }
    catch (_) { return false; }
    token=reply.session_token; expiresAt=nextExpiry; persisted=true;
    authMode=mode; canonicalId=validId(id)?id:"";
    return true;
  }
  async function bindReturn() {
    if (boundToken===token && token) { phase="saved"; return true; }
    if (!returning || capable!==true || !persisted || !token) return capable!==true;
    const own = generation, usedToken=token, expected=canonicalId || (!allowDifferent?(intendedId || hint()?.gameUserId):"") || "";
    const out=await returnRequest("/bind",{...(expected?{expected_game_user_id:expected}:{}),return_auth_mode:authMode},usedToken);
    if (own!==generation || usedToken!==token) return false;
    const body=out.value;
    if (out.ok && validId(body.game_user_id) && (!expected || body.game_user_id===expected) && sameOwner(body.game_user_id)) {
      canonicalId=body.game_user_id; boundToken=token; returnRegistered=true; phase="saved";
      saveHint(canonicalId); allowDifferent=false;
      try { global.sessionStorage.setItem(STORAGE_KEY,JSON.stringify({token,expiresAt,authMode,gameUserId:canonicalId,returnRegistered:true})); } catch (_) {}
      return true;
    }
    if (out.status===409 || out.ok) {
      // A second tab or a conflicting cookie must never replace the current
      // character. Keep any still-valid local session but never claim saved.
      phase="conflict"; notice="A different saved browser session was detected. This character was not replaced. Sign out of the saved browser session before switching accounts.";
      return false;
    }
    if (out.status===401) {
      phase="restore-needed"; notice="The current sign-in is no longer valid. Use a recovery method or retry return.";
      return false;
    }
    phase="unavailable"; notice="Returning to this browser could not be confirmed. Keep your existing recovery method safe.";
    return false;
  }
  async function checkCapability() {
    const out=await returnRequest("/capabilities");
    if (out.ok && out.value?.browserReturn===true) return true;
    if (out.status===404 || (out.ok && out.value?.browserReturn===false)) return false;
    return null;
  }
  function startReturn() {
    if (!returning) return Promise.resolve(false);
    if (returnFlight) return returnFlight;
    const own=++generation;
    phase="checking"; notice=""; render();
    returnFlight=(async()=>{
      const flag=await checkCapability();
      if (own!==generation) return;
      capable=flag;
      if (hint()?.signedOut) { if(token) { clear(); clearPresentation(); } phase="signed-out"; return; }
      if (token && persisted && Date.now()<expiresAt) {
        const expected=intendedId || hint()?.gameUserId;
        if (expected && canonicalId && expected!==canonicalId) {
          clear(); phase="conflict"; notice="The saved browser identity changed. Recover the intended account explicitly."; clearPresentation(); return;
        }
        if (flag===true && !(expected && !canonicalId)) {
          // A valid tab session does not imply permission to persist a new
          // device credential. Only an explicit opt-in below can call /bind.
          phase=returnRegistered?"saved":"available";
        } else if (expected && !canonicalId) {
          // Do not authorize an unidentified legacy bearer merely because a
          // different account hint exists.
          phase="unavailable"; notice="Cannot verify that this sign-in belongs to your saved character. Retry or use its recovery method."; return;
        } else phase=flag===false?"off":"unavailable";
        presentSession();
        return;
      }
      if (hint()?.signedOut) { phase="signed-out"; return; }
      if (flag===false) { phase=(intendedId || hint())?"restore-needed":"off"; return; }
      if (flag===null) { phase="unavailable"; notice="Could not check your saved character. Retry when connected; nothing has been changed."; return; }
      const expected=intendedId || hint()?.gameUserId;
      const out=await returnRequest("/resume",expected?{expected_game_user_id:expected}:{});
      if (own!==generation || token || busy) return;
      if (out.ok && validAccess(out.value,"browser-return") && sameOwner(out.value.game_user_id)) {
        const mode=out.value.return_auth_mode;
        if(!validMode(mode)) { phase="restore-needed"; notice="Could not verify your sign-in method."; return; }
        if (!saveAccess(out.value,mode)) { phase="restore-needed"; notice="Could not save this verified session. Check browser storage before retrying."; return; }
        boundToken=token; returnRegistered=true; phase="saved"; saveHint(canonicalId); allowDifferent=false;
        try { global.sessionStorage.setItem(STORAGE_KEY,JSON.stringify({token,expiresAt,authMode,gameUserId:canonicalId,returnRegistered:true})); } catch (_) {}
        presentSession();
      } else if (out.status===401) {
        phase=intendedId || hint() || out.value?.reason!=="NO_SAVED_BROWSER_SESSION"?"restore-needed":"none";
        notice=phase==="restore-needed"?"Your saved sign-in is no longer available. Recover your character with a previously saved method.":"";
      } else if (out.status===409 || out.ok) {
        phase="conflict"; notice="This browser has a different saved account. No account has been replaced.";
      } else {
        phase="unavailable"; notice="Could not restore your saved character. Retry when connected; your progress has not been changed by this attempt.";
      }
    })().finally(()=>{
      returnFlight=null;
      render();
      updateSecurity();
    });
    return returnFlight;
  }
  async function finishSignIn() {
    const own=generation;
    if (returning && capable===true && rememberRequested) {
      rememberRequested=false;
      await bindReturn();
      if(own!==generation) return;
      // Proven cookie conflict: do not silently replace a different saved
      // browser session. Keep the verified local access but say it is unprotected.
      if (phase==="restore-needed") { clear(); clearPresentation(); render(); return; }
    }
    if (returning && capable===true && !returnRegistered && !["conflict","unavailable","restore-needed"].includes(phase)) phase="available";
    rememberRequested=false;
    if (returning && canonicalId && !sameOwner(canonicalId)) { clear(); clearPresentation(); phase="conflict"; render(); return; }
    if (returning && canonicalId) saveHint(canonicalId);
    allowDifferent=false;
    presentSession();
    updateSecurity();
  }
  async function expired(expectedToken = token, confirmed = false) {
    if (!returning || !ready || logoutPending || expectedToken!==token || (!confirmed && Date.now()<expiresAt)) return false;
    if (canonicalId) saveHint(canonicalId);
    clear();
    phase="checking";
    clearPresentation();
    render();
    const prior=returnFlight;
    if(prior) void prior.then(()=>{if(!ready) void startReturn();}); else void startReturn();
    return true;
  }
  async function logout(confirmed = false, savedOnly = false, protectedAccount = false) {
    if (!returning || capable!==true || busy || returnFlight || !confirmed) return false;
    const warning = protectedAccount || savedOnly
      ? "Sign out of this browser? Use your existing sign-in or recovery method to return."
      : "Before signing out: account protection was not confirmed. Without your saved recovery code or a linked account you may lose access. Cancel to protect your account first, or continue only if you can recover it.";
    if (!global.confirm(warning+" Your character, Google link, wallet and progress will not be deleted or disconnected.")) return false;
    busy=true; logoutPending=true; notice="Signing out securely…"; updateSecurity();
    const own=++generation, id=canonicalId || hint()?.gameUserId;
    const out=await returnRequest("/logout",savedOnly?{}:(id?{expected_game_user_id:id}:{}),savedOnly?"":token);
    logoutPending=false; busy=false;
    if (own!==generation) return false;
    if (!out.ok) {
      notice="Sign-out was not confirmed. Your existing access has not been cleared. Retry when connected.";
      updateSecurity(); render(); return false;
    }
    clear(); if (id) saveHint(id,true);
    phase="signed-out"; clearPresentation(); render(); updateSecurity();
    // Replace the live document after server revocation; no private in-memory
    // gameplay state or mounted account UI may survive a successful sign-out.
    global.location.reload();
    return true;
  }
  function updateSecurity() {
    for (const update of Array.from(securityHosts)) { if (!update()) securityHosts.delete(update); }
  }
  function mountSecurity(node) {
    if (!node || !returning || !ready || !token) return;
    const scope=token, owner=global.__ahAlphaAccountSession;
    node.hidden=false;
    const heading=el("h2",{},"Account & Security");
    heading.style.cssText="font-size:17px;margin:0 0 8px";
    const status=el("p",{role:"status","aria-live":"polite"},"");
    const info=el("p",{},"Your character stays the same when you sign in with a verified recovery method. Never share a recovery code. Browser storage may be cleared by your device.");
    const protection=el("section",{hidden:"","data-account-protection":"","aria-label":"Google account protection"});
    const retry=el("button",{type:"button"},"Check return access");
    const remember=el("button",{type:"button"},"Remember this browser for up to 30 days");
    const rememberInfo=el("p",{},"Optional. Stores a secure return cookie for this character on this browser. Avoid on shared devices. Sign out to revoke it.");
    const privacy=el("a",{href:"https://alphahusky.win/privacy",target:"_blank",rel:"noopener noreferrer"},"Privacy Policy");
    privacy.style.cssText="color:inherit;text-decoration:underline";
    rememberInfo.append(global.document.createTextNode(" "),privacy);
    const signout=el("button",{type:"button","data-account-signout":""},"Sign out of this browser");
    const protectionWarning=el("p",{role:"note"},"Before signing out, make sure you have your saved recovery code. You can link Google below when account protection is available after onboarding. Remembering this browser is not an independent recovery method.");
    protectionWarning.style.cssText="color:#f2cd90;font-size:13px";
    let protectionConfirmed=false;
    const st="width:100%;min-height:44px;margin-top:8px;padding:10px;border:1px solid #718299;border-radius:10px;background:#203046;color:white";
    retry.style.cssText=signout.style.cssText=remember.style.cssText=st;
    node.replaceChildren(heading,status,protectionWarning,signout,info,protection,rememberInfo,remember,retry);
    const update=()=>{
      if (!node.isConnected || !node.contains(status)) return false;
      if (token!==scope || global.__ahAlphaAccountSession!==owner) { node.hidden=true; return false; }
      status.textContent=notice || (phase==="saved"?"Browser return was registered. Keep a recovery method for other devices.":capable===false?"Automatic browser return is not available on this build. Keep your previously saved recovery method.":phase==="checking"?"Checking saved browser access…":"This browser is not remembered. You can opt in below.");
      retry.hidden=phase==="saved" || capable!==null; retry.disabled=!!returnFlight;
      remember.hidden=capable!==true || returnRegistered; rememberInfo.hidden=remember.hidden; remember.disabled=busy||!!returnFlight;
      protectionWarning.hidden=protectionConfirmed;
      signout.hidden=capable===false; signout.disabled=busy||!!returnFlight||capable!==true;
      return true;
    };
    securityHosts.add(update); update();
    retry.addEventListener("click",()=>{if(update())void startReturn();});
    remember.addEventListener("click",async()=>{
      if(!update()||busy||returnFlight||capable!==true||returnRegistered)return;
      busy=true;notice="";updateSecurity();
      try {
        await bindReturn();
        if(phase==="restore-needed"){clear();clearPresentation();render();}
      } finally {busy=false;updateSecurity();}
    });
    signout.addEventListener("click",()=>{if(update())void logout(true,false,protectionConfirmed);});
    // Same pre-existing private-profile protection UI, optionally enabled.
    // Existing private account state is authoritative; do not infer linked
    // status from a browser return cookie or Wallet.
    if (global.AHAccountProtectionBrowser && global.S?.apiPost)
      void global.S.apiPost("/mobile/profile/state",{}).then(p=>{
        if (!update()) return;
        const sameAccount=String(p?.gameUserId||"")===canonicalId && !!canonicalId;
        protectionConfirmed=sameAccount && (p?.linkedGoogle===true || p?.linkedTelegram===true);
        update();
        if(!sameAccount || p?.linkedGoogle!==true) { void global.AHAccountProtectionBrowser.mount(protection,"enroll"); return; }
        protection.hidden=false; const backup=el("section",{hidden:""}); protection.replaceChildren(el("p",{},"Google protection is linked to this character."),backup); void global.AHAccountProtectionBrowser.mount(backup,"issue-backup");
      }).catch(()=>{if(update())void global.AHAccountProtectionBrowser.mount(protection,"enroll");});
  }

  function stored() {
    try {
      return JSON.parse(global.sessionStorage.getItem(STORAGE_KEY) || "null");
    } catch (_) { return null; }
  }

  function clear() {
    ++generation;
    global.clearTimeout?.(expiresTimer);
    try { global.sessionStorage.removeItem(STORAGE_KEY); } catch (_) {}
    token = "";
    canonicalId = ""; boundToken = ""; ready = false; returnRegistered=false; rememberRequested=false;
    expiresAt = 0;
    persisted = false;
    authMode = "guest";
    if (active) global.__ahAlphaAccountSession = null;
  }

  function hydrate() {
    if (!active) return;
    var state = stored();
    if (!state || !state.token || !Number.isFinite(Number(state.expiresAt)) || Date.now() >= Number(state.expiresAt) - 30000) {
      if (returning && validId(state?.gameUserId)) { intendedId=state.gameUserId; if(!hint())saveHint(state.gameUserId); }
      clear();
      return;
    }
    token = String(state.token);
    expiresAt = Number(state.expiresAt);
    persisted = true;
    authMode = ["telegram-sync-code", "google"].includes(state.authMode) ? state.authMode : "guest";
    canonicalId = validId(state.gameUserId) ? state.gameUserId : "";
    returnRegistered=state.returnRegistered===true;
    if (!returning) { ready=true; global.__ahAlphaAccountSession = { sessionToken: token }; }
    else if (canonicalId) { intendedId=canonicalId; if(!hint())saveHint(canonicalId); }
  }

  // The original game may check FTUE before a browser guest authenticates.
  // Recheck canonical FTUE states after the guest's player profile is ready.
  async function resumeBrowserIdentity() {
    if (!active || !persisted || !token || typeof global.loadPlayerState !== "function") return;
    try {
      await global.loadPlayerState();
      if (!global.__ahLastProfilePayload) return;
      if (typeof global.Awakening?.checkState === "function") {
        await global.Awakening.checkState({ force: true });
        if (global.Awakening.isOpen?.()) return;
      }
      if (typeof global.Oath?.checkAndOpen === "function") {
        await global.Oath.checkAndOpen({ force: true });
        if (global.Oath.isOpen?.() || !global.Oath.getState?.()) return;
      }
      await global.Onboarding?.open?.(false);
    } catch (_) { /* Never fall back to creating a new account. */ }
  }

  function signalReady() {
    global.dispatchEvent(new Event("ah:browser-guest-ready"));
    void resumeBrowserIdentity();
  }

  function holdBoot() {
    return active && (!persisted || (returning && !ready));
  }

  function el(tag, attrs, text) {
    var n = global.document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) { n.setAttribute(key, attrs[key]); });
    if (text != null) n.textContent = text;
    return n;
  }

  function render() {
    if (!active || !global.document || !global.document.body) return;
    var old = global.document.getElementById(ROOT_ID);
    if (old) old.remove();
    if (token && (!returning || ready) && !pendingRecovery && !recovering && !syncing) return;

    var overlay = el("div", { id: ROOT_ID, role: "dialog", "aria-modal": "true", "aria-label": "Alpha Husky browser entry" });
    overlay.style.cssText = "position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:18px;overflow-y:auto;box-sizing:border-box;background:rgba(2,6,12,.97);color:#ecf4ff;font:15px/1.5 system-ui,sans-serif";
    var panel = el("div", {});
    panel.style.cssText = "width:min(100%,430px);box-sizing:border-box;max-height:100%;overflow-y:auto;border:1px solid #38516e;border-radius:18px;padding:24px;background:#0b1522;box-shadow:0 24px 60px #000a";
    var title = el("h1", {}, "ALPHA HUSKY");
    title.style.cssText = "margin:0 0 10px;font-size:25px;letter-spacing:.08em";
    panel.appendChild(title);
    panel.appendChild(el("p", {}, syncing
      ? "Already play on Telegram? Open your Alpha Husky Field Record in Telegram, tap Generate Browser Sync Code, and enter the one-time code here. This opens your existing character, not a new account."
      : recovering
      ? "Recover your existing guest account using the code you saved. Never share it. Recovery does not create a new account."
      : pendingRecovery
      ? "Your guest has been created. Save your recovery code now. It can restore the same account while valid. Anyone holding it may recover your account."
      : "Play in your browser without Telegram or a wallet. Create a guest character or continue your existing one."));
    var status = el("p", { role: "status", "aria-live": "polite" }, returning ? notice : "");
    function entryButton(label, action) {
      const b=el("button",{type:"button"},label);
      b.style.cssText="width:100%;margin-top:8px;min-height:44px;border:1px solid #718299;border-radius:10px;background:#203046;color:white;padding:10px;cursor:pointer";
      b.addEventListener("click",action);panel.appendChild(b);return b;
    }
    if (returning && phase==="checking" && !pendingRecovery) {
      panel.appendChild(el("p",{role:"status"},"Checking whether your existing character can return…"));
      overlay.appendChild(panel);global.document.body.appendChild(overlay);return;
    }
    if (returning && capable===true) {
      const consent=el("label",{});
      consent.style.cssText="display:flex;align-items:flex-start;gap:9px;font-size:13px;line-height:1.4;margin:12px 0;cursor:pointer";
      const check=el("input",{type:"checkbox","aria-label":"Remember this browser for up to 30 days"});
      check.checked=rememberRequested;
      check.style.cssText="flex:none;width:20px;height:20px;margin:0";
      check.addEventListener("change",()=>{rememberRequested=check.checked;});
      consent.append(check,el("span",{},"Remember this browser for up to 30 days (optional). A secure return cookie keeps your character accessible here. Avoid on shared devices; sign out to revoke."));
      const privacy=el("a",{href:"https://alphahusky.win/privacy",target:"_blank",rel:"noopener noreferrer"},"Privacy Policy");
      privacy.style.cssText="color:inherit;text-decoration:underline;font-size:12px";
      panel.append(consent,privacy);
    }
    status.style.cssText = "min-height:22px;color:#b8cbe0;font-size:13px";
    var action = el("button", { type: "button" }, pendingRecovery ? "Copy recovery code" : "Play as Guest");
    action.style.cssText = "width:100%;border:1px solid #6ca8c8;border-radius:10px;background:#164764;color:white;padding:13px;cursor:pointer;font-size:15px;font-weight:700";
    if (syncing) {
      var syncInput = el("input", { type: "text", autocomplete: "one-time-code", autocapitalize: "characters", spellcheck: "false", "aria-label": "Telegram Browser Sync Code", placeholder: "ABCD-EFGH", maxlength: "20" });
      syncInput.style.cssText = "width:100%;box-sizing:border-box;border:1px solid #38516e;border-radius:10px;background:#06101c;color:white;padding:13px;text-transform:uppercase";
      panel.appendChild(syncInput);
      var syncButton = el("button", { type: "button" }, "Continue Existing Player");
      syncButton.style.cssText = action.style.cssText;
      syncButton.addEventListener("click", async function () {
        if (busy) return;
        var compact = String(syncInput.value || "").replace(/[^a-z0-9]/gi, "").toUpperCase();
        if (!/^[A-Z0-9]{8}$/.test(compact)) {
          status.textContent = "Enter the 8-character code shown in Telegram.";
          return;
        }
        busy = true;
        const own=generation;
        syncButton.disabled = true;
        status.textContent = "Checking your one-time Sync Code…";
        try {
          var base = String(global.API_BASE || "https://api.alphahusky.win").replace(/\/$/, "");
          var response = await global.fetch(base + "/mobile/auth/sync-code", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code: compact.slice(0, 4) + "-" + compact.slice(4) }),
            credentials: "omit",
            cache: "no-store"
          });
          var body = await response.json();
          if (!response.ok || body.ok !== true || body.linkedTelegram !== true || body.authMode !== "telegram-sync-code" || !body.game_user_id || !body.session_token || !Number.isFinite(Number(body.expires_in)) || Number(body.expires_in) <= 0) {
            throw new Error(String(body.reason || "Existing player sign-in was not confirmed."));
          }
          if ((returning && own!==generation) || !validAccess(body,"telegram-sync-code",returning && capable===true) || !saveAccess(body,"telegram-sync-code"))
            throw new Error("This sign-in did not match your intended account, or storage is blocked. No current account was replaced.");
          syncing = false; syncInput.value = "";
          if (returning) await finishSignIn(); else { global.__ahAlphaAccountSession = { sessionToken: token }; render(); signalReady(); }
        } catch (err) {
          status.textContent = "Unable to sign in: " + String(err && err.message || "connection error");
        } finally {
          busy = false;
          syncButton.disabled = false;
        }
      });
      panel.appendChild(syncButton);
      var syncBack = el("button", { type: "button" }, "Back to browser entry");
      syncBack.style.cssText = "width:100%;margin-top:10px;border:1px solid #718299;border-radius:10px;background:#203046;color:white;padding:12px;cursor:pointer";
      syncBack.addEventListener("click", function () { if (!busy) { syncing = false; syncInput.value = ""; render(); } });
      panel.appendChild(syncBack);
    } else if (recovering) {
      var input = el("input", { type: "password", autocomplete: "off", autocapitalize: "none", spellcheck: "false", "aria-label": "Guest recovery code", placeholder: "Paste your saved recovery code" });
      input.style.cssText = "width:100%;box-sizing:border-box;border:1px solid #38516e;border-radius:10px;background:#06101c;color:white;padding:13px";
      panel.appendChild(input);
      var recoverButton = el("button", { type: "button" }, "Recover existing account");
      recoverButton.style.cssText = "width:100%;margin-top:10px;border:1px solid #6ca8c8;border-radius:10px;background:#164764;color:white;padding:13px;cursor:pointer";
      recoverButton.addEventListener("click", async function () {
        if (busy) return;
        var secret = String(input.value || "").trim();
        if (secret.length < 40 || secret.length > 256) {
          status.textContent = "Enter your valid recovery code (40-256 characters).";
          return;
        }
        busy = true;
        const own=generation;
        recoverButton.disabled = true;
        status.textContent = "Recovering your existing guest account…";
        try {
          var base = String(global.API_BASE || "https://api.alphahusky.win").replace(/\/$/, "");
          var response = await global.fetch(base + "/mobile/auth/recover-guest", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ guest_recovery_token: secret }),
            credentials: "omit",
            cache: "no-store"
          });
          var body = await response.json();
          if (!response.ok || body.ok !== true || !body.session_token || !Number.isFinite(Number(body.expires_in)) || Number(body.expires_in) <= 0) {
            throw new Error(String(body.reason || "Guest recovery failed."));
          }
          if ((returning && own!==generation) || !validAccess(body,null,returning && capable===true) || !saveAccess(body,"guest"))
            throw new Error("Recovery did not match your intended account, or storage is blocked. Keep your saved code.");
          recovering = false; input.value = "";
          if (returning) await finishSignIn(); else { global.__ahAlphaAccountSession = { sessionToken: token }; render(); signalReady(); }
        } catch (err) {
          status.textContent = "Unable to recover: " + String(err && err.message || "connection error");
        } finally {
          busy = false;
          recoverButton.disabled = false;
        }
      });
      panel.appendChild(recoverButton);
      var back = el("button", { type: "button" }, "Back to guest entry");
      back.style.cssText = "width:100%;margin-top:10px;border:1px solid #718299;border-radius:10px;background:#203046;color:white;padding:12px;cursor:pointer";
      back.addEventListener("click", function () {
        if (busy) return;
        recovering = false;
        input.value = "";
        render();
      });
      panel.appendChild(back);
    } else if (pendingRecovery) {
      var code = el("code", {}, pendingRecovery);
      code.style.cssText = "display:block;word-break:break-all;padding:10px;background:#06101c;border-radius:8px;user-select:all";
      panel.appendChild(code);
      action.addEventListener("click", function () {
        if (!global.navigator || !global.navigator.clipboard || !global.navigator.clipboard.writeText) {
          status.textContent = "Select and copy the code above manually.";
          return;
        }
        global.navigator.clipboard.writeText(pendingRecovery).then(function () {
          status.textContent = "Recovery code copied.";
        }).catch(function () {
          status.textContent = "Select and copy the code above manually.";
        });
      });
      var continueButton = el("button", { type: "button" }, "I saved the code — enter game");
      continueButton.style.cssText = "width:100%;margin-top:10px;border:1px solid #718299;border-radius:10px;background:#203046;color:white;padding:12px;cursor:pointer";
      continueButton.disabled = !persisted;
      if (!persisted) {
        status.textContent = "Browser storage is blocked. Save the recovery code and enable storage to keep your account.";
        var retry = el("button", { type: "button" }, "Retry saving session");
        retry.style.cssText = continueButton.style.cssText;
        retry.addEventListener("click", function () {
          try {
            global.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ token: token, expiresAt: expiresAt, authMode: authMode, ...(canonicalId?{gameUserId:canonicalId}:{}) }));
            persisted = true;
            render();
          } catch (_) { status.textContent = "Storage still blocked. Keep your recovery code safe."; }
        });
        panel.appendChild(retry);
      }
      continueButton.addEventListener("click", async function () {
        if (!persisted || busy) return;
        busy=true; pendingRecovery = "";
        try { if (returning) await finishSignIn(); else { global.__ahAlphaAccountSession = { sessionToken: token }; render(); signalReady(); } }
        finally { busy=false; }
      });
      panel.appendChild(action);
      panel.appendChild(continueButton);
    } else {
      var canCreate=()=>!returning || ((["off","none","signed-out","restore-needed"].includes(phase)) && (!intendedId && !hint() || allowDifferent) && (phase!=="restore-needed" || allowDifferent));
      action.addEventListener("click", async function () {
        if (busy || !canCreate() || returnFlight) return;
        busy = true;
        const own=generation;
        action.disabled = true;
        status.textContent = "Creating your guest account…";
        try {
          var base = String(global.API_BASE || "https://api.alphahusky.win").replace(/\/$/, "");
          var response = await global.fetch(base + "/mobile/auth/start-new", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{}",
            credentials: "omit",
            cache: "no-store"
          });
          var body = await response.json();
          if (!response.ok || body.ok !== true || !body.session_token || !body.guest_recovery_token || !Number.isFinite(Number(body.expires_in)) || Number(body.expires_in) <= 0) {
            throw new Error(String(body.reason || "Guest entry could not be completed."));
          }
          if (returning && (own!==generation || (capable===true && !validAccess(body,"standalone")))) throw new Error("Could not verify the new character.");
          token = String(body.session_token);
          canonicalId=validId(body.game_user_id)?body.game_user_id:""; authMode="guest";
          expiresAt = Date.now() + Number(body.expires_in) * 1000;
          pendingRecovery = String(body.guest_recovery_token);
          try {
            global.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ token: token, expiresAt: expiresAt, authMode: authMode, ...(canonicalId?{gameUserId:canonicalId}:{}) }));
            persisted = true;
          } catch (_) {
            persisted = false;
          }
          render();
        } catch (err) {
          status.textContent = "Could not start: " + String(err && err.message || "connection error");
        } finally {
          busy = false;
          action.disabled = false;
        }
      });
      if (returning && !canCreate()) {
        if (["off","none","signed-out","restore-needed"].includes(phase)) {
          entryButton("Start a different character",()=>{
            if (busy || returnFlight || !global.confirm("This creates a separate character. It does not restore your existing progress. Are you sure you want to start a new character?")) return;
            allowDifferent=true; render();
          });
        }
      } else panel.appendChild(action);
      if (returning && ["unavailable","restore-needed","conflict"].includes(phase))
        entryButton("Retry returning to my character",()=>{if (!busy && !returnFlight)void startReturn();});
      if (returning && capable===true && phase==="conflict")
        entryButton("Sign out the remembered browser account",()=>{if(!busy)void logout(true,true);});
      var recoverExistingButton = el("button", { type: "button" }, "I already have a recovery code");
      recoverExistingButton.style.cssText = "width:100%;margin-top:10px;border:1px solid #718299;border-radius:10px;background:#203046;color:white;padding:12px;cursor:pointer";
      recoverExistingButton.addEventListener("click", function () {
        if (busy) return;
        recovering = true;
        render();
      });
      panel.appendChild(recoverExistingButton);
      var syncExistingButton = el("button", { type: "button" }, "I already play on Telegram");
      syncExistingButton.style.cssText = recoverExistingButton.style.cssText;
      syncExistingButton.addEventListener("click", function () { if (!busy) { syncing = true; render(); } });
      panel.appendChild(syncExistingButton);
      if (returning && (intendedId || hint()) && !allowDifferent && phase!=="conflict") {
        entryButton("Sign in to a different existing character",()=>{
          if (busy || returnFlight || !global.confirm("Use a different existing character? This does not move or merge your progress.")) return;
          allowDifferent=true; render();
        });
      }
      var googleRestore = el("section", { hidden: "", "aria-label": "Recover with Google" });
      panel.appendChild(googleRestore);
      // Mount only after the overlay is attached; OFF is visually unchanged.
      if (global.AHAccountProtectionBrowser) queueMicrotask(() => {
        void global.AHAccountProtectionBrowser.mount(googleRestore, "restore");
      });
    }
    panel.appendChild(status);
    overlay.appendChild(panel);
    global.document.body.appendChild(overlay);
  }

  function canRestoreGoogle() {
    return active && global.location.origin === "https://app.alphahusky.win" &&
      global.isSecureContext === true && global.top === global && !global.Telegram?.WebApp?.initData &&
      !token && !persisted && !pendingRecovery && !recovering && !syncing && !busy &&
      !global.__ahAlphaAccountSession && (!returning || !returnFlight && phase!=="checking");
  }

  function acceptGoogleRestore(reply) {
    if (!canRestoreGoogle() || reply?.ok !== true || reply.authenticated !== true ||
        reply.sessionValid !== true || reply.authMode !== "google" ||
        typeof reply.game_user_id !== "string" || !/^[1-9][0-9]{0,30}$/.test(reply.game_user_id) ||
        typeof reply.session_token !== "string" || !reply.session_token || reply.session_token.length > 4096 ||
        !Number.isSafeInteger(reply.expires_in) || reply.expires_in <= 30 || reply.expires_in > 86400) return false;
    if (!saveAccess(reply,"google")) return false;
    if (returning) void finishSignIn();
    else { global.__ahAlphaAccountSession = { sessionToken: token }; render(); signalReady(); }
    return true;
  }

  var unauthorizedProbe=null;
  hydrate();
  global.AlphaBrowserGuestV1 = Object.freeze({
    active: active,
    shouldHoldBoot: holdBoot,
    render: render,
    hasSession: function () { return Boolean(token && persisted && (!returning || ready)); },
    authMode: function () { return authMode; },
    canRestoreGoogle: canRestoreGoogle,
    acceptGoogleRestore: acceptGoogleRestore,
    secureContext: () => returning,
    mountSecurity,
    onUnauthorized: function (usedToken, path) {
      if (!returning || !ready || logoutPending || token!==usedToken) return;
      // Canonical authenticated state endpoints establish invalid access.
      // Other 401s may be feature-specific; probe the existing session once
      // through the read-only account endpoint instead of retrying mutations.
      if (path==="/webapp/profile" || path==="/mobile/profile/state" || Date.now()>=expiresAt) { void expired(usedToken,true); return; }
      if (unauthorizedProbe) return;
      unauthorizedProbe=(async()=>{
        const ctrl=new AbortController(), timer=global.setTimeout(()=>ctrl.abort(),8000);
        try {
          const r=await global.fetch("https://api.alphahusky.win/mobile/profile/state",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+usedToken},body:"{}",signal:ctrl.signal,cache:"no-store",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"});
          if(r.status===401 && usedToken===token) void expired(usedToken,true);
        } catch (_) {} finally {global.clearTimeout(timer);}
      })().finally(()=>{unauthorizedProbe=null;});
    },
    clear: clear
  });
  if (active) {
    const begin=()=>{if(returning)void startReturn();else render();};
    if (global.document.readyState === "loading") global.document.addEventListener("DOMContentLoaded", begin, { once: true });
    else begin();
    if (returning) {
      const checkReturnedDocument=(event)=>{
        const next=hint();
        // A history-restored document cannot reuse its obsolete in-memory
        // token. Preserve a newer tab-scoped credential, if one exists.
        if(event?.type==="pageshow" && event.persisted && ready && stored()?.token!==token) {
          global.__ahAlphaAccountSession=null; ready=false;
          clearPresentation(); global.location.reload(); return;
        }
        if(ready && !logoutPending && (next?.signedOut || next && canonicalId && canonicalId!==next.gameUserId)) {
          clear(); phase=next.signedOut?"signed-out":"conflict";
          notice="Browser account changed. Sign in explicitly to continue.";
          clearPresentation(); render(); return;
        }
        if(ready && Date.now()>=expiresAt)void expired();
      };
      global.addEventListener("pageshow",checkReturnedDocument);
      global.addEventListener("focus",checkReturnedDocument);
      global.document.addEventListener("visibilitychange",()=>{if(!global.document.hidden)checkReturnedDocument();});
      global.addEventListener("storage", e=>{
        if(e.key!==HINT_KEY) return;
        const next=hint();
        if ((ready || returnFlight || busy) && (next?.signedOut || next && canonicalId && canonicalId!==next.gameUserId)) {
          clear(); phase=next.signedOut?"signed-out":"conflict";
          notice="Browser account changed in another tab. Sign in explicitly to continue; this tab did not change your character.";
          clearPresentation(); render();
        }
      });
    }
  }
})(window);
