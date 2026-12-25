// Lines for the level-up ceremony (spec section 6). One sentence each; strings.ts folds them into STRINGS.

/** Levels with a line of their own. */
export const FIXED_LINES: Readonly<Record<number, string>> = {
  2: 'Your first ring closed. This is Bond. It grows from everything either of you does here.',
  5: 'Five rings, and the paws have found each other.',
  10: 'Ten rings. The Raft barely rocks any more.',
  20: 'Twenty. Somebody has started leaving the lamps on for you.',
  25: 'Twenty-five rings deep, and the water is still warm.',
  50: 'Fifty. Somewhere a lighthouse keeper is taking notes.',
  100: 'One hundred rings. The sea would like to know your secret.',
};

/** Picked with pick(pool, 'bond:' + level), so both phones read the same line. */
export const LINE_POOL: readonly string[] = [
  'Another ring around the two of you.',
  'Knot by knot.',
  'The kelp holds.',
  'A gull looked impressed, briefly.',
  'More of the map is yours now.',
  'Steady as a driftwood log.',
  'The tide went out and came back with this.',
  'A ring wider, and the water stays calm.',
  'Small paws, long rope.',
  'The crabs held a short parade. It went sideways.',
  'That one was made of ordinary days.',
  'One more plank, one more ring.',
  'The moon pulled. You two floated.',
  'Somewhere below, a whale hummed in approval.',
  'The harbour bell rang once, just for this.',
  'Every little thing went into this one.',
  'The driftwood is starting to look like home.',
  'A seal clapped. Seals always clap, but still.',
  'New ring, same two otters.',
  'The current runs a little warmer here.',
  'Tied with a good knot and some seaweed.',
  'The lanterns leaned in for a look.',
  'You two make a very sturdy raft.',
  'The barnacles have voted. They are staying.',
  'A slow ring is still a ring.',
  'Salt on the whiskers, sun on the planks.',
  'The starfish gave it five out of five.',
  'Quiet water, wide ring.',
  'The pebbles on the sill have been counted twice.',
  'Another good one for the ship\'s log.',
];

/** Said once when a level starts a new band. {band} is the band's name. */
export const BAND_LINES: Readonly<Record<number, string>> = {
  5: 'You are now {band}.',
  10: 'You are now {band}. It would take a very clever crab to undo it.',
  15: 'You are now {band}. The moon has been told to expect you both.',
  20: 'You are now {band}. Mind the wax.',
  25: 'You are now {band}. The big fish nod when you pass.',
  30: 'You are now {band}. The weather has been informed.',
  40: 'You are now {band}. The harbour has reserved you a bench.',
  50: 'You are now {band}. The tide checks with you first.',
  75: 'You are now {band}. The keys are on the hook by the door.',
  100: 'You are now {band}. Worn smooth by the same water.',
};
