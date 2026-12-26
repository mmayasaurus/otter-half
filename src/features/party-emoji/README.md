# Otterglyphs (`party-emoji`)

One of us spells a phrase in a handful of emoji, the other reads it back. Three guesses, found words fill in, a spare
emoji pops out after each miss. One shared run. Spec: `docs/specs/party/party-emoji.md`.

## What is built

All of v1 (spec 11.6):

- **Lobby**: run, glyphs waiting for me, results that came home, my glyphs out there, the open trade, a throwback from
  the shelf, settings.
- **Desk**: three phrases (worth 1, 2, 3) with one reroll, or a phrase of one's own; a keyboard of 300 emoji in tabs with
  search and recent keys; the emoji budget, barred emoji and up to two spares; preview. The desk is a private document,
  so it survives a reload. Offline, or with five glyphs floating, the glyph stays packed and leaves by itself.
- **Guess and watch**: blanks, found words, tries, spares, "Name them", "I'm stumped", take it back while untouched.
- **Result card**, the same on both phones: phrase, points, run, reward, Barnacle's version, stamp, heart (keepsake).
- **Trades** of one to three glyphs each, also launched by Moonpath, with a summary and the hand-back.
- **Shelf** by month with filters and "Your dialect"; **phrases in bottles**; topics to leave out.
- 400 phrases (140 easy, 140 medium, 120 hard) with bars, alternates and an example for each, linted by `content/content.test.ts`.

## Where things are

| Folder | What |
|---|---|
| `logic/` | pure rules with tests: judging, blanks, veil, the game, composing, totals, trades, throwback |
| `store/` | documents: `rounds` (the only file on the Match kit), `desk`, `shelf`, `trades`, `housekeeping`, `device` |
| `hooks/` | the desk, the partner's place, resting phrases, and the background work of every screen |
| `ui/`, `screens/` | the interface; `Desk` and `GuessPanel` serve single glyphs and trades alike |
| `content/` | phrases, keys, lines. Card ids are never reused; phrase packs load only for the desk |

Four rules hold it together:

1. **The phrase is veiled** (`logic/veil.ts`) in the match document, and so are the spares that are not out yet. This is
   an honour system against glances and spoilers, not encryption: someone with developer tools could undo it.
2. **A glyph counts once.** `settlePending` writes the shelf entry (`ifRev: 0`) and the totals in one batch. Nothing else
   writes the totals.
3. **A glyph pays each of us once.** `finishForMe` calls `finishPlay` when a member first sees the result.
4. **Judging is generous by vectors, not by feeling.** A surprise becomes a new row in `logic/guess.test.ts`; prefer an
   alternate on the card over a looser rule.

## Different from the spec, and why

- **Notices** use the Match kit's `notice` option, which did not exist when the spec was written, for our own wording.
  They never contain the phrase or the outcome.
- **`/s/:id`** also opens a trade: the link shape other launchers use.
- **The trade document** also stores the categories (`cats`) of a Moonpath launch, so both phones deal from the same ones.
- **A finished trade** stays for one day before housekeeping removes it, so that both can open its summary.
- **The value of an offered phrase** sits beside its category, not below the phrase: three cards fit a small phone.

## Known gaps

- Emoji are drawn by each phone's own font, so the two of us may see slightly different pictures. "Name them" helps.
- A crash between the payment and the "seen" mark shows a result as new once more. It never pays twice.

## Later

200 more phrases, challenge cards ("no faces today"), a movie-night pack, a timed live sprint, reactions from the maker
while watching, spelling the same phrase separately and comparing, seasonal key tabs.

## Checking it

```bash
node scripts/check.mjs party-emoji
node scripts/play.mjs party-emoji
```
