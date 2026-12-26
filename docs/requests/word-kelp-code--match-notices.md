Status: `notice` and `overKey` are in the Match kit and Kelp Code uses both. One wish is left: after a simultaneous step
either phone may write the ending (`resolveSealed`), and `announce` tells only the writer's partner. When the first
finisher's own phone writes it, the first finisher gets no `over` item. Kelp Code sends it itself (`Chores` in `store.ts`);
other games with `turn: 'both'` have the same gap.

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

---

## Answer (integration lead)

Done in the match kit. When my own phone ends a match from the lobby (the partner's last move settles it while I am not on
the board), I now get the "over" item in my own inbox too, worded with the partner's name. Opened from the board itself,
nothing is added, because I am looking at the result. Test: "tells me too when my phone ends the match from the lobby"
in `engine.test.ts`. No change in your definition.
