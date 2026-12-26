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
| `HowTo.tsx` | The rules sheet with its five small pictures. |
| `parts.tsx`, `kelp.css` | The board with keyboard, and the module's own motion. |
| `Widget.tsx` | The home card: the first thing that applies. |

Guesses are plain documents, `<matchId>.<seat>.<nn>`, so guessing never waits for the network. A board is finished when
those documents say so; `Settler` then hands it to the match, which keeps it sealed until the other one is in.

## Differences from the spec

- **Crack uses a plain `Screen`, not `MatchShell`.** The shell marks who still has to move, which would show that the
  partner is done, and it leaves too little room for the board at 360 x 640. "Call it off" in the menu resigns.
- **Notices** for a new duel and for the reveal are the Match kit's own items in our words (`notice` in `game.ts`), so
  nothing names the winner or tells that a partner is done. A called-off duel keeps the kit's wording. The kit tells only
  the partner of the phone that wrote the ending. That phone can be the first finisher's own, because `Settler` also runs
  in the lobby; `Chores` on the other phone then sends them the item.
- **The activity feed** hears of a duel once both have watched the reveal. The kit posts the winner as soon as the first has,
  and that post sits on the other one's Home, so `game.ts` turns it off and `tellFeed` in `store.ts` posts the result and
  the highlights. A draw is one post when in sync and none when both words got away.
- **Settings** show only the keyboard layout of the word games' shared section: calm mode and trace confirmation mean
  nothing here. The rules sheet, which includes the legend, opens once on the first board.
- **Reveal** rows arrive 70 ms apart, not 350 ms: the reveal card brings the verdict in shortly after the curtain and has no
  hook to hold it back. The card's own "Done" button is the way back to the lobby. It also owns the sounds.
- **A washed-out word** is read from its seal (`unsealWord`) rather than by scanning the dictionary, so it needs neither.
- **History** shows a duel only after its reveal was watched, so the lobby gives nothing away. The head-to-head line comes
  from the platform and does count it.
- **A rematch of a rematch id that is already used** falls back to an ordinary invite, because its secrets are already open.

## Known gaps

- Sealing is casual by design: someone who reads the app's storage could work the word out.
- When the phone's storage is very slow the kit can open the rules again for a returning player
  (`docs/requests/word-kelp-code--howto-loading.md`). One tap closes them.
- "Today's Tide Table" appears among the waiting actions only once that module is registered.

## Later

Count-only feedback, gift words with a note, Same Word (the app picks one for both), a "why this word" line at the reveal,
a best-of-three series over the lengths, 7-letter words, hint gifts, a page of hidden words in the Pocket.

## Trying it

`node scripts/play.mjs word-kelp-code` plays the main flow. The awkward corners (bad words, passing, a full plate, letting
go, calling off) are in a second scenario:
`node scripts/play.mjs word-kelp-code --file src/features/word-kelp-code/edges.play.mjs --theme dark --w 360 --h 640`.
