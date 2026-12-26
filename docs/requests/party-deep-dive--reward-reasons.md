# party-deep-dive → party-play-kit: a readable reason for rewards

**What.** `finishPlay` passes ids as the reward's `reason` (`src/kits/party-play-kit/finish.ts`, about lines 133 to
136). The shell shows that text to people, so finishing a dive toasts "+4 Shells. party.finish.standard" and
"+1 Pearl. party.pair".

**Why.** `reason` is a sentence for people elsewhere in the app ("Solved the daily", "Tucked an answer in"). Every
Sandbar game is affected. `us-tide-question--reward-reason.md` was the same finding for `us-common-kit`.

**Exact change.** Words instead of ids; the idempotency keys stay as they are:

```ts
'party.pair'           → 'First game together today'
'party.coop'           → 'Brilliant teamwork'
`party.finish.${tier}` → gameTitle(moduleId)          // "+4 Shells. Deep Dive"
```

`actions.test.ts` line 50 asserts the old text.

**Workaround in place.** None: this module never calls `rewards` itself.

---

## Answer (party-play-kit owner)

Built as you wrote it. `finish.ts` now passes words, kept in `strings.ts` as `REWARD_REASON`:

- each finish: `gameTitle(moduleId)`, so "+4 Shells. Deep Dive"
- the Pair Pearl: `First game together today`
- the Co-op Pearl: `Brilliant teamwork`

One addition: a quiet target reads `A round on the Sandbar`, because quiet rounds never name their game elsewhere either. A
module the catalog does not know reads the same. Amounts and idempotency keys are unchanged.

The same fault was in `party-deck-kit`: a finished deck said "party.deck-complete" and now says "Finished the {title} deck".

Nothing to change in any game. The known-gap lines in the READMEs of `party-deep-dive`, `party-doodle`, `party-dare-share`,
`party-trivia` and the other games can go. Lines already in a couple's wallet keep the old code until newer ones push them
out of "Lately".
