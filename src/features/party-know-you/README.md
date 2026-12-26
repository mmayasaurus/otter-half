# Know Your Otter (`party-know-you`)

Both partners answer about themselves and guess each other, sealed until both are in. Everything revealed grows a
piece of coral on the **Discovery Reef**. There is no score. Spec: `docs/specs/party/party-know-you.md`.

## What is built

- **Both Ways** (an answer and a guess per question) and **About Us** (one answer each about the two of you). Quick dip
  of 2 or a round of 5; launches ask for 2 to 7.
- **Async** rounds that pop all at once, up to three banked; **live** rounds that pop question by question.
- "Something else" with a typed answer, notes, Skip, Not for us, silent set-aside of fenced or retired cards, a mutual
  switch for Swim cards, one follow-up with "Tell me later".
- The reef: ten areas as a drawn scene or a list, an area page, a detail sheet with "Return to the sea".
- "Ask me this" bottles, Sandbar quick starts and Moonpath launches, rewards, notices, feed, stats and keepsakes.
- 300 original cards: 240 about one person (nine files, one per area), 60 about the two.

## Where things are

| File | What it does |
|---|---|
| `types.ts`, `areas.ts`, `decks.ts` | Shapes and collection names; the ten areas and growth stages; both decks and `bottleToCard` |
| `rules.ts` | Pure rules: comparing, arranging, resolving, which view comes next, the follow-up, tiers, feed lines |
| `reef.ts` | Pure reef: what a result becomes, what one viewer may see, totals, growth, the 24 places per area |
| `commit.ts` | Every write: drafts, set-aside, coral, keepsakes, settling |
| `useRound.ts`, `useReef.ts`, `useStart.ts` | One round, the reef, and dealing, as hooks |
| `screens/`, `components/` | One file per screen; the coral drawings (`Coral.tsx`), scene, tile strip, card menu |
| `content/` | The cards. `make.ts` turns rows into cards; `content.test.ts` checks every one |

## Rules worth knowing before changing anything

- **The view is worked out, not stored.** `nextView` decides from the data; `holdView` keeps a person from being pulled
  out of an answer or a reveal. Leaving and returning always lands in the right place.
- **Exactly once, three ways.** Coral documents are the same whichever phone writes them. Keepsakes have a fixed id. Stats
  and the feed belong to whoever creates `party-know-you.rounds/<session>` first (`ifRev: 0`). None relies on another.
- **An older round never overwrites newer coral** (`at` is compared), and a removed piece leaves a marker so the other
  phone does not grow it again.
- **The reef never spoils a reveal.** Always read it through `useReef`, which hides rounds I have not watched.
- **Drafts are boxed** in a one-item array, because a merge patch would drop the `answer: null` of a skip.

## Differences from the spec

- **Live rounds open by themselves for whoever seals last.** The partner, already on the next question, gets a "Bubble
  ready" button. In async rounds the last sealer goes straight to the reveal; anyone sitting on the sealed screen gets
  "Ready to pop." and **Pop it**.
- **A live round sends no "floating" notice**, only the invitation. A launch sends none.
- **The second pace choice reads "Pop one by one"** instead of "Pop after each question", which does not fit at 360 px.
- **`party-play-kit` posts its own first-play feed line**, so the Raft's first round can show two lines in the feed.
- **A zero is left out of the totals line**: "4 in sync" rather than "0 new discoveries · 4 in sync".
- **Fresh coral also sprouts for whoever pops a round later.** The spec counts ten minutes from the reveal; a round watched
  on this phone in the last ten minutes counts too, so the second person sees it grow as well.
- **The rocks differ and carry a little seagrass**, so an empty reef is not a grid of the same stone.
- **Exit goes back** to where the round was opened from (lobby, reef or Sandbar); a cold link goes to the lobby.

## Known gaps

- The Shell and Pearl toasts show play-kit's internal reason ("party.finish.quick"). It needs a change in
  `party-play-kit`; asked for in `docs/requests/party-deep-dive--reward-reasons.md`.
- Bottles have no reef area of their own and grow in Favourites, as the spec's change list says.
- `fresh` growth from a later reveal is remembered until the app is closed, not across a restart.

## Later (not built, from the spec)

Re-asking old coral, a one-way "subject and guesser" mode, free-text questions, one-phone rounds (the kit's flag is off),
typed guesses, stamps on notes, a 7-question round on the lobby, bottles for About Us, a home widget, auto-advance.

## Testing

`node scripts/check.mjs party-know-you` runs the types, the rule and reef tests and the content lint.
`node scripts/play.mjs party-know-you` plays a sealed round with one phone away, a second banked round, both reveals,
the shared reef, a live round with a question set aside, a round dealt around a topic the partner left out, and a stage of
an evening (Moonpath launch) from the link to "Back to the evening".
