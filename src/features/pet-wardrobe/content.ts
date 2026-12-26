// Every sentence the Looking Pool says about an otter, plus the word lists. Lines with braces are pronoun templates
// for the otter kit's pronounFill. Low trait values are described by what the otter does, never by what is missing.
import type { OtterStage, TraitId, WearSlot } from '@/kits/pet-otter-kit';

/** Four bands per trait: 0-39, 40-59, 60-79, 80-100 (spec 4.9). */
export const TRAIT_LINES: Record<TraitId, [string, string, string, string]> = {
  pluck: [
    '{Name} lets the first wave go by and catches the second. Good waves, second waves.',
    '{Name} tests the water with one paw, then uses the other three.',
    '{Name} tends to be halfway across before anyone mentions the current.',
    '{Name} is in the water before the question is finished.',
  ],
  wonder: [
    '{Name} takes things as they come. A shell is a shell, and a fine one.',
    '{Name} turns over every third stone, and picks the third stone carefully.',
    '{Name} stops for tracks, bubbles and any noise with a corner to it.',
    '{Name} has questions about the questions. Then {they} {ask|asks} them.',
  ],
  tenderness: [
    '{Name} shows care sideways: a good pebble, left where you will find it.',
    '{Name} saves you the dry end of the log and says nothing about it.',
    '{Name} remembers which paw you hold with, and floats on that side.',
    '{Name} notices cold paws from across the cove.',
  ],
  mischief: [
    '{Name} plays it straight. You always know where the splash is coming from.',
    '{Name} keeps one small joke in the pouch, for emergencies.',
    '{Name} has moved your favourite pebble slightly to the left. Again.',
    '{Name} has a plan. It is a wet plan.',
  ],
  stillness: [
    '{Name} is happiest mid-something. Floating is for between things.',
    '{Name} sits down for a minute and, now and then, gets the whole minute.',
    '{Name} can listen to rain from start to finish.',
    '{Name} can float through a whole afternoon and call it well spent. It was.',
  ],
};

export const TRAIT_FOOTER = 'No trait is better than another. They drift with what you do.';

/** Look names are FIRST + ' ' + SECOND. Lengths are kept so that every pair fits 24 characters. */
export const FIRST: readonly string[] = [
  'Fog', 'Low-Tide', 'Market-Day', 'Drizzle', 'Brunch', 'Storm-Proof', 'Borrowed', 'Moonlit',
  'Slack-Water', 'Going-Out', 'Barnacle', 'Half-Asleep', 'Sunday', 'Mostly-Dry', 'Wrack-Line', 'Best-Behaved',
];
export const SECOND: readonly string[] = [
  'Formal', 'Casual', 'Classic', 'Getup', 'Finery', 'Usual', 'Ensemble', 'Uniform',
  'Number', 'Mood', 'Layers', 'Special', 'Edition', 'Attire', 'Swagger', 'Statement',
];

export const SAVE_LINES: readonly string[] = [
  'Looking sharp.',
  'Very you.',
  'The pool approves.',
  'That works. That really works.',
  'Fresh off the tideline.',
  'Ten out of ten whiskers.',
  'Even the gulls looked twice.',
  'Noted, admired, reflected.',
  'A strong showing from the fur department.',
  'The ripples are talking.',
  'Somewhere a heron is taking notes.',
  'Suits you, wet or dry.',
];

export const SLOT_LABEL: Record<WearSlot, string> = {
  head: 'Head', face: 'Face', neck: 'Neck', body: 'Body', paws: 'Paws', back: 'Back', tail: 'Tail', held: 'Held',
};

export const EMPTY_SLOT: Record<WearSlot, string> = {
  head: 'The top of your head, exactly as it comes.',
  face: 'Nothing on your face but your face.',
  neck: 'A bare neck. Bold choice in this wind.',
  body: 'Two coats of fur already. That is plenty of coat.',
  paws: 'Bare paws. Better for shellfish anyway.',
  back: 'Nothing on your back. Travelling light.',
  tail: 'For now the tail is just a tail. A good one.',
  held: 'Empty paws, ready for anything.',
};

export interface CeremonyText {
  before: string;
  turn: string;
  newTitle: string;
  newBody: string;
  close: string;
  /** shown to the partner of the otter that grew; {partner} is the otter's own human */
  closePartner: string;
}

export const CEREMONY: Record<OtterStage, CeremonyText> = {
  fluff: {
    before: 'The pool was very still that morning.',
    turn: '{Name} arrived. Mostly fluff, entirely here.',
    newTitle: 'One small otter, extra fluffy',
    newBody: 'Too fluffy to sink, too round to steer. It is a good way to begin.',
    close: 'Day one. The Cove kept the date.',
    closePartner: "The day {partner}'s otter turned up. The Cove kept the date for you both.",
  },
  paddler: {
    before: 'The baby coat has been getting ideas.',
    turn: '{Name} put {their} face in the water. On purpose.',
    newTitle: 'Sleeker, and slightly damp',
    newBody: 'Shorter fluff, longer swims. The baby coat can stay, if you like it.',
    close: 'Paddler. The shallows have been informed.',
    closePartner: "That is {partner}'s otter, face first in the shallows. You were here for it.",
  },
  pocketer: {
    before: 'There has been a lot of patting under one arm lately.',
    turn: '{Name} found the pocket. It was there the whole time.',
    newTitle: 'A pocket, and room for one good rock',
    newBody: 'Every otter has a fold of skin for keepsakes. This one is now open for business.',
    close: 'Pocketer. Check your belongings.',
    closePartner: "{Partner}'s otter has a pocket now. Something of yours may already be in it.",
  },
  forager: {
    before: 'Breakfast has been arriving from further and further out.',
    turn: '{Name} went straight to the good clams. No map. No asking.',
    newTitle: 'Knows where the good clams are',
    newBody: 'Long whiskers, quick paws, and a private opinion on every rock in the bay.',
    close: 'Forager. The clams have asked for a meeting.',
    closePartner: "{Partner}'s otter knows the good spots now. Stay close at lunchtime.",
  },
  raftmate: {
    before: 'Somebody has been practising knots on the kelp.',
    turn: '{Name} tied one that held. Then held a paw, to be sure.',
    newTitle: 'Holds on, and holds steady',
    newBody: 'Full grown and good in a swell. Rafts are built around otters like this one.',
    close: 'Raft-mate. Nobody drifts far tonight.',
    closePartner: "{Partner}'s otter ties a good knot. One end of it was always yours.",
  },
  keystone: {
    before: 'The kelp has been standing a little taller around here.',
    turn: "That is {name}'s doing. A little silver at the muzzle, and the whole Float steadier for it.",
    newTitle: 'The otter the kelp leans on',
    newBody: 'Where one otter looks after things, a whole forest gets to grow. This is that otter.',
    close: 'Keystone. As grown as an otter gets, and still up for a splash.',
    closePartner: "{Partner}'s otter, silver muzzle and all. You saw the whole of it from here.",
  },
};

export const WORDS = {
  stageBlurbKeystone: 'Keystone. As grown as an otter gets.',
  tideDayInfo: 'A tide day is any day you did one kind thing for yourself. They only ever add up.',
  bib: 'This bib is yours alone. Nobody else has this one.',
  noDate: 'somewhere along the way',
  keepstoneEmpty: 'Every otter keeps one good rock.',
  keepstonePicker: 'Pick a rock. Any rock. Well, one of these.',
  keepstoneAway: 'Put it away for now',
  keepstoneToast: '{Name} tucked the {stone} under {their} arm.',
  writeFailed: "That didn't stick. Try once more?",
  surprise: 'How about this?',
  creatorMissingTitle: 'The brushes are still on their way',
  creatorMissing: 'This tab needs a connection the first time. The rest of the pool works as usual.',
  creatorMissingOnline: 'They got lost between the shore and your phone. Give it one more try.',
} as const;
