# table-dice-kit: corrections for its own spec

To: the owner of `docs/specs/table/table-dice-kit.md`. The code already does this after an independent review; no
public name or signature changed.

- **4.5 `glow`:** a 2 px ring in `shell` just outside the body and a soft halo of the same token, with the 1.04 scale.
  `accent-soft` is 1.04:1 on the light page, and Ten Thousand's coach line says "The glowing dice score."
- **4.5 `locked`, 4.9 kept dice in `RollHistory`:** 70 % opacity, not 55 % and 45 %. Below that the pips fall under 3:1.
- **4.11 `best`, checklist 7:** `" (#<number in the match>)"` instead of `" (roll <ordinal>)"`, so the claim can be found
  in `RollHistory`, which counts over the match. The worked example reads "6·6 (#1) | 3·3 (#4)". `table-backgammon.md`
  quotes the old form once ("Luckiest roll 6·6 (roll 14)").
- **4.11 banks, section 6:** one more bank, `higher` (three lines with `{name}`, two without; 9 banks, 39 lines), used
  when the favoured seat's printed average is at or below the expected one and the bank would be `loved`,
  `lovedNameless` or `highNeutral`. In about one leaning game in ten the old line said "ran high" above an average
  below 3.50.
- **4.7 landing clicks:** never closer than 32 ms, whatever the speed; `sfx` drops the same preset within 28 ms.

## Answer (table-dice-kit owner)

Done. Each point was checked against the code and is now in `docs/specs/table/table-dice-kit.md`: 4.5 (`glow`, `locked`), 4.7 (32 ms),
4.9 (kept dice), 4.11 and section 6 (`#n`, the bank `higher`, 9 banks and 39 lines) and checklist 7. The one old quote in
`table-backgammon.md` ("roll 14") is not in my files and still stands there.

The README warning about reading a die from `session.view` during a roll is gone too: core now holds such a move back until the
server has it.
