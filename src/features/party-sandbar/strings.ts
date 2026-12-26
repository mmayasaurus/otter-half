// Every word the Sandbar says. Voice: a clever friend at a beach bar who hands you a card and leaves you to
// it. Second person, gender-neutral, short. strings.test.ts runs all of it past the party banned-word list.
import type { Family } from './model/types';

export const NUMBER_WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
] as const;

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const COMMON = {
  feature: 'The Sandbar',
  offline: "Offline: showing what's on this phone",
  partnerFallback: 'your partner',
  close: 'Close',
  back: 'Back',
};

// ---- Home -----------------------------------------------------------------------------------------

export const SCENE = {
  sign: 'The Sandbar',
  alt: 'A strip of sand at low water with a driftwood signpost, two otters and Barnacle leaning on a crate.',
  altSolo: 'A strip of sand at low water with a driftwood signpost, your otter, a spare spot on the sand and Barnacle leaning on a crate.',
  here: (name: string) => `${name} is on the Sandbar`,
  barnacleFallback: "Tide's out, cards are in. Pick something.",
  waitingFallback: 'Nothing here is in a hurry. Least of all Barnacle.',
};

export const STACK = {
  heading: 'For you',
  empty: "Nothing waiting. The tide's all yours.",
  one: 'One bubble is waiting for you.',
  many: (countWord: string) => `${countWord} bubbles are waiting for you.`,
  quietTitle: 'Something for you',
  /** No game's own glyph: Rather Otter's is the bubbles, so those would name it. */
  quietGlyph: '✨',
  reveal: (n: number) => plural(n, '1 ready to pop', `${n} ready to pop`),
  answer: (n: number) => plural(n, '1 to answer', `${n} to answer`),
  turn: (n: number) => plural(n, 'your move', `${n} moves`),
  waiting: (n: number) => plural(n, '1 waiting', `${n} waiting`),
  a11y: (title: string, sub: string) => `${title}: ${sub}. Opens the next one.`,
  more: (n: number) => `and ${n} more`,
  moreA11y: (n: number) => plural(n, 'Show 1 more bubble', `Show ${n} more bubbles`),
  badgeMax: '99+',
};

export const TONIGHT = {
  heading: 'Tonight',
  control: 'Where are you two tonight?',
  together: 'Together',
  apart: 'Apart',
  moodNone: 'No mood',
  moodAdd: 'Add a mood',
  moodSheet: "What's the mood?",
  moodSheetBody: 'One tap. Every deck leans that way for the evening.',
  stale: 'Set tonight?',
  hint: 'Together means in the same room.',
  line: (setting: 'together' | 'apart', mood?: string) =>
    mood ? `Dealing for ${/^[aeiou]/i.test(mood) ? 'an' : 'a'} ${mood.toLowerCase()} night ${setting}.` : `Dealing for a night ${setting}.`,
};

export const MOODS: readonly { id: string; emoji: string; label: string }[] = [
  { id: 'playful', emoji: '🎈', label: 'Playful' },
  { id: 'silly', emoji: '🤪', label: 'Silly' },
  { id: 'cozy', emoji: '🧣', label: 'Cozy' },
  { id: 'nostalgic', emoji: '📼', label: 'Nostalgic' },
  { id: 'dreamy', emoji: '☁️', label: 'Dreamy' },
  { id: 'romantic', emoji: '🌹', label: 'Romantic' },
  { id: 'reflective', emoji: '🪞', label: 'Reflective' },
  { id: 'grateful', emoji: '🌼', label: 'Grateful' },
  { id: 'competitive', emoji: '🏁', label: 'Competitive' },
  { id: 'adventurous', emoji: '🧭', label: 'Adventurous' },
];

export const DOORS = {
  heading: 'Around the Sandbar',
  shelf: { label: 'Shelf', glyph: '🪵', a11y: (n: number) => plural(n, 'Shelf, 1 keepsake', `Shelf, ${n} keepsakes`) },
  stories: { label: 'Stories', glyph: '📜', a11y: (n: number) => plural(n, 'Stories, 1 on the menu', `Stories, ${n} on the menu`) },
  stash: { label: 'Stash', glyph: '🍾', a11y: (n: number) => plural(n, 'Stash, 1 of your bottles drifting', `Stash, ${n} of your bottles drifting`) },
  comfort: { label: 'Comfort', glyph: '🛟', a11y: () => 'Comfort, private to you' },
};

export const CONTEXT = {
  awayTitle: (name: string) => `While ${name} is away`,
  unpairedTitle: 'Before your partner comes aboard',
  hereTitle: "You're both here",
  hereBody: 'Something live, while you have each other?',
  leaveBubble: (title: string) => `Leave a bubble in ${title}`,
  leaveBubbleHint: 'A little something to find later.',
  writeBottle: 'Write a bottle',
  writeBottleHint: 'A secret card that drifts into play.',
  soloDip: (title: string) => `Solo dip: ${title}`,
  soloDipHint: 'You against Barnacle.',
  wander: 'Wander the shelf',
  wanderHint: 'Everything the two of you have made.',
  jot: 'Jot a story for later',
  jotHint: "For the next time you're face to face.",
  comfort: 'Look over your comfort page',
  comfortHint: 'Private to you. Two minutes, tops.',
  liveRow: (title: string) => `Play ${title} live`,
};

export const DIPS = {
  heading: 'Quick dips',
  sub: 'about a minute',
  a11y: (label: string, title: string) => `${label} in ${title}, about a minute`,
};

export const GAMES = {
  heading: 'All games',
  emptyTitle: 'The games are still being unpacked.',
  emptyBody: 'The stash and the story menu are already open.',
  emptyStash: 'Open the stash',
  emptyStories: 'Open the story menu',
  badge: (n: number) => `${n} waiting for you`,
  a11y: (title: string, pitch: string) => `${title}. ${pitch}`,
};

export const FAMILIES: readonly { id: Family; heading: string; blurb: string }[] = [
  { id: 'talk', heading: 'Talk it over', blurb: 'Cards that start the conversation, then leave.' },
  { id: 'quiz', heading: 'How well, really?', blurb: 'Guess each other. A miss counts as a discovery.' },
  { id: 'bluff', heading: 'Straight faces', blurb: 'Fibs, decoys and suspicious confidence.' },
  { id: 'create', heading: 'Make a mess', blurb: 'Draw it, write it, keep it on the shelf.' },
  { id: 'coop', heading: 'Same side', blurb: 'The two of you against a target.' },
  { id: 'story', heading: 'Once upon a tide', blurb: 'Write one together or choose your way through.' },
  { id: 'out-and-about', heading: 'Off the couch', blurb: 'Take it outside, or at least to the kitchen.' },
];

export const TAGS = {
  time: (min: number, max: number) => (min === max ? `${min} min` : `${min}–${max} min`),
  async: 'anytime',
  live: 'live',
  onePhone: 'one phone',
  together: 'best side by side',
  apart: 'great apart',
  solo: 'solo ok',
  needsTwo: 'needs two',
};

// ---- Intro ----------------------------------------------------------------------------------------

export const INTRO = {
  cards: [
    {
      title: 'Pull up a rock.',
      body: 'This is the Sandbar: games that are mostly an excuse to find out something new about someone you already know.',
      barnacle: "I'm Barnacle. I deal the cards, then I mind my own business.",
    },
    {
      title: 'Sealed, then together.',
      body: "Answers wait inside a bubble until you've both answered. Play whenever it suits you. Anything waiting here is a gift, never homework.",
      barnacle: 'No clocks out here. I checked.',
    },
    {
      title: 'Your comfort, your call.',
      body: 'Fence off any topic in private. Warmer decks stay asleep unless you both switch them on. Nobody is ever told who chose what.',
      barnacle: "Couldn't tell you if I tried. Nobody tells me anything.",
    },
  ],
  next: 'Next',
  skip: 'Skip',
  previous: 'Previous card',
  dip: 'Take a quick dip',
  look: 'Look around first',
  position: (n: number, of: number) => `Card ${n} of ${of}`,
  screen: 'Welcome to the Sandbar',
};

// ---- Shelf ----------------------------------------------------------------------------------------

export interface KindRow { key: string; plural: string; glyph: string; one: string; noun: string }

/** Table 6.4, in shelf order. `ours` is derived, `other` is the fallback; `title` lives on its own tab. */
export const KINDS: readonly KindRow[] = [
  { key: 'ours', plural: 'Hearted by both', glyph: '💞', one: 'Hearted by both', noun: 'Keepsake' },
  { key: 'doodle', plural: 'Doodles', glyph: '🖍️', one: '1 doodle', noun: 'Doodle' },
  { key: 'book', plural: 'Books', glyph: '📖', one: '1 book', noun: 'Book' },
  { key: 'reading', plural: 'Read-alouds', glyph: '🎭', one: '1 read-aloud', noun: 'Read-aloud' },
  { key: 'collage', plural: 'Collages', glyph: '🖼️', one: '1 collage', noun: 'Collage' },
  { key: 'ending', plural: 'Endings', glyph: '🪵', one: '1 ending', noun: 'Ending' },
  { key: 'glyph', plural: 'Glyph puzzles', glyph: '🔣', one: '1 glyph puzzle', noun: 'Glyph puzzle' },
  { key: 'discovery', plural: 'Discoveries', glyph: '🐚', one: '1 discovery', noun: 'Discovery' },
  { key: 'night', plural: 'Evenings', glyph: '🌙', one: '1 evening', noun: 'Evening' },
  { key: 'card', plural: 'Kept cards', glyph: '🃏', one: '1 kept card', noun: 'Kept card' },
  { key: 'other', plural: 'Odds and ends', glyph: '🫧', one: '1 odd thing', noun: 'Keepsake' },
];
export const TITLE_KIND: KindRow = { key: 'title', plural: 'Titles', glyph: '🎖️', one: '1 title', noun: 'Title' };

export const SHELF = {
  title: 'The shelf',
  subtitle: 'Everything the two of you have made',
  tabs: { keepsakes: 'Keepsakes', stickers: 'Stickers', titles: 'Titles' },
  seeAll: 'See all',
  seeAllA11y: (label: string, n: number) => `See all ${n} in ${label}`,
  emptyTitle: 'This shelf is waiting for its first doodle.',
  emptyBody: 'Bad drawings especially welcome.',
  emptyAction: 'Find something to make',
  drifted: 'That keepsake has drifted off.',
  kindEmpty: 'Nothing of this kind on the shelf yet. The games will see to that.',
  kindBack: 'Back to the whole shelf',
  madeBy: 'Made by',
  madeByBoth: 'the two of you',
  openIn: (game: string) => `Open in ${game}`,
  notHere: "Its game isn't on this Raft right now.",
  hearted: (name: string) => `${name} hearted this`,
  heartOn: 'Heart this keepsake',
  heartOff: 'Take your heart back',
  marker: ['No hearts yet', '1 heart', '2 hearts, hearted by both'] as const,
  bothToast: 'You both hearted this one.',
  previewAlt: (noun: string, title: string, dayText: string) => `${noun}: ${title}, made ${dayText}`,
  tileA11y: (noun: string, title: string, dayText: string, marker: string) =>
    `${noun}: ${title}, made ${dayText}. ${marker}. Opens it.`,
  made: (dayText: string) => `Made ${dayText}`,
};

export const STICKERS: Readonly<Record<string, { name: string }>> = {
  funniest: { name: 'Cackling Clam' },
  sweetest: { name: 'Sea-Glass Heart' },
  unhinged: { name: 'Googly Starfish' },
};

export const STICKER_PAGE = {
  forMe: 'For me',
  forThem: (name: string) => `For ${name}`,
  filter: 'Whose stickers?',
  total: (name: string, n: number) => `${name} ×${n}`,
  empty: 'No stickers yet.',
  emptyBody: 'They turn up when an answer is too good not to stamp.',
  emptyOne: (name: string) => `None for ${name} yet. Stamp the next answer that earns it.`,
  a11y: (name: string, label: string, dayText: string) => `${name} sticker for “${label}”, ${dayText}. Give it a wobble.`,
};

export const TITLES = {
  mine: (name: string) => `${name}'s titles`,
  shared: 'Shared titles',
  empty: 'No titles yet.',
  emptyBody: "They're handed out in Otter Confessions.",
  emptyAction: 'Open it',
  a11y: (title: string, dayText: string, marker: string) => `Title: ${title}, given ${dayText}. ${marker}. Opens it.`,
};

// ---- Stories --------------------------------------------------------------------------------------

export const SERVING_LINES: readonly string[] = [
  "Tonight's special:",
  'Fresh off the queue:',
  'Barnacle recommends:',
  'Goes well with dessert:',
  'Best told with hand gestures:',
  'One for the walk home:',
  'Pairs nicely with a blanket:',
  'Served warm:',
  'Catch of the day:',
  'Good with the lights low:',
  'Plated for two:',
  'Travels well in a car:',
];

export const STORIES = {
  title: 'Stories for later',
  subtitle: 'A menu for dinner, a walk, or the drive home.',
  pick: 'Pick one for tonight',
  pickAgain: 'Pick another',
  mine: 'Yours to tell',
  theirs: (name: string) => `${name}'s to tell`,
  both: 'One for you both',
  jotted: 'Jotted down',
  told: 'Told',
  toldA11y: (text: string) => `Mark as told: ${text}`,
  toldToast: 'Told.',
  toldFloat: 'told',
  undo: 'Undo',
  more: 'More options',
  remove: 'Remove',
  removeConfirm: 'Remove this from the menu?',
  removeYes: 'Remove it',
  removeNo: 'Keep it',
  fab: 'Jot a story',
  sheet: 'Jot a story',
  field: 'The story, in a line',
  placeholder: 'The time the tent nearly took off…',
  who: 'Who tells it?',
  whoMe: 'Me',
  whoBoth: 'Both of us',
  save: 'Add to the menu',
  saved: 'On the menu.',
  full: 'Fifty stories on the menu already. Tell one first.',
  toldSection: (n: number) => `Told (${n})`,
  toldOn: (dayText: string) => `Told ${dayText}`,
  emptyTitle: 'No stories on the menu.',
  emptyBody: "Tap 'tell me later' after any reveal, or jot one down now.",
  expand: 'Show the whole story',
  count: (n: number) => plural(n, '1 story on the menu', `${n} stories on the menu`),
};

// ---- Stash ----------------------------------------------------------------------------------------

export const STASH = {
  title: 'The stash',
  subtitle: 'Secret cards for any game',
  explainer:
    'A bottle is a card only you could write. It stays sealed and drifts into a game when your partner least expects it, about one card in eight.',
  drifting: (n: number) =>
    n === 1 ? '1 bottle is drifting your way.' : `${n} bottles are drifting your way. They'll turn up in play.`,
  slots: 'Write for a deck',
  tally: (waiting: number, found: number) => `${waiting} waiting · ${found} found`,
  none: 'None yet. Write the first.',
  emptyTitle: 'No decks are taking bottles yet.',
  emptyBody: 'They open up as games arrive.',
  spark: 'A spark',
  another: 'Another',
  mineHeading: 'My bottles for this deck',
  mineEmpty: 'Nothing corked for this deck yet. The first one is the hardest. Barely.',
  waiting: 'Drifting',
  found: 'Found',
  foundOn: (dayText: string) => (/^(today|yesterday)$/.test(dayText) ? `Found ${dayText}` : `Found on ${dayText}`),
  corked: (dayText: string) => `Corked ${dayText}`,
  editA11y: (text: string) => `Edit bottle: ${text}`,
  editSheet: 'Edit this bottle',
  editField: 'Your card',
  save: 'Save',
  savedToast: 'Re-corked.',
  tip: 'Tip it out',
  tipConfirm: "Tip this bottle out? It hasn't been found, so nobody will know.",
  tipYes: 'Tip it out',
  tipNo: 'Keep it',
  tipped: 'Tipped out. The sea keeps a secret.',
  optionsNote: 'To change the options, tip it out and write it again.',
  counter: (n: number, max: number) => `${n} / ${max}`,
};

// ---- Comfort --------------------------------------------------------------------------------------

export const COMFORT = {
  title: 'Comfort',
  subtitle: 'Yours alone',
  explainerHeading: 'How this page works',
  fencesTitle: 'Fences',
  fences:
    "A fence is a topic you'd rather not be dealt. Switch one on and cards on that topic quietly stop turning up, for both of you. Nothing shows whose fence it is. Not here, not anywhere.",
  warmTitle: 'Warm and Hot',
  warm:
    'These decks rest unless you have both switched them on. If only one of you has, nothing changes and nothing is shown to either of you. Switch off whenever you like: it takes effect straight away and nobody gets a message.',
  privateTitle: 'Private',
  private: 'Everything on this page is yours alone. Your partner has their own.',
  notifyHeading: 'Notifications from the Sandbar',
  notifyFooter:
    "At most three of these a day, and never a reminder. Turn games tell you about your move themselves. Quiet hours and push live in the app's settings.",
  decksHeading: 'Decks and packs',
  decksBody: 'Switch themed packs on or off. Progress is the same on both phones.',
  shared: 'Shared',
  deckError: 'This deck is having a moment.',
  retry: 'Retry',
  deckToggle: (title: string) => `${title}: packs and progress`,
  elsewhereHeading: 'More packs live inside their games',
  elsewhereA11y: (title: string) => `Open ${title}`,
  extrasHeading: 'Sandbar extras',
  welcome: 'Show the welcome again',
  welcomeHint: 'Barnacle does the introductions.',
  widget: "Show what's waiting on my home card",
  widgetHint: 'A count only. Never a game name.',
};

export const NOTIFY_ROWS: readonly { key: 'turn' | 'waiting' | 'reveal' | 'invite' | 'vague'; label: string; help: string; fallback: boolean }[] = [
  { key: 'turn', label: 'Your move', help: "When it's your go in a turn game.", fallback: true },
  { key: 'waiting', label: 'Bubbles waiting', help: 'One heads-up a day that something has been left for you.', fallback: true },
  { key: 'reveal', label: 'Ready to pop', help: "When you've both answered and the reveal is ready.", fallback: true },
  { key: 'invite', label: 'Invites', help: 'When your partner opens a live round or a Moonpath evening.', fallback: true },
  { key: 'vague', label: 'Keep them vague', help: 'The ones above say only "Something is waiting on the Sandbar".', fallback: false },
];

// ---- Widget and feed ------------------------------------------------------------------------------

export const WIDGET = {
  title: 'The Sandbar',
  waiting: (countWord: string, n: number) =>
    n === 1 ? `${countWord} bubble waiting on the Sandbar` : `${countWord} bubbles waiting on the Sandbar`,
  dip: (label: string) => `Quick dip: ${label}`,
  open: 'The Sandbar is open.',
  cta: 'Paddle out',
};

export const FEED = {
  icon: '💞',
  generic: 'hearted the same keepsake',
  titled: (title: string) => `hearted the same keepsake, “${title}”`,
};
