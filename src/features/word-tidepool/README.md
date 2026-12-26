# Tidepool (`word-tidepool`)

Trace words through touching letters on a 4×4 Pool or a 5×5 Lagoon. Spec: `docs/specs/word/word-tidepool.md`.

## What is built

Everything in the spec's "v1 core" and "v1 then" lists.

- **Versus** in two styles: *Clash* (shared words cancel) and *Echo* (shared words count double), as a single pool or
  best of three, by **Ghost** (race a recorded run whenever you like) or **Live** (one countdown, live raw scores).
- **Clear the Pool**: one shared net, one owner per word, stars at 40 / 60 / 80 %, a personal five-minute dive clock.
- **Practice**: timed or calm, works offline, can be sent to the partner as a ghost race.
- Sealed results, the reel, missed words drawn on the board, deep finds, vouching, banking after 72 hours, records,
  history, settings sheet, how-to, clean-up of old run documents.

## How it fits together

| Where | What |
|-------|------|
| `logic/` | Pure rules with unit tests: scoring, tracing, the round, co-op sums, what each document means for a screen |
| `hooks/boards.ts` | Every write for versus: create a set, seal a run, summarise, report once, bank |
| `hooks/usePool.ts` | Clear the Pool: claims, offline queue, dive clock, closing, reporting |
| `components/Table.tsx` | The playing surface shared by all modes |
| `components/Round.tsx` | One clocked (or calm) round of my own; used by versus and practice |
| `screens/` | One file per route, routed in `App.tsx` |

Collections (all prefixed `word-tidepool`): `.sets`, `.runs`, `.pools`, `.dips`, `.records`, and one `.found.<poolId>`
per open pool, emptied when it closes. Boards, sealed entries and ghosts live in the duo kit's own collections.

Things worth knowing before a change:

- The clock is my **run document**, not a timer. It never pauses; a reload reads it back. Words live in a local draft
  until the run is sealed.
- Deep finds of a versus round are shared only at the reveal. Sharing them earlier would give words away.
- Rewards are guarded by `reported` on my run or dip document through a compare-and-set, so they fire once and are
  tried again on the next visit when offline.
- My run and the set hear of a sealed board in one batch. If the app closes between the sealed entry and that batch, the
  board's result page finishes the job on the next visit (`finishSealing`).
- After a write, move on with `useArrive`, not `nav.go`: it does nothing once the player has left the screen, so a slow
  connection cannot pull anybody back.
- `loading` ends with the local cache, which can lag behind the server after a cold start. Anything that acts on
  something being *absent* (locked, not played, no such pool) goes through `useSettled`.
- Reports of a finished board (`reportBoard`, `reportPool`, `bankSet`) send the keyed things first (rewards, stats, feed)
  and set `reported` last, so an app that closes half way starts over. Only the word count comes after the flag.
- Rewards and "seen" wait until the reel is over; leaving in the middle of it means watching it next time.
- Notices use keys that end in the recipient's id: clearing a key clears it in both inboxes.
- In development builds `window.__tidepool.words(n)` returns common words of the board on screen. It is for
  `e2e.play.mjs` and is not in production builds.
- Two scenarios: `e2e.play.mjs` (practice offline, ghost race, live race, shared pool) and `e2e-extras.play.mjs` (best
  of three, a clock that ran out unseen, banking, vouching, a dropped phone, offline and calm shared pool). Run the
  second with `node scripts/play.mjs word-tidepool --keep --file src/features/word-tidepool/e2e-extras.play.mjs`.

## Where it differs from the spec, and why

- **"Send this pool"** makes several writes in order, with the set document last, instead of one batch: the sealed
  entry and the ghost belong to the duo kit, which has no batch form. A failure half way leaves nothing visible, and
  pressing the button again continues.
- **Very long word lists** (beyond about 170 words) are trimmed from the cheapest end to fit the kit's 2,000-byte limit
  for a sealed entry; times are rounded first.
- **Words of nine letters or more** are outside the loaded dictionary, so they are refused and cannot be vouched for:
  the kit reports them as too long, not as unknown.
- **"Still out there" and missed words** start at four letters, because the solver's common list does.
- **The letters being traced** appear below the grid, where the kit draws its confirm button.
- **Calm mode and "how-to seen"** use the word kits' shared settings, so they hold across all word games.
- **Live**: the otters do not peek over the rock during the countdown; that moment belongs to the Live kit's overlay.
- **Result pages** draw the longest missed word in place; any other word you tap is drawn on a small board held at the
  bottom of the screen until you put it away. One grid for both would hide half of a 360 px phone.
- **The empty lobby** also introduces the three styles, and `/new?style=clash|echo|coop` opens Setup with one picked.
- **A closing pool** sends no notice to a partner who is looking at that pool or at its result.

## Known gaps

- If the app closes inside a single `wordMoment` call, the kit's device ledger may already hold the key and the call is
  skipped next time (`docs/requests/word-tidepool--moment-ledger-order.md`).
- If it closes between the `reported` flag and the word count right after it, that board's words are missing from
  "Words you have netted" and the personal records.

## Later

Bonus cells, a daily Lagoon, handicaps, a home widget, a race replay chart, themed planted words, a longer dictionary,
and watching the partner's finger in a shared pool.
