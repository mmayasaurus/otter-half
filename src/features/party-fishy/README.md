# Something Fishy (`party-fishy`)

Two bluffing games for two and one for one. **Fishy Facts**: a true oddity with a blank, a fake from each of you, three from
Barnacle the otter; find the truth. **Tall Tails**: two true stories and one fib, told on a category from the wheel, with fins
staked on the guess. **Barnacle's Catch**: three facts alone. Spec: `docs/specs/party/party-fishy.md`.

## What is built

All of the spec's v1 (section 11.6), and no Widget (the spec asks for none).

| Where | What |
| --- | --- |
| `content/` | 200 facts in nine packs, 60 tale categories, lines, tips; `sources.ts` says where each fact was looked up (read by the lint only, never shipped); `card.ts` builds cards from rows; `counts.ts` lets the lobby count without loading packs |
| `logic/` | plain functions, all unit-tested: `fake` (what counts as the truth in disguise, letter case), `lineup`, `score`, `flow` (which view a round is on), `tails` (the Match kit game and its views), `tallies` (what a finished round or set adds up to) |
| `decks.ts` | the two deck definitions; a fact is snapshotted into its round when dealt |
| `hooks/` | every write. `useTaleSecret` is the only place that plays a guess move: it reads the guess back from the sealed document first |
| `screens/`, `parts/` | the screens and their pieces |
| `testing/twoPhones.ts` | two phones in memory (private and sealed documents, offline), for `App.test.tsx` |

Fact `f` of a round of `n` owns write step `f` and pick step `n + f` of one play-kit session with per-step reveals. A line-up or a
reveal is only ever drawn from what the sealed hooks report as revealed.

## Browser scenarios

`node scripts/play.mjs party-fishy` plays spec 11.3. `--file src/features/party-fishy/scenarios/apart.play.mjs` plays acceptance
items 10, 15 and 16: two banked rounds, one phone offline at a time, one shared total, then a three-fact Moonpath step.

## Deviations from the spec

- **A round is over for me when *I* have finished it** (`ViewDoc.finishedAt`). Rule 0 of 4.5 read literally would send the second
  partner straight past reveals they have not seen, against section 2 and item 15(d).
- **`factsBucket` names the view that will really open**, so a row never promises something else.
- **One more verdict line**: I took one of Barnacle's, my partner took mine.
- **Extra stored fields**: `ViewDoc.finishedAt`, `TaleDraft.matchId`, `TailView.settledAt`, `TaleBook.by`, and optional details on
  the facts of a `RoundRecord`, so that looking back can draw a round without its session.
- **A short Tall Tails set** is chosen in the editor of the first tale ("One each"); the spec has the set but no control for it.
- **"Call off the set"** ends a set without a winner instead of resigning it.
- **The lobby has one more row**, "Your last tale came back", for a set that ended before its last teller saw the guess.
- **"New round" with a round of mine already open** opens that round.
- **Starting a catch tidies** my own finished catches older than 45 days.
- **The final of a set** has the Match kit's own button, "All games", not "Done".
- One nudge under a tale was reworded to keep a word this game never uses out of it; counts of one have singular copy.

## Known gaps

- Facts were checked against at least two references each as quoted in web search results; the pages were not opened one by one.

## Later (spec 11.6)

Facts written about yourselves, themed packs, 400 facts and 90 categories, a pocket tale, Tall Tails told aloud on one phone, "has
this changed?" replays, best bluffs on the keepsake shelf, a fourth house decoy, Barnacle's remarks on long-running totals.
