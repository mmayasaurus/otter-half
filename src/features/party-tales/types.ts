// The shapes of a tale, of the votes on it, and of what is stored about it (spec 4.1, 4.2 and 5).

export type ChoiceId = 'a' | 'b' | 'c';
export type Seat = 'a' | 'b';
export type Air = 'day' | 'dusk' | 'night' | 'storm' | 'indoors' | 'dream';
export type Tone = 'cozy' | 'triumphant' | 'bittersweet' | 'absurd' | 'spooky-sweet' | 'quiet';
export type StopKind = 'fork' | 'split';
export type How = 'sync' | 'easy' | 'drift' | 'compromise' | 'tide';

export interface Half {
  text: string;
  gists: [plain: string, dramatic: string];
}

export interface Choice {
  id: ChoiceId;
  /** What you would do: "Open the pantry". */
  label: string;
  to: string;
  /** Past tense, for the book: "opened the pantry". */
  did: string;
}

export interface TaleEnding {
  id: string;
  title: string;
  tone: Tone;
  glyph: string;
  line: string;
  ask: string;
}

export interface TaleNode {
  id: string;
  /** One to three paragraphs. `{a}` and `{b}` stand for the reader in that seat. */
  text: string[];
  /** Carries on from the page before when absent. */
  air?: Air;
  // Exactly one of next | choices | ending.
  next?: string;
  /** Only together with `next`. Read a half through `visibleHalf` (logic/text.ts), nowhere else. */
  split?: { a: Half; b: Half };
  choices?: Choice[];
  /** Only on a fork with exactly two choices. */
  compromise?: { to: string; line: string };
  ending?: TaleEnding;
}

export interface Tale {
  id: string;
  /** Bumped for wording fixes. The structure of a shipped tale never changes. */
  rev: number;
  start: string;
  nodes: TaleNode[];
}

export type StopAnswer =
  | { n: string; v: ChoiceId | 'easy' }
  | { n: string; s: 'told' }
  | { n: string; s: 0 | 1 }
  | { n: string; s: 'say'; text: string };

/** What both seats sealed at one stop. */
export interface Pair {
  a: StopAnswer | null;
  b: StopAnswer | null;
}

export interface ResolvedStop {
  slot: number;
  page: number;
  kind: StopKind;
  how?: How;
  pick?: ChoiceId;
}

export interface OpenStop {
  slot: number;
  page: number;
  kind: StopKind;
}

export interface Walk {
  /** Node ids from the start to the open stop or the ending: `path[p]` is page p. */
  path: string[];
  stops: ResolvedStop[];
  open?: OpenStop;
  /** The ending's id, once it is reached. */
  ending?: string;
  /** Who holds the tide now. */
  tide: Seat;
}

export interface TaleConfig {
  taleId: string;
  rev: number;
  creatorSeat: Seat;
  tide: Seat;
}

/** `party-tales.runs/<sessionId>`: shared, one for each finished tale. */
export interface Run {
  taleId: string;
  rev: number;
  endingId: string;
  /** Member ids by seat. */
  a: string;
  b: string;
  path: string[];
  stops: RunStop[];
  /** The member who holds the tide in the next tale. */
  tideNext: string;
  at: number;
}

export interface RunStop {
  n: string;
  how?: How;
  pick?: ChoiceId;
  a: StopAnswer;
  b: StopAnswer;
}

export type RunRecord = Run & { id: string };

/** `party-tales.places/<sessionId>.<memberId>`: private. */
export interface Place {
  sid: string;
  /** My page index. Only grows. */
  p: number;
  /** How many stops' reveals I have seen. */
  shown: number;
}

/** `party-tales.solo/<runId>`: private. */
export interface SoloRun {
  taleId: string;
  rev: number;
  seat: Seat;
  seed: string;
  /** Mine, by slot. Barnacle's are recomputed from the seed. */
  answers: StopAnswer[];
  p: number;
  shown: number;
  endingId?: string;
  at?: number;
}

export type SoloRecord = SoloRun & { id: string };

/** The metadata of a tale, eager and small: the tale itself is loaded when it is opened. */
export interface TaleMeta {
  /** The blurb, at most 120 characters. */
  text: string;
  title: string;
  slug: string;
  cover: CoverId;
  note?: string;
  endings: number;
  maxStops: number;
  /** Fewest and most words on any path. */
  words: [min: number, max: number];
}

export type CoverId = 'marmalade' | 'gull' | 'cafe' | 'ghost' | 'sock' | 'van';
export type TextSize = 's' | 'm' | 'l';
