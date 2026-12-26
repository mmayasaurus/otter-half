# Stepping Stones (`word-stepping-stones`)

Cross a stream from one word to another by changing one letter at a time. Spec: `docs/specs/word/word-stepping-stones.md`.

## What is built

All of v1, core and second wave.

- **Solo**: three distances, 4 or 5 letters, offline once the dictionary is cached.
- **Relay**: one path, a stone each in turn, through the Match kit; one "Toss it back" each.
- **Versus**: the same crossing in secret, optional clock, sealed reveal, put away after a day.
- **Meet in the Middle**: two trails from opposite banks, no turns.
- **Made for You**: write both banks and a note; the check line shows par.
- **Gifted stones** in Versus and written crossings, and asking for one.
- The otter's ears, finish cards with the otter's crossing and the shortcut, lobby, history, settings, home card.

| File | What it holds |
| --- | --- |
| `rules.ts`, `generate.ts`, `meet.ts` | Pure rules, tested next to them |
| `game.ts` | The Relay for the Match kit |
| `store.ts` | Documents, notices, rewards, the `useStream` view |
| `keepers.tsx` | Background work: handing in results, confirming a meet, tidying up |
| `Board.tsx`, `parts.tsx`, `ss.css` | The board all modes share, and its drawings |
| `Finish.tsx` | The finish card |
| `Relay`, `Versus`, `Solo`, `Meet`, `Write`, `Mail`, `Lobby`, `NewCrossing` | Screens |
| `data/` | Fallback crossings and idea pairs |

`&pair=wave-sand` on `/new` and `/solo` fixes the banks. It works in development builds only.

## Deviations from the spec

- `flags` has one extra field, `doneAt`: the home card can then tell a finished Versus from an unplayed one without
  reading results.
- Versus and Meet rewards are asked for when a member watches the ending, not when the second result arrives, so the
  activity feed cannot give an ending away.
- "stepped back" announcements in a Relay do not name the word that was lifted: the match state no longer holds it.
- A Relay on the partner's turn uses its own "Meanwhile" list with the same three actions as `SealedWaiting`.
- The "Ask for a stone" button in Versus appears once the partner has finished. That they have finished is shown; how is not.
- On the finish card the otters hop or swim in a small scene of their own while the stones light up in order; they do not
  cross the chain itself. After "Toss it back" a pebble tumbles under the turn banner; the banner belongs to the Match
  kit and does not flip.

## Known limits

- The Match kit lists the 20 newest finished matches, so older relays leave the history. The tally keeps counting.
- Every Versus round keeps a small listener while the module is open. Fine for hundreds, worth a look at thousands.

## Later (spec 11.5)

Add-or-drop letters, six-letter crossings, the weekly long ladder, live polish for Meet, a crossing of the day, a Solo
hint, themes for written crossings, three stones per Relay turn.
