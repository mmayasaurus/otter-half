# pet-cove: The Float

The home screen of the Cove (`/f/pet-cove`): both otters on the water, today's care, the evening paw hold, first
run, the map and the Cove's settings. Spec: `docs/specs/pet/pet-cove.md`. This module owns no numbers. Warmth,
tides, Pearl halves, Raft Up and sharing belong to `pet-cove-kit`; items and gifts to `pet-goods-kit`; otters to
`pet-otter-kit`; sky, tide and seasons to `pet-world-kit`.

## Where things are

| File | Holds |
|---|---|
| `App.tsx`, `state.tsx` | routes, the entry rule, one context with both documents, the clock and the care toast |
| `scene/` | `sceneModel.ts` (pure: poses, places, captions, spoken description), `Scene.tsx`, `useScene.ts`, drawn props |
| `FloatScreen.tsx`, `TodayPanel.tsx`, `QuickActions.tsx` | the Float itself |
| `OtterSheets.tsx`, `PocketTray.tsx`, `LowTideSheet.tsx`, `first/Back.tsx` | sheets, each one a route; `closeSheet.ts` closes them |
| `night.ts`, `RaftDock.tsx`, `MorningCard.tsx`, `Wave.tsx` | evening, morning, the wave |
| `paddle.ts` | every side effect of founding, the welcome parcel and the First Paddle |
| `first/` | first run; `firstRun.ts` is the pure state machine |
| `MapScreen.tsx`, `placeArt.tsx`, `SettingsScreen.tsx`, `Breathe.tsx` | the other screens |
| `strings.ts`, `content.ts` | all copy |

Data: `pet-cove.cove/main` (shared: who founded it, the welcome parcel) and `pet-cove.me/{memberId}` (private).

## Trying evening and morning (dev builds only)

`?clock=21:30` moves the clock the scene and the evening rules read; `&day=1` also moves the day, so the morning
after tonight can be opened tonight. Stored times and nights always use the real clock, and production ignores both.

## Differences from the spec

- **Evening starts at 20:00 by default** and a night ends at 05:00. The kit owns both values, and its
  `eveningHour` setting is used instead of a second one here.
- **Pearl spending and "our colours" are votes.** The kit reads "Open" only when both chose Open. The control shows
  my vote, a line shows what applies, and the partner gets a note only when the mode really changes.
- **My sky row** appears only when my sky is shared: `useSky` does not report a private one, so there is no "Only
  you" hint.
- **Ripples** render whatever `useRipples()` returns, which is nothing yet.
- **Low Tide** says "Just today", "3 days" and "A week" counting today, because the kit counts the end day in.
- **First run launches the paddle by itself** when the last step opens, which is what keeps it to four taps.
- **The wake** behind the paddling otter is drawn with SVG and CSS rather than a particle canvas.
- **Reward reasons are sentences** ("A first paddle") instead of the codes in spec 7: the app shows the reason to people
  on the Shells toast and in the purse. The keys are as specified.
- `&day=` next to `?clock=` is an addition, for the morning part of the two-phone run.

- **Interrupted hand-overs finish themselves.** "Keep it" and the welcome parcel mark themselves as opened, then hand
  the item over under a fixed key. If the app is closed in between, the next visit to the Float repeats the second
  step (`settleFirsts`, for a week), and the key keeps it to one item.
- **The water turns to night once I hold a paw**, even while the evening sky is still light.

## Known gaps

- A sheet opened by a route can be asked to close once too often by the UI kit's overlay layer. `closeSheet.ts` guards
  against it here; the request for the kit is `docs/requests/pet-cove--routed-sheets.md`.
- The partner sheet falls back to the kit's own look for a partner who has not met their otter yet.

## Later (spec 4.8 to 4.11, not built)

The wrack-line find, neighbour visits as Tide Pool rewards, gentle currents (one invitation a day) and the
welcome-back current. `types.ts` reserves their fields; nothing writes them.
