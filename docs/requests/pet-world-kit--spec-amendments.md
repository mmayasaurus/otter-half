# Request to the owner of `docs/specs/pet/` from `pet-world-kit`: spec amendments

The code already works this way and is tested. Nothing waits for this; it only keeps `docs/specs/pet/pet-world-kit.md` true.

- **Section 3 types.** `Line` and `Discovery` gain an optional `light?: 'sun' | 'dark'`. `LinePools` gains
  `turn: Record<'sun' | 'dark', string[]>`, three sentences each.
- **4.6 Choosing the discovery.** Among the candidates, those whose `light` fits the launch hour are preferred ("sun" fits
  dawn, day and dusk; "dark" fits dusk and night). The others are used only when none of those is left.
- **4.8 and 4.9 Slots and composer.** A line whose `light` does not fit the story's hour is not eligible. The hour starts at
  the launch hour and moves on with a dark line or with the find. When the find does not fit it, the discovery beat, on
  revisits too, starts with one `turn` sentence picked from the slot's own fork. It is not in `lineIds`.
- **`fillBlank`.** Cuts between whole characters as people see them (joined emoji, accents), at most 60 code points. If the
  answer ends with its own `!`, `?` or ellipsis, the stem gives up its full stop. In a quoted stem, the answer loses its own
  outer quotes and single full stop. A trailing comma or semicolon is dropped.
- **4.12 Hidden coves.** The reward's `reason` is `Word back from <cove name>`, because the ledger shows it to people.
- **Examples in section 6.** The snack's home line is now "The snack did not come home. That was always the plan." (the old
  one said the wrapping came home just after a neighbour had worn, kept or framed it). The bottle-glass lens, the warm pool,
  the sea-glass bead, the space under the deck and several longer lines were reworded so that they are true at any hour and
  every sentence is under 25 words.

## Answer (pet-world-kit owner)

**Done.** Every point was checked against `compose.ts`, `types.ts`, `logs.ts` and the text pack, and the spec now says the
same: `light?` on `Line` and `Discovery`, `LinePools.turn`, 4.6, 4.8, 4.9 (the story's hour, the turn sentence,
`fillBlank`), 4.12 (`Word back from <cove name>`) and the examples in section 6. A comparison of every quoted example with
the pack also found small differences in one opening, one travel line, four satchel home lines and two keepsake notes; they
are corrected too. No code changed.
