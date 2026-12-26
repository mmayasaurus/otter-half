// Lantern Decks — every line this module says (spec section 6). A friendly host: warm, short, a little otter wit on
// light screens, plain and calm where it gets deep. Tokens: {name}, {count}, {deck}, {topic}.
import { rng } from '@/core/gamekit';

export const FIRST_LINES = [
  "{name} holds the flame: first answer's yours.",
  "Flame's with {name}. Take your time.",
  'Over to {name} to start us off.',
  'The flame drifted to {name}. No rush.',
  '{name} goes first on this one.',
  'A warm paw to {name}. You start.',
  "{name}'s got the light. We're listening.",
  "It's glowing for {name}. Say it however it comes.",
];
export const SECOND_LINES = [
  'Now {name}. Same question, your version.',
  "Flame's across the table, {name}.",
  '{name}, your turn. Different answers welcome.',
  "And {name}? What's yours?",
  'The light swims over to {name}.',
  '{name} next. No need to match.',
];
export const OPEN_LINES = [
  "Flame's in the middle. Follow the tangent.",
  "Both said. Stay here as long as it's good.",
  'The light belongs to you both now.',
  'Floating in the middle. Next card whenever you like.',
];
/** Hedged on purpose: a small idea for whoever listens first, never a promise about what it does. */
export const LISTEN_HINTS = [
  'Listening first? One curious question before your own answer tends to land well.',
  'No fixing needed. Hearing it is plenty.',
  "It's fine to say \"I didn't know that.\"",
  'Let the pause sit for a breath before you jump in.',
  'Two different answers is the point, not a problem.',
  'Listening first? "Tell me more" goes a long way.',
  'You can save your own answer. It keeps for a minute.',
  'If something surprises you, you could say so out loud.',
  'Repeating back the bit you liked can feel surprisingly nice.',
  'Paws off the phone, eyes on the otter.',
];
export const TALK_LINES = [
  "We're talking. The app is minding its own business.",
  'Take as long as you like.',
  'Still here when you want the next card.',
  'The cards can float for a while.',
  'Nothing on this screen needs you.',
  'Just the two of you and a small light.',
];
export const CLOSERS = [
  "Lantern's out. The good bits stay.",
  "That's the evening. You two made it a good one.",
  'Out goes the light. Otters approve.',
  '{count} cards, zero winners, as intended.',
  'Nothing to file, nothing to finish.',
  'A small light, well used.',
  'The cards go back in the box. The stories are yours.',
  'Two otters, one lantern, plenty said.',
  'Off to float somewhere comfortable.',
  "That's the last of the glow. Until the next one.",
  'Good talk. Same raft.',
  'The tide can have the cards back now.',
];
export const QUIET_CLOSERS = [
  'Thank you for going there together.',
  "Lantern's out. Be gentle with each other tonight.",
  'That was a lot of honesty for one evening. Rest well.',
  'You can leave it here, or come back to it another day.',
  'Some of that may keep settling. There is no hurry.',
  'The water is calm again. Stay close.',
];

export const HOUSE_RULES = {
  title: 'How lantern talks work',
  lines: [
    'You both answer every card.',
    'Whoever holds the flame goes first; it swaps each card.',
    'Swap any card. No reasons needed.',
    'No winners. No homework.',
  ],
  button: 'Got it',
};

export const MIXES = {
  surprise: { title: 'Surprise us', emoji: '🎐', blurb: "A little of everything that's open tonight." },
  'deep-end': {
    title: 'The Deep End', emoji: '🌊',
    blurb: 'Slow and unhurried. Starts in the shallows like everything else, then goes as deep as you both chose.',
  },
} as const;

export const COPY = {
  hero: 'Fancy a question?',
  soloTitle: 'On your own tonight?',
  soloBody: 'Flip a few cards and light a heart on the ones worth saving for two.',
  closedTopic: 'Opens when {topic} is on for you both.',
  closedDepth: 'Sits deeper than you two are wading right now.',
  closedLow: "The tide's out on this one for now.",
  arc: 'Starts light, ends light.',
  deepClosed: "The Deep End opens when you're both at Swim, or when you both choose a Dive tonight.",
  setupLow: "The tide's out on this deck right now",
  holdsFirst: '{name} holds the flame first tonight.',
  offline: "Couldn't fetch the cards yet. They'll be here once you're back online.",
  unknownDeck: "That deck isn't on the shelf",
  gone: 'That lantern has gone out',
  goneBody: 'It may have been tidied away. There are plenty more to light.',
  lighting: 'Lighting the lantern…',
  oneMore: 'One more after this: a light one to land on.',
  fromLater: 'Update the app on this phone to join in.',
  noneLeft: "That's the last of tonight's tide",
  held: "An answer's already sealed on this one, so it stays",
  retireAsk: 'Never show this card again?',
  retireBody: 'Either of you can bring it back in settings.',
  surfaced: 'Shallower water from here.',
  savedPerson: 'Saved for in person.',
  savedRaft: 'Saved for your next Raft Check.',
  savedAlready: 'Already saved.',
  saveFailed: "That didn't save. Try again in a moment.",
  blowTitle: 'Blow it out together',
  blowBody: 'Both here? Hold your otters.',
  blowQuietly: 'Finish quietly',
  recapTitle: 'Talked by lantern light',
  drifted: 'This card has drifted off',
  driftedBody: 'The shelf has plenty more like it.',
  switchedOff: "This one touches something that's switched off right now.",
  noHearts: 'No hearts yet. Light one on any card you\'d like to come back to.',
  noneHere: 'None in this pile so far.',
  waveSent: 'Waved {name} over.',
  waveCap: "That's today's waves used up.",
  waveQuiet: "It'll reach {name} when quiet hours end.",
  waveSoon: '{name} already has a wave about this one.',
  wentWrong: "That didn't go through. Try again in a moment.",
} as const;

/** Every line that is picked by chance, for the tests. */
export const BANKS = { FIRST_LINES, SECOND_LINES, OPEN_LINES, LISTEN_HINTS, TALK_LINES, CLOSERS, QUIET_CLOSERS };

export function fill(line: string, vars: { name?: string; count?: number; deck?: string; topic?: string }): string {
  return line.replace(/\{(name|count|deck|topic)\}/g, (whole, key: 'name' | 'count' | 'deck' | 'topic') => String(vars[key] ?? whole));
}

/** The same line on both phones, and again after a reload: the session and the card decide, not the moment. */
const lineOf = (bank: readonly string[], seed: string): string => rng(seed).pick(bank);

export function flameLine(sid: string, i: number, n: 0 | 1 | 2, name: string): string {
  const bank = n === 0 ? FIRST_LINES : n === 1 ? SECOND_LINES : OPEN_LINES;
  return fill(lineOf(bank, `${sid}:${i}`), { name });
}
export function listenHint(sid: string, i: number): string {
  return lineOf(LISTEN_HINTS, `${sid}:${i}`);
}
export function talkLine(sid: string, i: number, turn: number): string {
  const start = TALK_LINES.indexOf(lineOf(TALK_LINES, `${sid}:${i}`));
  return TALK_LINES[(start + turn) % TALK_LINES.length]!;
}
export function closingLine(sid: string, quiet: boolean, count: number): string {
  // "1 cards, zero winners" would be a poor goodbye: very short evenings get a line without a number.
  const bank = quiet ? QUIET_CLOSERS : count >= 2 ? CLOSERS : CLOSERS.filter((l) => !l.includes('{count}'));
  return fill(lineOf(bank, sid), { count });
}
