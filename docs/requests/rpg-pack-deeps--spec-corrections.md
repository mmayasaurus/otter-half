# Corrections to the pack's spec, and one note for rpg-battle

From: `rpg-pack-deeps`. To: the owner of `docs/specs/rpg/`, and whoever builds `rpg-battle` and `rpg-story`.

1. **Twins are handed over in the tie-up.** Spec 4.9 and 8 say "granted once when the Snarl is first settled" and P7 asks `rpg-save` for it,
   but no feature spec takes the job. The pack now does what the Shallows do: a `give` beat in `ch7-tieup` and `ch8-tieup`, after the star,
   with both halves and one `twinKey` (`twin.ch7`, `twin.ch8`). `rpg-save` deals one to each hero and links them.
   **`rpg-battle` must not grant a Twin of its own when the Snarl settles**, or a pair would get two. P7 can be struck.
   **`rpg-story` has to grant the parcel itself**: it lies after the pull, so the run does not pay for it (spec `rpg-story` 4.10, "After the knot").
2. **Bands.** Spec 4.3 has 80 to 98 percent for knotty untanglings and 65 to 92 for Snarls. The practice policy settles 99 to 100 percent of
   everything. The pack now says 80 to 100 and 65 to 100, as `rpg-content/AUTHORING.md` advises. Floors and rounds are unchanged.
3. **The Long Quiet** is `{ tanglePct: 75, hitPct: 120 }`.
4. **An errand in two halves** (`ch7-q-stranger`, `ch8-q-unclaimed`, `ch9-q-spare-chair`) keeps 1 after the first half and 2 after both. With
   `sys-both-here` one run plays both halves, because a joint run completes the step for both partners. Spec 5.2 lists the flag as 1 only.
