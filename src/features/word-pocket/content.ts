// Every line the Pocket says. Warm, brief, dry; it never claims to know what a word means.
import { hashSeed } from '@/kits/word-kit';
import type { Fact, Shelf } from './logic/facts';
import type { Kind } from './logic/pocket';
import type { Proposal } from './logic/propose';
import type { Filter, Sort } from './logic/album';

export const count = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

export const HOW_TO = [
  "Odd words you play land here, with the finder's name on them.",
  "We don't know what they mean either. Write what you two say they mean.",
  'Either of you can rewrite a meaning. The old one stays underneath.',
  'Made-up words count too, once your partner vouches.',
] as const;

/** Openings, never answers. Both phones show the same one for a word. */
export const PROMPTS = [
  'The sound a sofa makes when …',
  'To leave a room while pretending to …',
  'A very small amount of …',
  'What you call it when the tea …',
  'The feeling of finding one sock and …',
  'Someone who always …',
  'A tool for getting the last bit out of …',
  "Weather that can't decide whether …",
  'The face you make when the lift …',
  'To hum along without knowing …',
  'The part of the biscuit that …',
  'A walk that was meant to be short but …',
  'The drawer where you keep …',
  'To nod wisely about …',
  'A knot that only happens when …',
  'The quiet just after somebody …',
  'What a duck thinks about while …',
  'To rearrange the cushions until …',
  'The one chair that nobody …',
  'A plan made entirely of …',
  'How the washing looks at you when …',
  'The noise of a jar that refuses to …',
  'To read the same page twice because …',
  'An island about the size of …',
] as const;

export const STONE_QUESTIONS = [
  'What do you two reckon it means?',
  'Nobody here knows. Care to decide?',
  'One of you must have a theory.',
  "It's yours to define. No pressure at all.",
  'Say it out loud twice. Any clearer?',
  'It looks like it means something. What?',
] as const;

export const CEREMONY: Readonly<Record<number, string>> = {
  25: 'Twenty-five odd words. The pocket is starting to bulge.',
  50: 'Fifty words. The otter has begun to rattle when it swims.',
  100: 'A hundred words. You could write very strange letters.',
  250: 'Two hundred and fifty. That is a proper collection, and nobody can say of what.',
  500: 'Five hundred words. Somewhere a dictionary is feeling watched.',
  1000: 'A thousand words. The otter would like a second pocket, please.',
};

/** Feed lines, read after "Robin and Sam". The kit cuts them at 90 characters. */
export const LINES_FEED: Readonly<Record<number, string>> = {
  10: 'wrote 10 meanings for words nobody else uses',
  25: 'wrote 25 meanings, and stand by most of them',
  50: 'wrote 50 meanings for words nobody else uses',
  100: 'wrote 100 meanings: a small dictionary, agreed by two',
  250: 'wrote 250 meanings, which is more than some dictionaries dare',
  500: 'wrote 500 meanings and now speak a language of their own',
};

export const FEED = {
  firstLine: (word: string) => `decided what '${word}' means`,
  alphabet: 'found an odd word for every letter of the alphabet',
};

export const REASON = {
  line: 'Wrote a meaning',
  lines: 'Our own dictionary',
  alphabet: 'Filled the alphabet shelf',
} as const;

const KIND_PHRASE: Record<Kind, string> = { thing: 'a thing', doing: 'a doing word', describing: 'a describing word', noise: 'a noise' };

export const SORT_LABEL: Record<Sort, string> = { newest: 'Newest', alpha: 'A to Z', length: 'Longest', finder: 'By finder' };

export const copy = {
  title: 'The Pocket',
  tabsLabel: 'Parts of the Pocket',
  tabs: { finds: 'Finds', vouches: 'Vouches', league: 'League', today: 'Today' },
  howToButton: 'How the Pocket works',
  howToTitle: 'How the Pocket works',
  vouchBadge: (n: number) => `${count(n, 'word')} waiting for you`,

  // Finds
  verdicts: (partner: string, n: number) => `${partner} has ${count(n, 'word')} for you to judge`,
  verdictsHint: 'Tap to have your say',
  stone: "Today's stone",
  sayIt: 'Say what it means',
  total: (n: number) => `${count(n, 'word')} in the Pocket`,
  shares: (mine: number, theirs: number, partner: string) => `You found ${mine} · ${partner} found ${theirs}`,
  sharesAlone: 'All found by you, so far',
  toGo: (n: number, next: number) => `${n.toLocaleString('en')} to go until ${next.toLocaleString('en')}`,
  pastAll: 'Well past a thousand. The otter needs a bigger pocket.',
  queued: (n: number) => `${n} more will wash in once you're back online.`,
  filters: 'Show',
  all: 'All',
  starred: 'Starred',
  blank: 'Needs a meaning',
  letter: (letter: string) => `Starts with ${letter.toUpperCase()}`,
  removeLetter: 'Show every letter again',
  withCount: (label: string, n: number) => `${label} · ${n.toLocaleString('en')}`,
  sort: 'Sort',
  noMeaning: 'No meaning yet. Any ideas?',
  noMeaningShort: 'No meaning yet',
  foundIn: (game: string, date: string) => `found in ${game} · ${date}`,
  saving: 'waiting for a connection',
  newDot: 'new since your last visit',
  empty: {
    title: 'Nothing in the pocket yet',
    body: 'Play an odd word in any word game and it lands here with your name on it.',
    action: 'Find a word game',
  },
  emptyFilter: (filter: Filter): string => {
    switch (filter.by) {
      case 'starred':
        return 'No favourites yet. Tap a star on any word.';
      case 'letter':
        return `Nothing under ${filter.letter.toUpperCase()} yet.`;
      default:
        return 'Every word here means something. Impressive.';
    }
  },
  showAll: 'Show all',

  // Word page
  meaning: 'What we say it means',
  rewrite: 'Rewrite it',
  change: 'Change my line',
  before: (name: string) => `Before that, ${name} said:`,
  backOnTop: 'Put mine back on top',
  origin: 'Where it came from',
  foundBy: (name: string, game: string, date: string) => `Found by ${name} in ${game} on ${date}`,
  vouchedBy: (asker: string, game: string, judge: string, date: string) => `Asked by ${asker} in ${game} · vouched for by ${judge} on ${date}`,
  another: 'Another nameless one',
  more: (word: string) => `More for ${word}`,
  remove: 'Remove from this Raft',
  removeAsk: {
    title: (word: string) => `Remove ${word} from this Raft?`,
    body: 'Word games will stop accepting it. Finished games stay as they are, and its meaning is kept in case it returns.',
    confirm: 'Remove it',
    cancel: 'Keep it',
  },
  removed: (word: string) => `${word} is off the list.`,
  orphan: "No longer on this Raft's list. We kept what you said about it.",
  notHere: "That word isn't in the Pocket",
  notHereBody: 'It may still be out there. Odd words arrive when one of you plays them.',
  backToPocket: 'Back to the Pocket',

  // Editor
  kindLabel: 'What kind of word?',
  save: 'Save',
  removeLine: 'Remove my line',
  lineGone: 'Your line is gone',
  undo: 'Undo',
  counter: (used: number, max: number) => `${used} of ${max}`,
  left: (n: number) => (n === 0 ? 'That is all the room there is' : `${count(n, 'character')} left`),
  partnerWrote: (partner: string, text: string) =>
    `${partner} just wrote: '${text}'${/[.!?…]$/.test(text) ? '' : '.'} If you save, yours goes on top and theirs stays underneath.`,

  // Vouches
  forYou: 'Waiting for you',
  forPartner: (partner: string) => `Waiting for ${partner}`,
  asked: (game: string) => `asked in ${game}`,
  takeBack: 'Take it back',
  takeBackLabel: (word: string) => `Take ${word} back`,
  takenBack: 'Taken back.',
  house: 'Words on this Raft',
  houseRow: (asker: string, game: string, judge: string, date: string) => `asked by ${asker} in ${game} · vouched for by ${judge} · ${date}`,
  passed: 'Passed on for now',
  vouchAfterAll: 'Vouch after all',
  vouchAfterAllLabel: (word: string) => `Vouch for ${word} after all`,
  askAgain: 'Ask again',
  askAgainLabel: (word: string) => `Ask again about ${word}`,
  nowAWord: (word: string) => `${word} is a word on this Raft now.`,
  noHouse: 'No house words yet',
  noHouseBody: (partner: string) => `Got a word only you two use? Put it forward. If ${partner} vouches, every word game will take it.`,
  putForward: 'Put a word forward',
  yourWord: 'Your word',
  fetching: 'Fetching the dictionary …',
  fetchFailed: 'Could not fetch the dictionary.',
  tryAgain: 'Try again',
  seeWord: 'See its page',
  failed: "That didn't go through. Try again in a moment.",

  // League
  leagueLine: 'Friendly records. Nobody is keeping a total.',
  together: 'Together',
  bothPlayed: "Days we've both played",
  inPocket: (n: number) => (n === 1 ? 'word in the Pocket' : 'words in the Pocket'),
  ofOurOwn: (n: number) => (n === 1 ? 'word of our own' : 'words of our own'),
  bestTogether: 'Best together',
  headToHead: 'Head to head',
  versus: (me: number, theirs: number, draws: number, partner: string) =>
    [`You ${me}`, `${partner} ${theirs}`, ...(draws > 0 ? [`${draws} level`] : [])].join(' · '),
  longest: "Longest word we've kept",
  letters: (n: number) => count(n, 'letter'),
  mostPlayed: 'Most-played game',
  oddFacts: 'Odd facts',
  shelf: 'The alphabet shelf',
  shelfFull: '26 of 26. Every letter has a word.',
  nothingUnder: (letter: string) => `Nothing under ${letter.toUpperCase()} yet.`,
  leagueEmpty: { title: 'The league starts with one game', body: 'Play any word game, together or alone, and the first record appears here.' },

  // Today
  forYouToday: 'For you',
  puzzles: "Today's puzzles",
  pick: 'Or pick a game',
  done: 'Done',
  quiet: 'All quiet on the Word Shore.',

  // Widget
  widgetVerdicts: (n: number) => `${count(n, 'word')} for you to judge`,

  someone: 'someone',
  unknownGame: 'a word game',
  ownGame: 'the Pocket',
  tuck: 'Tuck them back in',
} as const;

/** While the Raft has one member. */
export const SOLO = {
  stone: 'What do you reckon it means?',
  lines: 'Your partner can add their own line once they join.',
  noHouseBody: 'Got a word only you two will use? Once your partner is aboard, they can vouch for it.',
  gateTitle: 'It takes two to agree on a word',
  gateBody: 'Invite your partner to the Raft. A word you put forward counts as soon as they vouch.',
} as const;

const LIST = new Intl.ListFormat('en-GB', { type: 'disjunction' });

export function shelfLine({ lit, missing }: Pick<Shelf, 'lit' | 'missing'>): string {
  if (missing.length === 0) return copy.shelfFull;
  if (missing.length > 5) return `${lit} of 26.`;
  return `${lit} of 26. Nothing under ${LIST.format(missing.map((letter) => letter.toUpperCase()))} yet.`;
}

export interface FactNames {
  person(id: string): string;
  game(id: string): string;
  date(at: number): string;
}

const upperFirst = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export function factLine(fact: Fact, names: FactNames): string {
  switch (fact.id) {
    case 'first-letter':
      return `You two have a soft spot for ${fact.letter.toUpperCase()}: ${count(fact.n, 'word')} start with it.`;
    case 'spiky':
      return `${fact.n} of your words have a J, Q, X or Z in them. Show-offs.`;
    case 'best-beach':
      return `${upperFirst(names.game(fact.moduleId))} is your best beach for odd words: ${fact.n} so far.`;
    case 'first-find':
      return `It all started with ${fact.word}, dug up by ${names.person(fact.by)}.`;
    case 'big-day':
      return `On ${names.date(fact.at)} you pocketed ${count(fact.n, 'word')} in one day.`;
    case 'both-days':
      return `On ${count(fact.n, 'day')} you have both brought something home.`;
    case 'no-vowels':
      return `${fact.word} has no vowels and no shame.`;
    case 'doubles':
      return `${fact.n} of your words have double letters.`;
    case 'both-lines':
      return `You have both had your say on ${count(fact.n, 'word')}.`;
    case 'twin-stars':
      return `${count(fact.n, 'word')} have both your stars.`;
    case 'noises':
      return `${fact.n} of your meanings are just noises. Correct.`;
    case 'house-words':
      return `${count(fact.n, 'word')} exist only on this Raft.`;
  }
}

/** What the sheet says about a word; '' when the kit's own prompt takes over. */
export const PROPOSAL_LINE: Record<Proposal['plan'], string> = {
  empty: 'Three to eight letters. Something only you two say?',
  letters: 'Letters only, a to z.',
  short: 'Three letters or more.',
  long: 'Eight letters at most, so every game can use it.',
  vouched: 'Already a word on this Raft.',
  base: 'The dictionary already knows this one. Play it any time.',
  ask: '',
};

export const promptFor = (word: string): string => PROMPTS[hashSeed('word-pocket', 'prompt', word) % PROMPTS.length]!;
export const questionFor = (dayKey: string): string => STONE_QUESTIONS[hashSeed(dayKey, 'ask') % STONE_QUESTIONS.length]!;

/** For screen readers. */
export const sr = {
  star: (word: string, stars: { mine: boolean; theirs: boolean }, partner: string) => {
    if (stars.mine) return stars.theirs ? `Unstar ${word}. You both starred it` : `Unstar ${word}`;
    return stars.theirs ? `Star ${word}. ${partner} starred it` : `Star ${word}`;
  },
  card: (item: { word: string; kind: Kind | null; meaning: string | null; origin: string; isNew: boolean; pending: boolean }) =>
    [
      item.kind ? `${item.word}, ${KIND_PHRASE[item.kind]}.` : `${item.word}.`,
      item.meaning ? (/[.!?…]$/.test(item.meaning) ? item.meaning : `${item.meaning}.`) : `${copy.noMeaningShort}.`,
      `${item.origin}.`,
      ...(item.isNew ? ['New since your last visit.'] : []),
      ...(item.pending ? ['Waiting for a connection.'] : []),
    ].join(' '),
  found: (name: string, game: string, date: string) => `Found by ${name} in ${game}, ${date}`,
  niche: (letter: string, n: number) => `${letter.toUpperCase()}, ${n === 0 ? 'no words yet' : count(n, 'word')}`,
  versus: (game: string, me: number, theirs: number, draws: number, partner: string) =>
    `${game}. You ${me}, ${partner} ${theirs}${draws > 0 ? `, ${draws} level` : ''}.`,
  best: (game: string, label: string, value: string) => `${game}. ${label}: ${value}`,
  stone: (word: string) => `Today's stone: ${word}. Open its page`,
  house: (word: string, meaning: string) => `${word}. ${meaning}. Open its page`,
  ceremony: (words: readonly string[]) => `The pocket otter turns out its pouch: ${words.join(', ')}`,
} as const;
