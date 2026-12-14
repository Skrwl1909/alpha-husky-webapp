# Tactical Director: counterplay target choice
Local QA on production 855be67f. No production/Preview publication, no version change, no server commands or authored rules changed.

In an accepted VNext reaction window only, mark each ready Disruptor skill that can hit a still-valid threat source with control. While aiming that exact skill, the existing target affordances match the relevant source without hiding other legal targets or changing tap behavior. No hint when outranged, cooling, busy, in a replay or outside the authoritative VNext contract. The marker indicates potential, not a confirmed interruption.

Same-board engine fork: Alpha 120 HP, two legal Pressure targets. Suppress the source -> COUNTERED, Alpha stays 120. Suppress the other enemy -> honest ATK DOWN on that enemy only, the scheduled strike resolves; Alpha ends 107. A legal one-tile CNC move also makes the out-of-range source eligible. Browser verified the real dial and large target affordance without changing hitboxes.

Separate existing companion benchmark on the source engine (63 matched runs, 1,365 legal commands): Intercept, same first 9 commands and same Bulwark. Dampen dealt 5 and reduced the retaliatory hit on CNC from 14 to 10; Bite dealt 8. Both won in two rounds. This is a choice between direct damage and protecting an ally, not a universal value, a policy recommendation, or signed live validation.

## Squad coverage: move before spending the aura

The existing ready caption displays SELF or the number in range for ally auras that apply a squad status. The same engine recipient geometry is read from the current board; accessible labels name teammates. No new panel, extra tap, suggested tile, predicted outcome, or change to casts, animations, cooldowns or authority. Wounded-only heals do not use this coverage caption. Scope is the shared BattleScreen, not the Arena command dock.

In the HOLD browser fixture, the same Alpha can cast Howl immediately from (5,4), granting himself ATK UP and SPD UP, or take the legal step to (3,4) and cast, giving both statuses to Alpha, CNC and Shadow. Shadow's existing Pack Support applied DEF UP to all three at 320 px. The browser uses real BattleScreen, store controls and the engine against isolated accepted board fixtures, not production accounts, fresh signed settlement, or physical S26 QA. Other squad tradeoffs remain independently recoverable via the existing companion benchmark.

## Several turns, not a combo prompt

The existing expanded HOLD objective names living allies that currently occupy the exact required holder radius, including when enemies contest the check. An adjacent reserve is not credited on an exact-tile objective. Arena's existing zone caption distinguishes a live majority from a tie even when both teams occupy the relay. It does not award or promise a point: the worker alone scores at round end. Board markers, targets, input, snapshots and outcomes are unchanged.

Same-pair deterministic QA against existing combat engine (not operator-controlled accounts):
- Dead Relay HOLD: hold the checkpoint and use the other activations to screen **round 4, one kill, no lost check**; chase **round 8, three kills, one lost check**. Both took 0 gross incoming HP.
- Relay INTERCEPT: group first, then intercept **one more player command, courier stopped 4 cells from exit**; early CNC Pressure on courier then Alpha intercept **one fewer command, courier stopped 3 cells from exit**. Both completed round 3 and took 14 gross incoming HP. The geometry is Chebyshev distance from the stop tile, not a count of future turns.
- Southern SURVIVAL: stay close enough for support then screen reinforcement **24 gross incoming HP, two kills**, versus spreading to pursue **39 gross incoming HP, three kills**. Both met the same round 5 boundary.
- Arena Relay: same Control vs Guard training lineups, fixed west first tie-break, same opposing handler. Hold-oriented line **3–0 in round 5, two allied survivors**; pressure-oriented line **3–0 in round 7, one allied survivor**. Another matched seed reversed which style won. Both-side occupancy can still award a point; the winning hold line scored at 3–1 then 2–1 occupancy. These are offline tactical policies, not auto recommendations added to the game or human balance results.

No new balance, commands, rules or player account actions. Recorded backend-contract browser lane separately checks exact accepted Arena positions before and after a legal move, plus result/replay.

## Encounter personality

INTERCEPT replaces the static “before the exit” line during play with the tracked courier's live HP, and notes Slow from the confirmed status—not a promise that a planned hit will land or an estimate of turns to escape. HP uses the existing contact-timed display path. An absent unit is not treated as a confirmed knockout; a confirmed escape is distinguished from a stop. SURVIVE uses accepted progress to show remaining rounds instead of calling it relay control. Expanded details name the injured ally with the lowest percentage of HP; there is no health-based action prompt or recommendation. HOLD and Arena retain their distinct occupancy information and their existing, different scoring rules.
