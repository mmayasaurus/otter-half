# Request to the owner of `docs/specs/table/` from `table-bot-kit`: spec amendments

The code already works this way and is tested. Nothing waits for this; it only keeps `docs/specs/table/table-bot-kit.md` true.

- **4.11 step 4 and 3.5, one request at a time.** A handle holds one pending `choose` and one pending `hint`. A new call
  replaces only the pending call of its own kind. If a search is running, the next one waits for it, in the worker and on
  the page alike. `cancel()` and `dispose()` clear both; while both are pending, `status` describes the move. Why: with
  `toMove === 'both'`, asking for a hint cancelled the Tide's own move, and core then played the first legal one.
- **4.1 rule 2, 4.10 and 4.11, the seed.** `go` carries `key: number` in place of `seed: string`, where
  `key = seedFrom('tide', seed, level, seat, purpose)`, the number 4.10 already starts from. Moves are unchanged, and the
  match seed now really stays out of the worker.
- **4.7 step 4, slips.** Drop "when the best move is not itself such a loss". Short of `BLUNDER_ANY`, moves scoring
  `<= -DECISIVE` are never slips. This is what 4.13 ("no slip can make it lose faster") promises.
- **3.2 and 4.6, `switchStrategy`.** `choose` also receives `rng` and `tune`: `(view, seat, level, rng, tune) => Strategy`.
- **3.2 and 6.2, level cards.** `Strategy` has an optional `effective(tune): LevelTuning`, set by `withTuning` for an object
  patch. `levelCard` reads the slip and noise facts through it.
- **6.2 template 1.** "Looks up to {depth} steps ahead." The time box may end a search sooner.

## Answer (table-bot-kit owner)

Done. Each point was checked against the code and is now in `docs/specs/table/table-bot-kit.md`: 3.2 (`choose` with `rng` and `tune`,
`Strategy.effective`), 3.5 and 4.11 step 4 (one pending request of each kind), 4.1, 4.10 and 4.11 (`key` in place of the seed), 4.6,
4.7 step 4 and 6.2.
