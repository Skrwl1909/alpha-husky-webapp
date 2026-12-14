import type {ArenaMatch} from "../../host/tacticalArena";
import type {ConfirmedTraversal} from "./motion";
import type {CombatUnit} from "../../combat/types";
import type {PlayerIdentity} from "../../host/identity";

export const arenaDefaultAppearance={equippedBattleSkinKey:"default",source:"fallback"} as const;
const canonicalKeys=new Set(["default","lunarhowl","frostborn","bloodmoon_whisper"]);
const baseAlpha="/images/tactical_ops/alpha.png";
/** Live, local appearance only. No DTO or roster stat is ever modified; no
 * current account can paint an opponent/defense replay or replace frozen art. */
export function arenaOwnSkinKey(identity:Pick<PlayerIdentity,"equippedBattleSkinKey">, live:boolean){
  const key=identity.equippedBattleSkinKey??"";
  return live&&canonicalKeys.has(key)?key:null;
}
export function isArenaLocalAppearanceSlot(unit:CombatUnit){
  return unit.team==="ally"&&unit.role==="alpha"&&unit.id==="0:0"&&unit.defId==="alpha"&&unit.sprite===baseAlpha;
}

/** The public Arena tape exposes confirmed moves but not waypoints. Animate
 * just a single exactly known edge, preserving the engine's cell/tap anchors.
 * Never guess routes through the relay, hidden terrain or intervening units. */
export function confirmedArenaEdges(before:ArenaMatch,after:ArenaMatch):Record<string,ConfirmedTraversal>{
  if(before.id!==after.id||after.revision!==before.revision+1||before.result||after.result||
    before.cols!==after.cols||before.rows!==after.rows||after.log.length<=before.log.length)return {};
  const rows=after.log.slice(before.log.length),out:Record<string,ConfirmedTraversal>={};
  for(const old of before.battle.units){
    const next=after.battle.units.find(u=>u.id===old.id);
    const moves=rows.filter(r=>r.command==="move"&&r.actorId===old.id&&r.team===old.team);
    if(!next||old.defeated||next.defeated||next.team!==old.team||moves.length!==1||
      Math.abs(next.c-old.c)+Math.abs(next.r-old.r)!==1||
      before.battle.units.some(u=>u.id!==old.id&&!u.defeated&&u.c===next.c&&u.r===next.r))continue;
    const from={c:old.c,r:old.r},to={c:next.c,r:next.r};
    out[old.id]={runId:after.id,revision:after.revision,frameIndex:rows.indexOf(moves[0]),unitId:old.id,
      columns:after.cols,rows:after.rows,durationMs:140,from,to,path:[from,to]};
  }
  return out;
}


// A live response only: never infer a defeat from HP, replays or a score change.
export function confirmedArenaOwnKnockout(before:ArenaMatch,after:ArenaMatch){
  if(before.id!==after.id||before.result||after.revision!==before.revision+1||
    before.log.length>=after.log.length) return null;
  const was=before.battle.units.find(isArenaLocalAppearanceSlot);
  const victim=after.battle.units.find(isArenaLocalAppearanceSlot);
  if(!was||was.defeated||was.hp<=0||!victim||!victim.defeated||victim.hp!==0)return null;
  const final=after.log.slice(before.log.length).find(row=>row.events.some(event=>event.type==="defeat"&&event.unitId===victim.id));
  if(!final)return null;
  const source=after.battle.units.find(u=>u.id===final.actorId);
  const movedAfter=source&&after.log.slice(after.log.lastIndexOf(final)+1)
    .some(row=>row.actorId===source.id&&row.command==="move");
  if(!source||movedAfter)return null;
  const dx=source.c-victim.c,dy=source.r-victim.r;
  if(!dx&&!dy)return null;
  return {facing:Math.abs(dx)>=Math.abs(dy)?(dx>0?"right":"left"):(dy>0?"front":"back")} as const;
}
