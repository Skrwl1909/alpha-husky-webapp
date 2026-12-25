/** Runtime toggle for Tactical Ops Gameplay Evolution V1.
 * Default is OFF. Rook activates with `window.__AH_TACTICAL_GAMEPLAY_EVO__ = true`
 * or `__AH_TACTICAL_GAMEPLAY_EVO_API__.enable()`. Kill switch: set the flag false
 * or call `.disable()`. No query-string or storage flags.
 * Combat rules themselves stay on the accepted worker; this flag only advertises
 * `coreGameplayVersion: 5` on new Field Op starts and enables the Pack Focus cue. */

export const TACTICAL_GAMEPLAY_EVO_FLAG = "__AH_TACTICAL_GAMEPLAY_EVO__";
export const TACTICAL_GAMEPLAY_EVO_EVENT = "ah-tactical-gameplay-evo";
export const GAMEPLAY_EVO_CORE_VERSION = 5 as const;

type EvoWindow = Window & {
  __AH_TACTICAL_GAMEPLAY_EVO__?: boolean;
  __AH_TACTICAL_GAMEPLAY_EVO_API__?: {
    enable: () => void;
    disable: () => void;
    requested: () => boolean;
  };
};

export function readTacticalGameplayEvoFlag(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return (window as EvoWindow).__AH_TACTICAL_GAMEPLAY_EVO__ === true;
  } catch {
    return false;
  }
}

function emitFlagChange(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new Event(TACTICAL_GAMEPLAY_EVO_EVENT));
  } catch {
    /* ignore */
  }
}

export function setTacticalGameplayEvoFlag(on: boolean): void {
  if (typeof window === "undefined") return;
  (window as EvoWindow).__AH_TACTICAL_GAMEPLAY_EVO__ = on === true;
  emitFlagChange();
}

const CUE_CSS = `#tacticalOpsRoot .t-battle .t-pack-focus-readout{display:block;min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#f3d7a1;font:800 11px/14px var(--t-font-sans);letter-spacing:.025em}#tacticalOpsRoot .t-battle .t-pack-focus-marker{position:absolute;left:50%;top:-14px;transform:translateX(-50%);padding:0 4px;border-radius:3px;background:#3a2a12;color:#f3d7a1;font:800 8px/12px var(--t-font-sans);letter-spacing:.04em;pointer-events:none;z-index:22}#tacticalOpsRoot .t-battle[data-pack-focus] .t-command-cue{border-left:3px solid #d7b36a}@media (prefers-reduced-motion:reduce){#tacticalOpsRoot .t-battle .t-pack-focus-marker,#tacticalOpsRoot .t-battle .t-pack-focus-readout{animation:none;transition:none}}@media (max-width:430px){#tacticalOpsRoot .t-battle .t-pack-focus-readout{font-size:11px;line-height:12px}#tacticalOpsRoot .t-battle .t-pack-focus-marker{top:-13px}}`;

export function installTacticalGameplayEvoApi(): void {
  if (typeof window === "undefined") return;
  const w = window as EvoWindow;
  if (w.__AH_TACTICAL_GAMEPLAY_EVO__ !== true) w.__AH_TACTICAL_GAMEPLAY_EVO__ = false;
  w.__AH_TACTICAL_GAMEPLAY_EVO_API__ = {
    enable: () => setTacticalGameplayEvoFlag(true),
    disable: () => setTacticalGameplayEvoFlag(false),
    requested: readTacticalGameplayEvoFlag,
  };
  if (typeof document !== "undefined" && !document.getElementById("ah-gameplay-evo-cue")) {
    const style = document.createElement("style");
    style.id = "ah-gameplay-evo-cue";
    style.textContent = CUE_CSS;
    document.head.append(style);
  }
}
