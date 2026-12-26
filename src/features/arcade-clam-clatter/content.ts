// Every word the game says, and the 24 finds. Nothing is fetched. Variants are picked with the 'cosmetic' random
// stream, so both phones read the same line and the rules never notice.
import { rng } from '@/core/gamekit';
import type { ComfortLevel } from '@/kits/arcade-kit';
import type { Spot } from './logic/aim';

// ---------------------------------------------------------------- how to play

export const HOW_TO: ReadonlyArray<{ id: 'aim' | 'knock' | 'pickups' | 'step' | 'next'; title: string; body: string }> = [
  { id: 'aim', title: 'Aim and let go', body: 'Drag to aim, let go to launch. In the sand strip, slide your thumb to turn the line.' },
  { id: 'knock', title: 'Knock politely', body: 'The number on a clam is how many knocks it needs. At zero it opens and floats off.' },
  { id: 'pickups', title: 'Bubbles and currents', body: 'Bubbles add a pearl to your cup for next time. Currents turn a passing pearl.' },
  { id: 'step', title: 'One row closer', body: 'After each launch the wall steps one row closer. If a clam reaches the bottom row, the wall has come ashore.' },
  { id: 'next', title: 'Where you stand', body: "Your first pearl home marks the next launch spot. On the Shared Wall, that's where your partner stands." },
];

// ---------------------------------------------------------------- the windowsill

export interface Find { id: string; emoji: string; name: string; line: string }

export const FINDS: readonly Find[] = [
  { id: 'button', emoji: '🔘', name: 'A Very Good Button', line: 'Belongs to a coat neither of you has met.' },
  { id: 'spoon', emoji: '🥄', name: 'Spoon, Slightly Bent', line: 'It has seen soup. It will not discuss it.' },
  { id: 'key', emoji: '🗝️', name: 'Key to Something', line: 'Opens nothing here. Lovely weight, though.' },
  { id: 'ticket', emoji: '🎟️', name: 'Two Damp Tickets', line: 'The show has ended. You had the best seats anyway.' },
  { id: 'sock', emoji: '🧦', name: 'The Other Sock', line: 'So this is where it went.' },
  { id: 'bell', emoji: '🔔', name: 'A Bell With Opinions', line: 'Rings once whenever somebody mentions lunch.' },
  { id: 'map', emoji: '🗺️', name: 'Half a Map', line: 'The useful half is presumably out there having fun.' },
  { id: 'candle', emoji: '🕯️', name: 'Candle, Still Hopeful', line: 'Lit once, in high winds, by an optimist.' },
  { id: 'umbrella', emoji: '☂️', name: 'Umbrella, Retired', line: 'A gale turned it inside out and it decided it preferred that.' },
  { id: 'die', emoji: '🎲', name: 'One Loyal Die', line: 'Only ever rolls a three. You can count on it.' },
  { id: 'trumpet', emoji: '🎺', name: 'Trumpet Full of Sand', line: 'Plays one long note, and the note is mostly beach.' },
  { id: 'glasses', emoji: '🕶️', name: "Somebody's Cool Glasses", line: 'Put them on and the clams go quiet with respect.' },
  { id: 'thread', emoji: '🧵', name: 'A Very Long Thread', line: 'You pulled for an hour. The other end is still in the sea.' },
  { id: 'radio', emoji: '📻', name: 'Radio, One Station', line: 'Picks up whale song and, on Sundays, the tide tables.' },
  { id: 'clock', emoji: '⏰', name: 'Clock, Self-Taught', line: 'Right twice a day, and a little smug about it.' },
  { id: 'bear', emoji: '🧸', name: 'Bear, Well Travelled', line: 'Smells of salt. Has plainly had a marvellous summer.' },
  { id: 'compass', emoji: '🧭', name: 'A Peckish Compass', line: 'Points to the nearest biscuit, wherever you stand.' },
  { id: 'puzzle', emoji: '🧩', name: 'The Missing Piece', line: 'Blue, with a bit of cloud. Somewhere a sky has a hole in it.' },
  { id: 'telescope', emoji: '🔭', name: 'A Nosy Telescope', line: "Still focused on somebody else's picnic." },
  { id: 'balloon', emoji: '🎈', name: 'Balloon, Bit Tired', line: "Came a long way to say happy birthday. It is nobody's birthday." },
  { id: 'letter', emoji: '✉️', name: 'Letter, Mostly Smudge', line: 'Dear something, the weather is something. Love, someone.' },
  { id: 'brush', emoji: '🖌️', name: 'Brush, Still Blue', line: 'Whoever painted the sky left this behind.' },
  { id: 'hat', emoji: '🎩', name: 'Hat for a Crab', line: 'Too small for either of you. A crab has already asked.' },
  { id: 'medal', emoji: '🏅', name: 'Medal for Something', line: 'First prize. The sea has worn away what for.' },
];

// ---------------------------------------------------------------- captions

type Line = (name: string, n: number) => string;

const say = (...lines: string[]): Line[] => lines.map((text) => () => text);

const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** 34 → "thirty-four"; above ninety-nine in figures. */
export function inWords(n: number): string {
  if (n < NUMBERS.length) return NUMBERS[n]!;
  if (n < 20) return ['thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'][n - 13]!;
  if (n > 99) return String(n);
  const unit = n % 10;
  return unit === 0 ? TENS[n / 10]! : `${TENS[Math.floor(n / 10)]!}-${NUMBERS[unit]!}`;
}
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export const LINES = {
  nothing: say('Softened them up nicely.', 'A warning rattle.', 'They felt that. They are thinking about it.', 'Plenty of knocking. Nobody home yet.', 'Good groundwork.'),
  opened: [
    (_, n) => (n === 1 ? 'One open, off it floats.' : `${capital(inWords(n))} open, off they float.`),
    (_, n) => (n === 1 ? 'That one was ready.' : `${capital(inWords(n))} of them had heard enough.`),
    (_, n) => (n === 1 ? 'One less in the wall.' : `${capital(inWords(n))} fewer in the wall.`),
    (_, n) => (n === 1 ? 'Pop. One yawning clam.' : `Pop, pop. ${capital(inWords(n))} yawning clams.`),
  ],
  clatter: [
    (_, n) => `${capital(inWords(n))} in one go. That's a clatter.`,
    (_, n) => `Listen to that. ${capital(inWords(n))} at once!`,
    (_, n) => `${capital(inWords(n))} lids, one lovely racket.`,
    (_, n) => `A proper clatter: ${inWords(n)}.`,
  ],
  sweep: say('Not a clam in sight.', 'Swept clean. Enjoy the view.', 'Just water now. For a moment.', 'Every last one. The beach is yours.'),
  toes: say("That one's got its toes in.", 'Somebody is paddling. Mind the rope.', 'Toes in the water, down by the rope.', 'One of them can smell the sand.'),
  capped: say('The tide brought the last few home.', 'The tide carried the stragglers in.', 'The last pearls took the scenic route home.'),
  theirCeiling: [
    (name) => `${name} went for the ceiling. Bold.`,
    (name) => `${name} softened them up for you.`,
    (name) => `${name} gave the whole wall a good rattle.`,
    (name) => `${name} knocked. Nobody opened. Yet.`,
  ],
  theirCovered: [
    (name) => `${name} covered one too.`,
    (name) => `${name} covered one for you as well.`,
    (name) => `One of those was ${name} covering.`,
  ],
  cover: [
    (name) => `Took one for ${name}. The wall's still up.`,
    (name) => `One for ${name}. Their turn is still theirs.`,
    (name) => `Covered for ${name}. All holding.`,
  ],
  ashore: [
    (_, n) => `The wall came ashore at row ${n}.`,
    (_, n) => `${capital(inWords(n))} ${n === 1 ? 'row' : 'rows'}. The clams would like a word, and a nap.`,
    (_, n) => `Ashore after ${inWords(n)} ${n === 1 ? 'row' : 'rows'}. They only wanted a stretch.`,
  ],
  complete: say('All fifteen away. Cup down, paws up.', "Fifteen for fifteen. That's the lot.", 'Last one home. Lovely stuff.'),
} satisfies Record<string, Line[]>;

export type LineKey = keyof typeof LINES;

/** One variant, chosen by the wall and the launch, the same on both phones. */
export function line(key: LineKey, seed: number, moveNo: number, n = 0, name = ''): string {
  const list: readonly Line[] = LINES[key];
  return rng(seed).fork(`cosmetic-${moveNo}`).fork(key).pick(list)(name, n);
}

export interface LaunchFacts { opened: number; bubbles: number; sweep?: boolean; capped?: boolean }

const bubblesOf = (n: number): string => (n === 1 ? 'a bubble' : `${inWords(n)} bubbles`);

/** What my own launch did. */
export function myLine(seed: number, moveNo: number, f: LaunchFacts): string {
  if (f.capped) return line('capped', seed, moveNo);
  if (f.sweep) return line('sweep', seed, moveNo);
  if (f.opened >= 5) return line('clatter', seed, moveNo, f.opened);
  if (f.opened > 0) return line('opened', seed, moveNo, f.opened);
  return line('nothing', seed, moveNo);
}

/** "Jo opened 4 and caught a bubble." */
export function theirLine(seed: number, moveNo: number, name: string, f: LaunchFacts): string {
  const caught = f.bubbles > 0 ? `caught ${bubblesOf(f.bubbles)}` : '';
  if (f.opened >= 5) return `${name} opened ${f.opened} in one go${caught ? ` and ${caught}` : ''}.`;
  if (f.opened > 0) return `${name} opened ${f.opened}${caught ? ` and ${caught}` : ''}.`;
  if (caught) return `${name} ${caught}.`;
  return line('theirCeiling', seed, moveNo, 0, name);
}

const SPOTS: Readonly<Record<Spot, string>> = {
  'left-bank': 'on the left bank', left: 'left of the middle', centre: 'dead centre', right: 'right of the middle', 'right-bank': 'on the right bank',
};

/** "Over to Jo. You've left them on the left bank." */
export function turnLine(seed: number, moveNo: number, name: string, spot: Spot): string {
  const where = SPOTS[spot];
  const lines = [
    `Over to ${name}. You've left them ${where}.`,
    `Over to ${name}, standing ${where}.`,
    `The cup is ${name}'s now, ${where}.`,
    ...(spot === 'centre' ? [`Over to ${name}. Dead centre, you're welcome.`] : []),
  ];
  return rng(seed).fork(`cosmetic-${moveNo}`).fork('turn').pick(lines);
}

// ---------------------------------------------------------------- comfort

export const COMFORT_TEXT: Readonly<Record<ComfortLevel, string[]>> = {
  calm: ['Aim line shows two bounces', 'Start with 9 pearls instead of 6'],
  rolling: ['Aim line shows one bounce', 'Start with 6 pearls'],
  choppy: ['Short aim line, no bounces', 'Clams toughen faster in Endless and on the Shared Wall', 'Dips and challenges always use the standard wall'],
};

// ---------------------------------------------------------------- everything else

const rowsOf = (n: number): string => `${n} ${n === 1 ? 'row' : 'rows'}`;

export const copy = {
  modes: {
    wall: { title: 'Shared Wall', blurb: 'One wall, two otters, a launch each.' },
    launch15: { title: 'Fifteen Launches', short: 'Fifteen', blurb: 'Fifteen goes at one wall. Same wall for both of you.' },
    endless: { title: 'Endless', blurb: 'Hold the beach as long as you can.' },
  },
  badge: {
    start: 'Start one', mine: 'Your launch', theirs: (name: string) => `${name}'s launch`, cover: 'Cover one?',
    ashore: (rows: number) => `Ashore at row ${rows}`, resume15: (n: number) => `Resume ${n}/15`, resumeEndless: (rows: number) => `Resume, row ${rows}`,
    best: (rows: number) => `Best: ${rowsOf(rows)}`,
  },
  sillRow: (finds: number, deepest: number) => `${finds} of 24 finds · deepest wall ${rowsOf(deepest)}`,
  aim: {
    label: 'Aim', launch: 'Launch', left: 'Nudge the line left', right: 'Nudge the line right', holdFire: 'Hold fire', faster: 'Faster',
    reads: (degrees: number) => (degrees === 0 ? 'straight up' : `${Math.abs(degrees)} ${Math.abs(degrees) === 1 ? 'degree' : 'degrees'} ${degrees < 0 ? 'left' : 'right'}`),
  },
  field: {
    cupFull: "Cup's full", steady: 'Steady…', skip: 'Tap to skip', chain: (n: number) => `×${n}`,
    hint: 'Drag to aim, let go to launch.', hintButton: 'Set the line, then tap Launch.',
    label: (f: { row: number; clams: number; edge: number; pearls: number; tail: string }) =>
      `Row ${f.row} held. ${f.clams} ${f.clams === 1 ? 'clam' : 'clams'}${f.edge > 0 ? `, ${f.edge} at the water's edge` : ''}. ${f.pearls} pearls. ${f.tail}`,
    yours: 'Your launch.', theirs: (name: string) => `${name}'s launch.`, over: 'The wall is ashore.',
  },
  solo: {
    updated: 'Fresh wall after an update.', offline: "We'll send your score when you're back.",
    kept: 'Saved. Pick it up whenever you like.', keptToday: 'Saved. Come back to it any time today.',
    notCounted: "That score didn't go through. Open the run again to send it.",
    startOver: 'Start over', startOverTitle: 'Start a fresh wall?', startOverBody: (n: number) => `This one has had ${n} ${n === 1 ? 'launch' : 'launches'}. A new one takes its place.`,
    startOverYes: 'Start over', startOverNo: 'Keep this one',
    detail: { opened: 'opened', clatter: 'clatter', bubbles: 'bubbles', pearls: 'pearls', launches: 'launches' },
  },
  settings: {
    button: 'Launch with a button', buttonHint: 'Nudge, set and launch with buttons. Letting go of the line keeps it.',
    fast: 'Always speed up', fastHint: 'Pearls hurry home after the first second.',
    cover: 'Cover for me', coverHint: 'Works once you both switch it on. After a full day, either of you may take one launch for the other.',
    coverOn: 'On for you both.', bring: 'Bring this wall ashore now', bringTitle: 'Bring the wall ashore?',
    bringBody: (rows: number) => `You two held it for ${rowsOf(rows)}. It goes in the book, and either of you can start the next.`,
    bringYes: 'Bring it ashore', bringNo: 'Keep holding',
  },
  wall: {
    title: 'Shared Wall', emptyTitle: 'One wall, held by both of you, a launch each.',
    emptyBody: 'Launch, leave, come back whenever. The wall is in no hurry.', start: 'Start a Shared Wall', another: 'Build another',
    row: (n: number) => `Row ${n}`, best: (n: number) => `Best ${n}`, skip: 'Skip', replay: (name: string) => `${name}'s launch`,
    begin: 'Your wall. Send the first pearls up.', beginTheirs: (name: string) => `${name} goes first on this one.`, calmTurn: 'Your launch, whenever you like.',
    chalk: 'Leave a chalk line', chalkLeave: 'Leave this line', chalkStop: 'Never mind', chalkLeft: (name: string) => `Chalked. ${name} will see it from their spot.`,
    chalkHow: 'Draw the line you would take.', idea: (name: string) => `Idea from ${name}`, ideaShow: 'Show the line', ideaHide: 'Hide the line',
    play15: 'Play Fifteen Launches', playEndless: 'Play Endless',
    cover: (name: string) => `Cover is on for you both. Take one for ${name}?`, coverYes: 'Take one',
    offline: 'The Shared Wall needs a connection to pass the turn. Solo walls work anywhere.',
    conflict: 'The wall changed while you were aiming. Have another look.',
    olderTitle: 'This wall was built before an update', olderBody: (rows: number) => `You two held it for ${rowsOf(rows)}. It can come ashore just as it stands.`, older: 'Bring it ashore as it stands',
    newer: (name: string) => `${name}'s app is a little newer. Refresh to keep playing`, refresh: 'Refresh',
    otherSeatsTitle: 'This wall belongs to another pair', otherSeatsBody: 'Bring it ashore and start one of your own.',
    earlier: (rows: number) => `The last wall came ashore at row ${rows}. This is a new one.`,
    opened: (name: string, n: number) => `${name} opened ${n}`, you: 'You', bestClatter: 'Best clatter', by: (name: string) => `${name} made it`, byYou: 'You made it',
    launches: 'Launches', record: 'A new joint best', finds: 'Washed up with this one', sill: 'Windowsill',
    found: (name: string) => `Washed up: ${name}.`, foundAll: 'The windowsill is full, and rather lovely.', startFailed: 'No connection just now. The wall will be here.',
  },
  shore: { title: (rows: number) => `The wall came ashore at row ${rows}.`, again: 'Dip again', back: 'Back', best: 'Best', clams: 'Clams opened', clatter: 'Best clatter', record: 'Your longest hold yet' },
  sill: {
    title: 'The Windowsill', count: (n: number) => `${n} of 24`, emptyTitle: 'Nothing on the sill yet.', emptyBody: 'Every ten rows you hold together, something washes up.',
    unknown: 'Still out at sea', walls: "Walls we've held", noWalls: 'Your first wall is still out there. It gets written down when it comes ashore.',
    wall: (no: number) => `Wall ${no}`, wallFacts: (rows: number, clatter: number) => `${rowsOf(rows)} · best clatter ${clatter}`, close: 'Put it back', noPartner: 'The sill fills up once there are two of you.',
  },
  notify: {
    turnTitle: 'Your launch in Clam Clatter', turnBody: (name: string, opened: number, rows: number) => `${name} ${opened > 0 ? `opened ${opened}` : 'gave it a rattle'}. Row ${rows} and holding.`,
    coverBody: (name: string) => `${name} covered one for you. Your turn's still here.`,
    ashoreTitle: (rows: number) => `Your wall came ashore at row ${rows}`, ashoreBody: 'Come and see what you held.',
  },
  feed: {
    ashore: (rows: number, record: boolean) => `held a clam wall for ${rowsOf(rows)}${record ? ', a new joint best' : ''}`,
    mark: (rows: number) => `reached row ${rows} on the Shared Wall for the first time`,
  },
} as const;
