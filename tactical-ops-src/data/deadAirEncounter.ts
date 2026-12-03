import type { Cell } from "../combat/types";
import type { SpawnSpec } from "./units";

export const DEAD_AIR_ID = "silent-route-dead-air";
export const DEAD_AIR_PLANS = ["direct-approach", "staged-approach"] as const;
export type DeadAirPlan = typeof DEAD_AIR_PLANS[number];
export type DeadAirMode = "CANONICAL" | "SIMULATION";

/** Legacy authored coordinates, transformed by Tactical VNext at encounter start. */
export const DEAD_AIR_ENCOUNTERS: Readonly<Record<DeadAirPlan, {
  terminal: Cell; key: Cell; exit: Cell; initial: readonly SpawnSpec[]; afterPickup: readonly SpawnSpec[];
}>> = {
  "direct-approach": {
    terminal: {c:2,r:1}, key: {c:3,r:1}, exit: {c:7,r:3},
    // Short approach. The distant exit is contested after the key is recovered.
    initial: [{defId:"hostile",id:"dead-air-direct-h3",c:5,r:4}],
    afterPickup: [
      {defId:"hostile",id:"dead-air-direct-h4",c:6,r:2},
      {defId:"hostile",id:"dead-air-direct-h2",c:7,r:0},
    ],
  },
  "staged-approach": {
    terminal: {c:5,r:1}, key: {c:5,r:2}, exit: {c:6,r:3},
    // Longer, screened approach. No fresh reserve between the key and the nearby exit.
    initial: [
      {defId:"hostile",id:"dead-air-staged-h1",c:4,r:1},
      {defId:"hostile",id:"dead-air-staged-h2",c:5,r:2},
      {defId:"hostile",id:"dead-air-staged-h3",c:6,r:2},
    ],
    afterPickup: [],
  },
};
