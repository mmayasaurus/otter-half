# word-squid-ink: Squid Ink

Notes for each other, sealed in ink. One of you writes a sentence; a squid hides it under one of two seals; the other
solves it and gets the note. Spec: `docs/specs/word/word-squid-ink.md`.

- **Tideline:** guess letters while the tide climbs a beach. Seven misses and the sea keeps the note.
- **Cipher:** every letter is swapped for another. Nothing can be lost, only let go.

## Map

| File | Holds |
|---|---|
| `rules.ts`, `types.ts` | limits, `tideState`, guesses, the otter's letter, swaps and verdicts, documents |
| `seal.ts`, `cipher.ts`, `forecast.ts`, `cells.ts` | sealing, working a cipher, how hard a note is, what the paper shows |
| `solo.ts`, `data/lines.ts` | the 150 lines (loaded by the solo screens only), order and progress |
| `useNote.ts` | the shore: every note, its progress and gifts, swaps, finishing, rewards |
| `useSolo.ts`, `useDraft.ts`, `useActiveTime.ts` | a solo board, a private autosaved draft, time spent looking at a puzzle |
| `screens/` | `Lobby`, `Write`, `Note`, `Shelf`, `Swap`, `Solo` |
| `parts/` | `TidePlay` and `CipherPlay` (state and callbacks in, so notes and solo share them), `WriterView`, `EndCard`, drawing |
| `copy.ts` | every line of text |

## Data

`word-squid-ink.mail` and `.mail-secret` belong to `word-duo-kit`. The mail holds only what the solver may see: blanks,
salted letter hashes or the ciphertext, never the words, the key or a seed. `.progress` (one per note, written by the solver),
`.drafts` and `.solo` (private to their owner).

## Different from the spec, and why

- **The notice is sent by this module, not by the kit.** A link to the note needs its id, which exists only after `send`.
  It uses the kit's own key, so the kit still clears it when the note is opened.
- **Taken keys speak.** Pressing a plain letter that is already settled elsewhere says so instead of doing nothing.
- **Word ideas** also work when a letter was picked from the strip: they take the first word it is in that ideas can help with.
  They come from the kit's `familiar` tier, not `common`: `common` has no three-letter words and no "with" or "have", so
  the list said "no everyday word fits" for "the". The most frequent small words come first, because only six are shown.
- **"Every blank is full, but it isn't reading yet"** stays for as long as it is true, not once.
- **Extra fields:** `ProgressDoc.counted` (the Keystone counted this note), `SoloDoc.lost` and `done[].at` (which lines come round
  again), `DraftDoc.start` counts letters beyond the least the seal needs.
- **A swap folds once it is answered.** Until there is a second note the first is a plain note with its result in the open.
- **`word-squid-ink.seen`** (my setting) is when I last looked at a developed note of mine; the lobby announces later ones.
- **Dates** use the app's `formatDate`.
- **No "could not load" state** for notes: `useCollection` reports no error, it serves the cache and catches up. The
  solo lines, which are a separate file, do have one with "Try again".
- More files than listed in 11.1: `cells.ts`, `solo.ts`, `parts/common.tsx`, `parts/WordIdeas.tsx`.

## Known gaps

- `revealSecret` and "Take it back" need the server, so both wait for a connection and say so.
- A writer who never comes back online after a solve leaves the note's accents and the shelf text to the solver's own copy.

## Later (spec 11.5)

Number and glyph ciphers; keyword keys the couple choose; scheduled delivery; solving one note live with two cursors.

## Working on it

```bash
node scripts/check.mjs word-squid-ink
node scripts/play.mjs word-squid-ink      # two phones: a note, a gift, an answer, a swap, offline, solo
```
