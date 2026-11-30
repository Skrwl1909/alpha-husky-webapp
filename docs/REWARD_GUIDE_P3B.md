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
