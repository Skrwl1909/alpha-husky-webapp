// Read-only Faction Legacy projection; no client-authored history.
const ids=['signal_recovery','defense_line','recon_outpost','supply_approach'];
const factions=['inner_howl','rogue_byte','echo_wardens','pack_burners'];
const outcomes=['captured','maintained','draw','expired_no_activity','expired_no_threshold'];
const validTime=x=>Number.isSafeInteger(x)&&x>0&&x<=8.64e12;
const nullableFaction=x=>x===null||factions.includes(x);
const validTick=x=>Number.isSafeInteger(x)&&x>=0&&validTime((x+1)*172800);
export function parseLegacy(raw){
 if(raw?.schema!=='faction-legacy.v1'||raw.available!==true||!validTick(raw.firstWindow)||!validTick(raw.sealedThrough)||raw.sealedThrough<raw.firstWindow-1||!Array.isArray(raw.chronicle)||raw.chronicle.length>8)return null;
 const f=raw.myFootprint;
 const footprint=f?.schema==='shattered-personal.v1'&&/^shattered-personal\.v1\/[a-f0-9]{64}$/.test(f.id??'')&&ids.includes(f.sector)&&validTime(f.settledAt)&&nullableFaction(f.recordedFaction)&&f.personalObjectiveComplete===true&&typeof f.factionContributionRecorded==='boolean'&&
  (f.factionContributionRecorded?f.recordedFaction!==null&&validTick(f.contributionWindow)&&Math.floor(f.settledAt/172800)===f.contributionWindow:f.contributionWindow===null)?
  {id:f.sector,recordedAt:f.settledAt,recordedFaction:f.recordedFaction,recordedVote:f.factionContributionRecorded,contributionWindow:f.contributionWindow}:null;
 const seen=new Set();
 const chronicle=raw.chronicle.filter(r=>{
  if(!validTick(r?.window)||r.window<raw.firstWindow||r.window>raw.sealedThrough||!ids.includes(r.sector)||r.schema!=='faction-legacy.v1'||r.id!==`faction-legacy.v1/${r.window}/${r.sector}`||r.resolvedAt!==(r.window+1)*172800||r.rule!=='shattered-front.v1/threshold2-cap2-grace1'||!outcomes.includes(r.outcome)||!nullableFaction(r.owner)||!nullableFaction(r.previousOwner)||!nullableFaction(r.displacedFaction)||seen.has(r.id))return false;
  if(['captured','maintained'].includes(r.outcome)&&r.owner===null)return false;
  if(r.outcome==='captured'&&(r.owner===r.previousOwner||r.displacedFaction!==r.previousOwner))return false;
  if(r.outcome==='maintained'&&(r.owner!==r.previousOwner||r.displacedFaction!==null))return false;
  if(!['captured','maintained'].includes(r.outcome)&&r.displacedFaction!==null)return false;
  if(r.outcome.startsWith('expired_')&&r.previousOwner===null)return false;
  if(['draw','expired_no_activity','expired_no_threshold'].includes(r.outcome)&&r.owner!==null)return false;
  seen.add(r.id);return true;
 }).map(r=>({id:r.id,sector:r.sector,resolvedAt:r.resolvedAt,owner:r.owner,previousOwner:r.previousOwner,outcome:r.outcome}));
 return {firstWindow:raw.firstWindow,sealedThrough:raw.sealedThrough,pending:raw.pending===true,footprint,chronicle};
}
