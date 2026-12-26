// Every sentence the shell writes itself (spec section 6). A friend at the same table: short, specific, never a
// scoreboard, never about how long anyone took. Core's own sentences are shown as they are and are not repeated here.
//
// {a} is the winner or the person acting, {b} the other partner: names, never "you", wherever both phones show it.
import type { BotLevel } from '@/kits/table-core-kit';

export type Words = Record<string, string | number>;

/** Fills {name} slots. An unknown slot stays visible, so a test catches it. */
export function fill(text: string, words: Words): string {
  return text.replace(/\{(\w+)\}/g, (slot, key: string) => (key in words ? String(words[key]) : slot));
}

/** The same small number for the same text on every phone and after every reload (FNV-1a). */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export const pick = <T>(list: readonly T[], key: string): T => list[hash(key) % list.length]!;

/** Text on a chip or in a row: at most `max` characters, the last one an ellipsis when something was cut. */
export function clip(text: string, max: number): string {
  const chars = [...text];
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('').trimEnd()}…`;
}

// ---- 6.1 -----------------------------------------------------------------------------------------------------

export const STAKE_IDEAS: readonly string[] = [
  "Whoever takes it picks tonight's film",
  'One cup of tea, delivered to the sofa',
  'The good blanket until bedtime',
  'First shower tomorrow',
  'A story from before we met',
  'Winner names the next plant',
  'The comfy hoodie, one day',
  'One song, sung out loud, no skipping',
  'Choice of the Sunday walk',
  'The last biscuit in the tin',
  'The window seat on the next train',
  'Whoever takes it chooses the breakfast',
  'Ten minutes of music, no vetoes',
  'The big mug, all weekend',
  'A drawing of the winner, five minutes flat',
  'Whoever takes it gets the long version of a joke',
  'The warm side of the bed',
  'A paper crown, worn through dinner',
  'Pick of the next board game night snack',
  'One very sincere compliment, in writing',
  'The winner titles our next photo',
  'A dramatic reading of any cereal box',
  'The corner piece of whatever we bake next',
  'Whoever takes it sets tomorrow’s alarm sound',
];
export const STAKE_HELP = 'Just words between you two.';
export const STAKE_HELP_CURRENCY = 'Stakes are words only. Shells and Pearls stay out of it.';
export const STAKE_ABOUT = 'A friendly stake. Words only.';
export const stakeMentionsCurrency = (text: string): boolean => /\b(shells?|pearls?)\b/i.test(text);

// ---- 6.2 -----------------------------------------------------------------------------------------------------

export interface ResultWordsSet {
  headlines: readonly string[];
  subs: readonly string[];
}

export const CLOSE_SUB = 'Close enough to argue about over dinner.';

export const RESULT_COPY = {
  partnerWin: {
    headlines: [
      'This one goes to {a}.', '{a} takes the table.', '{a} has it.', 'Chalk one up for {a}.', 'A fine finish from {a}.',
      'The driftwood bows to {a}.',
    ],
    subs: [
      'Well played, both.', '{b} made that a proper game.', 'The otters would like another.', 'Good hands on both sides of the table.',
      '{b} has ideas for the next one.', 'That one deserves a biscuit each.',
    ],
  },
  draw: {
    headlines: ['All square.', 'Nobody budged.', 'Even stevens at the table.', 'The tide stood still for this one.'],
    subs: ['That takes two.', 'Same again?', 'Perfectly balanced, like a well-stacked cairn.', 'Two good players, one stubborn board.'],
  },
  agreed: {
    headlines: ['You shook on a draw.'],
    subs: ['Honours even.', 'A handshake is a fine ending.', 'Nobody had to blink first.', 'The board can rest now.'],
  },
  called: {
    headlines: [
      '{b} called it. This one goes to {a}.', '{b} called it, {a} takes it.', '{a} has it. {b} called it there.', 'Called by {b}, taken by {a}.',
    ],
    subs: ['Well played either way.', "The table's free again.", 'Knowing when to stop is a skill too.', 'On to the next one, whenever.'],
  },
  together0: {
    headlines: ['Not quite this time.', 'So near the mark.', 'The mark stays dry today.', 'A good try, side by side.'],
    subs: [
      'The two of you made {score}. The sea will wait.', '{score} between you. The mark is still there tomorrow.',
      'You made {score}, and a decent plan for next time.', '{score} on the board. Another run?',
    ],
  },
  together1: {
    headlines: ['You did it together.', 'Mark reached, two pairs of paws.', 'That counts, for both of you.', 'Over the line, side by side.'],
    subs: ['{score} between you.', '{score}, built by two.', 'You two made {score}.', '{score}. Neither half could do that alone.'],
  },
  together2: {
    headlines: ['Now that was teamwork.', 'Look at the two of you go.', 'Well past the mark.', 'The otters are taking notes.'],
    subs: ['{score} between you.', '{score}, and it looked easy.', 'You two made {score}.', '{score}. Somebody has been practising together.'],
  },
  together3: {
    headlines: ['The whole cove is talking.', 'High tide for you two.', 'That is one for the logbook.', 'Four paws, one masterpiece.'],
    subs: ['{score} between you.', '{score}. Frame it.', 'You two made {score}. Goodness.', '{score}, and not a drop spilled.'],
  },
  teamWin: {
    headlines: [
      'You two turned the Tide.', 'High water, dry feet.', 'The Tide goes out, you two stay.', 'Two heads, one happy table.',
      'The Tide met its match.', 'You two hold the shore.',
    ],
    subs: [
      'Same side suits you.', 'The Tide would like a word with its coach.', 'On {level}, no less.', 'That was a good pair of brains.',
      'The otters saw everything.', 'Somebody put the kettle on.',
    ],
  },
  soloWin: {
    headlines: [
      'You turned the Tide.', 'The Tide goes out.', 'High ground, well held.', 'The shore is yours.', 'The Tide tips its hat.', 'Dry feet all the way.',
    ],
    subs: [
      'On {level}, no less.', 'Your otter is telling everyone.', 'Good practice for the real thing.', 'The Tide will be back, it always is.',
      'That plan held water.', 'Worth a small victory lap.',
    ],
  },
  tide: {
    headlines: ['The Tide comes in.', 'The Tide takes this one.', 'High water this time.', 'The sea has its day.'],
    subs: ['It goes out again, too.', 'It was only at {level}.', 'Good practice, wet socks.', 'It will be just as happy with a rematch.'],
  },
  off: {
    headlines: ['Put away early.'],
    subs: ["It didn't get far enough to count. The table's free again."],
  },
} as const satisfies Record<string, ResultWordsSet>;

export const RESULT_SHORT = {
  went: 'Went to {a}', draw: 'Drawn', together: 'Together · {score}', team: 'You two won', tide: "The Tide's", solo: 'Yours', off: 'Put away',
} as const;
export const STAKE_LINE = 'On the table: {stake}';
/** The stake as a finished sentence, whatever it ends with itself. */
export const stakeLine = (stake: string): string => `${fill(STAKE_LINE, { stake })}${/[.!?…]["'”’)]*$/u.test(stake) ? '' : '.'}`;

// ---- 6.3 -----------------------------------------------------------------------------------------------------

export const STATUS = {
  offline: 'Waiting for signal',
  committing: 'Playing…',
  shelved: 'On the Back Shelf',
  proposal: 'Happy with that?',
  mine: 'Your go',
  both: "Your go. {name}'s setting up too.",
  mineIn: "Yours is in. {name}'s is still to come.",
  team: "{name}'s go for the two of you",
  here: "{name}'s go · {name}'s here",
  away: "{name}'s go. We'll let you know when it's yours.",
} as const;

/** "Robin saved these yesterday." `when` is core's relative time; a plain date needs its preposition. */
export const savedBy = (who: string, when: string): string => `${who} saved these ${/^\p{Lu}/u.test(when) ? 'on ' : ''}${when}.`;

export const ACTIONS = {
  play: 'Play', endTurn: 'End turn', undo: 'Undo', takeBack: 'Take it back', oops: 'Oops…', tooLate: "Can't be undone", retry: 'Try again',
  unshelve: 'Bring it back', result: 'See the result', explicitNote: "Can't be taken back",
} as const;

export const CAPTIONS = {
  illegal: "That one's not on just now.",
  takenBack: 'Taken back. Nobody saw a thing.',
  takenBackSolo: 'Taken back.',
  undoTooLate: "Too late for that one. {name}'s seen it.",
  granted: '{name} gave it back. Go again.',
  gaveBack: '{name} has that one back.',
  backOnline: 'Back online. Move played.',
  changed: 'The table moved on while you were away. Have another look.',
  noHint: 'The Tide has no opinion on this one.',
  preparing: '{name} made a move…',
  away: 'While you were away: {lines}',
  more: '+{n} more',
  earlierOne: 'Earlier: 1 more move',
  earlier: 'Earlier: {n} more moves',
  nothingToReplay: 'Nothing to watch again just now.',
} as const;

export const BANNERS = {
  offline: "You're offline. Your move will be ready to play when you're back.",
  askedTakeback: 'Asked {name} for that one back.',
  askedDraw: 'Draw offered. Play carries on meanwhile.',
  wantsTakeback: '{name} would like that last move back.',
  wantsDraw: '{name} wonders: call it a draw?',
  neverMind: 'Never mind', sure: 'Sure', playOn: 'Play on', shake: 'Shake on it',
} as const;

export const LOBBY = {
  yourGo: 'Your go', theirGo: 'Their go', shelf: 'On the Back Shelf', finished: 'Finished',
  full: "That's a full table. Finish one, or pop one on the Back Shelf.",
  emptyTitle: "The table's set",
  emptyBody: 'Start a game with {name}. One move now, the reply whenever.',
  emptyUnpaired: 'Practise against the Tide while your other half is on the way.',
  emptyUnpairedNoBot: 'Have a read of the rules while your other half is on the way.',
  tideOut: 'The Tide is out just now.',
  practice: 'Practice against the Tide',
  practiceBody: 'Just you and the Tide. Works offline.',
} as const;

export const STATES = {
  missingTitle: "That table's been cleared away",
  missingBody: 'It may have been finished on another phone.',
  errorTitle: 'The table wobbled',
  crashed: "This board tripped over something. Nothing's gone.",
  reload: 'Reload the board',
  needsConnection: 'Needs a connection',
  historyGone: 'The moves of this one have been tidied away. The result is safe.',
  historyEmpty: 'No moves yet. The first one goes here.',
} as const;

// ---- 6.4 and 6.5 ---------------------------------------------------------------------------------------------

export const NOT_YOUR_TURN: readonly string[] = [
  "It's {a}'s go at the moment.",
  "Hands off the driftwood. {a}'s thinking.",
  "Have a plan ready. {a}'s up.",
  'Nice idea. Hold on to it for your go.',
  'The otters say {a} first.',
  'Admiring the board is allowed.',
];
export const NOT_YOUR_TURN_TIDE = "The Tide's having its go.";
export const FANCY_REPLAY = 'Fancy watching that move again?';

export function notYourTurn(i: { taps: number; name: string; tide: boolean; canReplay: boolean }): string {
  if (i.canReplay && i.taps % 2 === 1) return FANCY_REPLAY;
  return i.tide ? NOT_YOUR_TURN_TIDE : fill(NOT_YOUR_TURN[i.taps % NOT_YOUR_TURN.length]!, { a: i.name });
}

export const COACH = {
  tap: ['Tap a spot to try it. Nothing counts until you press Play.', 'The dots show where you can go.'],
  multiStep: ['Build your turn a step at a time. End turn seals it.'],
  live: ["Taps count at once when you're both here. Undo has three seconds."],
  explicit: ["This one shows something new, so it can't be taken back."],
  practice: ['The lamp asks the Tide what it would do.'],
  sent: ["That's it. Put the phone down; we'll say when it's your go."],
  hidden: ["Your cards are only on your phone's screen."],
} as const satisfies Record<string, readonly string[]>;

// ---- 6.7 and 6.8 ---------------------------------------------------------------------------------------------

export const POSTCARD_IDEAS: readonly string[] = [
  "I've been planning that since breakfast",
  "Don't look too closely at the left side",
  'This is a trap. Or is it?',
  'Played from the bus',
  'Your go, sleepyhead',
  'I regret this already',
  'For you, with love and menace',
  'The otter told me to',
  'Played with one sock on',
  'I had a better one, but this is funnier',
  'Consider this a love letter with corners',
  'My tea went cold over this move',
  'Bold? Yes. Wise? Ask me tomorrow',
  'Thinking of you, and of your next three moves',
  'I closed my eyes for this one',
  'Dinner is at seven. So is my revenge',
];

export const TIDE_THINKING: readonly string[] = ['The Tide is having a think…', 'The Tide rolls it over…', 'The Tide is finding its line…'];
export const TIDE_LEVELS: Readonly<Record<BotLevel, { name: string; blurb: string }>> = {
  ripple: { name: 'Ripple', blurb: 'Relaxed. Makes friendly mistakes.' },
  swell: { name: 'Swell', blurb: 'A fair game.' },
  surge: { name: 'Surge', blurb: 'Plays for keeps.' },
};
export const TIDE_HINT = 'A nudge from the Tide.';

export const HONOUR_LINE =
  "The table keeps secrets on your honour: it never shows you your partner's cards, and after the game you can check every shuffle and roll.";
export const TIDE_HONOUR_LINE =
  'The Tide plays from its own seat: it sees only what you would see there, uses the same dice and the same deck, and never peeks.';
