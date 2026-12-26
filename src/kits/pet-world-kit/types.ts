// Every exported type of the World and Lore Pack. Pure: type-only imports, no runtime code.
import type { ReactNode } from 'react';
import type { MemberId, OtterStage, ServerTime, Traits } from '@/kits/pet-otter-kit';

export type { MemberId, OtterStage, ServerTime, Traits };

/** A feature or kit id, e.g. 'pet-cove'. */
export type ModuleId = string;
/** A goods catalog id (`pet-goods-kit`): kebab-case, at most 36 chars. Structurally the goods kit's `ItemId`. */
export type ItemId = string;
/** Structurally the goods kit's `Rarity`. */
export type Rarity = 'common' | 'uncommon' | 'rare' | 'treasure';

// ---- clock ---------------------------------------------------------------------------------------------------

export type MoonName = 'new' | 'waxing' | 'full' | 'waning';
export type TideLevel = 'low-low' | 'low' | 'mid' | 'high';
export type CoveSeason = 'stormlight' | 'welling' | 'longlight' | 'gathering';
export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';
export type Hemisphere = 'north' | 'south';

export interface MoonPhase {
  /** 0 = new, 0.5 = full */
  fraction: number;
  name: MoonName;
  ageDays: number;
  /** 0..1 lit part of the disc */
  illumination: number;
}

export interface TideState {
  level: TideLevel;
  /** -1..1, +1 is the top of high tide */
  height: number;
  lowLowWindow: boolean;
  /** only while `lowLowWindow` is true */
  windowEndsAt?: Date;
  /** start of the next window that begins after `at` */
  nextLowLow: Date;
}

export interface CoveClock {
  at: Date;
  moon: MoonPhase;
  tide: TideState;
  season: CoveSeason;
  timeOfDay: TimeOfDay;
  /** "Waxing moon. Tide going out. The Welling." */
  label: string;
}

// ---- places --------------------------------------------------------------------------------------------------

export type VoyageLength = 'paddle' | 'drift' | 'long';
export type Habitat =
  | 'home-shallows' | 'kelp-forest' | 'estuary' | 'sand-flats' | 'reef' | 'pier' | 'sea-cave' | 'bay';

export interface Destination {
  id: string;
  order: number;
  /** 'The Tall Green' */
  name: string;
  /** 'the Tall Green' (how it reads mid-sentence) */
  inText: string;
  habitat: Habitat;
  blurb: string;
  /** shown while the place is not yet known */
  rumour: string;
  /** one-sentence scene description for screen readers */
  alt: string;
  palette: { sky: string; water: string; accent: string };
  unlock: { stage?: OtterStage; coupleTides?: number; season?: CoveSeason | CoveSeason[]; tide?: 'low-low' };
  lengths: VoyageLength[];
  /** exactly 8 discovery ids */
  discoveries: string[];
  /** 3 or 4 neighbour ids, at least two of them with no `when` */
  neighbours: string[];
  /** undefined if the goods catalog has no postcard for it */
  postcardItemId?: ItemId;
  /** small keepsakes the tide left here */
  sideFinds: ItemId[];
  /** unlocked on the first voyage here */
  factId?: string;
}

export interface PlaceContext {
  /** stages of the otters who will paddle (normally one: the launcher's) */
  stages: OtterStage[];
  /** "Tides together" from pet-cove-kit */
  coupleTides: number;
  at: Date;
  hemisphere: Hemisphere;
  /** default true; false ignores season rules */
  seasonsOn?: boolean;
}

export type Blocker =
  | { kind: 'stage'; need: OtterStage }
  | { kind: 'coupleTides'; need: number; have: number }
  | { kind: 'season'; seasons: CoveSeason[]; opensAt: Date }
  | { kind: 'tide'; opensAt: Date };

export interface DestinationStatus {
  destination: Destination;
  /** stage and coupleTides rules met */
  known: boolean;
  /** known, and season and tide windows are satisfied right now */
  open: boolean;
  /** empty when open; stage and coupleTides blockers first */
  blockers: Blocker[];
  /** latest opensAt among time blockers, only when known */
  opensAt?: Date;
}

export interface DestinationArtProps {
  id: string;
  width: number;
  height: number;
  /** default 'day' */
  timeOfDay?: TimeOfDay;
  /** default 'mid' */
  tide?: 'low' | 'mid' | 'high';
  /** postcard adds a deckled border and stamp corner; thumb drops fine detail */
  variant?: 'scene' | 'postcard' | 'thumb';
  /** default true; always off under reduced motion */
  animate?: boolean;
  /** silhouette treatment for places not yet known */
  dimmed?: boolean;
  /** drawn above the water layer, e.g. <Otter/> */
  children?: ReactNode;
  /** accessible name; defaults to destination.alt */
  label?: string;
}

// ---- neighbours ----------------------------------------------------------------------------------------------

export type NeighbourLineKey = 'greet' | 'encounter' | 'gift' | 'farewell' | 'float';

export interface PronounSet {
  subject: string;
  object: string;
  possessive: string;
  /** optional grammar hint: true = "they were". When absent, a subject of "they" counts as plural. */
  plural?: boolean;
  /** the otter kit's "name only" choice: every pronoun token becomes the name */
  nameOnly?: boolean;
}

export interface Neighbour {
  id: string;
  name: string;
  species: string;
  role: string;
  /** one-line note for anyone writing more lines */
  voice: string;
  pronouns: { subject: string; object: string; possessive: string };
  /** Limpet Row, the Travelers */
  plural?: boolean;
  /** destination ids */
  homes: string[];
  /** only shows up then */
  when?: { season?: CoveSeason[]; tide?: 'low-low' };
  lines: Record<NeighbourLineKey, string[]>;
  /** encounter lines play in written order (Old Sunny's serial story) */
  ordered?: boolean;
  /** unlocked on first meeting */
  factId?: string;
  /** two-note motif in Hz for neighbourCue */
  cue: [number, number];
  alt: string;
}

export interface NeighbourArtProps {
  id: string;
  size?: number;
  pose?: 'idle' | 'wave' | 'gift';
  animate?: boolean;
  label?: string;
}

// ---- discoveries, facts, text pack -------------------------------------------------------------------------

export type Opinion = 'loves' | 'likes' | 'unsure' | 'not-for-me';
export type DiscoveryKind = 'creature' | 'object' | 'place' | 'weather' | 'sound';

export interface Reply {
  id: 'a' | 'b' | 'c';
  text: string;
  traits: Partial<Traits>;
}

/** What the words of a text show: 'sun' cannot be told at night, 'dark' cannot be told at dawn or by day. */
export type Light = 'sun' | 'dark';

export interface Discovery {
  id: string;
  destinationId: string;
  /** card title: 'Sea-Glass Bead' */
  title: string;
  /** 'the sea-glass bead' */
  inText: string;
  kind: DiscoveryKind;
  rarity: Rarity;
  /** the discovery beat; tokens allowed */
  text: string;
  /** put to the humans; plain text */
  question: string;
  replies: [Reply, Reply, Reply];
  /** the usual otter reaction */
  otterOpinion: Opinion;
  /** a weight boost, never a gate */
  when?: { season?: CoveSeason; tide?: 'low-low'; timeOfDay?: TimeOfDay };
  /** set when the text only works in the sun or only after dark (see compose.ts) */
  light?: Light;
  keepsakeItemId?: ItemId;
  factId?: string;
}

export type FactTopic = 'fur' | 'paws' | 'food' | 'tools' | 'rest' | 'pups' | 'kelp' | 'pools' | 'cousins' | 'comeback';

export interface FactCard {
  id: string;
  title: string;
  body: string;
  hedge: 'solid' | 'sometimes' | 'popular-but-overstated';
  topic: FactTopic;
}

export type SlotKind = 'open' | 'travel' | 'neighbour' | 'aside' | 'discovery' | 'home';
export type LineNeeds = 'home' | 'duo' | 'rider' | 'two-paddlers' | 'solo';

export interface Line {
  /** '<pool>:<key>', key is [a-z0-9-], unique */
  id: string;
  t: string;
  needs?: LineNeeds;
  when?: { timeOfDay?: TimeOfDay; tide?: TideLevel; season?: CoveSeason };
  dest?: string;
  mood?: 'still' | 'play';
  dive?: boolean;
  /** set when the text only works in the sun or only after dark */
  light?: Light;
}

export interface BlankLine extends Line {
  pool: 'trip' | 'home' | 'about';
  prompt: string;
}

export interface LinePools {
  open: Line[];
  travel: Line[];
  aside: Line[];
  home: Line[];
  rev: Line[];
  blank: BlankLine[];
  opinion: Record<Opinion, string[]>;
  /** said just before a find whose light the launch hour does not have: how it came to be day, or dark */
  turn: Record<Light, string[]>;
  fallback: Record<SlotKind, string>;
}

/** The lazy text pack. */
export interface WorldPack {
  discoveries: Discovery[];
  facts: FactCard[];
  lines: LinePools;
}

export interface DiscoveryGlyphProps {
  kind: DiscoveryKind;
  destinationId: string;
  size?: number;
  fresh?: boolean;
}

export interface DiscoveryEntry {
  id: string;
  by: MemberId[];
  firstAt: ServerTime;
  times: number;
}

// ---- stories -------------------------------------------------------------------------------------------------

export type SatchelItemId = string;

export type Steer =
  | { kind: DiscoveryKind }
  | { neighbour: true }
  | { sideFind: 1 }
  | { mood: 'still' | 'play' }
  | { facts: true }
  | { blanks: 'about' }
  | { rarity: true };

export interface SatchelItem {
  id: SatchelItemId;
  /** 'Kelp-Bulb Lantern' */
  name: string;
  /** 'the kelp-bulb lantern' */
  inText: string;
  blurb: string;
  /** one emoji */
  icon: string;
  /** one short human sentence: 'Lights up places worth finding.' */
  steers: string;
  /** the machine rule */
  steer: Steer;
  /** 0 = available from the first voyage */
  fromCoupleTides: number;
  tripLine: string;
  homeLine: string;
}

export interface CrewMember {
  memberId: MemberId;
  aboard: 'paddling' | 'riding-along';
  packed?: SatchelItemId;
  name: string;
  pronouns: PronounSet;
}

/** An otter mentioned in a story without being aboard. */
export type StoryOtter = Omit<CrewMember, 'aboard' | 'packed'>;

export interface StoryContext {
  /** the voyage id */
  seed: string;
  destinationId: string;
  length: VoyageLength;
  /** 1 or 2 */
  crew: CrewMember[];
  /** the Raft's other otter, when it exists and stayed home */
  home?: StoryOtter;
  /** as stored at launch */
  season: CoveSeason;
  tide: TideLevel;
  timeOfDay: TimeOfDay;
  /** discovery ids already in the log */
  seen: string[];
  /** line id -> times used (from useStoryInputs) */
  usage?: Record<string, number>;
  /** goods already owned by either partner or the Raft */
  owned?: ItemId[];
}

export interface StoryBlank {
  memberId: MemberId;
  id: string;
  prompt: string;
  /** holds exactly one '____' */
  stem: string;
}

export interface VoyageStory {
  v: 1;
  skeletonId: string;
  /** 3 to 5 short paragraphs, fully filled */
  beats: string[];
  /** parallel to beats */
  beatKinds: SlotKind[];
  /** every pool line used, for the usage log */
  lineIds: string[];
  discoveryId: string;
  isRevisit: boolean;
  neighbourId?: string;
  /** the discovery's keepsake, when new and not owned */
  keepsakeItemId?: ItemId;
  sideFinds: ItemId[];
  blanks: StoryBlank[];
  flags: { neighbourGift?: boolean };
}

export interface FillEnv {
  crew: CrewMember[];
  home?: StoryOtter;
  destination?: Destination;
  neighbour?: Neighbour;
  item?: SatchelItem;
  packer?: CrewMember;
  find?: Discovery;
  me?: StoryOtter;
  other?: StoryOtter;
}

export interface StoryInputs {
  ready: boolean;
  seen: string[];
  usage: Record<string, number>;
  owned: ItemId[];
}

// ---- seasons and hidden coves --------------------------------------------------------------------------------

export interface SeasonStep {
  at: number;
  itemId?: ItemId;
  shells?: number;
  pearls?: number;
}

export interface SeasonDef {
  id: string;
  name: string;
  season: CoveSeason;
  blurb: string;
  /** 6 steps */
  steps: SeasonStep[];
  /** ambient lines for the Float in this season */
  lines: string[];
}

export interface HiddenCove {
  id: string;
  name: string;
  /** 1..13 */
  order: number;
  /** chapter 2 coves are defined but never found in v1 */
  chapter: 1 | 2;
  need: { coupleTides?: number; discoveries?: number; sketches?: number };
  cousin: { name: string; species: string; blurb: string };
  foundLine: string;
  revivedLine: string;
  itemSet: ItemId[];
}

export type CoveState = 'unknown' | 'found' | 'revived';

export interface CoveRow {
  id: string;
  state: CoveState;
  foundAt?: ServerTime;
  revivedAt?: ServerTime;
  /** found and every need is met */
  ready: boolean;
  progress: { key: 'coupleTides' | 'discoveries' | 'sketches'; have: number; need: number }[];
}

export interface CoveCountsInput {
  coupleTides?: number;
  sketches?: number;
}

// ---- stored documents ----------------------------------------------------------------------------------------

/** pet-world-kit.discoveries/{discoveryId} */
export interface DiscoveryDoc { by: Record<MemberId, true>; n: number }
/** pet-world-kit.facts/{factId} */
export interface FactDoc { by: Record<MemberId, true>; via?: string }
/** pet-world-kit.usage/{pool}: key (the part of the line id after ':') -> times used */
export type UsageDoc = Record<string, number>;
/** pet-world-kit.coves/{coveId} */
export interface CoveDoc { state: 'found' | 'revived'; foundAt: ServerTime; revivedAt?: ServerTime; sent?: boolean }
/** pet-world-kit.coves/_counts */
export interface CoveCounts { coupleTides?: number; sketches?: number }
