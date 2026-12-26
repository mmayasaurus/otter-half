# pet-cove: The Float

The home screen of the Cove (`/f/pet-cove`): both otters on the water, today's care, the evening paw hold, first
run, the map and the Cove's settings. Spec: `docs/specs/pet/pet-cove.md`. This module owns no numbers. Warmth,
tides, Pearl halves, Raft Up and sharing belong to `pet-cove-kit`; items and gifts to `pet-goods-kit`; otters to
`pet-otter-kit`; sky, tide and seasons to `pet-world-kit`.

## Where things are

| File | Holds |
|---|---|
| `App.tsx`, `Part.tsx`, `state.tsx` | routes and the entry rule; the lazily loaded screens; one context with both documents, the clock and the care toast |
| `homecoming.ts` | pure: is there something from a real voyage that I have not looked at? |
| `scene/` | `sceneModel.ts` (pure: poses, places, captions, spoken description), `Scene.tsx`, `useScene.ts`, drawn props |
| `FloatScreen.tsx`, `TodayPanel.tsx`, `QuickActions.tsx` | the Float itself |
| `OtterSheets.tsx`, `PocketTray.tsx`, `LowTideSheet.tsx`, `first/Back.tsx` | sheets, each one a route; `closeSheet.ts` closes them |
| `night.ts`, `RaftDock.tsx`, `MorningCard.tsx`, `Wave.tsx` | evening, morning, the wave |
| `paddle.ts` | every side effect of founding, the welcome parcel and the First Paddle |
| `first/` | first run; `firstRun.ts` is the pure state machine |
| `MapScreen.tsx`, `placeArt.tsx`, `SettingsScreen.tsx`, `Breathe.tsx` | the other screens |
| `strings.ts`, `content.ts` | all copy; `STRINGS` at the end of `strings.ts` is the flat record the repository's copy lint reads |

Data: `pet-cove.cove/main` (shared: who founded it, the welcome parcel) and `pet-cove.me/{memberId}` (private).

## Trying evening and morning (dev builds only)

`?clock=21:30` moves the clock the scene and the evening rules read; `&day=1` also moves the day, so the morning
after tonight can be opened tonight. Stored times and nights always use the real clock, and production ignores both.

## How a real voyage comes home

`pet-voyages` sets my whereabouts when a boat leaves and never sets them back, and the kit's `useWhereabouts` reads a
finished voyage as "home". Spec 3.4 and 4.2 want its owner to see "Back with something for you", so `homecoming.ts` puts
together what this phone may read: my own stored whereabouts, the note `pet-voyages` keeps in my inbox until I unpack
(`pet-voyages:back:<voyage>:<me>`), and its feed line. Tapping the otter, its pill or the quick action opens the voyage
and notes it in my private document (`voyageSeen`). The partner's phone always shows a finished voyage as home. A hook in
the kit would be the better place: `docs/requests/pet-cove--voyage-return.md`.

## Differences from the spec

- **Closing the app half-way through first run** brings a person back to the step they were on, until their otter has
  paddled off. "Skip for now" is the way out at every step.
- **The care toast of the tiny step waits for the Float**, because on a small phone it would lie over the two buttons of
  the paddle-off step.
- **Scene captions** also know hours and weathers they would contradict, and a more general line that is true as well
  comes up now and then instead of never.
- **A happy chirp** names the item in the note's body: the title has to fit the 36 characters of the copy lint.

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

- `homecoming.ts` depends on the key format of a `pet-voyages` inbox note until the kit offers a hook.
- `closeSheet.ts` dates from before the overlay layer was mended in core (`docs/requests/pet-cove--routed-sheets.md`). It
  still makes sure that closing a sheet never leaves the Float.
- The partner sheet falls back to the kit's own look for a partner who has not met their otter yet.

## Later (spec 4.8 to 4.11, not built)

The wrack-line find, neighbour visits as Tide Pool rewards, gentle currents (one invitation a day) and the
welcome-back current. `types.ts` reserves their fields; nothing writes them.
