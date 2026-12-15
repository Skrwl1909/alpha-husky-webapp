# P3-B — Reward Guide

## P3-B.1 — Hub navigation & UX polish

Primary entry: **Hub / Living Network → Reward Guide**, between Current Signal
and The Network. One dedicated 74px mobile-friendly entry with an inline
compass/loot glyph, matching existing Hub chrome. All eleven network nodes,
their coordinates, current objective, and both navigation bars are preserved.
The old entry and lifecycle in Field Record are removed for both self and
other profiles.

The standalone native modal uses the existing AH_NAV stack. Header back,
header close, Escape, Telegram Back and browser Back dismiss it and return to
the same Hub with restored focus. Browser history re-arms the existing sentinel
when there is a parent modal after a browser pop. The guide is disposed when
the parent closes or the authenticated identity changes. Source navigation
closes the guide and Hub after resolving the existing owner screen. No new
global navigation replacement, no new reward endpoint, and no VPS update.

The P3-B catalog module and P3-A DTO are unchanged. Lazy mounting uses the
existing authenticated API; only an empty payload to
`/webapp/reward-catalog/state` is permitted. Account credentials are not
persisted or rendered; no target UID can be supplied. Disposed guide reads
and pending source navigation cannot reopen or populate a newer session.

Search works in both directions (reward → source and source → reward).
Category and ownership filters preserve unknown vs false; results and linked
rules are paged. Conditions, quantity kind, chance, reported progress and
weekly Last Howl caps derive from the server DTO. The existing runtime gates
suppress Last Howl navigation when rewards are disabled. Other rules are
explicitly documented, not guaranteed current eligibility.

Only known host screens have navigation: War Table, Quest Board, Shop, Forge,
Skins, Badge Wall. No grants, claims, purchase calls, local ownership writes
or tactical gameplay modifications. Errors leave a retry option; absent
authority fails closed.

## Verification

The P3-B model tests are unchanged. The browser test exercises the production
Hub markup, CSS, actual AH_NAV helpers and guide module with a fixture-backed
authenticated transport at 320/360/390/430/768px. Tests cover self/public
profile exclusion, lazy requests, source details, all six allowlisted
destinations, missing-route retry, stale fetch/navigation, session switching,
and nested browser/Telegram/Escape navigation. Test-only source fixtures
exercise routes without making any claims about production availability.
The exact P3-B.1 provenance extension executes the unchanged P2-C gate
and historical gates in their accepted worktrees.

## Campaign Replay P0 — production closure (2026-12-15)

- Frontend [#449](https://github.com/Skrwl1909/alpha-husky-webapp/pull/449) is deployed: production commit `f551081ab18ba9a3def2b25adce706d17e6db73a` and [Vercel deployment](https://vercel.com/mateusz-s-projects-d4534cfc/alpha-husky-webapp/8UE9G7dWB5gHsh8BZgSMWQHtPzbX). The approved head `46ff962a` passed 26 workflows with two planned skips. All six release files match the shipped commit; the three public runtime files and both versioned Guide asset URLs match their Git blobs.
- Backend [#44](https://github.com/Skrwl1909/alpha-husky-backend/pull/44) production source `d20b1782359d741037ff0d68cf1fcb3f7ae649fa`; approved RC4 exact CI 11/11. Operator confirmed `BE44_LIVE_PASS` and authenticated `REPLAY_GUIDE_GEARPOOLS_PASS` for 9/9 eligible slot pools.
- Guide projects the server candidate pool for unlocked Replay slots. Pool probability is not a per-item probability. Pity, weekly limits, actual ownership and settlement remain server-authoritative. Retired Rune and Badge equipment slots are ignored for occupied-slot selection only; Rune Dust and achievement badges are unchanged.
- Rollback boundary: frontend to the immediately preceding #450 production release (`a838a7c2`); backend rollback restores only the pre-#44 Replay service code and does not roll back player data, #43 Forge, or other flags.
