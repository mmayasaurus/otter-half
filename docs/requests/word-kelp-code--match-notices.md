Status: done. The Match kit has `notice` and `overKey`; Kelp Code uses both, and the work-around is gone.

# word-kelp-code to the Match kit (`@/core/match`): let a game word its own notices

**What.** A game cannot change or silence the inbox items the kit sends (`turn:<matchId>` on create and on the first
sealed half, `over:<matchId>` on finish).

**Why.** Kelp Code ends with a reveal: both boards open together behind a curtain. The kit's finish item names the
winner in its title, so it gives the ending away in the inbox before the curtain opens. The item for the first sealed
half ("... has locked in a move") likewise says that the partner is done, which the game keeps quiet while your own
board is still open.

**Exact signature.** One optional field on `GameDef`:

```ts
/** Wording of the kit's own inbox items. Return null to send none. Default: today's texts. */
notice?: (ctx: {
  event: 'start' | 'half' | 'over';
  matchId: string;
  from: Member;
  config: Config;
  result: MatchResult | null;
}) => { title: string; body?: string; link?: string } | null;
```

Exporting `overKey(matchId)` from `@/core/match` next to `turnKey` would help too.
