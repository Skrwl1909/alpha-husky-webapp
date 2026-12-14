/** Baked art replacement for The Courier only. Canonical source remains fallback. */
const ROOT = "/images/tactical_ops/dead_relay_art/v2/";
const relit: Readonly<Record<string, string>> = {
  "/images/tactical_ops/battlefields/battlefield_dead_relay_mobile.webp": "relay.webp",
  "/images/tactical_ops/alpha_directional/front.png": "alpha-front.webp",
  "/images/tactical_ops/alpha_directional/back.png": "alpha-back.webp",
  "/images/tactical_ops/alpha_directional/left.png": "alpha-left.webp",
  "/images/tactical_ops/alpha_directional/right.png": "alpha-right.webp",
  "/images/tactical_ops/cnc_map_unit.webp": "cnc.webp",
  "/images/tactical_ops/ally03.png": "shadow.webp",
  "/images/tactical_ops/hounds/hound_courier_front.webp": "courier-front.webp",
  "/images/tactical_ops/hounds/hound_courier_back.webp": "courier-back.webp",
  "/images/tactical_ops/hounds/hound_courier_left.webp": "courier-left.webp",
  "/images/tactical_ops/hounds/hound_courier_right.webp": "courier-right.webp",
  "/images/tactical_ops/hounds/hound_marksman_front.webp": "marksman-front.webp",
  "/images/tactical_ops/hounds/hound_marksman_back.webp": "marksman-back.webp",
  "/images/tactical_ops/hounds/hound_marksman_left.webp": "marksman-left.webp",
  "/images/tactical_ops/hounds/hound_marksman_right.webp": "marksman-right.webp",
  "/images/tactical_ops/hounds/hound_bulwark_front.webp": "bulwark-front.webp",
  "/images/tactical_ops/hounds/hound_bulwark_back.webp": "bulwark-back.webp",
  "/images/tactical_ops/hounds/hound_bulwark_left.webp": "bulwark-left.webp",
  "/images/tactical_ops/hounds/hound_bulwark_right.webp": "bulwark-right.webp",
  "/images/tactical_ops/hounds/motion/courier_sprint.webp": "courier_sprint.webp",
  "/images/tactical_ops/hounds/motion/bulwark_heavy_impact.webp": "bulwark_heavy_impact.webp",
  "/images/tactical_ops/hounds/motion/marksman_firing.webp": "marksman_firing.webp",
  "/images/tactical_ops/unit_motion/v1/alpha-strike.webp": "alpha-strike.webp"
};
export function deadRelayArt(original: string, enabled: boolean): string {
  const replacement = enabled && relit[original];
  return replacement ? ROOT + replacement : original;
}
