// Every fixed string of the module, plus the small fillers that put names, places and times into them.
import { rng } from '@/core/gamekit';
import { pronounFill } from '@/kits/pet-otter-kit';
import type { OtterProfile } from '@/kits/pet-otter-kit';

export type Named = Pick<OtterProfile, 'name' | 'pronouns'>;

const cap = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Fill a line: the otter's own tokens first, then {place}, {clock} and friends. `{Place}` starts a sentence. */
export function fill(template: string, otter?: Named, vars: Record<string, string | number> = {}): string {
  const text = otter ? pronounFill(template, otter) : template;
  return text.replace(/\{([A-Za-z]+)\}/g, (whole, key: string) => {
    const lower = key.charAt(0).toLowerCase() + key.slice(1);
    const v = vars[key] ?? vars[lower];
    if (v === undefined) return whole;
    return key === lower ? String(v) : cap(String(v));
  });
}
export function pickLine(lines: readonly string[], seed: string): string {
  return rng(seed).pick(lines);
}

export const PLACE_UNKNOWN = { name: 'Somewhere new', inText: 'somewhere new' } as const;

/** Why something was paid. The shell reads these out in its toast and the purse lists them. */
export const REWARD_REASON = {
  home: 'Back from a voyage',
  joint: 'Two paddles, one boat',
  noKeep: 'A handful for full pockets',
  side: 'Found along the way',
  pair: 'Two replies, side by side',
} as const;

export const COPY = {
  title: 'Lookout Stack',
  subtitle: 'Where to, then?',
  log: 'Voyage log',
  settings: 'Voyage settings',

  unpackTitle: 'Back from {place} with something for you',
  unpack: 'Unpack',
  questionTitle: '{Place} left you a question',
  answer: 'Answer',
  sealedNextToYours: 'A sealed reply is waiting next to yours.',
  asleepInBow: '{name} is asleep in the bow',
  backAround: 'Back around {clock}',
  ringOut: '{name} is out at {place}, back around {clock}. The boat is free after that.',
  oneTrip: 'One trip at a time. The map keeps until {name} is home.',
  hop: 'Hop aboard · {cost} Warmth',
  hopHint: "{n} more Warmth and there's a paddle for you.",
  ride: 'Ride along',
  rideFree: 'Ride along (free)',
  rideTitle: 'Curl up in the bow?',
  rideBody: 'Free. {name} sleeps the whole way and still wakes up for the story.',
  warmth: 'Warmth {n}',
  enoughFor: 'Enough for a {length}',
  moreWarmth: '{n} more Warmth and the boat floats',
  todaysCare: "Today's care",
  places: 'Places to go',
  further: 'Further out',
  finds: '{n} finds so far',
  oneFind: '1 find so far',
  tideBadge: 'Lowest tide only · until {clock}',
  seasonBadge: '{season} only',
  noPlaces: "The tide's between places. Give it a moment.",

  fluffOnly: "{name} starts closer to home. This one keeps.",

  length: 'How far?',
  meet: 'You might meet',
  lockDrift: 'Drift opens when {name} is a Paddler.',
  lockLong: 'Long Voyages open when {name} is a Forager.',
  satchel: 'Tuck one thing in',
  satchelNote: "Only you can see this until the story's told.",
  justPaws: 'Just paws',
  justPawsBlurb: 'Nothing packed. Both paws free for whatever turns up.',
  satchelLater: 'Turns up at {n} tides together',
  send: 'Send {name} off · {cost} Warmth',
  alreadyThere: '{name} is already out here. Hop aboard instead?',
  seeBoat: 'See the boat',
  needsConnection: 'Needs a connection. The boat will keep.',

  mySatchel: 'In my satchel: {item}',
  sideFinds: 'Picked up along the way',
  sideFindsNote: "Care in the Cove while they're out adds small finds. It never changes the clock.",
  caughtUp: '{name} caught up. Two paddles now.',
  sameTide: 'You caught the same tide. One boat, two otters.',
  jumpedIn: '{name} jumped in as you pushed off.',
  curledUp: '{name} climbed in and curled up in the bow.',

  offlineAshore: "The boat's at the cove mouth. The story comes ashore when you're back in range.",
  next: 'Next',
  more: 'And then?',
  satchelReveal: 'In the satchel: {list}',
  packed: '{name} packed {item}.',
  packedNothing: '{name} packed just paws.',
  packedNap: '{name} packed a nap.',
  firstTime: "First time anyone's seen this",
  oldFavourite: 'An old favourite',
  fieldNote: 'Field note',
  cameHome: 'What came home',
  pocketsFull: 'Pockets were full: {n} Shells instead.',
  capped: 'Shell pockets are full for today',
  onePearl: 'Two paddles. One Pearl.',
  pearlAlt: 'The pearl bed gives one a day. Extra Shells this time.',
  bond: 'Bond XP',
  sorting: 'Still sorting the satchel…',
  theQuestion: 'The question',
  seal: 'Seal it',
  sendReply: 'Send it',
  sealNote: "Sealed replies can't be reopened.",
  sendNote: 'One answer per trip, and this is the one that sticks.',
  later: 'Later',
  lineHint: 'Leave it empty and {name} fills it in.',
  otterFilled: '{name} filled in the line',

  replies: 'Replies',
  sealedWaiting: "Sealed. It opens with {name}'s.",
  sealedByThem: '{name} sealed a reply.',
  answerOpens: 'Answer to open both',
  keptSeat: '{name} kept your seat warm and answered for you:',
  addYourOwn: 'Add your own',
  sealedOutside: 'Sealed in the satchel.',
  footnote: 'Before that, {name} had guessed: {line}',
  postcard: 'Postcard',
  postcardLater: "The postcard gets written when the question's answered.",
  postcardKept: 'Tucked into Field Notes for both of you.',
  postcardKeptSolo: 'Tucked into Field Notes.',
  outsideAshore: "Back from {place}. The story's still in the satchel.",
  story: 'The story',
  notInLog: "That trip isn't in the log.",
  stillSealed: '(still sealed)',
  toLookout: 'Up to the Lookout',

  logEmptyTitle: 'No voyages yet',
  logEmptyBody: 'The first story is ten Warmth away.',
  pickPlace: 'Pick a place',
  earlier: 'Earlier trips',
  stillOut: 'Still out',
  voyages: '{n} voyages',
  oneVoyage: '1 voyage',

  paceLabel: 'Story pace',
  paceBeats: 'One beat at a time',
  paceAll: 'All at once',
  tellLabel: 'Tell my partner when I set off',
  tellNote: 'One quiet note, so there is room for a second paddle.',

  toastAway: '{name} is already out. One trip at a time.',
  toastGone: 'They just got back. Catch the next tide.',
  toastOffline: 'No signal at the dock. Nothing was spent.',
  toastWarmth: 'Not quite warm enough after all. Nothing was spent.',
  toastBusy: 'The dock got crowded. Try that once more.',
  toastReplyOffline: 'No signal, so nothing was sealed. Your answer is still here.',
  toastReplyThere: 'You had already answered this one on another phone.',
  toastSnag: 'Something snagged on the way in. Try that once more.',

  widgetQuestion: '{Place} left you a question',
  widgetRoom: "Room in {name}'s boat until {clock}",
  widgetWarm: 'Warm enough for a {length}',
} as const;
