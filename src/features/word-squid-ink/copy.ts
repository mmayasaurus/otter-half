// Every line Squid Ink says. {p} is the partner's name.
import type { Forecast } from './forecast';
import type { FillLevel, Refusal } from './rules';
import type { Pack, SealKind } from './types';

export const STRINGS = {
  title: 'Squid Ink',
  tagline: 'Notes for each other, sealed in ink.',
  back: 'Back to the shore',
  howTo: 'How to play',
  settings: 'Settings',
  help: 'Help',
  menu: 'Note options',
  retry: 'Try again',
  offline: 'Offline',
  needsNet: 'Needs a connection',
  loading: 'Unrolling the paper',

  // lobby
  forYou: 'For you',
  onItsWay: 'On its way',
  showAll: 'Show all {n}',
  write: 'Write a note',
  noteFrom: 'A note from {p}',
  noteTo: 'A note for {p}',
  letters: '{n} letters',
  unopened: 'Unopened',
  giftWaiting: 'A letter is waiting',
  emptyTitle: 'No ink in the water.',
  emptyBody: 'Write {p} a sentence and the squid will see to the rest. Or, while the sea is quiet:',
  aloneBody: 'Solo lines are ready now. Notes start once your partner joins the Raft.',
  soloAction: 'Solve a solo line',
  turnAction: 'Your turn in {g}',
  tableAction: "Today's {g}",
  shelf: 'Shelf',
  shelfCount: '{n} notes developed',
  shelfCountOne: '1 note developed',
  solo: 'Solo lines',
  soloCount: '{n} of {total} done',
  asked: '{p} would like you to read this one.',
  waitingSand: 'Waiting on the sand.',
  isOnIt: '{p} is on it.',
  tideHasIt: 'The tide has it',
  readItTo: 'Let {p} read it',
  leavesLater: "Leaves when you're back online",

  // writing
  writeTitle: 'Write a note',
  replyTitle: 'One back for {p}',
  replyWhy: 'Swaps use the same seal.',
  paper: 'Your note',
  sealLabel: 'Seal',
  tideHint: 'They guess letters while the tide comes in.',
  cipherHint: 'Every letter is swapped for another. They work out which.',
  look: 'How it will look',
  lookEmpty: 'Write a few words and the squid shows you what it will do to them.',
  lookCipher: 'A sample. The real swap is made when you send it.',
  hard: 'How hard',
  start: 'Letters to start with',
  extras: 'Title, hint and swap',
  extrasReply: 'Title and hint',
  titleField: 'Title',
  titleHint: 'Shown before they solve it',
  hintField: 'Hint line',
  hintHint: 'Something like: a thing we did last summer',
  swapSwitch: 'Make it a swap',
  swapSwitchHint: 'Asks {p} for one back, whenever they fancy. Then you compare.',
  send: 'Ink it and send',
  sent: 'Off it goes.',
  clear: 'Clear the paper',
  clearAsk: 'Clear the paper?',
  clearBody: 'The words, the title and the hint go back to the sea.',
  noticeVisible: 'Numbers and emoji stay visible.',
  noticeAccents: "Accents come back when it's solved.",
  noticeForeign: 'Letters outside a–z stay visible.',
  outgrownTide: 'This has outgrown the tide. Cipher will carry it.',
  outgrownCipher: 'This is a little short for a cipher. Tideline will carry it.',
  switchTide: 'Use Tideline',
  switchCipher: 'Use Cipher',
  limit: 'Twenty notes are still in the water. Let {p} catch up.',
  sendFailed: "That didn't send. It's saved here, try again.",
  gateTitle: 'Your note is safe here until they arrive.',
  gateBody: 'Invite your partner to the Raft and it can be on its way.',

  // playing
  note: 'The note',
  tide: 'Tide {n} of {max}',
  notIn: 'Not in the note: {l}',
  readSoFar: 'Read the note so far',
  found: '{l}, {n}.',
  arrived: '{l} is in.',
  undo: 'Undo',
  letGo: 'Let it go',
  letGoAsk: 'Let this one go?',
  letGoBody: '{p} can still read it to you.',
  letGoSolo: 'The line will be shown, and it comes round again later.',
  askOtter: 'Ask the otter for a letter',
  otterLeft: 'The otter has peeked. Letters it can still give: {n}.',
  otterSpent: "That's all the otter knows.",
  otterEnough: "The otter thinks you've got this.",
  otterCipherNote: 'Only {p} knows this one. Word ideas can help.',
  otterCipherPlain: 'Only {p} knows this one.',
  strip: 'Swapped letters, most frequent first',
  pickLetter: 'Pick a swapped letter',
  next: 'Next',
  settled: "That one's settled.",
  taken: '{l} is already settled somewhere else.',
  standing: '{l} is standing in for two letters.',
  fullWrong: "Every blank is full, but it isn't reading yet.",
  ideas: 'Word ideas',
  ideasTitle: 'Everyday words that fit',
  ideasNone: 'No everyday word fits. A name, maybe, or an ending like -ed or -s, or a wrong letter.',
  ideasOne: 'Exactly one everyday word fits.',
  ideasShow: 'Show it',
  ideasMore: 'and {n} more',
  ideasLoading: 'Fetching the dictionary',
  ideasFailed: 'Could not fetch the dictionary. Try again?',
  ideasStale: 'Otter Half has been updated. Reload to continue.',
  giftClam: 'A letter from {p}',
  giftTitle: 'Letters from {p}',
  giftLetter: '{l}',
  giftHad: '{l}. You had it already. Keep it as a compliment.',
  giftSpot: 'It has gone to every place it belongs.',
  newer: 'This note needs a newer Squid Ink. Reload to update.',
  reload: 'Reload',
  gone: 'This note drifted off.',
  goneBody: 'It may have been taken back, or the link is an old one.',
  hintLine: 'Hint: {h}',

  // the end
  dryFeet: 'Dry feet.',
  developed: 'Developed',
  developedTide: 'Developed with the tide at {n} of {max}',
  developedTime: 'Developed in {t}',
  withHelp: 'with a little help',
  accentsLater: "The accents arrive when {p}'s phone next surfaces.",
  pawTitle: 'Leave a paw print',
  pawLine: 'A line to go with it',
  pawSave: 'Leave it',
  pawEdit: 'Change it',
  pawLeft: 'Your paw print',
  pawFrom: '{p} left a paw print',
  writeBack: 'Write one back',
  keep: 'Keep it',
  kept: 'Kept',
  keptToast: 'Pressed into the Logbook.',
  post: 'Post the title',
  posted: 'Posted',
  postedToast: 'The title is in your feed. The words stay here.',
  failed: "That didn't work just now. Nothing is lost, try again.",
  lostTitle: 'The tide had this one.',
  lostBody: "The words are fine, they're with {p}.",
  letGoTitle: 'You let this one go.',
  askToRead: 'Ask {p} to read it to you',
  askedDone: '{p} knows you would like to hear it',
  soloLine: 'A solo line',
  openedToYou: '{p} opened this one for you.',
  youRescued: 'The otter saved the flag.',

  // the writer's side
  yourWords: 'Your words',
  gift: 'Gift a letter',
  giftHelp: 'Pick one that is still hidden. It arrives wrapped.',
  gifted: '{n} of {max} gifted.',
  giftSheet: 'Send {l} to {p}',
  giftNote: 'A line to go with it',
  giftSend: 'Send {l}',
  giftSent: '{l} is on its way.',
  giftFew: 'Only a few letters left. {p} has this.',
  takeBack: 'Take it back',
  takeBackAsk: "Take it back? They'll never know.",
  takeBackBody: 'The words go back to your paper.',
  takeBackReplace: 'The words go back to your paper, in place of the note you have half written.',
  tooLate: "Too late, they've opened it.",
  takenBack: 'Back on your paper.',
  letRead: 'Let them read it',
  lostWriter: 'Read it to them out loud, or let them read it here.',
  canRead: '{p} can read it now.',
  yourNoteDeveloped: 'Your note developed',

  // swaps
  wantsBack: '{p} would like one back, whenever you fancy.',
  folded: 'Your half is done. The numbers stay folded until both notes are.',
  foldedWriter: '{p} has finished yours. The numbers unfold once both notes are done.',
  seeSwap: 'See the swap',
  swapTitle: 'A swap',
  swapGone: 'This swap drifted off.',
  anotherSwap: 'Another swap',
  swapWaiting: 'Still in the water.',
  swapHidden: 'Folded for now.',
  wroteIt: '{p} wrote',
  youWrote: 'You wrote',
  solvedBy: '{p}: {r}',
  solvedByYou: 'You: {r}',

  // shelf
  all: 'All',
  forMe: 'For me',
  fromMe: 'From me',
  shelfEmpty: 'Nothing developed yet. The first note goes here.',
  shelfNone: 'None of these on the shelf yet.',
  marks: '{n} marks',
  markOne: '1 mark',
  noMarks: 'no marks',

  // solo
  soloIntro: 'Lines from the shore, for evenings when nobody has written.',
  nextLine: 'Next line',
  allDone: "You've read the whole beach. Lines you've solved can be played again.",
  lineNo: 'Line {n}',
  packDone: '{n} of {total}',
  sendThis: 'Send this one to {p}',
  sendThisAlone: 'Copy it to your paper',
  replaceAsk: 'Replace the note on your paper?',
  replaceBody: 'There is a half-written one there already.',
  replaceYes: 'Replace it',
  playAgain: 'Play it again',
  soloLost: 'The tide had this one. Here is what it said.',
  soloLetGo: 'Here is what it said.',
  noLine: 'That line is not on this beach.',

  // settings and widget
  ideasSwitch: 'Word ideas in ciphers',
  ideasSwitchHint: 'Lists everyday words that fit a pattern. The result says you had help.',
  widgetNew: 'A note from {p}, sealed in ink',
  widgetHalf: 'Half showing',
  widgetWrite: 'Write them something',
  widgetLast: 'Last one developed {d}',

  // notices for the other phone, {me} being the sender
  mailNotice: 'Something inky washed up',
  mailNoticeBody: 'A sealed note from {me}',
  hintNotice: 'A letter from {me}',
  hintNoticeBody: 'Wrapped up, for the note you are working on.',
  askNotice: 'The tide has your note',
  askNoticeBody: '{me} would like you to read it to them.',
} as const;

export type CopyKey = keyof typeof STRINGS;

export function fill(text: string, vars: Record<string, string | number> = {}): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole));
}
export const t = (key: CopyKey, vars?: Record<string, string | number>): string => fill(STRINGS[key], vars);

export const SEAL_NAME: Record<SealKind, string> = { tide: 'Tideline', cipher: 'Cipher' };

export const REFUSALS: Record<Refusal, string> = {
  'no-letters': 'A note needs some letters.',
  'too-many-chars': "That's a letter, not a note. Trim it a little.",
  'tide-short': 'Too short for the tide. Eight letters or more.',
  'tide-long': 'Too long for the tide. Try Cipher.',
  'cipher-short': 'Too short to be a cipher. Tideline will carry it.',
  'cipher-long': 'Too long to be fun. Trim it a little.',
};

export const FORECASTS: Record<Forecast, { chip: string; line: string }> = {
  gentle: { chip: 'Gentle', line: "They'll have this before the tide notices." },
  fair: { chip: 'Fair', line: 'A few wet feet.' },
  choppy: { chip: 'Choppy', line: 'Short or odd words. A hint line would be kind.' },
  fancied: { chip: 'The tide fancies this', line: 'Add a letter to start with, or a hint line.' },
  knotty: { chip: 'Knotty', line: 'Few small words to start from. Consider one more letter.' },
};
export const CIPHER_FORECASTS: Partial<Record<Forecast, string>> = {
  gentle: 'Plenty to get hold of.',
  fair: 'A proper sit-down puzzle.',
};

export const FILL_WORDS: Record<FillLevel, string> = { start: 'Just started.', half: 'About half showing.', near: 'Nearly there.' };
export const MY_FILL: Record<FillLevel, string> = { start: 'Just started', half: 'Half showing', near: 'Nearly there' };

/** One per tide mark, 0 to 7. */
export const TIDE_LINES = [
  'Dry sand. Lovely.',
  'The moat has water in it. Realistic.',
  'The outer wall is reconsidering.',
  'One tower is now a mound.',
  'The drawbridge has gone for a swim.',
  'The flag is still up.',
  'The flag is still up. The otter has stood up too.',
  'Flag rescued. Castle, less so.',
] as const;

/** {l} is the letter. Picked by note and letter, so both of a solver's devices agree. */
export const MISS_LINES = [
  'No {l}. The squid is delighted.',
  'Not a {l} in sight.',
  'Bold. No {l}.',
  '{l} has never been here.',
  'The sea checked twice. No {l}.',
  '{l} is on another beach today.',
  'A fine letter, {l}. Not one of these.',
  'No {l}, and the squid would like that noted.',
  'The sand says no to {l}.',
  'Somebody left {l} out on purpose.',
  '{l} sends its apologies.',
  'Reasonable guess. No {l}, though.',
] as const;

export const FOUND_TIMES = ['', 'once', 'twice', 'three times', 'four times', 'five times', 'six times', 'seven times', 'eight times', 'nine times'];
export const timesWord = (n: number): string => FOUND_TIMES[n] ?? `${n} times`;

/** Placeholders for an empty paper. Never sent. */
export const PROMPTS = [
  'Something you noticed about them this week',
  'A thing they were right about',
  "What you're having for dinner, dramatically",
  'A tiny apology',
  'The best bit of Sunday',
  "An opinion you've been holding in",
  'What the plants would say',
  'One reason you laughed today',
  'A review of the last meal you shared',
  'Where the missing thing was all along',
  'A place you would like to be rained on together',
  'Something ordinary they do that you like watching',
  'The plot of your day, badly summarised',
  'An invitation with no date on it',
  'A compliment for their most ignored talent',
  'What you would name a boat',
  'The song that has been stuck in your head',
  'A very small promise',
  'What you nearly bought today',
  'Something you never thanked them for',
  'The forecast for this evening, indoors',
  'A secret about the good snacks',
  'What the otters are gossiping about',
  'The next thing you two should try',
] as const;

export const PACK_INFO: Record<Pack, { title: string; blurb: string; icon: string }> = {
  dry: { title: 'Dry Remarks', blurb: 'Said with a straight face.', icon: '🌵' },
  warm: { title: 'Kettle On', blurb: 'Cozy, but never syrupy.', icon: '🫖' },
  otter: { title: 'Otter Proverbs', blurb: 'From an animal that sleeps holding hands.', icon: '🦦' },
};

export const PAWS = ['🐾', '💛', '😂', '🥹', '🦑'] as const;

export const HOW_TO: Record<SealKind, readonly string[]> = {
  tide: [
    "Guess a letter. If it's in the note, it shows everywhere.",
    "If it isn't, the tide comes up a mark. Seven marks and it has the castle.",
    'Stuck? The otter knows a couple of letters, and so does whoever wrote it.',
  ],
  cipher: [
    'Every letter has been swapped for another. The same swap, all the way through.',
    'Tap a letter, then tap what you think it is. Every copy fills in.',
    'No letter ever stands for itself.',
    "Start with one-letter words, then the most common letter. It's often E.",
  ],
};

export const VERDICTS = {
  marks: '{w} by {n}. Rematch?',
  time: '{w} by {n}. Rematch?',
  finished: '{w}, on the grounds of finishing.',
  level: 'Dead level. Suspicious.',
  sea: 'The sea won both. Read them to each other.',
} as const;

const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
export const marksPhrase = (n: number): string => `${SMALL[n] ?? n} ${n === 1 ? 'mark' : 'marks'}`;

/** '40 seconds', '6 min'. Shorter than the platform's, for one glance at a result. */
export function timeShort(ms: number): string {
  const seconds = Math.max(1, Math.round(ms / 1000));
  return seconds < 90 ? `${seconds} sec` : `${Math.round(seconds / 60)} min`;
}
export function timePhrase(ms: number): string {
  const seconds = Math.max(1, Math.round(ms / 1000));
  if (seconds < 90) return `${seconds} seconds`;
  return `${Math.round(seconds / 60)} minutes`;
}
