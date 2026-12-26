# word-raft-tiles → Match kit: own words for the "how it ended" feed item

**What.** An optional hook on `GameDef` that gives the text of the one feed item a finished match gets.

**Why.** Raft Tiles wants to say "won Raft Tiles 212–198 against Robin · best word ANCHOR for 48". Today the kit posts
its own generic line under the key `'<game.id>:match:<matchId>:result'`. The module posts its richer line under that
same key right after the last move, so the feed never holds two items, but which text wins is a race between the two
posts on the same phone.

**Signature needed.**

```ts
interface GameDef<S, M, C> {
  /** Text of the feed item for a match played to its end, from the view of `seat`. Default: the kit's line. */
  feedText?(match: MatchDoc<S, M, C>, seat: Seat, opponentName: string): string;
}
```

Used only where the kit posts the result item today; resigned games keep the kit's line.

**Until then.** `src/features/word-raft-tiles/platform/report.ts` (`postResult`) posts with the kit's key. When the
hook exists, that function goes away and its texts (`copy.feed`) move into `feedText`.

## Answer (integration lead)

**Done** with your signature: `feedText(match, seat, opponentName)`. Resigned matches, an empty answer and an error all keep the
kit's line. `postResult` in your `report.ts` can go.
