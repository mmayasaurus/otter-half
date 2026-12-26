// Public types of the Prompt Kit (spec section 3.1, 3.4, 3.5). Pure: imports nothing.

export type MemberId = string;                       // = Member['id'] from @/core/sdk
export type LocalDay = string;                       // 'YYYY-MM-DD', from day.today()
export type PromptWho = MemberId | 'both';           // structurally the same as us-common-kit's Who

export type Depth = 1 | 2 | 3 | 4;                   // Splash, Wade, Swim, Dive
export type DialDepth = 1 | 2 | 3;                   // a dial never points at Dive
export type AnswerForm = 'text' | 'pick-one' | 'pick-many' | 'this-or-that' | 'slider' | 'emoji' | 'finish' | 'photo';
export type TopicTag = 'family' | 'money' | 'kids' | 'faith' | 'health' | 'intimacy' | 'work' | 'future' | 'home';
export type PackKind = 'daily' | 'deck' | 'check-in' | 'memory';
export type Setting = 'any' | 'apart' | 'same-room';

export interface Prompt {
  id: string;                    // '<pack prefix>-<3 digits>', e.g. 'ds-017'; custom: 'cu.<docId>'
  text: string;                  // may contain the tokens {partner}, {me}, {memory}
  why?: string;                  // one hedged line; required when depth >= 3
  depth: Depth;
  form: AnswerForm;
  options?: string[];            // pick-one 3-5, pick-many 4-8, this-or-that exactly 2, emoji 6-12 (optional palette)
  slider?: { left: string; right: string };
  topics: TopicTag[];            // 0-2 tags
  pack: string;                  // pack id; 'custom' for couple-written
  secs: number;                  // estimated seconds for one person to answer
  apartOk: boolean;
  sameRoomOk: boolean;
  askMore: string[];             // 2-3 follow-up chips for the reader
  guessable?: boolean;           // partner may predict first; only pick-one, this-or-that, slider
  echoable?: boolean;            // may resurface as "still true?"; only depth <= 2
  closer?: boolean;              // works as a surfacing card: light or appreciative, depth <= 2, secs <= 60
}

export interface Pack {
  id: string;
  kind: PackKind;
  title: string;
  blurb: string;
  emoji: string;
  depths: [Depth, Depth];        // lowest and highest depth in the pack
  count: number;
  needs?: TopicTag;              // every prompt in a `needs` pack carries that tag
}

export type AnswerValue =
  | { form: 'text'; text: string }
  | { form: 'finish'; text: string }                        // the completion only; the stem is prompt.text
  | { form: 'pick-one'; pick: number; note?: string }        // index into options
  | { form: 'pick-many'; picks: number[]; note?: string }    // 1-3 indexes, ascending
  | { form: 'this-or-that'; pick: 0 | 1; note?: string }
  | { form: 'slider'; at: number; note?: string }            // integer 0-100
  | { form: 'emoji'; emoji: string[]; note?: string }        // 1-3 emoji
  | { form: 'echo'; still: 'yes' | 'mostly' | 'changed'; note?: string }
  | { form: 'photo'; blob: string; caption?: string };       // reserved; not produced in v1

// ── dealing ──────────────────────────────────────────────────────────────────

export interface EchoSource { promptId: string; day: LocalDay; prompt?: Prompt }

export interface DealOptions {
  seed: string;                                  // `${spaceId}:${raftDay}` for a daily card, or a session id
  kind?: PackKind;
  packs?: string[];                              // one of kind / packs is required
  maxDepth: Depth;                               // the feature's ceiling; consent can only lower it
  setting?: Setting;                             // default 'any'. `apart: true` is accepted as an alias for 'apart'
  apart?: boolean;
  forms?: AnswerForm[];                          // default FORMS_V1
  exclude?: string[];                            // prompt ids never to deal here
  vars?: { memory?: string };                    // unlocks prompts whose text uses {memory}
  avoidForm?: AnswerForm;                        // soft: prefer a different form (e.g. yesterday's)
  mix?: { custom?: boolean; echoFrom?: EchoSource[] };   // daily lanes, spec section 4.6; sessions: custom, section 4.7
  markOnDeal?: boolean;                          // default true. false: a card counts as shown once markShown() says so
}
export interface SessionOptions extends DealOptions { minutes: 5 | 10 | 15 | 25; dive?: boolean }

export interface DealRef { scope: string; day: LocalDay; n?: string }

export type CardRole = 'warm-up' | 'deeper' | 'surfacing';
export type CardSource = 'pack' | 'custom' | 'echo';

/** What a deal document stores for one card (spec section 5.1). */
export interface DealtCardData {
  prompt: Prompt;
  source: CardSource;
  role?: CardRole;
  askedBy?: MemberId;
  askedFor?: PromptWho;
  echoOf?: { day: LocalDay };
  vars?: { memory?: string };
}

export interface DealtCard {
  index: number;
  prompt: Prompt;                                // full snapshot: renders without content loaded, survives edits
  source: CardSource;
  role?: CardRole;                               // sessions only
  askedBy?: MemberId;
  askedFor?: PromptWho;                          // custom
  echoOf?: { day: LocalDay };                    // echo: the day of the original answers
  vars?: { memory?: string };
  at: number;                                    // when this card became current
  held: boolean;                                 // an answer is sealed against it: no more swaps
  veiled: boolean;                               // this phone only: fails allowedForMe and cannot be swapped
  veiledFor?: 'topic' | 'depth' | 'retired';     // only while veiled: which of my rules covers it
  swapsLeft: number;                             // manual swaps left for this card (0-3); show the button only if > 0
}

export interface Deal {
  slot: string;
  status: 'loading' | 'idle' | 'ready' | 'empty';   // idle: nothing dealt yet and no options were given
  cards: DealtCard[];
  depth: Depth;                                  // "today's depth": the cap this deal was made with
  recycled: boolean;                             // the pool ran dry and old cards came back
  offline?: true;                                // only while 'loading': the cards could not be fetched yet
  swap(index: number): 'swapped' | 'held' | 'none-left';
  retire(index: number): void;                   // "not for us": never again, and swapped now if not held
  hold(index: number): void;                     // call when MY answer to this card is sealed or sent
  release(index: number): void;                  // call if I unsend before the reveal
  isCurrent(index: number, promptId: string): boolean;   // false => my answer is an orphan (spec section 4.9)
  surfaceFrom(index: number): void;              // swap every later card deeper than Wade for a light one
  unveil(index: number): void;                   // this phone only: show a veiled card anyway
  markShown(index: number): void;                // for deals with markOnDeal: false. Safe to repeat, from either phone
}

// ── couple-written prompts ───────────────────────────────────────────────────

export interface CustomPrompt {
  id: string;
  text: string;
  by: MemberId;
  for: PromptWho;
  depth: DialDepth;
  topics: TopicTag[];
  createdAt: number;
  usedAt?: number;
  usedSlot?: string;
  passedAt?: number;
}

/** What the pure dealer sees (spec section 5.3). Gathered from the cache by the hooks. */
export interface DealInput {
  now: number;
  today: LocalDay;
  spaceId: string;
  firstWeekEnds?: LocalDay;
  effective: DialDepth;
  topicsOn: TopicTag[];
  myMutes: TopicTag[];
  seen: Record<string, { at: number; kind: 'shown' | 'passed' }>;
  retired: string[];
  custom: CustomPrompt[];
  diveAgreed: boolean;
}

export const ALL_TOPICS: TopicTag[] = ['family', 'money', 'kids', 'faith', 'health', 'intimacy', 'work', 'future', 'home'];
export const ALL_FORMS: AnswerForm[] = ['text', 'pick-one', 'pick-many', 'this-or-that', 'slider', 'emoji', 'finish', 'photo'];
