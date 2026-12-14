# Tactical Gameplay Director V1: Objective Moves
A presentation-only successor to the released Premium Tactical #437. This does not predict victory, incoming damage, or Arena points.

- Dead Air distinguishes walk-into-range, key bearer and ready; the same range predicate highlights actual legal moves reaching the next objective.
- Recovery/Extraction uses the existing predicate (including jam and squad presence) on a read-only hypothetical position. HOLD distinguishes legal moves into the holder area from the wider enemy contest area. Intercept and Survival do not advertise fabricated player destinations.
- Arena uses only the current server legal move list and relay tiles. Highlighting implies no prediction of round-end control.
- Objective cues complement, not replace, existing danger and target indications. Leaving a marked area is offered as a response only if the active unit is actually threatened and can reposition. No fixed-tile escape suggestion for a tracking lock.
- No new render loops, account reads, assets, moves, attack or scoring rules, rewards, snapshots or backend changes. Existing replay rules are retained.
- Verification: P5 mobile/negative-control matrix, existing Hold engine tests, and Arena captured-backend practice command/refresh/resume/results/replay. Physical S26 and actual player preference remain separate; fixture runs do not prove either.
