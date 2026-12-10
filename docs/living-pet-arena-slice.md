# Living Game Experience: Frostbound Ring (vertical slice)

This presentation-only candidate starts on the sealed Pack Signal frontend `5b3ee68e`. Use the existing opted-in signal or Hub Pet Arena marker, open the Arena, and explicitly choose Find opponent. The matched receipt supplies both companions, the ordered replay tape, and the verdict. Back to Hub restores the existing Hub from the tile flow; a deep-link replay offers Return to Hub, while the normal close still preserves the caller.

- The existing Frostbound artwork also appears at the lobby entrance. The duel uses the same single WebP and canonical companion art; no additional runtime media or requests.
- One short face-off, then a recorded action sets the source footprint. Contact displays the recorded HP, event, impact/critical/dodge and its existing passive marks. No hit or reward is inferred from the art. A canonical PetSprite can play attack/hurt/victory; fallback portraits never slide, squash or rotate to simulate actions.
- The final scene uses the receipt outcome, reason and reported rewards. Replay, Pause, Next event and Skip stay available. Hidden tabs cancel scheduled contact; reduced motion and Lite do not autoplay and retain identical data.

## Verification
The existing signed Pack Signal fixture can execute `tools/verify_pack_signal_browser.mjs` with `PACK_SIGNAL_FRONTEND` pointed to this checkout (offline Chromium). It checks a real two-account queue and server-receipt outcome, final HP, and event count; signed replays at 320/390/430 px cover scene timing, pause, manual stepping, skip and Hub return. Optional `LIVING_PET_CAPTURE` records the mobile B track; `LIVING_PET_SCREENSHOTS` outputs scene evidence. Art tests with canonical adult companions use the same engine/handlers with alternate synthetic profiles, not public accounts. This is not a test of physical Telegram or identifiable motion for breeds without certified sprites.

Production code touched: Pet Arena modal JS, its CSS, and an existing lazy loader cache key. No backend, queue, replay format, engine or receipt changes. Pack Signal and Pet Ranking remain independent pending releases. Re-test and re-seal on the accepted release bases before any future merge.
