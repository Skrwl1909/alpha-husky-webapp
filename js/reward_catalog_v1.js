/**
 * P3-A read-only discovery DTO. No player grants, payment, roll, or unlock logic.
 * A conditional offer describes a source rule, not a claimable entitlement.
 * The backend remains the only settlement / ownership authority.
 */
const STATUS = new Set(["conditional","blocked","preview_only","unresolved"]);
const KINDS = new Set(["currency","material","shard","equipment","equipment_pool","consumable","item",
  "pet","badge","frame","skin","title","aura","tag","skin_mark","progress"]);
const REWARD_STATUS = new Set(["registered","preview_only","source_unresolved"]);
const QTY = new Set(["fixed","base","variable","unlock","preview","pool_roll"]);
const AUTH = new Set(["verified_tactical","existing_server_path","blocked"]);
const integer = v => Number.isSafeInteger(v) && v >= 0;
const text = v => typeof v === "string" && v.trim().length > 0 && v.length <= 4096;
const optionalText = v => v === "" || text(v);
const obj = v => v !== null && typeof v === "object" && !Array.isArray(v) &&
  (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
const exactly = (x,required,optional=[]) => obj(x) && required.every(k=>Object.hasOwn(x,k)) &&
  Object.keys(x).every(k=>required.includes(k)||optional.includes(k));
const boolOrNull = v => v === null || typeof v === "boolean";
const amountOrNull = v => v === null || integer(v);
const evidence = x => exactly(x,["file","symbol"]) && text(x.file) && text(x.symbol);
const progress = x => x === null || (exactly(x,["current","target","claimed"]) &&
  integer(x.current) && integer(x.target) && x.target>0 && x.current<=x.target && boolOrNull(x.claimed));
const safeKeys = k => k !== "__proto__" && k !== "prototype" && k !== "constructor";
function jsonValue(v,depth=0) {
  if (depth>8) return false;
  if (v===null || typeof v==="boolean") return true;
  if (typeof v==="number") return Number.isFinite(v) && Math.abs(v)<=Number.MAX_SAFE_INTEGER;
  if (typeof v==="string") return v.length<=8192;
  if (Array.isArray(v)) return v.length<=5000 && v.every(x=>jsonValue(x,depth+1));
  return obj(v) && Object.keys(v).length<=5000 &&
    Object.entries(v).every(([k,x])=>safeKeys(k) && k.length<=512 && jsonValue(x,depth+1));
}
function source(x) {
  return exactly(x,["id","name","status","authority","evidence","note"]) &&
    text(x.id) && text(x.name) && STATUS.has(x.status) && AUTH.has(x.authority) &&
    evidence(x.evidence) && optionalText(x.note);
}
function reward(x) {
  return exactly(x,["id","kind","key","name","status","rarity","slot","owned","quantity"],["useState"]) &&
    text(x.id) && KINDS.has(x.kind) && text(x.key) && x.id.startsWith(x.kind+":") &&
    text(x.name) && REWARD_STATUS.has(x.status) && optionalText(x.rarity) && optionalText(x.slot) &&
    boolOrNull(x.owned) && amountOrNull(x.quantity) &&
    (x.status!=="preview_only" || (x.owned===null && x.quantity===null)) &&
    (!Object.hasOwn(x,"useState") || ["live","blocked","redirect","passive"].includes(x.useState));
}
function grant(x) {
  return exactly(x,["rewardId","amount","quantityKind"]) && text(x.rewardId) &&
    amountOrNull(x.amount) && QTY.has(x.quantityKind) &&
    (["fixed","base","unlock","pool_roll"].includes(x.quantityKind) === (x.amount!==null));
}
function offer(x) {
  return exactly(x,["id","sourceId","status","method","repeat","condition","grants","evidence","progress","chance","details"]) &&
    text(x.id) && text(x.sourceId) && STATUS.has(x.status) && text(x.method) &&
    text(x.repeat) && text(x.condition) && evidence(x.evidence) && progress(x.progress) &&
    (x.chance===null || (typeof x.chance==="number" && Number.isFinite(x.chance) && x.chance>=0 && x.chance<=1)) &&
    obj(x.details) && jsonValue(x.details) && Array.isArray(x.grants) && x.grants.length>0 &&
    x.grants.length<=100 && x.grants.every(grant) &&
    new Set(x.grants.map(g=>g.rewardId)).size===x.grants.length;
}
function indexRows(list,validate) {
  if (!Array.isArray(list) || list.length>50000) return null;
  const map=new Map();
  for (const row of list) {
    if (!validate(row) || map.has(row.id)) return null;
    map.set(row.id,row);
  }
  return map;
}
/** Returns a detached valid v1 DTO, or null (fail closed). No fallback awards. */
export function parseRewardCatalog(raw) {
  if (!exactly(raw,["version","mode","sources","rewards","offers","coverage"]) ||
      raw.version!==1 || raw.mode!=="read_only_discovery" || !obj(raw.coverage) ||
      !Object.entries(raw.coverage).every(([k,v])=>safeKeys(k)&&text(k)&&text(v))) return null;
  const sources=indexRows(raw.sources,source),rewards=indexRows(raw.rewards,reward),offers=indexRows(raw.offers,offer);
  if (!sources || !rewards || !offers) return null;
  for (const o of offers.values()) {
    const s=sources.get(o.sourceId);
    if (!s || (o.status==="conditional" && s.status!=="conditional")) return null;
    for (const g of o.grants) {
      const r=rewards.get(g.rewardId);
      if (!r || (r.status==="preview_only" && o.status!=="preview_only")) return null;
      if ((o.status==="preview_only") !== (g.quantityKind==="preview")) return null;
    }
  }
  // No references to caller-provided input. UI may not alter source payload.
  return JSON.parse(JSON.stringify(raw));
}
/** Two-way discovery indexes; keys are canonical backend IDs, not labels. */
export function indexRewardCatalog(raw) {
  const catalog=parseRewardCatalog(raw);
  if (!catalog) return null;
  const sources=new Map(catalog.sources.map(x=>[x.id,x]));
  const rewards=new Map(catalog.rewards.map(x=>[x.id,x]));
  const bySource=new Map(),byReward=new Map();
  for (const o of catalog.offers) {
    if (!bySource.has(o.sourceId)) bySource.set(o.sourceId,[]);
    bySource.get(o.sourceId).push(o);
    for (const g of o.grants) {
      if (!byReward.has(g.rewardId)) byReward.set(g.rewardId,[]);
      byReward.get(g.rewardId).push(o);
    }
  }
  return {catalog,source:id=>sources.get(id)||null,reward:id=>rewards.get(id)||null,
    offersForSource:id=>[...(bySource.get(id)||[])],offersForReward:id=>[...(byReward.get(id)||[])]};
}
