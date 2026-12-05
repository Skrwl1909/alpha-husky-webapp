# Authority tape fixtures

These QA-only captures use actual local aiohttp responses and workers in a synthetic, temporary strict store. Only authentication and cosmetic lookups are substituted. Cold Approach and ACK are real prerequisites. P1/P2 awards were OFF. Synthetic run IDs and capability tokens are replaced consistently for reproducible, non-sensitive snapshots. No production data is accessed.

To regenerate from an isolated backend checkout containing the campaign tests and pinned worker:

    node tools/export_combat_presentation_tape.mjs /path/to/backend direct
    node tools/export_combat_presentation_tape.mjs /path/to/backend staged

The steps contain pre-deploy state, accepted deploy, active reload, all ordered commands, settlement, and Signed Report read-back. The resume field holds an additional actual state response after command 15. Cue metadata comes only from recorded events and units; defId and archetype are distinct. Indices are zero-based.

- Direct: 42 commands, actual bearer ally-02. Alpha REND −35 (step 14, frame 0), and lethal STRIKE −24 + DOWN (step 17, frame 0) on a **Disruptor**. No Bulwark exists in this encounter.
- Staged: 36 commands, actual bearer ally-03. Alpha REND −32 (step 4, frame 0, 92→60 HP) and lethal STRIKE −11 + DOWN (step 13, frame 0, 7→0 HP) on **Bulwark** dead-air-staged-h1 (defId hostile, archetype BULWARK).
- Neither tape has a confirmed interruption or multiple damage events in one frame. Separate bleed ticks do not count as multi-hit.
