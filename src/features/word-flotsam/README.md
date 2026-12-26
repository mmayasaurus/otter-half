# Flotsam (`word-flotsam`)

Seven letters wash ashore: tap them into as many words as ninety seconds allow, and look for the *catch*, the word that
uses all seven. Spec: `docs/specs/word/word-flotsam.md`.

## What is built

Everything in the spec's "v1 core" and "v1 then" lists.

- **Rack race** in two styles: *Clash* (shared words cancel) and *Echo* (shared words count double for both), by
  **Ghost** (race a recorded run whenever you like) or **Live** (one countdown, live points and catch flag, never words).
- **Solo run**: rack after rack, three floats, clocks of 90 / 80 / 70 / 60 seconds, works offline; a calm variant
  without a clock; any timed rack of the last three runs on this phone can be sent to the partner as a ghost race.
- **Untangle**: the same ten scrambled words for both, fastest total wins, a skip costs 20 seconds.
- Sealed results, the haul reel, the catch card, every missed word, deep finds, vouching, one challenge per round,
  banking after 72 hours, records, history, typing on a hardware keyboard, settings, how-to, clean-up of old documents.

## How it fits together

| Where | What |
|-------|------|
| `logic/` | Pure rules with unit tests: racks, scoring, a haul, the Solo run, the ten knots, what documents mean for a screen |
| `hooks/rounds.ts` | Every write for shared rounds: create, seal, challenge, summarise, report once, bank |
| `hooks/solo.ts` | The end of a Solo run, and sending one of its racks |
| `hooks/useHalf.ts` | My half of a shared round (rack or Untangle): draft, clock, recovery, sealing, another phone being quicker |
| `hooks/useResult.ts`, `useReveal.ts` | What both result pages share: repairs, the reel once per phone, reports in order |
| `components/RackGame.tsx` | The beach every rack is played on, shared by Ghost, Live and Solo |
| `screens/` | One file per route, routed in `App.tsx` |
| `dev/demo.html` | Moments that take a while to reach by hand; see the list at the top of `demo.tsx` |

Collections: `word-flotsam.rounds`, `.runs`, `.solo`, `.records`. Letters, sealed entries and ghosts live in the duo
kit's own collections.

Things worth knowing before a change:

- The clock is my **run document**, not a timer. It never pauses; a reload reads it back. Words live in a local draft
  until the run is sealed. A Solo run lives on the phone alone until it ends.
- Reports of a revealed round send the keyed things first (rewards, stats, feed) and set `reported` last, so an app that
  closes half way starts over. Only the lifetime counters come after the flag. Events about the two of us are sent by the
  one phone whose id is in `pairReported`.
- After a write, move on with `useArrive`, not `nav.go`: it does nothing once the player has left the screen. Anything
  that acts on something being *absent* goes through `useSettled`.
- The number of common words per length is stored with the rack, so both phones draw the same tide chart.
- In development builds `window.__flotsam` and `window.__flotsamKnot` give answers away, and `/solo?clock=20` shortens
  Solo clocks. They are for `e2e.play.mjs` and do nothing in production builds.

## Where it differs from the spec, and why

- **Lifetime words and catches** are counted when a round is revealed or banked, not when it is sealed. The records are
  open to both, so counting earlier would tell the partner how a sealed round went.
- **Sending a Solo rack** makes several writes in order with the round document last, instead of one batch: the sealed
  entry and the ghost belong to the duo kit, which has no batch form. A failure half way leaves nothing visible.
  The round does not count its words and catches a second time.
- **A timed Solo rack can be let go** from the menu as well, not only a calm one. It costs a float, after a question.
- **Next rack** leads to the breather, which has its own button to go on: that is where points and missed words are.
- **Praise** uses this module's own lines instead of the kit's, which has no way to pass lines in.
- **Fresh shared racks** that nobody has played are listed under "For you" as well, so none is ever lost.
- **Banked rounds** show the words that got away: nobody is going to play them any more.
- **Extra fields**: `seenAt` and `fromSolo` on a run document; `best`, `words`, `swept`, `deep` and `reported` on a Solo
  summary.
- **The bucket** of found words is two rows high on a short phone and grows on a taller one.
- **Send as a challenge** sits inside the card with my result, above the "meanwhile" list, so it is on the first screen.
- **The live countdown** is the Live kit's lobby, with both otters in it; there is no second scene of our own.

## Known gaps

- A word list beyond roughly 220 words loses its cheapest words when it is sealed, to stay within the kit's limit of
  2,000 bytes. Ninety seconds do not get anywhere near it.
- Solo racks can be sent only from the phone they were played on, and only from its last three runs.
- The phones' own solutions decide which missed words are listed, so two different app versions may list slightly
  different ones. Scores never depend on it.

## Later (not in this build)

Jetsam (letters arriving one at a time into a shared pile), racks of six or eight letters, an untimed practice mode with
hints, sets of three racks, a daily rack, handicaps, a home-screen widget, a replay chart from both ghosts, free-text
challenges.
