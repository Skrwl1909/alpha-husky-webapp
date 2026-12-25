/** Source-contract checks for Package 1 Combat FX V2. Does not execute combat. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const flag = readFileSync("tactical-ops-src/ui/combatFxV2/flag.ts", "utf8");
const runtime = readFileSync("tactical-ops-src/ui/combatFxV2/runtime.ts", "utf8");
const battle = readFileSync("tactical-ops-src/ui/Battle.tsx", "utf8");
const styles = readFileSync("tactical-ops-src/styles.ts", "utf8");
const entry = readFileSync("tactical-ops-src/host/production-entry.ts", "utf8");
const css = readFileSync("tactical-ops-src/ui/combatFxV2/tacticalFxV2.css", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const store = readFileSync("tactical-ops-src/store/battleStore.ts", "utf8");
const intent = readFileSync("tactical-ops-src/combat/intentScheduler.ts", "utf8");

assert.equal(pkg.dependencies.gsap, "3.15.1", "gsap must be pinned");
assert(flag.includes('__AH_TACTICAL_FX_V2__'), "window flag missing");
assert(flag.includes("w.__AH_TACTICAL_FX_V2__ !== true) w.__AH_TACTICAL_FX_V2__ = false") || flag.includes("__AH_TACTICAL_FX_V2__ = false"), "flag must default off");
assert(runtime.includes('from "gsap"'), "runtime must import gsap");
assert(battle.includes("useTacticalFxV2"), "BattleScreen must mount FX V2");
assert(battle.includes("InitiativeStrip"), "initiative strip missing");
assert(battle.includes("presentation.threats"), "threats must stay presentation-owned");
assert(styles.includes("tacticalFxV2.css"), "FX CSS must ship in TACTICAL_CSS");
assert(entry.includes("installTacticalFxV2Api"), "production entry must install the kill switch");
assert(css.includes("prefers-reduced-motion: reduce"), "reduced-motion fallback missing");
assert(css.includes('data-tactical-fx-v2="css"'), "CSS fallback path missing");
assert(store.includes("publishFx") || store.includes("combatFx"), "combat FX publication must remain");
assert(intent.includes("queueEnemyThreat"), "intent scheduler must remain authoritative");
assert(!battle.includes("trySkill("), "Battle must not resolve skills locally");
console.log("PASS Package 1 Combat FX V2 source contract");
