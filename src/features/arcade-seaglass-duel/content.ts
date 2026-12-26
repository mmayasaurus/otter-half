// Every line the game says (spec 6). Warm, short, never blaming a swap. "Pieces" is the word for scored tiles.
import type { ComfortLevel, HowToStep } from '@/kits/arcade-kit';
import { SG_GLASS, SG_HOWTO, type MoveTally } from '@/kits/arcade-seaglass-kit';
import { HEAD_START, HINT_MS, MAX_ROUNDS, SWAPS_PER_TURN, TARGET, TIDE_MOVES } from './rules/constants';
import type { DuelOver, Pair } from './rules/duel';

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
export const pieces = (n: number): string => plural(n, 'piece');
export const headStartWords = (): string => pieces(HEAD_START);
const s = (name: string): string => (/s$/i.test(name) ? `${name}'` : `${name}'s`);
export const possessive = s;
/** "the otter" at the start of a sentence. */
const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const points = (n: number): string => n.toLocaleString('en-US');

export const glassNames = (colours: readonly number[]): string => colours.map((g) => SG_GLASS[g]).join(', ');

// ---------------------------------------------------------------- how to play

const headStartStep = HEAD_START > 0 ? ` Whoever plays second starts ${headStartWords()} up.` : '';

export const HOW_TO: HowToStep[] = [
  { title: 'Three colours are yours', body: "The tide deals three glass colours to each of you. Yours wear a solid rim, your partner's a dashed one." },
  { title: 'Every piece pays its owner', body: "Whoever lines them up, cleared glass fills its owner's tide. Clear their coral and their tide rises." },
  { title: 'Two swaps, then pass', body: "Make two swaps and the board is theirs. They'll watch your turn play back before taking their own." },
  { title: 'Waves pay everyone', body: 'A Wave or a Whirlpool sweeps up every colour in its path, and each piece still goes to its owner.' },
  { title: 'The current turns with the round', body: "After both of you have played, the marked row drifts one step. Plan for the water you'll get back." },
  {
    title: `First tide to ${TARGET}`,
    body: `Reach ${TARGET} pieces by the end of a turn and the knot is yours. After ${MAX_ROUNDS} rounds the higher tide takes it; level tides share it.${headStartStep}`,
  },
  // Swapping, Wave, Whirlpool, Moonstone and the current. Sand, barnacles, kelp and anchors never wash up here.
  ...SG_HOWTO.slice(0, 5),
];

export const TIDE_HOWTO: HowToStep[] = [
  { title: 'Same starting tide', body: 'You both begin on the identical board. After your first swaps your pools go their own ways.' },
  { title: `${TIDE_MOVES} swaps`, body: 'Chains multiply your score. Plan around the drifting row.' },
  { title: "Sealed until you've both dipped", body: 'Neither score shows until both are in. Then you open them together.' },
  ...SG_HOWTO.slice(0, 5),
];

// ---------------------------------------------------------------- comfort

const OTTER_PLAYS: Record<ComfortLevel, string> = {
  calm: 'The practice otter plays loosely',
  rolling: 'The practice otter plays a steady game',
  choppy: 'The practice otter plays sharp',
};

export function describeComfort(level: ComfortLevel): string[] {
  const wait = HINT_MS[level];
  return [
    wait === null ? 'No hints' : `A hint ripples after ${wait / 1000} quiet seconds`,
    OTTER_PLAYS[level],
    'Scoring is the same for everyone',
  ];
}

// ---------------------------------------------------------------- modes, start sheet, deal

export const lobby = {
  pass: 'Pass the Board',
  passBlurb: 'Three colours each, one board. Two swaps, then pass it on.',
  passRunning: (round: number, mine: number, name: string, theirs: number) => `Round ${round} of ${MAX_ROUNDS} · you ${mine}, ${name} ${theirs}`,
  yourTurn: 'Your turn',
  tide: 'Same Tide',
  tideBlurb: `Same starting tide, ${TIDE_MOVES} swaps each, scores sealed until you have both dipped.`,
  practice: 'Practice with the otter',
  practiceBlurb: 'A full match against a practice otter. It follows your comfort level.',
  practiceRunning: (round: number, mine: number, theirs: number) => `Round ${round} of ${MAX_ROUNDS} · you ${mine}, the otter ${theirs}`,
  all: 'All matches',
  allHint: 'Boards in play, past knots and practice',
  sendTitle: (name: string) => `Send ${name} a fresh tide`,
  sendHint: `You each get ${TIDE_MOVES} swaps from the same start.`,
} as const;

export const startSheet = {
  title: 'A fresh tide',
  iOpen: (name: string) => `You open this one.${HEAD_START > 0 ? ` ${name} begins ${headStartWords()} up.` : ''}`,
  theyOpen: (name: string) => `${name} ${HEAD_START > 0 ? `opens this one. You begin ${headStartWords()} up.` : 'opens this one.'}`,
  rules: ['3 colours each', `${SWAPS_PER_TURN} swaps a turn`, `First tide to ${TARGET}`],
  dealt: 'The colours are dealt when the board opens.',
  go: 'Deal the colours',
  practice: 'Practice with the otter instead',
  practiceOnly: 'Practice with the otter',
  alone: 'Pass the Board takes two. Until your partner is aboard, the otter is happy to sit in.',
} as const;

export const deal = {
  title: 'The tide has dealt.',
  mine: 'Yours',
  theirs: (name: string) => cap(s(name)),
  rule: 'Every piece pays its owner, whoever lines it up.',
  solid: 'solid rim',
  dashed: 'dashed rim',
  go: 'Got it',
} as const;

// ---------------------------------------------------------------- the turn strip

const swapsText = (n: number): string => (n === 1 ? '1 swap left' : `Your turn · ${n} swaps`);

export const strip = {
  round: (n: number) => (n >= MAX_ROUNDS ? 'Last round' : `Round ${n} of ${MAX_ROUNDS}`),
  mine: swapsText,
  watching: (name: string, n: number, of: number) => `${cap(s(name))} turn · swap ${n} of ${of}`,
  here: (name: string) => `${name} is here, choosing…`,
  away: (name: string) => `${cap(s(name))} turn. We'll let you know.`,
  otter: 'The otter is thinking…',
  sending: 'Sending…',
  offline: 'Swaps need a connection. A Same Tide dip works offline.',
  shore: 'Watching from the shore.',
  settling: 'The glass settles…',
  calledOff: 'This board was put away early. No knot, no fuss.',
  subtitle: 'Pass the Board',
  skip: 'Skip',
  replay: (name: string) => `Replay ${s(name)} turn`,
  first: 'Your colours wear the solid rim.',
  lastRound: 'The higher tide takes it after this round.',
} as const;

// ---------------------------------------------------------------- after a swap

/** A swap of mine that washed 4 or more to the other side. */
export const GIFTS_MINE: ReadonlyArray<(n: number, name: string) => string> = [
  (n, name) => `That one washed ${n} ${s(name)} way.`,
  (n, name) => `A generous tide: ${n} for ${name}.`,
  (n, name) => `The sea shares. ${n} to ${name}.`,
  (n, name) => `${n} drift over to ${name}. Good neighbours, you two.`,
  (n, name) => `${cap(name)} thanks you for the ${n}.`,
];
/** A swap of theirs that washed 4 or more to me. */
export const GIFTS_THEIRS: ReadonlyArray<(n: number, name: string) => string> = [
  (n, name) => `${cap(s(name))} swap washed ${n} your way.`,
  (n) => `A gift on the tide: ${n} for you.`,
  (n, name) => `${n} from ${name}, with love from the current.`,
  (n, name) => `${cap(name)} stirred up ${n} of yours.`,
  (n) => `The sea shares. ${n} to you.`,
];

export function giftLine(lines: typeof GIFTS_MINE, n: number, name: string, roll: number): string {
  return lines[Math.min(lines.length - 1, Math.floor(roll * lines.length))](n, name);
}

/** A meter passed a mark on this swap; null when nothing is worth saying. */
export function milestoneLine(before: number, after: number, mine: boolean, name: string): string | null {
  const passed = (mark: number): boolean => before < mark && after >= mark;
  const left = TARGET - after;
  if (left <= 0) return passed(TARGET) ? (mine ? 'Your tide is over the rocks!' : `${cap(s(name))} tide is over the rocks!`) : null;
  if (passed(TARGET - 10)) return mine ? `${left} to go.` : `${cap(name)} is ${left} from the top.`;
  if (passed(40)) return mine ? 'Two thirds up the rocks.' : `${cap(s(name))} tide passes 40.`;
  if (passed(20)) return mine ? 'Your tide passes 20.' : `${cap(s(name))} tide passes 20.`;
  return null;
}

// ---------------------------------------------------------------- the end

export interface ResultNames {
  /** By seat; "the otter" for the practice opponent. */
  names: [string, string];
  mySeat: 0 | 1 | null;
  practice: boolean;
}

/** One line, the same on both phones of a partner match. */
export function resultLine(over: DuelOver, meters: Pair, who: ResultNames): string {
  const high = Math.max(...meters);
  const low = Math.min(...meters);
  if (who.practice) {
    if (over.winner === 'draw') return `Level with the otter at ${high}.`;
    if (who.mySeat === null) return `${cap(s(who.names[over.winner]))} tide is higher, ${high} to ${low}.`;
    return over.winner === who.mySeat ? `Your tide wins, ${high} to ${low}.` : `The otter's tide wins, ${high} to ${low}. Good practice.`;
  }
  if (over.winner === 'draw') return `Dead heat at ${high}. The rope stays put.`;
  const name = who.names[over.winner];
  if (over.reason === 'rounds') return `Twelve rounds done. ${s(name)} tide is higher, ${high} to ${low}.`;
  return `${name} takes the knot, ${high} to ${low}.`;
}

export const result = {
  resigned: (name: string) => `${name} let this one drift. No knot this time.`,
  resignedPractice: 'This one drifted off early. The otter waves.',
  rounds: 'Rounds',
  washedMine: 'Washed your way',
  washedTheirs: 'Washed their way',
  best: 'Best swap',
  shells: 'Same Shells for you both.',
  practice: "Practice tides don't move the rope.",
} as const;

// ---------------------------------------------------------------- Same Tide

const splashFacts = (index: number, t: Pick<MoveTally, 'chains' | 'cleared' | 'points'>): string =>
  `swap ${index + 1}${t.chains > 1 ? ` · chain ×${t.chains}` : ''} · ${pieces(t.cleared.length)} · ${points(t.points)} points`;

export const tide = {
  title: 'Same Tide',
  mySplash: (index: number, t: Pick<MoveTally, 'chains' | 'cleared' | 'points'>) => `Your biggest splash: ${splashFacts(index, t)}`,
  theirSplash: (name: string, index: number, t: Pick<MoveTally, 'chains' | 'cleared' | 'points'>) => `${s(name)} biggest splash: ${splashFacts(index, t)}`,
  noSplash: (name: string | null) => (name ? `${s(name)} splash is still drifting in.` : 'Your splash is on another phone of yours.'),
  panel: 'Biggest splash',
  watch: 'Watch it',
  again: 'Watch again',
  yours: 'Yours',
  whose: 'Whose splash?',
  fresh: 'Dip a fresh tide',
  back: 'Back',
  chain: 'Longest chain',
  pieces: 'Pieces',
  splash: 'Best splash',
} as const;

// ---------------------------------------------------------------- notices, settings, small buttons

export const notice = {
  newer: 'This board was started on a newer tide. Refresh to keep playing.',
  refresh: 'Refresh',
  older: "The tide tables changed under this board, so it can't go on. Start a fresh one whenever you like.",
  fresh: 'A fresh tide',
  missing: 'This board has drifted out of sight.',
  missingOffline: 'It is not on this phone yet, and you are offline. Try again when you are back.',
  missingHint: 'It was put away a while ago, or the link is from another tide.',
  back: 'Back to Tug of Tides',
  noStart: 'That board would not float just now. Try once more.',
} as const;

export const settingsCopy = {
  replays: "Replay partner's turn",
  replaysHint: 'Watch their two swaps before yours. Off: you go straight to the board.',
} as const;

export const suggest = { tide: 'Dip a Same Tide', practice: 'Practice' } as const;

export const resign = {
  label: 'Let it drift',
  title: 'Let this board drift?',
  body: (name: string, practice: boolean) =>
    practice ? 'The match ends here. The otter takes no offence.' : `Your record gives this one to ${name}. The rope stays where it is.`,
} as const;

// ---------------------------------------------------------------- for screen readers

export const spoken = {
  mine: (n: number, colours: readonly number[]) => `Your tide: ${n} of ${TARGET} pieces. Your colours: ${glassNames(colours)}.`,
  theirs: (name: string, n: number, colours: readonly number[]) => `${cap(s(name))} tide: ${n} of ${TARGET} pieces. ${cap(s(name))} colours: ${glassNames(colours)}.`,
  /** One line after a watched turn: what each side gained. */
  turn: (name: string, theirs: number, mine: number) => `${cap(name)} swapped twice. ${pieces(theirs)} for ${name}, ${mine} for you.`,
  mySwap: (mine: number, theirs: number, name: string) => `${pieces(mine)} for you, ${theirs} for ${name}.`,
  status: (round: number, line: string) => `${strip.round(round)}. ${line.replace(' · ', ', ')}.`,
  drawer: 'Match settings',
} as const;
