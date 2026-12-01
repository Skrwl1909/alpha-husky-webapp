# P3-C.1 — Earnable Prestige Pilot

- Oracle Signal is an existing Legendary profile-frame asset. Server settlement of a verified Guardian of Dead Relay victory is the only new acquisition path.
- The permanent unlock and authenticated campaign receipt are atomic. No claim button, no auto-equip, no new currency or combat power, no extra Signal Atlas points.
- Accounts with older clears can qualify by winning again; existing owners retain ownership; no bulk grant.
- The result card renders only a matching verified settlement with the exact Oracle Signal grant. It offers the existing Profile Frames navigation. Unknown or malformed optional data is ignored, not interpreted as a grant.
- Rewards Guide advertises the authoritative requirement from backend data. Equip through Profile Frames after server-confirmed ownership.
- Backend first; deploy client after backend verification. Feature switch PRESTIGE_ORACLE_SIGNAL_ENABLED=0 stops future grants while preserving existing ownership.
- Release gates: backend strict worker, catalog, prior provenance, exact installer; client parser/card, mobile browser, prior provenance, deterministic production bundle. Manual production smoke: before the win, win, equip, reconnect, and repeat victory (no additional frame or Atlas points).
