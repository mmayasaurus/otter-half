// Every word this game says, as plain data. {N} is a name, {P} a point such as g7.

export type Tone = 'dark' | 'light';

/** Fills {slots}. */
export const fill = (text: string, words: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (slot, key: string) => (key in words ? String(words[key]) : slot));

// ---- rules sheet -------------------------------------------------------------------------------------------

export type DemoId = 'lines' | 'cut' | 'open' | 'cross';

export const PAGES: { title: string; body: string; demo?: DemoId }[] = [
  {
    title: 'Five in a row',
    body: "Take turns putting one stone where two lines cross. Stones never move.\n\nThe first to line up five of their own wins: across, down or on either slant. More than five counts too, unless you're playing **Exactly five**.",
    demo: 'lines',
  },
  {
    title: 'You cut, I choose',
    body: "Dark goes first, and that's a real advantage. So the opener places three stones: dark, light, dark. Then the other player picks a side.\n\nLight plays next. Set up something you'd be happy with either way.",
    demo: 'cut',
  },
  {
    title: 'Threes and fours',
    body: "A row of four with one open end must be blocked now. A row of four with **two** open ends can't be stopped.\n\nSo an open row of three is the real alarm: answer it before it grows.",
    demo: 'open',
  },
  {
    title: 'Two threats at once',
    body: 'One stone can only block one place. Put down a stone that makes two threats together and one of them gets through.\n\nLook for the point where two of your rows cross.',
    demo: 'cross',
  },
  {
    title: 'Small board, big thumbs',
    body: 'Tap a point to see your stone there. Not quite right? Tap the next one along. For a closer look, press and slide, then lift.\n\nNothing counts until you press **Play**.',
  },
];

export const DEMO = {
  lines: 'A small board. Five dark stones line up across, then down, then on both slants.',
  cut: 'A small board with three stones: dark, light, dark. Then the two players take a side.',
  cross: 'A small board. Two dark rows of three share a stone. Light blocks one of them, and dark finishes the other.',
  open: 'A row of three dark stones, open at both ends. Tap a point to put a light stone there.',
  opener: 'Opener',
  tryIt: 'Your go as light. Where does it hurt?',
  blocked: 'Blocked in time.',
  tooLate: 'Now it has two open ends.',
};

// ---- learner lines -----------------------------------------------------------------------------------------

export const COACH = {
  first: "Three stones to start: dark, light, dark. They'll pick a side after.",
  second: "Now a light one. It doesn't have to be next door.",
  third: "Leave a gap of three or four between the dark stones and it's hard to choose.",
  choice: 'Which side would you rather be? Light goes next.',
  close: 'Stay close to the other stones. Far corners rarely matter.',
  three: 'A row of three with both ends open needs an answer.',
  twice: 'Look for one point that helps two of your rows.',
};

// ---- the log and the why-not lines -------------------------------------------------------------------------

export const LOG = {
  stone: '{N} puts a {T} stone on {P}.',
  take: '{N} takes {T}.',
  five: '{N} has five in a row.',
  noRoom: 'Nobody can make five any more. A draw.',
  full: 'The board is full. Nobody made five.',
};

export const WHY = {
  over: 'This one is finished.',
  turn: "It isn't your go yet.",
  take: 'The colours are chosen after the third stone.',
  choose: 'Pick a colour first: dark or light.',
  off: "That's off the board.",
  taken: "There's a stone there already.",
};

// ---- feats and the score card ------------------------------------------------------------------------------

const NUMBER_WORDS: Record<number, string> = { 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine' };

export const FEATS = {
  twoLines: 'One stone, two winning lines',
  oneMore: (n: number): string => `${NUMBER_WORDS[n] ?? n} in a row, for good measure`,
  noRoom: 'Blocked each other to a standstill',
  long: '{n} stones before it was settled',
  double: 'Two threats at once, and only one could be stopped',
};
export const SCORE = { stones: 'Stones placed', fours: 'Fours made' };

// ---- presets, Our Rules, the Tide --------------------------------------------------------------------------

export const PRESETS = {
  classic: { title: 'Classic', blurb: 'Thirteen lines each way. Five or more in a row wins.' },
  quick: { title: 'Quick', blurb: 'Nine by nine. A match in one cup of tea.' },
  exactlyFive: { title: 'Exactly five', blurb: 'Six is one too many. Careful how you join up.' },
};
export const RULES = {
  size: { label: 'Board', help: 'How many lines each way.', big: '13 × 13', small: '9 × 9' },
  exact: { label: 'Exactly five', help: "A row of six or more doesn't win." },
  swap: { label: 'Pick a side after three stones', help: 'Keeps it fair: one opens, the other chooses dark or light.' },
};
export const TIDE = {
  ripple: 'Looks at one stone at a time.',
  swell: 'Looks at its stone and your answer.',
  surge: 'Reads up to six stones ahead.',
  all: 'Always finishes a five, and always blocks yours if one stone can do it.',
  missesThrees: 'Often misses an open three.',
};

// ---- the key under the board, and spoken labels ------------------------------------------------------------

export const KEY = {
  next: 'Next: {T}',
  theyPick: '{N} picks a side after three.',
  youPick: 'Then you pick a side.',
  take: 'Take {T}',
  youNext: 'you go next',
  theyNext: '{N} goes next',
  picking: '{N} is picking a side.',
  you: 'You',
  unknown: '?',
};
export const SPOKEN = {
  board: 'Gomoku board, {n} by {n}, {k} {stones}',
  open: '{P}, open',
  finishes: '{P}, open, finishes five for {T}',
  finishesBoth: '{P}, open, finishes five for either side',
  stone: '{P}, {T} stone',
  owned: "{P}, {T} stone, {N}'s",
  mine: '{P}, {T} stone, yours',
  key: 'Dark: {D}. Light: {L}.',
  you: 'you',
  opening: 'The opening',
  choice: 'Pick a side',
};
