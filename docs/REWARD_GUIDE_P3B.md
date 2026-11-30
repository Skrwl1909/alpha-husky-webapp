# P3-B — Reward Guide

Own Field Record → Reward Guide → Explore reward sources. Lazy-load the guide
and request only the authenticated P3-B read-only route. The P3-A contract is
validated unchanged. The guide is not exposed in another player's profile.
Search works in both directions (reward → source and source → reward). Category
and ownership filters preserve unknown vs false; results and linked rules are
paged. Conditions, quantity kind, chance, reported progress and weekly Last Howl
caps derive from the server DTO. The existing runtime gates suppress the Last
Howl navigation affordance when rewards are disabled. Other rules are explicitly
documented, not guaranteed current eligibility.

Only known host screens have navigation: War Table, Quest Board, Shop, Forge,
Skins, Badge Wall. No grants, claims, purchase calls, local ownership writes or
tactical gameplay modifications. No cached owner response; collapse/close
invalidates in-flight responses. Error and retry states keep the underlying
profile intact. Backend-first rollout; an absent route renders an unavailable
state. The profile script URL has a specific cache bust.

Node model tests and real-profile browser regression at 390/320px cover the
private entry, search, weekly rules, existing navigation, failure/retry and stale
response. The source-provenance gate pins this exact integration delta and runs
the unchanged P3-A gate against the previously accepted commit.
