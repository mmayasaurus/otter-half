# Trivia Tides (`party-trivia`)

General-knowledge questions for two. Spec: `docs/specs/party/party-trivia.md`.

| Mode | Where | How it runs |
| --- | --- | --- |
| **Daily Six** | `/s/daily-<day>` | One play-kit session per day, the same six for both, picked by `logic/daily.ts` from the Raft id and the day |
| **Duel leg** | `/s/<id>` | A play-kit session of seven questions and a tide-breaker, played whenever |
| **Live Duel** | `/r/<id>` | A Live kit room with sealed rounds; Brisk, Easy or No clock |
| **Climb** | `/climb/m/<id>` | A Match kit game: twelve steps, three ropes, two tools each |
| **Short Climb** | `/go/<blob>` to `/r/<id>` | The Climb rules in a room, launched from Moonpath |
| **Spar** | `/solo` | Against Barnacle; lives on this phone, works offline and before a partner joins |

`/history` lists finished games and the shared totals.

## Where things are

- `logic/`: every rule, pure and tested. `duel.ts` and `climb.ts` are the reducers, `score.ts` the results, `flow.ts` what a
  screen or lobby row shows next, `plan.ts` what a finished game writes and pays, `lint.ts` the content rules.
- `content/`: twelve files of 45 questions and `numbers.ts` with 60 tide-breakers, loaded when first needed. `decks.ts`
  turns them into four deck-kit decks (easy, medium, hard, numbers).
- `hooks/`: `useBank` is the only caller of `deal()`. `useFinish` is the only place that pays and counts; the
  `party-trivia.counted` document, created with `ifRev: 0`, makes sure a game is counted once.
- `testing/`: two phones and a server in memory, used by `App.test.tsx` to play whole games through the real screens.

## The question bank

### Rules for writing

- Timeless facts in our own words, with one defensible answer. No brands, no living people, nothing from a news cycle.
- Stem up to 140 characters, ending in a question mark; options up to 36; the answer is not the giveaway by its length.
- The payoff is one sentence of up to 160 characters worth repeating to someone, and it adds something to the answer.
- Ids are never renumbered or reused. A wording fix bumps `rev`; a change of meaning takes a new id. Bump `BANK_REV` in
  `content/index.ts` with every content change, so two phones on different versions are told apart.
- Mark anything that could move (a measured height, a federation's rule) with `slow`.
- `node scripts/check.mjs party-trivia` runs both lints over all 600.

### What has been checked, and what has not

`checked` on a row holds the two references that were compared and the day. It is present **only** where that
really happened. Today that is **16 of 600** items, compared through search results that quoted the pages.
Every other item was written from general knowledge and reviewed once more by another author, without references.
The two-reference check of the rest (spec 6.3, acceptance 18) is still to do. Until then the menu in the
corner of every payoff can take a doubtful question out of play ("not for us") or note it on this phone.

To check an item: find it in two independent references (an encyclopedia and a museum, society, university or official page),
fix the wording if either disagrees, then add `checked: ['A: … | B: …', 'YYYY-MM-DD']`. If good references disagree about
the answer, drop the question; that is why `tnu-0037` is missing.

## Differences from the spec

- **Daily Six offline.** The play kit opens a session with a fixed id only with the server's word, so today's six cannot be
  opened as a shared session without a connection. `OfflineDaily` plays the same six on this phone and `CarryDaily` hands the
  answers over once there is a line. If the session is already on the phone, it is simply played.
- **"Questions met"** counts the 540 regular questions; the tide-breakers have their own deck and are not in the line.
- **`verifiedOn` and `sourceNote` are optional**, for the reason above.
- **Deck counts.** The spec's per-file total is kept at 45, split 14 easy, 22 medium and 9 hard.

## Known gaps

- The reference check described above.
- The toast after a game shows the play kit's internal reason ("party.finish.quick"); asked for in
  `docs/requests/party-deep-dive--reward-reasons.md`.
- A daily question can turn up again in another mode: the calendar cannot ask the decks what has been seen (spec 4.3).

## Later

Questions the two of you write about yourselves; a staking variant; a closest-guess mode on the numbers file; per-category
tracking; a harder Barnacle; a bigger bank and a yearly re-check of `slow` items; marking daily questions as seen;
a one-phone Climb.
