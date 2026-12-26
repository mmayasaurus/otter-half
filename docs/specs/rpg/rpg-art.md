# `rpg-art` — Hero and Gear Art

Kind: kit · Size: L · Priority 1 · Depends on: `rpg-engine` (types, `hash32`, `rollInt`) · Lives in `src/kits/rpg-art/`

Also imports: `react`, `@/core/fx` (`useReducedMotion` only). Nothing else: no SDK, no services, no other kit.

Read with: `docs/BRIEF.md`, `docs/PLATFORM.md` (sections 2, 3, 9, 10, 14, 15), `docs/specs/rpg/_overview.md`
(sections 2.2, 4.1, 5.1, 5.4, 8).

---

## 1. Summary and fantasy

`rpg-art` draws the two Tenders. Every hero on every Adventure screen is one small layered SVG figure built
from a shared rig: six Kin, nine poses, six expressions, and gear that is visibly worn and carried. The kit
also draws every small picture the domain needs: item icons with rarity frames, skill icons, the six mark
shapes, Calling crests, materials, map node glyphs and seven short effects.

Why it matters for two: the Adventure is the one place where each partner is a character they made, standing
next to the character their partner made. The pair must read as *a pair* at a glance: two different
silhouettes or colours, side by side, high-pawing, hauling on the two ends of one line. The kit guarantees
that any two looks stay tellable apart, and that both phones draw exactly the same picture from the same
saved look.

Everything is SVG and CSS written in code. There are no image files, no fonts inside art, no canvas drawing
except the optional cached raster for long lists.

---

## 2. Modes and two-player model

This is a presentational kit. It stores nothing, syncs nothing and sends no channel traffic.

- **Same picture on both phones.** A figure is a pure function of `(HeroLook, gear art ids, pose, expression,
  facing)`. The look is saved once by `rpg-save` in `rpg-save.heroes/{memberId}.look` as plain choices and hex
  colours (overview rule 4.2.1), so the two phones never compute colours separately. Random looks and
  identity-derived looks are computed on the phone of the partner who taps the button, then stored.
- **Who stands where.** Pair scenes always draw hero `a` on the left. Hero `a` is **seat `a` of `rpg-save`**
  (`campaign.seats`), as in battles, camps and tie-ups. Callers use `pairOrder(m1, m2, campaign.seats)`; only before a
  campaign exists does it fall back to earlier `joinedAt`, then lower member id. A screenshot one
  partner sends matches what the other sees. No screen puts "me" on the left on one phone and on the right
  on the other.
- **Telling the two apart.** `pairContrast()` measures how close the two heroes' main colours are. Under the
  floor (section 4.9), the hero creator (`rpg-hero`) offers a one-tap trim swap, and `HeroPair` applies the
  same swap as a render-only fallback so the pair is never two identical blobs, on either phone, even if
  nobody accepts the offer.
- **Partner away or offline.** Nothing changes. The partner's look is an ordinary cached document, so their
  hero draws at full colour, full size, with their gear. The kit has no "absent" tint, no greyed-out state
  and no sleeping pose applied by default (fairness rule 6.2.6: no screen says how long anyone has been
  away). When Fray holds an end, the `one-holds` pair scene shows the other hero sitting down with a biscuit,
  drawn exactly as warmly as the one standing.
- **Partner has not made a hero yet** (or has not joined the Raft): callers draw `HeroSilhouette`, a dashed
  outline with a loop of line where the face would be. It is an invitation, never a gap.
- **Offline.** The kit works fully offline; it never touches the network.
- **Unknown ids.** A look or gear id written by a newer client (a Kin or hat this build lacks) falls back to
  the nearest built part and never throws (section 4.11).

---

## 3. Public API

Single public entry: `src/kits/rpg-art/index.ts`. Features import only from `@/kits/rpg-art`.
Signatures from overview section 5.4 are kept; every addition is an optional prop or a new export.

### 3.1 Types and constants

```ts
import type { Id, MemberId, MarkId, CallingId, Rarity, Slot, NodeKind, HeroLook } from '@/kits/rpg-engine';

export type KinId = 'otter' | 'hare' | 'stoat' | 'heron' | 'seal' | 'newt';
export type Pose = 'idle' | 'ready' | 'act' | 'guard' | 'cheer' | 'frazzled' | 'sit' | 'pull' | 'wave';
export type Expression = 'calm' | 'grin' | 'oops' | 'determined' | 'sleepy' | 'touched';
export type Facing = 'left' | 'right';
export type LayerSlot = 'cape-back' | 'tool-back' | 'tail' | 'body' | 'garb' | 'arm-back' | 'head' | 'face'
  | 'hat-back' | 'ears' | 'hat-front' | 'arm-front' | 'tool-front' | 'fx';
export type AnchorName = 'hip' | 'neck' | 'chest' | 'belt' | 'back' | 'crown' | 'handF' | 'handB' | 'ground' | 'headTop';
export type PairScene = 'side-by-side' | 'high-paw' | 'pulling' | 'one-holds';
export type FxKind = 'splash' | 'glow' | 'spark' | 'knot-undo' | 'line-light' | 'shell-crack' | 'confetti';
export type NodeState = 'ahead' | 'next' | 'here' | 'done';

export const ART_V: number;                       // bump when a drawn id changes meaning; starts at 1
export const LAYER_ORDER: readonly LayerSlot[];   // the 14 slots, back to front, exactly as listed above
export const POSES: readonly Pose[];              // all nine
export const EXPRESSIONS: readonly Expression[];  // all six

export interface KinDef { id: KinId; name: string; blurb: string; available: boolean;
  ears: Id[]; tails: Id[]; faces: Id[]; markings: Id[] }      // first entry of each list is the default
export const KIN: readonly KinDef[];              // otter, hare, stoat, heron, seal, newt (always all six rows)

export interface FurPalette { id: Id; name: string; main: string; accent: string; trim: string }
export const FUR_PALETTES: readonly FurPalette[]; // 12 rows, section 6.1
export const TRIM_SWATCHES: readonly string[];    // 8 hex colours offered for trim, section 6.1

export const ART_IDS: readonly Id[];              // every id content may refer to, section 4.12
export const ART_INDEX: { gear: readonly Id[]; skill: readonly Id[]; material: readonly Id[] };
export function hasArt(id: Id): boolean;
export interface GearArtInfo { id: Id; slot: Slot; shape: Id; tint: Id; label: string; onFigure: boolean }
export function gearInfo(id: Id): GearArtInfo | undefined;   // 'gear-oar-plain' -> { slot: 'tool', shape: 'oar', ... }
```

### 3.2 Look helpers (pure, deterministic)

```ts
export function lookFromIdentity(member: { color: string }, seed: string): HeroLook;   // "start from my colours"
export function randomLook(seed: string): HeroLook;                                    // only available Kin
export function normalizeLook(raw: unknown): HeroLook;                                 // never throws; fills fallbacks
export function withKin(look: HeroLook, kin: KinId): HeroLook;       // keeps variant positions (2nd ears -> 2nd ears)
export function withPalette(look: HeroLook, paletteId: Id): HeroLook; // sets fur + palette from FUR_PALETTES
export function describeLook(look: HeroLook, o?: { name?: string; gearArt?: Id[]; pose?: Pose }): string; // alt text

export function colorDistance(hexA: string, hexB: string): number;   // OKLab distance x 100, one decimal
export interface PairContrast { main: number; trim: number; ok: boolean }
export function pairContrast(a: HeroLook, b: HeroLook): PairContrast;
export function suggestTrimSwap(mine: HeroLook, theirs: HeroLook): HeroLook | null;    // null when already ok
export function pairOrder<T extends { id: MemberId; joinedAt: number }>(m1: T, m2: T,
  seats?: { a: MemberId; b: MemberId | null }): [T, T];       // seats win when they name one of the two
```

### 3.3 Figures

```tsx
export interface HeroFigureProps {
  look: HeroLook;
  gearArt?: Id[];             // up to 3 gear art ids (tool, garb, charm); mementos and unknown ids are ignored
  pose?: Pose;                // default 'idle'
  expression?: Expression;    // default: the pose's own (section 4.3)
  size?: number;              // CSS px, square; default 96
  facing?: Facing;            // default 'right'
  aura?: MarkId | 'tether';   // motes in the fx slot + tinted ground ring
  title?: string;             // given: role="img" + <title>; omitted: aria-hidden
  animate?: boolean;          // default true; forced false under reduced motion or size < 40
  shadow?: boolean;           // ground shadow, default true
  className?: string;
}
export function HeroFigure(p: HeroFigureProps): JSX.Element;

export function HeroPortrait(p: { look: HeroLook; size?: number /* default 44 */; ring?: string /* CSS colour */;
  expression?: Expression; gearArt?: Id[] /* only hats, collars and neck charms show */; title?: string }): JSX.Element;

export function HeroPair(p: { a: HeroLook; b: HeroLook; scene: PairScene; size?: number /* height px, default 120 */;
  gearA?: Id[]; gearB?: Id[]; expressions?: [Expression, Expression];
  ids?: [MemberId, MemberId];         // tie-break for the auto trim swap
  autoTrim?: boolean;                 // default true
  tension?: number;                   // 'pulling' only: 0 slack .. 100 taut, default 60
  lit?: boolean;                      // 'pulling' only: the line glows amber
  title?: string; animate?: boolean }): JSX.Element;

export function HeroSilhouette(p: { size?: number; title?: string }): JSX.Element;   // "no Tender here yet"

export function HeroThumb(p: { look: HeroLook; gearArt?: Id[]; size?: number /* default 32 */; title?: string }): JSX.Element;
       // an <img> backed by a cached SVG data URL; for rows in long lists (the Yarn, codex)
export function heroBitmap(look: HeroLook, gearArt: Id[], px: number): Promise<ImageBitmap>;   // cached; for canvases
export function poseAnchor(pose: Pose, anchor: AnchorName, o?: { facing?: Facing; size?: number }): [number, number];
       // where a point of the rig lands inside a HeroFigure box, in px when size is given, else in 64-units
```

### 3.4 Icons and glyphs

```tsx
export function ItemIcon(p: { baseId: Id; art?: Id; rarity?: Rarity; plus?: number; twin?: boolean;
  size?: number /* default 48 */; title?: string }): JSX.Element;      // draws resolveGearArt(art ?? baseId)
export function SlotGlyph(p: { slot: Slot; size?: number; title?: string }): JSX.Element;   // empty-slot outline
export function SkillIcon(p: { id: Id; size?: number /* default 40 */; dim?: boolean; title?: string }): JSX.Element;
export function MarkIcon(p: { mark: MarkId; size?: number /* default 20 */; hollow?: boolean; title?: string }): JSX.Element;
export function CallingCrest(p: { calling: CallingId; size?: number /* default 40 */; title?: string }): JSX.Element;
export function MaterialIcon(p: { id: Id; size?: number /* default 28 */; title?: string }): JSX.Element;
export function NodeGlyph(p: { kind: NodeKind; state: NodeState; size?: number /* default 44 */; title?: string }): JSX.Element;
export function Fx(p: { kind: FxKind; at?: [number, number] /* percent of the positioned parent, default [50, 50] */;
  size?: number /* px, default 96 */; tone?: string /* CSS colour */; onDone?(): void }): JSX.Element;
```

`ItemIcon`: features that hold the `ItemBaseDef` pass `art={base.art}`; `baseId` is kept for the overview's
signature and is used only when `art` is missing (it then resolves only if the base id is itself a gear art
id). An unresolved id draws the **wrapped parcel** icon (brown paper, string, a tint picked by
`hash32(id) % 5`) and logs one `console.warn` per id in dev builds. Nothing ever throws.

`SkillIcon.id` is the value of `SkillDef.icon`, not the skill id. `MaterialIcon.id` accepts a material id
with or without the `mat-` prefix.

### 3.5 Usage examples

```tsx
import { HeroFigure, HeroPair, HeroPortrait, ItemIcon, MarkIcon, NodeGlyph, Fx,
         pairContrast, suggestTrimSwap, pairOrder, describeLook, lookFromIdentity } from '@/kits/rpg-art';

// Battle: my hero winding up, Soaked motes, an oar and a scarf
<HeroFigure look={me.look} gearArt={['gear-oar-plain', 'gear-scarf-trim']} pose="ready" aura="soaked"
            size={112} title={describeLook(me.look, { name: me.name, gearArt, pose: 'ready' })} />

// Tie-up: both heroes on the two ends of the line
const [first, second] = pairOrder(memberA, memberB, campaign?.seats);
<HeroPair a={heroOf(first).look} b={heroOf(second).look} ids={[first.id, second.id]}
          scene="pulling" tension={pullPct} lit={pullPct === 100} size={140}
          title={`${nameA} and ${nameB} hauling the line taut`} />

// Creator: gentle nudge when the two Tenders are nearly the same shade
const swap = partnerLook && !pairContrast(draft, partnerLook).ok ? suggestTrimSwap(draft, partnerLook) : null;
{swap && <Button variant="secondary" onClick={() => setDraft(swap)}>Swap my trim</Button>}

// Kitbag cell, a mark chip, a map node, a one-shot effect over a foe
<ItemIcon baseId={item.baseId} art={base.art} rarity={item.rarity} plus={item.plus} twin={!!item.twinOf} title={base.name} />
<MarkIcon mark="snagged" title="Snagged" />
<NodeGlyph kind="camp" state="next" title="Kettle stop, next" />
<div className="relative"><LooseEnd .../>{hit && <Fx kind="splash" at={[50, 40]} onDone={() => setHit(false)} />}</div>
```

---

## 4. Rules and mechanics

### 4.1 The rig

- One `viewBox="0 0 64 64"` per figure. The ground line is `y = 58`. The figure is authored **facing right**
  in three-quarter view; `facing="left"` wraps all slots in `translate(64 0) scale(-1 1)`.
- The root is `<svg width={size} height={size} viewBox="0 0 64 64" overflow="visible">`. Its inline `style`
  sets the colour properties of section 4.7. A backdrop ground shadow (ellipse `cx 32 cy 58.5 rx 13 ry 2.6`,
  fill `rgb(var(--oh-shadow-rgb) / 0.18)`) is drawn before the slots; it is not a slot.
- Exactly 14 slot groups follow, in `LAYER_ORDER`, each `<g data-slot="…">`. Empty slots are omitted; the
  ones present are always in order. Nothing is ever drawn outside a slot group.
- **Coordinate spaces.** *World* = viewBox units. *Body-local* = origin at the hip, torso spans `y -24 … +2`,
  `x -11 … +11`. *Head-local* = origin at the head centre, head spans about `±11` by `±10`. *Tool-local* =
  origin at the grip, the tool points up (`-y`), and must stay inside `x -7 … +7`, `y -20 … +6`.
  *Charm-local* = an 8 by 8 box centred on the origin.
- **Outline.** Every filled shape has `stroke: var(--rpg-ink); stroke-width: 1.4; stroke-linejoin: round;
  paint-order: stroke`. Limbs are stroked paths drawn twice (ink at width 6.4 under colour at width 5).
- **Shapes are shared strings.** Every path lives once in a `shapes` map (`Record<Id, { d: string; box: [x0, y0, x1, y1] }>`).
  Parts refer to shapes by id. Numbers in path strings use at most one decimal.
- **What each slot holds.**

| # | Slot | Contents |
|---|---|---|
| 1 | `cape-back` | garb parts flagged `cape-back` (cloak back, slicker tail flap) |
| 2 | `tool-back` | the Tool when the pose stows it (`toolAt: 'back'` or `'ground'`) |
| 3 | `tail` | Kin tail, rotated about its root by the pose's tail angle |
| 4 | `body` | back foot, front foot, torso, belly patch, body markings, the **Tender's cord** |
| 5 | `garb` | garb torso parts, then Charm parts at `neck`, `chest` or `belt` |
| 6 | `arm-back` | far arm in `--rpg-shade`, its paw, optional sleeve cuff |
| 7 | `head` | head shape, muzzle or beak, head markings |
| 8 | `face` | eyes, brows, nose, mouth, whisker dots, blush and other extras |
| 9 | `hat-back` | hat brim behind the head |
| 10 | `ears` | far ear in `--rpg-shade`, near ear (or crest, or frill) |
| 11 | `hat-front` | hat crown and front brim |
| 12 | `arm-front` | near arm, paw, optional sleeve cuff |
| 13 | `tool-front` | the Tool in the paw, then the **grip nub**; pose props (biscuit, line coil) |
| 14 | `fx` | aura motes, the Frazzled scribble, sparkles |

- **Root element.** Every component that renders an `<svg>` sets `width`, `height` and `viewBox` as **attributes**, never sizes by
  CSS alone. `rpg-art-world` nests `HeroFigure` and `MarkIcon` inside its own SVGs, where a CSS-only size mis-scales.
- **Tender's cord.** Every hero wears a short cord across the chest in `--rpg-trim` (a 2-unit band from
  body-local `(-6, -20)` to `(8, -8)`). It guarantees the trim colour is always visible. Garb draws over it,
  and every garb shape has its own trim piping path, so trim still shows.
- **Grip nub.** After a hand-held tool, the rig draws an ellipse (`rx 1.9 ry 1.4`, fill `--rpg-main`, ink
  outline) at tool-local `(0, 0.6)` so the paw reads as wrapped round the shaft.
- **Arms.** `armPath(S, H, bend)`: `M` = midpoint of shoulder `S` and hand `H`; `N` = unit vector of `H - S`
  rotated 90 degrees clockwise; elbow `E = M + N * bend`; path `M S Q E H`. Front bend `+3`, back bend `-3`.
  Shoulders are body-local `(6, -18)` front and `(-5, -18)` back, moved by the pose's body transform. The paw
  is a circle `r 3` at `H` (heron: wingtip shape; seal: paddle shape). All results round to one decimal.
- **Body transform.** `translate(hip) rotate(lean) scale(squashX/100, squashY/100)`. The head is placed by its
  own world anchor, not by the body transform; feet are placed by world anchors.

### 4.2 Fixed anchors

| Anchor | Space | Value | Used by |
|---|---|---|---|
| `neck` | body-local | `(1, -24)` | head attach check, scarves, pendants |
| `chest` | body-local | `(3, -13)` | pins |
| `belt` | body-local | `(1, -5)` | bells, compasses |
| `back` | body-local | `(-6, -14)`, tool rotation `150` | stowed tools (drawn in `tool-back`) |
| `crown` | head-local | `(0, -9)`; hat base is 18 wide | hats |
| `headTop` | head-local | `(0, -11)` | aura motes, Frazzled scribble, name tags by callers |
| `ground` | world | `(15, 57)`, tool rotation `95` | a tool set down (Frazzled) |
| ear roots | head-local | far `(5, -9)`, near `(-4, -8.5)` | ears, crests, frills |
| eyes | head-local | near `(1.5, -2)`, far `(8, -2.5)` (far eye at 85 percent size) | face |
| nose, mouth | head-local | `(10, 1.5)`, `(6.5, 5)` | face |
| tail root | body-local | `(-9, -3)` | tail |

### 4.3 Pose table

World coordinates, facing right. `lean` in degrees (positive leans forward, toward `+x`). Feet are
`(x, y, rotation)`. `tool` says where the Tool goes and its rotation when held (`0` = straight up, positive
tips forward).

| Pose | hip | lean | squash x/y | head (x, y, rot) | handF | handB | back foot | front foot | tail | tool | default expression |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `idle` | 32, 51 | 0 | 100/100 | 33, 21, 0 | 41, 41 | 24, 42 | 27, 56.5, 0 | 36, 56.5, 0 | 0 | hand, 8 | calm |
| `ready` | 31, 51 | 6 | 100/100 | 35, 21, -3 | 44, 37 | 39, 41 | 25, 56.5, 0 | 37, 56.5, 0 | 12 | hand, 32 | determined |
| `act` | 33, 51 | 14 | 96/103 | 41, 21.5, 6 | 46, 31 | 25, 36 | 23, 56.5, -8 | 40, 56.5, 0 | 24 | hand, 60 | determined |
| `guard` | 31, 52 | -4 | 105/95 | 31, 23, -3 | 42, 35 | 40, 42 | 26, 56.5, 0 | 38, 56.5, 0 | -10 | hand, -14 | determined |
| `cheer` | 32, 50 | 0 | 98/103 | 33, 19, -6 | 44, 13 | 21, 14 | 28, 56, 0 | 36, 56, 0 | 30 | back | grin |
| `frazzled` | 31, 55 | -8 | 108/90 | 29, 30, 12 | 40, 45 | 22, 53 | 40, 57, -22 | 46, 56.5, -30 | -20 | ground | oops |
| `sit` | 31, 55 | -3 | 104/94 | 32, 26, 0 | 41, 48 | 25, 50 | 40, 57, -18 | 46, 56.5, -24 | 10 | back | calm |
| `pull` | 28, 52 | -16 | 100/100 | 24, 22, -6 | 44, 38 | 40, 40 | 31, 56.5, 0 | 41, 56, -6 | -26 | back | determined |
| `wave` | 32, 51 | 0 | 100/100 | 33, 21, 5 | 45, 16 | 24, 42 | 27, 56.5, 0 | 36, 56.5, 0 | 6 | back | grin |

Pose rules:

- The explicit `expression` prop always wins over the pose default.
- `frazzled` adds two things regardless of gear: a **biscuit** prop in the front paw (`tool-front`) and a
  slow spiral scribble at `headTop + (8, -4)` (`fx`). The scribble is a line drawing, never stars or birds.
- `sit` adds no props. `one-holds` (section 4.8) adds the biscuit to its sitting hero.
- `pull` puts both paws on the line. The line itself is drawn by the caller (`HeroPair`, or `rpg-art-world`
  via `poseAnchor('pull', 'handF')`).
- `act` and `guard` are one-shot poses: their entrance animation plays each time the `pose` prop changes to
  them (section 8).
- Bounds rule (tested): with any Kin, any pose and any tool, every anchor lies inside `0 … 64` and every
  shape box, after its transform, lies inside `-2 … 66` on both axes. Hats may reach `y = -2`; hare ears may
  reach `y = -3` (the one allowed exception, which is why the root has `overflow="visible"`).

### 4.4 Kin

All Kin share the torso, limbs, anchors, poses, expressions and gear. They differ only in the parts below.
Scale notes are applied as a head or torso transform; anchors do not move, so gear fits everyone.

| Kin | v1 | Head and muzzle | `ears` slot (first = default) | Tails | Paws and feet | Markings | Blurb |
|---|---|---|---|---|---|---|---|
| **otter** | yes | round head, broad pale muzzle, whisker dots | `otter-round`, `otter-tufted`, `otter-notched` | `otter-rudder` (thick taper), `otter-curl` | round paws, oval feet | `none`, `bib`, `mask`, `socks` | Steady paws, never far from water. |
| **hare** | yes | slightly taller head (y scale 104), cleft muzzle | `hare-tall`, `hare-lop` (near ear folded), `hare-swept` | `hare-scut`, `hare-tuft` | round paws, long feet (x scale 130) | `none`, `blaze`, `eartips`, `socks` | Quick off the mark, quicker to listen. |
| **heron** | yes | smaller head (scale 90), long beak in `--rpg-trim`, no muzzle patch | `heron-plume`, `heron-crest`, `heron-sleek` (crest feathers) | `heron-fan`, `heron-train` | wingtip paws, three-toed feet on thin legs (legs 6 units, hip stays put) | `none`, `cap`, `eyestripe`, `streaks` | Patient. Sees the whole shoreline. |
| **stoat** | later | small head (scale 92) set 1 unit higher, slim torso (x scale 90) | `stoat-button`, `stoat-perked`, `stoat-nicked` | `stoat-brush` (tip in trim), `stoat-whip` | round paws | `none`, `bib`, `saddle`, `socks` | Small, bendy, hard to argue with. |
| **seal** | later | wide head (x scale 108), big whisker pads, no outer ears | `seal-smooth` (nothing drawn), `seal-nubs`, `seal-brows` | `seal-flukes`, `seal-fan` | paddle paws, flipper feet | `none`, `spots`, `rings`, `bib` | Unbothered by weather of any kind. |
| **newt** | later | flat wide head (y scale 88), wide mouth line, eyes set 1.5 higher, no muzzle patch | `newt-frill`, `newt-crest`, `newt-smooth` | `newt-paddle`, `newt-curl` | three-finger paws | `none`, `belly-spots`, `back-stripe`, `freckles` | Sunbathes professionally. Thinks in tides. |

`faces` for every Kin: `<kin>-bright`, `<kin>-wry`, `<kin>-soft`. They are modifiers on top of the
expression (section 4.5), not separate drawings.

`KIN[i].available` is `true` for otter, hare and heron in v1. The creator lists only available Kin.
`randomLook` picks only available Kin. A stored look with an unavailable or unknown Kin draws as otter with
the same palette and the default otter parts.

Marking placement: `bib` = accent patch from chin to chest; `mask` = shade band across both eyes; `socks` =
accent on paws and feet; `blaze` = accent stripe forehead to nose; `eartips` = trim on the top third of each
ear; `cap` = shade crown; `eyestripe` = ink line through the eye to the nape; `streaks` = four short shade
dashes on the chest; `saddle` = shade patch on the back; `spots` and `rings` = five shade dots or rings on
back and flank; `belly-spots` = four trim dots on the belly; `back-stripe` = trim line nape to tail root;
`freckles` = six shade dots across the cheeks.

### 4.5 Expressions

Drawn in the `face` slot. Brows are 3-unit lines, stroke 1, in `--rpg-ink`; `dy` is the offset above the eye.

| Expression | Eyes | Brows (near rot / far rot, dy) | Mouth | Extras |
|---|---|---|---|---|
| `calm` | `dot` (circle r 1.5, one shine) | none | `smile` (3-unit upward arc) | none |
| `grin` | `arc-up` (closed, happy) | none | `grin` (open half-round, 4 wide, tongue dot) | blush on the near cheek |
| `oops` | `wide` (r 1.9 inside a pale ring r 2.4) | 12 / -12, dy -4.2 | `o` (ellipse 1.2 by 1.5) | one drop at head-local `(-4, -5)` |
| `determined` | `dot` | -18 / 18 (inner ends down), dy -2.8 | `set` (2.6-unit flat line, corner turned down) | none |
| `sleepy` | `lid` (lower half-circle under a lid line) | none | `drift` (soft wavy line) | one small ring bubble at `(12, -6)` |
| `touched` | `spark` (dot, two shines, soft lower lid line) | 10 / -10, dy -3.6 | `wobble` (small wavy smile) | blush, one glint under the near eye |

Face modifiers from `look.face`: `…-bright` enlarges eye radius by 0.3; `…-wry` raises the far brow by 1.2
(drawing a brow even when the expression has none) and shifts the mouth 0.8 toward the muzzle tip;
`…-soft` draws a lid line over the top 30 percent of each eye. Modifiers apply to every expression.

Beaks and wide mouths: heron mouths map to the beak (`smile`, `set`, `drift`, `wobble` = closed beak with
the matching curve on the gape line; `grin`, `o` = lower mandible opened 12 degrees). Newt mouths are drawn
6 units wide along the head edge.

Dark fur rule: when the main colour's OKLab lightness is under 0.42, eyes get a 0.8-unit ring in
`--rpg-accent` so they stay visible. No letters, numerals or punctuation are ever drawn as art.

### 4.6 Gear on the figure

A gear art id is `gear-<shape>-<tint>`. `gearArt` may hold at most one id per visible slot (`tool`, `garb`,
`charm`); a second id for the same slot is ignored (first wins); `memento` ids and unresolved ids are
skipped silently. Order in the array does not matter.

| Slot | Authored in | Layers it may own | Placement |
|---|---|---|---|
| Tool | tool-local | `tool-front` when held, `tool-back` when stowed or set down | `translate(handF) rotate(toolRot)`; stowed: `back` anchor through the body transform; set down: `ground` |
| Garb (torso) | body-local | `garb`, optionally `cape-back`, optional sleeve cuffs on both arm slots | follows the body transform; cuffs sit at 70 percent along each arm path |
| Garb (hat) | head-local | `hat-back` and `hat-front` | follows the head; tall ears poke above the brim |
| Charm | charm-local | `garb` (drawn after the garb) | `translate(anchor)` where anchor is the shape's `neck`, `chest` or `belt` |
| Memento | icon box | none | icon only |

Every Tool works in every pose because only the grip moves. No gear shape may depend on a Kin part.
One item may own several layers (the cloak owns `cape-back` and a collar in `garb`; the hat owns two).

### 4.7 Colour

Root custom properties (inline style on each figure's `<svg>`):

| Property | Value |
|---|---|
| `--rpg-main`, `--rpg-accent`, `--rpg-trim` | `look.palette` as stored |
| `--rpg-ink` | `mix(main, #1E1A22, 62%)` (outline) |
| `--rpg-shade` | `mix(main, #1E1A22, 18%)` (far ear, far arm, shade markings) |
| `--rpg-blush` | `#E88F86` at 55 percent opacity |
| `--g1`, `--g2`, `--g3` | set on each gear group from its tint row (section 6.4); the `trim` tint sets `--g1: var(--rpg-trim)` |

`mix(a, b, t)` is a per-channel sRGB blend rounded to integers. Verified examples: main `#7A5236` gives ink
`#412F2A` and shade `#694832`; main `#EFEADF` gives ink `#6D696A` and shade `#C9C5BD`.

Gradients (belly sheen, aura ring, lantern glow, the Storied frame) take ids `rpga-<uid>-<name>`, where
`uid` is `useId()` with every character outside `[A-Za-z0-9_-]` removed. Two figures on one page never
share an id (tested). The string and bitmap paths use `uid = 'b'`.

Chrome that is not character art (rarity frames, node rings, skill roundels, portrait rings, pips) uses the
design tokens through Tailwind utilities (`stroke-line`, `fill-surface`, `text-ink-3` with `currentColor`)
or `var(--oh-*)`, so both themes work. Character and gear colours are fixed hex values from the look and
tint tables; they are art, not UI, and do not change with the theme.

Night Cove rim: in the dark theme, a figure whose main lightness is under 0.42 gets the class `rpga-rim`
(`filter: drop-shadow(0 0 0.7px var(--oh-rim))`) so dark fur keeps its edge against dark water. The class is always set; the
rule applies in the platform's two dark cases only: `:root[data-theme='dark'] .rpga-rim`, and inside
`@media (prefers-color-scheme: dark)` `:root:not([data-theme='light']):not([data-theme='dark']) .rpga-rim`. No component
reads the theme in JavaScript.

### 4.8 Pair scenes

`HeroPair` draws one `<svg>` with a wide viewBox holding two rigs. `a` is always left and faces right; `b`
is always right and faces left (mirrored). `size` is the rendered height; width follows the viewBox.

| Scene | viewBox | Offsets (a, b) | Poses | Extras |
|---|---|---|---|---|
| `side-by-side` | `0 0 112 64` | `0`, `48` | idle, idle | default expressions calm, calm |
| `high-paw` | `0 0 112 64` | `6`, `42` | cheer, cheer with each hero's `handF` moved to local `(50, 17)` so the paws meet at world `(56, 17)` | a 4-point sparkle at the meeting point; expressions grin, grin |
| `pulling` | `0 0 128 64` | `0`, `64` | pull, pull | the line, section below |
| `one-holds` | `0 0 112 64` | `0`, `50` | `a` ready with a line coil prop in the front paw; `b` sit with the biscuit | expressions determined, calm |

Hero `a`'s world x is `offset + localX`; the mirrored hero `b`'s world x is `offset + 64 - localX`
(so `b`'s `handF` at local 44 with offset 64 lands at world 84).

The line in `pulling`: from `a`'s `handF` `(44, 38)` to `b`'s `(84, 38)`, `M44 38 Q64 (38 + sag) 84 38`,
`sag = round((100 - tension) * 6 / 100)` (6 units slack, 0 taut), stroke 2.2 in `#C8A46A` over ink 3.4, with
twist ticks every 4 units. A pretzel knot 7 by 5 sits at the curve's midpoint. With `lit`, the line and knot
switch to `#F2B84B` with a soft glow gradient. Tails that extend past the scene edge are allowed to bleed.

In every scene the caller may pass `gearA` / `gearB`; `pulling`, `high-paw` and `one-holds` stow tools on
the back.

### 4.9 Contrast floor and the trim swap

- `colorDistance(x, y)`: convert both sRGB hex colours to OKLab with the published OKLab matrices and return
  `round(1000 * sqrt(dL² + da² + db²)) / 10`. Verified vectors: `#7A5236` vs `#C2532B` = 13.6;
  `#CDAE8C` vs `#DB9A12` = 9.9; `#2F7F86` vs `#4F7A8C` = 3.4; identical colours = 0.
- `pairContrast(a, b)`: `main = colorDistance(a.palette.main, b.palette.main)`,
  `trim = colorDistance(a.palette.trim, b.palette.trim)`, **`ok = main >= 9 || trim >= 18`**.
- The 12 stock palettes are spaced so that any two different ones have `main >= 9.9` (tested). The floor can
  therefore only fail for the same palette twice or for identity-derived colours.
- `suggestTrimSwap(mine, theirs)`: returns `null` when `ok`. Otherwise, from `TRIM_SWATCHES` in list order,
  pick the swatch `t` that maximises `min(colorDistance(t, theirs.palette.trim), colorDistance(t, mine.palette.main))`
  among those with distance to their trim `>= 18` and to my main `>= 12`; ties go to the earlier swatch. If
  none qualifies, use the swatch with the highest minimum anyway. Return `mine` with only `palette.trim`
  replaced. Kin, parts, main and accent never change.
- **Who is asked.** Only the partner currently editing their look sees the offer (in `rpg-hero`). The other
  partner's saved look is never changed by this kit or by a suggestion. Copy for the offer: "Your Tenders
  are nearly the same shade. Swap your trim so they tell apart at a glance?" Buttons: "Swap my trim" and
  "Keep it". Declining is remembered by the caller, not here.
- **Render-only fallback** (`HeroPair`, `autoTrim` default true): when `!ok`, exactly one hero is drawn with
  `suggestTrimSwap(that, other)` applied. Which one: the hero whose id sorts later in `ids`; without `ids`,
  the hero whose `hash32(stableStringify(look))` is larger; if equal, `b`. Both phones therefore pick the
  same hero. Nothing is saved.
- Colour is never the only difference in a pair: left versus right position is fixed, and names are shown by
  the caller. The trim swap is a comfort, not the sole signal.

### 4.10 Look helpers

- `stableStringify(look)`: keys in the fixed order `kin, fur, face, ears, tail, markings, palette.main,
  palette.accent, palette.trim`; used for hashing and caching.
- `randomLook(seed)`: `kin = available[rollInt(seed, 'look|kin', n)]`, then `ears`, `tail`, `face`,
  `markings`, `fur` each by `rollInt(seed, 'look|<part>', listLength)` over that Kin's lists and
  `FUR_PALETTES`. `palette` is copied from the chosen row. Same seed, same look, on any phone (golden vectors
  for seeds `'a'`, `'b'`, `'otter'` are pinned in the test once the engine exists).
- `lookFromIdentity(member, seed)`: Kin `otter`; parts by `rollInt(seed, 'look|<part>', n)` as above;
  `fur = 'custom'`; palette from the member colour in OKLCH `(L, C, h)`:
  `main = oklch(clamp(L, 0.45, 0.80), min(C, 0.11), h)`;
  `accent = oklch(0.93, min(C_main, 0.04), h)`;
  `trim = oklch(L_main >= 0.62 ? 0.45 : 0.74, 0.11, h + 165)`; each converted to sRGB with channels clamped
  and written as upper-case hex. Verified: `#0F5F5C` gives main `#14625F`, accent `#CAF1EE`, trim `#E28DAD`;
  `#F6C75A` gives `#DEB966`, `#F4E7CA`, `#1C5790`; `#FFFFFF` gives `#BEBEBE`, `#E8E8E8`, `#255691`. An
  unparseable colour falls back to the first stock palette.
- `withKin(look, kin)`: for each of ears, tail, face, markings, find the index of the current id in the old
  Kin's list (0 if missing) and take the id at the same index in the new Kin's list (clamped). Palette and
  `fur` are kept.
- `describeLook`: `"<name>, a <kin name> Tender with <colour word> <coat> and <colour word> trim[, wearing
  <garb label>][, carrying <tool label>][, with <charm label>]; <pose phrase>."` `<coat>` is "feathers" for a heron, "skin" for a newt and "fur" for
  every other Kin. The colour word before it is the stock
  palette's name in lower case when `fur` is a stock id and `palette.main` equals that row's main; otherwise,
  and always for trim, it is the nearest by `colorDistance` of these 18 named colours (ties to the earlier):
  brown `#7A5236`, sand `#CDAE8C`, gray `#8A8D93`, green `#557A45`, blue `#34508A`, rust `#C2532B`,
  violet `#5A4A8A`, lilac `#9B78C8`, black `#35343B`, teal `#2F7F86`, sea green `#58B8A0`, pink `#DB7A8E`,
  gold `#DB9A12`, cream `#EFEADF`, slate `#4F7A8C`, plum `#8A4A6B`, red `#A8472F`, orange `#D98A2B`.
  Gear labels are `<tint id> <shape label>` ("kelp scarf", "plain oar"); the `trim` tint reads "matching".
  Pose phrases: idle "standing easy", ready "ready to go", act "mid-move", guard "braced",
  cheer "cheering", frazzled "sitting down with a biscuit", sit "sitting", pull "hauling on a line",
  wave "waving". Without `name` the sentence starts "A <kin name> Tender …".

### 4.11 Fallbacks (never throw, never blank)

| Input | Result |
|---|---|
| unknown or unavailable `kin` | otter parts, same palette |
| unknown `ears`, `tail`, `face`, `markings` id | that Kin's default (first) entry; `markings` defaults to `none` |
| palette colour not `#RRGGBB` | the matching field of the first stock palette |
| unknown gear id in `gearArt` | skipped on the figure; parcel icon in `ItemIcon` |
| unknown skill icon id | the `sk-basic` glyph; if the id ends in a Calling name, in that Calling's roundel |
| unknown material id (all supplies, ingredients and fish in v1) | a tied sack glyph; body tint `hash32(id) % 5`, and a tag on its string that is a disc, square, leaf, fish or star by `floor(hash32(id) / 5) % 5`, so 25 looks and two provisions rarely match. The name always stands next to it. No dev warning: this is the normal look until the icons exist |
| unknown pose or expression at runtime | `idle`, `calm` |
| `size` not a positive finite number | the component's default size |

`normalizeLook(raw)` applies the first three rows and returns a complete `HeroLook`. `HeroFigure` calls it
on every look it receives.

### 4.12 Art ids

`ART_IDS` is the sorted, de-duplicated union of:

- `gear-<shape>-<tint>` for every row of section 6.4 (145 ids),
- `sk-<glyph>` and `sk-<glyph>-<calling>` for every glyph of section 6.5 (36 x 7 = 252 ids),
- `mat-spare-line`, `mat-tumbled-glass`, `mat-weathered-plank`, `mat-ember-salt`,
- `mark-<markId>` (6), `crest-<callingId>` (6), `node-<kind>` (8), `fx-<kind>` (7), `kin-<kinId>` (6),
  `pose-<pose>` (9).

All ids are lower-case kebab-case, unique, and never renamed or reused. A retired id keeps resolving to its
replacement through an `ALIASES` map. `ART_V` is bumped when ids are added.

Contract for content authors: `ItemBaseDef.art` is a `gear-…` id whose slot equals the item's slot;
`SkillDef.icon` is an `sk-…` id; `rpg-content`'s test passes `artIds: [...ART_IDS, ...WORLD_ART_IDS]`.

### 4.13 Rasters for long lists

- `HeroThumb` renders `<img width height alt src>` whose `src` is
  `'data:image/svg+xml;utf8,' + encodeURIComponent(heroSvgString(look, gearArt, { pose: 'idle', crop: 'portrait' }))`.
  The string is cached in an LRU of 64 entries keyed by `hash32(stableStringify(look) + '|' + gearArt.join(','))`.
  No animation, no `useId`.
- `heroBitmap(look, gearArt, px)`: the same string at full figure crop, rasterised at
  `ceil(px * min(devicePixelRatio, 3))`: SVG blob to `Image` (decode) to a canvas (`OffscreenCanvas` when
  present) to `createImageBitmap(canvas)`. LRU of 48 bitmaps keyed by the look hash plus `px`; an evicted
  bitmap is `close()`d. Concurrent calls for the same key share one promise. A rejected decode rejects the
  promise and removes the key; callers fall back to `HeroFigure`.
- Use inline `HeroFigure` when at most 8 figures are on screen; use `HeroThumb` for lists.

### 4.14 Budget

At most 60 KB gzipped for the whole kit, split so features load only what they draw: hero rig, Kin parts
and pose table at most 26 KB; shared gear shapes at most 10 KB; icons, glyphs and Fx at most 22 KB; helpers
7 KB (six Kin rows, 12 palettes, 18 colour words, the colour maths and the wording of `describeLook`). Modules have no top-level side effects, so a feature that imports only `MarkIcon` and `NodeGlyph`
does not pull hero parts. A unit test gzips the source text of each group and fails over budget.

---

## 5. Data model

The kit owns **no collections, no documents, no private documents, no compare-and-set writes and no channel
messages.**

| Data | Where it lives | Notes |
|---|---|---|
| `HeroLook` | `rpg-save.heroes/{memberId}.look` (owned and written by `rpg-save`) | type from `rpg-engine`; this kit only reads it through props |
| Equipped gear | `rpg-save.heroes/{memberId}.equip` + `rpg-save.items/{uid}` | callers map each equipped item to `ItemBaseDef.art` and pass `gearArt` |
| Caches | in memory only | SVG string LRU (64), bitmap LRU (48); dropped on reload; never persisted |

`HeroLook` as this kit interprets it (about 180 bytes of JSON, inside the 1 KB hero budget):

```ts
interface HeroLook {
  kin: Id;            // a KinId
  fur: Id;            // a FUR_PALETTES id, or 'custom' (identity-derived or trim-swapped); creator highlight only
  face: Id;           // '<kin>-bright' | '<kin>-wry' | '<kin>-soft'
  ears: Id;           // one of KIN[kin].ears
  tail: Id;           // one of KIN[kin].tails
  markings?: Id;      // one of KIN[kin].markings; absent = 'none'
  palette: { main: string; accent: string; trim: string };   // '#RRGGBB'; the only colours ever drawn
}
```

Rendering reads `palette` only; `fur` never changes a pixel. After a trim swap `fur` stays as it was (the
main colour is still that palette's). Additive fields a later version adds are ignored by older clients.

Internal shapes (not exported, listed so the builder does not have to invent them):

```ts
type Tint = 'main' | 'accent' | 'trim' | 'shade' | 'ink' | 'g1' | 'g2' | 'g3' | 'none';
interface ShapeDef { d: string; box: [number, number, number, number] }
interface PartRef { shape: Id; tint: Tint; slot: LayerSlot; stroke?: boolean; opacity?: number }
interface PoseDef { hip: [number, number]; lean: number; squash: [number, number]; head: [number, number, number];
  handF: [number, number]; handB: [number, number]; feet: [[number, number, number], [number, number, number]];
  tail: number; toolAt: 'hand' | 'back' | 'ground'; toolRot: number; expression: Expression; props?: Id[]; anim: Id }
interface GearShapeDef { shape: Id; slot: Slot; label: string; tintClass: 'wood' | 'rope' | 'cloth' | 'metal' | 'keepsake';
  parts: PartRef[]; charmAt?: 'neck' | 'chest' | 'belt'; hat?: boolean; cuffs?: boolean;
  icon: { scale: number; rotate: number; dx: number; dy: number } }
interface SvgNode { tag: string; attrs: Record<string, string | number>; children?: SvgNode[] }
function composeHero(i: { look: HeroLook; gearArt: Id[]; pose: Pose; expression?: Expression; facing: Facing;
  aura?: MarkId | 'tether'; uid: string; animate: boolean; shadow: boolean; crop?: 'figure' | 'portrait' }): SvgNode;
function toSvgString(n: SvgNode): string;       // used by HeroThumb and heroBitmap
```

`composeHero` is the single source of truth: React components render its tree with `createElement`, the
raster path serialises it. Both are therefore identical by construction.

---

## 6. Content needed

All shapes are original drawings in one style: chunky rounded silhouettes, one ink outline, flat fills, at
most one soft gradient per figure, no texture. The builder draws the full set; the examples fix the style.

### 6.1 Palettes (complete)

| id | Name | main | accent | trim |
|---|---|---|---|---|
| `river-brown` | River brown | `#7A5236` | `#E9D3B4` | `#2F7F86` |
| `sandbar` | Sandbar | `#CDAE8C` | `#F8EBD3` | `#A8472F` |
| `driftwood-gray` | Driftwood gray | `#777C8E` | `#E3E3E6` | `#D98A2B` |
| `kelp` | Kelp | `#557A45` | `#DDE6C2` | `#C9573F` |
| `ink-blue` | Ink blue | `#34508A` | `#D5E2F0` | `#E2B13C` |
| `ember` | Ember | `#C2532B` | `#F3D9B8` | `#2E5E6B` |
| `fog-lilac` | Fog lilac | `#9B78C8` | `#ECE4F2` | `#3E7A5C` |
| `tar-black` | Tar black | `#35343B` | `#C9C3B8` | `#D9A43A` |
| `sea-foam` | Sea foam | `#58B8A0` | `#F0F5E6` | `#8A4A6B` |
| `rose-shell` | Rose shell | `#DB7A8E` | `#F8E6E0` | `#3D6A8A` |
| `honey` | Honey | `#DB9A12` | `#FBEFC9` | `#5A4A8A` |
| `chalk` | Chalk | `#EFEADF` | `#CDB99B` | `#4F7A8C` |

Checked: the smallest main-to-main distance between two rows is 9.9 (sandbar and honey).

`TRIM_SWATCHES`, in order: `#2F7F86`, `#A8472F`, `#D98A2B`, `#5A4A8A`, `#3E7A5C`, `#E2B13C`, `#8A4A6B`,
`#F3EBDD`.

### 6.2 Kin parts

Per Kin: 1 head, 1 muzzle or beak, 3 ear-slot shapes (near and far share one shape), 2 tails, 3 markings,
plus any special paw and foot. That is about 11 shapes per Kin, 33 for v1 and 66 in total. Shared by all:
torso, belly patch, foot, paw, cord, biscuit, line coil, scribble, 5 eye shapes, 6 mouths, brow, blush.

### 6.3 Example shapes (style reference; original)

| Shape | Space | Path |
|---|---|---|
| torso | body-local | `M-11-6C-11-17-7-24 0-24S11-17 11-6C11 0 6 2 0 2S-11 0-11-6Z` |
| otter head | head-local | `M-11 0C-11-6.5-6-10 0-10S11-6.5 11 0 6.5 9.5 0 9.5-11 6.5-11 0Z` |
| `otter-round` ear | origin at the ear root | `M-2.6 0A2.6 2.8 0 0 1 2.6 0Z` |
| `hare-tall` ear | origin at the ear root | `M-2.2 0C-3.4-6-2.4-12 0-13 2.4-12 3.4-6 2.2 0Z` |
| `otter-rudder` tail | origin at the tail root, extends toward `-x` | `M0-3.5C-6-4-12-2-15 2-11 3.5-5 4 0 3.5Z` |
| oar shaft, oar blade | tool-local | `M-.9 6V-9H.9V6Z` and `M-3.2-9C-3.6-14-2.4-19 0-20 2.4-19 3.6-14 3.2-9Z` |
| scarf wrap, scarf end | body-local | `M-8-23C-4-20 5-20 9-23L10-19C5-16-4-16-9-19Z` and `M5-19 8-9 4-8 2-18Z` |
| Soaked silhouette | 24 box | `M12 2.5C8 8 5.5 11.5 5.5 15a6.5 6.5 0 0 0 13 0C18.5 11.5 16 8 12 2.5Z` |
| Lit silhouette | 24 box | `M12 2 14.2 9.8 22 12 14.2 14.2 12 22 9.8 14.2 2 12 9.8 9.8Z` |
| scene node bubble | 32 box | `M6 7h20a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H15l-5 5v-5H6a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3Z` |

### 6.4 Gear shapes and tints

35 base shapes. `onFigure` is false only for mementos. Gloves and mittens are drawn on the paws, slippers and boots on the feet
(`GearShape.on`), so they show on every pose.

| Slot | Shape id | Label | What it looks like | Layers | Tint class |
|---|---|---|---|---|---|
| tool | `oar` | oar | short shaft, leaf blade up | tool | wood |
| tool | `boathook` | boathook | pole with a blunt hook and a rounded point | tool | wood |
| tool | `barrel-lid` | barrel lid | round planked lid with a rope handle, held like a shield | tool | wood |
| tool | `ladle` | ladle | long handle, deep bowl, a curl of steam | tool | wood |
| tool | `block-hook` | block and hook | pulley block on a short pole with a hanging hook | tool | wood |
| tool | `heaving-line` | heaving line | three coils of rope with a knotted ball end | tool | rope |
| tool | `windsock` | windsock | striped cloth sock on a stick, tail lifted | tool | cloth |
| tool | `lantern-pole` | lantern pole | small glass lantern on a staff, warm glow gradient | tool | metal |
| garb | `scarf` | scarf | wrapped at the neck, one end hanging in front | garb | cloth |
| garb | `gansey` | gansey | banded knit jumper, cuffs | garb + cuffs | cloth |
| garb | `slicker` | slicker | rain jacket with toggles and a back flap | garb + cape-back + cuffs | cloth |
| garb | `apron` | apron | bib apron with a pocket and a ladle loop | garb | cloth |
| garb | `cork-vest` | cork vest | vest of four cork blocks with ties | garb | cloth |
| garb | `cloak` | cloak | short travelling cloak with a round collar | cape-back + garb | cloth |
| garb | `brim-hat` | brimmed hat | soft crown, wide brim dipping at the back | hat-back + hat-front | cloth |
| garb | `glove` | glove | one knitted glove, on the near paw | paw | cloth |
| garb | `mittens` | pair of mittens | two mittens, one on each paw | paws | cloth |
| garb | `slipper` | pair of slippers | soft slippers with a bobble | feet | cloth |
| garb | `boots` | pair of boots | tall boots with thick soles | feet | cloth |
| charm | `pendant` | pendant | drop on a cord, at `neck` | garb | metal |
| charm | `pin` | pin | round badge with a knot emblem, at `chest` | garb | metal |
| charm | `bell` | bell | small bell on a loop, at `belt` | garb | metal |
| charm | `compass` | compass | open-lidded pocket compass, at `belt` | garb | metal |
| charm | `doorknob` | doorknob | round knob on its plate, at `belt` | garb | metal |
| charm | `cup` | cup | tin cup hanging by its handle, at `belt` | garb | metal |
| charm | `lamp` | signal lamp | small ship's lamp with a coloured glass, at `belt` | garb | signal |
| memento | `letter` | letter | folded note with a wax dot | icon only | keepsake |
| memento | `pebble` | pebble | smooth stone with one pale band | icon only | keepsake |
| memento | `ticket` | ticket stub | torn stub with a punched hole | icon only | keepsake |
| memento | `jar` | jar | corked jar with something small inside | icon only | keepsake |
| memento | `umbrella` | umbrella | small open umbrella | icon only | keepsake |
| memento | `matchbox` | matchbox | open box with one match | icon only | keepsake |
| memento | `whistle` | whistle | round whistle on a loop | icon only | keepsake |
| memento | `screw` | screw | short screw with a wide head | icon only | keepsake |
| memento | `rope-end` | rope end | short length of rope with a frayed end | icon only | keepsake |

Tints (`--g1` main material, `--g2` secondary, `--g3` detail):

| Class | Tint ids and colours (g1, g2, g3) |
|---|---|
| wood (5 shapes x 4) | `plain` `#C79A62 #8A5A32 #E9D9B8` · `tarred` `#4A3B33 #2B2320 #B9A27E` · `painted` `#C9573F #8A5A32 #F3E3C3` · `seaworn` `#9DA6A0 #6C7672 #DDE3DC` |
| rope (1 x 3) | `hemp` `#C8A46A #8E6E3E #EBD9B0` · `tarred` `#514238 #2E2622 #A8916C` · `dyed` `#3E7A8C #24505E #E2B13C` |
| cloth (12 x 6) | `oat` `#E6D8B8 #B9A27E #8A5A32` · `kelp` `#5E8552 #3C5A36 #E2D7A8` · `coral` `#D8674F #9C3F2E #F6E3C8` · `ink` `#3A4F7A #24324F #D9B45A` · `mustard` `#D7A531 #96701C #4A3B33` · `trim` `var(--rpg-trim)`, `mix(trim, #1E1A22, 30%)`, `#F3EBDD` |
| metal (7 x 3) | `brass` `#D2A94A #8C6A22 #FFF1C2` · `pewter` `#A9B0B6 #6B737A #EEF2F4` · `copper` `#C77B4B #84482A #F7D9B8` |
| signal (1 x 2) | `red` `#D2463C #8C6A22 #FFE1D6` · `green` `#3E9A6B #8C6A22 #DFF5DC` |
| keepsake (9 x 3) | `plain` `#EDE3CF #B9A27E #A8472F` · `faded` `#D9D2C4 #9C9689 #7C8A8C` · `bright` `#F6E7B8 #D98A2B #2F7F86` |

Total: 20 + 3 + 72 + 21 + 2 + 27 = 145 gear art ids, enough for about 60 item bases plus Twin halves.
Suggested Calling flavour for content authors (not enforced): Breakwater `oar`, `barrel-lid`; Whipcord
`heaving-line`, `boathook`; Weatherhand `windsock`; Kelpwright `ladle`; Lightkeeper `lantern-pole`;
Rigger `block-hook`.

Icon presentation (`ItemIcon`, viewBox `0 0 32 32`, art inside the inner 24 by 24): tools are rotated 35
degrees and centred; torso garb is drawn on a faint torso outline (`stroke-line`, no fill) so no second
drawing is needed; hats and charms are drawn alone at scale 1.5 and 2.6; mementos are authored for the icon.

### 6.5 Skill glyphs

36 single-colour glyphs on a 24 box, each a symbol of the action, never a picture of harm. Roundel: a
28-unit circle; neutral ids use `fill-surface-2`; Calling ids use that Calling's colour at 22 percent with
the glyph in the full colour. Calling colours: breakwater `#2F7F86`, whipcord `#A8472F`, weatherhand
`#5A6FA8`, kelpwright `#3E7A5C`, lightkeeper `#D98A2B`, rigger `#7A5A8A` (each also has its own roundel
edge pattern: plain, notched, wavy, scalloped, rayed, cogged, so Calling is not colour-only).

v1 (20): `basic` (open paw), `guard` (braced plank), `rally` (two paws clasped), `wave`, `current` (three
flowing lines), `step-in` (footprint before a small figure), `loop` (lasso loop), `flick` (cord with a snap
curl), `sidestep` (two offset footprints), `cloud`, `gust` (curl of wind), `mist` (three soft bars), `brew`
(steaming pot), `poultice` (leaf wrap), `beam` (lantern ray), `song` (three rising arcs), `decoy` (a buoy
with a painted face), `snare` (loop on the ground), `tug`, `splice` (two strands woven).
Later (16): `shield-plank`, `rope-crack`, `drizzle`, `sunbreak`, `kelp-wrap`, `steam`, `flare`, `dazzle`,
`spring`, `pulley`, `soothe`, `listen`, `coax`, `hitch`, `whip`, `belay`. Until drawn, a later glyph
renders as `basic` inside the right roundel; its id is already in `ART_IDS`.

Example briefs: `loop` = an oval rope loop with a short tail leaving bottom-right and one twist tick;
`gust` = a spiral curl opening to the right with two short trailing dashes; `decoy` = a round buoy on a
waterline with two dot eyes and a small flag; `song` = three arcs widening upward from a small bell;
`splice` = two cords entering from the lower corners and crossing three times into one.

### 6.6 Marks, crests, materials, nodes

Marks (24 box; **each has a unique silhouette and an inner line detail**, so shape alone identifies it):

| Mark | Silhouette | Inner detail | Colour |
|---|---|---|---|
| `soaked` | teardrop, point up | two ripple arcs | `#2F8FB0` |
| `warmed` | dome, flat base, three short rays above | one steam curl | `#E0792B` |
| `snagged` | diamond | a small hook | `#4E8A4A` |
| `dizzy` | circle | a spiral | `#8E6FC0` |
| `listening` | scallop fan | three ribs | `#D06A86` |
| `lit` | four-point star | a centre dot | `#E2B13C` |

`hollow` draws the silhouette as outline only (for "can be applied" hints). On dark theme each colour is
lightened by mixing 25 percent `#FFFFFF`: both values are written as CSS variables (`--rpga-mark-<id>`) in `rpg-art.css` under the two
selectors of section 4.7, so the icon itself never asks which theme is on.

Crests (40 box; frame shape plus emblem): breakwater = flat-topped shield, a wave meeting a post;
whipcord = lozenge, a figure-of-eight cord; weatherhand = circle, a small cloud over a wind curl;
kelpwright = round-bottomed flask outline, a kelp frond; lightkeeper = tall arch, a lantern with three rays;
rigger = hexagon, a pulley block and hook.

Materials (28 box): `spare-line` = a small hank of rope tied in the middle; `tumbled-glass` = three rounded
frosted shards (teal, green, amber outlines differ in shape: bean, triangle, disc); `weathered-plank` = a
short board with two nail holes and a split end; `ember-salt` = a little heap of crystals with one glowing
grain.

Node glyphs (32 box):

| Kind | Glyph |
|---|---|
| `untangle` | one loose loop of line with two free ends |
| `knotty` | a double loop pulled tight, two small burrs |
| `scene` | a speech bubble (the example path) with three short lines |
| `camp` | a kettle with a curl of steam |
| `trader` | a striped awning over a small counter |
| `cache` | a lidded crate tied with string |
| `snarl` | a big ball of tangled line with three stray ends |
| `tieup` | a mooring cleat with a ring of line round it |

| State | Treatment (shape and badge, not colour alone) |
|---|---|
| `ahead` | glyph at 80 percent scale, outline only, dashed ring |
| `next` | full glyph, solid ring, a small pennant at the top right; gentle bob |
| `here` | filled glyph, double ring, two paw pips under it |
| `done` | filled glyph at 85 percent opacity, solid ring, a small tied-bow badge at the bottom right |

### 6.7 Item frame

| Rarity | Frame (viewBox 32) | Token colour |
|---|---|---|
| 0 Common | rounded square, single thin line | `line-strong` |
| 1 Fine | rounded square, double line | `primary` |
| 2 Rare | cut corners, a dot in each corner | `pearl` |
| 3 Storied | twisted-rope border, a small star at top centre, soft gradient fill | `shell` |

Upgrade pips: `plus` clamps to `0 … 5`; that many pips sit along the bottom inside edge, centred, 3 units
apart. Pips 1 to 3 are discs; pips 4 and 5 are diamonds (they mark two-key crafts). Twin mark: two
interlocked rings in the bottom-left corner. The frame, pips and Twin mark all appear in the `title`
text when one is passed by the caller (the kit does not compose item titles itself).

### 6.8 Alt-text examples (from `describeLook`)

- "Mo, an otter Tender with river brown fur and teal trim, wearing a kelp scarf, carrying a plain oar; ready to go."
- "A hare Tender with honey fur and violet trim; cheering."
- "Juniper, a heron Tender with chalk feathers and slate trim, wearing a brimmed hat; sitting down with a biscuit."
- "A heron Tender with ink blue feathers and gold trim, carrying a brass lantern pole, with a pewter bell; braced."
- "A hare Tender with teal fur and pink trim, wearing a matching gansey; standing easy." (identity-derived colours)
- "Mo and Juniper hauling the line taut." (pair titles are written by the caller)

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

None. This kit grants nothing, notifies nobody, posts nothing and records no stats. It never imports
`@/core/services`.

What it supplies to modules that do those things:

| Moment (owned elsewhere) | Art this kit provides |
|---|---|
| Hero created (feed, `rpg-hero`) | `HeroPortrait` for the card; `describeLook` for its text alternative |
| Level up, chapter tied (`rpg-save`, `rpg-story`) | `HeroPair` `high-paw`, `Fx` `confetti` and `line-light` |
| Splice first use (`rpg-battle`) | `Fx` `spark`, both figures in `act` |
| Sealed plan reveal (`rpg-ui`) | `Fx` `shell-crack` |
| Knot untied, Stagger (`rpg-battle`) | `Fx` `knot-undo` |
| Loot drop, gift (`rpg-gear`) | `ItemIcon` with frame, pips and Twin mark |

---

## 8. Juice and delight

All motion is CSS keyframes in one stylesheet (`rpg-art.css`, class prefix `rpga-`), with
`transform-box: view-box` and explicit `transform-origin` in viewBox units. No JS animation loop.

| Where | Motion |
|---|---|
| `idle`, `wave` (after waving) | breathe: body group `scaleY 1 → 1.025`, 3.2 s, ease-in-out, alternate; tail sway ±4 degrees, 2.6 s |
| blink (all poses with open eyes) | eyes `scaleY → 0.1` for 120 ms every 4.2 s; delay = `hash32(stableStringify(look)) % 3000` ms, so two heroes never blink in step |
| `ready` | bob ±0.6 units, 1.2 s |
| `act` | one lunge on entry: `translateX 0 → 6 → 0`, 380 ms, `cubic-bezier(.2, .8, .3, 1)`; tail whips +8 degrees |
| `guard` | one squash settle on entry, 220 ms |
| `cheer` | hop `translateY 0 → -5 → 0`, 520 ms, twice, then hold; ears flick once |
| `frazzled` | head wobble ±3 degrees, 2.4 s; scribble rotates once every 6 s; a nibble (front paw to mouth) every 5 s |
| `sit` | breathe at 4 s |
| `pull` | tug `translateX 0 → -1.5 → 0`, 900 ms loop; in `HeroPair` the two heroes tug half a beat apart |
| `wave` | front arm rotates ±14 degrees about the shoulder, three cycles of 300 ms, then rests |
| aura | three motes of the mark's silhouette orbit `headTop` (radius 9, 2.8 s); the ground ring takes the mark colour; `tether` uses two amber beads joined by a short line |
| `NodeGlyph` `next` | bob ±1 unit, 1.6 s; `here` paw pips fade in one after the other |
| `ItemIcon` Storied | the star twinkles (opacity 0.6 ↔ 1, 2.4 s) |

Effects (`Fx`; absolutely positioned, `pointer-events: none`, centred on `at`; fires `onDone` exactly once
by timer at duration + 30 ms, never if unmounted first):

| Kind | Picture | Duration | Default tone |
|---|---|---|---|
| `splash` | six droplets arc outward from a widening ring | 420 ms | `#2F8FB0` |
| `glow` | a soft disc swells from 60 to 120 percent and fades | 600 ms | `#F2B84B` |
| `spark` | five four-point stars burst and spin a quarter turn | 360 ms | `#E2B13C` |
| `knot-undo` | a pretzel knot loosens and draws out into a straight line | 520 ms | `#C8A46A` |
| `line-light` | a line `size` px long lights from left to right behind a travelling bead | 900 ms | `#F2B84B` |
| `shell-crack` | a scallop shell splits; halves tip ±18 degrees and drop; three chips fly | 480 ms | `#F3EBDD` |
| `confetti` | 14 pieces (tiny pennants, loops and knots) fall within the local box | 1100 ms | palette mix |

Sound and haptics are not played here; `rpg-ui`'s `rpgSfx` pairs sounds with these effects. Small touches:
tall ears poke through the brimmed hat; the lantern pole's glow tints the near cheek faintly; a hero in
`cheer` with a `bell` charm rings it visually (two tiny arcs); the biscuit loses a bite after the first
nibble.

---

## 9. Accessibility and settings

- **Titles.** Every component takes `title`. With a title: `role="img"`, `aria-label`, and a `<title>`
  child. Without: `aria-hidden="true"` and `focusable="false"`. Components are never focusable themselves;
  the caller's button carries focus and the 44 px touch target.
- **Reduced motion** (`useReducedMotion()` from `@/core/fx`): no blink, breathe, bob, hop, tug or orbit;
  one-shot poses appear in their final frame; aura motes sit still at three fixed points; `Fx` shows one
  static key frame that fades over 240 ms and calls `onDone` at 260 ms; `NodeGlyph` `next` does not bob (its
  pennant still marks it). `animate={false}` gives the same result on request.
- **Not by colour alone.** Marks differ by silhouette; node states by ring style and badge; rarity by frame
  shape; upgrade level by pip count and pip shape; Calling by crest frame and roundel edge; the two heroes
  by fixed left and right position, with trim as an extra.
- **Contrast.** Outlines use `--rpg-ink`; the dark-fur eye ring and the Night Cove rim keep faces and edges
  readable. Token-coloured chrome follows the theme. Glyph strokes are at least 1.5 px at their default size.
- **Sizes.** Text never appears inside art, so nothing breaks at 200 percent text scale. Figures and icons
  scale with their `size` prop; callers may size them in `rem`-derived pixels.
- **Motion load.** Figures under 40 px never animate. `HeroThumb` and bitmaps are always static.
- **Settings.** The kit has none of its own. It obeys the device's reduced-motion and theme preferences
  through the platform.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs rpg-art` is clean: no type errors in the kit's files, all unit tests pass.
2. For every available Kin x every pose x (no gear, and each tool shape), `composeHero` returns slot groups
   that are a subsequence of `LAYER_ORDER` with no node outside a slot group, and passes the bounds rule of
   section 4.3.
3. Otter, hare and heron each render in `idle`, `ready`, `act`, `guard`, `frazzled`, `cheer` and `pull` with
   all six expressions; the contact sheet shows three clearly different silhouettes at 48 px.
4. Every tool shape is held at the paw in `idle`, `ready`, `act` and `guard`, stowed on the back in `cheer`,
   `sit`, `pull` and `wave`, and lies on the ground in `frazzled`; the grip nub covers the shaft.
5. Garb, hat and charm shapes fit all three v1 Kin without clipping the head or hiding the face; hare ears
   show above the brimmed hat.
6. Two `HeroFigure`s with the same look on one page have disjoint element ids, and every `url(#…)`
   reference resolves inside its own figure.
7. `ART_IDS` is unique, sorted and kebab-case; every gear id resolves through `gearInfo`; every id in
   `ART_INDEX` draws something; an unknown id draws the documented fallback and does not throw.
8. The six `MarkIcon`s have six different silhouettes (asserted on shape ids) and remain distinguishable in
   a grayscale screenshot at 20 px. All 8 x 4 `NodeGlyph` combinations render and each state is
   distinguishable in grayscale.
9. `ItemIcon` shows four distinct frames, 0 to 5 pips with diamonds for 4 and 5, and the Twin mark; an
   unresolved id shows the parcel.
10. `randomLook`, `lookFromIdentity` (the three verified colour vectors of section 4.10), `withKin`,
    `normalizeLook` and `colorDistance` are deterministic and match pinned values; `normalizeLook` accepts
    `null`, `{}`, and a look with an unknown Kin without throwing.
11. Every pair of different stock palettes has `pairContrast(...).ok === true`; the same palette twice gives
    `ok === false` and a non-null `suggestTrimSwap` whose result passes the floor.
12. `HeroPair` with two identical looks draws exactly one hero with swapped trim, and it is the same hero
    when `a` and `b` are passed in either order with `ids` supplied.
13. All four pair scenes render with every combination of two v1 Kin (9 combinations) and paws, line ends
    and the sparkle meet at the documented points.
14. With reduced motion on, the composed tree has no `rpga-anim-*` class, and `Fx` calls `onDone` once
    within 300 ms. With it off, each `Fx` kind calls `onDone` exactly once and never after unmount.
15. Components given a `title` expose `role="img"` and that label; without one they are `aria-hidden`.
16. `heroBitmap` returns an `ImageBitmap` of `ceil(px * dpr)` on Chromium; a second call with the same
    arguments resolves to the same object; `HeroThumb` renders an `<img>` with non-empty `alt` when titled.
17. The kit's gzip budget test passes (60 KB total and the per-group limits of section 4.14), and a module
    importing only `MarkIcon` and `NodeGlyph` does not import the hero part tables.
18. The contact sheet looks right in both themes at 360 px wide: no clipped figures, no unstyled shapes,
    tar-black fur readable on Night Cove.
19. **Two phones.** Phone A and phone B (two browser contexts, one in each theme) render the fixture pair
    from the same two stored looks and report the same `data-art-hash` (the `hash32` of the serialised tree)
    for each hero and for the `pulling` pair. Once `rpg-hero` is built: A changes palette to match B's and
    sees the trim offer; B sees no prompt; both phones show the same hero with the fallback trim in
    `HeroPair` until A accepts; after A taps "Swap my trim" both phones show the saved trim within a second.
    With B's phone offline, A's screen still draws B's hero at full colour from the cached look.
20. No network requests, no `console.error`, no raw `Math.random` or `Date.now` anywhere in the kit.

---

## 11. Build notes

**Size:** L, about 2,300 to 2,800 lines, most of it shape data.

**Suggested files** (`src/kits/rpg-art/`):

| File | Contents | Lines |
|---|---|---|
| `index.ts` | public exports only | 40 |
| `types.ts` | exported and internal types | 90 |
| `color.ts` | hex, mix, OKLab, OKLCH, `colorDistance`, colour words | 150 |
| `look.ts` | `KIN`, `FUR_PALETTES`, look helpers, pair contrast | 260 |
| `rig/poses.ts` | pose table, fixed anchors, `poseAnchor`, `armPath` | 170 |
| `rig/compose.ts` | `composeHero`, slot assembly, aura, props, `toSvgString` | 320 |
| `rig/faces.ts` | expression table, eye and mouth shapes, modifiers | 150 |
| `shapes/shared.ts`, `shapes/kin-otter.ts`, `kin-hare.ts`, `kin-heron.ts` | body and Kin path data | 380 |
| `shapes/gear.ts` | 35 gear shapes, tint tables, `gearInfo`, `resolveGearArt` | 330 |
| `Hero.tsx` | `HeroFigure`, `HeroPortrait`, `HeroPair`, `HeroSilhouette`, `HeroThumb`, tree renderer | 260 |
| `raster.ts` | string cache, `heroBitmap`, LRU | 110 |
| `icons/ItemIcon.tsx`, `icons/SkillIcon.tsx`, `icons/glyphs.tsx` | frames, pips, 20 skill glyphs, marks, crests, materials, node glyphs, slot glyphs | 520 |
| `Fx.tsx`, `rpg-art.css` | seven effects, all keyframes | 230 |
| `ids.ts` | `ART_IDS`, `ART_INDEX`, `ALIASES`, `hasArt` | 60 |
| `Gallery.tsx`, `dev/demo.html`, `dev/demo.tsx`, `e2e.play.mjs` | contact sheet, the page that mounts it, the two-phone script | 160 |
| `*.test.ts`, `README.md` | tests below; API notes with examples | 420 |

`Gallery.tsx` is exported as `RpgArtGallery` for `rpg-hero`'s dev tools and for screenshots.
A kit has no `/f/` route, but the tools open any dev page: `dev/demo.html` mounts the gallery, `e2e.play.mjs` sets
`export const route = '/src/kits/rpg-art/dev/demo.html'` and checks the two-context hash equality of acceptance item 19, and
`node scripts/shot.mjs /src/kits/rpg-art/dev/demo.html` takes the pictures (`docs/api/tooling.md`).

**Pure units that need tests:** `color.ts` (round trips, pinned distances, the three identity vectors);
`look.ts` (determinism, `normalizeLook` fallbacks, `withKin` index mapping, palette spacing, trim swap);
`poses.ts` (`armPath` rounding, anchors in bounds, mirrored `poseAnchor`); `compose.ts` (slot order, bounds,
id uniqueness, reference resolution, reduced-motion output, snapshot of otter idle); `gear.ts` (every id
resolves, slot and layer validity, tool boxes inside the tool-local limits); `ids.ts` (unique, sorted,
kebab-case, counts); `raster.ts` (cache keys, shared promise, eviction; DOM parts under
`// @vitest-environment happy-dom`); budget test.

**Order of work:** (1) `types`, `color`, `look`, `ids` with tests, so `rpg-hero` and `rpg-content` can
compile against `KIN`, palettes and `ART_IDS` within the first half hour; (2) otter rig with `idle` and one
tool, then the pose table; (3) faces; (4) gear shapes; (5) hare and heron; (6) icons and glyphs; (7) pairs;
(8) Fx; (9) raster; (10) gallery, screenshots, fixes.

**Risks:**

- *Art time.* About 130 small paths for v1. Keep every shape to one or two paths; reuse by transform.
- *`useId` characters.* React's id format has changed between versions; always sanitise as in section 4.7.
- *SVG to bitmap on Safari.* `createImageBitmap` from an SVG blob is unreliable there, hence the
  `Image` then canvas route; a decode failure must reject cleanly so callers fall back to inline SVG.
- *`transform-box` and `paint-order`* are required; both are supported by current mobile browsers. Verify on
  the screenshots that rotated tails and waving arms pivot at the right point.
- *Many animated figures.* Battles show at most about 8 units; lists must use `HeroThumb`.
- *Engine not built yet.* Until `rpg-engine` exports `hash32` and `rollInt`, build everything else, then
  re-check (platform rule 3.10); pin golden vectors after.

**Notes for neighbouring modules** (no file outside this kit is edited by this spec):

- `rpg-content`: set `ItemBaseDef.art` to a `gear-…` id of the same slot and `SkillDef.icon` to an `sk-…` id.
- `rpg-ui`, `rpg-gear`: pass `art={base.art}` to `ItemIcon`.
- `rpg-hero`: owns the creator screen and the trim-swap offer; this kit owns only the lists, helpers and copy
  in section 4.9.
- `rpg-art-world`: use `poseAnchor` to attach lines and props to heroes in `CampScene`; `sit` is in the pose
  table from day one.

**v1**

- Rig, 14 slots, all nine pose rows; verified poses `idle`, `ready`, `act`, `guard`, `frazzled`, `cheer`,
  `pull` (`sit` and `wave` ship as table rows with the shared breathe animation; the bespoke wave loop is later).
- Kin: otter, hare, heron. All six expressions and three face modifiers.
- All 12 palettes, trim swatches, contrast floor, trim swap, pair order.
- The first 23 gear shapes and 98 tint ids; `HeroFigure`, `HeroPortrait`, `HeroPair` (four scenes),
  `HeroSilhouette`, `HeroThumb`, `heroBitmap`.
- `ItemIcon` (frames, pips, Twin mark, parcel fallback), `SlotGlyph`, 20 skill glyphs with roundels,
  all six marks, six crests, four materials, all node glyphs and states, all seven effects.
- `ART_IDS`, `describeLook`, reduced-motion variants, tests, gallery screenshots.

**Later**

- Kin: stoat, seal, newt. The 16 remaining skill glyphs.
- More capes and hats (a knitted cap, a hooded cape, a festival garland), more tools (splicing spike,
  landing net), Storied-only shapes, a matching ribbon drawn on both figures for a completed Twin pair.
- Bespoke `wave` loop, a walking cycle for the map, hero reactions to being hit (a flinch one-shot).
- Provision, bait and fish icons for `rpg-galley` and `rpg-fishing` through `MaterialIcon`.
- Seasonal trims through `@/core/almanac`.

## 12. Changes

Made after this file was first readable. No export was renamed.

1. `pairOrder` takes an optional third argument, `campaign.seats`, and it wins: seat `a` is always on the left (sections 2, 3.2).
2. Root SVGs carry `width` and `height` attributes, so other SVGs can nest them (4.1).
3. Dark-theme rules use the platform's two real selectors, for the rim and for mark colours (4.7, 6.6).
4. Unknown materials get 25 sack looks instead of one and no warning (4.11).
5. `describeLook` says "feathers" for herons and "skin" for newts (4.10, 6.8).
6. The gallery is a dev page opened by the normal tools; `gallery.shot.mjs` is gone (11).
7. Twelve more gear shapes, asked for by the content packs: glove, mittens, slippers, boots, doorknob, cup, signal lamp, umbrella, matchbox,
   whistle, screw, rope end. 145 gear ids; `ART_V` is 2 (6.4).
8. The helpers budget is 7 KB, not 2 KB (4.14). The other limits and the 60 KB total stay.
