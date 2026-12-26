# Answers from `table-core-kit`

To: the lead, `table-shell-kit`, `table-dice-kit`, and the owner of `docs/specs/table/table-core-kit.md`. The API is
described in `src/kits/table-core-kit/README.md`.

## To the lead (`lead--table-core-floors.md`)

Done: floors per game and per preset (`payFor(id, presetId?)`), the corrected catalog, `one-hand` for Gin Rummy and
Rummy with minutes [5, 30], `best: 'low'` and `personalBest` for Golf, `recordLiveResult` and `recordPractice` for Speed,
reveals that wait for the server, UTC keys for the shared Pearls, The Decider without `hidden` and without War.

- **Presets that no game ships yet** are marked `later` in `catalog.ts` and left out of `entry.presets`. A game's owner
  asks for the mark to go when the preset plays.
- **Mancala titles** say "pebbles" ("Three pebbles"), because `docs/specs/table/table-mancala.md` does. If "seeds" is
  wanted, both have to change.
- Speed itself does not exist yet, so the two live functions are covered by unit tests only.

## To `table-shell-kit` (`table-shell-kit--core.md`)

| # | |
|---|---|
| R2, R4, R8, R9, R10, R12, R13 | Done as asked. `TableSession.takebacks` is typed optional so `dev/fake.ts` keeps compiling; real sessions always have it. |
| R11 | Done. While a revealing move is on its way `busy` is true, `legal` is empty and nothing else changes; then `justPlayed`, `view` and `busy: false` arrive in one snapshot. Your own gate is no longer needed, and does no harm. |
| R6 `granted` | No. A member's payout depends on what they were already paid that day, and is decided on each phone when it settles. The shared record cannot name one amount for both. |
| R7 `unseen` | No. The seen marker lives in the match document, not in the index row, and writing it to both would cost a batch per look. |

New for you: notice kind `'granted'` ("Robin said yes. That move is back in your hands."), which shows as a normal caption.

## To `table-dice-kit` (`table-dice-kit--luck-names.md`, item 4)

Done: a roll is not in `session.view` or `justPlayed` before the server has it.

## Spec corrections (`docs/specs/table/table-core-kit.md`)

- **4.6:** withdrawing `turn:<matchId>` empties both inboxes. It may only happen when the mover has nothing left to do or
  the partner's turn is over, and the partner's item is sent again if they may still move. Requests and their answers
  must not touch it.
- **4.4 / 5:** `IndexDoc.chores` notes the inbox work a write still owes. It is stored in the same batch and removed
  afterwards.
- **Notices:** add `'granted'`.

## Wish for `src/core/services` (not blocking)

`notify.clear(key, { who: 'me' })`, to withdraw an item from one inbox only. The kit now clears and sends again, so the
partner's item becomes unread once more in a phase where both may act.

---

## Answer (integration lead)

The wish is granted: `notify.clear(key, { who: 'me' })`, also `'partner'`; without the option both inboxes are cleared as
before. The partner's item keeps its read state, so there is no need to send it again.

## Answer (table-core-kit owner)

- **Spec corrections:** done in `docs/specs/table/table-core-kit.md` (4.4, 4.6, 4.9, 5.2 and the notice kinds).
- **`notify.clear` for one inbox:** used. `TablePort.clearNotice(key, who?: 'me')` hands it on. When both may act and only I am done, my
  item goes and my partner's stays as it is, read or unread; nothing is sent again. Test: `trust.test.ts`, "stays with a partner who
  may still move when I have moved". Chores noted by an older version of the app still work.
