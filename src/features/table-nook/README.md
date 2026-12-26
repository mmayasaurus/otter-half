# table-nook: The Driftwood Table

The hub of all table games: which ones there are, whose move it is, who won what, and a passport stamp for every game
finished together. Spec: `docs/specs/table/table-nook.md`. It grants nothing, sends nothing and posts nothing of its own.

## What is built (v1)

| Path | Screen |
|---|---|
| `/` | Shelf: your-move strip, four filters, tiles or list, hearts, game menu (⋮ or long press) |
| `/matches` | Quiet card, Your move, Their move, Back Shelf, Recently finished |
| `/records`, `/records/:gameId` | Overall line, one row per game with form marks, and a sheet per game |
| `/passport`, `/passport/:gameId` | One stamp per game, their arrival, and a sheet per stamp |

`?tab=shelf|matches|records|passport` is translated once; an address the hub does not have opens the Shelf.

| Folder | Holds |
|---|---|
| `logic/` | All rules, pure and tested: shelf, matches, quiet card, records, passport, addresses, and (for later) trophies, twist, draft, night |
| `data/` | `source.ts` (the only file that knows core's hooks and operations), `picks.ts` (my document), `useHub.ts` (everything the tabs show, derived once) |
| `content/` | `stamps.ts` (28 ports), `motifs.ts` (28 stamp pictures), `copy.ts` (every sentence) |
| `parts/`, `screens/` | What is drawn |

Data: `table-nook.picks/{memberId}`, written only by its member and only with `db.merge`. My settings: `table-nook.shelf`,
`table-nook.layout`, `table-nook.quietCards`. Matches and results belong to `table-core-kit`.

`e2e.play.mjs` plays real games of Four in a Row on two phones. `--unpaired` runs the scenario for one person alone.

## Where it differs from the spec, and why

- **Core's errors carry `reason`**, not `code`.
- **There is no `SHIPPED_PRESETS`.** The catalog now lists only presets their game really has, so the twist list reads the
  catalog and cannot go stale.
- **The 10-minute reference list is the catalog's of today**: some games were timed again after the spec was written. The
  rule (middle of the range) is unchanged; the test holds the full list.
- **One row of the trophy table contradicts the rules beside it** (`A A B A B B` with one hand-over). By "first to two" that
  line goes to B with two; the tests cover it and the order that does give the printed answer.
- **A list of two twists simply alternates.** The spec's swap at a cycle's edge would show one of them twice running there.
- **Dates use the app's own format** ("Dec 12, 2026"), like every other screen.
- **The heart and ⋮ buttons lie beside the tile's button**, not inside it: a button in a button is not valid HTML. The heart
  names its game through `aria-describedby`.
- **Results without a board** (real-time games, and those older than core keeps boards) open the game's lobby.
- **The stamp of a game needs a partner match**, because that is what core pays the stamp for. `STAMP_MODES` is the switch.

## Later (spec 11.6)

Trophies, Twist of the Week, Tonight's Table and series. For the first three the rules, copy and tests are here; the switches
in `config.ts` stay off until their screens exist. Series wait for `TABLE_CAPS.series`.

## Known gaps

- Us vs the Tide, One phone and real-time results are drawn from core's records and covered by unit tests, but no game offers
  those modes yet, so they were only seen with results written by hand.
- Two quiet weeks are played by dating a real match back; the "second quiet match, same day" rule is covered by unit tests only.
- Labels for screen readers are checked by name in the scenario and not yet by ear on a phone.
