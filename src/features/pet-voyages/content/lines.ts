// Voyage lines, picked by seed so both phones read the same one. Slots: every pronounFill token of the otter in
// question ({name} {they} {their} {are} {s} …) plus {place} / {Place}, {partner} and {clock}.
import type { Leg } from '../logic/phase';

export const SEND_OFF_LINES: readonly string[] = [
  'Off goes {name}, chin up, satchel on backwards.',
  '{name} checked the satchel twice and the sky once.',
  'A small splash, then ripples. Back around {clock}.',
  '{name} waved with the wrong paw. Too excited to fix it.',
  'The boat is mostly kelp and optimism. It floats.',
  "{name} left a wet pawprint on the Float so you'd know which way.",
  'One push, one spin, and then the right direction.',
  '{name} saluted the anchor line. The anchor line took it well.',
  '{Place} has been warned.',
  '{name} asked the tide for a lift and the tide said yes.',
  'Paddle in, whiskers forward. {name} {are} on the way.',
  'Nobody has ever left the Float with such good posture.',
];

export const AWAY_LINES: Readonly<Record<Leg, readonly string[]>> = {
  outbound: [
    'Still close enough to hear the Float creak.',
    "Past the first kelp bed, paddling like it's a race.",
    '{name} has stopped to look at a rock. This may take a while.',
    'The boat goes slightly left. {name} says left was the plan.',
    'Humming something with four notes, one of them correct.',
    'A gull asked where to. {name} pointed with a whole arm.',
    '{Place} is a smudge on the horizon, and then a slightly bigger smudge.',
    'The satchel has been opened and closed eleven times, for security.',
  ],
  exploring: [
    'Somewhere at {place}, having opinions about things.',
    'Almost certainly poking something with a stick.',
    '{name} found a good spot and is being thorough about it.',
    'There was a noise. {name} has gone to be introduced to it.',
    'Currently under the water. Now not. Now under again.',
    'Deep in conversation with a crab. The crab is doing most of it.',
    'Two excellent stones so far, and only two paws.',
    '{name} is lying very still to see what walks past.',
  ],
  homebound: [
    'Turned for home. The satchel is heavier than it left.',
    'You can nearly see the flag from here.',
    '{name} is rehearsing the story. It gets better each time.',
    'Following the smell of home kelp, whiskers first.',
    'The current is doing the work. {name} is taking the credit.',
    'Something in the satchel is dripping. {name} {are} calling it atmosphere.',
    'Waving at the headland, in case the headland waves back.',
    'Round the last point, with the good news held in both paws.',
  ],
};

export const RIDER_LINES: readonly string[] = [
  '{name} is asleep in the bow, one paw trailing in the water.',
  'Snoring softly. Excellent crew.',
  '{name} opened one eye, approved of the view, and closed it.',
  'Navigating by dream. So far, very accurate.',
  'The satchel is being used as a pillow. Nobody minds.',
  '{name} turned over, and the whole boat turned with {them}.',
];

/** The first one is also the wording of the return notice. */
export const HOMECOMING_LINES: readonly string[] = [
  'Back from {place} with something for you.',
  'Wet whiskers, full satchel.',
  '{name} is home and would like to tell you everything at once.',
  'The boat bumped the Float. Somebody is very pleased with {themself}.',
  'Home. First the story, then a snack. {name} was firm on the order.',
  '{name} smells of salt and success.',
  'One boat, one otter shape, one suspiciously lumpy satchel.',
  'The rope is tied in a knot of {name}\'s own invention. It may be permanent.',
  '{name} came in sideways, which counts.',
  'A long shake, a small rainbow, and {name} is back on the Float.',
  '{Place} sends its regards, and some sand.',
  '{name} {have} a face that says: ask me. Ask me now.',
];

export const MATCH_LINES: readonly string[] = [
  'Same answer. The otters bump noses, smug as anything.',
  "Two otters, one thought. They're pretending it was planned.",
  'Snap. {name} claims {they} said it first.',
  'You both went the same way. The otters are doing the victory float.',
  'Matching answers. {name} is checking whether the clams were tapped in code.',
  'One mind, eight paws.',
  'The same words, from two shells. The otters checked both, twice.',
  'Agreed on the first go. A small and dignified high five.',
  'That is the same answer. Somebody ring the shell.',
  'Two paddles, one direction. {name} is unbearable about it.',
  'You two, honestly. The otters are delighted.',
  'Identical. The tide pool itself could not have reflected it better.',
];

export const CONTRAST_LINES: readonly string[] = [
  'Two takes. The otters swap, to see how the other one feels.',
  'One went left, one went right. More cove covered that way.',
  'Different answers. Both otters think this is the best possible result.',
  'Two shells, two pearls of wisdom. Each otter wants to try the other one on.',
  'Not the same at all. There is a lot of nodding going on.',
  '{name} had not thought of that, and is now thinking of nothing else.',
  'One of each. The satchel likes a balanced load.',
  'Two answers, both correct. The otters have agreed to be impressed.',
  'Well now. That will keep them talking until the tide turns.',
  'Same rock, two sides. The otters are looking at both.',
  'You disagree beautifully. {name} took notes.',
  'Between you, that is the whole view.',
];

/** Said by the otter that filled in for its human: {name} is the otter, {partner} the human. */
export const STAND_IN_INTROS: readonly string[] = [
  "{name} had a go at {partner}'s line:",
  '{name} answered with great confidence:',
  'While the tide turned, {name} filled this in:',
  "{name} borrowed {partner}'s pencil and wrote:",
  "{name} knows {partner} rather well, and guessed:",
  "In {partner}'s place, {name} would have said:",
  'A small damp note from {name}:',
  '{name} thought about it for one whole wave, then wrote:',
];

/** Lines for one case each, never drawn by chance. */
export const FALLBACK_LINES = {
  sidesNone: 'Nothing extra this time. The satchel closes better anyway.',
  sidesAhead: 'Up to three small things turn up when either of you logs some care.',
  sidesOne: 'One small extra, picked up along the way.',
  sidesMany: '{n} small extras, picked up along the way.',
  sidesFull: 'Three small extras. The satchel is making a face.',
  sideShells: 'Loose Shells, from a rock pool with good taste.',
  blankPrompt: 'The best part',
  blankStem: 'The best part was ____.',
} as const;

export const ALL_LINES: readonly (readonly string[])[] = [
  SEND_OFF_LINES, ...Object.values(AWAY_LINES), RIDER_LINES, HOMECOMING_LINES, MATCH_LINES, CONTRAST_LINES,
  STAND_IN_INTROS, Object.values(FALLBACK_LINES),
];
