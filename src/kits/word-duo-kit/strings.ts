// All copy of the kit (spec section 6). Rules for every string: gender-neutral; never blames the partner who has
// not played; never mentions a missed day, a run of days or how long anyone took. strings.test.ts enforces them.
// Placeholders: {p} partner's name · {me} my name · {g} game title · others as noted.
import type { CopyAllow } from '@/core/copy';
import { fnv1a32 } from './hash';
import type { DuoLineKind } from './types';

/** Lines picked by round id, so both phones show the same one. */
export const LINES: Record<DuoLineKind, readonly string[]> = {
  waiting: [
    'Sealed until {p} plays.',
    'Yours is tucked under a rock until {p} has a go.',
    'Locked in. The curtain lifts when {p} is done.',
    'Done and sealed. No peeking, not even for otters.',
    'Your half is in. The other half belongs to {p}.',
    'Safely stowed. It opens when {p} has played too.',
    'Pressed, folded and under the rock. {p} is up whenever.',
    'One result in the dark, waiting for a friend.',
  ],
  'waiting.sub': ['Meanwhile:', 'While the tide does its thing:', 'Things that need no waiting:'],
  'partner-in': [
    '{p} has played. Theirs is sealed until you do.',
    '{p} already sealed one. Yours whenever.',
    'One result under the rock. Room for another.',
    '{p} has been here. The evidence is under a rock.',
    'Half of this one is in. The other half is you.',
  ],
  unpaired: [
    'Results pair up once your partner joins the Raft.',
    'Yours is safe. It gets company when your partner joins the Raft.',
  ],
  'reveal.lead': ['Both in. Ready?', 'Two results, one curtain.', 'Paws on the rope.', 'Deep breath. Here it comes.'],
  opening: ['Unsealing…', 'Opens the moment you are back online.'],
  draw: [
    'Dead level. Paws held.',
    'A tie. Suspicious, honestly.',
    'Same score. The otters saw nothing.',
    'Nothing in it. Not even a whisker.',
    'Level as a calm sea.',
    'Two otters, one score.',
  ],
  // the last one is used when {d} is 1, the others otherwise
  'win-by': [
    '{w}, by {d}.',
    '{w} takes it by {d}. Rematch?',
    '{w} floats ahead by {d}.',
    '{d} clear, and it goes to {w}.',
    'This tide goes to {w}, by {d}.',
    '{w} by a whisker.',
  ],
  'both-solved': [
    "Both solved. That is a good day's combing.",
    'Two for two.',
    'Both home, both dry.',
    'Solved twice over. The rock is impressed.',
  ],
  'closed.mine': [
    'Just you on this one. It still counts.',
    'This one stayed yours.',
    'A solo swim. Nicely done all the same.',
  ],
  'closed.theirs': [
    '{p} combed this shore. Here is what they found.',
    'This one was a solo swim for {p}. Have a look.',
    '{p} left this one on the sand for you to see.',
  ],
  'closed.none': ['Nobody combed this one. The sea kept it.', 'Untouched sand. The gulls enjoyed it.'],
  'tease.prompt': [
    'Harder than it looks…',
    'You will hate row three.',
    'One word: vowels.',
    'I regret nothing.',
    'It is a you word.',
    'Bring snacks.',
    'Trust your second guess.',
    'I said a rude word at this one.',
    'Think wetter.',
    'Easy. Suspiciously easy.',
  ],
  'tease.label': ['Leave {p} a tease', '{p} left a tease'],
  'puzzle.loading': [
    "Combing the shore for today's letters…",
    'Turning over rocks…',
    'Shaking the sand out of the alphabet…',
    'Asking a crab for a hint. The crab declined…',
  ],
  'puzzle.offline': ["Today's puzzle needs one moment of signal. Practice works without it."],
  'puzzle.error': ['That did not wash up right.'],
  'ghost.label': ["{p}'s ghost"],
  'ghost.done': ["{p}'s ghost is home", "{p}'s ghost has hauled out"],
  'mail.secret.pending': ["The rest arrives when {p}'s phone next surfaces."],
};

/** Notifications, worded for the reader; {p} is the sender. */
export const N = {
  reveal: { title: 'The reveal is ready', body: '{g}: both results are in.' },
  ghost: { title: 'A ghost is waiting', body: '{p} left a run to race in {g}.' },
  hint: { title: 'A hint washed up', body: '{p} wrapped one for you in {g}.' },
  mail: { title: 'Something washed up for you', body: '{p} made you something in {g}.' },
  maildone: { title: '{p} finished your puzzle', body: 'Drop in, and the rest of it opens in {g}.' },
} as const;

/** Everything said by a component that does not vary by round. */
export const S = {
  drawFeed: 'finished dead level in {g}',

  revealing: 'Revealing',
  skipReveal: 'Skip to the reveal',
  replay: 'Watch it again',
  done: 'Done',

  mineLabel: 'Your result',
  theirsLabel: "{p}'s result",
  teaseSend: 'Send tease',
  teaseSent: 'You left a tease',
  teaseCount: '{n} of {max}',
  teaseFrom: '{p} says',
  closesAt: 'Opens for both of you at {time} at the latest',

  ghostPoints: '{label}, {n} points',

  giftTitle: 'Hints from the tide',
  giftWrapped: 'Wrapped in kelp. Open it when you want it.',
  giftUnwrap: 'Unwrap',
  giftFrom: 'From {p}',
  giftTo: 'For {p}',
  giftStillWrapped: 'Still wrapped',
  giftUnwrapped: 'Unwrapped',
  giftEmpty: 'No hints washed up. You can ask {p} for one.',

  mailNew: 'New',
  mailDelivered: 'Delivered',
  mailOpened: 'Opened',
  mailSolved: 'Solved',
  mailGaveUp: 'Let go',
  mailUntitled: 'A puzzle',

  fallbackTurn: 'Your turn in {g}',
  fallbackTable: "Today's {g}",
  fallbackRing: "Add to today's {g}",
  fallbackPocket: 'Open {g}',
  fallbackShore: 'Back to the Word Shore',

  settingsDay: 'Our puzzle day turns over at {time}, {zone} time.',
  settingsLocal: 'That is {time} on this phone.',
  settingsUseZone: "Use this phone's time zone",
  settingsConfirm: "Today's puzzles stay as they are; tomorrow follows the new clock.",
  settingsConfirmEnds: "Today's puzzles close early, and a new day starts for both of you now.",
  settingsYes: 'Use it',
  settingsNo: 'Keep as is',
  settingsMoved: 'Done. The new clock takes over from here.',
  settingsOffline: 'The clock is shared, so this needs a moment of signal.',
  settingsQuick: 'Skip reveal countdown',
  settingsQuickHint: 'Only on this phone. Results fade in right away.',
} as const;

/** Replace {name} placeholders; an unknown one falls back to a neutral word. */
export function fill(template: string, vars: Record<string, string | number> = {}): string {
  const text = template.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = vars[name];
    if (value !== undefined && value !== '') return String(value);
    return name === 'p' ? 'your partner' : name === 'g' ? 'this game' : '';
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** One line of a group, chosen by the round id: the same on both phones. */
export function duoLine(kind: DuoLineKind, roundId: string, vars: Record<string, string | number> = {}): string {
  let variants = LINES[kind];
  if (kind === 'win-by') variants = Number(vars.d) === 1 ? variants.slice(-1) : variants.slice(0, -1);
  return fill(variants[fnv1a32(roundId) % variants.length], vars);
}

/** All of the above as one flat record. Only the repository's copy lint reads it (src/kits/meta-voice). */
export const STRINGS: Record<string, string> = /* @__PURE__ */ (() => Object.fromEntries([
  ...Object.entries(LINES).flatMap(([kind, variants]) => variants.map((text, i) => [`line.${kind}.${i + 1}`, text])),
  ...Object.entries(N).flatMap(([kind, { title, body }]) => [[`notice.${kind}.title`, title], [`notice.${kind}.body`, body]]),
  ...Object.entries(S).map(([key, text]) => [`ui.${key}`, text]),
]))();

/** The lint takes "until {p} plays" for blame. These lines only say when a result opens, to the one who sealed it. */
export const COPY_ALLOW: CopyAllow = {
  'line.waiting.1': { rules: ['blame-partner'], why: 'Says when the seal opens; the panel never notifies or nudges.' },
  'line.unpaired.*': { rules: ['blame-partner'], why: 'Explains that comparing needs two members, before anyone has joined.' },
};
