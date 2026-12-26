// Every sentence of Raft Tiles. Warm, brief, a little dry, on the couple's side. Rule reasons, premium names and the
// otters' names come from word-tiles-kit. No words for money anywhere: a raft is not a wallet.
import type { BotLevel, CoopRating } from '@/kits/word-tiles-kit';

/** Someone at the table, as a sentence needs them. */
export interface Who {
  name: string;
  me: boolean;
}
export type Trigger = 'open' | 'my-big' | 'their-big' | 'my-full-haul' | 'swap' | 'pass' | 'win' | 'lose' | 'draw';
export type MarginBand = 'whisker' | 'close' | 'clear' | 'big';

const you = (w: Who, cap = false) => (w.me ? (cap ? 'You' : 'you') : w.name);
const s = (w: Who, verb: string) => (w.me ? verb : `${verb}s`);
const their = (w: Who) => (w.me ? 'your' : `${w.name}'s`);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const copy = {
  title: 'Raft Tiles',
  mode: { versus: 'Versus', coop: 'Build', solo: 'Solo' },

  hints: {
    first: 'The first word crosses the mooring in the middle.',
    idle: ['Tap a tile, then a square. Or drag it.', 'Tap a square first to type along it.', 'Tap a square twice to type downwards.'],
  },
  praise: [
    { from: 50, lines: ['What a haul!', 'Somebody ring the harbour bell.'] },
    { from: 30, lines: ["That's a proper word.", 'The raft just got longer.'] },
    { from: 20, lines: ['Nice plank.', 'Snug fit.'] },
    { from: 10, lines: ['Tidy.', 'That holds.'] },
  ],
  fullHaul: [
    (bonus: number) => `Full Haul! All seven, +${bonus}.`,
    () => 'Seven tiles, one word. The raft creaks with pride.',
    (bonus: number) => `The rack is bare and the raft is grand. +${bonus}.`,
  ],
  unknown: {
    one: (word: string) => `${word} isn't in our dictionary.`,
    many: (word: string, more: number) => `${word} and ${more} more aren't in our dictionary.`,
    long: (word: string, p: string | null) => `Our dictionary stops at eight letters.${p ? ` Ask ${p} to vouch for ${word}.` : ''}`,
  },
  turn: {
    mine: 'Your turn',
    theirs: (p: string) => `${p}'s turn`,
    noRush: (p: string) => `${p}'s turn. No rush.`,
    thinking: (bot: string) => `${bot} is thinking…`,
    final: 'Final turn',
    finalOut: (p: string) => `Final turn: ${p} went out. One last turn for you.`,
    finalStalled: 'Final turn: the raft has stalled. One last turn for you.',
    finalWait: (p: string) => `Final turn: ${p} gets one more.`,
    over: 'Game over',
    bagEmpty: "Bag's empty",
    stallTwo: 'Two more scoreless turns end the game.',
    stallEnds: 'This ends the game.',
    stallEndsAfter: (p: string) => `This ends the game after ${p}'s final turn.`,
    youStart: "You start, you're here.",
  },
  strip: {
    dictLoading: 'Unpacking the dictionary…',
    dictFailed: "The dictionary didn't load.",
    dictRetry: 'Try again',
    longLoading: 'Checking the long words…',
    fullHaul: 'Full Haul',
    more: (n: number) => `+${n} more`,
    all: 'Words in this play',
    result: 'Result',
  },
  trouble: {
    offline: "You're offline. Your tiles will stay right here.",
    missing: 'This raft has drifted away.',
    missingBody: 'The game may have been cleared away, or the link is an old one.',
    away: 'This raft was put away.',
    awayBody: 'Nobody won, nobody lost. There is plenty of driftwood left.',
    unsupported: 'This game needs a newer version of the app.',
    unsupportedShort: 'Needs an app update',
    reload: 'Reload',
    tangled: "This raft's log is tangled.",
    tangledBody: "The moves don't add up any more, so there is no board to show. Best to put it away.",
    putAway: 'Put it away',
    back: 'Back to the shore',
    generic: "That didn't go through. Try again in a moment.",
  },
  build: {
    measuring: 'Par: measuring…',
    holding: 'Measuring the raft…',
    par: (par: number) => `Par ${par}`,
    pastPar: 'Past par. Everything from here is gravy.',
    together: 'Together',
    clearDeck: (bonus: number) => `+${bonus} Clear deck`,
  },
  wait: {
    otherRaft: 'Another raft',
    solo: 'Your otter',
    otter: 'Play an otter',
    tide: 'Tide Table',
  },
  note: {
    title: 'A note with your move',
    placeholder: (p: string) => `Add a note for ${p}`,
    helper: 'Arrives with your move.',
    done: 'Done',
    button: 'Note',
  },

  actions: {
    play: 'Play', shuffle: 'Shuffle', recall: 'Recall', swap: 'Swap', pass: 'Pass', keepPlaying: 'Keep playing',
  },
  blank: { title: 'This blank is a…', cancel: 'Put it back' },
  swap: {
    title: 'Swap tiles',
    body: 'Swapping uses your turn and scores 0.',
    button: (n: number) => (n === 0 ? 'Swap tiles' : `Swap ${plural(n, 'tile')}`),
    instead: 'Pass instead',
  },
  pass: { title: 'Pass this turn?', body: 'You score 0.' },
  confirmPlay: (word: string, score: number) => `Play ${word} for ${score}?`,
  left: {
    title: "What's left",
    versus: (total: number, bag: number, theirs: number, p: string) =>
      `${plural(total, 'tile')} you can't see: ${bag} in the bag, ${theirs} on ${p}'s rack`,
    coop: (bag: number) => `${plural(bag, 'tile')} in the bag`,
    over: (bag: number) => (bag === 0 ? 'The bag is empty.' : `${plural(bag, 'tile')} never left the bag.`),
    footer: (vowels: number, consonants: number, blanks: number) =>
      `${plural(vowels, 'vowel')} · ${plural(consonants, 'consonant')} · ${plural(blanks, 'blank')}`,
    rack: (w: Who) => `Left on ${their(w)} rack`,
    none: 'nothing',
  },
  log: { title: 'Turn log', empty: 'Nothing laid yet.', start: 'Tap a turn to find it on the raft.' },
  resign: {
    versus: (p: string) => ({ title: 'Resign this game?', body: `${p} takes the win.`, yes: 'Resign' }),
    solo: (bot: string) => ({ title: `Give up against ${bot}?`, body: 'The otter takes the raft this time.', yes: 'Give up' }),
    coop: () => ({ title: 'Put this raft away?', body: 'It ends here for both of you.', yes: 'Put it away' }),
    early: () => ({ title: 'Call this game off?', body: "It won't count.", yes: 'Call it off' }),
    no: 'Keep playing',
  },
  menu: {
    label: 'Game menu', left: "What's left", log: 'Turn log', howTo: 'How to play', settings: 'Settings',
    pass: 'Pass this turn', resign: 'Resign', giveUp: 'Give up', putAway: 'Put this raft away',
  },
  settings: {
    title: 'Settings',
    liveCheck: ['Mark unknown words', 'While you arrange. Off: words are only checked when you play.'],
    confirmPlay: ['Ask before playing', 'One more tap before a word is final.'],
    premiumLabels: ['Premium labels', 'Print ×2 and ×3 under the waves and arrows.'],
    leftHanded: ['Left-handed', 'Puts Play on the left.'],
    boardValues: 'Values on the raft',
    boardValuesOptions: { auto: 'Auto', on: 'Always', off: 'Never' },
  },

  lobby: {
    yourTurn: 'Your turn',
    waiting: (p: string) => `Waiting on ${p}`,
    solo: 'Visiting otter',
    newGame: 'New game',
    playOtter: 'Play a visiting otter',
    empty: 'No raft on the water yet.',
    emptyBody: 'Lay a word, pass it over, get on with your day. It keeps.',
    offline: 'Offline: solo still works; shared games wait for a connection',
    records: 'Best so far',
    finished: 'Finished',
    played: (name: string, words: string) => `${name} ${words}`,
    fresh: (w: Who) => (w.me ? 'You go first.' : `${w.name} goes first.`),
    bag: (n: number) => `${n} in the bag`,
    game: (n: number) => `game ${n}`,
    soloLine: (bot: string, mine: number, theirs: number) => `You ${mine} · ${bot} ${theirs}`,
    gateTitle: 'Better with two paddles',
    gateBody: 'Versus and Build start once your partner is on the Raft. The visiting otters are here already.',
    noRecords: 'Your best turns will be pinned up here.',
    labels: { h2h: 'Head to head', turn: 'Best turn', longest: 'Longest word', build: 'Best Build', haul: 'Full Hauls' },
  },
  create: {
    title: 'New game',
    choose: 'Who is on the raft?',
    versus: (p: string) => `Take turns against ${p}. Days, not minutes.`,
    coop: 'One raft, one score, both racks face up. Beat the par.',
    coopTitle: 'Build together',
    solo: 'A visiting otter is always up for a game.',
    level: 'Which otter',
    another: 'another name',
    named: 'This raft will be called',
    launch: 'Launch',
    offline: 'Launching a shared game needs a connection.',
    limit: 'Three rafts are already on the water. Finish one, or put one away, to launch another.',
    replaceTitle: (bot: string) => `Put away your game against ${bot}?`,
    replaceBody: "It won't count.",
    replaceLoss: 'It is far enough along to count as a loss.',
    replaceYes: 'Put it away',
  },

  result: {
    headline: {
      whisker: [
        (w: Who, n: number) => `By a whisker: ${you(w)} by ${n}.`,
        (w: Who, n: number) => `${you(w, true)}, by ${n}. That was a nail-biter.`,
      ],
      close: [
        (w: Who, n: number) => `${you(w, true)} by ${n}. Rematch material.`,
        (w: Who, n: number) => `${you(w, true)} ${s(w, 'edge')} it by ${n}.`,
      ],
      clear: [
        (w: Who, n: number) => `${you(w, true)} ${s(w, 'take')} it by ${n}.`,
        (w: Who, n: number) => `${plural(n, 'point')} clear. ${you(w, true)} had the tide.`,
      ],
      big: [
        (w: Who) => `${you(w, true)}, by a nautical mile.`,
        (w: Who, n: number) => `${you(w, true)} by ${n}. Somebody fetch a longer ruler.`,
      ],
    } satisfies Record<MarginBand, ((w: Who, n: number) => string)[]>,
    draw: [(n: number) => `Dead level at ${n}. Paws held.`, (n: number) => `${n} all. Nobody lets go of the raft.`],
    resigned: [
      (winner: Who, loser: Who) => `${you(loser, true)} waved it off. ${you(winner, true)} ${s(winner, 'take')} the raft.`,
      (winner: Who, loser: Who) => `${you(loser, true)} drifted home early. The raft is ${winner.me ? 'yours' : `${winner.name}'s`}.`,
    ],
    build: {
      ebb: ['A small raft is still a raft.', 'Low water today. It still floats.', 'Short, sturdy, yours.'],
      flow: ["It floats, and it's yours.", 'A good honest raft.', 'Room for two and a picnic.'],
      'high-tide': ['Past par. That is a proper raft.', 'High and dry of the par. Lovely work.', 'Past par, both of you, paddles up.'],
      'spring-tide': ['Way past par. Somebody call the harbour.', 'You two may need a bigger bay.', 'That is less a raft and more a pier.'],
    } satisfies Record<CoopRating, string[]>,
    rating: { ebb: 'Ebb', flow: 'Flow', 'high-tide': 'High tide', 'spring-tide': 'Spring tide' } satisfies Record<CoopRating, string>,
    noPar: 'No par was ever measured for this one. The score stands on its own.',
    kept: (total: number, off: number, letters: string, final: number) =>
      off === 0 ? `${total}, and an empty rack` : `${total} − ${off} for ${letters} left on the rack = ${final}`,
    blankTile: 'a blank',
    best: 'Best turn',
    longest: 'Longest word',
    contributed: (w: Who, n: number) => `${you(w, true)} laid ${plural(n, 'point')}`,
    rematch: 'Rematch',
    join: 'Join the rematch',
    again: 'Play again',
    recap: 'See the recap',
    back: 'Back to the shore',
    close: 'Look at the raft',
    outcome: { win: (n: number) => `You won by ${n}`, loss: (w: string, n: number) => `${w} won by ${n}`, draw: 'Draw', resignWin: 'You won', resignLoss: 'Resigned' },
  },

  recap: {
    title: 'The story of the game',
    offer: 'Want the story of this game? It takes a few seconds to work out.',
    work: 'Work it out',
    progress: 'Combing the tide line…',
    missedTitle: 'The one that got away',
    missedBuild: 'The one you both missed',
    missedOf: (w: Who) => (w.me ? 'Yours' : `${w.name}'s`),
    missed: (turn: number, w: Who, word: string, a: number, best: string, where: string, b: number) =>
      `Turn ${turn}: ${you(w)} played ${word} for ${a}. ${best} ${where} was worth ${b}.`,
    missedIdle: (turn: number, w: Who, did: 'swapped' | 'passed', best: string, b: number) =>
      `Turn ${turn}: ${you(w)} ${did}. ${best} was sitting there for ${b}.`,
    nothing: 'Nothing big got away. Tidy.',
    where: (line: number, across: boolean) => `${across ? 'across row' : 'down column'} ${line}`,
    choices: 'The bag and the choices',
    found: 'Found',
    foundHint: 'share of the points on offer',
    bag: 'Bag',
    bagHint: 'how kind the tiles were',
    highlights: 'Highlights',
    deepFinds: 'Deep finds',
    turns: 'Turn by turn',
    turnsHint: 'The solid part is what was played, the outline is the best there was.',
    game: 'Back to the game',
    failed: 'The story got lost at sea. Try once more.',
    draw: 'Dead level. Neither the bag nor the two of you could be separated.',
    /** Rows: the winner's share of points found; columns: the winner's luck with the bag. */
    matrix: {
      ahead: {
        ahead: (w: Who) => `${you(w, true)} had the kinder bag and used it well.`,
        level: (w: Who) => `An even bag. ${you(w, true)} simply found more of it.`,
        behind: (w: Who, _l: Who, x: number) => `${you(w, true)} won this on choices: ${x}% of the points on offer, with the rougher tiles.`,
      },
      level: {
        ahead: (w: Who) => `You found about the same share. The bag leaned ${their(w)} way.`,
        level: () => 'Nothing in it. A few points here, a tile there.',
        behind: (w: Who) => `${you(w, true)} won with the rougher tiles. That is hard to do.`,
      },
      behind: {
        ahead: (_w: Who, l: Who, x: number, y: number) =>
          `The bag did some heavy lifting. ${you(l, true)} found more of what was there (${y}% to ${x}%).`,
        level: (w: Who, l: Who) => bigger(w, l),
        behind: (w: Who, l: Who) => bigger(w, l),
      },
    },
    build: [
      { from: 70, line: 'You two barely missed a thing.' },
      { from: 50, line: 'You found most of what the bag offered.' },
      { from: 0, line: 'Plenty left on the table for next time.' },
    ],
  },

  feed: {
    won: (a: number, b: number, p: string, best: string) => `won Raft Tiles ${a}–${b} against ${p}${best}`,
    lost: (a: number, b: number, p: string, best: string) => `finished Raft Tiles · ${p} took it ${a}–${b}${best}`,
    drew: (n: number, p: string, best: string) => `drew Raft Tiles with ${p} at ${n}${best}`,
    built: (n: number, p: string, par: number | undefined, best: string) => `built a raft worth ${n} with ${p}${par ? ` (par ${par})` : ''}${best}`,
    best: (word: string, score: number) => ` · best word ${word} for ${score}`,
    big: (word: string, score: number) => `played ${word} for ${score} in Raft Tiles`,
  },
  deepMore: (word: string, more: number) => `Deep find! ${word} and ${more} more go in the Pocket.`,
  newBest: (score: number) => `Your best turn yet: ${score}.`,
};

function bigger(w: Who, l: Who): string {
  return `${you(l, true)} found a bigger share of ${l.me ? 'your' : 'their'} chances; ${their(w)} chances were simply worth more.`;
}

/** What the visiting otters say: Paddler loves everything, Diver is steady, Navigator is dry and never gloats. */
export const BUBBLES: Readonly<Record<BotLevel, Record<Trigger, readonly [string, string]> & { small: readonly string[] }>> = {
  1: {
    open: ['Ooh, the middle bit! I love the middle bit.', 'We are floating! Are we floating?'],
    'my-big': ['You know SO many words.', 'That one gave me a shiver. A good one.'],
    'their-big': ['Did I do that? I did that!', 'Look! Look how long it is!'],
    'my-full-haul': ['ALL of them? At ONCE?', 'Seven! I can count to seven and that was it!'],
    swap: ['These ones and I need some time apart.', 'Back in the bag! See you soon, letters.'],
    pass: ['I will just float here for a bit.', 'Your go again! Lucky you.'],
    win: ['I won? Can we both have won?', 'That was the best raft of my life.'],
    lose: ['You were amazing. Again? Again!', 'I came second! That is nearly first.'],
    draw: ['The same! We are the same!', 'A tie! I am going to hug the board.'],
    small: ['It is little but I like it.', 'Plop!', 'That is a real word, I checked.', 'This plank is my favourite plank.', 'Your turn, your turn!', 'I only used the friendly letters.'],
  },
  2: {
    open: ['Good spot for a raft. Shall we?', 'First plank is down. Take your time.'],
    'my-big': ['That was well built.', 'Strong word. I will need a deep breath.'],
    'their-big': ['That one was a long time coming.', 'Found it near the bottom.'],
    'my-full-haul': ['A Full Haul. Hats off.', 'Every last tile. Nicely done.'],
    swap: ['Throwing these back. Bad tide.', 'Fresh letters. No harm in that.'],
    pass: ['Nothing for me here. Over to you.', 'I will sit this one out.'],
    win: ['Close work. You made me earn it.', 'Good raft. We should do this more.'],
    lose: ['Well played. Same time tomorrow?', 'You had the better of it. Fair and square.'],
    draw: ['Level. I would not change a plank.', 'Even. That feels about right.'],
    small: ['That will hold.', 'Steady as she goes.', 'Small plank, good knot.', 'Leaves you some room.', 'It does the job.', 'Your water.'],
  },
  3: {
    open: ['The centre. Traditional.', 'I have charted worse waters.'],
    'my-big': ['I had plans for that spot.', 'Annoyingly good.'],
    'their-big': ['The surge was open. I took it.', 'It was there. It seemed rude not to.'],
    'my-full-haul': ['Seven. Noted, with respect.', 'I shall be quiet for a moment.'],
    swap: ['These letters and I disagree.', 'A change of crew.'],
    pass: ['I have consulted the chart. Nothing.', 'Silence is also a move.'],
    win: ['A pleasure. You left few gaps.', 'The current was with me today.'],
    lose: ["I'll be thinking about that one all week.", 'Outread. It does happen.'],
    draw: ['Equal. How irritatingly elegant.', 'A tie. I shall tell nobody.'],
    small: ['Modest. Deliberate.', 'One must keep the lanes tidy.', 'I have seen smaller. Not often.', 'Consider that a comma.', 'Mind the open water.', 'Patience is also a heading.'],
  },
};
