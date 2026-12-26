// All the words of Ripples & Skies (spec section 6). Original, PG-13, gender-neutral, never needy.
// `{name}` is replaced with a display name by `fill()`.
import type { AnimId, AnswerKind, BuiltinKind, CheerKind, HelpTag, SkyKind, WinSize } from './types';

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole));
}

// ── 6.1 Built-in ripples ─────────────────────────────────────────────────────────────────────────────────
export interface RippleDef {
  id: BuiltinKind;
  emoji: string;
  label: string;
  /** two-line tile label */
  tile: string;
  receiver: string;
  sent: string;
  anim: AnimId;
  answers: AnswerKind[];
  chat: string;
}

const STD: AnswerKind[] = ['wave', 'squeeze', 'chat', 'call', 'omw'];

export const RIPPLES: Record<BuiltinKind, RippleDef> = {
  thinking: {
    id: 'thinking', emoji: '💭', label: 'Thinking of you', tile: 'Thinking of you',
    receiver: '{name} is thinking of you.', sent: 'Sent. A thought is floating over.',
    anim: 'float-heart', answers: STD, chat: 'Tell me more',
  },
  look: {
    id: 'look', emoji: '👀', label: 'Look at this', tile: 'Look at this',
    receiver: '{name} wants you to see something.', sent: 'Sent. Eyes incoming.',
    anim: 'peek', answers: ['chat', 'wave', 'squeeze', 'call', 'omw'], chat: 'Tell me more',
  },
  hug: {
    id: 'hug', emoji: '🫂', label: 'Need a hug', tile: 'Need a hug',
    receiver: '{name} could use a hug.', sent: 'Sent. Arms are open.',
    anim: 'open-arms', answers: ['squeeze', 'omw', 'call', 'chat', 'wave'], chat: "What's up?",
  },
  'good-thing': {
    id: 'good-thing', emoji: '✨', label: 'Tell me something good', tile: 'Tell me something good',
    receiver: '{name} would love one good thing.', sent: 'Sent. Fishing for good news.',
    anim: 'sparkle', answers: ['chat', 'call', 'wave', 'squeeze', 'omw'], chat: "Here's one…",
  },
  bored: {
    id: 'bored', emoji: '🎪', label: 'Bored, entertain me', tile: 'Bored, entertain me',
    receiver: "{name} is bored. You're the entertainment.", sent: 'Sent. The audience is seated.',
    anim: 'roll', answers: ['chat', 'call', 'omw', 'wave', 'squeeze'], chat: 'Okay, incoming…',
  },
  proud: {
    id: 'proud', emoji: '🌟', label: 'Proud of you', tile: 'Proud of you',
    receiver: '{name} is proud of you.', sent: 'Sent. Chest fully puffed.',
    anim: 'puff', answers: ['squeeze', 'wave', 'chat', 'call', 'omw'], chat: 'Tell me more',
  },
  miss: {
    id: 'miss', emoji: '🫶', label: 'Miss you', tile: 'Miss you',
    receiver: '{name} misses you.', sent: 'Sent. Drifting your way.',
    anim: 'reach', answers: ['squeeze', 'call', 'omw', 'wave', 'chat'], chat: 'Tell me more',
  },
  morning: {
    id: 'morning', emoji: '🌅', label: 'Good morning', tile: 'Good morning',
    receiver: '{name} says good morning.', sent: 'Good morning sent.',
    anim: 'sunrise', answers: STD, chat: 'Tell me more',
  },
  night: {
    id: 'night', emoji: '🌙', label: 'Goodnight', tile: 'Goodnight',
    receiver: '{name} says goodnight.', sent: 'Goodnight sent.',
    anim: 'moonrise', answers: STD, chat: 'Tell me more',
  },
};

/** Palette order (spec 3.1); the two custom slots and "My sky" follow in the UI. */
export const PALETTE_ORDER: BuiltinKind[] = [
  'thinking', 'look', 'hug', 'good-thing', 'bored', 'proud', 'miss', 'morning', 'night',
];

// ── 6.2 Answers ──────────────────────────────────────────────────────────────────────────────────────────
export interface AnswerDef {
  id: AnswerKind;
  emoji: string;
  /** chip label; the chat chip's label comes from the ripple kind */
  chip: string;
  /** what the original sender reads */
  sender: string;
  /** what the person who answered reads afterwards */
  result: string;
}
export const ANSWERS: Record<AnswerKind, AnswerDef> = {
  wave: { id: 'wave', emoji: '👋', chip: 'Wave back', sender: '{name} waved back.', result: 'You waved back.' },
  squeeze: { id: 'squeeze', emoji: '🐾', chip: 'Squeeze', sender: '{name} sent a squeeze.', result: 'You sent a squeeze.' },
  chat: { id: 'chat', emoji: '💬', chip: 'Tell me more', sender: '{name} wants to hear more.', result: 'Taken to Chat.' },
  call: { id: 'call', emoji: '📞', chip: 'Call me?', sender: '{name} says: call me?', result: 'You asked for a call.' },
  omw: { id: 'omw', emoji: '⛵', chip: 'On my way', sender: '{name} is on the way.', result: "You're on your way." },
};
/** Used when a ripple of an unknown kind (a custom or care ripple) needs an answer order. */
export const DEFAULT_ANSWERS: AnswerKind[] = STD;

// ── 6.3 Skies ────────────────────────────────────────────────────────────────────────────────────────────
export interface WeatherDef {
  id: SkyKind;
  name: string;
  gloss: string;
}
export const WEATHER: WeatherDef[] = [
  { id: 'sunny', name: 'Sunny', gloss: 'Bright and easy' },
  { id: 'breezy', name: 'Breezy', gloss: 'Light, on the move' },
  { id: 'cloudy', name: 'Cloudy', gloss: 'A bit flat' },
  { id: 'foggy', name: 'Foggy', gloss: 'Fuzzy, hard to think' },
  { id: 'drizzly', name: 'Drizzly', gloss: 'Low and tender' },
  { id: 'stormy', name: 'Stormy', gloss: 'Rough weather inside' },
  { id: 'starry', name: 'Starry', gloss: 'Calm and dreamy' },
  { id: 'glowing', name: 'Glowing', gloss: 'Full to the brim' },
];
export const WEATHER_BY_ID: Record<SkyKind, WeatherDef> = Object.fromEntries(WEATHER.map((w) => [w.id, w])) as Record<
  SkyKind,
  WeatherDef
>;

export interface HelpDef {
  id: HelpTag;
  chip: string;
  /** what the partner reads */
  phrase: string;
}
export const HELP: HelpDef[] = [
  { id: 'company', chip: 'Company', phrase: 'company would help' },
  { id: 'space', chip: 'Space', phrase: 'some space would help' },
  { id: 'distraction', chip: 'A distraction', phrase: 'a distraction would help' },
  { id: 'listening-ear', chip: 'A listening ear', phrase: 'a listening ear would help' },
  { id: 'snack', chip: 'A snack', phrase: 'a snack would help' },
  { id: 'hug', chip: 'A hug', phrase: 'a hug would help' },
  { id: 'cheering', chip: 'Cheering on', phrase: 'some cheering would help' },
];
export const HELP_BY_ID: Record<HelpTag, HelpDef> = Object.fromEntries(HELP.map((h) => [h.id, h])) as Record<
  HelpTag,
  HelpDef
>;

/** Open Water: proud solo time. Short, assumption-free, never an apology. */
export const AWAY_PRESETS: string[] = [
  'Out with friends',
  'Deep in my hobby',
  'Heads-down at work',
  'Family time',
  'Lost in a book',
  'Out moving about',
  'Game night with the crew',
  'Making something',
  'A long quiet wander',
  'Errands and good tunes',
];

// ── 6.4 Care replies (one per help tag) ──────────────────────────────────────────────────────────────────
export interface CareDef {
  help: HelpTag;
  emoji: string;
  label: string;
  anim: AnimId;
}
export const CARE: Record<HelpTag, CareDef> = {
  company: { help: 'company', emoji: '🛟', label: 'Coming to float with you', anim: 'reach' },
  space: { help: 'space', emoji: '🌊', label: 'All the room you need', anim: 'wave' },
  distraction: { help: 'distraction', emoji: '🎈', label: 'Distraction incoming', anim: 'bounce' },
  'listening-ear': { help: 'listening-ear', emoji: '👂', label: "I'm all ears", anim: 'peek' },
  snack: { help: 'snack', emoji: '🥨', label: 'Snack is on its way', anim: 'bounce' },
  hug: { help: 'hug', emoji: '🫂', label: 'Hug incoming', anim: 'open-arms' },
  cheering: { help: 'cheering', emoji: '📣', label: "You've got this", anim: 'puff' },
};

// ── 6.5 Custom ripples ───────────────────────────────────────────────────────────────────────────────────
export const CUSTOM_ANIMS: { id: AnimId; label: string }[] = [
  { id: 'wave', label: 'Wave' },
  { id: 'float-heart', label: 'Hearts' },
  { id: 'sparkle', label: 'Sparkle' },
  { id: 'roll', label: 'Roll' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'splash', label: 'Splash' },
];
export const CUSTOM_IDEAS: { emoji: string; label: string }[] = [
  { emoji: '☕', label: "Kettle's on" },
  { emoji: '🐈', label: 'Come see the cat' },
  { emoji: '🚪', label: 'Leaving now' },
  { emoji: '🫧', label: 'Need five minutes' },
  { emoji: '🪩', label: 'Dance break' },
  { emoji: '🍜', label: "Dinner's ready" },
  { emoji: '🥔', label: 'Inside joke' },
  { emoji: '🛟', label: 'Rescue me' },
  { emoji: '🎧', label: 'Listen to this' },
  { emoji: '🌙', label: 'Come look at the sky' },
  { emoji: '🧦', label: 'Sofa, blanket, now' },
  { emoji: '🚲', label: 'Home in ten' },
];

// ── 6.6 Good Tide ────────────────────────────────────────────────────────────────────────────────────────
export const WIN_SIZES: { id: WinSize; name: string; hint: string; emoji: string }[] = [
  { id: 'minnow', name: 'Minnow', hint: 'small', emoji: '🐟' },
  { id: 'dolphin', name: 'Dolphin', hint: 'solid', emoji: '🐬' },
  { id: 'whale', name: 'Whale', hint: 'huge', emoji: '🐋' },
];
export const WIN_PLACEHOLDERS: string[] = [
  'I finally made the call.',
  'Inbox: zero. Briefly.',
  'I said no and survived.',
  'Ran the whole loop without stopping.',
  'Fixed the wobbly shelf.',
  'Asked the question in the meeting.',
  'Cooked something new and it worked.',
  'Sent the scary email before lunch.',
];
export const SELF_LINES: Record<WinSize, string[]> = {
  minnow: [
    'That counts. Your otter did a tiny spin.',
    'Small fish, real splash.',
    'Logged with the tide. Your otter is beaming.',
    'Your otter tucked that one under an arm for safekeeping.',
    'A minnow-sized ripple, felt all the way across the cove.',
    'Your otter clapped. Twice. With feeling.',
  ],
  dolphin: [
    "Now that's a leap. Your otter is doing laps.",
    'Clean jump, big grin.',
    'Your otter just drummed the water like it meant it.',
    'Up, over and back in. Your otter caught every bit of it.',
    'Your otter is telling the kelp all about this.',
    'That one made waves. Your otter is surfing them.',
  ],
  whale: [
    'The whole cove felt that one.',
    'Your otter needs to lie down. In a good way.',
    'A tail slap heard three coves over.',
    'Your otter is floating belly-up, grinning at the sky.',
    'The tide came in early to find out what the fuss was.',
    'Your otter has run out of paws to clap with.',
  ],
};

// ── 6.7 Curiosity chips: open questions that invite reliving, never rating ───────────────────────────────
export type ChipFamily = 'feel' | 'story' | 'next' | 'you';
export interface CuriosityChip {
  id: string;
  family: ChipFamily;
  text: string;
}
export const CHIPS: CuriosityChip[] = [
  { id: 'feel-1', family: 'feel', text: 'How did it feel?' },
  { id: 'feel-2', family: 'feel', text: 'What was the best second of it?' },
  { id: 'feel-3', family: 'feel', text: 'What did your face do?' },
  { id: 'feel-4', family: 'feel', text: "What's the feeling like right now?" },
  { id: 'story-1', family: 'story', text: 'Walk me through it.' },
  { id: 'story-2', family: 'story', text: 'What happened right before?' },
  { id: 'story-3', family: 'story', text: 'What was the moment it turned?' },
  { id: 'story-4', family: 'story', text: "What's a detail I'd never guess?" },
  { id: 'next-1', family: 'next', text: "What's next?" },
  { id: 'next-2', family: 'next', text: 'How are we marking this?' },
  { id: 'next-3', family: 'next', text: 'What does this open up?' },
  { id: 'next-4', family: 'next', text: 'Where do you want to take this feeling?' },
  { id: 'you-1', family: 'you', text: 'What did it take from you?' },
  { id: 'you-2', family: 'you', text: 'What does this say about you?' },
  { id: 'you-3', family: 'you', text: 'Which part was pure you?' },
  { id: 'you-4', family: 'you', text: 'What did you learn about yourself?' },
];
export const CHIP_BY_ID: Record<string, CuriosityChip> = Object.fromEntries(CHIPS.map((c) => [c.id, c]));

// ── 6.8 Cheer styles ─────────────────────────────────────────────────────────────────────────────────────
export interface CheerDef {
  id: CheerKind;
  emoji: string;
  name: string;
  does: string;
  /** line on the reply card */
  line: string;
}
export const CHEERS: CheerDef[] = [
  { id: 'splash-dance', emoji: '💦', name: 'Splash dance', does: 'Bounce, bounce, droplets everywhere', line: '{name} did a splash dance for this.' },
  { id: 'kelp-confetti', emoji: '🎊', name: 'Kelp confetti', does: 'Arms up, green and gold streamers', line: '{name} threw kelp confetti for this.' },
  { id: 'victory-lap', emoji: '🏁', name: 'Victory lap', does: 'Both otters circle each other once', line: '{name} swam a victory lap for this.' },
  { id: 'tail-drum', emoji: '🥁', name: 'Tail drumroll', does: 'A wobble that speeds up, then a star', line: '{name} gave this a tail drumroll.' },
];
export const CHEER_BY_ID: Record<CheerKind, CheerDef> = Object.fromEntries(CHEERS.map((c) => [c.id, c])) as Record<
  CheerKind,
  CheerDef
>;

// ── 6.9 Small copy ───────────────────────────────────────────────────────────────────────────────────────
export const COPY = {
  // Pond
  firstVisit: 'Tap one. Your otter will carry it over.',
  quietHint: '{name} asked for space. Ripples will be there when they surface.',
  openWaterHint: '{name} is out on Open Water. Ripples will be there when they surface.',
  cooldown: 'Still rippling out…',
  unpairedStrip: 'Your otter is saving a spot. Invite your partner from Home and the pond fills up.',
  outOnTheWater: 'Out on the water',
  forYou: 'For you',
  showEarlier: 'Show earlier',
  bundleTitle: 'While you were away, {name} sent these',
  bundleDone: 'You waved back at the lot.',
  takeBack: 'Take back',
  addWords: 'Add a few words',
  tookBack: 'Taken back. The water is smooth again.',
  // ripple detail
  statusLive: 'Out on the water.',
  statusMorning: "Arrives with {name}'s morning.",
  statusEvening: "Arrives with {name}'s evening.",
  drifted: 'This ripple has drifted off',
  driftedBody: 'Ripples last a day, then the water goes smooth.',
  backToPond: 'Back to the pond',
  keepPhoto: 'Keep this photo',
  keptPhoto: 'Kept in Driftwood',
  keepOffline: 'Keeping a photo needs a connection. Try again in a moment.',
  keepFailed: 'That photo could not be kept just now.',
  photoOffline: 'This photo needs a connection to load.',
  photoLost: "This photo didn't load.",
  wordsLate: 'Too late for more words. This ripple has moved on.',
  holdPawsNow: 'Hold paws now',
  careReceiver: '{name}: {label}.',
  customReceiver: '{name} sent: {label}.',
  customSent: 'Sent. {label} is on its way.',
  // scheduling
  morningScheduled: "Good morning sent. It will arrive with {name}'s morning.",
  nightScheduled: "Goodnight sent. It will arrive with {name}'s evening.",
  morningDup: "This morning's hello is already on its way.",
  nightDup: "Tonight's goodnight is already tucked in.",
  // look
  lookPlaceholder: 'What am I looking at?',
  lookFailed: "That photo didn't make it. Try again?",
  lookOffline: "Sends when you're back online",
  // squeeze
  sqIdle: "Press and hold. If {name} holds too, you'll both feel it.",
  sqIdleTap: 'Tap to hold, tap again to let go.',
  sqTheirs: "{name}'s paw is out. Press yours.",
  sqAloneOnline: "Holding… {name}'s getting a paw tap.",
  sqAloneNear: 'Holding… {name} is close by.',
  sqWarm: 'Warm. Let go to leave a paw print, or keep holding.',
  sqAloneAway: 'Hold a moment to warm a paw print.',
  sqLinked: 'Both paws. Hold on…',
  sqComplete: 'Squeezed.',
  sqOffline: 'No signal for a live squeeze. You can still warm a print or press one.',
  sqPrintMode: '{name} left this one. Press and hold.',
  sqPrintLinked: 'Paw to paw print. Hold on…',
  printEarlier: '{name}, earlier',
  leavePrintAsk: 'Leave this warm paw print for {name}?',
  leavePrint: 'Leave it',
  notNow: 'Not now',
  printLeft: 'A warm paw print is in the sand for {name}.',
  printWashed: 'The oldest print washed out to make room.',
  printFromPartner: '{name} left a warm paw print.',
  printPressed: '{name} pressed your paw print.',
  heldTogether: 'Held for {secs} seconds together.',
  heldPrint: 'Paw to paw print. {name} will feel it.',
  squeezeCount: "That's {n} squeezes.",
  squeezeCountOne: "That's your first squeeze.",
  // good tide
  smallCounts: 'Small counts.',
  onTheShelf: "It's on the shelf. {name} will find it.",
  onTheShelfSolo: "It's on the shelf, safe and shiny.",
  shelfLaps: 'On the shelf. Your otter is still doing laps.',
  shelfEmptyTitle: 'An empty shelf is a promise',
  shelfEmptyBody: "Anything counts. Even 'I made the call.'",
  offShelf: "That one's off the shelf",
  offShelfBody: 'It may have been tidied away by whoever shared it.',
  curious: 'Curious about anything?',
  editLate: '{name} is already celebrating, so it stays as it was.',
  tellTheRest: 'Tell the rest',
  addToStory: 'Add to the story',
  winForYou: '{name} has a win to share',
  winReplyForYou: '{name} is celebrating your win',
  winMoreForYou: '{name} told the rest of the story',
  // settings
  settingsFooter: 'No read receipts, no history of skies, no counting. By design.',
  customFooter: 'You both see and use these.',
  skySubtitle: 'Clears itself around 4 in the morning. No history is kept.',
} as const;

/** Words that must never reach a screen (spec 6.9). Checked by catalog.test.ts across the whole module. */
export const BANNED = ['waiting', 'unanswered', "you haven't", 'still no reply', 'seen', 'last active'] as const;

export function shelfCount(n: number): string {
  return n === 1 ? '1 win on the shelf' : `${n} wins on the shelf`;
}

export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  const last = n % 10;
  return `${n}${last === 1 ? 'st' : last === 2 ? 'nd' : last === 3 ? 'rd' : 'th'}`;
}

/** "Sam's sky: drizzly · a listening ear would help" — reads, never interprets. */
export function skyLine(name: string, kind: SkyKind, help?: HelpTag): string {
  const weather = WEATHER_BY_ID[kind]?.name.toLowerCase() ?? kind;
  const phrase = help ? HELP_BY_ID[help]?.phrase : undefined;
  return `${name}'s sky: ${weather}${phrase ? ` · ${phrase}` : ''}`;
}
