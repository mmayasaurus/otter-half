// Every string the kit shows or announces. Voice: warm, brief, a little dry, on the couple's side.
import { hashSeed } from '@/kits/word-kit';
import type { Mark, Word } from '@/kits/word-kit';
import type { ToastKind } from './types';

/** The same word gets the same line on both phones (and in tests). */
export function pickLine<T>(variants: readonly T[], word: string | null | undefined, kind: string): T {
  return variants[hashSeed(word ?? '', kind) % variants.length];
}

const UP = (word: string) => word.toUpperCase();
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** These share a toast with a button: two lines at 360 px, so about 35 characters. */
const UNKNOWN = [
  'Not in our dictionary. Should it be?',
  'The dictionary shrugs. Do you?',
  'No sign of that one ashore.',
] as const;
const REPEAT = [
  'Already in the net.',
  'Caught that one earlier.',
  "That one's already drying on the line.",
  'You have that one aboard.',
] as const;
const NICE: Readonly<Record<number, readonly [string, string]>> = {
  3: ['Got it.', 'Into the net.'],
  4: ['Nice.', 'Tidy.'],
  5: ['Lovely catch.', 'Well spotted.'],
  6: ["Now that's a word.", 'Handsome.'],
  7: ['Big one!', 'Mind the net!'],
  8: ['What a haul!', 'Call the harbour master!'],
};
const DEEP = [
  (w: string) => `Deep find! ${w} goes in the Pocket.`,
  (w: string) => `${w}! Rare one. Pocketed.`,
  (w: string) => `From way down: ${w}! Into the Pocket.`,
] as const;

export const copy = {
  toast: {
    unknown: (word: Word | null) => pickLine(UNKNOWN, word, 'unknown'),
    unknownPlain: 'Not in our dictionary.',
    unknownAsked: (partner: string) => `${partner} hasn't decided on that one yet.`,
    unknownYours: (partner: string) => `${partner} asked about that one. Your call.`,
    unknownWaiting: 'That one is still waiting for a verdict.',
    repeat: (word: Word | null) => pickLine(REPEAT, word, 'repeat'),
    short: (n: number, word: Word | null) =>
      pickLine([`A bit short. ${n} letters or more.`, `Needs at least ${n} letters.`], word, 'short'),
    shortPlain: 'A bit short.',
    notLetters: 'Letters only, a to z.',
    tooLong: (n: number) => `At most ${n} letters here.`,
    rule: "That doesn't fit this puzzle.",
    notReady: 'The dictionary is still washing in. One moment.',
    nice: (length: number, word: Word | null) => pickLine(NICE[Math.min(8, Math.max(3, length))], word, 'nice'),
    deepFind: (word: Word) => pickLine(DEEP, word, 'deep-find')(UP(word)),
    vouchButton: "That's a word!",
    decideButton: 'Decide',
  },
  vouch: {
    sheetTitle: "That's a word!",
    decideTitle: 'Is it a word?',
    ask: 'Not in our dictionary. Think it should be?',
    askButton: (partner: string) => `Ask ${partner} to vouch`,
    asked: (partner: string) => `Asked. ${partner} will see it next time they're on the Word Shore.`,
    askedToast: (partner: string, word: Word) => `Asked ${partner} to vouch for ${UP(word)}.`,
    pending: (partner: string) => `${partner} hasn't decided on this one yet.`,
    yours: (partner: string) => `${partner} asked about this one first. The verdict is yours.`,
    declined: (who: string, days: number) => `${who} passed on this one for now. You can ask again in ${plural(days, 'day')}.`,
    you: 'You',
    full: (partner: string) => `Five words are already waiting for ${partner}. One verdict at a time.`,
    noPartner: 'Once your partner joins the Raft, they can vouch for words like this.',
    vouched: "It's already a word on this Raft. Try it again.",
    failed: "That didn't go through. Try again in a moment.",
    done: 'Done',
  },
  inbox: {
    banner: (asker: string, n: number) => (n === 1 ? `${asker} thinks this is a word` : `${asker} thinks ${n} of these are words`),
    heading: (asker: string, seed: string) => pickLine([`${asker} thinks these are words`, 'Verdicts wanted'], seed, 'inbox'),
    askedIn: (title: string) => `asked in ${title}`,
    vouch: 'Vouch',
    decline: 'Not this time',
    decided: { vouched: 'Vouched', declined: 'Not this time' },
    undo: 'Undo',
    offline: "You're offline. This will keep.",
    failed: "That didn't save. Try again in a moment.",
    empty: 'No words waiting for your verdict.',
    nowAWord: (word: Word) => `${UP(word)} is now a word on this Raft.`,
  },
  decision: {
    vouchedOne: (partner: string, word: Word) => `${partner} vouched for ${UP(word)}. It's a word on this Raft now.`,
    declinedOne: (partner: string, word: Word) => `${partner} passed on ${UP(word)} this time.`,
    vouchedMany: (partner: string, n: number) => `${partner} vouched for ${n} of your words`,
    declinedMany: (partner: string, n: number) => `${partner} passed on ${n} of your words this time.`,
    andPassed: (n: number) => ` and passed on ${n}`,
  },
  marks: {
    name: { anchored: 'Anchored', adrift: 'Adrift', gone: 'Gone' } satisfies Record<Mark, string>,
    meaning: {
      anchored: 'right letter, right spot',
      adrift: 'in the word, wrong spot',
      gone: 'not in the word',
    } satisfies Record<Mark, string>,
    legend: 'What the marks mean',
  },
  trace: {
    tipAdjacent: 'Swipe through letters, or tap them one by one.',
    tipLine: 'Drag along a word, or tap its first and last letter.',
    notStraight: 'Not in a straight line.',
    notBeside: 'That one is out of reach.',
    commit: 'Catch it',
    clear: 'Clear',
    grid: 'Letter grid',
    startSet: (letter: string) => `Start at ${letter}. Now tap the last letter.`,
    cleared: 'Cleared',
    cell: (row: number, col: number, letter: string) => `row ${row}, column ${col}, ${letter ? `letter ${letter}` : 'hidden letter'}`,
    inPath: (n: number, of: number) => `${n} of ${of} in path`,
    spent: 'spent',
    foundBy: (name: string) => `part of a word found by ${name}`,
    outcome: { ok: 'caught', repeat: 'already in the net', bad: 'not a word' },
  },
  rack: {
    empty: 'Tap letters to build a word',
    shuffle: 'Shuffle letters',
    backspace: 'Remove last letter',
    submit: 'Catch',
    entry: 'Your word',
    rack: 'Your letters',
  },
  keyboard: {
    label: 'Letter keyboard',
    enter: 'Enter',
    backspace: 'Delete letter',
    notAvailable: 'not available',
  },
  timer: {
    label: 'Time left',
    noClock: 'No clock',
    done: 'Done',
    paused: 'Paused',
    minute: '1 minute left',
    seconds: (n: number) => `${n} seconds left`,
    up: 'Time',
  },
  found: {
    empty: 'Nothing in the net yet.',
    more: (n: number) => `+${n} more`,
    deep: 'deep find',
    shared: 'found by both',
    words: (n: number) => plural(n, 'word'),
    points: (n: number) => plural(n, 'point'),
    foundBy: (word: string, name: string) => `${word}, found by ${name}`,
    list: 'Found words',
  },
  row: {
    guess: (body: string) => `Guess: ${body}.`,
    word: (body: string) => `Word: ${body}.`,
    empty: (n: number) => `${n} empty`,
  },
  howTo: { gotIt: 'Got it' },
  prefs: {
    keyboard: 'Letter keyboard',
    qwerty: 'QWERTY',
    abc: 'A to Z',
    keyboardHint: 'A to Z has bigger keys.',
    calm: 'Calm mode',
    calmHint: 'No clocks in solo and co-op play',
    confirm: 'Confirm before catching',
    confirmHint: 'Swipes wait for a tap on Catch it',
  },
} as const;

/** What say(kind) shows when the caller passes no text. */
export function defaultToastText(kind: ToastKind, word: Word | null, canAsk: boolean): string {
  switch (kind) {
    case 'unknown':
      return canAsk ? copy.toast.unknown(word) : copy.toast.unknownPlain;
    case 'repeat':
      return copy.toast.repeat(word);
    case 'short':
      return copy.toast.shortPlain;
    case 'rule':
      return copy.toast.rule;
    case 'nice':
      return copy.toast.nice(word?.length ?? 4, word);
    case 'deep-find':
      return word ? copy.toast.deepFind(word) : 'Deep find!';
  }
}
