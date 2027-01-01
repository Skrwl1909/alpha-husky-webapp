import { useEffect, useRef, useState, type SyntheticEvent } from "react";

import { takeRewardBeat } from "./rewardPresentation";
import { ArrowRight, Bone, Hammer, ShieldCheck, Zap, Gem, Award, Frame, Sparkles, LockKeyhole, Shield } from "lucide-react";
import type { OraclePrestigeAward } from "../host/foundationProgression";
import { getHost } from "../host/bridge";
import { ITEM_RARITIES, type LootParseResult, type EquipmentGrant, type PrestigeGrant, type CurrencyType, type CurrencyGrant } from "../data/lootHonors";
import { TACTICAL_BADGES, TACTICAL_FRAMES, tacticalHonor, type HonorDefinition } from "../data/tacticalHonors";

const currencyLabels: Record<CurrencyType,string> = { exp:"EXP", bones:"Bones", scrap:"Scrap", rune_dust:"Rune Dust" };
const currencyIcons = { exp:Zap, bones:Bone, scrap:Hammer, rune_dust:Gem };
// Existing production artwork, already used in Relay Frontier and Lucky Wheel.
// Explicit intrinsic dimensions and lazy decoding keep the spoils on demand.
const currencyArt:Record<CurrencyType,string> = {
  exp:"/assets/world_exploration/relay_fringe_01/exp_shard_pickup_256.png",
  bones:"/images/slots/recovery-v1/bones.webp",
  scrap:"/images/slots/recovery-v1/scrap.webp",
  rune_dust:"/images/slots/recovery-v1/rune_dust.webp",
};
function CurrencyArtwork({kind}:{kind:CurrencyType}) {
  const [failed,setFailed] = useState(false);
  const Icon = currencyIcons[kind];
  return <span className="t-spoils-currency-art" aria-hidden="true">
    {failed ? <Icon/> : <img src={currencyArt[kind]} alt="" width={64} height={64} decoding="async" loading="lazy" onError={()=>setFailed(true)}/>}
  </span>;
}
export function SpoilsHeading({title="OPERATION REWARDS",note="Rewards confirmed"}:{title?:string;note?:string}) {
  return <div className="t-loot-heading t-spoils-heading"><div className="t-spoils-sigil" aria-hidden="true"><ShieldCheck/></div><div><span>{note}</span><h2>{title}</h2></div><i aria-hidden="true"/></div>;
}
/** Adapts only amount data from already validated campaign/replay receipts. */
export function currencyRows(reward: {xp?: number; bones?: number; scrap?: number; runeDust?: number}): CurrencyGrant[] {
  return [
    {kind:"exp",amount:reward.xp ?? 0}, {kind:"bones",amount:reward.bones ?? 0},
    {kind:"scrap",amount:reward.scrap ?? 0}, {kind:"rune_dust",amount:reward.runeDust ?? 0},
  ];
}

export function RewardMaterials({rewards, field = false}: {rewards: readonly CurrencyGrant[]; field?: boolean}) {
  const paid = rewards.filter(row => Number.isSafeInteger(row.amount) && row.amount > 0 && Object.hasOwn(currencyArt,row.kind));
  if (!paid.length) return null;
  return <div className={field ? "t-fr-payout-grid t-reward-materials" : "t-loot-currencies t-reward-materials"} aria-label={field ? "Receipt-confirmed rewards" : "Confirmed currency rewards"}>
    {paid.map(({kind,amount}) => {
      return <div className={field ? "t-fr-reward-unit" : "t-loot-currency"} data-reward={kind} key={kind}><CurrencyArtwork kind={kind}/>
        <span className="t-loot-currency-copy"><strong>+{amount.toLocaleString()}</strong><small>{currencyLabels[kind]}</small></span>
      </div>;
    })}
  </div>;
}

const labels: Record<PrestigeGrant["type"],string> = { badge:"BADGE UNLOCKED", frame:"FRAME UNLOCKED", skin:"SKIN UNLOCKED", title:"TITLE UNLOCKED", aura:"AURA UNLOCKED" };

function Artwork({src, fallback}:{src?:string; fallback?:HonorDefinition}) {
  const [failures,setFailures] = useState(0);
  const original = src || fallback?.image;
  useEffect(()=>setFailures(0),[original]);
  // Keep the SVG V1 as a rendering fallback if a V2 image is not deployed yet.
  const path = failures === 1 && original?.startsWith("assets/tactical-honors/v2/512px/")
    ? original.replace("assets/tactical-honors/v2/512px/", "assets/tactical-honors/").replace(/\.webp$/, ".svg") : original;
  const show = path && (failures === 0 || (failures === 1 && path !== original));
  return show ? <img className="t-loot-art" src={path} alt="" loading="lazy" decoding="async"
    onError={(_event:SyntheticEvent<HTMLImageElement>)=>setFailures(n=>n+1)} /> :
    <Shield className="t-loot-fallback" aria-hidden="true" />;
}
function Stats({drop}:{drop:EquipmentGrant}) {
  const stats = drop.stats ? Object.entries(drop.stats) : [];
  if (!stats.length) return null;
  const compare = drop.equipped?.stats;
  return <dl className="t-loot-stats" aria-label="Confirmed item statistics">
    {stats.map(([key,value])=>{
      const known = compare && Object.prototype.hasOwnProperty.call(compare,key);
      const delta = known ? value - compare[key] : null;
      return <div key={key}><dt>{key.replace(/_/g," ").toUpperCase()}</dt><dd>{value >= 0 ? "+" : ""}{value}</dd>
        {delta != null ? <dd data-delta={delta>0?"up":delta<0?"down":"same"} aria-label={"Versus equipped " + (delta > 0 ? "+" : "") + delta}>{delta > 0 ? "+" : ""}{delta}</dd> : null}
      </div>;
    })}
    {drop.equipped && <p>Compared with {drop.equipped.name} · confirmed stats</p>}
  </dl>;
}
export function GearPrestigeCrest({rarity}: {rarity: string}) {
  return ["rare", "epic", "legendary", "mythic"].includes(rarity) ?
    <svg className="ah-gear-prestige-crest" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href={"/assets/item-rarity-crests.svg#" + rarity}/></svg> : null;
}
function EquipmentCard({drop,featured=false}:{drop:EquipmentGrant;featured?:boolean}) {
  const open = getHost().openInventory;
  return <article className="t-loot-equipment ah-gear-prestige" data-gear-rarity={drop.rarity} data-rarity={drop.rarity} data-featured={featured?"yes":undefined} aria-label={drop.rarity + " equipment drop: " + drop.name}>
    <div className="t-loot-equipment-art ah-gear-prestige-well"><Artwork src={drop.imageUrl || (/^[a-z0-9_]+$/.test(drop.itemId) ? `/assets/equip/${drop.itemId}.png` : undefined)} />
      <GearPrestigeCrest rarity={drop.rarity}/>{drop.quantity > 1 ? <span className="t-loot-quantity">×{drop.quantity}</span> : null}</div>
    <div className="t-loot-equipment-copy">
      <div className="t-loot-rarity">{drop.rarity.toUpperCase()} · {drop.slot.toUpperCase()}</div>
      <h3>{drop.name}</h3>
      <Stats drop={drop}/>
      <button className="t-btn" type="button" disabled={!open} onClick={() => open?.(drop.itemId)}>
        {open ? "INSPECT IN ARMORY" : "VIEW IN ARMORY WHEN AVAILABLE"} <ArrowRight aria-hidden="true" />
      </button>
    </div>
  </article>;
}
function PrestigeCard({grant,featured=false}:{grant:PrestigeGrant;featured?:boolean}) {
  const definition = tacticalHonor(grant.id);
  const {openBadges,openProfile,openFrames,openSkins} = getHost();
  const inBadgeWall = grant.type === "badge" || grant.type === "title" || grant.type === "aura";
  const openCollection = inBadgeWall && openBadges ? () => openBadges(grant.type === "badge" ? grant.id : undefined)
    : grant.type === "frame" && openFrames ? openFrames
    : grant.type === "skin" && openSkins ? openSkins
    : openProfile;
  const destination = inBadgeWall && openBadges ? (grant.type === "badge" ? "VIEW WARDROBE BADGE" : "OPEN WARDROBE")
    : grant.type === "frame" && openFrames ? "OPEN WARDROBE · FRAMES"
    : grant.type === "skin" && openSkins ? "OPEN WARDROBE" : "VIEW PROFILE";
  return <article className="t-loot-prestige" data-rarity={grant.rarity} data-featured={featured?"yes":undefined} data-unlock-type={grant.type} aria-label={labels[grant.type]+": "+grant.name}>
    {grant.type==="title"&&!definition?.image&&!grant.imageUrl
      ? <div className="t-spoils-title-plaque"><small>New title</small><strong>{grant.name}</strong></div>
      : <div className="t-loot-prestige-art"><Artwork src={definition?.image || grant.imageUrl} fallback={definition} /><GearPrestigeCrest rarity={grant.rarity}/></div>}
    <div className="t-loot-prestige-copy"><span className="t-loot-rarity">{labels[grant.type]}</span>
      {grant.type!=="title"||definition?.image||grant.imageUrl ? <h3>{grant.name}</h3> : null}<small>{grant.rarity.toUpperCase()} · Permanently recorded by the server</small>
      {openCollection ? <button type="button" className="t-btn" onClick={openCollection}>{destination} <ArrowRight aria-hidden="true"/></button> : null}
    </div>
  </article>;
}

/** Persistent award card, including after reconnect. No re-claim or auto-equip. */
export function OraclePrestigeReveal({award}:{award:OraclePrestigeAward}) {
  return <section className="t-loot-reveal t-spoils-reveal" data-reveal="legendary" aria-label="Server-confirmed campaign prestige">
    <SpoilsHeading title="CAMPAIGN HONOR" note="Dead Relay · verified prestige"/>
    <div className="t-loot-unlocks"><PrestigeCard featured grant={{grantId:award.grantId,type:"frame",id:"oracle_signal",
      name:"Oracle Signal",rarity:"legendary",imageUrl:"https://res.cloudinary.com/dnjwvxinh/image/upload/v1775812669/frames/oracle_signal.webp"}}/></div>
    <p className="t-loot-replayed">COSMETIC ONLY · Equip in Wardrobe · Frames. Awarded once per account.</p>
  </section>;
}

/** Only call this with a matching server-result record, not a local win or a test fixture. */
export function TacticalLootReveal({result}:{result:LootParseResult}) {
  const key = result.state === "confirmed" ? result.receipt.receiptId : null;
  const [celebratingKey,setCelebratingKey] = useState<string | null>(null);
  const celebrating = key !== null && celebratingKey === key;
  useEffect(() => {
    if (!key || !takeRewardBeat(key)) return;
    setCelebratingKey(key);
    const timeout = window.setTimeout(() => setCelebratingKey(null), 780);
    return () => window.clearTimeout(timeout);
  },[key]);
  if (result.state === "replayed") return <p className="t-loot-replayed" role="status">RECEIPT PREVIOUSLY RECORDED · No new rewards granted.</p>;
  if (result.state === "invalid") return <p className="t-loot-replayed" role="status">Reward receipt unavailable. No new reward is confirmed here.</p>;
  if (result.state !== "confirmed") return null;
  const {currencies,equipment,unlocks,receiptId} = result.receipt;
  const paid = currencies.filter(r=>r.amount>0);
  if (!paid.length && !equipment.length && !unlocks.length)
    return <p className="t-loot-replayed" role="status">NO NEW REWARDS RECORDED FOR THIS VICTORY.</p>;
  const awarded = [...equipment,...unlocks];
  const peak = [...ITEM_RARITIES].reverse().find(tier => awarded.some(item => item.rarity === tier)) || "standard";
  const featured = awarded.find(item=>item.rarity===peak && ITEM_RARITIES.indexOf(item.rarity)>=2)?.grantId;
  return <section className="t-loot-reveal t-spoils-reveal" aria-label="Server-confirmed Tactical Loot and Honors" data-reveal={peak} data-celebrating={celebrating ? "yes" : undefined}>
    <SpoilsHeading title={awarded.length ? "LOOT & HONORS" : "OPERATION REWARDS"}/>
    {celebrating && awarded.length ? <button type="button" className="t-loot-skip t-spoils-skip" onClick={() => setCelebratingKey(null)} aria-label="Skip reward animation">SKIP</button> : null}
    {equipment.length ? <div className="t-loot-items">{equipment.map(drop=><EquipmentCard key={drop.grantId} drop={drop} featured={drop.grantId===featured}/>)}</div> : null}
    {unlocks.length ? <div className="t-loot-unlocks">{unlocks.map(grant=><PrestigeCard key={grant.grantId} grant={grant} featured={grant.grantId===featured}/>)}</div> : null}
    <RewardMaterials rewards={paid}/>
    <details className="t-loot-receipt"><summary>RECEIPT DETAILS</summary><code>SAVED RECEIPT · {receiptId}</code></details>
  </section>;
}

const permanentHonors = {
  "relay_sentinel": {name:"Relay Sentinel", image:"https://res.cloudinary.com/dnjwvxinh/image/upload/v1793442397/badges/relay_sentinel_badge_256.webp"},
  "field-tested": {name:"Field Tested", image:"/assets/badges/field-tested.svg"},
} as const;
type PermanentHonorKey = keyof typeof permanentHonors;

export function permanentHonorOwnership(raw: unknown, key: PermanentHonorKey): boolean | null {
  const payload = raw as {ok?:unknown;badges?:unknown[]} | null;
  if (payload?.ok !== true || !Array.isArray(payload.badges)) return null;
  const match = payload.badges.filter((row): row is {key:string;owned:unknown} =>
    !!row && typeof row === "object" && typeof (row as {key?:unknown}).key === "string" && (row as {key:string}).key.toLowerCase() === key);
  return match.length === 1 && typeof match[0].owned === "boolean" ? match[0].owned : null;
}

/** An explicit check uses the existing Badge Wall synchronization; never fabricates a loot grant. */
export function PermanentHonorReveal({honorKey}:{honorKey:PermanentHonorKey}) {
  const honor = permanentHonors[honorKey];
  const read = getHost().readHonorBadges;
  const open = getHost().openBadges;
  const generation = useRef(0);
  const eligible = useRef(true);
  const busy = useRef(false);
  const [status,setStatus] = useState<"ready"|"checking"|"owned"|"unconfirmed"|"session">("ready");
  useEffect(()=>{
    const invalidate=()=>{ eligible.current=false; generation.current++; setStatus("session"); };
    window.addEventListener("ah:session-state-changed",invalidate);
    window.addEventListener("storage",invalidate);
    return ()=>{ generation.current++; window.removeEventListener("ah:session-state-changed",invalidate); window.removeEventListener("storage",invalidate); };
  },[]);
  async function verify() {
    if (!read || busy.current || !eligible.current) return;
    busy.current=true;
    const seq=++generation.current;
    setStatus("checking");
    try {
      const raw=await read();
      if (generation.current===seq) setStatus(permanentHonorOwnership(raw,honorKey)===true?"owned":"unconfirmed");
    } catch {
      if (generation.current===seq) setStatus("unconfirmed");
    } finally { busy.current=false; }
  }
  return <section className="t-loot-reveal" aria-label="Permanent tactical honor">
    <article className="t-loot-prestige">
      <div className="t-loot-prestige-art"><Artwork src={honor.image}/></div>
      <div className="t-loot-prestige-copy"><span className="t-loot-rarity">PERMANENT BADGE</span><h3>{honor.name}</h3>
        <small role="status">{status==="owned"?"Owned · confirmed by the server. Weekly resets do not affect this badge.":status==="checking"?"Checking your Wardrobe…":status==="unconfirmed"?"Badge ownership not confirmed. You can try again.":status==="session"?"Session changed. Reopen your result to check this badge.":"Milestone recorded. Sync your Wardrobe to confirm ownership."}</small>
        {status==="owned" && open ? <button type="button" className="t-btn" onClick={()=>open(honorKey)}>VIEW WARDROBE BADGE</button> :
          status!=="owned" && status!=="session" && read ? <button type="button" className="t-btn" disabled={status==="checking"} onClick={()=>void verify()}>SYNC BADGE WALL</button> : null}
      </div>
    </article>
  </section>;
}

type BadgeState = {key:string; owned:boolean; progress?:{current?:number;target?:number;label?:string}};
type FrameState = {key:string; owned:boolean; equipped:boolean};
/** Confirm ownership only from the authenticated profile frames response.
 * Omitted, contradictory, duplicate, or invalid rows never unlock a frame. */
export function parseHonorFrames(raw: unknown): FrameState[] {
  if (!raw || typeof raw !== "object") return [];
  const value = raw as {ok?:unknown; frames?:unknown; owned?:unknown; active?:unknown};
  if (value.ok !== true || !Array.isArray(value.frames) || !Array.isArray(value.owned)) return [];
  const rows = value.frames as unknown[];
  const owned = new Set(value.owned.filter((key):key is string => typeof key === "string"));
  return TACTICAL_FRAMES.flatMap(honor => {
    const matches = rows.filter((row):row is Record<string,unknown> =>
      !!row && typeof row === "object" && (row as Record<string,unknown>).key === honor.id);
    if (matches.length !== 1) return [];
    const row = matches[0];
    if (typeof row.owned !== "boolean" || row.effective !== row.owned ||
        owned.has(honor.id) !== row.owned || typeof row.equipped !== "boolean" ||
        row.equipped !== (value.active === honor.id) || (row.equipped && !row.owned)) return [];
    return [{key:honor.id, owned:row.owned, equipped:row.equipped}];
  });
}
function HonorTile({honor,state}:{honor:HonorDefinition;state?:BadgeState & {equipped?:boolean}}) {
  const owned = state?.owned === true;
  const unavailable = honor.category === "frame" && !state;
  const status = state?.equipped ? "EQUIPPED" : owned ? "UNLOCKED" : unavailable ? "NOT VERIFIED" : "LOCKED";
  const progress = state?.progress && Number.isSafeInteger(state.progress.current) &&
    Number.isSafeInteger(state.progress.target) && (state.progress.target ?? 0)>0
    ? Math.max(0,Math.min(state.progress.current!,state.progress.target!)) : null;
  return <article className="t-honors-tile" data-rarity={honor.tier} data-owned={owned?"yes":"no"}
    aria-label={honor.name + (", " + status.toLowerCase()) + ". " + honor.requirement}>
    <div className="t-honors-image"><Artwork src={honor.image}/>{!owned ? <LockKeyhole aria-hidden="true" className="t-honors-lock"/> : null}</div>
    <div className="t-honors-copy"><span>{status} · {honor.tier.toUpperCase()}</span>
      <h3>{honor.name}</h3><p>{honor.description}</p><small>{honor.requirement}</small>
      {progress !== null ? <progress value={progress} max={state!.progress!.target} aria-label={honor.name+" confirmed progress"}/> : null}
      {progress !== null ? <small>Progress {progress}/{state!.progress!.target}</small> : null}
    </div>
  </article>;
}

/** Collection metadata is display-only. The badge and frame APIs remain ownership authorities. */
export function TacticalHonorsCollection() {
  const [expanded,setExpanded] = useState(false);
  const [badges,setBadges] = useState<BadgeState[]>([]);
  const [loading,setLoading] = useState(false);
  const [frames,setFrames] = useState<FrameState[]>([]);
  const [loadingFrames,setLoadingFrames] = useState(false);
  useEffect(()=>{
    if (!expanded) return;
    let live = true;
    setFrames([]);
    const read = getHost().readHonorFrames;
    if (!read) return;
    setLoadingFrames(true);
    Promise.resolve().then(()=>read())
      .then(raw=>{if(live)setFrames(parseHonorFrames(raw))})
      .catch(()=>{if(live)setFrames([])})
      .finally(()=>{if(live)setLoadingFrames(false)});
    return ()=>{live=false;setLoadingFrames(false)};
  },[expanded]);
  useEffect(()=>{
    if (!expanded || !getHost().readHonorBadges) return;
    let live=true;setLoading(true);
    getHost().readHonorBadges!().then(raw=>{
      if (!live) return;
      const list = raw && typeof raw === "object" && Array.isArray((raw as {badges?:unknown}).badges)
        ? (raw as {badges:unknown[]}).badges : [];
      const normalized = list.filter((v):v is BadgeState=>!!v && typeof v==="object" &&
        typeof (v as BadgeState).key==="string" && (v as BadgeState).owned===true || !!v && typeof v==="object" &&
        typeof (v as BadgeState).key==="string" && (v as BadgeState).owned===false);
      setBadges(normalized);
    }).catch(()=>{if(live) setBadges([])}).finally(()=>{if(live)setLoading(false)});
    return ()=>{live=false};
  },[expanded]);
  const lookup = new Map(badges.map(b=>[b.key.toLowerCase(),b]));
  const frameLookup = new Map(frames.map(f=>[f.key,f]));
  const openFrames = getHost().openFrames;
  const openBadges = getHost().openBadges;
  return <details className="t-honors-collection" onToggle={event=>setExpanded(event.currentTarget.open)} aria-label="Tactical Honors collection">
    <summary><Award aria-hidden="true"/> TACTICAL HONORS <span>8 BADGES · 2 FRAMES</span></summary>
    <p className="t-honors-intro">The Fracture · Forged through battle. Permanent cosmetics and honors; ownership is confirmed by the game server.</p>
    {loading ? <p role="status">Checking confirmed badge ownership…</p> : null}
    <div className="t-honors-grid">{TACTICAL_BADGES.map(h=><HonorTile key={h.id} honor={h} state={lookup.get(h.id.toLowerCase())}/>)}</div>
    <h3 className="t-honors-frames-heading"><Frame aria-hidden="true"/> PROFILE FRAMES</h3>
    <div className="t-honors-grid">{TACTICAL_FRAMES.map(h=><HonorTile key={h.id} honor={h} state={frameLookup.get(h.id)}/>)}</div>
    {loadingFrames ? <p role="status">Checking confirmed frame ownership…</p> : frames.length < TACTICAL_FRAMES.length ? <p role="status">Some frame ownership is unavailable. Reopen the collection to check again.</p> : null}
    <p className="t-honors-intro">Cosmetic only. Equip unlocked frames in your profile; no combat power is added.</p>
    {openFrames ? <button className="t-btn" type="button" onClick={openFrames}>OPEN WARDROBE · FRAMES <ArrowRight aria-hidden="true"/></button> : null}
    {openBadges ? <button className="t-btn" type="button" onClick={()=>openBadges()}>OPEN BADGE WALL <ArrowRight aria-hidden="true"/></button> : null}
  </details>;
}
