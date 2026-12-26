# Tandem (`pet-rituals`)

Three slow rituals for two: **Tide Breath** (leave a breath echo, or breathe along with one), **Lantern Hour** (a private
half hour before sleep) and **Raft Up** (hold paws so nobody drifts). Spec: `docs/specs/pet/pet-rituals.md`.

## Map

| Path | What |
|---|---|
| `App.tsx`, `ritual.tsx`, `query.ts` | routes, housekeeping, and what every screen shares (names, care toast, "Done") |
| `logic/` | pure and tested: `echo` (thumb to beats, playback clock), `lantern`, `carry` (the line for tomorrow), `night`, `params`, `phase` (in-step maths, ready for the live duet) |
| `content/` | every word, with a copy test for banned words and partner times |
| `data/` | `echoes` (the only synced collection), `prefs` (device only), `care`, `line` |
| `components/` | `EchoSwell`, `ThumbPad`, `LanternGarland`, `LanternRow`, `DozingStrip`, `NightStage`, `RaftScene` |
| `screens/` | one file per route, plus the settings and setup sheets |
| `e2e.play.mjs` | two phones: echo, ripple, Lantern Hour with a reload, what the server would hand the other phone, a raft that completes later, an echo kept offline. With `--unpaired`: every screen alone, also at 200% text |

## Data

- `pet-rituals.echoes`, shared: `{ v, by, at, beats, totalMs, cycles, note?, noteId?, input, ripples? }`. At most five per
  person; a sixth removes the oldest in the same batch. `at` is never shown.
- The line for tomorrow is a private care item of `pet-cove-kit` (`module: 'pet-rituals'`), one at a time.
- Everything else is device-local (`pet-rituals.*` prefs): lantern choices, tonight's lantern, echoes heard, ripples sent,
  the night whose Pearl was shown.

## Links in

`/?tool=lantern|raft|breath|duet`, with `item` (a care item for Lantern Hour) and `from` (a module id or an encoded
`/f/…` path, where "Done" returns). In development builds `fast=1` shortens the waits: an echo needs 8 seconds, and a lantern
minute lasts a second.

## Where it differs from the spec, and why

- `EchoSwell` draws only the water and the otters. The words, the phase bar and the seconds sit under the scene and are
  written through `onFrame`, so large text never covers an otter. It keeps the calm kit's otter sizes (172 and 148) rather
  than 132 and 108, so an echo and the pacer look like one sea.
- Carried lines are put away the day after they are ticked, not at the next visit: Today keeps its done row and "Undo".
- `Raft` places two otters itself for `open` and `theirs`, and draws the kelp around the sleeper: the otter kit's kelp
  pose keeps both paws in.
- Lantern Hour, Lullaby Count and Raft Up are night screens in both themes (`<Screen night>`). The calm kit's water is mixed
  for the app's theme only, so `rituals.css` repeats its night mixes for the lullaby
  (`docs/requests/pet-rituals--calm-night-screen.md`).
- Letting a recording go on purpose returns to the start without a remark; "more of a sigh" is only for one that ended
  too short. Leaving with the phone's own back button still logs what was breathed.
- "Finish here" stays disabled until the first breath, and Begin, Pause and Resume of an echo ignore a second tap within
  half a second: all of them share one spot on the screen.
- The breath menu's cards show an otter each; the spec has them as text only.
- With large text the recording screen puts its words below the pad, and the small picture on a Lantern Hour row goes, so
  that nothing the thumb needs is out of view at 360 px and 200%.
- When a soundscape is playing, the "out" state of Lantern Hour keeps its bar, so it can be stopped there.

## Known gaps

- Sound, vibration, the wake lock and the dimmed night light have not been tried on a real phone.
- Waiting out the real 30 and 90 minutes of a lantern is covered by unit tests and by the `fast=1` clock, not by hand.
- Chips are the UI kit's and cut a long label short with an ellipsis at 200% text (the lantern items in the setup sheet; the
  list under them shows the chosen three in full).

## Later

Live duet with thumb input and the in-step glow; paw squeeze; a reminder for Lantern Hour (needs a scheduled notice, see
`docs/requests/pet-rituals--scheduled-self-notice.md`); pinning a favourite echo; a two-person Unknot; other lantern lengths.
