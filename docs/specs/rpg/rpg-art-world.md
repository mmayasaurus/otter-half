# `rpg-art-world` — World Art

Kind: kit · Size: L · Priority 1 · Depends on: `rpg-engine`, `rpg-art` · Lives in `src/kits/rpg-art-world/`

Read with `docs/specs/rpg/_overview.md` (sections 2.2, 5.5 and 8 are binding here). This spec makes the
sketch in overview 5.5 exact. Every prop it adds to that sketch is optional, so code written against the
sketch still compiles.

---

## 1. Summary and fantasy

This kit draws the world of the Gentle Latitudes: the Loose Ends you settle, the Snarls at the heart of each
island, the grumpy and lovable cast, ten islands' worth of backdrops, the Kettle stop where two bedrolls are
tied together, the Ropewalk you build up, the rope mascot Fray, and the night map whose amber lines are the
couple's trophy. Everything is flat SVG shapes drawn in code with a strict palette, so ten regions read at a
glance and the whole kit stays small.

For two people the point is a shared picture. Both phones draw exactly the same creature, camp and map from
the same shared state, the map only ever gains light, and when one partner is away the art shows their place
kept warm (Fray on the bedroll, a mug steaming) instead of an empty seat.

---

## 2. Modes and two-player model

The kit is presentational: props in, pixels and callbacks out. It reads no documents, opens no channels,
plays no sound and keeps no state beyond the animation it is currently playing.

**Same props, same picture.** Every choice the kit makes (blob outlines, motif scatter, idle phase, which
accessory a local wears) is derived from ids with `hash32` and `stream` from `rpg-engine`. Nothing uses
`Math.random` or the clock. Two phones given the same props draw the same shapes in the same places. Idle
loops may be out of phase between phones; one-shot animations can be aligned (below).

**Stable seats, not "me first".** Wherever two heroes appear (`CampScene`, `MooringKnot`), seats `a` and `b` are
`rpg-save`'s `campaign.seats` (`a` created the campaign), the same as in battles, on both phones. The optional `me` prop adds a
small amber ground tick under the viewer's own hero. A screenshot from either phone shows the same scene.

**What each partner sees**

| Situation | Partner here | Partner away |
|---|---|---|
| World map | Two lanterns on the boat at the current island (`lanterns={2}`) | One lantern. Nothing else changes. |
| Line just tied | Both phones play the 1.6 s lighting, aligned by `litClock` to within about 100 ms | The absent partner sees the same lighting once, the first time they open the map (the consumer keeps "seen" state; see section 5) |
| Kettle stop | Both heroes sit on their bedrolls, facing the fire | `frayHolds`: Fray sits on the absent hero's bedroll holding the line; a mug steams beside it |
| Untangling | Same Loose Ends, same Knot row, same order | Identical. Fray appears beside the absent hero (drawn by the battle screen with `FrayMascot mood="holding"`) |
| Tie-up pull | `MooringKnot` shows each end tightening separately from `ends.a` and `ends.b` | The present partner's end tightens; Fray's end follows it with a short lag (values supplied by `rpg-story`) |
| Ropewalk | Same stations, same visitors | Identical |

**Offline.** The kit is bundled code with no network use. Everything renders offline. It never shows a
spinner or an error state of its own; an unknown id renders a documented fallback (section 4.12).

**Turns, seals, private documents, channels.** None. Features own all of that. The kit only promises that a
prop change caused by a synced document produces the same visual change on both phones.

---

## 3. Public API

Public entry: `src/kits/rpg-art-world/index.tsx`. Consumers import only from `@/kits/rpg-art-world`.

### 3.1 Ids and shared types

```ts
import type { Id, MarkId, HeroLook } from '@/kits/rpg-engine';

export type RegionId = 'pebble-harbor' | 'greenhush' | 'the-mutterings' | 'tin-whistle-cliffs' | 'ledger-shoals'
  | 'emberglass-springs' | 'the-becalm' | 'winterline' | 'belowdecks' | 'the-first-mooring';
export type FamilyId = 'ravels' | 'left-behinds' | 'murmurs' | 'squalls' | 'clingers' | 'dawdles' | 'reruns' | 'tin-things';
export type SnarlArtId = 'harbor-knot' | 'overgrowth' | 'rumor' | 'return-to-sender' | 'misfile' | 'cold-shoulder'
  | 'rut' | 'long-quiet' | 'unsaid';
export type CastId = 'marigold-bilge' | 'dabble' | 'barnaby-crank' | 'oona-tack' | 'sorrel-quay'
  | 'postmaster-hawser' | 'bosun-thistle' | 'hale-oarlock' | 'hartley-splice';
export type FolkSpecies = 'urchin' | 'frog' | 'puffin' | 'gull' | 'crab' | 'newt' | 'seal' | 'angler' | 'turtle';
export type MotifId = 'pebbles' | 'fronds' | 'reeds' | 'bunting' | 'shelves' | 'steam' | 'ripples' | 'floes' | 'lamps' | 'roots';
export type WeatherId = 'fog' | 'drizzle' | 'gusts' | 'sunbreak' | 'flurry' | 'fireflies';
export type StationArtId = 'workbench' | 'galley' | 'chart-table' | 'glasshouse' | 'bunkroom' | 'hearth';
export type LooseEndMood = 'tangled' | 'wary' | 'winding-up' | 'settling' | 'settled';
export type NpcExpression = 'plain' | 'pleased' | 'huffy' | 'moved';
export type FrayMood = 'bouncy' | 'holding' | 'tangled' | 'proud' | 'asleep';

/** Accepted by every component. */
export interface ArtCommon {
  title?: string;        // replaces the generated text description
  decorative?: boolean;  // true: aria-hidden, no title (use when a visible label already says it)
  still?: boolean;       // true: no animation at all (lists, codex thumbnails). Reduced motion implies it for loops.
  className?: string;
}
```

Component props are typed `Id` (plain string) where the overview sketch says so; the unions above document
the values that have art. Unknown values fall back (section 4.12).

### 3.2 Components

```tsx
export function LooseEnd(p: ArtCommon & {
  defId: Id; family: Id; tier: 1 | 2 | 3 | 4; mood: LooseEndMood;
  marks?: MarkId[];            // badges above the head, at most 3 shown then "+n"
  size?: number;               // px, default 96
  art?: Id;                    // LooseEndDef.art; picks an object variant (section 4.2). Optional.
  name?: string;               // LooseEndDef.name, for the text description
  tangle?: number;             // 0..100 share of Tangle left; drives the top-knot stage. Default 100.
  tug?: number;                // change this number to play one friendly wobble (a round landed)
  seed?: string;               // unit uid; de-syncs idle loops of identical creatures. Default defId.
  facing?: 'left' | 'right';   // default 'left' (heroes stand on the left)
  silhouette?: boolean;        // flat undiscovered shape for the codex
  onSettled?(): void;          // fires once when the settling one-shot ends
}): JSX.Element;

export function SnarlFigure(p: ArtCommon & {
  snarlId: Id; phase: number;                         // 0-based index into SnarlDef.phases
  knots: { need: MarkId | 'any'; untied: boolean; by?: 'a' | 'b' | 'either' }[];
  staggered?: boolean; size?: number;                 // size = px width, default 300; height = size * 3 / 4
  windUpIn?: number;                                  // rounds until the wind-up lands; shows beads above the Knots
  settled?: boolean;                                  // final pose: tangle gone, centre object resting
  name?: string; silhouette?: boolean;
  onSettled?(): void;
}): JSX.Element;

export function SnarlCenter(p: ArtCommon & { snarlId: Id; size?: number }): JSX.Element;   // the centre object alone

export function NpcPortrait(p: ArtCommon & {
  npcId: Id;                    // a CastId, or an art id: 'npc-<castId>', 'folk-<species>-<1..4>', 'fray'
  expression?: NpcExpression;   // default 'plain'
  size?: number;                // px, default 64
  regionId?: Id;                // tints region-aware props (Barnaby's awning)
  name?: string;
}): JSX.Element;

export function RegionBackdrop(p: ArtCommon & {
  regionId: Id; variant: 'map' | 'battle' | 'scene' | 'camp'; weather?: Id;
}): JSX.Element;                // fills its positioned parent; decorative by default

export function WorldMap(p: ArtCommon & {
  islands: { regionId: Id; state: 'far' | 'reachable' | 'current' | 'tied'; flag?: boolean; name?: string }[];
  lines: { from: Id; to: Id; tied: boolean; justLit?: boolean }[];
  stars: { name: string; x: number; y: number }[];    // viewBox units; use starSlot()
  onIsland?(regionId: Id): void;
  lanterns?: 1 | 2;                                   // 2 when both partners are in the Adventure. Default 1.
  litClock?: { at: number; now: number };             // server ms the line was tied, and now(); aligns two phones
  onLitDone?(from: Id, to: Id): void;                 // once per justLit line, when its animation ends
}): JSX.Element;

export function CampScene(p: ArtCommon & {
  regionId: Id; a: HeroLook; b?: HeroLook; guests?: Id[];   // guests: npc ids, at most 3 drawn
  kettle: 'cold' | 'warming' | 'whistling'; frayHolds?: boolean;
  frayHoldsSeat?: 'a' | 'b';     // which hero is away when frayHolds is true. Default 'b'.
  me?: 'a' | 'b'; aName?: string; bName?: string;           // names feed the text description only
}): JSX.Element;

export function FrayMascot(p: ArtCommon & { mood: FrayMood; size?: number; side?: 'left' | 'right' }): JSX.Element;

export function RopewalkScene(p: ArtCommon & {
  stations: Record<string, number>;     // StationArtId -> level 1..5; a missing key reads as 1
  guests: Id[];                         // npc ids; at most 4 drawn
  onStation?(id: string): void; onGuest?(npcId: Id): void;
  highlight?: string;                   // one station id to pulse gently
}): JSX.Element;

export function MooringKnot(p: ArtCommon & {
  regionId: Id; ends: { a: number; b: number };       // each end's pull, 0..100
  lit?: boolean; size?: number;                       // px width, default 240
  onLit?(): void;
}): JSX.Element;

export function WorldArtGallery(): JSX.Element;       // QA page: every id in every state, light and dark
```

`MooringKnot`, `SnarlCenter` and `WorldArtGallery` are additions to the overview sketch. The first two are the
art the chapter 0 tie-up needs and that no other kit draws.

### 3.3 Data and pure helpers

```ts
export const AMBER = '#F2A93B';   // the one shared lantern amber
export const INK = '#26323B';     // outlines and eyes
export const PAPER = '#FBF3E0';   // sticker rim, labels on night scenes
export const NIGHT_SEA = '#0F3A44'; export const NIGHT_SKY = '#0B2430';

export const REGION_PALETTES: Record<Id, { a: string; b: string; c: string; amber: string; motif: Id }>;
export const REGION_LABELS: Record<RegionId, string>;                 // 'the-mutterings' -> 'The Mutterings'
export const WORLD_LAYOUT: Record<RegionId, { x: number; y: number; r: number }>;   // map viewBox units
export const MAIN_LINES: readonly { index: number; from: RegionId; to: RegionId }[]; // line i is lit by chapter i (0..8)
export function starSlot(chapterIndex: number): { x: number; y: number };            // 10 fixed sky slots
export function islandFill(regionId: Id): string;                     // the lightest of a, b, c

export const WORLD_ART_IDS: readonly Id[];        // drawn and shippable (section 4.11)
export const WORLD_ART_PLANNED: readonly Id[];    // specified here, not drawn yet
export function hasWorldArt(id: Id): boolean;

export function describeLooseEnd(p: { family: Id; mood: LooseEndMood; name?: string; marks?: MarkId[] }): string;
export function describeSnarl(p: { snarlId: Id; knots: { need: MarkId | 'any'; untied: boolean }[];
  staggered?: boolean; settled?: boolean; name?: string }): string;
export function describeNpc(p: { npcId: Id; expression?: NpcExpression; name?: string }): string;
export function describeBackdrop(p: { regionId: Id; weather?: Id }): string;
export function describeWorldMap(p: Pick<Parameters<typeof WorldMap>[0], 'islands' | 'lines' | 'stars'>): string;
export function describeCamp(p: { regionId: Id; kettle: string; guests?: Id[]; frayHolds?: boolean;
  frayHoldsSeat?: 'a' | 'b'; aName?: string; bName?: string; hasB: boolean }): string;
export function describeFray(mood: FrayMood): string;
export function describeRopewalk(p: { stations: Record<string, number>; guests: Id[] }): string;
```

### 3.4 Usage examples

```tsx
// rpg-battle: a row of Loose Ends over a battle backdrop
<div className="relative aspect-[3/2] overflow-hidden rounded-card">
  <RegionBackdrop regionId={region.id} variant="battle" weather={state.weather} />
  {foes.map((u) => {
    const def = index.looseEnd(u.defId);
    return (
      <LooseEnd key={u.uid} seed={u.uid} defId={def.id} family={def.family} tier={def.tier} art={def.art}
        name={def.name} marks={u.marks.map((m) => m.id)} tangle={Math.floor((u.hp * 100) / u.maxHp)}
        mood={u.settled ? 'settled' : settlingUid === u.uid ? 'settling' : windingUp(u) ? 'winding-up' : 'tangled'}
        tug={hitCount[u.uid]} onSettled={() => ackSettled(u.uid)} />
    );
  })}
</div>

// rpg-hub: the map of lit lines
const { campaign } = useCampaign();
<WorldMap
  islands={manifest.chapters.map((c) => ({ regionId: c.regionId, state: islandState(c, campaign) }))}
  lines={MAIN_LINES.map((l) => ({ from: l.from, to: l.to, tied: tiedIndex.has(l.index), justLit: unseen.has(l.index) }))}
  stars={campaign.stars.map((s, i) => ({ name: s.name, ...starSlot(i) }))}
  lanterns={partnerHere ? 2 : 1} litClock={lastTie && { at: lastTie.at, now: now() }}
  onLitDone={(from) => markSeen(from)} onIsland={(id) => nav.go('/island/' + id)} />

// rpg-campfire: the Kettle stop, partner away
<CampScene regionId={region.id} a={seatA.look} b={seatB.look} aName={seatA.name} bName={seatB.name}
  frayHolds={!partnerHere} frayHoldsSeat={partnerSeat} me={mySeat} guests={campGuests} kettle={kettleState} />

// rpg-story: a speaker, and the tie-up
<NpcPortrait npcId={npc.art} name={npc.name} expression="huffy" regionId={region.id} size={72} />
<MooringKnot regionId={region.id} ends={{ a: pull.a, b: pull.b }} lit={tied} onLit={() => rpgSfx.lineLit()} />
```

The kit plays no sound and triggers no haptics. Callbacks (`onSettled`, `onLitDone`, `onLit`) exist so that
features can time `rpgSfx` and `@/core/fx` to the art.

---

## 4. Rules and mechanics

### 4.1 House style (applies to every drawing)

1. **Flat shapes only.** No gradients, no `<filter>`, no `<mask>`, no bitmap, no `foreignObject`. Glow is two
   or three stacked translucent flat shapes. `clipPath` is allowed for backdrop cropping, with ids from `useId`.
2. **Sticker figures.** Every character (Loose End, Snarl part with eyes, cast member, Fray) is drawn as the
   same path three times at most: a `PAPER` rim (stroke 5, round joins), an `INK` outline (stroke 2), and the
   fill. The rim keeps figures readable on all ten regions, light or dark. Backdrops and props have no outline.
3. **Five colours per figure**: `INK`, `PAPER`, body, shade, detail. `shade = mix(body, INK, 22)`. When a
   Loose End is settled its detail colour becomes `AMBER`; no sixth colour is ever added. Mark badges and Knots
   are overlays and do not count.
4. **Eyes are two ink dots** (radius 2.2 in a 64 box). Moods and expressions change the dots, never add a mouth
   with teeth, tears, or bruises. Nothing is ever shown being hurt: no impact stars, no cracks appearing, no
   red flashes, no shrinking away from a blow.
5. **Amber is rationed.** `AMBER` appears only on: tied lines and their glow, lanterns and fire, the settled
   state of a Loose End, an untied Knot, Fray's whipping band, Hartley's lantern, the Mooring when lit, and
   the viewer's ground tick. If amber is on screen it means "tied, warm or done".
6. **One viewBox per component** (below). Shapes are path strings in shared maps so a repeated part costs
   bytes once. Recolour through CSS custom properties (`--rw-body`, `--rw-shade`, `--rw-detail`).
7. **Text inside art** (island and star labels, station names) uses `font-display`, `PAPER` on night scenes
   and `INK` on day scenes, minimum 9 units, and is repeated in the text description.

Mixing and luma are integer maths so tests are exact:
`mix(x, y, pct)` per channel = `floor((x * (100 - pct) + y * pct) / 100)`;
`luma(hex) = floor((299 * R + 587 * G + 114 * B) / 1000)` (0 to 255).

| Component | viewBox | Default size | Notes |
|---|---|---|---|
| `LooseEnd`, `NpcPortrait`, `FrayMascot` | 0 0 64 64 | 96 / 64 / 64 px | ground line y = 58 |
| `SnarlFigure` | 0 0 200 150 | 300 px wide | ground y = 132, Knot row y = 140 |
| `SnarlCenter` | 0 0 48 48 | 72 px | |
| `RegionBackdrop` map | 0 0 360 640 | fills parent | `preserveAspectRatio="xMidYMin slice"` |
| `RegionBackdrop` battle, scene, camp | 0 0 360 240 | fills parent | `xMidYMax slice` |
| `WorldMap` | 0 0 360 460 | width 100% | sky y 0 to 110, sea 110 to 460 |
| `CampScene` | 0 0 360 240 | width 100% | |
| `RopewalkScene` | 0 0 360 300 | width 100% | |
| `MooringKnot` | 0 0 240 120 | 240 px wide | |

### 4.2 `LooseEnd`

**Shared rig**, back to front: ground shadow (ellipse at y 59, `INK` at 18 percent opacity), body, detail,
tier mark, eyes, top-knot, mark badges. A family is one data record: body path(s), detail path(s), anchors.
Anchors below are starting values in the 64 box; tune by eye within 3 units and keep them in data.

| Family | Base shape | Construction | Eyes (x1, x2, y) | Top-knot | Tier mark | Hat |
|---|---|---|---|---|---|---|
| `ravels` | squiggle | one rope stroke, width 8, along `M22 54 C10 44 40 40 30 30 C22 22 40 18 42 12`; three short frayed strands at the top end | 26, 35, 36 | 42, 12 (its own end) | 30, 48 | 24, 27 |
| `left-behinds` | object on stick legs | object in x 18 to 46, y 14 to 44; two ink stick legs to y 57 with 4-unit feet | 28, 38, 28 | 40, 14 | 40, 38 | 30, 13 |
| `murmurs` | speech bubble | rounded rect x 12 to 52, y 14 to 44, radius 12, tail to (20, 54); three detail dots at y 37; floats | 26, 38, 28 | 44, 14 | 46, 38 | 24, 12 |
| `squalls` | cloud | four circles (r 9, 11, 10, 8) on a flat base at y 42; one ink brow across both eyes; three detail ticks under it; floats | 26, 38, 32 | 42, 17 | 48, 36 | 26, 18 |
| `clingers` | dome | half ellipse x 14 to 50, top y 26, base y 56; three detail ridge arcs | 27, 37, 42 | 38, 27 | 44, 48 | 28, 25 |
| `dawdles` | spiral shell | shell circle r 14 at (36, 34) with a detail spiral; soft foot slab x 14 to 50, y 48 to 57; head bump at the left | 17, 22, 45 (r 1.8) | 40, 20 | 46, 40 | 18, 38 |
| `reruns` | concentric rings | rings r 20 and r 13 (stroke 5) around a detail disc r 9 at (32, 34) | 29, 35, 34 | 44, 16 | 48, 48 | 32, 23 |
| `tin-things` | box with key or bell | box x 16 to 48, y 24 to 54, radius 4; wind-up key on the right side; three shade grille lines; two small feet | 26, 38, 36 | 24, 24 | 40, 48 | 38, 22 |

The Clinger keeps the two-dot rule and its "one stubborn eye": in `tangled`, `wary` and `winding-up` its right
eye is a short ink dash (a squint); both dots open when it settles.

**Object variants.** `left-behinds` and `tin-things` swap the object while the rig stays the same. The variant
comes from `art` (`le-left-behinds-mitten`), else from a small built-in `defId` table, else the family default.

| Family | Variants (default first) |
|---|---|
| `left-behinds` | `sock`, `mitten`, `key`, `umbrella` |
| `tin-things` | `windup` (key), `alarm` (bell on top), `thinker` (three small gears), `kettle` (spout and lid) |

Each object is one path of at most 14 commands plus at most two detail shapes.

**Tiers.** Each tier has exactly one mark and its own body colour (section 6.2). Marks are 9 by 9 units,
detail fill, ink stroke 1.5.

| Tier | Mark | Drawn as | Where |
|---|---|---|---|
| 1 | patch | a square turned 8 degrees with four stitch ticks | tier-mark anchor |
| 2 | bow | two triangles meeting at a dot | tier-mark anchor |
| 3 | tiny hat | a flat-brimmed cap, 10 units wide | hat anchor |
| 4 | crack | a three-segment zigzag seam drawn as a mended line (it reads as age, never as injury); it turns amber when settled | tier-mark anchor |

**Top-knot.** Every Loose End carries a small knot of line; its tightness shows how much Tangle is left, so
progress reads on the creature itself. Four stages in a 16 by 12 local box, all with the same command
structure (`M` plus three `C`) so they can be morphed by interpolating numbers:

| Stage | When (`tangle`) | Indicative path |
|---|---|---|
| K3 tight | 67 to 100 | `M2 10 C2 2 14 2 10 8 C7 12 3 6 8 4 C12 2 15 8 12 11` |
| K2 loose | 34 to 66 | `M2 10 C3 3 13 3 11 8 C9 11 5 8 8 5 C11 3 14 7 13 11` |
| K1 one loop | 1 to 33 | `M2 10 C4 4 12 4 11 8 C10 10 7 9 8 7 C10 5 13 7 14 10` |
| K0 undone | 0, or mood `settled` | `M2 9 C4 6 6 6 8 8 C10 10 11 10 12 8 C13 6 14 6 15 7` (amber tip dot at the end) |

`knotStage(tangle)` is exported for tests. A stage change morphs over 240 ms. Stroke 2.5 ink over stroke 5 paper.

**Moods**

| Mood | Eyes | Body | Loop |
|---|---|---|---|
| `tangled` | dots, each 0.5 toward the centre | upright | bob 1.5 units, 2.4 s; blink 120 ms every 4.2 s |
| `wary` | dots shifted 1.2 toward the heroes; a short flat brow over each | leans 5 degrees away | no bob; a side glance every 3 s |
| `winding-up` | dots r 2.8 | squash and stretch (scaleY 0.92 to 1.06, 440 ms); top-knot jitters 1 unit; three tick marks above; a Tin Thing's key turns | until the mood changes |
| `settling` | see one-shot below | | plays once |
| `settled` | closed upward arcs | relaxed, detail colour amber, top-knot K0 | breathing scale 1 to 1.03, 3.2 s |

**The settling one-shot** (1,200 ms; origin at the ground line):

| Time | What happens |
|---|---|
| 0 to 120 ms | The creature holds still; eyes widen to r 2.8 |
| 120 to 620 ms | The top-knot morphs from its current stage to K0, ease-out; one amber bead runs along it |
| 500 to 900 ms | Exhale: scaleX 1 to 1.07 and scaleY 1 to 0.94, then back to 1 with a small overshoot; at 560 ms the eyes become closed arcs; detail colour cross-fades to amber over 300 ms |
| 900 to 1,200 ms | Two small loose curls rise 6 units and fade |
| 1,200 ms | `onSettled()` fires once; the component holds the settled pose even while the prop still says `settling` |

Reduced motion or `still`: a 250 ms cross-fade to the settled pose, then `onSettled()`.

**`tug`**: when the number changes, play one 300 ms wobble (rotate 4 degrees each way, one blink). It is a
friendly jiggle, the same for every cause. It never plays during `settling` or `settled`.

**Marks**: up to three `MarkIcon`s from `rpg-art` (14 units) centred in a row at y 4; a fourth or more shows a
paper pill "+n". **`silhouette`**: body shape only, `INK` at 35 percent, no eyes, marks or animation.

### 4.3 `SnarlFigure`

A Snarl is repeated family shapes packed around a visible centre object. Layout in the 200 by 150 box: centre
object in a 44 by 44 box at (78, 52); twelve outer elements on two rings (radius 46 and 62 from (100, 74),
angles from `stream('snarl:' + snarlId)`); three of the outer elements carry eyes; a Knot row below.

**Phases.** Each Snarl has three art phases; `phase` values above 2 clamp. Outer elements shown: 12, 8, 4. When
`phase` increases, the removed elements loosen (their curves relax toward a wavy line), drift 14 units
outward and fade over 600 ms. They never snap, tear or fall. When `settled`, all outer elements are gone and
the centre object rests on the ground with a small amber glint; `onSettled` fires after the 900 ms exit.

**Knot row.** Up to four Knots, 18 units each, centred at y 140, spaced 26. A tied Knot is a closed rope loop
(ink stroke 2.5, paper rim) around the `MarkIcon` of the mark it needs; `any` shows a plain open ring instead.
An untied Knot is the loop opened into a relaxed curve with an amber tip and the mark icon at 40 percent
opacity. So Knots read by the shape inside them and by open versus closed, never by colour alone. `by: 'a'`
adds a small tab on the Knot's left edge, `by: 'b'` on its right edge, `either` or absent adds none (the heroes
stand left and right in seat order). More than four Knots: the first four, then a paper bead "+n".
Untying animates the loop opening over 300 ms.

**`windUpIn`**: a row of hollow beads above the Knots, one per round remaining (at most 3), and the outer
elements pull 4 units tighter per missing bead. `0` shows the tick marks from the `winding-up` mood.

**`staggered`**: the figure tilts 6 degrees, outer elements hang slack and sway slowly (4 s), eyes become
half-closed dashes looking up, and three loose curls drift above. It reads as "winded and off balance".

| Snarl | Built from | Looks like | Centre object (`center-…` id) | v1 |
|---|---|---|---|---|
| `harbor-knot` | Fray squiggles | a ball of mooring rope coils with a brick-red ferry funnel poking out top right | `center-borrowed-ladder`: the end of a wooden ladder | yes |
| `overgrowth` | Clinger domes holding kelp fronds | a wall of fronds with one small lit window | `center-planting-notes`: a notebook with a pressed frond | yes |
| `rumor` | Murmur bubbles | one house-sized bubble made of nine overlapping ones; its outline changes each phase (round, spiky, puffy) | `center-true-words`: one small plain bubble holding a flower | yes |
| `return-to-sender` | Rerun rings | ring arcs with envelopes riding them like a slow whirl | `center-unposted-letter`: a sealed envelope with a worn corner | yes |
| `misfile` | Tin Thing boxes | a wall of card drawers with labels askew | `center-two-gifts`: two small wrapped parcels | added |
| `cold-shoulder` | Squall clouds | two rounded shoulders back to back with a frost line between | `center-shared-blanket`: a folded knitted blanket | added |
| `rut` | Rerun rings | one perfect ring of current with small boats spaced evenly on it | `center-two-mugs`: two mugs on a tray | added |
| `long-quiet` | Squall clouds | a fog bank between two small floes | `center-two-lanterns`: two lanterns facing each other | added |
| `unsaid` | Murmur bubbles as folded notes | a tall figure made of folded paper notes | `center-paper-boat`: a paper boat | added |

### 4.4 `NpcPortrait`

A bust in the 64 box, cropped by a rounded bottom at y 60: one rounded silhouette per species, one prop per
person, sticker rim. Three colours per person plus `INK` and `PAPER` (section 6.3).

| Expression | Eyes and brow | Extras |
|---|---|---|
| `plain` | dots | none |
| `pleased` | closed upward arcs | two blush ovals (detail at 60 percent); head tilt 3 degrees |
| `huffy` | dots; two short brows angled down toward the middle | head turned 4 degrees away; one small puff cloudlet beside the head |
| `moved` | dots r 2.8 with a 0.8 paper highlight; brows raised outward | blush ovals; the prop lowers 2 units |

Changing expression cross-fades the face layer in 180 ms. `npcId: 'fray'` (or `'npc-fray'`) renders
`FrayMascot` cropped to the same frame, with `plain` as `bouncy`, `pleased` as `proud`, `huffy` as `tangled`,
`moved` as `holding`.

**Locals** (`folk-<species>-<1..4>`): one silhouette per species; the variant picks one accessory (1 scarf,
2 flat cap, 3 round spectacles, 4 satchel strap) and one of four body tints. This gives packs twenty distinct
locals in v1 without new drawings.

### 4.5 `RegionBackdrop`

Root element: `<svg class="absolute inset-0 h-full w-full">`, `aria-hidden` unless `title` is given. The
parent must be positioned and clip overflow.

A region is data: palette, motif, horizon profile, optional landmark. Colour roles are fixed: **`a` is the
field** (largest area), **`b` is the forms** (water, trunks, cliffs, buildings), **`c` is the accent** (at most
10 percent of the area), `amber` only for lit windows and lanterns.

| Variant | Use | Composition rules |
|---|---|---|
| `map` | behind the expedition node map | field colour; two soft `b` shapes hugging the left and right edges; 28 motifs at 14 percent opacity; the centre column x 60 to 300 holds no shape with more than 8 percent contrast against the field, so node glyphs read |
| `battle` | behind an untangling | horizon at y 140; a flat stage band y 140 to 240 in `mix(a, PAPER, 35)` for a dark field (luma under 110) or `mix(a, INK, 12)` otherwise; 10 motifs, none inside x 40 to 320, y 120 to 220; landmark small, at the back, left or right third |
| `scene` | behind dialogue | horizon at y 158; landmark large, centre right; 14 motifs; the bottom 34 percent stays plain for the text panel |
| `camp` | inside `CampScene` | as `scene`, at dusk: sky `mix(a, NIGHT_SKY, 45)`, ground `mix(a, NIGHT_SKY, 25)`, nine fixed paper stars, landmark as a flat silhouette in `mix(b, NIGHT_SKY, 50)` |

Motif scatter: positions, sizes (three steps) and rotations come from `stream('bg:' + regionId + ':' + variant)`,
rejection-sampled against the exclusion zones with a minimum spacing of 18 units, computed once and memoised.
A backdrop has at most 60 SVG elements.

Day variants (`map`, `battle`, `scene`) get one top rect in `NIGHT_SKY` whose opacity is `var(--rw-dusk)`: 0
in the light theme and 0.22 in Night Cove, so no backdrop glares in the dark theme. `camp` and `WorldMap` are
already night and ignore it.

**Weather** (optional overlay, `battle` variant in v1): accepts `fog` or `weather-fog` forms.

| Id | Overlay (at most 12 shapes) | Motion |
|---|---|---|
| `fog` | three wide rounded bars in `PAPER` at 22 percent | drift 12 units sideways, 9 s |
| `drizzle` | twelve short slanted strokes in `b` | fall 20 units, 1.1 s, staggered |
| `gusts` | four long curved strokes in `PAPER` with a curl at the end | sweep across, 2.4 s |
| `sunbreak` | three slanted bars in `AMBER` at 14 percent from the top left | slow opacity pulse, 6 s |
| `flurry` | ten paper dots, three sizes | drift down and sideways, 5 s |
| `fireflies` | eight `c`-coloured dots | wander on small loops, 4 to 7 s |

### 4.6 `WorldMap`

Sky band y 0 to 110 in `NIGHT_SKY`; sea below in `NIGHT_SEA`; the horizon is one soft wave line in
`mix(NIGHT_SEA, PAPER, 10)`; twelve faint ripple arcs on the sea.

`WORLD_LAYOUT` (fixed; every pair of centres is at least 78 units apart):

| # | Region | x | y | r |
|---|---|---|---|---|
| 0 | `pebble-harbor` | 84 | 410 | 26 |
| 1 | `greenhush` | 196 | 402 | 22 |
| 2 | `the-mutterings` | 292 | 356 | 22 |
| 3 | `tin-whistle-cliffs` | 226 | 296 | 22 |
| 4 | `ledger-shoals` | 112 | 312 | 22 |
| 5 | `emberglass-springs` | 60 | 240 | 22 |
| 6 | `the-becalm` | 150 | 206 | 22 |
| 7 | `winterline` | 262 | 222 | 22 |
| 8 | `belowdecks` | 310 | 160 | 22 |
| 9 | `the-first-mooring` | 190 | 138 | 24 |

`MAIN_LINES` is the chain 0–1, 1–2 … 8–9 with `index` 0 to 8. Chapter `i` (0 to 8) lights line `i`; chapter 9
has no new line: when island 9 is `tied`, the whole network shimmers (below).

**Islands.** A rounded blob: eight points around the centre at radius `r * (86..112) / 100` (keyed by
`hash32(regionId + ':' + i)`), joined by smooth quadratic curves. Fill is `islandFill(regionId)`. Each island
carries one copy of its region motif in `b` as an emblem, so islands are not told apart by colour alone.
Label: the region name under the island, 11 units, `PAPER`.

| State | Drawing | Tap |
|---|---|---|
| `far` | blob in `mix(NIGHT_SEA, PAPER, 18)`, no emblem, no label | `onIsland` still fires (the hub may say "not charted yet") |
| `reachable` | fill at 70 percent opacity, dashed paper ring, label | fires |
| `current` | full colour; a small boat beside it with 1 or 2 amber lantern dots (`lanterns`), bobbing; label in bold | fires |
| `tied` | full colour; an amber mooring-knot dot at its centre; label; `flag: true` adds a small pennant in `c` | fires |

Each island's hit area is a transparent circle of radius `max(r, 24)` in a `<g role="button" tabindex="0">` with
an `aria-label` such as "Greenhush, tied, flag up". Enter and Space activate it.

**Lines.** A quadratic curve between the two island edges. The control point is the midpoint pushed straight
down (toward the bottom of the map): by 14 units when untied (slack) and 5 when tied (snug). State therefore
reads three ways: sag, dash and colour.

- Untied: `#8FA3A8`, stroke 2, round caps, dash `1 6`.
- Tied: `AMBER` stroke 3 over an `AMBER` stroke 9 at 25 percent opacity (the glow); the glow's opacity breathes
  between 0.22 and 0.34 over 4 s.
- A line whose `from` or `to` is not in `islands` is skipped. A line between islands that are both `far` draws
  at 50 percent opacity.

**Just lit** (1,600 ms per line with `justLit: true`):

| Time | What happens |
|---|---|
| 0 to 200 ms | the dotted line straightens from sag 14 to sag 5 |
| 200 to 1,100 ms | the amber stroke draws from `from` to `to` (`pathLength="1"`, dash offset 1 to 0, ease-in-out) with a paper bead at its head |
| 1,100 to 1,600 ms | both islands pulse once (scale 1 to 1.08 to 1); the glow fades in; the bead settles into the mooring-knot dot of `to` |
| 1,600 ms | `onLitDone(from, to)` fires once |

With `litClock`, the animation starts as if it began at `litClock.at`: elapsed = `now - at`; under 1,600 ms it
starts part-way through (negative animation delay), otherwise it plays in full from the start (the viewer
opened the map later and still gets the moment). Several `justLit` lines play one after another in array
order. Reduced motion: a 300 ms cross-fade from dotted to amber, then `onLitDone`.

**Stars.** A four-point sparkle (5 units) in `PAPER` with the name beneath it (9 units, `PAPER` at 85 percent,
cut to 18 characters with an ellipsis; the full name is in the description). Stars are clamped to x 8 to 352,
y 8 to 96. `starSlot(i)` returns slot `i mod 10` of: (60, 14), (180, 14), (300, 14), (120, 38), (240, 38),
(60, 62), (180, 62), (300, 62), (120, 86), (240, 86). Each star twinkles (opacity 0.7 to 1) on its own period
between 5 and 9 s.

**The finished map.** When every line passed in is tied and island 9 is `tied`, a paper bead travels the whole
chain from island 0 to island 9 every 8 s. That is the trophy state; nothing else is added.

### 4.7 `CampScene`

The composition never changes, so the region reads at once:

| Element | Position (360 by 240) |
|---|---|
| `RegionBackdrop` camp variant | full frame |
| Firelight | flat amber circles at (180, 176): r 70 at 14 percent, r 40 at 18 percent |
| Fire | at (180, 176): two crossed logs, 1 to 3 flames |
| Kettle | hanging from a three-pole stand over the fire, at (180, 138) |
| Bedroll A / B | at (96, 196) and (264, 196), angled 12 degrees toward the fire; blanket trim in the region's `c` |
| The tie | a line from bedroll A to bedroll B passing behind the fire, with a small knot at (180, 204) |
| Hero A / B | `HeroFigure pose="sit"` from `rpg-art`, 72 units tall, on their bedrolls, facing the fire |
| Visitors | up to three `NpcPortrait` busts (36 units) on log seats at (40, 156), (320, 156), (180, 118) |
| Viewer tick | a 14-unit amber dash on the ground under the hero named by `me` |

| `kettle` | Fire | Kettle |
|---|---|---|
| `cold` | one small flame | no steam |
| `warming` | two flames | two steam wisps rising, 2.6 s |
| `whistling` | three flames | a steam jet from the spout, three short whistle lines, the lid rattles (160 ms) |

**Who is shown**

| Props | Seat of the absent hero |
|---|---|
| `b` given, `frayHolds` false | both heroes sit |
| `frayHolds` true | the hero in `frayHoldsSeat` is not drawn; their bedroll keeps its blanket in that hero's `palette.main`, a mug steams beside it, and `FrayMascot mood="holding"` sits on it holding the tie line |
| `b` undefined (no second hero yet) | bedroll B is rolled up and tied with a bow; Fray sits by the fire in `bouncy` |

The scene never shows an empty, unlit seat, and no element changes with how long anyone has been away.

### 4.8 `FrayMascot`

Fray is a short rope-end: a stubby S-curve rope body (stroke 9), a frayed tuft of three strands on top, two
strand arms, two dot eyes, and an amber whipping band around the middle. Colours: body `#D9B77E`, shade
`#B8935A`, `AMBER`, `INK`, `PAPER`.

| Mood | Pose | Loop |
|---|---|---|
| `bouncy` | upright, arms up | hops 4 units every 900 ms; the tuft springs a beat late |
| `holding` | leaning back 14 degrees, both arms gripping a line that leaves the frame on `side` (default right); set brows | a slow strain and ease, 2 s |
| `tangled` | body tied in one loose overhand loop, sheepish sideways eyes, one arm waving | a slow wriggle, 3 s |
| `proud` | chest out, tuft fanned wide, closed-arc eyes, one small amber sparkle | sparkle twinkles, 2.4 s |
| `asleep` | coiled flat in a spiral, eyes closed | breathing scale 1 to 1.04, 3.6 s; one loose strand rises and falls |

### 4.9 `RopewalkScene`

A cutaway of the long rope shed at Pebble Harbor, two floors and a glazed lean-to:

| Station | Bay (x, y, w, h) | Floor |
|---|---|---|
| `chart-table` | 12, 80, 112, 90 | upper left |
| `bunkroom` | 124, 80, 112, 90 | upper middle |
| `glasshouse` | 236, 80, 112, 90 | upper right, slanted glass roof |
| `workbench` | 12, 170, 112, 100 | ground left |
| `galley` | 124, 170, 112, 100 | ground middle |
| `hearth` | 236, 170, 112, 100 | ground right |

Above: a roof (y 40 to 80) with a rope-spinning wheel on the gable and one long rope running off the left
edge. Below: a pebble strip (y 270 to 300). Palette: the Pebble Harbor palette, with interiors in
`mix(a, PAPER, 40)`.

Each bay is a `<g role="button" tabindex="0">` labelled "Workbench, level 2", at least 112 by 90 px at 360 px
wide. It shows the station name (10 units) and five small knot pips, filled up to the level. A level outside
1 to 5 clamps. `highlight` pulses that bay's outline in amber (opacity 0.4 to 1, 1.6 s). Visitors: up to four
`NpcPortrait` busts (28 units) at fixed perches: hearth armchair (300, 244), galley stool (180, 246), bunkroom
hammock (180, 142), glasshouse bench (292, 148); each is a button when `onGuest` is given. The hearth mantle
shows two mugs plus one per visitor (at most six).

Levels add one object each (section 6.6). v1 draws levels 1 to 3; levels 4 and 5 show the level 3 art with the
correct pips.

### 4.10 `MooringKnot`

A great knot in the middle of a rope that leaves the frame left (end `a`) and right (end `b`). Each half is
drawn from its own value: at 0 the half hangs in two slack loops (sag 22 units); at 100 it is snug (sag 2). The
knot body morphs between a loose and a tight path (same command structure, like the top-knot) by
`floor((a + b) / 2)`. Rope colour is Fray's rope tan with the region's `c` as a marker thread. When `lit` turns
true: the rope cross-fades to amber from the knot outward over 700 ms, a flat glow (stroke 14 at 22 percent)
appears, and `onLit()` fires once at the end. Reduced motion: 250 ms cross-fade. Values outside 0 to 100
clamp. The kit does not smooth the inputs over time; `rpg-story` sends eased values.

### 4.11 Art ids

All ids are kebab-case, unique, sorted, and never renamed or reused. `art-ids.lock.json` in the kit is
append-only and tested.

| Pattern | Meaning | v1 (`WORLD_ART_IDS`) | `WORLD_ART_PLANNED` |
|---|---|---|---|
| `le-<family>` | family default | all 8 | — |
| `le-<family>-<variant>` | object variant | `le-left-behinds-sock`, `le-left-behinds-mitten`, `le-tin-things-windup`; `-key`, `-umbrella`, `-leaf`, `-trunk`, `-alarm`, `-thinker`, `-kettle` | — |
| `snarl-<id>` | Snarl figure | `harbor-knot`, `overgrowth`, `rumor`, `return-to-sender`, and the other 5 | — |
| `center-<id>` | Snarl centre object | all 9 | — |
| `npc-<castId>` | cast portrait | `marigold-bilge`, `dabble`, `barnaby-crank`, `oona-tack`, `sorrel-quay`, `postmaster-hawser`, `bosun-thistle`, `hale-oarlock`, `hartley-splice`, plus `npc-fray` | — |
| `folk-<species>-<n>` | local, n 1 to 4 | `urchin`, `frog`, `puffin`, `gull`, `crab`, `newt`, `seal`, `angler`, `turtle` (36 ids) | — |
| `region-<regionId>` | backdrops and island | all 10 | — |
| `weather-<id>` | weather overlay | all 6 | — |
| `station-<id>` | Ropewalk bay | all 6 | — |
| `fray`, `camp`, `world-map`, `mooring-knot` | singletons | all | — |

Total: 8 + 10 + 9 + 9 + 10 + 36 + 10 + 6 + 6 + 4 = 108 ids. `WORLD_ART_PLANNED` stays exported and is empty: an id goes there first when
a pack should name a picture before it is drawn.

### 4.12 Edge cases

| Input | Behaviour |
|---|---|
| Unknown `family` | the `ravels` squiggle with a neutral grey-green body (`#A9B8A6`); one `console.warn` per id in development only |
| Unknown `art` or variant | the family default |
| `frays`, `le-frays…` (the family's first name) | accepted as aliases of `ravels`, `le-ravels…`; not listed in `WORLD_ART_IDS` |
| Unknown `snarlId`, or one that is only planned | the generic composition: twelve Fray squiggles around a plain coil of line; Knot row as normal |
| Unknown `npcId` | a neutral islander bust (a rounded hooded figure) whose accessory and tint come from `hash32(npcId)` |
| Unknown `regionId` | Pebble Harbor's palette with no landmark; `WorldMap` skips the island |
| Unknown `weather` or station key | ignored |
| `tier` outside 1 to 4, `phase` below 0 or above 2, `tangle` or `ends` outside 0 to 100, level outside 1 to 5 | clamped |
| `size` below 16 or not finite | 16 |
| More marks, Knots, camp visitors or Ropewalk visitors than fit | first 3, 4, 3, 4; marks and Knots show "+n"; the description lists everything |
| Duplicate island or visitor ids | first one wins |
| A name longer than its limit (island 22, star 18 characters) | cut with an ellipsis in the art; full text in the description |
| Mood goes `settled` then back to `tangled` (a rematch, a replay) | resets cleanly; `onSettled` may fire again for the next `settling` |
| Component unmounts mid one-shot | no callback fires; no timer leaks |
| Two instances of one component on a page | no id collisions (`useId` for every `clipPath`) |

In production builds the kit never throws for bad input and never logs.

### 4.13 Budgets

- Element counts: Loose End at most 28, Snarl at most 150, portrait at most 24, backdrop at most 60, world map
  at most 220, camp at most 110 plus the heroes, Ropewalk at most 260.
- A battle screen (backdrop, four Loose Ends or one Snarl, Knots) stays under 400 kit elements and 24 running
  CSS animations.
- Animations change only `transform` and `opacity`, are plain CSS keyframes in `world.css` (prefix `rw-`), and
  pause when the document is hidden.
- The kit is at most 50 KB gzipped, without the gallery (it was 45 before the second half of the story was drawn).

---

## 5. Data model

**The kit stores nothing.** No collections, no private documents, no compare-and-set writes, no channel
messages, no local storage. Its only data are bundled constants (palettes, layouts, path strings, labels).

Bundled shapes (internal unless exported in section 3.3):

```ts
interface FamilyArt { id: FamilyId; label: string;               // 'Left-Behind'
  bodies: [string, string, string, string];                      // body colour for tiers 1..4
  detail: string; float: boolean;
  eyes: { x1: number; x2: number; y: number; r: number };
  knot: [number, number]; mark: [number, number]; hat: [number, number];
  variants: Record<string, { body: string[]; detail: string[] }>; defaultVariant: string }
interface RegionArt { id: RegionId; label: string; line: string; // one-sentence description
  palette: { a: string; b: string; c: string; amber: string; motif: MotifId };
  horizon: 'sea-flat' | 'trunks' | 'marsh-low' | 'cliffs-right' | 'stacks' | 'pools' | 'mirror' | 'floes' | 'trench' | 'roots';
  landmark?: string }
interface CastArt { id: CastId; name: string; species: string; prop: string; propLabel: string;
  body: string; second: string; propColor: string }
interface SnarlArt { id: SnarlArtId; label: string; family: FamilyId; center: string; looks: string; centerLabel: string }
interface StationArt { id: StationArtId; label: string; bay: [number, number, number, number]; levels: string[][] }
```

**Where consumers get the props** (documents are owned by `rpg-save`; this table is guidance for features):

| Prop | Comes from |
|---|---|
| `WorldMap.islands[].state` | `campaign.linesTied`, `campaign.chapterId` and the content manifest: tied chapters are `tied`, the current chapter's region is `current`, the next is `reachable`, the rest `far` |
| `WorldMap.lines[].tied` | `campaign.linesTied` mapped through `MAIN_LINES[index]` |
| `WorldMap.lines[].justLit` | the feature's own per-member "seen lines" record (for example `rpg-hub.seen/{memberId}`), written in `onLitDone`. Each partner sees each lighting once, whenever they next open the map |
| `WorldMap.litClock` | the timestamp of the newest Yarn entry of the tie-up, and `now()` from `@/core/sdk` |
| `WorldMap.stars` | `campaign.stars[i]` with `starSlot(i)` |
| `WorldMap.lanterns` | `useParty().partnerHere` |
| `WorldMap.islands[].flag` | Tending quest state |
| `LooseEnd.tangle`, `marks`, `mood` | the unit in `run.battle.state` and the event currently being played back |
| `SnarlFigure.knots`, `phase`, `staggered`, `windUpIn` | `run.battle.state.knots`, the Snarl unit's Tangle against `SnarlDef.phases`, the `stagger` event, `state.windUp.lands - state.round` |
| `CampScene.frayHolds`, `frayHoldsSeat` | whether the partner has joined this camp run; seats from `campaign.seats` |
| `MooringKnot.ends` | `rpg-story`'s pull state: the live channel while both are present, the present partner's value plus Fray's otherwise |
| `RopewalkScene.stations`, `guests` | `useStations()` levels; the lodge's guest list |

Because every prop derives from a shared document or from presence, both phones converge on the same picture
within the platform's normal sync time (about a second), and a phone that was offline draws the current state
when it reconnects, with pending `justLit` animations still to play.

---

## 6. Content needed

The builder writes all drawings. This section fixes palettes, casts, landmarks, level props and description
copy; path data is the builder's craft within the rules of section 4.

### 6.1 Region palettes (final) and backdrops

`amber` is `AMBER` for every region.

| Region | a (field) | b (forms) | c (accent) | Motif | Horizon | Landmark | v1 landmark |
|---|---|---|---|---|---|---|---|
| `pebble-harbor` | `#E9D6AE` sand | `#3E9C98` sea teal | `#B5533C` brick | pebbles | sea-flat | harbor wall with three bollards and the Ropewalk's long roof | yes |
| `greenhush` | `#2F6B4F` bottle green | `#1F3F66` deep blue | `#E8C860` gold light | fronds | trunks | a ring of stones with a clipped kelp arch | yes |
| `the-mutterings` | `#4C5870` slate | `#B9A6D9` lilac | `#F0E27A` firefly | reeds | marsh-low | three market stalls on stilts with a string of lights | yes |
| `tin-whistle-cliffs` | `#8CC6E8` sky | `#F4F1E8` chalk | `#D2463C` signal red | bunting | cliffs-right | a post tower with a wind-sock | yes |
| `ledger-shoals` | `#C9A77C` sepia | `#2D3F73` ink blue | `#EE7F6B` coral | shelves | stacks | a wall of card drawers, half under water | later |
| `emberglass-springs` | `#2E2A2B` black sand | `#45C2B8` turquoise | `#E8763A` ember | steam | pools | two bathhouses with facing chimneys | later |
| `the-becalm` | `#F3C6C4` shell pink | `#FAF7F2` white | `#A9B4BD` mirror grey | ripples | mirror | ships lashed together into a town | later |
| `winterline` | `#1D2C54` navy | `#A8E3CF` mint | `#F29AC2` aurora pink | floes | floes | two lantern poles on two floes | later |
| `belowdecks` | `#15131C` near black | `#C2377F` magenta | `#4FD8E6` cyan glow | lamps | trench | a wall of pigeonholes | later |
| `the-first-mooring` | `#0F4A50` deep teal | `#EFE8D8` bone | `#D98A1F` full amber | roots | roots | the first knot, very large | later |

All ten regions ship in v1 with palette, horizon and motif; a region without a landmark simply has none.

Motif shapes (each one path, at most 8 commands): pebbles (rounded oval), fronds (leaf blade with a midrib),
reeds (thin stalk with a cattail oval), bunting (three triangles on a sagging line), shelves (a rectangle with
three spine lines), steam (one S-curved wisp), ripples (two concentric arcs), floes (rounded five-sided slab),
lamps (an orb on a hooked stalk), roots (a curve that forks once).

Horizon notes: `sea-flat` a level band of `b` with two low headlands; `trunks` six vertical `b` trunks of
varied width and three slanted light bars in `c` at 18 percent; `marsh-low` a low uneven bank and three wide
`b` fog bars at 30 percent; `cliffs-right` stacked `b` cliff blocks on the right third with a zigzag stair;
`stacks` three leaning towers; `pools` four rounded `b` pools; `mirror` a level line with every form repeated
upside down at 35 percent; `floes` five `b` slabs on the field; `trench` two dark walls with `b` ledges;
`roots` three great `b` roots descending from the top.

### 6.2 Loose End palettes

| Family | Label | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Detail |
|---|---|---|---|---|---|---|
| `ravels` | Ravel | `#D9B77E` | `#C99A5B` | `#B07A4A` | `#8C5E3C` | `#F4E6C3` |
| `left-behinds` | Left-Behind | `#7FA8D9` | `#5F8FCB` | `#4A6FB0` | `#3B548C` | `#F2EFE6` |
| `murmurs` | Murmur | `#F7D9C4` | `#F2B9A0` | `#E8937E` | `#C96A5F` | `#FFF6EC` |
| `squalls` | Squall | `#C9D6E2` | `#A9BCD0` | `#8798B8` | `#66709A` | `#E8F1F7` |
| `clingers` | Clinger | `#B7C9A6` | `#93B089` | `#6F946F` | `#4F7459` | `#E9E2C8` |
| `dawdles` | Dawdle | `#E3B7C8` | `#D195B4` | `#B8749F` | `#935985` | `#F4E3D0` |
| `reruns` | Rerun | `#9FD9CF` | `#72C4BA` | `#4AA59F` | `#337F82` | `#EAF7F2` |
| `tin-things` | Tin Thing | `#C8CED3` | `#A7B1B8` | `#87939C` | `#66727C` | `#C9774B` |

Rule the tests enforce: within a family, tier bodies get steadily darker (luma strictly decreasing), and no
body colour is within 24 luma of `INK`.

### 6.3 The cast

| Id | Name | Species (silhouette) | Prop | Body | Second | Prop colour | v1 |
|---|---|---|---|---|---|---|---|
| `marigold-bilge` | Marigold Bilge | heron: long S neck, small head, shawl shoulders | a dented ladle | `#8FA7B3` | `#F1EEE4` | `#C9774B` | yes |
| `dabble` | Dabble | duckling: round, tuft on top | an oversized quill behind the ear, ink smudge on the cheek | `#F4D35E` | `#F2A65A` | `#F1EEE4` | yes |
| `barnaby-crank` | Barnaby Crank | hermit crab: eyes on short stalks, one claw raised | a shell with a tiny striped shop awning (stripe takes the region's `c`) | `#E07A5F` | `#D9C7A3` | `#B5533C` | yes |
| `oona-tack` | Oona Tack | pelican: big pouch bill, broad chest | a captain's cap worn at an angle | `#F6F1E7` | `#F2B05E` | `#2F4B6E` | yes |
| `sorrel-quay` | Sorrel Quay | sea lion: sleek sloped head, whisker dots | a neat bow tie and a leaflet held up (the leaflet is `PAPER`) | `#7A6657` | `#B9A493` | `#3E9C98` | yes |
| `postmaster-hawser` | Postmaster Hawser | puffin: upright, pale face patch, broad bill | a rubber stamp held ready | `#2E3440` | `#F6F1E7` | `#D2463C` | yes |
| `bosun-thistle` | Bosun Thistle | sandpiper: slim, long straight bill | a measuring tape looped round the neck | `#C2A27A` | `#F3EBDD` | `#E8C860` | yes |
| `hale-oarlock` | Hale Oarlock | otter, old: wide gray muzzle, pale brows | a coil of the first line over one shoulder | `#8C6A52` | `#DDD8CE` | `#D9B77E` | added |
| `hartley-splice` | Hartley Splice | otter, old: a pale tuft, round glasses | a keeper's lantern (the only prop in `AMBER`) | `#A98F78` | `#F3EFE6` | `#F2A93B` | added |

Hale and Hartley are two old otters, because the story says so: whiskers, paws and round glasses (`rpg-pack-deeps` chapter 9, and the
descriptions in `rpg-content`). An earlier version of this table had a sea turtle and an albatross.

Locals: `urchin` (round body with eight short blunt spines, eyes low), `frog` (wide head, eyes on top), `puffin`
(as Hawser, without the stamp), `gull` (sleek head, long wing shoulders), `crab` (wide shell, two claws),
`newt` (feathery gills, a wide smile), `seal` (round head, pale muzzle, whiskers), `angler` (a lamp on a stalk, two small teeth) and
`turtle` (domed shell behind a long neck). Four tints per species, chosen to sit inside that species' home region palette.

### 6.4 Text descriptions

Structure: one or two short plain sentences, present tense, no stage directions, no banned words (overview
section 8: never "guest", "attack", "defeated", "missed", "waiting on you"; visitors are "visiting" or "staying
over"), no mention of time away. Mark names are Soaked, Warmed, Snagged, Dizzy, Listening, Lit. The builder
writes templates for every component and one line per region, cast member, Snarl and station (about 60
strings). Original examples of the generated output:

1. `describeLooseEnd`: "Odd Sock, a Left-Behind, keeping a wary eye on you. Marks: Soaked."
2. `describeLooseEnd`: "A Squall, winding up for something."
3. `describeLooseEnd`: "Old Habit, a Clinger, settled and content."
4. `describeSnarl`: "The Harbor Knot: a ball of mooring rope with a ferry funnel poking out, wound around a
   borrowed ladder. Knots: Soaked, tied. Lit, untied. Any mark, tied."
5. `describeSnarl` (staggered): "The Rumor is off balance and has gone slack."
6. `describeNpc`: "Marigold Bilge, a heron with a dented ladle, looking huffy."
7. `describeBackdrop`: "Greenhush: tall kelp in bottle green with gold light coming down. Drizzle."
8. `describeWorldMap`: "The Gentle Latitudes at night. 3 of 9 lines are lit. You are at Tin Whistle Cliffs.
   Tied: Pebble Harbor, Greenhush, The Mutterings. Greenhush has a flag up. Stars: Biscuit, Second Attempt."
9. `describeCamp`: "Kettle stop at The Mutterings. Wren and Mo sit by the fire with their bedrolls tied
   together. The kettle is whistling. Dabble is visiting."
10. `describeCamp` (Fray holds): "Kettle stop at Greenhush. Wren sits by the fire. Fray is keeping Mo's bedroll
    warm. The kettle is warming."
11. `describeRopewalk`: "The Ropewalk. Workbench level 2, Galley level 1, Chart Table level 1, Glasshouse level
    1, Bunkroom level 3, Hearth level 2. Staying over: Dabble, Oona Tack."
12. `describeFray('asleep')`: "Fray, a small rope-end, curled up asleep."

Mood phrases: tangled "in a tangle"; wary "keeping a wary eye on you"; winding-up "winding up for something";
settling "coming undone and relaxing"; settled "settled and content".

Region lines (final): Pebble Harbor "a sandy harbor with a teal sea and a long brick-red roof"; Greenhush "tall
kelp in bottle green with gold light coming down"; The Mutterings "a slate-dark marsh with lilac fog and small
yellow lights"; Tin Whistle Cliffs "chalk cliffs under a bright sky, with red bunting"; Ledger Shoals "leaning
shelves half under sepia water"; Emberglass Springs "black sand, turquoise pools and rising steam"; The Becalm
"pink sky over water so still it mirrors everything"; Winterline "mint ice floes on a navy sea under pink
light"; Belowdecks "a dark trench lit by small cyan lamps"; The First Mooring "great pale roots in deep teal
water".

### 6.5 Snarl and centre labels

Each Snarl needs `label`, `looks` (used in example 4) and `centerLabel`. The four v1 entries: The Harbor Knot /
"a ball of mooring rope with a ferry funnel poking out" / "a borrowed ladder"; The Overgrowth / "a wall of kelp
with one small lit window" / "a planting notebook"; The Rumor / "a speech bubble the size of a house" / "a few
true words"; Return to Sender / "a slow whirl of envelopes" / "one unposted letter".

### 6.6 Ropewalk station levels (one added object per level)

| Station | Level 1 | Level 2 adds | Level 3 adds | Level 4 adds (later) | Level 5 adds (later) |
|---|---|---|---|---|---|
| Workbench | bench and vise | pegboard with three tools | rack of line coils | lamp on a jointed arm | a framed first knot |
| Galley | small stove and one pot | shelf of jars | hanging pans | a very large kettle | a pie cooling on the sill |
| Chart Table | table and one chart | pins joined by thread | brass dividers and a lamp | rack of rolled charts | a small globe of the Gentles |
| Glasshouse | two pots | a glass frame | a climbing vine | hanging baskets | a small fruiting tree |
| Bunkroom | two hammocks | a shared trunk | a lantern and a rug | a round window with bunting | a patchwork quilt |
| Hearth | small fire, mantle with two mugs | an armchair | a framed map of the Gentles | a second armchair | a cluster of hanging lanterns |

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

None. The kit grants no Shells, Pearls or XP, sends no notices, posts nothing to the feed and records no
stats. It supplies the cues features hang those on:

| Callback | A feature typically uses it for |
|---|---|
| `LooseEnd.onSettled` | `rpgSfx.settle()`, then showing what the Loose End became |
| `SnarlFigure.onSettled` | the hand-over to the tie-up scene |
| `WorldMap.onLitDone` | marking the line as seen for this member; `rpgSfx.lineLit()` is started by the hub when it sets `justLit` |
| `MooringKnot.onLit` | `rpgMoments.milestone('chapter')` and the feed post are the story feature's job, keyed by chapter |

---

## 8. Juice and delight

- **The knot is the health bar.** A Loose End's top-knot loosens as you go and comes undone when it settles.
  The same visual language runs through Knots on a Snarl, the Mooring, and the amber lines on the map.
- **Settling feels like a sigh.** Exhale, eyes closing into arcs, a detail turning amber, two curls drifting up.
- **Sag tells the story.** Slack things droop; tied things are snug. Untied map lines hang; a just-lit line
  pulls straight before the amber runs along it.
- **Two lanterns.** When both partners are in the Adventure the boat on the map carries two lights.
- **A place kept warm.** Fray on the absent hero's bedroll, a mug steaming, the blanket in that hero's colour.
- **Mugs on the mantle.** The Ropewalk hearth gains a mug for each visitor who moves in.
- **Barnaby's awning** takes the colour of whichever island he has turned up on.
- **The cast can sulk.** `huffy` turns the head away with a puff cloudlet; `moved` lowers the prop.
- **The finished map shimmers**: one bead of light travelling all nine lines, forever.

Sound and haptics are not played here (the kit is silent by design); `rpg-ui`'s `rpgSfx` and `@/core/fx` are
called by features on the callbacks above. There are no otter cameos: the Cove otters are not the heroes
(overview R11), and heroes come from `rpg-art`.

---

## 9. Accessibility and settings

- **Text for everything.** Each component is `role="img"` with an `aria-label` and `<title>` from its
  `describe…` function, or from `title`. `decorative` hides it. `RegionBackdrop` is decorative unless titled.
- **Interactive art is real controls.** Islands, stations and visitor busts are focusable `role="button"`
  groups with labels, a visible focus ring (a 2-unit `PAPER` ring with an `INK` edge), Enter and Space
  support, and hit areas of at least 44 px at 360 px width.
- **Never colour alone.** Knots: mark shape inside, open versus closed loop, side tab for who. Marks: `MarkIcon`
  shapes. Tiers: a different added mark each. Map lines: dash, sag and colour. Islands: emblem and label.
  Kettle state: steam shapes. Station level: pip count.
- **Reduced motion** (`useReducedMotion()` from `@/core/fx`, or the `still` prop): no idle loops at all; every
  one-shot becomes a cross-fade of at most 300 ms; callbacks still fire. A CSS
  `@media (prefers-reduced-motion: reduce)` rule in `world.css` backs this up.
- **No flashing.** No animation changes brightness faster than three times a second; the fastest loop is the
  kettle lid at 160 ms with a 1-unit movement.
- **Contrast.** Labels on night scenes are `PAPER` on `NIGHT_SKY` or `NIGHT_SEA` (above 10:1). The sticker rim
  guarantees an edge of at least 3:1 around every figure on every region field.
- **Scaling.** Art scales with its container; labels inside art are duplicated in the description, so nothing
  is lost at 200 percent text size.
- **Settings.** The kit has none. It honours the device's reduced-motion preference through `@/core/fx` and
  the theme through `--rw-dusk`.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs rpg-art-world` is clean: no type errors in the kit's files, all its tests pass.
2. Every id in `WORLD_ART_IDS` renders in `WorldArtGallery` in every state (5 moods by 4 tiers, 4 expressions,
   4 backdrop variants, 4 island states, 3 kettle states, 5 Fray moods, station levels 1 to 5) with no console
   output.
3. `WORLD_ART_IDS` has exactly 108 unique kebab-case ids; `art-ids.lock.json` matches and the append-only test
   passes; `hasWorldArt` is false for an unknown id and for every id in `WORLD_ART_PLANNED`.
4. `REGION_PALETTES` has ten entries with the exact hex values of section 6.1; every `amber` equals `AMBER`;
   the ten motifs are all different.
5. No rendered figure uses more than five distinct fill or stroke colours (overlays excluded); a test walks
   the rendered tree for every family, tier and cast member.
6. The rendered output of every component contains no `filter`, `mask`, `linearGradient`, `radialGradient`,
   `image` or `foreignObject` element, and the source contains no `Math.random` or `Date.now`.
7. A Loose End with `tangle` 100, 50, 20 and 0 shows top-knot stages K3, K2, K1 and K0; `mood="settling"`
   calls `onSettled` exactly once (after about 1,200 ms, or about 250 ms with reduced motion) and holds the
   settled pose.
8. `SnarlFigure` shows 12, 8 and 4 outer elements for phases 0, 1 and 2; each Knot contains its mark's icon
   (or a plain ring for `any`); untied Knots are open with an amber tip; `by` tabs sit on the correct side.
9. `WorldMap` draws untied lines dotted grey with a deeper sag and tied lines solid amber with a glow; a
   `justLit` line animates once and calls `onLitDone(from, to)` once; with every line tied the travelling bead
   appears.
10. Island hit areas measure at least 44 px at a 360 px viewport; islands and stations are reachable by
    keyboard and announce name and state.
11. `CampScene` keeps the fire, kettle and both bedrolls at the same coordinates for all ten regions; with
    `frayHolds` the absent hero is replaced by Fray holding the line and a steaming mug; with `b` undefined
    bedroll B is rolled up and Fray sits by the fire.
12. With reduced motion on, no element has a running animation, and every state is still distinguishable.
13. Each component's accessible name equals its `describe…` output; no description contains a word from the
    overview's banned list (including "guest").
14. Unknown ids for family, Snarl, NPC, region, weather and station render the documented fallback without
    throwing; out-of-range numbers clamp.
15. Two instances of every component on one page produce no duplicate element ids.
16. Element counts stay within the budgets of section 4.13; the built kit chunk is at most 50 KB gzipped.
17. Looked at in screenshots at 360 px and 430 px, light theme and Night Cove: every figure is readable on
    every region's battle backdrop, no label overlaps another on the full map with ten stars, nothing scrolls
    sideways.
18. **Two phones, same picture.** Phones A and B open `WorldArtGallery` with the same query string
    (`?state=<json>`); screenshots of the map, a camp, a Snarl and a row of Loose Ends match in layout (same
    island outlines, motif positions, visitor accessories).
19. **Two phones, a line is tied.** In the gallery's "tie a line" demo both phones receive the same
    `litClock`; the amber reaches the far island on both within 150 ms of each other. Phone B is then
    reloaded with the line still marked unseen: it plays the full lighting once, and not again after
    `onLitDone`.
20. **Two phones, one away.** Phone A shows a camp with `frayHolds` for seat b; phone B (the returning
    partner) shows the same camp with both heroes. Neither scene contains any text or element about how long
    anyone was away.

---

## 11. Build notes

**Size.** Upper end of L: about 3,000 lines of source plus about 500 of tests. Drawings are data, so most
lines are path strings and tables.

**Suggested files** (`src/kits/rpg-art-world/`)

| File | Contents | Lines |
|---|---|---|
| `index.tsx` | public exports only | 50 |
| `ids.ts`, `art-ids.lock.json` | id unions, `WORLD_ART_IDS`, `WORLD_ART_PLANNED`, `hasWorldArt`, resolvers and fallbacks | 120 |
| `palette.ts` | constants, `mix`, `luma`, `REGION_PALETTES`, family and cast palettes, `islandFill` | 180 |
| `geom.ts` | `parsePath`, `lerpPath`, `knotStage`, `blobPath`, `lineCurve`, `scatter`, `starSlot`, `WORLD_LAYOUT`, `MAIN_LINES` | 190 |
| `describe.ts` | labels and the eight `describe…` functions | 170 |
| `rig.tsx`, `world.css` | `Sticker`, `Eyes`, `TopKnot`, `TierMark`, `MarkRow`, `useOneShot`, keyframes | 230 |
| `LooseEnd.tsx`, `families.ts` | component and the eight family records with variants | 320 |
| `SnarlFigure.tsx`, `snarls.ts` | figure, `SnarlCenter`, Knot row, four Snarl records | 360 |
| `NpcPortrait.tsx`, `cast.ts`, `folk.ts` | portrait, seven cast records, five species | 320 |
| `FrayMascot.tsx` | five moods | 120 |
| `RegionBackdrop.tsx`, `regions.ts`, `motifs.ts`, `weather.tsx` | variants, ten region records, ten motifs, six overlays | 400 |
| `WorldMap.tsx` | map, islands, lines, stars, lighting | 260 |
| `CampScene.tsx` | camp | 170 |
| `MooringKnot.tsx` | tie-up knot | 80 |
| `RopewalkScene.tsx`, `stations.ts` | cutaway, six stations, levels 1 to 3 | 280 |
| `Gallery.tsx`, `dev/demo.html`, `dev/demo.tsx`, `e2e.play.mjs`, `README.md` | QA page, two-phone script, API notes and deviations | 150 |

**Build order** (each step leaves something usable; if time runs short, stop after any step and list the rest
in the README): 1 `ids`, `palette`, `geom`, `describe` with tests · 2 `rig`, `LooseEnd` (all eight families),
`FrayMascot` · 3 `RegionBackdrop` for regions 0 to 3, then the other six palettes · 4 `WorldMap` · 5
`CampScene`, `MooringKnot` · 6 `SnarlFigure` with the four Snarls · 7 `NpcPortrait` cast, then locals · 8
`RopewalkScene` · 9 weather · 10 gallery polish. First to cut: local variants 2 to 4 per species, Ropewalk
level 3, weather motion.

**Pure units that need tests**

- `mix`, `luma`, `islandFill`: exact integer results; palette rules of 6.1 and 6.2 (tier luma order, distance
  from `INK`, stage-band rule for dark fields).
- `knotStage`: boundaries 0, 1, 33, 34, 66, 67, 100 and clamping.
- `parsePath` and `lerpPath`: round trip; same structure required; `lerpPath(a, b, 0) = a`, `(a, b, 1) = b`.
- `scatter`: same seed gives the same list; respects exclusion zones and minimum spacing; count as asked.
- `blobPath`, `lineCurve`: deterministic; line end points lie on island edges; untied sag is larger than tied.
- `WORLD_LAYOUT`: all ten regions present, inside the sea band, every pair at least 78 units apart.
  `starSlot`: ten distinct slots inside the sky band. `MAIN_LINES`: nine entries forming one chain.
- Id resolution: every documented form of an id resolves; every unknown falls back; the lock file is
  append-only; ids are kebab-case, unique and sorted.
- `describe…`: fixed expected strings for the twelve examples in 6.4, a banned-word scan over every
  combination, and "lists everything" when the art truncates.
- DOM tests (`// @vitest-environment happy-dom`): acceptance items 2, 5, 6, 7, 8, 11, 12, 13, 14, 15 and the
  element budgets.

**Notes for neighbours** (no file outside this kit is changed by this spec)

- Packs set `LooseEndDef.art` to an `le-…` id, `SnarlDef.art` to `snarl-…`, `SnarlDef.center` to `center-…`,
  `NpcDef.art` to `npc-…` or `folk-…`, and region ids to the ten `RegionId` values. The content test should
  pass `[...ART_IDS, ...WORLD_ART_IDS]` as `artIds` and `WORLD_ART_PLANNED` as `plannedArtIds`. Family ids in `rpg-content`'s `CORE_IDS.families` must be
  the eight `FamilyId` values.
- `rpg-ui`'s `SceneFrame` should pass `NpcDef.art` (not the definition id) as `npcId`.
- `rpg-save`'s station ids should be the six `StationArtId` values; other keys are ignored here.
- The chapter 9 tie has no island-to-island line; the hub marks island 9 `tied`.
- Landmarks for regions 4 to 9 are still this kit's "later" list; those backdrops show their horizon and motifs without one.

**Risks**

| Risk | Mitigation |
|---|---|
| `HeroFigure` and `MarkIcon` from `rpg-art` are nested inside this kit's SVGs (a nested `<svg>` in a `<g transform>`). | Settled: `rpg-art` 4.1 now sets `width`, `height` and `viewBox` attributes on every root. Check against the built kit. Fallback if it still mis-scales: `CampScene` and the Knot row become a positioned `<div>` with the SVG layers and the `rpg-art` components placed by percentages; props do not change |
| `rpg-art` not built yet | Build steps 1 to 4 need only its `MarkIcon` in mark rows; render without marks until it exists, then re-check |
| Dark tier-4 bodies on dark fields | The sticker rim; acceptance item 17 is a manual screenshot pass over all 8 by 4 by 10 combinations in the gallery |
| Many animated SVG nodes on mid-range phones | transform and opacity only, budgets in 4.13, `still` for lists, loops paused when hidden |
| The kit has no route | Settled: `dev/demo.html` mounts `WorldArtGallery`; `e2e.play.mjs` sets `export const route = '/src/kits/rpg-art-world/dev/demo.html'`, and `scripts/shot.mjs` opens the same path |
| The dark theme has two cases | `world.css` sets `--rw-dusk` under `:root[data-theme='dark']` and, inside `@media (prefers-color-scheme: dark)`, under `:root:not([data-theme='light']):not([data-theme='dark'])`; it is 0 otherwise |
| Art quality drifts between families | One rig, one outline weight, one eye size, anchors in data; the gallery shows everything side by side |

**v1**

- All eight Loose End families, four tiers, five moods, the top-knot and the settling one-shot; `sock`,
  `mitten` and `windup` objects.
- Snarls: The Harbor Knot, The Overgrowth, The Rumor, Return to Sender, with their centre objects.
- Cast: Marigold, Dabble, Barnaby, Oona, Sorrel, Hawser, Thistle, and Fray; locals for urchin, frog, puffin,
  gull and crab.
- All ten region palettes, horizons and motifs in four variants; landmarks for regions 0 to 3; six simple
  weather overlays on the battle variant.
- `WorldMap` complete, including just-lit and the finished-map shimmer; `CampScene`; `FrayMascot`;
  `MooringKnot`; `RopewalkScene` with levels 1 to 3; descriptions for everything; the gallery.

**Later**

- Landmarks for regions 4 to 9; weather on scene and camp variants; a look per region for each weather.
- Ropewalk level 4 and 5 art; a festival dressing of the Ropewalk and of tied islands (bunting, lanterns).
- A family-specific flourish in the settling one-shot (a Squall clearing to a small sun, a Tin Thing's key
  winding down).
- Seasonal map dressing through `@/core/almanac`.

## 12. Changes

Made after this file was first readable.

1. The first Loose End family is `ravels` (label "Ravel", art `le-ravels`), the id `rpg-content` and the packs use. `frays` and
   `le-frays` still resolve. Fray the mascot is not a Loose End, and the old name read as if he were.
2. Seats `a` and `b` are `campaign.seats` from `rpg-save`, not the order of member ids.
3. Planned art ids no longer block a pack's content test; they warn and draw the fallback.
4. The dark-theme selectors, the dev page and the nesting of `rpg-art` SVGs are settled (risk table).
5. Drawn since: Snarls 5 to 9 with their centres, all object variants plus a page (`leaf`) and a travel trunk (`trunk`), Hale and Hartley, newt, seal
   and angler locals, and a new local species, `turtle`. 108 ids, none planned (4.3, 4.11, 6.3).
6. Hale and Hartley are otters (6.3). The size limit is 50 KB (4.13).
