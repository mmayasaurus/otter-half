// Every piece of fixed interface copy for the Float (spec 6.7). Plain data and tiny formatters, no React.
import type { CopyAllow } from '@/core/copy';
import { FIRST_PADDLE_STORIES, NEIGHBOUR_WELCOME_NOTES, SCENE_CAPTIONS, TINY_THINGS } from './content';

export const S = {
  title: 'The Float',
  mapLabel: 'Cove map',
  settingsLabel: 'Cove settings',

  // ---- scene captions (3.1) ------------------------------------------------------------------------------
  capOut: (label: string, clock: string) => `Out on ${label}. Back around ${clock}.`,
  capBack: 'Back with something for you',
  capResting: 'Resting. Blanket deployed.',
  capLee: 'In the lee for a bit.',
  capSpare: 'Room on the raft for one more.',
  plankMine: 'Your half is on the raft. It keeps.',
  plankTheirs: 'Half a Pearl is waiting on the raft. Any small thing today completes it.',
  plankLabel: 'Half a Pearl on the raft',
  pocketBulge: 'Something is in your pocket',
  spareLabel: 'A spare float ring. Room for your partner.',
  spareSheetTitle: 'A spare float ring',
  firstPaddleLabel: 'a first paddle round the point',
  atHome: 'Home on the Float.',
  arrived: (name: string, label: string) => `${name} is back from ${label}.`,

  // ---- today panel (3.1) ---------------------------------------------------------------------------------
  cardBack: 'Back from a first paddle',
  cardBackBody: (name: string) => `${name} found something out past the point.`,
  cardBackCta: 'See what came home',
  cardGift: 'Leave something for your partner',
  cardGiftBody: 'A keepsake by the kelp, waiting for the day they arrive.',
  cardGiftBodyTwo: 'A small keepsake and a note, tucked in by the kelp.',
  cardGiftCta: 'Pick a keepsake',
  cardMeet: (name: string) => `Meet ${name} properly`,
  cardMeetBody: 'About a minute. One tiny thing, one first paddle.',
  cardMeetCta: 'Say hello',
  dismiss: 'Not now',
  leftForYou: 'Left for you',
  fromSender: (name: string) => `From ${name}`,
  fromNeighbours: 'From the neighbours',
  today: 'Today',
  allToday: 'All of today',
  todayEmpty: "Nothing planned. That's allowed.",
  todayAdd: 'Add one small thing',
  ripples: 'Ripples',
  rippleLane: { me: 'For me', you: 'For you', us: 'For us' } as Record<'me' | 'you' | 'us', string>,
  ripplesFoot: '5 Shells each, 10 more for all three.',
  together: 'Together',
  tidesTogether: (n: number) => `Tides together: ${n}`,
  poolExplainTitle: 'The Tide Pool',
  poolExplain: 'One drop for each bit of care, up to three each a day. One pool. No split shown. A quarter carries over.',
  atSea: 'At sea, changes will catch up',
  tuckedIn: 'All tucked in. See you on the morning tide.',
  stillUp: 'Still up?',
  kitError: "That didn't stick. Try once more?",

  // ---- quick actions (3.4) -------------------------------------------------------------------------------
  qaFluff: 'Fluff-Up',
  qaFluffSub: '20 seconds',
  qaAgain: 'Again?',
  qaBreath: 'One-minute breath',
  qaBreathSubBuiltIn: 'Three slow ones',
  qaBreathSub: 'In, and out',
  qaDone: 'Done today',
  vcFirstOut: (min: number) => `First paddle · back in ${min} min`,
  vcBack: 'Back with something for you',
  vcOut: (countdown: string) => `Out · back ${countdown}`,
  vcResting: 'Resting',
  vcAsleep: 'Asleep',
  vcLee: 'In the lee',
  vcSend: (name: string) => `Send ${name} off`,
  vcWarmth: (now: number) => `Warmth ${now}/10 for a Paddle`,

  // ---- my otter sheet (3.2) ------------------------------------------------------------------------------
  meetYourOtter: 'Meet your otter',
  rowStage: 'Stage',
  daysTo: (n: number, next: string) => `${n} tide ${n === 1 ? 'day' : 'days'} to ${next}`,
  keystone: 'Keystone. As grown as an otter gets.',
  yourTideDays: (n: number) => `Your tide days: ${n}`,
  rowWarmth: 'Warmth',
  warmthLine: (now: number) => `Warmth: ${now}. A Paddle takes 10.`,
  gentleDay: 'Gentle day',
  rowTraits: 'Traits',
  rowDuo: 'Together you are',
  rowSky: 'Sky',
  skyShared: 'Sky shared',
  skyName: { sparkling: 'Sparkling', still: 'Still', choppy: 'Choppy', foggy: 'Foggy' } as Record<string, string>,
  lookingPool: 'Looking Pool',
  lookingPoolSub: 'Coat, scarf, the important things',
  lowTide: 'Low Tide',
  lowTideOn: 'On',
  lowTideSub: 'Rest is part of the tide',
  raftUpNow: 'Raft Up now',
  raftUpNowSub: 'For nights that start at odd hours',

  // ---- partner sheet (3.3) -------------------------------------------------------------------------------
  partnerOtter: (member: string) => `${member}'s otter`,
  rowWhere: 'Whereabouts',
  wishLine: (wish: string) => `They'd like: ${wish}`,
  sendChirp: 'Send a chirp',
  slipPocket: 'Slip something in their pocket',
  wave: 'Wave',
  waved: 'Waved',
  waveSub: 'One a tide-hour. No reply needed.',
  waveTitle: (otter: string) => `${otter} waved from the Float`,

  // ---- pocket (3.5) --------------------------------------------------------------------------------------
  parcelLabel: (from: string) => `A wrapped parcel. ${from}. Open it.`,
  untying: 'Untying the ribbon…',
  untieHint: 'Tap the parcel to untie it',
  lovely: 'Lovely',
  happyChirp: 'Send a happy chirp',
  chirpSent: 'Chirp sent',
  giftOffline: 'This one needs a signal to untie. It keeps.',
  giftGone: 'Nothing waiting under that ribbon just now.',
  thanksTitle: (otter: string) => `A happy chirp from ${otter}`,
  thanksBody: (find: string) => `All about ${find}.`,
  welcomeTitle: 'A welcome parcel',

  // ---- evening and morning (3.6) -------------------------------------------------------------------------
  dockHold: (name: string) => `Turning in? Hold ${name}'s paw.`,
  dockAnchor: 'Turning in? Hold the anchor line.',
  tapInstead: 'Tap instead',
  notYet: 'Not yet',
  dockOpen: 'Open the paw dock',
  kelpWrapped: 'Wrapped in kelp. Anchored for the night.',
  rafted: 'Rafted up. One Pearl for the two of you.',
  holdFailed: 'No signal just now. Try the paw again in a moment.',
  mornRafted: 'You two rafted up last night. One Pearl, already on the raft.',
  mornAnchored: (partnerOtter: string, myOtter: string) =>
    `You were anchored. ${partnerOtter} tied a line to ${myOtter} last night, so nobody drifted.`,
  mornKelp: (myOtter: string) => `Morning. ${myOtter} slept wrapped in kelp and didn't drift an inch.`,
  mornDismiss: 'Good morning',

  // ---- map (3.7) -----------------------------------------------------------------------------------------
  mapTitle: 'Cove map',
  mapEmptyTitle: 'Just the Float for now.',
  mapEmptyBody: 'More of the Cove is on its way down the tide.',
  mapNew: 'new',
  mapBackToFloat: 'Back to the Float',
  partTitle: 'This part needs a signal the first time',
  partBody: 'The Float itself is all here. This will open once the phone is back in range.',
  partAgain: 'Try again',

  // ---- settings (3.8) ------------------------------------------------------------------------------------
  setTitle: 'Cove settings',
  setJustYou: 'Just for you',
  setBoth: 'For both of you',
  setBothNote: 'Changing these changes them for your partner too.',
  setShareHead: 'What your partner sees, by default',
  shareCat: {
    goals: 'Goals', checkin: 'Fluff-Ups', journal: 'Journal', calm: 'Calm', rituals: 'Rituals', rest: 'Rest',
  } as Record<string, string>,
  setFeedHead: 'Feed moments',
  feedSwitch: (cat: string) => `Post my shared ${cat} moments to our feed`,
  feedHint: "Set to 'full' above to use this",
  setEvening: 'My evening starts at',
  setQuiet: 'Quiet calls',
  setQuietHint: 'Otters keep their chirps to themselves',
  setHemisphere: 'Hemisphere',
  north: 'North',
  south: 'South',
  setSeasons: 'Cove seasons',
  setSeasonsHint: 'Stormlight, the Welling, Longlight, the Gathering.',
  setPearl: 'Pearl spending',
  pearlOpen: 'Open',
  pearlAsk: 'Ask first',
  pearlOpenHint: 'Open: either of you can spend Pearls.',
  pearlAskHint: 'Ask first: a Pearl purchase waits for a yes from the other one.',
  pearlMutual: 'It only reads "Open" when you have both chosen Open.',
  setColors: 'Show our colours in the Tide Pool',
  setColorsHint: 'Only shows when you both switch it on.',
  canSeeTitle: (partner: string) => `What ${partner} can see`,
  canSee: [
    'Where your otter is, and its name and look.',
    "A sky icon, only when you choose 'sky'.",
    'The things you choose to share in full. Nothing else.',
  ],
  yourPartner: 'your partner',
  pearlModeTitle: (mode: 'open' | 'ask-first') => `Pearl spending is now: ${mode === 'open' ? 'Open' : 'Ask first'}`,

  // ---- low tide (3.9) ------------------------------------------------------------------------------------
  ltTitle: 'Low Tide',
  ltBody: 'Rest is part of the tide. No reason needed.',
  ltSwitch: 'Low Tide',
  ltHowLong: 'How long',
  ltUntilISay: 'Until I say',
  ltUntil: (day: string) => `Resting until the end of ${day}.`,
  ltToday: 'Just today',
  lt3: '3 days',
  ltWeek: 'A week',
  ltVisible: (partner: string) => `Let ${partner} see "resting"`,
  ltVisibleOff: (name: string) => `${name} just looks cozy.`,
  ltVisibleOn: (partner: string) => `${partner} sees 'resting', never why.`,
  ltWish: "What I'd like",
  wish: {
    listen: 'Just listen', cheer: 'Cheer me on', distract: 'Distract me', space: 'A bit of space',
    'hug-later': 'A hug later', 'one-thing': 'Help with one thing', nothing: 'Nothing needed',
  } as Record<string, string>,
  ltSqueeze: 'One squeeze. That counts for today.',
  ltSqueezed: 'Squeezed. That counted.',
  ltFoot: 'Shared targets shrink to fit while you rest.',
  done: 'Done',

  // ---- breath (3.10) -------------------------------------------------------------------------------------
  brTitle: 'Three slow breaths',
  brIn: 'In…',
  brOut: 'And out…',
  brStart: 'Start',
  brReady: 'Ready when you are.',
  brStop: 'Stop',
  brSafety: 'Stop any time. Breathe normally if you feel dizzy.',
  brEarly: 'That was still a breath.',
  brCycle: (n: number) => `Breath ${n} of 3`,

  // ---- first run (3.11, 3.12) ----------------------------------------------------------------------------
  skip: 'Skip for now',
  arriveLine: (founder: string) => `${founder} has been keeping a patch of kelp warm.`,
  arriveParcel: 'Something is bobbing by your float ring.',
  arriveOpened: 'Yours to keep.',
  meetCta: 'Meet your otter',
  nameLabel: 'Name',
  shuffle: 'Another name',
  pronouns: 'Pronouns',
  customPronouns: 'Custom',
  pronounSubject: 'they',
  pronounObject: 'them',
  pronounPossessive: 'their',
  changeLook: 'Change the look',
  lookTitle: 'The look',
  lookDone: 'Looks right',
  hello: (name: string) => `Hello, ${name}`,
  already: (name: string) => `This is ${name}. Already found the best patch of kelp.`,
  nameBad: 'Try a name with a few letters in it.',
  meetLead: 'Somebody has surfaced to meet you.',
  tinyLead: "Pick one tiny thing. Do it now. That's the whole trick.",
  tinyAlready: "You've already done a small thing. That counts.",
  tinyOn: 'Onwards',
  tinyDoneTap: "It's down",
  tinyGotIt: "I've got one",
  tinyBack: 'Pick a different one',
  offLead: (name: string) => `${name} is warm enough for a first paddle.`,
  offLine: 'Back in about five minutes with something for you.',
  offLook: 'Have a look around',
  offBusy: (name: string) => `${name} is already out on a voyage. The Float is all yours.`,
  giftLead: 'Leave something by the kelp for your partner.',
  giftNote: 'A note, if you like',
  giftLeave: 'Leave it',
  giftNeighbours: 'Let the neighbours pick',
  giftLeft: 'Left by the kelp. It keeps until they arrive.',
  giftTaken: 'Your partner has already found their parcel.',
  giftNeedsSignal: 'Leaving it needs a signal. Try again in a moment.',
  backTeach: (name: string) => `Small things make Warmth. Warmth sends ${name} out. That's the Cove.`,
  backPaddle: (now: number) => `A proper Paddle takes 10 Warmth. You have ${now}.`,
  keep: 'Keep it',
  keepOffline: 'Needs a signal. It keeps.',
  backNothing: 'Nothing waiting from a paddle just now.',
  shellsFind: 'a pawful of Shells',
  shellsFindTitle: 'A pawful of Shells',
  shellsFindBody: 'Ten of them, still wet.',

  // ---- activity feed (7) ---------------------------------------------------------------------------------
  feedFounded: 'found a patch of kelp to call home',
  feedArrived: 'arrived in the Cove',
  // Shown on the Shells toast and in the couple's purse.
  rewardFirstPaddle: 'A first paddle',
  rewardFirstFind: 'Found on a first paddle',
  rewardBothHome: 'Both home in the Cove',
  feedPaddle: (item: string) => `is back from a first paddle with ${item}`,
} as const;

/** "a Smooth Pebble" / "an Echo Shell" — how a find reads in the middle of a sentence. */
export function withArticle(name: string): string {
  const n = name.trim();
  if (/^(the|a|an|some|half)\s/i.test(n)) return n.charAt(0).toLowerCase() + n.slice(1);
  return `${/^[aeiou]/i.test(n) ? 'an' : 'a'} ${n}`;
}

/** "in 5 min", "in 2 h 10 min" — the wait left on a voyage. Pure. */
export function countdownText(msLeft: number): string {
  const min = Math.max(0, Math.ceil(msLeft / 60_000));
  if (min <= 1) return 'in a minute';
  if (min < 60) return `in ${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `in ${h} h` : `in ${h} h ${m} min`;
}

/** Words that never appear in Cove copy (overview section 7). */
export const BANNED_WORDS = [
  'streak', 'missed', 'failed', 'lapsed', 'forgot', 'overdue', 'lonely', 'sad otter', 'come back', 'should',
  'must', 'pet',
];

/** Read in the feed or in an inbox, where stricter rules hold than on a screen: `feed.*` and `notice.*` below. */
const KEYS: Record<string, string> = {
  feedFounded: 'feed.founded', feedArrived: 'feed.arrived', feedPaddle: 'feed.paddle',
  waveTitle: 'notice.wave.title', thanksTitle: 'notice.thanks.title', pearlModeTitle: 'notice.pearlMode.title',
};

function flat(key: string, value: unknown): [string, string][] {
  if (typeof value === 'string') return [[key, value]];
  if (typeof value === 'function') return flat(key, (value as (...names: string[]) => unknown)('{name}', '{other}'));
  return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) => flat(`${key}.${k}`, v));
}

/** All copy and written content as one flat record. Only the repository's copy lint reads it (src/kits/meta-voice). */
export const STRINGS: Record<string, string> = /* @__PURE__ */ (() => Object.fromEntries([
  ...Object.entries(S).flatMap(([k, v]) => flat(KEYS[k] ?? `ui.${k}`, v)),
  ...flat('tiny', TINY_THINGS.map((t) => ({ title: t.title, instruction: t.instruction, note: t.note ?? '' }))),
  ...flat('scene', SCENE_CAPTIONS.map((c) => c.text)),
  ...flat('neighbour', NEIGHBOUR_WELCOME_NOTES),
  // {they} is a token of the otter kit's pronounFill, which also sees to the verbs; the lint knows only {name}.
  ...flat('story', FIRST_PADDLE_STORIES.map((beats) => beats.map((b) => b.replaceAll('{they}', '{name}')))),
]))();

const PLANKS = 'The raft here is the wooden one the otters lie on (spec 6.7), not the shared space.';
export const COPY_ALLOW: CopyAllow = {
  'scene.15': { rules: ['countdown'], why: 'It says that nobody is in a hurry.' },
  'ui.rowWhere': { rules: ['surveillance'], why: "Where the otter is in its own story, as its owner's phone shares it; never the person." },
  'ui.capSpare': { rules: ['glossary'], why: PLANKS },
  'ui.mornRafted': { rules: ['glossary'], why: PLANKS },
  'ui.plankLabel': { rules: ['glossary'], why: PLANKS },
  'ui.plankMine': { rules: ['glossary'], why: PLANKS },
  'ui.plankTheirs': { rules: ['glossary'], why: PLANKS },
};
