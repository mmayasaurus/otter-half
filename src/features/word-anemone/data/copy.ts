// Every string of the module that is not a rank or a seeded line. Voice: warm, brief, a little dry.
const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
const UP = (word: string): string => word.toUpperCase();

export const copy = {
  // ---- today ------------------------------------------------------------------------------------------------------
  title: 'Anemone',
  someone: 'Someone',
  emptyEntry: 'tap letters',
  emptyNet: 'Nothing in the net yet. Feed it a word.',
  emptySheet: 'Nothing in the net yet.',
  words: (n: number) => plural(n, 'word'),
  points: (n: number) => plural(n, 'point'),
  scoreOf: (score: number, max: number) => `${score} of ${max}`,
  toNext: (n: number, rank: string) => `${n} to ${rank}`,
  crowned: 'Every everyday word is in.',
  giftFull: 'Every everyday word is in. The ring is yours.',
  brimmingMe: (filler: string, have: number) =>
    `${filler} filled the ring. Three words of yours crown it, and any word counts: deep finds too. ${have} of 3.`,
  brimmingPartner: (partner: string, have: number) =>
    `Brimming. King Tide needs three words from ${partner} (${have} so far). Leave them a bud?`,
  brimmingAlone: 'King Tide takes two otters.',
  nearlyFull: (partner: string) => `Nearly full, and ${partner} has barely dipped a paw. Leave them a few?`,
  whileOut: (partner: string, words: number, rank: string | null) =>
    `While you were out: ${partner} added ${plural(words, 'word')}${rank ? ` and took the ring to ${rank}` : ''}.`,
  ticker: (partner: string, word: string, pts: number) => `${partner}: ${UP(word)}${pts > 0 ? ` +${pts}` : ''}`,
  here: (partner: string) => `${partner} is here`,
  gaugeText: (rank: string, pct: number, score: number, max: number) => `${rank}, ${pct} percent, ${score} of ${max} points`,

  // ---- letters and buttons ------------------------------------------------------------------------------------------
  heartLabel: (letter: string) => `${UP(letter)}, heart letter`,
  petalLabel: (letter: string) => `${UP(letter)}, petal`,
  delete: 'Delete',
  deleteHint: 'Delete the last letter. Press and hold to clear.',
  sway: 'Sway',
  swayHint: 'Shuffle the petals',
  add: 'Add',
  unpacking: 'Unpacking the dictionary…',
  bud: 'Bud',
  budHint: (partner: string, left: number) => (left > 0 ? `Leave for ${partner}, ${left} left` : "That's all five for today"),
  entryLabel: (word: string) => (word ? [...word].join(' ').toUpperCase() : 'No letters yet'),

  // ---- toasts --------------------------------------------------------------------------------------------------------
  tooShort: 'Anemone words need 4 letters.',
  needsHeart: (heart: string) => `Every word needs the heart letter, ${UP(heart)}.`,
  repeatMine: 'Already in the net.',
  repeatPartner: (partner: string) => `${partner} already found that one.`,
  unknown: 'Not in our dictionary.',
  unknownAsked: (partner: string) => `${partner} hasn't decided on that one yet.`,
  unknownLong: (partner: string | null) =>
    partner ? `Our dictionary stops at 8 letters. Ask ${partner} to vouch?` : 'Our dictionary stops at 8 letters.',
  beaten: (partner: string) => `${partner} got there a heartbeat before you.`,
  praise: (length: number, pts: number, bloom: boolean): string => {
    if (bloom) return `FULL BLOOM! Every letter open. +${pts}`;
    if (length <= 4) return `A nibble. +${pts}`;
    if (length === 5) return `A proper mouthful. +${pts}`;
    if (length === 6) return `The anemone's delighted. +${pts}`;
    if (length === 7) return `A feast. +${pts}`;
    return `It can barely close its petals. +${pts}`;
  },
  shelfPraise: (word: string) => `${UP(word)}: a rare one, for the deep shelf.`,
  shelfBloom: (word: string) => `FULL BLOOM! ${UP(word)}, straight from the deep.`,
  raftPraise: (word: string) => `${UP(word)}: one of your own words.`,
  budOpened: (from: string, pts: number) => `A bud from ${from}, opened. +${pts}`,
  offlineChip: "Offline: words wait here and join the list when you're back",
  claimFailed: 'That one slipped off the hook. Try it again in a moment.',
  spokenFind: (word: string, pts: number, rank: string, pct: number) => `${word}, ${plural(pts, 'point')}, ${rank}, ${pct} percent`,
  spokenPartner: (partner: string, word: string) => `${partner} found ${word}`,

  // ---- blocked and empty states ---------------------------------------------------------------------------------------
  dictError: "The dictionary didn't load",
  dictErrorBody: 'The ring is fine. Only the word list is missing.',
  tryAgain: 'Try again',
  ringOffline: "Today's ring hasn't reached this phone yet",
  ringOfflineBody: 'Reconnect to fetch it.',
  ringError: "Today's ring didn't open",
  ringErrorBody: 'Something snagged on the way up. Give it another tug.',
  more: 'More to do',
  morePast: 'Replay a past ring',
  morePastSub: 'Just for you, works offline',
  moreMake: (partner: string) => `Make a ring for ${partner}`,
  moreMakeSub: 'Hide a word of your own in it',
  moreTide: "Today's Tide Table",
  moreTideSub: 'The other daily on the Word Shore',

  // ---- banners and rollover ----------------------------------------------------------------------------------------------
  yesterday: (rank: string, left: number | null) =>
    `Yesterday closed at ${rank}${left === null ? '' : left === 0 ? ' · nothing stayed under' : ` · ${plural(left, 'word')} stayed under`}`,
  seeCard: 'See the card',
  dismiss: 'Dismiss',
  giftWaiting: (from: string) => `${from} made you a ring`,
  giftWaitingBody: "There's a word in it with your name on it. Possibly literally.",
  open: 'Open',
  rolledTitle: "The tide went out on yesterday's ring.",
  rolledBody: 'A fresh one has opened in the shallows.',
  rolledCard: "See yesterday's card",
  rolledToday: "Today's ring",

  // ---- words sheet ---------------------------------------------------------------------------------------------------------
  wordsTitle: 'Words so far',
  byFinder: 'By finder',
  aToZ: 'A to Z',
  deepShelf: (n: number) => `Deep finds · ${n}`,
  deepShelfNote: 'Not everyday words, so they leave the tide alone. Kept because they are lovely.',
  ours: 'ours',
  budFrom: (name: string) => `bud from ${name}`,
  waiting: 'Waiting for a connection',
  asked: 'Asked, waiting for a verdict',
  bloomTag: 'full bloom',
  secretTag: 'the secret',

  // ---- soundings --------------------------------------------------------------------------------------------------------------
  soundingsTitle: 'Soundings',
  soundingsIntro: "Drop a plumb line: how many everyday words are left, by first letter and length. Never the words themselves.",
  soundingsRule: "Soundings are free. A day where either of you peeks gets a small otter badge on its card. That's all.",
  takeSoundings: 'Take soundings',
  notNow: 'Not now',
  soundingsSum: (words: number, points: number, bloomsLeft: number, bloomsTotal: number) =>
    words === 0
      ? 'Nothing left under. Every everyday word is in.'
      : `${plural(words, 'everyday word')} still under · ${plural(points, 'point')} left · full blooms ${bloomsLeft} of ${bloomsTotal}`,
  soundingsNote: "Deep finds aren't counted here. They're a bonus, not a debt.",
  grid: 'By length',
  starts: 'Two-letter starts',
  startsEmpty: 'Nothing left to start.',

  // ---- buds --------------------------------------------------------------------------------------------------------------------
  budConfirm: (word: string, partner: string) => `Leave ${UP(word)} for ${partner}?`,
  budConfirmBody: (label: string) => `They'll see ${label}, and the find is theirs when they open it.`,
  budLeave: 'Leave it',
  budLeft: (partner: string, label: string) => `Left as a bud for ${partner}: ${label}.`,
  budFromChip: (label: string, from: string) => `${label} from ${from}`,
  budForChip: (label: string, to: string) => `${label} for ${to}`,
  budMineTitle: (partner: string) => `You left this one for ${partner}. Add it yourself after all?`,
  budMineAdd: 'Add it',
  budMineKeep: (partner: string) => `Keep it for ${partner}`,
  budMineMenu: 'Add it myself after all',
  budIsBud: "That one's already a bud.",
  budFull: "That's all five for today. Any more and it is a hedge.",
  budFailed: 'The bud did not take. Try again in a moment.',
  budElsewhere: 'That bud was left from another phone of yours. Type the word to take it back.',
  budIncoming: (from: string, label: string) => `A bud from ${from}: a word that starts with ${label.replace(' · ', ', ')} letters long.`,

  // ---- day card --------------------------------------------------------------------------------------------------------------------
  whoFound: 'Who found what',
  fullBlooms: 'Full blooms',
  nobodyOpened: 'nobody opened this one',
  foundBy: (name: string) => `found by ${name}`,
  stayedUnder: 'The ones that stayed under',
  nothingUnder: 'Nothing stayed under. Every everyday word found.',
  showAll: (n: number) => `Show all ${n}`,
  deepTitle: 'Deep finds',
  budsUnopened: 'Buds that never opened',
  budUnopened: (from: string, label: string, to: string, word: string) => `${from} left ${label} for ${to}: ${UP(word)}`,
  withSoundings: 'with soundings',
  playFresh: 'Play it fresh',
  todaysRing: "Today's ring",
  peacefulTitle: 'This ring was left in peace.',
  peacefulBody: 'It is still here if you fancy it, just for practice.',
  noDayTitle: 'No ring for that day yet.',
  noDayBody: 'The shore only keeps rings from your first day up to today.',

  // ---- archive -------------------------------------------------------------------------------------------------------------------------
  archiveTitle: 'Past rings',
  days: 'Days',
  madeForUs: 'Made for us',
  untouched: 'untouched',
  earlier: 'Earlier',
  bothPlayed: 'Days we both played',
  kingTides: 'King Tides',
  bloomsFound: 'Full blooms',
  bestDay: (words: number, day: string) => `Most words in a day: ${words}, on ${day}.`,
  highest: (rank: string) => `Highest water so far: ${rank}.`,
  totals: (parts: string) => `Words in all: ${parts}.`,
  practice: 'practice going',
  firstDay: 'Your first ring opened today. Yesterday starts tomorrow.',
  noGifts: (partner: string) => `No rings yet. Hide a word in one for ${partner}.`,
  received: 'For you',
  sent: 'From you',

  // ---- replay -----------------------------------------------------------------------------------------------------------------------------
  practiceChip: 'Practice · just for you',
  startOver: 'Start over',
  startOverBody: 'Your practice words on this ring are cleared.',
  showLeft: "Show what's left",
  showLeftBody: 'That ends this practice round and lists the everyday words you have not found.',
  leftTitle: 'Still under',
  leftNone: 'Nothing. You found every everyday word.',

  // ---- make a ring -----------------------------------------------------------------------------------------------------------------------------
  makeTitle: 'Make a ring',
  makeIntro: (partner: string) => `Hide a word in a ring for ${partner}. A nickname, a place, a word only you two use.`,
  secretLabel: 'Your secret word',
  secretStart: 'It needs exactly 7 different letters. Repeats are fine.',
  secretLetters: 'One word, letters only.',
  secretLong: '15 letters at most.',
  secretFew: (n: number) => `${plural(n, 'different letter')} so far. A ring needs exactly 7.`,
  secretMany: (n: number) => `${n} different letters: ${n === 8 ? 'one' : n - 7} too many.`,
  secretChecking: '7 different letters. Checking…',
  secretTooFew: 'Hardly anything else grows from those letters. Try a word with friendlier ones.',
  secretTooMany: 'Those letters make a jungle. Try another word (an S usually does it).',
  secretOk: (n: number) => `${plural(n, 'everyday word')} hide in this ring.`,
  secretOurs: "Not in our dictionary, which is fine: it's your word.",
  giftTitleLabel: 'Title',
  giftTitleDefault: (partner: string) => `A ring for ${partner}`,
  giftNoteLabel: 'Note',
  giftNoteHint: 'Shown once they find your word.',
  sendRing: 'Send the ring',
  sendOffline: 'Sending needs a connection.',
  sendFull: (partner: string) => `Three of your rings are still waiting. Let ${partner} catch up.`,
  sendFailed: 'The ring did not float off. Try again in a moment.',
  sentTitle: 'Sent.',
  sentBody: (partner: string) => `${partner} will find it on their Anemone.`,
  makeAnother: 'Make another',
  backToday: 'Back to today',

  // ---- a ring made for you ----------------------------------------------------------------------------------------------------------------------
  giftRibbon: (from: string, len: number) => `From ${from} · secret bloom: ${len} letters`,
  help: 'A little help',
  helpFirst: 'Show the first letter of the secret?',
  helpSecond: 'Show the second letter too?',
  helpBody: 'It stays a proper find. The card just says you had a nudge.',
  helpShow: 'Show it',
  helpShown: (letters: string) => `The secret starts with ${UP(letters)}.`,
  helpNoMore: 'Two letters is all the help there is. You are close.',
  giveUp: 'Show me the bloom',
  giveUpBody: (from: string) => `${from}'s word is revealed and the hunt for it ends. The ring stays open for more words.`,
  giveUpConfirm: 'Show me',
  gaveUp: (from: string) => `Asked ${from}'s phone for the word. It surfaces when they do.`,
  secretWas: (from: string, word: string) => `${from}'s word was ${UP(word)}.`,
  notePending: (from: string) => `${from}'s note surfaces when their phone next does.`,
  helpsUsed: (n: number) => (n === 0 ? 'Found without a nudge.' : `Found with ${plural(n, 'letter')} of help.`),
  makerWaiting: (partner: string, words: number) =>
    words === 0 ? `${partner} hasn't tried this one yet.` : `${partner} is ${plural(words, 'word')} in and hasn't found your bloom yet.`,
  makerSolved: (partner: string) => `${partner} found it.`,
  makerGaveUp: (partner: string) => `${partner} asked for the word.`,
  makerSecret: (word: string) => `Your word: ${UP(word)}`,
  makerSecretTag: 'your secret',
  giftGoneTitle: 'That ring has drifted off.',
  giftGoneBody: 'It may have been taken back, or the link lost a letter.',
  mailWords: (n: number) => `${plural(n, 'word')} in`,

  // ---- menus and settings --------------------------------------------------------------------------------------------------------------------------
  howTo: 'How to play',
  settings: 'Settings',
  swaySetting: 'Sway when idle',
  swaySettingHint: 'The petals drift gently while you think',
  tickerSetting: 'Partner ticker',
  tickerSettingHint: 'A line when a word of theirs drops in',
  confirmBudSetting: 'Ask before leaving a bud',
  howAgain: 'Show how to play',

  steps: [
    'Seven letters: one heart, six petals. Tap them to spell.',
    'Words need 4+ letters and must use the heart. Use any letter as often as you like.',
    "One list for the two of you. Your partner's finds drop in with their colour.",
    'Longer is better, and a word using all seven is a full bloom. Fill the tide together.',
    'Stuck? Soundings are free: how many words are left, by first letter and length.',
  ],

  // ---- feed and inbox -----------------------------------------------------------------------------------------------------------------------------------
  feedKing: 'reached King Tide in the Anemone together',
  feedBloom: "found the full bloom in today's Anemone",
  feedGift: (maker: string) => `found the word ${maker} hid in a ring`,
  noteRankTitle: (rank: string) => `${rank} in the Anemone`,
  noteRankBody: (me: string, rank: string, words: number) => `${me} took today's ring up to ${rank}. ${plural(words, 'word')} in.`,
  noteBloomTitle: 'Full bloom!',
  noteBloomBody: (me: string) => `${me} found today's seven-letter stunner.`,
  noteBudTitle: (me: string) => `${me} left you a bud`,
  noteBudBody: 'First two letters and a length. The rest is yours.',
  noteMailTitle: (me: string) => `${me} made you a ring`,

  // ---- widget -----------------------------------------------------------------------------------------------------------------------------------------------
  widgetFresh: 'A fresh ring is open',
  widgetSince: (partner: string, n: number) => `${partner} +${n} since you looked`,
  widgetGift: (from: string) => `${from} made you a ring`,
} as const;

/** Fills {a}, {b}, {n} and {word}. */
export function fillLine(line: string, vars: Record<string, string | number>): string {
  return line.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}
