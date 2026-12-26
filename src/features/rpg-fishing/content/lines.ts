// Everything the water, the crate and the pegs say. `{key}` places go through fmt() from the Adventure's kit.
import type { Bucket, Zone } from '../model';

type Four = readonly [string, string, string, string];
type Six = readonly [string, string, string, string, string, string];

/** The status strip. The first of each set is the plain one, and the one a first cast shows. */
export const STATUS = {
  ready: ['The water is open for business.', 'The water has time for you.', 'Bait is on. Over to the water.', 'Nobody is in a hurry here.'],
  aim: ['{zone}', '{zone} water', '{zone}, say', '{zone}, for now'],
  waiting: ['Line is in.', 'Line is in. So is the afternoon.', 'The bobber has clocked on.', 'Now the water thinks about it.'],
  nibble: ['Something is reading the bait.', 'Somebody is at the counter.', 'The bait has a visitor.', 'A question from below.'],
  early: ['Not yet. It is still reading.', 'Not yet. It is on page two.', 'A little longer. It reads slowly.', 'Easy. It is making up its mind.'],
  take: ['It has it. Press and hold.', 'That is a yes. Press and hold.', 'Under it goes. Press and hold.', 'Signed for. Press and hold.'],
  wind: ['Winding in.', 'Winding in, nicely.', 'Coming along.', 'In good order.'],
  tight: ['Ease off.', 'Too tight. Ease off.', 'Ease off a little.', 'Let it have some line.'],
  slack: ['Take up slack.', 'Too loose. Take up slack.', 'Take up some slack.', 'Wind in a little.'],
  ease: ['Eased off. The line is grateful.', 'Eased off. No line was harmed.', 'Gave it some room. It kept the hook.', 'Eased off. Everyone breathes.'],
} as const satisfies Record<string, Four>;

/** The first time a member reels, the band stands still under this. */
export const TEACH = 'Hold to wind in. Let go to ease off. Stay in the band.';
export const LEAD_IN = 'Line in hand. Here it comes.';

export const GONE = {
  slipped: [
    'It had somewhere to be.', 'A change of plan, on its side.', 'The line is fine. So is the fish.',
    'It sends its regards.', 'It took the scenic route home.', 'Off to tell the others about you.',
  ],
  drifted: [
    'It read the terms and declined.', 'Bait returned with thanks.', 'It asked for time to think.',
    'It left a very polite silence.', 'It only came to look at the bobber.', 'Not today, it says. Good bait, though.',
  ],
} as const satisfies Record<string, Six>;

export const ZONE_NAME: Record<Zone, string> = { near: 'Near', middle: 'Middle', far: 'Far' };
export const BUCKET_NAME: Record<Bucket | 'any', string> = {
  early: 'early in the morning', day: 'the middle of the day', dusk: 'around dusk', night: 'after dark', any: 'any time at all',
};

export const REMARKS = [
  { id: 'look', text: 'Look at this one.' },
  { id: 'for-you', text: 'This one made me think of you.' },
  { id: 'serious', text: 'We had a serious talk, this fish and I.' },
  { id: 'soup', text: 'Not for soup. We are friends now.' },
  { id: 'size', text: 'The size is official. I checked.' },
  { id: 'your-turn', text: 'There are more where this came from. Come and see.' },
  { id: 'calm', text: 'A very good quiet moment, this.' },
  { id: 'no-comment', text: 'No comment from the fish.' },
] as const;
export const remarkOf = (id: string): string | undefined => REMARKS.find((r) => r.id === id)?.text;

interface Line { t: string; keys: string[] }
const l = (t: string, ...keys: string[]): Line => ({ t, keys });

export const T = {
  title: l('Line Fishing'), tagline: l('One thumb, one line'),
  closedTitle: l('The rods are still in a knot'), closedBody: l('Line Fishing opens once Greenhush is tied.'), toHub: l('To the adventure'),
  bookButton: l('Catch book'), settingsButton: l('Fishing settings'),
  // the Quay
  pegs: l('The pegs'), pegOf: l('{hero\'s} peg', 'hero'), pegEmpty: l('Pin a catch from the book'), pegQuiet: l('Nothing on this peg today.'),
  pegFray: l('Fray is minding this one.'), spots: l('Where to sit'), firstCast: l('First cast'),
  lively: l('Lively now: {a}', 'a'), livelyTwo: l('Lively now: {a}, {b}', 'a', 'b'), met: l('{n} of {m} met', 'n', 'm'),
  opensWhen: l('Opens when {island} is tied.', 'island'),
  crate: l('Today\'s crate'), crateStart: l('The crate fills with your 1st, 3rd and 6th landing.'),
  crateOne: l('One of three. The next goes in at three.'), crateTwo: l('Two of three. The next goes in at six.'),
  crateFull: l('Crate full. The rest go back with thanks.'), crateOffline: l('Goes in the Kitbag when there is signal.'),
  crateSlot: l('Opens at landing {n}', 'n'), item: l('{n} {thing}', 'n', 'thing'),
  // at the water
  canvas: l('Fishing line'), verbReady: l('Hold to cast'), verbTapReady: l('Tap to cast'), verbAim: l('Let go'), verbWait: l('Wait for it'), verbTake: l('Now'),
  verbHold: l('Hold'), verbLetGo: l('Let go'), verbWind: l('Tap to wind'), verbEase: l('Tap to ease'), verbAgain: l('Cast again'), takeTap: l('It has it. Tap now.'), teachTap: l('Tap to wind in, tap to ease off. Stay in the band.'),
  landed: l('{fish}, {size}', 'fish', 'size'), landedOdd: l('{fish}. Not a fish.', 'fish'),
  tagBook: l('Entered in the book'), tagBoth: l('You have both met this one now'), tagFirst: l('First one for {hero}', 'hero'), tagBest: l('A new best for {hero}', 'hero'),
  firstEver: l('Entered in the book: {fish}, by {hero}.', 'fish', 'hero'),
  pinIt: l('Pin it'), seePage: l('See its page'), intoCrate: l('Into the crate: {n} {thing}.', 'n', 'thing'), tryRelaxed: l('Try a relaxed line'),
  partnerLanded: l('{partner} landed a {fish}', 'partner', 'fish'), partnerLandedAn: l('{partner} landed an {fish}', 'partner', 'fish'),
  partnerHere: l('{partner} is fishing here too', 'partner'), resume: l('Resume'), paused: l('Line held'), pausedBody: l('The fish is still on. It does not mind.'),
  joint: l('Two hooks, one fish'),
  // the remark sheet
  remarkTitle: l('What do you want to say about it?'), hang: l('Hang it on my peg'), hung: l('It is on your peg.'),
  // the book
  book: l('The Catch Book'), bookBy: l('Kept by both of you'), oddities: l('Oddities'), notMet: l('Not met'),
  oneHook: l('Met by one of you'), bothHooks: l('Met by both of you'), soloHook: l('Entered'),
  firstBy: l('First landed by {hero}, {date}', 'hero', 'date'), best: l('Best: {size}', 'size'), landedIt: l('Landed'),
  where: l('Where: {spot}.', 'spot'), water: l('Water: {zone}.', 'zone'), liveliest: l('Liveliest: {time}.', 'time'), whereOdd: l('Found at {spot}. Not a fish, by its own account.', 'spot'),
  pinBest: l('Pin my best one'), pinThis: l('Pin this one'), someone: l('A Tender from before'), onlyThem: l('{hero} has met this one.', 'hero'), nobody: l('A blank page, and in no hurry.'), goThere: l('To {spot}', 'spot'),
  // settings
  settings: l('Fishing settings'), relaxed: l('Relaxed line'), relaxedHint: l('A wider band, and nothing slips away.'),
  tapMode: l('Tap instead of hold'), tapHint: l('One tap casts. While reeling, each tap winds in or eases off.'),
  side: l('Thumb side'), left: l('Left'), right: l('Right'), units: l('Size in'), cm: l('cm'), inches: l('inches'),
  calm: l('Calm water'), calmHint: l('No shake, no swing, and the ripples hold still.'), nextCast: l('Counts from the next cast.'),
  feedSpot: l('The two of you have met everyone at {spot}.', 'spot'),
} as const satisfies Record<string, Line>;
