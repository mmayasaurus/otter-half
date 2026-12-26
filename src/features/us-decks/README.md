# us-decks — Lantern Decks

Decks of questions for an evening together. Pick a deck and a length, light the lantern, and talk: one phone on the
table is enough, and the other phone mirrors it by itself. Spec: `docs/specs/us/us-decks.md` (version 1 scope).

## What is where

| File | What it does |
|---|---|
| `session.ts` | Types, constants and every pure rule of a session: flame, cursor, depth preview, gate, log, totals |
| `shelf.ts`, `hearts.ts`, `readAloud.ts` | Tile states, heart groups and filters, how options are read out |
| `copy.ts` | All words and line banks |
| `store.ts` | The only file that touches `db`: reads, writes, `moment()` calls |
| `App.tsx` | Routes |
| `Shelf`, `Setup`, `SessionScreen` → `Player` / `Recap`, `RandomCard`, `CardView`, `Hearts`, `Settings` | The screens |
| `TalkOverlay.tsx`, `FinishSheet.tsx` | "We're talking" and blowing the lantern out |
| `useCards`, `useCouple`, `useSwipe`, `useWakeLock`, `useSaveForLater` | Fetching packs (and again when back online), who we are, gestures, screen lock, the two "save" items |
| `parts/` | Lantern art, flame row, heart row, arc strip, deck tiles, house rules, consent sheets |

Data: `us-decks.sessions` (one document per evening), `.hearts` (one per card and person), `.progress` (one per pack).
Cards themselves live in the prompt kit's deal documents; a session keeps a snapshot of each card that came up.

## Things to know before changing it

- **Both phones run the same session.** The cursor is written as an absolute index, never as "one further", so two
  people who tap Next together turn one card.
- **A phone stamps a card after three seconds on screen.** Stamps decide what the recap lists, and whether the finish
  sheet is needed (both phones stamped at least half of the cards: no sheet).
- **The shelf does not mount `useDeal`** for the lantern that is still glowing: that could swap cards behind the
  player's back. It reads `count` from the session instead.
- Sounds, moments and the celebration at the end belong to `useLanding` in `SessionScreen.tsx`. They run on each phone
  that had the player open when `endedAt` arrived, never when an old recap is opened.
- React mounts effects twice in development. `dwell()` ignores looks shorter than 0.2 s, or every random card
  would be marked as passed.

## Where this differs from the spec

- A session also stores `count` (how many cards were dealt), so that "Card 3 of 5" on the shelf is exact when a deck
  dealt fewer than planned.
- The recap covers cards whose topic is now switched off for the reader, or that were retired, with "Show me anyway".
- A session whose deal came back empty ends as `empty` and offers topics, writing and the shelf, not a recap.
- On a recap, both hearts can be lit only on the phone that hosted a one-phone evening. Anywhere else I light my own.
- "Look again" on an exhausted random pile draws once more, for the case that a topic was opened in the meantime.

## Known gaps

- The kit marks a whole deal as shown when it is dealt. Unreached cards are set to `passed` after a finish; a session
  nobody finishes keeps them as shown (`docs/requests/us-decks--mark-cards-when-shown.md`).
- Sessions hold pack cards only (`docs/requests/us-decks--custom-cards-in-sessions.md`).
- The Wake Lock is asked for where the browser has it. Nothing tells the couple when it does not.

## Later (spec 11.5)

Two phones mode, "In our own time" with sealed answers, scout line-ups, the Ours deck, completion lanterns
(`docs/requests/us-decks--list-prompts.md`), a full log screen, a home widget.

## Checks

```bash
node scripts/check.mjs us-decks
node scripts/play.mjs us-decks                                                       # phone B: 360 px, dark
node scripts/play.mjs us-decks --file src/features/us-decks/e2e.unpaired.play.mjs    # nobody has joined yet
```
