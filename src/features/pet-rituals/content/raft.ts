// Raft Up: captions for the ceremony, the scenes in words, and the words of the rest of the module.
export type CaptionKey = 'open' | 'openVoyage' | 'openEarly' | 'theirs' | 'mine' | 'rafted' | 'arrival';

/** `{my}` and `{their}` are otter names. Nothing here mentions time, or a partner who has not held. */
export const RAFT_CAPTIONS: Record<CaptionKey, readonly [string, string, string]> = {
  open: ["Turning in? Hold {my}'s paw.", "Day's done. {my} has a paw free.", 'The water is flat and {my} is yawning.'],
  openVoyage: ['Turning in? Hold the anchor line.', '{my} is out on the water. The anchor line reaches.', 'Give the line a squeeze. {my} will feel it out there.'],
  openEarly: ['Turning in early? The paw is here.', 'An early one. {my} approves.', 'Bed before the lanterns. Bold, and correct.'],
  theirs: ['{their} left a paw out.', '{their} is wrapped in kelp, one paw out for you.', 'One warm paw here, belonging to {their}.'],
  mine: ['Wrapped in kelp. Anchored for the night.', 'Kelp wrapped. {my} is not going anywhere.', 'Snug as a clam. {my} has the good strand.'],
  rafted: ['Rafted up. One Pearl for the two of you.', 'Paws held. Drift safely, both of you.', 'Two otters, one raft, zero drifting.'],
  arrival: ['{their} found your paw.', 'Budge up. {their} is here.', 'A paw in your paw. That is {their}.'],
};

export const RAFT_COPY = {
  title: 'Raft Up',
  pitch: 'Hold paws so nobody drifts.',
  goodnight: 'Goodnight',
  tapInstead: 'Use a tap instead',
  holdInstead: 'Use a hold instead',
} as const;

/** Accessible descriptions of the two scenes this module composes itself. */
export const RAFT_SCENES = {
  open: '{my} and {their} float side by side under unlit lanterns.',
  openAlone: '{my} floats under a string of unlit lanterns.',
  theirs: '{their} sleeps wrapped in kelp with one paw out. {my} floats beside them.',
} as const;

export const HOME_COPY = {
  title: 'Tandem',
  subtitle: 'Rituals for two, live or in echo',
  settings: 'Tandem settings',
  setDown: 'Set down last night',
  tick: (line: string): string => `Tick ${line}`,
  letGo: 'Let it go',
  alreadyDone: 'That one is already done for today.',
  litBanner: 'Your lantern is lit.',
  backToIt: 'Back to it',
  echoHere: (otter: string): string => `An echo from ${otter} is here.`,
  lit: 'Lit.',
  out: 'Lanterns out. Sleep well.',
  ready: 'Ready when your evening is.',
  raftedUp: 'Rafted up.',
  wrapped: 'Wrapped in kelp for the night.',
  pawOut: (otter: string): string => `${otter} left a paw out.`,
  lastNight: 'You two rafted up last night.',
  pending: 'Saved on this phone, will sync',
  done: 'Done',
} as const;

export const SETTINGS_COPY = {
  title: 'Tandem settings',
  lantern: 'My three things and lantern time',
  thumb: 'Thumb for echoes',
  tap: 'Raft Up with a tap',
  tapHint: 'A tap and a confirm, no holding.',
  evening: 'My evening starts at',
  eveningHint: 'When Raft Up is offered.',
  cues: 'Breath cues',
  privacy: (partner: string | null): string => (partner ? `Lantern Hour stays on this phone. ${partner} sees nothing about your evenings.` : 'Lantern Hour stays on this phone.'),
} as const;

export const fill = (text: string, names: { my?: string; their?: string; n?: number }): string =>
  text.replace(/\{(my|their|n)\}/g, (whole, key: 'my' | 'their' | 'n') => (names[key] === undefined ? whole : String(names[key])));
