# World Art (`rpg-art-world`)

Every drawing of the Adventure that is not a hero or gear: Loose Ends, Snarls, the cast and locals, the ten places,
the map of lit lines, the Kettle stop, the Ropewalk, the tie-up knot and Fray. SVG in code, flat shapes only, no
bitmaps. Import from `@/kits/rpg-art-world` and nowhere deeper. `WorldArtGallery` loads its own chunk, so players never
download it.

The kit draws what its props say. It stores nothing, syncs nothing, plays no sound, and uses no clock or dice of its
own, so two phones with the same props show the same picture.

```bash
node scripts/check.mjs rpg-art-world        # types and unit tests
node scripts/play.mjs rpg-art-world         # two phones on the contact sheet
node scripts/shot.mjs "/src/kits/rpg-art-world/dev/demo.html?view=map" --full
```

The contact sheet is `dev/demo.html` (it mounts `WorldArtGallery`, no sign-in). `?view=` is one of `ends fields snarls
cast locals places map camp mooring ropewalk fray pair`, `?theme=dark` forces the theme, and `?state=<json>` sets any
field of `GalleryState` in `Gallery.tsx`, for example `?state={"view":"Camp","away":"b"}`.

## Components

Every component also takes `ArtCommon`:

| Prop | Meaning |
|---|---|
| `title` | replaces the generated text description |
| `decorative` | `true`: hidden from screen readers. Use it when a visible label already says the same |
| `still` | `true`: no motion. For lists and thumbnails. One-shots become a short fade; callbacks still fire |
| `className` | on the root `<svg>` |

```tsx
<LooseEnd defId family tier mood marks? size?=96 art? name? tangle?=100 tug? seed? facing?='left' silhouette? onSettled? />
<SnarlFigure snarlId phase knots staggered? size?=300 windUpIn? settled? name? silhouette? onSettled? />
<SnarlCenter snarlId size?=72 />
<NpcPortrait npcId expression?='plain' size?=64 regionId? name? />
<RegionBackdrop regionId variant weather? />            // variant: 'map' | 'battle' | 'scene' | 'camp'
<WorldMap islands lines stars onIsland? lanterns?=1 litClock? onLitDone? />
<CampScene regionId a b? guests? kettle frayHolds? frayHoldsSeat?='b' me? aName? bName? />
<FrayMascot mood size?=64 side?='right' />
<RopewalkScene stations guests onStation? onGuest? highlight? />
<MooringKnot regionId ends lit? size?=240 onLit? />
<WorldArtGallery />
```

Prop types are exported as `LooseEndProps`, `SnarlFigureProps` and so on; the shapes inside them as `KnotView`,
`WorldMapIsland`, `WorldMapLine`, `WorldMapStar`.

### An untangling

```tsx
<div className="relative aspect-[3/2] overflow-hidden rounded-card">
  <RegionBackdrop regionId="greenhush" variant="battle" weather="drizzle" />
  <LooseEnd
    seed={unit.uid} defId={def.id} family={def.family} tier={def.tier} art={def.art} name={def.name}
    marks={unit.marks.map((m) => m.id)} tangle={Math.floor((unit.hp * 100) / unit.maxHp)}
    mood={unit.settled ? 'settled' : 'tangled'} tug={hits} onSettled={() => next()}
  />
</div>
```

- `mood`: `tangled`, `wary`, `winding-up`, `settling` (plays 1,200 ms, then `onSettled`), `settled`.
- `tangle` is the share of Tangle left, 0 to 100. The knot on the creature's head loosens with it.
- `tug`: change the number to play one wobble.
- `SnarlFigure.phase` is 0, 1 or 2 and shows 12, 8 or 4 outer pieces. `knots` are `{ need, untied, by? }`. Set `settled`
  for the end; `onSettled` fires after 900 ms.

### The map

```tsx
<WorldMap
  islands={[{ regionId: 'pebble-harbor', state: 'tied', flag: true }, { regionId: 'greenhush', state: 'current' }]}
  lines={MAIN_LINES.map((l) => ({ from: l.from, to: l.to, tied: l.index < 1, justLit: l.index === 0 && !seen }))}
  stars={campaign.stars.map((s, i) => ({ name: s.name, ...starSlot(i) }))}
  lanterns={partnerHere ? 2 : 1} litClock={{ at: tiedAt, now: now() }}
  onLitDone={(from, to) => markSeen(from, to)} onIsland={(id) => open(id)}
/>
```

- Give a new line both `tied: true` and `justLit: true`. Several play one after another, each 1,600 ms.
- `litClock` lines two phones up: opened less than 1,600 ms after `at`, the animation joins part-way; opened later, it
  plays in full. Both numbers are server time (`now()` from `@/core/sdk`).
- Record the line as seen in `onLitDone`. The map does not repeat a line while it is mounted, but a new mount with
  `justLit` still set plays it again.

- Ids come back in `onIsland` and `onLitDone` exactly as you wrote them, short or long.
- A name that is too wide is cut between letters, never inside an emoji. The full name stays in the description.

### One-shots

`onSettled`, `onLit` and `onLitDone` mean "the person on this phone has seen it". While the page is hidden (phone in a
pocket, another app in front) nothing plays and nothing is reported; it plays from the start when they are back. Put away
half-way, it starts over. Each fires once per showing, also when motion is switched off in the middle. So don't make the
rules of the game wait for them: use them for "seen" marks, sounds and moving the screen on. Endless loops hold still
while the page is hidden.

### A Kettle stop, a speaker, the tie-up

```tsx
<CampScene regionId="winterline" a={seatA.look} b={seatB.look} aName="Wren" bName="Mo" kettle="warming"
  guests={['dabble']} me="a" frayHolds={!partnerHere} frayHoldsSeat="b" />
<NpcPortrait npcId={npc.art} name={npc.name} expression="huffy" regionId="greenhush" size={72} />
<MooringKnot regionId="greenhush" ends={{ a: 40, b: 85 }} lit={tied} onLit={() => rpgSfx.lineLit()} />
```

Leave `b` out when there is no second hero yet. The camp fits a 3:2 frame.

### The Ropewalk

```tsx
<RopewalkScene stations={{ workbench: 2, hearth: 3 }} guests={['dabble']} onStation={(id) => open(id)} highlight="hearth" />
```

## Data and helpers

| Export | What it is |
|---|---|
| `AMBER`, `INK`, `PAPER`, `NIGHT_SEA`, `NIGHT_SKY` | the shared colours. Amber means "tied, warm or done" |
| `REGION_PALETTES` | region id to `{ a, b, c, amber, motif }` |
| `REGION_LABELS` | region id to its name |
| `islandFill(regionId)` | the lightest of a region's three colours |
| `WORLD_LAYOUT` | region id to `{ x, y, r }` in map units (360 by 460) |
| `MAIN_LINES` | nine `{ index, from, to }`; line `i` is lit by chapter `i` |
| `starSlot(i)` | one of ten places in the sky |
| `knotStage(tangle)` | 0 to 3: how tight the top-knot is |
| `WORLD_ART_IDS`, `WORLD_ART_PLANNED`, `hasWorldArt(id)` | 78 drawn ids, 24 planned ones |
| `describeLooseEnd`, `describeSnarl`, `describeNpc`, `describeBackdrop`, `describeWorldMap`, `describeCamp`, `describeFray`, `describeRopewalk` | the text each picture announces |

```ts
describeFray('asleep');                                   // 'Fray, a small rope-end, curled up asleep.'
describeLooseEnd({ family: 'squalls', mood: 'winding-up' }); // 'A Squall, winding up for something.'
islandFill('greenhush');                                  // '#E8C860'
knotStage(34);                                            // 2
```

### Art ids

| Pattern | Example |
|---|---|
| `le-<family>`, `le-<family>-<object>` | `le-ravels`, `le-left-behinds-mitten` |
| `snarl-<id>`, `center-<id>` | `snarl-rumor`, `center-true-words` |
| `npc-<castId>`, `folk-<species>-<1..4>` | `npc-dabble`, `folk-frog-2` |
| `region-…`, `weather-…`, `station-…` | `region-greenhush`, `weather-fog`, `station-hearth` |

Short and long forms both work in every prop (`dabble` or `npc-dabble`). `art-ids.lock.json` is append-only: a shipped id is
never renamed or dropped, and a new one is added to the lock in the same change.

Anything unknown or only planned draws a fallback instead of throwing: a grey-green Ravel, a rope Snarl, a hooded
islander, Pebble Harbor's colours. In development it says so once per id in the console.

## Do and don't

- Do put `RegionBackdrop` in a parent that is positioned and clips. It fills it.
- Do pass `still` in long lists. An animated Loose End runs two or three loops.
- Do pass `name`; it goes into the text description.
- Don't put a hit effect, a red flash or a shake on these figures. Nothing here is hurt.
- Don't pass an inline label and leave the picture undecorated: screen readers would hear it twice.
- Don't show how long someone has been away beside `CampScene`.

## Where it differs from the spec

- **Buttons only with a handler.** Islands, bays and visitors are `role="button"` when `onIsland`, `onStation` or
  `onGuest` is given. The picture is then `role="group"`, because a `role="img"` hides what is inside it. Without a
  handler it is one `role="img"`.
- **Late mounts.** `MooringKnot` mounted with `lit` and `SnarlFigure` mounted with `settled` play their ending and fire
  the callback once.
- **Snarl layout.** The rings are flattened (0.7) around (100, 72) so the figure fits its 4:3 box, and Knots stand 32
  units apart instead of 26 because their tabs and open ends touched.
- **Third camp visitor** sits at (131, 136), not (180, 118), where the kettle hid them.
- **The tie line at camp** runs to Fray's hands while Fray holds it.
- **Tied islands** keep their emblem a little higher, with the knot dot under it instead of on top of it.
- **The Overgrowth** has its lit window in a hut that shows between the fronds.
- **Anchors** in `families.ts` were tuned by eye; a few moved further than 3 units.
- **78 ids, not 73.** The five objects `rpg-content` already uses (umbrella, key, kettle, alarm, thinker) moved from the
  planned list to the drawn one, at its request (`docs/requests/rpg-content--art-ids.md`).
- **Tap areas** on the map and in the Ropewalk have a radius of 25 units, not 22, so they are 44 px on a 360 px phone.
- **Badges** stand higher than y 4 where a hat or top-knot needs the room; they may reach above the figure's box.
- **The Rumor and the Overgrowth** draw only their outer ring in as a wind-up nears. The inner one would cover the middle.
- **Animated properties.** Besides transform and opacity, a line being lit animates its dash offset, and the settled
  colour is a colour transition.
- **Rain and snow** fall in pairs, so a stormy field with a Snarl off balance stays within the 24 running loops.
- Ropewalk levels 4 and 5 show level 3's art with the right number of pips, as the spec asks for v1.

Not drawn yet (the spec's "later" list): Snarls 5 to 9 and their centres, Hale and Hartley, newt,
seal and angler locals, landmarks for regions 4 to 9, Ropewalk art for levels 4 and 5.
