// Every public type of the kit. Shapes only: no React components, no data.
import type { HeroLook, Id, MarkId } from '@/kits/rpg-engine';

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
export type BackdropVariant = 'map' | 'battle' | 'scene' | 'camp';
export type IslandState = 'far' | 'reachable' | 'current' | 'tied';
export type KettleState = 'cold' | 'warming' | 'whistling';
export type Seat = 'a' | 'b';

/** Accepted by every component. */
export interface ArtCommon {
  /** Replaces the generated text description. */
  title?: string;
  /** true: aria-hidden, no title. Use it when a visible label already says it. */
  decorative?: boolean;
  /** true: no animation at all (lists, codex thumbnails). Reduced motion implies it for loops. */
  still?: boolean;
  className?: string;
}

export interface LooseEndProps extends ArtCommon {
  defId: Id;
  family: Id;
  tier: 1 | 2 | 3 | 4;
  mood: LooseEndMood;
  /** Badges above the head, at most 3 shown, then "+n". */
  marks?: MarkId[];
  /** Pixels, square. Default 96. */
  size?: number;
  /** LooseEndDef.art; picks an object variant. */
  art?: Id;
  /** LooseEndDef.name, for the text description. */
  name?: string;
  /** 0..100, the share of Tangle left; drives the top-knot stage. Default 100. */
  tangle?: number;
  /** Change this number to play one friendly wobble (a round landed). */
  tug?: number;
  /** Unit uid; de-syncs the idle loops of identical creatures. Default defId. */
  seed?: string;
  /** Default 'left': heroes stand on the left. */
  facing?: 'left' | 'right';
  /** Flat undiscovered shape for the codex. */
  silhouette?: boolean;
  /** Fires once when the settling one-shot ends. */
  onSettled?(): void;
}

export interface KnotView { need: MarkId | 'any'; untied: boolean; by?: 'a' | 'b' | 'either' }

export interface SnarlFigureProps extends ArtCommon {
  snarlId: Id;
  /** 0-based index into SnarlDef.phases. */
  phase: number;
  knots: KnotView[];
  staggered?: boolean;
  /** Pixel width, default 300; the height is size * 3 / 4. */
  size?: number;
  /** Rounds until the wind-up lands; shows beads above the Knots. */
  windUpIn?: number;
  /** Final pose: the tangle is gone, the centre object rests. */
  settled?: boolean;
  name?: string;
  silhouette?: boolean;
  onSettled?(): void;
}

export interface SnarlCenterProps extends ArtCommon {
  /** A SnarlArtId, 'snarl-…' or 'center-…'. */
  snarlId: Id;
  /** Pixels, square. Default 72. */
  size?: number;
}

export interface NpcPortraitProps extends ArtCommon {
  /** A CastId, or an art id: 'npc-<castId>', 'folk-<species>-<1..4>', 'fray'. */
  npcId: Id;
  /** Default 'plain'. */
  expression?: NpcExpression;
  /** Pixels, square. Default 64. */
  size?: number;
  /** Tints region-aware props (Barnaby's awning). */
  regionId?: Id;
  name?: string;
}

export interface RegionBackdropProps extends ArtCommon {
  regionId: Id;
  variant: BackdropVariant;
  /** 'fog' or 'weather-fog'; drawn on the battle variant. */
  weather?: Id;
}

export interface WorldMapIsland { regionId: Id; state: IslandState; flag?: boolean; name?: string }
export interface WorldMapLine { from: Id; to: Id; tied: boolean; justLit?: boolean }
export interface WorldMapStar { name: string; x: number; y: number }

export interface WorldMapProps extends ArtCommon {
  islands: WorldMapIsland[];
  lines: WorldMapLine[];
  /** ViewBox units; use starSlot(). */
  stars: WorldMapStar[];
  onIsland?(regionId: Id): void;
  /** 2 when both partners are in the Adventure. Default 1. */
  lanterns?: 1 | 2;
  /** Server ms the line was tied, and now(); aligns the lighting on two phones. */
  litClock?: { at: number; now: number };
  /** Once per justLit line, when its animation ends. */
  onLitDone?(from: Id, to: Id): void;
}

export interface CampSceneProps extends ArtCommon {
  regionId: Id;
  a: HeroLook;
  b?: HeroLook;
  /** NPC ids of the visitors, at most 3 drawn. */
  guests?: Id[];
  kettle: KettleState;
  frayHolds?: boolean;
  /** Which hero is away when frayHolds is true. Default 'b'. */
  frayHoldsSeat?: Seat;
  /** The viewer's own seat: a small amber ground tick. */
  me?: Seat;
  /** Names feed the text description only. */
  aName?: string;
  bName?: string;
}

export interface FrayMascotProps extends ArtCommon {
  mood: FrayMood;
  /** Pixels, square. Default 64. */
  size?: number;
  /** Where the held line leaves the frame in 'holding'. Default 'right'. */
  side?: 'left' | 'right';
}

export interface RopewalkSceneProps extends ArtCommon {
  /** StationArtId -> level 1..5; a missing key reads as 1. */
  stations: Record<string, number>;
  /** NPC ids; at most 4 drawn. */
  guests: Id[];
  onStation?(id: string): void;
  onGuest?(npcId: Id): void;
  /** One station id to pulse gently. */
  highlight?: string;
}

export interface MooringKnotProps extends ArtCommon {
  regionId: Id;
  /** Each end's pull, 0..100. */
  ends: { a: number; b: number };
  lit?: boolean;
  /** Pixel width, default 240; the height is half of it. */
  size?: number;
  onLit?(): void;
}
