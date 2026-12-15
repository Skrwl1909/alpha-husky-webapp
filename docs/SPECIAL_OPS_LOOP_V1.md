# Special Ops repeat-play — frontend candidate

## Verified in source, not claimed for a live account

| Surface | First clear | Repeat |
| --- | --- | --- |
| False Relay | Server records first control and its round count. No material/Commander payout from this run. | Records the result; original first-clear record remains. |
| Signal Trials | Unlocks the next of six pressure levels. | Practice. No currency or Commander points. |
| Carrier Jam | Two routes explicitly supported: paired extraction or stop the jammer carrier. | Recorded practice, no progression payout. |
| Last Howl | Tracks personal best waves and kills. | Eligible runs can use the existing weekly supply contract. The summary's `rewardsVersion: 1` does not prove admission; only a valid run receipt proves it. |
| Field Ops | First clear may award Commander progress within the current rotation. | An unfinished optional challenge can still count after a clear. The backend owns eligibility and payout; eligible Advanced / Veteran progress is a separate existing path. |

## Player journey

War Table → Operations → Challenges. Read first clears and Trials progression. When another Field objective is known to be open, open its selected card without deploying; otherwise check the rotation. The board shows the server's secured count and reset time. Review the Squad or Forge from the same screen. A recorded False Relay, final Trial victory, Last Howl result or eligible Carrier Jam result can return directly to Special Operations. No auto-start, payout, claim, save mutation on navigation, or alternate settlement path.

## Narrow backend proposal, only if the owner wants it after player QA

Start by verifying a signed, isolated eligible Last Howl run (below wave 3, a payable milestone, and exhausted weekly cap). Verify the actual production activation configuration read-only; do not infer it from the repository or the client's schema version. If weekly supply is intended as the repeat-play incentive, expose a read-only, authenticated projection from the existing Last Howl authority in its War Table summary: admission, current UTC week and reset, already-settled amounts, remaining milestone and next qualifying wave. Derive all values from the same ledger/contract, with an unavailable state; no rewards, repair, or settlement in the projection. Preserve crossing-week accepted run contracts and historical receipts. This is a separate approval, with no economy change.

False Relay and Signal Trials do not gain paid repeat rewards from a frontend change. If paid repeats inside those missions are still required after the new path is played, treat that as a separate economy decision. Reuse the bounded, server-confirmed replay ladder pattern; specify source of funds and a shared cap before proposing any amounts. Do not pay historical or abandoned runs.
