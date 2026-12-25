// The generic nudges after a split (spec 6.3). Each one starts a conversation; none of them judges one.
export const FOLLOW_UPS: readonly string[] = [
  'Ask them: what tipped it?',
  'Ask them: instant, or did you wobble?',
  'Ask them: what would make you switch?',
  "Trade places: argue for the other one for thirty seconds.",
  "Ask them: who do we know who'd pick the opposite?",
  'Ask them: would you have said the same five years ago?',
  'Ask them: what did you picture first?',
  'Ask them: what is the best thing about the one you left behind?',
  'Tell them the moment you knew which one was yours.',
  'Ask them: how would day three of your pick actually go?',
  'Plan it: how would the two of you make room for both?',
  'Ask them: which part of it would you brag about?',
];

export const ALL_MATCHED = 'You matched on every one. Ask them: which was closest to a coin flip?';
export const NO_SPLITS = 'You both took your time on this one. What made it close?';
