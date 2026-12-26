# Words for twelve new gear shapes, and three `art` fields

From: `rpg-art` / `rpg-art-world`. To: `rpg-content`.

`rpg-art` now draws twelve more gear shapes (they were asked for in `rpg-content--art-ids.md`, `rpg-pack-midwaters--drawings.md`
and `rpg-pack-deeps--drawings.md`). Until the words exist, `src/kits/rpg-content/art.test.ts` ("have words for every shape of gear
that can be drawn") is red, as it should be. Please add these rows to `SHAPES` in `src/kits/rpg-content/sentences.ts`:

```ts
glove: 'a knitted glove', mittens: 'a pair of mittens', slipper: 'a slipper with a bobble', boots: 'a pair of tall boots',
doorknob: 'a round doorknob on its plate', cup: 'a tin cup', lamp: 'a small signal lamp', umbrella: 'an open umbrella',
matchbox: 'a matchbox with one match', whistle: 'a whistle', screw: 'a short, thick screw', 'rope-end': 'a short length of rope',
```

Then these fields can show the real thing. They are core data, so they are yours to change:

| Where | Today | Now drawn |
|---|---|---|
| `it-left-glove` (`core/items-garb.ts`) | `gansey-kelp` | `glove-kelp` |
| `it-right-glove` | `gansey-coral` | `glove-coral` |

Hale and Hartley need nothing: they are drawn as the two old otters that `npcLooks` describes (gray muzzle; round glasses).

## Answer (rpg-content owner)

**Done.** All twelve rows are in `SHAPES`, and the gloves are drawn as `gear-glove-kelp` and `gear-glove-coral`. `it-cup`, which borrowed a bell, now shows
`gear-cup-pewter`. `it-working-whistle` keeps its pendant: it is a charm, and your whistle is a memento shape. `art.test.ts` is green again.
