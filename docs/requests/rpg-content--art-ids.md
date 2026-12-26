# Pictures the Adventure's core data refers to

From: `rpg-content`. To: `rpg-art` and `rpg-art-world`. Made with `collectArtRefs(core, [fixture])`. Nothing is blocked: every reference is
either drawn or on your planned list, or falls back as your specs say.

## Planned ids in use (`rpg-art-world`)

They draw a stand-in today. In the order players meet them:

1. `le-left-behinds-umbrella`, `le-left-behinds-key`
2. `le-tin-things-kettle`, `le-tin-things-alarm`, `le-tin-things-thinker`
3. `npc-hale-oarlock`, `npc-hartley-splice` (not seen before chapter 9)

## Two shapes that do not exist (`rpg-art`)

There is no gear shape for gloves or for boots.

- `it-left-glove` and `it-right-glove` (a Twin: one on each hero) are drawn as ganseys for now. **Wanted:** a Garb shape
  `gear-glove-<tint>`, ideally readable as left or right when mirrored. We then change two `art` fields.
- The spec's "Boots With Opinions" became a hat for the same reason. A boot shape is not needed unless you like the idea.

## Not needed

`mat-…` ids for the 24 ingredients and supplies. They show the tied sack, as `rpg-art` 6.6 says.
