// All the words the otter kit ships: names, blurbs, titles, labels and descriptions. Freshly written.
import type { OtterCall, OtterFace, OtterPose, OtterStage, PairScene, SkyIcon, TraitId } from './types';

/** 48 short, sea-flavoured names with no gender lean. Order is frozen: provisional otters index into it. */
export const NAMES: readonly string[] = [
  'Pebble', 'Miso', 'Tumble', 'Sprat', 'Kombu', 'Dulse', 'Whelk', 'Skerry', 'Cork', 'Nori', 'Limpet', 'Cockle',
  'Winkle', 'Shingle', 'Cobble', 'Fathom', 'Riffle', 'Squall', 'Bobbin', 'Mizzle', 'Swash', 'Splosh', 'Dapple',
  'Puddle', 'Minnow', 'Mussel', 'Burble', 'Tidbit', 'Samphire', 'Wakame', 'Laver', 'Tangle', 'Marram',
  'Thrift', 'Dashi', 'Flotsam', 'Jetsam', 'Shoal', 'Gully', 'Spindrift', 'Sedge', 'Silt', 'Mica', 'Flint',
  'Brine', 'Scallop', 'Pip', 'Froth',
];

export const STAGE_TEXT: Record<OtterStage, { name: string; blurb: string }> = {
  fluff: { name: 'Fluff', blurb: 'All air and opinions. Cannot sink. Has tried.' },
  paddler: { name: 'Paddler', blurb: 'The baby coat is going. First dips, big splashes.' },
  pocketer: { name: 'Pocketer', blurb: 'Found the pocket. Everything is going in the pocket.' },
  forager: { name: 'Forager', blurb: 'Knows what {they} {like|likes} and exactly where it lives.' },
  raftmate: { name: 'Raft-mate', blurb: 'Ties a good knot. Holds a good paw.' },
  keystone: { name: 'Keystone', blurb: 'The kelp stands taller wherever {they} {float|floats}.' },
};

export const COAT_TEXT = {
  kelp: { name: 'Kelp', blurb: 'Green-brown, like the forest from underneath.' },
  driftwood: { name: 'Driftwood', blurb: 'Sun-bleached and salt-soft. Has been places.' },
  storm: { name: 'Storm', blurb: "The grey of weather that is somebody else's problem." },
  sand: { name: 'Sand', blurb: 'Warm and pale, and somehow in everything.' },
  cocoa: { name: 'Cocoa', blurb: 'Deep brown, best enjoyed slowly.' },
  ember: { name: 'Ember', blurb: 'Rust and warm, visible from the far shore.' },
  midnight: { name: 'Midnight', blurb: 'Nearly invisible after dark. Still findable by snoring.' },
  silvertip: { name: 'Silvertip', blurb: 'Dark fur, frosted at the ends.' },
} as const;

export const MUZZLE_LABELS = { cream: 'Cream', pale: 'Pale', silver: 'Silver' } as const;
export const EYE_LABELS = { round: 'Round', sleepy: 'Sleepy', bright: 'Bright' } as const;
export const WHISKER_LABELS = { short: 'Short', long: 'Long', curly: 'Curly' } as const;
export const CHEEK_LABELS = { none: 'Plain', blush: 'Blush', freckles: 'Freckles' } as const;

export const TRAIT_TEXT: Record<TraitId, { name: string; card: string; blurb: string }> = {
  pluck: { name: 'Pluck', card: 'Has a go', blurb: 'Tries the new thing first and thinks about it on the way down.' },
  wonder: { name: 'Wonder', card: 'Asks why', blurb: 'Turns every shell over twice. Then once more.' },
  tenderness: { name: 'Tenderness', card: 'Tucks in', blurb: 'Notices who is cold and does something about it.' },
  mischief: { name: 'Mischief', card: 'Starts it', blurb: 'Knows where the splash zone is. Has plans for it.' },
  stillness: { name: 'Stillness', card: 'Floats', blurb: 'Can do nothing at all, beautifully.' },
};

/** A word instead of a number. A low value is "a hint of", never a lack. */
export function traitWord(value: number): string {
  if (value >= 80) return 'brimming with';
  if (value >= 60) return 'plenty of';
  if (value >= 40) return 'some';
  return 'a hint of';
}

/** 25 duo titles. Every blurb is about the pair, never about one partner. */
export const DUO_TITLES: Record<string, { title: string; blurb: string }> = {
  'twin-pluck': { title: 'Two Brave Paws', blurb: 'Whatever it is, you two are already halfway in.' },
  'twin-wonder': { title: 'The What-If Club', blurb: 'One question leads to another, and then it is somehow midnight.' },
  'twin-tenderness': { title: 'Soft Landing Society', blurb: 'Whatever falls near you lands on something warm.' },
  'twin-mischief': { title: 'Partners in Splash', blurb: 'Nothing near you two stays dry for long.' },
  'twin-stillness': { title: 'The Slack Tide Two', blurb: 'Between you, the water forgets to hurry.' },
  'pluck-over-wonder': { title: 'Leap First, Look After', blurb: 'You two find out by going. The notes get written on the way home.' },
  'wonder-over-pluck': { title: 'Look First, Leap After', blurb: 'A good long look, a short run-up, and off you both go.' },
  'pluck-over-tenderness': { title: 'Brave Face, Warm Paws', blurb: 'You two go at the big things together and hold on the whole way.' },
  'tenderness-over-pluck': { title: 'The Gentle Charge', blurb: 'Between you, even a bold plan comes with a blanket.' },
  'pluck-over-mischief': { title: 'Dare and Double Dare', blurb: 'Neither of you has ever let a dare go unanswered.' },
  'mischief-over-pluck': { title: 'The Bad Idea and Its Champion', blurb: 'Every scheme between you finds a volunteer within seconds.' },
  'pluck-over-stillness': { title: 'Storm and Harbour', blurb: 'One of you sets out. One of you is where setting out ends up.' },
  'stillness-over-pluck': { title: 'The Anchor and the Sail', blurb: 'Together you go a long way and never drift.' },
  'wonder-over-tenderness': { title: 'Stargazer and Blanket', blurb: 'You two look up for hours, and nobody gets cold.' },
  'tenderness-over-wonder': { title: 'The Kind Question', blurb: 'Between you, "how are you" is asked properly and answered slowly.' },
  'wonder-over-mischief': { title: 'The Experiment', blurb: 'You two call it research. The splash radius says otherwise.' },
  'mischief-over-wonder': { title: 'What Does This Button Do', blurb: 'Found out. Would press again.' },
  'wonder-over-stillness': { title: 'Long Looks at Small Things', blurb: 'A single limpet can keep you two busy until the tide turns.' },
  'stillness-over-wonder': { title: 'The Quiet Observatory', blurb: 'You two watch the water and let the answers drift in.' },
  'tenderness-over-mischief': { title: 'Hug, Then Tickle', blurb: 'With you two, every cuddle has a second act.' },
  'mischief-over-tenderness': { title: 'Tickle, Then Hug', blurb: 'The ambush is always followed by an apology cuddle.' },
  'tenderness-over-stillness': { title: 'The Long Exhale', blurb: 'Around you two, shoulders come down.' },
  'stillness-over-tenderness': { title: 'Still Water, Soft Heart', blurb: 'Quiet on the surface, warm all the way down. Both of you.' },
  'mischief-over-stillness': { title: 'The Splash and the Ripple', blurb: 'Something lands, something settles, and you both like it that way.' },
  'stillness-over-mischief': { title: 'Calm With a Wink', blurb: 'You two look perfectly peaceful. Nobody is fooled.' },
};

/** One pronoun template per pose, used as accessible text after the name. */
export const POSE_TEXT: Record<OtterPose, string> = {
  float: 'floating on {their} back',
  'paws-up': 'holding {their} paws up to the sun',
  groom: 'fluffing up {their} fur',
  juggle: 'juggling three pebbles',
  dive: 'mid-dive, just a tail and two flippers showing',
  surface: 'popping up and shaking off the water',
  wave: 'waving a paw',
  cheer: 'cheering with both paws in the air',
  hug: 'giving a big squeeze',
  sit: 'sitting up on the shore',
  write: 'writing with a reed pen',
  weave: 'weaving with a shuttle in {their} paws',
  breathe: 'floating still and breathing slowly',
  slide: 'sliding down a mud bank',
  peek: 'peeking over the water',
  carry: 'carrying a parcel on {their} belly',
  'sleep-kelp': 'asleep, wrapped in kelp so {they} {do} not drift',
  'nap-blanket': 'napping under a blanket',
  'hold-left': 'asleep, reaching out a paw',
  'hold-right': 'asleep, reaching out a paw',
};

export const FACE_TEXT: Record<OtterFace, string> = {
  content: 'looking content',
  happy: 'smiling',
  delighted: 'delighted',
  proud: 'rather proud',
  curious: 'curious',
  tender: 'soft-eyed',
  calm: 'calm',
  sleepy: 'sleepy',
  cheeky: 'up to something',
  thoughtful: 'thinking it over',
};

export const SKY_TEXT: Record<SkyIcon, { label: string; line: string }> = {
  sparkling: { label: 'Sparkling', line: 'Sun on the water today.' },
  still: { label: 'Still', line: 'Flat calm on the water today.' },
  choppy: { label: 'Choppy', line: 'A bit of chop on the water today.' },
  foggy: { label: 'Foggy', line: 'Fog on the water today.' },
};

/** Pair scene descriptions; {a} is the left otter, {b} the right one. */
export const PAIR_TEXT: Record<PairScene, { both: string; aAway: string; bAway: string }> = {
  float: {
    both: '{a.name} and {b.name} floating side by side',
    aAway: "{b.name} floating beside {a.name}'s ring. {a.name} is out on the water.",
    bAway: "{a.name} floating beside {b.name}'s ring. {b.name} is out on the water.",
  },
  'raft-up': {
    both: '{a.name} and {b.name} asleep, holding paws',
    aAway: "{b.name} asleep, a paw resting on {a.name}'s ring. {a.name} is out on the water.",
    bAway: "{a.name} asleep, a paw resting on {b.name}'s ring. {b.name} is out on the water.",
  },
  'kelp-solo': {
    both: '{a.name} asleep in a kelp wrap, tied to a line {b.name} left',
    aAway: "{a.name}'s ring, tied to the kelp with a line {b.name} left. {a.name} is out on the water.",
    bAway: '{a.name} asleep in a kelp wrap, tied to a line {b.name} left',
  },
  'side-by-side': {
    both: '{a.name} and {b.name} sitting together on a driftwood log',
    aAway: "{b.name} sitting on a driftwood log beside {a.name}'s ring. {a.name} is out on the water.",
    bAway: "{a.name} sitting on a driftwood log beside {b.name}'s ring. {b.name} is out on the water.",
  },
  cheer: {
    both: '{a.name} and {b.name} cheering, paws in the air',
    aAway: "{b.name} cheering beside {a.name}'s ring. {a.name} is out on the water.",
    bAway: "{a.name} cheering beside {b.name}'s ring. {b.name} is out on the water.",
  },
  hug: {
    both: '{a.name} and {b.name} in a big hug',
    aAway: "{b.name} hugging {a.name}'s ring. {a.name} is out on the water.",
    bAway: "{a.name} hugging {b.name}'s ring. {b.name} is out on the water.",
  },
  loom: {
    both: '{a.name} and {b.name} weaving together at the loom',
    aAway: "{b.name} weaving beside {a.name}'s ring. {a.name} is out on the water.",
    bAway: "{a.name} weaving beside {b.name}'s ring. {b.name} is out on the water.",
  },
};
export const PAIR_BOTH_AWAY = "Two float rings bobbing side by side. {a.name} and {b.name} are both out on the water.";
export const PAIR_SOLO_KELP = '{a.name} asleep in a kelp wrap, tied to the kelp so {a.they} {a.do} not drift';
export const RING_READY = 'A float ring, ready for your partner';

/** Default call labels and the live-region verbs. */
export const CALL_TEXT: Record<OtterCall, { label: string; verb: string }> = {
  chirp: { label: 'hello', verb: 'chirps hello' },
  chuckle: { label: 'ha', verb: 'chuckles' },
  coo: { label: 'thinking of you', verb: 'coos' },
  whistle: { label: 'over here', verb: 'whistles' },
  twitter: { label: 'ooh', verb: 'twitters' },
  buzz: { label: 'pfft', verb: 'blows a raspberry' },
  hum: { label: 'all good', verb: 'hums' },
  squeak: { label: 'eep', verb: 'squeaks' },
  purr: { label: 'cosy', verb: 'purrs' },
  hah: { label: 'boo', verb: 'says boo' },
};

export const CREATOR_TEXT = {
  nameLabel: 'Name',
  nameHint: 'Up to 16 characters. You can change it later.',
  suggest: 'Suggest one',
  pronounsLabel: 'Pronouns',
  custom: 'Custom',
  customSubject: 'Subject (they)',
  customObject: 'Object (them)',
  customPossessive: 'Possessive (their)',
  verbSwitch: 'Takes "float" rather than "floats"',
  example: '{name} tucked {their} stone away. {They} {float|floats} off.',
  coat: 'Coat',
  features: 'Features',
  muzzle: 'Muzzle',
  eyes: 'Eyes',
  whiskers: 'Whiskers',
  cheeks: 'Cheeks',
  keepBaby: 'Keep the baby coat',
  keepBabyHint: 'Stay fluffy forever. Everything else keeps growing.',
  leaning: 'Leaning',
  leaningHint: 'Optional. A small head start in one direction; none is better than another.',
  noLeaning: 'Wait and see',
  noLeaningHint: 'No head start. The tide will sort it out.',
  surprise: 'Surprise me',
  bibLine: 'This bib is yours alone. Nobody else has this one.',
  twinning: 'Twinning with {name}',
  emptyName: 'Every otter answers to something. Even "Pip" will do.',
  longName: 'A little long for a name tag. Sixteen characters at most.',
  missing: 'The combs and brushes need a connection the first time.',
  tryAgain: 'Try again',
  badPronouns: 'Each pronoun needs 1 to 12 letters (apostrophes and hyphens are fine).',
} as const;
