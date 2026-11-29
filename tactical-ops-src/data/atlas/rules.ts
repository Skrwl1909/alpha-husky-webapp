import catalog from './catalog.json';
import type { HeroGrowth } from '../playerGrowth';
import type { SkillDef, SkillEffectSpec } from '../../combat/types';
export const ATLAS_CATALOG = catalog;
export type AtlasNode = typeof catalog.nodes[number];
export function validateAtlasHero(hero: HeroGrowth, version: number): void {
  if (hero.atlasNodes === undefined) return;
  const owned = hero.atlasNodes;
  if (version !== 3 || !Array.isArray(owned) || new Set(owned).size !== owned.length) throw Error('invalid_atlas_nodes');
  for (const key of owned) {
    const n = catalog.nodes.find(n => n.id === key);
    if (!n || n.heroId !== hero.heroId || n.discipline !== hero.discipline ||
      n.requires.some(p => !owned.includes(p)) || n.rankRequirements.some(p => (hero.ranks[p.skillId] ?? 0) < p.rank)) throw Error('invalid_atlas_nodes');
  }
}
export function atlasCost(hero: HeroGrowth): number {
  return (hero.atlasNodes ?? []).reduce((sum, id) => sum + (catalog.nodes.find(n => n.id === id)?.cost ?? 0), 0);
}
/** Runs only for V3 accepted snapshots. Older worker files retain their old implementation. */
export function resolveAtlasSkill(base: SkillDef, hero: HeroGrowth, canonicalId: string): SkillDef {
  if (hero.rulesVersion !== 3 || !hero.atlasNodes?.length) return base;
  const s = { ...base, effects: base.effects.map(e => ({ ...e })) };
  for (const n of catalog.nodes) {
    if (!hero.atlasNodes.includes(n.id) || n.skillId !== canonicalId) continue;
    const e = n.effect as Record<string, any>;
    s.maxRange = Math.max(s.minRange, 1, s.maxRange + (e.rangeDelta ?? 0));
    if (s.targetType === 'SELF' || s.targetType === 'ALLY_AOE' || s.targetType === 'ENEMY_AOE') s.maxRange = base.maxRange;
    s.radius += e.radiusDelta ?? 0;
    s.cooldownMax += e.cooldownDelta ?? 0;
    s.effects = s.effects.map(spec => {
      const next = {...spec};
      if (spec.kind === 'damage' && e.damageAdd) {
        // Conditional extra damage is a separate effect; armor/guard apply normally.
        if (!e.condition && !e.requiresStatus) next.multiplier = (spec.multiplier ?? 1) + e.damageAdd;
      }
      if (spec.kind === 'heal' && e.healAdd) next.base = (spec.base ?? 0) + e.healAdd;
      if (spec.kind === 'status' && e.durationDelta && (e.status === spec.status || e.statuses?.includes(spec.status))) next.duration = Math.max(1, (spec.duration ?? 1) + e.durationDelta);
      return next;
    });
    if (e.damageAdd && (e.condition || e.requiresStatus)) s.effects.push({kind:'damage', multiplier:e.damageAdd,
      on:'hits', condition:e.condition, requiresStatus:e.requiresStatus, atlasSource:n.id});
    if (e.append) s.effects.push({...e.append, atlasSource:n.id} as SkillEffectSpec);
    s.desc += ` ${n.title}: ${n.description}`;
  }
  return s;
}
