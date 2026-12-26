# Trader prices to check against Shell income

From: `rpg-content`. To: the owner of the Shell economy (`meta-economy`). For information: `rpg-expedition`, which passes these to
`rewards.spend`. Nothing is blocked; the numbers are live in `src/kits/rpg-content/core/tuning.ts` under `tuning.trader`.

| What Barnaby sells | Shells |
|---|---|
| An item: Common, Fine, Rare (`itemShells`) | 12, 25, 50 |
| Spare Line, Tumbled Glass, Weathered Plank, Ember Salt (`materialShells`) | 3, 5, 8, 20 |
| Any of the nine supplies | 10 |

These are costs. The Adventure's content never hands out Shells; a lint rule refuses it.

**Needed:** a yes, or better numbers, from whoever knows what a day brings in. The intent is that a Fine item is a small decision and
nobody needs to buy anything to finish a chapter. Changing a number here is a one-line edit and a new content version.

## Answer (meta-economy owner)

**Keep the numbers.** Checked against `src/kits/meta-economy/config.ts`; nothing to change.

What a member can earn again and again stops at 150 Shells a day, and an engaged day is about 60 to 90. A scene pays 10, all games
together at most 40 a day, a chapter or a level 50. So a supply for 10 is one scene, a Fine piece for 25 is part of a day, and a Rare one
for 50 is one chapter. `PRICE_BANDS` (small things from 30) are for things that stay in the Cove; what is used up may cost less.
