// Everything Tide Table says, plus the spare ladders. All original; warm, brief, a little dry, on the couple's side.
import type { Bite, Drops, SyncKind, TideId } from './types';

export const BITE_NAME: Readonly<Record<Bite, string>> = { code: 'Code', tangle: 'Tangle', stones: 'Stones' };

export interface Tide {
  id: TideId;
  name: string;
  min: number;
  max: number;
  blurbs: readonly [string, string, string];
}
export const TIDES: readonly Tide[] = [
  {
    id: 'low', name: 'Low Tide', min: 0, max: 2,
    blurbs: ['Plenty of beach to walk on.', 'Good shell-hunting weather.', 'The sea is out. Somebody put the kettle on.'],
  },
  {
    id: 'slack', name: 'Slack Water', min: 3, max: 6,
    blurbs: ['The sea took a breather. So did you two.', 'Flat calm. Nice day for a float.', 'The boats are napping.'],
  },
  {
    id: 'turning', name: 'Turning Tide', min: 7, max: 10,
    blurbs: ["Something's stirring out there.", 'The pebbles have started to mutter.', 'Halfway up the beach and gaining.'],
  },
  {
    id: 'flood', name: 'Flood Tide', min: 11, max: 14,
    blurbs: ['Coming in nicely. Mind the picnic.', 'Socks off. It has reached the blanket.', 'The rock pools are all one pool now.'],
  },
  {
    id: 'spring', name: 'Spring Tide', min: 15, max: 17,
    blurbs: ['Right up to the dune grass.', 'The crabs have moved upstairs.', 'You could launch a boat from the car park.'],
  },
  {
    id: 'king', name: 'King Tide', min: 18, max: 18,
    blurbs: [
      'Over the sea wall. Somebody fetch a towel.',
      'Every last drop. The harbour is taking a bow.',
      'The lighthouse has wet feet.',
    ],
  },
];
export const tideOf = (id: TideId): Tide => TIDES.find((t) => t.id === id)!;

/** 60 characters at most each. */
export const TEASES: readonly string[] = [
  'Stones nearly sank me. Good luck.',
  "I'd like it noted that I was fast today.",
  'No hints. Only smugness.',
  "You're going to love the Code. Or the opposite.",
  'I used a nudge and I regret nothing.',
  'Bring snacks for the ladder.',
  'Beat my Tangle time. I dare you.',
  "Today's table and I are no longer on speaking terms.",
  'I have opinions about that Tangle.',
  'The Code and I had words. Several of them.',
  'Three bites, one of them bit back.',
  'My face did a thing at the last stone. You will see.',
  'I expect a round of applause. A small one is fine.',
  'Whatever you do, do not picture my first guess.',
  'I solved something in my pyjamas. Guess which.',
  'Come and get your dignity. I left mine there.',
  'I talked out loud to a pebble. It helped.',
  'I want a rematch with the alphabet.',
  'Take your time. I certainly did.',
  'You owe me a cup of tea if you beat this.',
  'I crossed that stream like a very wet swan.',
  'There was a moment of genius. It was brief.',
  'I said "oh, of course" at a volume.',
  'My strategy was vowels and hope.',
  'I will be unbearable about this later.',
  'The Tangle knows what it did.',
  "Play this before dinner or we'll need to talk.",
  'I got there. The route is between me and the sea.',
  'I have never been so proud of seven letters.',
  'Your turn. Try not to enjoy it too much.',
];

export const RESULT_LINES: Readonly<Record<Bite, Readonly<Record<Drops, readonly [string, string, string]>>>> = {
  code: {
    3: ['Cracked it with room to spare.', 'The lock practically opened itself.', 'Sharp ears. The kelp was whispering.'],
    2: ['Neatly done.', 'A few tries, one satisfying click.', 'The seaweed parted. In you go.'],
    1: ['On the very last guess. Dramatic.', 'With one row left and no pulse.', 'Late, bold and entirely correct.'],
    0: ['It slipped the net. It was {answer}.', 'The kelp kept this one: {answer}.', 'So close to {answer}. The sea says sorry.'],
  },
  tangle: {
    3: ['Untangled before the kettle boiled.', 'That knot never stood a chance.', 'One tug and it all fell straight.'],
    2: ['Loop by loop. Lovely work.', 'Patient paws win again.', 'Stubborn rope, more stubborn you.'],
    1: ['The knot put up a fight. You outlasted it.', 'Unpicked, one thread at a time.', 'Worth every minute of muttering.'],
    0: ['Still knotted. It was {answer}.', 'We will call it modern art. It was {answer}.', 'The rope wins a round. It was {answer}.'],
  },
  stones: {
    3: ['Dry feet. Right on par.', 'Hop, hop, hop. Not a splash.', 'You crossed like you built it.'],
    2: ['A scenic route, but you crossed.', 'One damp sock, tops.', 'Over you go, with a small detour.'],
    1: ['Soggy socks, safe arrival.', 'You have met every stone in this stream.', 'The long way round has better views.'],
    0: [
      "The stream wins this one. Here's a way across.",
      'Midstream is a nice place too. Here is one way over.',
      'The far bank will keep. This path would have done it.',
    ],
  },
};
export const SPECIAL_LINES = {
  underPar: "Under par. Your Raft's own words made a shortcut.",
  otherWord: 'We had {answer}, you found {found}. Yours counts.',
  stoneCap: "That's all fourteen stones. Here's a way across.",
} as const;

/** `{n}` is a number word; `{gap}` is a phrase from GAP_PHRASES. */
export const SYNC_LINES: Readonly<Record<SyncKind, readonly [string, string]>> = {
  'same-opener': ['Same opening word. You two share a brain.', 'You both opened with the same word. Spooky.'],
  'same-path': ['Stone for stone, the same path.', 'One set of footprints, two otters.'],
  'close-clock': ['{gap} on the Tangle.', '{gap}, and it was a whole knot.'],
  'same-count': ['Both cracked it in {n}.', '{n} guesses each. Matching set.'],
  level: ['Dead level on drops.', 'Same score. The buckets balance.'],
};
export const GAP_PHRASES = ['The very same second', 'One second apart', 'Two seconds apart', 'Three seconds apart'] as const;
export const NUMBER_WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'] as const;

/** Waiting, empty and error states. `{p}` is the partner's name. */
export const LINES = {
  loadingDict: 'Fetching the dictionary. First time only.',
  dictFailed: "The dictionary didn't arrive. Check your signal and try again.",
  tableOffline: "Today's table needs a moment online to wash in.",
  tableFailed: "Today's table got caught on a rock.",
  tableNewer: "Your partner's phone has a newer Tide Table. Close and reopen Otter Half to catch up.",
  partnerFinished: "{p} has finished today's table.",
  noTable: 'No table washed up that day.',
  noTableHint: 'Tables only appear on days one of you looked in.',
  archiveEmpty: 'Nothing in the archive yet.',
  archiveEmptyHint: "Yesterday's table lands here tomorrow.",
  soloNote: 'When your partner joins the Raft, your tables will seal until you have both played.',
  teaseHelper: "No spoilers. Unless you're feeling generous.",
  clockIntro: 'The clock starts when you do. It stops counting at 3:00, and you can keep going after that.',
  calmIntro: 'No clock. Take your time.',
  clockSpent: "The clock has given up. You haven't.",
  otterStumped: 'The otter is stumped too. Try lifting a stone.',
  pickLetter: 'Tap the letter you want to change.',
  oneLetter: 'Change exactly one letter.',
  stoneRepeat: 'Already a stone in your path.',
  guessRepeat: 'Already tried that one.',
} as const;

export interface HowTo {
  title: string;
  steps: readonly { art: HowToArt; text: string }[];
}
export type HowToArt =
  | 'three' | 'sealed' | 'drops' | 'tides'
  | 'code-type' | 'code-marks' | 'code-rows'
  | 'tangle-tap' | 'tangle-nudge' | 'tangle-clock'
  | 'stones-change' | 'stones-lift' | 'stones-otter';

export const HOW_TO: Readonly<Record<'table' | Bite, HowTo>> = {
  table: {
    title: 'How Tide Table works',
    steps: [
      { art: 'three', text: 'Three small puzzles a day. Same ones for both of you.' },
      { art: 'drops', text: 'Each puzzle catches up to three drops. They only measure the day; they buy nothing.' },
      { art: 'sealed', text: "Your results stay sealed until you've both played. Then you watch them together." },
      { art: 'tides', text: 'Your drops pour into one gauge, and the day gets its tide: Low Tide up to King Tide.' },
    ],
  },
  code: {
    title: 'How Code works',
    steps: [
      { art: 'code-type', text: 'Guess the hidden word. Any real word of the right length will do.' },
      { art: 'code-marks', text: 'A notched solid tile is anchored: right letter, right place. A wave means adrift. A dot means gone.' },
      { art: 'code-rows', text: 'You get two more guesses than there are letters. Fewer guesses, more drops.' },
    ],
  },
  tangle: {
    title: 'How Tangle works',
    steps: [
      { art: 'tangle-tap', text: 'Tap letters in order to straighten the word. Tap one again to take it back.' },
      { art: 'tangle-nudge', text: 'Two nudges are there if you want them. Each one adds twenty seconds.' },
      { art: 'tangle-clock', text: "The clock stops counting at three minutes. You don't have to." },
    ],
  },
  stones: {
    title: 'How Stones works',
    steps: [
      { art: 'stones-change', text: 'Change one letter at a time. Every step must be a word.' },
      { art: 'stones-lift', text: 'Lift a stone to step back. Every stone you laid still counts, up to fourteen.' },
      { art: 'stones-otter', text: 'Stuck? The otter will lay one good stone for you, once, and sign it.' },
    ],
  },
};

export interface SpareLadder {
  start: string;
  target: string;
  par: number;
  /** Without the start, with the target. */
  path: readonly string[];
}
/** Used only when the generator comes up empty. Every word is an everyday one and `par` is the true shortest way. */
export const FALLBACK_LADDERS: readonly SpareLadder[] = [
  { start: 'salt', target: 'mist', par: 3, path: ['malt', 'mast', 'mist'] },
  { start: 'boat', target: 'cook', par: 3, path: ['boot', 'book', 'cook'] },
  { start: 'lake', target: 'cove', par: 3, path: ['cake', 'cave', 'cove'] },
  { start: 'corn', target: 'chip', par: 3, path: ['coin', 'chin', 'chip'] },
  { start: 'sand', target: 'cave', par: 3, path: ['sane', 'cane', 'cave'] },
  { start: 'wind', target: 'pipe', par: 3, path: ['wine', 'pine', 'pipe'] },
  { start: 'snow', target: 'plop', par: 3, path: ['slow', 'slop', 'plop'] },
  { start: 'wave', target: 'like', par: 3, path: ['wake', 'lake', 'like'] },
  { start: 'deck', target: 'rust', par: 4, path: ['desk', 'dusk', 'dust', 'rust'] },
  { start: 'east', target: 'boat', par: 4, path: ['cast', 'cost', 'coat', 'boat'] },
  { start: 'lamp', target: 'hike', par: 4, path: ['limp', 'lime', 'like', 'hike'] },
  { start: 'rope', target: 'milk', par: 4, path: ['role', 'mole', 'mile', 'milk'] },
  { start: 'coin', target: 'folk', par: 4, path: ['corn', 'cork', 'fork', 'folk'] },
  { start: 'doze', target: 'tidy', par: 5, path: ['dome', 'dime', 'time', 'tide', 'tidy'] },
  { start: 'week', target: 'dare', par: 5, path: ['peek', 'perk', 'park', 'dark', 'dare'] },
  { start: 'noon', target: 'gift', par: 5, path: ['soon', 'soot', 'soft', 'sift', 'gift'] },
];

export function fill(line: string, values: Readonly<Record<string, string>>): string {
  return line.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
}
