/** Runtime toggle for Tactical Ops Combat FX V2.
 * Default is OFF. Rook activates with `window.__AH_TACTICAL_FX_V2__ = true`
 * or `__AH_TACTICAL_FX_V2_API__.enable()`. Kill switch: set the flag false
 * or call `.disable()`. No query-string or storage flags. */

export const TACTICAL_FX_V2_FLAG = "__AH_TACTICAL_FX_V2__";
export const TACTICAL_FX_V2_EVENT = "ah-tactical-fx-v2";

export type TacticalFxV2Mode = "off" | "css" | "gsap" | "reduced";

export interface TacticalFxV2Stats {
  gsapVersion: string | null;
  requested: boolean;
  mode: TacticalFxV2Mode;
  timelinesFired: number;
  byKind: Record<string, number>;
  lastKind: string | null;
}

type FxWindow = Window & {
  __AH_TACTICAL_FX_V2__?: boolean;
  __AH_TACTICAL_FX_V2_API__?: {
    enable: () => void;
    disable: () => void;
    requested: () => boolean;
    mode: () => TacticalFxV2Mode;
    stats: () => TacticalFxV2Stats;
  };
  __AH_TACTICAL_FX_V2_STATS__?: TacticalFxV2Stats;
};

const emptyStats = (): TacticalFxV2Stats => ({
  gsapVersion: null,
  requested: false,
  mode: "off",
  timelinesFired: 0,
  byKind: {},
  lastKind: null,
});

let stats: TacticalFxV2Stats = emptyStats();

export function readTacticalFxV2Flag(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return (window as FxWindow).__AH_TACTICAL_FX_V2__ === true;
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof matchMedia !== "function") return false;
  try {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export function tacticalFxV2PerfLite(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    return !!saveData
      || document.documentElement.classList.contains("ah-perf-lite")
      || document.body.classList.contains("ah-perf-lite")
      || matchMedia("(forced-colors: active)").matches;
  } catch {
    return false;
  }
}

export function resolveTacticalFxV2Mode(): TacticalFxV2Mode {
  if (!readTacticalFxV2Flag()) return "off";
  if (prefersReducedMotion()) return "reduced";
  if (tacticalFxV2PerfLite()) return "css";
  return "gsap";
}

export function readTacticalFxV2Stats(): TacticalFxV2Stats {
  return { ...stats, byKind: { ...stats.byKind }, requested: readTacticalFxV2Flag(), mode: resolveTacticalFxV2Mode() };
}

export function resetTacticalFxV2Stats(): void {
  stats = emptyStats();
  publishStats();
}

export function noteTacticalFxV2Timeline(kind: string, gsapVersion?: string | null): void {
  stats.timelinesFired += 1;
  stats.byKind[kind] = (stats.byKind[kind] ?? 0) + 1;
  stats.lastKind = kind;
  if (gsapVersion) stats.gsapVersion = gsapVersion;
  publishStats();
}

function publishStats(): void {
  if (typeof window === "undefined") return;
  try {
    (window as FxWindow).__AH_TACTICAL_FX_V2_STATS__ = readTacticalFxV2Stats();
  } catch {
    /* ignore */
  }
}

function emitFlagChange(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new Event(TACTICAL_FX_V2_EVENT));
  } catch {
    /* ignore */
  }
  publishStats();
}

export function setTacticalFxV2Flag(on: boolean): void {
  if (typeof window === "undefined") return;
  (window as FxWindow).__AH_TACTICAL_FX_V2__ = on === true;
  emitFlagChange();
}

export function installTacticalFxV2Api(): void {
  if (typeof window === "undefined") return;
  const w = window as FxWindow;
  if (w.__AH_TACTICAL_FX_V2__ !== true) w.__AH_TACTICAL_FX_V2__ = false;
  w.__AH_TACTICAL_FX_V2_API__ = {
    enable: () => setTacticalFxV2Flag(true),
    disable: () => setTacticalFxV2Flag(false),
    requested: readTacticalFxV2Flag,
    mode: resolveTacticalFxV2Mode,
    stats: readTacticalFxV2Stats,
  };
  publishStats();
}
