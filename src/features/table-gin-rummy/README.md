# Gin Rummy (`table-gin-rummy`)

Ten cards each, draw one, let one go, and knock when what is left adds up to ten or less. By letter over days, or live when both of you are
at the table; practice against the Tide works without a connection. Spec: `docs/specs/table/table-gin-rummy.md`.

## Where things are

| File | What it holds |
|---|---|
| `showdown.ts` | Best grouping of a hand (remembered for the last 200 hands); who scores what after a knock, lay-offs included |
| `rules.ts` | `GinState`, moves, legal moves, deals, ends, the masked view of a seat, move text, reasons, log lines |
| `summary.ts` | The itemised sum, score lines, feats, the luck line |
| `grouping.ts` | My own arrangement, the strip's total, which knock the button proposes, the hand in words |
| `content.ts` | Every word, as data |
| `bot.ts`, `bot.worker.ts` | The Tide: it reads the masked view of its own seat and nothing else |
| `View.tsx`, `Strip.tsx` | Table, input, proposals |
| `playback.ts` | One commit as motion: draws, discards, the two raps, a showdown in steps, the opening deal |
| `ShowdownTable.tsx`, `HandPanel.tsx`, `LookBack.tsx` | Both hands face up; the panel between two hands; what has gone by |
| `demos.tsx` | The six pictures of the rules pages |
| `def.ts`, `App.tsx`, `feature.ts` | Wiring and manifest |
| `dev/` | Positions for the tests and a bench (`/src/features/table-gin-rummy/dev/demo.html`); never loaded by the app |

The module writes no documents and opens no channel: matches, turns, sealing, practice games, results, rewards, notifications and undo
belong to the table kits. My own arrangement never leaves the phone, because it would give melds away.

Changing `GinState`, the move text or a rule means raising `version` in `rules.ts`, which strands matches in progress. Prefer additions.
`limit` and `mult` are already in the state for the later variants.

## Checking it

```bash
node scripts/check.mjs table-gin-rummy
node scripts/play.mjs table-gin-rummy --w 360 --h 640
node scripts/play.mjs table-gin-rummy --theme dark
```

The scenario plays two whole hands with a plain player of its own, so it takes a few minutes.

## Where it differs from the spec

- **A second tap on the lifted card** is settled in the View, at least 350 ms after the first. The shell commits multi-step games by its
  button only (`docs/requests/table-gin-rummy--multistep-second-tap.md`). A discard that ends the hand, and every discard when "always
  confirm" is on, still needs **Lay it down**.
- **`base` stays in the masked view.** The kits scrub the seed themselves, and the headline needs it so that both phones choose the same one.
- **The strip has a sort button** next to **Arrange**, so that sorting does not need the arranging tray.
- **Off turn a lifted card** only stands up; the total does not change, because nothing is about to leave.
- **The opening deal gives way** after about a second when a move is already waiting to be shown.

## Known gaps

- In a two-row hand (eleven cards at 360 px) the kit draws the brackets of the back row across the front row's faces
  (`docs/requests/table-gin-rummy--back-row-brackets.md`).
- The three levels have been measured against each other, not against people, and not on a real phone.

## Later

Oklahoma (the first card sets the limit) · Straight Gin · big gin · club scoring · one phone, once the kits offer it · replaying a finished
hand with both sides open · knocking habits across matches, only when both agree.
