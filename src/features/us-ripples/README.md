# us-ripples — Ripples & Skies

Tiny one-tap hellos and one-tap answers, a little weather over each otter, wins that get cheered properly, and a paw
pad that makes two phones beat together. Spec: `docs/specs/us/us-ripples.md`. No read receipts, no counts of anything
left open, no history of skies: please keep it that way.

## What is built

| Part | Where |
|---|---|
| Pond: both otters, skies, "For you", palette, "Out on the water", poke | `Pond`, `PondStrip`, `PartnerSky`, `ForYou`, `Palette`, `RippleCard`, `RippleDetail` |
| Sheets over the Pond: My sky, Look at this, own ripples, settings | `SkySheet`, `LookSheet`, `CustomSheet`, `SettingsSheet` |
| Squeeze: live holds, paw prints, tap-to-hold, keyboard | `Squeeze`, `PawPad`, `useHold` |
| Good Tide: share, self-celebration, curious reply, the rest of the story, shelf | `WinNew`, `WinDetail`, `Shelf`, `Trophy` |
| Home card | `Widget` |
| Rules, all pure and tested | `delivery`, `ripples`, `squeeze`, `sky`, `wins`, `text`, `catalog`, `anims` |
| Every write | `actions` |

Routes: `/`, `/ripple/:id`, `/look`, `/custom/:slot`, `/sky`, `/settings`, `/squeeze`, `/print/:id`, `/win/new`,
`/win/:id`, `/wins`, plus the aliases of spec section 3. Anything else goes to the Pond. Sheets are routes too; the
Pond stays mounted beneath them.

Data: exactly the collections of spec section 5. `us-ripples.squeezes` is the only compare-and-set write.
`seen.<memberId>` is a private document: the other phone never receives it.

**Never delete a ripple or a print somebody may still answer.** `merge` creates a missing document, so an answer from a
phone that was offline would come back as a document with nothing but the answer in it. Taking back therefore sets
`takenBack`; every selector skips such documents and the weekly prune removes them, along with any broken ones.

## Checks

```bash
node scripts/check.mjs us-ripples
node scripts/play.mjs us-ripples
```

## Deviations from the spec, and why

- **After sending, a small bar above the footer** carries "Take back" and "Add a few words" for 8 seconds. The
  platform toast holds one action only. The Home card uses the toast, with "Take back".
- **The weather pins over the otters are this module's own buttons** around the kit's `SkyGlyph`. The kit's `SkyBadge`
  opens its own dialog, and here a tap must open the sheet or the partner-sky card. The Home card uses `SkyBadge`.
- **Own ripples choose their animation from chips**, not a segmented control: six names do not fit at 360 px.
- **"Holding… {name}'s getting a paw tap." appears only when a tap really went out.** Otherwise the line says that the
  partner is close by, or explains the paw print.
- **Opening Squeeze clears paw taps and paw print notes only**, instead of marking everything of this feature read. A
  win nobody has opened yet should keep its note.
- **The Home card does not mark a ripple as landed.** It still plays its arrival on the next visit to the Pond.
- **The Home card's quick answer is "Squeeze" for a hug, a miss-you or a proud-of-you, and "Wave back" for the rest.**
  Kinds whose first answer is "Tell me more" would leave Home for Chat; the full row of answers is one tap away.
- **"Take back" marks the document instead of deleting it** (`takenBack`, see Data above). The words are cleared and
  the photo is removed at once. The same goes for paw prints taken back or washed out. A print that was pressed offline
  before the news arrived still says so to its owner.
- **An answer that comes after the ripple drifted** (the wave at the bundle) can be opened by its sender for a day, and
  the ripple is then kept for a week after the answer. Its notification leads to the Pond, which always shows the answer.
- **Keeping a photo needs a connection**: only the Raft knows whether the sender has taken it back.
- **The Home card rests for 4 seconds after an answer** before it offers the next ripple, so that a double tap cannot
  answer that one too.
- **What follows a hold (leave a print, the summary) sits in the footer**, so it is on screen on a short phone.
- **Only new trophies on the newest plank drop in**; a longer absence does not set the whole shelf bouncing.
- **A win's celebration replays once on the sharer's phone** using one extra private key, `wo:<winId>`.

## Known gaps

- A scheduled good morning or goodnight arrives without a notification: nothing can be sent later from a closed phone.
- Driftwood holds at most 500 characters of a win and its story. The win itself always shows all of it.
- Home arranges its own cards. On a first day it shows one, so the scenario's last step says when Ripples was not there.
- "Longest hold" is timed by each phone; the longer reading is kept.

## Later (not v1)

As listed in spec section 11: shelf polish and a drawer for removed wins, drawn ripple art and more slots, rhythm
squeezes, answering "something good" with a win, an offline photo outbox, longer Open Water, otter pair poses.
