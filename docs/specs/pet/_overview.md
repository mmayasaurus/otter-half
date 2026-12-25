# The Cove — domain overview (`pet-*`)

Status: architecture for spec writers and builders. Binding inputs: `docs/BRIEF.md` and the four
`docs/research/pet--*.md` notes. Where this file and `docs/PLATFORM.md` disagree on a platform call name,
PLATFORM.md wins; the shapes and ownership rules here still hold.

Numbers in this file are starting values for tuning, not facts about any other product.
Nothing in the Cove is medical or therapeutic advice. Practice parameters come from the research notes and are
used only to design gentle, optional exercises.

---

## 1. Vision

Two sea otters, one each, float in a patch of kelp called **the Float**. Whenever a partner looks after
themselves in real life (a goal ticked, a feeling named, a slow breath, a page written, an early night), their
otter gets **Warmth**. A warm otter paddles off on a **Voyage** and comes home hours later with a short story,
a small find and a question. Shells trickle in, the den fills with things the two of you chose, the kelp grows
tall, neighbours move in. Over months the Cove becomes a place that visibly records two people being kind to
themselves and to each other.

What makes it ours and not a generic self-care companion:

1. **An otter each, one home.** Nothing needs both people. Everything is nicer with both.
2. **My self-care is mine.** Private by default, shared per item with a three-step dial. The partner can
   encourage and offer, never assign, monitor or score.
3. **Show presents, never gaps.** No surface reveals what a partner did not do. No "last seen", no "0 of 5".
4. **Additive togetherness.** Shared progress is a sum. "Both of us" is a bonus with a wide window
   (Pearl halves never expire), never a gate.
5. **Nothing bad ever happens to an otter.** No hunger, no sadness, no decay, no resets. Absence means the
   urchins gathered, so coming back is a feast.
6. **Rest is a first-class state.** Low Tide is a button, not a failure.
7. **Two daily beats.** A morning send-off and an evening return, plus the night ritual the app is named for:
   the otters **Raft Up** and hold paws so they do not drift apart.

The domain must stay fun for years: the long arcs are otter growth over about 90 "tide days", a decor and
wardrobe collection, the world map and its thirteen hidden coves, seasonal tracks that wait for you, and a
shared scrapbook of every voyage.

---

## 2. Lineup

Size: S 300–600 lines, M 600–1500, L 1500–3000. Nothing is XL; the two heaviest content areas were split into
kits (`pet-goods-kit`, `pet-world-kit`).

| # | id | Title | Kind | One-line pitch | Size | Pri | Deps |
|---|---|---|---|---|---|---|---|
| 1 | `pet-otter-kit` | Otter Kit | kit | The otter itself: SVG rig, poses, faces, growth stages, bib, wearables, profile and traits. Used across the whole app. | L | 1 | none |
| 2 | `pet-cove-kit` | Cove Engine | kit | The care log and everything computed from it: Warmth, tide days, Pearl halves, Tide Pool, Low Tide, sharing dial, Raft Up, Today list, Cove peek. | L | 1 | `pet-otter-kit` |
| 3 | `pet-goods-kit` | Goods Kit | kit | Item catalog, item art, inventory, purchases, gifts and wishes for wearables, decor and keepsakes. | L | 1 | `pet-otter-kit` |
| 4 | `pet-world-kit` | World and Lore Pack | kit | Destinations, neighbours, discoveries, story composer, fact cards, seasons, moon and tide clock. | L | 1 | `pet-otter-kit`, `pet-goods-kit` |
| 5 | `pet-calm-kit` | Calm Kit | kit | Breath pattern clock and pacer, synthesized soundscapes, session timer, guided step card. | M | 1 | `pet-otter-kit` |
| 6 | `pet-cove` | The Float (Cove home) | feature | The living scene of both otters, today's care at one thumb, daily send-off and return, Tide Pool, map of places. | L | 1 | `pet-otter-kit`, `pet-cove-kit`, `pet-goods-kit`, `pet-world-kit` |
| 7 | `pet-goals` | Forage | feature | Your own goals, habits and routines with tiny versions, anchors and a forgiving rhythm string. | L | 1 | `pet-otter-kit`, `pet-cove-kit` |
| 8 | `pet-checkin` | Fluff-Up | feature | A 20-second check-in: sea state, a feeling word, a sharing dial and "what I'd like"; private gentle insights. | L | 1 | `pet-otter-kit`, `pet-cove-kit` |
| 9 | `pet-voyages` | Voyages | feature | Warmth sends the otters on timed trips; they return with a story, a find and a sealed question for two. | L | 1 | `pet-otter-kit`, `pet-cove-kit`, `pet-goods-kit`, `pet-world-kit` |
| 10 | `pet-calm` | Still Water | feature | The calm toolkit: paced breathing, grounding, muscle release, soundscapes and the "In the Lee" shelf for rough moments. | L | 1 | `pet-otter-kit`, `pet-cove-kit`, `pet-calm-kit` |
| 11 | `pet-market` | Tideline Market | feature | A small daily stall both phones see identically, a Pearl shelf of two-otter things, wishes and gift buying. | M | 2 | `pet-otter-kit`, `pet-cove-kit`, `pet-goods-kit` |
| 12 | `pet-wardrobe` | Looking Pool | feature | Your otter's page: name, coat, traits, growth, keepstone, dress-up and saved looks. | M | 2 | `pet-otter-kit`, `pet-cove-kit`, `pet-goods-kit` |
| 13 | `pet-holt` | The Holt | feature | Decorate the shared den: a nook each, a commons for both, saved layouts and pooled big builds. | L | 2 | `pet-otter-kit`, `pet-cove-kit`, `pet-goods-kit` |
| 14 | `pet-holdfasts` | Holdfast Garden | feature | Shared goals and rituals planted as kelp stalks that grow to the canopy; never a shared penalty. | M | 2 | `pet-otter-kit`, `pet-cove-kit`, `pet-world-kit` |
| 15 | `pet-pockets` | Pockets and Chirps | feature | Partner support: one-tap otter calls, things slipped into a pocket, care parcels, a comfort jar, invited nudges. | L | 2 | `pet-otter-kit`, `pet-cove-kit`, `pet-goods-kit` |
| 16 | `pet-rituals` | Tandem | feature | Rituals for two: duet breathing live or as an echo, paw squeeze, Lantern Hour wind-down, Raft Up at night. | L | 2 | `pet-otter-kit`, `pet-cove-kit`, `pet-calm-kit` |
| 17 | `pet-journal` | Reed Notes | feature | Guided reflections, a private journal, weekly "Three Good Tides" gratitude and the Pebble Flip reframe. | L | 2 | `pet-otter-kit`, `pet-cove-kit` |
| 18 | `pet-loom` | Kelp Loom | feature | Focus and rest timers where the otters weave a shared blanket row by row; movement "splash breaks" between. | M | 3 | `pet-otter-kit`, `pet-cove-kit`, `pet-calm-kit`, `pet-goods-kit` |
| 19 | `pet-almanac` | Field Notes | feature | Collections, the postcard album, moon-tide sketches, honest otter fact cards, Keystones and seasonal tracks. | L | 3 | `pet-otter-kit`, `pet-cove-kit`, `pet-goods-kit`, `pet-world-kit` |

Scope coverage check against the domain brief:

| Scope item | Where it lives |
|---|---|
| Otter appearance, growth, personality, moods, outfits | `pet-otter-kit`, `pet-wardrobe` |
| Shared home and decoration | `pet-holt` (interior), `pet-cove` (the Float scene) |
| Energy from real-life self-care | `pet-cove-kit` (Warmth) |
| Goals, habits, routines, personal and shared | `pet-goals`, `pet-holdfasts`, data model in `pet-cove-kit` |
| Check-ins, mood tracking, gentle insights | `pet-checkin` |
| Reflections, journaling, gratitude | `pet-journal` |
| Calm toolkit | `pet-calm` (breath, grounding, release, sound), `pet-loom` (focus, rest, movement), `pet-rituals` (wind-down) |
| Expeditions | `pet-voyages`, content in `pet-world-kit` |
| Shop, wardrobe, decor economy | `pet-market`, `pet-wardrobe`, `pet-holt`, catalog in `pet-goods-kit` |
| Partner support | `pet-pockets`, `pet-holdfasts`, `pet-rituals`, co-op in `pet-voyages` |
| Collections, achievements, seasons | `pet-almanac` |

---

## 3. Shared concepts and who owns them

### 3.1 Glossary (user-facing words)

| Word | Meaning | Rule |
|---|---|---|
| **Care** | Any self-care action that the app records | Every kind is worth the same base amount. A one-minute stretch equals a 10 km run. |
| **Warmth** | The fuel an otter gets from its partner's care | Never decays. Spent only on Voyages. Shown as fur loft and a small meter, never as a health bar. |
| **Tide day** | A local day on which a partner logged at least one care entry | All progress counts tide days, never calendar days. |
| **Tides together** | Cumulative count of days either or both showed up | Only ever grows. There is no streak and no reset anywhere in the domain. |
| **Pearl half** | The first care entry of your day sets half a Pearl on the raft; your partner's next first-of-day completes it | Never expires. Only one waiting half is ever displayed. |
| **Tide Pool** | The weekly shared pool: one drop per care entry, three per partner per day | One water level, no split shown. A quarter carries over. |
| **Low Tide** | A self-declared rest state | No reason needed. Goals go quiet, the otter naps under a blanket, shared targets rescale. |
| **Sheltering** | A self-declared rough day, shared only if chosen | Never inferred, never shown as a mood value. |
| **Sky** | The weather icon over an otter: the middle step of the sharing dial | The partner sees an icon, nothing else. |
| **Voyage** | A timed otter trip paid for with Warmth | Departs on the first partner's action. Nobody waits. |
| **Raft Up** | The night ritual: press and hold a paw | Both: otters hold paws and a Pearl drops. One: that otter wraps in kelp and is "anchored". |
| **Ripples** | Three tiny daily invitations: one for me, one for you, one for us | Auto-granted. Each is completable alone. |
| **Holdfast** | A shared goal or ritual planted on the seabed | Grows upward; never shrinks. |
| **Keepstone** | An otter's personal rock that gathers wear marks | Never purchasable. |
| **Bib** | The unique throat patch generated from the member id | Never purchasable. |
| **Keystone** | A milestone that changed your world (our word for an achievement) | Derived and retroactive. |
| **Pocket** | Where things from your partner arrive | Up to three waiting things. No "unopened" state shown to the sender. |

### 3.2 Ownership table

| Concept or state | Owner | Collection(s) | Notes |
|---|---|---|---|
| Otter profile: name, pronouns, look, worn items, traits, growth | `pet-otter-kit` | `pet-otter-kit.otters/{memberId}` | Mirrors a compact look to platform identity so avatars work before the kit loads data. |
| Wearable art, slots, poses, faces, stages, bib generator, otter calls | `pet-otter-kit` | bundled | The only place otter SVG is drawn. |
| Care items (goal, habit, ritual definitions) | `pet-cove-kit` | `pet-cove-kit.items` | Private doc for `mine`; shared doc for the three shared modes. |
| Care log (the single source of "done") | `pet-cove-kit` | `pet-cove-kit.care` | Private doc when share is `me`. |
| Per-member engine state: Warmth, Low Tide, whereabouts, share defaults, settings | `pet-cove-kit` | `pet-cove-kit.members/{memberId}` | Warmth spend uses compare-and-set. |
| Day counters, Tide Pool weeks, Pearl half, Raft Up nights | `pet-cove-kit` | `.days`, `.weeks`, `.raft/pearl`, `.nights` | Shared docs updated by atomic increment or compare-and-set. |
| Item catalog and item art | `pet-goods-kit` | bundled | |
| Inventory, gifts, wishes | `pet-goods-kit` | `pet-goods-kit.owned`, `.gifts`, `.wishes` | One small doc per owned instance. |
| Destinations, neighbours, discoveries, story text, fact cards, season definitions | `pet-world-kit` | bundled | |
| Discovery log, unlocked facts, hidden-cove progress | `pet-world-kit` | `pet-world-kit.discoveries`, `.facts`, `.coves` | |
| Moon phase, tide state, in-world season, time of day | `pet-world-kit` | computed | No network. |
| Breath patterns, pacer, soundscapes, session timer | `pet-calm-kit` | none | Stateless apart from local prefs. |
| Voyages and sealed replies | `pet-voyages` | `pet-voyages.voyages`, `.replies` (private until reveal) | |
| Mood entries and insights | `pet-checkin` | `pet-checkin.entries` (private unless shared) | |
| Journal pages, gratitude rounds, reframes | `pet-journal` | `pet-journal.pages`, `.rounds` | |
| Rooms, placements, layouts, Cove Jar builds | `pet-holt` | `pet-holt.placements`, `.layouts`, `.builds` | |
| Stall state, reshuffles | `pet-market` | `pet-market.days` | Stock itself is computed, not stored. |
| Saved looks | `pet-wardrobe` | `pet-wardrobe.looks` | |
| Goal extras: areas, routines, reminders | `pet-goals` | `pet-goals.areas`, `.routines` | |
| Finish-line cheers on a partner's shown goal | `pet-cove-kit` | `pet-cove-kit.cheers` | Kit-owned so the cheer appears wherever the goal is ticked. Composed in `pet-holdfasts`. |
| Stalks, residents, goal suggestions | `pet-holdfasts` | `pet-holdfasts.stalks`, `.suggestions` | |
| Chirps, parcels meta, comfort jar, nudge menu, tending | `pet-pockets` | `pet-pockets.*` | |
| Breath echoes, squeezes, wind-down prefs | `pet-rituals` | `pet-rituals.echoes`, `.squeezes` | |
| Blankets in progress | `pet-loom` | `pet-loom.blankets`, `.rows` | Finished blankets become goods. |
| Sketches, season claims, keystone cache | `pet-almanac` | `pet-almanac.*` | |

Hard rule: **a feature never reads another feature's collections.** Anything two features need lives in a kit.

### 3.3 The numbers every module shares (owned by `pet-cove-kit`)

| Rule | Starting value |
|---|---|
| Warmth per care entry | 5, tiny versions included |
| Timed sessions | +1 per full minute after the first, at most +10 extra per entry |
| Gentle day (after a choppy or foggy check-in, while Sheltering, or in Low Tide) | base 7 instead of 5; private, never surfaced to the partner |
| Same kind repeated in a day | full value for the first 3 entries of a kind, then 1 each |
| Play warmth | +2 for each rewarded moment elsewhere in the app, at most 10 a day |
| Warmth bank | holds up to 90; anything beyond becomes Tide Pool sparkle (cosmetic), never lost silently |
| Voyage costs | Paddle 10 (about 90 min), Drift 20 (about 5 h), Long Voyage 30 (about 10 h) |
| Shells per care entry | 2, first 6 entries a day, through platform rewards and its caps |
| Pearl sources in this domain | Pearl half pair (at most 1 a day), Raft Up by both (1 a night), voyage return with both aboard (1), Tide Pool top tier (2 a week), a twin holdfast reaching the canopy (1), Three Good Tides reveal (1 a week) |
| Tide Pool tiers | 10 / 25 / 45 drops; scaled by 0.6 while one partner is in Low Tide; 25% of the level carries over |
| Growth stages (cumulative tide days, per otter) | Fluff 0, Paddler 5, Pocketer 14, Forager 30, Raft-mate 55, Keystone 90 |
| Ripples | 5 Shells each, +10 for all three |
| Undo | any care entry can be undone for 10 minutes; rewards reverse |

---

## 4. Kit APIs

All signatures are sketches for the spec writers to firm up. `MemberId`, `LocalDay` (`YYYY-MM-DD`),
`ServerTime` (ms), `ModuleId` and `DeepLink` come from the platform.

### 4.1 `pet-otter-kit`

No domain dependencies. Importable by any module in the app, including the home dashboard, chat and games.

```ts
// ---- identity and look -------------------------------------------------
export type OtterStage = 'fluff' | 'paddler' | 'pocketer' | 'forager' | 'raftmate' | 'keystone';
export type CoatId = 'kelp' | 'driftwood' | 'storm' | 'sand' | 'cocoa' | 'ember' | 'midnight' | 'silvertip';
export type WearSlot = 'head' | 'face' | 'neck' | 'body' | 'paws' | 'back' | 'tail' | 'held';
export type WearableId = string;          // 'scarf-kelp-frond'
export type KeepstoneId = string;

export interface OtterLook {
  coat: CoatId;
  muzzle: 'cream' | 'pale' | 'silver';
  eyes: 'round' | 'sleepy' | 'bright';
  whiskers: 'short' | 'long' | 'curly';
  cheeks: 'none' | 'blush' | 'freckles';
  bibSeed: string;                         // member id; drives the unique throat patch
  worn: Partial<Record<WearSlot, WearableId>>;
  keepstone?: KeepstoneId;
}

export interface Traits { pluck: number; wonder: number; tenderness: number; mischief: number; stillness: number } // 0..100

export interface OtterProfile {
  memberId: MemberId;
  name: string;
  pronouns: { subject: string; object: string; possessive: string };   // presets she/he/they plus custom
  look: OtterLook;
  traits: Traits;
  tideDays: number;
  stage: OtterStage;
  specialty?: 'deep-diver' | 'clam-digger' | 'shallows-picker';
  bornAt: ServerTime;
  keepBabyCoat?: boolean;                  // cosmetic: stay fluffy forever
}

export const STAGES: { id: OtterStage; name: string; fromTideDays: number; blurb: string }[];
export function stageFor(tideDays: number): OtterStage;
export function daysToNextStage(tideDays: number): number | null;

export function useOtter(memberId: MemberId): OtterProfile | undefined;
export function useMyOtter(): OtterProfile | undefined;
export function usePartnerOtter(): OtterProfile | undefined;
export function saveOtter(patch: Partial<Pick<OtterProfile, 'name' | 'pronouns' | 'keepBabyCoat' | 'specialty'>>): Promise<void>;
export function saveLook(patch: Partial<OtterLook>): Promise<void>;
export function equip(slot: WearSlot, id: WearableId | null): Promise<void>;
export function nudgeTraits(memberId: MemberId, delta: Partial<Traits>, reason: string): Promise<Traits>;
export function setGrowth(memberId: MemberId, tideDays: number): Promise<{ stage: OtterStage; stageChanged: boolean }>;
export function duoTitle(a: Traits, b: Traits): { id: string; title: string; blurb: string };  // 25 pair titles
export function pronounFill(template: string, otter: OtterProfile): string;                    // "{name} tucked {their} stone away"

// ---- art ----------------------------------------------------------------
export type OtterPose =
  | 'float' | 'paws-up' | 'groom' | 'juggle' | 'dive' | 'surface' | 'wave' | 'cheer' | 'hug'
  | 'sit' | 'write' | 'weave' | 'breathe' | 'slide' | 'peek' | 'carry'
  | 'sleep-kelp' | 'nap-blanket' | 'hold-left' | 'hold-right';
export type OtterFace = 'content' | 'happy' | 'delighted' | 'proud' | 'curious' | 'tender'
  | 'calm' | 'sleepy' | 'cheeky' | 'thoughtful';          // deliberately no sad, sick or lonely face
export type SkyIcon = 'sparkling' | 'still' | 'choppy' | 'foggy';

export interface OtterProps {
  memberId?: MemberId;                 // loads profile; or pass look + stage directly
  look?: OtterLook; stage?: OtterStage;
  pose?: OtterPose; face?: OtterFace;
  size?: number;                       // px, default 120
  facing?: 'left' | 'right';
  animate?: boolean;                   // idle blink, bob, whisker twitch; honours reduced motion
  breath?: number;                     // 0..1 chest rise, driven by the calm kit
  sky?: SkyIcon;                       // small weather icon above the head
  preview?: Partial<Record<WearSlot, WearableId | null>>;  // try-on without saving
  onTap?: () => void;
  label?: string;                      // accessible name; defaults to "<name>, <pose description>"
}
export function Otter(props: OtterProps): JSX.Element;
export function OtterAvatar(props: { memberId: MemberId; size?: 24 | 32 | 40 | 56 | 72; ring?: boolean; badge?: React.ReactNode }): JSX.Element;
export function OtterPair(props: {
  scene: 'float' | 'raft-up' | 'kelp-solo' | 'side-by-side' | 'cheer' | 'hug' | 'loom';
  size?: number; animate?: boolean; breath?: number;
  poses?: [OtterPose, OtterPose]; faces?: [OtterFace, OtterFace];
  away?: MemberId[];                    // draws an empty float ring with a little flag instead of the otter
}): JSX.Element;
export function FloatBackdrop(props: {
  timeOfDay: 'dawn' | 'day' | 'dusk' | 'night';
  weather?: 'clear' | 'mist' | 'drizzle' | 'snow' | 'glimmer';
  kelp: number;                         // 0..1 canopy height
  tide?: 'low' | 'mid' | 'high';
  children?: React.ReactNode;
}): JSX.Element;
export function OtterCreator(props: { value: OtterDraft; onChange(next: OtterDraft): void; compact?: boolean }): JSX.Element; // onboarding + Looking Pool
export function OtterReaction(props: { memberId: MemberId; call: OtterCall; onDone?(): void }): JSX.Element;
export function StageBadge(props: { stage: OtterStage; size?: number }): JSX.Element;
export function TraitBars(props: { traits: Traits; compact?: boolean }): JSX.Element;

export type OtterCall = 'chirp' | 'chuckle' | 'coo' | 'whistle' | 'twitter' | 'buzz' | 'hum' | 'squeak' | 'purr' | 'hah';
export function playOtterCall(call: OtterCall, opts?: { volume?: number }): void;   // WebAudio synthesis

export interface WearableDef {
  id: WearableId; slot: WearSlot; name: string;
  render(ctx: { pose: OtterPose; stage: OtterStage; tint?: string }): React.ReactNode;   // an SVG <g> in rig coordinates
  hides?: WearSlot[];
}
export const WEARABLES: Record<WearableId, WearableDef>;
export function bibPath(seed: string): string;         // deterministic SVG path
export function bibMatch(a: string, b: string): string; // the hidden shape two bibs make together
```

Guardrails baked into the kit: wearables never hide the otter's face; there is no pose or face that reads as
suffering; fur is either sleek or lofty, kelp is either short or tall.

### 4.2 `pet-cove-kit`

```ts
// ---- care log -------------------------------------------------------------
export type CareKind =
  | 'goal' | 'checkin' | 'reflection' | 'gratitude' | 'reframe'
  | 'breath' | 'grounding' | 'release' | 'movement' | 'sound'
  | 'focus' | 'rest' | 'winddown' | 'kindness' | 'ritual';
export type ShareLevel = 'me' | 'sky' | 'full';   // just me / partner sees an icon only / partner sees it
export type ShareCategory = 'goals' | 'checkin' | 'journal' | 'calm' | 'rituals' | 'rest';

export interface CareEntry {
  id: string; by: MemberId; kind: CareKind; source: ModuleId;
  refId?: string;            // care item id, exercise id, page id
  label?: string;            // only stored when share === 'full'
  at: ServerTime; day: LocalDay;
  minutes?: number; tiny?: boolean; together?: boolean;
  warmth: number; share: ShareLevel;
}
export interface CareResult {
  entry: CareEntry;
  warmthGained: number; warmthNow: number;
  shells: number; pearls: number; bondXp: number;
  firstOfDay: boolean;
  pearlHalf: 'none' | 'set' | 'completed';
  tidePool: { drops: number; level: number; tierReached?: 1 | 2 | 3 };
  stageUp?: OtterStage;
  ripplesDone: string[];
  cheer?: { from: MemberId; text: string };   // a finish-line cheer the partner left on this item
  undoUntil: ServerTime;
}
export function logCare(input: {
  kind: CareKind; source: ModuleId; refId?: string; label?: string;
  minutes?: number; tiny?: boolean; together?: boolean; share?: ShareLevel;
}): Promise<CareResult>;
export function undoCare(entryId: string): Promise<boolean>;
export function useCareToday(): CareEntry[];                               // mine
export function useCareRange(from: LocalDay, to: LocalDay): CareEntry[];   // mine, plus partner's entries I am allowed to see
export function CareToast(props: { result: CareResult }): JSX.Element;     // the one shared "+5 Warmth · half a Pearl" moment

// ---- care items (goal definitions) and Today -----------------------------
export type CareItemMode = 'mine' | 'mine-flagged' | 'parallel' | 'either' | 'side-by-side';
export interface Schedule {
  kind: 'daily' | 'weekdays' | 'times-per-week' | 'every-n-days' | 'once' | 'anytime';
  weekdays?: number[]; times?: number; n?: number; date?: LocalDay;
  part?: 'morning' | 'afternoon' | 'evening' | 'any';
  perDay?: number;                  // "three glasses": tick up to N
}
export interface CareItem {
  id: string; owner: MemberId | 'raft'; mode: CareItemMode; module: ModuleId;
  title: string; icon: string; tiny?: string; anchor?: string;   // "After I put the kettle on…"
  kind: CareKind; schedule: Schedule; areaId?: string;
  launch?: DeepLink;                // opens an exercise instead of a plain tick
  share: ShareLevel; createdAt: ServerTime; pausedUntil?: LocalDay; archivedAt?: ServerTime;
}
export function saveCareItem(item: Omit<CareItem, 'id' | 'createdAt'> & { id?: string }): Promise<CareItem>;
export function archiveCareItem(id: string): Promise<void>;
export function useCareItems(filter?: { owner?: MemberId | 'raft'; module?: ModuleId; includeArchived?: boolean }): CareItem[];
export function isDue(item: CareItem, day: LocalDay, entries: CareEntry[]): boolean;
export function completeCareItem(itemId: string, opts?: { tiny?: boolean }): Promise<CareResult>;
export function rhythm(entries: CareEntry[], item: CareItem, day: LocalDay): number;        // 0..1 smoothed, slow decay
export function rhythmBeads(itemId: string, days?: number): { day: LocalDay; state: 'done' | 'tiny' | 'rest' | 'open' }[];
export interface TodayRow { item: CareItem; done: number; target: number; lane: 'me' | 'us'; }
export function useToday(): TodayRow[];
export function attachCheer(itemId: string, text: string): Promise<boolean>;   // only on items the owner shows me; three open slots; revealed at completion, never before
export function TodayList(props: { compact?: boolean; max?: number; showLanes?: boolean; onOpen?(item: CareItem): void }): JSX.Element;

// ---- Warmth, tides, pools -------------------------------------------------
export function useWarmth(memberId?: MemberId): { now: number; bank: number; gentleDay: boolean };
export function spendWarmth(amount: number, reason: string): Promise<boolean>;      // compare-and-set
export function useTides(): { mine: number; together: number; todayMine: boolean };  // partner's "not today" is never exposed
export function usePearlHalf(): { waiting: 'mine' | 'theirs' | null };
export function useTidePool(): { week: string; level: number; tiers: [number, number, number]; reached: 0 | 1 | 2 | 3; carried: number };
export function TidePoolMeter(props: { compact?: boolean }): JSX.Element;
export interface Ripple { id: string; lane: 'me' | 'you' | 'us'; title: string; hint?: DeepLink; done: boolean }
export function useRipples(day?: LocalDay): Ripple[];

// ---- rest, sharing, whereabouts ---------------------------------------------
export type WishChip = 'listen' | 'cheer' | 'distract' | 'space' | 'hug-later' | 'one-thing' | 'nothing';
export function useLowTide(memberId?: MemberId): { on: boolean; until?: LocalDay; visibleToPartner: boolean; wish?: WishChip };
export function setLowTide(opts: { on: boolean; until?: LocalDay; visibleToPartner?: boolean; wish?: WishChip }): Promise<void>;
export function squeeze(): Promise<CareResult>;                    // the one-tap minimum presence while resting
export function useSheltering(memberId?: MemberId): { on: boolean; wish?: WishChip } | null;  // null when not shared with me
export function setSheltering(on: boolean, opts?: { share?: boolean; wish?: WishChip }): Promise<void>;
export function useShareDefault(cat: ShareCategory): [ShareLevel, (l: ShareLevel) => Promise<void>];
export function ShareDial(props: { value: ShareLevel; onChange(l: ShareLevel): void; category: ShareCategory }): JSX.Element;
export type Whereabouts =
  | { state: 'home' } | { state: 'voyage'; until: ServerTime; label: string }
  | { state: 'resting' } | { state: 'asleep' } | { state: 'sheltering' };
export function useWhereabouts(memberId: MemberId): Whereabouts;
export function setWhereabouts(w: Whereabouts): Promise<void>;
export function useCovePresence(): void;      // call in every pet screen: presence reads "in the Cove", nothing finer

// ---- Raft Up ------------------------------------------------------------------
export type RaftState = 'open' | 'kelp-solo' | 'anchored' | 'rafted';
export function useRaftUp(night?: LocalDay): { state: RaftState; mine: boolean; bothHoldingNow: boolean };
export function raftUp(): Promise<{ state: RaftState; pearl: boolean }>;
export function PawHold(props: { holdMs?: number; onComplete(res: { state: RaftState; pearl: boolean }): void }): JSX.Element;

// ---- scene and settings -------------------------------------------------------
export function CovePeek(props: { variant: 'hero' | 'card'; onOpen?(): void }): JSX.Element;   // home dashboard uses 'card'
export interface CoveSettings {
  hemisphere: 'north' | 'south'; seasonsOn: boolean; pearlSpending: 'open' | 'ask-first';
  feedOptIn: Partial<Record<ShareCategory, boolean>>; showOurColors: boolean; quietCalls: boolean;
}
export function useCoveSettings(): [CoveSettings, (patch: Partial<CoveSettings>) => Promise<void>];
export const COVE_PLACES: { id: string; module: ModuleId; name: string; blurb: string; icon: string }[]; // map tiles; hide if module absent
```

Pure functions that need unit tests: `isDue`, `rhythm`, warmth calculation, Pearl half state machine, Tide Pool
tiering and carry-over, Raft Up state machine, ripple generator (seeded by day and raft id).

### 4.3 `pet-goods-kit`

```ts
export type ItemId = string;
export type ItemKind = 'wearable' | 'decor' | 'keepsake' | 'postcard' | 'keepstone' | 'blanket' | 'wrap';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'treasure';
export type ItemSource = 'starter' | 'market' | 'pearl-shelf' | 'voyage' | 'tide-pool' | 'season' | 'wrack' | 'loom' | 'build' | 'keystone';

export interface ItemDef {
  id: ItemId; kind: ItemKind; name: string; blurb: string; rarity: Rarity;
  set?: string; sources: ItemSource[];
  price?: { shells?: number; pearls?: number };
  duo?: boolean;                               // two-otter item (matching scarves, tandem float)
  wearable?: { wearableId: WearableId; slot: WearSlot };
  decor?: { zone: 'floor' | 'wall' | 'hang' | 'water' | 'rug' | 'shelf'; w: number; h: number; animated?: boolean; sound?: string };
  variants?: { id: string; name: string; tint: string }[];
}
export const CATALOG: Record<ItemId, ItemDef>;
export function findItems(filter: Partial<Pick<ItemDef, 'kind' | 'rarity' | 'set' | 'duo'>> & { source?: ItemSource }): ItemDef[];

export interface OwnedItem {
  id: string; itemId: ItemId; owner: MemberId | 'raft'; variant?: string;
  acquiredAt: ServerTime; via: ItemSource | 'gift'; giftedBy?: MemberId; note?: string;
  meta?: Record<string, string | number>;      // blanket seed and date, engraving, postcard voyage id
}
export function useInventory(filter?: { kind?: ItemKind; owner?: MemberId | 'raft' | 'any' }): OwnedItem[];
export function owns(itemId: ItemId, who?: MemberId | 'raft' | 'either'): boolean;
export function grantItem(itemId: ItemId, opts: { to: MemberId | 'raft'; via: ItemSource; meta?: OwnedItem['meta']; quiet?: boolean }): Promise<OwnedItem>;
export function pickUnowned(pool: ItemId[], seed: string): ItemId | null;            // no random duplicates, ever
export function purchase(itemId: ItemId, opts?: { variant?: string; for?: 'me' | 'raft' | 'gift' }): Promise<
  { ok: true; owned: OwnedItem; refundableUntil: ServerTime } | { ok: false; reason: 'funds' | 'owned' | 'needs-partner-ok' }>;
export function refund(ownedId: string): Promise<boolean>;                           // 24 h, unplaced, ungifted

export interface Gift {
  id: string; from: MemberId; to: MemberId; ownedIds: string[]; note?: string; wrap?: ItemId;
  deliver: 'now' | { at: ServerTime } | 'rainy-day';
  state: 'wrapped' | 'in-pocket' | 'opened'; openedAt?: ServerTime; thanked?: boolean;
}
export function sendGift(input: Omit<Gift, 'id' | 'from' | 'state'>): Promise<Gift>;
export function usePocket(): Gift[];                       // waiting for me, at most three shown
export function openGift(id: string): Promise<OwnedItem[]>;
export function useWishes(who: MemberId): ItemId[];        // at most three each
export function toggleWish(itemId: ItemId): Promise<void>;

export function dailyStall(day: LocalDay, raftSeed: string, opts?: { reshuffle?: number }): { itemId: ItemId; variant?: string }[];
export function ItemArt(props: { itemId: ItemId; variant?: string; size?: number; meta?: OwnedItem['meta'] }): JSX.Element;
export function ItemCard(props: { itemId: ItemId; owned?: boolean; wished?: boolean; onPress?(): void; footer?: React.ReactNode }): JSX.Element;
export function PriceTag(props: { price: ItemDef['price']; affordable?: boolean }): JSX.Element;
export function RarityDot(props: { rarity: Rarity }): JSX.Element;
```

Art is parametric to keep the kit inside L: a small library of primitives (plank, rope, bulb lantern, cushion,
rug, shelf, sea plant, shell, stone, glass, feather, button) combined with palettes and patterns. v1 target:
40 decor pieces, 60 keepsakes, 24 postcards (generated from destination palettes), 8 keepstones, 6 wraps, and
catalog rows for the wearables whose art lives in the otter kit.

Rules the kit enforces: nothing is ever retired or time-limited; duplicates only when the buyer chooses;
purchases with Pearls respect the couple's `pearlSpending` mode; the sender never sees whether a gift is open.

### 4.4 `pet-world-kit`

```ts
// ---- clock (computed on device, no network) --------------------------------
export function moonPhase(at: Date): { fraction: number; name: 'new' | 'waxing' | 'full' | 'waning' };
export function tideState(at: Date): { level: 'low-low' | 'low' | 'mid' | 'high'; lowLowWindow: boolean; nextLowLow: Date };
export type CoveSeason = 'stormlight' | 'welling' | 'longlight' | 'gathering';     // in-world names, mapped by hemisphere
export function coveSeason(at: Date, hemisphere: 'north' | 'south'): CoveSeason;
export function timeOfDay(at: Date): 'dawn' | 'day' | 'dusk' | 'night';

// ---- places and neighbours ----------------------------------------------------
export type VoyageLength = 'paddle' | 'drift' | 'long';
export interface Destination {
  id: string; name: string; habitat: string; blurb: string;
  palette: { sky: string; water: string; accent: string };
  unlock: { stage?: OtterStage; coupleTides?: number; season?: CoveSeason; tide?: 'low-low' };
  lengths: VoyageLength[]; discoveries: string[]; postcardItemId: ItemId; neighbours: string[];
}
export const DESTINATIONS: Destination[];
export function availableDestinations(ctx: { stages: OtterStage[]; coupleTides: number; at: Date; hemisphere: 'north' | 'south' }): Destination[];
export interface Neighbour { id: string; name: string; species: string; role: string; voice: string; lines: Record<string, string[]> }
export const NEIGHBOURS: Neighbour[];
export function NeighbourArt(props: { id: string; size?: number; pose?: 'idle' | 'wave' | 'gift' }): JSX.Element;
export function DestinationArt(props: { id: string; width: number; height: number; timeOfDay?: string }): JSX.Element;

// ---- discoveries and stories --------------------------------------------------
export interface Reply { id: string; text: string; traits: Partial<Traits> }
export interface Discovery {
  id: string; destinationId: string; title: string; kind: 'creature' | 'object' | 'place' | 'weather' | 'sound';
  text: string; question: string; replies: [Reply, Reply, Reply];
  otterOpinion: 'loves' | 'likes' | 'unsure' | 'not-for-me';      // the otter's own taste, independent of the reply
  keepsakeItemId?: ItemId; factId?: string; rarity: Rarity;
}
export interface StoryContext {
  seed: string; destinationId: string; length: VoyageLength;
  crew: { memberId: MemberId; aboard: 'paddling' | 'riding-along'; packed?: string }[];
  season: CoveSeason; tide: string; seen: string[];
}
export interface VoyageStory {
  beats: string[];                          // 2–5 short paragraphs, pronoun-filled
  discoveryId: string; sideFinds: ItemId[];
  blanks: { memberId: MemberId; prompt: string }[];   // one fill-in line per partner
  neighbourId?: string;
}
export function composeVoyageStory(ctx: StoryContext): VoyageStory;      // deterministic for a seed
export const SATCHEL_ITEMS: { id: string; name: string; blurb: string; steers: string }[];
export function useDiscoveries(): { id: string; by: MemberId[]; firstAt: ServerTime }[];
export function recordDiscovery(id: string): Promise<{ isNew: boolean }>;

// ---- facts, seasons, long arc ---------------------------------------------------
export interface FactCard { id: string; title: string; body: string; hedge: 'solid' | 'sometimes' | 'popular-but-overstated'; topic: string }
export const FACT_CARDS: FactCard[];
export function unlockFact(id: string): Promise<void>;
export function useFacts(): string[];
export interface SeasonDef { id: string; name: string; season: CoveSeason; blurb: string; steps: { at: number; itemId?: ItemId; shells?: number; pearls?: number }[]; lines: string[] }
export const SEASONS: SeasonDef[];
export function currentSeasonDef(at: Date, hemisphere: 'north' | 'south'): SeasonDef;
export interface HiddenCove { id: string; name: string; order: number; need: { coupleTides?: number; discoveries?: number; sketches?: number }; cousin: string; itemSet: ItemId[] }
export const HIDDEN_COVES: HiddenCove[];                                   // thirteen
export function useHiddenCoves(): { id: string; state: 'unknown' | 'found' | 'revived' }[];
```

v1 content targets: 8 destinations (rising to 17 later), 8 discoveries each, 3 story skeletons per length with
slot grammar, 16 neighbours with about 12 lines each, 12 satchel items, 60 hedged fact cards, 4 season tracks.
Every line of text is freshly written. Named neighbours are never eaten; snacks are unnamed. The lore note's
hermit crab is renamed **Lodger**, because "Pocket" is already our word for where gifts arrive.

Open question for PLATFORM.md: whether Shells are one purse per member or one for the Raft. The goods kit only
calls the platform's spend and grant functions, so it works either way; the Cove's preference is a purse each
plus the voluntary pooled builds in `pet-holt`.

### 4.5 `pet-calm-kit`

```ts
export interface BreathPhase { kind: 'in' | 'top-up' | 'hold' | 'out' | 'rest'; seconds: number }
export interface BreathPattern {
  id: 'even-tide' | 'long-ebb' | 'four-corners' | 'lullaby-count' | 'double-sip';
  name: string; blurb: string; phases: BreathPhase[];
  basis: 'well-studied' | 'promising' | 'traditional';   // shown honestly in the UI
  intents: ('settle' | 'focus' | 'sleep' | 'lift')[];
  maxCycles?: number;                                    // lullaby-count caps at 4
}
export const PATTERNS: BreathPattern[];
export function breathClock(p: BreathPattern, opts?: { gentler?: boolean }): (elapsedMs: number) =>
  { phase: BreathPhase; index: number; progress: number; cycle: number; lungs: number };   // lungs 0..1 for animation
export function BreathPacer(props: {
  pattern: BreathPattern; seconds: number; gentler?: boolean;
  startAt?: ServerTime;                 // shared start for duets
  otters?: MemberId[];                  // one or two otters riding the swell
  cues?: { sound: boolean; haptics: boolean; words: boolean };
  onDone(summary: { seconds: number; cycles: number; completed: boolean }): void;
}): JSX.Element;

export function useSession(opts: {
  plannedSec: number; countAfterSec?: number;       // counts as done after this much; default 30
  keepAwake?: boolean; onTick?(elapsedSec: number): void;
  onFinish(summary: { elapsedSec: number; completed: boolean }): void;
}): { state: 'idle' | 'running' | 'paused' | 'done'; elapsedSec: number; start(): void; pause(): void; resume(): void; stop(): void };

export interface SoundscapeDef { id: string; name: string; blurb: string; layers: { id: string; name: string; gain: number }[] }
export const SOUNDSCAPES: SoundscapeDef[];     // all synthesized: swell, drizzle on kelp, hush grotto, fogbell, reed wind, night glimmer
export function useSoundscape(): { playing?: string; play(id: string, opts?: { volume?: number; fadeSec?: number; stopAfterSec?: number }): void;
  setLayer(layerId: string, gain: number): void; stop(fadeSec?: number): void };
export function SoundscapeBar(props: { compact?: boolean }): JSX.Element;
export function StepCard(props: { title: string; body: string; seconds?: number; alt?: { label: string; body: string };
  onNext(): void; onSkip?(): void; otterPose?: OtterPose }): JSX.Element;
export function SafetyNote(props: { kind: 'breath' | 'stretch' | 'general' }): JSX.Element;   // "stop any time, breathe normally if dizzy"
export function calmCue(kind: 'in' | 'out' | 'hold' | 'done' | 'tick'): void;                // soft chime + haptic via the Game kit
```

Session timing is derived from timestamps, not intervals, so a backgrounded phone resumes correctly. Pure
units to test: `breathClock`, session elapsed maths.

---

## 5. How it all connects

### 5.1 The loop

```
 pet-goals ─┐
 pet-checkin ┤                       ┌─> Warmth ──> pet-voyages ──> story + find + postcard ──> pet-almanac
 pet-calm ───┤                       │                                   │
 pet-journal ┼─ logCare() ─ cove-kit ┼─> Shells / Pearls / Bond ──> pet-market ──> pet-wardrobe, pet-holt
 pet-rituals ┤   (one care log)      │
 pet-loom ───┤                       ├─> tide day ──> otter growth (otter-kit) ──> new places and poses
 pet-holdfasts┘                      ├─> Pearl half, Tide Pool, ripples ──> shown on pet-cove
                                     └─> whereabouts + sky ──> CovePeek on the app home
```

Rules of connection:

- **One entry point.** Every self-care action in any pet module calls `logCare` (or `completeCareItem`). No
  module grants Warmth, Shells or Pearls for care on its own. Modules show the returned `CareResult` with
  `CareToast`, so feedback looks identical everywhere and rewards are auto-granted with no claim taps.
- **Navigation only by deep link.** A check-in that lands on a choppy sea offers `/f/pet-calm?shelf=lee`; a
  goal with `launch` opens the exercise; an exercise returns to the caller with `?from=`. Features never import
  each other. `pet-cove` renders map tiles from `COVE_PLACES` and hides any place whose module is not installed.
- **Completion truth lives in the care log.** `pet-goals` and `pet-holdfasts` own screens, not completions, so
  the Float can tick a goal without loading either feature.
- **The otter's state is public within the Raft; the reasons are private.** `setWhereabouts` and the optional
  sky icon are all the partner ever sees about a moment of self-care.
- **Items flow through the goods kit.** Voyages, the Tide Pool, seasons, the loom and big builds all call
  `grantItem`; the market calls `purchase`; pockets and the market call `sendGift`.
- **Retroactive extras.** Keystones and season steps are computed from kit data, so they are correct even if
  `pet-almanac` ships weeks after the rest.

### 5.2 Platform services

| Service | How the Cove uses it |
|---|---|
| Synced documents | Many small docs. Private docs for `me`-level care entries, private care items, journal pages, mood entries and sealed replies. Compare-and-set for Warmth spend, the Pearl half, Raft Up, voyage launch and purchases. Atomic increment for day drops and Tide Pool level. |
| Realtime channels | Only three live moments: both holding paws in Raft Up, duet breathing and paw squeeze in `pet-rituals`, and a live "weaving beside you" hint in `pet-loom`. Everything else is async. |
| Presence | Every pet screen reports "in the Cove" and nothing finer. Never "journaling" or "breathing". |
| Rewards | All Shells, Pearls and Bond XP go through platform rewards with reason codes prefixed `pet.` and respect platform caps. `pet-cove-kit` also reads the day's reward events from other domains to grant play warmth; if the platform cannot expose that, play warmth is dropped. |
| Notifications and inbox | Budget: at most one system-originated Cove reminder per person per day, written by the user and phrased as an invitation. Voyage return is an in-app badge and an inbox item ("Back from the Tall Green with something for you"). Partner-originated moments (chirps, pocket gifts, invited nudges) are bundled. The system never notifies one partner about the other's inactivity. |
| Activity feed | World events post by default: voyage returned, stage change, item placed in the commons, Tide Pool tier, a hidden cove revived, Raft Up by both. Self-care completions post only when the item's share level is `full` and the category is opted in. |
| Stats | `pet.tides.together`, `pet.voyages.returned`, `pet.calm.minutes` (couple total), `pet.pearls.rafted`, `pet.discoveries`. Self-care stats are "we" totals only; there are no head-to-head records in this domain. |
| Local-day and streak helpers | Local-day helper everywhere. The resetting-streak helper is not used; the Cove uses cumulative counts. |
| Deep links | Each feature documents its query parameters in its spec (`tool`, `pattern`, `shelf`, `item`, `from`). |
| Core kits | UI kit everywhere. Live kit for the ready check and synced countdown in duets. Game kit for sound, haptics, particles and seeded random numbers. Match kit is not used. |

### 5.3 What other domains can use

- `pet-otter-kit`: `Otter`, `OtterAvatar`, `OtterPair`, `OtterReaction`, `OtterCreator`, `playOtterCall`,
  `useOtter`. Onboarding (meta) embeds `OtterCreator`; chat and games use `OtterAvatar`.
- `pet-cove-kit`: `CovePeek` (the "what the otters are doing right now" card for the home dashboard) and
  `PawHold`.
- Other domains feed the otters simply by granting rewards as usual; play warmth is derived from that.

### 5.4 Boundaries agreed with other domains (please check against their overviews)

| Topic | Owner | Note |
|---|---|---|
| Mood sharing as a sky icon | Cove (`pet-checkin`) | Together should link to it, not build a second mood share. |
| Night paw-hold ritual and live paw squeeze | Cove (`pet-cove-kit`, `pet-rituals`) | Any "synced touch" idea elsewhere should reuse `PawHold`. |
| Letters, open-when notes, thank-you jar, weekly couple check, daily question | Together | The Cove only attaches a line of at most 140 characters to a gift. |
| Mini-games with otter themes (rhythm, touch guessing, slide racing) | game domains | Listed in section 8 as offers, not built here. |
| Global onboarding, reward caps, push delivery, home dashboard | meta | The Cove ships its own one-minute first run inside `pet-cove`. |
| Memories timeline | Together | The Cove posts feed moments; it keeps its own voyage scrapbook in `pet-almanac`. |

---

## 6. Build order

**Wave 0: kits, in parallel, contracts first.** Each kit lands its `types.ts` and exported function stubs
before anything else, so features can compile against them while the insides are built.

1. `pet-otter-kit`, `pet-cove-kit` (the critical path), `pet-goods-kit`, `pet-world-kit`, `pet-calm-kit`.

**Wave 1: the loop.** Five features, no shared files.

2. `pet-cove`, `pet-goals`, `pet-checkin`, `pet-calm`, `pet-voyages`.

After wave 1 the full loop works: care, Warmth, voyage, story, Shells, Pearl halves, Raft Up, Tide Pool.

**Wave 2: the economy and the couple layer.**

3. `pet-market`, `pet-wardrobe`, `pet-holt`, `pet-holdfasts`, `pet-pockets`, `pet-rituals`, `pet-journal`.

**Wave 3: long-tail delight.**

4. `pet-loom`, `pet-almanac`.

Integration checks that span modules (run on two phones):

- A goal ticked from the Float appears as done in Forage, and the reverse.
- A private check-in on phone A changes nothing visible on phone B except, at most, a shared counter that no
  screen renders as a gap.
- Phone A launches a voyage while B is offline; B opens later, joins before return, and both get the story.
- Both hold paws at once: both phones show the raft-up scene and exactly one Pearl is granted.
- A gift bought on A lands in B's pocket; A never sees whether it was opened.

---

## 7. Naming and tone

Voice: warm, playful, cozy, a little witty; an otter who is clever rather than babyish. Short sentences.
Second person. Gender-neutral. No assumptions about bodies, homes, money, family or faith.

| Do | Do not |
|---|---|
| "Back from the Tall Green with something for you." | "Your otter misses you." |
| "The Cove kept your spot." | "You missed 4 days." |
| "Tides together: 112" | "Streak: 0" |
| "Resting. Blanket deployed." | "Paused due to inactivity." |
| "Half a Pearl is waiting on the raft." | "Waiting for your partner to check in." |
| "Stop any time. Breathe normally if you feel dizzy." | Any promise of treatment, cure or diagnosis. |

Banned words in copy: streak, missed, failed, lapsed, forgot, overdue, lonely, sad otter, come back, should,
must, pet (the otters are wild selves, not owned animals; the `pet-` prefix is an internal id only).

Naming rules:

- Places and features use natural-history words from the lore note (holt, raft, wrack, holdfast, couch) and our
  own coinages (Looking Pool, Tideline Market, Reed Notes, Kelp Loom, Still Water, Lantern Hour).
- Breath patterns carry our own names: Even Tide, Long Ebb, Four Corners, Lullaby Count, Double Sip.
- Fact cards hedge honestly: paw-holding is "sometimes, mostly mothers and pups"; a favourite rock is "some
  otters, for years".
- No religious or national holidays; seasons use in-world names and a hemisphere setting.
- Sharks, orcas, oil, cages, leashes and humans feeding otters do not appear.
- "In the Lee" (the rough-moment shelf) carries one static line pointing to local emergency services or a
  crisis line for anyone in danger. No numbers, no diagnosis, no screening quizzes.

Accessibility defaults for every module: reduced-motion variants of all otter animation; every otter scene has
a text description; haptic and sound cues are optional and independent; breath pacers have a words-only mode;
nothing depends on colour alone (sea states have shapes); touch targets at least 44 px; seated and low-impact
alternatives for every movement card.

---

## 8. Explicitly deferred

Not in any v1 spec; listed so nobody builds them by accident and so later waves have a backlog.

- **Foster pup arc** (opt-in seasonal care-and-release story).
- **Relay voyages** (multi-leg journeys where either partner may paddle a leg).
- **The Hidden Thirteen beyond the first three coves**, and destinations 9 to 17.
- **The Chorus** (a two-part sound signature the couple composes as their notification sound).
- **Surprise makeover** of a partner's nook, **co-made objects** needing a piece from each partner.
- **Wrack Line trading** beyond the single daily find in `pet-cove`.
- **Kelp cuttings** (procedural sea plants gifted between nooks).
- **Photo attachments** in the journal and day recap cards.
- **Otter-themed mini-games** offered to the game domains: a two-role shell-cracking rhythm game, a
  haptic touch-guessing game, slide racing with ghost runs.
- **Web push** wording and scheduling beyond the inbox (meta decides delivery).
- **Data export or backup** of the Cove (meta).
- **Never, by design:** self-assessment quizzes or scores, sleep tracking, step counting or sensors, location,
  leaderboards between partners on self-care, limited-time items that do not return, paid or grindable streak
  repair, any state in which an otter suffers.
