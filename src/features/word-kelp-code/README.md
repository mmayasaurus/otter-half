# Kelp Code (`word-kelp-code`)

Each partner hides a 4, 5 or 6 letter word for the other to crack in ten guesses, whenever they have a minute. When
both boards are in, they open side by side. Spec: `docs/specs/word/word-kelp-code.md`.

## What is built

| File | Holds |
| --- | --- |
| `rules.ts`, `practice.ts`, `copy.ts` | All rules, solo practice and every line of text. Pure, unit-tested. |
| `game.ts` | The Match kit definition: one simultaneous step in which both boards close. |
| `store.ts` | Every document write, notice and reward; `Settler` and `Chores` do the background work. |
| `App.tsx` | Routes. `Lobby`, `HideWord`, `Crack` (with the wait), `Reveal`, `Practice` are the screens. |
| `parts.tsx`, `kelp.css` | The board with keyboard, and the module's own motion. |

Guesses are plain documents, `<matchId>.<seat>.<nn>`, so guessing never waits for the network. A board is finished when
those documents say so; `Settler` then hands it to the match, which keeps it sealed until the other one is in.

## Differences from the spec

- **Crack uses a plain `Screen`, not `MatchShell`** (spec 11.3 allows it). The shell shows when the partner is done, says
  that play needs a connection, and leaves too little room for the board at 360 x 640. "Call it off" in the menu resigns.
- **Notices** reuse the Match kit's keys (`turn:<id>`, `over:<id>`) so that ours replace the kit's, whose finish item names
  the winner. See `docs/requests/word-kelp-code--match-notices.md`.
- **Meter tiers**: `deep` follows the dictionary's `isDeepFind`, not "missing from the common list". Otherwise everyday
  plurals would be called deep finds.
- **Keyboard layout** is the word games' shared setting, not one of our own. The rules sheet, which includes the legend,
  opens once on the first board instead of a separate legend sheet.
- **Reveal** rows arrive 70 ms apart, not 350 ms: the reveal card brings the verdict in shortly after the curtain and has no
  hook to hold it back. The card's own "Done" button is the way back to the lobby. It also owns the sounds.
- **A washed-out word** is read from its seal (`unsealWord`) rather than by scanning the dictionary, so it needs neither.
- **History** shows a duel only after its reveal was watched, so the lobby gives nothing away. The head-to-head line comes
  from the platform and does count it.
- **A rematch of a rematch id that is already used** falls back to an ordinary invite, because its secrets are already open.

## Known gaps

- The kit's finish item can be seen for about 300 ms before ours replaces it, and its "has locked in a move" item stays.
- Sealing is casual by design: someone who reads the app's storage could work the word out.
- "Today's Tide Table" appears among the waiting actions only once that module is registered.

## Later

Other mark styles, longer words, themed hiding days, a shared album of the words you hid for each other.
