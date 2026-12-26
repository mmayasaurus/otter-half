// Every word this game says, as plain data. {N} is a name, {n} a number, {C} a card in short form.

/** Fills {slots}. */
export const fill = (text: string, words: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (slot, key: string) => (key in words ? String(words[key]) : slot));

export const possessive = (name: string): string => (/s$/i.test(name) ? `${name}'` : `${name}'s`);
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
export const numberWord = (n: number): string => NUMBER_WORDS[n] ?? String(n);

// ---- new match ---------------------------------------------------------------------------------------------

export const PRESETS = {
  classic: { title: 'Classic', blurb: "First to 121. An evening's worth, or a slow week's." },
  quick: { title: 'To 61', blurb: 'First to 61. The one for playing in bits.' },
  countIt: { title: 'Count it yourself', blurb: 'You spot the points, the otter fills in the rest. No penalty for missing any.' },
};
export const RULE_TEXT = {
  target: { label: 'Play to', help: 'The first to get there wins on the spot. The short game is half the track.', long: '121', short: '61' },
  countIt: { label: 'Count it yourself', help: 'After each deal you tap out the points in your own cards. Anything you miss still counts.' },
};
export const HEAD_START_LABEL = '15 points in hand';

// ---- rules sheet -------------------------------------------------------------------------------------------

export type DemoId = 'crib' | 'climb' | 'points' | 'count' | 'order';

export const PAGES: { title: string; body: string; demo: DemoId }[] = [
  {
    title: 'Race to the end',
    body: 'You each get six cards. Keep four, and lay two away into the **crib**, a spare hand that belongs to the dealer. Then a card is cut, and it counts for everyone.\n\n• The dealer swaps every time.\n• First to the target, 121 or 61, wins on the spot.',
    demo: 'crib',
  },
  {
    title: 'Laying cards',
    body: "Take turns laying a card and adding it up. The count can't pass **31**. Can't fit one in? That's a **go**, and the other side carries on.\n\n• Last card before a restart: **1**.\n• Exactly 31: **2**.",
    demo: 'climb',
  },
  {
    title: 'Points as you lay',
    body: "• Make 15: **2**\n• Match the last card's rank: **2**, three alike **6**, four alike **12**\n• Make a run of three or more with the last cards, in any order: **1 each**",
    demo: 'points',
  },
  {
    title: 'Counting the hands',
    body: "Add the cut card to your four.\n\n• Every 15: **2**. Every pair: **2**\n• Every run: **1 a card**\n• All four one suit: **4**, or **5** with the cut\n• A jack in the cut card's suit: **1**\n\nTap any chip to see its cards.",
    demo: 'count',
  },
  {
    title: 'Who counts first',
    body: "The other hand, then the dealer's, then the crib. In a close race that order decides it.\n\n• A jack on the cut gives the dealer 2.\n• The crib only scores a flush if all five match.\n• Whoever **starts** a match deals first, which is a small edge.",
    demo: 'order',
  },
];

export const DEMO = {
  crib: { six: '5H 6C 7D 7S KD 2C', away: 'KD 2C', cut: '8H', label: 'Six cards. Two of them slide into the crib, and a card is cut.', crib: 'Crib', cut_: 'Cut' },
  climb: { cards: 'TS JH QD', label: 'Cards are laid one by one while the count climbs to ten, twenty and thirty. Nothing else fits, so it is a go.', go: 'Go' },
  points: { cards: '7S 8H 9D 7C', label: 'Seven, eight, nine and seven are laid. The eight makes fifteen for two, the nine a run of three, the last seven another run and thirty-one.' },
  count: { four: '7S 7H 8D 8C', cut: '9S', label: 'Two sevens, two eights and a nine: four fifteens, two pairs and four runs make 24.' },
  order: { label: 'Two pegs near the end of the track. The one who counts first hops home.', first: 'counts first', home: 'Home' },
};

// ---- the log -----------------------------------------------------------------------------------------------

export const LOG = {
  deal: 'Deal {n}. {N} crib.',
  laid: '{N} lays two away.',
  cut: 'The cut is {C}.',
  play: '{N} lays {C}. Count {n}.',
  go: '{N} says go.',
  reset: 'Count starts again.',
  score: {
    '15': 'Fifteen for {n}.',
    '31': 'Thirty-one for {n}.',
    pair: { 2: 'Pair for {n}.', 6: 'Three alike for {n}.', 12: 'Four alike for {n}.' },
    run: 'Run of {k} for {n}.',
    last: 'Last card for 1.',
    go: 'One for the go.',
    heels: 'Jack on the cut, {n} for {N}.',
    counted: 'Now on {n}.',
  },
  show: { hand: '{N} hand: {n}.', crib: '{N} crib: {n}.', nothing: 'nothing', quietHand: '{N} hand is down.', quietCrib: '{N} crib is down.' },
  counted: '{N} spotted {n} of {k}.',
};

/** The same moments under the cards, where there is room for a few words only. */
export const SCORE_LINE = {
  '15': 'Fifteen for {n}',
  '31': 'Thirty-one for {n}',
  pair: { 2: 'Pair for {n}', 6: 'Three alike for {n}', 12: 'Four alike for {n}' },
  run: 'Run of {k} for {n}',
  last: 'Last card for 1',
  go: 'One for the go',
  heels: 'Jack on the cut for {n}',
};

export const WHY = {
  over31: 'That would make {n}. The count stops at 31.',
  stillFits: "You've still got one that fits.",
  two: 'Two cards for the crib.',
  notYet: 'Not just yet.',
  over: "This one's finished. The pegs are resting.",
  notHeld: "That one isn't in your hand.",
  count: "That doesn't add up.",
  pickFirst: 'Pick a card first.',
};

// ---- on the table ------------------------------------------------------------------------------------------

export const TABLE = {
  crib: '{N} crib',
  cribLabel: '{N} crib, {cards}, face down',
  cribEmpty: '{N} crib, empty',
  cribOpen: '{N} crib: {list}',
  cut: 'Cut card',
  cutHidden: 'Cut card, not turned yet',
  cutShown: 'Cut card, {C}',
  earlier: 'Earlier',
  count: 'Count {n}',
  countAfter: '→ {n}',
  countIdle: 'count',
  go: 'Go',
  sayGo: 'Say go',
  lay: 'Lay the {C}, count {n}',
  layPoints: 'Lay the {C}, count {n}, {pts}',
  thisCount: 'Cards in this count',
  noneYet: 'No cards in this count yet',
  laidBy: '{C}, from {N}',
  leadMine: 'Your lead',
  leadTheirs: '{N} leads',
  goBubble: 'go',
  lastCount: 'Last count',
  points: '{n} points',
  onePoint: '1 point',
  handEmpty: 'All your cards are down.',
  backs: 'Card backs',
};

/** The turn bar's button. */
export const PRIMARY = 'Lay it down';

export const DISCARD = {
  both: "Your go. {name}'s choosing too.",
  mine: 'Two for your crib.',
  theirs: 'Two for {N} crib. Nothing too nice.',
  oneMore: 'And one more.',
  keeping: 'Keeping {cards}.',
  waiting: 'Yours are in. {N} is still choosing.',
  waitingTide: 'Yours are in. The Tide is choosing.',
  waitingCount: "Yours are in. {N} is still counting.",
  partnerIn: '{N} two are in already.',
};

// ---- the show ----------------------------------------------------------------------------------------------

export const SHOW = {
  title: 'Counting up',
  deal: 'Deal {n}',
  hand: '{N} hand',
  crib: '{N} crib',
  yourHand: 'Your hand',
  yourCrib: 'Your crib',
  nothing: 'Nothing at all',
  skipped: 'Not needed: {N} was already home.',
  skippedMine: 'Not needed: you were already home.',
  pegging: 'Pegging this deal',
  thisDeal: 'this deal',
  next: 'On to the next deal',
  close: 'Back to the table',
  found: 'You found {n} of {k}.',
  foundAll: 'You found every one of them: {k}.',
  foundNone: 'Nothing to find, and you found it.',
  otter: 'spotted by the otter',
  of: '{i} of {n}',
  speak: { fifteen: '{list}, fifteen for 2', pair: '{list}, a pair for 2', run: '{list}, a run for {n}', flush: '{list}, all one suit for {n}', nobs: '{list}, in the suit of the cut, for 1' },
  chip: {
    fifteen: ['fifteen', 'fifteens'],
    pair: ['pair', 'pairs'],
    run: ['run of {k}', 'runs of {k}'],
    flush: ['flush', 'flushes'],
    nobs: ['jack', 'jacks'],
  } as Record<string, [string, string]>,
  best: 'The best hand there is.',
};

/** For a hand of nought. Picked by (deal + seat) % 8. */
export const ZERO_LINES = [
  'Nineteen! (No hand can score nineteen. This one scored nought.)',
  'A hand of great natural beauty. No points.',
  'The otter counted it twice, to be polite.',
  'Four lovely cards that have never met.',
  'Nothing at all. Impressive, in its way.',
  'Not a point in sight. Lovely view, though.',
  'A quiet hand. Some evenings call for one.',
  'Every card here is on its own little holiday.',
];

// ---- Count it yourself -------------------------------------------------------------------------------------

export const COUNT = {
  hand: 'Your hand',
  crib: 'Your crib',
  help: 'Tap the cards that go together.',
  submit: 'Count these',
  next: 'Next: your crib',
  done: "That's all I see",
  sofar: '{n} so far',
  added: '{what} for {n}',
  combos: { fifteen: 'Fifteen', pair: 'A pair', run: 'A run of {k}', flush: 'A flush', nobs: 'The jack' } as Record<string, string>,
  cut: 'cut',
  offline: 'Your count is safe here. It goes in when the connection is back.',
};

export const CLAIM_LINES = {
  nothing: 'Nothing in that mix. Try another.',
  already: 'Got that one already.',
  'longer-run': "There's a longer run hiding in there.",
  'flush-cut': 'The cut card matches too. Add it for five.',
  'crib-flush': 'A crib needs all five in one suit.',
};

// ---- learner lines -----------------------------------------------------------------------------------------

export const COACH = {
  myCrib: "It's your crib, so be generous to it. Pairs and fives are nice.",
  theirCrib: 'This crib is theirs. Try not to gift a five or a pair.',
  lead: 'A four or lower is a safe start: nobody can make 15 from it.',
  ten: 'That leaves one a ten can finish.',
  chips: 'Tap a chip to see the cards behind it.',
};

// ---- the end -----------------------------------------------------------------------------------------------

export const LINES = { peg: 'Laying cards', hand: 'Hands', crib: 'Cribs', head: 'Head start' };

export const LUCK = {
  fond: 'The deck was fond of {N} tonight.',
  leaned: "The cards leaned {N} way, a little.",
  even: 'The deck played it straight down the middle.',
  less: '{N} did more with less.',
  hand: 'Average hand',
  handUsual: 'about 8',
  best: 'Best hand',
  crib: 'Average crib',
  cribUsual: 'about 5',
  jacks: 'Jacks on the cut',
  jacksUsual: '1 in 13',
};

/** No names here: the result card and the feed show these next to who won. */
export const FEATS = {
  perfect: 'A 29. The best hand in the whole deck.',
  big: '{n} counted in one go',
  four: 'Four alike while laying: 12 in one card',
  close: 'Decided by {n}',
  sharp: 'Never missed a point',
  sharpBoth: 'Neither of them missed a point',
  jack: 'Won on the turn of a jack',
  pegged: 'Pegged home mid-hand',
  nineteen: "Held a nineteen (that's nought)",
};

/** One line on how it was won, on the finished table. */
export const ENDINGS: Record<string, string> = {
  heels: 'Won on the turn of a jack.',
  play: 'Pegged home mid-hand.',
  go: 'Home by a single peg.',
  last: 'Home by a single peg.',
  hand: 'Counted home.',
  crib: 'The crib brought it home.',
  first: '{N} counted first, and that was that.',
};

export const TIDE_GAPS = {
  ripple: "Doesn't think about the cut card or whose crib it is.",
  swell: "Doesn't think about whose crib it is.",
};
