// The documents of spec 5, and the plain shapes the rules work on.
export type MemberId = string;
export type Style = 'clash' | 'net';
export type Clock = 75 | 120 | 0;
export type PackId = 'everyday' | 'food' | 'out' | 'cozy' | 'silly' | 'words' | 'us';
export type RoundNo = 1 | 2 | 3;
export type RoundKey = '1' | '2' | '3';
export type Verdict = 'ok' | 'really';
export type Verdicts = Readonly<Record<string, Verdict>>;

export interface CatEntry {
  id: string;
  text: string;
  pack: PackId | 'custom';
}
export interface RoundDef {
  letter: string;
  cats: CatEntry[];
}

/** games / <gameId> · shared · status changes only through compare-and-set */
export interface GameDoc {
  v: number;
  style: Style;
  secs: Clock;
  by: MemberId;
  at: number;
  /** Creator first. */
  players: [MemberId, MemberId];
  seed: number;
  contentVersion: number;
  packs: PackId[];
  custom: boolean;
  home: boolean;
  rounds: RoundDef[];
  status: 'open' | 'done' | 'dropped';
  final?: GameFinal;
  doneAt?: number;
  droppedBy?: MemberId;
  droppedAt?: number;
}

export type Tier = 0 | 1 | 2 | 3 | 4;
export interface GameFinal {
  totals: Record<MemberId, number>;
  byRound: Record<MemberId, number>[];
  matches: number;
  /** Round numbers with six matches. */
  sweeps: number[];
  /** "Really?"s each member made that were still standing when the cast was wrapped up. */
  reallys: Record<MemberId, number>;
  appeals: Record<MemberId, number>;
  winner: MemberId | 'draw' | null;
  tier?: Tier;
}

/** One partner's six answers, sealed until both nets of the round exist. */
export interface NetResult {
  a: string[];
  ms: number;
  n: number;
}

/** runs / <gameId>.<n>.<memberId> · PRIVATE · deleted once the net is in */
export interface RunDoc {
  v: 1;
  game: string;
  round: number;
  startedAt: number;
  /** 0 = no clock. */
  endsAt: number;
  draft: string[];
  at: number;
}

export interface Appeal {
  /** 0 to 5, or -1 = let them go. */
  cat: number;
  note?: string;
  at: number;
}

/** sheets / <gameId>.<memberId> · shared · written only by that member */
export interface SheetDoc {
  v: 1;
  game: string;
  by: MemberId;
  played?: Partial<Record<RoundKey, number>>;
  verdicts?: Partial<Record<RoundKey, Record<string, Verdict>>>;
  judged?: Partial<Record<RoundKey, number>>;
  appeals?: Partial<Record<RoundKey, Appeal>>;
  weighed?: number;
}

export interface Mark {
  state: 'same' | 'split';
  by: MemberId;
  at: number;
  undoneBy?: MemberId;
  undoneAt?: number;
}
/** marks / <gameId> · shared · one key '<n>.<cat>' per category */
export interface MarksDoc {
  v: 1;
  m: Record<string, Mark>;
}

/** stars / <gameId>.<n>.<cat>.<authorId> · shared */
export interface StarDoc {
  v: 1;
  game: string;
  round: number;
  cat: number;
  catText: string;
  letter: string;
  answer: string;
  author: MemberId;
  by: MemberId;
  at: number;
  posted?: number;
}

/** cats / <id> · shared */
export interface CustomCatDoc {
  v: 1;
  text: string;
  by: MemberId;
  at: number;
  on: boolean;
  editedAt?: number;
}

export interface Setup {
  style: Style;
  secs: Clock;
}

/** What one partner has done in one round, as far as this phone may know it. */
export interface Side {
  played: boolean;
  /** Six answers; null while they cannot be read on this phone. */
  net: readonly string[] | null;
  /** My verdicts are on my partner's answers. */
  verdicts: Verdicts;
  judged: boolean;
  appeal?: Appeal;
}

/** Everything the rules need to know about one round. */
export interface RoundFacts {
  n: RoundNo;
  letter: string;
  sides: Readonly<Record<MemberId, Side>>;
  /** By category index. */
  marks: Readonly<Record<number, Mark>>;
}
