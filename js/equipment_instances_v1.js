/* Equipment Instance V1: presentation and request preconditions, not authority. */
(() => {
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o ?? {},k);
  const record = o => o !== null && typeof o === "object" && !Array.isArray(o);
  const safe = (s,re) => typeof s === "string" && re.test(s) && !["__proto__","constructor","prototype"].includes(s);
  const validId = x => safe(x,/^[a-f0-9]{32}$/);
  const validKey = x => safe(x,/^[a-zA-Z0-9_:-]{1,128}$/);
  const itemKey = row => row?.item_key || row?.itemKey || row?.key || row?.item;
  const slotOf = row => row?.slot || row?.equippedSlot || row?.slot_key;
  const fail = () => { throw Error("Equipment identity is unavailable. Refresh and try again."); };
  function read(raw) {
    const hits = [raw,raw?.data,raw?.state].filter(o => record(o) && own(o,"equipmentInstancesV1"));
    if (!hits.length) {
      const rows = [raw,raw?.data,raw?.state].flatMap(o => [
        ...(Array.isArray(o?.slots) ? o.slots : []),
        ...(Array.isArray(o?.items) ? o.items : []),
        ...Object.values(o?.equippedBySlot || {})
      ]);
      if (rows.some(r=>r?.instanceId != null)) fail();
      return null;
    }
    if (hits.length !== 1) fail();
    const v = hits[0].equipmentInstancesV1;
    if (!record(v) || !Number.isSafeInteger(v.revision) || v.revision < 0 || !record(v.instances) || !record(v.worn)) fail();
    for (const [id,instance] of Object.entries(v.instances)) {
      if (!validId(id) || !record(instance) || !validKey(instance.itemKey) || !record(instance.data) || typeof instance.locked !== "boolean") fail();
      if (own(instance,"instanceId") && instance.instanceId !== id) fail();
    }
    const worn = Object.entries(v.worn);
    if (new Set(worn.map(([,id]) => id)).size !== worn.length) fail();
    for (const [slot,id] of worn) if (!validKey(slot) || !own(v.instances,id)) fail();
    return v;
  }
  function slotIdentity(v,row,slot=slotOf(row)) {
    if (!v) return null;
    if (!validKey(slot)) fail();
    const worn = own(v.worn,slot) ? v.worn[slot] : null;
    if (worn !== null && v.instances[worn].itemKey !== itemKey(row)) fail();
    if (row?.instanceId != null && row.instanceId !== worn) fail();
    return worn;
  }
  function forge(v,row) { return v ? {gearRevision:v.revision,instanceId:slotIdentity(v,row)} : {}; }
  const upgradeReceipt = receipt => receipt?.result ?? receipt?.data ?? receipt;
  function acknowledgesUpgrade(binding,receipt) {
    const store = upgradeReceipt(receipt);
    return Boolean((receipt?.ok === true || store?.ok === true)
      && Number.isSafeInteger(store?.gearRevision) && store.gearRevision === binding.gearRevision+1
      && validId(store.instanceId) && (binding.instanceId === null || binding.instanceId === store.instanceId));
  }
  function committedUpgrade(binding,receipt,v,row) {
    if (!own(binding,"gearRevision")) return true;
    const store = upgradeReceipt(receipt);
    return acknowledgesUpgrade(binding,receipt) && store.gearRevision === v?.revision && slotIdentity(v,row) === store.instanceId;
  }
  const reasons = r => [r?.reason,r?.code,r?.result?.reason,r?.data?.reason,r?.data?.code,r?.message];
  const conflict = r => reasons(r).some(x => x === "gear_preview_stale" || x === "stale_gear_revision");
  const inactive = r => reasons(r).includes("equipment_identity_not_active");
  // Identity is an opaque UI reference, never a substitute for the server item key.
  const ref = row => validId(row?.instanceId) ? "@" + row.instanceId : String(itemKey(row) || "");
  const activeGear = row => record(row) && own(row,"instanceId");
  function available(v,row) {
    if (!v || !activeGear(row) || !validKey(itemKey(row))) fail();
    const id = row.instanceId;
    if (id !== null && (!validId(id) || !own(v.instances,id) || v.instances[id].itemKey !== itemKey(row) || Object.values(v.worn).includes(id))) fail();
    return id;
  }
  function validateRows(v,rows,isGear,isWorn,complete=false) {
    if (!Array.isArray(rows)) fail();
    const ids = new Set(), refs = new Set();
    for (const row of rows) {
      if (!row || row.empty) continue;
      if (row.instanceId == null && !isGear(row) && !wornAt(v,slotOf(row))) continue;
      const b = binding(v,row,isWorn);
      if (!isWorn && (refs.has(ref(row)) || (b.instanceId && Number(row.quantity ?? row.amount ?? row.stackQty ?? row.qty ?? 1) !== 1))) fail();
      refs.add(ref(row));
      if (!b.instanceId) continue;
      const canonical = v.instances[b.instanceId];
      if (ids.has(b.instanceId) || canonical.locked !== row.locked) fail();
      ids.add(b.instanceId);
      // Do not silently display a base DTO for a known upgraded copy.
      const expectedLevel = canonical.data.level;
      const level = row.stars ?? row.level ?? row.itemLevel ?? row.item_level ?? row.data?.level;
      if (Number.isInteger(expectedLevel) && Number(level) !== expectedLevel) fail();
      const expected = canonical.data.stat_bonus;
      const stats = row.stats || row.data?.stat_bonus || row.bonuses;
      if (record(expected) && (!record(stats) || Object.entries(expected).some(([k,n])=>Number(stats[k]) !== Number(n))
          || Object.keys(stats).length !== Object.keys(expected).length)) fail();
    }
    if (complete) {
      const worn = new Set(Object.values(v.worn));
      const expected = Object.keys(v.instances).filter(id=>isWorn === worn.has(id));
      if (ids.size !== expected.length || expected.some(id=>!ids.has(id))) fail();
    }
  }
  const load = (previous,response) => {
    const v = read(response);
    if (previous && (!v || v.revision < previous.revision)) fail();
    // A fresh, successful snapshot at a later revision cannot safely replay an old intent.
    if (v && !busy) for (const [sig, intent] of pending) if (intent.revision < v.revision) pending.delete(sig);
    return v;
  };
  const newest = (a,b) => (!a || (b && b.revision > a.revision)) ? b : a;
  const wornAt = (v,slot) => own(v?.worn,slot) ? v.worn[slot] : null;
  function binding(v,row,isWorn=false,slot=slotOf(row)) {
    if (!v || !validKey(slot)) fail();
    const expectedWornInstanceId = wornAt(v,slot);
    const instanceId = isWorn ? slotIdentity(v,row,slot) : available(v,row);
    if (isWorn && (!activeGear(row) || row.instanceId !== instanceId || !validKey(itemKey(row)))) fail();
    return {gearRevision:v.revision,instanceId,expectedWornInstanceId};
  }
  const request = {equipmentInstancesV1:true};
  const pending = new Map();
  let busy = false;
  async function mutate(post,path,body,runId) {
    if (busy) throw Error("An equipment action is already in progress.");
    const sig = JSON.stringify([path,body]);
    if (pending.size && !pending.has(sig)) throw Error("Previous equipment action was not confirmed. Retry it or reopen the game to check equipment.");
    const run_id = pending.get(sig)?.id || runId;
    pending.set(sig,{id:run_id,revision:body.gearRevision});
    busy = true;
    try {
      const res = await post(path,{...request,...body,run_id});
      if (res?.ok !== true) {
        if (res?.ok === false) pending.delete(sig);
        const err = Error(res?.message || res?.reason || "Equipment change was not confirmed. Retry the same action.");
        err.data = res;
        throw err;
      }
      const result = upgradeReceipt(res);
      if (result.gearRevision !== body.gearRevision+1 || !own(result,"instanceId") || result.instanceId !== body.instanceId
          || (body.slot && result.slot !== body.slot)
          || (own(body,"locked") && result.locked !== body.locked)
          || (body.itemId && (result.itemId !== body.itemId || result.salvagedCount !== body.quantity))) fail();
      pending.delete(sig);
      return res;
    } catch (err) {
      const status = Number(err?.status);
      if (status >= 400 && status < 500 && status !== 408 && status !== 429) pending.delete(sig);
      throw err;
    } finally { busy = false; }
  }
  // Preserve a single uncertain paid attempt across retry/reload. Do not
  // store credentials, responses, or balances. Separate deliberate orders
  // receive separate IDs after the server has acknowledged the last one.
  const paidPending = new Map();
  const paidScope = (kind, parts) => {
    const uid = String(window.__PROFILE__?.uid ?? window.__PROFILE__?.id ?? "");
    return JSON.stringify([uid,kind,parts]);
  };
  function paidIntent(kind, parts) {
    const key=paidScope(kind,parts), storageKey="ah.eq.paid.v1:"+key;
    const durable=/^[1-9][0-9]{0,19}$/.test(String(window.__PROFILE__?.uid ?? window.__PROFILE__?.id ?? ""));
    let id=paidPending.get(key);
    if (!id && durable) {
      try { id=localStorage.getItem(storageKey); } catch (_) {}
    }
    if (typeof id!=="string" || !/^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,140}$/.test(id)) id=null;
    const pending=Boolean(id);
    return {pending,
      begin(makeId) {
        id=id || paidPending.get(key) || makeId();
        paidPending.set(key,id);
        if (durable) { try { localStorage.setItem(storageKey,id); } catch (_) {} }
        return id;
      },
      finish(reply, error) {
        const reason=String(error?.data?.detail || error?.data?.reason || reply?.detail || reply?.reason || "").toLowerCase();
        const known=/^(not_in_today|unknown_item|missing_price|insufficient_[a-z_]+|not_enough_[a-z_]+|daily_limit(?:_reached)?|bad_slot|no_slot|no_pool|no_item|wrong_faction|alpha_lord_howl_exclusive|equipment_paid_request_conflict|equipment_craft_legacy_receipt)$/;
        if (reply?.ok!==true && !known.test(reason)) return;
        if (paidPending.get(key)===id) paidPending.delete(key);
        if (durable) { try { if (localStorage.getItem(storageKey)===id) localStorage.removeItem(storageKey); } catch (_) {} }
      }
    };
  }
  window.EquipmentInstancesV1 = Object.freeze({read,forge,slotIdentity,acknowledgesUpgrade,committedUpgrade,conflict,inactive,ref,activeGear,available,validateRows,load,newest,binding,request,mutate,paidIntent});
})();
