import type { Cell, CombatUnit, SkillDef, TargetType } from "./types";
import { chebyshev, inBounds } from "./movement";

export function inSkillRange(caster: Cell, target: Cell, skill: SkillDef): boolean {
  const d = chebyshev(caster, target);
  if(d < skill.minRange || d > skill.maxRange) return false;
  if(!skill.rtThrustReach || d<=3) return true;
  const side=Math.min(Math.abs(caster.c-target.c),Math.abs(caster.r-target.r));
  return d+side<=skill.maxRange;
}

export function living(units: CombatUnit[], team?: CombatUnit["team"]): CombatUnit[] {
  return units.filter((u) => !u.defeated && (team ? u.team === team : true));
}

export function unitsInRadius(units: CombatUnit[], center: Cell, radius: number, team?: CombatUnit["team"]): CombatUnit[] {
  return living(units, team).filter((u) => chebyshev(u, center) <= radius);
}

/** Direction is quantized to the nearest of eight grid rays. A 90-degree
 * forward cone includes the boundary but never the caster or rear tiles.
 * Do not clip to GRID_COLS/ROWS here: the real-time board has its own size. */
function coneCells(caster: Cell, aim: Cell, length: number): Cell[] {
  if (!Number.isInteger(length) || length < 1) return [];
  const dx=aim.c-caster.c, dy=aim.r-caster.r;
  if (dx===0 && dy===0) return [];
  const directions=[{c:1,r:0},{c:1,r:1},{c:0,r:1},{c:-1,r:1},{c:-1,r:0},{c:-1,r:-1},{c:0,r:-1},{c:1,r:-1}];
  const norm=(d:Cell)=>(dx*d.c+dy*d.r)/(Math.abs(d.c)+Math.abs(d.r)===2?Math.SQRT2:1);
  const direction=directions.reduce((best,d)=>norm(d)>norm(best)?d:best);
  const cells:Cell[]=[];
  for(let r=-length;r<=length;r++) for(let c=-length;c<=length;c++){
    const forward=c*direction.c+r*direction.r, side=c*direction.r-r*direction.c;
    if(forward>0 && Math.abs(side)<=forward) cells.push({c:caster.c+c,r:caster.r+r});
  }
  return cells;
}

/** A strict cardinal/diagonal ray. A nonaligned target is not legal, so
 * preview and execution cannot choose different rays. Existing tactical boards
 * have no line-of-sight terrain obstacles; units on the line are pierced. */
function lineCells(caster:Cell,aim:Cell,length:number):Cell[]{
 const dx=aim.c-caster.c,dy=aim.r-caster.r;
 if(!Number.isInteger(length)||length<1||!dx&&!dy||dx&&dy&&Math.abs(dx)!==Math.abs(dy))return [];
 return Array.from({length},(_,i)=>({c:caster.c+Math.sign(dx)*(i+1),r:caster.r+Math.sign(dy)*(i+1)}));
}
function radiusCells(center:Cell,radius:number):Cell[]{
  if (!Number.isInteger(radius) || radius < 0) return [];
  const cells:Cell[]=[];
  for(let r=-radius;r<=radius;r++)for(let c=-radius;c<=radius;c++)cells.push({c:center.c+c,r:center.r+r});
  return cells;
}

function sameCell(a:Cell,b:Cell):boolean{return a.c===b.c&&a.r===b.r;}

/** All chain recipients are determined against the living pre-cast state.
 * Each hop excludes already hit IDs, prefers nearest by grid distance and
 * breaks ties by ID (not array/input order). Same cell enemies remain legal. */
function chainTargets(units:CombatUnit[],caster:CombatUnit,skill:SkillDef,anchor:CombatUnit):CombatUnit[]{
  const geometry=skill.geometry;
  if(geometry?.shape!=="chain"||!Number.isInteger(geometry.maxTargets)||geometry.maxTargets<1||
     !Number.isInteger(geometry.hopRange)||geometry.hopRange<0||geometry.scales.length<geometry.maxTargets||
     geometry.scales.slice(0,geometry.maxTargets).some(s=>!Number.isFinite(s)||s<=0||s>1))return [];
  const allyChain=geometry.team==="ally";
  if(anchor.defeated||(anchor.team===caster.team)!==allyChain||!inSkillRange(caster,anchor,skill)||
     geometry.woundedOnly&&anchor.hp>=anchor.maxHp)return [];
  const foes=living(units,allyChain?caster.team:caster.team==="ally"?"enemy":"ally")
    .filter(u=>!geometry.woundedOnly||u.hp<u.maxHp);
  const hits=[anchor],seen=new Set([anchor.id]);
  while(hits.length<geometry.maxTargets){
    const previous=hits[hits.length-1];
    const next=foes.filter(u=>!seen.has(u.id)&&chebyshev(previous,u)<=geometry.hopRange)
      .sort((a,b)=>(allyChain&&geometry.woundedOnly?(b.maxHp-b.hp)-(a.maxHp-a.hp):0)||
        chebyshev(previous,a)-chebyshev(previous,b)||(a.id<b.id?-1:a.id>b.id?1:0))[0];
    if(!next)break;
    hits.push(next);seen.add(next.id);
  }
  return hits;
}

/** Shared illustrative footprint. For a chain only the anchor is knowable
 * without a board; pass caster with team/id, units, and exact target ID to
 * obtain the real occupied hop cells. Chain order matches hit resolution.
 * Non-chain footprints intentionally include out-of-board cells; caller clips. */
export function skillGeometryCells(caster: Cell, skill: SkillDef, aim: Cell, units?: CombatUnit[], targetId?: string): Cell[] {
  if(skillNeedsTargetPick(skill)){
    if(!inSkillRange(caster,aim,skill))return [];
  }
  const g=skill.geometry;
  if(g?.shape==="cone")return coneCells(caster,aim,g.length);
  if(g?.shape==="line")return lineCells(caster,aim,g.length);
  if(g?.shape==="radius")return radiusCells(aim,skill.radius);
  if(g?.shape==="chain"){
    if(units && "team" in caster && "id" in caster){
      const anchor=targetId?units.find(u=>u.id===targetId):units.filter(u=>!u.defeated&&(u.team===(caster as CombatUnit).team)===(g.team==="ally")&&(!g.woundedOnly||u.hp<u.maxHp)&&sameCell(aim,u))
        .sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)[0];
      return anchor&&sameCell(aim,anchor)?chainTargets(units,caster as CombatUnit,skill,anchor).map(({c,r})=>({c,r})):[];
    }
    return [{c:aim.c,r:aim.r}];
  }
  switch(skill.targetType){
    case "SELF":return [{c:caster.c,r:caster.r}];
    case "ALLY_AOE":case "ENEMY_AOE":return radiusCells(caster,skill.radius);
    case "AREA_RADIUS":return radiusCells(aim,skill.radius);
    default:return [{c:aim.c,r:aim.r}];
  }
}

function geometryTargets(units:CombatUnit[],caster:CombatUnit,skill:SkillDef,targetId?:string|null):CombatUnit[]{
  const g=skill.geometry;
  const anchor=units.find(u=>u.id===targetId);
  if(!g||!anchor||anchor.defeated||!inSkillRange(caster,anchor,skill))return [];
  if(skill.targetType!=="ALLY_SINGLE"&&skill.targetType!=="ENEMY_SINGLE")return [];
  if((skill.targetType==="ALLY_SINGLE")!==(anchor.team===caster.team))return [];
  if(g.shape==="chain")return (skill.targetType==="ALLY_SINGLE")===(g.team==="ally")?chainTargets(units,caster,skill,anchor):[];
  const targetTeam=g.shape==="radius"&&g.team==="ally"?caster.team:caster.team==="ally"?"enemy":"ally";
  if(anchor.team!==targetTeam)return [];
  const cells=skillGeometryCells(caster,skill,anchor);
  if(!cells.some(c=>sameCell(c,anchor)))return [];
  const affected=living(units,targetTeam).filter(u=>cells.some(c=>sameCell(c,u)));
  if(g.shape==="line")return affected.sort((a,b)=>chebyshev(caster,a)-chebyshev(caster,b)||(a.id<b.id?-1:a.id>b.id?1:0));
  return affected;
}

function guardianTargetAllowed(caster:CombatUnit,target:CombatUnit,skill:SkillDef):boolean{
 if(!skill.effects.some(e=>e.status==="PACK_GUARDIAN"))return true;
 return target.id!==caster.id&&!target.statuses.some(st=>st.duration>0&&(st.type==="PACK_GUARDIAN"||st.type==="GUARD"&&(st.guardReduction??.5)>=.5));
}

export function resolveSkillTargets(
  units: CombatUnit[],
  caster: CombatUnit,
  skill: SkillDef,
  targetId?: string | null,
  cell?: Cell | null,
): CombatUnit[] {
  if(skill.geometry)return geometryTargets(units,caster,skill,targetId);
  switch (skill.targetType) {
    case "SELF":
      return caster.defeated ? [] : [caster];
    case "ALLY_SINGLE": {
      const t = units.find((u) => u.id === targetId);
      if (!t || t.defeated || t.team !== caster.team || !guardianTargetAllowed(caster,t,skill)) return [];
      if (!inSkillRange(caster, t, skill)) return [];
      return [t];
    }
    case "ENEMY_SINGLE": {
      const t = units.find((u) => u.id === targetId);
      if (!t || t.defeated || t.team === caster.team) return [];
      if (!inSkillRange(caster, t, skill)) return [];
      return [t];
    }
    case "ALLY_AOE":
      return unitsInRadius(units, { c: caster.c, r: caster.r }, skill.radius, caster.team);
    case "ENEMY_AOE":
      return unitsInRadius(
        units,
        { c: caster.c, r: caster.r },
        skill.radius,
        caster.team === "ally" ? "enemy" : "ally",
      );
    case "AREA_RADIUS": {
      let center: Cell | null = null;
      if (cell && inBounds(cell.c, cell.r)) center = cell;
      else if (targetId) {
        const t = units.find((u) => u.id === targetId);
        if (t) center = { c: t.c, r: t.r };
      }
      if (!center) return [];
      if (!inSkillRange(caster, center, skill)) return [];
      const foe = caster.team === "ally" ? "enemy" : "ally";
      return unitsInRadius(units, center, skill.radius, foe);
    }
    default:
      return [];
  }
}

export function validTargetIds(units: CombatUnit[], caster: CombatUnit, skill: SkillDef): string[] {
  if(skill.geometry)return units.filter(u=>geometryTargets(units,caster,skill,u.id).length>0).map(u=>u.id);
  switch (skill.targetType) {
    case "SELF":
    case "ALLY_AOE":
    case "ENEMY_AOE":
      return [caster.id];
    case "ALLY_SINGLE":
      return living(units, caster.team)
        .filter((u) => guardianTargetAllowed(caster,u,skill)&&inSkillRange(caster, u, skill))
        .map((u) => u.id);
    case "ENEMY_SINGLE":
      return living(units, caster.team === "ally" ? "enemy" : "ally")
        .filter((u) => inSkillRange(caster, u, skill))
        .map((u) => u.id);
    case "AREA_RADIUS":
      return living(units, caster.team === "ally" ? "enemy" : "ally")
        .filter((u) => inSkillRange(caster, u, skill))
        .map((u) => u.id);
    default:
      return [];
  }
}

export function skillNeedsTargetPick(skill: SkillDef): boolean {
  return (
    skill.targetType === "ALLY_SINGLE" ||
    skill.targetType === "ENEMY_SINGLE" ||
    skill.targetType === "AREA_RADIUS"
  );
}

export function isLegalTargetType(type: TargetType): boolean {
  return (
    type === "SELF" ||
    type === "ALLY_SINGLE" ||
    type === "ENEMY_SINGLE" ||
    type === "ALLY_AOE" ||
    type === "ENEMY_AOE" ||
    type === "AREA_RADIUS"
  );
}
