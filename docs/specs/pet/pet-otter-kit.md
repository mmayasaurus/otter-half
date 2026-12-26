# Otter Kit (`pet-otter-kit`)

Kind: kit · Size: L (top of the band) · Priority 1 · Domain deps: none · Lives in `src/kits/pet-otter-kit/`

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md` (section 4.1 is the API sketch
this spec firms up). Where this spec adds to the sketch, the addition is marked **(added)** and is always
optional, so code written against the sketch still compiles.

---

## 1. Summary and fantasy

Each partner is a sea otter. This kit is the otter itself: one SVG rig drawn in code, its poses and faces, how it
grows over about ninety tide days, the coat and features you choose, the things it wears, the bib on its throat
that nobody else in the world has, and the small profile (name, pronouns, five traits) that travels with it.
Every screen in the app that shows an otter, from a 24 px chat avatar to the two of you asleep holding paws,
draws it through this kit, so your otter is recognisably *yours* everywhere and your partner's is recognisably
*theirs*.

Why it matters for two: the otters are the couple's picture of themselves. Both phones always render the same
two otters from the same data, so "that is us" is literally the same image in two pockets.

Guardrails that are part of the product, not decoration:

- No pose or face reads as sad, sick, lonely, hungry, dirty or cold. There is no API to request one.
- Fur is either sleek or lofty. Kelp is either short or tall. Nothing wilts.
- Wearables never cover the eyes, nose or mouth.
- The bib is generated from the member id and can never be bought, changed or copied.
- Otters are wild selves, not owned animals. No collars, leashes, cages, bowls or tags.

---

## 2. Modes and two-player model

The kit has no screens and no game modes. Its two-player model is **shared state, one writer per otter**.

| Thing | Who writes | Who sees | Sync |
|---|---|---|---|
| My otter's profile doc | Only my devices | Both partners | Optimistic merge; live on the partner's phone within about a second |
| Partner's otter | Never me (except the nudge queue below) | Both | Read-only for me |
| A trait nudge I leave for my partner's otter | Me (a small queue doc) | Both | Applied by the partner's phone with compare-and-set, then deleted |
| Creator draft | Nobody (React state) | Only the person editing | Not synced until saved, so the reveal is a small surprise |

What each partner sees:

- **Both phones show the same picture.** `OtterPair` orders the otters by Raft order (first member to join on
  the left), not "me first", unless the caller asks otherwise. A screenshot from either phone matches.
- **My changes are instant for me** (optimistic) and appear on my partner's phone the next time it is online,
  with no reload. If they are looking at my otter while I change my coat, it changes in front of them with a
  0.4 s cross-fade.
- **Partner offline or away:** nothing in the kit waits for them. Their otter renders from the local cache
  (last synced look). If their profile has never synced, a deterministic provisional otter is drawn from their
  member id (section 4.9), identical on both phones. No spinner is ever shown in place of an otter.
- **Partner not joined yet** (`usePartner() === null`): `usePartnerOtter()` returns `undefined`; `OtterPair`
  draws an empty float ring with a plain cream flag and the description "A float ring, ready for your partner".
- **I am offline:** every profile write except nudge consumption still works and queues. The platform identity
  mirror (section 4.10) is retried on reconnect.
- The kit sends **no realtime channel traffic and sets no presence**. Live moments (paw hold, duet breath) are
  driven by other kits, which pass `breath`, `poses` and `away` in as props.
- The kit never infers that someone is absent. An "away" ring appears only when a caller passes `away`, which
  the Cove does for an otter that is out on a voyage.

---

## 3. Screens and flows (for a kit: the public API)

Single entry: `src/kits/pet-otter-kit/index.ts`. Nothing else may be imported from the folder.
`MemberId` is `string`; `LocalDay` is `'YYYY-MM-DD'`; `ServerTime` is epoch ms from `now()`.

Name collisions to know about: `@/core/sdk` exports a platform `OtterLook` (the compact identity look) and
`@/core/ui` exports a basic `OtterAvatar`. Import this kit's versions with an alias when a file needs both.
The UI kit's avatar is the fallback for code that must not load this kit; everything else uses this one.

### 3.1 Types

```ts
export type OtterStage = 'fluff' | 'paddler' | 'pocketer' | 'forager' | 'raftmate' | 'keystone';
export type CoatId = 'kelp' | 'driftwood' | 'storm' | 'sand' | 'cocoa' | 'ember' | 'midnight' | 'silvertip';
export type WearSlot = 'head' | 'face' | 'neck' | 'body' | 'paws' | 'back' | 'tail' | 'held';
export type WearableId = string;
export type KeepstoneId = string;
export type TraitId = 'pluck' | 'wonder' | 'tenderness' | 'mischief' | 'stillness';

export interface OtterLook {
  coat: CoatId;
  muzzle: 'cream' | 'pale' | 'silver';
  eyes: 'round' | 'sleepy' | 'bright';
  whiskers: 'short' | 'long' | 'curly';
  cheeks: 'none' | 'blush' | 'freckles';
  bibSeed: string;                               // always the member id; writes to it are ignored
  worn: Partial<Record<WearSlot, WearableId>>;
  keepstone?: KeepstoneId;                       // drawn as a small stone in the pouch from Pocketer on
}

export type Traits = Record<TraitId, number>;    // integers 0..100

export interface Pronouns {
  subject: string; object: string; possessive: string;     // they / them / their
  possessivePronoun?: string;                    // theirs   (added; derived when missing, section 4.8)
  reflexive?: string;                            // themself (added; derived when missing)
  plural?: boolean;                              // true = "they float", false = "she floats" (added; default false)
  nameOnly?: boolean;                            // use the name instead of any pronoun (added)
}
export const PRONOUN_PRESETS: { id: 'she' | 'he' | 'they' | 'name'; label: string; pronouns: Pronouns }[];

export interface OtterProfile {
  v: 1;
  memberId: MemberId;
  name: string;
  pronouns: Pronouns;
  look: OtterLook;
  traits: Traits;
  leaning?: TraitId;                             // the starting lean picked in the creator (added)
  tideDays: number;
  stage: OtterStage;                             // never goes down
  stageAt?: Partial<Record<OtterStage, ServerTime>>;   // when each stage was first reached (added)
  specialty?: 'deep-diver' | 'clam-digger' | 'shallows-picker';
  bornAt: ServerTime;
  keepBabyCoat?: boolean;
  provisional?: boolean;                         // true = computed defaults, no doc saved yet (added; never stored)
}

export type OtterDraft = {
  name: string; pronouns: Pronouns;
  look: Omit<OtterLook, 'bibSeed' | 'worn' | 'keepstone'>;
  leaning?: TraitId; keepBabyCoat?: boolean;
};
```

### 3.2 Growth, traits, pronouns (pure)

```ts
export const STAGES: { id: OtterStage; name: string; fromTideDays: number; blurb: string }[];   // 0/5/14/30/55/90
export function stageFor(tideDays: number): OtterStage;
export function daysToNextStage(tideDays: number): number | null;       // null at keystone
export function stageIndex(stage: OtterStage): number;                  // 0..5 (added)

export const TRAITS: { id: TraitId; name: string; blurb: string }[];    // fixed order: pluck, wonder, tenderness, mischief, stillness
export function topTrait(t: Traits): TraitId;                           // (added) ties go to the earlier trait in TRAITS
export function applyNudge(t: Traits, delta: Partial<Traits>, movedToday?: Partial<Traits>, opts?: { fromPartner?: boolean }):
  { traits: Traits; applied: Partial<Traits>; movedToday: Partial<Traits> };        // (added) the pure core of nudgeTraits
export function duoTitle(a: Traits, b: Traits): { id: string; title: string; blurb: string };  // symmetric in a and b
export function pronounFill(template: string, otter: Pick<OtterProfile, 'name' | 'pronouns'>): string;
export function pronounFillMany(template: string, otters: Record<string, Pick<OtterProfile, 'name' | 'pronouns'>>): string; // (added)
export function cleanName(raw: string): string | null;                  // (added) null = not usable
```

### 3.3 Profile hooks and writes

```ts
export function useOtter(memberId: MemberId): OtterProfile | undefined;  // undefined only while the cache loads or for an unknown member
export function useMyOtter(): OtterProfile | undefined;
export function usePartnerOtter(): OtterProfile | undefined;             // undefined until a partner has joined
export function useDuoTitle(): { id: string; title: string; blurb: string } | undefined;   // (added) undefined until paired

export function createOtter(draft: OtterDraft): Promise<OtterProfile>;   // (added) first save from the creator
export function saveOtter(patch: Partial<Pick<OtterProfile, 'name' | 'pronouns' | 'keepBabyCoat' | 'specialty'>>): Promise<void>;
export function saveLook(patch: Partial<Omit<OtterLook, 'bibSeed' | 'worn'>>): Promise<void>;
export function equip(slot: WearSlot, id: WearableId | null): Promise<void>;
export function nudgeTraits(memberId: MemberId, delta: Partial<Traits>, reason: string): Promise<Traits>;
export function setGrowth(memberId: MemberId, tideDays: number): Promise<{ stage: OtterStage; stageChanged: boolean }>;
export class OtterWriteError extends Error { code: 'not-yours' | 'bad-name' | 'bad-slot' | 'unknown-item' | 'bad-value' }

export function defaultDraft(memberId: MemberId): OtterDraft;            // (added) deterministic, used by the creator and provisional otters
export function validateDraft(d: OtterDraft): { ok: true } | { ok: false; field: 'name' | 'pronouns'; message: string };  // (added)
```

### 3.4 Art components

```ts
export type OtterPose =
  | 'float' | 'paws-up' | 'groom' | 'juggle' | 'dive' | 'surface' | 'wave' | 'cheer' | 'hug'
  | 'sit' | 'write' | 'weave' | 'breathe' | 'slide' | 'peek' | 'carry'
  | 'sleep-kelp' | 'nap-blanket' | 'hold-left' | 'hold-right';
export type OtterFace = 'content' | 'happy' | 'delighted' | 'proud' | 'curious' | 'tender'
  | 'calm' | 'sleepy' | 'cheeky' | 'thoughtful';
export type SkyIcon = 'sparkling' | 'still' | 'choppy' | 'foggy';

export interface OtterProps {
  memberId?: MemberId;                 // loads the profile; explicit props below win field by field
  look?: OtterLook; stage?: OtterStage;
  pose?: OtterPose;                    // default 'float'
  face?: OtterFace;                    // default: the pose's own default face
  size?: number;                       // px width and height, default 120
  facing?: 'left' | 'right';           // default 'right'
  animate?: boolean;                   // default true; idle loops; honours reduced motion
  breath?: number;                     // 0..1; when set, the pacer owns the vertical motion
  loft?: number;                       // 0 sleek .. 1 lofty, default 0.5 (added; the Cove maps Warmth to this)
  sky?: SkyIcon;
  preview?: Partial<Record<WearSlot, WearableId | null>>;   // try-on; null previews the slot empty
  previewLook?: Partial<Omit<OtterLook, 'bibSeed' | 'worn'>>;   // coat and feature try-on (added)
  keepBabyCoat?: boolean;              // (added) override for previews
  onTap?: () => void;
  label?: string;                      // accessible name; default from describeOtter()
  className?: string;                  // (added)
}
export function Otter(props: OtterProps): JSX.Element;

export function OtterAvatar(props: { memberId: MemberId; size?: 24 | 32 | 40 | 56 | 72; ring?: boolean;
  badge?: React.ReactNode; face?: OtterFace /* added, default 'content' */ }): JSX.Element;

export type PairScene = 'float' | 'raft-up' | 'kelp-solo' | 'side-by-side' | 'cheer' | 'hug' | 'loom';
export function OtterPair(props: {
  scene: PairScene;
  size?: number;                        // px width; height is size * 0.65; default 320
  animate?: boolean; breath?: number;
  poses?: [OtterPose, OtterPose]; faces?: [OtterFace, OtterFace];     // in drawing order, left then right
  away?: MemberId[];                    // draws a float ring with that otter's flag instead of the otter
  order?: 'raft' | 'me-first';          // (added) default 'raft': same picture on both phones
  solo?: MemberId;                      // (added) which otter 'kelp-solo' shows; default me
  sky?: Partial<Record<MemberId, SkyIcon>>;      // (added)
  onTap?: (memberId: MemberId) => void;          // (added)
  label?: string;                       // default from describePair()
  children?: React.ReactNode;           // (added) drawn between the otters: the loom frame, a parcel
}): JSX.Element;

export function FloatBackdrop(props: {
  timeOfDay: 'dawn' | 'day' | 'dusk' | 'night';
  weather?: 'clear' | 'mist' | 'drizzle' | 'snow' | 'glimmer';       // default 'clear'
  kelp: number;                         // 0..1 canopy height
  tide?: 'low' | 'mid' | 'high';        // default 'mid'
  aspect?: number;                      // (added) width / height, default 4 / 3
  animate?: boolean;                    // (added) default true
  children?: React.ReactNode;           // placed centred on the waterline
}): JSX.Element;

export function OtterCreator(props: { value: OtterDraft; onChange(next: OtterDraft): void; compact?: boolean;
  mode?: 'create' | 'edit' /* added, default 'create' */; memberId?: MemberId /* added, default me: drives the bib preview */ }): JSX.Element;
/** (added) An otter's centre from the point where two paws meet in the hold poses, as shares of `size`. */
export function holdPlace(side: 'left' | 'right', stage: OtterStage): { x: number; y: number };
/** (added) Resolves when the creator can be shown without a connection. Safe to call often; a failed call can be repeated. */
export function loadCreator(): Promise<void>;
export function OtterReaction(props: { memberId: MemberId; call: OtterCall; onDone?(): void;
  size?: number /* added, default 96 */; silent?: boolean /* added */ }): JSX.Element;
export function StageBadge(props: { stage: OtterStage; size?: number; showName?: boolean /* added */ }): JSX.Element;
export function TraitBars(props: { traits: Traits; compact?: boolean }): JSX.Element;

export function describeOtter(o: Pick<OtterProfile, 'name' | 'pronouns'>, pose: OtterPose, face?: OtterFace, sky?: SkyIcon): string;   // (added)
export function describePair(scene: PairScene, left?: OtterProfile, right?: OtterProfile, away?: MemberId[]): string;                 // (added)
```

### 3.5 Sound, wearables, bib

```ts
export type OtterCall = 'chirp' | 'chuckle' | 'coo' | 'whistle' | 'twitter' | 'buzz' | 'hum' | 'squeak' | 'purr' | 'hah';
export const OTTER_CALLS: { id: OtterCall; label: string; seconds: number }[];                  // (added)
export function playOtterCall(call: OtterCall, opts?: { volume?: number; memberId?: MemberId /* added: that otter's voice */ }): void;

export interface WearableDef {
  id: WearableId; slot: WearSlot; name: string;
  render(ctx: { pose: OtterPose; stage: OtterStage; tint?: string }): React.ReactNode;   // an SVG <g> in the slot's local frame
  hides?: Exclude<WearSlot, 'face'>[];
  bbox: [x: number, y: number, w: number, h: number];   // (added) painted extent in the slot's local frame; used by the face-safety test
  seeThrough?: boolean;                // (added) required true for every 'face' item
}
export const WEARABLES: Record<WearableId, WearableDef>;
export const COATS: Record<CoatId, { name: string; blurb: string; base: string; shade: string; belly: string }>;   // (added)

export function bibPath(seed: string): string;          // deterministic SVG path data in a 40 x 26 box
export function bibMatch(a: string, b: string): string; // later; v1 returns bibPath(a) (documented)
export function toMemberLook(p: OtterProfile): import('@/core/sdk').OtterLook;   // (added) the identity mirror
```

### 3.6 Usage examples

```tsx
// A chat row
<OtterAvatar memberId={msg.createdBy} size={32} ring />

// The night ritual, with a slow shared breath from the calm kit
<FloatBackdrop timeOfDay="night" weather="glimmer" kelp={0.7}>
  <OtterPair scene="raft-up" breath={lungs} />
</FloatBackdrop>

// One otter out on a voyage, the other waving
<OtterPair scene="float" away={[partner.id]} poses={['wave', 'float']} faces={['happy', 'content']} />

// Try a scarf on in the market without saving
<Otter memberId={me.id} pose="sit" size={200} preview={{ neck: 'scarf-kelp-frond' }} />

// Onboarding: create
const [draft, setDraft] = useState(() => defaultDraft(me.id));
<OtterCreator value={draft} onChange={setDraft} />
<Button onClick={async () => { if (validateDraft(draft).ok) await createOtter(draft); }}>Meet your otter</Button>

// A voyage reply moves my otter a little
await nudgeTraits(me.id, { wonder: 2, stillness: -1 }, 'pet-voyages:reply:d-tall-green-03');

// Story text
pronounFill('{name} tucked {their} stone away and {float|floats} off.', otter);
// she: "Kombu tucked her stone away and floats off."   they: "Kombu tucked their stone away and float off."
```

---

## 4. Rules and mechanics

### 4.1 Rig geometry

One rig, drawn belly-to-viewer, in a `0 0 240 240` viewBox. A floating otter is drawn in the same orientation
(seen from above, on its back) and composited over the side-on backdrop, storybook style; there is no separate
side view. All numbers are rig units for stage scale 1.

| Part id | Shape | Pivot | Rest |
|---|---|---|---|
| `root` | group of everything | (120,150) | scale by stage |
| `tail` | tapered paddle, 18 wide at base to 10 at the rounded tip, length 46 | (120,196) | rot 12 |
| `flipL`, `flipR` | paddles 20 x 30 with three toe notches | (103,198), (137,198) | splay 14 |
| `body` | ellipse centre (120,146) rx 40 ry 58 | (120,150) | |
| `belly` | ellipse centre (120,152) rx 27 ry 43, belly colour | with body | |
| `bib` | `bibPath` in the box x 100..140, y 96..122, muzzle colour, clipped to body | with body | |
| `pouch` | short curved fold from (88,126) to (98,140); keepstone bump r 5 at (93,134) | with body | Pocketer on |
| `armL`, `armR` | capsule length 42 width 18, paw circle r 10 at the tip | (86,112), (154,112) | lift 0 |
| `head` | ellipse centre (120,66) rx 36 ry 31 | neck (120,98) | |
| ears | circles r 8 at (90,44) and (150,44), inner r 4 | with head | |
| muzzle | ellipse centre (120,78) rx 21 ry 15 | with head | |
| nose | rounded triangle 13 x 9 centred (120,70) | with head | |
| eyes | centres (105,62) and (135,62), base radius 4.5 | with head | |
| cheeks | circles r 6 at (94,76) and (146,76) | with head | |
| whiskers | three a side from (101,80) and (139,80); short 12, long 20, curly 16 with a curl | with head | |
| mouth | anchored at (120,82) | with head | |

Conventions:

- `L` and `R` are the **viewer's** left and right.
- Arm `lift` is degrees outward from hanging down: 0 down at the side, 90 straight out, 180 straight up,
  negative crosses the chest. The rig applies the mirrored sign to `armR`, so a pose author writes the same
  number for both arms to get a symmetric pose. Flipper `splay` works the same way. Arms are single segments.
- `facing: 'left'` is `scaleX(-1)` on `root`. The bib group and any glyph inside a wearable are counter-flipped
  so the bib reads identically from both sides (it is a name tag).
- Outline: 2.5 unit stroke in the coat shade darkened 30%, `vector-effect: non-scaling-stroke` below 64 px.
  In the Night Cove theme a 1.5 unit cream rim at 35% opacity is added outside the outline so the `midnight`
  and `cocoa` coats stay visible on dark water.
- **Face-safe zone:** the ellipse centre (120,70) rx 30 ry 22 in head coordinates. No wearable outside the
  `face` slot may paint inside its bounding box (x 90..150, y 48..92). `face` items must set `seeThrough` and
  may use only strokes up to 2 units and fills at 25% opacity or less.

Draw order, back to front: back slot · tail · tail slot · flippers · body · belly · bib · pouch and keepstone ·
body slot · water tint · neck slot · arms without `over` · head group (ears, head, muzzle, cheeks, eyes, nose,
mouth, whiskers, face slot, head slot) · arms with `over` · paws slot · held slot and pose props · front ripples
· sky icon.

### 4.2 Poses

A pose is a data row, not code:

```ts
interface PoseDef {
  id: OtterPose; core: boolean; fallback?: OtterPose;
  root?: { x?: number; y?: number; r?: number };
  head?: { x?: number; y?: number; r?: number };
  armL: number; armR: number; armScale?: number; armsOver?: 'L' | 'R' | 'both';
  flip: number; tail: number;
  water: 'ring' | 'under' | 'none';        // ring = floating; under = mostly submerged; none = on land
  eyesClosed?: boolean; face: OtterFace;
  prop?: 'kelp-wrap' | 'blanket' | 'pebbles' | 'reed-pen' | 'shuttle' | 'parcel' | 'splash' | 'mud';
  idle: 'bob' | 'sway' | 'rub' | 'wave' | 'hop' | 'still' | 'toss';
  describe: string;                         // pronoun template, section 6
}
```

Core poses (v1, all twelve required):

| Pose | root y, r | head r | armL / armR lift | flip | tail | water | face | prop / idle | Notes |
|---|---|---|---|---|---|---|---|---|---|
| `float` | 0, -4 | 0 | -30 / -30 | 22 | 8 | ring | content | bob | Paws resting on the chest. Default everywhere. |
| `paws-up` | 0, 0 | -3 | 150 / 150 | 35 | 0 | ring | calm | sway | Paws and toes held up out of the water to catch the sun. |
| `groom` | 0, 3 | 8 | -55 / 172, scale 0.85, R over | 18 | 14 | ring | calm, eyes closed | rub | One paw fluffs a cheek, the other the chest; three small fur tufts pop. |
| `wave` | 0, -3 | -5 | -30 / 160, R over | 22 | 10 | ring | happy | wave | armR swings 18 degrees either side, three beats, then rests 2 s. |
| `cheer` | -8, 0 | 0 | 165 / 165, both over | 40 | 0 | ring | delighted | hop, splash | Six droplets on the hop. |
| `hug` | 0, 0 | 6 | -50 / -50, both over | 16 | 18 | ring | tender, eyes closed | sway | Solo: a self-squeeze. In the pair scene the inner arms are overridden (4.6). |
| `sit` | 6, 0 | 0 | -15 / -15 | 50 | 70 | none | content | still | Upright on land with a ground shadow ellipse rx 44 ry 8 at y 214. |
| `breathe` | 0, -2 | 0 | -20 / -20 | 20 | 6 | ring | calm, eyes closed | still | Motion comes only from `breath`; the ring widens with the in-breath. |
| `sleep-kelp` | 0, -6 | 10 | -35 / -35 | 12 | 20 | ring | sleepy, eyes closed | bob (5 s) | `kelp-wrap`: two diagonal kelp bands across the belly with frond ends. |
| `nap-blanket` | 6, 8 | 12 | hidden | hidden | 60 | none | sleepy, eyes closed | still | `blanket` covers from y 112 down; a reed-bed strip beneath. |
| `hold-left` | 0, -5 | -6 | 90 / -30 | 16 | 12 | ring | sleepy, eyes closed | bob | Open paw reaching to the viewer's left. |
| `hold-right` | 0, 5 | 6 | -30 / 90 | 16 | -12 | ring | sleepy, eyes closed | bob | Mirror of `hold-left`. |

Later poses. In v1 each id is accepted and silently renders its fallback, so no caller ever breaks:

| Pose | Fallback | Design when built |
|---|---|---|
| `juggle` | `paws-up` | Arms at 60 flicking; three pebbles on an arc above the chest; face cheeky; idle `toss`. |
| `dive` | `float` | root r 180, y +70, water `under`: only flippers, tail and a splash show. |
| `surface` | `wave` | Rises from y +30 to 0 shaking off droplets; arms 120; face happy. |
| `write` | `sit` | `sit` with armR at 40 holding a reed pen over a page on the lap; face thoughtful. |
| `weave` | `sit` | `sit` with both arms at 55 holding a shuttle; face content. |
| `slide` | `cheer` | root r -35, arms 170, tail trailing, mud streaks; face delighted. |
| `peek` | `float` | root y +62 so only the top of the head and the eyes clear the ring; face curious. |
| `carry` | `float` | `float` with a `parcel` on the belly held by both paws at -25; face proud. |

Rules:

- A Fluff cannot dive: for stage `fluff`, `dive` and `peek` always render `float` with face `curious`,
  even after those poses are built.
- Poses with `eyesClosed` ignore a `face` prop unless it is `calm`, `sleepy` or `tender`.
- An unknown pose string renders `float`; an unknown face renders `content`.
- Water `ring`: an elliptical ripple (rx 58 ry 12) at y 156, drawn half behind and half in front of the body;
  everything of the body below it gets a water-colour overlay at 45% opacity, clipped to the silhouette.
  Flippers and tail tip are drawn above the tint (toes poke out of the water).

### 4.3 Faces

Ten faces, each a combination of eye shape, optional brow, mouth and extras. The `eyes` look option changes the
base eye only: `round` is a plain disc with one highlight, `sleepy` adds a top lid covering 30%, `bright` has
two highlights and is 10% larger.

| Face | Eyes | Brows | Mouth | Extras |
|---|---|---|---|---|
| `content` | base, open | none | small soft smile, 8 wide | |
| `happy` | upward arcs | none | open smile, 10 wide | cheeks lift 2 |
| `delighted` | open, 15% larger, star glint | raised | wide open smile, 13 wide | cheeks lift 3 |
| `proud` | half-lidded | level | closed smile, one corner higher | head lifts 3, chest out 4% |
| `curious` | open, 15% larger | one raised | small round "o" | head tilt 10 |
| `tender` | lower lid raised 35% | none | gentle smile | blush shown at 60% even when `cheeks` is `none` |
| `calm` | closed, nearly level curves | none | soft level line | |
| `sleepy` | closed, downward curves | none | tiny "o" | "z" bubbles when animated |
| `cheeky` | one open, one winking | one tilted | smile with a tongue tip | |
| `thoughtful` | open, pupils offset (-2,-2) | one raised | short line set 3 off centre | |

Hard limits, enforced by a unit test over the face table: every mouth has `curve >= 0` (corners never below
the middle); a brow may be raised as a whole or tilted by at most 8 degrees, and no face tilts both brows with
the inner ends up (the worried shape) or both with the inner ends down (the cross shape); and there are no
tear, sweat, shiver or frown elements in the kit at all.

### 4.4 Stages and growth

| Stage | From tide days | Root scale | Head scale | Coat | Visible differences |
|---|---|---|---|---|---|
| Fluff | 0 | 0.72 | 1.18 | pale and shaggy | Scalloped outline (14 tufts), bobs like a cork, no pouch. |
| Paddler | 5 | 0.82 | 1.10 | 25% pale | Tufts only on the crown and cheeks (3), slightly smaller bob. |
| Pocketer | 14 | 0.90 | 1.04 | adult | Sleek outline; the pouch fold appears under the left arm, with the keepstone if one is set. |
| Forager | 30 | 0.96 | 1.00 | adult | Paw pads drawn, whiskers 15% longer, a darker crown patch. |
| Raft-mate | 55 | 1.00 | 1.00 | adult | Broader tail, muzzle colour reaches the cheeks, a braided kelp tie on the left flipper. |
| Keystone | 90 | 1.00 | 1.00 | adult | Muzzle and crown blended 50% toward silver, silver whiskers, two fur glints. |

- "Pale" is the coat base mixed 55% toward `#F3E3C3`. The Fluff bob is 6 units every 2.2 s; Paddler 4.5 every
  2.8 s; all later stages 3 every 3.6 s.
- `keepBabyCoat` keeps the Fluff coat colour and shaggy outline forever while proportions, pouch and all other
  stage features follow the real stage. `StageBadge` always shows the real stage.
- `stageFor(n)`: floor `n`; anything below 0 or not finite is `fluff`; thresholds are inclusive (5 is Paddler).
- `daysToNextStage(n)`: next threshold minus `floor(n)`; `null` from 90 up.
- `setGrowth(memberId, tideDays)`:
  1. Rejects with `OtterWriteError('not-yours')` unless `memberId` is me. Tide days are computed from care data
     only its owner can see, so only the owner's phone can call this.
  2. Stores `tideDays` as given (it may drop by one when a care entry is undone).
  3. `stage` becomes the **later** of the stored stage and `stageFor(tideDays)`. A stage is never taken away.
  4. `stageChanged` is true only when the stage advanced. On an advance it also records `stageAt[stage]`,
     refreshes the identity mirror and posts one feed moment (section 7).
  5. Plain optimistic merge: works offline.
- `specialty` is stored as given; the kit validates only the value. Features offer the choice at Forager.

### 4.5 Look options and the bib

Coats (art constants; this palette file is the one sanctioned place for raw hex in the kit):

| Coat | Name | Base | Shade | Belly |
|---|---|---|---|---|
| `kelp` | Kelp | `#7A6A45` | `#5C4F33` | `#D9C9A0` |
| `driftwood` | Driftwood | `#A08C78` | `#7E6C5B` | `#E6DACB` |
| `storm` | Storm | `#6E7780` | `#535B63` | `#D5DADD` |
| `sand` | Sand | `#C9A777` | `#A88758` | `#F1E3C6` |
| `cocoa` | Cocoa | `#6A4632` | `#4E3324` | `#D8BFA6` |
| `ember` | Ember | `#A5552F` | `#7F3F22` | `#F0CDA8` |
| `midnight` | Midnight | `#2F3447` | `#1F2333` | `#B9BED0` |
| `silvertip` | Silvertip | `#5A5048` | `#433B35` | `#E4DED6` |

`silvertip` adds nine pale flecks (`#E8E6E1`) on the crown and shoulders. Limbs, tail and ears use the shade.
Muzzle colours: cream `#F4E6CC`, pale `#FBF4E8`, silver `#DDE3E6`. Nose and paw pads are the shade darkened 35%.
Blush is the accent colour at 40% opacity; freckles are five dots a side in the shade.

Both partners may pick the same coat. The bib and the member-colour ring keep them distinct, and the creator
shows a small "Twinning with {partner's otter}" chip when it happens.

**Bib generator** (must never change once shipped; a golden test pins it):

1. `h = fnv1a32(seed)` over UTF-16 code units (offset `0x811C9DC5`, prime `0x01000193`, `Math.imul`).
2. `rand = mulberry32(h)`. This PRNG is implemented inside the kit and frozen; do not use the game kit's
   `rng`, whose algorithm may change.
3. Main patch: `n = 7 + floor(rand() * 3)` points around the centre (20,12). Point `i` has angle
   `2 * PI * i / n + (rand() - 0.5) * 0.5` and radius factor `0.62 + rand() * 0.38`, on an ellipse rx 17 ry 10.
4. Smooth the closed polygon with a Catmull-Rom to cubic Bezier conversion (tension 0.5).
5. Spots: `k = floor(rand() * 4)` (0 to 3). Each is a circle of radius `1.2 + rand() * 1.6` centred at
   `x = 4 + rand() * 32`, `y = 3 + rand() * 20`, written as four cubic arcs. A spot whose centre falls inside
   the main patch is still emitted (it merges visually).
6. Output one path string, `M … C … Z` per subpath, every number rounded to one decimal, clamped to the box.

`bibPath('')` uses the seed `'otter'`. The same seed gives the same string on every device and in every release.
The bib is drawn in the muzzle colour at 92% opacity. `bibMatch` is a later feature (section 11).

### 4.6 Wearables

- Eight slots. One item per slot. `equip(slot, id)` rejects with `unknown-item` if the id is not in `WEARABLES`
  and `bad-slot` if the item belongs to another slot; `equip(slot, null)` clears the slot. The kit does **not**
  check ownership (it has no domain dependencies); `pet-wardrobe` and `pet-market` check with the goods kit
  before calling.
- An id found in a profile but missing from `WEARABLES` (a newer catalog, an old build) is ignored when drawing
  and left untouched in the data.
- Wearables are children of the rig part they sit on, so they follow every pose transform and stage scale for
  free. Each `render` draws in the slot's local frame with the anchor at (0,0):

| Slot | Parent part | Anchor (rig coordinates) | Limits |
|---|---|---|---|
| `head` | head | (120,38) crown | Must stay above y 48 or outside x 90..150. |
| `face` | head | (120,62) eye line | `seeThrough` only: frames, a monocle rim, whisker beads. |
| `neck` | body, drawn under the head | (120,100) | At most 14 tall so the bib stays at least half visible. |
| `body` | body | (120,140) | Must leave the bib box at least 50% uncovered, or be open at the front. |
| `paws` | both arm tips | paw centre, drawn once per paw | Radius 13 at most. |
| `back` | body, drawn behind it | (120,130) | Only what extends past the silhouette shows (straps, edges, a pack corner). |
| `tail` | tail | 60% along the tail | |
| `held` | `armR` paw | paw centre | 30 x 30 at most. |

Per-pose overrides (the only per-pose anchor data needed):

| Pose | Override |
|---|---|
| `float`, `breathe`, `carry` | `held` rests on the belly at (120,150), upright. |
| `sleep-kelp` | `held` hidden; kelp bands draw over the `body` item. |
| `nap-blanket` | `body`, `paws`, `tail`, `held`, `back` hidden under the blanket; `head`, `face`, `neck` show. |
| `wave`, `hold-right` | `held` moves to the `armL` paw. |
| `hug` (pair scene only) | `held` hidden. |
| `dive` | Only `tail` shows. |
| `peek` | Only `head` and `face` show. |

- `hides`: an item may suppress other slots while worn (a hooded raincape hides `head`). The suppressed item
  stays equipped and returns when the hiding item comes off. `face` can never be hidden.
- `preview` and `previewLook` are merged over the saved look for that render only and never write anything.
- `tint`: an optional colour from a goods-kit variant; each item documents which of its shapes take the tint.

### 4.7 Traits and the duo title

- Five traits, integers 0 to 100. A new otter starts each trait at `50 + j`, where `j` is an integer in
  -3..3 from `mulberry32(fnv1a32(memberId + ':' + traitId))`; the leaning picked in the creator gets +10.
- No trait is better than another and a low value is never described as a lack (section 6).
- `applyNudge(traits, delta, movedToday, opts)`, in this order:
  1. Round each delta to an integer and clamp it to -3..3. If `opts.fromPartner`, clamp to 0..2 instead
     (a partner can only add, never reduce).
  2. While the sum of absolute deltas exceeds 6: take the trait with the largest absolute delta (ties: the one
     latest in `TRAITS` order) and move it 1 toward zero.
     Example: `{ pluck: 3, wonder: 3, mischief: 3 }` becomes `{ pluck: 2, wonder: 2, mischief: 2 }`.
  3. Daily cap: a trait's net movement in one local day stays within -6..+6. Clamp each delta to
     `[-6 - moved, 6 - moved]`.
  4. Clamp the result to 0..100. `applied` is the difference actually made; `movedToday` is updated by it.
- `nudgeTraits(memberId, delta, reason)`:
  - **My otter:** reads the cached profile, resets `traitDay` if its `day` is not `day.today()`, runs
    `applyNudge`, writes `traits` and `traitDay` with one optimistic `db.merge`, resolves with the new traits.
    Works offline. Two of my own devices nudging in the same second can lose one nudge; accepted.
  - **My partner's otter:** writes a queue doc to `pet-otter-kit.nudges` (plain add, works offline) and
    resolves with the traits the nudge is expected to produce. The partner's phone applies it (section 5).
  - `reason` is a short machine string (`'<module-id>:<what>:<id>'`), stored on queue docs for debugging only.
- `topTrait(t)`: highest value; ties go to the earliest in the order pluck, wonder, tenderness, mischief,
  stillness.
- `duoTitle(a, b)` is symmetric (`duoTitle(a, b)` equals `duoTitle(b, a)`) and has exactly 25 outcomes:
  - Both top traits equal: the twin title, id `twin-<trait>` (5 titles).
  - Otherwise the **lead** is the top trait whose owner has the higher value in it (equal values: the trait
    earlier in `TRAITS` order leads); id `<lead>-over-<other>` (20 titles).
- `useDuoTitle()` reads both profiles and returns the title, or `undefined` until both otters exist.

### 4.8 Names and pronouns

- `cleanName`: strip control characters, trim, collapse runs of whitespace to one space; valid when it has 1 to
  16 code points (`Array.from(s).length`). Any script is allowed. Names need not be unique.
- Presets: she / her / her / hers / herself (singular); he / him / his / his / himself (singular);
  they / them / their / theirs / themself (plural verbs); and **name only**, which uses the otter's name in
  place of every pronoun (`possessive` is the name plus `'s`, reflexive is the name).
- Custom pronouns: three required fields, each 1 to 12 code points of letters, apostrophes or hyphens, plus a
  "takes *float* / takes *floats*" switch for `plural`. Derived when missing: `possessivePronoun` is
  `possessive` if it ends in "s", else `possessive + 's'`; `reflexive` is `object + 'self'`.
- `pronounFill` tokens. A token whose first letter is a capital gives a capitalised result.

| Token | Result |
|---|---|
| `{name}` | the otter's name |
| `{they}` `{them}` `{their}` `{theirs}` `{themself}` | subject, object, possessive, possessive pronoun, reflexive |
| `{are}` `{were}` `{have}` `{do}` | `are/were/have/do` when `plural`, else `is/was/has/does` |
| `{s}` `{es}` | empty when `plural`, else `s` / `es` |
| `{float\|floats}` | any `{a\|b}` pair: `a` when `plural`, else `b` |

  Name-only otters always take singular verbs. Unknown tokens are left exactly as written, so other composers'
  tokens survive. `pronounFillMany(template, { a, b })` handles the same tokens with a key prefix:
  `{a.name}`, `{b.their}`, `{a.float|floats}`.

### 4.9 Provisional otters

When a member exists but has no profile doc, hooks return a profile with `provisional: true`, computed only
from the member id so both phones agree: coat `COAT_ORDER[h % 8]`, muzzle `cream`, eyes `round`, whiskers
`short`, cheeks `none`, pronouns they/them, name `NAMES[h % NAMES.length]`, stage `fluff`, tide days 0, traits
as in 4.7 with no leaning, `bornAt` the member's `joinedAt`. Nothing is written by reading. The first write of
any kind (`createOtter`, `saveOtter`, `saveLook`, `equip`, `setGrowth`, `nudgeTraits`) stores the full
provisional profile merged with the change, with `bornAt = now()`.

### 4.10 Identity mirror

After any change by me to coat, muzzle, eyes, cheeks, whiskers, worn items or stage, the kit calls
`session.updateMe({ otter: toMemberLook(profile) })`, debounced 500 ms. The mirror is
`{ fur: base, belly, eyes: round->'round' | sleepy->'sleepy' | bright->'sparkle', hat: worn.head,
accessory: worn.neck ?? worn.face, held: worn.held, coat, muzzle, whiskers, cheeks, stage, kit: 1 }`.
It is best effort: on failure it is retried the next time `useMyOtter` mounts and finds the mirror differs.
The profile doc is always the truth; the mirror only lets shell code draw a rough otter before this kit loads.

### 4.11 Components

**`Otter`**
- Renders an `<svg role="img" aria-label=…>` of `size` px square. With `onTap` it is wrapped in a real
  `<button>` whose hit area is at least 44 x 44 px whatever the size.
- With `memberId`, a missing or loading profile falls back to the provisional otter. Never a spinner.
- Split into a thin wrapper and a memoised `OtterArt`. `breath` and `loft` are written to CSS variables on the
  root element in a layout effect, so a pacer driving `breath` every frame re-renders only the wrapper.
- `breath` b in 0..1: belly `scaleY(1 + 0.06b)` and `scaleX(1 + 0.03b)`, head up 2.5b units, arms out 2b
  degrees, and in `ring` poses the whole otter rises 3b units (full lungs float higher). While `breath` is
  set, the idle bob is off; blinking continues for open-eyed faces.
- `loft` l in 0..1: at 0 the outline is smooth with two wet-shine strokes; at 1 the body scale is +3% and six
  soft tufts show at the cheeks, chest and crown. Values between cross-fade the tufts. Lofty never looks
  unkempt and sleek never looks unwell.
- `sky`: a 28 unit icon centred at (120,10), with distinct **shapes**: `sparkling` a sun with four glints,
  `still` one level line with a dot above, `choppy` three wave crests, `foggy` three stacked soft bars.
- A look change on a mounted otter cross-fades over 0.4 s (opacity only).

**`OtterAvatar`**
- A circle showing head and shoulders (rig crop x 70..170, y 26..126) on the member's colour at 18% opacity.
  `ring` adds a 2 px ring in the member colour. `badge` sits bottom right at 40% of the size.
- Always static (no animation), memoised by member id, size, look and face.
- Level of detail: at 24 and 32 px draw ears, head, muzzle, nose, eyes (minimum radius 1.5 px) and the `head`
  slot only, with a 1.5 px outline; at 40 px add whiskers, cheeks, the `neck` slot and the top edge of the bib;
  at 56 and 72 px add the `face` slot and the full bib.
- Accessible name: "{otter name}, {member name}'s otter".

**`OtterPair`** uses a `0 0 400 260` scene. "Left" and "right" are slots; `order` decides who goes where.

| Scene | v1 | Left slot | Right slot | Default poses / faces | Extras |
|---|---|---|---|---|---|
| `float` | yes | centre (132,150) | centre (268,150) | `float` / content | Bobs in counter-phase; each drifts 6 units sideways over 9 s. |
| `raft-up` | yes | about (150,150), `hold-right` | about (250,150), `hold-left` | sleepy | Inner paws overlap at x 200 under one clasp drawn on top; a shared 5 s sway; heads lean in. |
| `kelp-solo` | yes | the `solo` otter at (200,150), `sleep-kelp` | none | sleepy | A kelp anchor strand runs from the wrap down out of frame, tied with a knot and a small tag in the **partner's** member colour carrying the partner's bib: tied for you. Never an empty space. |
| `side-by-side` | yes | (150,150) | (250,150) | `sit` / content | A driftwood log under both; heads turned 4 degrees inward. |
| `cheer` | yes | (140,150) | (260,150) | `cheer` / delighted | Right otter hops 120 ms after the left. |
| `hug` | yes | (168,150) | (232,150) | `hug` / tender | Inner arm lift 95, outer -40. Draw both bodies, then both inner arms, so each arm crosses the other otter. |
| `loom` | later | (120,150) | (280,150) | `weave` / content | `children` (the loom frame) drawn between. v1 falls back to `side-by-side`. |

- Each otter is drawn 150 scene units wide (a rig unit is 0.625 scene units), with the right slot
  `facing: 'left'`.
- Otters of different stages have different reach, so `raft-up` and `hug` place the slots from the otters
  rather than from fixed numbers. `raft-up`: an extended arm reaches `47.5 * stageScale` scene units from the
  otter's centre line; the left otter sits at `x = 203 - reachLeft` and the right at `x = 197 + reachRight`,
  so the two paws always overlap by 6 units whatever the stages. `hug`: centres at `200 - 32 * scaleLeft` and
  `200 + 32 * scaleRight`. A Fluff and a Keystone can hold paws.
- `away`: that slot shows a float ring (outer radius 34, cork and rope) with a flag in the member's colour
  carrying their bib, bobbing gently. If both are away, two rings.
- `breath` is passed to both otters and to the shared sway.
- `poses` and `faces` override the scene defaults slot by slot.

**`FloatBackdrop`** fills its parent's width at `aspect`. Layers, back to front: sky gradient · twelve stars
(night only) · far water band · kelp stalks rising from the bottom · the waterline at 46% of the height,
shifted by tide · weather overlay · `children`, centred with their vertical middle on the waterline · a soft
edge vignette that fades into the `bg` token.

| Time | Sky (top to bottom) | Water (top to bottom) |
|---|---|---|
| dawn | `#F7D9C4` to `#FBEBD3` | `#8FC1C4` to `#5E9DA6` |
| day | `#CFEAF0` to `#EAF6F2` | `#63B3B8` to `#2F8C96` |
| dusk | `#F2B8A0` to `#C9A7C9` | `#5B8FA3` to `#35607A` |
| night | `#1D2B45` to `#2C3F5E` | `#1F4A5C` to `#12303F` |

- Kelp: `3 + round(kelp * 6)` stalks; each stalk's height is `(0.25 + 0.75 * kelp)` of the water depth times a
  seeded factor 0.85..1.0; from `kelp >= 0.9` the tops bend along the surface into a canopy with bulbs. Stalk
  `#5E7F3A`, blade `#7FA04A`, bulb `#B9A23F`, all at 60% brightness at night. Kelp is never brown or broken.
- Tide: low moves the waterline down 4% of the height and shows a rock at the left edge; high moves it up 4%.
- Weather: `mist` three translucent bands drifting; `drizzle` up to 24 streaks; `snow` up to 20 flakes;
  `glimmer` up to 16 twinkling points in the water. Positions come from a seeded PRNG so both phones match.

**`OtterCreator`** is controlled; it never saves. It loads in a chunk of its own, on first show or through
`loadCreator()`; when that fails it says so and offers "Try again" (a failed load is not remembered). Layout, non-compact: a 200 px preview otter on a `day`
backdrop at the top, then four sections. Compact: a 120 px preview beside a single scrolling column, for the
Looking Pool sheet.

1. *Name and pronouns*: `TextField` (max 16), a "Suggest one" button that cycles `NAMES`, a `SegmentedControl`
   of the four presets plus "Custom", which opens three fields and the verb switch with a live example line
   ("Kombu tucked xyr stone away.").
2. *Coat*: eight swatches drawn as small fur circles with their names; tapping one makes the preview do a
   quick `groom`.
3. *Features*: muzzle (3), eyes (3), whiskers (3), cheeks (3) as chip rows. In edit mode at stage Paddler or
   later, a "Keep the baby coat" switch.
4. *Leaning* (create mode only): five cards (section 6). Optional; skipping gives no +10.

Also: a "Surprise me" button (random coat and features, never the name); the bib shown large with the line
"This bib is yours alone. Nobody else has this one."; the twinning chip from 4.5. Every control is at least
44 px. The preview's accessible description updates as choices change.

**`OtterReaction`** plays one reaction and calls `onDone`:

| Call | Pose | Face | Bubble glyph | Length |
|---|---|---|---|---|
| chirp | wave | happy | two short arcs | 1.2 s |
| chuckle | float | cheeky | "ha" ticks | 1.4 s |
| coo | hug | tender | small heart-shaped shell | 1.6 s |
| whistle | paws-up | curious | rising note line | 1.5 s |
| twitter | cheer | delighted | five sparks | 1.3 s |
| buzz | float | cheeky | zigzag | 1.2 s |
| hum | breathe | calm | level wave | 1.8 s |
| squeak | cheer | curious | exclamation spark | 1.0 s |
| purr | sleep-kelp | sleepy | soft spiral | 1.8 s |
| hah | wave | cheeky | burst | 1.0 s |

It plays the sound once unless `silent`, and announces "{name} {call verb}" through a polite live region.

**`StageBadge`**: one emblem per stage with a distinct silhouette (tuft, ripple, pouch, clam, knot, kelp crown)
so it never relies on colour. **`TraitBars`**: five rows of icon, name and a bar whose fill is
`15% + 0.85 * value%`, with a word instead of a number (section 6); `compact` shows the two highest traits as
icon chips. Trait bars are never shown as a comparison between partners.

### 4.12 Otter calls

Synthesised with WebAudio. Sound is gated on the device sound preference in `@/core/prefs`; the kit uses the
fx area's audio context if it exposes one (see section 11), otherwise one lazily created context after the
first user gesture. Master gain per call `0.25 * volume`. At most three calls sound at once; the same call is
ignored if requested again within 150 ms.

| Call | Recipe | Length |
|---|---|---|
| chirp | sine 1400 to 2100 Hz in 70 ms, back to 1700 in 40 ms; 5 ms attack, 110 ms decay | 0.12 s |
| chuckle | five triangle pulses from 420 Hz, each 8% lower and falling 15% within the pulse; 45 ms on, 35 ms off | 0.40 s |
| coo | sine gliding 520 to 440 Hz with 5 Hz vibrato of 8 Hz depth; 60 ms attack, 200 ms release | 0.62 s |
| whistle | sine 1800 up to 2600 Hz in 300 ms, down to 2200 in 200 ms, plus band-passed noise at 3 kHz, gain 0.05 | 0.50 s |
| twitter | seven sine blips alternating 2400 and 2900 Hz; 30 ms on, 20 ms off | 0.35 s |
| buzz | sawtooth 180 Hz through a 900 Hz low-pass with 28 Hz tremolo | 0.30 s |
| hum | sines at 220 and 330 Hz; 150 ms swell, 500 ms hold, 250 ms fade | 0.90 s |
| squeak | sine 2600 to 3400 Hz in 60 ms; 90 ms decay | 0.15 s |
| purr | noise through a 400 Hz low-pass plus a 90 Hz sine, 22 Hz tremolo | 0.80 s |
| hah | 60 ms noise burst through a 1.5 kHz high-pass, then triangle 600 to 300 Hz over 120 ms | 0.18 s |

Voice: with `memberId`, all frequencies are multiplied by `2 ^ (k / 12)`, where `k` in -2..2 comes from the
member id hash, plus 3 semitones for a Fluff and 1 for a Paddler. The two otters therefore sound different,
and a young otter sounds squeakier.

### 4.13 Animation and performance rules

- Animate only `transform` and `opacity` on `<g>` elements with CSS keyframes. Use `transform-box: view-box`
  with explicit `transform-origin` in rig units. No SMIL, no SVG filters, no blur, no per-frame React state.
- At most six groups animate per otter at once (root bob, belly breath, head, eyelids, whiskers, one limb).
  The backdrop animates at most nine kelp stalks and 24 particles.
- Blink: eyelid opacity for 140 ms every 3 to 7 s; whisker twitch every 5 to 11 s; ear flick every 8 to 15 s.
  Delays are seeded per member id so two otters never blink in unison.
- Animations pause (`animation-play-state: paused`) when the otter is off screen (IntersectionObserver) or the
  document is hidden.
- **Reduced motion** (`useReducedMotion()` from `@/core/fx`, or `animate={false}`): no bob, sway, hop, drift or
  particles. Each pose renders as a still in its most readable frame (`wave` with the arm up, `cheer` at the
  top of the hop). A slow opacity blink remains. `breath` still moves the belly, at half amplitude, because it
  is the exercise's content rather than decoration. Weather particles are drawn static.
- Target: two animated otters plus a backdrop with weather hold 60 fps on a mid-range phone. In the test
  harness with 4x CPU throttling, the median frame time over 5 s must stay under 20 ms.
- Bundle: the kit entry (rig, poses, faces, wearables, hooks) stays under 45 KB gzipped; `OtterCreator` is
  loaded with `React.lazy` inside the kit.

---

## 5. Data model

### 5.1 `pet-otter-kit.otters/{memberId}` (shared, one doc per member)

```ts
interface OtterDoc {
  v: 1;
  memberId: MemberId;
  name: string;
  pronouns: Pronouns;
  look: OtterLook;                      // look.bibSeed is always memberId
  traits: Traits;
  traitDay?: { day: LocalDay; moved: Partial<Traits> };   // today's net movement, for the daily cap
  leaning?: TraitId;
  tideDays: number;
  stage: OtterStage;
  stageAt: Partial<Record<OtterStage, ServerTime>>;
  specialty?: 'deep-diver' | 'clam-digger' | 'shallows-picker';
  bornAt: ServerTime;
  keepBabyCoat?: boolean;
}
```

- Written only by the member's own devices; the kit rejects any other write with `OtterWriteError('not-yours')`.
- All writes are optimistic `db.merge` patches (offline-safe, last write wins). `equip` patches exactly
  `{ look: { worn: { [slot]: id } } }`, with `null` to clear, so two quick equips on different slots never
  overwrite each other. `createOtter` writes the whole doc with `db.set`.
- Not private: everything about an otter is visible to both partners. Nothing sensitive is stored here; the
  reasons behind trait changes and tide days stay in other modules' data.
- About 600 bytes per doc.

### 5.2 `pet-otter-kit.nudges/{id}` (shared, short-lived queue)

```ts
interface NudgeDoc { to: MemberId; delta: Partial<Traits>; reason: string; at: ServerTime }
```

- Written by the sender with `db.add` (works offline). Applied by the recipient's phone: whenever `useMyOtter`
  is mounted and online, for each doc addressed to me in id order it runs `applyNudge(…, { fromPartner: true })`
  and sends `db.batch([merge otter traits, del nudge with ifRev = nudge.rev])`. **This is the kit's only
  compare-and-set.** A `ConflictError` means another of my devices already consumed it: skip. An
  `OfflineError` means try again on reconnect.
- Docs older than 30 days are deleted unapplied by either phone. At most 20 are applied per day; the rest
  wait. The recipient is not notified; the trait bar simply moves.

### 5.3 Everything else

- Private documents: none. Sealed documents: none.
- Realtime channel traffic: none. Presence: none.
- Device-local: nothing persistent. The creator draft is React state owned by the host screen.
- Platform identity: `Member.otter` is a derived mirror (4.10), never read back as truth.

---

## 6. Content needed

All text is original, warm, a little dry, gender-neutral, and free of the banned words in the overview.

**Otter names** (`NAMES`, 48): short, sea-flavoured, no gender lean, none shared with a Cove neighbour or the
party domain's house otter. Examples: Pebble, Miso, Tumble, Sprat, Kombu, Dulse, Whelk, Skerry, Cork, Nori.

**Stage names and blurbs** (6, complete):

| Stage | Blurb (pronoun template) |
|---|---|
| Fluff | All air and opinions. Cannot sink. Has tried. |
| Paddler | The baby coat is going. First dips, big splashes. |
| Pocketer | Found the pocket. Everything is going in the pocket. |
| Forager | Knows what {they} {like\|likes} and exactly where it lives. |
| Raft-mate | Ties a good knot. Holds a good paw. |
| Keystone | The kelp stands taller wherever {they} {float\|floats}. |

**Coat blurbs** (8): one line each. Examples: Kelp, "Green-brown, like the forest from underneath."; Storm,
"The grey of weather that is somebody else's problem."; Ember, "Rust and warm, visible from the far shore.";
Midnight, "Nearly invisible after dark. Still findable by snoring."; Silvertip, "Dark fur, frosted at the ends."

**Trait names, blurbs and leaning cards** (5, complete):

| Trait | Leaning card title | Blurb |
|---|---|---|
| pluck | Has a go | Tries the new thing first and thinks about it on the way down. |
| wonder | Asks why | Turns every shell over twice. Then once more. |
| tenderness | Tucks in | Notices who is cold and does something about it. |
| mischief | Starts it | Knows where the splash zone is. Has plans for it. |
| stillness | Floats | Can do nothing at all, beautifully. |

Bar words by value: 0 to 39 "a hint of", 40 to 59 "some", 60 to 79 "plenty of", 80 to 100 "brimming with".

**Duo titles** (25 titles, complete; each needs a one-line blurb about the pair, never about one partner):

| Id | Title | | Id | Title |
|---|---|---|---|---|
| `twin-pluck` | Two Brave Paws | | `tenderness-over-wonder` | The Kind Question |
| `twin-wonder` | The What-If Club | | `wonder-over-mischief` | The Experiment |
| `twin-tenderness` | Soft Landing Society | | `mischief-over-wonder` | What Does This Button Do |
| `twin-mischief` | Partners in Splash | | `wonder-over-stillness` | Long Looks at Small Things |
| `twin-stillness` | The Slack Tide Two | | `stillness-over-wonder` | The Quiet Observatory |
| `pluck-over-wonder` | Leap First, Look After | | `tenderness-over-mischief` | Hug, Then Tickle |
| `wonder-over-pluck` | Look First, Leap After | | `mischief-over-tenderness` | Tickle, Then Hug |
| `pluck-over-tenderness` | Brave Face, Warm Paws | | `tenderness-over-stillness` | The Long Exhale |
| `tenderness-over-pluck` | The Gentle Charge | | `stillness-over-tenderness` | Still Water, Soft Heart |
| `pluck-over-mischief` | Dare and Double Dare | | `mischief-over-stillness` | The Splash and the Ripple |
| `mischief-over-pluck` | The Bad Idea and Its Champion | | `stillness-over-mischief` | Calm With a Wink |
| `pluck-over-stillness` | Storm and Harbour | | `stillness-over-pluck` | The Anchor and the Sail |
| `wonder-over-tenderness` | Stargazer and Blanket | | | |

Blurb examples: Partners in Splash, "Nothing near you two stays dry for long."; The What-If Club, "One question
leads to another, and then it is somehow midnight."; Storm and Harbour, "One of you sets out. One of you is
where setting out ends up."; The Long Exhale, "Around you two, shoulders come down."; What Does This Button Do,
"Found out. Would press again."; Soft Landing Society, "Whatever falls near you lands on something warm."

**Pose descriptions** (20, one pronoun template each, used as accessible text). Examples: `float`, "floating
on {their} back"; `paws-up`, "holding {their} paws up to the sun"; `groom`, "fluffing up {their} fur";
`sleep-kelp`, "asleep, wrapped in kelp so {they} {do} not drift"; `nap-blanket`, "napping under a blanket";
`hold-left`, "asleep, reaching out a paw"; `dive`, "mid-dive, just a tail and two flippers showing";
`juggle`, "juggling three pebbles"; `cheer`, "cheering with both paws in the air".

**Face words** (10, an adverb phrase each): "looking content", "smiling", "delighted", "rather proud",
"curious", "soft-eyed", "calm", "sleepy", "up to something", "thinking it over".

**Pair descriptions** (7 scenes, with variants for one or both away). Examples: `raft-up`, "{a.name} and
{b.name} asleep, holding paws"; `kelp-solo`, "{a.name} asleep in a kelp wrap, tied to a line {b.name} left";
`float` with one away, "{a.name} floating beside {b.name}'s ring. {b.name} is out on the water."

**Call labels** (10): chirp "hello", chuckle "ha", coo "thinking of you", whistle "over here", twitter
"ooh", buzz "pfft", hum "all good", squeak "eep", purr "cosy", hah "boo". (`pet-pockets` lets a couple give
them private meanings; these are only the defaults and the live-region verbs.)

**Sky labels** (4): sparkling, still, choppy, foggy, each with one neutral line, for example choppy, "A bit of
chop on the water today."

**Wearables**: 16 in v1 (two per slot), 8 more later. Names and art are ours; catalog rows, prices and rarity
live in `pet-goods-kit`, which references these ids.

| Slot | v1 | v1 | Later |
|---|---|---|---|
| head | `hat-limpet` Limpet Cap | `crown-seagrass` Seagrass Crown | `hat-bulb-beanie` Kelp-Bulb Beanie |
| face | `monocle-seaglass` Sea-Glass Monocle | `specs-driftwood` Driftwood Specs | `beads-whisker` Whisker Beads |
| neck | `scarf-kelp-frond` Kelp-Frond Scarf | `string-buttons` Old Pilings Button String | `kerchief-tide` Tide Kerchief |
| body | `cape-reed-rain` Reed Raincape (hides `head`) | `vest-cork` Cork-Float Vest | `jumper-fog` Fog Jumper |
| paws | `mitts-snowflake` Snowflake Mittens | `cuffs-braid` Braided Kelp Cuffs | `mitts-anemone` Anemone Mitts |
| back | `satchel-wrack` Wrack Satchel | `pack-scallop` Scallop Pack | `kite-leaf` Leaf Kite |
| tail | `ring-rope` Rope Ring | `lantern-tail` Tail Lantern | `ribbon-weed` Weed Ribbon |
| held | `pinwheel-shell` Shell Pinwheel | `lantern-bulb` Bulb Lantern | `flute-pebble` Pebble Flute |

Two more came with the welcome gifts (`pet-goods-kit` 6.5b): `bow-kelp-ribbon` Kelp-Ribbon Bow (head) and `charm-raft-key`
Raft Key Charm (neck), so v1 has 18 in all.

Each wearable is 12 to 30 lines of SVG built from a small set of shared shapes (frond, bead, rope twist, shell
fan, bulb, strap).

---

## 7. Rewards, notifications, activity-feed moments, stats

The kit is not part of the economy. It grants no Shells, Pearls, Warmth or Bond XP, sends no notifications and
records no stats. Callers decide what a moment is worth.

It posts exactly two kinds of activity-feed moment, both idempotent:

| Moment | When | Text (predicate) | Key | Link |
|---|---|---|---|---|
| Otter named | `createOtter` succeeds | "welcomed an otter named {name}" | `pet-otter-kit:born:{memberId}` | `link('pet-cove', '/')` |
| Stage reached | `setGrowth` advances the stage | "watched {otter name} grow into a {Stage}" | `pet-otter-kit:stage:{memberId}:{stage}` | `link('pet-cove', '/')` |

The feed puts "You" or the partner's name in front of the text, so both lines are predicates about the person,
never sentences that start with the otter. This kit is the only poster of the stage line; `pet-cove-kit` and
`pet-wardrobe` do not post it again.

Both use `feature: 'pet-cove'` (kits have no manifest) and are not `together` moments. Coat changes, equips,
trait nudges and duo-title changes are never posted; `stageAt` lets features show a "new" sparkle on both
phones for a day if they wish. `pet-cove-kit` returns `stageUp` in its `CareResult`, and any reward for it is
that kit's decision.

---

## 8. Juice and delight

- **Tap an otter** (when the caller passes `onTap`): a 180 ms squash to 96% and back with `haptics.light()`.
  Sound is the caller's choice; nothing plays by default.
- **Idle life:** blink, whisker twitch, ear flick, toe wiggle in `float`, each on its own seeded rhythm so the
  two otters feel like two animals. A Fluff bobs noticeably more than an adult.
- **Look change:** the 0.4 s cross-fade, plus one `groom` rub in the creator preview when the coat changes.
- **Equip:** the item drops in from 12 units above with a small overshoot (220 ms); the otter's face goes
  `proud` for a second.
- **Raft-up clasp:** when both paws meet, a single soft ripple spreads from the clasp and both heads lean in
  3 degrees.
- **Kelp-solo tag:** the tag in the partner's colour sways half a beat behind the otter, so it reads as
  attached to something further away.
- **Away ring:** the flag flutters; the ring leaves a faint wake pointing off frame toward where the otter went.
- **Stage emblem:** `StageBadge` draws its outline in with a 600 ms stroke animation the first time it mounts.
- **Voices:** each otter's calls sit at its own pitch; a Fluff squeaks.
- **Twinning chip** in the creator when both pick the same coat.
- Sound and haptics go through `@/core/fx` and the device preferences only.

---

## 9. Accessibility and settings

- Every otter and pair scene has `role="img"` and a text description built from name, pose, face and sky
  (`describeOtter`, `describePair`); callers can override with `label`. Descriptions never mention absence
  beyond what the caller declared with `away`.
- Reduced motion as in 4.13. `animate={false}` gives the same stills on request.
- Nothing depends on colour alone: sky icons, stage emblems and trait icons have distinct shapes; the two
  otters differ by bib and by ring, not only by coat.
- Tappable otters are real buttons with a visible focus ring and a 44 px minimum target.
- `OtterReaction` announces its call in a polite live region, so a sound-off or screen-reader user gets the
  same message. `silent` and the device sound preference both mute it.
- The creator works fully with a screen reader: every swatch and chip is a labelled radio, the preview
  description updates on change, and custom pronouns show a live example sentence.
- Text scales to 200%: `TraitBars` and the creator reflow; no text is baked into SVG except single glyphs.
- Contrast: the outline and the Night Cove rim keep every coat at 3:1 or better against both backdrops' water.
- Settings owned here: none. The per-otter choices (`keepBabyCoat`, pronouns, name) live on the profile.
  Quiet calls is a Cove setting; callers pass `silent`.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs pet-otter-kit` is clean and every unit test in section 11 passes.
2. All twelve core poses render at 120 px for all six stages with no part detached from the body; the eight
   later pose ids render their fallbacks without error.
3. All ten faces render on all three eye styles, and the face-table test proves no mouth or brow can read as
   unhappy.
4. The six stages are distinguishable in a side-by-side gallery screenshot at 96 px; `keepBabyCoat` keeps the
   pale shaggy coat on a Keystone-sized otter while the badge still says Keystone.
5. All eight coats, three muzzles, three eye styles, three whisker styles and three cheek options render, and
   `midnight` is clearly visible on the night backdrop.
6. `bibPath(seed)` returns the identical string on both phones and across reloads; 200 different seeds give at
   least 195 different strings; every coordinate lies inside the 40 x 26 box.
7. All 16 v1 wearables render in every core pose without covering the face-safe zone (automated bbox test plus
   a gallery screenshot), and `cape-reed-rain` hides and then restores the head item.
8. `OtterAvatar` at 24 px shows a recognisable otter head; the two partners' avatars are distinguishable at
   24 px in both themes.
9. `OtterPair` renders `float`, `raft-up` (paws visibly joined), `kelp-solo` (anchor tag in the partner's
   colour), `side-by-side`, `cheer` and `hug`; `away` shows a flagged ring; an unpaired Raft shows the plain
   ring.
10. `FloatBackdrop` renders all four times of day, all five weathers, kelp at 0, 0.5 and 1, and three tides,
    with no horizontal scroll at 360 px.
11. **Two phones:** A creates an otter named Kombu with the ember coat. Within 2 s, with no reload, B's phone
    shows A's otter with that name and coat in a pair scene, and A's bib path is identical on both phones.
12. **Two phones:** B equips `scarf-kelp-frond`; A sees it appear. B takes their phone offline, changes coat,
    comes back online; A's phone updates without a reload.
13. **Two phones:** A calls `nudgeTraits(B, { tenderness: 2 }, …)`. B's phone applies it once (even with the
    page open in two tabs as B), the queue doc is gone, and both phones show the new tenderness value.
14. `setGrowth` from 4 to 5 tide days returns `{ stage: 'paddler', stageChanged: true }` and posts one feed
    item; calling it again posts nothing; `setGrowth(4)` afterwards leaves the stage at Paddler.
15. A write aimed at the partner's profile (`equip`, `saveLook`, `setGrowth`) is rejected and changes nothing.
16. `OtterCreator` blocks an empty name with a friendly line, accepts custom pronouns, shows the live example
    sentence, and its "Surprise me" never changes the name.
17. With reduced motion on, no otter or backdrop element moves except the slow blink and breath-driven belly.
18. Performance: two animated otters on a drizzle backdrop keep a median frame time under 20 ms at 4x CPU
    throttling in the harness; a pacer driving `breath` every frame does not re-render `OtterArt`.
19. All ten calls play, respect the device sound preference, and the two otters' voices differ in pitch.
20. Every pose and scene exposes a sensible accessible name (checked with `getByRole('img', { name })`), and
    the kit makes no network request other than `/api` and writes only to its two collections.

---

## 11. Build notes

**Size.** L, at the top of the band: about 3,000 lines excluding tests. The folder splits cleanly into an art
half and a state half that share only `types.ts`, so two engineers can work without touching each other's
files. Land `types.ts` and the `index.ts` export list with stubs first, so the other kits and wave-1 features
compile against them.

**Suggested files** (`src/kits/pet-otter-kit/`):

| File | Contents | Approx. lines |
|---|---|---|
| `index.ts` | The export list in section 3, nothing else | 60 |
| `types.ts` | All exported types | 120 |
| `palette.ts`, `stages.ts` | Coats, muzzles, backdrop palettes; stage table and functions | 150 |
| `rig/geometry.ts`, `rig/poses.ts`, `rig/faces.tsx` | Part shapes and pivots; pose rows; face parts | 460 |
| `rig/OtterArt.tsx`, `rig/otter.css` | The memoised SVG and all keyframes | 420 |
| `bib.ts` | Hash, PRNG, path generator | 100 |
| `wearables.tsx` | Shared shapes, 16 items, anchors and overrides | 320 |
| `Otter.tsx`, `OtterAvatar.tsx` | Wrapper, breath and loft variables, tap; avatar levels of detail | 220 |
| `OtterPair.tsx`, `FloatBackdrop.tsx` | Scenes, rings, clasp; backdrop layers and weather | 380 |
| `OtterCreator.tsx` (lazy) | Creator UI | 240 |
| `OtterReaction.tsx`, `badges.tsx` | Reaction; `StageBadge`, `TraitBars` | 190 |
| `profile.ts` | Hooks, writes, provisional otter, mirror, nudge queue | 240 |
| `traits.ts`, `pronouns.ts`, `describe.ts` | Pure logic | 260 |
| `calls.ts` | Synth recipes and voice | 120 |
| `content.ts` | Names, blurbs, titles, labels | 120 |
| `Gallery.tsx`, `e2e.play.mjs`, `README.md` | Dev harness (every pose, face, stage, coat, scene, an FPS meter), two-phone script, API docs | 140 |

**Pure units that need tests**

- `stageFor`, `daysToNextStage`: every threshold and its neighbours, negatives, fractions, `NaN`.
- `bibPath`: determinism, a pinned golden string for one seed, all coordinates in the box, empty seed,
  distinctness over 200 seeds.
- `duoTitle`: symmetry for random pairs, all 25 ids reachable, tie-breaks, every id has a title and blurb.
- `pronounFill` and `pronounFillMany`: each preset, a custom set, name-only, capitalised tokens, every verb
  token, unknown tokens left intact.
- `applyNudge`: per-call clamp, the trim-to-six rule (the worked example), daily cap, 0 and 100 bounds,
  partner clamp, non-integer input.
- `cleanName`, `validateDraft`, `topTrait`, provisional profile determinism.
- Table tests: every pose row is complete and every later pose has a core fallback; face guardrails; every
  wearable's `bbox` clears the face-safe zone or is `seeThrough`; `hides` never contains `face`.
- `toMemberLook` mapping.

**Risks**

- *SVG transform origins on iOS Safari.* Use `transform-box: view-box` with origins in rig units and check the
  gallery on a WebKit run early; this is the most likely source of detached limbs.
- *Frame rate.* Keep to transform and opacity, no filters, pause off screen. Measure with the harness before
  adding any extra idle loop.
- *Scope creep in art.* Poses and wearables are data rows over shared shapes; resist bespoke paths per pose.
- *Audio.* `@/core/fx` documents only `sfx.tone`. File `docs/requests/pet-otter-kit--fx-audio.md` asking for a
  shared audio context or a custom-graph hook; until it exists, use the kit's own lazily created context,
  gated on the sound preference.
- *Harness.* Kits have no route. If the tooling offers no kit harness for `scripts/play.mjs`, file
  `docs/requests/pet-otter-kit--kit-harness.md` and keep `Gallery.tsx` exported as `OtterGallery` so a harness
  can mount it.
- *Name collisions* with `@/core/sdk` `OtterLook`, `@/core/ui` `OtterAvatar` and the home dashboard's own
  `OtterPair` wrapper: documented in the README; importers alias.
- *Bib stability.* Any change to the hash, the PRNG or the rounding changes every couple's bib. The golden test
  exists to stop that.

**v1**

Rig; the 12 core poses with fallbacks for the other 8; all 10 faces; 6 stages and `keepBabyCoat`; 8 coats and
all look options; `loft`; bib; 16 wearables with slots, overrides and `hides`; `Otter`, `OtterAvatar`,
`OtterPair` (six scenes, of which `float`, `raft-up` and `kelp-solo` are the must-haves), `FloatBackdrop`,
`OtterCreator`, `OtterReaction`, `StageBadge`, `TraitBars`; all profile hooks and writes including the nudge
queue and the identity mirror; `duoTitle`, `pronounFill`; ten calls; descriptions; gallery, tests, README.

If time runs short, cut in this order and say so in the README: the `side-by-side`, `cheer` and `hug` scenes
(fall back to `float`); calls beyond chirp, chuckle, coo and whistle (the rest play chirp); the partner nudge
queue (`nudgeTraits` for a partner resolves without writing); the snow and glimmer weathers.

**Later**

The eight remaining poses and the `loom` scene; wearables 17 to 24 and beyond; `bibMatch` (both bibs, the
second mirrored, joined into one symmetric outline, with the seeds sorted so the order of arguments does not
matter); more calls and per-couple call meanings; duo idle animations chosen by duo title; a moon in the night
backdrop driven by the world kit; a keepstone wear-mark renderer; an optional "me first" default for people
who prefer it.

---

## Changes

Corrections made in review, for anyone who has already built from this file.

- Section 7: the two feed texts are now predicates ("watched Miso grow into a Paddler"); the old wording read "You Miso grew into a Paddler". Keys are unchanged. `profile.ts` already does this.
- Section 7: this kit is the single owner of the stage feed line. `pet-cove-kit` had specified a second one under another key, which would have shown the moment twice.
