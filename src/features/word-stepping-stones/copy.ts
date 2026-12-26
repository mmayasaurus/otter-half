// Everything Stepping Stones says (spec 6). Tone: warm, brief, a little dry; the otter is on your side.
import { hashSeed } from '@/kits/word-kit';
import type { EarsRead, Grade, PlayTier, VersusOutcome } from './rules';
import type { PairCheck } from './generate';

type Vars = Record<string, string | number>;
/** The names between braces in a text, so that a forgotten one is a type error and not a "{p}" on somebody's screen. */
type Holes<S extends string> = S extends `${string}{${infer K}}${infer Rest}` ? K | Holes<Rest> : never;
type Filled<S extends string> = [Holes<S>] extends [never] ? [vars?: Vars] : [vars: Record<Holes<S>, string | number>];

/** Replaces {name} placeholders. */
export const fill = <S extends string>(text: S, ...[vars = {}]: Filled<S>): string =>
  text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String((vars as Vars)[key]) : whole));

/** One line of a deck: the same on both phones and at every visit. */
export const pickLine = (seed: string, deck: readonly string[]): string => deck[hashSeed(seed) % deck.length];

export const up = (word: string): string => word.toUpperCase();
export const banks = (x: { start: string; target: string }): string => `${up(x.start)} → ${up(x.target)}`;
export const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;
export const stepsPar = (steps: number, par: number): string => `${count(steps, 'step')} · par ${par}`;
/** "Sam's", and "Iris'" for names that end in s. */
export const owns = (name: string): string => (/s$/i.test(name) ? `${name}'` : `${name}'s`);

export const GRADE_NAME: Record<Grade, string> = {
  dry: 'Dry paws', damp: 'Damp toes', splashy: 'Splashy', soggy: 'Soggy, but across', swam: 'Swam for it',
};
export const GRADE_LINES: Record<Grade, readonly string[]> = {
  dry: [
    'Not a single wet whisker.',
    'Par. The otter is taking notes.',
    'Bone dry. The stream barely noticed you.',
    'Every stone in the right place. Show-off.',
  ],
  damp: [
    'One wobbly stone, nothing serious.',
    'A toe went in. The water says hello.',
    'Nearly dry. The sun will do the rest.',
    'Just enough splash to prove you were there.',
  ],
  splashy: [
    'You took the scenic route. The view was nice.',
    'More stones, more stories.',
    'A few detours. The minnows enjoyed the company.',
    'Wet to the knees and rather pleased about it.',
  ],
  soggy: [
    'Across is across. Towels are on the far bank.',
    'You have now met every stone in the stream.',
    'Dripping, triumphant, slightly lost. Well done.',
    'The long way round is still a way over.',
  ],
  swam: [
    'Sometimes the stream wins. The otter swam it too.',
    'No bridge today. Good water, though.',
    'You swam the rest. Nobody checks for stones underwater.',
    'The banks will still be there tomorrow.',
  ],
};

export const EARS_LINES: Record<EarsRead, readonly string[]> = {
  warmer: ["Ears up. That's closer.", 'Warmer.', 'Yes, that way. Warmer.', 'Ears right up. Warmer.'],
  colder: ['Ears flat. Further off.', 'Colder. No harm done.', 'Hm. Colder.', 'Colder. The far bank just shuffled back.'],
  same: ['About the same.', 'Sideways. About the same.', 'Neither here nor there. About the same.', 'Level ears. About the same.'],
  lost: [
    'No trail the otter knows from here. Step back, or trust yourself.',
    'The otter tilts its head. New water, this.',
    'Uncharted stone. The otter can only shrug.',
    'No scent of a path from here. You may know better.',
  ],
};
export const ONE_HOP = 'So close. One hop to go.';

type VerdictKey = 'steps-me' | 'steps-them' | 'time-me' | 'time-them' | 'crossed-me' | 'crossed-them' | 'in-step' | 'both-swam';
export const VERDICTS: Record<VerdictKey, readonly string[]> = {
  'steps-me': ['You by {n}. Light on your paws.', 'You, with {n} to spare. Do be gracious.', 'You crossed {n} shorter. {name} wants to see your map.'],
  'steps-them': ['{name} by {n}. Rematch?', '{name} found the shorter way, by {n}.', '{name} by {n}. You saw more of the stream.'],
  'time-me': ['Same steps. You by a whisker ({gap}).', 'Step for step, and you were {gap} quicker.', 'Dead level on stones. Your paws were faster by {gap}.'],
  'time-them': ['Same steps. {name} by a whisker ({gap}).', 'Step for step, and {name} was {gap} quicker.', 'Dead level on stones. {name} was faster by {gap}.'],
  'crossed-me': ['You made it across. {name} got a swim out of it.', 'You kept your paws dry. {name} went for a dip.', 'Yours. {name} is wringing out a tail.'],
  'crossed-them': ['{name} made it across. You got a swim out of it.', '{name} is on the far bank, waving a towel.', '{name} found the stones. You found the water.'],
  'in-step': ['In step! Neither a stone ahead. The otters are holding paws.', 'In step. One stream, two otters, one pace.', 'Level all the way over. In step!'],
  'both-swam': ['Two swimmers, no stones. The stream takes this one.', 'Nobody crossed, everybody got wet. Call it a swim.', 'Both of you, in the water. At least there was company.'],
};
export function verdictLine(roundId: string, o: VersusOutcome, partner: string): string {
  const key: VerdictKey = o.kind === 'win' ? `${o.how}-${o.winner}` : o.kind;
  const margin = o.kind === 'win' ? o.margin : 0;
  return fill(pickLine(`${roundId}.${o.kind}`, VERDICTS[key]), {
    name: partner, n: count(margin, 'step'), gap: `${Math.round(margin / 1000)} s`,
  });
}
/** The chip in the history. */
export function outcomeChip(o: VersusOutcome, partner: string): string {
  if (o.kind === 'in-step') return 'In step';
  if (o.kind === 'both-swam') return 'Two swimmers';
  const who = o.winner === 'me' ? 'You' : partner;
  return o.how === 'steps' ? `${who} by ${o.margin}` : o.how === 'time' ? `${who} by a whisker` : `${who} got across`;
}

export const TIER_NAME: Record<PlayTier, string> = { short: 'Short hop', middle: 'Middle', long: 'Long way' };
export const TIER_HINT: Record<PlayTier, string> = { short: 'par about 3', middle: 'par about 4 to 5', long: 'par about 6 to 7' };

export const HOW_TO: readonly string[] = [
  "Change one letter to make a new word. That's a stone.",
  'Keep laying stones until you reach the word on the far bank.',
  'Every stone is a step. So is stepping back. Fewer steps is better; par is the fewest possible.',
  "Stuck? Turn on the otter's ears: up means warmer, flat means colder.",
  'Cross together in a Relay, race in secret in Versus, or practise alone.',
];

export function pairLine(check: PairCheck): string {
  switch (check.kind) {
    case 'incomplete': return 'Two words, same length.';
    case 'unknown': return `${up(check.word)} isn't in our dictionary.`;
    case 'same': return 'Those are the same bank.';
    case 'no-way': return 'No way across between these two. Try another far bank?';
    case 'one-hop': return 'One hop. Too easy to be a crossing.';
    case 'ok': return `Crossable. Par ${check.par}.`;
    case 'long': return `Crossable, and a long swim: par ${check.par}.`;
    case 'too-far': return `Par ${check.par} is further than any otter should paddle. Pick a nearer bank.`;
  }
}

const TEXT = {
  title: 'Stepping Stones',
  tagline: 'One letter at a time, all the way across.',
  // board
  repeat: 'Already a stone. Step back instead.',
  noSlot: 'Tap the letter you want to change.',
  capNear: '{n} before the tide comes in',
  capHit: "The tide's in. Everyone swims the rest.",
  theirBank: "That's {ps} bank. Meet them on the stones.",
  needsNet: 'This one needs a connection. Your stone is safe here until then.',
  layStone: 'Lay stone',
  stepBack: 'Step back',
  swim: 'Swim for it',
  swimAsk: 'Swim the rest?',
  swimBody: 'You will see a way across. This crossing ends here.',
  keepGoing: 'Keep going',
  ears: "Otter's ears: warmer or colder",
  earsOn: 'Ears on. Lay a stone and listen.',
  dictLoading: 'Fetching the dictionary…',
  dictError: 'The dictionary has not washed in yet. Connect once and it stays on this phone.',
  // relay
  yourStone: 'Your stone.',
  theirStone: "{ps} stone. They'll get to it.",
  laid: '{p} laid {w}.',
  netBack: 'Back online. Lay it whenever you like.',
  steppedBack: '{p} stepped back.',
  tossedToYou: '{p} tossed it to you.',
  toss: 'Toss it back',
  tossed: 'Tossed to {p}. No step counted.',
  // finish
  otterRoute: "The otter's crossing",
  underPar: "Under par! You know a word the otter doesn't.",
  noteLead: '{p} tucked a note under the last stone:',
  noteLater: "{ps} note floats over as soon as their phone is next awake.",
  back: 'Back to the stream',
  // versus
  secret: 'The banks appear when you start.',
  sealed: 'Sealed until {p} crosses',
  putAway: 'Put this one away',
  putAwayNote: 'Put away before {p} crossed.',
  putAwayOnYou: '{p} put this one away before you got across.',
  // meet
  outOfStones: "You're out of stones. {p} can still reach you.",
  meetOffline: "That should do it. Confirming when you're back online.",
  // gifts
  useStone: 'Use {ps} stone',
  giftLaid: '{ps} stone: {w}.',
  giftStuck: "Even a gift can't land here. Step back first.",
  asked: '{p} knows. A stone may come sailing over.',
  stoneSent: 'A stone is on its way to {p}.',
  // lobby
  noCrossings: 'No crossings yet. The stream is waiting.',
  pickWay: 'Pick a way across.',
  revealReady: 'The reveal is ready',
  nudge: 'Give a nudge',
  nudged: 'A small splash went over to {p}.',
  relayFull: 'Three relays on the go. Finish one first.',
  versusFull: 'Three sealed rounds waiting. Cross one first.',
  meetFull: 'Two meets under way.',
  mailFull: '{p} has five of yours to cross already.',
  gone: 'This crossing has washed away',
  sent: "Sent. {p} crosses when they're ready.",
} as const;

export type TextKey = keyof typeof TEXT;
export const t = <K extends TextKey>(key: K, ...vars: Filled<(typeof TEXT)[K]>): string => fill(TEXT[key], ...vars);

/** The feed and the inbox (spec 7.2 and 7.3). Feed lines are predicates without a full stop. */
export const NOTICE = {
  versus: { title: 'A Versus crossing is waiting', body: '{n} letters, par {par}. Cross whenever.' },
  reveal: { title: 'The reveal is ready', body: 'Both routes are in.' },
  meet: { title: '{me} is waiting on the other bank', body: 'Meet in the middle: {n} letters, par {par}.' },
  met: { title: 'You met in the middle!', body: 'Come and see where.' },
  mail: { title: '{me} wrote you a crossing', body: '{n} letters, par {par}.' },
  mailCrossed: { title: '{me} crossed your ladder in {s} (par {par})', body: 'Their route is there to see.' },
  mailSwam: { title: '{me} swam for it', body: 'Your crossing kept its secret.' },
  stone: { title: '{me} tossed you a stone', body: 'It lands when you use it.' },
  ask: { title: '{me} could use a stone', body: 'Toss one from the far bank?' },
  nudge: { title: '{me} is on the bank', body: "No rush. It's in Stepping Stones when you are." },
} as const;
export const FEED = {
  meetPar: 'met {p} in the middle of {b}, right on par',
  mail: 'crossed the ladder {p} wrote: {b}',
  underPar: "found a shortcut the otter didn't know, {b} in {n}",
  crossings: 'have laid stones across {k} streams together',
} as const;
