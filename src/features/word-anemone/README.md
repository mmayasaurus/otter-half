# Anemone (`word-anemone`)

One seven-letter ring a day, one shared list for the two of you. A heart letter that must be in every word, six
petals around it, seven ranks of tide to fill together. Spec: `docs/specs/word/word-anemone.md`.

## What is built

Everything in the spec's v1 scope, core and "then" tier.

- **Today** (`/`, `/words`, `/soundings`): the stored ring, tapping and hardware keyboard, optimistic claims with
  create-if-absent, dashed offline words, live partner finds, catch-up line, ranks with the joint King Tide and
  Brimming, deep finds and vouching, Soundings with two-letter starts, buds, the banner and the rollover dialog.
- **Day card** (`/day/:dayKey`), **Past rings** (`/archive`, `?tab=gifts`), **Replay** (`/replay/:dayKey`, this phone only).
- **Made-for-you rings**: `/make` and `/ring/:mailId` (recipient plays, maker watches).
- **Home widget**: documents only, no dictionary. It also hands over the word of a finished gift ring (`sweepMail`).

## Where things are

| Path | What |
|------|------|
| `logic/` | Pure rules with unit tests: ring choice, score and ranks, soundings, day summary, moments, buds, gifts |
| `data/` | Rank names, seeded lines, every string (`copy.ts`) |
| `hooks/claims.ts` | The claim queue: outlives screens, keeps offline words on the device, retries |
| `hooks/useBoard.ts` | One play board, shared by today, replay and gift rings |
| `hooks/useMoments.ts`, `report.ts` | Rewards, notices and feed posts, each once |
| `hooks/useDayClose.ts` | Lazy day summaries, late reports, tidying found documents after 30 days |
| `components/`, `anemone.css` | The ring, gauge, lists, sheets. All classes start with `wan-` |
| `screens/` | One file per screen |

Data: `word-anemone.daily` (rings, by the duo kit), `word-anemone.found.<ringKey>` (one document per word, id = word),
`word-anemone.me` (`<ringKey>.<memberId>`), `word-anemone.days` (summaries), `word-anemone.mail`. Ring keys are
`d.<dayKey>` and `c.<mailId>`. Drafts, petal order, "seen" marks, replays and the words of my own buds stay on the device.

## Choices the spec leaves open, and small deviations

- `required` is the puzzle kit's everyday list for the ring. A "full bloom" that counts for the day card is one of those.
- The ring index is the puzzle kit's `ringIndexAt`, asked for in `docs/requests/word-puzzle-kit--ring-days.md`: it walks
  sets of seven letters, so the same letters are more than a year apart. The spec's "cycle of P days" is gone with it.
- The how-to, words and soundings sheets are local state. `/words` and `/soundings` open the sheet and are then replaced
  by `/`, because a sheet already owns a history entry.
- The words sheet uses its own finder columns (bloom mark, "bud from"); A to Z is the kit's list.
- The archive begins at the founding day or the first stored ring, whichever is earlier: a Raft that changes its time
  zone may have played a day "before" it was founded.
- The day card shows the rank the day closed with, even if the Raft's members change later.
- `hooks/useGuide.ts` wraps the play kit's `useHowTo`, which can open the sheet again for a returning player on a slow
  start (`docs/requests/word-tide-table--howto-reopens-on-slow-start.md`). It can go once the kit waits by itself.
- A day is best-of material only once summarised, and only days from the last 30 are closed late.

## Checking it

```bash
node scripts/check.mjs word-anemone
node scripts/play.mjs word-anemone              # two phones on today's ring, up to King Tide
node scripts/play.mjs word-anemone --unpaired   # alone up to Spring Tide
# made-for-you rings, a real turn of the day (the test Raft changes zone), archive, replay, 360 and 430 px, dark
node scripts/play.mjs word-anemone --file src/features/word-anemone/e2e.rings.play.mjs
```

In development the play screen exposes `window.__anemone` (`letters`, `words(n)`, `bloom`, `deep`, `max`, `day`), and
`/day/<today>?preview=1` shows the card of the open day.

## Known gaps

- A bud's word is known only to the phone that left it. On another phone of the same person the strip shows two letters
  and a length, and typing the word takes the bud back.
- Words over 8 letters need the long dictionary, which loads after the first screen. Until then they can only be vouched for.
- The note and word of a given-up gift ring appear when the maker's phone next opens the app.

## Later (not in this build)

Half-ring mode, a weekly nine-letter ring, letter-pair petals, a "thinking" indicator, choosing the heart of a made
ring, sending one for a date, fair-play options.
