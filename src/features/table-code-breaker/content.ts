// Every sentence of Code Breaker (spec section 6), plus the names of the sea things. No React here.

export interface SeaThing {
  name: string;
  letter: string;
}
/** The order is fixed forever: codes store the index. The last two belong to the later five-of-eight size. */
export const SYMBOLS: readonly SeaThing[] = [
  { name: 'crab', letter: 'C' }, { name: 'fish', letter: 'F' }, { name: 'jelly', letter: 'J' }, { name: 'kelp', letter: 'K' },
  { name: 'scallop', letter: 'S' }, { name: 'whelk', letter: 'W' }, { name: 'turtle', letter: 'T' }, { name: 'urchin', letter: 'U' },
];
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen'];
const word = (n: number): string => WORDS[n] ?? String(n);
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth'];
export const guesses = (n: number): string => `${n} ${n === 1 ? 'guess' : 'guesses'}`;
const NOT_CRACKED = 'not cracked';

// ---- the log -------------------------------------------------------------------------------------------------

/** "1 snug, 1 adrift", "all at sea". */
export function marksLine(e: number, n: number): string {
  return e + n === 0 ? 'all at sea' : [...(e ? [`${e} snug`] : []), ...(n ? [`${n} adrift`] : [])].join(', ');
}

export const LOG = {
  set: (who: string, other: string, note: string | null): string => (note ? `${who} hides a code for ${other}: “${note}”` : `${who} hides a code for ${other}.`),
  guess: (who: string, things: string, e: number, n: number, slots: number): string => `${who} tries ${things}: ${e === slots ? "that's it!" : `${marksLine(e, n)}.`}`,
  puzzling: (who: string, other: string): string => `${who} is puzzling over ${other}'s code.`,
  cracked: (who: string, used: number): string => (used === 1 ? `${who} cracks it in one. Suspicious.` : `${who} cracks it in ${used}.`),
  held: (setter: string, used: number): string => `${setter}'s code holds. ${capital(word(used))} guesses and still a secret.`,
  finished: (who: string, other: string): string => `${who} has finished with ${other}'s code. No peeking until ${other} is done too.`,
  /** Both pairs start with the one who took it. */
  round: (round: number, winner: string | null, counted: readonly [number, number], held: readonly [boolean, boolean]): string => {
    if (winner) return `Round ${round} goes to ${winner}, ${guesses(counted[0])} to ${held[1] ? NOT_CRACKED : counted[1]}.`;
    return held[0] && held[1] ? `Both codes held. Round ${round} is shared.` : `Round ${round} is shared, ${guesses(counted[0])} each.`;
  },
  match: (winner: string | null, reason: 'points' | 'guesses' | 'level', points: readonly [number, number]): string => {
    if (!winner) return 'Level on rounds, level on guesses. You two think alike.';
    return reason === 'points' ? `${winner} takes the match, ${points[0]} – ${points[1]}.` : `Level on rounds, and ${winner} used fewer guesses. The match is theirs.`;
  },
} as const;

export const ILLEGAL = {
  over: "This one's finished. All the shells are up.",
  nothing: 'Nothing to crack just yet.',
  hideFirst: 'Hide a code first, then you can crack theirs.',
  hidden: 'Your code is already hidden.',
  short: (slots: number): string => `Fill all ${word(slots)} spots first.`,
  twins: 'No twins in these rules. Each thing once.',
  again: (guess: number): string => `You've tried that one. It's guess ${guess}.`,
} as const;

export const FEATS = {
  bothSharp: 'Both cracked in four or fewer, same round',
  swift: (used: number): string => (used === 1 ? 'First guess. Suspicious.' : `Cracked a code in ${word(used)}`),
  safeCode: 'Hid a code that never cracked',
} as const;

// ---- notes to slip in ------------------------------------------------------------------------------------------

export const NOTE_IDEAS: readonly string[] = [
  "You'll never think of this one.",
  'No crabs were harmed.',
  'I hid it the way I pack a suitcase.',
  "Think of what I'd do, then don't.",
  'This one took me a whole cup of tea.',
  'There\'s a pair in here. Or is there?',
  'Made with love and one thumb.',
  "Honestly, I've already forgotten it.",
  'My otter picked the last one.',
  'It spells something in whale.',
  'Hidden in the dark, under a blanket.',
  'You know me far too well for this.',
  'Look under the third one. Just kidding.',
  'I giggled the whole time.',
  'Same energy as our junk drawer.',
  'A little puzzle for your tea break.',
  'The scallop says hello. Maybe.',
  'I asked the kettle for advice.',
  'Solve this and I owe you a hug.',
  'Not my birthday. I checked.',
  'Arranged by colour. Or by mood.',
  'I was humming our song. That is the clue.',
  'Straight from my pocket to yours.',
  'There is a pattern. It is not a good one.',
];

// ---- the panes ---------------------------------------------------------------------------------------------------

export const HIDE_HINTS: readonly ((name: string) => string)[] = [
  () => 'Anything goes, twins included.',
  () => 'Four of a kind is legal. Rude, but legal.',
  (name) => `${name} can take as long as they like.`,
  () => 'Tap a spot to swap what is in it.',
  (name) => `What would ${name} never expect from you?`,
  () => 'The kelp feels left out lately.',
  () => 'Your otter has seen nothing. Officially.',
  () => 'Plain can be sneaky, too.',
];

export const TEXT = {
  hideTitle: (name: string): string => `Hide four for ${name}`,
  surprise: 'Surprise me',
  addNote: 'Slip in a note',
  noteTitle: 'Slip in a note',
  noteLabel: 'A line to go with your code',
  noteIdeas: 'Or borrow one of these',
  noteDone: 'Tuck it in',
  hasNote: (note: string): string => `Note: ${note}`,
  trayFull: 'All four spots are taken. Tap one to change it.',
  twinUsed: 'Already on the plank. Each thing once in these rules.',
  start: (name: string): string => `${name} hid these. Start anywhere.`,
  counter: (at: number, limit: number): string => `guess ${at}/${limit}`,
  free: (n: number): string => `${n} free`,
  legendSnug: 'snug: right thing, right spot',
  legendAdrift: 'adrift: right thing, wrong spot',
  notePeek: (name: string): string => `Read ${name}'s note`,
  carryOn: 'Carry on',
  roundOpens: 'You are both done. Here comes the round.',
  theirsToCome: (name: string): string => `How ${name} did stays a secret until they are done with yours.`,
  watching: (name: string): string => `${name} versus your code`,
  watchEmpty: (name: string): string => `${name}'s guesses show up here as they come.`,
  waiting: (name: string): string => `Hidden. ${name} will find it when they next look in.`,
  hiddenTitle: 'Your four are tucked away',
  peek: 'Press and hold to peek',
  arrives: (name: string): string => `${name} hid four for you`,
  finishedYours: (name: string): string => `${name} has finished with your code`,
  spare: (name: string): string => `${name} had one more ready:`,
  mySpare: 'You had one more ready:',
  nothingFinished: 'This one was put away before a round was done, so the shells stay down.',
  left: 'Pale numbers: codes still possible after that guess.',
  sharpest: (name: string, guess: number, before: string, after: string): string => `Sharpest guess: ${name}'s ${ORDINALS[guess - 1] ?? guess}, ${before} codes down to ${after}.`,
  roundTitle: (round: number, winner: string | null, single: boolean): string =>
    single ? (winner ? `${winner} takes it` : 'All square') : winner ? `${winner} takes round ${round}` : `Round ${round} is shared`,
  roundChip: (round: number, who: string | null): string => `Round ${round}, ${who ? `${who} took it` : 'shared'}. Show it`,
  roundNow: (round: number): string => `Round ${round}, being played`,
  roundLater: (round: number): string => `Round ${round}`,
  notCracked: NOT_CRACKED,
  guessesInAll: 'Guesses in all',
  countsAs: (n: number): string => `counts as ${n}`,
  rulesOut: (guess: number): string => `Guess ${guess} already rules that one out. Fine as a test, though.`,
  letters: 'Letters on the sea things',
  lettersAbout: 'Adds the first letter in a corner.',
} as const;

/** Said by whoever watches the setter's otter; the caption strip after a guess. */
export const REACTIONS = {
  none: ['All at sea. Useful, that.', 'Not one. That clears the water nicely.', 'Nothing right, and plenty learned.', 'The otter is trying very hard not to laugh.'],
  shuffled: ['All four, just shuffled. So close.', 'Right crew, wrong seats.', 'Everyone is here. Nobody is where they belong.'],
  nearly: ['One to go. Somebody looks nervous.', 'Three snug. The otter has stopped humming.', 'So nearly. Which one is the odd one out?'],
  last: ['Last one. Take your time.', 'One guess left. No clock, no rush.', 'Final shell. Have a good look first.'],
} as const;

export function crackedLine(used: number): string {
  if (used <= 1) return 'First guess. Suspicious.';
  if (used <= 3) return `Cracked in ${used}. Were you watching?`;
  if (used <= 5) return `Cracked in ${used}. Neat work.`;
  if (used <= 8) return `Cracked in ${used}. Patience pays.`;
  return `Cracked in ${used}. Right on the tideline.`;
}
export const heldLine = (setter: string): string => `${setter}'s code holds. Here's what it was.`;

export const COACH = {
  start: 'Start with two pairs. It splits things nicely.',
  none: (kinds: number): string => `Nothing right is good news. That's ${word(kinds)} thing${kinds === 1 ? '' : 's'} gone.`,
  oneThing: 'Move one thing at a time to see what changes.',
  adrift: 'Adrift means it is in there. Try it in another spot.',
  twins: 'Do not forget twins. The same thing can hide twice.',
  hide: 'Twins are harder to spot than four different things.',
} as const;

// ---- the Tide's daily code ------------------------------------------------------------------------------------------

export const DAILY = {
  title: "The Tide's daily code",
  door: 'Same four for both of you. No rush.',
  doorAlone: 'A fresh four every day. No rush.',
  doorProgress: (n: number): string => `${guesses(n)} in`,
  cracked: (used: number): string => `Cracked in ${used}`,
  kept: 'The Tide kept that one',
  theirsLater: (name: string): string => `${name}'s result shows here once they've had a go.`,
  theyDid: (name: string): string => `${name} has had a go. Yours is still sealed.`,
  bothTitle: "Today's codes, side by side",
  bothLine: (me: string, mine: string, partner: string, theirs: string, tide: number): string => `${me} ${mine} · ${partner} ${theirs} · the Tide ${tide}`,
  fresh: (name: string | null): string => (name ? `Same four for you and ${name} today.` : 'Four sea things, hidden by the Tide.'),
  theyFinished: (name: string): string => `${name} has had a go. Their guesses open when you finish.`,
  solvedLine: (used: number, tide: number): string => `Cracked in ${used}. The Tide took ${tide}.`,
  keptLine: (tide: number): string => `The Tide kept that one. It took ${tide} itself.`,
  tide: (tide: number): string => `The Tide ${tide}`,
  headline: (me: string, mine: string, partner: string, theirs: string): string => `${me} ${mine} · ${partner} ${theirs}`,
  tomorrow: 'A new one washes in tomorrow.',
  week: 'This week',
  undo: 'Undo',
  lock: 'Lock it in',
  reward: "The Tide's daily code",
  pairReward: 'Same code, same day',
  noticeTitle: "Today's codes are side by side",
  noticeBody: 'Have a look at how you both got there.',
  feed: (a: string, aUsed: number, b: string, bUsed: number): string => `cracked the Tide's daily code: ${a} in ${aUsed}, ${b} in ${bUsed}`,
  missed: '✕',
  empty: '–',
} as const;

// ---- presets and rules pages ----------------------------------------------------------------------------------------

export const PRESET_BLURBS = { classic: 'Four things, ten guesses, best of three.', quick: 'One code each. Done.' } as const;

export type DemoId = 'hide' | 'marks' | 'twins' | 'rounds';
export const RULES_PAGES: readonly { title: string; body: string; demo?: DemoId }[] = [
  {
    title: 'Hide four', demo: 'hide',
    body: 'Pick four sea things and tuck them under the limpets for your partner. Twins are allowed, triplets too. They hide four for you at the same time.',
  },
  {
    title: 'Snug and adrift', demo: 'marks',
    body: "After each guess you get marks. **Snug** (a full disc) means right thing, right spot. **Adrift** (a ring) means right thing, wrong spot. The marks don't say which one is which. Working that out is the game.",
  },
  {
    title: 'Twins', demo: 'twins',
    body: 'Each hidden thing is only counted once. If they hid crab, crab, fish, jelly and you try crab, fish, crab, kelp: one crab is snug, one crab and the fish are adrift.',
  },
  {
    title: 'Rounds', demo: 'rounds',
    body: 'Fewer guesses takes the round. Same number and you share it. No luck in ten counts as eleven. Best of three takes the match; level on rounds goes to whoever used fewer guesses.',
  },
  {
    title: 'No waiting',
    body: "Crack it in one go or a guess at a time. When you're done, hide the next one and wander off. You won't see how your partner did until you've finished too. The Tide hides a code for you both every day as well.",
  },
];
export const DEMO_LABELS: Record<DemoId, string> = {
  hide: 'A crab, a kelp and two scallops, with limpets dropping over them',
  marks: 'Crab, fish, scallop, whelk: one snug, one adrift',
  twins: 'Hidden: crab, crab, fish, jelly. Guess: crab, fish, crab, kelp. One snug, two adrift',
  rounds: 'Two lanes side by side, one done after three guesses and one after four',
};
