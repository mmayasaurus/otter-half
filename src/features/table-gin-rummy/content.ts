// Every word of Gin Rummy. Plain data and tiny fill-in functions; the bot's worker loads this file too.

/** {w} scored the hand, {l} is the other partner. Both phones show the same line, so each must read well on both. */
export const HEADLINES: Readonly<Record<'knock' | 'undercut' | 'gin' | 'void', readonly string[]>> = {
  knock: [
    '{w} knocks, and the table listens.',
    'Tidy work, {w}.',
    "Knock knock. It's {w}.",
    '{w} raps on the driftwood. Cards down.',
    'A fair rap. {w} had the lighter hand.',
    'That was {w} at the door.',
  ],
  undercut: [
    '{l} knocked. {w} was already home.',
    'Never knock on a quiet door.',
    'A bold rap, and a quieter answer from {w}.',
    'The door knocked back.',
    '{l} was brave. {w} was ready.',
    'Somebody was home after all.',
  ],
  gin: [
    'Gin! Every card spoken for.',
    '{w} left nothing on the driftwood.',
    'Gin! Not a stray in sight.',
    'Ten cards, ten friends. Gin, {w}.',
    '{w} tidied the whole cove. Gin!',
    'Gin! That one goes in the story pile.',
  ],
  void: [
    'Nobody blinked. Fresh cards.',
    'The stock ran dry before the nerve did.',
    'Two patient hands. Shuffle and start over.',
    'The tide took that one. Fresh cards.',
    'Nobody knocked, so nobody owes a thing.',
    'All hush, no knock. Here come new cards.',
  ],
};

/** Shown to whoever hesitates. Even lines are about drawing, odd ones about letting go; none of them picks a card. */
export const COACH: readonly string[] = [
  'Taking a face-up card says something. So does leaving it.',
  'Low strays cost little. Nobody ever lost much to a two.',
  'Middle cards make the most runs. Sevens have many friends.',
  'Face cards are heavy. Carry them only while they might grow.',
  "Look back shows what's gone. No need to remember Tuesday.",
  'An early knock at nine often beats a late one at two.',
  'The pile gives you a card you know. The stock keeps a secret.',
  'After a knock, the other hand may add its strays to your melds.',
];

/** The captions of each step, while hints are on. */
export const CAPTION = {
  offer: 'Take it if it helps. Passing costs nothing.',
  draw: 'One from the stock, or the one you can see.',
  stockOnly: 'You both passed, so this one comes from the stock.',
  shed: 'Now let one go.',
} as const;

/** Why a move is refused. */
export const WHY = {
  drawFirst: 'Draw first, then let one go.',
  drawnAlready: "You've drawn already. Now let one go.",
  onOffer: 'The first card is on offer. Take it or pass.',
  passedOn: 'You both passed on that one. This draw is from the stock.',
  justTook: 'You just picked that one up. Let a different one go.',
  tooHigh: (total: number): string => `That leaves ${total}. Ten or less to knock.`,
  badMelds: "Those groups don't all match up. Tap Tidy and try again.",
  notHeld: "That card isn't in this hand.",
  notYourGo: "It isn't your go yet.",
  over: 'This one is finished.',
  noPass: 'Passing is only for the very first card.',
} as const;

export const LOG = {
  pass: (n: string): string => `${n} passes on it.`,
  take: (n: string, card: string): string => `${n} takes the ${card}.`,
  draw: (n: string, left: number): string => `${n} draws from the stock.${left <= 9 ? ` ${left} left.` : ''}`,
  discard: (n: string, card: string): string => `${n} lets the ${card} go.`,
  knock: (n: string, total: number): string => `${n} knocks with ${total}.`,
  gin: (n: string): string => `${n} knocks. That's gin!`,
  laysOff: (n: string, cards: string): string => `${n} lays off ${cards}.`,
  show: 'Cards on the table.',
  scoreKnock: (n: string, points: number): string => `${n} scores ${points}.`,
  scoreGin: (n: string, points: number): string => `${n} scores ${points} for gin.`,
  scoreUndercut: (n: string, points: number): string => `Undercut! ${n} scores ${points}.`,
  washedOut: 'Nobody knocked. That hand is washed out.',
  deal: (n: string, no: number, up: string): string => `${n} deals hand ${no}. The ${up} is up.`,
  target: (n: string, high: number, low: number): string => `${n} gets there first, ${high} to ${low}.`,
  worn: (n: string, high: number, low: number): string => `The deck is worn out. ${n} finishes ahead, ${high} to ${low}.`,
  wornLevel: (score: number): string => `The deck is worn out, level at ${score}.`,
} as const;

/** The table itself: strip, piles, buttons. */
export const UI = {
  stock: 'Stock',
  discard: 'Discard',
  draw: 'Draw',
  take: 'Take',
  letGo: 'Let go',
  pass: 'Pass',
  knock: 'Knock',
  gin: 'Gin!',
  notYet: 'Not yet',
  arrange: 'Arrange',
  done: 'Done',
  make: 'Make a meld',
  split: 'Split',
  tidy: 'Tidy',
  tidyTo: (total: number): string => `Tidy (${total})`,
  bySuit: 'Sort by suit',
  byRank: 'Sort by rank',
  lastHand: 'Last hand',
  lookBack: 'Look back',
  unmatched: 'Unmatched',
  allMatched: 'All matched',
  canKnock: ' · can knock',
  atBest: ' at best',
  without: (card: string): string => ` without the ${card}`,
  knockWith: (total: number): string => (total === 0 ? 'Gin, nothing unmatched' : `Knock with ${total}`),
  tooHeavy: (card: string, total: number): string => `Letting the ${card} go leaves ${total}. Ten or less to knock.`,
  endsHand: 'This one ends the hand, so press Lay it down.',
  arrangeHelp: 'Lift the cards that belong together, then make them a meld.',
  notAMeld: 'A meld is three of a rank, or three in a row of one suit.',
  gathering: 'New cards on the way',
} as const;

/** What the Tide would do, when asked. */
export const TIDE_WOULD = {
  pass: 'The Tide would pass.',
  take: 'The Tide would take it.',
  draw: 'The Tide would draw from the stock.',
  discard: (card: string): string => `The Tide would let the ${card} go.`,
  knock: (card: string): string => `The Tide would knock, letting the ${card} go.`,
} as const;

/** Spoken summary of a hand. */
export const SPOKEN = {
  melds: (n: number): string => (n === 0 ? 'No melds yet.' : n === 1 ? 'One meld' : `${['Two', 'Three'][n - 2] ?? n} melds`),
  unmatched: 'Unmatched',
  nothing: 'Nothing unmatched.',
  total: (n: number): string => `Total ${n}.`,
} as const;

export const PANEL = {
  region: (no: number): string => `Hand ${no}, finished`,
  dealMeIn: 'Deal me in',
  back: 'Back to the table',
  loose: 'Unmatched',
  shown: (name: string): string => `${name}'s cards`,
  nextDeal: (dealer: string): string => `${dealer} deals the next hand.`,
  rows: {
    unmatched: 'Unmatched cards', laid: 'Laid off', left: 'Left', diff: 'Difference', undercut: 'Undercut bonus', gin: 'Gin bonus',
    points: 'Points',
  },
  none: '–',
} as const;

export const LOOK_BACK = {
  title: 'Look back',
  about: 'What has been let go this hand, newest first.',
  empty: 'Nothing has been let go yet.',
  pickedUp: (name: string): string => `${name} picked up`,
  youPickedUp: 'You picked up',
  still: 'Only cards still in the hand are listed.',
} as const;

export const SUMMARY = {
  hand: (no: number): string => `Hand ${no}`,
  how: { knock: 'knock', undercut: 'undercut', gin: 'gin' },
  merged: (from: number, to: number): string => `Hands ${from}–${to}`,
  headStart: 'Head Start',
  dealt: 'Unmatched when dealt, average',
  dealtUsual: 'about 57',
  helped: 'Stock draws that helped',
  ofDraws: (helped: number, draws: number): string => `${helped} of ${draws}`,
  even: 'The deck was even-handed.',
  kinder: (name: string): string => `The deck was kinder to ${name}.`,
} as const;

const SMALL = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];
export const FEATS = {
  gin: (no: number): string => `Gin in hand ${no}`,
  doubleGin: 'Gin, twice over',
  undercut: (no: number): string => `Undercut in hand ${no}`,
  comeback: (behind: number): string => `Came back from ${behind} behind`,
  photoFinish: (margin: number): string => (margin === 1 ? 'One point in it' : `${SMALL[margin] ?? margin} points in it`),
  whisker: 'Won a hand by a single point',
} as const;

export const TIDE_SAYS = {
  ripple: 'Ripple forgets which cards you picked up, and never worries about what it hands you.',
  swell: 'Swell forgets which cards you picked up.',
  surge: 'Surge remembers what you picked up from the pile, as you can.',
  habits: 'Counts its unmatched cards and lets the heaviest stray go.',
} as const;

export const RULE_TEXT = {
  target: { label: 'Play to', help: 'First to reach it after a hand wins.', oneHand: 'One hand' },
  ginBonus: { label: 'Bonus for gin', help: "On top of your partner's unmatched cards." },
  undercut: { label: 'Bonus for an undercut', help: 'For matching or beating a knock.' },
  upcard: {
    label: 'First card', help: 'Straight in skips the passing: whoever goes first takes it or draws.', offer: 'Offered to each of you', open: 'Straight in',
  },
} as const;

export const PRESET_TEXT = {
  classic: { title: 'Classic', blurb: 'To 100, knock at 10. A long, friendly game.' },
  quick: { title: 'To 50', blurb: 'The same rules, half the road.' },
  oneHand: { title: 'One hand', blurb: 'A single hand decides it. About eight goes each.' },
  headStart: 'Starts with 20 points',
} as const;

export const PRIMARY_LABEL = 'Lay it down';

export type DemoId = 'melds' | 'go' | 'offer' | 'knock' | 'bonuses' | 'race';

/** Words inside the little rules pictures. */
export const DEMO = {
  alt: {
    melds: 'Ten loose cards gather into a set, a run and four strays.',
    go: 'A card is drawn from the stock, and another goes on the discard pile.',
    offer: 'One card lies face up. One player passes, then the other.',
    knock: 'A knock with 3. The other hand adds two strays, and 21 are left.',
    bonuses: 'Gin scores 18 and a bonus of 25. An undercut scores 2 and a bonus of 25 for the other side.',
    race: 'A score of 40 moves along the track to 72.',
  },
  left: (n: number): string => `Unmatched ${n}`,
  sum: '21 – 3 = 18',
  gin: { title: 'Gin', cards: 'Unmatched cards', cardsValue: '18', bonus: 'Gin bonus', total: '43' },
  undercut: { title: 'Undercut', cards: 'Difference', cardsValue: '2', bonus: 'Undercut bonus', total: '27' },
  bonus: '+25',
  points: 'Points',
} as const;

export const RULES_PAGES: readonly { title: string; body: string; demo: DemoId }[] = [
  {
    title: "What you're after", demo: 'melds',
    body: "Ten cards each. Match them into **sets** (three or four of a rank) and **runs** (three or more in a row, one suit). Whatever is left over is unmatched, or deadwood if you're feeling traditional. Less is better.",
  },
  {
    title: 'Your go', demo: 'go',
    body: "Draw one: the hidden card from the stock, or the one you can see. Then let one go. You can't hand back the card you just picked up.",
  },
  {
    title: 'The first card', demo: 'offer',
    body: 'At the start, one card is turned up. Whoever goes first may take it or pass, then the dealer may. If you both pass, the first player draws from the stock.',
  },
  {
    title: 'Knocking', demo: 'knock',
    body: 'Unmatched cards adding up to **10 or less**? Knock. You both lay your cards down, and your partner may add strays to your melds. Lower total scores the difference.',
  },
  {
    title: 'Gin and undercuts', demo: 'bonuses',
    body: "Nothing unmatched at all is **gin**: a bonus of 25, and no strays may be added. But if your partner's total matches or beats your knock, that's an **undercut**, and the points and a bonus are theirs.",
  },
  {
    title: 'How scoring works', demo: 'race',
    body: "Aces count 1, face cards 10, the rest their number. Aces are low: A-2-3 runs, Q-K-A doesn't. First to 100 wins. If only two cards are left in the stock, the hand is washed out and dealt again.",
  },
];
