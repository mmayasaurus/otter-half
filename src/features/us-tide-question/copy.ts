// Tide Question — every line of copy that rotates, plus the fixed labels. All freshly written.
// {name} is the partner's display name. House rules (checked by copy.test.ts): never a debt, never a count of
// what a partner has not done, "clamshell" for the sealed pair (the other word is the currency), and plain
// captions only on Swim screens.

export const WAITING_LINES: readonly string[] = [
  'Saved for when {name} surfaces.',
  'Tucked in. The tide will do the rest.',
  'Sealed with a paw print.',
  'Yours is snug. No rush on the other half.',
  'Safe in its clamshell, keeping warm.',
  'All tucked up. It keeps beautifully.',
  'Yours is in. The sea is in no hurry, and neither are you two.',
  'Resting on the sand until {name} drifts by.',
  'Tucked away like a good pebble.',
  'Snug as an otter in kelp.',
  'In and sealed. It will be just as good tomorrow.',
  'Put away for {name}, whenever that turns out to be.',
];

export const LEFT_FOR_YOU_LINES: readonly string[] = [
  '{name} left something in here for you.',
  "There's a clamshell with your name on it.",
  '{name} got here first. Yours opens them both.',
  'A little something from {name}, sealed until you add yours.',
  '{name} tucked one in earlier. Add yours and they open together.',
  "Fresh from {name}'s side of the Raft.",
  '{name} dropped this off for you.',
  'One clamshell is full. The other one is all yours.',
];

export const REVEAL_CAPTIONS: readonly string[] = [
  'Two clamshells, one tide.',
  'There you both are.',
  'Opened together.',
  'Side by side, as ordered.',
  'Fresh from the tide, both of you.',
  'Two answers, washed up together.',
  'And there it is, in stereo.',
  'Both in, both open.',
  'The tide delivers.',
  'Look at you two.',
];

/** Swim screens: plain captions, no jokes. */
export const PLAIN_REVEAL = 'Both answers are open.';
export const PLAIN_WAITING = 'Yours is sealed and safe.';
export const PLAIN_LEFT = '{name} has answered this one.';
export const BOTH_IN_PERSON = 'You both saved this one for in person.';

export const TEASER_PLACEHOLDERS: readonly string[] = [
  'pancakes', 'obviously', 'hmm', 'trains', 'yes!', 'surprise', 'cheese', 'someday', 'ha!', 'blanket', 'again?',
  'tuesdays',
];

export const MILESTONE_LINES: Record<number, string> = {
  10: 'Ten questions deep.',
  25: 'Twenty-five. You two are getting good at this.',
  50: 'Fifty questions, and still more to find out.',
  100: 'One hundred questions answered together. The clams are impressed.',
  200: 'Two hundred. That is a lot of clamshells.',
  365: "A year's worth of answers, whatever the calendar says.",
  500: 'Five hundred answers side by side. The otters want a word of congratulations.',
  750: 'Seven hundred and fifty. The tide has stopped being surprised.',
  1000: 'A thousand questions answered together. The whole cove knows your names.',
};

export const PILLS = {
  new: 'New for you',
  mine: 'Yours is tucked in',
  sent: 'Sent ahead',
  theirs: '{name} left one',
} as const;

export const TOASTS = {
  drifted: "Set adrift. It's in the driftwood pile if you want it back.",
  broughtBack: 'Back on the shore.',
  swapOffline: 'Swapping needs a connection. This one will keep.',
  swappedUnderYou: 'The tide swapped in a different question.',
  swapNone: "Nothing else fits right now. This one's a keeper.",
  sendOffline: 'That needs a connection. Your answer is still safely tucked in.',
  takeBackOffline: 'Taking it back needs a connection. Your answer is still safely tucked in.',
  takenBack: 'Back in your hands. Your words are saved as a draft.',
  alreadyOpen: 'This one has already opened, so it stays as it is.',
  waved: 'Waved.',
  waveCap: "You're out of waves for today.",
  waveHeld: "It'll arrive when quiet hours end.",
  waveSoon: 'You waved a moment ago. Give it a little while.',
  copied: 'Copied.',
  talked: 'Lovely. Marked as talked about.',
  inPerson: 'Saved for in person.',
  dealOffline: "This one settles when you're back online. You can still write.",
} as const;

export const SWAP_LIMIT_CAPTION = "That's today's last swap. You can still save it for in person.";
export const TEASER_ERROR = 'One word, up to 16 characters';

export const ALL_ROTATING: readonly string[] = [
  ...WAITING_LINES, ...LEFT_FOR_YOU_LINES, ...REVEAL_CAPTIONS, ...Object.values(MILESTONE_LINES), PLAIN_REVEAL,
  PLAIN_WAITING, PLAIN_LEFT, BOTH_IN_PERSON, ...Object.values(PILLS), ...Object.values(TOASTS), SWAP_LIMIT_CAPTION,
];
