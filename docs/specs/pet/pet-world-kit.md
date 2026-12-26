# World and Lore Pack (`pet-world-kit`)

Kind: kit · Size: L · Priority 1 · Depends on: `pet-otter-kit`, `pet-goods-kit` · Lives in `src/kits/pet-world-kit/`

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md` (section 4.4 is the API sketch
this spec firms up), `docs/research/pet--otter-lore.md` (grounding and guardrails). Every name, line and place
in this pack is original to Otter Half. Real otter natural history is used only as grounding.

---

## 1. Summary and fantasy

The Cove is a real-feeling stretch of coast with a moon, a tide, four seasons, eight places worth paddling to
and sixteen neighbours with opinions. This kit is that world written down, plus the small engines that turn it
into stories: a clock that needs no network, a rulebook for which places are open, and a composer that builds
a short voyage story for one or two otters from freshly written parts.

It matters for two because the world is the couple's shared memory. Both phones see the same moon and the same
low-low tide, both otters can be in the same story, each partner gets one line of that story to finish in
their own words, and everything found lands in one shared log that only ever grows.

The kit has no screens. Features draw it: `pet-voyages` (stories and discoveries), `pet-cove` (clock, map and
visiting neighbours), `pet-holdfasts` (resident neighbours), `pet-almanac` (collections, fact cards, seasons
and hidden coves).

---

## 2. Modes and two-player model

The kit is mostly pure functions and bundled data. Its two-player behaviour is about agreement and merging.

| Part | How two phones behave |
|---|---|
| Moon, tide, season | Computed from an absolute instant (`now()` from the SDK), so both phones get the same answer at the same moment, in any time zones. Season months are read in UTC for the same reason. |
| Time of day | Deliberately local to each phone (`Date#getHours`). Two partners in different zones may see different skies over the same Float. Anything that both phones need to agree on (a story opening) takes time of day as an input stored by the caller, never recomputed. |
| Story composer | A pure function of its context. Same context in, byte-identical story out, on any phone. The intended use is still "compose once, store the result" (see 4.9), because a later app update may change the bundled text. |
| Discovery log, fact log, line usage | Shared synced documents written with `merge` and `inc` only. They work offline, queue, and converge with no conflicts: each partner's key is kept, both increments count. |
| Hidden coves | Shared documents moved forward with compare-and-set, so a state change and its gift happen exactly once even if both partners tap at the same instant. |
| Crew of a story | One or two otters. A second otter may be `paddling` (spent Warmth too) or `riding-along` (joined without paying). The story text changes with the crew shape. |
| Fill-in blanks | One per partner, always, whether or not their otter was aboard. The partner at home gets a "meanwhile at the Float" line. Blanks are invitations: a story is complete without them. |

Partner away, offline or not yet paired:

- Everything pure (clock, availability, composer, art) works with no network and no partner.
- A story for a crew of one is a full story. If a second otter exists but stayed home, the homecoming may
  mention that otter warmly as a character (`home`), never as an absence.
- If `usePartner()` is `null`, callers pass a crew of one and no `home`; the story then has one blank.
- Log writes made offline are applied locally at once and delivered later. Cove transitions need the server
  and simply wait (4.12).

The kit uses no private documents, no sealed documents and no realtime channels. Sealed replies to a
discovery's question belong to `pet-voyages`.

---

## 3. Public API

Everything below is exported from `src/kits/pet-world-kit/index.ts`. Types from other owners:
`MemberId`, `ServerTime`, `ModuleId` (platform), `OtterStage`, `Traits`, `OtterProfile` (`pet-otter-kit`),
`ItemId`, `Rarity` (`pet-goods-kit`).

### 3.1 Changes from the overview sketch

| Sketch | This spec | Why |
|---|---|---|
| `moonPhase` returns `{ fraction, name }` | adds `ageDays`, `illumination` | Needed to draw the moon and to test. |
| `tideState` returns `{ level, lowLowWindow, nextLowLow }` | adds `height`, `windowEndsAt` | Art needs a water height; UI needs "ends in". |
| `Destination.habitat: string` | a `Habitat` union | Travel lines are keyed by it. |
| `unlock.season?: CoveSeason` | `CoveSeason \| CoveSeason[]` | Glimmer Bight is closed in one season, open in three. |
| `Destination` | adds `inText`, `rumour`, `alt`, `order`, `sideFinds`, `factId` | Story fill, locked tiles, accessibility, loot. |
| `availableDestinations(ctx)` only | adds `destinationStatus`, `blockerText` | Features need to show why a place is closed and when it opens. |
| `Discovery.otterOpinion` fixed | kept as the usual reaction; adds `opinionOf(discoveryId, memberId)` | Each otter has its own taste (research idea), independent of replies. |
| `StoryContext.crew[]` without names | each crew member carries `name` and `pronouns`; adds `home`, `timeOfDay`, `usage`, `owned` | The composer is pure and cannot call hooks. |
| `VoyageStory` | adds `v`, `skeletonId`, `beatKinds`, `lineIds`, `isRevisit`, `keepsakeItemId`, `flags`; blanks gain `id` and `stem` | Rendering, logging, idempotent commit. |
| `FACT_CARDS`, discoveries as eager consts | live in a lazy text pack: `loadWorldPack()` / `useWorldPack()` | The text pack is over the 50 KB lazy-load line. |
| `useHiddenCoves()` | adds `ready`, `progress`; adds `syncHiddenCoves`, `reviveCove` | Somebody has to move coves forward, exactly once. |
| not in sketch | `commitStory`, `useStoryInputs`, `storyTide`, `useNeighboursMet`, `neighbourLine`, `otterPicksReply`, `seasonProgress`, `MoonGlyph`, `DiscoveryGlyph`, `useCoveClock` | Small helpers that stop four features re-implementing the same thing. |

### 3.2 Clock

```ts
export type MoonName = 'new' | 'waxing' | 'full' | 'waning';
export type TideLevel = 'low-low' | 'low' | 'mid' | 'high';
export type CoveSeason = 'stormlight' | 'welling' | 'longlight' | 'gathering';
export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';
export type Hemisphere = 'north' | 'south';

export function moonPhase(at: Date): { fraction: number; name: MoonName; ageDays: number; illumination: number };
export function tideState(at: Date): {
  level: TideLevel; height: number;            // height -1..1, +1 is the top of high tide
  lowLowWindow: boolean; windowEndsAt?: Date;  // windowEndsAt only while lowLowWindow is true
  nextLowLow: Date;                            // start of the next window that begins after `at`
};
export function coveSeason(at: Date, hemisphere: Hemisphere): CoveSeason;
export function timeOfDay(at: Date): TimeOfDay;              // device-local hour
export function timeOfDayForHour(hour: number): TimeOfDay;   // pure, for tests and callers with their own hour
export const SEASON_NAMES: Record<CoveSeason, { name: string; inText: string; blurb: string }>;
//   stormlight: 'Stormlight' / 'Stormlight';  welling: 'The Welling' / 'the Welling';
//   longlight: 'Longlight' / 'Longlight';     gathering: 'The Gathering' / 'the Gathering'
export function backdropTide(level: TideLevel): 'low' | 'mid' | 'high';   // for FloatBackdrop (low-low -> low)
export function storyTide(at: Date): TideLevel;   // 'low-low' for the whole window, else the momentary level (4.9)

export interface CoveClock { at: Date; moon: ReturnType<typeof moonPhase>; tide: ReturnType<typeof tideState>;
  season: CoveSeason; timeOfDay: TimeOfDay; label: string }   // label: "Waxing moon. Tide going out. The Welling."
export function coveClock(at: Date, hemisphere: Hemisphere): CoveClock;     // pure
export function useCoveClock(hemisphere: Hemisphere): CoveClock;            // re-evaluates every 5 min and on tab focus
export function MoonGlyph(props: { fraction: number; size?: number; label?: string }): JSX.Element;
```

### 3.3 Places

```ts
export type VoyageLength = 'paddle' | 'drift' | 'long';
export type Habitat = 'home-shallows' | 'kelp-forest' | 'estuary' | 'sand-flats' | 'reef' | 'pier' | 'sea-cave' | 'bay';

export interface Destination {
  id: string; order: number;
  name: string;                 // 'The Tall Green'
  inText: string;               // 'the Tall Green' (how it reads mid-sentence)
  habitat: Habitat; blurb: string;
  rumour: string;               // shown while the place is not yet known
  alt: string;                  // one-sentence scene description for screen readers
  palette: { sky: string; water: string; accent: string };
  unlock: { stage?: OtterStage; coupleTides?: number; season?: CoveSeason | CoveSeason[]; tide?: 'low-low' };
  lengths: VoyageLength[];
  discoveries: string[];        // exactly 8 discovery ids
  neighbours: string[];         // 3 or 4 neighbour ids, at least two of them with no `when`
  postcardItemId?: ItemId;      // undefined if the goods catalog has no postcard for it (see 6.10)
  sideFinds: ItemId[];          // small keepsakes the tide left here
  factId?: string;              // unlocked on the first voyage here
}
export const DESTINATIONS: Destination[];                 // 8 in v1, ordered
export function destination(id: string): Destination;     // throws on an unknown id

export interface PlaceContext {
  stages: OtterStage[];         // stages of the otters who will paddle (normally one: the launcher's)
  coupleTides: number;          // "Tides together" from pet-cove-kit
  at: Date; hemisphere: Hemisphere;
  seasonsOn?: boolean;          // default true; false ignores season rules
}
export type Blocker =
  | { kind: 'stage'; need: OtterStage }
  | { kind: 'coupleTides'; need: number; have: number }
  | { kind: 'season'; seasons: CoveSeason[]; opensAt: Date }
  | { kind: 'tide'; opensAt: Date };
export interface DestinationStatus {
  destination: Destination;
  known: boolean;               // stage and coupleTides rules met
  open: boolean;                // known, and season and tide windows are satisfied right now
  blockers: Blocker[];          // empty when open; stage and coupleTides blockers first
  opensAt?: Date;               // latest opensAt among time blockers, only when known
}
export function destinationStatus(d: Destination, ctx: PlaceContext): DestinationStatus;
export function availableDestinations(ctx: PlaceContext): Destination[];   // the open ones, by order
export function blockerText(b: Blocker, at: Date): string;                  // warm, ready-to-show copy (4.3)

export function DestinationArt(props: {
  id: string; width: number; height: number;
  timeOfDay?: TimeOfDay;                 // default 'day'
  tide?: 'low' | 'mid' | 'high';         // default 'mid'
  variant?: 'scene' | 'postcard' | 'thumb';   // postcard adds a deckled border and stamp corner; thumb drops fine detail
  animate?: boolean;                     // default true; always off under reduced motion
  dimmed?: boolean;                      // silhouette treatment for places not yet known
  children?: React.ReactNode;            // drawn above the water layer, e.g. <Otter/>
  label?: string;                        // accessible name; defaults to destination.alt
}): JSX.Element;
```

### 3.4 Neighbours

```ts
// The part of the otter kit's `Pronouns` this kit needs; an `OtterProfile['pronouns']` fits as it is.
export interface PronounSet {
  subject: string; object: string; possessive: string;
  plural?: boolean;                    // true = "they were"; when absent, a subject of "they" counts as plural
  nameOnly?: boolean;                  // use the name instead of any pronoun
}
export type NeighbourLineKey = 'greet' | 'encounter' | 'gift' | 'farewell' | 'float';
export interface Neighbour {
  id: string; name: string; species: string; role: string;
  voice: string;                       // one-line note for anyone writing more lines
  pronouns: { subject: string; object: string; possessive: string };
  plural?: boolean;                    // Limpet Row, the Travelers
  homes: string[];                     // destination ids
  when?: { season?: CoveSeason[]; tide?: 'low-low' };   // only shows up then
  lines: Record<NeighbourLineKey, string[]>;
  ordered?: boolean;                   // encounter lines play in written order (Old Sunny's serial story)
  factId?: string;                     // unlocked on first meeting
  cue: [number, number];               // two-note motif in Hz for neighbourCue
  alt: string;
}
export const NEIGHBOURS: Neighbour[];                      // 16
export function neighbour(id: string): Neighbour;
export function neighbourLine(id: string, key: NeighbourLineKey, seed: string, fill?: FillEnv): string; // deterministic pick, tokens filled
export function neighbourCue(id: string): void;            // plays the motif through sfx.tone; respects sound prefs
export function NeighbourArt(props: { id: string; size?: number; pose?: 'idle' | 'wave' | 'gift'; animate?: boolean; label?: string }): JSX.Element;
export function useNeighboursMet(): { id: string; times: number }[];   // from the usage log, most met first
```

### 3.5 Discoveries, facts and the text pack

```ts
export type Opinion = 'loves' | 'likes' | 'unsure' | 'not-for-me';
export type DiscoveryKind = 'creature' | 'object' | 'place' | 'weather' | 'sound';
export interface Reply { id: 'a' | 'b' | 'c'; text: string; traits: Partial<Traits> }
export interface Discovery {
  id: string; destinationId: string;
  title: string;                 // card title: 'Sea-Glass Bead'
  inText: string;                // 'the sea-glass bead'
  kind: DiscoveryKind; rarity: Rarity;
  text: string;                  // the discovery beat; tokens allowed (4.8)
  question: string;              // put to the humans; plain text
  replies: [Reply, Reply, Reply];
  otterOpinion: Opinion;         // the usual otter reaction
  when?: { season?: CoveSeason; tide?: 'low-low'; timeOfDay?: TimeOfDay };   // a weight boost, never a gate
  light?: 'sun' | 'dark';        // set when the text only works in the sun, or only after dark (4.6)
  keepsakeItemId?: ItemId; factId?: string;
}
export interface FactCard { id: string; title: string; body: string;
  hedge: 'solid' | 'sometimes' | 'popular-but-overstated'; topic: FactTopic }
export type FactTopic = 'fur' | 'paws' | 'food' | 'tools' | 'rest' | 'pups' | 'kelp' | 'pools' | 'cousins' | 'comeback';
export const HEDGE_LABELS: Record<FactCard['hedge'], string>;
//   solid: 'Well documented' · sometimes: 'True sometimes' · popular-but-overstated: 'Popular, a bit overstated'

export interface WorldPack { discoveries: Discovery[]; facts: FactCard[]; lines: LinePools }   // lazy chunk
export function loadWorldPack(): Promise<WorldPack>;          // idempotent; resolves from memory after the first call
export function useWorldPack(): WorldPack | undefined;        // undefined for a few ms on first use
export function discovery(id: string, pack: WorldPack): Discovery;
export function factCard(id: string, pack: WorldPack): FactCard;
export function factSourceHint(id: string, pack: WorldPack): string;   // "Turns up at the Tall Green" (for locked cards)

export function opinionOf(discoveryId: string, memberId: MemberId, pack: WorldPack): Opinion;   // deterministic per otter
export function opinionLine(discoveryId: string, otter: Pick<OtterProfile, 'memberId' | 'name' | 'pronouns'>, pack: WorldPack): string;
export function otterPicksReply(d: Discovery, traits: Traits, seed: string): Reply['id'];       // an otter answering in character
export function DiscoveryGlyph(props: { kind: DiscoveryKind; destinationId: string; size?: number; fresh?: boolean }): JSX.Element;

// ---- logs (shared synced documents) ----
export function useDiscoveries(): { id: string; by: MemberId[]; firstAt: ServerTime; times: number }[];
export function recordDiscovery(id: string, opts?: { by?: MemberId[] }): Promise<{ isNew: boolean }>;
export function useFacts(): string[];                                        // unlocked fact ids, couple-wide
export function unlockFact(id: string, via?: string): Promise<{ isNew: boolean }>;
```

### 3.6 Stories

```ts
export type SatchelItemId = string;
export interface SatchelItem {
  id: SatchelItemId; name: string;        // 'Kelp-Bulb Lantern'
  inText: string;                         // 'the kelp-bulb lantern'
  blurb: string; icon: string;            // one emoji
  steers: string;                         // one short human sentence: 'Lights up places worth finding.'
  steer: Steer;                           // the machine rule (4.7)
  fromCoupleTides: number;                // 0 = available from the first voyage
  tripLine: string; homeLine: string;     // story templates
}
export const SATCHEL_ITEMS: SatchelItem[];                                  // 12
export function availableSatchelItems(coupleTides: number): SatchelItem[];

export interface CrewMember {
  memberId: MemberId; aboard: 'paddling' | 'riding-along'; packed?: SatchelItemId;
  name: string; pronouns: PronounSet;
}
export function crewMember(otter: OtterProfile, aboard: CrewMember['aboard'], packed?: SatchelItemId): CrewMember;

export interface StoryContext {
  seed: string;                           // the voyage id
  destinationId: string; length: VoyageLength;
  crew: CrewMember[];                     // 1 or 2
  home?: Omit<CrewMember, 'aboard' | 'packed'>;   // the Raft's other otter, when it exists and stayed home
  season: CoveSeason; tide: TideLevel; timeOfDay: TimeOfDay;   // as stored at launch
  seen: string[];                         // discovery ids already in the log
  usage?: Record<string, number>;         // line id -> times used (from useStoryInputs)
  owned?: ItemId[];                       // goods already owned by either partner or the Raft
}
export type SlotKind = 'open' | 'travel' | 'neighbour' | 'aside' | 'discovery' | 'home';
export interface VoyageStory {
  v: 1; skeletonId: string;
  beats: string[];                        // 3 to 5 short paragraphs, fully filled (type allows 2)
  beatKinds: SlotKind[];                  // parallel to beats
  lineIds: string[];                      // every pool line used, for the usage log
  discoveryId: string; isRevisit: boolean;
  neighbourId?: string;
  keepsakeItemId?: ItemId;                // the discovery's keepsake, when new and not owned
  sideFinds: ItemId[];
  blanks: { memberId: MemberId; id: string; prompt: string; stem: string }[];   // stem holds exactly one '____'
  flags: { neighbourGift?: boolean };
}
export function composeVoyageStory(ctx: StoryContext, pack: WorldPack): VoyageStory;   // pure and deterministic
export function fillBlank(stem: string, answer: string): string;                       // trims, one line, max 60 chars (4.9)
export function useStoryInputs(): { ready: boolean; seen: string[]; usage: Record<string, number>; owned: ItemId[] };
export function commitStory(seed: string, story: VoyageStory, crew: MemberId[]): Promise<{ newDiscovery: boolean; newFacts: string[] }>;

export interface FillEnv { crew: CrewMember[]; home?: StoryContext['home']; destination?: Destination;
  neighbour?: Neighbour; item?: SatchelItem; packer?: CrewMember; find?: Discovery; me?: Omit<CrewMember, 'aboard' | 'packed'>; other?: Omit<CrewMember, 'aboard' | 'packed'> }
export function fillLine(template: string, env: FillEnv): string;    // throws StoryFillError on an unknown or unavailable token
```

### 3.7 Seasons and hidden coves

```ts
export interface SeasonDef {
  id: string; name: string; season: CoveSeason; blurb: string;
  steps: { at: number; itemId?: ItemId; shells?: number; pearls?: number }[];   // 6 steps
  lines: string[];                         // ambient lines for the Float in this season
}
export const SEASONS: SeasonDef[];                                           // 4
export function currentSeasonDef(at: Date, hemisphere: Hemisphere): SeasonDef;
export function seasonProgress(def: SeasonDef, points: number): { reached: number; next?: { at: number; toGo: number } };

export interface HiddenCove {
  id: string; name: string; order: number;                // 1..13
  chapter: 1 | 2;                                         // chapter 2 coves are defined but never found in v1
  need: { coupleTides?: number; discoveries?: number; sketches?: number };
  cousin: { name: string; species: string; blurb: string };
  foundLine: string; revivedLine: string;
  itemSet: ItemId[];
}
export const HIDDEN_COVES: HiddenCove[];                                     // thirteen
export interface CoveRow { id: string; state: 'unknown' | 'found' | 'revived'; foundAt?: ServerTime; revivedAt?: ServerTime;
  ready: boolean;                                         // found and every need is met
  progress: { key: 'coupleTides' | 'discoveries' | 'sketches'; have: number; need: number }[] }
export function useHiddenCoves(): CoveRow[];                                 // always 13 rows, by order
export function syncHiddenCoves(counts: { coupleTides?: number; sketches?: number }): Promise<{ found: string[] }>;
export function reviveCove(id: string, opts: { feature: ModuleId }): Promise<{ ok: boolean; items: ItemId[] }>;
export function evaluateCoves(rows: Pick<CoveRow, 'id' | 'state'>[], counts: { coupleTides: number; discoveries: number; sketches: number }):
  { toFind: string[]; ready: string[] };                                     // pure
```

### 3.8 Usage examples

Launch screen in `pet-voyages`:

```tsx
const [settings] = useCoveSettings();                       // pet-cove-kit
const clock = useCoveClock(settings.hemisphere);
const me = useMyOtter();  const tides = useTides();
const rows = DESTINATIONS.map((d) => destinationStatus(d, {
  stages: [me.stage], coupleTides: tides.together, at: clock.at,
  hemisphere: settings.hemisphere, seasonsOn: settings.seasonsOn }));
// open rows are tappable; known-but-closed rows show blockerText(row.blockers[0], clock.at);
// unknown rows show <DestinationArt dimmed/> and row.destination.rumour
```

Return of a voyage (the phone that wins the voyage's own "opened" compare-and-set does this once):

```ts
const pack = await loadWorldPack();
const inputs = useStoryInputs();                            // read in the component; wait for inputs.ready
const story = composeVoyageStory({
  seed: voyage.id, destinationId: voyage.destinationId, length: voyage.length,
  crew: voyage.crew.map((c) => crewMember(otters[c.memberId], c.aboard, c.packed)),
  home: voyage.crew.length === 1 && partnerOtter ? { memberId: partnerOtter.memberId, name: partnerOtter.name, pronouns: partnerOtter.pronouns } : undefined,
  season: voyage.season, tide: voyage.tide, timeOfDay: voyage.timeOfDay,
  seen: inputs.seen, usage: inputs.usage, owned: inputs.owned }, pack);
// store `story` in the voyage document, then:
const { newDiscovery, newFacts } = await commitStory(voyage.id, story, voyage.crew.map((c) => c.memberId));
```

The Float in `pet-cove`:

```tsx
<FloatBackdrop timeOfDay={clock.timeOfDay} tide={backdropTide(clock.tide.level)} kelp={k}>…</FloatBackdrop>
<MoonGlyph fraction={clock.moon.fraction} size={20} />
{clock.tide.lowLowWindow && <Chip>Low-low tide. The far pools are open.</Chip>}
<NeighbourArt id="bramble" pose="wave" /> {neighbourLine('bramble', 'float', day.today())}
```

---

## 4. Rules and mechanics

### 4.1 Moon

Constants (in `clock.ts`):

- `SYNODIC_MS = 29.530588853 * 86_400_000` (about 2,551,442,877 ms).
- `NEW_MOON_EPOCH = Date.UTC(2000, 0, 6, 18, 14, 0)` (a known new moon).
- `DAY_MS = 86_400_000`.

`fraction = (((at - NEW_MOON_EPOCH) / SYNODIC_MS) mod 1 + 1) mod 1`, so 0 is new and 0.5 is full.
`ageDays = fraction * 29.530588853`. `illumination = (1 - cos(2π · fraction)) / 2`.

Name: `new` when `ageDays <= 1` or `ageDays >= 28.530588853`; `full` when `|ageDays - 14.7652944| <= 1`;
`waxing` between new and full; `waning` otherwise.

This is the mean lunation, good to within about 0.7 days of the true phase. That is the intended accuracy: the
Cove's moon is "about right when you look up", not an almanac. Do not add orbital corrections.

### 4.2 Tide

A fictional, regular tide tied to the same epoch:

- `TIDE_MS = 44_714_164` (12 h 25 min 14 s, two highs per lunar day).
- `height = cos(2π · ((at - NEW_MOON_EPOCH) mod TIDE_MS) / TIDE_MS)`.
- Level: `high` when `height >= 0.5`; `low` when `height <= -0.5`; otherwise `mid`. Each is a third of the time.
- `HALF_MS = SYNODIC_MS / 2`. Syzygies (new and full moons) fall at `NEW_MOON_EPOCH + k · HALF_MS`.
- `lowLowWindow` is true when `at` is within `DAY_MS` of the nearest syzygy: a 48-hour window, about every
  14.77 days, about 13.5% of all time. By construction `lowLowWindow === (moon name is new or full)`.
- While in the window a `low` level reads `low-low`.
- `windowEndsAt = NEW_MOON_EPOCH + j · HALF_MS + DAY_MS` with `j = round((at - NEW_MOON_EPOCH) / HALF_MS)`.
- `nextLowLow = NEW_MOON_EPOCH + k · HALF_MS - DAY_MS` with `k = floor((at - NEW_MOON_EPOCH + DAY_MS) / HALF_MS) + 1`.
  It is always strictly after `at`; during a window it names the following window.

Unlock rules use `lowLowWindow` (the whole 48 hours), never the momentary level, so nobody has to catch a
two-hour slot.

### 4.3 Seasons, time of day and copy

Season by UTC month of `at`:

| Season | North | South | Mood |
|---|---|---|---|
| Stormlight | Dec, Jan, Feb | Jun, Jul, Aug | Wind, sideways rain, sheltered water, lantern light |
| The Welling | Mar, Apr, May | Sep, Oct, Nov | Cold green water full of food, kelp shooting up |
| Longlight | Jun, Jul, Aug | Dec, Jan, Feb | Long evenings, thick canopy, night water that sparkles |
| The Gathering | Sep, Oct, Nov | Mar, Apr, May | Lowest tides, wrack piled high, everything collecting |

Time of day by local hour: dawn 5 to 7, day 8 to 16, dusk 17 to 19, night 20 to 4.

`blockerText` returns exactly these shapes (durations use whole days, "tomorrow" for 1, "later today" under 24 h):

- stage: "Opens when your otter is a {StageName}."
- coupleTides: "Opens at {need} tides together. You are at {have}."
- season: "The water wakes again in {season inText}. About {n} days."
- tide: "The way in clears at the next low-low tide. About {n} days."

### 4.4 Destinations and unlocks

A destination is **known** when both hold:

- `unlock.stage` is absent, or the highest stage in `ctx.stages` is at or past it (order: fluff, paddler,
  pocketer, forager, raftmate, keystone). An empty `stages` counts as `['fluff']`.
- `unlock.coupleTides` is absent, or `ctx.coupleTides >= unlock.coupleTides` (non-finite or negative counts as 0).

A known destination is **open** when also:

- `unlock.season` is absent, or `ctx.seasonsOn === false`, or `coveSeason(at, hemisphere)` is in the list.
- `unlock.tide` is absent, or `tideState(at).lowLowWindow` is true.

Because tide days and stages only grow, `known` never flips back. `open` is checked at launch only; a voyage
already under way is never affected by a window closing. Season `opensAt` is the first instant (UTC month
start) of the next listed season, found by stepping at most 12 months forward.

The stage rule is about the otter who paddles. A younger otter can ride along anywhere: the paddler does the
diving and the rider floats, which is why travel lines give diving to `{a}` (4.8).

v1 table:

| # | id | Name | Habitat | Unlock | Lengths | Neighbours |
|---|---|---|---|---|---|---|
| 1 | `cove-edge` | Cove's Edge | home-shallows | none (starter; all text stays at the surface) | paddle, drift | pilfer, gust, limpet-row |
| 2 | `tall-green` | The Tall Green | kelp-forest | stage paddler | paddle, drift, long | bramble, marigold, old-sunny |
| 3 | `slowwater-slough` | Slowwater Slough | estuary | coupleTides 7 | paddle, drift, long | dabble, stilts, madam-tooth |
| 4 | `clam-shallows` | Clam Shallows | sand-flats | stage pocketer | paddle, drift | lodger, gust, travelers |
| 5 | `old-pilings` | The Old Pilings | pier | coupleTides 21 | drift, long | quill, pilfer, inkwell |
| 6 | `mussel-steps` | Mussel Steps | reef | stage forager | drift, long | beeline, limpet-row, old-sunny |
| 7 | `hush-grotto` | Hush Grotto | sea-cave | coupleTides 35, tide low-low | paddle, drift | inkwell, barnaby, fizz |
| 8 | `glimmer-bight` | Glimmer Bight | bay | coupleTides 50, season welling, longlight or gathering | drift, long | bramble, stilts, fizz, travelers |

For a couple who shows up most days this opens a new place roughly every week for seven weeks. Stage
thresholds come from the otter kit (paddler 5, pocketer 14, forager 30 tide days).

### 4.5 Discoveries

- Each destination has exactly 8: kinds are 2 creature, 2 object, 2 place, 1 weather, 1 sound; rarities are
  4 common, 2 uncommon, 1 rare, 1 treasure.
- Reply rules: three replies with ids `a`, `b`, `c`; each moves one or two traits by +1 or +2, total at most
  +3, never negative; the three replies of one discovery have three different primary traits (primary = the
  largest delta, first listed on a tie). Across all 64 discoveries each of the five traits is primary in 32
  to 45 replies.
- Applying a reply is the caller's job: `nudgeTraits(memberId, reply.traits, 'discovery:' + id)` from the
  otter kit, once per partner per discovery, and not at all on a revisit.
- `otterOpinion` is the usual reaction; the counts across the 64 are 16 loves, 28 likes, 12 unsure, 8
  not-for-me. A "not-for-me" is always mild and funny, never fear or disgust.
- `opinionOf(discoveryId, memberId)`: `h = hash(memberId + ':' + discoveryId) mod 100`, then by base opinion:

  | Base | loves | likes | unsure | not-for-me |
  |---|---|---|---|---|
  | loves | 0–59 | 60–89 | 90–99 | none |
  | likes | 0–19 | 20–69 | 70–89 | 90–99 |
  | unsure | none | 0–29 | 30–69 | 70–99 |
  | not-for-me | none | 0–14 | 15–44 | 45–99 |

  The partner's reply never changes it. Two otters often disagree, which is the point.
- `otterPicksReply`: the reply whose primary trait is the otter's highest trait; if none matches, or on a tie,
  a seeded pick among the candidates.
- Keepsakes are only things the tide already let go of: glass, buttons, driftwood, feathers, rope, empty
  shells. Nothing alive is collected. Living things are sightings.

### 4.6 Choosing the discovery

Inside `composeVoyageStory`:

1. `pool` = the destination's 8 discoveries. `unseen` = those not in `ctx.seen` (unknown ids in `seen` are ignored).
2. If `unseen` is not empty: candidates = `unseen`, `isRevisit = false`. Otherwise candidates = the members of
   `pool` with the lowest `usage['d:' + id]`, `isRevisit = true`.
   Among the candidates, those whose `light` fits the launch hour are preferred: `sun` fits dawn, day and dusk; `dark`
   fits dusk and night; no `light` fits always. The others are used only when none of those is left.
3. Weight of a candidate = base × length × steer × when:
   - base: common 8, uncommon 4, rare 2, treasure 1;
   - length: on `long`, rare and treasure ×2; on `paddle`, treasure ×0.5;
   - steer: ×3 when a packed item's rule names its kind; ×2 for rare and treasure with the lucky limpet; ×2
     when it carries a `factId` and the glass lens is packed (rules multiply);
   - when: ×3 when every field of `discovery.when` matches the context (`tide: 'low-low'` matches
     `ctx.tide === 'low-low'`).
4. Weighted pick with the fork `rng(seed).fork('discovery')`.

On a revisit the discovery beat is a line from the `rev` pool (6 lines, token `{find}`), not the original
text, and `keepsakeItemId` is unset. Callers show a lighter card with no question.

### 4.7 Satchel items

Each crew member may pack at most one; a story reads zero, one or two. The twelve (all v1):

| id | Name | From tides | Steer rule |
|---|---|---|---|
| `spare-pebble` | Spare Pebble | 0 | kind `object` ×3 |
| `bulb-lantern` | Kelp-Bulb Lantern | 0 | kind `place` ×3 |
| `reed-whistle` | Reed Whistle | 0 | kind `sound` ×3 |
| `shared-snack` | Snack for Sharing | 0 | forces a skeleton with a neighbour slot; adds the neighbour's `gift` line; sets `flags.neighbourGift` |
| `moss-pad` | Moss Sitting-Pad | 5 | kind `creature` ×3 |
| `weather-feather` | Weather Feather | 5 | kind `weather` ×3 |
| `net-pouch` | Net Pouch | 10 | one extra side find (cap 3) |
| `nap-kelp` | Strand of Nap Kelp | 10 | travel lines tagged `mood: 'still'` ×4 |
| `good-stick` | A Very Good Stick | 15 | travel lines tagged `mood: 'play'` ×4 |
| `glass-lens` | Bottle-Glass Lens | 20 | discoveries with a `factId` ×2 |
| `folded-note` | Note Folded Small | 25 | blanks come from the `about` pool (each partner writes about the other) |
| `lucky-limpet` | Lucky Limpet Shell (empty) | 30 | rare and treasure ×2 |

`Steer` is a tagged union: `{ kind: DiscoveryKind } | { neighbour: true } | { sideFind: 1 } | { mood: 'still' | 'play' } | { facts: true } | { blanks: 'about' } | { rarity: true }`.
The snack is described only as "a wrapped snack"; what is inside is never named. Satchel items are story
props, not goods: they cost nothing, are never used up and are not in the catalog.

### 4.8 Slot grammar

Templates are plain strings with `{tokens}`. `fillLine` replaces tokens in one pass (replaced text is never
re-scanned, so an otter named with braces is harmless).

Crew order: paddlers before riders, otherwise the order given. `a` is the first, `b` the second. If nobody is
marked `paddling`, the first member is treated as paddling.

| Token | Crew of one | Crew of two |
|---|---|---|
| `{crew}` | Maple | Maple and Finn |
| `{they}` `{them}` `{their}` | the otter's own pronouns | they / them / their |
| `{They}` `{Their}` | capitalised | capitalised |
| `{was}` (directly after `{they}`) | "were" if `pronouns.plural ?? (subject is "they")`, else "was"; always "was" when `nameOnly` | were |
| `{crewWas}` (directly after `{crew}`) | was | were |
| `{a}` `{a.they}` `{a.them}` `{a.their}` | lead otter | lead otter |
| `{b}` `{b.they}` `{b.them}` `{b.their}` | unavailable | second otter |
| `{home}` `{home.they}` `{home.their}` | the otter at home, if `ctx.home` | unavailable |
| `{dest}` `{Dest}` | destination `inText`, capitalised form | same |
| `{nb}` | neighbour name | same |
| `{item}` `{packer}` | satchel item `inText`; name of the otter who packed it | same |
| `{find}` | discovery `inText` | same |
| `{me}` `{me.their}` `{other}` | in blank stems: the otter whose blank it is; the other otter | same |

**Name only.** When an otter's pronouns have `nameOnly`, every pronoun token for that otter becomes the name:
`{they}` and `{them}` give "Maple", `{their}` gives "Maple's". A crew of two still uses they / them / their.

Writing rules for every template:

- Simple past tense, action verbs. Use `{was}` or `{crewWas}` when "was/were" is unavoidable; never write
  "is/are/has/have" after a pronoun token.
- No "herself / themselves / hers / theirs": the profile has no such forms.
- A line that needs a token declares it: `needs: 'home' | 'duo' | 'rider' | 'two-paddlers' | 'solo'`. A line
  using `{b}` is `duo`, `rider` or `two-paddlers`. A line using `{home}` is `needs: 'home'`.
- Lines tagged `dive: true` give the diving to `{a}`; a rider only ever floats, holds kelp, points, keeps
  watch. Cove's Edge has no `dive` lines.
- Raw template at most 240 characters; a filled beat at most 360; a whole story at most 1,100.

Line shape:

```ts
interface Line { id: string;            // '<pool>:<key>', key is [a-z0-9-], unique
  t: string; needs?: 'home' | 'duo' | 'rider' | 'two-paddlers' | 'solo';
  when?: { timeOfDay?: TimeOfDay; tide?: TideLevel; season?: CoveSeason };
  dest?: string; mood?: 'still' | 'play'; dive?: boolean;
  light?: 'sun' | 'dark' }          // set when the text only works in the sun, or only after dark
interface LinePools { open: Line[]; travel: Line[]; aside: Line[]; home: Line[]; rev: Line[];
  blank: (Line & { pool: 'trip' | 'home' | 'about'; prompt: string })[];
  opinion: Record<Opinion, string[]>; fallback: Record<SlotKind, string>;
  turn: Record<'sun' | 'dark', string[]> }   // three each: how it came to be day, or dark, just before a find
```

A line is **eligible** when its `needs` fits the crew shape, every field of its `when` equals the context,
its `dest` (if any) is this destination, its `light` (if any) fits the story's hour (4.9 step 6), and it is not already
in this story.

**No repeats until a pool is exhausted.** `pickLine(eligible, usage, r)`: keep only the eligible lines with the
lowest `usage[id] ?? 0`; weight each by `1 + 2 × (number of when fields)` times any steer multiplier; weighted
pick with `r`. Because every committed story adds one to each line it used, a line cannot return until every
other eligible line in its pool has been used as often.

### 4.9 The composer

`composeVoyageStory(ctx, pack)` steps, each with its own fork of `rng(ctx.seed)` so adding content to one pool
never shifts another:

1. Validate: known destination, length allowed there (otherwise use the destination's first length), crew of
   1 or 2 (extra members ignored). Normalise crew order.
2. Collect steer rules from packed items (unknown item ids are ignored).
3. **Skeleton** (fork `skeleton`): the three for the length, minus neighbour skeletons if no neighbour of the
   destination is eligible now, restricted to neighbour skeletons if the snack is packed and any exist; then
   `pickLine` on ids `sk:<id>`.

   | id | Slots in order |
   |---|---|
   | `paddle-1` | open, discovery, home |
   | `paddle-2` | travel, discovery, home |
   | `paddle-3` | neighbour, discovery, home |
   | `drift-1` | open, travel, discovery, home |
   | `drift-2` | open, neighbour, discovery, home |
   | `drift-3` | travel, discovery, aside, home |
   | `long-1` | open, travel, neighbour, discovery, home |
   | `long-2` | open, travel, discovery, aside, home |
   | `long-3` | open, neighbour, travel, discovery, home |

4. **Discovery** (fork `discovery`): 4.6.
5. **Neighbour** (fork `neighbour`, only if the skeleton has the slot): eligible = the destination's
   neighbours whose `when` matches (the season list contains `ctx.season`; `tide: 'low-low'` needs
   `ctx.tide === 'low-low'`); keep those with the lowest `usage['nb:' + id]`; seeded pick. Then `pickLine` over
   that neighbour's `encounter` lines (ids `nbline:<neighbourId>-<n>`); for a neighbour marked `ordered`, take
   the least-used line with the lowest index instead of a random one. If the snack is packed, append the
   neighbour's `gift` line to the same beat and set `flags.neighbourGift`.

   For neighbours, discoveries and openings, "low-low" means the voyage launched inside the window. Callers
   get the value to store from `storyTide(launchDate)`: it returns `'low-low'` whenever `lowLowWindow` is
   true, whatever the momentary level, and the momentary level otherwise.
6. **Slots** (fork per slot index):
   - `open`: `pickLine` over `pack.lines.open`.
   - `travel`: `pickLine` over travel lines with `dest` equal to this destination or absent; `mood` steer applies.
   - `aside`: if any item is packed, the `tripLine` of the packed item with the lowest `usage['item:' + id]`
     (seeded on a tie), with `{packer}` set; otherwise `pickLine` over `pack.lines.aside`.
   - `discovery`: the discovery's `text`, or a `rev` line on a revisit. When the find's `light` does not fit the
     story's hour, the beat (on revisits too) starts with one `turn` sentence, picked from the slot's own fork. It is
     not in `lineIds`.
   - `home`: `pickLine` over home lines whose `needs` fits (`solo` with or without `home`, `two-paddlers`,
     or `rider`). If any item is packed, append one `homeLine`: the item not used in the aside if there are
     two, otherwise the only one. Every story with a packed item therefore mentions it on the way home.
   **The story's hour** starts at the launch hour and moves on: a line with `light: 'dark'` or a dark find makes it
   night; a sun find in a night story makes it day. A story launched at dusk whose find needs the sun counts as day, so
   that nothing before the find goes dark.
7. **Fill** each beat. If `fillLine` throws for a candidate, drop it and pick again; if a pool has nothing
   left, use `pack.lines.fallback[slot]` (token-free). The composer never throws for content reasons and never
   returns a string containing `{` from a template.
8. **Blanks** (fork `blanks`): one per crew member from pool `trip`, one for `ctx.home` from pool `home`. With
   the folded note packed, all come from pool `about` (needs two otters; with one otter it falls back to
   `trip`). Two blanks in one story never share a line. `prompt` is the instruction ("Finish the line for
   Maple"), `stem` is the filled sentence with one `____`.
9. **Side finds** (fork `finds`): count is 1 with probability 0.5 on a paddle, 1 on a drift, 2 on a long
   voyage, plus 1 with the net pouch, capped at 3. Take that many from the destination's `sideFinds`, shuffled,
   skipping anything in `ctx.owned` and the discovery's keepsake. Fewer available means fewer returned.
10. `keepsakeItemId` = the discovery's keepsake when not a revisit and not in `ctx.owned`.
11. `lineIds` = skeleton id, every pool line id used, `d:<discoveryId>`, `nb:<neighbourId>`, `item:<id>` for
    each item mentioned, and each blank id.

`fillBlank(stem, answer)` puts an answer into a stem: one line, trimmed, at most 60 code points, cut between whole
characters as people see them (joined emoji, accents). A trailing comma or semicolon is dropped. If the answer ends with
its own `!`, `?` or ellipsis, the stem gives up its full stop. In a quoted stem the answer loses its own outer quotes and
single full stop. An empty answer leaves the blank open.

Seeded randomness comes from a local `seeded.ts` (a string hash and a small 32-bit generator with `next`,
`int`, `pick`, `shuffle`, `fork`), not from the game kit, so the kit's pure files run in plain node tests and
its output cannot shift if the platform's generator changes.

Intended use by `pet-voyages` (binding for that feature's use of this kit): compose at **return**, not launch,
so a partner who joined mid-voyage is in the story; compose on the phone that wins the voyage document's own
compare-and-set; store the whole `VoyageStory` in the voyage document (under 2 KB); the other phone renders
the stored story and never recomposes. Then call `commitStory` once.

### 4.10 Logs

`commitStory(seed, story, crew)`:

1. `recordDiscovery(story.discoveryId, { by: crew })`.
2. For each id in `story.lineIds`: `db.inc('pet-world-kit.usage', <pool>, <key>, 1)` where `<pool>:<key>` is the id.
   All increments go in one `db.batch` (no `ifRev`, so it is offline-safe).
3. Unlock facts: the discovery's `factId` (not on a revisit), the neighbour's `factId`, the destination's
   `factId`. Returns the ones that were new.

`recordDiscovery`: `isNew` is true when the document was not in the local cache before the call (after
`db.load`). Writes `merge({ by: { [memberId]: true } })` for each member in `by` (default: me) and `inc('n', 1)`.
`unlockFact` is the same shape without the counter. Both are idempotent in effect: repeating them changes
nothing a user can see except `times`.

If both phones commit the same story (a caller bug, or two offline phones), the result is a doubled usage
count and `times`, nothing else. One-time rewards are protected by the callers' own idempotency keys.

`useStoryInputs()`: `seen` = ids in the discovery log; `usage` = every field of every usage document flattened
to `'<pool>:<key>'`; `owned` = item ids from `useInventory({ owner: 'any' })`; `ready` once the three
collections have loaded from the local cache.

### 4.11 Seasons

Four tracks, one per season, each with six steps at 2, 5, 9, 14, 20 and 27 points. Steps 1, 3 and 5 give
Shells (10, 15, 20). Steps 2 and 4 give an item. Step 6 gives the showpiece item and 1 Pearl. A step whose
`itemId` is missing from the catalog gives 15 Shells instead (callers check `CATALOG[itemId]`).

The kit defines tracks and `seasonProgress` only. Points, claims and catch-up are owned by `pet-almanac`.
The intended points rule, stated here so content is tuned to it: one point for each tide day in that season on
which either partner showed up, and half a point more if both did. Tracks never expire.

`seasonProgress(def, points)`: `reached` = number of steps with `at <= floor(points)`; `next` = the first
unreached step and `toGo = at - floor(points)`.

### 4.12 Hidden coves

State per cove: `unknown` → `found` → `revived`. Documents exist only for found and revived coves.

- `syncHiddenCoves(counts)` (called by `pet-cove` on open with `coupleTides`, and by `pet-almanac` with
  `sketches`): first merges the counts into `pet-world-kit.coves/_counts`, keeping the larger of stored and
  given for each key. Then, using stored counts plus the kit's own discovery count:
  cove 1 becomes `found` when `coupleTides >= 10`; cove k+1 becomes `found` once cove k is `revived`. Chapter 2
  coves are never found in v1. A find is `db.set(coves, id, { state: 'found', foundAt: now() }, { ifRev: 0 })`.
  `ConflictError` means the other phone got there first and is treated as success. `OfflineError` is swallowed;
  the next sync tries again. Finds are quiet: no reward, no feed post.
- A found cove is `ready` when every key of its `need` is met.
- `reviveCove(id, { feature })` is called from a button ("Send word to the cove"), by either partner:
  compare-and-set `found` → `{ state: 'revived', revivedAt: now() }` with the document's current `rev`.
  The winner then **delivers**: grants each item of `itemSet` with `grantItem(itemId, { to: 'raft', via: 'keystone',
  key: 'pet-world-kit:cove:' + id + ':' + itemId, quiet: true })`, calls `rewards.grant({ feature, reason: 'Word back from ' + cove.name, pearls: 1, xp: 30, key: 'pet-world-kit:cove:' + id })`
  and `activity.post({ feature, text: 'heard back from ' + cove.name, together: true, key: 'pet-world-kit:cove:' + id })`.
  The `reason` is a sentence because the ledger shows it to people.
  On `ConflictError` return `{ ok: true, items: [] }` (it is already revived). On `OfflineError` return
  `{ ok: false, items: [] }`; the caller says "The cove will hear you once you are back in signal."
- **Delivery survives a closed app.** Every part of a delivery is keyed, so repeating it gives nothing twice. When all
  of it has been handed over, merge `{ sent: true }`. `syncHiddenCoves` delivers again for any cove that is `revived`,
  not `sent`, and was revived more than 60 seconds ago (long enough not to race the phone that is still delivering).
- Only one cove can be revived per tap, and the next is found on the following sync, so revivals are separate
  moments even for a couple far past the thresholds.

v1 needs: Thimble Cove `{ coupleTides: 20 }`; Lantern Notch `{ discoveries: 16 }`; Kettle Bay
`{ coupleTides: 45, discoveries: 32 }`. None of the first three needs sketches, so they work before
`pet-almanac` ships.

---

## 5. Data model

All documents are shared (never private, never sealed). Ids use only `[A-Za-z0-9._-]`.

```ts
// pet-world-kit.discoveries/{discoveryId}       merge + inc, offline-safe
interface DiscoveryDoc { by: Record<MemberId, true>; n: number }
//   firstAt is the platform's doc.createdAt

// pet-world-kit.facts/{factId}                  merge, offline-safe
interface FactDoc { by: Record<MemberId, true>; via?: string }      // via: 'd:tg-tall-hall', 'nb:bramble', 'dest:tall-green'

// pet-world-kit.usage/{pool}                    inc only, offline-safe
//   pool is one of: sk, open, travel, aside, home, rev, nbline, nb, d, item, blank
type UsageDoc = Record<string, number>;          // key (the part of the line id after ':') -> times used

// pet-world-kit.coves/{coveId}                  compare-and-set
interface CoveDoc { state: 'found' | 'revived'; foundAt: ServerTime; revivedAt?: ServerTime; sent?: boolean }
// pet-world-kit.coves/_counts                   merge (larger value wins, computed locally)
interface CoveCounts { coupleTides?: number; sketches?: number }
```

Sizes: at most 64 discovery docs, 60 fact docs, 11 usage docs (each under 3 KB), 14 cove docs in v1.
The collections never grow past the content.

| Write | Kind | Offline |
|---|---|---|
| discovery, fact, usage | plain `merge` / `inc` / unconditional `batch` | applied locally at once, delivered later |
| cove found (`ifRev: 0`), cove revived (`ifRev: rev`) | compare-and-set | waits for the server |
| `_counts`, `sent` | plain `merge` | fine |

Read contract (declared here so it is allowed by PLATFORM section 5): any `pet-*` module may read these
collections through the kit's hooks. Only the kit writes them.

Bundled data (no documents): destinations, neighbours, satchel items, seasons, hidden coves (eager, about
30 KB); discoveries, story lines, fact cards (the lazy text pack, about 85 KB raw).

No realtime channel traffic.

---

## 6. Content needed

Tone for all of it: an otter who is clever rather than babyish. Short sentences, concrete nouns, one small
joke at most per beat, a little dry. Second person only in questions. Gender-neutral about the humans. Never
any of: streak, missed, failed, lapsed, forgot, overdue, lonely, sad otter, come back, should, must, pet;
never sharks, orcas, oil, cages, leashes, hunters or humans feeding otters. Named neighbours are never eaten;
snacks are unnamed. The otters are wild selves, not owned animals.

Quantities (v1 target; floors in 11.4):

| Content | Count | Where |
|---|---|---|
| Destinations | 8, fully specified | `destinations.ts` |
| Neighbours | 16, with 12 lines each (2 greet, 5 encounter, 1 gift, 2 farewell, 2 float) | `neighbours.ts` |
| Discoveries | 64 (8 per destination) | pack |
| Openings | 36: 4 per time of day (16), 2 per tide level (8), 3 per season (12) | pack |
| Travel lines | 56: 6 per destination (at least one `still`, one `play`, one `rider`; at least two `dive` except at Cove's Edge) plus 8 with no `dest` | pack |
| Asides | 12: 6 `solo`, 6 `duo` | pack |
| Homecomings | 18: 6 solo (3 of them `needs: 'home'`), 6 two-paddlers, 6 rider | pack |
| Revisit lines | 6 | pack |
| Satchel items | 12, each with a trip line and a home line | `satchel.ts` |
| Blank stems | 30: 16 trip, 8 home, 6 about | pack |
| Opinion lines | 24: 6 per opinion | pack |
| Fact cards | 60 | pack |
| Season tracks | 4, each with 6 steps and 4 ambient lines | `seasons.ts` |
| Hidden coves | 13 defined; the first 3 complete | `coves.ts` |

### 6.1 Destinations

| id | Blurb | Rumour (before it is known) | Palette sky / water / accent |
|---|---|---|---|
| `cove-edge` | Where the home kelp thins out and the water starts to feel like somewhere else. | (none; starter) | `#F6DDB8` / `#5FA7A3` / `#E8825A` |
| `tall-green` | Kelp from the floor to the ceiling, with the sun let in through the gaps. | Bramble mentions a place where the kelp goes up further than you can see. | `#CFE6C3` / `#2F7A63` / `#F2C14E` |
| `slowwater-slough` | A long quiet arm of water where the eelgrass all leans one way. | Something upstream smells of mud and patience. | `#DDE3DC` / `#7FA79A` / `#B7C96B` |
| `clam-shallows` | Sand flats a whisker deep. You find things here with your paws. | Gust says there is a beach that goes on after the water stops trying. | `#F3E6C8` / `#8CC7C1` / `#E9B78A` |
| `old-pilings` | A pier nobody uses, standing in the water like a row of very old teeth. | Pilfer keeps turning up with buttons. Buttons come from somewhere. | `#E7CFC0` / `#4E8588` / `#B5673E` |
| `mussel-steps` | A reef that goes down like a staircase, with the swell coming up to meet it. | Past the point, the sea makes a sound like applause. | `#C9DCE8` / `#3E7F9C` / `#34466B` |
| `hush-grotto` | A sea cave whose door only opens at the lowest tides. Every sound in it is polite. | There is a gap in the cliff that is only a gap twice a moon. | `#2B3550` / `#1F5560` / `#9FE3D0` |
| `glimmer-bight` | A sheltered bay where the night water lights up when you stir it. | On dark nights something offshore is glowing, and it is not the moon. | `#1E2A4A` / `#16395A` / `#7FF0E0` |

Each also needs `alt` (for example, Tall Green: "Tall kelp stalks rising through green water with shafts of
gold light and small orange fish.").

`DestinationArt` layers, back to front, in a 360 × 240 viewBox scaled to `width` × `height`
(`preserveAspectRatio="xMidYMid slice"`):

1. Sky: vertical gradient from `palette.sky`.
2. Far: one habitat silhouette path (headland, far shore, cliff with a cave mouth, pier deck).
3. Water: three wave bands from `palette.water`, top edge at y = 150 (low), 132 (mid) or 114 (high).
4. Feature: the habitat motif, built from seeded primitives so it is identical on every render: kelp stalks
   with bulbs (kelp-forest, home-shallows), eelgrass blades (estuary), sand ripples and clam squirts
   (sand-flats), stepped rock with spray (reef), barnacled posts (pier), arch and drip rings (sea-cave),
   sparkle dots in `palette.accent` (bay).
5. Front: `children`, then a soft vignette.

Time of day is one overlay rectangle: dawn `rgba(255,190,150,.18)`, day none, dusk `rgba(240,130,90,.22)`,
night `rgba(20,30,70,.45)` plus eight fixed stars. Hush Grotto and Glimmer Bight are dark palettes already and
skip the night overlay. Motion: wave bands drift 6 px over 7 s, kelp sways 2 degrees over 5 s, glimmer dots
fade over at least 1.6 s each. All of it stops under reduced motion.

### 6.2 Neighbours

| id | Name | Species | Role | Voice note | Homes | When |
|---|---|---|---|---|---|---|
| `bramble` | Bramble (he) | harbour seal | Nap adviser | Slow, yawny, kind. Trails off. Every plan ends in a rest. | tall-green, glimmer-bight | |
| `marigold` | Marigold (she) | garibaldi | House-proud gardener | Brisk, fond, always mid-tidy. Notices what you have rearranged. | tall-green | |
| `quill` | Quill (they) | decorator crab | Wears whatever turns up | Dramatic about outfits, generous with compliments. | old-pilings | |
| `lodger` | Lodger (he) | hermit crab | Always house-hunting | Estate-agent patter about shells. Measures everything. | clam-shallows | |
| `old-sunny` | Old Sunny (they) | sunflower sea star | Slow storyteller | Many arms, one long story, told a sentence a week. | tall-green, mussel-steps | |
| `inkwell` | Inkwell (she) | small red octopus | Sets riddles | Delighted by not answering. Never unkind about wrong guesses. | old-pilings, hush-grotto | |
| `dabble` | Dabble (she) | sea hare | Polishes the eelgrass | Cheerful, tidy, hums. Regards algae as a personal challenge. | slowwater-slough | |
| `beeline` | Beeline (he) | tidepool sculpin | Always finds his pool | Tiny, unbothered, gives directions by feel. | mussel-steps | |
| `gust` | Gust (she) | brown pelican | Carries the post | Big landings, bigger confidence, deliveries "tomorrow". | cove-edge, clam-shallows | |
| `pilfer` | Pilfer (they) | gull | Self-appointed snack inspector | Fast talker, outrageous, never mean, easily outwitted. | cove-edge, old-pilings | |
| `stilts` | Stilts (she) | great egret | Stands very still | Few words, long pauses, accidentally profound. | slowwater-slough, glimmer-bight | |
| `madam-tooth` | Madam Tooth (she) | beaver | Upriver landlady | Practical, proud of her joinery, down for the day on business. | slowwater-slough | |
| `travelers` | The Travelers (plural) | gray whale and calf | Passing through | The parent speaks in long slow sentences; the calf interrupts. | clam-shallows, glimmer-bight | stormlight, welling |
| `limpet-row` | Limpet Row (plural) | a row of limpets | Commentators | A chorus that bickers in turns and never leaves its rock. | cove-edge, mussel-steps | |
| `fizz` | Fizz (they) | nudibranch | Appears at the lowest tides | Flamboyant, fashionably late, brief. | hush-grotto, glimmer-bight | low-low |
| `barnaby` | Barnaby (he) | abalone | Reclusive | Shy, speaks from under his shell, shows the shiny inside only to friends. | hush-grotto | |

Content rule: every destination keeps at least two neighbours with no `when`, so a neighbour skeleton is
always possible and the same face does not turn up every time.

Example lines (the builder writes all 192):

- Bramble, encounter: "Bramble surfaced beside {crew}, blinked twice and said, \"I was going to do something
  today. Then I had a better idea.\" He was asleep again before anyone could ask what."
- Bramble, float: "Bramble has hauled out near the Float. He recommends the left side of the kelp. Softer."
- Bramble, farewell: "Go gently. Or stay. Both are good."
- Pilfer, encounter: "Pilfer landed on the nearest rock and announced a routine snack inspection. {crew} had
  nothing to declare. Pilfer inspected anyway, found one crumb and declared the voyage a success."
- Inkwell, encounter: "Inkwell slid one arm out of a crevice holding a pebble, then another arm holding the
  same pebble. \"Which is the real one?\" she asked. {crew} guessed. Inkwell would not say, and seemed
  delighted about it."
- Limpet Row, encounter: "Limpet Row had opinions. \"Tide's late.\" \"Tide's never late.\" \"It was late in my
  day.\" \"You have been on that rock your whole day.\" {crew} paddled on before a vote was called."
- Gust, encounter: "Gust came in low and landed with the kind of splash that gets talked about. \"Delivery,\"
  she said, and checked her pouch. \"No. That is my lunch. Delivery tomorrow.\""
- Lodger, encounter: "Lodger was measuring a shell with both claws. \"Draughty,\" he said. He measured {crew}
  next, just in case, and looked a little let down."
- Beeline, greet: "Left at the green rock, right at the anemone, straight on till it feels right."
- Fizz, greet: "You are early, or I am fashionable. One of those."
- Old Sunny, encounter: "\"I started this story at the last full moon,\" said Old Sunny, moving one arm of
  many. \"I am nearly at the part with the urchin.\" {crew} stayed for a whole sentence."
- Quill, gift: "Quill accepted the wrapped snack, and then wore the wrapping."

`NeighbourArt`: a 100 × 100 viewBox per neighbour, built from a `body` group, one `limb` group with a pivot,
and a `giftAnchor` point. `idle` bobs 2 px; `wave` rotates the limb 15 degrees twice; `gift` draws a small
kelp-tied bundle at the anchor with one sparkle. Limpet Row is five shells and tips one; the Travelers are a
long back and a short back and lift a fluke.

### 6.3 Discoveries

Ids are `<prefix>-<slug>` with prefixes `ce`, `tg`, `ss`, `cs`, `op`, `ms`, `hg`, `gb`. Text is 1 to 3
sentences and at most 240 characters; the question at most 110; replies at most 60 each. The question is the
otter turning to the two of you; replies are things a person would say.

Eight complete examples, one per destination:

1. `ce-glass-bead` · object · common · usual opinion loves · keepsake: sea-glass bead · fact `fact-favourite-stone`
   - Text: "At the wrack line, half under a ribbon of kelp, {crew} found a bead of sea glass, frosted green
     and worn smooth all over. {They} held it up to the light and the whole cove went the colour of pea soup."
   - Question: "The sea spent years sanding this. What would you do with it?"
   - a "Keep it where I'd see it every day." (tenderness +2) · b "Look at everything through it, at once."
     (wonder +2) · c "Balance it on my nose. For science." (mischief +2)
2. `tg-tall-hall` · place · uncommon · loves · fact `fact-kelp-growth`
   - Text: "Deep in the Tall Green the kelp opened into a clearing. Sunlight came down in long gold poles, and
     each one had a fish idling in it as if it had booked the spot. {crew} floated in the middle and said nothing."
   - Question: "A place like that. What do you do first?"
   - a "Nothing. Find a sunbeam and float." (stillness +2) · b "Count the sunbeams. They move, so count again."
     (wonder +1, pluck +1) · c "Go and find the very top and the very bottom." (pluck +2)
3. `ss-pretend-eelgrass` · creature · common · likes
   - Text: "One blade of eelgrass was swimming. {crew} looked closer and it looked back: a pipefish, thin as a
     reed and quite sure nobody could see it. {They} agreed, politely, not to have noticed."
   - Question: "Somebody is hiding very badly and very proudly. Do you let on?"
   - a "Never. Their secret is safe." (tenderness +2) · b "I'd hide next to them and see who cracks first."
     (mischief +2) · c "I'd watch how it's done. There's a trick in it." (wonder +2)
4. `cs-clicking-sand` · sound · common · unsure · fact `fact-touch`
   - Text: "{crew} lay still on the flats and listened. Under the sand something was clicking: tiny, busy and
     everywhere, like a hundred small doors being closed politely. {They} never did find out who."
   - Question: "A sound with no explanation. How does that sit with you?"
   - a "I like a mystery. Leave it be." (stillness +2) · b "I need to know. I'm digging." (pluck +2) ·
     c "I'd click back and see what happens." (mischief +1, wonder +1)
5. `op-anchor-button` · object · rare · likes
   - Text: "Wedged in a crack in the oldest piling: one brass button, gone green at the edges, with a tiny
     anchor stamped on it. {crew} turned it over about forty times. It did not get less interesting."
   - Question: "Where has this button been?"
   - a "On a coat, in a storm, on someone brave." (pluck +2) · b "In a drawer for years, waiting for today."
     (tenderness +1, stillness +1) · c "It jumped. It wanted to see the sea." (mischief +1, wonder +1)
6. `ms-anvil-stone` · object · uncommon · loves · fact `fact-anvil` · keepsake: a flake of the anvil stone
   - Text: "On the third step of the reef sat a flat stone, pitted all over with small dents. Somebody had
     cracked a great many shells here, for a great many years. {crew} added one dent, to be part of it."
   - Question: "Whose stone do you think it was?"
   - a "Someone patient. Those dents took time." (stillness +1, tenderness +1) · b "Someone hungry, and very
     good at this." (pluck +2) · c "Everyone's. That's the nice part." (tenderness +2)
7. `hg-late-echo` · sound · common · loves · fact `fact-ten-calls`
   - Text: "{crew} chirped into the dark of the grotto. Nothing. {They} turned to go, and then the chirp
     arrived, slower and rounder, as if the cave had thought about it first."
   - Question: "What would you say to a cave that takes its time?"
   - a "Something kind. It gets said twice." (tenderness +2) · b "My own name, to hear how the cave says it."
     (wonder +2) · c "Nothing. I'd listen to it being quiet." (stillness +2)
8. `gb-stirred-stars` · weather · treasure · loves · `when: { timeOfDay: 'night' }` · keepsake: a jar of glimmer
   - Text: "The water was black until {crew} moved. Then every stroke lit up blue-green, and {their} wake hung
     behind {them} like a sentence written in light. {They} wrote several more."
   - Question: "You can draw on the sea tonight. What do you draw?"
   - a "One long slow line, all the way across." (stillness +2) · b "Both our names. Obviously."
     (tenderness +2) · c "Spirals, until I'm dizzy." (mischief +1, pluck +1)

### 6.4 Openings (examples)

- dawn: "The water was still the colour of the inside of a shell when {crew} slipped off the Float."
- dusk: "The sun was going down in a hurry. {crew} went out in no hurry at all."
- night: "Night had tucked the cove in. {crew} went anyway, quietly, the way you leave a room where someone is asleep."
- tide low-low: "The tide had gone out further than seemed reasonable and left the whole shore open like a book. {crew} set off to read it."
- tide high: "The tide was up and the kelp tops lay flat on the water, so the first stretch felt like paddling across a lawn."
- stormlight: "It was Stormlight weather: wind with opinions, rain going sideways. {crew} kept to the lee and had the whole sea to play with."
- welling: "The Welling had arrived. The water was cold and green and so full of small drifting things that {crew} kept swimming through somebody's breakfast."
- gathering: "The Gathering had piled the tideline high. {crew} went out past a week's worth of other people's lost property."

### 6.5 Travel lines (examples)

- `cove-edge`: "{crew} did not go far. Only to the edge of the canopy, where the home kelp thins out and the water starts to feel like somewhere else."
- `tall-green`, dive: "{a} went down one kelp stalk paw over paw, past the canopy, past the middle water where the orange fish live. {a.They} stopped where the light gives up."
- `tall-green`, rider: "{a} did the paddling. {b} rode along on {a.their} belly and handled navigation, which was mostly pointing."
- `slowwater-slough`, still: "The slough does not hurry and neither did {crew}. Eelgrass combed past underneath, all leaning the same way, like a field in a slow wind."
- `clam-shallows`: "Out on the flats the water was a whisker deep. {crew} went along by feel, paws in the sand, reading it."
- `mussel-steps`, play: "At the Steps the swell comes in threes. {crew} learned this on the second wave and rode the third on purpose."
- `old-pilings`, play: "{crew} wove through the pilings, in one side and out the other, for no reason except that it was there to be done."
- `hush-grotto`, still: "Inside the grotto every sound came out softer than it went in. {crew} paddled with {their} smallest strokes, and the drips kept time."

### 6.6 Asides, homecomings, revisits (examples)

- aside, solo: "Halfway there {crew} stopped, rolled over twice to rinse off, and looked at the sky for longer than strictly needed."
- aside, duo: "Somewhere along the way it turned into a race. Nobody announced it. {a} says {a.they} won. {b} has a different account."
- home, solo, needs home: "{crew} got in as the light was changing. {home} had kept the good spot in the kelp, and moved over without being asked."
- home, solo: "The Float was exactly where {they} had left it. {crew} wound a strand of kelp round one paw and told the whole thing to the canopy."
- home, two-paddlers: "{crew} came home side by side, slower than {they} went out, because there was a lot to go over."
- home, rider: "{b} rode the last stretch on {a.their} belly, recounting the voyage in full, including the parts {a} had also been there for."
- revisit: "And there, exactly where it was last time, {find}. {crew} said hello to it like an old friend, which by now it was."

### 6.7 Satchel lines (examples)

| Item | Blurb | Trip line | Home line |
|---|---|---|---|
| Kelp-Bulb Lantern | A kelp float with a glow in it. Makes dark corners interesting. | "{packer} held up {item}, and the dark corner turned out to be mostly anemones." | "The lantern went back on its hook, still warm." |
| Spare Pebble | Not the keepstone. The other one. For tapping things. | "{packer} tapped three rocks with {item}. Two sounded like rocks. One sounded like it knew something." | "{packer} put {item} on the shelf, slightly more travelled." |
| Snack for Sharing | Wrapped in kelp. Enough for one more. | "{packer} carried {item} the whole way without opening it, which took character." | "The snack did not come home. That was always the plan." |
| Reed Whistle | One note. A good one. | "{packer} blew {item} once and waited to see what answered." | "{Item} got one last toot at the Float, to say so." |
| A Very Good Stick | You know one when you see one. | "{packer} brought {item} and found eleven uses for it, four of them sensible." | "{Item} was put somewhere safe, where it can be admired." |
| Note Folded Small | Not for reading on the way. | "{packer} checked twice that {item} was still dry." | "{Item} stayed folded. Some things are for later." |

### 6.8 Blank stems and opinion lines (examples)

Blanks (`prompt` is always "Finish the line for {me}"):

- trip: "{me} would like it noted that the water was ____."
- trip: "The official snack of this voyage, according to {me}: ____."
- trip: "{me} is fairly sure the fog smelled like ____."
- trip: "If {me} could bring one thing home from {dest}, it would be ____."
- trip: "{me} has a new favourite rock. It looks like ____."
- home: "Meanwhile at the Float, {me} was busy ____."
- home: "{me} kept the kelp warm and thought about ____."
- about: "{me} thinks {other} would have loved ____."

Opinion lines (token `{name}` and the single-otter pronouns via `pronounFill` from the otter kit):

- loves: "{name} has decided this is the best thing in the sea." · "{name} wants to go again tomorrow. And the day after."
- likes: "{name} approves. Quietly, but you can tell by the whiskers."
- unsure: "{name} is still thinking about it. Ask again after a snack."
- not-for-me: "Not for {name}, thanks. {name} watched from a polite distance and was fine there." ·
  "{name} gives it one paw out of four. The paw is for effort."

### 6.9 Fact cards

Sixty cards: title of at most 32 characters, body of 1 to 3 sentences and at most 240 characters. Topics:
fur 8, paws 6, food 8, tools 6, rest 6, pups 6, kelp 7, pools 6, cousins 5, comeback 2.

Sourcing rule: every claim comes from `docs/research/pet--otter-lore.md` section 1. Items marked [S] there
may be `solid`. Items marked [K] are worded softly ("is often described as") and are `sometimes` at most.
Items marked [!] are `sometimes` or `popular-but-overstated`. No numbers that are not in the note. The
"comeback" cards say only that sea otters became very rare, were protected and recovered; nothing about how
they became rare. Give metric and imperial where a measure appears. At least 6 cards are
`popular-but-overstated` and at least 14 are `sometimes`.

How cards unlock: 40 through discoveries (5 per destination), 12 through first meetings with neighbours, 8
through first voyages to each destination. Every card is reachable from exactly one source.

Examples:

| id | Title | Hedge | Body |
|---|---|---|---|
| `fact-paw-holding` | Holding paws | sometimes | Sea otters are sometimes seen resting paw in paw, mostly mothers with pups, and mostly in aquariums. It keeps them from drifting apart. In the wild, wrapping up in kelp is the more usual anchor. |
| `fact-all-night` | "All night, every night" | popular-but-overstated | You may have read that otters hold paws all night, every night. A lovely picture, and mostly an exaggeration. They do it sometimes. They wrap in kelp far more often. |
| `fact-favourite-stone` | A favourite stone | sometimes | Some sea otters keep a preferred stone and carry it in the loose skin under a foreleg between dives. Not every otter does. Tool habits vary a lot from one animal to the next. |
| `fact-left-pouch` | The left pocket | popular-but-overstated | It is often said that otters favour the left pouch for their stone. Perhaps. It is repeated more often than it is measured. |
| `fact-fur` | The densest fur there is | solid | Sea otters have the densest fur of any animal: somewhere between 600,000 and a million hairs per square inch, depending on who is counting. |
| `fact-no-blubber` | No blubber | solid | Sea otters have no blubber. They stay warm with a layer of air held in the underfur, which is why grooming is not vanity. It is the heating. |
| `fact-pups-float` | Pups cannot sink | solid | A newborn sea otter pup has a coat so full of air that it bobs like a cork and cannot dive. Diving starts at around two months, as the baby coat grows out. |
| `fact-kelp-growth` | Fast kelp | solid | Giant kelp typically grows 10 to 18 inches (25 to 45 cm) a day in good conditions, and at its best close to 2 feet (60 cm). |
| `fact-touch` | Reading with paws | solid | In one experiment a sea otter told two surfaces apart by grooves that differed by about a quarter of a millimetre, using only a paw, in a fraction of a second. |
| `fact-juggling` | Pebble juggling | sometimes | Some otters juggle pebbles, mostly small-clawed and smooth-coated otters in zoos. One study found they do it more when hungry. It did not make them better at puzzles. |
| `fact-sculpin` | The fish that goes home | solid | The tidepool sculpin is a tiny fish that can find its way back to its own pool after being moved. |
| `fact-ten-calls` | Ten kinds of call | solid | Researchers sort sea otter sounds into about ten basic kinds of call. A mother and her pup can pick out each other's voices. |

### 6.10 Seasons, hidden coves and the goods contract

Season tracks:

| id | Season | Name | Blurb |
|---|---|---|---|
| `lantern-float` | stormlight | Lantern Float | Long nights, sheltered water, kelp-bulb lanterns set drifting with a wish each. |
| `welling-table` | welling | The Welling Table | The cold water brings the food. Everybody eats. The kelp gets ideas. |
| `high-canopy` | longlight | High Canopy | The kelp at its thickest and the evenings at their longest. |
| `wrack-fair` | gathering | Wrack Fair | The lowest tides of the year leave the best tideline. |

Example ambient lines: "Stormlight. The lee side of the kelp is the popular side today." · "The Welling is
in. You can taste the green." · "Longlight: the sun is taking its time, and so can you." · "The Gathering has
left a good line on the beach this morning."

Hidden coves (names fixed; cousins 4 to 13 need only name, species and a one-line blurb in v1):

| # | id | Name | Cousin | Need | Ch. |
|---|---|---|---|---|---|
| 1 | `thimble-cove` | Thimble Cove | Rill, North American river otter. Builds slides, says "hah!" when surprised. | coupleTides 20 | 1 |
| 2 | `lantern-notch` | Lantern Notch | Sorrel, Eurasian otter. Keeps a couch of reeds and a tidy holt. | discoveries 16 | 1 |
| 3 | `kettle-bay` | Kettle Bay | Tumble, Asian small-clawed otter. Juggles three pebbles and an opinion. | coupleTides 45, discoveries 32 | 1 |
| 4 | `sister-rocks` | Sister Rocks | smooth-coated otter family | coupleTides 70, sketches 6 | 2 |
| 5 | `fern-landing` | Fern Landing | giant otter family | discoveries 48 | 2 |
| 6 | `whistle-gap` | Whistle Gap | marine otter | coupleTides 100 | 2 |
| 7 | `driftwood-bar` | Driftwood Bar | neotropical otter | sketches 12 | 2 |
| 8 | `moon-shelf` | Moon Shelf | spotted-necked otter | coupleTides 130 | 2 |
| 9 | `two-stone-inlet` | Two-Stone Inlet | African clawless otter | discoveries 64 | 2 |
| 10 | `greywater-nook` | Greywater Nook | southern river otter | coupleTides 170 | 2 |
| 11 | `singing-sands` | Singing Sands | hairy-nosed otter | sketches 20 | 2 |
| 12 | `far-holt` | Far Holt | Congo clawless otter | coupleTides 220 | 2 |
| 13 | `last-light-cove` | Last Light Cove | the shaggy northern sea otters | coupleTides 300 | 2 |

Example lines for cove 1: found "A reed boat the size of a thimble washed up with a note in it: SOMEONE IS
STILL HERE. Signed with a muddy pawprint." · revived "Thimble Cove has kelp again. Rill has sent a slide,
some assembly required."

**Goods contract.** This kit points at catalog items but does not define them. All links live in one file,
`goodsLinks.ts`, and are filled from the real `CATALOG` once `pet-goods-kit` has landed:

| Link | Needs from the catalog | Count |
|---|---|---|
| `POSTCARD_OF[destinationId]` | kind `postcard` | 8, Cove's Edge included (`postcard-cove-edge`): it is everyone's first trip |
| `KEEPSAKE_OF[discoveryId]` | kind `keepsake`, source includes `voyage` | 16 to 24: objects first, then each place's one rare find on a rare or treasure discovery |
| `SIDE_FINDS[destinationId]` | kind `keepsake`, common or uncommon, source includes `voyage` | 3 per destination (24); items may repeat across destinations if the catalog is short, minimum 2 distinct each |
| `SEASON_ITEMS[seasonId]` | source includes `season` | 3 per track (12) |
| `COVE_ITEMS[coveId]` | source includes `keystone` | 2 per chapter 1 cove (6) |

Rules: catalog ids win; this kit never invents an `ItemId`. A unit test asserts that every linked id exists
in `CATALOG` with the expected kind. At runtime a link that does not resolve is treated as absent (no
keepsake, a Shell step, an empty item set) and nothing crashes. If the catalog lacks something needed, write
`docs/requests/pet-world-kit--goods-links.md` naming the missing items (suggested names: sea-glass bead, brass
anchor button, chip of blue mussel shell, jar of glimmer, gull feather, knot of old rope, cork float,
driftwood spoon).

---

## 7. Rewards, notifications, activity-feed moments, stats

The kit grants almost nothing itself. Voyage, discovery and fact rewards belong to `pet-voyages` and
`pet-almanac`, which key them on the ids this kit returns (`'pet-voyages:discovery:' + id` and so on).

| Moment | Who acts | What |
|---|---|---|
| Hidden cove revived | this kit, inside `reviveCove` | Items of `itemSet` to the Raft; 1 Pearl and 30 Bond XP through `rewards.grant` with key `pet-world-kit:cove:<id>`; one feed post "heard back from Thimble Cove" (`together: true`, same key) |
| Hidden cove found | nobody | Quiet. The map shows it; no reward, no post, no notification |
| New discovery, new fact, postcard, side finds, neighbour gift flag | the calling feature | The kit only reports `newDiscovery`, `newFacts`, `keepsakeItemId`, `sideFinds`, `flags.neighbourGift` |
| Season step | `pet-almanac` | Uses `SeasonDef.steps` |

Notifications: none. A low-low tide window is shown in the scene by `pet-cove`, never pushed.

Stats: the kit records none. It exposes counts features can use: `useDiscoveries().length` (for
`pet.discoveries`), `useFacts().length`, `useNeighboursMet()`, revived coves.

---

## 8. Juice and delight

- `DestinationArt` breathes: drifting wave bands, swaying kelp, slow glimmer in the Bight, drips in the Grotto.
- `MoonGlyph` is drawn from the real fraction, so the moon in the app matches the one outside, near enough
  that people check.
- `NeighbourArt` waves on first appearance and plays its two-note `neighbourCue` (two `sfx.tone` blips at the
  neighbour's `cue` pitches, 90 ms each). Limpet Row's cue is the same note twice, slightly out of time.
- `DiscoveryGlyph` with `fresh` gets one shimmer pass in the destination's accent colour.
- The two otters' opinions rarely match. Features are encouraged to show both lines side by side.
- Running gags written into the pack: Gust's deliveries are always tomorrow; Old Sunny's story advances one
  sentence per meeting (Old Sunny is `ordered`, so the 5 encounter lines play in sequence and then loop);
  Beeline is always "nearly home"; Pilfer's inspections always pass.
- Haptics and full-screen celebration belong to the features. The kit only plays `neighbourCue`.

---

## 9. Accessibility and settings

- Every `DestinationArt`, `NeighbourArt`, `MoonGlyph` and `DiscoveryGlyph` is `role="img"` with a text label
  (`alt` from the data, or the `label` prop). `MoonGlyph` reads "Waxing moon, about a third lit".
- Stories, questions, replies and fact cards are plain text with no meaning carried by colour or layout.
  Hedge levels are words (`HEDGE_LABELS`), never colour alone.
- All motion honours `useReducedMotion()` and the `animate` prop. Glimmer and star twinkles never cycle faster
  than once per 1.6 s.
- Art is self-contained: it draws its own sky, so it reads correctly in both themes. It uses its palette hex
  values only inside SVG; any text or chrome around it uses semantic tokens.
- Reading level: plain words, sentences under 25 words, no idiom that needs a shared culture to parse.
- The kit has no settings of its own. It honours two passed in by callers from `useCoveSettings()`:
  `hemisphere` (which months are which season) and `seasonsOn` (false removes season rules from unlocks;
  callers also hide season tracks).
- Pronouns come from each otter's profile, including custom sets and "name only"; `{was}` follows `plural`.

---

## 10. Acceptance checklist

1. `moonPhase` reports `new` at 1999-08-11 11:08, 2017-08-21 18:30, 2024-04-08 18:21, 2025-03-29 10:58 and
   2026-08-12 17:37 UTC, and `full` at 2000-01-21 04:40, 2025-03-14 06:55 and 2026-03-03 11:38 UTC; at each,
   the phase is within 1.0 day of exact.
2. `tideState` is `high` at the epoch, `low-low` half a tide period later, never `low-low` outside a window;
   `nextLowLow` is always after `at`; windows are 48 hours long and 14.77 days apart; `lowLowWindow` equals
   "moon name is new or full" for 10,000 sampled instants.
3. `coveSeason` returns the four seasons for the right months in both hemispheres, and the two hemispheres
   are always two seasons apart.
4. `destinationStatus` matches the table in 4.4: a fluff otter with 0 tides sees only Cove's Edge open; a
   forager with 60 tides sees all eight open inside a low-low window in the Welling, seven outside the window,
   and Glimmer Bight closed in Stormlight unless `seasonsOn` is false.
5. `blockerText` output contains none of the banned words and names a whole number of days.
6. The data passes the content lint: 8 destinations, 16 neighbours with 12 lines each, 64 discoveries with
   the exact kind and rarity mix per destination, 3 replies each obeying the trait rules, 12 satchel items,
   unique ids everywhere, length limits, no banned words, and no line that puts a named neighbour next to an
   eating word (outside an explicit allow-list).
7. Every template in the pack fills without error and without a leftover `{` or `}` for six crew shapes: solo
   she, solo they, solo with custom pronouns, solo with an otter at home, two paddlers, paddler with rider.
8. `composeVoyageStory` returns deep-equal output for the same context called twice, and a different story
   for a different seed in at least 95 of 100 seeds.
9. Over 8 successive voyages to one destination, feeding each result back through `seen`, all 8 discoveries
   appear exactly once; the 9th reports `isRevisit: true`.
10. Feeding usage back in, no opening line repeats until every opening eligible in that context has been used.
11. A story with a packed item mentions that item in its home beat. A story with the snack has a neighbour
    beat and `flags.neighbourGift`. A crew with a rider gets a `rider` homecoming.
12. Every story has one blank per crew member plus one for `home`; no two blanks in a story share a stem;
    `fillBlank` trims to one line of at most 60 characters.
13. `sideFinds` never contains an owned item or the discovery's keepsake and never exceeds 3.
14. Every `ItemId` in `goodsLinks.ts` exists in `CATALOG` with the expected kind.
15. `DestinationArt` and `NeighbourArt` render to static markup for every id, variant and pose with an
    accessible label, and do not animate under reduced motion.
16. Two phones: A calls `commitStory`; within about a second B's `useDiscoveries`, `useFacts` and
    `useNeighboursMet` show the new entries. A and B then record the same discovery while both offline; after
    reconnecting there is one document with both members in `by`.
17. Two phones: both tap "Send word" on a ready cove at the same moment. Exactly one set of items, one Pearl
    and one feed post result; both phones show the cove revived; the next cove appears as found on the next
    sync, not in the same tap.
18. Offline: clock, `destinationStatus`, `composeVoyageStory` and all art work with no network once the text
    pack has been loaded once; `reviveCove` returns `{ ok: false }` without throwing.
19. With no partner yet, a story composes for a crew of one with one blank and no `home` line.
20. If the app closes right after a cove is revived, the next `syncHiddenCoves` (a minute or more later) hands over
    its items, one Pearl and one feed post, and running it again adds nothing.
21. A `nameOnly` otter fills every template with no pronoun and no leftover token.
22. `node scripts/check.mjs pet-world-kit` is clean.

---

## 11. Build notes

### 11.1 Size and files

L. About 1,900 lines of logic and components plus about 2,300 lines of content data.

```
src/kits/pet-world-kit/
  index.ts                 exports only                                  60
  types.ts                 every exported type (land this first)        190
  seeded.ts                hash, generator, weighted pick                60   + test
  clock.ts                 moon, tide, season, time of day, coveClock   150   + test
  useCoveClock.ts          hook                                          30
  destinations.ts          the 8 definitions                            180
  unlock.ts                status, available, blockerText               120   + test
  neighbours.ts            16 definitions with lines                    340
  satchel.ts               12 items with lines and rules                110
  seasons.ts, coves.ts     definitions, seasonProgress, evaluateCoves   210   + test
  goodsLinks.ts            item links                                    80   + test
  fill.ts                  tokens and fillLine                          110   + test
  compose.ts               composer                                     340   + test
  opinion.ts               opinionOf, opinionLine, otterPicksReply       70   + test
  logs.ts                  documents, hooks, commitStory, cove writes   260   + test (happy-dom)
  pack/index.ts            loadWorldPack, useWorldPack                   40
  pack/discoveries.ts      64 discoveries                               900   (lazy)
  pack/lines.ts            pools                                        400   (lazy)
  pack/facts.ts            60 cards                                     260   (lazy)
  content.test.ts          the content lint                             170
  art/DestinationArt.tsx   layers and motifs                            380
  art/NeighbourArt.tsx     16 characters, 3 poses                       380
  art/glyphs.tsx           MoonGlyph, DiscoveryGlyph                     90
  README.md                API with examples, deviations, later list
```

### 11.2 Pure units that need unit tests

`moonPhase`, `tideState`, `coveSeason`, `timeOfDayForHour`, `destinationStatus`, `availableDestinations`,
`blockerText`, `fillLine`, `pickLine`, `composeVoyageStory` (determinism, coverage, no unfilled slots, steer
rules, crew shapes), `opinionOf` (stable, and the distribution over 10,000 synthetic member ids lands within
3 points of the table), `otterPicksReply`, `seasonProgress`, `evaluateCoves`, the content lint, the goods
link check.

### 11.3 Build order

1. `types.ts` and stub exports, so `pet-voyages`, `pet-cove`, `pet-holdfasts` and `pet-almanac` compile.
2. `seeded.ts`, `clock.ts`, `destinations.ts`, `unlock.ts` with tests.
3. `fill.ts`, `compose.ts` with tests, against a small pack (one destination's worth of content).
4. `logs.ts`.
5. Content, written destination by destination behind the content lint.
6. Art.
7. Fact cards, seasons, coves, goods links.

### 11.4 v1 and later

Must ship: clock; 8 destinations with unlocks; 64 discoveries; the composer with all 9 skeletons; 16
neighbours with their lines; 12 satchel items; the discovery, fact and usage logs; `DestinationArt`;
`NeighbourArt`.

Ships in v1 if time allows, in this order, each safe to leave short because the lint counts are constants
at the top of `content.test.ts`: fact cards (floor 24, at least 3 per destination source, target 60); season
tracks (floor: 4 definitions with steps and 2 lines each); hidden coves (13 definitions, the first three
playable); `DiscoveryGlyph`; `neighbourCue`. Any floor used instead of a target is listed in the README.

Later:

- Destinations 9 to 17 (Bristle Flats, the Whale Road, Fogbell Point, Beaver Reach, Tumble Hills and the
  cousins' coasts), each with 8 discoveries and travel lines.
- Hidden coves 4 to 13 and their cousins as visiting characters with lines.
- Season content beyond the tracks: season-only openings, weather on the Float, seasonal neighbour lines.
- Callbacks: an otter mentioning an earlier discovery in a later story.
- Two-half fact cards that partners complete by comparing.
- Relay voyages and multi-leg skeletons.
- A second reply set for revisits.
- Season-adjusted dawn and dusk hours.

### 11.5 Risks

- **Volume of writing.** About 900 short strings. Mitigation: the lint, the fixed shapes in section 6, and
  writing one destination end to end before the rest. Cut order if time runs out: fact cards to the floor,
  then ambient season lines, then openings down to 24 (3 per time of day, 1 per tide level, 2 per season).
  Discoveries are never cut.
- **Goods ids.** The catalog is built in parallel. All links are isolated in one file with a test and a
  runtime guard; stories work with no links at all.
- **Pronoun grammar.** Custom pronouns and singular "they" break naive templates. Mitigation: the past-tense
  rule, `{was}`, and the six-shape fill test over every template.
- **Tone drift.** A line that reads as a judgement on a partner ("stayed behind again") would break a design
  law. The `home` otter is only ever shown doing something kind or funny at the Float; reviewers read every
  `needs: 'home'` line and every home blank with that in mind.
- **Fact accuracy.** Cards quote only the research note, with its confidence marks mapped to hedges. Anything
  the builder cannot source from the note is left out.
- **Determinism across versions.** Editing a pool changes what a seed produces. Callers store composed stories,
  so history never rewrites itself.
- **Kit without a route.** If `scripts/play.mjs` runs kits by build time, ship an `e2e.play.mjs` for checklist
  items 16 and 17; if it only runs features, cover them with the happy-dom tests in `logs.test.ts` and through
  the two-phone runs of `pet-voyages` and `pet-cove`, and say which in the README.

---

## Changes

Corrections made in review, for anyone who has already built from this file.

- **To do in code.** 6.10: `POSTCARD_OF` gains `'cove-edge': 'postcard-cove-edge'` once `pet-goods-kit` ships the row (asked for in its spec). Until then `postcardItemId` is undefined there and callers skip the postcard.
- 3 and 4.8: crew pronouns are a `PronounSet` with `plural` and `nameOnly`, matching the otter kit. `types.ts` and `fill.ts` already do this.
- 4.12 and 5: cove gifts are granted with keys, marked `sent`, and delivered again by `syncHiddenCoves` after an interruption. `logs.ts` already does this.
- 3.5, 4.6, 4.8, 4.9: `light` on lines and discoveries, the `turn` sentences and the story's hour; 4.9: what `fillBlank` does; 4.12: the reward's reason; section 6: the examples that were reworded. All as the code has it (`docs/requests/pet-world-kit--spec-amendments.md`).
- Section 10: items 20 and 21 are new; the old item 20 is now 22.
