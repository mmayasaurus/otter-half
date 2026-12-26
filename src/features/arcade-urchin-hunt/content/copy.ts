// Every written line of Urchin Hunt. Lines are picked by the cosmetic random stream and never touch the rules.
// Voice: warm, short, never blaming. Slots in braces are filled by fillLine().

/** 24 × 24 = 576 pool names: adjective from seed % 24, noun from (seed >>> 8) % 24. */
export const POOL_ADJECTIVES = [
  'Mossy', 'Quiet', 'Amber', 'Drowsy', 'Pebble', 'Moonlit', 'Salty', 'Hidden',
  'Foggy', 'Lantern', 'Copper', 'Windy', 'Velvet', 'Speckled', 'Sunlit', 'Crooked',
  'Silver', 'Tumbled', 'Gentle', 'Rainy', 'Coral', 'Driftwood', 'Starry', 'Misty',
] as const;

export const POOL_NOUNS = [
  'Hollow', 'Basin', 'Shallows', 'Ledge', 'Nook', 'Shelf', 'Cradle', 'Bend',
  'Pocket', 'Gully', 'Saucer', 'Corner', 'Channel', 'Dimple', 'Terrace', 'Inlet',
  'Bowl', 'Crossing', 'Landing', 'Mirror', 'Pantry', 'Stairs', 'Garden', 'Notch',
] as const;

/** The otter's speech bubble after dipping on an urchin (40 characters at most). */
export const OUCH_LINES = [
  'Ouch! Sorry, little one.',
  'Prickly. Noted.',
  'Oof. That one was napping.',
  'Paw, meet spikes.',
  'Shh, back to sleep.',
  'Well, now we know.',
  'Pointy end first, of course.',
  'Pardon me, coming through.',
  'That is one way to say hello.',
  'Ow. Lovely spikes, though.',
  'Wrong door. So sorry.',
  'A kiss for the paw, please.',
  'It blinked at me!',
  'Found one the ticklish way.',
] as const;

/** A finished pool. {name} is the pool's name. */
export const CLEAR_LINES = [
  'Every urchin still snoring. Lovely work.',
  '{name} is clear, and nobody woke up.',
  'Clean paws, clear pool.',
  'Not a spike out of place.',
  'You can see right to the bottom of {name}.',
  'All tucked in. The pool is yours to float in.',
  'Reasoned out, cell by cell.',
  '{name} sparkles. So do you.',
  'The urchins never knew you were here.',
  'That was some very tidy thinking.',
] as const;

/** Said instead when the same clear pool cost an ouch or two. */
export const CLEAR_WITH_OUCH_LINES = [
  '{name} is clear. The grumpy one has forgiven you.',
  'Clear, with one or two new acquaintances.',
  'A prickle here and there, and still all clear.',
] as const;

export const WASH_LINES = [
  'Three ouches and the tide rolls in. Fresh pool?',
  'The urchins are grumbling. Let them nap.',
  'The tide is in. The next pool will keep.',
  'Water over everything. It will be sand again soon.',
  'That is the tide asking for a snack break.',
  'Paws up. The sea has this one now.',
  'A good try and three awake urchins. Another go?',
  'The pool wanted to be sea again. Fair enough.',
] as const;

/** Choppy comfort: the first ouch already calls the tide. */
export const WASH_CHOPPY_LINES = [
  'One ouch, and the choppy tide is in. Again?',
  'Choppy water waits for no paw. Fresh pool?',
] as const;

/** Partners who each woke urchins while playing apart. */
export const WASH_APART_LINE = 'You both woke urchins while apart, and the tide came in.';

/** The Hunt: I found one (30 characters at most). */
export const HUNT_FOUND_LINES = [
  'Found one! Dip again.',
  'Into the bucket.',
  'Still asleep. Impressive.',
  'Another nap, relocated.',
  'You have a nose for this.',
  'Gently does it. Dip again.',
  'Snoozing in your bucket now.',
  'Right where you thought.',
  'Soft paws, sharp eyes.',
  'That one was dreaming. Next?',
] as const;

/** The Hunt: a safe dip ends the turn (40 characters at most). {n} is the number, {partner} the other hunter. */
export const HUNT_SAFE_LINES = [
  'A {n}. Over to {partner}.',
  'Just sand and a {n}.',
  'A {n}, and a clue for you both.',
  'Nobody home, but a {n} on the door.',
  'Sand, a shell and a {n}.',
  '{partner} is up. You left a {n}.',
  'A {n}. Remember that one.',
  'No urchin, just a {n}.',
] as const;

/** The same moment when the dip opened a clear patch. */
export const HUNT_SAFE_ZERO_LINES = [
  'A whole patch of sand. Over to {partner}.',
  'Wide open sand. {partner} is up.',
] as const;

/** The end of a hunt. {a} is the winner's count, {b} the other's. */
export const HUNT_RESULT_LINES = [
  '{winner} fills the bucket, {a} to {b}. Same Shells for you both.',
  '{a} to {b}, and {other} read those numbers beautifully too.',
  'The bucket goes to {winner}, {a} to {b}. Every urchin slept through it.',
  '{a} to {b}. Two sharp noses, one full bucket.',
] as const;

/** Said as well when the buckets were nearly level. */
export const HUNT_CLOSE_LINES = [
  '{a} to {b}. A close tide, well hunted.',
  '{winner} reaches fifteen first, {a} to {b}. {other} was hot on the trail.',
] as const;

/** Coming back to a shared pool. */
export const AWAY_LINES = {
  opened: ['{partner} opened {n} cells while you were away.', '{n} fresh cells from {partner} since you left.'],
  openedOne: ['{partner} opened a cell while you were away.'],
  kelp: ['{partner} planted {n} kelp for you to check.'],
  both: ['{partner} opened {n} cells and planted {k} kelp.'],
} as const;

export const SIZE_BLURBS = {
  s: 'A quick paddle.',
  m: 'Room to think.',
  l: 'Bring a snack.',
} as const;

export const TEXT = {
  firstDip: 'Dip anywhere. Your first dip is always safe.',
  firstDipShared: 'Dip anywhere to fill this pool. Your first dip is always safe.',
  hintNumbers: 'This cell is safe. The ringed numbers prove it.',
  hintCount: 'Count the urchins left: this one must be safe.',
  notYet: 'That number still needs its kelp.',
  noPools: 'No pools yet. Fill one and dip a toe in.',
  poolGone: 'That pool has drained away.',
  olderPool: 'Filled under older tide rules',
  olderHunt: 'This hunt was started under older tide rules',
  olderChallenge: 'This challenge was set under older tide rules, so it has drifted. No knots for anyone.',
  noHunts: 'No hunts yet. Twenty-nine urchins are napping somewhere.',
  secondSplash: 'A second splash, just for you.',
  onARoll: 'On a roll!',
  moved: 'The pool moved on. Have another look.',
  noConnection: 'No connection. Your turn will keep.',
  offlineBanner: "You're offline. Your turn will keep.",
  offlinePool: 'Offline. Your dips will float over later.',
  huntTagline: 'Take turns. Find an urchin, dip again. First to 15.',
} as const;
