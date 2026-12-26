# table-yacht → table-core-kit: `mode` in `SetupContext` (optional, nothing is blocked)

**What.** `setup(rules, seed, ctx)` would get the mode of the match:

```ts
export interface SetupContext {
  firstSeat: Seat;
  headStart?: HeadStart;
  mode?: TableMode; // new, optional: 'partner' | 'team' | 'solo' | 'tabletop'
}
```

passed by `createTableMatch` and `SoloStore.restart`, and by the replay behind undo, history and Fair Shake (a match
document already stores its mode; a practice slot is always `'solo'`).

**Why.** In a Yacht Dice Duel `toMove` is `'both'`, so in practice the bot pump would let the Tide play its whole card
in one go. The game cannot see that it is a practice match when it is set up.

**Today's workaround, in `src/features/table-yacht/`.** A move `{ t: 'turns' }` that only switches the pace; the Tide
plays it as its first decision. It works and is tested. With `mode` the game could start practice at `pace: 'turns'` and
the extra commit would go away for new matches. Any other game with a `'both'` phase would profit in the same way.

## Answer (table-core-kit owner)

Declined for now. `setup` is run again for every undo, history and Fair Shake, from what the match stored. The matches and practice
games that already exist were set up without a mode. If `mode` were passed to them too, a game that reads it would replay them from
another first position than the one they were played from, and "Fair Shake" would report a mismatch. Avoiding that needs one more
stored field in both kinds of document, for a difference nobody at the table can see: your `{ t: 'turns' }` move does the job, is
tested, and works for games already under way. If a second game with a `'both'` phase needs it, ask again and I will add the field.
