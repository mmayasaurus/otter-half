// Every word this game says. Quantities are words up to ten, faces are numerals: "three 5s", "one 5".

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const count = (n: number): string => WORDS[n] ?? String(n);
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
/** "three 5s", "one 5", "no 5s" */
export const some = (n: number, face: number): string => `${count(n)} ${face}${n === 1 ? '' : 's'}`;
/** "1, 1, 2 and 4" */
export const listed = (dice: readonly (number | string)[]): string =>
  dice.length < 2 ? String(dice[0] ?? 'nothing') : `${dice.slice(0, -1).join(', ')} and ${dice[dice.length - 1]}`;
const diceLeft = (n: number): string => `${n} left.`;
const there = (n: number, face: number): string => `${n === 1 ? 'There is' : 'There are'} ${some(n, face)}`;

// ---- the log, also read aloud ----------------------------------------------------------------------------------

export const LOG = {
  bid: (who: string, q: number, f: number) => `${who} bids ${some(q, f)}.`,
  lift: (who: string, q: number, f: number) => `${who} lifts the cups on ${some(q, f)}.`,
  spot: (who: string, q: number, f: number) => `${who} calls ${some(q, f)} spot on.`,
  cup: (who: string, dice: readonly number[]) => `${who} had ${listed(dice)}.`,
  lifted: (n: number, f: number, wild: number, right: boolean) =>
    `${there(n, f)}${wild > 0 ? `, ${count(wild)} of them wild` : ''}. ${right ? 'The bid was tall.' : 'The bid holds.'}`,
  spotted: (n: number, f: number, right: boolean) => (right ? `Exactly ${count(n)}. Spot on!` : `${there(n, f)}. Not quite spot on.`),
  lose: (who: string, left: number) => `${who} sets a die aside. ${diceLeft(left)}`,
  gain: (who: string, left: number) => `${who} wins a die back. ${left} now.`,
  round: (n: number, who: string) => `Round ${n}. ${who} starts.`,
  out: (who: string) => `${who} is out of dice.`,
};

// ---- why not ---------------------------------------------------------------------------------------------------

export const WHY = {
  low: (q: number, f: number) => `That's not higher than ${some(q, f)}.`,
  toOnes: (q: number) => `To switch to 1s you need at least ${count(q)}.`,
  fromOnes: (n: number, q: number) => `After ${some(n, 1)} you need at least ${count(q)} of anything else.`,
  many: (T: number) => `There are only ${count(T)} dice on the table.`,
  spent: "There's no higher bid left on that face.",
  noBid: "There's nothing to lift on yet.",
  noSpotBid: "There's nothing to call yet.",
  spotsUsed: "You've used both spot-on calls.",
  noSpots: "Spot-on calls aren't in this match.",
  turn: "It's not your go yet.",
  over: 'The cups are empty. This match is done.',
  odd: "That isn't a bid. Say how many dice, and which face.",
  pickFace: 'Pick a face first.',
};

// ---- the table ---------------------------------------------------------------------------------------------------

export const TEXT = {
  /** Beside my name everywhere on the table. */
  you: 'You',
  myCup: 'Your cup',
  theirCup: (name: string) => `${name}'s cup`,
  myDice: (dice: readonly number[]) => `Your dice: ${listed(dice)}`,
  myHidden: 'Your cup, not shaken yet',
  hiddenDice: (name: string, n: number) => `${name}'s cup: ${n} hidden ${n === 1 ? 'die' : 'dice'}`,
  shownDice: (whose: string, dice: readonly number[]) => (dice.length ? `${whose}: ${listed(dice)}` : `${whose}: empty`),
  shake: 'Shake',
  shakeFirst: 'Give your cup a shake, then have a peek. Only you will see.',
  shaking: 'Shaking…',
  nothingSaid: 'Nothing said yet.',
  says: (name: string | null) => (name === null ? 'You say:' : `${name} says:`),
  opening: 'Say what you think is on the whole table.',
  reply: 'Do you believe it?',
  waiting: (name: string) => `${name} is thinking about it.`,
  waitingOpen: (name: string) => `${name} goes first. Practise your straight face.`,
  wild: 'wild',
  onTable: (T: number, wilds: boolean) => `${wilds ? '1s are wild' : '1s are just 1s'} · ${T} dice on the table`,
  soFar: 'This round so far',
  showBids: "Show this round's bids",
  peek: 'What counts as higher?',
  next: 'Next steps up',
  nextNote: (wilds: boolean) => (wilds ? 'A bid on 1s is worth double.' : 'More dice, or a higher face.'),
  quantity: 'Quantity',
  fewer: 'Fewer',
  more: 'More',
  face: (f: number, least: string | null) => (least ? `Bid on ${f}s, lowest is ${least}` : `Bid on ${f}s, no higher bid left`),
  faces: 'Which face',
  start: 'Tap a face to start your bid.',
  lowest: 'Lowest raise',
  lift: 'Lift the cups',
  sure: 'Lift? No taking it back',
  lifting: 'Lifting…',
  top: 'Nothing goes higher than that. Lift the cups.',
  talk: 'Say it with a straight face',
  tide: 'The Tide would',
  bid: 'Make this bid',
  put: (name: string | null) => (name === null ? 'You bid' : `${name} bid`),
  liftedBy: (name: string | null) => (name === null ? 'You lifted the cups' : `${name} lifted the cups`),
  were: (n: number) => (n === 1 ? 'There was one.' : `There were ${n === 0 ? 'none' : count(n)}.`),
  verdict: (n: number, f: number, right: boolean) => `${capital(some(n, f))}. ${right ? 'The bid was tall.' : 'The bid holds.'}`,
  drops: (name: string | null) => (name === null ? 'You set a die aside, and start the next round.' : `${name} sets a die aside, and starts the next round.`),
  dropsLast: (name: string | null) => (name === null ? 'That was your last die.' : `That was ${name}'s last die.`),
  recap: (round: number) => `Round ${round}`,
};

/** One quiet line under the verdict. Both phones take the same one, by round. */
export const FLOURISH = {
  holds: ['Every word of it true.', 'Honest as driftwood.', 'There all along.', 'The cups have spoken.'],
  tall: ['Taller than the lamp.', 'A lovely story, though.', 'Points for the delivery.', 'The gulls had their doubts.'],
  exact: ['By a whisker.', 'Not one to spare.', 'Counted to the last pip.', 'As close as two otters asleep.'],
} as const;

/** Lines to say with a bid. Every one works for a true bid and for a tall one. */
export const TABLE_TALK: readonly string[] = [
  // earnest
  'Cross my paws.', 'I counted twice.', 'Honestly? Honestly.', 'Trust me on this one.',
  'This is my truthful voice.', 'I have nothing to hide.', 'Would this face fib?', "You know me. That's all I'll say.",
  // daft
  'A little shell told me.', "I'm as surprised as you are.", "Trust me, I'm adorable.", 'No reason. Just a feeling.',
  'My whiskers never lie. Mostly.', 'The seagull made me say it.', 'I closed one eye and pointed.', 'My dice are very shy about it.',
  // daring
  'Lift it. I dare you.', 'My cup is very full of these.', 'Look me in the eye and say no.', 'Go on, then. Go higher.',
  "You'd lift this? Really?", 'I could go higher. I might.', "Blink and I'll know.", 'Sleep on it, if you can.',
];

export const COACH = {
  see: (n: number, T: number, wilds: boolean) => `You can see ${n} of the ${T} dice. Roughly a ${wilds ? 'third' : 'sixth'} of the rest will help any bid.`,
  unsure: 'Not sure? Raise by one, or lift.',
};

// ---- setting up ----------------------------------------------------------------------------------------------------

export const PRESETS = {
  classic: { title: 'Classic', blurb: 'Five dice each, 1s are wild.' },
  quick: { title: 'Three dice each', blurb: 'Fewer dice, faster fibs.' },
};
export const DICE_RULE = {
  label: 'Dice each', help: 'Fewer dice make a shorter match with bolder bids.',
  options: [{ value: 5, label: 'Five' }, { value: 3, label: 'Three' }],
};
export const HEAD_START = 'The leader starts one die short';

// ---- the Tide --------------------------------------------------------------------------------------------------------

export const TIDE = {
  describe: 'Works out the odds from its own cup and the bids so far.',
  all: "The Tide sees only its own cup. It works out the odds and sometimes bids on dice it doesn't have.",
  ripple: "Doesn't read anything into your bids.",
};

// ---- result card -----------------------------------------------------------------------------------------------------

export const REPORT = {
  left: 'Dice left', goodLifts: 'Good lifts', of: (n: number, all: number) => `${n} of ${all}`,
  tall: 'Tall bids', past: 'Tall ones that slipped past', bare: "Bids on a face they didn't have", wild: 'Wild ones rolled',
  wildUsual: 'about 1 in 6',
  noTall: 'Not one tall bid. Suspicious.',
  gotPast: (name: string, n: number) => `${name} got ${count(n)} tall ones past.`,
  alwaysRight: (name: string, n: number) => `${name} lifted ${count(n)} times and was right every time.`,
  sameTall: 'Exactly as tall as each other.',
  taller: (name: string) => `${name} told the taller tales.`,
};
export const FEATS = {
  'last-die': 'Came back from a single die',
  'spot-on': 'Called it spot on',
  'full-cup': 'Never lost a die',
  honest: 'Won without one tall bid',
};

// ---- rules sheet -------------------------------------------------------------------------------------------------------

export type DemoId = 'peek' | 'bid' | 'lift' | 'wild';
export const PAGES: { title: string; body: string; demo: DemoId }[] = [
  {
    title: 'Shake and peek', demo: 'peek',
    body: 'You each have five dice under a cup. Every round you both shake and look at **your own** dice only.',
  },
  {
    title: 'Say how many', demo: 'bid',
    body: 'A bid is a guess about **every** die on the table, theirs and yours: "three 5s" means at least three. Take turns. Each bid must go higher: more dice, or the same number of a higher face.',
  },
  {
    title: 'Lift the cups', demo: 'lift',
    body: "Don't believe it? Lift. If there are enough dice, the lifter sets one aside. If not, the bidder does. Whoever dropped a die starts the next round. Last one with dice takes the match.",
  },
  {
    title: 'Ones are wild', demo: 'wild',
    body: 'A 1 counts as any face. Bids **on** 1s are worth double: to switch to 1s, halve the number and round up. To switch back, double it and add one.\n\n• three 5s → two 1s\n• two 1s → five 2s',
  },
];
export const DEMO_LABELS: Record<DemoId, string> = {
  peek: 'Two cups. Yours is lifted and shows five dice; the other stays down.',
  bid: 'Three 5s, then three 6s, then four 2s: each step is higher.',
  lift: 'Nine dice with both cups up. Four of them count towards a bid of four 5s, so the bid holds.',
  wild: 'Two ladders: from three 5s up to two 1s, and from two 1s up to five 2s.',
};
