// The shapes of spec section 5, and what the pure logic passes around.
export type MemberId = string;
export type Seat = 0 | 1;
export type Vis = 'all' | 'line' | 'words';
/** First die, second die, both, or neither (the free pass). */
export type Claim = 'a' | 'b' | 'ab' | 'n';
export type Genre = 'cozy-mystery' | 'seaside-caper' | 'tall-tale' | 'gentle-spooky' | 'rom-com' | 'science-fantasy';
export type Pick3 = 'a' | 'b' | 'stitch';
export type StampKind = 'funniest' | 'sweetest' | 'unhinged';

export interface YarnDefaults { length: number; vis: Vis }
export interface Launch { playlistId: string; stepIndex: number; returnTo: string }
export interface Opener { id: string; text: string; genre: Genre | 'bottle'; by?: MemberId }
export interface Twist { id: string; text: string; turn: number }

// ---- the match ------------------------------------------------------------------------------------------

export interface YarnConfig {
  v: 1;
  starter: MemberId;
  /** even, 4..20 */
  length: number;
  vis: Vis;
  seed: string;
  opener: Opener | null;
  /** 2 * length die ids in turn order */
  dice: string[];
  twist: Twist;
  launch?: Launch;
}
export interface YarnState {
  v: 1;
  length: number;
  starterSeat: Seat;
  /** lines written, 0..length */
  n: number;
  /** index t - 1 */
  claims: Claim[];
  /** server ms of each line, index t - 1 */
  ats: number[];
  /** closed by a drift move */
  drifted?: true;
}
export type YarnMove = { t: 'line'; claim: Claim; len: number } | { t: 'drift' };

/** One yarn as the screens see it. */
export interface Yarn {
  id: string;
  config: YarnConfig;
  state: YarnState;
  players: [MemberId, MemberId];
  startedAt: number;
}

// ---- this module's documents -------------------------------------------------------------------------------

export interface LineDoc { m: string; t: number; by: MemberId; text: string | null; claim: Claim; at: number; lifted?: number }
export interface DraftDoc { t: number; text: string; claim?: Claim }
export interface MetaDoc { quiet?: true; drifted?: number; picks?: Record<MemberId, Pick3> }

/** 0 = the opener, by null = a house opener. */
export interface BookPage { turn: number; by: MemberId | null; text: string; at?: number; dice?: [string, string]; claim?: Claim }
export type TitleFrom = 'a' | 'b' | 'stitch' | 'twin' | 'only' | 'dice';
export interface BookDoc {
  v: 1;
  title: string;
  titleFrom: TitleFrom;
  proposals: Record<MemberId, string | null>;
  seats: [MemberId, MemberId];
  starter: MemberId;
  length: number;
  vis: Vis;
  genre: Genre | 'bottle' | 'blank';
  pages: BookPage[];
  twist: { text: string; turn: number };
  toldAt: number;
  boundAt: number;
  boundBy: MemberId;
  quiet?: true;
  launch?: Launch;
  stamps?: Record<MemberId, { turn: number; kind: StampKind } | null>;
  /** Whose finish has run. Play Kit forgets its receipts after 45 days; the shelf is for good. */
  paid?: Record<MemberId, true>;
}

// ---- the title step, seen from one phone ---------------------------------------------------------------------

export interface TitleInfo {
  mineSealed: boolean;
  revealed: boolean;
  /** Cleaned proposals of the starter (a) and the other partner (b); null = skipped or not known. */
  pa: string | null;
  pb: string | null;
}
