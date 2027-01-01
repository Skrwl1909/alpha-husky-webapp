import {REPLAY_GUIDE,MISSIONS,parseReplay,replayRewardLine,utc} from "./campaign_replay_model.js";
/** P3-B player discovery surface. The server is the only reward authority. */
import { indexRewardCatalog } from "./reward_catalog_v1.js";
import { LADDER_STATE, OPERATIONS, parseLadderResponse, rewardLine, slotLabel, visibleRewardLabel } from "./campaign_ladder_model.js";

export const GUIDE_PATH = "/webapp/reward-catalog/state";
const PAGE = 12;
const DEFENSE_CONTENT_PATH = "/webapp/tactical-foundation/squad-defense-authority/state";
const DEFENSE_ITEMS = Object.freeze({
  3:["rustfang_offhand","gear","/assets/equip/rustfang_offhand.png"],
  10:["xp_surge","consumable","/assets/items/xp_surge.png"],
  30:["speed_boost","consumable","/assets/items/speed_boost.png"],
  50:["scrapfang_gloves","gear","/assets/equip/scrapfang_gloves.png"]
});
// Information only from the active authenticated server projection. A paused,
// old or malformed response never advertises an earnable path.
export function parseDefenseContentGuide(raw) {
  const state=raw?.squadDefense;
  if(raw?.ok!==true||state?.version!==1||state.course!==6||!Number.isSafeInteger(state.highestCleared)||state.highestCleared<0||!Array.isArray(state.contentRewards)||state.contentRewards.length>4)return [];
  const result=[];
  for(const row of state.contentRewards){
    const def=Number.isInteger(row?.stage)&&Object.hasOwn(DEFENSE_ITEMS,row.stage)?DEFENSE_ITEMS[row.stage]:null;
    if(!def||row.stage<=state.highestCleared||result.some(p=>p.stage>=row.stage)||row.itemKey!==def[0]||row.kind!==def[1]||row.image!==def[2]||row.amount!==1||row.requiresNotOwned!==(def[1]==="gear")||typeof row.name!=="string"||!row.name.trim()||row.name.length>80)return [];
    result.push({stage:row.stage,itemKey:row.itemKey,kind:row.kind,name:row.name,image:row.image,requiresNotOwned:row.requiresNotOwned});
  }
  return result;
}
function defenseContentOffer(offer,navigate) {
  const card=el("article","rg-offer rg-defense-content");
  const head=el("div","rg-offer-head");
  const image=el("img","rg-replay-item-art");
  image.alt="";image.width=48;image.height=48;image.loading="lazy";image.decoding="async";
  image.addEventListener("error",()=>image.remove(),{once:true});image.src=offer.image;
  head.append(image,el("strong","",offer.name));card.append(head);
  line(card,`Personal Squad Defense · first clear of stage ${offer.stage}`,"rg-condition");
  line(card,offer.requiresNotOwned?"Awarded once if you don't already own it.":"One-time item reward. Training and repeats don't qualify.");
  if(navigate)card.append(button("Open War Table",()=>navigate("war-table"),"rg-link"));
  return card;
}

const ITEM_KINDS = new Set(["equipment","equipment_pool","consumable","item","pet"]);
const COSMETIC_KINDS = new Set(["badge","frame","skin","title","aura","tag","skin_mark"]);
const label = (x) => String(x).replace(/[_-]/g, " ");
const lower = (x) => String(x ?? "").toLowerCase();
const cmp = (a,b) => a.name.localeCompare(b.name, "en") || a.id.localeCompare(b.id, "en");
const ownership = r => r.owned === true ? "Owned" : r.owned === false ? "Not owned" : "Ownership unknown";

export function parseGuideResponse(raw) {
  if (raw?.ok !== true || !raw.availability ||
      typeof raw.availability.lastHowlMode !== "boolean" ||
      typeof raw.availability.lastHowlRewards !== "boolean") return null;
  const index = indexRewardCatalog(raw.catalog);
  return index && { ...index, availability: {
    lastHowlMode: raw.availability.lastHowlMode,
    lastHowlRewards: raw.availability.lastHowlRewards
  }};
}

export function sourceStatus(model, source) {
  if (source.id === "tactical:last-howl" &&
      (!model.availability.lastHowlMode || !model.availability.lastHowlRewards)) return "Rewards disabled";
  return ({conditional:"Rule documented",blocked:"Unavailable",preview_only:"Preview only",
    unresolved:"Route unverified"})[source.status] || "Route unverified";
}
export function offerStatus(model, offer) {
  if (offer.status === "conditional" && offer.sourceId === "tactical:last-howl" &&
      (!model.availability.lastHowlMode || !model.availability.lastHowlRewards)) return "Rewards disabled";
  return ({conditional:"Rule documented",blocked:"Unavailable",preview_only:"Preview only",
    unresolved:"Route unverified"})[offer.status] || "Route unverified";
}

export function destinationFor(model, source) {
  if (!source || sourceStatus(model,source) !== "Rule documented") return null;
  if (source.id.startsWith("quest:")) return "quests";
  if (source.id.startsWith("tactical:")) return "war-table";
  return ({
    "shop:rotation":"shop", "shop:skins":"skins",
    "progress:forge":"forge", "progress:badges":"badges", "challenge:fortress":"moon-lab",
    "progress:badge-title":"badges"
  })[source.id] || null;
}

// A pet's paid adoption and evolution are distinct server offers, not
// evidence that every pet is purchasable. Keep eligibility at the owned screen.
export function destinationForOffer(model, offer) {
  if (!offer || offerStatus(model,offer) !== "Rule documented") return null;
  const source=model.source(offer.sourceId);
  if (!source || sourceStatus(model,source) !== "Rule documented") return null;
  if (source.id==="progress:pets") {
    if (offer.method==="purchase" && offer.details.petType && offer.details.cost) return "adopt";
    if (offer.method==="evolution" && offer.details.requiredPet && offer.details.requiredLevel) return "my-pets";
    return null;
  }
  return destinationFor(model,source);
}

export function acquisitionSummary(model, offers) {
  const known=offers.filter(o=>offerStatus(model,o)==="Rule documented" &&
    sourceStatus(model,model.source(o.sourceId))==="Rule documented");
  const names=[...new Set(known.map(o=>model.source(o.sourceId).name))].sort();
  return {names,known:known.length};
}

const destinationLabels = {
  "war-table":"Open War Table", quests:"Open Quest Board",
  shop:"Open Shop", adopt:"Open Adoption Center", "my-pets":"Open The Pack", forge:"Open Forge", "moon-lab":"Open Moon Lab", skins:"Open Wardrobe · Skins", badges:"Open Wardrobe"
};

export function guideResults(model, {view="rewards",query="",category="all",owned="all"} = {}) {
  const terms = lower(query).trim().split(/\s+/).filter(Boolean);
  const match = hay => terms.every(t=>lower(hay).includes(t));
  if (view === "sources") return model.catalog.sources.filter(s=>{
    const grants=model.offersForSource(s.id).flatMap(o=>o.grants.map(g=>model.reward(g.rewardId)?.name));
    return match([s.name, s.id, ...grants].join(" "));
  }).sort(cmp);
  return model.catalog.rewards.filter(r=>{
    if (category === "items" && !ITEM_KINDS.has(r.kind)) return false;
    if (category === "cosmetics" && !COSMETIC_KINDS.has(r.kind)) return false;
    if (category === "resources" && (ITEM_KINDS.has(r.kind)||COSMETIC_KINDS.has(r.kind))) return false;
    if (owned === "owned" && r.owned !== true) return false;
    if (owned === "not-owned" && r.owned !== false) return false;
    if (owned === "unknown" && r.owned !== null) return false;
    const names=model.offersForReward(r.id).map(o=>model.source(o.sourceId)?.name);
    return match([r.name,r.kind,r.id,...names].join(" "));
  }).sort(cmp);
}

function el(tag, cls="", value="") {
  const node=document.createElement(tag);
  if (cls) node.className=cls;
  if (value !== "") node.textContent=value;
  return node;
}
function button(value, fn, cls="rg-button") {
  const node=el("button",cls,value);
  node.type="button";
  node.addEventListener("click",fn);
  return node;
}
function line(parent, value, cls="rg-note") { parent.append(el("div",cls,value)); }
function badge(value) { return el("span","rg-chip",value); }
function grantLabel(g, reward) {
  const name=reward?.name || "Reward";
  switch (g.quantityKind) {
    case "fixed": return `${g.amount} × ${name}`;
    case "base": return `${g.amount} base ${name}`;
    case "unlock": return `Unlock · ${name}`;
    case "pool_roll": return `${g.amount} roll · ${name}`;
    case "preview": return `Preview · ${name}`;
    default: return `${name} · variable amount`;
  }
}
function namedAssets(model, records) {
  if (!records || typeof records !== "object") return [];
  return Object.entries(records).filter(([,v])=>Number.isSafeInteger(v)&&v>=0).map(([k,v])=>{
    const known=model.catalog.rewards.find(r=>r.key===k && ["currency","material","shard","progress"].includes(r.kind));
    return `${v} ${known?.name || label(k)}`;
  });
}

function renderOffer(model, o, rewardId, navigate) {
  const s=model.source(o.sourceId);
  const wrap=el("article","rg-offer");
  const head=el("div","rg-offer-head");
  head.append(el("strong","",s.name), badge(offerStatus(model,o)));
  wrap.append(head);
  line(wrap,o.condition,"rg-condition");
  const grants=rewardId ? o.grants.filter(g=>g.rewardId===rewardId) : o.grants;
  for (const g of grants) line(wrap,grantLabel(g,model.reward(g.rewardId)),"rg-grant");
  if (o.status==="conditional" && o.repeat==="per_eligible_run") line(wrap,"Frequency: per eligible run. The source rules determine which runs qualify.");
  if (o.status==="conditional" && o.method==="pool_member" && o.chance===null)
    line(wrap,"Possible pool drop · the chance for this exact item is not published.");
  if (o.chance !== null) line(wrap,`Chance: ${(o.chance*100).toLocaleString("en",{maximumFractionDigits:6})}% · subject to the source rule`);
  if (o.progress) {
    const p=o.progress;
    const prog=el("div","rg-progress");
    const mark=p.claimed===true ? "Claimed" : p.claimed===false ? "Not claimed" : "Claim status unknown";
    line(prog,`Progress ${p.current} / ${p.target} · ${mark}`,"rg-progress-label");
    const bar=el("progress");bar.value=p.current;bar.max=p.target;bar.setAttribute("aria-label","Reported progress");
    prog.append(bar);wrap.append(prog);
  }
  const d=o.details;
  if (o.sourceId==="progress:forge" && o.status==="conditional" && o.method==="pool_member" &&
      /^[a-z]+$/.test(d.slot || "") && Number.isSafeInteger(d.shardCost?.base) && d.shardCost.base>0 &&
      Number.isSafeInteger(d.shardCost?.perRefine) && d.shardCost.perRefine>=0) {
    line(wrap,`Shard Craft: ${d.shardCost.base} ${label(d.slot)} shards per pull, plus ${d.shardCost.perRefine} per Refine level. Choose a slot, not the exact item. Check the live balance and pity in Forge.`);
  }
  const costs=namedAssets(model,d.cost);
  if (costs.length) line(wrap,"Listed cost: "+costs.join(" · ")+" (check live source)");
  if (Number.isSafeInteger(d.stars) && d.stars>0) line(wrap,`Listed cost: ${d.stars} Stars (check live source)`);
  if (o.sourceId==="tactical:last-howl") {
    if (d.currentWeek) line(wrap,`UTC week · ${d.currentWeek}`);
    if (d.weeklyLimit) {
      const cap=Object.entries(d.weeklyLimit).map(([k,v])=>{
        const earned=d.weeklyEarned?.[k];
        return `${Number.isSafeInteger(earned)?earned:"Unknown"} / ${v} ${label(k)}`;
      });
      if (cap.length) line(wrap,"Weekly: "+cap.join(" · "),"rg-progress-label");
    }
    if (Number.isSafeInteger(d.topRuns)) line(wrap,`Best ${d.topRuns} runs count. Better runs replace weaker ones.`);
    if (d.bonusOnly===true) line(wrap,"Milestone bonus only; does not include base supply.");
  }
  const dest=destinationForOffer(model,o);
  if (dest && navigate && o.status==="conditional" && offerStatus(model,o)==="Rule documented") {
    wrap.append(button(destinationLabels[dest],()=>navigate(dest),"rg-link"));
  }
  return wrap;
}
function replayGearIndex(raw,replay) {
  const pools=raw?.replay?.gearPools;
  if(!replay?.enabled || !pools || typeof pools!=="object" || Array.isArray(pools))return null;
  const slots=new Set(replay.operations.filter(op=>op.unlocked).flatMap(op=>op.slots));
  const entries=Object.entries(pools);
  const seen=new Set();
  for(const [slot,items] of entries){
    if(!slots.has(slot)||!Array.isArray(items)||items.length>50)return null;
    for(const id of items){
      if(typeof id!=="string"||! /^[a-z0-9][a-z0-9_-]{0,95}$/.test(id)||seen.has(id))return null;
      seen.add(id);
    }
  }
  return new Map(entries);
}
function replayEquipmentOffer(replay,pools,row,navigate) {
  if(row?.kind!=="equipment"||!pools?.get(row.slot)?.includes(row.key))return null;
  const op=replay.operations.find(o=>o.unlocked&&o.slots.includes(row.slot));
  const missions=op?.missions.filter(id=>id!=="broken-signal-commander");
  if(!missions?.length)return null;
  const out=el("article","rg-offer rg-replay-equipment");
  const identity=el("div","rg-offer-head");
  const icon=el("img","rg-replay-item-art");
  icon.loading="lazy";icon.decoding="async";icon.alt="";icon.width=48;icon.height=48;
  icon.addEventListener("error",()=>icon.remove(),{once:true});
  icon.src=`/assets/equip/${row.key}.png`;
  identity.append(icon,el("strong","",`Campaign Replay · Operation ${op.id.slice(2)} · target ${slotLabel(row.slot)}`));
  out.append(identity);
  line(out,`Eligible encounters: ${missions.map(id=>MISSIONS[id]).join(" · ")}`);
  line(out,replay.weeklyGearDropped?"Weekly equipment already awarded.":replay.remaining===0?"No rewarded wins left this week.":`${replay.remaining} rewarded wins left · gear guarantee ${replay.gearPity}/${replay.reward.pityAt} eligible rolls.`,"rg-progress-label");
  line(out,`Reset: ${utc(replay.resetAt)}. Item confirmed in this slot pool. Unowned gear is preferred, so exact item odds are not shown. The roll and guarantee are for any eligible gear.`);
  if(navigate)out.append(button("Open War Table",()=>navigate("war-table"),"rg-link"));
  return out;
}

function renderRow(model, row, view, navigate) {
  const details=el("details","rg-row");
  const summary=el("summary","rg-summary");
  const main=el("div","rg-summary-text");
  main.append(el("strong","rg-name",row.name));
  let offers;
  if (view==="sources") {
    offers=model.offersForSource(row.id);
    main.append(el("small","rg-sub",`${offers.length} linked rule${offers.length===1?"":"s"}`));
    summary.append(main,badge(sourceStatus(model,row)));
  } else {
    offers=model.offersForReward(row.id);
    const bits=[label(row.kind), row.rarity].filter(Boolean);
    if (ITEM_KINDS.has(row.kind)||COSMETIC_KINDS.has(row.kind)) {
      bits.push(ownership(row));
      if (row.quantity!==null && row.quantity>1) bits.push(`Qty ${row.quantity}`);
    } else if (row.quantity!==null) bits.push(`Qty ${row.quantity}`);
    main.append(el("small","rg-sub",bits.join(" · ")));
    const paths=acquisitionSummary(model,offers);
    if (paths.names.length && row.status!=="preview_only") {
      main.append(el("small","rg-sub rg-source-preview",
        "Source: "+paths.names.slice(0,2).join(" · ")+(paths.names.length>2?` +${paths.names.length-2} more`:"")));
    }
    summary.append(main,badge(row.status==="preview_only"?"Preview only":paths.known?"Rule documented":"Route unverified"));
    // Show documented sources before unavailable / unresolved alternatives.
    offers=[...offers].sort((a,b)=>Number(offerStatus(model,b)==="Rule documented")-Number(offerStatus(model,a)==="Rule documented"));
  }
  details.append(summary);
  const body=el("div","rg-detail");
  details.append(body);
  if(view==="rewards" && ["equipment","consumable"].includes(row.kind))details.dataset.rewardId=row.id;
  let shown=0;
  const addMore=()=>{
    body.querySelector(".rg-more")?.remove();
    for(const o of offers.slice(shown,shown+PAGE)) body.append(renderOffer(model,o,view==="rewards"?row.id:null,navigate));
    shown+=PAGE;
    if(shown<offers.length) body.append(button("Show more rules",addMore,"rg-button rg-more"));
  };
  details.addEventListener("toggle",()=>{
    if (!details.open || body.childElementCount) return;
    if (view==="sources" && row.note) line(body,row.note);
    if (!offers.length) {
      if(!details.querySelector(".rg-replay-equipment"))line(body,"No verified acquisition rule is available in this catalogue. This does not establish availability.","rg-note rg-no-rule");
    } else addMore();
  });
  return details;
}

function installStyle() {
  if (document.getElementById("ah-reward-guide-v1-css")) return;
  const style=el("style"); style.id="ah-reward-guide-v1-css";
  style.textContent=`
  .rg-panel{color:#e3eff6;display:grid;gap:12px;min-width:0;padding-top:12px;color-scheme:dark;font-family:inherit}
  .rg-panel *{box-sizing:border-box}.rg-panel h3{margin:0;font-size:15px;letter-spacing:.05em;text-transform:uppercase;color:#80d8f6}
  .rg-note,.rg-sub{font-size:12px;color:#a5b8c8;line-height:1.5;overflow-wrap:anywhere}.rg-condition{font-size:13px;color:#e5edf4;line-height:1.45;overflow-wrap:anywhere}
  .rg-top{display:flex;align-items:center;justify-content:space-between;gap:8px}.rg-tabs,.rg-filters,.rg-pager{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .rg-button,.rg-link,.rg-select,.rg-search{font:inherit;color:#e0f4ff;min-height:44px;border:1px solid #254c64;border-radius:8px;background:#101f2d;padding:9px 11px;max-width:100%;font-size:12px}
  .rg-button,.rg-link{cursor:pointer;font-weight:750}.rg-button[aria-pressed="true"]{color:#93e6ff;border-color:#55c9ef;background:#12374a;box-shadow:inset 0 -2px #55c9ef}
  .rg-link{color:#78d9fb;border-color:#38748a;background:#0b2433;text-align:left}.rg-button:disabled{opacity:.52;cursor:default}
  .rg-search{width:100%;font-size:16px}.rg-filters>label{display:grid;gap:3px;flex:1;min-width:135px;font-size:11px;color:#a5b8c8}.rg-select{width:100%}
  .rg-list{display:grid;gap:7px;min-width:0}.rg-row{border:1px solid #294553;border-radius:9px;background:linear-gradient(160deg,#102635,#09131d);overflow:hidden}
  .rg-summary{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px;min-height:54px;cursor:pointer;list-style:none}.rg-summary::-webkit-details-marker{display:none}
  .rg-summary:before{content:'›';color:#62cbe9;font-size:21px;font-weight:700}.rg-row[open]>.rg-summary:before{transform:rotate(90deg)}
  .rg-summary-text{display:grid;gap:4px;flex:1;min-width:0}.rg-name{font-size:14px;line-height:1.3;overflow-wrap:anywhere}
  .rg-chip{font-size:10px;line-height:1.3;color:#9fd8ed;border:1px solid #386074;padding:4px 6px;border-radius:5px;text-align:center;max-width:95px;flex-shrink:0}
  .rg-replay-item-art{object-fit:contain;flex:none}.rg-replay-equipment .rg-offer-head{justify-content:flex-start}
  .rg-replay-pool{display:flex;flex-wrap:wrap;gap:6px}.rg-replay-pool>.rg-progress-label{width:100%}.rg-replay-equipment{margin:0 10px 10px}
  .rg-detail{padding:0 10px 10px;display:grid;gap:8px}.rg-offer{padding:10px;min-width:0;border-left:2px solid #4e8ca4;background:#091722;border-radius:4px;display:grid;gap:6px}
  .rg-offer-head{display:flex;justify-content:space-between;align-items:center;gap:7px;font-size:13px;overflow-wrap:anywhere}.rg-grant{color:#a1e1bf;font-size:12px;font-weight:650;overflow-wrap:anywhere}
  .rg-progress{padding:8px;background:#102b39;border-radius:6px;display:grid;gap:5px}.rg-progress-label{font-size:12px;color:#b8e3f0}
  .rg-progress progress{width:100%;accent-color:#4eb9dc;height:7px}.rg-pager{justify-content:space-between}.rg-status{padding:12px;border:1px solid #36576a;border-radius:8px;background:#102431;display:grid;gap:8px}
  .rg-panel :focus-visible{outline:2px solid #80d8f6;outline-offset:2px}
  @media(max-width:350px){.rg-filters>label{min-width:110px}.rg-summary{padding:9px}.rg-chip{max-width:80px}}
  `;
  document.head.append(style);
}

export function mountRewardGuide(host,{apiPost,onNavigate}={}) {
  if(typeof apiPost!=="function") throw new TypeError("apiPost required");
  installStyle();
  const root=el("div","rg-panel");host.replaceChildren(root);
  let active=true,serial=0,model=null;
  const state={view:"rewards",query:"",category:"all",owned:"all",page:0};
  function showStatus(message,retry=false) {
    root.replaceChildren();
    const status=el("div","rg-status",message);status.setAttribute("role","status");
    if(retry)status.append(button("Try again",load));
    root.append(status);
  }
  function showModel() {
    if(!active||!model)return;
    root.replaceChildren();
    const top=el("div","rg-top");top.append(el("h3","","Reward Guide"),button("Refresh",load));
    root.append(top);
    line(root,"Plan your next objective. Rules are informational; availability and claims remain with the original activity. Unknown is not zero.");
    line(root,`${model.catalog.rewards.length} reward identities · ${model.catalog.sources.length} sources · coverage may be partial`);
    const guideId=serial;
    let replayState=null,replayPools=null,defenseOffers=[];
    const navigate=onNavigate ? async dest=>{
      if(!active||guideId!==serial)return;
      try{await onNavigate(dest);}catch(_){if(active&&guideId===serial)showStatus("Source screen is unavailable. Try again.",true);}
    }:null;
    function attachEquipmentOffer(node){
      const row=model.reward(node.dataset.rewardId);
      const offer=replayEquipmentOffer(replayState,replayPools,row,navigate);
      if(!offer)return;
      node.querySelector(".rg-no-rule")?.remove();
      node.append(offer);
      node.querySelector(".rg-summary > .rg-chip").textContent="Replay pool";
    }

    function attachDefenseOffer(node){
      const row=model.reward(node.dataset.rewardId);
      if(!row||node.querySelector(".rg-defense-content"))return;
      const offer=defenseOffers.find(o=>o.itemKey===row.key&&(row.kind==="equipment"?o.kind==="gear":row.kind===o.kind));
      if(!offer)return;
      node.querySelector(".rg-no-rule")?.remove();
      node.append(defenseContentOffer(offer,navigate));
      const summary=node.querySelector(".rg-summary-text");
      if(summary&&!summary.querySelector(".rg-defense-source-label")){
        summary.append(el("small","rg-sub rg-source-preview rg-defense-source-label","Source: Personal Squad Defense · stage "+offer.stage));
      }
      const mark=node.querySelector(".rg-summary > .rg-chip");
      if(mark?.textContent==="Route unverified")mark.textContent="First clear";
    }
    void Promise.resolve().then(()=>apiPost(DEFENSE_CONTENT_PATH,{})).then(raw=>{
      if(!active||serial!==guideId||!root.contains(tabs))return;
      defenseOffers=parseDefenseContentGuide(raw);
      if(!defenseOffers.length)return;
      for(const node of list.querySelectorAll("[data-reward-id]"))attachDefenseOffer(node);
      const group=el("details","rg-row");
      group.setAttribute("aria-label","Personal Squad Defense first-clear items");
      const summary=el("summary","rg-summary","Personal Squad Defense");
      summary.append(badge("First clears"));
      const detail=el("div","rg-detail");
      line(detail,"Upcoming item rewards from server-confirmed first clears. No training rewards or retrospective grants.");
      for(const offer of defenseOffers)detail.append(defenseContentOffer(offer,navigate));
      group.append(summary,detail);
      root.insertBefore(group,tabs);
    }).catch(()=>{});
    // This supplemental catalogue uses the same read-only server projection as the War Table.
    // An old backend or disabled feature must not interfere with the original guide.
    void Promise.resolve().then(()=>apiPost(LADDER_STATE,{})).then(raw=>{
      if(!active||serial!==guideId||!root.contains(tabs))return;
      const ladder=parseLadderResponse(raw);
      if(!ladder || (!ladder.enabled && !ladder.rewards.length))return;
      const group=el("details","rg-row");
      group.setAttribute("aria-label","Campaign Rewards");
      const head=el("summary","rg-summary","Campaign Rewards");
      head.append(badge(ladder.enabled ? "One-time" : "History"));
      group.append(head);
      const detail=el("div","rg-detail");
      line(detail,ladder.enabled ? "Verified first clears and Operation Caches. Claim eligible rewards at the War Table." : "New campaign claims are paused. Confirmed rewards remain yours.");
      for(const operationId of OPERATIONS){
        const rows=ladder.rewards.filter(row=>row.operationId===operationId);
        if(!rows.length)continue;
        line(detail,"Operation "+operationId.slice(2),"rg-condition");
        for(const row of rows){
          const offer=el("div","rg-offer");
          line(offer,visibleRewardLabel(row),"rg-condition");
          line(offer,rewardLine(row.receipt?.reward || row.reward,row.receipt?.slot),"rg-grant");
          if(!row.receipt && row.slots.length)line(offer,"Choose one: "+row.slots.map(slotLabel).join(" / "));
          line(offer,row.receipt ? "Confirmed" : row.status==="claimable" ? "Ready to claim" : "Preview · not earned");
          detail.append(offer);
        }
      }
      if(onNavigate)detail.append(button("Open War Table",async()=>{
        if(active && serial===guideId){
          try{await onNavigate("war-table");}catch(_){if(active)showStatus("Source screen is unavailable. Try again.",true);}
        }
      },"rg-link"));
      group.append(detail);
      root.insertBefore(group,tabs);
    }).catch(()=>{});
    void Promise.resolve().then(()=>apiPost(REPLAY_GUIDE,{})).then(raw=>{
      if(!active||serial!==guideId||!root.contains(tabs))return;
      const replay=parseReplay(raw);
      if(!replay)return;
      replayState=replay;
      replayPools=replayGearIndex(raw,replay);
      for(const node of list.querySelectorAll("[data-reward-id]"))attachEquipmentOffer(node);
      const group=el("details","rg-row");
      group.setAttribute("aria-label","Campaign Replay rewards");
      const summary=el("summary","rg-summary","Campaign Replay");
      summary.append(badge(replay.enabled?"Weekly":"Paused"));
      const detail=el("div","rg-detail");
      if(replay.enabled){
        const reward=replay.reward;
        line(detail,`Rewarded Replay · ${replay.remaining} wins left. Weekly reset ${utc(replay.resetAt)}. Unused allowances roll over up to 20.`,"rg-condition");
        line(detail,`Verified rewarded victory: ${replayRewardLine(reward)}. Next shard for your chosen slot in ${reward.shardEvery - replay.winsTotal % reward.shardEvery} rewarded win(s).`,"rg-grant");
        line(detail,`Supply: Rune Dust at every ${reward.runeDustEvery} rewarded wins in each operation. Training, Archive and Tactical Simulation never add campaign replay rewards.`);
        if(replay.weeklyGearDropped)line(detail,"Weekly equipment already awarded. The gear roll and guarantee progress resume after reset.","rg-progress-label");
        else if(!replay.remaining)line(detail,"No rewarded wins left this week. Training does not advance the equipment guarantee.","rg-progress-label");
        else line(detail,`Gear guarantee: ${replay.gearPity} / ${reward.pityAt} eligible rolls.`,"rg-progress-label");
        line(detail,`Up to one piece per week. ${(reward.equipmentChance*100).toLocaleString("en",{maximumFractionDigits:6})}% is the chance to get any equipment from an eligible slot pool before the guarantee, not the chance for an individual item. An eligible slot must have a valid pool. Exact items depend on the pool and account ownership.`);
        line(detail,"Signal Commander keeps its separate Loot & Honors. It can count towards the shard on a rewarded win, but never adds a Phase 2 gear roll or guarantee progress.");
        for(const op of replay.operations){
          const card=el("div","rg-offer");
          line(card,`Operation ${op.id.slice(2)} · ${op.unlocked?"Story clear confirmed":"Not unlocked"}`,"rg-condition");
          if(op.unlocked&&op.slots.length&&op.missions.length){
            line(card,"Target slots: "+op.slots.map(slotLabel).join(" / "));
            line(card,"Replay encounters: "+op.missions.map(id=>MISSIONS[id]).join(" · "));
            if(replayPools){
              for(const slot of op.slots){
                if(!replayPools.has(slot))continue;
                const items=replayPools.get(slot);
                if(items.length===0){line(card,`${slotLabel(slot)} · No confirmed eligible equipment pool.`);continue;}
                const slotBox=el("div","rg-replay-pool");
                line(slotBox,`${slotLabel(slot)} · Confirmed equipment pool`,"rg-progress-label");
                for(const key of items){
                  const row=model.reward("equipment:"+key);
                  if(row?.slot===slot){
                    slotBox.append(button(row.name,()=>{
                      state.view="rewards";state.category="items";state.owned="all";state.query=row.id;state.page=0;
                      search.value=state.query;filters.querySelectorAll("select")[0].value=state.category;
                      filters.querySelectorAll("select")[1].value=state.owned;draw();
                      const found=[...list.children].find(node=>node.dataset.rewardId===row.id);
                      if(found){found.open=true;found.querySelector("summary").focus({preventScroll:true});found.scrollIntoView({block:"nearest"});}
                    },"rg-link"));
                  }else line(slotBox,label(key));
                }
                card.append(slotBox);
              }
            }
            const gearMissions=op.missions.filter(id=>id!=="broken-signal-commander");
            if(gearMissions.length && replay.remaining && !replay.weeklyGearDropped && (!replayPools || op.slots.some(slot=>replayPools.get(slot)?.length)))
              line(card,"Can roll slot gear with an eligible rewarded win: "+gearMissions.map(id=>MISSIONS[id]).join(" · "));
          }
          detail.append(card);
        }
      }else{
        line(detail,"New rewarded replays are paused. Previously earned rewards and receipts are not removed.","rg-condition");
      }
      if(onNavigate)detail.append(button("Open War Table",async()=>{
        if(active&&serial===guideId){
          try{await onNavigate("war-table");}catch(_){if(active)showStatus("Source screen is unavailable. Try again.",true);}
        }
      },"rg-link"));
      group.append(summary,detail);
      root.insertBefore(group,tabs);
    }).catch(()=>{});
    const tabs=el("div","rg-tabs");
    const tabsByView={};
    for(const [view,name] of [["rewards","Find a reward"],["sources","Browse sources"]]){
      const b=button(name,()=>{state.view=view;state.page=0;draw();});tabsByView[view]=b;tabs.append(b);
    }
    root.append(tabs);
    const search=el("input","rg-search");search.type="search";search.placeholder="Search reward or source…";
    search.setAttribute("aria-label","Search reward or source");search.value=state.query;
    search.addEventListener("input",()=>{state.query=search.value;state.page=0;draw();});root.append(search);
    const filters=el("div","rg-filters");
    function select(name, key, options) {
      const wrap=el("label","",name), sel=el("select","rg-select");
      for(const [value,text] of options){const opt=el("option","",text);opt.value=value;sel.append(opt)}
      sel.value=state[key];sel.addEventListener("change",()=>{state[key]=sel.value;state.page=0;draw()});wrap.append(sel);filters.append(wrap);
    }
    select("Category","category",[["all","All rewards"],["items","Gear & items"],["cosmetics","Cosmetics & badges"],["resources","Resources & progress"]]);
    select("Ownership","owned",[["all","Any"],["owned","Owned"],["not-owned","Not owned"],["unknown","Unknown"]]);
    root.append(filters);
    const count=el("div","rg-note");count.setAttribute("aria-live","polite");root.append(count);
    const list=el("div","rg-list");root.append(list);
    const pager=el("div","rg-pager");root.append(pager);
    function draw(){
      Object.entries(tabsByView).forEach(([key,b])=>b.setAttribute("aria-pressed",String(key===state.view)));
      filters.hidden=state.view==="sources";filters.style.display=state.view==="sources"?"none":"flex";
      const rows=guideResults(model,state);const pages=Math.max(1,Math.ceil(rows.length/PAGE));state.page=Math.min(state.page,pages-1);
      count.textContent=`${rows.length} matching ${state.view==="sources"?"sources":"rewards"}`;
      list.replaceChildren();
      if(!rows.length)line(list,"No matches. Try a different search or filter.","rg-status");
      for(const row of rows.slice(state.page*PAGE,(state.page+1)*PAGE)) {
        const node=renderRow(model,row,state.view,navigate);
        if(node.dataset.rewardId){attachEquipmentOffer(node);attachDefenseOffer(node);}
        list.append(node);
      }
      pager.replaceChildren();
      if(pages>1){
        const prev=button("Previous",()=>{state.page--;draw()});prev.disabled=state.page===0;
        const next=button("Next",()=>{state.page++;draw()});next.disabled=state.page===pages-1;
        pager.append(prev,el("span","rg-note",`Page ${state.page+1} / ${pages}`),next);
      }
    }
    draw();
  }
  async function load(){
    const id=++serial;model=null;showStatus("Loading reward sources…");
    try {
      const raw=await apiPost(GUIDE_PATH,{});
      if(!active||serial!==id||!host.isConnected)return;
      model=parseGuideResponse(raw);
      if(!model)throw new Error("contract");
      state.page=0;showModel();
    }catch(e){
      if(!active||serial!==id||!host.isConnected)return;
      const message=e?.status===401?"Session unavailable. Reopen the game to reconnect.":
        "Reward Guide is temporarily unavailable. No reward or progress was changed.";
      showStatus(message,true);
    }
  }
  void load();
  return ()=>{active=false;serial++;model=null;host.replaceChildren()};
}
