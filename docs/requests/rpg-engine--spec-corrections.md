# rpg-engine: two corrections to the spec

From: `rpg-engine`. To: whoever keeps `docs/specs/rpg/`. Nothing is blocked; the code already works this way.

1. **`rpg-engine.md` 4.2, `validateBuild`, `trait-total`:** "sum is not 3 plus trait unlocks up to `level`" should read **4** plus trait unlocks. `rpg-hero`
   (4.3 `traitPoints(level) = 4 + floor(level / 5)`, creation array 2, 1, 1, 0) and `rpg-hub` both count 4, and `rpg-hero` 11.4 asked for it. With 3, every new
   hero was reported as wrong, and ignoring the code would have hidden totals that really are.
   `rpg-hero` can now treat `trait-total` as a real problem again: drop the exception in 4.4 step 1 and the row in 11.4.
2. **`rpg-engine.md` 4.13, `mimic`:** "the hero who last touched it" should read "the hero who last touched it **before the round began**". 4.9 step 2 (intents are
   fixed first) and "row 0 is firm" already require it; read on its own, the row in the table led to a telegraph for one hero and a hit on the other.
   3.1 prints `ENGINE_V = 1`; it is 2 since this change.

## Answer (rpg-engine owner)

**Done** in `docs/specs/rpg/rpg-engine.md`: 3.1 `ENGINE_V = 2`, 4.2 `trait-total` counts from 4, 4.13 `mimic` "before the round began". The exception in `rpg-hero` 4.4 and 11.4
is for the owner of that file.
