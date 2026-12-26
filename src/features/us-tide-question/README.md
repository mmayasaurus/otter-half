# us-tide-question — Tide Question

One question a day. Each partner answers alone, tucks the answer into a clamshell, and the two open together.
Spec: `docs/specs/us/us-tide-question.md`.

## What is where

| File | What it does |
|---|---|
| `model.ts` | Types, collection names, pair ids and attempts, refs, constants |
| `logic.ts` | Every pure rule: which question a day is about, phases, shelves, Pearl day, teaser, answers, search, widget |
| `deal.ts`, `updates.ts` | Choosing a question or a swap; the compare-and-set functions |
| `pairs.ts` | Both sides of a day, read across attempts |
| `store.ts` | Every write, plus notifications, rewards and keepsakes |
| `tide.tsx` | `TideProvider`: days, drafts, pairs, deck and connection, read once for all screens |
| `Caretaker.tsx` | Settles days after offline collisions, sets displaced answers aside, pairs days up |
| `DayPanel.tsx`, `phases/` | One day's question in each phase. Hands back content and footer, so Home and the day screen share it |
| `Home`, `Shore`, `History`, `Settings`, `Widget` | The screens and the Home card |
| `today.ts` | The line in Home's "Today" row. Part of the manifest, so it stays tiny |

Data: `us-tide-question.days` (shared), `.answers` (only through `us-seal-kit`), `.drafts` (private to its author).

## Things to know before changing it

- The functions in `updates.ts` return `undefined` for "leave it alone", which is also what `db.update` makes of it.
- **Drafts are always whole `db.set` writes with `private: true`.** The spec suggests `db.merge` for later
  patches, but a merge would keep fields of an older answer form and could create a draft without the flag.
- **Taking an answer back closes that pair for its author.** The next one goes to a later attempt (`-r`, `-r2`, …)
  and is readable at once. `sidesOf()` finds the live one.
- A mark without a `p` is not a mark: it is a late flag merged onto a mark that had been taken back.

## Where this differs from the spec

- **Open together** sits under the two clamshells, not in the sticky footer: the seal kit draws its own button.
- **The opening is skipped** when one of the answers was taken back and written again, or was sent ahead. The kit
  can only play it for two sealed answers in one pair, so a plain "Open together" button stands in.
- **Swap** uses the prompt kit's own card flip with a splash sound; there is no foam line. Offline, the swap button
  looks normal and explains itself when tapped, because the kit has no disabled look for it.
- The answer goes in without a second sheet when my partner has already answered; the button says what happens.
- Today's question can be set adrift, but it stays on Home until midnight with "Bring it back" beside it.
- An answer is thanked for once per question even if it is taken back and written again on another day
  (`paid` in the private draft).
- **Home's Today row** (`todayItem`) and the "Today's question" shortcut are not in this module's spec. Home's own
  contract (`docs/specs/meta/meta-home.md` 3.2) names them, and Home folds widgets away when there are many cards.
  With the invitation switched off the row only appears once I have answered.
- Rewards go through `moment()` in `us-common-kit`, which uses the platform's services.

## Later

Guess-first, Ask Jar and echoes (phase 2, spec 4.11 to 4.13). Photo and pick-many answers, a synced opening when
both phones are on the same day, the daily invitation as a push
(`docs/requests/us-tide-question--self-notification.md`), sharding by year.

## Checks

```bash
node scripts/check.mjs us-tide-question
node scripts/play.mjs us-tide-question          # phone B runs at 360 px in the dark theme
node scripts/play.mjs us-tide-question --file src/features/us-tide-question/zones.play.mjs             # two calendars, offline deal
node scripts/play.mjs us-tide-question --unpaired --file src/features/us-tide-question/solo.play.mjs   # nobody has joined yet
```
