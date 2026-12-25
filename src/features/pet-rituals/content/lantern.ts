// Lantern Hour: the bank of small things, and what the lantern says. Every string here is ours.
export interface LanternItem { id: string; label: string; hint: string; icon: string; kind: 'tick' | 'line' }

export const LANTERN_ITEMS: readonly LanternItem[] = [
  { id: 'lights-low', label: 'Lights low', hint: 'One lamp is plenty.', icon: '💡', kind: 'tick' },
  { id: 'screens-down', label: 'Screens down', hint: 'This one can stay. It is only showing you an otter.', icon: '📵', kind: 'tick' },
  { id: 'tomorrow-line', label: 'One line for tomorrow', hint: 'Park it here so it is not circling at 2 am.', icon: '📝', kind: 'line' },
  { id: 'water-by-bed', label: 'Water within reach', hint: 'Future-you gets thirsty.', icon: '🥛', kind: 'tick' },
  { id: 'window-air', label: 'A minute of fresh air', hint: 'Window, door or doorstep.', icon: '🌬️', kind: 'tick' },
  { id: 'clothes-out', label: "Tomorrow's clothes out", hint: 'One less decision before breakfast.', icon: '🧦', kind: 'tick' },
  { id: 'slow-stretch', label: 'One slow stretch', hint: 'Seated counts. Lying down counts double.', icon: '🌙', kind: 'tick' },
  { id: 'kind-word', label: 'One kind word to yourself', hint: 'Out loud or not.', icon: '🫶', kind: 'tick' },
  { id: 'warm-cup', label: 'Something warm to sip', hint: 'Mostly for holding, really.', icon: '🍵', kind: 'tick' },
  { id: 'paper-page', label: 'A page on paper', hint: 'Reading the same line four times is allowed.', icon: '📖', kind: 'tick' },
  { id: 'one-surface', label: 'Clear one surface', hint: 'One. The rest of the room can keep its secrets.', icon: '🧺', kind: 'tick' },
  { id: 'face-washed', label: 'Face washed', hint: 'Otters do the whole coat. You are off lightly.', icon: '🫧', kind: 'tick' },
  { id: 'alarm-once', label: 'Alarm set, once', hint: 'Set it, believe it, put it down.', icon: '⏰', kind: 'tick' },
  { id: 'soft-layer', label: 'Into something soft', hint: 'Old jumpers have seniority.', icon: '🧸', kind: 'tick' },
];
export const DEFAULT_ITEM_IDS = ['lights-low', 'screens-down', 'tomorrow-line'] as const;
/** What a person's own item looks like next to the bank. */
export const CUSTOM_ITEM = { icon: '🐚', hint: 'Your own small thing.' };

export const LANTERN_LINES: Record<'lighting' | 'low' | 'out', readonly string[]> = {
  lighting: [
    'Lantern lit. Nothing else is due tonight.',
    'Half an hour, going nowhere.',
    'Wick caught. The day can start folding itself up.',
    'A small light, and permission to be slow.',
    'The harbour is closed. Only quiet boats now.',
    'There. That is the hard part done.',
  ],
  low: [
    "The lantern is low. Sleep when you're sleepy.",
    'Down to the glow. No hurry from here.',
    'The light is mostly habit now.',
    'Low lantern, heavy whiskers.',
  ],
  out: [
    'Lanterns out. The Cove has the night shift.',
    'That was a good slow half hour.',
    'Tucked in. The kelp will hold.',
    'Tomorrow has its one line. The rest can wait in the water.',
    'Out go the lights. In come the good dreams, with any luck.',
    'Nothing left on the list but a pillow.',
    'Goodnight from the shallow end.',
    'Day folded, corners more or less square.',
  ],
};

/** `out` lines that only fit an evening with a parked line. */
export const LINE_NEEDS_PARKED = 'Tomorrow has its one line. The rest can wait in the water.';

export const LANTERN_COPY = {
  title: 'Lantern Hour',
  pitch: 'A slow half hour before sleep.',
  intro: "Half an hour, three small things, then sleep when you're sleepy.",
  change: 'Change my three things',
  light: 'Light the lantern',
  out: 'Lanterns out',
  wick: (minutes: number): string => `About ${minutes} minutes of lantern left.`,
  ember: "The lantern is low. Sleep when you're sleepy.",
  extras: 'If you fancy',
  lullaby: 'Lullaby Count',
  unknot: 'Unknot',
  raftUp: 'Raft up',
  wrapped: 'Already wrapped in kelp.',
  back: 'Back to the lantern',
  again: 'Once more',
  done: 'Done',
  lit: 'Lit',
  notLit: 'Not lit',
  // the line for tomorrow
  field: 'For tomorrow-you',
  park: 'Park it',
  nothing: 'Nothing to park tonight',
  parked: (line: string): string => `Parked for tomorrow: ${line}`,
  noneParked: 'Nothing parked. Lovely and empty.',
  edit: 'Edit',
  floating: (title: string): string => `Still floating: ${title}`,
  carryAgain: 'Carry it again',
  letGo: 'Let it go',
  full: 'Your list is full to the brim. Let one thing go in Forage, then park this.',
  hiccup: 'That did not stick. Give it another go.',
} as const;

export const SETUP_COPY = {
  title: 'Your three small things',
  pick: 'Pick your three',
  own: '+ my own',
  ownTitle: 'Your own small thing',
  ownLabel: 'What is it?',
  ownHint: 'Small enough to do half asleep.',
  tooMany: 'Three is the whole idea. Swap one out.',
  chosen: 'In this order',
  need: (n: number): string => (n === 1 ? 'One more to pick.' : `${n} more to pick.`),
  up: (label: string): string => `Move ${label} up`,
  down: (label: string): string => `Move ${label} down`,
  when: 'When does your evening start?',
  offer: 'Offer Lantern Hour from a set time',
  time: 'Evening starts at',
  onlyHere: (partner: string | null): string => (partner ? `Only this phone knows. ${partner} never sees it.` : 'Only this phone knows.'),
  dim: 'Dim the scene as the lantern burns',
  done: 'Done',
} as const;

/** Accessible descriptions of the scene. */
export const LANTERN_SCENES = {
  unlit: '{my} floats at dusk beside an unlit lantern.',
  lit: '{my} floats under a lantern. {n} of three small lanterns are lit.',
  low: '{my} floats under a lantern that is burning low. {n} of three small lanterns are lit.',
  ember: '{my} floats in the dark under a lantern that has burned down to a glow. {n} of three small lanterns are lit.',
  out: '{my} sleeps wrapped in kelp. The lanterns are embers.',
} as const;
