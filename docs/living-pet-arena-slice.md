# Living Game Experience: Frostbound Ring (vertical slice)

This presentation-only candidate starts on the sealed Pack Signal frontend `5b3ee68e`. Use the existing opted-in signal or Hub Pet Arena marker, open the Arena, and explicitly choose Find opponent. The matched receipt supplies both companions, the ordered replay tape, and the verdict. Back to Hub restores the existing Hub from the tile flow; a deep-link replay offers Return to Hub, while the normal close still preserves the caller.

- The existing Frostbound artwork also appears at the lobby entrance. The duel uses the same single WebP and canonical companion art; no additional runtime media or requests.
- One short face-off, then a recorded action sets the source footprint. Contact displays the recorded HP, event, impact/critical/dodge and its existing passive marks. No hit or reward is inferred from the art. A canonical PetSprite can play attack/hurt/victory; fallback portraits never slide, squash or rotate to simulate actions.
- The final scene uses the receipt outcome, reason and reported rewards. Replay, Pause, Next event and Skip stay available. Hidden tabs cancel scheduled contact; reduced motion and Lite do not autoplay and retain identical data.

## Verification
The existing signed Pack Signal fixture can execute `tools/verify_pack_signal_browser.mjs` with `PACK_SIGNAL_FRONTEND` pointed to this checkout (offline Chromium). It checks a real two-account queue and server-receipt outcome, final HP, and event count; signed replays at 320/390/430 px cover scene timing, pause, manual stepping, skip and Hub return. Optional `LIVING_PET_CAPTURE` records the mobile B track; `LIVING_PET_SCREENSHOTS` outputs scene evidence. Art tests with canonical adult companions use the same engine/handlers with alternate synthetic profiles, not public accounts. This is not a test of physical Telegram or identifiable motion for breeds without certified sprites.

Production code touched: Pet Arena modal JS, its CSS, and an existing lazy loader cache key. No backend, queue, replay format, engine or receipt changes. Pack Signal and Pet Ranking remain independent pending releases. Re-test and re-seal on the accepted release bases before any future merge.

## Visual production follow-up: canonical Alpha pair

- Draft-only art candidate: Husky Alpha and Icy Wolf Alpha use the earlier #388 canonical-pixel registration for joint-driven idle/braced attack/hurt/dodge. The follow-up adds the genuine lower-jaw hinge at contact and a short winner-only head-lift sequence. The animation is exact-identity-gated to the public canonical portrait, and the original portrait remains the fallback.
- The source starts only on an actual recorded action. Canvas starts attack and (if recorded) target evasion; the attack's sixth indexed cell (5 × 41⅔ ms) aligns damage HP, log and target recoil. Passives highlight the side present in the authoritative event. Hidden/offscreen renderers sleep.
- A **true KO only** gets three discrete cuts: initial recoil, lowered support brace, then a registered settled pose; its terminal cell parks. This is illustrated key-pose animation at 8 fps, not an interpolated articulated fall or synthesized gameplay. Non-KO results, unknown companions, reduced motion, Lite and bad/missing assets retain appropriate standing/static art. Long lunge, traveling avoidance, fully interpolated collapse and extra species remain HOLD for visual continuity and owner acceptance.
- Frostbound uses fixed canonical background plus composited atmosphere and short scoped highlights. Pack Signal adds local card/indicator lighting on the existing real queue-state attribute only; no timer, fetch, scene rerender or host change.
- Two WebP atlases, together **758,200 bytes** (1920×1152 each, ~16.9 MiB RGBA if both decoded), loaded on demand only for the matching battle; no new runtime libraries/video. Files in `tools/` are never runtime dependencies.
- The side-by-side QA loads the **same authenticated immutable receipt** twice, replacing only the three presentation files by their exact functional-baseline bytes in A. The test compares each emitted log/HP pair and the verdict, and observes real attack pixels change before the first receipt contact. This does not imply physical Telegram or a measured low-end phone frame rate.

### Grounded KO follow-through, same replay

Both approved hero companions now settle through a seven-frame motion row
rather than three held keys. The terminal 250 ms pose, replay cadence,
receipt, legal controls, and resource accounting are unchanged. Both optional
atlases are 1920×1152, total **811,286 bytes** (+53,086 bytes over the previous
art), with identical texture allocation and the existing exact-species,
visible, full-motion lazy-load gate. Full charging and traveling dodge are not
active; the character identity and support-paw checks rejected those sources.

### Alpha-pair contact and evasive movement

This review candidate adds independent joint/paw columns for load, push-off,
forward travel, planted contact and recovery, plus a backward evasive step
before the recorded miss. The shot stays within the same arena stage. A
registered jaw aligns horizontally with the other hero's forward shoulder;
a dodge shifts that target away from the original approach. The lighting
anchor follows horizontal travel; no hit is invented, and HP/log release
retains the current replay timer. The renderer paints the authored fifth-index
contact cell at that existing time. Touch controls and defeat/victory rows
remain unchanged.

The shot is limited to the canonical Husky Alpha and Icy Wolf Alpha. Lite,
reduced motion, failed assets, other identities and offscreen frames retain
the current fallback. Exact art loads on demand. The two atlases total
873,368 bytes (+62,082 bytes over the grounded-KO candidate), still
1920×1152 each, with no extra atlas or texture allocation. The more extreme
neck extension failed visual QA and is not present in the candidate. This
is an owner-review draft of stylized articulated motion, not physical
capture, and physical Android / Telegram review remains outstanding.
