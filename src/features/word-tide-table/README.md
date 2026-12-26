# Tide Table (`word-tide-table`)

Three small puzzles a day, the same for both of you: **Code** (find a hidden word from letter marks), **Tangle**
(untangle seven letters) and **Stones** (cross from one word to another, one letter at a time). Results stay sealed
until you have both played, then you watch the two solves side by side and the day gets its tide.
Spec: `docs/specs/word/word-tide-table.md`.

## What is built

- **Today** (`/`): the three cards, the seal, the tease, three things to do while you wait, the reveal button, the
  tally, yesterday's shoreline, the strip of other word games.
- **Bites** (`/bite/:dayKey/:bite`, `/replay/:dayKey/:bite`, `/practice/:n/:bite`): one frame, three modes. Scored runs
  are stored after every action; replay and practice live in memory only and pay nothing.
- **Reveal** (`/reveal/:dayKey`), **Shoreline** (`/shore/:dayKey`), **Archive** (`/archive`), **Home widget**.
- A day is closed lazily: any phone that opens Today, the archive or a shoreline files its own line for past days and
  settles the tide of days you both finished.

## Where things are

| Path | What |
|------|------|
| `rules.ts`, `reducers.ts`, `generate.ts` | Pure logic with unit tests: scores, tides, results, one step of each bite, a day from a seed |
| `content.ts` | Every line, tease, tide and the fallback ladders |
| `store.ts` | Documents and hooks around them. `outcome.ts`: sealing, rewards, settling and closing days |
| `Today.tsx`, `Reveal.tsx`, `Shoreline.tsx`, `Archive.tsx`, `Bites.tsx` | Screens. `Bites.tsx` picks the mode and what comes next |
| `CodeBite.tsx`, `TangleBite.tsx`, `StonesBite.tsx`, `BiteFrame.tsx` | The bites and the frame around them |
| `Paths.tsx`, `art.tsx`, `Sheets.tsx`, `ways.ts`, `hub.ts` | Result drawings, pictures, sheets, ways onward, going back |

Data: `word-tide-table.daily` (tables, by the duo kit), `.sealed` (by the duo kit), `.progress`
(`<dayKey>.<memberId>`, private), `.days` (open day records), `.tally` (by the duo kit).

`data-tide-answer` on a bite holds the answer for the test scenario. It exists in development builds only.

## Deviations from the spec, and why

- `progress` has an extra `closedAt` (this phone has closed the day) and `days` an extra `pearls` (what the day paid),
  so a day is closed once and both reveals can show the same Pearls.
- The fallback ladders are our own 16, all in common words with the par checked by search. Some of the spec's examples
  used words outside the common list.
- The waiting panel is the kit's `SealedWaiting`, with the kit's headline.
- The tally is the kit's: it counts the day on which a table was settled, which can be later than the table's own day.
- Letter marks wash in with the kit's timing (110 ms a tile).
- A tease is written by the kit's `setTease`: a merge after a check, not a compare-and-set. Two devices of the same
  person sending at the same instant would keep the later one.
- `days` also has `paid` and `count`. A day is settled by one phone, which then pays it; if the app is closed in between,
  either phone makes the calls again a few seconds after it next sees the day (`payDay`). Their keys are shared, so nothing
  is paid or posted twice.
- Typing goes on while a guess's marks wash in: locking the keys for that moment lost the first letter of fast typists.
- `useGuide` in `Sheets.tsx` wraps the kit's `useHowTo`, which reopens the sheet when settings load slowly (request filed:
  `docs/requests/word-tide-table--howto-reopens-on-slow-start.md`).
- A late result stored in the day record loses its `null` bites (merge patches drop null keys). `storedResult` puts them
  back on reading; always go through it.

## Known gaps

- The sealed result is scrambled in a shared document, not locked by the server, as the spec says (honour system).
- `.days` and `.daily` grow by one small document a day and are loaded whole.

## Later (from the spec, not built)

Rotating extra bites, a weekly recap card, themed weeks, a personal-bests row in the archive, a hint gift for Code,
warmer/colder feedback for Stones, yearly sharding of `.days` and `.daily`, a shareable picture of the reveal.

## Checks

`node scripts/check.mjs word-tide-table` and `node scripts/play.mjs word-tide-table` (also with `--unpaired`,
`--reduced-motion`, `--theme dark --w 360`). Past days cannot be waited for, so the scenario seeds them.
A run that crosses 04:00 UTC (the Raft's rollover) fails half-way, because the day changes under it.
