// Every word of Golf, as plain data. Tone: a friend at the same table; about the cards and the water, never about
// somebody playing badly. A stroke is a point, and fewer is better.
import type { PresetKind, RuleSpec } from '@/kits/table-core-kit';
import type { GolfRules } from './rules';

/** A number of strokes with a real minus sign. */
export const stroke = (n: number): string => (n < 0 ? `−${-n}` : String(n));
/** "1 stroke", "−2 strokes". */
export const strokes = (n: number): string => `${stroke(n)} ${Math.abs(n) === 1 ? 'stroke' : 'strokes'}`;

// ---- rules a couple can change, presets, Head Start -----------------------------------------------------------------

export const RULE_SPECS: RuleSpec<GolfRules>[] = [
  {
    key: 'holes', kind: 'choice', default: 3, label: 'Holes', help: 'Totals add up. Nine is a long evening, or a long month.',
    options: [{ value: 1, label: 'One' }, { value: 3, label: 'Three' }, { value: 9, label: 'Nine' }],
  },
  { key: 'jokers', kind: 'toggle', default: false, label: 'Jokers in the deck', help: 'Two of them, worth two under. They never match, not even each other.' },
  { key: 'mustFlip', kind: 'toggle', default: false, label: 'Always turn one up', help: 'Throw back a drawn card and you must turn up one of your own. Quicker holes.' },
  { key: 'closersRisk', kind: 'toggle', default: false, label: "Closer's risk", help: 'Close a hole without strictly the lowest score and it costs five extra.' },
];

export const PRESETS: { id: string; kind: PresetKind; title: string; blurb: string; rules: Partial<GolfRules> }[] = [
  { id: 'classic', kind: 'classic', title: 'Classic', blurb: 'Three holes. Totals add up, fewest wins.', rules: {} },
  { id: 'quick', kind: 'quick', title: 'Single hole', blurb: "One hole, a dozen or so turns. Best when you're far apart.", rules: { holes: 1 } },
  { id: 'full-nine', kind: 'twist', title: 'Full nine', blurb: 'Nine holes. A long game to keep going between you.', rules: { holes: 9 } },
  { id: 'jokers', kind: 'twist', title: 'Jokers', blurb: 'Two jokers in the deck, each worth two under.', rules: { jokers: true } },
];

export const HEAD_START_LABEL = 'Starts five strokes under';
export const BOTH_STATUS = 'Turn up two. {name} can too.';

// ---- the log ---------------------------------------------------------------------------------------------------------

export const LOG = {
  up: (n: string, a: string, b: string) => `${n} turned up the ${a} and the ${b}.`,
  drewACard: (n: string) => `${n} drew a card.`,
  drew: (n: string, card: string) => `${n} drew the ${card}.`,
  placed: (n: string, card: string, out: string) => `${n} placed the ${card} and let go of the ${out}.`,
  took: (n: string, card: string, out: string) => `${n} took the ${card} from the pile and let go of the ${out}.`,
  pair: " That's a matching column.",
  toss: (n: string, card: string) => `${n} threw back the ${card}.`,
  flip: (n: string, card: string) => `${n} turned up the ${card}.`,
  close: (n: string, other: string) => `${n} closed the hole. One last turn for ${other}.`,
  sunset: 'The sun set on this hole. Cards up.',
  reveal: (n: string, cards: string) => `${n}'s last cards: ${cards}.`,
  score: (h: number, a: string, x: string, b: string, y: string) => `Hole ${h}: ${a} ${x}, ${b} ${y}.`,
  risk: (n: string) => ` Closer's risk: five more for ${n}.`,
  deal: (h: number, n: string) => `Hole ${h}. ${n} leads once you've both turned up two.`,
};

// ---- why not -----------------------------------------------------------------------------------------------------------

export const REFUSED = {
  over: 'This one is already finished.',
  notYourGo: "It isn't your go just yet.",
  waiting: "You've turned up your two. The other side is next.",
  turnUpFirst: 'Turn up two of your cards first.',
  twoCards: 'Pick two different cards.',
  drawFirst: 'Draw a card or take the pile first.',
  alreadyDrawn: "You've already drawn. Place it, or throw it back.",
  mustFlip: 'House rule: throw one back, turn one up.',
  lastToss: "Last turn: just throw it back. Everything's about to be turned over.",
  alreadyUp: "That one's already up.",
  unknown: "That isn't a move here.",
} as const;

export const WHY = {
  waitingFor: (partner: string) => `You've turned up your two. Waiting on ${partner} now.`,
  pileMustPlace: 'A card from the pile has to be placed.',
  alreadyUpPick: "That one's already up. Pick a face-down card, or keep the one you drew.",
  turnUpFirst: 'Turn up two of your own cards first.',
} as const;

// ---- on the table --------------------------------------------------------------------------------------------------------

export const TABLE = {
  myCards: 'Your cards',
  theirCards: (n: string) => `${n}'s cards`,
  draw: 'Draw',
  drawn: 'Drawn',
  pile: 'Pile',
  throwBack: 'Throw it back',
  place: 'Tap to place',
  turnUp: 'Tap to turn up',
  stockName: (n: number) => `Draw from the stock, ${n} cards. This can't be undone.`,
  stockIdle: (n: number) => `Stock, ${n} cards`,
  pileName: (card: string) => `Pile, ${card}`,
  pileTake: (card: string) => `Pile, ${card}. Take it`,
  pilePutDown: (card: string) => `Pile, ${card}. Lifted. Put it down again`,
  pileThrow: (card: string) => `Throw back the ${card}`,
  pileEmpty: 'Pile, empty',
  yourGo: (card: string) => `Your go. Draw, or take the ${card}.`,
  placeIt: (card: string) => `Place the ${card} on one of yours, or throw it back.`,
  placeLast: (card: string) => `Place the ${card}, or throw it back. Then it all gets counted.`,
  heldMine: (card: string) => `You drew the ${card}`,
  heldKeep: (card: string) => `Keep the ${card}`,
  heldTheirs: (n: string) => `${n} is holding a drawn card`,
  cell: (who: string, row: number, col: number, what: string) => `${who}. Row ${row}, column ${col}: ${what}`,
  faceDown: 'face down',
  matched: (card: string) => `${card}, matched, 0 strokes`,
  worth: (card: string, n: string) => `${card}, ${n}`,
  suggested: '. The Tide would pick this',
  incoming: (card: string) => `. The ${card} would go here`,
  flipping: '. This one would turn up',
} as const;

export const STRIP = {
  turnOneUp: 'Turn one up?',
  leaveDown: 'Leave them down',
  keepIt: 'Keep it',
  pickOne: 'Turn one up. Your pick.',
  closes: (partner: string) => `This closes the hole. ${partner} gets one last turn.`,
  lastMine: 'Last turn. Make it a good one.',
  lastTheirs: (partner: string) => `${partner} has one last turn.`,
  wouldBe: (now: number, then: number) => (now === then ? `Showing ${stroke(now)}, and it stays there` : `Showing ${stroke(now)}, would be ${stroke(then)}`),
  mystery: (card: string) => `Swaps a mystery card for the ${card}`,
  makesPair: (card: string) => `The ${card} makes a matching column`,
  turnsUp: 'Turns up one of your mystery cards',
  letsGo: (card: string) => `Lets the ${card} go`,
  pickTwo: (n: number) => (n === 0 ? 'Turn up any two of your cards.' : n === 1 ? 'And one more.' : 'These two?'),
  placeTake: (card: string) => `Where does the ${card} go?`,
  sunset: (n: number) => (n === 1 ? 'Sunset after this turn.' : `Sunset in ${n} turns.`),
  hole: (h: number, of: number) => `Hole ${h} of ${of}`,
  showing: (mine: number, theirs: number) => `Showing ${stroke(mine)} · theirs ${stroke(theirs)}`,
  finished: (h: number, mine: number, theirs: number) => `Hole ${h}: ${stroke(mine)} to ${stroke(theirs)}`,
  twosWash: '−4 becomes 0. Oh well.',
} as const;

export const HOLE_CARD = {
  title: (h: number) => `Hole ${h}`,
  risk: 'with five for closing',
  first: (a: string, x: number, b: string, y: number) => `${a} ${stroke(x)} · ${b} ${stroke(y)}`,
  soFar: (a: string, x: number, b: string, y: number) => `So far: ${a} ${stroke(x)} · ${b} ${stroke(y)}`,
  next: (h: number) => `On to hole ${h}`,
} as const;

// ---- hole card lines (spec 6.4), in the order the cases are tried ------------------------------------------------------------

export type HoleCase = 'spotless' | 'below' | 'zero' | 'level' | 'answered' | 'one' | 'rough' | 'sunset' | 'plain';

/** {name} is the seat the case is about, {other} the one across from it. */
export const HOLE_LINES: Readonly<Record<HoleCase, readonly string[]>> = {
  spotless: ["Three matching columns. {name}'s sand is spotless.", 'Two by two by two. The tide tidied up for {name}.'],
  below: ['{name} finished below sea level.', 'Low water: {name} dips under zero.', 'Bubbles where {name} was. Below zero, and quite content.'],
  zero: ['Dead calm. {name} lands exactly at sea level.', 'Flat as a pond, and the pond is all {name}.'],
  level: ["Level. The tide couldn't choose.", 'Same water on both sides of the table.', 'Nothing in it. The otters call it even.'],
  answered: ['{name} closed, {other} had an answer.', '{name} shut the gate. {other} was already through it.', 'One last turn was all {other} needed.'],
  one: ['One stroke in it.', 'A single stroke, thin as a tide line.', 'One ace would cover the gap.'],
  rough: ['Rough water for everyone. Fresh cards coming.', 'Big waves on both sides of the table.', 'High tide all over the sand. The next deal can only be calmer.'],
  sunset: ['The sun set before anyone closed.', 'Out of daylight. Everybody turned their cards up.'],
  plain: ['{name} takes the hole.', 'That one goes to {name}.', '{name} reads the sand best this time.', "The water settles on {name}'s side."],
};

// ---- coach (spec 6.2) ----------------------------------------------------------------------------------------------------------

export const COACH = {
  turnUp: 'Turn up two in different columns. It gives you more to work with.',
  match: (card: string) => `The ${card} on the pile would match your column. That's a zero.`,
  average: 'An unknown card is worth about five and a half on average. A six is no treasure.',
  close: (n: number, down: number) => `They're showing ${stroke(n)} with ${down} ${down === 1 ? 'card' : 'cards'} still down. Close if you like your chances.`,
  rotation: [
    'A pair of queens beats a lone king and a three.',
    'Whatever you let go of, the other side may pick up.',
    'Two twos in one column cancel out. Give each its own column.',
    'Closing early leaves them fewer turns to tidy up.',
  ],
} as const;

// ---- feats, luck, score lines ------------------------------------------------------------------------------------------------------

export const FEATS = {
  spotless: 'Three matching columns in one hole',
  below: (n: number) => `Finished a hole below sea level (${stroke(n)})`,
  zero: 'A hole at sea level',
  calm: (n: number, holes: number) => `${strokes(n)} over ${holes} holes`,
  lastWord: 'Answered on the last turn',
  oneStroke: 'By a single stroke',
} as const;

export const LUCK = {
  kind: (n: string) => `The stock was kind to ${n}.`,
  carried: (n: string) => `${n} drew the heavy cards and carried them well.`,
  fair: 'The deck played fair tonight.',
  drawn: 'Cards drawn',
  average: 'Average drawn',
  good: (jokers: boolean) => (jokers ? 'Kings, twos and jokers' : 'Kings and twos'),
} as const;

export const SCORE = {
  hole: (h: number, risk: boolean) => `Hole ${h}${risk ? " (closer's risk)" : ''}`,
  headStart: 'Head Start',
} as const;

// ---- how to play -------------------------------------------------------------------------------------------------------------------------

export type DemoId = 'turnUp' | 'turn' | 'values' | 'columns' | 'last' | 'holes';

export const PAGES: { title: string; body: string; demo: DemoId }[] = [
  {
    title: 'Six in the sand', demo: 'turnUp',
    body: 'You each get six cards, face down, three across and two deep. Nobody knows what they are, not even you. Turn up any two to begin. **Fewest strokes wins.**',
  },
  {
    title: 'Your turn', demo: 'turn',
    body: '• **Take the pile card** and swap it for any of your six.\n• Or **draw**. Then swap the card in, or throw it back and turn up one of yours if you like.\n\nThe card you replace goes on the pile, face up.',
  },
  {
    title: 'How scoring works', demo: 'values',
    body: 'Aces are 1. Threes to tens count as they look. Jacks and queens are 10. **Kings are 0** and **twos are −2**. Add up all six cards. A matched column adds nothing.',
  },
  {
    title: 'Matching columns', demo: 'columns',
    body: 'Two of the same rank, one above the other, wash each other out: the column is 0. Lovely with queens. Less lovely with twos, which were worth −4 and are now worth nothing. Keep twos apart.',
  },
  {
    title: 'The last turn', demo: 'last',
    body: 'Turn up your sixth card and you close the hole. The other one gets exactly one more turn, then everything is turned over and counted. If nobody closes in eighteen turns each, the sun sets and you count anyway.',
  },
  {
    title: 'Holes and who leads', demo: 'holes',
    body: "A match is three holes unless you choose otherwise, and the totals add up. Whoever didn't play the last turn leads the next hole. Level at the end is a draw, and a good excuse for another.",
  },
];

export const DEMO_LABELS: Readonly<Record<DemoId, string>> = {
  turnUp: 'Six face-down cards, three across and two deep. Two of them turn up: a five and a king.',
  turn: 'A four is drawn from the stock and swapped for a queen, which goes to the pile.',
  values: 'Ace 1, two minus 2, seven 7, ten 10, jack 10, queen 10, king 0.',
  columns: 'Two queens in one column count 0. Two twos in one column also count 0.',
  last: 'The sixth card turns up, and the other side gets one last turn.',
  holes: 'Three holes. You: 5, 11 and 2, together 18. Them: 1, 16 and 7, together 24.',
};

// ---- the Tide ------------------------------------------------------------------------------------------------------------------------------

export const TIDE_NOTES = {
  how: 'Adds up what it can see and guesses the rest.',
  ripple: "Ripple doesn't keep track of which cards have gone.",
  surge: 'Surge counts the cards you can both see, and minds what it leaves on the pile.',
} as const;
