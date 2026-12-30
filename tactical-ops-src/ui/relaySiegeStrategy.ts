/** Reversible client-only switch for existing legal relay deployment slots. */
export function relaySiegeStrategyEnabled(): boolean {
  return typeof window !== "undefined" &&
    (window as Window & {__AH_RELAY_SIEGE_STRATEGY_DEV_V1__?: boolean}).__AH_RELAY_SIEGE_STRATEGY_DEV_V1__ !== false;
}
