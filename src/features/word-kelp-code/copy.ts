// Everything Kelp Code says (spec 6). Tone: warm, brief, a little dry; never guilt, never "you lost".
import { hashSeed } from '@/kits/word-kit';
import type { Mark } from '@/kits/word-kit';
import type { Commonness, VerdictKind } from './rules';

type Vars = Record<string, string | number>;

/** Replaces {name} placeholders. */
export const fill = (text: string, vars: Vars = {}): string =>
  text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole));

/** One line of a deck, the same on both phones and at every visit. */
export function pickLine(seedParts: readonly string[], deck: readonly string[]): string {
  return deck[hashSeed(...seedParts) % deck.length];
}

export const guessWord = (n: number): string => (n === 1 ? '1 guess' : `${n} guesses`);
export const diffWords = (n: number): string => (n === 1 ? 'one guess' : n === 2 ? 'two guesses' : `${n} guesses`);
/** "Sam's", and "Iris'" for names that end in s. */
export const owns = (name: string): string => (/s$/i.test(name) ? `${name}'` : `${name}'s`);

/** The one feed line about how a duel ended, as a predicate about me. A draw has its own moment, or none. */
export function resultLine(kind: VerdictKind, partner: string): string | null {
  switch (kind) {
    case 'win':
    case 'only-me':
      return `won Kelp Code against ${partner}`;
    case 'loss':
    case 'only-them':
      return `played Kelp Code, and ${partner} took this one`;
    case 'called-off-me':
      return `called off a Kelp Code duel with ${partner}`;
    default:
      return null;
  }
}

export const VERDICTS: Record<VerdictKind, readonly string[]> = {
  'in-sync': [
    'In sync. {guesses} each. Paws held.',
    'Same number, different words. You two are tuned to one tide.',
    '{guesses} each. Somewhere a kelp forest is swaying in time.',
  ],
  'both-away': [
    'Both words slipped the net. Well hidden, both of you.',
    'Two words, two clean getaways. The kelp keeps its reputation.',
    'Neither word came quietly. Call it a draw for mischief.',
  ],
  win: [
    'You, by {diff}. {partner} wants a word with you.',
    'You had it with {diff} to spare. Try to look humble.',
    'Your paws were quicker by {diff}. The kelp is impressed.',
  ],
  loss: [
    '{partner} by {diff}. Rematch?',
    '{partner} got there {diff} sooner. Hide something meaner next time.',
    'This tide goes to {partner}, by {diff}. Yours is the next one in.',
  ],
  'only-me': [
    'You cracked it. Yours stayed tied up.',
    'You found theirs, and nobody found yours. Tidy work at both ends.',
    'One knot undone, one knot holding. Both of them suit you.',
  ],
  'only-them': [
    '{partner} cracked yours. Theirs got away.',
    '{partner} hid that one well, and found yours too. Ask them how.',
    'Yours came loose, theirs held fast. {partner} ties a good knot.',
  ],
  'called-off-me': [
    'You called this one off. Here is how it stood.',
    'You let this duel drift. These are the boards it left behind.',
    'You hauled this one in early. No harm done; here are both words.',
  ],
  'called-off-them': [
    '{partner} called this one off. Here is how it stood.',
    '{partner} let this duel drift. These are the boards it left behind.',
    '{partner} hauled this one in early. No harm done; here are both words.',
  ],
};

export const PROMPTS: readonly { id: string; text: string }[] = [
  { id: 'trip', text: 'A word from the last trip you two took.' },
  { id: 'morning', text: 'How this morning felt, in one word.' },
  { id: 'catchphrase', text: 'Something {partner} says a lot.' },
  { id: 'reach', text: 'Something within reach right now.' },
  { id: 'picnic', text: 'A thing you would pack for a picnic.' },
  { id: 'watched', text: 'A word from the last thing you watched together.' },
  { id: 'weather', text: 'The weather where you are.' },
  { id: 'smile', text: 'A small thing that made you smile today.' },
  { id: 'meaning-to', text: 'Something you two keep meaning to do.' },
  { id: 'rescue', text: 'The first thing you would rescue from a sinking raft.' },
  { id: 'smell', text: 'A smell that takes you straight back somewhere.' },
  { id: 'pocket', text: 'Something at the bottom of your bag or pocket.' },
  { id: 'colour', text: 'The best colour for a front door.' },
  { id: 'kitchen', text: 'The noisiest thing in a kitchen.' },
  { id: 'crisp', text: 'A snack you would not share without being asked.' },
  { id: 'verb', text: 'What your hands were doing an hour ago.' },
  { id: 'animal', text: 'An animal {partner} would get along with.' },
  { id: 'song', text: 'A word from a song that is stuck in your head.' },
  { id: 'walk', text: 'Something you always notice on a walk.' },
  { id: 'fear', text: 'A harmless thing you are oddly wary of.' },
  { id: 'texture', text: 'How your favourite jumper feels.' },
  { id: 'first', text: 'A detail from the day you two met.' },
  { id: 'market', text: 'Something you would haggle over at a market.' },
  { id: 'shed', text: 'A tool you own and have barely used.' },
  { id: 'dream', text: 'The one thing you remember from a recent dream.' },
  { id: 'dessert', text: 'A pudding ingredient, but not the obvious one.' },
  { id: 'argument', text: 'The silliest thing you two have debated.' },
  { id: 'window', text: 'What you can see from the nearest window.' },
  { id: 'school', text: 'A school subject you secretly liked.' },
  { id: 'machine', text: 'A machine that would make a good robot.' },
  { id: 'beach', text: 'Something the tide might leave behind.' },
  { id: 'gift', text: 'A present you still think about.' },
  { id: 'mood', text: 'The mood of a Sunday, around four o’clock.' },
  { id: 'map', text: 'A feature on an old map.' },
  { id: 'insult', text: 'A very mild insult.' },
  { id: 'praise', text: 'The quality in {partner} you would bottle.' },
  { id: 'storm', text: 'What you would want beside you in a power cut.' },
  { id: 'sport', text: 'A move from a sport you do not play.' },
  { id: 'vegetable', text: 'The most underrated vegetable.' },
  { id: 'costume', text: 'Part of a costume you once wore.' },
];

export const WAITING: readonly string[] = [
  'Your board is in the bottle.',
  'Sealed until {partner} finishes. Meanwhile:',
  'Tide is out. Plenty of shore to comb.',
  'No peeking. Not that you could.',
  'Your half is done. The kelp has the rest.',
  'Corked, stamped and floating. Over to {partner}.',
  'Good work. Now act casual.',
  'The knots are holding until {partner} is through.',
  'Your guesses are under the big rock. The otter knows which.',
  'Nothing to do here but look mysterious.',
  '{partner} has all the time in the sea.',
  'One board ashore, one still swimming.',
];

/** One caption under the board after a guess, or null when there is nothing worth saying. */
export function rowQuip(marks: readonly Mark[], guessesUsed: number, left: number): string | null {
  const count = (mark: Mark) => marks.filter((m) => m === mark).length;
  const n = marks.length;
  if (count('anchored') === n) {
    if (guessesUsed === 1) return 'First try. Are you two sharing a brain?';
    if (guessesUsed === 2) return 'Second try. That is barely a disguise.';
    return left === 0 ? 'On the very last one. Never in doubt.' : null;
  }
  if (left === 0) return null;
  if (left === 1) return 'Last one. Make it count.';
  if (count('anchored') === n - 1) return 'So close the kelp is twitching.';
  if (count('gone') === n) return 'Clean miss. Still useful.';
  if (count('adrift') === n) return 'Every letter right, every place wrong.';
  if (count('gone') === 0) return 'All the letters are here. Shuffle the raft.';
  if (left === 5 && count('anchored') === 0) return 'Halfway. The kelp is feeling smug.';
  if (count('gone') === n - 1 && count('adrift') === 1) return 'One bubble. Follow it.';
  return null;
}

export const HOW_TO: readonly string[] = [
  'Hide a word for {partner}. They hide one for you.',
  'Guess their word. Each guess must be a real word.',
  'After each guess every letter gets a mark.',
  'Ten guesses. Go at your own pace; nothing is timed.',
  'When you have both finished, the boards open side by side. Fewer guesses wins. The same number is In sync, which is the best result of all.',
];

export const METER: Record<Commonness, { text: string; note?: string }> = {
  common: { text: 'Fair game. A word most people know.' },
  deep: { text: 'That is a deep find. Sure?', note: '{partner} gets a heads-up that it is a deep one.' },
  raft: { text: 'A Raft word. Only you two know this one. Sure?' },
};

/** Fixed interface strings. {p} is the partner's name, {ps} its possessive, {n} a number. */
export const T = {
  tagline: 'Hide a word. Crack theirs.',
  back: 'Back to the shore',
  hide: 'Hide a word',
  practise: 'Practise',
  howTo: 'How to play',
  settings: 'Settings',
  legend: 'Legend',
  menu: 'More',
  offline: 'Offline',
  plateFull: 'Three duels on your plate. Finish one, or practise.',

  noDuels: 'No duels yet.',
  noneOpened: 'First reveal still to come.',
  forYou: 'For you',
  waitingOn: 'Waiting on {p}',
  history: 'History',
  showMore: 'Show more',
  revealReady: 'The reveal is ready',
  revealSub: 'Both boards are in.',
  inviteRow: '{p} hid a {n}-letter word for you',
  hideBack: 'Hide one back',
  crackRow: 'Crack {ps} word · {n} letters',
  myInvite: 'Your {n}-letter word is waiting for {p}',
  passedRow: '{p} passed on this one',
  sealedRow: 'Sealed until {p} finishes',
  clear: 'Clear',
  peek: 'Peek at my word',
  nudge: 'Give a nudge',
  nudged: 'Nudge sent. No rush.',
  withdraw: 'Withdraw',
  withdrawAsk: 'Take your word back?',
  withdrawBody: '{p} has not answered it yet. The invite disappears for both of you.',
  emptyTitle: 'No words in the kelp yet',
  emptyBody: 'Hide a word for {p}, then crack the one they hide for you.',
  calledOff: 'Called off',
  inSync: 'In sync',
  bothAway: 'Both away',

  newTitle: 'Hide a word for {p}',
  answerTitle: '{p} hid a {n}-letter word. Hide one back.',
  length: 'Length',
  letters: '{n} letters',
  holdCourse: 'Hold course',
  holdCourseHint: 'Anchored letters must stay put in later guesses.',
  holdCourseBreak: 'Hold course: keep {letter} in spot {n}.',
  needsLetters: 'Needs {n} letters.',
  notLetters: 'Letters only, please.',
  repeat: 'Already in the net.',
  unknownSecret: 'Not in our dictionary. Asking {p} to vouch would rather give it away.',
  double: 'Double letter. Sneaky.',
  idea: 'Need an idea?',
  anotherIdea: 'Another idea?',
  send: 'Tie it in kelp',
  sendStart: 'Tie it in kelp and start',
  yesHide: 'Yes, hide it',
  pickAnother: 'Pick another',
  notNow: 'Not now',
  hidden: 'Hidden. {p} will get a nudge.',
  passTitle: 'Pass on this one?',
  passBody: '{ps} word goes back in their pocket.',
  passYes: 'Pass',
  goneTitle: 'This word drifted off',
  goneBody: '{p} withdrew it, or it was already answered.',
  needsConnection: 'Starting the duel needs a connection. Your word is safe here.',
  startsLater: 'Your word is in. The duel starts as soon as you are back online.',
  gotThereFirst: '{p} got there first. Duel on!',
  alreadySent: 'Already sent.',
  failed: 'That did not go through. Your word is safe here; try again.',

  crackTitle: 'Crack {ps} word',
  deepWater: 'Deep water: this one is off the common list.',
  left: '{n} left',
  lastOne: 'Last one.',
  myWord: 'Your word',
  showWord: 'Show the word you hid',
  letGo: 'Let this one go',
  letGoAsk: 'Stop guessing this word?',
  letGoBody: 'It counts as not cracked, and you still get the reveal.',
  letGoYes: 'Let it go',
  keepGoing: 'Keep going',
  callOff: 'Call it off',
  callOffAsk: 'Call off the whole duel?',
  callOffBody: 'It ends for both of you at once and counts as a win for {p}.',
  noDuel: 'No duel here',
  noDuelBody: 'It may have been tidied away, or the link is an old one.',
  crackedIn: 'Cracked in {n}.',
  gotAway: 'This one got away.',
  saving: 'Saving your board…',
  safeOffline: 'Your board is safe here and will be sent when you are back online.',
  practiseHint: 'A {n}-letter word, no waiting',
  tideTable: "Today's Tide Table",
  tideTableHint: 'The daily word for both of you',

  revealTitle: 'The reveal',
  hid: '{p} hid',
  youHid: 'You hid',
  away: 'got away',
  unfinished: 'unfinished',
  noGuesses: 'no guesses',
  later: '{ps} word arrives when their phone is next online.',
  deepFind: 'Deep find',
  twin: 'Twin words',
  rematch: 'Rematch',
  rematchTheirs: '{p} wants a rematch. Hide yours',
  rematchSent: 'Rematch sent',
  openBoard: 'Open the board',

  practiceTitle: 'Practise',
  showMe: 'Show me',
  showMeAsk: 'Show the word?',
  showMeBody: 'It counts as not cracked.',
  answerWas: 'It was {word}.',
  totals: 'Played {played} · cracked {cracked} · average {average}',
  next: 'Next word',
  distribution: 'Words cracked, by number of guesses',
  practiceCracked: 'Cracked in {n}',

  dictLoading: 'Fetching the dictionary…',
  dictError: 'The dictionary has not washed in yet. Connect once and it stays on this phone.',
  retry: 'Retry',
  keyboard: 'Keyboard',
  keyboardHint: 'Shared by all your word games.',
  defaultLength: 'Usual length',
  defaultHold: 'Hold course by default',

  widgetInvite: '{p} hid a word for you',
  widgetCrack: '{n} to crack',
  widgetWaiting: 'Your words are waiting for {p}',
  noticeInvite: '{me} hid a word for you',
  noticeInviteBody: '{n} letters. Hide one back to start.',
  noticeReady: "{mes} word is ready to crack",
  noticeReadyBody: '{n} letters, ten guesses, no rush.',
  noticeNudge: '{me} is waiting on a word',
  noticeNudgeBody: 'No rush. It is in Kelp Code when you are.',
} as const;

export const t = (key: keyof typeof T, vars?: Vars): string => fill(T[key], vars);
