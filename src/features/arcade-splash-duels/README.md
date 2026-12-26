# Splash Duels (`arcade-splash-duels`)

Six tiny timed games, called splashes, played on two phones as a live best of five, one after another as a gauntlet of
three, or against Pebble the pool otter. Spec: `docs/specs/arcade/arcade-splash-duels.md`.

## What is built

| Mode | Route | Notes |
|---|---|---|
| Lobby | `/` | Kit lobby, recent series, "Splashes we sit out", a sheet with other ways to play while the partner is away |
| Best of five | `/live` | Live series over the kit's versus link; a splash that is interrupted starts over on that phone only |
| Gauntlet | `/gauntlet`, `?daily=<raftDay>`, `?challenge=<id>` | Three splashes, one score; resume save after every splash |
| Practice | `/practice`, `/practice/:splashId` | Any splash against Pebble |
| Best of five with Pebble | `/practice/series` | Same cards as the live series; nothing is kept if it is left half-way |

Splashes: Quick Paws, Heave Ho, Number Nibbles, Thumb Type, Shell Count, Tide Order.

## How it is put together

- `logic/splashes/*.ts` are pure rules (`generate`, `init`, `step`, `settle`, `endsAt`, `progress`, `bot`); `splashes/*Play.tsx`
  are their pictures and only draw the state they are given. **A change to what `generate`, `step` or `settle` does needs a
  new `RULES_VERSION`**: challenges and dailies are replayed from a seed. Golden prompts pin this.
- `logic/judge.ts` folds a tape of taps into points. `ui/SplashRunner.tsx` owns the clock and the tape: intro, play, outro.
  An interrupted splash is a new `key` and a new seed, never a continued one.
- `data/useLiveSeries.ts` is the live series: who calls the lineup, attempts and wash-outs, my half document, the feed line.
- `logic/gauntlet.ts` and `logic/records.ts` hold the resume save, the result and the sealed bests. `logic/series.ts` merges
  the two halves of a series.
- `dev.autoplay.mjs` plays from what is on the screen. Only the browser scenario uses it.

To add a splash: rules file + picture, one line in each `splashes/index.ts`, a card in `content/cards.ts`, a how-to step,
its family in `logic/lineup.ts`, a golden prompt and hand tapes. It bumps `RULES_VERSION` if it joins the gauntlet.

Data, all `arcade-splash-duels.*`: `series/<sid>.<memberId>`, `records/<memberId>.<splashId>`, `prefs/<memberId>` (each
written by its owner only) and `saves/<memberId>.<slot>` (private). Scores, challenges, dailies, knots and rewards belong
to the arcade kit.

## Differences from the spec

- **Rules and pictures are separate files**, and `finish()` is `endsAt(prompt, state, ease)`: the runner asks when a splash
  is over instead of being told, so the judged length never depends on a frame.
- **The tide clock** is a full-width bar above the playfield, not part of the HUD row: it needs the length to be read
  out of the corner of an eye.
- **The lineup event carries the round's seed**, so one that arrives late cannot be taken for the next round's.
- **Live intro.** The kit draws its 3-2-1 over the middle of the screen, so the splash's name and verb sit above it and the
  score and comfort chips below.
- **Sealed bests.** A splash best set in a daily, a blind challenge or a gauntlet that may still become one is marked
  `sealed`; until it opens, the partner's phone shows the best from before. Otherwise the picker would give a sealed score away.
- **A lineup that comes after "go"** starts the splash 1.5 seconds later on that phone.
- **Heave Ho's swells** carry a foam bar with two rings that match the grip, exactly on the beat.
- **Gauntlet comfort** in a result is the gentlest level used, if someone changes it between splashes.

## Known gaps

- If the partner vanishes for good after I finished a live splash, the kit counts that one splash as a free gauntlet.
  Asked for in `docs/requests/arcade-splash-duels--link-solo-runs.md`.
- The pause sheet's leave text is the kit's: it says the score is not kept, although a gauntlet is picked up later.
- Nothing has been tried on a real phone: touch feel, the 120 Hz clock and Bluetooth lag of the beat tone are untested.

## Later

Next in the spec: Echo Shells, Pearl Catch, the same-phone sofa series and High Five. After that: a co-op gauntlet with
shared slips, your own words for Thumb Type, "winner picks the next splash", a rematch with the lineup reversed.
