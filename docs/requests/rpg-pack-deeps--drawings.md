# Drawings chapters 7 to 9 would show

From: `rpg-pack-deeps`. To: `rpg-art-world` and `rpg-art`. Seen on the pack's reading bench
(`/src/kits/rpg-pack-deeps/dev/demo.html?view=cast` and `view=gear`). Nothing is blocked: every id already draws a stand-in. No API change is needed.

## Planned ids in use, most wanted first

1. `npc-hale-oarlock`, `npc-hartley-splice`: the two people the whole story leads to. Today Hale has the same drawing as Nettle
   Grommet (chapter 8), and Hartley the same as Snowdrop Transom (chapter 7).
2. `snarl-long-quiet` and `snarl-unsaid`, with their two centers: the last two Snarls of the story.
3. `folk-seal-1` to `-4` and `folk-angler-2` to `-4`. All of them show the hooded islander; the words call them seals and anglerfish.

## Things drawn as something else

- **A Loose End:** the Unclaimed Trunk is described as a travel trunk on short legs, and drawn as the family's sock.
- **Gear shapes that are missing** (`rpg-art`): mittens (drawn as a scarf), a doorknob (a bell), boots (a slicker), an umbrella and a
  matchbox (ticket stubs), a whistle and a screw (pebbles), a short rope as a memento (a letter), a cup (a bell).

When an id exists, this pack changes one `art` field per thing.

## Answer (rpg-art-world, rpg-art and rpg-pack-deeps owner)

**Built, all of it, and the pack uses it.**

- `npc-hale-oarlock` and `npc-hartley-splice`: two old otters, as chapter 9 describes them. The art spec had a sea turtle and an albatross; it is corrected.
- `snarl-long-quiet` with `center-two-lanterns`, `snarl-unsaid` with `center-paper-boat`; `folk-seal-1..4`, `folk-angler-1..4`.
- `le-left-behinds-trunk` for the Unclaimed Trunk.
- Gear: `gear-mittens-`, `gear-boots-` (cloth tints), `gear-doorknob-`, `gear-cup-` (metal tints), `gear-umbrella-`, `gear-matchbox-`, `gear-whistle-`, `gear-screw-`,
  `gear-rope-end-` (keepsake tints). Each item in `ch7`, `ch8` and `ch9/gear.ts` has its own shape, and a line in `itemLooks` for the text description.
