// Every word this game says, as plain data. {C} is a column number people see (1 to 7), {N} a name, {K} "four" or "five".

/** Fills {slots}. */
export const fill = (text: string, words: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (slot, key: string) => (key in words ? String(words[key]) : slot));

// ---- rules sheet -------------------------------------------------------------------------------------------

export type DemoId = 'drop' | 'lines' | 'full' | 'first';

export const PAGES: { title: string; body: string; demo?: DemoId }[] = [
  {
    title: 'The rack',
    body: 'A driftwood rack, seven columns wide and six high. Take turns: tap a column and your sea-glass disc slides down to the lowest empty spot. A full column is closed.',
    demo: 'drop',
  },
  {
    title: 'Four in a line',
    body: 'Line up four of your discs and the match is yours. Across, straight up, or on either slant all count. So do five or more.',
    demo: 'lines',
  },
  {
    title: 'A full rack',
    body: "If all 42 spots fill and nobody has four, it's a draw. It doesn't happen often, so enjoy it when it does.",
    demo: 'full',
  },
  {
    title: 'Who drops first',
    body: 'Dropping first is a small edge, so whoever lost last time drops first. Your very first match is decided by a flip of a shell, and after a draw you swap.',
    demo: 'first',
  },
  {
    title: 'The Tide',
    body: 'Fancy a game on your own? The Tide plays at three strengths. Ripple is gentle and misses things, on purpose. Swell pays attention. Surge thinks eight moves ahead. It follows the same rules and sees the same rack as you.',
  },
];

/** Move strings the demo racks play, in the codes of `game.encode`. */
export const DEMO_SCRIPTS = {
  drop: ['3324'],
  // across, upright, rising slant, falling slant: each ends on its line
  lines: ['0011223', '3434343', '01122323363', '65544343303'],
  full: ['232361421345350156264516616522050440304103'],
} as const;

export const DEMO_LABELS: Record<DemoId, string> = {
  drop: 'A small rack. Discs fall into the columns, one after the other.',
  lines: 'A small rack showing four in a line: across, straight up and on both slants.',
  full: 'A full rack with no four in a line.',
  first: 'Two otters, each with a disc. An arrow points to the one who drops first.',
};
export const FIRST_DEMO = { tag: 'Drops first' };

// ---- learner lines -----------------------------------------------------------------------------------------

export const COACH = {
  lowest: 'Discs always slide to the lowest empty spot in a column.',
  slants: 'Slants count too. Keep an eye on the diagonals.',
  middle: 'The middle column touches the most lines.',
  slide: 'Slide your finger along the rack to aim before you let go.',
  undo: 'Changed your mind? Look for Undo in the bar below.',
  setUp: 'A disc can set up the spot above it, for either of you.',
  threat: 'The Tide is one disc from a line. Column {C} stops it.',
  threats: 'The Tide can finish a line in more than one column. Time for your best idea.',
  oneLeft: 'Column {C} has room for one more disc.',
};

// ---- the log and the why-not lines -------------------------------------------------------------------------

export const LOG = {
  drop: '{N} drops in column {C}.',
  pop: '{N} pops the bottom disc out of column {C}.',
  line: { drop: "{N} lines up {K}. That's the match.", pop: "The pop lines up {K} for {N}. That's the match.", gift: 'That pop lined up {K} for {N}. A generous one.' },
  draw: {
    full: 'The rack is full and nobody has {K}. A draw, and a proper one.',
    stuck: 'No moves left on a full rack. A draw.',
    tide: 'Twenty pops and still no line. The tide takes the rack: a draw.',
  },
};

export const WHY = {
  over: "This one's finished. The rack is resting.",
  turn: 'Not your drop yet.',
  noColumn: 'There is no such column.',
  full: 'Column {C} is full, six discs high. Pick another.',
  popOff: "Popping isn't in these rules.",
  popEmpty: 'Nothing to pop in column {C} yet.',
  popTheirs: 'You can only pop your own disc from the bottom row.',
  /** Tapping the rack while the other side is to move. */
  theirDrop: "It's {N}'s drop.",
};

// ---- feats -------------------------------------------------------------------------------------------------

export const FEATS = {
  lastDisc: 'Won on the very last disc',
  fullRack: 'Full rack: all {n} spots and no line',
  quickWin: 'Swift {K}: done in {n} drops',
  twoLines: 'Two lines with one disc',
};

// ---- presets and spoken labels -----------------------------------------------------------------------------

export const PRESETS = {
  classic: { title: 'Classic', blurb: 'Seven by six, four in a line. Whoever lost last drops first.' },
};
export const HEAD_START_LABEL = 'Always drops first';

export const SPOKEN = {
  rack: 'Rack, {cols} columns by {rows} rows, {n} {discs}',
  column: 'Column {C}, {n} of {rows} filled',
  columnFull: 'Column {C}, full',
  aimRow: 'Pick a column',
  cell: 'Column {C}, row {R}: {what}',
  disc: "{N}'s disc",
  empty: 'empty',
};
