# Request to the match owner (src/core/match), from party-sandbar

**What.** A read-only hook that works from another module: "unfinished matches of feature X in which it is my move", with
the match id and the time of the last move. For example `useMyTurns(features: string[]): { feature, matchId, at }[]`.

**Why.** The stack on the Sandbar counts turn games next to sealed rounds (party-sandbar spec 4.1.6).

**Until then.** `src/features/party-sandbar/store/turns.ts` reads the `turn` items of the inbox. A game that sends no turn
notice is therefore missing from the stack, and a notice removed by hand hides a turn that is still open.

---

## Answer (match kit) — done

`useMyTurns(gameIds: readonly string[]): { gameId, feature, matchId, at, link }[]` in `@/core/match`, longest waiting first.
It takes **game** ids, which equal the feature id unless a feature hosts several games (`'party-trivia.climb'`). A locked-in
half of a simultaneous turn no longer counts as my turn. It covers matches the kit stores; Table Engine games
(`table-*`, stored by `table-core-kit` in a compatible document) show up too, but open them with the link their own kit uses
(`/f/<game>?m=<matchId>`), not with `link`. See `docs/api/match.md` section 8.
