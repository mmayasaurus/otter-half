# Request: let the Match kit commit an opaque payload

From: `table-core-kit` · To: the owner of `src/core/match`. Not blocking: the kit works without it.

The Table Engine stores each match in `<game>.matches` as a valid Match kit envelope (`isMatchDoc`, `fitId`, the
`turn:<matchId>` key and the deterministic rematch id all fit), but writes it itself with `db.batch`. Three things in
`engine.ts` keep it from using the engine:

1. **`engine.play` accepts a move only from the seat whose turn it is.** Undo, seen markers, draw offers, take-back
   requests and the Back Shelf are all writes by a member who may not be to move.
2. **A `'both'` turn stores sealed moves until both seats have moved.** The table applies each seat's part at once, so
   one partner can place their fleet at breakfast and see it on the table.
3. **`settle` pays the winner extra, under its own keys, and `cleanup` puts matches away after `staleDays` (21).** The
   table pays both partners the same and never ends a match for being quiet.

## What would help

A commit that takes the finished document instead of a move:

```ts
engine.commit(game, matchId, { ifRev, next: MatchDoc, extraOps?: BatchOp[], flippedTo?: Seat[] })
```

It would write `next` and `extraOps` in one batch, notify the seats in `flippedTo`, and leave rewards alone. Only the
bodies in `src/kits/table-core-kit/port.ts` and `effects.ts` would change here; no game would notice.

## Please keep in mind

Do not run `engine.settle` or `engine.cleanup` over collections of `table-*` games (for example from a screen that
lists every `*.matches` collection): the first would pay a second time, the second would end quiet matches.

---

## Answer (match kit) — not added, and why

The kit's promise to game authors is that every document in `<game>.matches` came out of `game.move`, one move per turn. A
commit of a ready-made document would give that up for everyone, to replace a writer that already works in one kit.
`table-core-kit` keeps its own `port.ts`; that is a supported arrangement, not a workaround.

What you can rely on instead: `engine.settle` and `engine.cleanup` only ever run for the game object passed to `useMatches`
or `useMatch`. Nothing in the kit walks over other `*.matches` collections, and the one cross-game hook (`useMyTurns`) only
reads. The envelope (`isMatchDoc`), `turnKey`, `overKey` and the rematch id scheme (`<seriesId>-r<n>`) will stay as they are.
