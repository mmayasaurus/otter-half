// Every user-facing string of the Cove Engine. Original, gender-neutral, and free of the words the domain bans
// (overview section 7) — copy.test.ts walks this module and checks. Placeholders: {n} {name} {stage} {partner}
// {label} {time} {title} {category} {wish}.
import type { CareKind, ShareCategory, ShareLevel, Whereabouts, WishChip, WishChipDef } from '../types';

export const CARE_KIND_COPY: Record<CareKind, { label: string; icon: string }> = {
  goal: { label: 'a goal', icon: '🐚' },
  checkin: { label: 'a check-in', icon: '🫧' },
  reflection: { label: 'a reflection', icon: '📓' },
  gratitude: { label: 'a good tide', icon: '✨' },
  reframe: { label: 'a pebble flipped', icon: '🪨' },
  breath: { label: 'a slow breath', icon: '💨' },
  grounding: { label: 'a grounding', icon: '🌿' },
  release: { label: 'an unknotting', icon: '🪢' },
  movement: { label: 'a splash of movement', icon: '🌊' },
  sound: { label: 'a listen', icon: '🎐' },
  focus: { label: 'a focus spell', icon: '🧶' },
  rest: { label: 'a rest', icon: '🛌' },
  winddown: { label: 'a wind-down', icon: '🏮' },
  kindness: { label: 'a kindness', icon: '💛' },
  ritual: { label: 'a ritual', icon: '🤝' },
};

export const WISH_CHIPS: WishChipDef[] = [
  { id: 'listen', label: 'Just listen', partnerLine: 'They would like: someone to just listen.' },
  { id: 'cheer', label: 'Cheer me on', partnerLine: 'They would like: a little cheering on.' },
  { id: 'distract', label: 'Distract me', partnerLine: 'They would like: a good distraction.' },
  { id: 'space', label: 'A bit of space', partnerLine: 'They would like: a bit of space.' },
  { id: 'hug-later', label: 'A hug later', partnerLine: 'They would like: a hug, later on.' },
  { id: 'one-thing', label: 'Help with one thing', partnerLine: 'They would like: a hand with one thing.' },
  { id: 'nothing', label: 'Nothing needed', partnerLine: 'Nothing needed. Just so you know.' },
];
export const wishLine = (wish: WishChip | undefined): string | undefined =>
  wish ? WISH_CHIPS.find((w) => w.id === wish)?.partnerLine : undefined;

export type ToastLineKey =
  | 'warmth' | 'warmthRepeat' | 'gentle' | 'overflow' | 'pearlSet' | 'pearlCompleted'
  | 'tier1' | 'tier2' | 'tier3' | 'stageUp' | 'together' | 'tiny';

export const TOAST_LINES: Record<ToastLineKey, [string, string, string, string]> = {
  warmth: [
    '+{n} Warmth. Fur officially fluffed.',
    '+{n} Warmth. {name} noticed.',
    '+{n} Warmth. {name} did a small roll about it.',
    '+{n} Warmth, tucked under one arm for later.',
  ],
  warmthRepeat: [
    '+1 Warmth. Still counts.',
    '+1 Warmth. {name} approves of the encore.',
    '+1 Warmth. A top-up for an already toasty otter.',
    '+1 Warmth. The fur was fluffed; now it is fluffier.',
  ],
  gentle: [
    'Soft day: a little extra warmth.',
    'Soft day. {name} brought the extra blanket.',
    'A gentle one today, so this counts for more.',
    'Soft day: extra warmth, no questions asked.',
  ],
  overflow: [
    '{name} is as warm as an otter gets. The extra went into the Tide Pool as sparkle.',
    'Fully toasty. The spare warmth is glittering in the Tide Pool now.',
    'No room left in the fur, so the Tide Pool got some sparkle.',
    '{name} is at peak fluff. The rest became Tide Pool glitter.',
  ],
  pearlSet: [
    'Half a Pearl is on the raft.',
    'Half a Pearl, set down on the raft. It keeps.',
    'Your half of a Pearl is resting on the raft.',
    'One half of a Pearl, parked on the raft for whenever.',
  ],
  pearlCompleted: [
    'The halves met. One Pearl, between you.',
    'Click. Two halves, one Pearl, both of yours.',
    'Your half found its other half. A Pearl rolled out.',
    'Two halves on the raft just became a Pearl.',
  ],
  tier1: [
    'The Tide Pool reached its first mark.',
    'First tide mark, reached. The pool looks pleased.',
    'The water touched the first mark. Small splash.',
    'Tide Pool: first mark. A handful of Shells washed in.',
  ],
  tier2: [
    'The Tide Pool reached its second mark.',
    'Second tide mark. The pool is properly full of itself.',
    'The water climbed to the second mark. More Shells washed in.',
    'Tide Pool: second mark. That is a lot of looking after.',
  ],
  tier3: [
    'The Tide Pool is brim-full. Two Pearls surfaced.',
    'Top mark. The pool spilled over and left two Pearls.',
    'Full to the brim. Two Pearls, yours together.',
    'Tide Pool: the top mark, and two Pearls bobbing in it.',
  ],
  stageUp: [
    '{name} is a {stage} now.',
    'Look at that: {name} grew into a {stage}.',
    '{name} woke up a {stage}. Whiskers and all.',
    'New chapter: {name}, {stage}.',
  ],
  together: [
    'Done side by side. Extra cosy.',
    'A together one. {name} scooted closer.',
    'Side by side. Same water, same warmth.',
    'Two otters, one small good thing.',
  ],
  tiny: [
    'The tiny version. Same warmth, same otter.',
    'Tiny counts in full. {name} checked the rules.',
    'Small on purpose. Worth exactly as much.',
    'The pocket-sized version. Fully fluffed anyway.',
  ],
};

export const TOAST = {
  undo: 'Undo',
  undone: 'Taken back. No harm done.',
  undoLate: 'That one has settled in for good.',
  shells: '+{n} Shells',
  pearl: '+{n} Pearl',
  pearls: '+{n} Pearls',
  cheerFrom: '{partner} left this for you:',
  correctionSet: 'The tide shuffled things: your half is on the raft.',
  correctionCompleted: 'Surprise: your half met its match.',
  region: 'Care logged',
};

type WhereState = Whereabouts['state'];
export const WHERE_LINES: Record<WhereState, [string, string, string, string, string]> = {
  home: [
    '{name} is floating at home.',
    '{name} is home, doing important otter things.',
    '{name} is on the Float, belly to the sky.',
    '{name} is bobbing about the kelp, unhurried.',
    '{name} is home and thoroughly afloat.',
  ],
  voyage: [
    '{name} is out past {label}, back around {time}.',
    '{name} paddled off to {label}. Home around {time}.',
    '{name} is exploring {label}, back about {time}.',
    '{name} went to see {label}. Expect whiskers around {time}.',
    '{name} is away at {label} until about {time}.',
  ],
  resting: [
    '{name} is resting. Blanket deployed.',
    '{name} is having a Low Tide. Blanket up to the chin.',
    '{name} is taking it slow under a blanket.',
    '{name} is resting, and good at it.',
    '{name} is on a quiet tide today.',
  ],
  asleep: [
    '{name} is wrapped in kelp for the night.',
    '{name} is asleep, anchored in the kelp.',
    '{name} is dozing with a strand of kelp around the middle.',
    '{name} has turned in. Soft snoring, probably.',
    '{name} is fast asleep on the water.',
  ],
  sheltering: [
    '{name} is tucked in the lee today.',
    '{name} is sheltering behind the big rock.',
    '{name} is keeping out of the wind today.',
    '{name} found a calm corner and is staying in it.',
    '{name} is in the lee, where the water is flat.',
  ],
};
export const WHERE_SCENE = {
  home: '{name} is floating at home',
  voyage: '{name} is out on a voyage, back around {time}',
  resting: '{name} is napping under a blanket',
  asleep: '{name} is asleep in the kelp',
  sheltering: '{name} is tucked in a calm corner',
  rafted: 'Both otters are asleep, holding paws',
};

export const RAFT = {
  pad: 'Hold paws',
  padHint: 'Press and hold',
  early: 'No rush.',
  confirm: 'Raft up',
  tapHint: 'Tap the pad, then confirm.',
  progress: 'Holding paws',
  bothHolding: '{partner} is holding too',
  partnerWaiting: 'A paw is already here.',
  kelpSolo: 'Wrapped in kelp. Sleep well.',
  rafted: 'Paws held. Drift safely.',
  anchored: 'The kelp kept you steady.',
  morning: 'You two rafted up last night. A Pearl came loose.',
  pearl: 'A Pearl came loose.',
  entryLabel: 'Rafted up',
  soloNotifyTitle: '{name} is wrapped in kelp for the night',
  soloNotifyBody: 'There is a paw free if you fancy it.',
  feedBoth: 'rafted up for the night',
  offline: 'Held. The raft will tie up once you are back in signal.',
};

export const LOW_TIDE = {
  title: 'Low Tide',
  intro: 'Rest is a real thing to do. No reason needed, here or anywhere.',
  resting: 'Resting. Blanket deployed.',
  showAnyway: 'Show my list anyway',
  squeeze: 'Give a squeeze',
  squeezed: 'A squeeze. That is plenty for today.',
  squeezeAgain: 'Already squeezed today. The otter felt it.',
  on: 'Start a Low Tide',
  off: 'End Low Tide',
  save: 'Save',
  partnerWord: 'my partner',
  ended: 'Blanket folded. The water is glad to have you.',
  untilLabel: 'Until',
  untilOpen: 'Until I say',
  untilDays: '{n} days',
  untilTomorrow: 'Tomorrow',
  visibleLabel: 'Let {partner} know I am resting',
  visibleHelp: 'They see a blanket and your wish. Nothing else.',
  hiddenHelp: 'Your otter simply looks cosy. Nobody is told.',
  wishLabel: 'What I would like',
  notifyTitle: '{name} is having a Low Tide',
  notifyBody: 'Blanket deployed.',
  shelterTitle: '{name} is sheltering today',
  shelterBody: 'Keeping to calm water.',
  notResting: 'A squeeze is for Low Tide and sheltering days.',
};

export const SHARE: Record<ShareLevel, { word: string; icon: string; help: string; helpSolo: string }> = {
  me: { word: 'Just me', icon: '🫧', help: 'Only you. Not even a ripple.', helpSolo: 'Only you. Not even a ripple.' },
  sky: {
    word: 'Sky', icon: '🌤️',
    help: '{partner} sees a little sky over your otter. No words.',
    helpSolo: 'Your partner sees a little sky over your otter, once your partner joins.',
  },
  full: { word: 'Shown', icon: '🪟', help: '{partner} can see this one.', helpSolo: 'Your partner can see this one, once your partner joins.' },
};
export const SHARE_UI = {
  group: 'Who sees this',
  makeUsual: 'Make this my usual for {category}',
  usualSaved: 'Saved as your usual.',
};
export const CATEGORY_WORDS: Record<ShareCategory, string> = {
  goals: 'goals', checkin: 'check-ins', journal: 'journal pages', calm: 'calm time', rituals: 'rituals', rest: 'rest',
};

export const TODAY = {
  title: 'Today',
  tended: '{n} tended',
  mine: 'Mine',
  ours: 'Ours',
  anytime: 'Any time',
  emptyTitle: 'Nothing on the list.',
  emptyBody: 'Add one small thing, or just float.',
  more: 'More in Forage',
  tick: 'Tick {title}',
  tickTiny: 'Tiny version of {title}',
  tinyChip: 'tiny',
  open: 'Open {title}',
  done: '{title}, done',
  undo: 'Undo',
  pawAsk: '{partner} marked this. Add your paw?',
  pawButton: 'Add my paw to {title}',
  pawNudgeTitle: 'Did {title} together? Add your paw.',
  alreadyDone: 'That one is already done for today.',
  notYours: 'That one lives on another list.',
  offline: 'That one needs a connection. It keeps until you are back in signal.',
  hiccup: 'That did not stick. Give it another go.',
  doneBy: 'Ticked by {name}',
  pips: '{n} of {target}',
  feedTended: 'tended: {label}',
};

export const WARMTH = {
  label: 'Warmth',
  aria: 'Warmth: {level}',
  levels: ['a first curl of steam', 'pleasantly warm', 'properly toasty', 'as warm as an otter gets'],
  gentle: 'Soft day',
};

export const POOL = {
  label: 'Tide Pool',
  empty: 'Tide Pool: still water, waiting for a first drop.',
  toFirst: 'Tide Pool: {how} to the first mark.',
  pastFirst: 'Tide Pool: past the first mark, {how} to the second.',
  pastSecond: 'Tide Pool: past the second mark, {how} to the top.',
  full: 'Tide Pool: brim-full for this week.',
  how: ['just started on the way', 'about a quarter of the way', 'about halfway', 'most of the way', 'nearly'],
  feed: ['filled the Tide Pool to its first mark', 'filled the Tide Pool to its second mark', 'filled the Tide Pool to the brim'],
  splitMine: 'Yours',
  splitTheirs: 'Theirs',
};

export const PEARL = {
  fresh: 'Half a Pearl is on the raft.',
  glint: 'Half a Pearl, glinting on the raft',
  notifyTitle: 'Your half met its match',
  notifyBody: 'A Pearl for the two of you.',
  feed: 'made a Pearl together',
};

export const PEEK = {
  open: 'Open the Cove',
  raftUp: 'Raft up',
  addPaw: 'Add your paw',
  tick: 'Tick: {title}',
  cardLabel: 'The Cove',
  rhythm: '{label}',
  grew: 'grew into a {stage}',
};

export const RHYTHM = {
  bead: { done: 'done', tiny: 'tiny version', rest: 'resting', open: 'open water' },
};

/** Why Shells and Pearls arrived: shown in the purse and in the app's reward toast. */
export const REWARD_REASON = {
  care: 'Tended in the Cove',
  spare: 'A spare half, traded in',
  pearl: 'Two halves met',
  kelp: 'Wrapped in kelp for the night',
  rafted: 'Rafted up for the night',
  pool: ['Tide Pool, first mark', 'Tide Pool, second mark', 'Tide Pool, to the brim'],
};

/** One-tap starters for the cheer composer in the Holdfast Garden (cheers themselves ship later). */
export const CHEER_STARTERS: string[] = [
  'Look at you go.',
  'Saw that. Proud.',
  'One more shell on the string.',
  'Quietly rooting for you.',
  'This one looked like effort. Nice.',
  'Your otter is going to be insufferable about this.',
  'Whatever size you did it at: it counts.',
  'I love watching you look after you.',
];

/** Fill {placeholders}; unknown ones are left as they are. */
export function fill(template: string, vars: Record<string, string | number | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const v = vars[key];
    return v === undefined ? whole : String(v);
  });
}
