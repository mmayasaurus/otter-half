// Everything the game says (spec section 6). Warm, brief, a little dry; never a referee, never needling the loser.
// Placeholders: {me} {partner} {n} {word}.
import { rng } from '@/core/gamekit';

export type Vars = Partial<Record<'me' | 'partner' | 'n' | 'word', string | number>>;

export function fill(text: string, vars: Vars = {}): string {
  return text.replace(/\{(me|partner|n|word)\}/g, (_, key: keyof Vars) => String(vars[key] ?? ''));
}

/** The same line for the same seed, on both phones and on every visit. */
export function pickLine(lines: readonly string[], seed: string, vars?: Vars): string {
  return fill(rng(seed).pick(lines), vars);
}

/** By number of letters; 8 stands for 8 or more. Two alternates each. */
export const PRAISE: Readonly<Record<number, readonly [string, string]>> = {
  3: ['In the net.', 'Got it.'],
  4: ['Nice catch.', 'Neatly netted.'],
  5: ["That's a keeper.", 'Oh, lovely.'],
  6: ['Big fish!', 'What a haul!'],
  7: ['From the deep end!', 'That one had teeth!'],
  8: ['A whole whale of a word!', 'We need a bigger net!'],
};
export const praise = (word: string, count: number): string => PRAISE[Math.min(8, Math.max(3, word.length))][count % 2];

export const TOAST = {
  short: { pool: 'Pool words need 3 letters.', lagoon: 'Lagoon words need 4 letters.' },
  repeat: 'Already in the net.',
  unknown: 'Not in our dictionary.',
  netted: '{partner} netted that one first.',
  deep: 'Deep find! {word} goes in the Pocket.',
  pendingClaim: 'Will be netted when you are back online.',
  asksUsed: 'Three asks is the limit for one round.',
} as const;

export type Situation =
  | 'clashWin' | 'clashLoss' | 'echo0' | 'echo1' | 'echo2' | 'echo3' | 'draw' | 'setWon' | 'setLost' | 'setDrawn' | 'zero';

export const VERDICT: Readonly<Record<Situation, readonly string[]>> = {
  clashWin: [
    'You zigged where {partner} zagged. {n} clear.',
    'Your corner of the pool was richer, by {n}.',
    '{n} ahead. The otters are taking notes.',
    'A net full of things {partner} swam past. {n} clear.',
    'Sideways thinking wins it by {n}.',
    'Yours by {n}. {word} did a lot of the lifting.',
  ],
  clashLoss: [
    '{partner} by {n}. {word} was a lovely find, though.',
    '{partner} by {n}. Same pool, different fish.',
    'This tide goes to {partner}, by {n}. {word} still counts as showing off.',
    '{partner} floats ahead by {n}. The next pool has not made up its mind.',
    '{n} in it, and {partner} has them. Keep {word} for the memoirs.',
    '{partner} by {n}. The pool enjoyed both of you.',
  ],
  echo0: [
    'Barely an echo. You contain multitudes.',
    'Two otters, two oceans.',
    'You read that pool in different languages.',
    'Between you, nothing was missed twice.',
  ],
  echo1: [
    '{n} echoes. A polite nod across the water.',
    '{n} echoes. You were in the same bit of sea.',
    'The pool rang {n} times. Not bad at all.',
    '{n} echoes, like humming the same tune by accident.',
  ],
  echo2: [
    '{n} echoes. That is nearly a duet.',
    'The pool rang {n} times. Lovely harmony.',
    '{n} echoes. You finish each other’s seaweed.',
    '{n} echoes. Somebody has been paying attention.',
  ],
  echo3: [
    '{n} echoes. Are you two sharing a brain?',
    '{n} echoes. The otters are slightly unnerved.',
    'The pool rang {n} times and then asked for a rest.',
    '{n} echoes. One mind, four paws each.',
  ],
  draw: [
    'Dead level. The otters are holding paws.',
    'Level as a calm sea.',
    'Nothing in it. Not a whisker.',
    'Same score. Suspiciously well matched.',
    'A tie, which is the best sort of result.',
    'Even stevens, says the tide.',
  ],
  setWon: [
    'The set is yours. Rematch?',
    'You took the set. The otters did a small dance.',
    'Set won. Please be gracious for at least a minute.',
    'That is the set. The pool tips its hat.',
    'Your set. The next round of tea is on you.',
    'Set and match to your side of the raft.',
  ],
  setLost: [
    '{partner} takes the set. Rematch?',
    'The set goes to {partner}. Good swimming, both.',
    '{partner} has this one. The tide always comes back.',
    'Set to {partner}. {word} was worth the trip.',
    '{partner} wins the set, and owes you a rematch.',
    'This set washed up on {partner}’s side.',
  ],
  setDrawn: [
    'A drawn set. Frame it.',
    'All square after all that. In sync.',
    'Nobody won, which is to say you both did.',
    'The set ends level. The otters call it art.',
    'Even, right down to the last pebble.',
    'A whole set and still not a whisker between you.',
  ],
  zero: [
    'The pool kept its secrets this time.',
    'A quiet round. Some pools are for looking at.',
    'No words, just vibes and water.',
    'The letters were shy today.',
    'Not a ripple. It happens to the best otters.',
    'You looked. That counts as marine biology.',
  ],
};

export const SEALED_LINE = 'The ones that got away surface then.';

/** Under the otters on result pages. */
export const OTTER_LINES: readonly string[] = [
  'My paws are pruney.',
  'I saw that one. I just couldn’t spell it.',
  'We left a long one in there. I can feel it.',
  'I was guarding the vowels.',
  'There was a crab on the Q the whole time.',
  'I would like it noted that I helped.',
  'Same again, but with snacks.',
  'I only fell in once.',
  'That pool was deeper than it looked.',
  'I found a very good rock while you were busy.',
  'Is “splish” a word? Asking for me.',
  'My favourite was the short one.',
  'I licked a letter. It was salty.',
  'You two should do this professionally.',
  'I kept a pebble as a souvenir.',
  'The tide says hello.',
  'Next time I’m holding the net.',
  'I read the whole pool backwards. Nothing.',
  'I think the seaweed was cheating.',
  'Lovely pool. Would soak again.',
];
export const GOT_AWAY_LINE = 'We left that in there?!';

export const HOW_TO: readonly string[] = [
  'Slide a paw through letters that touch. Any direction, corners count.',
  'Use each letter once per word. Lift to net it, or tap letters one by one.',
  'Longer words are worth far more: 3 letters is 1 point, 8 is 13.',
  'Clash: words you both find cancel out. Echo: they count double for both.',
  'Race live, or play now and let your partner race your ghost later.',
  'Clear the Pool: one shared net. Letters dim when nothing common is left through them.',
];

export const STYLE_LABEL = { clash: 'Clash', echo: 'Echo', coop: 'Clear the Pool' } as const;
export const STYLE_BLURB = {
  clash: 'Words you both find cancel out. Think sideways.',
  echo: 'Words you both find count double for both of you. Think alike.',
  coop: 'One shared net. Empty the pool together.',
} as const;

export const CLOSE_LINE = {
  cleared: 'Every last common word is out. The pool is empty.',
  'both-done': 'You have both surfaced. That is the haul.',
  'closed-by': 'The pool was closed for the day.',
  expired: 'The tide came back in after a week.',
} as const;

/** '1 word', '3 words'. */
export const many = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;
