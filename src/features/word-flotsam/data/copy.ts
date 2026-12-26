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

/** '1 word', '3 words'. */
export const many = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

/** By number of letters: the fixed line first, then two alternates. Whole words get a catch line instead. */
export const PRAISE: Readonly<Record<number, readonly [string, string, string]>> = {
  3: ['Small fry.', 'In the bucket.', 'Every bit counts.'],
  4: ['On the line.', 'Nicely plucked.', 'That was hiding.'],
  5: ['Good haul.', 'Oh, well combed.', 'A proper piece.'],
  6: ["That's a heavy one!", 'Mind your back!', 'Took two paws!'],
};
export const praise = (word: string, count: number): string => PRAISE[Math.min(6, Math.max(3, word.length))][count % 3];

export const PLAY = {
  deep: 'Deep find! {word}.',
  vanished: '{partner} drifted out of sight. The clock keeps going.',
  pace: 'You set the pace',
  ghostWaiting: "{partner}'s ghost is waiting",
  ghostName: "{partner}'s ghost",
  hasCatch: 'has the catch',
  early: 'packed up early',
  rawClash: 'The ghost shows raw points. Clashes are settled at the end.',
  rawEcho: 'The ghost shows raw points. Echoes are counted at the end.',
  noPause: "The clock doesn't pause once you start.",
  empty: 'Nothing in the bucket yet.',
  knots: "Ten knots. The clock starts when you do and doesn't pause.",
} as const;

/** The big moment. {word} is in capitals. */
export const CATCH_LINES: readonly string[] = [
  'The catch! {word}, hauled in whole.',
  "All seven. The net's full.",
  'There it is. {word}.',
  '{word}! It was right there the whole time.',
  'Seven for seven. {word}.',
];
export const CATCH_AGAIN = 'Another one, whole!';
export const GOT_AWAY = ['The one that got away: {word}.', '{word} was in there. Next tide.'] as const;
export const GOT_AWAY_BOTH = 'It got away from both of you.';

export const TEASES: readonly string[] = [
  "Bet you can't find the catch.",
  'Seven letters. One of us saw it.',
  'I left you the easy ones. Kidding.',
  'No pressure. Some pressure.',
  "This one's sneaky. Good luck.",
  'Race you to the tideline.',
  'My paws were quick today.',
  'Found something good in here.',
  'The otter helped. A little.',
  'Winner gets the best rock.',
  'Shuffle early, shuffle often.',
  'Saved you a spot on the sand.',
];

export type Situation =
  | 'clashWin' | 'clashLoss' | 'echo0' | 'echo1' | 'echo2' | 'echo3' | 'draw' | 'zero' | 'sharedCatch' | 'missedCatch' | 'untangleWin' | 'untangleLoss';

export const VERDICT: Readonly<Record<Situation, readonly string[]>> = {
  clashWin: [
    'You went left, {partner} went right. {n} clear.',
    'Your end of the beach was richer, by {n}.',
    '{n} ahead. The gulls are impressed.',
    'A bucket of things {partner} stepped over. {n} clear.',
    'Yours by {n}, and {word} did the heavy lifting.',
  ],
  clashLoss: [
    '{partner} by {n}. {word} was a lovely pull, though.',
    '{partner} by {n}. Same sand, different treasures.',
    'This tide goes to {partner}, by {n}. Keep {word} for the mantelpiece.',
    '{partner} by {n}. Your bucket had more character.',
    '{n} in it, and {partner} has them. The next rack is undecided.',
  ],
  echo0: [
    'Hardly an echo. Same letters, different oceans.',
    'Two otters, two languages.',
    'Next to no words in common. Plenty to talk about.',
    'You combed opposite ends of the same beach.',
  ],
  echo1: [
    '{n} echoes. You could hear each other over the surf.',
    '{n} echoes. A friendly wave along the shore.',
    '{n} times you bent down for the same thing.',
    '{n} echoes. Your footprints crossed.',
  ],
  echo2: [
    '{n} echoes. That is nearly walking hand in hand.',
    '{n} echoes. Somebody has been paying attention.',
    '{n} matching treasures. The buckets look related.',
    '{n} echoes. You finish each other’s driftwood.',
  ],
  echo3: [
    '{n} echoes. Were you two reading the same wave?',
    '{n} echoes. One bucket would have done.',
    '{n} echoes. The otters would like to know how.',
    '{n} echoes. Four eyes, one brain, no notes.',
  ],
  draw: [
    'Dead level. The otters are holding paws.',
    'Level as wet sand.',
    'Same score. Suspiciously well matched.',
    'Not a grain of sand in it.',
  ],
  zero: [
    'The sand kept its secrets this time.',
    'A quiet walk on the beach, then.',
    'Not a word. Some tides are for looking at.',
    'Seven letters, and all of them shy.',
  ],
  sharedCatch: [
    'You both hauled in {word}. That one goes home with the two of you.',
    '{word}, twice over. It takes two to carry it.',
    'Both of you, all seven letters. {word} never stood a chance.',
    '{word}: seen by both. The otters are already arguing over the shelf.',
  ],
  missedCatch: [
    '{word} slipped past both of you. It looked pleased about it.',
    'Neither of you spotted {word}. The gulls saw it.',
    '{word} went back out with the tide.',
    'It was {word}. It usually is.',
  ],
  untangleWin: [
    'Ten knots, {n} seconds faster. Nimble paws.',
    '{n} seconds quicker. The rope never saw you coming.',
    'You were done {n} seconds sooner. Good fingers.',
    '{n} seconds clear, and not a rope burn.',
  ],
  untangleLoss: [
    '{partner} by {n} seconds. Your last knot was a beauty, though.',
    '{partner} was {n} seconds quicker. You were neater.',
    '{n} seconds to {partner}. The rope speaks well of you both.',
    '{partner} by {n} seconds. Ten knots is still ten knots.',
  ],
};

export const SEALED_LINE = 'Sealed until {partner} plays. The ones that got away surface then.';
export const SEALED_KNOTS = 'Sealed until {partner} has had a go at the same ten.';

/** Under the otters on result pages. */
export const OTTER_LINES: readonly string[] = [
  'I had it. I had it and I shuffled.',
  "Seven letters and I found 'tan'.",
  'We make a good net, you and I.',
  'I was going to say that one.',
  'There is sand in my ears. Worth it.',
  'I carried the bucket. The bucket was important.',
  'One of the letters was a crab.',
  'I shuffled for luck. The luck is pending.',
  'Can we keep the driftwood?',
  'I only looked at the vowels. They looked back.',
  'My best word was a secret. It still is.',
  'I found a very round stone. Nobody asked.',
  'Again? I just got my paws warm.',
  'I like the ones with an S at the end.',
  'You two should open a shop.',
  'I had my eyes closed for the last ten seconds.',
];

export const HOW_TO: readonly string[] = [
  'Seven letters wash ashore. Tap them into words of three letters or more.',
  'Each letter once per word. Shuffle whenever your eyes glaze over.',
  'Longer is better: 3 letters is 1 point, 7 is 9. All seven at once is the catch.',
  'Clash: words you both find cancel out. Echo: they count double for both.',
  'Play now and leave a ghost, or race side by side. Find the catch together and the otters celebrate.',
];

export const STYLE_LABEL = { clash: 'Clash', echo: 'Echo' } as const;
export const STYLE_BLURB = {
  clash: 'Words you both find cancel out. Think sideways.',
  echo: 'Words you both find count double for both of you. Think alike.',
} as const;
export const KIND_BLURB = {
  rack: 'Seven letters, ninety seconds, every word you can find.',
  untangle: 'Ten scrambled words. Fastest total wins.',
} as const;
