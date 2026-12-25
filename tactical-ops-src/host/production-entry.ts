/**
 * Production IIFE entry.
 * Loaded by js/boot_loaders.js → window.TacticalOps.open().
 * Bundled into js/tactical_ops.js. Do not import from the TanStack preview tree.
 */
import { attachGlobal, API, VERSION } from "./bootstrap";
import * as Combat from "../combat";
import {setCombatPresentationAB} from "../ui/combatPresentation/observer";

import {enableDeadAirFeel} from "../ui/combatPresentation/DeadAirFeel";
import {disableOptionalCombatArt} from "../ui/combatPresentation/atlas";
import {installTacticalFxV2Api} from "../ui/combatFxV2/flag";
import {installTacticalGameplayEvoApi} from "../combat/gameplayEvoFlag";

// Keep confirmed traversal active; the private art package is not in this release.
disableOptionalCombatArt();
setCombatPresentationAB(true,false);
// The battle view further limits this visual pass to live canonical Dead Air Staged.
enableDeadAirFeel();
installTacticalFxV2Api();
installTacticalGameplayEvoApi();
const api = attachGlobal();

try {
  const w = window as unknown as {
    __AH_TACTICAL_OPS_VER__: string;
    __TACTICAL_COMBAT__: typeof Combat;
    TacticalOps: typeof API;
  };
  w.__AH_TACTICAL_OPS_VER__ = VERSION;
  w.__TACTICAL_COMBAT__ = Combat;
  w.TacticalOps = api;
} catch {
  /* ignore */
}

export default api;
export { API, VERSION };
export * from "../combat";
