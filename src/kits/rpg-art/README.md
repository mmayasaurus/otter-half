# `rpg-art`: Hero and Gear Art

Draws the two Tenders, their gear, and the small pictures of the Adventure: item, skill, mark, crest, material and map
icons, and seven short effects. Everything is SVG and CSS in code. The kit stores nothing, syncs nothing, plays no sound
and makes no request.

```tsx
import { HeroFigure, HeroPair, ItemIcon, describeLook } from '@/kits/rpg-art';
```

Look at all of it: `node scripts/shot.mjs "/src/kits/rpg-art/dev/demo.html?only=pair,poses"`. Sections: `pair`, `poses`,
`faces`, `fur`, `small`, `worn`, `held`, `pairs`, `items`, `skills`, `marks`, `nodes`, `fx`. The page scrolls inside
itself, so use `--h 2400`, not `--full`.

## Figures

```ts
HeroFigure(p: { look: HeroLook; gearArt?: Id[]; pose?: Pose /* 'idle' */; expression?: Expression /* the pose's own */;
  size?: number /* 96, square */; facing?: 'left' | 'right' /* 'right' */; aura?: MarkId | 'tether'; title?: string;
  animate?: boolean /* true */; shadow?: boolean /* true */; className?: string })
HeroPortrait(p: { look; size?: number /* 44 */; ring?: string; expression?; gearArt?; title? })   // hats, collars, neck charms
HeroPair(p: { a: HeroLook; b: HeroLook; scene: PairScene; size?: number /* height, 120 */; gearA?; gearB?;
  expressions?: [Expression, Expression]; ids?: [MemberId, MemberId]; autoTrim?: boolean /* true */;
  tension?: number /* 'pulling': 0 slack .. 100 taut, 60 */; lit?: boolean; title?; animate? })
HeroSilhouette(p: { size?: number /* 96 */; title? })                       // "no Tender here yet"
HeroThumb(p: { look; gearArt?; size?: number /* 32 */; title? })            // still <img>, cached; for long lists
heroBitmap(look: HeroLook, gearArt: Id[], px: number): Promise<ImageBitmap> // for canvases, cached, box -2 -4 68 68
poseAnchor(pose: Pose, anchor: AnchorName, o?: { facing?: Facing; size?: number }): [number, number]
```

- Poses: `idle ready act guard cheer frazzled sit pull wave`. Expressions: `calm grin oops determined sleepy touched`.
- Pair scenes: `side-by-side`, `high-paw`, `pulling`, `one-holds` (`a` minds the line, `b` rests with a biscuit).
- `poseAnchor` answers in px of a figure of that `size`, or in units of the 64 box without one. Use it to tie a line to a
  paw: `poseAnchor('pull', 'handF', { size: 120 })`.
- `heroBitmap` draws the `idle` figure in the box `-2 -4 68 68`, so tall ears are not cut off: it is 6 percent smaller than
  a `HeroFigure` of the same size. A point `[x, y]` of `poseAnchor('idle', …)` without `size` lands at
  `[(x + 2) / 68 * px, (y + 4) / 68 * px]`.
- `act`, `guard` and `cheer` play their entrance when `pose` changes to them. To replay one, change the `key`.

```tsx
<HeroFigure look={me.look} gearArt={['gear-oar-plain', 'gear-scarf-trim']} pose="ready" aura="soaked" size={112}
  title={describeLook(me.look, { name: 'Mo', gearArt: ['gear-oar-plain', 'gear-scarf-trim'], pose: 'ready' })} />

const [first, second] = pairOrder(memberA, memberB, campaign.seats);
<HeroPair a={lookOf(first)} b={lookOf(second)} ids={[first.id, second.id]} scene="pulling" tension={pull} lit={pull === 100}
  title="Mo and Juniper hauling the line taut" />
```

## Icons and effects

```ts
ItemIcon(p: { baseId: Id; art?: Id; rarity?: Rarity; plus?: number /* 0..5 */; twin?: boolean; size?: number /* 48 */; title? })
SlotGlyph(p: { slot: Slot; size?: number /* 40 */; title? })
SkillIcon(p: { id: Id; size?: number /* 40 */; dim?: boolean; title? })          // id = SkillDef.icon
MarkIcon(p: { mark: MarkId; size?: number /* 20 */; hollow?: boolean; title? })  // hollow = "can be applied"
CallingCrest(p: { calling: CallingId; size?: number /* 40 */; title? })
MaterialIcon(p: { id: Id; size?: number /* 28 */; title? })                      // with or without 'mat-'
NodeGlyph(p: { kind: NodeKind; state: NodeState; size?: number /* 44 */; title? }) // ahead | next | here | done
Fx(p: { kind: FxKind; at?: [number, number] /* percent, [50, 50] */; size?: number /* 96 */; tone?: string; onDone?(): void })
```

```tsx
<ItemIcon baseId={item.baseId} art={base.art} rarity={item.rarity} plus={item.plus} twin={!!item.twinOf} title={base.name} />
<div className="relative">{hit > 0 && <Fx key={hit} kind="splash" at={[50, 40]} onDone={() => setHit(0)} />}</div>
```

`Fx` needs a positioned parent and plays once per mount. Length in ms: `splash` 420, `glow` 600, `spark` 360, `knot-undo`
520, `line-light` 900, `shell-crack` 480, `confetti` 1100. `onDone` comes 30 ms later, once, never after unmount (260 ms
with reduced motion, where one still picture shows and fades).

## Looks (pure functions)

```ts
KIN: readonly KinDef[]                        // six rows; offer only the ones with available: true (otter, hare, heron)
FUR_PALETTES: readonly FurPalette[]           // 12;  TRIM_SWATCHES: readonly string[]  // 8
normalizeLook(raw: unknown): HeroLook         // accepts anything, never throws
randomLook(seed: string): HeroLook
lookFromIdentity(member: { color: string }, seed: string): HeroLook
withKin(look, kin: KinId): HeroLook           // 2nd ears stay 2nd ears
withPalette(look, paletteId: Id): HeroLook
describeLook(look, o?: { name?: string; gearArt?: Id[]; pose?: Pose }): string
colorDistance(hexA: string, hexB: string): number
pairContrast(a, b): { main: number; trim: number; ok: boolean }
suggestTrimSwap(mine, theirs): HeroLook | null   // null when the pair already reads as two
pairOrder(m1, m2, seats?: { a: MemberId; b: MemberId | null }): [T, T]   // left to right
```

```ts
describeLook(look, { name: 'Mo', gearArt: ['gear-scarf-kelp', 'gear-oar-plain'], pose: 'ready' })
// "Mo, an otter Tender with river brown fur and teal trim, wearing a kelp scarf, carrying a plain oar; ready to go."
lookFromIdentity({ color: '#0F5F5C' }, memberId).palette   // { main: '#14625F', accent: '#CAF1EE', trim: '#E28DAD' }
```

## Art ids

`ART_IDS` (sorted, 396), `ART_INDEX.gear | skill | material`, `ART_V`, `hasArt(id)`, `gearInfo(id)`.

| Kind | Form | Notes |
|---|---|---|
| gear | `gear-<shape>-<tint>` | 98. `ItemBaseDef.art`; its slot must be the item's slot (`gearInfo(id).slot`) |
| skill | `sk-<glyph>` or `sk-<glyph>-<calling>` | 252. `SkillDef.icon`. 20 glyphs are drawn; the rest show the open paw |
| other | `mat-` `mark-` `crest-` `node-` `fx-` `kin-` `pose-` | |

Tints: wood `plain tarred painted seaworn`; heaving line `hemp tarred dyed`; cloth `oat kelp coral ink mustard trim` (`trim`
follows the wearer); metal `brass pewter copper`; mementos `plain faded bright`. Ids are permanent: to retire one, add it
to `ALIASES` in `gear-index.ts`.

The kit owns no documents. `HeroLook` is saved by `rpg-save`; only its `palette` colours are ever drawn, `fur` is for the
creator's highlight.

## Do and do not

- Do put seat `a` on the left on both phones: use `pairOrder`. Do pass `ids` to `HeroPair`, so both phones agree on the trim.
- Do give a `title` when the picture carries meaning. Leave it out when text next to it says the same.
- Do use `HeroThumb` or `heroBitmap` when more than about eight figures are on screen.
- Do catch `heroBitmap` and draw `HeroFigure` instead. Do not `close()` its bitmap: it is shared. It stays
  valid while you hold it, even after the cache of 48 has moved on.
- Do not grey out, shrink or put to sleep a partner who is away.
- Do not size the pictures by CSS alone; pass `size`. Do not put a tap target on them; wrap them in your own button.
- Do not import from inside the kit. Everything public is in `index.ts`.

## Fallbacks

Nothing throws. Unknown Kin: otter. Unknown part: that Kin's first. Bad colour: the first palette's. Unknown pose or
expression: `idle`, `calm`. Unknown aura: none. A `tension` that is not a number: 60. Unknown gear: skipped on a figure, a wrapped parcel in `ItemIcon` (one console warning
per id in development). Unknown skill glyph: the open paw, in the right roundel if the id ends in a Calling. Unknown
material: a tied sack, 25 looks, no warning. A size that is not positive: the default.

## Deviations from the spec

Drawing, decided on screenshots:

- **Hands and tools.** `idle`, `ready`, `act` and `guard` hold the paw 3 to 6 units further out, with their own tool angles,
  because the listed values put the tool over the face. `cheer` and `wave` reach further out too. `poseAnchor` reports the
  real positions; `pull` is exactly as listed.
- **Raised arm.** In `cheer` and `wave` the near arm is drawn in the `arm-back` slot, behind the head, not over the face.
- **Stowed tools** lean at -40 degrees (-72 in `cheer`, under the raised arm), not 150, which hid them behind the body. A dropped tool lies in front of the feet
  at `(17, 60.4)`, in `tool-front`.
- **High-paw.** The two paws touch at `(56, 17)` instead of lying on the same point, which hid one of them; the heroes
  stand 3 units further apart, the paws are drawn over faces and beaks, and the sparkle sits just above.
- **Dark things in Night Cove.** Tarred, ink and dyed items get a pale rim on their card, and such tools get one in the
  paw of a lighter hero. The spec only gives a rim to dark fur.
- **Ear roots** are per Kin. The otter's head is wider and flatter than the example path; the heron's head scale is 86, not 90.
- **Item icons.** Scarves have no torso outline (it did not fit the frame). The Twin rings sit just above the pips.
- **Breathing and hopping** move all slots together, so gear never drifts off the body.
- **Extras:** jumpers and jackets have whole sleeves, not only cuffs; portraits have a background disc; the rope runs
  through the paws in `pulling`.

Code:

- **Budget.** Whole kit about 52 of 60 KB gzipped; figures, gear and icons are each under their limit. The "helpers 2 KB" line is
  not met: `look.ts`, `color.ts`, `types.ts` and `index.ts` are 6.8 KB of source. The tables and wording the spec asks for
  are 4 KB even minified. The test holds that group to 7 KB;
  `docs/requests/rpg-art--helpers-budget.md` asks for the spec to say so.
- **Bitmaps** that leave the cache are dropped, not `close()`d: a caller may still be drawing one.
- **The still `Fx` frame** fades through `element.animate`, not the stylesheet. Under reduced motion the platform cuts every
  CSS animation to nothing, so the picture was gone after one frame.
- **Shapes** have no stored `box`; tests measure the real outlines (`dev/measure.ts`). Kin share one file. Gear names and
  tints are in `gear-index.ts`, apart from the drawings, so text helpers do not load them.
- `resolveGearArt` is internal. `HeroFigureProps`, `HeroPairProps` and `HeroPortraitProps` are exported as well.
- `RpgArtGallery` takes an optional `only`.
- `lightkeeper` is `#A8620F` on light backgrounds, not `#D98A2B`, which was too pale for thin lines.
- The Night Cove rim uses a mix of `--oh-ink`: the dark `--oh-rim` is too faint to show an edge.

Not built, as the spec plans: stoat, seal, newt; 16 skill glyphs; the later gear, provision icons and seasonal trims.
`wave` ships with its arm wave already.
