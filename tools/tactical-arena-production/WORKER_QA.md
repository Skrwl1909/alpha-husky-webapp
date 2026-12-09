# Tactical Arena V1 bound worker

Source QA only. No worker may be installed or enabled without owner acceptance. It is an additional isolated CJS entry point; does not replace active Tactical Ops workers or switch any existing PvE contracts.

## Contract

```sh
node tools/tactical-arena-production/build-worker.mjs /tmp/tactical-arena-worker
node tools/tactical-arena-production/verify-worker.mjs /tmp/tactical-arena-worker/tactical_arena_v1.cjs /tmp/arena-worker-matrix.json
```

- One stdin JSON envelope and one stdout JSON result. Operations: catalog, preview, start, step, resume, replay. Only Python's authenticated Arena service may construct a setup or resubmit a saved run, never the browser.
- Setup: player must be a canonical squad projection containing exactly three distinct IDs, beginning with Howler. Optional enrolled pet must match **both** supported combat profile versions and have a recognized tactical archetype. The server pins the actual existing growth, Pack Mastery and sidegrades. Opponent is a second canonical projection or one allowlisted training snapshot ID. No client-built growth/stat fields, Arena passives, projected damage multiplier or reward calculation.
- Arena state stored by the service is versioned setup plus accepted finite command tape. The worker reconstructs each accepted state using the same canonical combat primitives. The app receives the frozen lineup, sanitized battlefield and legal commands, not raw projections or pet UUIDs. Replay reconstructs initial formation and each confirmed event frame and returns no mutable save.
- Same-side stat gates, cooldown and action-budget use existing engine definitions. Side initiative is alternated by the authenticated service; worker uses that value for exact speed and meter ties, not to override naturally faster units. The formations and AI coordinates are mirrored; both squad AI and actual commands run in actor-relative perspective.
- Relay is score-only: the team with more living units on the six relay cells at round end earns one point. First to three or an actual lead at the 10-round cap wins. Eliminating a team without scoring does not win; the last survivors must still claim space. With nobody left to hold the relay, the match draws with a distinct no-squads reason. Elimination remains a comparison objective; Guard stalemates stop at 10 rounds without affecting healing rules outside the Arena.

## Evidence

- 24 production-contract source bouts with equal-budget frozen rosters and swapped initiative assignment. 10 wins, 9 defeats, 5 draws; 10 Relay-score finishes, 9 elimination finishes, three round-cap outcomes, two mutual defeats. Guard mirrors finish in four rounds via Relay and draw at the 10-round cap via elimination. Reach vs Control relay result flips when the exact tie assignment swaps, so testing a single opening side remains misleading.
- Six matched same-roster pairs are reflected/control-equivalent: swapping priority inverses victory/defeat or preserves draw without changing round count. This reduces systematic slot favoritism across paired matches, not first-action impact in single bouts. No claim of human balance, no ranked approval.
- CJS worker exercised separately with the published gameplay profile fixture format: actual projected stats, legal and illegal input, role-specific Dampen, mid-duel reload, deterministic source parity, terminal replay and equality of every confirmed public event against the actual match.
- The existing 44-game QA prototype gate still passes; no changes to production combat source files. Isolated environment performance (Node v24, cold-process launch + complete deterministic replay of a command tape): approximately 136 ms median and 170 ms maximum across 13 commands in the sampled terminal bout. This is not Telegram latency or a load test.
