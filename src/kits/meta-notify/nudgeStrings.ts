// Lines that can appear on a toast or a lock screen (spec section 6). Every line passes the copy lint in nudge
// mode. Pure data with no imports: the Worker reads this file too.

/** What a sealed bottle says. One is picked by notice id, so one bottle always reads the same. */
export const SEALED_LINES: readonly string[] = [
  'A bottle washed up',
  'Something bobbed in for you',
  'A cork just popped up beside the Raft',
  "There's a bottle with your name on it",
  'Something small floated in',
  'A little something drifted your way',
  'The tide set down a bottle for you',
  'A bottle is bobbing by the Raft',
];

export const NUDGE_STRINGS = {
  // The title used when a feature's own line does not pass the lint in a production build.
  'fallback.partner': 'Something from {partner}',
  'fallback.partner.solo': 'Something from the Raft',
  'fallback.turn': "Something's ready on the Raft",
  'fallback.app': 'A bit of news from the Cove',
  'toast.many': '{n} {n|bottle|bottles} washed up',
  'toast.quiet': 'While the tide was quiet, {n} {n|bottle|bottles} washed up',
  'toast.daily': "Today's bottle washed up",
  'toast.adrift': 'Set adrift',
  'toast.adrift.many': '{n} set adrift',
  'toast.tucked': 'Tucked away',
  'toast.tucked.many': '{n} tucked away',
  'toast.aside.many': '{n} bottles put aside',
  'wake.react': '{me} left a reaction on the Wake',
  'wake.react.many': '{me} left {n} reactions on the Wake',
} as const;
