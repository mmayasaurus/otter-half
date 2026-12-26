# Tidestack (`arcade-tidestack`)

Driftwood falls into a well while the tide climbs from below; full rows float away and push the water back.
Spec: `docs/specs/arcade/arcade-tidestack.md`.

## What is built

| Mode | Route | Notes |
|---|---|---|
| Rising Tide | `/play/endless` | Endless, solo; also playable as a challenge |
| Sprint | `/play/sprint`, `/play/sprint/echo/partner`, `/play/sprint/echo/mine`, `/play/sprint/daily/:raftDay` | Two minutes; records an echo, races an echo, bail-outs instead of an end |
| Challenges | `/play/:variant/challenge/:challengeId` | Blind and chase, by the arcade kit; a sprint chase brings the sender's echo |
| Swell Duel | `/duel` | Live best of three over the kit's versus link |
| One Well, Two Paws | `/well` | Shared co-op voyage, three pieces a turn, ten stages |
| Controls | `/controls` | Both schemes, left-handed layout and a try-out well; the same rows are on the pause sheet |

## How it is put together

- `rules.ts`, `pieces.ts`, `bag.ts`, `swell.ts`, `sim.ts`: the deterministic simulation. Whole numbers only, 60
  steps a second, no clock and no unseeded chance. **Any change to what a step does needs a new `RULES_VERSION`**:
  echoes, challenges and voyages are replayed from inputs.
- `record.ts` stores a sprint as an input log and plays it back; `coop.ts` is the reducer of the shared well.
- `driver.ts` (simulation) and `coopDriver.ts` (my turn, a replay, a waiting well) speak one event language.
- `surface.tsx` is the one play surface: canvas, input, counts, sounds, words and the `ts-status` element.
- `plan.ts` decides what a run is and what "Dip again" means. `voyage.ts` holds everything that touches the
  well's documents. `duelView.ts` is what two duelling phones tell each other.
- `render/` draws; `input/` recognises. Neither knows the modes.

Data: `arcade-tidestack.wells/voyage-<n>` (compare-and-set only) and `arcade-tidestack.drafts/draft.<memberId>`
(private). Everything else (bests, challenges, dailies, series) belongs to the arcade kit.

## Differences from the spec

- **Left-handed** is the arcade-wide synced setting `arcade.leftHanded` instead of a field in the per-device
  controls, so other arcade games follow it. The rest of the controls stay per device.
- **`last.before`** in a well document also keeps the counters from before the turn, so a replay runs through the
  real reducer. **`leaving`** in a draft marks a turn that was passed offline, so it also sails after a reload.
- **Replays** play on whichever phone opens a turn first time, so the partner sees my pieces before their own turn
  (acceptance 16) and I can watch my own on theirs. "Skip to my turn" is always there.
- **Voyage numbers** are one more than the highest number, not the number of documents.
- **Retry**: the closing line over the well (600 ms) has its own "Dip again" for free runs, awake after 250 ms so the
  tap that was still playing cannot press it. Challenges and the daily go through the results screen, because
  whether another dip is allowed is only known once the run is in.
- **Duel pauses**: a pause is sent again if the sheet is still open when a held round goes on, since the partner's
  phone drops it at every new shared start.
- **Round card**: it sits near the top of the well, above the shell's count, because the kit starts the next count the
  moment both results are in. The side still standing answers a splash with its score (`stood`) for that card.
- **Short phones with thumb pads** (under 720 px high): Lift and Undo move into the header of the shared well, so the
  board keeps its size (22 px cells on 360 × 640; the timed modes stay at 24 px or more).
- **Pass and Undo wait 600 ms** after the third piece: they appear where the Drop pad was, and on a short phone the tap
  that placed the piece would otherwise pass the well at once.

## Known gaps

- A blind challenge made from a finished free run does not hide that run's score if it was a best: the kit's lobby shows
  it. Asked for in `docs/requests/arcade-tidestack--blind-challenge-score.md`; a fresh blind dip stays sealed.
- Touch feel has been tried with emulated touches only; the drag numbers (one constants block in `input/drag.ts`)
  deserve an evening on two real phones.
- Frame rate has not been measured on a real mid-range phone.

## Later

Same-phone versus; extra piece bags (a storm bag); a calm solo mode without a clock; both sprint runs side by side
after a blind reveal; watching the partner's co-op turn live; "keep the well moving" after a long wait; resumable
endless runs; tide charts on the results; choppier voyages after the first arrival.
